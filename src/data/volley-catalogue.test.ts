import { describe, it, expect, afterEach } from 'vitest';
import { resolveVolley } from '../engine/volley';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { causeDuCoupCritique } from '../engine/combat';
import { jetDePiece } from '../engine/modeDeCombat';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { critiquesDuCoup, relanceLaLocalisation } from '../engine/critical';
import { crewTestSuccess } from '../engine/crewMorale';
import { setRule, resetRule } from '../engine/policy';
import type { Combatant, ShipPoste } from '../engine/types';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { emptyArmour } from '../engine/items/charge';

const gunner = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'neutre', characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 }, conditions: [], wounds: blessuresDeBase(10), items: [], ...over });

const poste = (crewIds: string[], flat = 14, qualities: { id: string; value?: number }[] = [], trappingId = 'canon-moyen'): ShipPoste =>
  ({ side: 'tribord', item: { uid: 'gun-' + crewIds.join('') + flat, trappingId, label: 'Canon', kind: 'distance', subType: 'armes-de-siege', damage: { flat, plusBF: false }, range: 75, qualities }, crewIds }) as unknown as ShipPoste;

const ship = (): Combatant => combattantDeTest({ id: 'ship', label: 'Navire', camp: 'neutre', bodyShape: 'vehicule', conditions: [], weapons: [] });

const hull = (E: number, armourCorps = 0, wounds = 90): Combatant =>
  combattantDeTest({ id: 'target', label: 'Coque', camp: 'ennemis', bodyShape: 'vehicule', characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: E, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 }, armour: { ...emptyArmour(), corps: armourCorps }, conditions: [], wounds: blessuresDeBase(90, wounds) });

const navire = (wounds: number, blindage = 0): Combatant => ({ ...hull(40, blindage, wounds), creatureId: 'cogue' }) as Combatant;

/** La volée des `postes` sur `cible`, chaque pièce au dé `roll`. */
const volee = (postes: ShipPoste[], cible: Combatant, dr: number, success: boolean, crew: Combatant[], roll: number) =>
  resolveVolley(ship(), postes, dr, success, crew, undefined, catalogueDuProcessus()).map((s) => ({ ...s, coup: toucheAuJetPose(s.tireur, cible, s.weapon, jetDePiece(s.issue, roll), s.issue.sl, { deFace: false }) }));

