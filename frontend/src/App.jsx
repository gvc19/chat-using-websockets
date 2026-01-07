/**
 * MAIN APP COMPONENT
 * 
 * This component manages:
 * 1. WebSocket connection to the backend
 * 2. User authentication (username input)
 * 3. Overall app state
 * 
 * TO RUN:
 * 1. cd frontend
 * 2. npm install
 * 3. npm run dev
 * 
 * IMPORTANT: Change the WS_URL below to your local IP address
 * to test on multiple devices on the same WiFi network.
 */

import { useState, useEffect, useRef } from 'react';
import Chat from './components/Chat.jsx';
import VideoCall from './components/VideoCall.jsx';

// ============================================================================
// WEBSOCKET CONNECTION URL
// ============================================================================
// SETUP FOR MULTIPLE DEVICES:
// 1. Choose ONE laptop to run the backend server (e.g., Laptop 1)
// 2. On that laptop, find its IP: ifconfig (Mac/Linux) or ipconfig (Windows)
// 3. Update WS_URL below to that IP address on BOTH laptops
// 4. Run backend ONLY on the chosen laptop
// 5. Run frontend on BOTH laptops
//
// Example: If Laptop 1's IP is 192.168.31.53, use:
// const WS_URL = 'ws://192.168.31.53:3001';
//
// Current detected IPs on this machine:
// - en0: 192.168.31.53 (likely primary WiFi)
// - en7: 192.168.31.34
//
// ⚠️ IMPORTANT: Use the IP of the laptop running the backend!
const WS_URL = 'ws://192.168.31.53:3001';

function App() {
  // ========================================================================
  // STATE MANAGEMENT
  // ========================================================================
  const [username, setUsername] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [ws, setWs] = useState(null);
  const [connectedUsers, setConnectedUsers] = useState([]);
  const [currentCall, setCurrentCall] = useState(null); // { from: 'username', to: 'username' }

  // ========================================================================
  // WEBSOCKET CONNECTION LIFECYCLE
  // ========================================================================
  // WebSocket lifecycle:
  // 1. Create connection: new WebSocket(url)
  // 2. Wait for 'open' event (connection established)
  // 3. Send messages: ws.send(JSON.stringify(data))
  // 4. Receive messages: ws.onmessage = (event) => { ... }
  // 5. Handle errors: ws.onerror = (error) => { ... }
  // 6. Handle close: ws.onclose = () => { ... }

  const connectWebSocket = () => {
    if (!username.trim()) {
      alert('Please enter a username');
      return;
    }

    console.log('🔌 Connecting to WebSocket:', WS_URL);
    
    // Create WebSocket connection
    // This is the native WebSocket API - no libraries needed!
    const websocket = new WebSocket(WS_URL);

    // ====================================================================
    // CONNECTION OPENED
    // ====================================================================
    // This fires when the WebSocket connection is successfully established
    websocket.onopen = () => {
      console.log('✅ WebSocket connected');
      setIsConnected(true);
      setWs(websocket);

      // Immediately send a 'join' message with our username
      websocket.send(JSON.stringify({
        type: 'join',
        username: username
      }));
    };

    // ====================================================================
    // MESSAGE RECEIVED
    // ====================================================================
    // This fires every time we receive a message from the server
    websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log('📨 Received:', message.type, message);

      switch (message.type) {
        case 'joined':
          console.log('✅ Successfully joined as:', message.username);
          break;

        case 'user-list':
          // Update the list of connected users
          setConnectedUsers(message.users);
          break;

        case 'incoming-call':
          // Another user wants to call us
          setCurrentCall({
            from: message.from,
            to: username
          });
          break;

        case 'call-error':
          alert(message.message);
          break;

        // Chat messages are handled in Chat.jsx
        // WebRTC messages are handled in VideoCall.jsx
        default:
          // Pass other messages to child components via props
          break;
      }
    };

    // ====================================================================
    // CONNECTION ERROR
    // ====================================================================
    websocket.onerror = (error) => {
      console.error('❌ WebSocket error:', error);
      alert('Failed to connect to server. Make sure the backend is running!');
    };

    // ====================================================================
    // CONNECTION CLOSED
    // ====================================================================
    websocket.onclose = () => {
      console.log('🔌 WebSocket disconnected');
      setIsConnected(false);
      setWs(null);
      setConnectedUsers([]);
    };
  };

  // ========================================================================
  // DISCONNECT HANDLER
  // ========================================================================
  const disconnect = () => {
    if (ws) {
      ws.close();
      setWs(null);
      setIsConnected(false);
      setConnectedUsers([]);
      setCurrentCall(null);
    }
  };

  // ========================================================================
  // CLEANUP ON UNMOUNT
  // ========================================================================
  // Close WebSocket when component unmounts
  useEffect(() => {
    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [ws]);

  // ========================================================================
  // RENDER
  // ========================================================================
  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-center mb-6 text-gray-800">
          Real-Time Chat & Video Calling
        </h1>

        {/* Connection Section */}
        {!isConnected ? (
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">Connect to Server</h2>
            <div className="flex gap-4">
              <input
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && connectWebSocket()}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={connectWebSocket}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                Connect
              </button>
            </div>
            <p className="mt-4 text-sm text-gray-600">
              💡 Tip: Make sure the backend server is running on port 3001.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-green-600 font-semibold">
                  ✅ Connected as: <span className="text-gray-800">{username}</span>
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  Online users: {connectedUsers.length}
                </p>
              </div>
              <button
                onClick={disconnect}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                Disconnect
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        {isConnected && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chat Section */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <Chat ws={ws} username={username} />
            </div>

            {/* Video Call Section */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <VideoCall
                ws={ws}
                username={username}
                connectedUsers={connectedUsers}
                currentCall={currentCall}
                setCurrentCall={setCurrentCall}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;

