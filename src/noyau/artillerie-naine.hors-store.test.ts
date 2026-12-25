/** L'artillerie naine au combat : le pointage du canon Tonnerre, le tir surchargé du canon à flammes, la table des
 *  Incidents de Tir. DPG 24 l.9, l.19 ; DPG 27 l.11-18, l.38, l.42, l.54, l.133 */
import { describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { armeDePosteDeTest } from '../engine/objetsDeTest.testkit';
import { hydratePoste } from '../engine/items';
import { desDOups, incidentDeTir } from '../engine/oups';
import { attackModifiers } from '../engine/combat';
import { refDeRegle } from '../engine/reglesChiffrees';
import { weaponLoaded } from '../engine/weaponLoad';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import { applyShipPostes, armeDeLaRecharge, seuilDeRecharge } from './monde/shipPostes';
import { applyOups, attackEnv, openAttackCascade, ouvrirLaRecharge, placedZoneValidAt } from './combatFlow';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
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

describe('table des Incidents de Tir du Dwarf Player’s Guide (DPG 27 l.11-18)', () => {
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
    for (const de of des) avanceEtapeCascade(banc.getState, () => de);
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

  it('46-85, à la suite d’un tir : le coup resté en chambre ne coûte qu’une munition, tiré au Round suivant', () => {
    const { vif, arme, poste, declarer } = servir('canon-de-campagne-nain', avecLaTable());
    const boulets = () => vif('chef').mannedPoste!.ammo!.reduce((n, a) => n + (a.qty ?? 0), 0);
    expect([poste.ammo!.length, boulets()]).toEqual([1, 5]);
    declarer();
    banc.jusquA((st) => !!st.pendingAttack);
    banc.getState().jetLancer('attaque');
    banc.getState().jetImposerLeResultat('attaque', 88);
    banc.getState().jetValider('attaque');
    expect(boulets(), 'le tir décompte sa munition').toBe(4);
    for (const de of [60, 50]) avanceEtapeCascade(banc.getState, () => de);
    expect([weaponLoaded(vif('chef'), arme()), boulets()], 'le long feu la garde').toEqual([true, 5]);
  });

  it('86-00 : l’arme explose, au plus de ses Dégâts, sur chacun de ses servants, chacun à sa Localisation tirée (DPG 24 l.9)', () => {
    const { vif } = incident(90, 5, 15, 50, 85, 95);
    for (const id of ['chef', 's1', 's2', 's3', 's4']) expect(vif(id).wounds.current, id).toBe(40 - (14 + 9 - 3));
    const lieux = banc.getState().battle!.log.flatMap(({ entree }) => (entree.sorte === 'coup' && 'chiffres' in entree ? [entree.chiffres.lieu] : []));
    expect(lieux).toEqual(['tete', 'brasG', 'corps', 'jambeG', 'jambeD']);
  });

  it('l’arme à Salve d’Aux Armes garde sa table des Incidents par Salve (AA 10 l.264) ; celle du livre, non', () => {
    const cat = avecLaTable();
    const demandes = (engin: string) => {
      const { vif, arme } = servir(engin, cat);
      return desDOups(vif('chef'), arme(), incidentDeTir(arme(), 100, cat)!, new Map([['tirage', 90]]), cat).map((d) => d.cle);
    };
    expect(demandes('canon-a-repetition')).toContain('salve-table');
    expect(demandes('canon-orgue-nain')).not.toContain('salve-table');
  });

  it('sur 00, l’arme naine à Salve explose sans tirage, une touche par tir restant ; à vide, une seule (DPG 24 l.19)', () => {
    const cat = avecLaTable();
    const arme = armeDePosteDeTest('canon-orgue-nain');
    const surZero = incidentDeTir(arme, 100, cat);
    expect(surZero).toMatchObject({ kind: 'misfire', explosion: { parSalve: true } });
    expect(incidentDeTir(arme, 99, cat)).toEqual({ tableau: 'incidentDeTir', jetDuTest: 99 });
    expect(incidentDeTir(armeDePosteDeTest('mortier-nain'), 100, cat), 'sans Salve, la table').toEqual({ tableau: 'incidentDeTir', jetDuTest: 100 });
    const touches = (restants: number): number => {
      const s = servir('canon-orgue-nain', cat);
      s.vif('chef').mannedPoste!.chambered = restants;
      applyOups(banc.getState, banc.setState, s.vif('chef'), s.arme(), incidentDeTir(s.arme(), 100, cat)!);
      return draineCascade(banc.getState, 200, () => 50).filter((etape) => etape === 'toucheDeMaladresse').length;
    };
    expect([touches(2), touches(0)]).toEqual([2 * 5, 5]);
  });
});

describe('tir indirect (DPG 27 l.38, l.54 ; AA 10 l.169, l.171)', () => {
  const TIR = refDeRegle('tir-indirect'), SOUTIEN = refDeRegle('soutien');
  /** Les lignes du tir de `engin` sur la cible, derrière un mur si `mur`, `guetteurs` alliés la voyant, à `augmentation` en Projectiles. */
  function tir(engin: string, { mur = false, guetteurs = 0, augmentation = 5 } = {}) {
    const { vif, arme } = servir(engin);
    const b = banc.getState().battle!;
    const guetteur = (_: unknown, i: number) => { const g = membre(`guetteur-${i}`, 'heros', 14); return { ...g, pos: { x: 14, y: 6 + i }, skills: ['poudre-noire', 'catapulte'].map((spec) => ({ id: 'projectiles', spec, characteristic: 'capacite-de-tir' as const, advances: augmentation })) }; };
    banc.setState({
      ...(mur ? { scene: { ...terrain(), walls: Array.from({ length: 40 }, (_, y) => ({ x: 10, y, side: 'E' as const })) } } : {}),
      battle: { ...b, combatants: [...b.combatants, ...Array.from({ length: guetteurs }, guetteur)] },
    });
    const { env, blocked } = attackEnv(banc.getState, vif('chef'), vif('cible'), arme());
    const valeur = (id: string) => { const l = env.find((x) => x.ref?.id === id); return l && 'value' in l ? l.value : undefined; };
    return { blocked, horsDeVue: valeur(TIR.id!), soutien: valeur(SOUTIEN.id!), observe: valeur('tir-observe') };
  }

  it('par-dessus un mur, la catapulte et le mortier tirent à −30 ; chaque observateur formé y apporte son Soutien ; le canon ne tire pas', () => {
    for (const engin of ['catapulte-a-rancunes', 'mortier-nain']) {
      expect(tir(engin, { mur: true }), engin).toEqual({ blocked: null, horsDeVue: -30, soutien: undefined, observe: undefined });
      expect([1, 2].map((guetteurs) => tir(engin, { mur: true, guetteurs }).soutien), engin).toEqual([10, 20]);
      expect(tir(engin, { mur: true, guetteurs: 2, augmentation: 0 }), 'sans Augmentation, aucun Soutien (LDB 12 l.195)').toEqual({ blocked: null, horsDeVue: -30, soutien: undefined, observe: undefined });
    }
    expect(tir('canon-de-campagne-nain', { mur: true }).blocked).toBe('ligneDeVue');
  });

  it('en vue, le mortier nain perd 20 sans observateur ; la catapulte ne perd rien', () => {
    expect(tir('mortier-nain').observe).toBe(-20);
    expect(tir('mortier-nain', { guetteurs: 1, augmentation: 0 }).observe).toBeUndefined();
    expect(tir('catapulte-a-rancunes')).toEqual({ blocked: null, horsDeVue: undefined, soutien: undefined, observe: undefined });
  });

  it('la pénalité du mortier est une Difficulté, sous le plafond des circonstances (DPG 27 l.54 ; LDB 14 l.95)', () => {
    const { vif, arme } = servir('mortier-nain');
    expect(attackEnv(banc.getState, vif('chef'), vif('cible'), arme()).env.find((l) => l.ref?.id === 'tir-observe')).toMatchObject({ value: -20, famille: 'circonstance' });
  });

  it('un pilonnage dépense son tir et joue sa Maladresse, comme un tir direct (LDB 14 l.19 ; LDB 62 l.335)', () => {
    const pilonner = (de: number) => {
      const { vif, arme } = servir('mortier-nain', catalogueDuBanc({ 'incidents-de-tir-dpg': true }));
      banc.getState().armerLAttaque('poste');
      banc.getState().poserLePointDImpact({ x: 16, y: 5 });
      banc.getState().jetLancer('attaque');
      banc.getState().jetImposerLeResultat('attaque', de);
      banc.getState().jetValider('attaque');
      const p = banc.getState().pendingCascade;
      return { boulets: vif('chef').mannedPoste!.ammo![0].qty, chargee: weaponLoaded(vif('chef'), arme()), agi: banc.getState().battle!.acted, maladresse: p?.participants[p.cursor].table?.tableId };
    };
    expect(pilonner(87)).toEqual({ boulets: 4, chargee: false, agi: true, maladresse: undefined });
    expect(pilonner(88)).toEqual({ boulets: 4, chargee: false, agi: true, maladresse: 'incidentDeTir' });
  });

  it('le point d’impact se pose hors de vue', () => {
    servir('mortier-nain');
    banc.setState({ scene: { ...terrain(), walls: Array.from({ length: 40 }, (_, y) => ({ x: 10, y, side: 'E' as const })) } });
    expect([false, true].map((aVue) => placedZoneValidAt(banc.getState, { source: 'siege', casterId: 'chef', rangeTiles: null, aVue }, { x: 15, y: 5 }))).toEqual([true, false]);
  });
});
