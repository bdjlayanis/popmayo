import { Server, Socket } from 'socket.io';
import { gameManager, GameRoom, Player, GameSettings } from './gameManager.js';

export function setupGameSocket(io: Server) {
  io.on('connection', (socket: Socket) => {
    console.log(`Player connected: ${socket.id}`);

    // Create room
    socket.on('create_room', async (data: { playerName: string; settings?: Partial<GameSettings> }, callback) => {
      try {
        const { playerName, settings } = data;

        if (!playerName || playerName.trim().length < 2) {
          return callback({ error: 'Invalid player name' });
        }

        const room = gameManager.createRoom(socket.id, playerName.trim(), settings);
        socket.join(room.code);

        callback({
          success: true,
          room: serializeRoom(room),
          playerId: room.hostId,
        });

        console.log(`Room ${room.code} created by ${playerName}`);
      } catch (error) {
        console.error('Create room error:', error);
        callback({ error: 'Failed to create room' });
      }
    });

    // Join room
    socket.on('join_room', (data: { roomCode: string; playerName: string }, callback) => {
      try {
        const { roomCode, playerName } = data;

        if (!playerName || playerName.trim().length < 2) {
          return callback({ error: 'Invalid player name' });
        }

        const result = gameManager.joinRoom(roomCode.toUpperCase(), socket.id, playerName.trim());

        if (!result) {
          return callback({ error: 'Cannot join room. It may be full, in progress, or name is taken.' });
        }

        socket.join(result.room.code);

        // Notify other players
        socket.to(result.room.code).emit('player_joined', {
          player: serializePlayer(result.player),
          players: serializePlayers(result.room),
        });

        callback({
          success: true,
          room: serializeRoom(result.room),
          playerId: result.player.id,
        });

        console.log(`${playerName} joined room ${roomCode}`);
      } catch (error) {
        console.error('Join room error:', error);
        callback({ error: 'Failed to join room' });
      }
    });

    // Leave room
    socket.on('leave_room', (callback) => {
      handleLeaveRoom(socket, io);
      callback?.({ success: true });
    });

    // Update room settings (host only)
    socket.on('update_settings', (data: { settings: Partial<GameSettings> }, callback) => {
      try {
        const result = gameManager.getPlayerBySocketId(socket.id);

        if (!result || !result.player.isHost) {
          return callback({ error: 'Only host can update settings' });
        }

        const room = gameManager.updateSettings(result.room.code, data.settings);

        if (!room) {
          return callback({ error: 'Cannot update settings' });
        }

        io.to(room.code).emit('settings_updated', { settings: room.settings });
        callback({ success: true, settings: room.settings });
      } catch (error) {
        console.error('Update settings error:', error);
        callback({ error: 'Failed to update settings' });
      }
    });

    // Toggle ready status
    socket.on('toggle_ready', (callback) => {
      try {
        const result = gameManager.getPlayerBySocketId(socket.id);

        if (!result) {
          return callback({ error: 'Not in a room' });
        }

        const newReady = !result.player.isReady;
        gameManager.setPlayerReady(socket.id, newReady);

        io.to(result.room.code).emit('player_ready_changed', {
          playerId: result.player.id,
          isReady: newReady,
          players: serializePlayers(result.room),
        });

        callback({ success: true, isReady: newReady });
      } catch (error) {
        console.error('Toggle ready error:', error);
        callback({ error: 'Failed to toggle ready status' });
      }
    });

    // Start game (host only)
    socket.on('start_game', async (callback) => {
      try {
        const result = gameManager.getPlayerBySocketId(socket.id);

        if (!result || !result.player.isHost) {
          return callback({ error: 'Only host can start the game' });
        }

        if (result.room.players.size < 2) {
          return callback({ error: 'Need at least 2 players to start' });
        }

        // Load questions
        const loaded = await gameManager.loadQuestions(result.room);

        if (!loaded) {
          return callback({ error: 'Not enough questions available. Add more questions or select different categories.' });
        }

        result.room.status = 'starting';

        io.to(result.room.code).emit('game_starting', {
          totalRounds: result.room.settings.totalRounds,
        });

        callback({ success: true });

        // Start first round after delay
        setTimeout(() => {
          startNextRound(result.room, io);
        }, 3000);
      } catch (error) {
        console.error('Start game error:', error);
        callback({ error: 'Failed to start game' });
      }
    });

    // Submit answer
    socket.on('submit_answer', (data: { answer: string }, callback) => {
      try {
        const result = gameManager.getPlayerBySocketId(socket.id);

        if (!result) {
          return callback({ error: 'Not in a room' });
        }

        const answerResult = gameManager.checkAnswer(result.room, result.player.id, data.answer);

        if (!answerResult) {
          return callback({ correct: false });
        }

        if (answerResult.correct) {
          // Notify all players of the winner
          io.to(result.room.code).emit('round_won', {
            winner: {
              id: result.player.id,
              name: result.player.name,
              timeMs: answerResult.timeMs,
              points: answerResult.points,
            },
            correctAnswer: result.room.currentQuestion?.answers[0],
            leaderboard: gameManager.getLeaderboard(result.room).map(serializePlayer),
          });

          callback({ correct: true, points: answerResult.points, timeMs: answerResult.timeMs });

          // Start next round or end game after delay
          setTimeout(() => {
            if (result.room.currentRound >= result.room.settings.totalRounds) {
              endGame(result.room, io);
            } else {
              startNextRound(result.room, io);
            }
          }, 4000);
        } else {
          callback({ correct: false });
        }
      } catch (error) {
        console.error('Submit answer error:', error);
        callback({ error: 'Failed to submit answer' });
      }
    });

    // Kick player (host only)
    socket.on('kick_player', (data: { playerId: string }, callback) => {
      try {
        const result = gameManager.getPlayerBySocketId(socket.id);

        if (!result || !result.player.isHost) {
          return callback({ error: 'Only host can kick players' });
        }

        const kicked = gameManager.kickPlayer(result.room, data.playerId);

        if (!kicked) {
          return callback({ error: 'Cannot kick player' });
        }

        // Notify kicked player
        io.to(kicked.socketId).emit('kicked');

        // Notify room
        io.to(result.room.code).emit('player_left', {
          playerId: kicked.id,
          playerName: kicked.name,
          players: serializePlayers(result.room),
        });

        callback({ success: true });
      } catch (error) {
        console.error('Kick player error:', error);
        callback({ error: 'Failed to kick player' });
      }
    });

    // Play again (host only)
    socket.on('play_again', (callback) => {
      try {
        const result = gameManager.getPlayerBySocketId(socket.id);

        if (!result || !result.player.isHost) {
          return callback({ error: 'Only host can restart' });
        }

        gameManager.resetRoom(result.room);

        io.to(result.room.code).emit('game_reset', {
          room: serializeRoom(result.room),
        });

        callback({ success: true });
      } catch (error) {
        console.error('Play again error:', error);
        callback({ error: 'Failed to restart game' });
      }
    });

    // Chat message
    socket.on('chat_message', (data: { message: string }) => {
      const result = gameManager.getPlayerBySocketId(socket.id);

      if (!result || !data.message.trim()) return;

      io.to(result.room.code).emit('chat_message', {
        playerId: result.player.id,
        playerName: result.player.name,
        message: data.message.trim().substring(0, 200),
        timestamp: Date.now(),
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`Player disconnected: ${socket.id}`);
      handleLeaveRoom(socket, io);
    });
  });
}

function handleLeaveRoom(socket: Socket, io: Server) {
  const result = gameManager.leaveRoom(socket.id);

  if (result) {
    socket.leave(result.room.code);

    if (result.room.players.size > 0) {
      io.to(result.room.code).emit('player_left', {
        playerId: result.player.id,
        playerName: result.player.name,
        newHost: result.newHost ? serializePlayer(result.newHost) : null,
        players: serializePlayers(result.room),
      });
    }

    console.log(`${result.player.name} left room ${result.room.code}`);
  }
}

function startNextRound(room: GameRoom, io: Server) {
  const question = gameManager.startRound(room);

  if (!question) {
    endGame(room, io);
    return;
  }

  // Send question without answers
  io.to(room.code).emit('round_start', {
    round: room.currentRound,
    totalRounds: room.settings.totalRounds,
    question: {
      type: question.type,
      content: question.content,
      categoryName: question.categoryName,
      categoryColor: question.categoryColor,
    },
    roundTime: room.settings.roundTime,
  });

  // Schedule hint
  if (room.settings.showHints && question.hint) {
    setTimeout(() => {
      if (room.status === 'playing' && room.currentQuestion?.id === question.id) {
        io.to(room.code).emit('hint_revealed', { hint: question.hint });
      }
    }, room.settings.hintDelay * 1000);
  }

  // Schedule round timeout
  setTimeout(() => {
    if (room.status === 'playing' && room.currentQuestion?.id === question.id) {
      gameManager.endRound(room);

      io.to(room.code).emit('round_timeout', {
        correctAnswer: question.answers[0],
        leaderboard: gameManager.getLeaderboard(room).map(serializePlayer),
      });

      // Next round or end game
      setTimeout(() => {
        if (room.currentRound >= room.settings.totalRounds) {
          endGame(room, io);
        } else {
          startNextRound(room, io);
        }
      }, 4000);
    }
  }, room.settings.roundTime * 1000);
}

function endGame(room: GameRoom, io: Server) {
  gameManager.endGame(room);

  const leaderboard = gameManager.getLeaderboard(room);

  io.to(room.code).emit('game_ended', {
    leaderboard: leaderboard.map(serializePlayer),
    winner: leaderboard[0] ? serializePlayer(leaderboard[0]) : null,
    roundResults: room.roundResults.map(r => ({
      round: r.round,
      question: {
        type: r.question.type,
        content: r.question.content,
        answers: r.question.answers,
      },
      winner: r.winner,
    })),
  });
}

function serializeRoom(room: GameRoom) {
  return {
    code: room.code,
    hostId: room.hostId,
    hostName: room.hostName,
    players: serializePlayers(room),
    settings: room.settings,
    status: room.status,
    currentRound: room.currentRound,
  };
}

function serializePlayers(room: GameRoom) {
  return Array.from(room.players.values()).map(serializePlayer);
}

function serializePlayer(player: Player) {
  return {
    id: player.id,
    name: player.name,
    score: player.score,
    isHost: player.isHost,
    isReady: player.isReady,
    correctAnswers: player.correctAnswers,
  };
}
