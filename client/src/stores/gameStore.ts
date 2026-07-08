import { create } from 'zustand';

export interface Player {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  isReady: boolean;
  correctAnswers: number;
}

export interface GameSettings {
  roundTime: number;
  pointsToWin: number;
  categoryIds: string[];
  isPublic: boolean;
  roomName?: string;
  pointsMode: 'speed' | 'fixed';
  categoryMode: 'union' | 'intersection';
}

export interface GameQuestion {
  type: 'IMAGE' | 'TEXT';
  content: string;
  textOverlay?: string | null;
  categoryName: string;
  categoryColor: string;
}

export interface RoundResult {
  round: number;
  question: {
    type: string;
    content: string;
    answers: string[];
  };
  winner: { name: string; time: number } | null;
}

export interface ChatMessage {
  playerId: string;
  playerName: string;
  message: string;
  timestamp: number;
}

interface GameState {
  // Connection
  isConnected: boolean;
  playerId: string | null;
  playerName: string | null;

  // Room
  roomCode: string | null;
  players: Player[];
  settings: GameSettings;
  isHost: boolean;

  // Game state
  status: 'idle' | 'waiting' | 'starting' | 'playing' | 'between_rounds' | 'finished';
  currentRound: number;
  totalRounds: number;
  currentQuestion: GameQuestion | null;
  roundTime: number;
  timeRemaining: number;
  hint: string | null;

  // Round results
  roundWinner: { id: string; name: string; timeMs: number; points: number } | null;
  correctAnswer: string | null;
  leaderboard: Player[];
  roundResults: RoundResult[];

  // Chat
  messages: ChatMessage[];

  // Actions
  setConnected: (connected: boolean) => void;
  setPlayer: (id: string, name: string) => void;
  setRoom: (code: string, players: Player[], settings: GameSettings, hostId: string) => void;
  updatePlayers: (players: Player[]) => void;
  updateSettings: (settings: GameSettings) => void;
  setStatus: (status: GameState['status']) => void;
  startRound: (round: number, totalRounds: number, question: GameQuestion, roundTime: number) => void;
  setTimeRemaining: (time: number) => void;
  setHint: (hint: string) => void;
  setRoundWinner: (winner: GameState['roundWinner'], correctAnswer: string, leaderboard: Player[]) => void;
  setRoundTimeout: (correctAnswer: string, leaderboard: Player[]) => void;
  endGame: (leaderboard: Player[], roundResults: RoundResult[]) => void;
  addMessage: (message: ChatMessage) => void;
  reset: () => void;
}

const initialState = {
  isConnected: false,
  playerId: null,
  playerName: null,
  roomCode: null,
  players: [],
  settings: {
    roundTime: 30,
    pointsToWin: 50,
    categoryIds: [],
    isPublic: false,
    pointsMode: 'speed' as const,
    categoryMode: 'union' as const,
  },
  isHost: false,
  status: 'idle' as const,
  currentRound: 0,
  totalRounds: 0,
  currentQuestion: null,
  roundTime: 30,
  timeRemaining: 0,
  hint: null,
  roundWinner: null,
  correctAnswer: null,
  leaderboard: [],
  roundResults: [],
  messages: [],
};

export const useGameStore = create<GameState>((set, get) => ({
  ...initialState,

  setConnected: (connected) => set({ isConnected: connected }),

  setPlayer: (id, name) => set({ playerId: id, playerName: name }),

  setRoom: (code, players, settings, hostId) =>
    set({
      roomCode: code,
      players,
      settings,
      isHost: get().playerId === hostId,
      status: 'waiting',
    }),

  updatePlayers: (players) => {
    const currentPlayerId = get().playerId;
    const isHost = players.some(p => p.id === currentPlayerId && p.isHost);
    set({ players, isHost });
  },

  updateSettings: (settings) => set({ settings }),

  setStatus: (status) => set({ status }),

  startRound: (round, totalRounds, question, roundTime) =>
    set({
      status: 'playing',
      currentRound: round,
      totalRounds,
      currentQuestion: question,
      roundTime,
      timeRemaining: roundTime,
      hint: null,
      roundWinner: null,
      correctAnswer: null,
    }),

  setTimeRemaining: (time) => set({ timeRemaining: time }),

  setHint: (hint) => set({ hint }),

  setRoundWinner: (winner, correctAnswer, leaderboard) =>
    set({
      status: 'between_rounds',
      roundWinner: winner,
      correctAnswer,
      leaderboard,
    }),

  setRoundTimeout: (correctAnswer, leaderboard) =>
    set({
      status: 'between_rounds',
      roundWinner: null,
      correctAnswer,
      leaderboard,
    }),

  endGame: (leaderboard, roundResults) =>
    set({
      status: 'finished',
      leaderboard,
      roundResults,
    }),

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages.slice(-99), message],
    })),

  reset: () => set(initialState),
}));