describe('resolveVolley — la bordée RÉUTILISE le pipeline de tir (MDG 73 l.73)', () => {
  const target = () => hull(40);

  it('pièce servie : Dégâts = arme + DR partagé − BE ; une pièce NON servie ne tire pas', () => {
    const r = volee([poste(['g1']), poste([])], target(), 3, true, [gunner('g1')], 34);
    expect(r).toHaveLength(1);
    expect(r[0].coup.damage).toBe(17);
    expect(r[0].coup.woundsLost).toBe(13);
  });

  it('« pour le meilleur et pour le pire » (MDG 73 l.73) : sur un Test RÉUSSI, un DR de 0 n’ajoute ni ne retire rien', () => {
    const r = volee([poste(['g1'])], target(), 0, true, [gunner('g1')], 34);
    expect(r[0].coup.damage).toBe(14);
    expect(r[0].coup.woundsLost).toBe(10);
  });

  it('munition fusionnée : Dégâts de la munition s’appliquent (réutilise weaponWithAmmo)', () => {
    const g = gunner('g1', { items: [{ uid: 'boulet', trappingId: 'boulet-et-poudre', label: 'Boulet', kind: 'ammo', subType: 'munition-de-siege', damage: { flat: 4, plusBF: false }, qualities: [], qty: 5 } as never] });
    const r = volee([poste(['g1'])], target(), 3, true, [g], 34);
    expect(r[0].coup.damage).toBe(21);
    expect(r[0].ammo?.label).toBe('Boulet');
  });

  it('Perforante de la munition perce le Blindage de la Coque (MDG 56 l.39)', () => {
    const armored = () => navire(90, 4);
    const plain = volee([poste(['g1'], 14, [], 'baliste')], armored(), 3, true, [gunner('g1')], 34);
    const perf = gunner('g1', { items: [{ uid: 'p', trappingId: 'carreau-de-baliste', label: 'Carreau', kind: 'ammo', subType: 'munition-de-siege', damage: { flat: 0, plusBF: false }, qualities: [{ id: 'perforante' }], qty: 5 } as never] });
    const r = volee([poste(['g1'], 14, [], 'baliste')], armored(), 3, true, [perf], 34);
    expect(r[0].coup.woundsLost).toBeGreaterThan(plain[0].coup.woundsLost!);
  });

  it('sous-effectif (Arme d’équipe 3 à 1 servant) → Imprécise : −1 DR sur la pièce', () => {
    const adE = [{ id: 'arme-d-equipe', value: 3 }];
    const full = volee([poste(['a', 'b', 'c'], 14, adE)], target(), 5, true, [gunner('a'), gunner('b'), gunner('c')], 34);
    const short = volee([poste(['a'], 14, adE)], target(), 5, true, [gunner('a')], 34);
    expect(short[0].coup.damage).toBe(full[0].coup.damage! - 1);
  });

  it('coque à 0 Blessure → tout coup est un Critique (MDG 70 l.5)', () => {
    const cible = navire(0);
    const r = volee([poste(['g1'])], cible, 3, true, [gunner('g1')], 34);
    expect(r[0].coup.critical, '34 ≠ double : pas de Coup Critique').toBe(false);
    const compte = critiquesDuCoup(cible, { coupCritique: causeDuCoupCritique(r[0].coup), prise: true, current: 0, touche: true, relance: relanceLaLocalisation(cible, { coupCritique: causeDuCoupCritique(r[0].coup), prise: true, current: 0 }), blessures: r[0].coup.woundsLost ?? 0 });
    expect(compte.critiques.map((c) => c.origine)).toEqual(['a-zero']);
  });

  it('double sur le 1d100 → Critique', () => {
    const r = volee([poste(['g1'])], target(), 3, true, [gunner('g1')], 33);
    expect(r[0].coup.critical).toBe(true);
  });
});

/** MDG 72 l.9, MDG 73 l.73 ; LDB 62 l.286 ; MDG 70 l.5 */
describe('resolveVolley — Test d’équipage RATÉ : la bordée manque en bloc (MDG 72 l.9)', () => {
  const target = () => hull(40);
  const POINTUE = [{ id: 'pointue' }];

  it('les pièces font feu (Recharge + munition consommables) mais n’infligent NI Dégâts NI Blessures', () => {
    const g = gunner('g1', { items: [{ uid: 'boulet', trappingId: 'boulet-et-poudre', label: 'Boulet', kind: 'ammo', subType: 'munition-de-siege', damage: { flat: 4, plusBF: false }, qualities: [], qty: 5 } as never] });
    const r = volee([poste(['g1'])], target(), -1, false, [g], 34);
    expect(r).toHaveLength(1);
    expect(r[0].ammo?.uid).toBe('boulet');
    expect(r[0].coup.damage ?? 0).toBe(0);
    expect(r[0].coup.woundsLost ?? 0).toBe(0);
    expect(r[0].coup.hit).toBe(false);
  });

  it('Pointue (+1 DR « à tout Test réussi », LDB 62 l.286) est MUETTE sur un Test raté', () => {
    const sans = volee([poste(['g1'])], target(), -1, false, [gunner('g1')], 34);
    const avec = volee([poste(['g1'], 14, POINTUE)], target(), -1, false, [gunner('g1')], 34);
    expect(avec[0].coup.damage).toBe(sans[0].coup.damage);
    expect(avec[0].coup.damage ?? 0).toBe(0);
  });

  it('Pointue paie EN REVANCHE sur un Test réussi : +1 DR (non-régression)', () => {
    const sans = volee([poste(['g1'])], target(), 3, true, [gunner('g1')], 34);
    const avec = volee([poste(['g1'], 14, POINTUE)], target(), 3, true, [gunner('g1')], 34);
    expect(avec[0].coup.damage).toBe(sans[0].coup.damage! + 1);
  });

  it('AUCUN Critique sur un Test raté — ni sur un double de localisation, ni sur une coque à 0', () => {
    const dbl = volee([poste(['g1'])], target(), -1, false, [gunner('g1')], 33);
    expect(dbl[0].coup.critical).toBe(false);
    const sunk = volee([poste(['g1'])], navire(0), -1, false, [gunner('g1')], 34);
    expect(sunk[0].coup.critical).toBe(false);
  });

  it('SONDE #1019 (DR d’équipage 3 / 1 / 0 / −1 / −20, pièce Pointue) : Dégâts nuls dès que le Test est raté', () => {
    const mesure = (dr: number) => volee([poste(['g1'], 14, POINTUE)], target(), dr, crewTestSuccess(dr), [gunner('g1')], 34)[0].coup;
    expect(mesure(3).damage).toBe(18);
    expect(mesure(1).damage).toBe(16);
    expect(mesure(0).damage ?? 0).toBe(0);
    expect(mesure(-1).damage ?? 0).toBe(0);
    expect(mesure(-20).damage ?? 0).toBe(0);
    expect(mesure(-20).woundsLost ?? 0).toBe(0);
  });
});

