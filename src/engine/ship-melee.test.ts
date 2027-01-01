import { CORPS_A_CORPS } from './armesDeTest.testkit';
import { elanFixe } from './elan.testkit';
import { BLESSURES_DU_BANC, sousLesTaillesDuCoup } from './tailles.testkit';
import { describe, it, expect } from 'vitest';
import { meleeVsHullBE, isArtilleryWeapon, hullHitAdjust } from './shipMelee';
import { hullShipSize } from './shipBuild';
import { woundsFromHit } from './combat';
import type { Combatant, Weapon } from './types';
import type { SizeCategory } from './size';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { drFixe, verdictFixe } from './tests.testkit';
import { RANGEES_DE_REGLE } from './ruleRefs';
import { catalogueDeTest, livreDe, NAVIGATION_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { rederivePassiveAttack } from './attaqueSansOpposition';

const source = { book: 'livre-de-test', page: 1 };
const navire = (id: string, longueurM: number, voie: 'maritime' | 'terrestre' = 'maritime'): NonNullable<LivreDeTest['vehicles.json']>[number] => ({
  id, label: id, type: 'vehicles', source,
  hull: { char: { endurance: 40, B: 60 }, bodyShape: 'vehicule' }, voies: [{ voie: { id: voie } }],
  manoeuvre: 0, ship: { crew: 1, longueurM, capacity: 10, traits: [] },
});
const bande = (id: 'minuscule' | 'moyenne' | 'enorme', min: number, max: number | null) =>
  ({ id, size: id, longueurM: { min, max }, crew: 1, costGold: 10, e: 30, b: 10, capacity: 10, propulsions: [{ propulsion: { id: 'avirons' as const }, m: 2, crew: 1 }], source });

const neutre = { minuscule: 0, tresPetite: 0, petite: 0, moyenne: 0, grande: 0, enorme: 0, monstrueuse: 0 };
/** Trois navires de longueurs déclarées, et la colonne « Taille » qui les classe (MDG 55 l.18-24) ; `appareil-temoin`,
 *  long comme `navire-temoin`, sur une voie sans table de coque. */
const cat = catalogueDeTest({
  ...NAVIGATION_DE_TEST,
  'skills.json': [CORPS_A_CORPS, { ...CORPS_A_CORPS, id: 'projectiles', label: 'Projectiles', characteristic: 'capacite-de-tir', specsSource: 'weaponGroupsRanged' }],
  'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du tir', blessures: BLESSURES_DU_BANC, cranCRB: neutre, compteAuSurnombre: { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 }, shipboardEnc: neutre, vehicleEnc: neutre, footprintSide: { ...neutre, moyenne: 1 } },
  'regles.json': [{
    id: 'taille-cible-au-tir', type: 'regles', label: 'Taille de la cible au tir', desc: '', source: { book: 'livre-de-base', page: 162 },
    rangees: RANGEES_DE_REGLE['taille-cible-au-tir'].map((id) => ({ id, label: id, value: 0, famille: 'circonstance' as const })),
  }],
  'vehicles.json': [navire('barque-temoin', 3), navire('navire-temoin', 25), navire('galion-temoin', 60), navire('appareil-temoin', 25, 'terrestre')],
  'ship-construction.json': {
    id: 'ship-construction', type: 'ship-construction', label: 'Construction témoin',
    standard: [bande('minuscule', 1, 5), bande('moyenne', 6, 40), bande('enorme', 41, null)],
    propulsion: { secondaryMalus: 1, secondaryMinM: 1, source },
    manoeuvrability: [], speedTraits: [], constructionTraits: [],
  },
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX,
    { id: 'combat-longueur-arme', type: 'reglesOptionnelles', label: 'Longueur d’arme', citation: 'LDB 62 l.170', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { id: 'combat-plafond-bonus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des bonus de Difficulté',
      citation: 'LDB 14 l.93', group: 'Combat', kind: 'param', default: 60, min: 0, max: 100 },
    { id: 'combat-plafond-malus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des malus de Difficulté',
      citation: 'LDB 14 l.93', group: 'Combat', kind: 'param', default: 30, min: 0, max: 100 },
  ],
  'weaponGroups.json': [{ id: 'armes-de-siege', type: 'weaponGroups', label: 'Armes de siège', kind: 'weapon', siege: true, source }],
});

