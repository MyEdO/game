/** Le passage payé en mer, à bord d'un navire marchand. LDB 51 l.178-189 ; MDG 78 l.56-75 ; MyEdO/game#7983 */
import { verserEnBourse } from './bourse.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { garanti } from '../lib/garanti';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { campaignStart, MINUTES_PER_DAY } from '../engine/clock';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { draineCascade } from './cascade.testkit';
import { trajetsDepuis } from './carteEnVue';
import { jouerDesOps } from './effets/ops';
import { bourseDeLaCompagnie, } from './bourseFlow';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { type Scene } from './monde/scene';
import { recitEnVue } from './recitEnVue';
import { refusDeDepart } from './travelFlow';
import { lieuDuGroupe, placeById, type MapRoute, type WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const MARCHAND = 'knarr';
const MILLES = 100;
/** Le navire marchand du banc : 50 milles par jour, 2 sous par mille. */
const M_DU_MARCHAND = 2;

let banc: Banc;
const get = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc();
  const cat = catalogueDuBanc();
  const navigation = cat['sea-navigation.json'];
  const livre = livreDe(cat);
  banc.recomposer(catalogueDeTest({
    ...livre,
    'vehicles.json': livre['vehicles.json']?.map((v) => (v.id === MARCHAND ? { ...v, travel: { movement: M_DU_MARCHAND, classes: [{ id: 'a-bord', label: 'À bord', brassPerKm: 2 }] } } : v)),
    'sea-navigation.json': { ...navigation, longsVoyages: { ...navigation.longsVoyages, millesParJourParM: 25 } },
  }));
});

const heros = (id: string): Combatant => (blessuresSurLeProfil({
  id, label: id, camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], movement: 4,
}) as Combatant);

const scene = (id: string): Scene => ({ ...emptyScene('scene-test', 10, 10), id });
const carte = (modes: MapRoute['modes']): WorldMap => ({
  id: 'c', label: 'c',
  places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'scene-a' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'scene-b' } },
  ],
  routes: [{ id: 'mer', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: MILLES, modes, voie: { id: 'maritime' }, seaHeading: 'sud' }],
});

function auPort(co: number, modes: MapRoute['modes'] = ['mer', MARCHAND]): void {
  banc.setState({ party: [heros('h1'), heros('h2')], travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes: [scene('scene-a'), scene('scene-b')], entryId: 'scene-a', worldMap: carte(modes), projet: null });
  banc.setState({ gameTime: campaignStart() });
  if (co) verserEnBourse(get, banc.setState, 'h1', { gold: co, silver: 0, brass: 0 });
}
const bourse = () => toBrass(bourseDeLaCompagnie(get(), get().compagnieDuGroupe));

describe('le passage payé en mer', () => {
  it('chacun paie sa place, le navire vogue jour et nuit, et le groupe débarque à l’autre port', () => {
    auPort(10);
    const avant = bourse(), depart = get().gameTime;
    const vu = garanti(trajetsDepuis(get(), get().worldMap!, placeById(get().worldMap!, lieuDeTest('pa'))!)[0], 'mer', 'trajet de mer');
    expect(vu.distance).toEqual({ valeur: MILLES, unite: 'milles' });
    expect(vu.modes.find((m) => m.mode.id === MARCHAND)).toMatchObject({ refus: null, jours: 2 });

    get().partirEnVoyage('mer', MARCHAND);
    draineCascade(get);

    expect(avant - bourse()).toBe(2 * 2 * MILLES);
    expect(get().gameTime - depart).toBe(2 * MINUTES_PER_DAY);
    expect(get().travelPlan).toBeNull();
    expect(recitEnVue(get())).toMatchObject({ issue: 'arrivee', distance: { valeur: MILLES, unite: 'milles' } });
    expect(lieuDuGroupe(get())?.id).toBe(lieuDeTest('pb'));
  });

  it('la nuit, chacun dort à bord : nul ne monte de camp, ni ne souffre d’une nuit sans abri (MDG 15 l.9 ; maison `exposition-tests-nuit-difficile`)', () => {
    auPort(10);
    get().partirEnVoyage('mer', MARCHAND);
    draineCascade(get);
    const jets = get().journal.flatMap((e) => (e.sorte === 'jet' && 'camp' in e && e.camp && 'sujet' in e.camp ? [JSON.stringify(e.camp.sujet)] : []));
    expect(jets.filter((s) => /survie-en-exterieur|resistance/.test(s))).toEqual([]);
    expect(get().party.map((h) => h.conditions)).toEqual([[], []]);
  });

  it('sans de quoi payer, sans navire marchand sur la route, ou par un port bloqué, on ne part pas', () => {
    auPort(0);
    expect(refusDeDepart(get(), 'mer', MARCHAND)).toMatchObject({ motif: 'bourseInsuffisante' });
    auPort(10, ['mer', 'diligence']);
    expect(refusDeDepart(get(), 'mer', MARCHAND)).toEqual({ motif: 'modeNonDesservi' });
    expect(refusDeDepart(get(), 'mer', 'diligence')).toEqual({ motif: 'modeNonDesservi' });
    auPort(10);
    banc.setState({ blocus: { [lieuDeTest('pa')]: true } });
    expect(refusDeDepart(get(), 'mer', MARCHAND)).toEqual({ motif: 'portBloque' });
  });

  it('l’Aquaphobe n’embarque qu’au Test de Calme réussi : raté, le départ se ferme jusqu’au lendemain (VDM 61 l.21)', () => {
    const embarquer = (de: number) => {
      auPort(10);
      const { catalogue, forgerUnId } = get();
      const rangee = catalogue['tables.json'].flatMap((x) => ('entries' in x ? x.entries : [])).find((r) => r.id === 'marque-feu-aquaphobe')!;
      jouerDesOps(get, banc.setState, get().party[0], rangee.ops as never, { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Marque', source: { kind: 'rangee', id: 'marque-feu-aquaphobe' } });
      get().partirEnVoyage('mer', MARCHAND);
      expect([get().travelPlan, get().pendingCascade?.participants[0]?.actorId]).toEqual([null, 'h1']);
      draineCascade(get, 1, () => de);
      banc.reprendreLesEnAttente();
      draineCascade(get);
    };
    embarquer(1);
    expect(lieuDuGroupe(get())?.id).toBe(lieuDeTest('pb'));
    embarquer(100);
    expect(refusDeDepart(get(), 'mer', MARCHAND)).toMatchObject({ motif: 'nEntrePas', entree: 'eaux' });
    expect(lieuDuGroupe(get())?.id).toBe(lieuDeTest('pa'));
    banc.setState({ gameTime: get().gameTime + MINUTES_PER_DAY });
    expect(refusDeDepart(get(), 'mer', MARCHAND)).toBeNull();
  });

  it('le navire du groupe reste à son port, sa cale et son eau intactes', () => {
    auPort(10);
    const vessel = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'navigateur', count: 3 }], escale: lieuDeTest('pa'), waterLitres: 500 };
    banc.setState({ vessel } as never);
    get().partirEnVoyage('mer', MARCHAND);
    draineCascade(get);
    expect(lieuDuGroupe(get())?.id).toBe(lieuDeTest('pb'));
    expect(get().vessel).toMatchObject({ escale: lieuDeTest('pa'), waterLitres: 500 });
  });
});
