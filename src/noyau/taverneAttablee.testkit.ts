/**
 * La taverne attablée de la transition du jeu (#2817 D7) : deux héros, une table ronde, les rangs 1 et 2
 * du groupe assis (place-1, place-2).
 */
import { type EtatDeJeu } from './etat';
import { type Scene } from './monde/scene';
import { assignSeat } from './monde/seating';
import type { Partie } from './partie';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const hero = (id: string) => combattantDeTest({ id, label: id.toUpperCase(), camp: 'groupe' });

export const ALDO = hero('aldo');
export const BRUNA = hero('bruna');
export const CORA = hero('cora');

/** La taverne : une table ronde, les rangs 1 et 2 du groupe assis (place-1, place-2). */
export function taverneAttablee(): Scene {
  let sc: Scene = emptyScene('scene-test', 12, 12);
  sc.id = 'taverne';
  sc.entities.push({ id: 'table-1', kind: 'prop', pos: { x: 5, y: 5 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'N', usable: { assise: true } });
  for (const rang of [1, 2]) {
    const r = assignSeat(sc, 'table-1', `place-${rang}`, { kind: 'groupe', rang }, 2);
    if (!r.ok) throw new Error(`assignSeat refusé (rang ${rang}) : ${r.reason}`);
    sc = r.scene;
  }
  return sc;
}

/** Les rangs du groupe assis dans `sc`, triés. */
export const rangsAssis = (sc: Scene | null): number[] =>
  Object.values(sc?.seatAssignments ?? {}).flatMap((m) => Object.values(m)).flatMap((o) => (o.kind === 'groupe' ? [o.rang] : [])).sort();

/** Aldo et Bruna attablés dans la taverne. */
export function etatAttable(): EtatDeJeu {
  return { ...etatInitialDuJeu(), party: [ALDO, BRUNA], scene: taverneAttablee() };
}

/** L'état hors du catalogue, de son journal et du refus dit : ce qu'un geste refusé ne doit pas changer. Le catalogue, composé
 *  et figé, se compare par identité. */
export function horsJournal(partie: Pick<Partie, 'etat'>): { catalogue: unknown; reste: string } {
  const { catalogue, ...reste } = partie.etat();
  return { catalogue, reste: JSON.stringify({ ...reste, journal: undefined, lignesAuJournal: undefined, faitsDuTour: undefined, refus: undefined }) };
}
