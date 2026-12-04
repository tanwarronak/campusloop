import { Server } from 'socket.io';
import { User } from '../models/User.js';
import {
  ensureParticipant,
  getConversationIdsForUser,
  getUndeliveredMessagesForUser,
  markConversationRead,
  markMessageDelivered,
  sendMessage
} from '../services/conversation.service.js';
import { logger } from '../utils/logger.js';

export const setupSocketServer = (httpServer, sessionMiddleware, clientUrl) => {
  const io = new Server(httpServer, {
    cors: { origin: clientUrl, credentials: true }
  });
  const userSockets = new Map();
  const broadcastPresence = async (userId) => {
    try {
      const conversationIds = await getConversationIdsForUser(userId);
      const online = Boolean(userSockets.get(userId)?.size);
      conversationIds.forEach((conversationId) => {
        io.to(`conversation:${conversationId}`).emit('presence:update', { userId, online });
      });
    } catch (error) {
      logger.error({ err: error, userId }, 'Failed to broadcast user presence');
    }
  };

  io.engine.use(sessionMiddleware);
  io.use(async (socket, next) => {
    try {
      const userId = socket.request.session?.passport?.user;
      if (!userId) return next(new Error('Authentication required.'));
      const user = await User.findById(userId).select('_id name');
      if (!user) return next(new Error('Authentication required.'));
      socket.userId = user.id;
      next();
    } catch (error) {
      next(error);
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    const sockets = userSockets.get(userId) || new Set();
    const wasOffline = sockets.size === 0;
    sockets.add(socket.id);
    userSockets.set(userId, sockets);
    socket.join(`user:${userId}`);

    if (wasOffline) {
      broadcastPresence(userId);
      getUndeliveredMessagesForUser(userId)
        .then((messages) => messages.forEach((message) => socket.emit('newMessage', message)))
        .catch((error) => logger.error({ err: error, userId }, 'Failed to deliver pending messages'));
    }

    socket.on('joinConversation', async (conversationId, callback) => {
      try {
        const conversation = await ensureParticipant(conversationId, userId);
        socket.join(`conversation:${conversationId}`);
        const isBuyer = conversation.buyerId.toString() === userId;
        const otherUserId = (isBuyer ? conversation.sellerId : conversation.buyerId).toString();
        const otherUserOnline = Boolean(userSockets.get(otherUserId)?.size);
        socket.emit('presence:update', { userId: otherUserId, online: otherUserOnline });
        callback?.({ success: true, otherUserId, otherUserOnline });
      } catch (error) {
        callback?.({ success: false, message: error.message });
      }
    });

    socket.on('leaveConversation', (conversationId) => {
      socket.leave(`conversation:${conversationId}`);
    });

    socket.on('sendMessage', async ({ conversationId, text }, callback) => {
      try {
        if (typeof text !== 'string' || !text.trim()) throw new Error('Message text is required.');
        const { message, recipientId } = await sendMessage(conversationId, userId, text.trim());
        io.to(`conversation:${conversationId}`)
          .to(`user:${recipientId}`)
          .emit('newMessage', message);
        callback?.({ success: true, data: message });
      } catch (error) {
        callback?.({ success: false, message: error.message });
      }
    });

    socket.on('message:delivered', async ({ messageId }, callback) => {
      try {
        const message = await markMessageDelivered(messageId, userId);
        if (message) {
          io.to(`user:${message.senderId}`).emit('message:status', {
            conversationId: message.conversationId.toString(),
            messageId: message._id.toString(),
            status: 'delivered'
          });
        }
        callback?.({ success: true });
      } catch (error) {
        callback?.({ success: false, message: error.message });
      }
    });

    socket.on('conversation:read', async (conversationId, callback) => {
      try {
        const readMessages = await markConversationRead(conversationId, userId);
        readMessages.forEach((message) => {
          io.to(`user:${message.senderId}`).emit('message:status', {
            conversationId,
            messageId: message._id.toString(),
            status: 'read'
          });
        });
        io.to(`user:${userId}`).emit('conversations:read', { conversationId });
        callback?.({ success: true });
      } catch (error) {
        callback?.({ success: false, message: error.message });
      }
    });

    socket.on('typing:start', (conversationId) => {
      socket.to(`conversation:${conversationId}`).emit('typing:start', { userId });
    });

    socket.on('typing:stop', (conversationId) => {
      socket.to(`conversation:${conversationId}`).emit('typing:stop', { userId });
    });

    socket.on('disconnect', () => {
      const currentSockets = userSockets.get(userId);
      currentSockets?.delete(socket.id);
      if (currentSockets?.size === 0) {
        userSockets.delete(userId);
        broadcastPresence(userId);
      }
    });
  });

  return io;
};