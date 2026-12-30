/** Les séries d'attaques des essais. */
import { type Banc } from './banc.testkit';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

export const rats = { type: 'statblock', label: 'Rats géants', char: { 'capacite-de-combat': 35 }, traits: [{ id: 'arme', value: 5 }] };
export const op = jugerSousCatalogue(catalogueDuProcessus(), () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({ op: 'attaquesSubies', assaillant: { statblock: rats }, count: { dice: { n: 1, sides: 10 } } }));
export const attaques = (on: 'heros' | 'groupe', heroId?: string, o = op): Effect => ({ type: 'ops', on, ...(heroId ? { heroId } : {}), ops: [o] });

/** L'état que l'application de l'op ne doit pas toucher quand elle est refusée. */
export const etatTouche = (s: ReturnType<Banc['getState']>) =>
  ({ party: s.party, battle: s.battle, serieSubie: s.serieSubie, pendingCascade: s.pendingCascade });
