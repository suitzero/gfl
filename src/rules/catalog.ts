/** Every rule game by id: day 1's small games and day 3's big ones. */
import { GAMES, type Game } from './games';
import { BIG_GAMES } from './big';

export const ALL_GAMES: readonly Game[] = [...GAMES, ...BIG_GAMES];
export const findGame = (id: string) => ALL_GAMES.find((g) => g.id === id);
