import { socketService } from '../../lib/socket';
import { useGameStore } from '../../stores/gameStore';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export function GameResults() {
  const navigate = useNavigate();
  const { playerId, isHost, leaderboard, roundResults, reset } = useGameStore();

  const handlePlayAgain = async () => {
    try {
      await socketService.emit('play_again', {});
    } catch (error) {
      toast.error('Failed to restart game');
    }
  };

  const handleLeave = () => {
    socketService.emit('leave_room', {}).catch(console.error);
    socketService.disconnect();
    reset();
    navigate('/');
  };

  const winner = leaderboard[0];
  const currentPlayerRank = leaderboard.findIndex((p) => p.id === playerId) + 1;

  return (
    <div className="max-w-4xl mx-auto p-4">
      {/* Winner Announcement */}
      <div className="text-center mb-8">
        <div className="text-6xl mb-4">🏆</div>
        <h1 className="text-4xl font-bold mb-2">
          {winner?.id === playerId ? 'You Won!' : `${winner?.name} Wins!`}
        </h1>
        <p className="text-gray-400 text-lg">
          with {winner?.score} points and {winner?.correctAnswers} correct answers
        </p>
      </div>

      {/* Your Result */}
      {winner?.id !== playerId && (
        <div className="card mb-6 text-center">
          <p className="text-gray-400 mb-1">You placed</p>
          <p className="text-4xl font-bold text-indigo-400">
            #{currentPlayerRank}
          </p>
          <p className="text-gray-400 mt-1">
            with {leaderboard.find((p) => p.id === playerId)?.score} points
          </p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Final Leaderboard */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Final Standings</h2>
          <div className="space-y-2">
            {leaderboard.map((player, index) => (
              <div
                key={player.id}
                className={clsx(
                  'flex items-center justify-between p-3 rounded-lg',
                  player.id === playerId && 'bg-indigo-900/30 border border-indigo-700',
                  index === 0 && player.id !== playerId && 'bg-yellow-900/20 border border-yellow-700'
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={clsx(
                      'w-8 h-8 rounded-full flex items-center justify-center font-bold',
                      index === 0 && 'bg-yellow-500 text-yellow-900',
                      index === 1 && 'bg-gray-400 text-gray-800',
                      index === 2 && 'bg-amber-600 text-amber-900',
                      index > 2 && 'bg-gray-700 text-gray-300'
                    )}
                  >
                    {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                  </span>
                  <div>
                    <p className="font-medium">{player.name}</p>
                    <p className="text-sm text-gray-400">
                      {player.correctAnswers} correct
                    </p>
                  </div>
                </div>
                <span className="text-xl font-bold text-indigo-400">{player.score}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Round Summary */}
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Round Summary</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {roundResults.map((result) => (
              <div
                key={result.round}
                className="flex items-center justify-between p-2 rounded-lg bg-gray-800/50"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-400">Round {result.round}</p>
                  <p className="font-medium truncate">{result.question.answers[0]}</p>
                </div>
                {result.winner ? (
                  <div className="text-right ml-4">
                    <p className="text-sm text-green-400">{result.winner.name}</p>
                    <p className="text-xs text-gray-500">
                      {(result.winner.time / 1000).toFixed(2)}s
                    </p>
                  </div>
                ) : (
                  <span className="text-sm text-gray-500">No winner</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-center gap-4 mt-8">
        {isHost && (
          <button onClick={handlePlayAgain} className="btn btn-primary px-8 py-3">
            Play Again
          </button>
        )}
        <button onClick={handleLeave} className="btn btn-secondary px-8 py-3">
          Leave Game
        </button>
      </div>
    </div>
  );
}
