import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BottomNav } from './components/BottomNav';
import { ResultsProvider } from './hooks/ResultsContext';
import { TimerProvider } from './hooks/TimerContext';
import { ResultsPage } from './pages/ResultsPage';
import { TimerPage } from './pages/TimerPage';

export function App() {
  return (
    <ResultsProvider>
      <TimerProvider>
        <HashRouter>
          <div className="min-h-dvh w-full max-w-md mx-auto flex flex-col pb-28">
            <Routes>
              <Route path="/" element={<TimerPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
          <BottomNav />
        </HashRouter>
      </TimerProvider>
    </ResultsProvider>
  );
}
