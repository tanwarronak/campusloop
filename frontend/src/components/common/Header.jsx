import React, { useState } from 'react';
import { ShoppingBag, ShieldCheck, PlusCircle, MessageSquare, User, LogOut, Menu, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const Header = () => {
  const {
    user,
    loading,
    isAuthenticated,
    logout,
    unreadCount,
    notification,
    dismissNotification
  } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { to: '/listings', label: 'Browse', icon: null },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/create-listing', label: 'Sell Item', icon: PlusCircle, primary: true },
  ];

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo & Campus Badge */}
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 group" onClick={closeMobileMenu}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-campus-500 flex items-center justify-center text-white shadow-md shadow-brand-500/20 group-hover:scale-105 transition-transform">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                  Campus<span className="text-brand-600">Loop</span>
                </span>
              </div>
            </Link>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-campus-50 border border-campus-200 text-campus-700 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-campus-600" />
              <span>Campus Verified</span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-2">
            <Link
              to="/listings"
              className="px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              onClick={closeMobileMenu}
            >
              Browse
            </Link>
            <Link
              to="/messages"
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors relative"
              title="Messages"
              onClick={closeMobileMenu}
            >
              <span className="relative">
                <MessageSquare className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} unread messages`}
                    className="absolute -right-2.5 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </span>
            </Link>
            <Link
              to="/create-listing"
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-sm hover:shadow transition-all"
              onClick={closeMobileMenu}
            >
              <PlusCircle className="w-4 h-4 text-campus-400" />
              <span>Sell Item</span>
            </Link>
            {!loading && isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  title="Open profile"
                  onClick={closeMobileMenu}
                >
                  <span className="hidden max-w-24 truncate sm:inline">{user.name}</span>
                </Link>
                <button type="button" onClick={() => logout()} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                onClick={closeMobileMenu}
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}
          </nav>

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-slate-200 animate-slide-down">
            <nav className="flex flex-col gap-2">
              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeMobileMenu}
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors ${
                    link.primary
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {link.icon && (
                    <span className="relative">
                      <link.icon className="w-5 h-5" />
                      {link.to === '/messages' && unreadCount > 0 && (
                        <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </span>
                  )}
                  <span>{link.label}</span>
                </Link>
              ))}
              {!loading && isAuthenticated ? (
                <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
                  <Link
                    to="/profile"
                    onClick={closeMobileMenu}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <User className="w-5 h-5" />
                    <span>{user.name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 text-left w-full"
                  >
                    <LogOut className="w-5 h-5" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={closeMobileMenu}
                  className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 mt-2"
                >
                  <User className="w-5 h-5" />
                  <span>Sign In</span>
                </Link>
              )}
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-campus-50 border border-campus-200 text-campus-700 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-campus-600" />
                <span>Campus Verified</span>
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
    {notification && (
      <aside
        aria-live="polite"
        className="fixed right-4 top-20 z-[60] w-[min(24rem,calc(100vw-2rem))] animate-slide-down"
      >
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/10">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <MessageSquare className="h-5 w-5" />
          </span>
          <Link
            to={`/messages/${notification.conversationId}`}
            onClick={dismissNotification}
            className="min-w-0 flex-1"
          >
            <span className="block text-xs font-bold uppercase tracking-wide text-brand-700">
              New message · {notification.senderName}
            </span>
            <span className="mt-1 block truncate text-sm text-slate-600">
              {notification.text}
            </span>
            <span className="mt-2 inline-flex text-xs font-bold text-slate-900">
              Open conversation
            </span>
          </Link>
          <button
            type="button"
            onClick={dismissNotification}
            aria-label="Dismiss message notification"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </aside>
    )}
    </>
  );
};
