import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import puzzles from '../../generated/three-elimination.json' with { type: 'json' };
import './styles/paper.css';
import './styles/reader.css';
import './styles/motion.css';
import '../../styles/accessibility.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App puzzles={puzzles} />
  </StrictMode>,
);
