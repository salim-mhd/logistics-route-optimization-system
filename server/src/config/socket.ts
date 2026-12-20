import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { env } from './env';
import { logger } from './logger';
import { eventBus } from '../utils/eventBus';
import { verifyAccessToken } from '../utils/jwt';

let io: SocketIOServer | null = null;
let bridgeRegistered = false;

export const SOCKET_EVENTS = {
  ROUTE_CREATED: 'route:created',
  ROUTE_UPDATED: 'route:updated',
  ROUTE_DELETED: 'route:deleted',
  TRAFFIC_UPDATED: 'traffic:updated',
  DELIVERY_CREATED: 'delivery:created',
  DELIVERY_RECALCULATED: 'delivery:recalculated',
  DELIVERY_UNREACHABLE: 'delivery:unreachable',
  CYCLES_DETECTED: 'analytics:cycles-detected',
  QUEUE_JOB_PROCESSED: 'queue:job-processed',
} as const;

export function initSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN.split(',').map((o) => o.trim()),
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Mandatory JWT handshake authentication for live dashboard stream
  io.use((socket: Socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      next(new Error('UNAUTHORIZED: Missing JWT token'));
      return;
    }

    try {
      socket.data.user = verifyAccessToken(token);
      next();
    } catch {
      next(new Error('UNAUTHORIZED: Invalid or expired JWT token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    socket.join('network');
    logger.info('Socket.IO client connected', {
      socketId: socket.id,
      authenticated: Boolean(socket.data.user),
    });

    socket.emit('connection:ready', {
      socketId: socket.id,
      timestamp: new Date().toISOString(),
      authenticated: Boolean(socket.data.user),
    });

    socket.on('subscribe:hub', (hubId: string) => {
      if (typeof hubId === 'string' && hubId.length <= 64) {
        socket.join(`hub:${hubId}`);
      }
    });

    socket.on('unsubscribe:hub', (hubId: string) => {
      if (typeof hubId === 'string') {
        socket.leave(`hub:${hubId}`);
      }
    });

    socket.on('subscribe:route', (routeId: string) => {
      if (typeof routeId === 'string' && routeId.length <= 64) {
        socket.join(`route:${routeId}`);
      }
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket.IO client disconnected', { socketId: socket.id, reason });
    });
  });

  if (!bridgeRegistered) {
    registerEventBridge();
    bridgeRegistered = true;
  }

  return io;
}

function registerEventBridge(): void {
  const broadcast = (eventName: string) => (payload: Record<string, unknown>) => {
    if (!io) return;
    const envelope = {
      event: eventName,
      timestamp: new Date().toISOString(),
      payload,
    };
    io.to('network').emit(eventName, envelope);

    if (typeof payload.routeId === 'string') {
      io.to(`route:${payload.routeId}`).emit(eventName, envelope);
    }
    if (typeof payload.sourceHubId === 'string') {
      io.to(`hub:${payload.sourceHubId}`).emit(eventName, envelope);
    }
    if (typeof payload.destinationHubId === 'string') {
      io.to(`hub:${payload.destinationHubId}`).emit(eventName, envelope);
    }
  };

  Object.values(SOCKET_EVENTS).forEach((eventName) => {
    eventBus.on(eventName, broadcast(eventName));
  });
}

export function getSocketStats() {
  return {
    initialized: Boolean(io),
    connectedClients: io ? io.engine.clientsCount : 0,
  };
}
