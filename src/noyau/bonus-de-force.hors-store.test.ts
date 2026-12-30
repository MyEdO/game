import { issueDeMarge } from '../engine/issueDeTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { previewAttack } from './combat/apercu';
import { resolveGrappleWin } from './combat/deplacement';
import { resolveManeuver } from './combatManeuvers';
import type { TestResult } from '../engine/tests';
import { issue } from '../engine/tests.testkit';
import { tavernParams } from './tavernFlow';
import { sequenceDrBonus } from './sequenceCore';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import type { Scene } from './monde/scene';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { porteeDeTir } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { freeAttackWeapon } from '../engine/combat';
import { resolveMelee } from '../engine/toucheResolue';
import { creatureAttacks } from '../engine/creatureAttacks';
import { weaponsFromTraits } from '../engine/creatureEquip';
import { effectiveMaxWounds, forceDuPorteur, poserLesBlessures } from '../engine/characteristics';
import { formulaExpectation } from '../engine/ops/formules';
import { indiceSurLeProfil, valeurSansTirage } from '../engine/formule';
import { findTavernGameById } from '../engine/tavernGame';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { LIVRE_DU_SOUFFLE, SOUFFLE_DE_FIXTURE, TRAIT_DU_SOUFFLE, TYPES_DE_SOUFFLE } from './betesDeFixture.testkit';
import { profilDArme } from '../engine/weaponStats';
import { deFixe, desDe } from '../engine/dice.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { PASSE } from './laissezPasser.testkit';
import { poserLInventaire } from '../engine/items/pose';

// LDB 21 l.33
/** Le jet de l'attaquant, réussi de 2 DR. */
const JET_REUSSI: TestResult = { roll: 10, target: 70, base: 70, ...issue(2, true), isDouble: false };
const SOURCE = { book: 'livre-de-test', page: 1 };
/** Arme de mêlée de test : +BF+4. */
const ARME_DE_MELEE = 'arme-de-melee-de-test';
/** Arme de jet de test : portée BF×2. */
const ARME_DE_JET = 'arme-de-jet-de-test';
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'trappings.json': [...(LIVRE['trappings.json'] ?? []),
    { id: ARME_DE_MELEE, type: 'trappings', label: 'Arme de mêlée de test', accord: 'feminin', categorie: 'melee', subType: { id: 'base' }, enc: 1, availability: 'commune', reach: 'Moyenne', localisation: null, pa: null, damage: { plusBF: true, flat: 4 }, qualities: [], price: { gold: 0, silver: 0, brass: 1 }, source: SOURCE },
    { id: ARME_DE_JET, type: 'trappings', label: 'Arme de jet de test', accord: 'feminin', categorie: 'distance', subType: { id: 'lancer' }, enc: 0, availability: 'commune', reach: null, range: { bf: 2 }, localisation: null, pa: null, damage: { plusBF: true, flat: 2 }, qualities: [], price: { gold: 0, silver: 0, brass: 1 }, source: SOURCE },
  ],
  'traits.json': [...(LIVRE['traits.json'] ?? []), ...LIVRE_DU_SOUFFLE['traits.json']!],
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []), ...LIVRE_DU_SOUFFLE['maneuvers.json']!],
  'breath-types.json': [...(LIVRE['breath-types.json'] ?? []), ...LIVRE_DU_SOUFFLE['breath-types.json']!],
});
const objetDeTest = (id: string) => entreeDe('trappings', id, CAT);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const scene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 10, h: 10 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(100).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

const armeDe = (c: Combatant, id: string): Weapon => {
  const it: ItemInstance = { ...garanti(itemFromTrappingById(id, idsDeTest, objetDeTest, undefined, CAT), id, 'trapping'), uid: id, equipped: true };
  poserLInventaire(c, [it]);
  recomputeLoadout(c, CAT);
  return garanti(c.weapons.find((w) => w.uid === id), id, 'arme dérivée');
};

const heros = (frenetique: boolean, armeId: string): { c: Combatant; w: Weapon } => {
  const c = combattantDeTest({ id: 'h', pos: { x: 0, y: 0 }, characteristics: { force: 40 }, ...(frenetique ? { psychState: [{ type: 'frenesie' }] } : {}) });
  return { c, w: armeDe(c, armeId) };
};

