import '@/styles/base.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BlockedApp } from '@/pages/blocked/BlockedApp';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <BlockedApp />
    </React.StrictMode>
  );
}
