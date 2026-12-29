/**
 * AUCUNE ÉTAPE D'AMBITION NE SE PERD FAUTE D'ARGENT OU DE CHANCE (MyEdO/game#7967) : ce qu'une étape demande se gagne aussi sans payer et sans jet.
 */
import { describe, expect, it } from 'vitest';
import paquet from '../skeggi-projet.json';

type Noeud = Record<string, unknown>;
const enfants = (x: unknown): [string, unknown][] => (x && typeof x === 'object' ? Object.entries(x) : []);

/** Les drapeaux que pose `x` : par drapeau, `true` dès qu'un geste le pose sans prix ni Test à réussir. */
function posesDe(x: unknown, paye = false, pose = new Map<string, boolean>()): Map<string, boolean> {
  const n = (x ?? {}) as Noeud;
  const cher = paye || !!n.price;
  if (n.type === 'setFlag' && n.value !== false) pose.set(String(n.flag), pose.get(String(n.flag)) || !cher);
  for (const [cle, v] of enfants(x)) posesDe(v, cher || (n.kind === 'test' && cle === 'reussite'), pose);
  return pose;
}
/** Les drapeaux qu'exige la condition `x`. */
const exiges = (x: unknown): string[] => ((x as Noeud | null)?.kind === 'flag' ? String((x as Noeud).expr).split(',').filter((f) => !f.startsWith('!')) : enfants(x).flatMap(([, v]) => exiges(v)));

describe('les Ambitions de Skeggi', () => {
  const pose = posesDe(paquet);
  const etapes = paquet.narratif.ambitions.flatMap((a) => a.etapes.map((e) => ({ id: e.id, faut: exiges((e as Noeud).when) }))).filter((e) => e.faut.length);

  it.each(etapes.map((e) => [e.id, e.faut] as const))('%s : ce qu’elle demande se gagne sans payer et sans jet', (_, faut) => {
    expect(faut.filter((f) => !pose.get(f))).toEqual([]);
  });
});
