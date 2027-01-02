import * as declenchement from './declenchement';
import { issueDeMarge } from '../engine/issueDeTest';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect, vi } from 'vitest';
import { applyShipPostes } from './monde/shipPostes';
import { availableAttacks } from './effetsDeManoeuvre';
import { resolveWeaponArea, areaTargets, type AreaHit } from './combatArea';
import { hydratePoste, mannedPosteWeapon } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponWithAmmo } from '../engine/items/munitions';
import { seedBattleRng } from './battleRng';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant, ShipPoste, Weapon } from '../engine/types';
import type { Scene } from './monde/scene';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { nomDe } from '../engine/nom';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * PILONNAGE INDIRECT (« Viser une CASE ») — AA 78 l.33-35 / ADE II : une pièce à TIR INDIRECT (mortier,
 * catapulte — « arc élevé », `desc` AA : « projeter des explosifs par-dessus les murs ») vise un POINT au
 * sol (pas forcément un combattant) ; son Atout Explosion/Tir de zone frappe alors qui se trouve dans le
 * rayon AUTOUR de cette case. RÉUTILISE le résolveur d'aire UNIQUE `resolveWeaponArea` (partagé avec le tir
 * direct ET la bordée navale) via un CENTRE optionnel (`AreaHit.center`) — strictement additif : le tir
 * direct (centre absent → position de la primaire) reste byte-identique (cf. siege-emplacement.hors-store.test cas E).
 *
 * Le tir INDIRECT est marqué par un FLAG DONNÉE (`trappings.json` → `indirect:true`, propagé Trapping →
 * ItemInstance → Weapon), PAS par une liste en dur. Les canons restent du tir DIRECT (inchangés).
 */

const CHARS = (CT = 75) =>
  ({ 'capacite-de-combat': 30, 'capacite-de-tir': CT, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 });

const mkGunner = (id: string, pos: { x: number; y: number }, CT = 75): Combatant =>
  combattantDeTest({
    id, label: id, camp: 'groupe', characteristics: CHARS(CT),
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos,
  });

const mkCrewman = (id: string): Combatant =>
  combattantDeTest({ id, label: id, camp: 'neutre', conditions: [], weapons: [], skills: [], talents: [], characteristics: CHARS(30) as never,
    wounds: blessuresDeBase(5) });

const mkEnemy = (id: string, x: number, y: number, E = 0, wounds = 50): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, conditions: [], weapons: [], skills: [], talents: [],
    characteristics: { ...CHARS(0), endurance: E }, wounds: blessuresDeBase(wounds), advantage: elanFixe(0),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });

const mkEmplacement = (poste: ShipPoste, pos = { x: 0, y: 0 }): Combatant =>
  combattantDeTest({ id: 'emplacement', label: 'Affût', camp: 'ennemis', pos, conditions: [], weapons: [],
    wounds: blessuresDeBase(30), advantage: elanFixe(0), postes: [poste] });

const mkPoste = (engineId: string, crewIds: string[]): ShipPoste =>
  ({ ...hydratePoste({ engin: { id: engineId } }, idsDeTest('it')), crewIds });

/** Scène terrestre minimale (40×40 d'herbe, 2 m/case). */
const groundScene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

/** Mortier + bombe Explosion 5 (Dégâts 12) = arme EFFECTIVE (qualité a-explosion fusionnée). */
function mortarWithBomb(chef: Combatant): Weapon {
  const mortier = mannedPosteWeapon(chef, { ...hydratePoste({ engin: { id: 'mortier' } }, idsDeTest('it')), crewIds: ['chef'] })!;
  const bomb = itemFromTrappingById('bombe-de-mortier', idsDeTest)!;
  return weaponWithAmmo(mortier, bomb);
}

// (a) CASE VIDE entourée d'un groupe : Explosion centrée sur la CASE (pas un combattant), tout le rayon
//     subit DR+Dégâts, hors rayon indemne. AUCUNE cible primaire (le centre n'est pas un combattant).
describe('(a) Viser une CASE VIDE entourée — toutes les cibles du rayon subissent DR+Dégâts', () => {
  it('Explosion centrée sur la case : rayon touché, hors rayon épargné, sans primaire', () => {
    seedBattleRng(7);
    const chef = mkGunner('chef', { x: 0, y: 0 });
    const w = mortarWithBomb(chef);
    expect(w.qualities.some((q) => q.id === 'a-explosion')).toBe(true);

    const center = { x: 10, y: 0 }; // CASE VIDE — aucun combattant dessus
    const e1 = mkEnemy('e1', 9, 0); // 1 case du centre (≤ ceil(5/2)=3)
    const e2 = mkEnemy('e2', 11, 0); // 1 case
    const e3 = mkEnemy('e3', 12, 0); // 2 cases
    const far = mkEnemy('far', 14, 0); // 4 cases > rayon → indemne
    const combatants = [chef, e1, e2, e3, far];
    banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: groundScene() as never, party: [], facing: {} });
    const get = () => banc.getState();
    const set = ((p: never) => banc.setState(p)) as never;

    const w1 = e1.wounds.current, w2 = e2.wounds.current, w3 = e3.wounds.current, wf = far.wounds.current;
    const hit: AreaHit = { passe: PASSE, attacker: chef, weapon: w, damage: 12, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 10, center };
    const { lines } = resolveWeaponArea(get, set, hit, areaTargets(null, combatants, 2));
    expect(lines.length).toBeGreaterThan(0);
    expect(e1.wounds.current).toBeLessThan(w1);
    expect(e2.wounds.current).toBeLessThan(w2);
    expect(e3.wounds.current).toBeLessThan(w3);
    expect(far.wounds.current).toBe(wf); // hors rayon → indemne
  });
});

