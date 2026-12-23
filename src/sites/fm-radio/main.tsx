import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import puzzles from './puzzles.json' with { type: 'json' };
import './styles/index.sass';
import '../../styles/accessibility.css';

import { App } from './App';

document.documentElement.dataset.finish = 'sunset';
document.documentElement.dataset.ui = 'dial';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App puzzles={puzzles} />
  </StrictMode>,
);
