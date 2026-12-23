/** L'artillerie naine au combat : le pointage du canon Tonnerre, le tir surchargé du canon à flammes, la table des
 *  Incidents de Tir. DPG 27 l.12-18, l.42, l.133 */
import { describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { armeDePosteDeTest } from '../engine/objetsDeTest.testkit';
import { hydratePoste } from '../engine/items';
import { incidentDeTir } from '../engine/oups';
import { attackModifiers } from '../engine/combat';
import { weaponLoaded } from '../engine/weaponLoad';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import { applyShipPostes, armeDeLaRecharge, seuilDeRecharge } from './monde/shipPostes';
import { applyOups, openAttackCascade, ouvrirLaRecharge } from './combatFlow';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { etapeDuGenre } from './cargaison.testkit';

const CARACS = { 'capacite-de-combat': 30, 'capacite-de-tir': 60, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 40, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };
const NU = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const membre = (id: string, kind: Combatant['kind'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, kind, characteristics: { ...CARACS }, wounds: blessuresDeBase(40), advantage: elanFixe(0), conditions: [],
    skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 0 }, { id: 'projectiles', spec: 'ingenierie', characteristic: 'capacite-de-tir', advances: 0 }, { id: 'metier', spec: 'ingenierie', characteristic: 'dexterite', advances: 0 }],
    talents: [], weapons: [], armour: { ...NU }, movement: 4, pos: { x, y: 5 }, ...over });
const terrain = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

let banc: Banc;