// (b) CASE SANS PERSONNE (et personne dans le rayon) : aucune victime, pas de crash.
describe('(b) Viser une case déserte — aucune victime, pas de crash', () => {
  it('rayon vide → resolveWeaponArea ne mute rien et ne lève rien', () => {
    seedBattleRng(7);
    const chef = mkGunner('chef', { x: 0, y: 0 });
    const w = mortarWithBomb(chef);
    const far = mkEnemy('far', 14, 0);
    const combatants = [chef, far];
    banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: groundScene() as never, party: [], facing: {} });
    const get = () => banc.getState();
    const set = ((p: never) => banc.setState(p)) as never;

    const wf = far.wounds.current;
    const hit: AreaHit = { passe: PASSE, attacker: chef, weapon: w, damage: 12, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 30, center: { x: 30, y: 30 } };
    expect(() => resolveWeaponArea(get, set, hit, areaTargets(null, combatants, 2))).not.toThrow();
    expect(far.wounds.current).toBe(wf); // hors rayon → intact
  });
});

// (c) NON-RÉGRESSION du tir DIRECT : centre ABSENT → l'aire se centre sur la position de la PRIMAIRE
//     (parité avec siege-emplacement cas E). La primaire est EXCLUE de l'aire, le voisinage est touché.
describe('(c) Non-régression tir direct — centre absent ⇒ aire centrée sur la primaire', () => {
  it('primaire présente, center absent : voisins touchés, hors rayon épargné', () => {
    seedBattleRng(7);
    const chef = mkGunner('chef', { x: 0, y: 0 });
    const w = mortarWithBomb(chef);
    const cible = mkEnemy('cible', 10, 0);
    const a = mkEnemy('a', 11, 0); // 1 case ≤ rayon
    const b = mkEnemy('b', 12, 0); // 2 cases ≤ rayon
    const far = mkEnemy('far', 14, 0); // 4 cases > rayon
    const combatants = [chef, cible, a, b, far];
    banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: groundScene() as never, party: [], facing: {} });
    const get = () => banc.getState();
    const set = ((p: never) => banc.setState(p)) as never;

    const wa = a.wounds.current, wb = b.wounds.current, wf = far.wounds.current;
    const hit: AreaHit = { passe: PASSE, attacker: chef, primaryTarget: cible, weapon: w, damage: 12, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 10 };
    const { lines } = resolveWeaponArea(get, set, hit, areaTargets(null, combatants, 2));
    expect(lines.length).toBeGreaterThan(0);
    expect(a.wounds.current).toBeLessThan(wa);
    expect(b.wounds.current).toBeLessThan(wb);
    expect(far.wounds.current).toBe(wf);
  });
});

// (d) Un engin DIRECT (canon) NE propose PAS le placeur de case ; un engin INDIRECT (mortier) OUI. Le
//     flag est DONNÉE (Weapon.indirect, dérivé du trapping), surfacé par l'option de tir « Servir … ».
describe('(d) Routage data-driven — seul un engin indirect expose le ciblage de CASE', () => {
  const mkBattle = (combatants: Combatant[]): BattleState =>
    ({ combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] }) as unknown as BattleState;

  const posteOption = (engineId: string) => {
    const poste = mkPoste(engineId, ['gunner', 's1']);
    const gunner = mkGunner('gunner', { x: 5, y: 5 });
    const s1 = mkCrewman('s1');
    const all = [mkEmplacement(poste), gunner, s1, mkEnemy('cible', 9, 5)];
    applyShipPostes(all);
    return availableAttacks(banc.getState().scene, gunner, mkBattle(all)).find((o) => o.id === 'poste');
  };

  it('mortier (tir indirect) → l’option « Servir » porte indirect:true', () => {
    const opt = posteOption('mortier');
    expect(opt).toBeTruthy();
    expect(opt!.indirect).toBe(true);
  });

  it('canon (tir direct) → l’option « Servir » NE porte PAS indirect', () => {
    const opt = posteOption('canon-petit');
    expect(opt).toBeTruthy();
    expect(opt!.indirect).toBeFalsy();
  });

  it('baliste (tir direct) → l’option « Servir » NE porte PAS indirect', () => {
    const opt = posteOption('baliste');
    expect(opt).toBeTruthy();
    expect(opt!.indirect).toBeFalsy();
  });
});

