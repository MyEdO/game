/**
 * Le feu d'une coque, foyer par foyer : le coup qui l'allume, son dé de fin de Round, où il se répand, ce qu'il gâte, les
 * gestes qui l'éteignent, et sa fin après la bataille.
 * MDG 68 l.22-37 ; EER 014 l.68-79, l.95, l.99, l.105 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import { materielDeBord } from '../engine/feuDeCoque';
import { synchroniserLesEtatsNavals } from '../engine/shipCritical';
import type { Combatant } from '../engine/types';
import { vehicleCombatant } from '../engine/vehicle';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { applyCast } from './combat/resolutionDuSort';
import { runEnemyAI } from './combat/tourDeLIA';
import { checkBattleOver } from './combat/finDeCombat';
import { cloreLeCombatQuitte } from './combat/victoire';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import type { CampaignVessel } from './etat';
import { buildScene } from './mapSpec';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import type { SceneEntity } from './monde/scene';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { actionGate } from './actionRegistry';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { voyageShip } from './voyageEnMer/coque';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { emporterHorsDuBord, prendreStation } from './stationABord';
import { PASSE } from './laissezPasser.testkit';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const FEU = 'en-flammes-navire';
const BRANDON = sortDeTest('brandon', {
  missile: true, damage: 20, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } } as never,
});
poserLesSorts(BRANDON);
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const coque = (): Combatant => lu('coque');
const cale = () => Object.fromEntries((g().vessel?.cargo ?? []).map((l) => [l.cargoId, l.enc]));
/** Les foyers de `c` : l'intensité de chaque partie. */
const foyers = (c: Combatant = coque()): Record<string, number> => {
  const n: Record<string, number> = {};
  for (const p of c.conditions.find((x) => x.id === FEU)?.pionsLies ?? []) n[p.emplacement ?? 'nulle part'] = (n[p.emplacement ?? 'nulle part'] ?? 0) + 1;
  return n;
};
const bruler = (lieu: string, n: number) => poserLEtat(coque(), FEU, n, cat(), { auteur: null, pose: { emplacement: lieu } });

const HUMAIN = { type: 'statblock' as const, label: 'Marin', char: { B: 200, initiative: 30, endurance: 30, force: 30, agilite: 30, dexterite: 40, 'capacite-de-tir': 40, 'capacite-de-combat': 40 } };
const corps = (id: string, x: number, y: number): SceneEntity => ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y } }) as SceneEntity;

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const LOTS = (...lots: [string, number][]) => lots.map(([cargoId, enc]) => ({ uid: `lot-${cargoId}`, cargoId, enc, basePriceGold: 1 })) as CampaignVessel['cargo'];

/** Le combat à bord du véhicule `vehicleId` du groupe, tenu par le marin `m`, sa cale chargée de `cargo`. */
function lancer(vehicleId: string, cargo: CampaignVessel['cargo'] = [], { heros = [heroDuDuel()], duGroupe = true }: { heros?: Combatant[]; duGroupe?: boolean } = {}): void {
  const vessel: CampaignVessel = { uid: 'navire', vehicleId, jauges: {}, cargo };
  const vehicle = vehicleCombatant(entreeDe('vehicles', vehicleId, cat())!, vessel.uid)!;
  lierLaCoqueDeCampagne(vehicle, vessel);
  const entites = [
    { id: 'coque', kind: 'personnage', vehicule: { id: vehicleId }, label: 'Coque', pos: { x: 10, y: 8 }, facing: 'E', equipage: personnagesDeScene('m') } as SceneEntity,
    corps('m', 10, 8),
  ];
  banc.setState({ party: heros });
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [60, 20], terrain: 'herbe', heroStart: { x: 30, y: 8 }, entities: [...entites, corps('adversaire', 50, 12)],
    encounters: [{ id: 'e', members: [...entites.map((e) => ({ entityId: { id: e.id }, ...(duGroupe ? { camp: 'groupe' } : {}), ...(duGroupe && e.id === 'coque' ? { navireDeCampagne: true } : {}) })), { entityId: { id: 'adversaire' } }] }],
  } as never, cat()));
  banc.setState({ vessel, travelPlan: { vehicle } as never });
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  mettreLeMJ(banc);
}

