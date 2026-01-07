/**
 * VIDEO CALL COMPONENT
 * 
 * This component handles:
 * 1. WebRTC peer-to-peer video calling
 * 2. WebSocket signaling (offer/answer/ICE candidates)
 * 
 * HOW WEBRTC WORKS:
 * 
 * 1. SIGNALING (via WebSocket):
 *    - User A wants to call User B
 *    - User A creates an RTCPeerConnection
 *    - User A gets local media stream (camera/mic)
 *    - User A creates an "offer" (SDP - Session Description Protocol)
 *    - Offer is sent to User B via WebSocket
 *    - User B receives offer, creates RTCPeerConnection
 *    - User B gets local media stream
 *    - User B creates an "answer" (SDP)
 *    - Answer is sent back to User A via WebSocket
 *    - Both users exchange ICE candidates (network addresses)
 * 
 * 2. MEDIA FLOW (direct peer-to-peer):
 *    - Once signaling is complete, video/audio flows DIRECTLY
 *    - between User A and User B
 *    - The server is NOT involved in media transfer
 *    - This is why WebRTC is efficient and scalable
 * 
 * WHY SIGNALING VIA WEBSOCKET?
 * - Peers need to exchange SDP and ICE candidates
 * - But they don't know each other's addresses yet
 * - WebSocket server acts as a "signaling server"
 * - It routes signaling messages between peers
 * - Once connection is established, media bypasses the server
 */

import { useState, useEffect, useRef } from 'react';

