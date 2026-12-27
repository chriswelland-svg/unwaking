import './ui/style.css';
import { Game } from './game/Game';

const loading = document.getElementById('loading')!;
const status = document.getElementById('loading-status')!;

async function boot() {
  if (!document.createElement('canvas').getContext('webgl2')) {
    status.textContent = 'Unwaking needs WebGL 2. Turn on hardware acceleration in your browser, or try another browser.';
    return;
  }
  status.textContent = 'Raising the island…';
  await new Promise((r) => setTimeout(r, 30));
  const game = new Game(document.getElementById('app')!);
  status.textContent = 'Growing the Mycelweald…';
  await new Promise((r) => setTimeout(r, 30));
  game.buildWorld();
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 800);
  game.ui.openMainMenu();
  game.start();
  // a closed tab or a refresh loses everything since the last save, so ask first
  if (import.meta.env.PROD) window.addEventListener('beforeunload', (e) => { if (game.running) e.preventDefault(); });
  // handy for debugging in the console
  (window as unknown as { game: Game }).game = game;
}

boot().catch((e) => {
  console.error(e);
  status.textContent = `Failed to start: ${e?.message ?? e}`;
});
