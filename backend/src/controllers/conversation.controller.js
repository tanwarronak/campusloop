import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createOrGetConversation,
  getConversation,
  getMessages,
  listConversations,
  markConversationRead,
  sendMessage
} from '../services/conversation.service.js';

export const postConversation = asyncHandler(async (req, res) => {
  const data = await createOrGetConversation(req.body.listingId, req.user.id);
  res.status(201).json({ success: true, message: 'Conversation ready', data });
});

export const getConversations = asyncHandler(async (req, res) => {
  const data = await listConversations(req.user.id);
  res.json({ success: true, message: 'Conversations retrieved successfully', data });
});

export const getConversationById = asyncHandler(async (req, res) => {
  const data = await getConversation(req.params.id, req.user.id);
  res.json({ success: true, message: 'Conversation retrieved successfully', data });
});

export const getConversationMessages = asyncHandler(async (req, res) => {
  const readMessages = await markConversationRead(req.params.id, req.user.id);
  const data = await getMessages(req.params.id, req.user.id);
  const io = req.app.get('io');
  if (io) {
    for (const message of readMessages) {
      io.to(`user:${message.senderId}`).emit('message:status', {
        conversationId: req.params.id,
        messageId: message._id.toString(),
        status: 'read'
      });
    }
    io.to(`user:${req.user.id}`).emit('conversations:read', { conversationId: req.params.id });
  }
  res.json({ success: true, message: 'Messages retrieved successfully', data });
});

export const postMessage = asyncHandler(async (req, res) => {
  const { message, recipientId } = await sendMessage(req.params.id, req.user.id, req.body.text);
  const io = req.app.get('io');
  if (io) {
    io.to(`conversation:${req.params.id}`)
      .to(`user:${recipientId}`)
      .emit('newMessage', message);
  }
  res.status(201).json({ success: true, message: 'Message sent successfully', data: message });
});