/** La sauvegarde rouverte par son jeu, pour les tests : écrite à un emplacement (`ecrireLaSauvegarde`), relue sous la
 *  composition du jeu (`lireLaSauvegarde`), puis rouverte sous le catalogue qu'il compose (`rouvrirLaSauvegarde`),
 *  comme le pont et les projets. MyEdO/game#5081 */
import { expect } from 'vitest';
import type { Livre } from '../data/schemas/catalogue/composition';
import { rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from './partie';
import { ecrireLaSauvegarde, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from './sauvegardes';
import { stockageEnMemoire } from '../lib/stockage.testkit';
import { desFixes, lireSave, preferenceDef, snapshotSave, type Cadence, type SaveGame } from '../noyau/index';

/** La partie de `save`, écrite par le jeu `jeu`, relue et rouverte par lui, au pilotage `pilotage` quand il est donné. */
export function rouvrirParLeJeu(jeu: JeuOuvert<Livre> & JeuQuiRelitSesSauvegardes, save: SaveGame, pilotage?: Parameters<typeof rouvrirLaSauvegarde>[4]): ReturnType<typeof rouvrirLaSauvegarde> {
  const stockage = stockageEnMemoire();
  expect(ecrireLaSauvegarde(stockage, jeu, 1, save)).toBe(true);
  const lue = lireLaSauvegarde(stockage, jeu, 1);
  if (!lue) throw new Error('sauvegarde écartée à la lecture');
  return rouvrirLaSauvegarde(lue, jeu, () => {}, 0, pilotage);
}

/** La partie `o` rouverte par sa sauvegarde, ses données changées par `changer` et relues à la porte de la save
 *  (`lireSave`), sous le jeu `jeu`, à la cadence et aux dés fixés de `o`, fermée. */
export function rouverteChangee(o: Pick<PartieAuGroupe, 'partie'>, changer: (data: SaveGame['data']) => SaveGame['data'], jeu: JeuOuvert<Livre>): PartieAuGroupe {
  let lue: ReturnType<typeof lireSave>;
  const pilotage = { cadence: preferenceDef('combat-cadence')!.get() as Cadence, desFixes: desFixes() };
  try {
    const save = snapshotSave(o.partie.etat(), '2026-12-16T00:00:00.000Z');
    lue = lireSave(JSON.stringify({ ...save, data: changer(save.data) }), null);
  } finally {
    o.partie.fermer();
  }
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return rouvrirLaSauvegarde(lue, jeu, () => {}, 0, pilotage);
}
