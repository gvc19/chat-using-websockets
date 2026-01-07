# Real-Time Chat & Video Calling App

A learning project demonstrating real-time communication using WebSockets and WebRTC.

## 🎯 What This Project Teaches

- **WebSockets**: Real-time bidirectional communication using the native `ws` library
- **WebRTC**: Peer-to-peer video/audio calling
- **Signaling**: How WebRTC uses WebSockets for connection setup
- **Monorepo Structure**: Organizing frontend and backend in one repository

## 📁 Project Structure

```
realtime-app/
├── backend/
│   ├── package.json
│   └── server.js          # Express + WebSocket server
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx       # React entry point
│       ├── App.jsx         # Main app component
│       ├── index.css       # Tailwind styles
│       └── components/
│           ├── Chat.jsx    # Chat component
│           └── VideoCall.jsx # WebRTC video calling
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation & Running

#### 1. Backend Setup

```bash
cd backend
npm install
npm start
```

The backend will run on `http://localhost:3001`

#### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend will run on `http://localhost:5173` (or another port if 5173 is taken)

### Testing on Multiple Devices (Same WiFi)

1. **Find your local IP address:**
   - Mac/Linux: Run `ifconfig` and look for `inet` under your WiFi adapter
   - Windows: Run `ipconfig` and look for `IPv4 Address` under your WiFi adapter
   - Example: `192.168.1.100`

2. **Update the WebSocket URL in `frontend/src/App.jsx`:**
   ```javascript
   // Change this line:
   const WS_URL = 'ws://localhost:3001';
   
   // To your local IP:
   const WS_URL = 'ws://192.168.1.100:3001';
   ```

3. **Start the backend** (make sure it's accessible on your network)

4. **On each device:**
   - Open the frontend URL (e.g., `http://192.168.1.100:5173`)
   - Enter different usernames
   - Start chatting and calling!

## 🔧 How It Works

### WebSocket Flow (Chat)

1. User connects to WebSocket server
2. User sends `join` message with username
3. Server stores username → WebSocket mapping
4. User sends `chat` message
5. Server broadcasts to all connected users
6. All users receive and display the message

### WebRTC Flow (Video Call)

1. **Signaling Phase (via WebSocket):**
   - User A initiates call to User B
   - User A creates RTCPeerConnection and gets local media
   - User A creates an "offer" (SDP)
   - Offer sent to User B via WebSocket
   - User B creates RTCPeerConnection and gets local media
   - User B creates an "answer" (SDP)
   - Answer sent back to User A via WebSocket
   - Both users exchange ICE candidates via WebSocket

2. **Media Phase (direct peer-to-peer):**
   - Once signaling is complete, video/audio flows directly
   - Media does NOT go through the server
   - This is why WebRTC is efficient and scalable

## 📝 Key Concepts Explained

### Why WebSockets for Signaling?

- Peers need to exchange connection information (SDP, ICE candidates)
- But they don't know each other's network addresses yet
- WebSocket server acts as a "signaling server" to route messages
- Once connection is established, media bypasses the server

### Why WebRTC for Video?

- Direct peer-to-peer connection
- Low latency (no server in the middle)
- Efficient bandwidth usage
- Works through NAT/firewalls with STUN/TURN servers

## 🛠️ Technologies Used

- **Backend:**
  - Express.js - HTTP server
  - ws - Native WebSocket library (no Socket.IO)

- **Frontend:**
  - React - UI framework
  - Vite - Build tool
  - Tailwind CSS - Styling
  - WebRTC API - Peer-to-peer video/audio

## 📚 Learning Resources

- [WebSocket API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [WebRTC API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [RTCPeerConnection (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection)

## ⚠️ Important Notes

- This is a **learning project**, not production-ready
- No authentication or security measures
- No database (everything is in-memory)
- Works best on the same WiFi network
- For production, you'd need:
  - TURN servers for better NAT traversal
  - Authentication and authorization
  - Database for persistent storage
  - Error handling and reconnection logic
  - Security measures (HTTPS/WSS)

## 🐛 Troubleshooting

### Can't connect to server
- Make sure backend is running on port 3001
- Check firewall settings
- Verify the WebSocket URL in `App.jsx`

### Video not working
- Check browser permissions for camera/microphone
- Make sure both users are on the same network
- Check browser console for errors
- Some browsers require HTTPS for WebRTC (localhost is OK)

### ICE candidates failing
- This is normal in some network configurations
- Try using a TURN server for better connectivity
- Check if both devices are on the same WiFi network

## 📄 License

MIT