/** Joue les étapes du feu que la cascade présente, un dé de `des` pour chacune ; rend leurs genres. */
function jouerLeFeu(...des: number[]): string[] {
  const genres: string[] = [];
  for (let p = g().pendingCascade; p; p = g().pendingCascade) {
    const etape = p.participants[p.cursor];
    if (!etape?.meta?.incendie) break;
    genres.push(String(etape.kind));
    if (genres.length > des.length) throw new Error(`dé de trop : ${genres.join(', ')}`);
    avanceEtapeCascade(banc.getState, () => des[genres.length - 1]);
  }
  expect(genres).toHaveLength(des.length);
  return genres;
}
/** Franchit le Round : chaque foyer brûle, puis jette son dé. */
const passerLeRound = (...des: number[]): string[] => {
  franchirLeRound(banc, []);
  return jouerLeFeu(...des);
};

describe('le dé d’intensité (MDG 68 l.30-37)', () => {
  it.each([
    ['1, Mourant : −1d10', [1, 4], { greement: 2 }],
    ['1, Mourant : éteint', [1, 9], {}],
    ['2, Stable', [2], { greement: 6 }],
    ['4, Stable', [4], { greement: 6 }],
    ['5, Intense : +1d10', [5, 7], { greement: 13 }],
    ['8, Intense : +1d10', [8, 1], { greement: 7 }],
    ['9, Grandissant : la localisation tirée prend 1d10', [9, 50, 3], { greement: 6, coque: 3 }],
    ['10, Grandissant sur l’Équipage : Intense', [10, 5, 3], { greement: 9 }],
    ['10, Grandissant sur ce qui brûle déjà : Intense', [10, 15, 3], { greement: 9 }],
  ])('%s', (_, des, attendu) => {
    lancer('cogue');
    bruler('greement', 6);
    const avant = coque().wounds.current;
    passerLeRound(...des);
    expect(foyers()).toEqual(attendu);
    expect(avant - coque().wounds.current, 'une Blessure par État, avant le dé').toBe(6);
  });

  it('chaque foyer a son dé ; celui qui naît attend le Round suivant', () => {
    lancer('cogue');
    bruler('greement', 2);
    bruler('coque', 3);
    expect(passerLeRound(9, 70, 4, 1, 2)).toEqual(['evolutionDuFeu', 'localisationDuFeu', 'deDuFeu', 'evolutionDuFeu', 'deDuFeu']);
    expect(foyers()).toEqual({ greement: 2, coque: 1, equipements: 4 });
    expect(stacks(coque(), FEU, cat())).toBe(7);
  });
});

describe('le dirigeable (EER 014 l.68-105)', () => {
  it.each([
    ['la coque gagne le pont, à 1d10', { coque: 5 }, [9, 6], { coque: 5, pont: 6 }],
    ['la coque, le pont déjà pris : Intense', { coque: 5, pont: 2 }, [9, 6, 3], { coque: 11, pont: 2 }],
    ['le pont retire 1 au dé : 9 est Intense', { pont: 5 }, [9, 6], { pont: 11 }],
    ['le pont ajoute un État à la coque', { pont: 5 }, [10], { pont: 5, coque: 1 }],
    ['le pont ajoute un État à la coque qui brûle', { coque: 2, pont: 5 }, [2, 10], { pont: 5, coque: 3 }],
    ['le pont : 1 moins 1 reste Mourant', { pont: 5 }, [1, 2], { pont: 3 }],
    ['le ballon retire 1 et gagne le pont', { ballon: 5 }, [10, 4], { ballon: 5, pont: 4 }],
    ['le ballon : 9 est Intense', { ballon: 5 }, [9, 4], { ballon: 9 }],
  ])('%s', (_, avant, des, apres) => {
    lancer('ballon-de-guerre');
    for (const [lieu, n] of Object.entries(avant)) bruler(lieu, n);
    passerLeRound(...des);
    expect(foyers()).toEqual(apres);
  });

  it('le moteur ne prend pas feu : une table qui y mène attise le foyer', () => {
    const base = catalogueDuBanc(SANS_DEROUTE);
    const tables = base['tables-de-coque.json'].map((x) => (x.id !== 'dirigeable' ? x : { ...x, feu: { ...x.feu!, foyers: [] } }));
    banc = ouvrirLeBanc({ catalogue: { ...base, 'tables-de-coque.json': tables } as never });
    lancer('ballon-de-guerre');
    bruler('coque', 2);
    passerLeRound(9, 65, 3);
    expect(foyers()).toEqual({ coque: 5 });
  });
});

