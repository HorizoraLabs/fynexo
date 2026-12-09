import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/base.css';
import { NewTabApp } from '@/pages/newtab/NewTabApp';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NewTabApp />
  </React.StrictMode>,
);
