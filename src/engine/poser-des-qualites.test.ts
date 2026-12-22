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
  const RELANCE: GameOp = { op: 'rollTable', table: { id: 'particularites-et-maledictions' }, relance: { rangees: ['particularite-aucune', 'particularite-runes-naines'], mod: 40 } };
  it.each([[[72], ['laid']], [[10, 32], ['laid']], [[38, 45], ['vitalite-puisee']], [[20, 98], ['morceau-de-malepierre']]])('dés %j : la rangée nommée se relance à +40 (ADE II 04 l.112)', (jets, ids) => {
    const c = porteur();
    applyOps(c, [RELANCE], { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite(jets), objet: EPEE.uid });
    expect(qualitesDe(c)!.map((q) => q.id)).toEqual(ids);
  });
  it('au choix : les Qualités d’Artisanat que l’objet n’a pas, la première quand personne ne choisit (ADE II 04 l.109, l.113)', () => {
    const offertes: (readonly string[])[] = [];
    const c = porteur({ id: 'raffine' });
    const ctx = { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), objet: EPEE.uid };
    applyOps(c, [{ op: 'poserDesQualites', auChoix: 'atout' }], { ...ctx, onChoixDeQualite: (_cible, _op, options) => { offertes.push(options); return true; } });
    expect(qualitesDe(c)).toEqual([{ id: 'raffine' }]);
    expect(offertes[0]).toContain('solide');
    expect(offertes[0]).not.toContain('raffine');
    applyOps(c, [{ op: 'poserDesQualites', auChoix: 'atout' }], ctx);
    expect(qualitesDe(c)!.map((q) => q.id)).toEqual(['raffine', offertes[0][0]]);
  });
  it('l’objet non identifié reçoit ses Qualités sans que le journal les nomme (ADE II 04 l.154)', () => {
    const c = combattantDeTest({ id: 'cobaye', kind: 'heros', items: [{ ...EPEE, identified: false }] });
    const [fait] = faitsDe(tirer(c, 72));
    expect(qualitesDe(c)!.map((q) => q.id)).toEqual(['laid']);
    expect(fait).toMatchObject({ genre: 'effet', op: { op: 'poserDesQualites', qualites: [] } });
  });
  it('l’objet en jeu voyage dans le contexte gelé', () => {
    expect(gelerOpsCtx({ auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), objet: EPEE.uid }).objet).toBe(EPEE.uid);
  });
});
