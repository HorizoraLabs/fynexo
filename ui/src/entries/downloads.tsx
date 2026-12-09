import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/base.css';
import { DownloadsApp } from '@/pages/downloads/DownloadsApp';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DownloadsApp />
  </React.StrictMode>,
);
