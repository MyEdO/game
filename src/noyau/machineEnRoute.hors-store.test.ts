/**
 * L'ENGIN À MOTEUR SUR LA ROUTE : le départ qu'il refuse, le Test de son machiniste au bout de sa période de travail et de chaque
 * heure poussée, l'incident qu'il garde au combat et à la relecture, sa charge, son passage, et la coop. Joué sur un tank du
 * catalogue et sur un engin de fixture à sa propre propulsion. EW 16 l.17, l.35-41 ; EW 17 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, livreAugmente } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { TravelMode } from '../engine/travel';
import type { Combatant, Difficulty } from '../engine/types';
import { libelleDuMode } from '../hote/ecran/carte';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { trajetsDepuis } from './carteEnVue';
import { avanceJusquAuGenre, draineCascade, draineEtapes } from './cascade.testkit';
import { positionDuGroupe } from './compagnies';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { type Scene } from './monde/scene';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { devisDeTrajet } from './devisDeTrajet';
import { refusDeDepart } from './travelFlow';
import type { MapRouteTrace, WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const TANK = 'tank-a-vapeur-au-triple-canon';
const LOCOMOBILE = idDeFixture('vehicle', 'locomobile-de-fixture');
const MACHINE = 'machine-de-fixture';

let banc: Banc;
const g = () => banc.getState();

/** Le catalogue du banc et un engin que sert un forgeron toutes les six heures, qui passe les marais. */
beforeEach(() => {
  banc = ouvrirLeBanc();
  const fond = g().catalogue;
  const machine = entreeDe('propulsions', 'machine-a-vapeur-imperiale', fond)!;
  const tank = entreeDe('vehicles', TANK, fond)!;
  const { skill: _, ...service } = machine.machiniste!;
  banc.recomposer(catalogueDeTest({
    ...livreDe(fond), regles: fond.composition.regles,
    ...livreAugmente(fond, {
      'propulsions.json': [{ ...machine, id: MACHINE, label: 'Machine de fixture', periodeDeTravail: 6, forcerLeRythme: [{ bonusM: 3, difficulty: 'facile' as const }], machiniste: { ...service, skill: { id: 'metier' as const, spec: 'forgeron' as const }, difficulty: 'accessible' as const, seul: undefined }, passageLibre: ['marais' as const] }],
      'vehicles.json': [{ ...tank, id: LOCOMOBILE, label: 'Locomobile de fixture', propulsions: [{ propulsion: { id: MACHINE as typeof machine.id }, m: 6, crew: 1 }] }],
    }),
  }));
});

const INGENIEUR = { id: 'metier' as const, spec: 'ingenieur' as const, characteristic: 'dexterite' as const, advances: 20 };
const CONDUITE = { id: 'conduite-d-attelage' as const, characteristic: 'agilite' as const, advances: 20 };
const hero = (id: string, skills: Combatant['skills']): Combatant => blessuresSurLeProfil({
  id, label: id, camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 40, dexterite: 40, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills, talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], movement: 4,
} as Combatant);
const EQUIPAGE = () => [hero('inge', [INGENIEUR]), hero('cocher', [CONDUITE])];
const SEUL = () => [hero('inge', [INGENIEUR, CONDUITE])];

const engin = (vehicleId: string = TANK, enc = 0): Possession =>
  ({ uid: 'engin', ownerId: 'inge', nature: 'vehicule', vehicleId, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: enc ? [{ uid: 'lot', cargoId: 'charbon', enc, basePriceGold: 0 }] : [] });

function carte(route: Partial<MapRouteTrace>): WorldMap {
  const lieu = (id: string, x: number) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 50 }, scene: { id: `scene-${id}` } });
  return {
    id: 'carte-test', label: 'Carte',
    regions: (['ruines', 'marais'] as const).map((id) => ({ id: regionDeTest(id), label: id, milieux: [id], provenanceDesMilieux: { maison: 'fixture' } })),
    places: [lieu('pa', 20), lieu('pb', 70)],
    routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 60, modes: ['pied'], perilDie: 0, ...route }],
  };
}
const EMBUSCADE: Scene = {
  ...emptyScene('scene-pa', 20, 20),
  entities: [{ id: 'brigand', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 12, y: 5 } }],
  encounters: [{ id: 'embuscade', members: [{ entityId: { id: 'brigand' } }] }],
};
function partie({ party = EQUIPAGE(), possessions = [engin()], ...route }: Partial<MapRouteTrace> & { party?: Combatant[]; possessions?: Possession[] } = {}): void {
  banc.setState({ party });
  g().chargerLeProjet({ scenes: [EMBUSCADE, { ...emptyScene('scene-pb', 10, 10) }], entryId: 'scene-pa', worldMap: carte(route), projet: null });
  banc.setState({ possessions: possessions.map((p) => ({ ...p, ownerId: party[0].id })) });
}
const garde = () => g().possessions.find((p) => p.uid === 'engin') as Possession & { nature: 'vehicule' };
const etats = () => (garde().conditions ?? []).map((c) => c.id);
const refus = (rythme?: number, mode: string = TANK) => refusDeDepart(g(), 'r1', mode as TravelMode, { rythme })?.motif ?? null;
const kmh = (rythme?: number, mode: string = TANK) => devisDeTrajet(g(), 'groupe', g().worldMap!.routes[0], lieuDeTest('pa'), mode as TravelMode, { rythme }).kmh;
const epreuve = (e: CascadeStep) => [e.actorId, e.difficulty, Number(e.meta?.hours)] as const;

