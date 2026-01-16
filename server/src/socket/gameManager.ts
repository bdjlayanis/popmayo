import { nanoid } from 'nanoid';
import { prisma } from '../lib/prisma.js';

export interface Player {
  id: string;
  socketId: string;
  name: string;
  score: number;
  isHost: boolean;
  isReady: boolean;
  correctAnswers: number;
  fastestAnswer: number | null;
}

export interface GameSettings {
  maxPlayers: number;
  roundTime: number; // seconds
  totalRounds: number;
  categoryIds: string[];
  isPublic: boolean;
  showHints: boolean;
  hintDelay: number; // seconds before hint appears
}

export interface Question {
  id: string;
  type: 'IMAGE' | 'TEXT';
  content: string;
  answers: string[];
  hint: string | null;
  categoryName: string;
  categoryColor: string;
}

export interface GameRoom {
  code: string;
  hostId: string;
  hostName: string;
  players: Map<string, Player>;
  settings: GameSettings;
  status: 'waiting' | 'starting' | 'playing' | 'between_rounds' | 'finished';
  currentRound: number;
  currentQuestion: Question | null;
  roundStartTime: number | null;
  roundWinner: Player | null;
  usedQuestionIds: Set<string>;
  questions: Question[];
  roundResults: Array<{
    round: number;
    question: Question;
    winner: { name: string; time: number } | null;
  }>;
  createdAt: Date;
}

const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: 20,
  roundTime: 30,
  totalRounds: 10,
  categoryIds: [],
  isPublic: false,
  showHints: true,
  hintDelay: 15,
};

class GameManager {
  private rooms: Map<string, GameRoom> = new Map();
  private playerRooms: Map<string, string> = new Map(); // socketId -> roomCode

  generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    // Ensure unique
    if (this.rooms.has(code)) {
      return this.generateRoomCode();
    }
    return code;
  }

  createRoom(hostSocketId: string, hostName: string, settings: Partial<GameSettings> = {}): GameRoom {
    const code = this.generateRoomCode();
    const playerId = nanoid(10);

    const room: GameRoom = {
      code,
      hostId: playerId,
      hostName,
      players: new Map(),
      settings: { ...DEFAULT_SETTINGS, ...settings },
      status: 'waiting',
      currentRound: 0,
      currentQuestion: null,
      roundStartTime: null,
      roundWinner: null,
      usedQuestionIds: new Set(),
      questions: [],
      roundResults: [],
      createdAt: new Date(),
    };

    const host: Player = {
      id: playerId,
      socketId: hostSocketId,
      name: hostName,
      score: 0,
      isHost: true,
      isReady: true,
      correctAnswers: 0,
      fastestAnswer: null,
    };

    room.players.set(playerId, host);
    this.rooms.set(code, room);
    this.playerRooms.set(hostSocketId, code);

    return room;
  }

  joinRoom(roomCode: string, socketId: string, playerName: string): { room: GameRoom; player: Player } | null {
    const room = this.rooms.get(roomCode);

    if (!room) {
      return null;
    }

    if (room.status !== 'waiting') {
      return null;
    }

    if (room.players.size >= room.settings.maxPlayers) {
      return null;
    }

    // Check if name is taken
    const nameTaken = Array.from(room.players.values()).some(
      p => p.name.toLowerCase() === playerName.toLowerCase()
    );

    if (nameTaken) {
      return null;
    }

    const playerId = nanoid(10);
    const player: Player = {
      id: playerId,
      socketId,
      name: playerName,
      score: 0,
      isHost: false,
      isReady: false,
      correctAnswers: 0,
      fastestAnswer: null,
    };

    room.players.set(playerId, player);
    this.playerRooms.set(socketId, roomCode);

    return { room, player };
  }

  leaveRoom(socketId: string): { room: GameRoom; player: Player; newHost: Player | null } | null {
    const roomCode = this.playerRooms.get(socketId);
    if (!roomCode) return null;

    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const player = Array.from(room.players.values()).find(p => p.socketId === socketId);
    if (!player) return null;

    room.players.delete(player.id);
    this.playerRooms.delete(socketId);

    let newHost: Player | null = null;

    // If host left and there are other players, assign new host
    if (player.isHost && room.players.size > 0) {
      const nextPlayer = room.players.values().next().value;
      if (nextPlayer) {
        nextPlayer.isHost = true;
        room.hostId = nextPlayer.id;
        room.hostName = nextPlayer.name;
        newHost = nextPlayer;
      }
    }

    // Delete room if empty
    if (room.players.size === 0) {
      this.rooms.delete(roomCode);
    }

    return { room, player, newHost };
  }

  getRoom(code: string): GameRoom | undefined {
    return this.rooms.get(code);
  }

  getRoomBySocketId(socketId: string): GameRoom | undefined {
    const roomCode = this.playerRooms.get(socketId);
    if (!roomCode) return undefined;
    return this.rooms.get(roomCode);
  }

  getPlayerBySocketId(socketId: string): { room: GameRoom; player: Player } | undefined {
    const room = this.getRoomBySocketId(socketId);
    if (!room) return undefined;

    const player = Array.from(room.players.values()).find(p => p.socketId === socketId);
    if (!player) return undefined;

    return { room, player };
  }

  getPublicRooms(): Array<{
    code: string;
    hostName: string;
    playerCount: number;
    maxPlayers: number;
    status: string;
  }> {
    const publicRooms: Array<{
      code: string;
      hostName: string;
      playerCount: number;
      maxPlayers: number;
      status: string;
    }> = [];

    for (const room of this.rooms.values()) {
      if (room.settings.isPublic && room.status === 'waiting') {
        publicRooms.push({
          code: room.code,
          hostName: room.hostName,
          playerCount: room.players.size,
          maxPlayers: room.settings.maxPlayers,
          status: room.status,
        });
      }
    }

    return publicRooms;
  }

  updateSettings(roomCode: string, settings: Partial<GameSettings>): GameRoom | null {
    const room = this.rooms.get(roomCode);
    if (!room || room.status !== 'waiting') return null;

    room.settings = { ...room.settings, ...settings };
    return room;
  }

  async loadQuestions(room: GameRoom): Promise<boolean> {
    try {
      const where: any = { isActive: true };

      if (room.settings.categoryIds.length > 0) {
        where.categoryId = { in: room.settings.categoryIds };
      }

      const questions = await prisma.question.findMany({
        where,
        include: {
          category: {
            select: { name: true, color: true },
          },
        },
        take: room.settings.totalRounds * 2, // Get extra questions
      });

      if (questions.length < room.settings.totalRounds) {
        return false;
      }

      // Shuffle questions
      const shuffled = questions.sort(() => Math.random() - 0.5);

      room.questions = shuffled.slice(0, room.settings.totalRounds).map(q => ({
        id: q.id,
        type: q.type,
        content: q.content,
        answers: q.answers,
        hint: q.hint,
        categoryName: q.category.name,
        categoryColor: q.category.color,
      }));

      return true;
    } catch (error) {
      console.error('Error loading questions:', error);
      return false;
    }
  }

  startRound(room: GameRoom): Question | null {
    if (room.currentRound >= room.settings.totalRounds) {
      return null;
    }

    const question = room.questions[room.currentRound];
    if (!question) return null;

    room.currentRound++;
    room.currentQuestion = question;
    room.roundStartTime = Date.now();
    room.roundWinner = null;
    room.status = 'playing';

    return question;
  }

  checkAnswer(room: GameRoom, playerId: string, answer: string): { correct: boolean; timeMs: number; points: number } | null {
    if (room.status !== 'playing' || !room.currentQuestion || !room.roundStartTime) {
      return null;
    }

    const player = room.players.get(playerId);
    if (!player) return null;

    // Already has a winner
    if (room.roundWinner) {
      return null;
    }

    const normalizedAnswer = answer.toLowerCase().trim();
    const isCorrect = room.currentQuestion.answers.some(
      a => a.toLowerCase() === normalizedAnswer
    );

    const timeMs = Date.now() - room.roundStartTime;

    if (isCorrect) {
      // Calculate points based on speed (max 1000 points)
      const maxTime = room.settings.roundTime * 1000;
      const timeRatio = Math.max(0, 1 - timeMs / maxTime);
      const points = Math.round(500 + 500 * timeRatio);

      player.score += points;
      player.correctAnswers++;
      if (!player.fastestAnswer || timeMs < player.fastestAnswer) {
        player.fastestAnswer = timeMs;
      }

      room.roundWinner = player;
      room.status = 'between_rounds';

      // Record result
      room.roundResults.push({
        round: room.currentRound,
        question: room.currentQuestion,
        winner: { name: player.name, time: timeMs },
      });

      // Update question stats
      prisma.question.update({
        where: { id: room.currentQuestion.id },
        data: {
          timesPlayed: { increment: 1 },
          timesCorrect: { increment: 1 },
        },
      }).catch(console.error);

      return { correct: true, timeMs, points };
    }

    return { correct: false, timeMs, points: 0 };
  }

  endRound(room: GameRoom): void {
    if (room.status !== 'playing') return;

    room.status = 'between_rounds';

    // If no winner, still record the result
    if (!room.roundWinner && room.currentQuestion) {
      room.roundResults.push({
        round: room.currentRound,
        question: room.currentQuestion,
        winner: null,
      });

      // Update question stats (played but not answered)
      prisma.question.update({
        where: { id: room.currentQuestion.id },
        data: {
          timesPlayed: { increment: 1 },
        },
      }).catch(console.error);
    }
  }

  endGame(room: GameRoom): void {
    room.status = 'finished';

    // Save game stats
    const winner = this.getLeaderboard(room)[0];

    prisma.gameStats.create({
      data: {
        roomCode: room.code,
        playerCount: room.players.size,
        roundsPlayed: room.currentRound,
        winnerName: winner?.name || null,
      },
    }).catch(console.error);
  }

  getLeaderboard(room: GameRoom): Player[] {
    return Array.from(room.players.values())
      .sort((a, b) => b.score - a.score);
  }

  resetRoom(room: GameRoom): void {
    room.status = 'waiting';
    room.currentRound = 0;
    room.currentQuestion = null;
    room.roundStartTime = null;
    room.roundWinner = null;
    room.usedQuestionIds.clear();
    room.questions = [];
    room.roundResults = [];

    // Reset player scores
    for (const player of room.players.values()) {
      player.score = 0;
      player.correctAnswers = 0;
      player.fastestAnswer = null;
      player.isReady = player.isHost;
    }
  }

  setPlayerReady(socketId: string, ready: boolean): { room: GameRoom; player: Player } | null {
    const result = this.getPlayerBySocketId(socketId);
    if (!result) return null;

    result.player.isReady = ready;
    return result;
  }

  allPlayersReady(room: GameRoom): boolean {
    if (room.players.size < 2) return false;
    return Array.from(room.players.values()).every(p => p.isReady);
  }

  kickPlayer(room: GameRoom, playerId: string): Player | null {
    const player = room.players.get(playerId);
    if (!player || player.isHost) return null;

    room.players.delete(playerId);
    this.playerRooms.delete(player.socketId);

    return player;
  }
}

export const gameManager = new GameManager();
