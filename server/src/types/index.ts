export interface GameSettings {
  maxPlayers: number;
  roundTime: number;
  totalRounds: number;
  categoryIds: string[];
  isPublic: boolean;
  showHints: boolean;
  hintDelay: number;
}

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
  roundResults: RoundResult[];
  createdAt: Date;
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

export interface RoundResult {
  round: number;
  question: Question;
  winner: { name: string; time: number } | null;
}
