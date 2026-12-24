/**
 * Le feu d'une coque, foyer par foyer : son dé de fin de Round, où il se répand, ce qu'il gâte, et sa fin après la bataille.
 * MDG 13 l.586-601 ; EER 014 l.68-77, l.95, l.99, l.105 ; #7421
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { poserLEtat, stacks } from '../engine/conditions';
import { synchroniserLesEtatsNavals } from '../engine/shipCritical';
import type { Combatant } from '../engine/types';
import { vehicleCombatant } from '../engine/vehicle';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { heroDuDuel } from './combatDeTest.testkit';
import { checkBattleOver, cloreLeCombatQuitte } from './combatFlow';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import type { CampaignVessel } from './etat';
import { buildScene } from './mapSpec';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import type { SceneEntity } from './monde/scene';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { voyageShip } from './seaVoyageFlow';
import { emporterHorsDuBord, prendreStation } from './stationABord';

const FEU = 'en-flammes-navire';
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const coque = (): Combatant => g().battle!.combatants.find((c) => c.id === 'coque')!;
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
function lancer(vehicleId: string, cargo: CampaignVessel['cargo'] = []): void {
  const vessel: CampaignVessel = { uid: 'navire', vehicleId, jauges: {}, cargo };
  const vehicle = vehicleCombatant(entreeDe('vehicles', vehicleId, cat())!, vessel.uid)!;
  lierLaCoqueDeCampagne(vehicle, vessel);
  const entites = [
    { id: 'coque', kind: 'personnage', vehicule: { id: vehicleId }, label: 'Coque', pos: { x: 10, y: 8 }, facing: 'E', crewIds: ['m'] } as SceneEntity,
    corps('m', 10, 8),
  ];
  banc.setState({ party: [heroDuDuel()] });
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [60, 20], terrain: 'herbe', heroStart: { x: 30, y: 8 }, entities: [...entites, corps('adversaire', 50, 12)],
    encounters: [{ id: 'e', members: [...entites.map((e) => ({ entityId: { id: e.id }, side: 'allie', ...(e.id === 'coque' ? { navireDeCampagne: true } : {}) })), { entityId: { id: 'adversaire' } }] }],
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

describe('le dé d’intensité (MDG 13 l.594-601)', () => {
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

describe('la cale (MDG 13 l.592 ; EER 014 l.68)', () => {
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

  it('à bord du dirigeable, autant de charbon que l’intensité de la coque, et lui seul', () => {
    lancer('ballon-de-guerre', LOTS(['laine-terre', 10], ['charbon', 30]));
    bruler('coque', 7);
    bruler('pont', 2);
    passerLeRound(2, 3);
    expect(cale()).toEqual({ 'laine-terre': 10, charbon: 23 });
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
    expect(g().battle?.over).toBe('victoire');
    expect(g().vessel?.wounds?.current).toBe(avant - 5 - 5 - 2);
    expect(foyers(g().travelPlan!.vehicle!)).toEqual({});
  });

  it('une coque à 0 Blessure : il s’éteint', () => {
    lancer('cogue');
    bruler('greement', 5);
    coque().wounds.current = 7;
    finir();
    jouerLeFeu(5, 4, 5, 4);
    expect([g().battle?.over, g().vessel?.wounds?.current, foyers()]).toEqual(['victoire', 0, {}]);
  });

  it.each([
    ['le seul marin mort', 'cogue', (m: Combatant) => { m.dead = true; }],
    ['le marin descendu à terre', 'gyrocoptere', (m: Combatant) => {
      const ctx = { idNeuf: g().forgerUnId, catalogue: cat() };
      prendreStation(g().battle!, g().scene, m, { vehicule: coque(), station: entreeDe('stations', 'pont', cat())! }, ctx);
      emporterHorsDuBord(g().battle!.combatants, m, ctx);
    }],
  ] as const)('%s : il s’éteint aussitôt', (_, vehicule, quitter) => {
    lancer(vehicule);
    bruler('coque', 5);
    const avant = coque().wounds.current;
    quitter(g().battle!.combatants.find((c) => c.id === 'm')!);
    finir();
    draineCascade(banc.getState);
    expect([g().battle?.over, g().vessel?.wounds?.current, foyers()]).toEqual(['victoire', avant, {}]);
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
    expect(g().battle?.over).toBe('victoire');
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
