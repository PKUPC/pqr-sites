import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import type { UnicodePuzzle } from './types';
import puzzles from '../../generated/unicode-plus-one.json' with { type: 'json' };
import './style.css';
import './accessibility.css';
import '../../styles/accessibility.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App puzzles={puzzles as UnicodePuzzle[]} />
  </StrictMode>,
);
