import { beforeEach, describe, expect, it, vi } from 'vitest';

const { Conversation, Listing, Message } = vi.hoisted(() => ({
  Conversation: {
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
    distinct: vi.fn()
  },
  Listing: { findById: vi.fn() },
  Message: {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateMany: vi.fn()
  }
}));

vi.mock('../src/models/Conversation.js', () => ({ Conversation }));
vi.mock('../src/models/Listing.js', () => ({ Listing }));
vi.mock('../src/models/Message.js', () => ({ Message }));

import {
  createOrGetConversation,
  markConversationRead,
  markMessageDelivered,
  sendMessage
} from '../src/services/conversation.service.js';

describe('Conversation message state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('increments the recipient unread count when a message is sent', async () => {
    const conversation = {
      _id: 'conversation-1',
      listingId: 'listing-1',
      buyerId: 'buyer-1',
      sellerId: 'seller-1'
    };
    const message = { _id: 'message-1', createdAt: new Date() };
    Conversation.findOne.mockResolvedValue(conversation);
    Conversation.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Listing.findById.mockReturnValue({
      select: vi.fn().mockResolvedValue({ status: 'ACTIVE' })
    });
    Message.create.mockResolvedValue({
      createdAt: message.createdAt,
      populate: vi.fn().mockResolvedValue(message)
    });

    const result = await sendMessage('conversation-1', 'buyer-1', 'Hello');

    expect(Conversation.updateOne).toHaveBeenCalledWith(
      { _id: 'conversation-1' },
      {
        $set: { lastMessage: 'Hello', lastMessageAt: message.createdAt },
        $inc: { sellerUnreadCount: 1 }
      }
    );
    expect(result).toEqual({ message, recipientId: 'seller-1' });
  });

  it('rejects messages after the listing has been sold', async () => {
    Conversation.findOne.mockResolvedValue({
      _id: 'conversation-1',
      listingId: 'listing-1',
      buyerId: 'buyer-1',
      sellerId: 'seller-1'
    });
    Listing.findById.mockReturnValue({
      select: vi.fn().mockResolvedValue({ status: 'SOLD' })
    });

    await expect(sendMessage('conversation-1', 'buyer-1', 'Hello')).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'LISTING_SOLD'
    });
    expect(Message.create).not.toHaveBeenCalled();
  });

  it('does not create a conversation for a sold listing', async () => {
    Listing.findById.mockResolvedValue({
      status: 'SOLD',
      sellerId: { toString: () => 'seller-1' }
    });

    await expect(createOrGetConversation('listing-1', 'buyer-1')).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'LISTING_SOLD'
    });
    expect(Conversation.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('marks incoming messages read and clears only the reader unread counter', async () => {
    const readMessages = [{ _id: 'message-1', senderId: 'seller-1' }];
    Conversation.findOne.mockResolvedValue({
      _id: 'conversation-1',
      buyerId: 'buyer-1',
      sellerId: 'seller-1'
    });
    Message.find.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(readMessages)
    });
    Message.updateMany.mockResolvedValue({ modifiedCount: 1 });
    Conversation.updateOne.mockResolvedValue({ modifiedCount: 1 });

    await expect(markConversationRead('conversation-1', 'buyer-1')).resolves.toEqual(readMessages);

    expect(Message.updateMany).toHaveBeenCalledWith(
      { _id: { $in: ['message-1'] } },
      { $set: expect.objectContaining({ status: 'read' }) }
    );
    expect(Conversation.updateOne).toHaveBeenCalledWith(
      { _id: 'conversation-1' },
      { $set: { buyerUnreadCount: 0 } }
    );
  });

  it('accepts a delivery receipt only from the message recipient', async () => {
    const message = {
      _id: 'message-1',
      conversationId: 'conversation-1',
      senderId: 'seller-1'
    };
    Message.findById.mockResolvedValue(message);
    Conversation.findOne.mockResolvedValue({
      _id: 'conversation-1',
      buyerId: 'buyer-1',
      sellerId: 'seller-1'
    });
    Message.findOneAndUpdate.mockResolvedValue({ ...message, status: 'delivered' });

    await expect(markMessageDelivered('message-1', 'buyer-1')).resolves.toMatchObject({
      status: 'delivered'
    });
    expect(Message.findOneAndUpdate).toHaveBeenCalledWith(
      {
        _id: 'message-1',
        senderId: { $ne: 'buyer-1' },
        status: { $in: ['sent', null] }
      },
      { $set: expect.objectContaining({ status: 'delivered' }) },
      { new: true }
    );
  });
});
