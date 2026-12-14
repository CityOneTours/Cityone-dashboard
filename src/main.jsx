import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { ConfirmProvider, ToastProvider } from './lib/ui';
import { DBProvider } from './lib/store';
import './styles.css';

// HashRouter = works on any static host without server rewrite rules.
createRoot(document.getElementById('root')).render(
  <ToastProvider>
    <ConfirmProvider>
      <DBProvider>
        <HashRouter>
          <App />
        </HashRouter>
      </DBProvider>
    </ConfirmProvider>
  </ToastProvider>
);
