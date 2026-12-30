/**
 * `poserDesQualites` pose les Qualités sur l'objet en jeu (`OpsCtx.objet`), jouée par le tirage de la table des
 * Particularités et Malédictions, l'argument d'une Qualité posé ou tiré sur une table de Cibles.
 * ADE II 04 l.118-133, l.150-183 ; LDB 60 l.26
 */
import { describe, expect, it } from 'vitest';
import { applyOps } from './ops';
import { gelerOpsCtx } from './ops/contexte';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { faitsDe } from './faits';
import { idsDeTest } from './idsDeTest.testkit';
import type { Combatant, ItemInstance, QualityInstance } from './types';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { qualiteDeFixture } from './bouclierDuCrb.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';

const EPEE: ItemInstance = { uid: 'epee-738', label: 'Épée de fixture', kind: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], enc: 1, equipped: false };
const TIRAGE: GameOp = { op: 'rollTable', table: { id: 'particularites-et-maledictions' } };
const porteur = (...qualities: QualityInstance[]): Combatant =>
  combattantDeTest({ id: 'cobaye', camp: 'groupe', items: [{ ...EPEE, uid: 'autre-738' }, { ...EPEE, qualities }] });
/** Tire la table sur le dé `jet` pour l'épée de `c`. */
const tirer = (c: Combatant, jet: number, objet: string | undefined = EPEE.uid, ...suite: number[]) =>
  opsAuxDes(c, [TIRAGE], { auteurId: null, idNeuf: idsDeTest, label: 'Tirage', objet }, desEnSuite([jet, ...suite]));
const qualitesDe = (c: Combatant, uid = EPEE.uid) => c.items!.find((i) => i.uid === uid)!.qualities;