describe('la cale (MDG 68 l.28 ; EER 014 l.68)', () => {
  it('un Critique met le feu à la cargaison ; un dé par État gâte ce qui ne résiste pas au feu', () => {
    lancer('cogue', LOTS(['metaux', 30], ['cereales', 30], ['laine-mer', 30]));
    subirLesCritiques(banc, { coqueId: 'coque', file: [{ id: 'cargaison' }] }, { critique: 3 });
    expect(foyers()).toEqual({ cargaison: 1 });
    bruler('cargaison', 3);
    franchirLeRound(banc, []);
    expect(g().pendingCascade!.participants[0].de?.spec).toMatchObject({ n: 4, sides: 10 });
    expect(jouerLeFeu(35, 2)).toEqual(['cargaisonDuFeu', 'evolutionDuFeu']);
    expect(cale()).toEqual({ metaux: 30, 'laine-mer': 25 });
  });

  it('une cale où rien ne brûle, ou un feu ailleurs : aucun dé de cale', () => {
    lancer('cogue', LOTS(['metaux', 30]));
    bruler('cargaison', 3);
    expect(passerLeRound(2)).toEqual(['evolutionDuFeu']);
    expect(cale()).toEqual({ metaux: 30 });
  });

  it('à bord du dirigeable, autant d’Enc que l’intensité de la coque, de ce qui ne résiste pas au feu', () => {
    lancer('ballon-de-guerre', LOTS(['metaux', 20], ['bois-terre', 5], ['charbon', 30]));
    bruler('coque', 7);
    bruler('pont', 2);
    passerLeRound(2, 3);
    expect(cale()).toEqual({ metaux: 20, charbon: 28 });
  });
});

describe('la bataille finie', () => {
  const finir = () => {
    g().battle!.combatants.find((c) => c.id === 'adversaire')!.dead = true;
    checkBattleOver(banc.getState, banc.setState);
  };

  it('le feu se joue encore, Round par Round, jusqu’à ce que rien ne brûle, puis l’issue tombe', () => {
    lancer('cogue');
    bruler('greement', 5);
    const avant = coque().wounds.current;
    finir();
    expect(g().battle?.over ?? null).toBeNull();
    jouerLeFeu(2, 1, 3, 1, 8);
    expect(g().battle?.over?.groupe).toBe('victoire');
    expect(g().vessel?.wounds?.current).toBe(avant - 5 - 5 - 2);
    expect(foyers(g().travelPlan!.vehicle!)).toEqual({});
  });

  it('une coque à 0 Blessure : il s’éteint', () => {
    lancer('cogue');
    bruler('greement', 5);
    poserLesBlessures(coque(), { ...coque().wounds, current: 7 });
    finir();
    jouerLeFeu(5, 4, 5, 4);
    expect([g().battle?.over?.groupe, g().vessel?.wounds?.current, foyers()]).toEqual(['victoire', 0, {}]);
  });

  it('le marin descendu à terre : il s’éteint aussitôt', () => {
    lancer('gyrocoptere');
    bruler('coque', 5);
    const avant = coque().wounds.current;
    const ctx = { idNeuf: g().forgerUnId, catalogue: cat() };
    prendreStation(g().battle!, g().scene, lu('m'), { vehicule: coque(), station: entreeDe('stations', 'pont', cat())! }, ctx);
    emporterHorsDuBord(g().battle!, lu('m'), ctx);
    finir();
    draineCascade(banc.getState);
    expect([g().battle?.over?.groupe, g().vessel?.wounds?.current, foyers()]).toEqual(['victoire', avant, {}]);
  });

  it('la scène quittée en plein combat : la coque de trajet ne brûle pas', () => {
    lancer('cogue');
    bruler('greement', 5);
    synchroniserLesEtatsNavals(g().travelPlan!.vehicle!, coque(), cat());
    expect(cloreLeCombatQuitte(banc.getState, banc.setState)).toBe(true);
    expect(foyers(g().travelPlan!.vehicle!)).toEqual({});
  });

  it('un feu de Critique éteint ne renaît pas à la recharge des avaries', () => {
    lancer('cogue');
    subirLesCritiques(banc, { coqueId: 'coque', file: [{ id: 'cargaison' }] }, { critique: 9, rangee: 1 });
    expect(foyers()).toEqual({ cargaison: 3 });
    finir();
    jouerLeFeu(1, 9);
    expect(g().battle?.over?.groupe).toBe('victoire');
    banc.setState({ battle: null, travelPlan: null });
    expect(stacks(voyageShip(banc.getState)!.hull, FEU)).toBe(0);
  });
});

