import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext';
import { AuthErrorBoundary } from './components/AuthGateViews';
import './index.css';

function registerPwaSafely() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    // Embedded cross-origin iframes (such as preview sandboxes) often block ServiceWorker storage access.
    if (window.self !== window.top) return;
    registerSW({
      immediate: true,
      onRegisterError() {
        // Silently ignore storage-partitioning or privacy-mode SW registration blocks.
      },
    });
  } catch {
    // Safely ignore SecurityError / storage access restrictions.
  }
}

registerPwaSafely();

createRoot(document.getElementById('root')!).render(
  <AuthErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </AuthErrorBoundary>
);
