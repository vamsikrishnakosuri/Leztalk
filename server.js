// Load environment variables from .env file
require('dotenv').config();

// Import required packages
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

// Create Express app
const app = express();
const server = http.createServer(app);

// Configure CORS to allow all origins (you can restrict this later)
app.use(cors());
app.use(express.json());

// Create Socket.io server with CORS settings
const io = new Server(server, {
  cors: {
    origin: '*', // Allow all origins for now
    methods: ['GET', 'POST']
  },
  transports: ['websocket', 'polling'] // Support both websocket and HTTP long-polling
});

// Get port from environment variable or use 3000 as default
const PORT = process.env.PORT || 3000;

// ==================== DATA STORAGE ====================
// Store all active rooms and their users
// Structure: { roomId: [{ socketId: 'abc123', userName: 'John' }, ...] }
const rooms = new Map();

// Store which room each socket is in
// Structure: { socketId: roomId }
const socketRooms = new Map();

// ==================== HELPER FUNCTIONS ====================

// Generate a unique 8-character room ID
function generateRoomId() {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

// Check if a room exists
function roomExists(roomId) {
  return rooms.has(roomId);
}

// Get all users in a room
function getRoomUsers(roomId) {
  return rooms.get(roomId) || [];
}

// Add user to a room
function addUserToRoom(roomId, socketId, userName) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, []);
  }
  
  const roomUsers = rooms.get(roomId);
  
  // Check if room is full (max 10 people)
  if (roomUsers.length >= 10) {
    return { success: false, error: 'Room is full (max 10 people)' };
  }
  
  // Add user to room
  roomUsers.push({ socketId, userName });
  socketRooms.set(socketId, roomId);
  
  console.log(`✅ User "${userName}" (${socketId}) joined room ${roomId}`);
  console.log(`   Room now has ${roomUsers.length} user(s)`);
  
  return { success: true };
}

// Remove user from their room
function removeUserFromRoom(socketId) {
  const roomId = socketRooms.get(socketId);
  
  if (!roomId) {
    return null;
  }
  
  const roomUsers = rooms.get(roomId);
  if (!roomUsers) {
    return null;
  }
  
  // Find and remove the user
  const userIndex = roomUsers.findIndex(user => user.socketId === socketId);
  if (userIndex === -1) {
    return null;
  }
  
  const user = roomUsers[userIndex];
  roomUsers.splice(userIndex, 1);
  socketRooms.delete(socketId);
  
  console.log(`❌ User "${user.userName}" (${socketId}) left room ${roomId}`);
  console.log(`   Room now has ${roomUsers.length} user(s)`);
  
  // If room is empty, delete it
  if (roomUsers.length === 0) {
    rooms.delete(roomId);
    console.log(`🗑️  Room ${roomId} deleted (empty)`);
  }
  
  return { roomId, userName: user.userName };
}

// ==================== HTTP ENDPOINTS ====================

// Basic health check endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'WebRTC Signaling Server is running! 🚀',
    activeRooms: rooms.size,
    timestamp: new Date().toISOString()
  });
});

// Get server stats (for debugging)
app.get('/stats', (req, res) => {
  const roomStats = Array.from(rooms.entries()).map(([roomId, users]) => ({
    roomId,
    userCount: users.length,
    users: users.map(u => ({ userName: u.userName, socketId: u.socketId }))
  }));
  
  res.json({
    activeRooms: rooms.size,
    totalUsers: socketRooms.size,
    rooms: roomStats
  });
});

// ==================== SOCKET.IO EVENTS ====================

