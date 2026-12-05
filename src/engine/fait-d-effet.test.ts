/**
 * CONTRAT DU FAIT `effet` (#4574) : une op posée sur sa cible rend exactement ses faits `effet`, qui portent l'op
 * APPLIQUÉE (formules résolues, sans durée ni échelle de DR) et la durée de la pose, et aucune ligne de texte.
 */
import { describe, expect, it } from 'vitest';
import { faitsDe } from './faits';
import { MATRICE_DES_OPS_POSEES, jouerLeCas, porteurDeLaMatrice } from './opsAppliquees.testkit';
import { applyOps, type GameOp } from './ops';
import { desEnSuite } from './dice.testkit';

describe('le fait `effet` porte l’op appliquée', () => {
  it.each(MATRICE_DES_OPS_POSEES.map((cas) => [cas.nom, cas] as const))('%s', (_nom, cas) => {
    const { porteur, sortie } = jouerLeCas(cas);
    const effets = faitsDe(sortie).filter((f) => f.genre === 'effet');
    expect(effets).toEqual(cas.attendus(porteur).map((a) => ({ genre: 'effet', cible: porteur.id, camp: 'groupe', op: a.op, valeur: a.valeur ?? 1, ...(a.duree ? { duree: a.duree } : {}) })));
    expect(effets.length).toBeGreaterThan(0);
    expect(sortie.filter((e) => e.sorte === 'ligne')).toEqual([]);
  });

  it('deux `charMod` d’une même source rendent deux faits, chacun à sa durée', () => {
    const porteur = porteurDeLaMatrice();
    const ops: GameOp[] = [
      { op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 },
      { op: 'charMod', characteristic: 'dexterite', mod: -10, durationRounds: 5 },
    ];
    const sortie = applyOps(porteur, ops, { rng: desEnSuite([1], { boucle: true }), idNeuf: () => 'neuf', auteurId: null, label: 'Écorce' });
    expect(faitsDe(sortie)).toEqual([
      { genre: 'effet', cible: porteur.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'agilite', mod: -10 }, valeur: 1, duree: { rounds: 2 } },
      { genre: 'effet', cible: porteur.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'dexterite', mod: -10 }, valeur: 1, duree: { rounds: 5 } },
    ]);
  });
});
