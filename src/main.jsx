import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';
import App from './App.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OverlayPage from './pages/OverlayPage.jsx';

const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
const isOverlay = pathname === '/overlay';
const isLogin = pathname === '/login';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

function ThemedApp() {
  const [colorMode, setColorMode] = useState(() => {
    try {
      const saved = localStorage.getItem('mlbb-ui-mode');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mlbb-ui-mode', colorMode);
    } catch {
      // Ignore storage error
    }
    document.documentElement.setAttribute('data-theme', colorMode);
  }, [colorMode]);

  return (
    <Theme theme={neutralTheme} mode={colorMode}>
      <QueryClientProvider client={queryClient}>
        {isLogin ? (
          <LoginPage colorMode={colorMode} onChangeColorMode={setColorMode} />
        ) : (
          <App colorMode={colorMode} onChangeColorMode={setColorMode} />
        )}
      </QueryClientProvider>
    </Theme>
  );
}

async function bootstrap() {
  if (!isOverlay) {
    await import('./index.css');
  }
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      {isOverlay ? <OverlayPage /> : <ThemedApp />}
    </React.StrictMode>
  );
  const splash = document.getElementById('ml-splash');
  if (splash) {
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 300);
  }
}

bootstrap();