/**
 * #25 — COQUE EN COMBAT PERSONNEL (MDG 68 « Infliger des Dégâts aux navires ») :
 *  - Taille du navire dérivée de la longueur (MDG 55 l.18-24) ;
 *  - corps à corps : TABLEAU DE COMPARAISON DES TAILLES (MDG 68 l.55-72) — BE ajusté, « – » = aucun Dégât ;
 *  - « les tirs de petites armes […] n'infligent pas assez de Dégâts pour avoir un effet sur un vaisseau » (MDG 68 l.43).
 */
describe('hullShipSize — la Taille de la coque, DÉRIVÉE du véhicule ciblé', () => {
  it('la Taille vient de la longueur du véhicule, par la table en donnée (MDG 55 l.18-24)', () => {
    expect(hullShipSize(hull('barque-temoin'), cat)).toBe('minuscule'); // 3 m
    expect(hullShipSize(hull('navire-temoin'), cat)).toBe('moyenne'); // 25 m
    expect(hullShipSize(hull('galion-temoin'), cat)).toBe('enorme'); // 60 m
  });
  it('cible qui n’est pas une coque → undefined (chemin normal intact)', () => {
    expect(hullShipSize(bruiser(), cat)).toBeUndefined();
  });
});

describe('meleeVsHullBE — Tableau de comparaison des Tailles (MDG 68 l.53-72)', () => {
  it('exemple VERBATIM (MDG 68 l.49) : halfling (Petite) vs chaloupe (Minuscule) → « le bateau triple son BE »', () => {
    expect(meleeVsHullBE('minuscule', 'petite')).toEqual({ mult: 3 });
  });
  it('exemple VERBATIM (MDG 68 l.49) : le même halfling vs un Grand bateau → « aucun Dégât »', () => {
    expect(meleeVsHullBE('grande', 'petite')).toBeNull();
  });
  it('cases de la table : Moyenne vs Minuscule → 2×BE ; Grande vs Minuscule → BE ; Monstrueuse vs Minuscule → BE−2', () => {
    expect(meleeVsHullBE('minuscule', 'moyenne')).toEqual({ mult: 2 });
    expect(meleeVsHullBE('minuscule', 'grande')).toEqual({ flat: 0 });
    expect(meleeVsHullBE('minuscule', 'enorme')).toEqual({ flat: -1 });
    expect(meleeVsHullBE('minuscule', 'monstrueuse')).toEqual({ flat: -2 });
    expect(meleeVsHullBE('enorme', 'monstrueuse')).toEqual({ mult: 4 });
    expect(meleeVsHullBE('monstrueuse', 'monstrueuse')).toBeNull(); // ligne Monstrueuse : que des « – »
  });
  it('Taille du personnage ≤ Taille du navire → « – » (aucun Dégât)', () => {
    for (const s of ['minuscule', 'tresPetite', 'petite', 'moyenne'] as SizeCategory[]) expect(meleeVsHullBE('moyenne', s)).toBeNull();
  });
});

const hull = (creatureId: string, E = 40): Combatant =>
  (blessuresSurLeProfil({ id: 'hull', name: 'Coque', camp: 'ennemis', bodyShape: 'vehicule', creatureId, pos: { x: 6, y: 5 },
    characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: E, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
    wounds: blessuresDeBase(60), advantage: elanFixe(0), conditions: [], weapons: [], skills: [], talents: [],
    armour: { corps: 0 } })) as unknown as Combatant;
const bruiser = (size?: SizeCategory): Combatant =>
  (blessuresSurLeProfil({ id: 'atk', name: 'Cogneur', camp: 'groupe', size,
    characteristics: { 'capacite-de-combat': 60, 'capacite-de-tir': 60, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [], skills: [], talents: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 } })) as unknown as Combatant;
const hache: Weapon = { name: 'Hache', type: 'melee', damage: { flat: 7, plusBF: true }, qualities: [] } as unknown as Weapon;
const arc: Weapon = { name: 'Arc', type: 'distance', subType: 'arc', damage: { flat: 7, plusBF: false }, range: 50, qualities: [] } as unknown as Weapon;
const canon: Weapon = { name: 'Canon (moyen)', type: 'distance', subType: 'armes-de-siege', weaponGroup: 'poudre-noire', damage: { flat: 14, plusBF: false }, range: 75, qualities: [] } as unknown as Weapon;

