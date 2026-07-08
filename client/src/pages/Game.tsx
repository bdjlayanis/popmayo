import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { socketService } from '../lib/socket';
import { useGameStore, Player, GameQuestion, RoundResult, ChatMessage, GameSettings } from '../stores/gameStore';
import { WaitingRoom } from '../components/game/WaitingRoom';
import { GamePlay } from '../components/game/GamePlay';
import { GameResults } from '../components/game/GameResults';
import toast from 'react-hot-toast';

export function Game() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const {
    playerId,
    status,
    setConnected,
    updatePlayers,
    updateSettings,
    setStatus,
    startRound,
    setHint,
    setRoundWinner,
    setRoundTimeout,
    endGame,
    addMessage,
    reset,
  } = useGameStore();

  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // If no player ID, redirect to home
    if (!playerId) {
      navigate('/');
      return;
    }

    const socket = socketService.getSocket();
    if (!socket) {
      navigate('/');
      return;
    }

    setConnected(true);
    setIsInitialized(true);

    // Socket event listeners
    socket.on('player_joined', (data: { player: Player; players: Player[] }) => {
      updatePlayers(data.players);
      toast.success(`${data.player.name} joined!`);
    });

    socket.on('player_left', (data: { playerId: string; playerName: string; newHost: Player | null; players: Player[] }) => {
      updatePlayers(data.players);
      toast(`${data.playerName} left`);
      if (data.newHost) {
        toast(`${data.newHost.name} is now the host`);
      }
    });

    socket.on('player_ready_changed', (data: { playerId: string; isReady: boolean; players: Player[] }) => {
      updatePlayers(data.players);
    });

    socket.on('settings_updated', (data: { settings: GameSettings }) => {
      updateSettings(data.settings);
    });

    socket.on('game_starting', () => {
      setStatus('starting');
      toast('Game starting!');
    });

    socket.on('round_start', (data: { round: number; totalRounds: number; question: GameQuestion; roundTime: number }) => {
      startRound(data.round, data.totalRounds, data.question, data.roundTime);
    });

    socket.on('hint_revealed', (data: { hint: string }) => {
      setHint(data.hint);
    });

    socket.on('player_answered_correctly', (data: { playerId: string; playerName: string; points: number; timeMs: number; leaderboard: Player[] }) => {
      updatePlayers(data.leaderboard);
      if (data.playerId === playerId) {
        toast.success(`You got it! +${data.points} points`);
      } else {
        toast(`${data.playerName} got it! +${data.points} points`);
      }
    });

    socket.on('round_won', (data: { winner: { id: string; name: string; timeMs: number; points: number }; correctAnswer: string; leaderboard: Player[] }) => {
      setRoundWinner(data.winner, data.correctAnswer, data.leaderboard);
      if (data.winner.id === playerId) {
        toast.success(`You got it! +${data.winner.points} points`);
      } else {
        toast(`${data.winner.name} got it!`);
      }
    });

    socket.on('round_timeout', (data: { correctAnswer: string; leaderboard: Player[]; roundWinner?: { id: string; name: string; timeMs: number; points: number } | null }) => {
      if (data.roundWinner) {
        setRoundWinner(data.roundWinner, data.correctAnswer, data.leaderboard);
      } else {
        setRoundTimeout(data.correctAnswer, data.leaderboard);
        toast('Time\'s up!');
      }
    });

    socket.on('game_ended', (data: { leaderboard: Player[]; winner: Player | null; roundResults: RoundResult[] }) => {
      endGame(data.leaderboard, data.roundResults);
    });

    socket.on('game_reset', (data: { room: { players: Player[]; settings: GameSettings } }) => {
      updatePlayers(data.room.players);
      updateSettings(data.room.settings);
      setStatus('waiting');
    });

    socket.on('kicked', () => {
      toast.error('You were kicked from the room');
      reset();
      navigate('/');
    });

    socket.on('chat_message', (message: ChatMessage) => {
      addMessage(message);
    });

    socket.on('disconnect', () => {
      setConnected(false);
      toast.error('Disconnected from server');
    });

    socket.on('connect', () => {
      setConnected(true);
    });

    return () => {
      socket.off('player_joined');
      socket.off('player_left');
      socket.off('player_ready_changed');
      socket.off('settings_updated');
      socket.off('game_starting');
      socket.off('round_start');
      socket.off('hint_revealed');
      socket.off('player_answered_correctly');
      socket.off('round_won');
      socket.off('round_timeout');
      socket.off('game_ended');
      socket.off('game_reset');
      socket.off('kicked');
      socket.off('chat_message');
      socket.off('disconnect');
      socket.off('connect');
    };
  }, [playerId, navigate]);

  const handleLeave = () => {
    socketService.emit('leave_room', {}).catch(console.error);
    socketService.disconnect();
    reset();
    navigate('/');
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Room Code Header */}
      <div className="fixed top-0 left-0 right-0 bg-game-card/80 backdrop-blur-sm border-b border-gray-800 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={handleLeave}
              className="text-gray-400 hover:text-white transition-colors"
            >
              ← Leave
            </button>
            <div className="flex items-center gap-2">
              <span className="text-gray-400">Room:</span>
              <span className="font-mono text-xl font-bold text-indigo-400">{roomCode}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(roomCode || '');
                  toast.success('Room code copied!');
                }}
                className="text-gray-500 hover:text-white transition-colors"
                title="Copy room code"
              >
                📋
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="pt-16">
        {(status === 'waiting' || status === 'starting') && <WaitingRoom />}
        {(status === 'playing' || status === 'between_rounds') && <GamePlay />}
        {status === 'finished' && <GameResults />}
      </div>
    </div>
  );
}
