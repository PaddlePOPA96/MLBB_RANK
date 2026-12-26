import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Theme } from '@astryxdesign/core/theme';
import { ToastViewport } from '@astryxdesign/core/Toast';
import { neutralTheme } from '@astryxdesign/theme-neutral';
import './index.css';
import App from './App.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

function Root() {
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
        <App colorMode={colorMode} onChangeColorMode={setColorMode} />
        <ToastViewport />
      </QueryClientProvider>
    </Theme>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
