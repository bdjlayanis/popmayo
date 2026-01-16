import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { lobbyApi, PublicRoom } from '../lib/api';
import { socketService } from '../lib/socket';
import { useGameStore } from '../stores/gameStore';
import toast from 'react-hot-toast';

export function Lobby() {
  const navigate = useNavigate();
  const { setPlayer, setRoom } = useGameStore();
  const [rooms, setRooms] = useState<PublicRoom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [playerName, setPlayerName] = useState('');
  const [joiningRoom, setJoiningRoom] = useState<string | null>(null);

  useEffect(() => {
    loadRooms();
    const interval = setInterval(loadRooms, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadRooms = async () => {
    try {
      const data = await lobbyApi.getRooms();
      setRooms(data.rooms);
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoin = async (roomCode: string) => {
    if (!playerName.trim() || playerName.trim().length < 2) {
      toast.error('Enter a name with at least 2 characters');
      return;
    }

    setJoiningRoom(roomCode);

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
        roomCode,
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
      setJoiningRoom(null);
    }
  };

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate('/')}
            className="text-gray-400 hover:text-white transition-colors"
          >
            ← Back to Home
          </button>
          <h1 className="text-2xl font-bold">Public Lobbies</h1>
          <button
            onClick={loadRooms}
            className="text-gray-400 hover:text-white transition-colors"
          >
            Refresh
          </button>
        </div>

        {/* Name Input */}
        <div className="card mb-6">
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Your Name (required to join)
          </label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Enter your name"
            className="w-full px-4 py-3 rounded-lg"
            maxLength={20}
          />
        </div>

        {/* Rooms List */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full mx-auto" />
            <p className="text-gray-400 mt-4">Loading rooms...</p>
          </div>
        ) : rooms.length === 0 ? (
          <div className="text-center py-12 card">
            <p className="text-gray-400 text-lg">No public rooms available</p>
            <p className="text-gray-500 mt-2">Create your own room to start playing!</p>
            <button
              onClick={() => navigate('/')}
              className="btn btn-primary mt-4"
            >
              Create Room
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {rooms.map((room) => (
              <div
                key={room.code}
                className="card flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xl font-bold text-indigo-400">
                      {room.code}
                    </span>
                    <span className="text-gray-400">•</span>
                    <span className="text-gray-300">{room.hostName}'s room</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {room.playerCount} / {room.maxPlayers} players
                  </p>
                </div>
                <button
                  onClick={() => handleJoin(room.code)}
                  disabled={joiningRoom === room.code || room.playerCount >= room.maxPlayers}
                  className="btn btn-primary"
                >
                  {joiningRoom === room.code
                    ? 'Joining...'
                    : room.playerCount >= room.maxPlayers
                    ? 'Full'
                    : 'Join'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
