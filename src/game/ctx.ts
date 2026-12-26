import type { Game } from './Game';

/** Global game handle (live binding). Systems import `G` rather than threading references everywhere. */
export let G: Game = null as unknown as Game;
export function setGame(g: Game) { G = g; }