io.on('connection', (socket) => {
  console.log(`🔌 New connection: ${socket.id}`);
  
  // ===== CREATE ROOM =====
  socket.on('create-room', (data, callback) => {
    const { userName } = data;
    const roomId = generateRoomId();
    
    // Create room and add creator as first user
    const result = addUserToRoom(roomId, socket.id, userName);
    
    if (result.success) {
      // Join the socket.io room (for easy broadcasting)
      socket.join(roomId);
      
      console.log(`🎉 Room created: ${roomId} by ${userName}`);
      
      // Send confirmation back to creator
      if (callback) {
        callback({ success: true, roomId });
      } else {
        socket.emit('room-created', { roomId });
      }
    } else {
      if (callback) {
        callback({ success: false, error: result.error });
      }
    }
  });
  
  // ===== JOIN ROOM =====
  socket.on('join-room', (data, callback) => {
    const { roomId, userName } = data;
    
    // Check if room exists
    if (!roomExists(roomId)) {
      console.log(`⚠️  User "${userName}" tried to join non-existent room ${roomId}`);
      if (callback) {
        callback({ success: false, error: 'Room does not exist' });
      }
      return;
    }
    
    // Get existing users before adding new user
    const existingUsers = getRoomUsers(roomId);
    
    // Add user to room
    const result = addUserToRoom(roomId, socket.id, userName);
    
    if (!result.success) {
      if (callback) {
        callback({ success: false, error: result.error });
      }
      return;
    }
    
    // Join the socket.io room
    socket.join(roomId);
    
    // Send existing users to the new user
    socket.emit('existing-users', existingUsers);
    
    // Notify other users in the room about the new user
    socket.to(roomId).emit('user-joined', {
      socketId: socket.id,
      userName
    });
    
    // Send success confirmation
    if (callback) {
      callback({ success: true, roomId });
    }
  });
  
  // ===== LEAVE ROOM =====
  socket.on('leave-room', (data) => {
    const result = removeUserFromRoom(socket.id);
    
    if (result) {
      const { roomId, userName } = result;
      
      // Leave the socket.io room
      socket.leave(roomId);
      
      // Notify other users
      socket.to(roomId).emit('user-left', {
        socketId: socket.id,
        userName
      });
    }
  });
  
  // ===== WEBRTC SIGNALING: OFFER =====
  socket.on('offer', (data) => {
    const { to, offer } = data;
    const roomId = socketRooms.get(socket.id);
    
    if (!roomId) {
      console.log(`⚠️  Socket ${socket.id} tried to send offer but not in any room`);
      return;
    }
    
    // Get sender's info
    const roomUsers = getRoomUsers(roomId);
    const sender = roomUsers.find(user => user.socketId === socket.id);
    
    console.log(`📤 Forwarding offer from ${sender?.userName || socket.id} to ${to}`);
    
    // Forward the offer to the specific user
    io.to(to).emit('offer', {
      from: socket.id,
      userName: sender?.userName || 'Unknown',
      offer
    });
  });
  
  // ===== WEBRTC SIGNALING: ANSWER =====
  socket.on('answer', (data) => {
    const { to, answer } = data;
    
    console.log(`📥 Forwarding answer from ${socket.id} to ${to}`);
    
    // Forward the answer to the specific user
    io.to(to).emit('answer', {
      from: socket.id,
      answer
    });
  });
  
  // ===== WEBRTC SIGNALING: ICE CANDIDATE =====
  socket.on('ice-candidate', (data) => {
    const { to, candidate } = data;
    
    console.log(`🧊 Forwarding ICE candidate from ${socket.id} to ${to}`);
    
    // Forward the ICE candidate to the specific user
    io.to(to).emit('ice-candidate', {
      from: socket.id,
      candidate
    });
  });
  
  // ===== CHAT MESSAGE =====
  socket.on('chat-message', (data) => {
    const { roomId, message, userName } = data;
    
    if (!roomExists(roomId)) {
      console.log(`⚠️  Chat message sent to non-existent room ${roomId}`);
      return;
    }
    
    console.log(`💬 Chat message in ${roomId} from ${userName}: ${message}`);
    
    // Broadcast message to all users in the room (including sender)
    io.to(roomId).emit('chat-message', {
      from: socket.id,
      userName,
      message,
      timestamp: new Date().toISOString()
    });
  });
  
  // ===== DISCONNECT =====
  socket.on('disconnect', () => {
    console.log(`🔌 Disconnected: ${socket.id}`);
    
    // Remove user from their room
    const result = removeUserFromRoom(socket.id);
    
    if (result) {
      const { roomId, userName } = result;
      
      // Notify other users
      socket.to(roomId).emit('user-left', {
        socketId: socket.id,
        userName
      });
    }
  });
  
  // ===== ERROR HANDLING =====
  socket.on('error', (error) => {
    console.error(`❌ Socket error for ${socket.id}:`, error);
  });
});

// ==================== START SERVER ====================

server.listen(PORT, () => {
  console.log('');
  console.log('='.repeat(50));
  console.log('🚀 WebRTC Signaling Server is running!');
  console.log('='.repeat(50));
  console.log(`📡 Port: ${PORT}`);
  console.log(`🌍 Local: http://localhost:${PORT}`);
  console.log(`⏰ Started: ${new Date().toLocaleString()}`);
  console.log('='.repeat(50));
  console.log('');
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('👋 SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('✅ HTTP server closed');
  });
});
