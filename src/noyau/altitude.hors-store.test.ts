/**
 * L'altitude d'un appareil et de son équipage au combat : portée, contact, aires, bord, scène et voyage.
 * LDB 85 l.437 ; LDB 13 l.114 ; LDB 15 l.12 ; #7421
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import type { ResolvedQuality } from '../engine/qualities/dispatch';
import { poserLEtat } from '../engine/conditions';
import type { Combatant, Weapon } from '../engine/types';
import { vehicleCombatant } from '../engine/vehicle';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { areaTargets, resolveWeaponArea } from './combatArea';
import { donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { applyEffects } from './combatEffects';
import { attackPlan, finalizeBattle, inFiringBand, previewAttack } from './combatFlow';
import { cibleDEcartDeTaille, ciblesDeManoeuvre } from './combatManeuvers';
import { cliquerSurLeCombattant } from './combatOrParty';
import { humanizeRefus } from './codex/refus';
import type { CampaignVessel } from './etat';
import { buildScene } from './mapSpec';
import { chooseEnemyAction, type EnemyTurnInput } from './monde/ai';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { distanceDeContact } from './monde/footprint';
import type { SceneEntity } from './monde/scene';
import { poserLAltitude } from './monde/shipPostes';
import { canMount } from './mount';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { monterLesVagues } from './shipCrew';
import { stationsAPrendre } from './stationABord';
import { batteryBlock } from './targetingModes';

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const HUMAIN = { type: 'statblock' as const, label: 'Aérostier', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40 } };
const corps = (id: string, x: number, y: number, plus: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...plus }) as SceneEntity;
const ballon = (altitude?: number): SceneEntity =>
  ({ id: 'ballon', kind: 'personnage', vehicule: { id: 'ballon-de-guerre' }, label: 'Ballon', pos: { x: 5, y: 5 }, facing: 'E', crewIds: ['p', 'q'], ...(altitude === undefined ? {} : { altitude }) }) as SceneEntity;
const AU_PONT = { station: { id: 'pont' } } as Partial<SceneEntity>;
/** Le combat du groupe contre un ballon à `altitude`, `p` à sa station, `q` de l'équipage sans station, `s` au sol à côté. */
function lancer(altitude?: number, side?: 'allie', membre: object = {}, avantLeCombat = () => {}): Combatant {
  const entites = [ballon(altitude), corps('p', 5, 5, AU_PONT), corps('q', 6, 6), corps('s', 7, 5)];
  banc.setState({ party: [heroDuDuel()] });
  const scene = buildScene({
    id: 's', label: 'S', size: [60, 16], terrain: 'herbe', heroStart: { x: 12, y: 8 }, entities: [...entites, corps('adversaire', 50, 12)],
    encounters: [{ id: 'e', members: [...entites.map((e) => ({ entityId: { id: e.id }, ...(side ? { side } : {}), ...(e.id === 'ballon' ? membre : {}) })), { entityId: { id: 'adversaire' } }] }],
  } as never, cat());
  g().lancerLaScene(scene);
  avantLeCombat();
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  return lu(g().party[0].id);
}
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const tous = () => g().battle!.combatants;
const altitudes = (...ids: string[]) => ids.map((id) => lu(id).altitude);
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const aCote = (c: Combatant): Combatant => { c.pos = { x: 7, y: 5 }; return c; };
const ARC: Weapon = { ...MELEE, label: 'Arc', type: 'distance', range: 20 } as Weapon;

describe('l’altitude, de l’entité de scène au combattant', () => {
  it('tout l’équipage est à celle de l’appareil, station tenue ou non ; les autres au sol', () => {
    const hero = lancer(90);
    expect(altitudes('ballon', 'p', 'q', 's', hero.id)).toEqual([90, 90, 90, undefined, undefined]);
    expect(lu('p').pos?.h, 'jamais versée dans la hauteur du sol').toBeUndefined();
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(altitudes('ballon', 'p', 'q')).toEqual([undefined, undefined, undefined]);
  });

  it('le schéma l’admet d’un personnage, refuse une altitude négative', () => {
    expect(parserSousCatalogue(sceneEntitySchema, ballon(90), cat()).success).toBe(true);
    expect(parserSousCatalogue(sceneEntitySchema, ballon(-1), cat()).success).toBe(false);
  });

  it('la sauvegarde la garde', () => {
    lancer(90);
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(relu.getState().battle!.combatants.filter((c) => c.altitude === 90).map((c) => c.id).sort()).toEqual(['ballon', 'p', 'q']);
  });
});