describe('hullHitAdjust — consommé par applyHit (petites armes / table des Tailles)', () => {
  it('cible non-coque → null (chemin normal intact)', () => {
    expect(hullHitAdjust('moyenne', hache, bruiser(), cat)).toBeNull();
  });
  it('sans `comparaisonDesTailles` à sa table, un véhicule à facette `ship` → null, au tir comme en mêlée (DPG 28 l.23)', () => {
    expect(hullShipSize(hull('appareil-temoin'), cat)).toBe('moyenne');
    for (const arme of [arc, canon, hache]) expect(hullHitAdjust('moyenne', arme, hull('appareil-temoin'), cat), arme.type).toBeNull();
    const [navireDeTest, ...autres] = NAVIGATION_DE_TEST['tables-de-coque.json'];
    const sansLaRegle = catalogueDeTest({ ...livreDe(cat), 'tables-de-coque.json': [{ ...navireDeTest, comparaisonDesTailles: undefined }, ...autres] });
    expect(hullHitAdjust('moyenne', arc, hull('navire-temoin'), sansLaRegle)).toBeNull();
  });
  it('tir de PETITE ARME sur une coque → bloqué (l.605) ; ARTILLERIE → passe (plancher 0)', () => {
    expect(hullHitAdjust('moyenne', arc, hull('navire-temoin'), cat)).toEqual({ blocked: 'petites-armes' });
    expect(hullHitAdjust('moyenne', canon, hull('navire-temoin'), cat)).toEqual({ extraTB: 0 });
    expect(isArtilleryWeapon(canon, cat)).toBe(true);
    expect(isArtilleryWeapon(arc, cat)).toBe(false);
  });
  it('mêlée : barque (3 m → Minuscule) frappé par un humain (Moyenne) → 2×BE (extraTB = +BE)', () => {
    expect(hullHitAdjust('moyenne', hache, hull('barque-temoin', 40), cat)).toEqual({ extraTB: 4 }); // BE 4 → 2×BE ⇔ +4
  });
  it('mêlée : navire (25 m → Moyenne) — humain Moyenne : « – » ; ogre Grande : 4×BE ; Énorme : 3×BE', () => {
    expect(hullHitAdjust('moyenne', hache, hull('navire-temoin', 40), cat)).toEqual({ blocked: 'taille' }); // écart 0 → « – »
    expect(hullHitAdjust('grande', hache, hull('navire-temoin', 40), cat)).toEqual({ extraTB: 12 }); // 4×BE ⇔ +3×BE4
    expect(hullHitAdjust('enorme', hache, hull('navire-temoin', 40), cat)).toEqual({ extraTB: 8 }); // 3×BE
  });
  it('mêlée : coque plus grande que l’attaquant → « – » (aucun Dégât)', () => {
    expect(hullHitAdjust('moyenne', hache, hull('galion-temoin'), cat)).toEqual({ blocked: 'taille' }); // 60 m → Énorme
  });
});

describe('applyHit contre un véhicule sans `comparaisonDesTailles` (DPG 28 l.23)', () => {
  const coup = (arme: Weapon, cible: Combatant, sl: number, attaquant = bruiser(), catalogue = cat) =>
    rederivePassiveAttack(attaquant, cible, arme, { roll: 21, target: 60, success: verdictFixe(true), sl: drFixe(sl), isDouble: false }, arme.type, { catalogue, deFace: false });
  it('une flèche inflige ses Dégâts moins le Bonus d’Endurance', () => {
    const res = coup(arc, hull('appareil-temoin', 40), 4);
    expect([res.damage, res.woundsLost, res.sansPrise]).toEqual([11, 7, undefined]);
    expect(res.issue).not.toHaveProperty('coque');
  });
  it('ses PA de coque se déduisent en plus (MDG 56 l.39)', () => {
    const blinde = { ...hull('appareil-temoin', 40), armour: { ...bruiser().armour, corps: 2 } };
    expect(coup(arc, blinde, 4).woundsLost).toBe(5);
  });
  it('un coup trop faible perd quand même 1 Blessure', () => {
    expect(coup({ ...arc, damage: { flat: 0, plusBF: false } } as Weapon, hull('appareil-temoin', 40), 0).woundsLost).toBe(1);
  });
  it('les règles de Taille jouent : deux catégories de plus multiplient les Dégâts (LDB 85 l.361)', () => {
    const subis = (size: SizeCategory) => coup(hache, { ...hull('appareil-temoin', 40), size }, 0, bruiser('enorme'), sousLesTaillesDuCoup(cat)).damage!;
    expect(subis('moyenne')).toBe(2 * subis('enorme'));
  });
});

