/**
 * La main faible sous chaque cœur : le −2 DR du CRB à l'attaque et, arbitrage Q3, à la Parade, que lèvent une arme à
 * capacité `parade` (en défense) et un Talent à `offHandPenalty` ; sous le cœur 4e, la pénalité du LDB inchangée. La
 * variante 5e d'une arme garde ses qualités de bouclier, et la Défensive reçue deux fois ne compte qu'une.
 * CRB 036 l.170 ; CRB 086 l.74, l.246 ; CRB 087 l.34, l.63 ; CRB 021 l.25 ; LDB 14 l.78 ; #6163 (Q3, 2026-12-07)
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { attackModifiers, defenseModifiers } from './combat';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { ligneDe } from './modLine.testkit';
import { bonusDOpposition, bouclierQuiCompte, protectriceQuiCompte } from './qualities/dispatch';
import { refDeRegle } from './reglesChiffrees';
import { sommeDesModificateursDR, type Combatant, type ModificateursDuTest, type Weapon } from './types';

const SOURCE = { book: 'core-rulebook-5e', page: 304 } as const;
const GROUPE = 'groupe-de-fixture';
const GROUPE_DEFENSIF = 'groupe-defensif-de-fixture';
const PARADE = 'parade-de-fixture';
const AMBIDEXTRE = 'ambidextre-de-fixture';
const TARGE = 'targe-de-fixture';
const DAGUE = 'dague-de-fixture';
const DEUX_ARMES = 'deux-armes-de-fixture';

const PARADE_ID = idDeFixture('quality', PARADE);
const groupe = (id: string, qualities: { id: 'defensive' }[] = []) =>
  ({ id, type: 'weaponGroups', label: id, kind: 'weapon', combat: 'melee', qualities, source: SOURCE }) as const;
const fixtures = (offHandPenalty: { perLevel: number; zeroAt: number }): Omit<LivreDeTest, 'regles'> => ({
  'weaponGroups.json': [groupe(GROUPE), groupe(GROUPE_DEFENSIF, [{ id: 'defensive' }])],
  'qualities.json': [{ id: PARADE, type: 'qualities', label: 'Parade de fixture', polarite: 'atout', subType: 'arme', desc: '', source: SOURCE, capabilities: { parade: true } }],
  'talents.json': [
    { id: AMBIDEXTRE, type: 'talents', label: 'Ambidextre de fixture', max: 2, test: null, desc: '', specs: [], source: SOURCE, combat: { offHandPenalty } },
    { id: DEUX_ARMES, type: 'talents', label: 'Deux armes de fixture', max: 1, test: null, desc: '', specs: [], source: SOURCE, combat: { paradeADeuxArmes: ['dague'] } },
  ],
  'trappings.json': [{
    id: DAGUE, type: 'trappings', label: 'Dague de fixture', accord: 'feminin', categorie: 'melee', subType: { id: idDeFixture('weaponGroup', GROUPE) }, enc: 0,
    availability: null, reach: 'Très courte', localisation: null, pa: null, damage: { plusBF: true, flat: 2 }, qualities: [], price: null, source: SOURCE, shape: { id: 'dague' },
  }, {
    id: TARGE, type: 'trappings', label: 'Targe de fixture', accord: 'feminin', categorie: 'melee', subType: { id: idDeFixture('weaponGroup', GROUPE_DEFENSIF) }, shield: true, enc: 0,
    availability: null, reach: 'Personnelle', localisation: null, pa: null, damage: { plusBF: true, flat: 1 },
    qualities: [{ id: 'protectrice', value: 1 }, { id: 'inoffensive' }], price: null, source: SOURCE,
    variants: [{ when: { coeur: '5e' }, source: SOURCE, qualities: [{ id: 'protectrice', value: 1 }, { id: 'defensive' }, { id: 'inoffensive' }, { id: PARADE_ID }] }],
  }],
});

const CAT_4E: Catalogue = catalogueAvec(fixtures({ perLevel: 10, zeroAt: 2 }), { regles: {} });
const CAT_5E: Catalogue = catalogueAvec(fixtures({ perLevel: 0, zeroAt: 1 }), { regles: {}, coeur: '5e' });
const MAIN_SECONDAIRE = refDeRegle('main-secondaire');

const porteur = (ambidextreFois = 0): Combatant =>
  combattantDeTest({ talents: ambidextreFois ? [{ talentId: AMBIDEXTRE, times: ambidextreFois }] : [] });
const arme = (qualities: { id: string }[] = []): Weapon =>
  ({ label: 'Arme de fixture', type: 'melee', damage: { plusBF: true, flat: 2 }, subType: GROUPE, hands: 1, qualities, hand: 'secondaire', uid: 'o' });

/** Le montant de la ligne de main secondaire d'un Test : un DR au cœur 5e, un modificateur au cœur 4e ; `undefined` sans ligne. */
function mainSecondaire(m: ModificateursDuTest): number | undefined {
  const dr = ligneDe(m.modsDR, MAIN_SECONDAIRE);
  return dr ? dr.dr : ligneDe(m.mods, MAIN_SECONDAIRE)?.value;
}
const enAttaque = (c: Combatant, w: Weapon, cat: Catalogue) => mainSecondaire(attackModifiers(c, combattantDeTest({ id: 'cible' }), w, { kind: 'melee' }, cat));
const enParade = (c: Combatant, w: Weapon, cat: Catalogue) => mainSecondaire(defenseModifiers(c, 'parade', undefined, w, cat));