describe('Bonus de Force en Frénésie (LDB 21 l.33)', () => {
  it('aperçu d’attaque : arme +BF+4, Force 40 → 9 en Frénésie, 8 sinon', () => {
    const cible = combattantDeTest({ id: 't', pos: { x: 1, y: 0 } });
    const dmg = (fr: boolean): number => {
      const { c, w } = heros(fr, ARME_DE_MELEE);
      const get = (() => ({ scene: scene(), battle: { combatants: [c, cible], movementUsed: 0 }, party: [], compagnies: [], detenus: [], facing: {}, gameTime: 0, ecrireAuJournal: () => {} })) as unknown as () => Jeu;
      return previewAttack(get, c, cible, 'corps', { weapon: w }).dmg;
    };
    expect(dmg(true)).toBe(9);
    expect(dmg(false)).toBe(8);
  });

  it('dégâts appliqués : +1 Blessure en Frénésie au même jet', () => {
    const coup = (fr: boolean) => {
      const { c, w } = heros(fr, ARME_DE_MELEE);
      return resolveMelee(c, combattantDeTest({ id: 't', pos: { x: 1, y: 0 } }), w, desDe(deFixe(12)), { defense: 'aucune' });
    };
    const fr = coup(true), no = coup(false);
    expect(fr.hit && no.hit).toBe(true);
    expect((fr.damage ?? 0) - (no.damage ?? 0)).toBe(1);
  });

  it('portée d’une arme de jet BF×2, Force 40 → 10 m en Frénésie, 8 m sinon (LDB 62)', () => {
    const r = (fr: boolean): number | null => { const { c, w } = heros(fr, ARME_DE_JET); return porteeDeTir(objetDeTest, c, w, CAT); };
    expect(r(true)).toBe(10);
    expect(r(false)).toBe(8);
  });
});

const frenesie = (fr: boolean) => (fr ? { psychState: [{ type: 'frenesie' as const }] } : {});
const combattant = (fr: boolean, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id: 'f', pos: { x: 0, y: 0 }, characteristics: { force: 40 }, ...frenesie(fr), ...over });

describe('Tout lecteur du Bonus de Force passe par bonusDe (LDB 21 l.33)', () => {
  it('lutte gagnée, option Dégâts : +1 Blessure en Frénésie', () => {
    const perte = (fr: boolean): number => {
      const foe = combattantDeTest({ id: 't', pos: { x: 1, y: 0 }, characteristics: { endurance: 10 } });
      poserLesBlessures(foe, blessuresDeBase(30, 30, foe));
      resolveGrappleWin(combattant(fr), foe, 'degats', issueDeMarge(0), 50, idsDeTest);
      return 30 - foe.wounds.current;
    };
    expect(perte(true) - perte(false)).toBe(1);
  });

  it('portée de Sort (Bonus de Force) m, Force 40 → 5 m en Frénésie, 4 m sinon', () => {
    expect(valeurSansTirage({ bonusOf: 'force' }, combattant(true))).toBe(5);
    expect(valeurSansTirage({ bonusOf: 'force' }, combattant(false))).toBe(4);
  });

  it('espérance IA : {bonusOf: force} → 5 en Frénésie, 4 sinon', () => {
    expect(formulaExpectation({ bonusOf: 'force' }, combattant(true))).toBe(5);
    expect(formulaExpectation({ bonusOf: 'force' }, combattant(false))).toBe(4);
  });

  it('bras de fer : Bonus de Force au DR, 5 en Frénésie, 4 sinon', () => {
    const params = tavernParams(garanti(findTavernGameById('bras-de-fer'), 'bras-de-fer', 'jeu de taverne'));
    expect(sequenceDrBonus(params, combattant(true))).toBe(5);
    expect(sequenceDrBonus(params, combattant(false))).toBe(4);
  });

  it('Blessures max d’un combattant : +1 en Frénésie (BF + 2×BE + BFM)', () => {
    const profil = { force: 40, endurance: 30, 'force-mentale': 30 };
    expect(effectiveMaxWounds(combattant(true, { characteristics: profil }))).toBe(14);
    expect(effectiveMaxWounds(combattant(false, { characteristics: profil }))).toBe(13);
  });

  it('profil nu et Indice figé : bonus sans la part passive', () => {
    expect(valeurSansTirage({ bonusOf: 'force' }, () => 40)).toBe(4);
    expect(indiceSurLeProfil(combattant(true))({ bonusOf: 'force' })).toBe(4);
  });

  it('Souffle : rayon (Bonus de Force de la cible au centre) — 5 m (3 cases) en Frénésie, 4 m (2 cases) sinon', () => {
    /** Le héros `l`, à 3 cases du centre, est-il dans le souffle ? Il l'est quand sa défense s'ouvre (`defenseDeManoeuvre`). */
    const atteint = (fr: boolean): boolean => {
      const souffle = [{ id: TRAIT_DU_SOUFFLE, value: 14, arg: TYPES_DE_SOUFFLE.feu }];
      const E = combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 0, y: 0 }, traits: souffle, characteristics: { endurance: 40 } });
      const centre = combattantDeTest({ id: 'c', camp: 'groupe', pos: { x: 6, y: 0 }, characteristics: { force: 40 }, conditions: [{ id: 'surpris', value: 1 }], ...frenesie(fr) });
      const loin = combattantDeTest({ id: 'l', camp: 'groupe', pos: { x: 9, y: 0 } });
      const attaque = garanti(creatureAttacks(souffle, CAT).find((a) => a.cle === SOUFFLE_DE_FIXTURE), SOUFFLE_DE_FIXTURE, 'attaque');
      banc.setState({ pendingCascade: null, battle: { ...garanti(banc.getState().battle ?? { combatants: [] }, 'battle', 'banc'), combatants: [E, centre, loin], over: null, log: [] } as never });
      resolveManeuver(banc.getState, banc.setState, PASSE, E, attaque.def, attaque.indice, JET_REUSSI, 0, centre);
      return !!banc.getState().pendingCascade?.participants.some((p) => p.kind === 'defenseDeManoeuvre' && p.actorId === loin.id);
    };
    expect(atteint(true)).toBe(true);
    expect(atteint(false)).toBe(false);
  });

});

