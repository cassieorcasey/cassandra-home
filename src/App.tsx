import { MotionConfig, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { Island } from './components/os/Island';
import { SuiteHome } from './components/os/SuiteHome';
import { clearExitOnRestore } from './lib/leave';

export default function App() {
  const reduced = !!useReducedMotion();
  useEffect(clearExitOnRestore, []);

  return (
    <MotionConfig reducedMotion="user">
      <Island space="home" reduced={reduced} />
      <main className="suite-main">
        <SuiteHome reduced={reduced} />
      </main>
    </MotionConfig>
  );
}