describe('poserDesQualites par le tirage de la table (ADE II 04 l.150-183)', () => {
  it('38, runes naines : Solide 1, Raffiné et la Particularité, sur le seul objet en jeu', () => {
    const c = porteur();
    const sortie = tirer(c, 38);
    const posees = [{ id: 'solide', value: 1 }, { id: 'raffine' }, { id: 'runes-naines' }];
    expect(qualitesDe(c)).toEqual(posees);
    expect(qualitesDe(c, 'autre-738')).toEqual([]);
    expect(faitsDe(sortie)).toEqual([expect.objectContaining({ genre: 'effet', cible: 'cobaye', op: { op: 'poserDesQualites', qualities: posees }, arme: expect.objectContaining({ id: EPEE.uid }) })]);
  });
  it('une Qualité non répétable déjà présente ne se pose pas deux fois, et le tirage n’en dit rien', () => {
    const c = porteur({ id: 'laid' });
    expect(faitsDe(tirer(c, 72))).toEqual([]);
    expect(qualitesDe(c)).toEqual([{ id: 'laid' }]);
  });
  it('une Qualité à Indice qui se répète monte l’Indice de celle que l’objet a ; posée pour un temps, elle reste à part (LDB 60 l.30-32)', () => {
    const solide: GameOp = { op: 'poserDesQualites', qualities: [{ id: 'solide', value: 1 }] };
    const c = porteur({ id: 'solide', value: 2 });
    const ctx = { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), objet: EPEE.uid };
    applyOps(c, [solide], ctx);
    expect(qualitesDe(c)).toEqual([{ id: 'solide', value: 3 }]);
    applyOps(c, [solide], { ...ctx, defaultUntilTime: 60 });
    expect(qualitesDe(c)).toEqual([{ id: 'solide', value: 3 }, { id: 'solide', value: 1, jusquA: 60 }]);
  });
  it('20 : aucune Particularité, l’objet reste nu', () => {
    const c = porteur();
    expect(tirer(c, 20)).toEqual([]);
    expect(qualitesDe(c)).toEqual([]);
  });
  it('sans objet en jeu, l’op lève', () => {
    const op: GameOp = { op: 'poserDesQualites', qualities: [{ id: 'laid' }] };
    for (const objet of [undefined, 'absent-738'])
      expect(() => applyOps(porteur(), [op], { auteurId: null, idNeuf: idsDeTest, objet })).toThrow(/objet en jeu/);
  });
  const RELANCE: GameOp = { op: 'rollTable', table: { id: 'particularites-et-maledictions' }, relance: { rangees: ['particularite-aucune', 'particularite-runes-naines'], mod: 40 } };
  it.each([[[72], ['laid']], [[10, 32], ['laid']], [[38, 45], ['vitalite-puisee']], [[20, 98], ['morceau-de-malepierre']]])('dés %j : la rangée nommée se relance à +40 (ADE II 04 l.112)', (jets, ids) => {
    const c = porteur();
    opsAuxDes(c, [RELANCE], { auteurId: null, idNeuf: idsDeTest, objet: EPEE.uid }, desEnSuite(jets));
    expect(qualitesDe(c)!.map((q) => q.id)).toEqual(ids);
  });
  it('au choix : les Qualités d’Artisanat que l’objet n’a pas, la première quand personne ne choisit (ADE II 04 l.109, l.113)', () => {
    const offertes: (readonly string[])[] = [];
    const c = porteur({ id: 'raffine' });
    const ctx = { auteurId: null, idNeuf: idsDeTest, objet: EPEE.uid };
    applyOps(c, [{ op: 'poserDesQualites', auChoix: 'atout' }], { ...ctx, onChoixDOp: (_cible, _op, options) => { offertes.push(options.map((o) => o.key)); return true; } });
    expect(qualitesDe(c)).toEqual([{ id: 'raffine' }]);
    expect(offertes[0]).toContain('solide');
    expect(offertes[0]).not.toContain('raffine');
    applyOps(c, [{ op: 'poserDesQualites', auChoix: 'atout' }], ctx);
    expect(qualitesDe(c)!.map((q) => q.id)).toEqual(['raffine', offertes[0][0]]);
  });
  it('l’objet non identifié reçoit ses Qualités sans que le journal les nomme (ADE II 04 l.154)', () => {
    const c = combattantDeTest({ id: 'cobaye', camp: 'groupe', items: [{ ...EPEE, identified: false }] });
    const [fait] = faitsDe(tirer(c, 72));
    expect(qualitesDe(c)!.map((q) => q.id)).toEqual(['laid']);
    expect(fait).toMatchObject({ genre: 'effet', op: { op: 'poserDesQualites', qualities: [] } });
  });
  it('l’objet en jeu voyage dans le contexte gelé', () => {
    expect(gelerOpsCtx({ auteurId: null, idNeuf: idsDeTest, objet: EPEE.uid }).objet).toBe(EPEE.uid);
  });
});

describe('l’argument d’une Particularité, tiré par sa rangée (ADE II 04 l.159, l.167)', () => {
  it.each([[1, 'soleil'], [6, 'soleil'], [7, 'mannslieb'], [9, 'mannslieb'], [10, 'morrslieb']])('l’astre : %i sur 1d10, %s', (de, arg) => {
    const c = porteur();
    tirer(c, 79, EPEE.uid, de);
    expect(qualitesDe(c)).toEqual([{ id: 'puissance-d-un-astre', arg }]);
  });
  it('le dieu des rites miraculeux, jamais Shallya', () => {
    const dieux = Array.from({ length: 9 }, (_, i) => { const c = porteur(); tirer(c, 21, EPEE.uid, i + 1); return qualitesDe(c)[0]; });
    expect(dieux.map((q) => q.id)).toEqual(Array(9).fill('rites-miraculeux'));
    expect(dieux.map((q) => q.arg)).toEqual(['manann', 'morr', 'myrmidia', 'ranald', 'rhya', 'sigmar', 'taal', 'ulric', 'verena']);
  });
  it('un autre dieu se pose à côté du premier, le même non', () => {
    const c = porteur({ id: 'rites-miraculeux', arg: 'ulric' });
    tirer(c, 21, EPEE.uid, 8);
    expect(qualitesDe(c)).toHaveLength(1);
    tirer(c, 21, EPEE.uid, 1);
    expect(qualitesDe(c).map((q) => q.arg)).toEqual(['ulric', 'manann']);
  });
});

