import { describe, it, expect } from 'vitest';
import { penalitesEnVigueur, qualityWearMods } from './wearPenalty';
import { passiveMods } from './trauma';
import { testValue } from './skills';
import { candidatsDuGroupe } from './testDeGroupe';
import { drPassifs } from './conditions';
import { totalEncumbrance } from './items';
import type { Combatant, ItemInstance, QualityInstance } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';

const source = { book: 'livre-de-base', page: 292 } as const;
const source5e = { book: 'core-rulebook-5e', page: 299 } as const;
const LAID = 'objet-laid-penalise';
/** Le type d'armure : sa pénalité en pourcentage au cœur 4e, en DR au cœur 5e (LDB 63 l.92 ; CRB 087 l.85). */
const typeDArmure = (id: string, couche: number): NonNullable<LivreDeTest['weaponGroups.json']>[number] => ({
  id, type: 'weaponGroups', label: id, kind: 'armour', matiere: 'metal', couche, source,
  penalitesDePort: [{ competence: { id: 'discretion' }, valeur: -10 }],
  variants: [{ when: { coeur: '5e' }, source: source5e, penalitesDePort: [{ competence: { id: 'discretion' }, dr: -1 }] }],
});
const cat = catalogueDeTest({
  ...LIVRE_DES_COMPETENCES,
  'weaponGroups.json': [typeDArmure('mailles', 2), typeDArmure('plate', 3)],
  'trappings.json': [{
    id: 'armure-moyenne', type: 'trappings', label: 'Armure moyenne', accord: 'feminin', categorie: 'armor', subType: { id: 'mailles' },
    availability: 'limitee', qualities: [], price: null, source, remplace: ['mailles'],
  }],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, { id: LAID, type: 'reglesOptionnelles', label: 'Objets Laids', ref: 'LDB 60 l.54', group: 'Possessions', kind: 'flag', default: true, hint: 'Laid.' }],
  'qualities.json': [
    { id: 'pratique', type: 'qualities', label: 'Pratique', polarite: 'atout', subType: 'objet', source, capabilities: { penalitesDePort: 'reduitesDUnNiveau' } },
    { id: 'peu-fiable', type: 'qualities', label: 'Peu Fiable', polarite: 'defaut', subType: 'objet', source, capabilities: { penalitesDePort: 'doublees' } },
    {
      id: 'laid', type: 'qualities', label: 'Laid', polarite: 'defaut', subType: 'objet', source, passive: [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }],
      variants: [
        { when: { coeur: '5e', rule: LAID, equals: true }, source: source5e, passive: [{ op: 'testMod', amount: -1, unite: 'dr', characteristic: 'sociabilite' }] },
        { when: { coeur: '5e', rule: LAID, equals: false }, source: source5e, passive: [] },
        { when: { coeur: '4e', rule: LAID, equals: false }, passive: [] },
      ],
    },
    { id: 'precise', type: 'qualities', label: 'Précise', polarite: 'atout', subType: 'arme', source },
    { id: 'volumineux', type: 'qualities', label: 'Volumineux', polarite: 'defaut', subType: 'objet', source, capabilities: { encDelta: 1, encPorteeUn: true } },
  ],
});
const cat5e = catalogueDeTest({ ...livreDe(cat), coeur: '5e' });
const sansLaid = (coeur: '4e' | '5e') => catalogueDeTest({ ...livreDe(cat), coeur, regles: { [LAID]: false } });

/** Le total des pénalités de port de `c` à la Compétence `skill`. */
const total = (c: Combatant, skill: string, k = cat): number =>
  penalitesEnVigueur(c, k).filter((e) => e.competence.id === skill).reduce((s, e) => s + e.value, 0);

type Penalite = NonNullable<ItemInstance['penalitesDePort']>[number];
/** Pénalité de port en pourcentage (LDB 63 l.12) ou en DR (CRB 087 l.79). */
const port = (skill: Penalite['competence']['id'], valeur: number): Penalite => ({ competence: { id: skill }, valeur });
const portDR = (skill: Penalite['competence']['id'], dr: number): Penalite => ({ competence: { id: skill }, dr });
const q = (id: string): QualityInstance => ({ id });

const piece = (penalitesDePort: Penalite[], qualities: QualityInstance[] = [], subType = 'cuir-bouilli', uid = 'a1'): ItemInstance =>
  ({ uid, label: 'Heaume', kind: 'armor', subType, qualities, penalitesDePort, pa: 2, locs: ['tete'], enc: 2, equipped: true });

function mkWearer(...items: ItemInstance[]): Combatant {
  return combattantDeTest({
    id: 'h', label: 'A', kind: 'heros',
    characteristics: { initiative: 40, agilite: 40, sociabilite: 40 },
    items,
  });
}