it('la coque de trajet reçoit les foyers de la bataille sans les partager', () => {
  lancer('cogue');
  bruler('greement', 2);
  const trajet = g().travelPlan!.vehicle!;
  synchroniserLesEtatsNavals(trajet, coque(), cat());
  bruler('coque', 1);
  expect(foyers(trajet)).toEqual({ greement: 2 });
});

/** Le groupe à bord : le héros du duel, sûr de ses Tests d'Athlétisme et de Métier (Ingénieur). */
function sapeur(): Combatant {
  const h = heroDuDuel();
  h.skills = h.skills.filter((s) => s.id !== 'athletisme');
  h.skills.push({ id: 'athletisme', characteristic: 'agilite', advances: 60 }, { id: 'metier', spec: 'ingenieur', characteristic: 'dexterite', advances: 60 });
  return h;
}
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
/** `id` monte à bord. */
const embarquer = (id: string): void => { coque().crewIds = [...(coque().crewIds ?? []), id]; };
const etape = () => { const p = g().pendingCascade; return p?.participants[p.cursor]; };
/** Joue les étapes du feu : `voies` à ses choix, `des` à ses jets ; rend leurs genres. */
function jouer(voies: string[], ...des: number[]): string[] {
  const genres: string[] = [];
  for (let e = etape(); e?.meta?.incendie; e = etape()) {
    genres.push(String(e.kind));
    const reste = e.options ? voies : des;
    if (!reste.length) throw new Error(`rien à jouer : ${genres.join(', ')}`);
    avanceEtapeCascade(banc.getState, () => des.shift(), () => voies.shift());
  }
  expect([voies, des]).toEqual([[], []]);
  return genres;
}