/** MDG 72 l.9 */
describe('crewTestSuccess — seuil de succès du Test d’équipage (MDG 72 l.9)', () => {
  afterEach(() => resetRule('equipage-zero-dr-succes'));

  it('par défaut : 1 DR ou plus = succès, 0 = échec', () => {
    expect(crewTestSuccess(1)).toBe(true);
    expect(crewTestSuccess(4)).toBe(true);
    expect(crewTestSuccess(0)).toBe(false);
    expect(crewTestSuccess(-1)).toBe(false);
  });

  it('règle optionnelle « 0 DR compte comme un succès » : le 0 bascule, le négatif reste un échec', () => {
    setRule('equipage-zero-dr-succes', true);
    expect(crewTestSuccess(0)).toBe(true);
    expect(crewTestSuccess(1)).toBe(true);
    expect(crewTestSuccess(-1)).toBe(false);
  });

  it('bordée à DR 0 : muette par défaut, portante sous l’option (les DEUX bords)', () => {
    const volleyAt0 = () => volee([poste(['g1'])], hull(40), 0, crewTestSuccess(0), [gunner('g1')], 34);
    expect(volleyAt0()[0].coup.damage ?? 0).toBe(0);
    setRule('equipage-zero-dr-succes', true);
    expect(volleyAt0()[0].coup.damage).toBe(14);
    expect(volleyAt0()[0].coup.woundsLost).toBe(10);
  });
});

describe('resolveVolley — une CRÉATURE ciblée encaisse comme sous un tir ordinaire', () => {
  const PA = 2;
  const pirate = (): Combatant =>
    (blessuresSurLeProfil({ ...gunner('pirate', { camp: 'ennemis' }), characteristics: { ...gunner('x').characteristics, endurance: 30 },
      armour: { tete: PA, brasG: PA, brasD: PA, corps: PA, jambeG: PA, jambeD: PA }, wounds: blessuresDeBase(30) })) as Combatant;
  const PERCUTANTE = [{ id: 'percutante' }];

  it('localisation corporelle, Blessures = Dégâts − BE − PA, Percutante ajoute le dé des unités', () => {
    const r = volee([poste(['g1'], 14, PERCUTANTE)], pirate(), 3, true, [gunner('g1')], 34);
    expect(LOCALISATIONS_DE_COUP).toContain(r[0].coup.location);
    expect(r[0].coup.damage).toBe(14 + 3 + 4);
    expect(r[0].coup.woundsLost).toBe(14 + 3 + 4 - 3 - PA);
    expect(r[0].coup.critical).toBe(false);
  });

  it('un double sur le jet posé → Critique ordinaire de personnage', () => {
    const r = volee([poste(['g1'])], pirate(), 3, true, [gunner('g1')], 44);
    expect(r[0].coup.critical).toBe(true);
  });
});