describe('l’argument d’une Qualité, tiré sur le Tableau de créature aléatoire (ADE II 04 l.118-133)', () => {
  const cat = catalogueAvec({ 'qualities.json': [{ ...qualiteDeFixture('tueuse-738', {}), specsSource: 'ciblesPsy' }] as never });
  const poser = (c: Combatant, pick: number, ...jets: number[]) =>
    opsAuxDes(c, [{ op: 'poserDesQualites', qualities: [{ id: 'tueuse-738' as never }], target: { pick, table: { id: 'creature-aleatoire' } } }], { auteurId: null, idNeuf: idsDeTest, label: 'Tirage', objet: EPEE.uid, catalogue: cat }, desEnSuite(jets));
  it.each([[1, 'gobelins-et-snotlings'], [19, 'gobelins-et-snotlings'], [20, 'orcs'], [55, 'demon'], [90, 'sans-raison'], [100, 'jabberslythes']])('un résultat de %i vise %s', (jet, arg) => {
    const c = porteur();
    poser(c, 1, jet);
    expect(qualitesDe(c)).toEqual([{ id: 'tueuse-738', arg }]);
  });
  it('deux tirages posent deux Cibles, un tirage déjà porté n’en pose aucune', () => {
    const c = porteur();
    poser(c, 2, 99, 86);
    poser(c, 1, 99);
    expect(qualitesDe(c).map((q) => q.arg)).toEqual(['dragons', 'geants']);
  });
});

describe('poserDesQualites : maudire et lever (VDM 02 l.410, l.700-714 ; VDM 12 l.786)', () => {
  const ctx = { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), objet: EPEE.uid };
  const offertes = (kind: ItemInstance['kind'], auChoix: 'bienfait' | 'mefait', trappingId?: string): string[] => {
    const lues: string[] = [];
    const c = combattantDeTest({ id: 'cobaye', camp: 'groupe', items: [{ ...EPEE, kind, ...(trappingId ? { trappingId } : {}) }] });
    applyOps(c, [{ op: 'poserDesQualites', auChoix }], { ...ctx, onChoixDOp: (_c, _o, options) => { lues.push(...options.map((o) => o.key)); return true; } });
    return lues;
  };

  it('le choix offre les parts qui vont à l’objet, une fois par valeur de l’Indice', () => {
    expect(offertes('melee', 'bienfait')).toEqual(['adresse-maudite/10', 'adresse-maudite/20', 'adresse-maudite/30', 'tranchant-maudit', 'fureur-offerte', 'pointe-maudite']);
    expect(offertes('distance', 'bienfait')).toEqual(['adresse-maudite/10', 'adresse-maudite/20', 'adresse-maudite/30', 'fureur-offerte']);
    expect(offertes('armor', 'mefait')).toContain('bravoure-usurpee');
    expect(offertes('melee', 'mefait')).not.toContain('bravoure-usurpee');
    expect(offertes('misc', 'mefait')).toContain('remords-soudain');
  });

  it('l’Art pose maudit, un Bienfait et un Méfait ; la levée les retire tous et l’arme reste Magique', () => {
    const c = porteur({ id: 'laid' });
    applyOps(c, [{ op: 'poserDesQualites', qualities: [{ id: 'maudit' }] }, { op: 'poserDesQualites', auChoix: 'bienfait' }, { op: 'poserDesQualites', auChoix: 'mefait' }], ctx);
    expect(qualitesDe(c)).toEqual([{ id: 'laid' }, { id: 'maudit' }, { id: 'adresse-maudite', value: 10 }, { id: 'empathie-sanglante' }]);
    applyOps(c, [{ op: 'poserDesQualites', retire: { malediction: true, qualities: ['maudit'] }, qualities: [{ id: 'magique' }] }], ctx);
    expect(qualitesDe(c)).toEqual([{ id: 'laid' }, { id: 'magique' }]);
  });
});