describe('applyHit contre une coque (résolution complète)', () => {
  it('tir de petite arme RÉUSSI sur la coque, double : Critique obtenu (MDG 70 l.5), sans prise (MDG 68 l.43), 0 Blessure', () => {
    const h = hull('navire-temoin');
    const res = rederivePassiveAttack(bruiser(), h, arc, { roll: 11, target: 60, success: verdictFixe(true), sl: drFixe(4), isDouble: true }, 'distance', { catalogue: cat, deFace: false });
    expect(res.hit).toBe(true);
    expect(res.woundsLost).toBe(0);
    expect(res.critical).toBe(true);
    expect(res.sansPrise).toBe('coque-bloquee');
    expect(res.issue).toMatchObject({ genre: 'touche', coque: 'petites-armes' });
  });
  it('mêlée d’un humain sur une coque Énorme → touche sans AUCUN Dégât (case « – »)', () => {
    const res = rederivePassiveAttack(bruiser(), hull('galion-temoin'), hache, { roll: 21, target: 60, success: verdictFixe(true), sl: drFixe(3), isDouble: false }, 'melee', { catalogue: cat });
    expect(res.hit).toBe(true);
    expect(res.woundsLost).toBe(0);
    expect(res.issue).toMatchObject({ genre: 'touche', coque: 'taille' });
  });
  it('mêlée sur une barque (Minuscule) : BE doublé, plancher 0 (le coup peut ricocher)', () => {
    const h = hull('barque-temoin', 40); // BE 4 → mitigation 8
    const res = rederivePassiveAttack(bruiser(), h, hache, { roll: 21, target: 60, success: verdictFixe(true), sl: drFixe(3), isDouble: false }, 'melee', { catalogue: cat });
    // Dégâts = 7 + BF4 + DR3 = 14 ; soak = 2×BE(8) + PA 0 → 6 Blessures.
    expect(res.damage).toBe(14);
    expect(res.woundsLost).toBe(6);
    const weak = rederivePassiveAttack(bruiser(), h, { ...hache, damage: { flat: 0, plusBF: false } } as Weapon, { roll: 21, target: 60, success: verdictFixe(true), sl: drFixe(0), isDouble: false }, 'melee', { catalogue: cat });
    expect(weak.woundsLost).toBe(0); // plancher 0 : pas de « min 1 » contre une coque
  });
  it('mêlée faible sur une barque : les Dégâts restent ceux de l’étape 3, le BE ajusté s’encaisse à l’étape 4 (MDG 68 l.49 ; LDB 13 l.159-163)', () => {
    const h = hull('barque-temoin', 40); // BE 4 → 2×BE = 8
    const faible = rederivePassiveAttack(bruiser(), h, { ...hache, damage: { flat: 2, plusBF: false } } as Weapon, { roll: 21, target: 60, success: verdictFixe(true), sl: drFixe(0), isDouble: false }, 'melee', { catalogue: cat });
    expect(faible.damage).toBe(2); // Dégâts de l'arme + DR 0, jamais 2 − 4
    expect(faible.woundsLost).toBe(0); // 2 − (8 + 0) → plancher 0
    expect(faible.issue).toMatchObject({ genre: 'touche', mitigation: { pa: 'touches', be: 'deduit' } });
  });
});

describe('woundsFromHit — plancher 0 navire piloté par l’appelant (paramètre minWounds)', () => {
  it('minWounds 0 → un coup trop faible ricoche ; défaut 1 → plancher personnage (Robuste)', () => {
    const h = hull('navire-temoin', 50);
    expect(woundsFromHit(hache, h, undefined, 2, 0, 0, undefined, cat)).toBe(0);
    expect(woundsFromHit(hache, bruiser(), 'corps', 1, 0, 1, undefined, cat)).toBe(1);
  });
});
