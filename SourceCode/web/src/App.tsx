import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PlayerProvider } from './context/PlayerContext';
import { RadioWorkspacePage } from './pages/RadioWorkspacePage';

export function App() {
  return (
    <BrowserRouter>
      <PlayerProvider>
        <Routes>
          <Route path="/" element={<RadioWorkspacePage />} />
          <Route path="/column/:columnId" element={<RadioWorkspacePage />} />
          <Route path="/episode/:slug" element={<RadioWorkspacePage />} />
          <Route path="/about" element={<RadioWorkspacePage openAboutOnMount />} />
        </Routes>
      </PlayerProvider>
    </BrowserRouter>
  );
}

export default App;
