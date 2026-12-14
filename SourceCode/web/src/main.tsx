import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { scheduleAsyncFonts } from './lib/asyncFonts';

// 发版后若长驻旧标签页触发懒加载分包 404，执行一次防循环自动刷新以获取最新入口
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const key = 'being_chunk_reload_at';
  try {
    const last = Number(sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (!Number.isFinite(last) || now - last > 10_000) {
      sessionStorage.setItem(key, String(now));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

scheduleAsyncFonts();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
