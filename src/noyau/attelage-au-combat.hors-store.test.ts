/**
 * LE VÉHICULE DU TRAJET AU COMBAT : il y entre avec ses bêtes à l'attelage, son conducteur et ses passagers, à une place où tout
 * tient ; ce qu'il subit, ce que ses bêtes subissent et ses Critiques reviennent au registre, à la relecture et en coop. Joué sur
 * un véhicule attelé et un véhicule à moteur de fixture. EDOC 044 l.50-68 ; SWC 05 l.63-65, l.99-111, l.157-165 ; EW 17 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, livreAugmente } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import type { Allure } from '../engine/mountTravel';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { TravelMode } from '../engine/travel';
import type { Combatant } from '../engine/types';
import { attelageComplet } from './conduiteDeCoque';
import { betesAttelees, coqueDuVehicule, refusDeRouler } from './attelage';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { BETE_DE_FIXTURE, livreDeLaBete } from './betesDeFixture.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { humanizeRefus } from './codex/refus';
import { checkBattleOver } from './combat/finDeCombat';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { jouerDesOps } from './effets/ops';
import { intentAllowedFor } from './netOwnership';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import type { CascadeStep } from './pendings/cascade';
import { footprintN } from './monde/footprint';
import { type Scene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avanceDuTrait } from './planDeNavire';
import { seatOwns } from './sieges';
import { stationsDOffice } from './stationABord';
import type { WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const PATACHE = idDeFixture('vehicle', 'patache-de-fixture');
const LOCOMOBILE = idDeFixture('vehicle', 'locomobile-de-fixture');

let banc: Banc;
const g = () => banc.getState();

beforeEach(() => {
  banc = ouvrirLeBanc();
  const fond = g().catalogue;
  const v = (id: string) => entreeDe('vehicles', id, fond)!;
  const { 'creatures.json': [bete], 'montures.json': [monture], ...reste } = livreDeLaBete({ M: 4, endurance: 20 }) as Required<ReturnType<typeof livreDeLaBete>>;
  banc.recomposer(catalogueDeTest({
    ...livreDe(fond), regles: { ...fond.composition.regles, 'voyage-allures': true },
    ...livreAugmente(fond, {
      ...reste, 'creatures.json': [bete], 'montures.json': [monture],
      'vehicles.json': [
        { ...v('charrette'), id: PATACHE, label: 'Patache de fixture', traction: { par: 'animaux' as const, min: 1, max: 2, part: 0.1 }, propulsions: [{ propulsion: { id: 'attelage' as const }, betes: { min: 1, max: 2 } }] },
        { ...v('tank-a-vapeur-au-triple-canon'), id: LOCOMOBILE, label: 'Locomobile de fixture' },
      ],
    }),
  }));
});

const CONDUITE = { id: 'conduite-d-attelage' as const, characteristic: 'agilite' as const, advances: 20 };
const INGENIEUR = { id: 'metier' as const, spec: 'ingenieur' as const, characteristic: 'dexterite' as const, advances: 20 };
const hero = (id: string, skills: Combatant['skills'] = []): Combatant => blessuresSurLeProfil({
  id, label: id, camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 40, dexterite: 40, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills, talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], movement: 4,
} as Combatant);
const EQUIPAGE = () => [hero('mecano', [INGENIEUR]), hero('cocher', [CONDUITE]), hero('marcheur')];
const bete = (uid: string, p: object = {}): Possession =>
  ({ uid, ownerId: 'mecano', nature: 'bete', ref: { id: BETE_DE_FIXTURE }, label: uid, sansCavalier: true, location: { kind: 'avec-son-proprietaire' }, items: [], ...p }) as Possession;
const vehicule = (vehicleId: string): Possession =>
  ({ uid: 'char', ownerId: 'mecano', nature: 'vehicule', vehicleId, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [] });

const lieu = (id: string, x: number) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 50 }, scene: { id: `scene-${id}` } });
const CARTE: WorldMap = {
  id: 'carte-test', label: 'Carte', places: [lieu('pa', 20), lieu('pb', 70)],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 300, modes: ['pied'], perilDie: 0, perils: [{ label: 'Des brigands barrent la route.', chance: 100, effects: [{ type: 'transition', scene: { id: 'scene-embuscade' } }] }] }],
};
/** La scène de l'embuscade, haute de `h` cases. */
const embuscade = (h: number, depart = { x: 3, y: Math.floor(h / 2) }): Scene => ({
  ...emptyScene('scene-embuscade', 20, h),
  entities: [
    { id: 'depart', kind: 'heroStart', pos: depart },
    { id: 'brigand', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 15, y: Math.floor(h / 2) } },
  ],
  encounters: [{ id: 'embuscade', members: [{ entityId: { id: 'brigand' } }] }],
});
/** Le groupe en route par le véhicule `mode`, ses bêtes `attelees` attelées, tombé dans l'embuscade de son premier jour ; les étapes du trajet. */
function enRoute(mode: string, { attelees = [] as string[], h = 20, depart = undefined as { x: number; y: number } | undefined, allure = undefined as Allure | undefined } = {}): CascadeStep[] {
  banc.setState({ party: EQUIPAGE() });
  g().chargerLeProjet({ scenes: [embuscade(h, depart), ...['pa', 'pb'].map((id) => ({ ...emptyScene('scene-test', 10, 10), id: `scene-${id}` }))], entryId: 'scene-pa', worldMap: CARTE, projet: null });
  banc.setState({ possessions: [vehicule(mode), bete('b1'), bete('b2'), bete('b3')] });
  for (const uid of attelees) g().attelerLaBete(uid, 'char');
  g().partirEnVoyage('r1', mode as TravelMode, { allure });
  return rouler(() => g().scene?.id === 'scene-embuscade');
}
/** Le trajet joué, haltes et récits validés, jusqu'à ce que ses étapes tiennent `arret` ; ses étapes. */
function rouler(arret: (etapes: CascadeStep[]) => boolean): CascadeStep[] {
  const etapes: CascadeStep[] = [];
  for (let i = 0; i < 6 && !arret(etapes); i++) {
    etapes.push(...draineEtapes(banc.getState, 80, () => 1));
    if (g().pendingRest) g().fenetreValider('repos');
    if (g().travelRecap) g().fenetreFermer('recitDeVoyage');
  }
  expect(arret(etapes), 'prémisse : le trajet arrive là').toBe(true);
  return etapes;
}
function combattre(): void { g().lancerLeCombat('embuscade', undefined, { noSurprise: true }); draineCascade(banc.getState); }
const corps = (id: string) => g().battle?.combatants.find((c) => c.id === id);
const lu = (id: string) => corps(id)!;
const possession = (uid: string) => g().possessions.find((p) => p.uid === uid)!;
const entite = () => g().scene!.entities.find((e) => e.id === 'char');
const stations = () => Object.fromEntries(EQUIPAGE().map(({ id }) => [id, lu(id).station]));

