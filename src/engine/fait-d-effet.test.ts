/**
 * CONTRAT DU FAIT `effet` (#4574) : une op posée sur sa cible rend exactement ses faits `effet`, qui portent l'op
 * APPLIQUÉE (formules résolues, sans durée ni échelle de DR), la durée de la pose, l'arme qu'elle vise et celui
 * envers qui elle tient, et aucune ligne de texte.
 */
import { describe, expect, it } from 'vitest';
import { faitsDe, type OpAppliquee } from './faits';
import { MATRICE_DES_OPS_POSEES, jouerLeCas, porteurDeLaMatrice } from './opsAppliquees.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { desEnSuite } from './dice.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';

/** La forme de l'op appliquée : elle admet l'op posée, montants résolus, et refuse ce que la pose a consommé. */
const temoinsDeLOpAppliquee: OpAppliquee[] = [
  { op: 'skillMod', skill: { id: 'calme' }, mod: 20 },
  { op: 'castWard', radiusM: 4, mod: -20 },
  // @ts-expect-error — une formule non résolue
  { op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'force-mentale' } },
  // @ts-expect-error — une échelle de DR
  { op: 'castWard', radiusM: 4, mod: -20, parDR: { every: 2, formule: 1 } },
  // @ts-expect-error — l'échelle de DR d'un Indice
  { op: 'grantTrait', trait: { id: 'peur', value: 1 }, indiceParDR: { every: 2, amount: 1 } },
  // @ts-expect-error — une durée
  { op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 },
];
void temoinsDeLOpAppliquee;

describe('le fait `effet` porte l’op appliquée', () => {
  it.each(MATRICE_DES_OPS_POSEES.map((cas) => [cas.nom, cas] as const))('%s', (_nom, cas) => {
    const { porteur, sortie } = jouerLeCas(cas);
    const effets = faitsDe(sortie).filter((f) => f.genre === 'effet');
    expect(effets).toEqual(cas.attendus(porteur).map((a) => ({ genre: 'effet', cible: porteur.id, camp: 'groupe', op: a.op, valeur: a.valeur ?? 1, ...(a.duree ? { duree: a.duree } : {}), ...(a.arme ? { arme: a.arme } : {}), ...(a.envers ? { envers: a.envers } : {}) })));
    expect(effets.length).toBeGreaterThan(0);
  });

  it('deux `charMod` d’une même source rendent deux faits, chacun à sa durée', () => {
    const porteur = porteurDeLaMatrice();
    const ops: GameOp[] = [
      { op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 },
      { op: 'charMod', characteristic: 'dexterite', mod: -10, durationRounds: 5 },
    ];
    const sortie = opsAuxDes(porteur, ops, { idNeuf: () => 'neuf', auteurId: null, label: 'Écorce' }, desEnSuite([1], { boucle: true }));
    expect(faitsDe(sortie)).toEqual([
      { genre: 'effet', cible: porteur.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'agilite', mod: -10 }, valeur: 1, duree: { rounds: 2 } },
      { genre: 'effet', cible: porteur.id, camp: 'groupe', op: { op: 'charMod', characteristic: 'dexterite', mod: -10 }, valeur: 1, duree: { rounds: 5 } },
    ]);
  });
});
