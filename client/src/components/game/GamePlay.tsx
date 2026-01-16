import { useState, useEffect, useRef, FormEvent } from 'react';
import { socketService } from '../../lib/socket';
import { useGameStore } from '../../stores/gameStore';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export function GamePlay() {
  const {
    playerId,
    players,
    currentRound,
    totalRounds,
    currentQuestion,
    roundTime,
    timeRemaining,
    setTimeRemaining,
    hint,
    status,
    roundWinner,
    correctAnswer,
    leaderboard,
  } = useGameStore();

  const [answer, setAnswer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Timer countdown
  useEffect(() => {
    if (status === 'playing') {
      setTimeRemaining(roundTime);

      timerRef.current = setInterval(() => {
        setTimeRemaining(Math.max(0, useGameStore.getState().timeRemaining - 1));
      }, 1000);

      return () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
        }
      };
    }
  }, [status, roundTime, currentRound]);

  // Focus input when round starts
  useEffect(() => {
    if (status === 'playing') {
      setAnswer('');
      inputRef.current?.focus();
    }
  }, [status, currentRound]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!answer.trim() || status !== 'playing') return;

    setIsSubmitting(true);

    try {
      const response = await socketService.emit<{ correct: boolean; points?: number; timeMs?: number }>(
        'submit_answer',
        { answer: answer.trim() }
      );

      if (!response.correct) {
        setShake(true);
        setTimeout(() => setShake(false), 500);
        setAnswer('');
      }
    } catch (error) {
      console.error('Submit error:', error);
    } finally {
      setIsSubmitting(false);
      inputRef.current?.focus();
    }
  };

  const isWinner = roundWinner?.id === playerId;
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);

  return (
    <div className="max-w-6xl mx-auto p-4">
      {/* Round Info & Timer */}
      <div className="flex items-center justify-between mb-6">
        <div className="text-lg">
          <span className="text-gray-400">Round</span>{' '}
          <span className="font-bold">{currentRound}</span>
          <span className="text-gray-400"> / {totalRounds}</span>
        </div>

        <div
          className={clsx(
            'text-4xl font-bold font-mono',
            timeRemaining <= 5 && status === 'playing' && 'timer-critical'
          )}
        >
          {timeRemaining}
        </div>

        {currentQuestion && (
          <div
            className="px-3 py-1 rounded-full text-sm font-medium"
            style={{
              backgroundColor: currentQuestion.categoryColor + '30',
              color: currentQuestion.categoryColor,
            }}
          >
            {currentQuestion.categoryName}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* Main Game Area */}
        <div className="lg:col-span-3">
          <div className="card">
            {/* Question Display */}
            <div className="mb-6">
              {currentQuestion?.type === 'IMAGE' ? (
                <div className="flex justify-center">
                  <img
                    src={currentQuestion.content}
                    alt="Question"
                    className="max-h-96 rounded-lg object-contain"
                  />
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-2xl font-medium leading-relaxed">
                    {currentQuestion?.content}
                  </p>
                </div>
              )}
            </div>

            {/* Hint */}
            {hint && status === 'playing' && (
              <div className="mb-4 text-center">
                <span className="text-gray-400">Hint: </span>
                <span className="text-yellow-400 font-medium">{hint}</span>
              </div>
            )}

            {/* Answer Result */}
            {status === 'between_rounds' && (
              <div
                className={clsx(
                  'mb-6 p-4 rounded-lg text-center',
                  roundWinner ? 'bg-green-900/30 border border-green-700' : 'bg-red-900/30 border border-red-700'
                )}
              >
                {roundWinner ? (
                  <>
                    <p className="text-lg mb-1">
                      {isWinner ? '🎉 You got it!' : `${roundWinner.name} got it!`}
                    </p>
                    <p className="text-sm text-gray-400">
                      in {(roundWinner.timeMs / 1000).toFixed(2)}s (+{roundWinner.points} pts)
                    </p>
                  </>
                ) : (
                  <p className="text-lg">Time's up! Nobody got it.</p>
                )}
                <p className="mt-2 text-xl font-bold text-indigo-400">
                  Answer: {correctAnswer}
                </p>
              </div>
            )}

            {/* Answer Input */}
            <form onSubmit={handleSubmit}>
              <div className={clsx('relative', shake && 'animate-shake')}>
                <input
                  ref={inputRef}
                  type="text"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder={status === 'playing' ? 'Type your answer...' : 'Waiting for next round...'}
                  disabled={status !== 'playing'}
                  className="w-full px-6 py-4 text-xl rounded-xl border-2 border-gray-700 focus:border-indigo-500"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                />
                <button
                  type="submit"
                  disabled={status !== 'playing' || !answer.trim() || isSubmitting}
                  className="absolute right-2 top-1/2 -translate-y-1/2 btn btn-primary px-6"
                >
                  {isSubmitting ? '...' : 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Leaderboard Sidebar */}
        <div className="card h-fit">
          <h3 className="font-bold text-lg mb-3">Leaderboard</h3>
          <div className="space-y-2">
            {sortedPlayers.map((player, index) => (
              <div
                key={player.id}
                className={clsx(
                  'flex items-center justify-between p-2 rounded-lg',
                  player.id === playerId && 'bg-indigo-900/30 border border-indigo-700',
                  player.id === roundWinner?.id && status === 'between_rounds' && 'bg-green-900/30 border border-green-700'
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={clsx(
                      'w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold',
                      index === 0 && 'bg-yellow-500 text-yellow-900',
                      index === 1 && 'bg-gray-400 text-gray-800',
                      index === 2 && 'bg-amber-600 text-amber-900',
                      index > 2 && 'bg-gray-700 text-gray-300'
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="font-medium truncate max-w-[100px]">
                    {player.name}
                  </span>
                </div>
                <span className="font-bold text-indigo-400">{player.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
