import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import api from '../api/axios';
import { getConversations } from '../api/conversations.api';
import { socket } from '../sockets/socket';

const AuthContext = createContext(null);

const fetchCurrentUser = async () => {
  try {
    const response = await api.get('/auth/me');
    return response.data;
  } catch (error) {
    if (error?.message === 'Authentication required.') return null;
    throw error;
  }
};

export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  const [notification, setNotification] = useState(null);
  const userQuery = useQuery({
    queryKey: ['current-user'],
    queryFn: fetchCurrentUser,
    retry: false
  });
  const conversationsQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: getConversations,
    enabled: Boolean(userQuery.data?._id)
  });
  const logoutMutation = useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => queryClient.setQueryData(['current-user'], null)
  });

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const userId = userQuery.data?._id;
    if (!userId) {
      socket.disconnect();
      return undefined;
    }

    const onConnect = () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    };
    const onMessage = (message) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      const senderId = message.senderId?._id || message.senderId;
      const conversationId = message.conversationId?._id || message.conversationId;
      if (!message._id || !conversationId || String(senderId) === String(userId)) return;

      socket.emit('message:delivered', { messageId: message._id });
      if (pathnameRef.current !== `/messages/${conversationId}`) {
        setNotification({
          id: message._id,
          conversationId,
          senderName: message.senderId?.name || 'New message',
          text: message.text
        });
      }
    };
    const onConversationRead = () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    };

    socket.on('connect', onConnect);
    socket.on('newMessage', onMessage);
    socket.on('conversations:read', onConversationRead);
    if (!socket.connected) socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('newMessage', onMessage);
      socket.off('conversations:read', onConversationRead);
      socket.disconnect();
    };
  }, [queryClient, userQuery.data?._id]);

  useEffect(() => {
    if (!notification) return undefined;
    const timeout = setTimeout(() => setNotification(null), 6000);
    return () => clearTimeout(timeout);
  }, [notification]);

  const unreadCount = useMemo(() => {
    if (!userQuery.data?._id) return 0;
    return (conversationsQuery.data || []).reduce((total, conversation) => {
      const buyerId = conversation.buyerId?._id || conversation.buyerId;
      const unreadForUser = String(buyerId) === String(userQuery.data._id)
        ? conversation.buyerUnreadCount
        : conversation.sellerUnreadCount;
      return total + (Number(unreadForUser) || 0);
    }, 0);
  }, [conversationsQuery.data, userQuery.data?._id]);

  const login = () => {
    window.location.assign(`${import.meta.env.VITE_API_URL || '/api'}/auth/google`);
  };

  return (
    <AuthContext.Provider
      value={{
        user: userQuery.data || null,
        loading: userQuery.isLoading,
        isAuthenticated: Boolean(userQuery.data),
        login,
        logout: logoutMutation.mutate,
        refreshUser: userQuery.refetch,
        unreadCount,
        notification,
        dismissNotification: () => setNotification(null)
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);