/** La pièce `engin`, servie par un chef et ses servants, chargée, la cible à `distance` cases. */
function servir(engin: string, catalogue: Catalogue = catalogueDuBanc(), distance = 10) {
  banc = ouvrirLeBanc({ catalogue });
  const servants = ['chef', 's1', 's2', 's3', 's4'];
  const poste = hydratePoste({ engin: { id: engin }, crewIds: servants, ammo: { 'boulet-et-poudre': 5 }, selectedAmmo: { id: 'boulet-et-poudre' } }, 'piece', catalogue);
  const equipe = servants.map((id, i) => membre(id, i === 0 ? 'heros' : 'pnj', 5 - i));
  const affut = combattantDeTest({ id: 'affut', label: 'Affût', kind: 'pnj', pos: { x: 5, y: 6 }, conditions: [], weapons: [], inert: true, wounds: blessuresDeBase(0), advantage: elanFixe(0), postes: [poste] });
  const cible = membre('cible', 'ennemi', 5 + distance);
  const combatants = [affut, ...equipe, cible];
  applyShipPostes(combatants);
  banc.setState({ scene: terrain(), gameTime: 0, party: [equipe[0]], battle: { combatants, order: ['chef', 'cible'], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never });
  const vif = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  const arme = () => vif('chef').weapons.find((w) => w.trappingId === engin)!;
  const recharge = () => seuilDeRecharge(vif('chef'), armeDeLaRecharge(findTrappingById, vif('chef'), arme(), combatants, catalogue), catalogue);
  return { vif, arme, poste, recharge, declarer: () => openAttackCascade(banc.getState, banc.setState, { attackerId: 'chef', targetId: 'cible', location: null, result: null, weaponUid: arme().uid }, 'Attaque', 'action/attaquer') };
}

describe('pointage du canon Tonnerre (DPG 27 l.133)', () => {
  it('le Test de Métier (Ingénierie) s’ouvre avant le tir ; raté de deux DR, le tir perd 20', () => {
    const { vif, arme, declarer } = servir('canon-tonnerre');
    expect(declarer()).toBe(true);
    expect(etapeDuGenre(banc.getState, 'pointage')).toMatchObject({ actorId: 'chef', target: 40, difficulty: 'intermediaire', stake: { key: { kind: 'pointage-test' } } });
    expect(banc.getState().pendingAttack).toBeNull();
    expect(avanceEtapeCascade(banc.getState, () => 65)).toBe('pointage');
    expect(vif('chef').pointage).toEqual({ arme: arme().uid, mod: -20 });
    banc.jusquA((st) => !!st.pendingAttack);
    expect(banc.getState().pendingAttack, 'le tir part').toMatchObject({ attackerId: 'chef', targetId: 'cible' });
    const lignes = attackModifiers(vif('chef'), vif('cible'), arme(), { kind: 'distance' } as never, banc.getState().catalogue).mods;
    expect(lignes).toContainEqual(expect.objectContaining({ value: -20, ref: { category: 'qualities', id: 'visee-mecanique' } }));
  });

  it('réussi, le tir part sans pénalité', () => {
    const { vif, declarer } = servir('canon-tonnerre');
    declarer();
    expect(avanceEtapeCascade(banc.getState, () => 12)).toBe('pointage');
    expect(vif('chef').pointage).toBeUndefined();
    banc.jusquA((st) => !!st.pendingAttack);
    expect(banc.getState().pendingAttack).not.toBeNull();
  });

  it('le canon de campagne tire sans Test de pointage', () => {
    const { declarer } = servir('canon-de-campagne-nain');
    declarer();
    expect(etapeDuGenre(banc.getState, 'pointage')).toBeUndefined();
    expect(banc.getState().pendingAttack).not.toBeNull();
  });
});

describe('canon à flammes surchargé (DPG 27 l.42)', () => {
  it('au-delà de la Portée moyenne, toute Maladresse est un Incident ; en deçà, les jets du livre', () => {
    const cat = catalogueDuBanc();
    const arme = armeDePosteDeTest('canon-a-flammes-nain-dpg');
    expect(incidentDeTir(arme, 77, cat, false)).toBeNull();
    expect(incidentDeTir(arme, 77, cat, true)).toMatchObject({ kind: 'misfire' });
    expect(incidentDeTir(arme, 88, cat, false)).toMatchObject({ kind: 'misfire' });
    expect(incidentDeTir(armeDePosteDeTest('canon-de-campagne-nain'), 77, cat, true)).toBeNull();
  });
});

describe('table des Incidents de Tir du Dwarf Player’s Guide (DPG 27 l.12-18)', () => {
  const avecLaTable = () => catalogueDuBanc({ 'incidents-de-tir-dpg': true });

  it('sans la règle, un double impair n’est pas un Incident ; avec elle, il se tire à la table', () => {
    const arme = armeDePosteDeTest('mortier-nain');
    expect(incidentDeTir(arme, 77, catalogueDuBanc())).toBeNull();
    expect(incidentDeTir(arme, 77, avecLaTable())).toEqual({ tableau: 'incidentDeTir', jetDuTest: 77 });
    expect(incidentDeTir(arme, 76, avecLaTable()), 'un pair sans double').toBeNull();
  });

  /** L'Incident du canon de campagne, ses dés posés dans l'ordre. */
  function incident(...des: number[]) {
    const s = servir('canon-de-campagne-nain', avecLaTable());
    applyOups(banc.getState, banc.setState, s.vif('chef'), s.arme(), { tableau: 'incidentDeTir', jetDuTest: 77 });
    for (const de of des) {
      const p = banc.getState().pendingCascade!;
      banc.getState().jetImposerLeResultat('cascadeTirage', de, p.participants[p.cursor].id);
      banc.getState().jetValider('cascade');
    }
    return s;
  }

  it('01-45 : l’arme s’enraye, et se recharge en 1d3 Actions sans Test', () => {
    const { vif, arme, recharge } = incident(20, 2);
    const chef = vif('chef');
    expect(weaponLoaded(chef, arme())).toBe(false);
    expect(recharge()).toEqual({ seuil: 2, parTest: false });
    expect(ouvrirLaRecharge(banc.getState, banc.setState, chef, arme())).toBe('resolue');
    expect(weaponLoaded(chef, arme()), 'une Action sur deux').toBe(false);
    ouvrirLaRecharge(banc.getState, banc.setState, chef, arme());
    expect(weaponLoaded(chef, arme())).toBe(true);
    expect(recharge().parTest, 'la charge efface le dégagement').toBe(true);
  });

  it('46-85 : long feu, à 50 ou moins l’arme reste chargée', () => {
    const { vif, arme } = incident(60, 50);
    expect(weaponLoaded(vif('chef'), arme())).toBe(true);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('46-85 : long feu raté, l’arme se dégage comme un enrayage', () => {
    const { vif, arme, recharge } = incident(60, 51, 3);
    expect(weaponLoaded(vif('chef'), arme())).toBe(false);
    expect(recharge()).toEqual({ seuil: 3, parTest: false });
  });

  it('86-00 : l’arme explose, au plus de ses Dégâts, sur chacun de ses servants', () => {
    const { vif } = incident(90);
    for (const id of ['chef', 's1', 's2', 's3', 's4']) expect(vif(id).wounds.current, id).toBe(40 - (14 + 9 - 3));
  });
});
