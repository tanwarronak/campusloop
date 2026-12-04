import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { AppRouter } from './router';
import { AuthProvider } from './context/AuthContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 30 // 30 seconds
    }
  }
});

const AppLayout = () => {
  const { pathname } = useLocation();
  const isConversationRoute = /^\/messages\/[^/]+\/?$/.test(pathname);

  return (
    <div
      className={
        isConversationRoute
          ? 'flex h-[100dvh] flex-col overflow-hidden bg-slate-50'
          : 'flex min-h-screen flex-col bg-slate-50'
      }
    >
      <Header />
      <main
        className={
          isConversationRoute
            ? 'min-h-0 w-full flex-1'
            : 'mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8'
        }
      >
        <AppRouter />
      </main>
      {!isConversationRoute && <Footer />}
    </div>
  );
};

export const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <AppLayout />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
