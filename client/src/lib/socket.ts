import { io, Socket } from 'socket.io-client';
import { getStoredToken } from './api';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    const url = import.meta.env.VITE_SOCKET_URL || undefined; // undefined connects via same-origin Vite proxy
    socketInstance = io(url, {
      transports: ['websocket', 'polling'],
      autoConnect: false,
      auth: (cb) => cb({ token: getStoredToken() || undefined }),
    });
  }
  return socketInstance;
}

export function connectSocketWithAuth(): void {
  const socket = getSocket();
  if (!getStoredToken()) {
    socket.disconnect();
    return;
  }
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
  }
}
