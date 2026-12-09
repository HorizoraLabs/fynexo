import '@/styles/base.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { SettingsApp } from '@/pages/settings/SettingsApp';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <SettingsApp />
    </React.StrictMode>
  );
}
