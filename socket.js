import { io } from 'socket.io-client';

let socket = null;

export const getSocket = () => {
  if (!socket) {
    const host = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
    socket = io(`http://${host}:5000`, {
      autoConnect: true,
      reconnection: true,
    });
  }
  return socket;
};