describe('Arme naturelle dont l’Indice inclut le BF : la part passive s’y ajoute (LDB 85 l.35, l.237 ; LDB 21 l.33)', () => {
  const traits = [{ id: 'arme', value: 8 }, { id: 'morsure', value: 7 }, { id: 'langue-prehensile', value: 6, range: 10 }];
  const creature = (fr: boolean): { c: Combatant; arme: Weapon } => {
    const c = combattant(fr, { camp: 'ennemis', traits });
    c.weapons = weaponsFromTraits(traits, undefined);
    return { c, arme: garanti(c.weapons.find((w) => w.label === 'Arme'), 'Arme', 'arme du trait') };
  };
  const gratuite = (kind: string): Weapon => freeAttackWeapon(garanti(creatureAttacks(traits).find((a) => a.kind === kind), kind, 'attaque'));
  const cible = (): Combatant => combattantDeTest({ id: 't', pos: { x: 1, y: 0 } });

  it('Arme +8 : aperçu 9 en Frénésie, 8 sinon ; fiche idem', () => {
    const apercu = (fr: boolean): number => {
      const { c, arme } = creature(fr);
      const t = cible();
      const get = (() => ({ scene: scene(), battle: { combatants: [c, t], movementUsed: 0 }, party: [], compagnies: [], detenus: [], facing: {}, gameTime: 0, ecrireAuJournal: () => {} })) as unknown as () => Jeu;
      return previewAttack(get, c, t, 'corps', { weapon: arme }).dmg;
    };
    expect(apercu(true)).toBe(9);
    expect(apercu(false)).toBe(8);
    const fiche = (fr: boolean): number | undefined => { const { c, arme } = creature(fr); return profilDArme(arme, forceDuPorteur(c)).degats?.total; };
    expect(fiche(true)).toBe(9);
    expect(fiche(false)).toBe(8);
  });

  it('Arme +8 et Morsure +7 : +1 Blessure appliquée en Frénésie au même jet', () => {
    for (const arme of [(fr: boolean) => creature(fr).arme, () => gratuite('morsure')]) {
      const coup = (fr: boolean) => resolveMelee(creature(fr).c, cible(), arme(fr), desDe(deFixe(12)), { defense: 'aucune' });
      const fr = coup(true), no = coup(false);
      expect(fr.hit && no.hit).toBe(true);
      expect((fr.damage ?? 0) - (no.damage ?? 0)).toBe(1);
    }
  });

  it('Langue préhensile +6 : l’Indice n’inclut pas le BF, aucun +1 (LDB 85 l.213)', () => {
    const langue = gratuite('langue');
    expect(profilDArme(langue, forceDuPorteur(creature(true).c)).degats?.total).toBe(6);
  });
});