describe('le coup qui enflamme (MDG 68 l.24 ; EER 014 l.68, l.95, l.99, l.105)', () => {
  /** Le coup de `qui` à l'arme enflammée sur la coque, son d100 à `jet` ; rend ses Blessures. */
  function frapper(jet: number, avant: () => void = () => {}): number {
    const h = lu(g().party[0].id);
    h.pos = { ...coque().pos!, x: coque().pos!.x - 1 };
    h.weapons = [{ ...MELEE, uid: 'brandon', qualities: [{ id: 'embrasee' }], damage: { plusBF: false, flat: 12 } } as never];
    avant();
    poserLesBlessures(coque(), { ...coque().wounds, current: 100 });
    aLui(h.id);
    const b = coque().wounds.current;
    cliquerSurLeCombattant(banc.getState, 'coque', { confirm: true });
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', 'coque');
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', jet, idDeLAttaque(g()));
    g().jetValider('cascade');
    draineCascade(banc.getState);
    return b - coque().wounds.current;
  }
  const deCorps = () => coque().conditions.filter((c) => c.id === 'en-flammes');
  /** Le navire d'en face est celui du groupe : sa cale est connue. */
  const auGroupe = () => { lierLaCoqueDeCampagne(coque(), g().vessel!); };
  const critiqueAuBallon = () => { coque().critEntriesSuffered = ['ballon-aerien']; };

  // Le héros frappe de l'arrière : le dé inversé s'y lit 01-50 moteur, 51-60 pont, 61-70 coque, 71-00 ballon.
  it.each<[string, number, string | null, () => void, CampaignVessel['cargo']]>([
    ['la coque ennemie, sa cargaison supposée à bord', 16, 'coque', () => {}, []],
    ['la coque du groupe, des métaux en cale', 16, null, auGroupe, LOTS(['metaux', 10])],
    ['la coque du groupe, du bois en cale', 16, 'coque', auGroupe, LOTS(['bois-terre', 10])],
    ['la coque du groupe, du charbon en cale', 16, 'coque', auGroupe, LOTS(['charbon', 10])],
    ['le pont, quoi qu’il y ait en cale', 25, 'pont', auGroupe, []],
    ['le ballon intact', 17, null, () => {}, []],
    ['le ballon qui a déjà un Critique', 17, 'ballon', critiqueAuBallon, []],
    ['le moteur', 4, null, () => {}, []],
  ])('le dirigeable : %s, autant d’États que de Blessures, aucun d’un corps', (_, jet, lieu, avant, cargo) => {
    lancer('ballon-de-guerre', cargo, { duGroupe: false });
    const blessures = frapper(jet, avant);
    expect(blessures).toBeGreaterThan(1);
    expect([foyers(), deCorps()]).toEqual([lieu ? { [lieu]: blessures } : {}, []]);
  });

  /** Le Projectile magique enflammé du héros sur la coque, son d100 à `roll` ; rend ses Blessures. */
  function incanter(roll: number): number {
    poserLesBlessures(coque(), { ...coque().wounds, current: 100 });
    const h = lu(g().party[0].id);
    h.pos = { ...coque().pos!, x: coque().pos!.x - 4 };
    const sort = entreeDe('spells', BRANDON.id, cat())!;
    const jet: CastResult = { cast: true, roll, target: 90, sl: drFixe(4), isCritical: false, isFumble: false, niRequired: 0 };
    applyCast(banc.getState, banc.setState, PASSE, h, [coque()], sort, evaluateMissile(h, coque(), sort, jet, undefined, 0, cat()), true);
    draineCascade(banc.getState);
    return 100 - coque().wounds.current;
  }

  it('un Projectile magique : à l’emplacement que lit son dé', () => {
    lancer('ballon-de-guerre', [], { duGroupe: false });
    const blessures = incanter(25);
    expect(blessures).toBeGreaterThan(1);
    expect([foyers(), deCorps()]).toEqual([{ pont: blessures }, []]);
  });

  it('le bateau : les États que pose l’arme', () => {
    lancer('cogue', [], { duGroupe: false });
    expect(incanter(7)).toBeGreaterThan(1);
    expect([Object.values(foyers()), deCorps()]).toEqual([[1], []]);
  });
});

const BIDON = 'bidon-d-eau-pressurise';
const BACHE = 'bache-humide';
const restes = (c: Combatant = coque()) => Object.fromEntries(materielDeBord(c, cat()).flatMap((m) => (m.extinction ? [[m.objet, m.restants]] : [])));

