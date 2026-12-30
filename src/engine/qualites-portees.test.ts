import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectiveChar } from './characteristics';
import { combattantDeTest } from './combattantDeTest.testkit';
import { suspendSource } from './suspension';
import { effectiveTalents } from './talentsPossedes';
import { passiveMods } from './trauma';
import type { ItemInstance } from './types';

const source = { book: 'livre-de-base', page: 292 } as const;
type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
const qualite = (id: string, subType: Qualite['subType'], over: Partial<Qualite> = {}): Qualite =>
  ({ id, type: 'qualities', label: id, polarite: 'atout', subType, source, ...over });
const ENDURANCE = { op: 'charMod', characteristic: 'endurance', mod: 5 } as const;
const talent = (id: string, over: Partial<NonNullable<LivreDeTest['talents.json']>[number]> = {}): NonNullable<LivreDeTest['talents.json']>[number] =>
  ({ id, type: 'talents', label: id, max: 1, test: null, specs: [], source, ...over });
const cat = catalogueDeTest({
  'talents.json': [
    talent('coup-de-fixture', { max: 2, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 5 }] }),
    talent('savoir-de-fixture', { specs: [{ id: 'nains', label: 'Nains' }, { id: 'elfes', label: 'Elfes' }] }),
  ],
  'qualities.json': [
    qualite('resilience-armure', 'armure', { passive: [ENDURANCE] }),
    qualite('resilience-objet', 'objet', { passive: [ENDURANCE] }),
    qualite('resilience-arme', 'arme', { passive: [ENDURANCE, { op: 'weaponRollMod', phase: 'attaque', flatMod: 10 }] }),
    qualite('d-arme', 'arme', { passive: [
      { op: 'weaponRollMod', phase: 'attaque', flatMod: 10 }, { op: 'weaponDamageMod', plusUnits: true },
      { op: 'armourPierce', amount: 1 }, { op: 'critOnRoll', mod: 10, equals: 0 },
    ] }),
    qualite('octroi', 'objet', { passive: [
      { op: 'grantTalent', talent: { id: 'coup-de-fixture' } }, { op: 'grantTalent', talent: { id: 'savoir-de-fixture', spec: 'nains' } },
    ] }),
    qualite('laid', 'objet', { polarite: 'defaut', passive: [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }] }),
  ],
});
const objet = (uid: string, kind: ItemInstance['kind'], ids: string[], over: Partial<ItemInstance> = {}): ItemInstance =>
  ({ uid, label: uid, kind, qualities: ids.map((id) => ({ id })), enc: 1, equipped: true, ...over });
const porteur = (...items: ItemInstance[]) => combattantDeTest({ camp: 'groupe', characteristics: { endurance: 30 }, items });
const endurance = (...items: ItemInstance[]) => effectiveChar(porteur(...items), 'endurance', cat);
const qualitesLues = (c: ReturnType<typeof porteur>) => passiveMods(c, cat).filter((m) => m.src?.category === 'qualities');

describe('Qualité d’un objet porté ou tenu : ses ops de porteur (ADE II 04 l.369)', () => {
  it.each(['resilience-armure', 'resilience-objet', 'resilience-arme'])('%s : +5 Endurance, quel que soit son sous-type', (id) => {
    expect(endurance(objet('a', 'misc', [id]))).toBe(35);
    expect(endurance(objet('a', 'armor', [id]))).toBe(35);
  });
  it('un objet rangé ne donne rien', () => {
    expect(endurance(objet('a', 'misc', ['resilience-objet'], { equipped: false }))).toBe(30);
  });
  it('une arme tenue agit sur son porteur, une arme non tenue non', () => {
    const c = porteur(objet('epee', 'melee', ['resilience-arme'], { equipped: false }));
    expect(effectiveChar(c, 'endurance', cat)).toBe(30);
    c.weapons = [{ uid: 'epee', label: 'epee', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] }];
    expect(effectiveChar(c, 'endurance', cat)).toBe(35);
  });
  it('la même Qualité sur deux objets ne se cumule pas (ADE II 04 l.216)', () => {
    expect(endurance(objet('a', 'armor', ['resilience-armure']), objet('b', 'armor', ['resilience-armure']))).toBe(35);
  });
  it('les ops de l’arme restent à l’arme', () => {
    expect(qualitesLues(porteur(objet('a', 'melee', ['d-arme'])))).toEqual([]);
  });
  it('Laid : un seul modificateur de −10, nommé par sa Qualité (LDB 60 l.54)', () => {
    expect(qualitesLues(porteur(objet('a', 'misc', ['laid']), objet('b', 'armor', ['laid'])))).toEqual([
      { op: { op: 'testMod', amount: -10, characteristic: 'sociabilite' }, kind: 'intrinseque', src: { category: 'qualities', id: 'laid' } },
    ]);
  });
});

describe('Talents octroyés par la Qualité d’un objet porté ou tenu (ADE II 04 l.228)', () => {
  const COUP = { talentId: 'coup-de-fixture', spec: undefined, times: 1 };
  const NAINS = { talentId: 'savoir-de-fixture', spec: 'nains', times: 1 };
  const amulette = (uid = 'amulette', over: Partial<ItemInstance> = {}) => objet(uid, 'misc', ['octroi'], over);

  it('objet porté : Talents possédés, leur passif compris', () => {
    expect(effectiveTalents(porteur(amulette()), cat)).toEqual([COUP, NAINS]);
    expect(endurance(amulette())).toBe(35);
  });
  it('objet rangé : aucun Talent', () => {
    expect(effectiveTalents(porteur(amulette('amulette', { equipped: false })), cat)).toEqual([]);
  });
  it('arme : Talents possédés tant qu’elle est tenue', () => {
    const c = porteur(objet('epee', 'melee', ['octroi'], { equipped: false }));
    expect(effectiveTalents(c, cat)).toEqual([]);
    c.weapons = [{ uid: 'epee', label: 'epee', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] }];
    expect(effectiveTalents(c, cat)).toEqual([COUP, NAINS]);
  });
  it('la même Qualité sur deux objets n’octroie qu’une fois', () => {
    expect(effectiveTalents(porteur(amulette('a'), amulette('b')), cat)).toEqual([COUP, NAINS]);
  });
  it('le Talent acquis prime sur l’octroi, une autre spécialisation s’y ajoute', () => {
    const c = porteur(amulette());
    c.talents = [{ talentId: 'coup-de-fixture', times: 2 }, { talentId: 'savoir-de-fixture', spec: 'elfes', times: 1 }];
    expect(effectiveTalents(c, cat)).toEqual([...c.talents, NAINS]);
  });
  it('un Talent octroyé se suspend comme un Talent acquis (LDB 40 l.77)', () => {
    const c = porteur(amulette());
    suspendSource(c, { category: 'talents', id: 'coup-de-fixture' }, { scale: 'rounds', left: 3 }, 'Colère');
    expect(effectiveTalents(c, cat)).toEqual([NAINS]);
  });
});
