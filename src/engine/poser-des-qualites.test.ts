/**
 * `poserDesQualites` pose les Qualités sur l'objet en jeu (`OpsCtx.objet`), jouée par le tirage de la table des
 * Particularités et Malédictions. ADE II 04 l.150-183 ; LDB 60 l.26
 */
import { describe, expect, it } from 'vitest';
import { applyOps, gelerOpsCtx, type GameOp } from './ops';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { faitsDe } from './faits';
import { idsDeTest } from './idsDeTest.testkit';
import type { Combatant, ItemInstance, QualityInstance } from './types';

const EPEE: ItemInstance = { uid: 'epee-738', label: 'Épée de fixture', kind: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], enc: 1, equipped: false };
const TIRAGE: GameOp = { op: 'rollTable', table: { id: 'particularites-et-maledictions' } };
const porteur = (...qualities: QualityInstance[]): Combatant =>
  combattantDeTest({ id: 'cobaye', kind: 'heros', items: [{ ...EPEE, uid: 'autre-738' }, { ...EPEE, qualities }] });
/** Tire la table sur le dé `jet` pour l'épée de `c`. */
const tirer = (c: Combatant, jet: number, objet: string | undefined = EPEE.uid) =>
  applyOps(c, [TIRAGE], { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([jet]), label: 'Tirage', objet });
const qualitesDe = (c: Combatant, uid = EPEE.uid) => c.items!.find((i) => i.uid === uid)!.qualities;

describe('poserDesQualites par le tirage de la table (ADE II 04 l.150-183)', () => {
  it('38, runes naines : Solide 1, Raffiné et la Particularité, sur le seul objet en jeu', () => {
    const c = porteur();
    const sortie = tirer(c, 38);
    const posees = [{ id: 'solide', value: 1 }, { id: 'raffine' }, { id: 'runes-naines' }];
    expect(qualitesDe(c)).toEqual(posees);
    expect(qualitesDe(c, 'autre-738')).toEqual([]);
    expect(faitsDe(sortie)).toEqual([expect.objectContaining({ genre: 'effet', cible: 'cobaye', op: { op: 'poserDesQualites', qualites: posees }, arme: expect.objectContaining({ id: EPEE.uid }) })]);
  });
  it('une Qualité non répétable déjà présente ne se pose pas deux fois, et le tirage n’en dit rien', () => {
    const c = porteur({ id: 'laid' });
    expect(faitsDe(tirer(c, 72))).toEqual([]);
    expect(qualitesDe(c)).toEqual([{ id: 'laid' }]);
  });
  it('20 : aucune Particularité, l’objet reste nu', () => {
    const c = porteur();
    expect(tirer(c, 20)).toEqual([]);
    expect(qualitesDe(c)).toEqual([]);
  });
  it('sans objet en jeu, l’op lève', () => {
    const op: GameOp = { op: 'poserDesQualites', qualites: [{ id: 'laid' }] };
    for (const objet of [undefined, 'absent-738'])
      expect(() => applyOps(porteur(), [op], { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), objet })).toThrow(/objet en jeu/);
  });
  it('l’objet en jeu voyage dans le contexte gelé', () => {
    expect(gelerOpsCtx({ auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), objet: EPEE.uid }).objet).toBe(EPEE.uid);
  });
});
