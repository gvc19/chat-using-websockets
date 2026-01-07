/**
 * REAL-TIME CHAT + VIDEO CALLING BACKEND
 * 
 * This server handles:
 * 1. WebSocket connections for chat messages
 * 2. WebRTC signaling (offer/answer/ICE candidates) for video calls
 * 
 * IMPORTANT: This is a LEARNING project. Everything is explicit and commented.
 * 
 * TO RUN:
 * 1. cd backend
 * 2. npm install
 * 3. npm start
 * 
 * The server will run on http://localhost:3001
 * WebSocket server will run on ws://localhost:3001
 */

import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';

// ============================================================================
// EXPRESS HTTP SERVER SETUP
// ============================================================================
// We create an Express app to handle HTTP requests
// Then we create an HTTP server from it so we can attach WebSocket server
const app = express();
const httpServer = createServer(app);

// Enable CORS for all routes (needed for frontend to connect)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Simple health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// ============================================================================
// WEBSOCKET SERVER SETUP
// ============================================================================
// Create WebSocket server attached to the HTTP server
// This allows WebSocket connections on the same port as HTTP
const wss = new WebSocketServer({ server: httpServer });

// ============================================================================
// IN-MEMORY USER STORAGE
// ============================================================================
// Map username -> WebSocket connection
// This is how we route messages to specific users
// In production, you'd use a database, but for learning we keep it simple
const users = new Map();

// ============================================================================
// MESSAGE TYPES (JSON format)
// ============================================================================
// All messages are JSON with a 'type' field:
// - 'join': User connects with a username
// - 'chat': Broadcast chat message to all users
// - 'call-user': Request to start a video call with another user
// - 'webrtc-offer': WebRTC offer (from caller to callee)
// - 'webrtc-answer': WebRTC answer (from callee to caller)
// - 'webrtc-ice-candidate': ICE candidate for NAT traversal
// - 'user-list': List of all connected users