describe('éteindre au combat (EER 014 l.79, l.105 ; LDB 16 l.84)', () => {
  /** Le tour du sapeur à bord de `vehicule`, dont `lieu` brûle à `n`. */
  function aBord(vehicule: string, lieu: string, n: number, h = sapeur()): Combatant {
    lancer(vehicule, [], { heros: [h] });
    embarquer(h.id);
    bruler(lieu, n);
    aLui(h.id);
    return lu(h.id);
  }
  const verdict = (id: string) => actionGate('eteindre-la-coque', { active: lu(id), battle: g().battle!, scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, catalogue: cat(), campaignNarratif: g().campaignNarratif });

  it('le bidon : Métier (Ingénieur) Accessible, −2d10, un usage sur réussite seule, l’Action payée', () => {
    const { id } = aBord('ballon-de-guerre', 'pont', 20);
    g().eteindreLaCoque();
    expect(etape()!.options!.map((o) => o.key)).toEqual([`pont/${BIDON}`, `pont/${BACHE}`]);
    avanceEtapeCascade(banc.getState, undefined, () => `pont/${BIDON}`);
    expect(etape()).toMatchObject({ kind: 'extinctionDuFeu', actorId: id, difficulty: 'accessible' });
    expect(jouer([], 99)).toEqual(['extinctionDuFeu']);
    expect([foyers(), restes(), g().battle!.acted]).toEqual([{ pont: 20 }, { [BIDON]: 2, [BACHE]: 6 }, true]);
    for (const [de, reste] of [[7, 13], [9, 4]]) {
      aLui(id);
      g().eteindreLaCoque();
      expect(jouer([`pont/${BIDON}`], 5, de)).toEqual(['choixDExtinction', 'extinctionDuFeu', 'deDExtinction']);
      expect(foyers()).toEqual({ pont: reste });
    }
    expect([restes(), g().vessel!.materielUse]).toEqual([{ [BIDON]: 0, [BACHE]: 6 }, { [BIDON]: 2 }]);
    aLui(id);
    g().eteindreLaCoque();
    expect(etape()!.options!.map((o) => o.key), 'plus de bidon').toEqual([`pont/${BACHE}`]);
  });

  it('la bâche : Athlétisme Complexe, −1d10 ; sans Métier (Ingénieur), elle seule', () => {
    const h = sapeur();
    h.skills = h.skills.filter((s) => s.id !== 'metier');
    aBord('ballon-de-guerre', 'coque', 9, h);
    g().eteindreLaCoque();
    expect(etape()!.options!.map((o) => o.key)).toEqual([`coque/${BACHE}`]);
    avanceEtapeCascade(banc.getState, undefined, () => `coque/${BACHE}`);
    expect(etape()!.difficulty).toBe('complexe');
    jouer([], 5, 4);
    expect([foyers(), restes()]).toEqual([{ coque: 5 }, { [BIDON]: 2, [BACHE]: 5 }]);
  });

  it('le ballon : l’Athlétisme Intermédiaire d’abord ; manqué, l’Action est perdue et rien ne s’use', () => {
    const { id } = aBord('ballon-de-guerre', 'ballon', 12);
    g().eteindreLaCoque();
    expect(jouer([`ballon/${BIDON}`], 99)).toEqual(['choixDExtinction', 'accesAuFeu']);
    expect([foyers(), restes(), g().battle!.acted]).toEqual([{ ballon: 12 }, { [BIDON]: 2, [BACHE]: 6 }, true]);
    aLui(id);
    g().eteindreLaCoque();
    expect(jouer([`ballon/${BIDON}`], 5, 5, 10)).toEqual(['choixDExtinction', 'accesAuFeu', 'extinctionDuFeu', 'deDExtinction']);
    expect([foyers(), restes()]).toEqual([{ ballon: 2 }, { [BIDON]: 1, [BACHE]: 6 }]);
  });

  it('le bateau : à mains nues, un État et un par DR', () => {
    aBord('cogue', 'greement', 20);
    g().eteindreLaCoque();
    avanceEtapeCascade(banc.getState, undefined, () => 'greement/mains');
    const cible = etape()!.target!;
    expect(cible).toBeGreaterThan(40);
    expect(jouer([], 21)).toEqual(['extinctionDuFeu']);
    expect(foyers()).toEqual({ greement: 20 - (1 + Math.floor(cible / 10) - 2) });
  });

  it('offert à bord d’une coque qui brûle, et là seulement', () => {
    const { id } = aBord('ballon-de-guerre', 'pont', 3);
    expect(verdict(id).ok).toBe(true);
    coque().crewIds = ['m'];
    expect(verdict(id).ok, 'à terre').toBe(false);
    embarquer(id);
    retirerLEtat(coque(), FEU, 'tous', cat());
    expect(verdict(id).ok, 'rien ne brûle').toBe(false);
  });

  it.each([['trois Rounds de feu l’emportent', 5, true], ['la coque tient', 4, false]] as const)('l’équipage ennemi éteint : %s', (_, n, eteint) => {
    lancer('ballon-de-guerre', [], { duGroupe: false });
    poserLesBlessures(coque(), { ...coque().wounds, current: 15 });
    bruler('coque', n);
    aLui('m');
    mettreLeMJ(banc, false);
    clearAiTurnLog();
    lesDesA(5, 5, () => { runEnemyAI(banc.getState, banc.setState, 'm'); draineCascade(banc.getState); });
    expect(aiTurnLog().map((l) => l.action).join()).toMatch(eteint ? /eteindreLaCoque/ : /^((?!eteindreLaCoque).)*$/);
    expect(foyers()).toEqual(eteint ? {} : { coque: n });
    expect(restes()[BACHE]).toBe(eteint ? 5 : 6);
  });
});

