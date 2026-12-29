import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthShell } from './components/AuthShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SocketProvider } from './contexts/SocketContext';
import { useTheme } from './contexts/ThemeContext';
import { MessagesPage } from './pages/MessagesPage';
import { ProfilePage } from './pages/ProfilePage';
import { SavedMessagesPage } from './pages/SavedMessagesPage';
import { SettingsPage } from './pages/SettingsPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

const protectedPage = (
  <ProtectedRoute>
    <SocketProvider>
      <Outlet />
    </SocketProvider>
  </ProtectedRoute>
);

export function App() {
  const { resolvedTheme } = useTheme();
  return (
    <>
      <Routes>
        <Route path="/login" element={<AuthShell mode="login" />} />
        <Route path="/register" element={<AuthShell mode="register" />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route element={protectedPage}>
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/messages/:conversationId" element={<MessagesPage />} />
          <Route path="/saved" element={<SavedMessagesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/" element={<Navigate to="/messages" replace />} />
        <Route path="*" element={<Navigate to="/messages" replace />} />
      </Routes>
      <Toaster
        theme={resolvedTheme}
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg-panel)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
          },
        }}
      />
    </>
  );
}