describe('pénalités de port au cœur 4e (LDB 63 l.12, l.92 ; LDB 60 l.22, l.58)', () => {
  it('somme la pénalité de la pièce à sa Compétence', () => {
    const c = mkWearer(piece([port('discretion', -10), port('perception', -20)]));
    expect([total(c, 'perception'), total(c, 'discretion')]).toEqual([-20, -10]);
  });
  it('ignore une pièce NON équipée', () => {
    expect(total(mkWearer({ ...piece([port('perception', -20)]), equipped: false }), 'perception')).toBe(0);
  });
  it('Pratique réduit d’un niveau, plancher 0 ; Peu Fiable double', () => {
    expect(total(mkWearer(piece([port('perception', -20)], [q('pratique')])), 'perception')).toBe(-10);
    expect(total(mkWearer(piece([port('discretion', -10)], [q('pratique')])), 'discretion')).toBe(0);
    expect(total(mkWearer(piece([port('discretion', -10)], [q('peu-fiable')])), 'discretion')).toBe(-20);
  });
  it('Pratique et Peu Fiable ensemble : la réduction, puis le doublement, quel que soit leur ordre', () => {
    expect(total(mkWearer(piece([port('perception', -20)], [q('pratique'), q('peu-fiable')])), 'perception')).toBe(-20);
    expect(total(mkWearer(piece([port('perception', -20)], [q('peu-fiable'), q('pratique')])), 'perception')).toBe(-20);
  });
  it('chaque type porté compte sa pénalité une fois, en plus de celles des pièces (LDB 63 l.92)', () => {
    const c = mkWearer(piece([], [], 'mailles', 'a'), piece([], [], 'mailles', 'b'), piece([port('discretion', -10)], [], 'plate', 'c'));
    expect(total(c, 'discretion')).toBe(-30);
  });
  it('la pénalité du type est celle de sa pièce la plus lourde, dans tous les ordres', () => {
    const [pratique, commune] = [piece([], [q('pratique')], 'mailles', 'a'), piece([], [], 'mailles', 'b')];
    expect([mkWearer(pratique, commune), mkWearer(commune, pratique), mkWearer(pratique)].map((c) => total(c, 'discretion'))).toEqual([-10, -10, 0]);
  });
  it('une armure d’une pièce dit sa pénalité entière, sans celle de son type (LDB 63 l.102)', () => {
    const moyenne: ItemInstance = { ...piece([port('discretion', -10)], [], 'mailles'), trappingId: 'armure-moyenne' };
    expect(total(mkWearer(moyenne), 'discretion')).toBe(-10);
  });
});

describe('pénalités de port au cœur 5e (CRB 087 l.15, l.79, l.85)', () => {
  it('la pénalité du type compte une fois par type porté, celle de la pièce une fois par pièce', () => {
    const c = mkWearer(piece([], [], 'mailles', 'a'), piece([], [], 'mailles', 'b'), piece([portDR('perception', -2)], [], 'plate', 'c'));
    expect([total(c, 'discretion', cat5e), total(c, 'perception', cat5e)]).toEqual([-2, -2]);
  });
  it('un pourcentage d’un livre du cœur 4e se lit en DR, son zéro retiré (CRB 116 l.19)', () => {
    expect(total(mkWearer(piece([port('discretion', -10)])), 'discretion', cat5e)).toBe(-1);
  });
  it('Pratique réduit d’un DR, plancher 0, et Peu Fiable double (CRB 084 l.27, l.51)', () => {
    expect(total(mkWearer(piece([portDR('perception', -2)], [q('pratique')])), 'perception', cat5e)).toBe(-1);
    expect(total(mkWearer(piece([portDR('discretion', -1)], [q('pratique')])), 'discretion', cat5e)).toBe(0);
    expect(total(mkWearer(piece([portDR('perception', -2)], [q('peu-fiable')])), 'perception', cat5e)).toBe(-4);
  });
  it('la pénalité en DR pèse sur le Test de sa Compétence, au nom de la pièce, et laisse sa valeur intacte', () => {
    const c = mkWearer(piece([portDR('perception', -2)]));
    expect(qualityWearMods(c, cat5e).map((m) => m.op)).toEqual([{ op: 'testMod', amount: -2, unite: 'dr', skills: [{ id: 'perception' }] }]);
    expect(drPassifs(c, { skill: { id: 'perception' } }, cat5e)).toEqual([{ label: 'Heaume', dr: -2, famille: 'jet', ref: undefined }]);
    expect(drPassifs(c, { skill: { id: 'discretion' } }, cat5e)).toEqual([]);
    expect(testValue(c, { skill: { id: 'perception' } }, undefined, cat5e)).toBe(40);
  });
});

