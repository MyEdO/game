/**
 * Deux engins de fixture qui éperonnent, se défendent par leur conducteur et s'abordent : `belier-de-test`, Énorme et de
 * Terreur 1, et `tortue-de-test`, Grande, sans Trait, d'une autre jauge, d'une autre conduite et d'autres chiffres.
 * EW 16 l.11-31 ; EW 18 l.31-41 ; EW 19 l.13-15, l.112-126 ; #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { purgerLesEtats } from '../engine/conditions';
import { jaugesTenues } from '../engine/jauges';
import type { Combatant } from '../engine/types';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { buildScene, type MapSpec } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';

const RESSORT: string = 'ressort-de-test';
export const MENER = 'mener-l-engin';
export type Station = NonNullable<SceneEntity['station']>['id'];

/** Pose les deux engins et un char ouvert au catalogue des tests du fichier appelant. */
export function poserLesEngins(): void {
  poserLeDataset('jauges', (l) => [...l, { id: RESSORT, type: 'jauges', label: 'Ressort', porteur: 'vehicule', base: 3, surete: { min: 0, max: 6 }, facteurs: [], source: { book: 'livre-de-base', page: 1 } }]);
  const COQUES = [{ id: 'coque-du-belier', drDuDefenseurImmobile: -10 }, { id: 'coque-de-la-tortue', drDuDefenseurImmobile: -6 }];
  const DE_CHARRETTE = 'vehicule-a-deux-roues';
  poserLeDataset('tablesDeCoque', (l) => [...l, ...COQUES.map((c) => ({ ...l.find((x) => x.id === DE_CHARRETTE)!, ...c }))]);
  poserLeDataset('critiquesDeCoque', (l) => l.map((d) => (d.tables.includes(DE_CHARRETTE) ? { ...d, tables: [...d.tables, ...COQUES.map(({ id }) => id as typeof DE_CHARRETTE)] } : d)));
  poserLeDataset('vehicles', (l) => {
    const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, choc: _choc, ...charrette } = l.find((v) => v.id === 'charrette')!;
    const place = (id: Station, nombre: number, bord: 'dedans' | 'dessus' | null = 'dedans') => ({ station: { id }, count: nombre, ...(bord ? { bord: { id: bord } } : {}) });
    const bords = [{ id: 'dedans' as const, places: 5, closed: true as const, trappe: { id: 'trappe' as const } }, { id: 'dessus' as const, places: 2 }];
    const stations = [place('locomotion', 1), place('chaudiere', 1), place('tir', 2), place('trappe', 1, null), place('toit', 2, 'dessus')];
    const hull = { char: { endurance: 80, B: 80 }, bodyShape: 'vehicule' as const, footprint: 2 };
    return [...l,
      { ...charrette, id: 'belier-de-test', label: 'Bélier', tableDeCoque: { id: 'coque-du-belier' as typeof DE_CHARRETTE }, reserve: { id: 'points-de-vapeur' as const }, marche: { avant: 3, arriere: 2, virage: 45 }, choc: 10, bords, stations,
        hull: { ...hull, size: 'enorme' as const, traits: [{ id: 'terreur' as const, value: 1 }] }, defense: { skill: { id: 'conduite-d-attelage' as const }, station: { id: 'locomotion' as const } } },
      { ...charrette, id: 'tortue-de-test', label: 'Tortue', tableDeCoque: { id: 'coque-de-la-tortue' as typeof DE_CHARRETTE }, reserve: { id: RESSORT as 'points-de-vapeur' }, marche: { avant: 4, arriere: 6, virage: 90 }, choc: 4, bords, stations,
        hull: { ...hull, size: 'grande' as const }, defense: { skill: { id: 'chevaucher' as const }, station: { id: 'tir' as const } } },
      { ...charrette, id: 'char-ouvert-de-test', label: 'Char ouvert', bords: [{ id: 'dessus' as const, places: 2 }], stations: [place('toit', 2, 'dessus'), place('conduite', 1, 'dessus')], hull },
    ];
  });
}