describe('l’entrée du véhicule attelé', () => {
  beforeEach(() => enRoute(PATACHE, { attelees: ['b1', 'b2'] }));

  it('le meilleur conducteur mène, un passager monte, le troisième va à pied, et les bêtes attelées tirent', () => {
    combattre();
    expect(stations()).toEqual({ mecano: 'passager', cocher: 'conduite', marcheur: undefined });
    expect(lu('char').crewIds).toEqual(['mecano', 'cocher', 'b1', 'b2']);
    expect(['b1', 'b2'].map((id) => [lu(id).station, lu(id).pos])).toEqual(['b1', 'b2'].map(() => ['attelage', lu('char').pos]));
    expect(attelageComplet(g().battle!, lu('char'), g().catalogue)).toBe(true);
    expect(lu('b3').station, 'une bête libre entre en compagnon').toBeUndefined();
  });

  it('ses bêtes se montrent devant lui, de front et tournées avec son cap ; ceux qu’il porte se montrent à sa place', () => {
    combattre();
    const avances = (cap: 'N' | 'E') => { banc.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.map((e) => (e.id === 'char' ? { ...e, facing: cap } : e)) } })); return ['b1', 'b2'].map((id) => avanceDuTrait(g(), lu(id))!); };
    const [[gx, gy], [dx, dy]] = avances('E');
    expect([gx, dx], 'de front, hors de l’emprise du véhicule').toEqual([dx, gx]);
    expect(gx).toBeGreaterThanOrEqual(footprintN(lu('char'), g().catalogue) / 2);
    expect(gy, 'chacune de son côté du timon').not.toBe(dy);
    const nord = avances('N');
    expect(nord[0][1]).toBeLessThan(0);
    expect(nord[1][1]).toBe(nord[0][1]);
    expect(['cocher', 'mecano', 'marcheur', 'char', 'b3'].map((id) => avanceDuTrait(g(), lu(id)))).toEqual([null, null, null, null, null]);
  });

  it('l’emprise du véhicule tient sur la carte et ne couvre personne, et la scène le porte', () => {
    combattre();
    const { x, y } = lu('char').pos!, abord = new Set(['char', ...lu('char').crewIds!]);
    const autres = g().battle!.combatants.filter((c) => c.pos && !abord.has(c.id)).map((c) => c.pos!);
    expect(autres).toHaveLength(3);
    expect(autres.filter((p) => p.x >= x && p.x <= x + 1 && p.y >= y && p.y <= y + 1)).toEqual([]);
    expect(entite()).toMatchObject({ vehicule: { id: PATACHE }, pos: { x, y }, facing: 'E' });
  });

  it('son conducteur le fait avancer, et tous ceux du bord avec lui', () => {
    combattre();
    const depart = lu('char').pos!.x;
    lu('char').conduite = { allure: 4 };
    lancerLeRoundDu(banc);
    donnerUnTourNeuf(banc, 'cocher', { movedPreAction: false });
    expect(ditParLeGeste(banc, () => g().manoeuvrerSurSoi('tenir-le-cap')).refus).toBeNull();
    expect(['char', 'cocher', 'mecano', 'b1', 'b2'].map((id) => lu(id).pos!.x - depart)).toEqual([4, 4, 4, 4, 4]);
  });

  it('sans personne à une station du véhicule, ses bêtes n’entrent pas non plus', () => {
    banc.setState({ party: g().party.map((h) => ({ ...h, station: undefined })) });
    combattre();
    expect(['char', 'b1', 'b2'].map(corps)).toEqual([undefined, undefined, undefined]);
    expect([corps('b3') !== undefined, entite()]).toEqual([true, undefined]);
  });

  it('en coop, le siège du conducteur mène le véhicule, et ses bêtes suivent leur propriétaire', () => {
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { mecano: 1, cocher: 2 }, ownership: { mecano: 1, cocher: 2 } } }));
    combattre();
    expect(['char', 'b1', 'b2', 'cocher'].map((id) => [1, 2].filter((siege) => seatOwns(g(), siege, id)))).toEqual([[1], [1], [1], [2]]);
    lancerLeRoundDu(banc);
    donnerUnTourNeuf(banc, 'cocher', { movedPreAction: false });
    lu('char').conduite = { allure: 4 };
    expect([1, 2].map((siege) => intentAllowedFor(g(), siege, 'manoeuvrerSurSoi', ['tenir-le-cap']))).toEqual([false, true]);
  });
});

