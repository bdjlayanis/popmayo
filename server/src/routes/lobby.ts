import { Router } from 'express';
import { gameManager } from '../socket/gameManager.js';

export const lobbyRouter = Router();

// Get public rooms
lobbyRouter.get('/rooms', (req, res) => {
  try {
    const rooms = gameManager.getPublicRooms();
    res.json({ rooms });
  } catch (error) {
    console.error('Get rooms error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Check if room exists
lobbyRouter.get('/rooms/:code', (req, res) => {
  try {
    const { code } = req.params;
    const room = gameManager.getRoom(code.toUpperCase());

    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    res.json({
      code: room.code,
      hostName: room.hostName,
      playerCount: room.players.size,
      maxPlayers: room.settings.maxPlayers,
      isPublic: room.settings.isPublic,
      status: room.status,
    });
  } catch (error) {
    console.error('Get room error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});
