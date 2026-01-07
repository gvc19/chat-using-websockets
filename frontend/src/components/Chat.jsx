/**
 * CHAT COMPONENT
 * 
 * This component handles:
 * 1. Displaying chat messages
 * 2. Sending chat messages via WebSocket
 * 
 * HOW IT WORKS:
 * - Receives WebSocket connection as a prop
 * - Listens for 'chat' messages from the server
 * - Sends 'chat' messages to the server
 * - Server broadcasts messages to all connected users
 */

import { useState, useEffect, useRef } from 'react';

function Chat({ ws, username }) {
  // ========================================================================
  // STATE MANAGEMENT
  // ========================================================================
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);

  // ========================================================================
  // AUTO-SCROLL TO BOTTOM
  // ========================================================================
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // ========================================================================
  // WEBSOCKET MESSAGE LISTENER
  // ========================================================================
  // This effect sets up a listener for incoming WebSocket messages
  // We filter for 'chat' type messages and add them to our messages array
  useEffect(() => {
    if (!ws) return;

    // Create a message handler function
    const handleMessage = (event) => {
      const message = JSON.parse(event.data);

      // Only handle chat messages in this component
      if (message.type === 'chat') {
        setMessages((prev) => [...prev, message]);
      }
    };

    // Add the event listener
    ws.addEventListener('message', handleMessage);

    // Cleanup: remove listener when component unmounts or ws changes
    return () => {
      ws.removeEventListener('message', handleMessage);
    };
  }, [ws]);

  // ========================================================================
  // SEND MESSAGE HANDLER
  // ========================================================================
  // When user types a message and hits Enter or clicks Send:
  // 1. Create a JSON message with type 'chat'
  // 2. Send it via WebSocket
  // 3. Clear the input field
  const sendMessage = () => {
    if (!inputText.trim() || !ws) return;

    // Create the message object
    const message = {
      type: 'chat',
      text: inputText.trim()
    };

    // Send via WebSocket
    // The server will broadcast this to all connected users
    ws.send(JSON.stringify(message));

    // Clear input
    setInputText('');
  };

  // ========================================================================
  // RENDER
  // ========================================================================
  return (
    <div className="flex flex-col h-[600px]">
      <h2 className="text-xl font-semibold mb-4 text-gray-800">Chat</h2>

      {/* Messages Display */}
      <div className="flex-1 overflow-y-auto mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
        {messages.length === 0 ? (
          <p className="text-gray-500 text-center">No messages yet. Start chatting!</p>
        ) : (
          messages.map((msg, index) => (
            <div
              key={index}
              className={`mb-3 ${
                msg.username === username ? 'text-right' : 'text-left'
              }`}
            >
              <div
                className={`inline-block max-w-[80%] p-3 rounded-lg ${
                  msg.username === username
                    ? 'bg-blue-500 text-white'
                    : 'bg-white text-gray-800 border border-gray-300'
                }`}
              >
                <div className="font-semibold text-sm mb-1">
                  {msg.username === username ? 'You' : msg.username}
                </div>
                <div>{msg.text}</div>
                {msg.timestamp && (
                  <div className="text-xs mt-1 opacity-70">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Type a message..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={sendMessage}
          disabled={!inputText.trim()}
          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default Chat;