describe('dans un coin de la carte', () => {
  it('la bête libre du conducteur trouve sa case à côté du véhicule', () => {
    enRoute(PATACHE, { attelees: ['b1', 'b2'], depart: { x: 0, y: 0 } });
    combattre();
    expect([lu('char').pos, lu('b3').pos !== undefined]).toEqual([expect.objectContaining({ x: 0, y: 0 }), true]);
  });
});

describe('à bord d’office', () => {
  it('nul ne prend la station d’attelage, posée d’avance avec le véhicule', () => {
    enRoute(PATACHE, { attelees: ['b1'] });
    const coque = { ...coqueDuVehicule(possession('char') as Possession & { nature: 'vehicule' }, g().catalogue)!, crewIds: [] };
    const equipage = Array.from({ length: 8 }, (_, i) => hero(`h${i}`));
    const prises = [...stationsDOffice(equipage, coque, g().catalogue).values()].map((s) => s.id);
    expect(prises).toContain('conduite');
    expect(prises).not.toContain('attelage');
  });
});

describe('sans place', () => {
  it('sur une carte d’une case de large, le véhicule et ses bêtes n’entrent pas, le combat le dit, les héros se battent à pied', () => {
    enRoute(PATACHE, { attelees: ['b1', 'b2'], h: 1 });
    combattre();
    expect(['char', 'b1', 'b2'].map(corps)).toEqual([undefined, undefined, undefined]);
    expect([EQUIPAGE().every(({ id }) => lu(id).pos), entite()]).toEqual([true, undefined]);
    expect(g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'refus' ? [humanizeRefus(entree.raison)] : []))).toEqual(['Patache de fixture n’a pas la place d’entrer ici : le groupe se bat à pied.']);
  });
});

describe('le véhicule à moteur prend le même chemin', () => {
  it('son machiniste, son conducteur et son passager à leurs stations ; aucune bête à bord', () => {
    enRoute(LOCOMOBILE);
    combattre();
    expect(stations()).toEqual({ mecano: 'chaudiere', cocher: 'locomotion', marcheur: 'tir' });
    expect(lu('char').crewIds).toEqual(['mecano', 'cocher', 'marcheur']);
    expect([lu('b1').station, entite()?.vehicule?.id]).toEqual([undefined, LOCOMOBILE]);
  });

  it('sans place, il n’entre pas non plus', () => {
    enRoute(LOCOMOBILE, { h: 1 });
    combattre();
    expect(corps('char')).toBeUndefined();
  });
});

