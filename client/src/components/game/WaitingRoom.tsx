import { useState, useEffect } from 'react';
import { socketService } from '../../lib/socket';
import { useGameStore } from '../../stores/gameStore';
import { categoriesApi, Category } from '../../lib/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export function WaitingRoom() {
  const { players, settings, isHost, status, playerId } = useGameStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const data = await categoriesApi.getAll();
      setCategories(data.categories);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const handleToggleReady = async () => {
    try {
      await socketService.emit('toggle_ready', {});
    } catch (error) {
      toast.error('Failed to change ready status');
    }
  };

  const handleUpdateSettings = async (newSettings: Partial<typeof settings>) => {
    try {
      await socketService.emit('update_settings', { settings: newSettings });
    } catch (error) {
      toast.error('Failed to update settings');
    }
  };

  const handleStart = async () => {
    setIsStarting(true);
    try {
      await socketService.emit('start_game', {});
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to start game');
      setIsStarting(false);
    }
  };

  const handleKick = async (kickPlayerId: string) => {
    try {
      await socketService.emit('kick_player', { playerId: kickPlayerId });
    } catch (error) {
      toast.error('Failed to kick player');
    }
  };

  const currentPlayer = players.find(p => p.id === playerId);
  const allReady = players.length >= 2 && players.every(p => p.isReady);

  if (status === 'starting') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-bounce">🎮</div>
          <h2 className="text-3xl font-bold mb-2">Game Starting!</h2>
          <p className="text-gray-400">Get ready...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Players List */}
        <div className="lg:col-span-2">
          <div className="card">
            <h2 className="text-xl font-bold mb-4">
              Players ({players.length}/{settings.maxPlayers})
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {players.map((player) => (
                <div
                  key={player.id}
                  className={clsx(
                    'flex items-center justify-between p-3 rounded-lg border',
                    player.isReady
                      ? 'bg-green-900/20 border-green-700'
                      : 'bg-gray-800/50 border-gray-700'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={clsx(
                        'w-3 h-3 rounded-full',
                        player.isReady ? 'bg-green-500' : 'bg-gray-500'
                      )}
                    />
                    <span className="font-medium">
                      {player.name}
                      {player.isHost && (
                        <span className="ml-2 text-xs bg-indigo-600 px-2 py-0.5 rounded">
                          HOST
                        </span>
                      )}
                    </span>
                  </div>
                  {isHost && !player.isHost && (
                    <button
                      onClick={() => handleKick(player.id)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Kick
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Ready Button */}
            {!isHost && (
              <button
                onClick={handleToggleReady}
                className={clsx(
                  'btn w-full mt-4 py-3',
                  currentPlayer?.isReady ? 'btn-secondary' : 'btn-success'
                )}
              >
                {currentPlayer?.isReady ? 'Cancel Ready' : 'Ready!'}
              </button>
            )}

            {/* Start Button (Host) */}
            {isHost && (
              <button
                onClick={handleStart}
                disabled={!allReady || isStarting}
                className="btn btn-success w-full mt-4 py-3 text-lg"
              >
                {isStarting
                  ? 'Starting...'
                  : allReady
                  ? 'Start Game!'
                  : `Waiting for players (${players.filter(p => p.isReady).length}/${players.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Settings (Host Only) */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Game Settings</h2>

          {/* Round Time */}
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-1">
              Round Time: {settings.roundTime}s
            </label>
            {isHost ? (
              <input
                type="range"
                min="10"
                max="60"
                step="5"
                value={settings.roundTime}
                onChange={(e) => handleUpdateSettings({ roundTime: parseInt(e.target.value) })}
                className="w-full"
              />
            ) : (
              <div className="h-2 bg-gray-700 rounded-full">
                <div
                  className="h-full bg-indigo-600 rounded-full"
                  style={{ width: `${(settings.roundTime / 60) * 100}%` }}
                />
              </div>
            )}
          </div>

          {/* Total Rounds */}
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-1">
              Total Rounds: {settings.totalRounds}
            </label>
            {isHost ? (
              <input
                type="range"
                min="5"
                max="30"
                step="5"
                value={settings.totalRounds}
                onChange={(e) => handleUpdateSettings({ totalRounds: parseInt(e.target.value) })}
                className="w-full"
              />
            ) : (
              <div className="h-2 bg-gray-700 rounded-full">
                <div
                  className="h-full bg-indigo-600 rounded-full"
                  style={{ width: `${(settings.totalRounds / 30) * 100}%` }}
                />
              </div>
            )}
          </div>

          {/* Max Players */}
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-1">
              Max Players: {settings.maxPlayers}
            </label>
            {isHost ? (
              <input
                type="range"
                min="2"
                max="30"
                value={settings.maxPlayers}
                onChange={(e) => handleUpdateSettings({ maxPlayers: parseInt(e.target.value) })}
                className="w-full"
              />
            ) : (
              <div className="h-2 bg-gray-700 rounded-full">
                <div
                  className="h-full bg-indigo-600 rounded-full"
                  style={{ width: `${(settings.maxPlayers / 30) * 100}%` }}
                />
              </div>
            )}
          </div>

          {/* Public Room Toggle */}
          <div className="mb-4">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={settings.isPublic}
                onChange={(e) => isHost && handleUpdateSettings({ isPublic: e.target.checked })}
                disabled={!isHost}
                className="w-5 h-5 rounded"
              />
              <span className="text-sm text-gray-300">Public Room</span>
            </label>
          </div>

          {/* Show Hints Toggle */}
          <div className="mb-4">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={settings.showHints}
                onChange={(e) => isHost && handleUpdateSettings({ showHints: e.target.checked })}
                disabled={!isHost}
                className="w-5 h-5 rounded"
              />
              <span className="text-sm text-gray-300">Show Hints</span>
            </label>
          </div>

          {/* Categories */}
          {isHost && categories.length > 0 && (
            <div className="mt-6">
              <label className="block text-sm text-gray-400 mb-2">
                Categories (empty = all)
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => {
                      const newIds = settings.categoryIds.includes(category.id)
                        ? settings.categoryIds.filter(id => id !== category.id)
                        : [...settings.categoryIds, category.id];
                      handleUpdateSettings({ categoryIds: newIds });
                    }}
                    className={clsx(
                      'px-3 py-1 rounded-full text-sm font-medium transition-all',
                      settings.categoryIds.includes(category.id)
                        ? 'ring-2 ring-offset-2 ring-offset-game-card'
                        : 'opacity-60 hover:opacity-100'
                    )}
                    style={{
                      backgroundColor: category.color + '30',
                      color: category.color,
                      borderColor: category.color,
                      ...(settings.categoryIds.includes(category.id)
                        ? { ringColor: category.color }
                        : {}),
                    }}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
