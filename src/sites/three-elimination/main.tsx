import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import puzzles from '../../generated/three-elimination.json' with { type: 'json' };
import './style.css';
import './reader.css';
import './motion.css';
import '../../styles/accessibility.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App puzzles={puzzles} />
  </StrictMode>,
);