export const homme = (id: string, x: number, y: number, station?: Station): SceneEntity => ({
  id, kind: 'personnage', label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}),
  statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 60, 'capacite-de-combat': 40, initiative: 30, endurance: 30, force: 30, agilite: 40, 'capacite-de-tir': 40, dexterite: 40 }, skills: [{ id: 'conduite-d-attelage', value: 50 }, { id: 'chevaucher', value: 50 }] },
});

export interface Mise { type?: string; heros?: (Station | undefined)[]; gens?: SceneEntity[]; allies?: string[]; camp?: 'groupe' | 'ennemis'; plus?: Partial<MapSpec>; reserve?: number; competences?: Combatant['skills']; catalogue?: Catalogue }

/** Le combat sur un banc neuf, l'engin en (5, 10) cap à l'est, à 2 m la case ; `h0`, `h1`… à leur poste, ou à pied au sud ; `gens`,
 *  ennemis sauf `allies`, à bord de l'engin s'ils nomment une station ; `competences`, celles que chaque héros reçoit en plus ; le tour à `h0`. */
export function lancerLEngin({ type = 'belier-de-test', heros = ['locomotion'], gens = [], allies = [], camp = 'groupe', plus = {}, reserve = 6, competences = [], catalogue = catalogueDuBanc(SANS_DEROUTE) }: Mise = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue }), g = banc.getState;
  const party: Combatant[] = heros.map((station, i) => ({ ...heroDuDuel(), id: `h${i}`, label: `H${i}`, station,
    skills: [...heroDuDuel().skills, { id: 'conduite-d-attelage', characteristic: 'agilite', advances: 20 }, { id: 'chevaucher', characteristic: 'agilite', advances: 20 }, ...competences] }));
  banc.setState({ party });
  const char: SceneEntity = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: [...(camp === 'groupe' ? emplacementsDuGroupe(...party.flatMap((h, i) => (h.station ? [i + 1] : []))) : []), ...personnagesDeScene(...gens.filter((x) => 'station' in x).map((x) => x.id))] };
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], metresPerTile: 2, terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [char, homme('adversaire', 36, 22), ...gens],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' }, ...(camp === 'groupe' ? { camp: 'groupe' as const } : {}) }, { entityId: { id: 'adversaire' } }, ...gens.map((x) => ({ entityId: { id: x.id }, ...(allies.includes(x.id) ? { camp: 'groupe' as const } : {}) }))] }],
    ...plus,
  }, g().catalogue));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  const c = corpsDuBanc(banc, 'char'), [jauge] = jaugesTenues(c, g().catalogue);
  if (jauge) c.jauges = { [jauge.id]: { score: reserve } };
  tourDe(banc, 'h0');
  return banc;
}

export const corpsDuBanc = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Une bête attelée à l'engin que pose `lancerLEngin`. */
export const bete = (id: string): SceneEntity => ({ id, kind: 'personnage', label: id, creature: { id: 'cheval-de-trait' }, pos: { x: 5, y: 10 }, station: { id: 'attelage' } });
/** Tous les corps calmes : ni État, ni Peur. */
export function apaiser(banc: Banc): void {
  const { battle, catalogue } = banc.getState();
  for (const c of battle!.combatants) { purgerLesEtats(c, () => true, catalogue); c.psychState = []; }
}
export const tourDe = (banc: Banc, id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
/** `n` points en avant sans virer, montrés puis engagés, les d100 tombant dans l'ordre à `des`. */
export function avancer(banc: Banc, n: number, ...des: number[]): void {
  if (des.length) imposerLesD100(...des);
  for (let i = 0; i < 2; i++) banc.getState().manoeuvrerSurSoi(MENER, Array(n).fill('avant:0').join(','));
}