/** Le trajet par l'engin, chaque épreuve de la machine à `d100`, jusqu'à l'arrivée au plus ; ses épreuves. */
function voyager({ rythme, d100 = 1, mode = TANK, table = 1 }: { rythme?: number; d100?: number; mode?: string; table?: number } = {}): CascadeStep[] {
  g().partirEnVoyage('r1', mode as TravelMode, { rythme });
  const etapes: CascadeStep[] = [];
  for (let i = 0; i < 12 && (i === 0 || g().travelPlan); i++) {
    etapes.push(...draineEtapes(banc.getState, 120, (e) => (e.table ? table : e.de ? 1 : e.kind === 'rythmeForceATerreRattrapage' ? 1 : d100)));
    if (g().pendingRest) g().fenetreValider('repos');
  }
  return etapes.filter((e) => e.kind === 'rythmeForceATerreMachine');
}

describe('la marche', () => {
  it('douze heures de route, un Test Intermédiaire du machiniste, réussi : l’engin reste sain et le groupe arrive', () => {
    partie();
    expect([refus(), kmh()]).toEqual([null, 4]);
    const tests = voyager();
    expect(tests.map((e) => [e.actorId, e.difficulty]), '60 km à 4 km/h : quinze heures').toEqual([['inge', 'intermediaire']]);
    expect([etats(), positionDuGroupe(g())?.lieu, garde().heuresDeMarche]).toEqual([[], 'pb', 3]);
  });

  it('manqué, il vaut un incident de la table de l’engin, qu’il garde à l’arrivée', () => {
    partie();
    voyager({ d100: 100, table: 40 });
    expect(etats()).toEqual(['fuite-de-vapeur']);
    expect(positionDuGroupe(g())?.lieu).toBe('pb');
    expect(kmh(), 'la fuite lui ôte un kilomètre à l’heure').toBe(3);
  });

  it('les heures d’un trajet comptent au suivant', () => {
    partie({ km: 28 });
    expect(voyager()).toEqual([]);
    expect(garde().heuresDeMarche).toBe(7);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(garde().heuresDeMarche).toBe(7);
  });
});

describe('la vapeur forcée', () => {
  it.each([[5, 1, 'complexe'], [6, 2, 'complexe'], [7, 3, 'difficile'], [10, 6, 'tresDifficile']] as [number, number, Difficulty][])('à M %d, un Test chaque heure', (m, rythme, difficulte) => {
    partie({ km: 3 * m });
    expect([refus(rythme), kmh(rythme)]).toEqual([null, m]);
    expect(voyager({ rythme }).map(epreuve)).toEqual([1, 2, 3].map((h) => ['inge', difficulte, h]));
    expect(garde().heuresDeMarche).toBeUndefined();
  });

  it('seul aux commandes et à la machine, M 7 se tient à −30 et M 8 se refuse', () => {
    partie({ km: 7, party: SEUL() });
    expect([1, 2, 3, 4].map((r) => refus(r))).toEqual([null, null, null, 'rythmeIntenable']);
    expect(voyager({ rythme: 3 }).map(epreuve)).toEqual([['inge', 'tresDifficile', 1]]);
  });

  it('la carte offre chaque rythme, son Test et son départ', () => {
    partie({ party: SEUL() });
    const modes = trajetsDepuis(g(), g().worldMap!, g().worldMap!.places[0])[0].modes.filter((m) => m.mode.id === TANK);
    expect(modes.map((m) => [m.rythme, m.kmh, m.epreuve?.difficulty, m.epreuve?.heures])).toEqual([[null, 4, 'intermediaire', 12], [1, 5, 'complexe', 1], [2, 6, 'difficile', 1], [3, 7, 'tresDifficile', 1]]);
    expect(modes[1].geste).toEqual({ verbe: 'ouvrirLesPreparatifs', args: ['r1', TANK, 'pb', { rythme: 1 }] });
    expect(libelleDuMode(modes[1], g().catalogue)).toContain('5 km/h · Test de Métier (Ingénieur) Complexe (−10) chaque heure');
    g().ouvrirLesPreparatifs('r1', TANK as TravelMode, lieuDeTest('pb'), { rythme: 1 });
    g().fenetreValider('preparatifs');
    expect(g().travelPlan).toMatchObject({ mode: TANK, rythme: 1 });
  });
});

