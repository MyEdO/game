/**
 * Plusieurs Traits Armure chez un même être (#7378) : une couche par matière, la plus haute, les couches sommées ; l'usure
 * frappe l'extérieure avant la peau. LDB 63 l.72, l.95 ; LDB 85 l.39 ; CRB 087 l.26, l.89 ; CRB 106 l.107-111
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, REGLES_DE_MAGIE, TABLES_DE_SURINCANTATION } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { armourPhysiqueAt, bypassedAP, paPortes, sourcesDuTraitA, userLePADuTrait } from './armourBypass';
import { combattantDeTest } from './combattantDeTest.testkit';
import { emptyArmour } from './items/charge';
import { userLArmure } from './items/usure';
import { armourCastDRPenalty } from './canauxDeMagie';
import type { TraitInstance } from './statEntry';

const source = { book: 'livre-de-base', page: 301 } as const;
const TRAIT = 'armure-de-fixture';
const groupe = (id: string, matiere: 'leather' | 'metal', couche: number) => ({ id, type: 'weaponGroups', label: id, kind: 'armour', matiere, couche, source });
/** Une armure d'une pièce de fixture : au cœur 5e, la maille contient le cuir. */
const bande = (id: string, subType: string, remplace: string[], remplace5e: string[]) => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'armor', subType: { id: subType }, availability: null, qualities: [], price: null,
  source, pa: 1, localisation: 'Tous', remplace, variants: [{ when: { coeur: '5e' }, source, remplace: remplace5e }],
});
const catalogue = (coeur: '4e' | '5e') => catalogueDeTest({
  'traits.json': [{ id: TRAIT, type: 'traits', label: 'Armure de fixture', desc: 'Trait.', source, parLocalisation: true, indice: { label: 'Indice' } }],
  'weaponGroups.json': [groupe('cuir-de-fixture', 'leather', 1), groupe('maille-de-fixture', 'metal', 3)],
  'trappings.json': [
    bande('legere-de-fixture', 'cuir-de-fixture', ['cuir-de-fixture'], ['cuir-de-fixture']),
    bande('moyenne-de-fixture', 'maille-de-fixture', ['maille-de-fixture'], ['cuir-de-fixture', 'maille-de-fixture']),
  ],
  'reglesOptionnelles.json': [{ id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Règle', group: 'Magie', citation: 'VDM 10 l.5-7', kind: 'flag', default: false }],
  'regles.json': REGLES_DE_MAGIE, 'surincantation.json': TABLES_DE_SURINCANTATION,
  coeur,
} as never);
const CATALOGUES = { '4e': catalogue('4e'), '5e': catalogue('5e') };

const armure = (value: number, matiere?: TraitInstance['matiere']): TraitInstance => ({ id: TRAIT, value, ...(matiere ? { matiere } : {}) });
const PEAU = armure(1, 'peau');
const CUIR = armure(1, 'leather');
const MAILLE = armure(3, 'metal');
const CASQUE: TraitInstance = { id: TRAIT, parLocalisation: { ...emptyArmour(), tete: 2 }, matiere: 'metal' };
const etre = (...traits: TraitInstance[]) => combattantDeTest({ traits });

describe.each(['4e', '5e'] as const)('les Traits Armure cumulés, au cœur %s', (coeur) => {
  const cat = CATALOGUES[coeur];

  it.each<[string, TraitInstance[], tete: number, corps: number]>([
    ['peau et barde', [PEAU, MAILLE], 4, 4],
    ['cuir et casque', [CUIR, CASQUE], 3, 1],
    ['deux armures de même matière', [MAILLE, armure(5, 'metal')], 5, 5],
    ['deux armures sans matière', [armure(1), armure(2)], 2, 2],
    ['deux peaux', [armure(3, 'peau'), armure(5, 'peau')], 5, 5],
    ['peau et armure sans matière', [PEAU, armure(2)], 3, 3],
    ['maille et casque', [MAILLE, CASQUE], 3, 3],
    ['cuir et maille de tout le corps', [CUIR, MAILLE], coeur === '5e' ? 3 : 4, coeur === '5e' ? 3 : 4],
  ])('%s, dans tout ordre', (_nom, traits, tete, corps) => {
    for (const c of [etre(...traits), etre(...[...traits].reverse())]) {
      expect([armourPhysiqueAt(c, 'tete', cat), armourPhysiqueAt(c, 'corps', cat)]).toEqual([tete, corps]);
    }
  });

  it('chaque lecteur compte ses couches : matière contournée, PA portés, pénalité d’Incantation', () => {
    const c = etre(PEAU, MAILLE);
    expect(sourcesDuTraitA(c, 'corps', cat)).toEqual([{ pa: 3, matiere: 'metal', portee: true }, { pa: 1, matiere: 'peau', portee: false }]);
    expect([bypassedAP(c, 'corps', 'metal', 4, cat), bypassedAP(c, 'corps', 'nonMetal', 4, cat)]).toEqual([3, 1]);
    expect(paPortes(c, cat)).toBe(18);
    expect(armourCastDRPenalty(etre(CUIR, CASQUE), undefined, undefined, cat)).toBe(3);
  });

  it('l’usure frappe la couche portée, puis la peau, puis rien', () => {
    const c = etre(PEAU, armure(1, 'metal'));
    const restes = [0, 1, 2].map(() => [userLePADuTrait(c, 'corps', cat), sourcesDuTraitA(c, 'corps', cat).map((s) => s.pa)]);
    expect(restes).toEqual([[true, [0, 1]], [true, [0, 0]], [false, [0, 0]]]);
    expect(armourPhysiqueAt(c, 'tete', cat)).toBe(2);
  });

  it('un Dégât au cuir use le cuir sous le casque, jamais le casque (LDB 47 l.236)', () => {
    const c = etre(CUIR, CASQUE);
    expect(userLArmure(c, { op: 'damageArmour', matiere: 'cuir' }, cat)).toMatchObject({ objet: { armure: 'tete' } });
    expect(sourcesDuTraitA(c, 'tete', cat)).toEqual([{ pa: 2, matiere: 'metal', portee: true }, { pa: 0, matiere: 'leather', portee: true }]);
  });
});