describe('Main faible sous chaque cœur (CRB 036 l.170 ; CRB 086 l.246 ; LDB 14 l.78)', () => {
  it.each([
    ['5e, sans Talent', CAT_5E, 0, [], -2, -2],
    ['5e, arme à capacité parade : la défense seule y échappe', CAT_5E, 0, [{ id: PARADE }], -2, undefined],
    ['5e, Ambidextre', CAT_5E, 1, [], undefined, undefined],
    ['4e, sans Talent', CAT_4E, 0, [], -20, -20],
    ['4e, Ambidextre ×1', CAT_4E, 1, [], -10, -10],
    ['4e, Ambidextre ×2', CAT_4E, 2, [], undefined, undefined],
  ] as const)('%s', (_cas, cat, fois, qualites, attaque, parade) => {
    const c = porteur(fois);
    const w = arme([...qualites]);
    expect({ attaque: enAttaque(c, w, cat), parade: enParade(c, w, cat) }).toEqual({ attaque, parade });
  });

  it('une arme parée de la main principale ne subit rien', () => {
    expect(enParade(porteur(), { ...arme(), hand: 'main' }, CAT_5E)).toBeUndefined();
  });
});

describe('Variante 5e d’une arme de bouclier (CRB 086 l.74 ; CRB 087 l.34, l.63)', () => {
  const targe = (cat: Catalogue): Weapon => weaponFromItem(itemFromTrappingById(TARGE, idsDeTest, undefined, undefined, cat)!, 'secondaire', undefined, undefined, cat);

  const tenant = (w: Weapon): Combatant => combattantDeTest({ weapons: [w] });

  it('au cœur 5e, la targe compte en bouclier de 1 PA, reçoit la Défensive une fois (+1 DR) et pare sans main faible', () => {
    const w = targe(CAT_5E);
    expect({ pa: bouclierQuiCompte(tenant(w), undefined, 'melee', CAT_5E)?.pa, dr: sommeDesModificateursDR(bonusDOpposition(tenant(w), 'parade', undefined, 'melee', CAT_5E)), parade: enParade(porteur(), w, CAT_5E) })
      .toEqual({ pa: 1, dr: 1, parade: undefined });
  });

  it('au cœur 4e, la targe reste celle du LDB', () => {
    const w = targe(CAT_4E);
    expect({ pa: protectriceQuiCompte(w, undefined, 'melee', CAT_4E)?.pa, dr: sommeDesModificateursDR(bonusDOpposition(tenant(w), 'parade', undefined, 'melee', CAT_4E)), parade: enParade(porteur(), w, CAT_4E) })
      .toEqual({ pa: 1, dr: 1, parade: -20 });
  });
});

describe('Dual Wielder : la Parade des formes nommées, en combat à deux armes (CRB 021 l.232)', () => {
  const porteurDeLaDague = (talent: boolean, avecMainPrincipale: boolean): { c: Combatant; w: Weapon } => {
    const objet = itemFromTrappingById(DAGUE, idsDeTest, undefined, undefined, CAT_5E)!;
    const w = weaponFromItem(objet, 'secondaire', undefined, undefined, CAT_5E);
    const c = combattantDeTest({
      talents: talent ? [{ talentId: idDeFixture('talent', DEUX_ARMES), times: 1 }] : [],
      items: [objet],
      weapons: [...(avecMainPrincipale ? [{ ...arme(), hand: 'main' as const, uid: 'm' }] : []), w],
    });
    return { c, w };
  };
  it.each([
    ['le Talent et deux armes tenues : la dague pare sans main faible', true, true, undefined],
    ['le Talent sans arme dans l’autre main : main faible', true, false, -2],
    ['deux armes sans le Talent : main faible', false, true, -2],
  ] as const)('%s', (_cas, talent, paire, attendu) => {
    const { c, w } = porteurDeLaDague(talent, paire);
    expect(enParade(c, w, CAT_5E)).toBe(attendu);
  });
});
