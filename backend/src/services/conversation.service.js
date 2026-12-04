import { Conversation } from '../models/Conversation.js';
import { Listing } from '../models/Listing.js';
import { Message } from '../models/Message.js';
import { AppError } from '../utils/AppError.js';

const participantQuery = (userId) => ({ $or: [{ buyerId: userId }, { sellerId: userId }] });

export const ensureParticipant = async (conversationId, userId) => {
  const conversation = await Conversation.findOne({ _id: conversationId, ...participantQuery(userId) });
  if (!conversation) throw new AppError('Conversation not found or access denied.', 404, 'CONVERSATION_NOT_FOUND');
  return conversation;
};

const ensureConversationOpen = async (conversation) => {
  const listing = await Listing.findById(conversation.listingId).select('status');
  if (listing?.status === 'SOLD') {
    throw new AppError('This deal has been finalized. Chat is closed.', 409, 'LISTING_SOLD');
  }
};

export const createOrGetConversation = async (listingId, buyerId) => {
  const listing = await Listing.findById(listingId);
  if (!listing) throw new AppError('Listing not found.', 404, 'LISTING_NOT_FOUND');
  if (listing.status === 'SOLD') {
    throw new AppError('This deal has been finalized. Chat is closed.', 409, 'LISTING_SOLD');
  }
  if (listing.sellerId.toString() === buyerId.toString()) {
    throw new AppError('Sellers cannot start a conversation with themselves.', 400, 'INVALID_PARTICIPANT');
  }

  const conversation = await Conversation.findOneAndUpdate(
    { listingId, buyerId },
    { $setOnInsert: { sellerId: listing.sellerId, listingId, buyerId } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return conversation.populate([
    { path: 'listingId', select: 'title price images location status' },
    { path: 'buyerId', select: 'name avatar verified' },
    { path: 'sellerId', select: 'name avatar verified' }
  ]);
};

export const listConversations = (userId) =>
  Conversation.find(participantQuery(userId))
    .sort({ lastMessageAt: -1 })
    .populate('listingId', 'title price images location status')
    .populate('buyerId', 'name avatar verified')
    .populate('sellerId', 'name avatar verified');

export const getConversation = async (conversationId, userId) => {
  const conversation = await ensureParticipant(conversationId, userId);
  return conversation.populate([
    { path: 'listingId', select: 'title price images location status' },
    { path: 'buyerId', select: 'name avatar verified' },
    { path: 'sellerId', select: 'name avatar verified' }
  ]);
};

export const getMessages = async (conversationId, userId) => {
  await ensureParticipant(conversationId, userId);
  return Message.find({ conversationId }).sort({ createdAt: 1 }).populate('senderId', 'name avatar');
};

export const sendMessage = async (conversationId, senderId, text) => {
  const conversation = await ensureParticipant(conversationId, senderId);
  await ensureConversationOpen(conversation);
  const message = await Message.create({ conversationId, senderId, type: 'TEXT', text });
  const isBuyer = conversation.buyerId.toString() === senderId.toString();
  const recipientId = isBuyer ? conversation.sellerId : conversation.buyerId;
  const unreadField = isBuyer ? 'sellerUnreadCount' : 'buyerUnreadCount';
  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: { lastMessage: text, lastMessageAt: message.createdAt },
      $inc: { [unreadField]: 1 }
    }
  );
  return {
    message: await message.populate('senderId', 'name avatar'),
    recipientId: recipientId.toString()
  };
};

export const markConversationRead = async (conversationId, userId) => {
  const conversation = await ensureParticipant(conversationId, userId);
  const readMessages = await Message.find({
    conversationId,
    senderId: { $ne: userId },
    status: { $ne: 'read' }
  }).select('_id senderId').lean();
  const unreadField = conversation.buyerId.toString() === userId.toString()
    ? 'buyerUnreadCount'
    : 'sellerUnreadCount';

  if (readMessages.length) {
    const readAt = new Date();
    await Message.updateMany(
      { _id: { $in: readMessages.map((message) => message._id) } },
      { $set: { status: 'read', deliveredAt: readAt, readAt } }
    );
  }

  await Conversation.updateOne(
    { _id: conversation._id },
    { $set: { [unreadField]: 0 } }
  );
  return readMessages;
};

export const markMessageDelivered = async (messageId, userId) => {
  const message = await Message.findById(messageId);
  if (!message) throw new AppError('Message not found.', 404, 'MESSAGE_NOT_FOUND');

  await ensureParticipant(message.conversationId, userId);
  if (message.senderId.toString() === userId.toString()) {
    throw new AppError('Only the recipient can acknowledge delivery.', 403, 'FORBIDDEN');
  }

  return Message.findOneAndUpdate(
    {
      _id: messageId,
      senderId: { $ne: userId },
      status: { $in: ['sent', null] }
    },
    { $set: { status: 'delivered', deliveredAt: new Date() } },
    { new: true }
  );
};

export const getConversationIdsForUser = (userId) =>
  Conversation.distinct('_id', participantQuery(userId));

export const getUndeliveredMessagesForUser = async (userId) => {
  const conversationIds = await getConversationIdsForUser(userId);
  return Message.find({
    conversationId: { $in: conversationIds },
    senderId: { $ne: userId },
    type: 'TEXT',
    status: { $in: ['sent', null] }
  })
    .sort({ createdAt: 1 })
    .limit(100)
    .populate('senderId', 'name avatar');
};