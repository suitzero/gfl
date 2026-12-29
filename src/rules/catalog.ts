/** Every rule game by id: day 1's small games, day 3's big ones and day 5's games the tool was not built on. */
import { GAMES, type Game } from './games';
import { BIG_GAMES, UNSEEN_GAMES } from './big';
import { HIDDEN_GAMES } from './hidden';

export const ALL_GAMES: readonly Game[] = [...GAMES, ...BIG_GAMES, ...UNSEEN_GAMES, ...HIDDEN_GAMES];
export const findGame = (id: string) => ALL_GAMES.find((g) => g.id === id);
