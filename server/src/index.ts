import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

import { adminRouter } from './routes/admin.js';
import { categoryRouter } from './routes/categories.js';
import { questionRouter } from './routes/questions.js';
import { lobbyRouter } from './routes/lobby.js';
import { setupGameSocket } from './socket/gameSocket.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Serve uploaded files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// API Routes
app.use('/api/admin', adminRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/questions', questionRouter);
app.use('/api/lobby', lobbyRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Setup WebSocket game logic
setupGameSocket(io);

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(process.cwd(), '../client/dist')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(process.cwd(), '../client/dist/index.html'));
  });
}

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
  console.log(`🎮 Popsauce server running on port ${PORT}`);
});

export { io };
