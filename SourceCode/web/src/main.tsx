import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { scheduleAsyncFonts } from './lib/asyncFonts';
import { isDynamicChunkError, recoverFromStaleChunkError } from './lib/chunkRecovery';

// 发版后若长驻旧标签页触发懒加载分包 404，执行一次防循环自动刷新以获取最新入口
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  recoverFromStaleChunkError();
});

// 兼容 Safari / Firefox 直接抛出动态 import() Rejection 而不触发 vite:preloadError 的场景
window.addEventListener('unhandledrejection', (event) => {
  if (isDynamicChunkError(event.reason)) {
    event.preventDefault();
    recoverFromStaleChunkError();
  }
});

scheduleAsyncFonts();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