describe('ce qu’il subit lui est rendu', () => {
  const subir = (id: string, ops: GameOp[]) => jouerDesOps(g, banc.setState, lu(id), ops, { idNeuf: g().forgerUnId, auteurId: null, catalogue: g().catalogue });
  /** Le dernier adversaire tombe, et le groupe reprend la route. */
  function vaincre(): void {
    subir('brigand', [{ op: 'kill' }]);
    checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    g().fenetreFermer('victoire');
    draineCascade(banc.getState);
  }
  const drDeLaConduite = (etapes: CascadeStep[]) => etapes.filter((e) => e.kind === 'rythmeForceATerre').map((e) => Number(e.meta?.modificateurDR ?? 0));

  it('après une relecture en plein combat : la coque, une bête blessée, une bête morte dételée ; le voyage reprend', () => {
    enRoute(PATACHE, { attelees: ['b1', 'b2'] });
    combattre();
    const [coque, bete] = ['char', 'b1'].map((id) => lu(id).wounds.current);
    subir('char', [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }]);
    subir('b1', [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }]);
    subir('b2', [{ op: 'kill' }]);
    chargerSurLeBanc(banc, sauverLeBanc(banc), g().catalogue);
    expect([lu('char').crewIds, entite()?.pos]).toEqual([['mecano', 'cocher', 'b1', 'b2'], { x: lu('char').pos!.x, y: lu('char').pos!.y }]);
    vaincre();
    expect(g().battle).toBeNull();
    expect(possession('char')).toMatchObject({ wounds: { current: coque - 5 } });
    expect(possession('b1')).toMatchObject({ blessures: bete - 3, atteleeA: 'char' });
    expect((possession('b1') as Possession & { nature: 'bete' }).corps?.station, 'la station du combat reste au combat').toBeUndefined();
    expect([possession('b2').destroyed, betesAttelees(g(), 'char').map((b) => b.uid), entite()]).toEqual([true, ['b1'], undefined]);
    expect(refusDeRouler(g(), possession('char') as Possession & { nature: 'vehicule' })).toBeNull();
    g().reprendreLeVoyage();
    expect(g().travelPlan).toMatchObject({ interrupted: false, vehicle: { wounds: { current: coque - 5 } } });
  });

  it('sa seule bête morte, le voyage ne reprend pas et dit pourquoi ; une autre attelée à sa place, il reprend (SWC 05 l.172-173)', () => {
    enRoute(PATACHE, { attelees: ['b1'] });
    combattre();
    subir('b1', [{ op: 'kill' }]);
    vaincre();
    expect(ditParLeGeste(banc, () => { g().reprendreLeVoyage(); draineCascade(banc.getState); }).journal.flatMap((e) => (e.sorte === 'refus' ? [e.raison.motif] : []))).toContain('attelageSousLeMinimum');
    g().attelerLaBete('b2', 'char');
    g().reprendreLeVoyage();
    expect([betesAttelees(g(), 'char').map((b) => b.uid), g().travelPlan?.interrupted]).toEqual([['b2'], false]);
  });

  it('le conducteur mort au combat, un autre prend les rênes à la reprise', () => {
    enRoute(PATACHE, { attelees: ['b1'] });
    combattre();
    subir('cocher', [{ op: 'kill' }]);
    vaincre();
    g().reprendreLeVoyage();
    expect(g().party.filter((h) => !h.dead && h.station === 'conduite')).toHaveLength(1);
  });

  it.each([[false, 0], [true, -4]])('le harnais rompu (%s) : %i DR au Test de l’allure forcée, après le combat et la relecture', (rompu, dr) => {
    expect(drDeLaConduite(enRoute(PATACHE, { attelees: ['b1', 'b2'], allure: 'galop' }))).toContain(0);
    combattre();
    if (rompu) ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: 'char', file: [{ id: 'harnachement', rangee: { id: 'harnachement-rompu' } }] } as never);
    draineCascade(banc.getState);
    vaincre();
    expect((possession('char') as Possession & { nature: 'vehicule' }).criticals).toEqual(rompu ? ['harnachement-rompu'] : undefined);
    chargerSurLeBanc(banc, sauverLeBanc(banc), g().catalogue);
    g().reprendreLeVoyage();
    expect(new Set(drDeLaConduite(rouler((etapes) => drDeLaConduite(etapes).length > 0)))).toEqual(new Set([dr]));
  });
});