function VideoCall({ ws, username, connectedUsers, currentCall, setCurrentCall }) {
  // ========================================================================
  // STATE MANAGEMENT
  // ========================================================================
  const [callTarget, setCallTarget] = useState('');
  const [isInCall, setIsInCall] = useState(false);
  const [callStatus, setCallStatus] = useState('');

  // ========================================================================
  // WEBRTC REFERENCES
  // ========================================================================
  // These refs hold our WebRTC objects and video elements
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);

  // ========================================================================
  // GET USER MEDIA (CAMERA/MIC)
  // ========================================================================
  // This function requests access to the user's camera and microphone
  // Returns a MediaStream object that we can attach to a video element
  const getUserMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      return stream;
    } catch (error) {
      console.error('❌ Error accessing media devices:', error);
      alert('Failed to access camera/microphone. Please check permissions.');
      return null;
    }
  };

  // ========================================================================
  // CREATE PEER CONNECTION
  // ========================================================================
  // RTCPeerConnection is the core WebRTC object
  // It handles the peer-to-peer connection, media streams, and ICE candidates
  const createPeerConnection = () => {
    // Create RTCPeerConnection with STUN servers
    // STUN servers help peers discover their public IP addresses
    // (In production, you'd also use TURN servers for NAT traversal)
    const configuration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };

    const pc = new RTCPeerConnection(configuration);

    // ====================================================================
    // ICE CANDIDATE HANDLER
    // ====================================================================
    // When RTCPeerConnection finds a network path (ICE candidate),
    // we need to send it to the other peer via WebSocket
    // The other peer will add it to their RTCPeerConnection
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('🧊 ICE candidate generated:', event.candidate);
        
        // Send ICE candidate to the other peer via WebSocket
        // We need to know who we're calling - this is stored in callTarget
        if (callTarget && ws) {
          ws.send(JSON.stringify({
            type: 'webrtc-ice-candidate',
            from: username,
            to: callTarget,
            candidate: event.candidate
          }));
        }
      } else {
        console.log('✅ ICE gathering complete');
      }
    };

    // ====================================================================
    // TRACK HANDLER
    // ====================================================================
    // When we receive a media track from the remote peer,
    // attach it to the remote video element
    pc.ontrack = (event) => {
      console.log('📹 Received remote track:', event.track.kind);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    // ====================================================================
    // CONNECTION STATE HANDLER
    // ====================================================================
    // Monitor the connection state
    pc.onconnectionstatechange = () => {
      console.log('🔗 Connection state:', pc.connectionState);
      setCallStatus(pc.connectionState);
    };

    return pc;
  };

  // ========================================================================
  // START CALL (CALLER)
  // ========================================================================
  // This function is called when the current user initiates a call
  const startCall = async () => {
    if (!callTarget.trim()) {
      alert('Please enter a username to call');
      return;
    }

    if (callTarget === username) {
      alert('You cannot call yourself!');
      return;
    }

    if (!connectedUsers.includes(callTarget)) {
      alert(`User "${callTarget}" is not online`);
      return;
    }

    setCallStatus('Starting call...');
    setIsInCall(true);

    // 1. Get local media stream
    const stream = await getUserMedia();
    if (!stream) {
      setIsInCall(false);
      return;
    }

    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    // 2. Create peer connection
    const pc = createPeerConnection();
    peerConnectionRef.current = pc;

    // 3. Add local tracks to peer connection
    // This makes our video/audio available to the remote peer
    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    // 4. Create offer
    // The offer contains SDP (Session Description Protocol) information
    // It describes what media we want to send/receive
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      console.log('📤 Sending offer to:', callTarget);

      // 5. Send offer via WebSocket
      ws.send(JSON.stringify({
        type: 'webrtc-offer',
        from: username,
        to: callTarget,
        offer: offer
      }));

      // Also send a call-user message to notify the other user
      ws.send(JSON.stringify({
        type: 'call-user',
        from: username,
        to: callTarget
      }));
    } catch (error) {
      console.error('❌ Error creating offer:', error);
      endCall();
    }
  };

  // ========================================================================
  // HANDLE INCOMING CALL (CALLEE)
  // ========================================================================
  // This function is called when we receive a call from another user
  const handleIncomingCall = async (callerUsername) => {
    const accept = window.confirm(`Incoming call from ${callerUsername}. Accept?`);
    
    if (!accept) {
      setCurrentCall(null);
      // Notify caller that we declined
      ws.send(JSON.stringify({
        type: 'call-error',
        from: username,
        to: callerUsername,
        message: 'Call declined'
      }));
      return;
    }

    setCallTarget(callerUsername);
    setCallStatus('Accepting call...');
    setIsInCall(true);

    // 1. Get local media stream
    const stream = await getUserMedia();
    if (!stream) {
      setIsInCall(false);
      setCurrentCall(null);
      return;
    }

    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    // 2. Create peer connection
    const pc = createPeerConnection();
    peerConnectionRef.current = pc;

    // 3. Add local tracks
    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    // Wait for offer to arrive (handled in useEffect below)
  };

  // ========================================================================
  // HANDLE WEBRTC OFFER (CALLEE)
  // ========================================================================
  // When we receive an offer, we need to:
  // 1. Set it as the remote description
  // 2. Create an answer
  // 3. Send the answer back
  const handleOffer = async (offer, from) => {
    if (!peerConnectionRef.current) {
      console.error('❌ No peer connection when receiving offer');
      return;
    }

    try {
      // Set the remote description (the offer from the caller)
      await peerConnectionRef.current.setRemoteDescription(offer);

      // Create an answer
      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);

      console.log('📥 Sending answer to:', from);

      // Send answer via WebSocket
      ws.send(JSON.stringify({
        type: 'webrtc-answer',
        from: username,
        to: from,
        answer: answer
      }));
    } catch (error) {
      console.error('❌ Error handling offer:', error);
      endCall();
    }
  };

  // ========================================================================
  // HANDLE WEBRTC ANSWER (CALLER)
  // ========================================================================
  // When we receive an answer, we set it as the remote description
  const handleAnswer = async (answer) => {
    if (!peerConnectionRef.current) {
      console.error('❌ No peer connection when receiving answer');
      return;
    }

    try {
      await peerConnectionRef.current.setRemoteDescription(answer);
      console.log('✅ Answer received and set');
    } catch (error) {
      console.error('❌ Error handling answer:', error);
      endCall();
    }
  };

  // ========================================================================
  // HANDLE ICE CANDIDATE
  // ========================================================================
  // When we receive an ICE candidate from the other peer,
  // add it to our peer connection
  const handleIceCandidate = async (candidate) => {
    if (!peerConnectionRef.current) {
      console.error('❌ No peer connection when receiving ICE candidate');
      return;
    }

    try {
      await peerConnectionRef.current.addIceCandidate(candidate);
      console.log('✅ ICE candidate added');
    } catch (error) {
      console.error('❌ Error adding ICE candidate:', error);
    }
  };

  // ========================================================================
  // END CALL
  // ========================================================================
  // Clean up all resources when call ends
  const endCall = () => {
    // Stop all media tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      localStreamRef.current = null;
    }

    // Close peer connection
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Clear video elements
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    // Reset state
    setIsInCall(false);
    setCallTarget('');
    setCallStatus('');
    setCurrentCall(null);
  };

  // ========================================================================
  // WEBSOCKET MESSAGE LISTENER
  // ========================================================================
  // Listen for WebRTC signaling messages
  useEffect(() => {
    if (!ws) return;

    const handleMessage = (event) => {
      const message = JSON.parse(event.data);

      switch (message.type) {
        case 'incoming-call':
          // Another user wants to call us
          handleIncomingCall(message.from);
          break;

        case 'webrtc-offer':
          // We received an offer (we are the callee)
          handleOffer(message.offer, message.from);
          break;

        case 'webrtc-answer':
          // We received an answer (we are the caller)
          handleAnswer(message.answer);
          break;

        case 'webrtc-ice-candidate':
          // We received an ICE candidate
          handleIceCandidate(message.candidate);
          break;

        case 'call-error':
          alert(message.message);
          endCall();
          break;
      }
    };

    ws.addEventListener('message', handleMessage);

    return () => {
      ws.removeEventListener('message', handleMessage);
    };
  }, [ws, username]);

  // ========================================================================
  // CLEANUP ON UNMOUNT
  // ========================================================================
  useEffect(() => {
    return () => {
      endCall();
    };
  }, []);

  // ========================================================================
  // RENDER
  // ========================================================================
  return (
    <div className="flex flex-col h-[600px]">
      <h2 className="text-xl font-semibold mb-4 text-gray-800">Video Call</h2>

      {/* Call Controls */}
      {!isInCall ? (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Call User
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={callTarget}
                onChange={(e) => setCallTarget(e.target.value)}
                placeholder="Enter username"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                list="users"
              />
              <datalist id="users">
                {connectedUsers
                  .filter((user) => user !== username)
                  .map((user) => (
                    <option key={user} value={user} />
                  ))}
              </datalist>
              <button
                onClick={startCall}
                disabled={!callTarget.trim()}
                className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Start Call
              </button>
            </div>
          </div>

          {currentCall && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-gray-700">
                Incoming call from: <strong>{currentCall.from}</strong>
              </p>
            </div>
          )}

          <div className="text-sm text-gray-600">
            <p className="font-semibold mb-2">Online users:</p>
            <ul className="list-disc list-inside">
              {connectedUsers
                .filter((user) => user !== username)
                .map((user) => (
                  <li key={user}>{user}</li>
                ))}
              {connectedUsers.filter((user) => user !== username).length === 0 && (
                <li className="text-gray-400">No other users online</li>
              )}
            </ul>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col">
          {/* Status */}
          {callStatus && (
            <div className="mb-4 p-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              Status: {callStatus}
            </div>
          )}

          {/* Video Grid */}
          <div className="flex-1 grid grid-cols-2 gap-4 mb-4">
            {/* Local Video */}
            <div className="bg-black rounded-lg overflow-hidden relative">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                You ({username})
              </div>
            </div>

            {/* Remote Video */}
            <div className="bg-black rounded-lg overflow-hidden relative">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                {callTarget || 'Waiting...'}
              </div>
            </div>
          </div>

          {/* End Call Button */}
          <button
            onClick={endCall}
            className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            End Call
          </button>
        </div>
      )}

      {/* Info Box */}
      <div className="mt-4 p-3 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600">
        <p className="font-semibold mb-1">💡 How it works:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Signaling (offer/answer/ICE) goes through WebSocket server</li>
          <li>Video/audio flows directly peer-to-peer (not through server)</li>
          <li>Works best on the same WiFi network</li>
        </ul>
      </div>
    </div>
  );
}

export default VideoCall;