describe('éteindre hors du Round de bataille : le même geste, avant que la coque brûle', () => {
  it('la bataille finie : le héros à bord éteint, ou laisse brûler ; le navire garde l’usure', () => {
    const h = sapeur();
    lancer('ballon-de-guerre', [], { heros: [h] });
    embarquer(h.id);
    bruler('pont', 12);
    const avant = coque().wounds.current;
    lu('adversaire').dead = true;
    checkBattleOver(banc.getState, banc.setState);
    expect(jouer(['renoncer', `pont/${BIDON}`], 3, 5, 12)).toEqual(['choixDExtinction', 'evolutionDuFeu', 'choixDExtinction', 'extinctionDuFeu', 'deDExtinction']);
    expect(g().battle?.over?.groupe).toBe('victoire');
    expect([g().vessel?.wounds?.current, g().vessel?.materielUse, g().travelPlan!.vehicle!.materielUse]).toEqual([avant - 12, { [BIDON]: 1 }, { [BIDON]: 1 }]);
    expect(foyers(g().travelPlan!.vehicle!)).toEqual({});
  });

  /** Le groupe `heros` en route à bord de sa cogue, hors de toute bataille. */
  function enRoute(heros: Combatant[]): Combatant {
    const vessel: CampaignVessel = { uid: 'navire', vehicleId: 'cogue', jauges: {}, cargo: LOTS(['laine-mer', 40]) };
    const vehicle = vehicleCombatant(entreeDe('vehicles', 'cogue', cat())!, vessel.uid)!;
    lierLaCoqueDeCampagne(vehicle, vessel);
    banc.setState({ party: heros, vessel, travelPlan: { vehicle, log: [] } as never });
    mettreLeMJ(banc);
    subirLesCritiques(banc, { coqueId: vehicle.id, file: [{ id: 'cargaison' }], equipageEpargne: true }, { critique: 9, rangee: 3 });
    return vehicle;
  }

  it('un Critique du voyage met le feu : il se joue Round par Round, geste compris, jusqu’à ce que rien ne brûle', () => {
    const coqueDuTrajet = () => g().travelPlan!.vehicle!;
    enRoute([sapeur()]);
    expect(foyers(coqueDuTrajet())).toEqual({ cargaison: 3 });
    const avant = coqueDuTrajet().wounds.current;
    expect(jouer(['renoncer', 'cargaison/mains'], 10, 2, 5)).toEqual(['choixDExtinction', 'cargaisonDuFeu', 'evolutionDuFeu', 'choixDExtinction', 'extinctionDuFeu']);
    expect([foyers(coqueDuTrajet()), coqueDuTrajet().wounds.current, g().vessel!.wounds!.current, cale()['laine-mer']]).toEqual([{}, avant - 3, avant - 3, 30]);
    expect(g().pendingCascade).toBeNull();
  });
});