describe('testValue + port d’armure', () => {
  const coiffe: ItemInstance = { uid: 'a', label: 'Coiffe de mailles', kind: 'armor', qualities: [], penalitesDePort: [port('perception', -10)], enc: 2, equipped: true };
  it('testValue soustrait la pénalité de Perception d’une coiffe équipée', () => {
    const c = combattantDeTest({ kind: 'heros', characteristics: { initiative: 40 }, items: [coiffe] });
    expect(testValue(c, { skill: { id: 'perception' } }, undefined, cat)).toBe(30);
  });
  it('la porte du Test de groupe propose le héros non armuré pour un Test de Perception', () => {
    const armure = combattantDeTest({ id: 'arm', kind: 'heros', characteristics: { initiative: 45 }, items: [coiffe] });
    const leste = combattantDeTest({ id: 'leste', kind: 'heros', characteristics: { initiative: 40 } });
    expect(candidatsDuGroupe([armure, leste], { skill: { id: 'perception' } }, {}, cat)!.propose.actor.id).toBe('leste');
  });
});

describe('Laid (Sociabilité)', () => {
  const deLaid = (c: Combatant, k = cat) => passiveMods(c, k).filter((m) => m.src?.id === 'laid').map((m) => m.op);
  it('un modificateur par Laid ÉQUIPÉ, aucun pour un Laid non équipé', () => {
    const c = mkWearer({ ...piece([], [q('laid')]), uid: 'a' }, { ...piece([], [q('laid')]), uid: 'b', kind: 'misc', equipped: false });
    expect(deLaid(c)).toEqual([{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }]);
  });
  it('un objet Laid équipé impose -10 aux Tests Soc (caractéristique brute)', () => {
    expect(testValue(mkWearer(piece([], [q('laid')])), { characteristic: 'sociabilite' }, undefined, cat)).toBe(30);
  });
  it('Laid pénalise le Charme et laisse la Perception intacte', () => {
    const c = mkWearer(piece([], [q('laid')]));
    expect(testValue(c, { skill: { id: 'charme' } }, undefined, cat)).toBe(30);
    expect(testValue(c, { skill: { id: 'perception' } }, undefined, cat)).toBe(40);
  });
  it('au cœur 5e, Laid retire un DR aux Tests de Sociabilité et laisse leur valeur intacte (CRB 084 l.47)', () => {
    const c = mkWearer(piece([], [q('laid')]));
    expect(deLaid(c, cat5e)).toEqual([{ op: 'testMod', amount: -1, characteristic: 'sociabilite', unite: 'dr' }]);
    expect(drPassifs(c, { skill: { id: 'charme' } }, cat5e).map((l) => l.dr)).toEqual([-1]);
    expect(testValue(c, { skill: { id: 'charme' } }, undefined, cat5e)).toBe(40);
  });
  it('règle « Objets Laids » désactivée : aucune pénalité, aux deux cœurs (LDB 60 l.54 ; CRB 084 l.47)', () => {
    const c = mkWearer(piece([], [q('laid')]));
    expect([deLaid(c, sansLaid('4e')), deLaid(c, sansLaid('5e'))]).toEqual([[], []]);
  });
});

it('lit les deux pénalités d’équipement dans le catalogue du Test', () => {
  const livre = livreDe(cat);
  const qualites = livre['qualities.json'] ?? [];
  const privee = { id: 'defaut-prive', type: 'qualities', label: 'Défaut privé', polarite: 'defaut', subType: 'objet', source } as const;
  const a = catalogueDeTest({
    ...livre,
    'qualities.json': [...qualites, {
      ...privee, passive: [{ op: 'testMod', amount: -17, characteristic: 'sociabilite' }],
    }],
  });
  const b = catalogueDeTest({
    ...livre,
    'qualities.json': [...qualites, {
      ...privee, passive: [{ op: 'testMod', amount: -31, characteristic: 'sociabilite' }], capabilities: { beats: ['pratique'] },
    }],
  });
  const porteur = mkWearer(piece([port('perception', -20)], [q(privee.id), q('pratique')]));
  expect([a, b, a].map((catalogue) => [
    testValue(porteur, { characteristic: 'sociabilite' }, undefined, catalogue),
    testValue(porteur, { skill: { id: 'perception' } }, undefined, catalogue),
  ])).toEqual([[23, 30], [9, 20], [23, 30]]);
});

describe('Volumineux porté', () => {
  it('une armure Volumineux portée vaut Enc 1 (LDB 60 l.62)', () => {
    const c = mkWearer({ ...piece([], [q('volumineux')]), enc: 3 });
    expect(totalEncumbrance(c, cat)).toBe(1);
  });
});
