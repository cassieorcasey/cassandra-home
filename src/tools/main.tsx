import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { startPerfProbe } from '../lib/perfProbe';
import { ToolsDesktop } from './ToolsDesktop';
import '../styles/globals.css';
import '../styles/tools.css';

startPerfProbe();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ToolsDesktop />
    </MotionConfig>
  </StrictMode>,
);
