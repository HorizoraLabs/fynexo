import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/base.css';
import { NotesApp } from '@/pages/notes/NotesApp';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NotesApp />
  </React.StrictMode>,
);
