/** L'artillerie naine au combat : le pointage du canon Tonnerre, le tir surchargé du canon à flammes, la table des
 *  Incidents de Tir ; la portée d'une pièce et l'Incident de Tir d'une bordée. DPG 24 l.9, l.19 ; DPG 27 l.11-18, l.38, l.42,
 *  l.54, l.133 ; LDB 62 l.196-204 ; MDG 57 l.45-59, MDG 58 l.29 ; MDG 72 l.34, MDG 73 l.73 */
import { idsDesActeurs, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { resolveVolley } from '../engine/volley';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { armeDePosteDeTest } from '../engine/objetsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { desDOups, incidentDeTir } from '../engine/oups';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { refDeRegle } from '../engine/reglesChiffrees';
import { weaponLoaded, type WeaponLoadState } from '../engine/weaponLoad';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { AuthoredShipPoste, Combatant, ShipPoste } from '../engine/types';
import { type Scene } from './monde/scene';
import { applyShipPostes, armeDeLaRecharge, seuilDeRecharge, serveChef } from './monde/shipPostes';
import { applyOups } from './combat/oups';
import { attackEnv } from './combat/environnement';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { openAttackCascade } from './combat/attaque';
import { ouvrirLaRecharge } from './combat/etapes';
import { placedZoneValidAt } from './combat/poseDuSort';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { seedBattleRng } from './battleRng';
import { capEnCombat } from './planDeNavire';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { currentTargetingMode } from './targetingModes';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { bordeeDeLIA } from './equipageEnCombat.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const CARACS = { 'capacite-de-combat': 30, 'capacite-de-tir': 60, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 40, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };
const NU = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const membre = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, characteristics: { ...CARACS }, wounds: blessuresDeBase(40), advantage: elanFixe(0), conditions: [],
    skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 0 }, { id: 'projectiles', spec: 'ingenierie', characteristic: 'capacite-de-tir', advances: 0 }, { id: 'metier', spec: 'ingenierie', characteristic: 'dexterite', advances: 0 }],
    talents: [], weapons: [], armour: { ...NU }, movement: 4, pos: { x, y: 5 }, ...over });
const terrain = (): Scene => ({ ...emptyScene('s', 40, 40), metresPerTile: 2 });

let banc: Banc;

