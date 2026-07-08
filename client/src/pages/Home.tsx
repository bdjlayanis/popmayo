import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { socketService } from '../lib/socket';
import { useGameStore } from '../stores/gameStore';
import { useProfileStore } from '../stores/profileStore';
import toast from 'react-hot-toast';

export function Home() {
  const navigate = useNavigate();
  const { setPlayer, setRoom } = useGameStore();
  const { username, avatarUrl, setUsername, setAvatarUrl } = useProfileStore();

  const [playerName, setPlayerName] = useState(username || '');
  const [avatar, setAvatar] = useState(avatarUrl || '');
  const [roomCode, setRoomCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [publicRooms, setPublicRooms] = useState<Array<{
    code: string;
    hostName: string;
    playerCount: number;
    status: string;
    roomName?: string;
  }>>([]);

  useEffect(() => {
    setPlayerName(username || '');
    setAvatar(avatarUrl || '');
  }, [username, avatarUrl]);

  useEffect(() => {
    // Fetch public rooms
    const fetchRooms = async () => {
      try {
        const response = await fetch('/api/lobby/rooms');
        const data = await response.json();
        setPublicRooms(data.rooms || []);
      } catch (error) {
        console.error('Failed to fetch rooms:', error);
      }
    };

    fetchRooms();
    const interval = setInterval(fetchRooms, 5000); // Refresh every 5 seconds

    return () => clearInterval(interval);
  }, []);

  const saveProfile = () => {
    if (playerName.trim().length >= 2) {
      setUsername(playerName.trim());
      setAvatarUrl(avatar.trim());
      setShowProfileEdit(false);
      toast.success('Profil sauvegardé');
    } else {
      toast.error('Le nom doit contenir au moins 2 caractères');
    }
  };

  const handleCreatePublic = async () => {
    const finalName = playerName.trim() || `Guest${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;

    setIsCreating(true);

    try {
      socketService.connect();

      const response = await socketService.emit<{
        success: boolean;
        room: any;
        playerId: string;
      }>('create_room', { playerName: finalName, isPublic: true });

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
      toast.error(error instanceof Error ? error.message : 'Échec de création du salon');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCreatePrivate = async () => {
    const finalName = playerName.trim() || `Guest${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;

    setIsCreating(true);

    try {
      socketService.connect();

      const response = await socketService.emit<{
        success: boolean;
        room: any;
        playerId: string;
      }>('create_room', { playerName: finalName, isPublic: false });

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
      toast.error(error instanceof Error ? error.message : 'Échec de création du salon');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async (code?: string) => {
    const finalName = playerName.trim() || `Guest${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
    const finalCode = code || roomCode.trim();

    if (!finalCode || finalCode.length !== 4) {
      toast.error('Entre un code de salon valide (4 caractères)');
      return;
    }

    setIsJoining(true);

    try {
      socketService.connect();

      const response = await socketService.emit<{
        success: boolean;
        room: any;
        playerId: string;
      }>('join_room', {
        roomCode: finalCode.toUpperCase(),
        playerName: finalName,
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
      toast.error(error instanceof Error ? error.message : 'Échec de connexion au salon');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-gray-900 via-indigo-900 to-purple-900">
      <div className="w-full max-w-2xl">
        {/* Logo/Title */}
        <div className="text-center mb-12">
          <h1 className="text-6xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent mb-3">
            PopSauce
          </h1>
          <p className="text-gray-300 text-lg">Devine plus vite que tes amis !</p>
        </div>

        {/* Profile Section */}
        <div className="card mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-2xl font-bold text-white overflow-hidden">
                {avatar ? (
                  <img src={avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  playerName.charAt(0).toUpperCase() || '?'
                )}
              </div>

              {/* Username Display */}
              <div>
                <div className="text-xl font-bold text-white">
                  {playerName || 'Joueur anonyme'}
                </div>
                <button
                  onClick={() => setShowProfileEdit(!showProfileEdit)}
                  className="text-sm text-indigo-400 hover:text-indigo-300"
                >
                  {showProfileEdit ? 'Annuler' : 'Modifier le profil'}
                </button>
              </div>
            </div>
          </div>

          {/* Profile Edit Form */}
          {showProfileEdit && (
            <div className="mt-4 pt-4 border-t border-gray-700 space-y-3">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Nom d'utilisateur</label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Entre ton nom"
                  className="w-full px-4 py-2 rounded-lg"
                  maxLength={20}
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">URL de l'avatar (optionnel)</label>
                <input
                  type="text"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  placeholder="https://exemple.com/avatar.jpg"
                  className="w-full px-4 py-2 rounded-lg"
                />
              </div>
              <button
                onClick={saveProfile}
                className="btn btn-primary w-full"
              >
                Sauvegarder le profil
              </button>
            </div>
          )}
        </div>

        {/* Main Actions Card */}
        <div className="card">
          {/* Create Room Buttons */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <button
              onClick={handleCreatePublic}
              disabled={isCreating || isJoining}
              className="btn btn-primary py-4 text-lg font-semibold"
            >
              {isCreating ? 'Création...' : 'Salon Public'}
            </button>
            <button
              onClick={handleCreatePrivate}
              disabled={isCreating || isJoining}
              className="btn btn-secondary py-4 text-lg font-semibold"
            >
              {isCreating ? 'Création...' : 'Salon Privé'}
            </button>
          </div>

          {/* Divider */}
          <div className="flex items-center my-6">
            <div className="flex-1 border-t border-gray-700" />
            <span className="px-4 text-gray-500 text-sm">ou rejoindre un salon</span>
            <div className="flex-1 border-t border-gray-700" />
          </div>

          {/* Join Room */}
          <div className="flex gap-3">
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="CODE"
              className="flex-1 px-4 py-3 rounded-lg text-lg uppercase tracking-widest text-center font-bold"
              maxLength={4}
            />
            <button
              onClick={() => handleJoin()}
              disabled={isCreating || isJoining}
              className="btn btn-primary px-8 py-3 text-lg"
            >
              {isJoining ? '...' : 'Rejoindre'}
            </button>
          </div>

        </div>

        {/* Public Rooms List */}
        {publicRooms.length > 0 && (
          <div className="card mt-6">
            <h3 className="text-lg font-bold mb-4">Salons publics ({publicRooms.length})</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {publicRooms.map((room) => (
                <div
                  key={room.code}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-800/50 hover:bg-gray-800 transition-colors"
                >
                  <div className="flex-1">
                    <div className="font-medium">{room.roomName || `Salon de ${room.hostName}`}</div>
                    <div className="text-sm text-gray-400">
                      {room.playerCount} joueur{room.playerCount > 1 ? 's' : ''} • Code: {room.code}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      handleJoin(room.code);
                    }}
                    disabled={isCreating || isJoining}
                    className="btn btn-primary px-4 py-2"
                  >
                    Rejoindre
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Admin Link */}
        <div className="text-center mt-6">
          <button
            onClick={() => navigate('/admin/login')}
            className="text-gray-500 hover:text-gray-400 text-sm transition-colors"
          >
            Panneau d'administration
          </button>
        </div>
      </div>
    </div>
  );
}