describe('ce qui l’arrête', () => {
  it.each([['sans machiniste', () => [hero('cocher', [CONDUITE])]], ['un machiniste sans Augmentation', () => [hero('inge', [{ ...INGENIEUR, advances: 0 }]), hero('cocher', [CONDUITE])]]] as const)('%s, il ne part pas', (_nom, party) => {
    partie({ party: party() });
    expect(refus()).toBe('nonTentable');
  });

  it('chargé à plein il part, au-delà non', () => {
    partie({ possessions: [engin(TANK, 52)] });
    expect(refus()).toBeNull();
    partie({ possessions: [engin(TANK, 53)] });
    expect(refus()).toBe('vehiculeTropCharge');
  });

  it('il passe un décor léger à sa marche, pas les autres', () => {
    partie({ horsPiste: true, region: { id: regionDeTest('ruines') } });
    expect(kmh()).toBe(4);
    partie({ horsPiste: true, region: { id: regionDeTest('marais') } });
    expect(kmh()).toBeLessThan(4);
  });
});

describe('au combat', () => {
  it('l’incident de la route y est encore, l’équipage à ses stations, après relecture aussi ; ce qu’il y perd reste au registre', () => {
    partie();
    g().partirEnVoyage('r1', TANK as TravelMode);
    lesDesA(5, 40, () => { for (let i = 0; i < 4 && !etats().length; i++) { draineEtapes(banc.getState, 60, (e) => (e.table ? 40 : e.de ? 1 : 100)); if (g().pendingRest) g().fenetreValider('repos'); } });
    expect(etats()).toEqual(['fuite-de-vapeur']);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(etats()).toEqual(['fuite-de-vapeur']);
    g().lancerLeCombat('embuscade');
    draineCascade(banc.getState);
    const c = (id: string) => g().battle!.combatants.find((x) => x.id === id)!;
    expect(c('engin').conditions.map((x) => x.id)).toEqual(['fuite-de-vapeur']);
    expect([c('engin').crewIds, c('inge').station, c('cocher').station]).toEqual([['inge', 'cocher'], 'chaudiere', 'locomotion']);
    expect([c('inge').pos, c('cocher').pos]).toEqual([c('engin').pos, c('engin').pos]);
  });
});

describe('un second engin, sans code', () => {
  it('son forgeron passe son Test toutes les six heures, à sa Difficulté, et chaque heure poussée à la sienne', () => {
    const forgeron = { ...INGENIEUR, spec: 'forgeron' as const };
    const party = () => [hero('inge', [forgeron]), hero('cocher', [CONDUITE])];
    partie({ km: 72, party: party(), possessions: [engin(LOCOMOBILE)] });
    expect([refus(undefined, LOCOMOBILE), kmh(undefined, LOCOMOBILE)]).toEqual([null, 6]);
    expect(voyager({ mode: LOCOMOBILE }).map((e) => [e.actorId, e.difficulty])).toEqual([['inge', 'accessible'], ['inge', 'accessible']]);
    partie({ km: 18, party: party(), possessions: [engin(LOCOMOBILE)], horsPiste: true, region: { id: regionDeTest('marais') } });
    expect(voyager({ mode: LOCOMOBILE, rythme: 3 }).map((e) => e.difficulty)).toEqual(['facile', 'facile']);
  });
});

describe('à plusieurs joueurs', () => {
  it('le Test de la machine va au siège du machiniste, et lui seul le jette ; la route continue pour tous', () => {
    partie({ km: 5 });
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { inge: 1, cocher: 2 }, ownership: { inge: 1, cocher: 2 } } }));
    g().partirEnVoyage('r1', TANK as TravelMode, { rythme: 1 });
    const etape = avanceJusquAuGenre(banc.getState, 'rythmeForceATerreMachine');
    const jeter = (siege: number) => appliquerLIntentionDUnSiege(banc.getState, siege, 'jetLancer', ['cascade', etape.id]);
    expect([etape.actorId, jeter(2), jeter(1)]).toEqual(['inge', 'refusee', 'appliquee']);
    draineCascade(banc.getState, 60);
    expect(positionDuGroupe(g())?.lieu).toBe('pb');
  });
});