/** La pièce `engin`, servie par un chef et ses servants, chargée, la cible à `distance` cases. */
function servir(engin: string, catalogue: Catalogue = catalogueDuBanc(), distance = 10) {
  banc = ouvrirLeBanc({ catalogue });
  const servants = ['chef', 's1', 's2', 's3', 's4'];
  const poste = { ...hydratePoste({ engin: { id: engin }, munitions: { 'boulet-et-poudre': 5 }, selectedAmmo: { id: 'boulet-et-poudre' } }, 'piece', catalogue), crewIds: servants };
  const equipe = servants.map((id, i) => membre(id, i === 0 ? 'groupe' : 'neutre', 5 - i));
  const affut = combattantDeTest({ id: 'affut', label: 'Affût', camp: 'neutre', pos: { x: 5, y: 6 }, conditions: [], weapons: [], inert: true, wounds: blessuresDeBase(0), advantage: elanFixe(0), postes: [poste] });
  const cible = membre('cible', 'ennemis', 5 + distance);
  const combatants = [affut, ...equipe, cible];
  applyShipPostes(combatants);
  banc.setState({ scene: terrain(), gameTime: 0, party: [equipe[0]], battle: { combatants, order: ['chef', 'cible'], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never });
  const vif = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  const arme = () => vif('chef').weapons.find((w) => w.trappingId === engin)!;
  const recharge = () => seuilDeRecharge(vif('chef'), armeDeLaRecharge(findTrappingById, vif('chef'), arme(), combatants, catalogue), catalogue);
  return { vif, arme, poste, recharge, declarer: () => openAttackCascade(banc.getState, banc.setState, { attackerId: 'chef', targetId: 'cible', location: null, result: null, weaponUid: arme().uid }, fixtureText('Attaque'), 'action/attaquer') };
}

describe('pointage du canon Tonnerre (DPG 27 l.133)', () => {
  it('le Test de Métier (Ingénierie) s’ouvre avant le tir ; raté de deux DR, le tir perd 20', () => {
    const { vif, arme, declarer } = servir('canon-tonnerre');
    declarer();
    expect(etapeDuGenre(banc.getState, 'pointage')).toMatchObject({ actorId: 'chef', target: 40, difficulty: 'intermediaire', stake: { key: { kind: 'pointage-test' } } });
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(avanceEtapeCascade(banc.getState, () => 65)).toBe('pointage');
    expect(vif('chef').pointage).toEqual({ arme: arme().uid, mod: -20 });
    banc.jusquA((st) => !!attaqueEnCours(st));
    expect(attaqueEnCours(banc.getState()), 'le tir part').toMatchObject({ attackerId: 'chef', targetId: 'cible' });
    const lignes = attackModifiers(vif('chef'), vif('cible'), arme(), { kind: 'distance' } as never, banc.getState().catalogue).mods;
    expect(lignes).toContainEqual(expect.objectContaining({ value: -20, ref: { category: 'qualities', id: 'visee-mecanique' } }));
  });

  it('réussi, le tir part sans pénalité', () => {
    const { vif, declarer } = servir('canon-tonnerre');
    declarer();
    expect(avanceEtapeCascade(banc.getState, () => 12)).toBe('pointage');
    expect(vif('chef').pointage).toBeUndefined();
    banc.jusquA((st) => !!attaqueEnCours(st));
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
  });

  it('le canon de campagne tire sans Test de pointage', () => {
    const { declarer } = servir('canon-de-campagne-nain');
    declarer();
    expect(etapeDuGenre(banc.getState, 'pointage')).toBeUndefined();
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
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

  /** Le chef tire sur la cible, un 88 validé. */
  function tirerRate(declarer: () => void) {
    declarer();
    banc.jusquA((st) => !!attaqueEnCours(st));
    lancerLAttaque(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 88, idDeLAttaque(banc.getState()));
    banc.getState().jetValider('cascade');
  }

  it('46-85, à la suite d’un tir : le coup resté en chambre ne coûte qu’une munition, tiré au Round suivant', () => {
    const { vif, arme, poste, declarer } = servir('canon-de-campagne-nain', avecLaTable());
    const boulets = () => vif('chef').mannedPoste!.ammo!.reduce((n, a) => n + (a.qty ?? 0), 0);
    expect([poste.ammo!.length, boulets()]).toEqual([1, 5]);
    tirerRate(declarer);
    expect(boulets(), 'le tir décompte sa munition').toBe(4);
    for (const de of [60, 50]) avanceEtapeCascade(banc.getState, () => de);
    expect([weaponLoaded(vif('chef'), arme()), boulets()], 'le long feu la garde').toEqual([true, 5]);
  });

  it('46-85, la partie rechargée : le long feu garde la charge et rend la munition à la pièce, le raté la dégage', () => {
    const relu = (...des: number[]) => {
      const { vif, declarer } = servir('canon-de-campagne-nain', avecLaTable());
      const texte = sauverLeBanc(banc);
      banc = ouvrirLeBanc({ catalogue: avecLaTable() });
      chargerSurLeBanc(banc, texte);
      tirerRate(declarer);
      const piece = () => vif('affut').postes![0];
      const boulets = () => piece().ammo!.reduce((n, a) => n + (a.qty ?? 0), 0);
      const apresLeTir = boulets();
      for (const de of des) avanceEtapeCascade(banc.getState, () => de);
      return { chargee: piece().loaded, boulets: [apresLeTir, boulets()], degagement: (piece() as WeaponLoadState).degagement };
    };
    expect([relu(60, 50), relu(60, 51, 3)]).toEqual([
      { chargee: true, boulets: [4, 5], degagement: undefined },
      { chargee: false, boulets: [4, 4], degagement: 3 },
    ]);
  });

  it('86-00 : l’arme explose, au plus de ses Dégâts, sur chacun de ses servants, chacun à sa Localisation tirée (DPG 24 l.9)', () => {
    const { vif } = incident(90, 5, 15, 50, 85, 95);
    for (const id of ['chef', 's1', 's2', 's3', 's4']) expect(vif(id).wounds.current, id).toBe(40 - (14 + 9 - 3));
    const lieux = banc.getState().battle!.log.flatMap(({ entree }) => (entree.sorte === 'coup' && 'chiffres' in entree ? [entree.chiffres.lieu] : []));
    expect(lieux).toEqual(['tete', 'brasG', 'corps', 'jambeG', 'jambeD']);
  });

  it('l’arme à Salve d’Aux Armes garde sa table des Incidents par Salve (AA 79 l.38) ; celle du livre, non', () => {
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

describe('tir indirect (DPG 27 l.38, l.54 ; AA 78 l.33, l.35)', () => {
  const TIR = refDeRegle('tir-indirect'), SOUTIEN = refDeRegle('soutien');
  /** Les lignes du tir de `engin` sur la cible, derrière un mur si `mur`, `guetteurs` alliés la voyant, à `augmentation` en Projectiles. */
  function tir(engin: string, { mur = false, guetteurs = 0, augmentation = 5 } = {}) {
    const { vif, arme } = servir(engin);
    const b = banc.getState().battle!;
    const guetteur = (_: unknown, i: number) => { const g = membre(`guetteur-${i}`, 'groupe', 14); return { ...g, pos: { x: 14, y: 6 + i }, skills: ['poudre-noire', 'catapulte'].map((spec) => ({ id: 'projectiles', spec, characteristic: 'capacite-de-tir' as const, advances: augmentation })) }; };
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

  it('la pénalité du mortier est une Difficulté, sous le plafond des circonstances (DPG 27 l.54 ; LDB 14 l.93)', () => {
    const { vif, arme } = servir('mortier-nain');
    expect(attackEnv(banc.getState, vif('chef'), vif('cible'), arme()).env.find((l) => l.ref?.id === 'tir-observe')).toMatchObject({ value: -20, famille: 'circonstance' });
  });

  it('un pilonnage dépense son tir et joue sa Maladresse, comme un tir direct (LDB 14 l.19 ; LDB 62 l.333)', () => {
    const pilonner = (de: number) => {
      const { vif, arme } = servir('mortier-nain', catalogueDuBanc({ 'incidents-de-tir-dpg': true }));
      banc.getState().armerLAttaque('poste');
      banc.getState().poserLePointDImpact({ x: 16, y: 5 });
      lancerLAttaque(banc.getState());
      banc.getState().jetImposerLeResultat('cascade', de, idDeLAttaque(banc.getState()));
      banc.getState().jetValider('cascade');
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

const g = () => banc.getState();
const de = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const perdues = (id: string): number => de(id).wounds.max - de(id).wounds.current;
const pieces = (): ShipPoste[] => de('nef').postes!;
const marin = (id: string, camp: Combatant['camp'], x: number): Combatant => membre(id, camp, x, {
  characteristics: { ...CARACS, 'capacite-de-tir': 40 }, wounds: blessuresDeBase(60),
  skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 60 }] });
const coque = (id: string, over: Partial<Combatant>): Combatant => combattantDeTest({
  id, label: id, bodyShape: 'vehicule', creatureId: 'cogue', wounds: blessuresDeBase(400), characteristics: { endurance: 40 }, ...over });
const briseur = (over: Partial<AuthoredShipPoste> = {}): AuthoredShipPoste => ({
  engin: { id: 'canon-briseur' }, side: 'tribord', servants: personnagesDeScene('chef', 'aide'), munitions: { 'boulet-et-poudre': 5, 'mitraille-et-poudre': 5 }, ...over } as AuthoredShipPoste);

interface Monture { postes: AuthoredShipPoste[]; cases: number; metres?: number; camp?: 'groupe' | 'ennemis' }
/** La nef et ses pièces au travers d'une cible à `cases` cases de `metres` mètres. */
function monter({ postes, cases, metres = 2, camp = 'groupe' }: Monture): void {
  const cat = g().catalogue;
  const equipage = ['chef', 'aide', 'mousse'];
  const marins = equipage.map((id) => marin(id, camp, 5));
  const nef = coque('nef', { camp, crewIds: equipage, pos: { x: 5, y: 5 }, postes: postes.map((p, i) => ({ ...hydratePoste(p, `nef-poste-${i}`, cat), crewIds: idsDesActeurs([], p.servants) })) });
  const cible = coque('cible', { camp: camp === 'groupe' ? 'ennemis' : 'groupe', pos: { x: 5 + cases, y: 5 }, crewIds: ['vigie'] });
  for (const poste of nef.postes!) { const chef = marins.find((m) => m.id === poste.crewIds?.[0]); if (chef) serveChef(chef, poste, cat); }
  banc.setState({
    scene: { ...emptyScene('mer', 120, 12), metresPerTile: metres }, party: [], facing: { nef: 'N', cible: 'N' }, refus: null, pendingCascade: null, suspendedCascades: [],
    battle: { combatants: [nef, ...marins, cible, marin('vigie', cible.camp, 5 + cases)], order: ['nef', 'cible'], turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false, action: 'bordee' } as never,
  });
}

describe('portée d’une pièce : celle de la munition qu’elle porte (LDB 62 l.196-204 ; MDG 57 l.45-59)', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); seedBattleRng(7); });
  const survolRefuse = (): unknown => currentTargetingMode(banc.getState).affordance?.(banc.getState, de('nef'), de('cible'));
  const refusDuGeste = () => { banc.setState({ refus: null }); g().ouvrirLaBordee('nef', 'cible'); const r = g().refus?.raison ?? null; banc.setState({ pendingCascade: null }); return r; };
  const servie = [briseur({ selectedAmmo: { id: 'mitraille-et-poudre' } })];

  it.each([
    ['servie', servie, 2],
    ['à l’équipage abstrait', servie.map((p) => ({ ...p, servants: [] })), 4],
  ])('mitraille, pièce %s : 44 m portent, 48 m se refusent à l’offre, au geste et à l’IA', (_cas, postes, metres) => {
    monter({ postes, metres, cases: 44 / metres });
    expect([survolRefuse(), refusDuGeste()]).toEqual([expect.objectContaining({ kind: 'ok' }), null]);
    monter({ postes, metres, cases: 48 / metres });
    expect([survolRefuse(), refusDuGeste(), bordeeDeLIA(banc, de('nef'), 'cible')])
      .toEqual([{ kind: 'invalid', reason: 'range' }, { motif: 'bordeeHorsPortee', navire: 'nef' }, false]);
    monter({ postes: postes.map((p) => ({ ...p, selectedAmmo: { id: 'boulet-et-poudre' as const } })), metres, cases: 48 / metres });
    expect([refusDuGeste(), bordeeDeLIA(banc, de('nef'), 'cible')], 'le boulet y porte').toEqual([null, true]);
  });

  it('une munition à Portée ×10 tire à 900 m, où le boulet se refuse', () => {
    const livre = livreDe(g().catalogue);
    const boulet = livre['trappings.json']!.find((t) => t.id === 'boulet-et-poudre')!;
    banc.recomposer(catalogueDeTest({
      ...livre,
      'trappings.json': [...livre['trappings.json']!, { ...boulet, id: 'long-boulet', label: 'Long boulet', ammoRangeMod: { facteur: 10 } }] as never,
      'siege-engines.json': livre['siege-engines.json']!.map((e) => (e.id === 'canon-briseur' ? { ...e, munitions: [...e.munitions!, 'long-boulet'] } : e)) as never,
    }));
    const a900m = (id: string) => { monter({ postes: [briseur({ munitions: { [id]: 5 }, selectedAmmo: { id } as never })], cases: 90, metres: 10 }); return refusDuGeste(); };
    expect([a900m('long-boulet'), a900m('boulet-et-poudre')]).toEqual([null, { motif: 'bordeeHorsPortee', navire: 'nef' }]);
  });

  it('dans la volée, la pièce hors de sa bande ne tire pas et ne se décharge pas', () => {
    monter({ postes: [briseur(), briseur({ servants: personnagesDeScene('mousse'), selectedAmmo: { id: 'mitraille-et-poudre' } })], cases: 30 });
    expect(bordeeDeLIA(banc, de('nef'), 'cible')).toBe(true);
    expect(pieces().map((p) => p.loaded)).toEqual([false, true]);
  });

  it('l’IA de la coque fait feu dans la bande du joueur, et approche au-delà', () => {
    const tour = (cases: number) => { monter({ postes: [briseur()], cases, camp: 'ennemis' }); runEnemyAI(banc.getState, banc.setState, 'nef'); return { chargee: pieces()[0].loaded, cap: capEnCombat(g(), 'nef') }; };
    expect(tour(89), '178 m : bande Extrême').toEqual({ chargee: false, cap: 'N' });
    expect(tour(91), '182 m : au-delà, elle vire vers la cible').toEqual({ chargee: true, cap: 'E' });
  });
});

describe('bordée ratée : chaque pièce lit son Incident sur son d100 (MDG 73 l.73)', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'incidents-de-tir-dpg': true }) }); seedBattleRng(7); });
  const TABLE = 'incidentDeTir';
  /** Le tirage de la table posé sur `die`, les autres dés sur `autres`. */
  const incident = (die: number, autres = 1): PoseDe => (e) => (e.table && !e.table.result ? (e.table.tableId === TABLE ? die : 50) : e.de && !e.de.result ? autres : undefined);
  const joues = (poser: PoseDe): string[] => draineEtapes(banc.getState, 40, poser).map((e) => e.table?.tableId ?? e.kind);
  /** La volée des pièces de la nef, leurs d100 à `jets`, ratée sauf `reussie`. */
  function volee(jets: number[], { merScale = false, reussie = false } = {}): boolean {
    const nef = de('nef');
    const tirs = nef.postes!.flatMap((p, i) => resolveVolley(nef, [p], reussie ? 2 : -2, reussie, nef.crewIds!.map(de), merScale ? nef.crewIds!.map(de) : undefined, g().catalogue)
      .map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, issue: s.issue, de: jets[i] })));
    return jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'cible', actedAvant: false, tirs });
  }

  it('deux pièces, 33 et 34 : la première seule s’enraye', () => {
    monter({ postes: [briseur(), briseur({ servants: personnagesDeScene('mousse') })], cases: 30 });
    volee([33, 34]); joues(incident(1, 2));
    expect(pieces().map((p: WeaponLoadState) => p.degagement)).toEqual([2, undefined]);
  });

  it('une bordée réussie sur 33 n’en a aucun', () => {
    monter({ postes: [briseur()], cases: 30 });
    volee([33], { reussie: true });
    expect(joues(incident(1))).not.toContain(TABLE);
  });

  it('équipage abstrait : l’explosion touche l’équipage exposé jusqu’à l’effectif de la pièce, et la détruit', () => {
    monter({ postes: [briseur({ servants: [] })], cases: 15, metres: 4 });
    volee([33], { merScale: true }); joues(incident(100));
    expect([perdues('chef'), perdues('aide'), perdues('mousse'), !!pieces()[0].item.destroyed], '12 + 9 − BE 3').toEqual([18, 18, 0, true]);
  });

  it('canon de MDG au cœur 4e : raté sur 44, l’arme explose sur son équipe ; sur 33, ni Incident ni Oups', () => {
    banc = ouvrirLeBanc();
    const canon = { ...briseur(), engin: { id: 'canon-petit' } } as AuthoredShipPoste;
    monter({ postes: [canon], cases: 20 });
    volee([33]); expect(joues(incident(1))).toEqual([]);
    expect([perdues('chef'), !!pieces()[0].item.destroyed]).toEqual([0, false]);
    monter({ postes: [canon], cases: 20 });
    volee([44]); expect(joues(incident(1))).toEqual([]);
    expect([perdues('chef'), perdues('aide'), !!pieces()[0].item.destroyed], '10 + DR 4 − BE 3').toEqual([11, 11, true]);
  });

  it('deux pièces ratées : l’une après l’autre, la partie rechargée au milieu de la première grappe', () => {
    monter({ postes: [briseur(), briseur({ servants: personnagesDeScene('mousse') })], cases: 30 });
    expect(volee([33, 55])).toBe(true);
    draineEtapes(banc.getState, 1, incident(1, 3));
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'incidents-de-tir-dpg': true }) });
    chargerSurLeBanc(banc, texte);
    expect(joues(incident(1, 3)).filter((t) => t === TABLE), 'la grappe de la seconde').toHaveLength(1);
    expect(pieces().map((p: WeaponLoadState) => p.degagement)).toEqual([3, 3]);
  });
});
