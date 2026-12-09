import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/base.css';
import { BookmarksApp } from '@/pages/bookmarks/BookmarksApp';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BookmarksApp />
  </React.StrictMode>,
);