// (e) ROUTAGE LIVE — armer « Servir le mortier » OUVRE le placeur de case ; viser une CASE ouvre la modale de
//     tir (attaque de siège, centre = case), dont la résolution DÉTONE sur le rayon (réutilise resolveWeaponArea).
describe('(e) Routage live — placeur de case + pilonnage via la modale de tir existante', () => {
  it('armerLAttaque(poste) ouvre le placeur ; poserLePointDImpact pilonne la case → rayon blessé', () => {
    seedBattleRng(7);
    const poste = mkPoste('mortier', ['gunner']);
    const gunner = mkGunner('gunner', { x: 0, y: 0 }, 90);
    gunner.skills = [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }] as never;
    poserLInventaire(gunner, [itemFromTrappingById('bombe-de-mortier', idsDeTest)!]); // munition Explosion 5 en inventaire (selectedAmmo)
    const e1 = mkEnemy('e1', 9, 0);
    const e2 = mkEnemy('e2', 11, 0);
    const far = mkEnemy('far', 20, 0); // hors rayon (10 cases du point d'impact)
    const all = [mkEmplacement(poste, { x: 0, y: 1 }), gunner, e1, e2, far];
    applyShipPostes(all);
    banc.setState({
      battle: { combatants: all, order: all.map((c) => c.id), turn: all.findIndex((c) => c.id === 'gunner'), round: 1, acted: false, log: [], crewActed: {}, zones: [] } as never,
      party: [gunner], facing: {}, scene: groundScene() as never, pendingSiegeAim: null, pendingCascade: null,
    });

    // 1) ARMER « Servir le mortier » → placeur de CASE ouvert (rayon de l'Explosion).
    banc.getState().armerLAttaque('poste');
    const sa = banc.getState().pendingSiegeAim;
    expect(sa).toBeTruthy();
    expect(sa!.radius).toBeGreaterThan(0);

    // 2) VISER une case VIDE entre les ennemis → modale de tir (attaque de siège, cible-repère = plus proche).
    banc.getState().poserLePointDImpact({ x: 10, y: 0 });
    const pa = attaqueEnCours(banc.getState());
    expect(pa).toBeTruthy();
    expect(pa!.siege).toBe(true);
    expect(pa!.center).toEqual({ x: 10, y: 0 });
    expect(banc.getState().pendingSiegeAim).toBeNull(); // placeur refermé

    // 3) RÉSOLUTION : le jet de tir (normal) puis l'Appliquer DÉTONENT sur la case → rayon blessé, hors rayon indemne.
    const w1 = e1.wounds.current, w2 = e2.wounds.current, wf = far.wounds.current;
    lancerLAttaque(banc.getState());
    const { netSL } = attaqueEnCours(banc.getState())!.result!;
    expect(netSL, 'prémisse : un DR à transmettre').toBeGreaterThan(0);
    const espion = vi.spyOn(declenchement, 'fireTriggers');
    banc.getState().jetValider('cascade');
    expect(new Set(espion.mock.calls.filter(([, , trigger]) => trigger === 'onHit').map(([, , , ctx]) => ctx.issue?.sl)), 'les effets de l’arme lisent le DR du tir').toEqual(new Set([netSL]));
    espion.mockRestore();
    expect(e1.wounds.current).toBeLessThan(w1);
    expect(e2.wounds.current).toBeLessThan(w2);
    expect(far.wounds.current).toBe(wf);
    expect(banc.getState().battle!.acted).toBe(true); // Action consommée
  });

  it('viser une case déserte rend le refus au siège qui visait', () => {
    seedBattleRng(7);
    const poste = mkPoste('mortier', ['gunner']);
    const gunner = mkGunner('gunner', { x: 0, y: 0 }, 90);
    poserLInventaire(gunner, [itemFromTrappingById('bombe-de-mortier', idsDeTest)!]);
    const far = mkEnemy('far', 30, 30);
    const all = [mkEmplacement(poste, { x: 0, y: 1 }), gunner, far];
    applyShipPostes(all);
    banc.setState({
      mode: 'battle', journal: [],
      battle: { combatants: all, order: all.map((c) => c.id), turn: all.findIndex((c) => c.id === 'gunner'), round: 1, acted: false, log: [], crewActed: {}, zones: [] } as never,
      party: [gunner], facing: {}, scene: groundScene() as never, pendingSiegeAim: { gunnerId: 'gunner', weaponUid: gunner.weapons.find((w) => w.uid === poste.item.uid)!.uid!, radius: 3, rangeTiles: null }, pendingCascade: null,
      net: { ...initialNet(), mode: 'hote', ownership: { [gunner.id]: 1 }, slots: [1, 0, 0, 0] },
    });
    const refus = vi.fn();
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'cliquerLaCase', [{ x: 10, y: 0 }], refus)).toBe('appliquee');
    expect(refus.mock.calls).toEqual([[{ motif: 'siegeSansCible', qui: nomDe(gunner) }]]);
    expect(banc.getState().journal).toEqual([]);
    expect(attaqueEnCours(banc.getState())).toBeNull(); // tir à vide → aucune modale ouverte
    expect(far.wounds.current).toBe(far.wounds.max);
  });
});
