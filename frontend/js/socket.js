// Establishes a single shared socket.io connection, authenticated with the JWT.
let _socket = null;

function getSocket() {
  if (_socket) return _socket;
  const token = Auth.getToken();
  if (!token) return null;

  _socket = io('http://localhost:5001', { auth: { token } });

  _socket.on('connect_error', (err) => {
    console.warn('Socket connection error:', err.message);
  });

  return _socket;
}