describe('la portée d’une cible en vol', () => {
  // 25 cases × 2 m = 50 m, Portée 20 m : Extrême au sol.
  const tir = (altitude?: number, tireurEnVol?: number) => {
    const hero = lancer(altitude);
    hero.pos = { x: 31, y: 5 };
    hero.weapons = [{ ...ARC, uid: 'arc' }];
    if (tireurEnVol) hero.altitude = tireurEnVol;
    return { bande: inFiringBand(() => undefined, g().scene, hero, lu('p'), hero.weapons[0], cat()), apercu: previewAttack(banc.getState, hero, lu('p'), undefined, { weaponUid: 'arc' }).inRange };
  };
  it('Extrême devient hors de portée du sol, l’aperçu comme la bande ; ordinaire d’un tireur en vol', () => {
    expect([tir(), tir(90), tir(90, 90), tir(90, 300)]).toEqual([
      { bande: true, apercu: true }, { bande: false, apercu: false }, { bande: true, apercu: true }, { bande: true, apercu: true },
    ]);
  });

  it('l’IA ne tire pas du sol à portée Extrême sur une cible en vol', () => {
    const hero = lancer(90);
    const tireur = { ...lu('s'), kind: 'ennemi', weapons: [ARC], pos: { x: 31, y: 5 } } as Combatant;
    const decision = (altitude?: number) => chooseEnemyAction({ enemy: tireur, heroes: [{ ...hero, pos: { x: 6, y: 5 }, altitude }], scene: g().scene!, env: { blocked: new Set() }, movement: 0, manoeuvresSurSoiOffertes: [], spells: [], catalogue: cat() } as EnemyTurnInput).kind;
    expect(decision(), 'témoin').toBe('tir');
    expect(decision(90)).not.toBe('tir');
  });

  it('le Tir de zone lit la bande montée : Longue devient Extrême, l’Indice s’ôte des Dégâts (AA 08 l.93)', () => {
    const perte = (altitude?: number): number => {
      const hero = lancer(altitude);
      hero.pos = { x: 20, y: 5 };
      const avant = lu('q').wounds.current;
      const weapon = { ...ARC, qualities: [{ id: 'tir-de-zone', value: 2 }] } as Weapon;
      const seul = () => () => [lu('q')];
      resolveWeaponArea(banc.getState, banc.setState, { attacker: hero, primaryTarget: lu('p'), weapon, damage: 9, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 15 }, seul, battleRng());
      return avant - lu('q').wounds.current;
    };
    const auSol = perte();
    expect(auSol).toBeGreaterThan(2);
    expect(perte(90)).toBe(auSol - 2);
  });

  it('la bordée prend le même cran', () => {
    const hero = lancer(90);
    const poste = { side: 'tribord', item: { uid: 'canon', label: 'Canon', kind: 'distance', range: 20, qualities: [] }, crewIds: [hero.id] };
    const navire = { ...lu('ballon'), id: 'navire', kind: 'heros', creatureId: 'cogue', altitude: undefined, crewIds: [hero.id], postes: [poste], pos: { x: 31, y: 5 } } as unknown as Combatant;
    tous().push(navire);
    banc.setState({ battle: { ...g().battle! }, facing: { ...g().facing, navire: 'S' } });
    expect(batteryBlock(banc.getState, navire, lu('ballon'))?.reason).toBe('range');
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(batteryBlock(banc.getState, navire, lu('ballon'))).toBeNull();
  });
});

