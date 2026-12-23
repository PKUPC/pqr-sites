import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import puzzles from './puzzles.json' with { type: 'json' };
import './styles/radio.css';
import './styles/console.css';
import './styles/controls.css';
import './styles/tuner.css';
import './styles/banks.css';
import './styles/screen.css';
import './styles/scale.css';
import './styles/exchange.css';
import './styles/letter.css';
import './styles/dialog.css';
import './styles/layout.css';
import './styles/completion.css';
import './styles/secret.css';
import '../../styles/accessibility.css';

import { App } from './App';

document.documentElement.dataset.finish = 'sunset';
document.documentElement.dataset.ui = 'dial';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App puzzles={puzzles} />
  </StrictMode>,
);
