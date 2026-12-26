import './ui/style.css';
import { Game } from './game/Game';

const loading = document.getElementById('loading')!;
const status = document.getElementById('loading-status')!;

async function boot() {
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
  // handy for debugging in the console
  (window as unknown as { game: Game }).game = game;
}

boot().catch((e) => {
  console.error(e);
  status.textContent = `Failed to start: ${e?.message ?? e}`;
});