// ============================================================================
// WEBSOCKET CONNECTION HANDLER
// ============================================================================
wss.on('connection', (ws, req) => {
  console.log('🔌 New WebSocket connection established');
  
  let currentUsername = null; // Track which user this connection belongs to

  // ========================================================================
  // MESSAGE HANDLER
  // ========================================================================
  // This runs every time we receive a message from a client
  ws.on('message', (data) => {
    try {
      // Parse the JSON message
      const message = JSON.parse(data.toString());
      console.log('📨 Received message:', message.type, message);

      // Handle different message types
      switch (message.type) {
        case 'join':
          handleJoin(ws, message);
          break;
        
        case 'chat':
          handleChat(message);
          break;
        
        case 'call-user':
          handleCallUser(message);
          break;
        
        case 'webrtc-offer':
          handleWebRTCOffer(message);
          break;
        
        case 'webrtc-answer':
          handleWebRTCAnswer(message);
          break;
        
        case 'webrtc-ice-candidate':
          handleWebRTCIceCandidate(message);
          break;
        
        default:
          console.warn('⚠️ Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('❌ Error parsing message:', error);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format'
      }));
    }
  });

  // ========================================================================
  // JOIN HANDLER
  // ========================================================================
  // When a user connects, they send a 'join' message with their username
  function handleJoin(ws, message) {
    const username = message.username;
    
    if (!username) {
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Username is required'
      }));
      return;
    }

    // Check if username is already taken
    if (users.has(username)) {
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Username already taken'
      }));
      return;
    }

    // Store the connection
    currentUsername = username;
    users.set(username, ws);
    console.log(`✅ User "${username}" joined. Total users: ${users.size}`);

    // Send confirmation to the user
    ws.send(JSON.stringify({
      type: 'joined',
      username: username,
      message: 'Successfully connected'
    }));

    // Broadcast updated user list to everyone
    broadcastUserList();
  }

  // ========================================================================
  // CHAT HANDLER
  // ========================================================================
  // Broadcast chat messages to ALL connected users
  function handleChat(message) {
    if (!currentUsername) {
      console.warn('⚠️ Chat message from unauthenticated user');
      return;
    }

    // Create the chat message with sender info
    const chatMessage = {
      type: 'chat',
      username: currentUsername,
      text: message.text,
      timestamp: new Date().toISOString()
    };

    // Broadcast to all users
    broadcastToAll(chatMessage);
    console.log(`💬 Chat from ${currentUsername}: ${message.text}`);
  }

  // ========================================================================
  // CALL USER HANDLER
  // ========================================================================
  // When user A wants to call user B, we route the call request
  function handleCallUser(message) {
    const { from, to } = message;

    if (!users.has(to)) {
      // User not found, notify the caller
      const callerWs = users.get(from);
      if (callerWs) {
        callerWs.send(JSON.stringify({
          type: 'call-error',
          message: `User "${to}" is not online`
        }));
      }
      return;
    }

    // Route the call request to the target user
    const targetWs = users.get(to);
    targetWs.send(JSON.stringify({
      type: 'incoming-call',
      from: from
    }));

    console.log(`📞 Call request: ${from} -> ${to}`);
  }

  // ========================================================================
  // WEBRTC OFFER HANDLER
  // ========================================================================
  // WebRTC signaling: The caller creates an "offer" and sends it to the callee
  // The offer contains SDP (Session Description Protocol) information
  // This tells the callee what media capabilities the caller has
  function handleWebRTCOffer(message) {
    const { from, to, offer } = message;

    if (!users.has(to)) {
      console.warn(`⚠️ Cannot send offer: User "${to}" not found`);
      return;
    }

    // Route the offer to the target user
    const targetWs = users.get(to);
    targetWs.send(JSON.stringify({
      type: 'webrtc-offer',
      from: from,
      offer: offer
    }));

    console.log(`📤 WebRTC offer: ${from} -> ${to}`);
  }

  // ========================================================================
  // WEBRTC ANSWER HANDLER
  // ========================================================================
  // WebRTC signaling: The callee responds with an "answer"
  // The answer contains SDP information about the callee's media capabilities
  function handleWebRTCAnswer(message) {
    const { from, to, answer } = message;

    if (!users.has(to)) {
      console.warn(`⚠️ Cannot send answer: User "${to}" not found`);
      return;
    }

    // Route the answer back to the caller
    const targetWs = users.get(to);
    targetWs.send(JSON.stringify({
      type: 'webrtc-answer',
      from: from,
      answer: answer
    }));

    console.log(`📥 WebRTC answer: ${from} -> ${to}`);
  }

  // ========================================================================
  // WEBRTC ICE CANDIDATE HANDLER
  // ========================================================================
  // WebRTC signaling: ICE (Interactive Connectivity Establishment) candidates
  // These are network addresses that help peers find each other through NAT/firewalls
  // Multiple candidates are exchanged until a working connection is found
  function handleWebRTCIceCandidate(message) {
    const { from, to, candidate } = message;

    if (!users.has(to)) {
      console.warn(`⚠️ Cannot send ICE candidate: User "${to}" not found`);
      return;
    }

    // Route the ICE candidate to the target user
    const targetWs = users.get(to);
    targetWs.send(JSON.stringify({
      type: 'webrtc-ice-candidate',
      from: from,
      candidate: candidate
    }));

    console.log(`🧊 ICE candidate: ${from} -> ${to}`);
  }

  // ========================================================================
  // BROADCAST HELPERS
  // ========================================================================
  // Send a message to all connected users
  function broadcastToAll(message) {
    const messageStr = JSON.stringify(message);
    users.forEach((ws) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(messageStr);
      }
    });
  }

  // Send updated user list to everyone
  function broadcastUserList() {
    const userList = Array.from(users.keys());
    const message = {
      type: 'user-list',
      users: userList
    };
    broadcastToAll(message);
  }

  // ========================================================================
  // DISCONNECTION HANDLER
  // ========================================================================
  // When a user disconnects, clean up their connection
  ws.on('close', () => {
    console.log(`🔌 WebSocket connection closed${currentUsername ? ` for user "${currentUsername}"` : ''}`);
    
    if (currentUsername) {
      users.delete(currentUsername);
      console.log(`👋 User "${currentUsername}" left. Remaining users: ${users.size}`);
      
      // Notify everyone about the updated user list
      broadcastUserList();
    }
  });

  // Handle errors
  ws.on('error', (error) => {
    console.error('❌ WebSocket error:', error);
  });
});

// ============================================================================
// START SERVER
// ============================================================================
const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
  console.log('🚀 Server started!');
  console.log(`📡 HTTP server: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket server: ws://localhost:${PORT}`);
  console.log('\n💡 TIP: To test on another device on the same WiFi:');
  console.log('   1. Find your local IP: ifconfig (Mac/Linux) or ipconfig (Windows)');
  console.log(`   2. Connect to: ws://YOUR_LOCAL_IP:${PORT}`);
});