describe('le contact entre deux altitudes', () => {
  it('aucun du sol à l’appareil ni à son bord, ordinaire entre occupants', () => {
    const hero = aCote(lancer(90));
    const d = (a: Combatant, b: Combatant) => distanceDeContact(g().scene, a, b, cat());
    expect([d(hero, lu('ballon')), d(lu('ballon'), hero), d(lu('p'), lu('s')), d(lu('p'), lu('q')) <= 1]).toEqual([Infinity, Infinity, Infinity, true]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(d(hero, lu('ballon'))).toBe(1);
  });

  it('la frappe et la Charge du sol se refusent, « en vol »', () => {
    const hero = aCote(lancer(90));
    hero.weapons = [{ ...MELEE, uid: 'epee' }];
    aLui(hero.id);
    const refus = { motif: 'enVol', qui: 'Ballon' };
    expect(attackPlan(banc.getState, hero, lu('p'))).toMatchObject({ kind: 'bloque', reason: refus });
    expect(attackPlan(banc.getState, hero, lu('ballon'))).toMatchObject({ kind: 'bloque', reason: refus });
    hero.pos = { x: 10, y: 5 };
    expect(attackPlan(banc.getState, hero, lu('p')), 'à portée de Charge').toMatchObject({ kind: 'bloque', reason: refus });
    cliquerSurLeCombattant(banc.getState, 'q', { confirm: true });
    expect(g().pendingAttack).toBeNull();
    expect(humanizeRefus({ motif: 'enVol', qui: dataLabel('Ballon') }, cat())).toContain('en vol');
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(attackPlan(banc.getState, hero, lu('p')).kind, 'posé').toBe('charge');
  });

  it('ni attaque gratuite de Taille, ni monte, ni prise de station depuis le sol', () => {
    lancer(90, 'allie');
    const s = lu('s');
    const geant = { ...lu('adversaire'), id: 'geant', size: 'monstrueuse', pos: { x: 6, y: 5 } } as Combatant;
    const monture = { ...s, id: 'cheval', size: 'grande', pos: { x: 8, y: 5 }, altitude: 90, traits: [{ id: 'dresse-monture' }] } as Combatant;
    const gratuite = () => cibleDEcartDeTaille(g().scene, g().battle!, geant, 1, 'p', cat())?.id;
    const stations = () => stationsAPrendre(g().battle!, g().scene, s, cat()).map((x) => x.vehicule.id);
    expect([gratuite(), stations(), canMount(g().scene, s, monture)]).toEqual([undefined, [], false]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect([gratuite(), stations(), canMount(g().scene, s, { ...monture, altitude: undefined })]).toEqual(['p', ['ballon'], true]);
  });

  it('l’IA de mêlée ne frappe ni ne poursuit dans le vide', () => {
    const hero = lancer(90);
    const ennemi = { ...lu('s'), kind: 'ennemi', weapons: [MELEE], pos: { x: 7, y: 5 } } as Combatant;
    const cible = (altitude?: number) => ({ ...hero, pos: { x: 6, y: 5 }, altitude }) as Combatant;
    const decision = (altitude?: number) => chooseEnemyAction({ enemy: ennemi, heroes: [cible(altitude)], scene: g().scene!, env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [], catalogue: cat() } as EnemyTurnInput).kind;
    expect(decision(), 'témoin').toBe('melee');
    expect(decision(90)).toBe('fin');
  });
});

describe('les aires et l’altitude', () => {
  const touches = (hit: object) => areaTargets(g().scene, tous(), 2)({ def: {}, caps: { explosion: 'radius' }, indice: 4 } as unknown as ResolvedQuality)(hit as never, cat()).map((c) => c.id).sort();
  it('posée sur un corps en vol, elle prend le bord ; posée au sol, elle l’épargne', () => {
    lancer(90);
    expect(touches({ primaryTarget: lu('p') })).toEqual(['ballon', 'q']);
    expect(touches({ center: { x: 6, y: 5 } })).toEqual(['s']);
    expect(touches({ primaryTarget: lu('s') })).toEqual([]);
  });

  it('un souffle de scène, au sol, épargne le bord', () => {
    const hero = aCote(lancer(90));
    const avant = [lu('p'), lu('s')].map((c) => c.conditions.length);
    applyEffects(banc.getState, banc.setState, [{ type: 'zoneBlast', center: { x: 6, y: 5 }, radius: 4, ops: [{ op: 'condition', id: { id: 'assourdi' } }] } as never]);
    expect([lu('p'), lu('s')].map((c) => c.conditions.length)).toEqual([avant[0], avant[1] + 1]);
    expect(hero.altitude).toBeUndefined();
  });

  it('un Souffle ne vise pas à une autre altitude, même désigné', () => {
    lancer(90);
    const souffle = entreeDe('maneuvers', 'souffle', cat())!;
    const def = { ...souffle, ciblage: 'zone', range: { plus: 40 }, blast: { plus: 4 } } as never;
    const vises = () => ciblesDeManoeuvre(g().scene, g().battle!, { ...lu(g().party[0].id), pos: { x: 8, y: 5 } }, def, lu('p'), cat());
    expect([vises().center?.id, vises().affected.map((c) => c.id)]).toEqual(['s', ['s']]);
    poserLAltitude(tous(), lu('ballon'), 0);
    expect(vises().center?.id).toBe('p');
  });
});

describe('le bord d’un appareil', () => {
  it('le quitter en vol se refuse avec sa raison ; posé, on descend', () => {
    lancer(90, 'allie');
    aLui('p');
    g().mettrePiedATerre();
    expect(g().refus?.raison).toMatchObject({ motif: 'enVol', qui: 'Ballon' });
    expect([lu('p').station, lu('p').altitude, lu('ballon').crewIds, g().battle!.movementUsed]).toEqual(['pont', 90, ['p', 'q'], 0]);
    poserLAltitude(tous(), lu('ballon'), 0);
    g().mettrePiedATerre();
    expect([lu('p').station, lu('ballon').crewIds]).toEqual([undefined, ['q']]);
  });

  it('y monter donne son altitude ; en être jeté rend au sol', () => {
    lancer(90, 'allie');
    lu('s').altitude = 90;
    aLui('s');
    g().prendreLaStation('ballon', 'pont');
    poserLAltitude(tous(), lu('ballon'), 60);
    expect(altitudes('ballon', 'p', 'q', 's')).toEqual([60, 60, 60, 60]);
    lu('s').kind = 'heros';
    applyEffects(banc.getState, banc.setState, [{ type: 'fall', target: 'heros', heroId: 's', metres: 2, to: { x: 10, y: 10 } }]);
    expect(altitudes('p', 's')).toEqual([60, undefined]);
  });
});

describe('la vague qui monte à bord', () => {
  it('prend l’altitude de l’appareil', () => {
    lancer(90);
    Object.assign(lu('ballon'), { crewIds: ['p'], reserveDAbordage: { ref: 'humain', vague: 1, restant: 1 } });
    poserLEtat(lu('p'), 'inconscient', 1, cat(), { auteur: null });
    monterLesVagues(g().battle!, g().scene!, cat());
    const montes = lu('ballon').crewIds!.filter((id) => id !== 'p');
    expect([montes.length, ...altitudes(...montes)]).toEqual([1, 90]);
  });
});

describe('l’appareil du groupe, entre voyage et bataille', () => {
  it('il entre à l’altitude du vol, et la lui rend', () => {
    const vessel: CampaignVessel = { uid: 'aero', vehicleId: 'ballon-de-guerre', jauges: {} };
    const vehicle = vehicleCombatant(entreeDe('vehicles', vessel.vehicleId, cat())!, vessel.uid, 'aerien')!;
    lierLaCoqueDeCampagne(vehicle, vessel);
    const air = { windForce: 'calme', windDir: 'arriere', altitude: 300, minutesDeMarche: 0 };
    lancer(90, 'allie', { navireDeCampagne: true }, () => banc.setState({ vessel, travelPlan: { vehicle, air } } as never));
    expect(altitudes('ballon', 'p', 'q', 's')).toEqual([300, 300, 300, undefined]);
    poserLAltitude(tous(), lu('ballon'), 40);
    finalizeBattle(banc.getState, banc.setState);
    expect(g().travelPlan?.air).toEqual({ ...air, altitude: 40 });
    expect(g().party[0].altitude).toBeUndefined();
  });
});
