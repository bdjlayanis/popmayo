import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { socketService } from '../lib/socket';
import { useGameStore } from '../stores/gameStore';
import toast from 'react-hot-toast';

export function Home() {
  const navigate = useNavigate();
  const { setPlayer, setRoom } = useGameStore();
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const handleCreate = async () => {
    if (!playerName.trim() || playerName.trim().length < 2) {
      toast.error('Enter a name with at least 2 characters');
      return;
    }

    setIsCreating(true);

    try {
      const socket = socketService.connect();

      const response = await socketService.emit<{
        success: boolean;
        room: {
          code: string;
          hostId: string;
          players: Array<{
            id: string;
            name: string;
            score: number;
            isHost: boolean;
            isReady: boolean;
            correctAnswers: number;
          }>;
          settings: {
            maxPlayers: number;
            roundTime: number;
            totalRounds: number;
            categoryIds: string[];
            isPublic: boolean;
            showHints: boolean;
            hintDelay: number;
          };
        };
        playerId: string;
      }>('create_room', { playerName: playerName.trim() });

      if (response.success) {
        setPlayer(response.playerId, playerName.trim());
        setRoom(
          response.room.code,
          response.room.players,
          response.room.settings,
          response.room.hostId
        );
        navigate(`/game/${response.room.code}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create room');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async () => {
    if (!playerName.trim() || playerName.trim().length < 2) {
      toast.error('Enter a name with at least 2 characters');
      return;
    }

    if (!roomCode.trim() || roomCode.trim().length !== 4) {
      toast.error('Enter a valid 4-character room code');
      return;
    }

    setIsJoining(true);

    try {
      socketService.connect();

      const response = await socketService.emit<{
        success: boolean;
        room: {
          code: string;
          hostId: string;
          players: Array<{
            id: string;
            name: string;
            score: number;
            isHost: boolean;
            isReady: boolean;
            correctAnswers: number;
          }>;
          settings: {
            maxPlayers: number;
            roundTime: number;
            totalRounds: number;
            categoryIds: string[];
            isPublic: boolean;
            showHints: boolean;
            hintDelay: number;
          };
        };
        playerId: string;
      }>('join_room', {
        roomCode: roomCode.trim().toUpperCase(),
        playerName: playerName.trim(),
      });

      if (response.success) {
        setPlayer(response.playerId, playerName.trim());
        setRoom(
          response.room.code,
          response.room.players,
          response.room.settings,
          response.room.hostId
        );
        navigate(`/game/${response.room.code}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to join room');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo/Title */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            PopSauce
          </h1>
          <p className="text-gray-400 mt-2">Guess faster than your friends!</p>
        </div>

        {/* Main Card */}
        <div className="card">
          {/* Name Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Your Name
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-3 rounded-lg text-lg"
              maxLength={20}
            />
          </div>

          {/* Create Room */}
          <button
            onClick={handleCreate}
            disabled={isCreating || isJoining}
            className="btn btn-primary w-full py-3 text-lg mb-4"
          >
            {isCreating ? 'Creating...' : 'Create Room'}
          </button>

          {/* Divider */}
          <div className="flex items-center my-6">
            <div className="flex-1 border-t border-gray-700" />
            <span className="px-4 text-gray-500 text-sm">or join existing</span>
            <div className="flex-1 border-t border-gray-700" />
          </div>

          {/* Join Room */}
          <div className="flex gap-2">
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Room Code"
              className="flex-1 px-4 py-3 rounded-lg text-lg uppercase tracking-wider"
              maxLength={4}
            />
            <button
              onClick={handleJoin}
              disabled={isCreating || isJoining}
              className="btn btn-secondary px-6 py-3"
            >
              {isJoining ? '...' : 'Join'}
            </button>
          </div>

          {/* Browse Lobbies */}
          <button
            onClick={() => navigate('/lobby')}
            className="w-full mt-4 py-2 text-gray-400 hover:text-white transition-colors"
          >
            Browse Public Lobbies →
          </button>
        </div>

        {/* Admin Link */}
        <div className="text-center mt-6">
          <button
            onClick={() => navigate('/admin/login')}
            className="text-gray-500 hover:text-gray-300 text-sm transition-colors"
          >
            Admin Panel
          </button>
        </div>
      </div>
    </div>
  );
}
