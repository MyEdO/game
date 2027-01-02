/**
 * LES MALADIES D'UNE RÉGION (`Region.maladiesALArrivee`, MyEdO/game#7441) : la compagnie qui arrive en Lustrie passe le Test du
 * Brouillard des pensées, son départ lève l'accoutumance, et la maladie portée hors de la région finit sans Test. Lustria 79 l.111, l.126
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { engage } from './creation/engagement.testkit';
import { avecLaPosition, placeDuHeros, reserveDuHeros } from './compagnies';
import { jouerLeDeplacement, arriverAuLieu, quitterLeLieu } from './lieuFlow';
import { lireSave, snapshotSave } from './persistance/save';
import { carteEcrite } from './worldMap';
import type { IdDeCompagnie } from './designations';
import { MINUTES_PER_DAY } from '../engine/clock';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { IdDeLieu } from '../lib/idDeLieu';
import { garanti } from '../lib/garanti';
import { MALADIES_DE_TEST, idDeMaladie } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const BROUILLARD = idDeMaladie('brume-de-test');
const PORT = lieuDeTest('port');
const AUTRE_PORT = lieuDeTest('autre-port');
const COLONIE = lieuDeTest('colonie');
const SKEGGI = lieuDeTest('skeggi');
const RATE = 96;
const REUSSI = 1;

const lieu = (id: string, region?: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id: `scene-${id}` }, services: [], ...(region ? { region: { id: region } } : {}) });
const CARTE = carteEcrite({
  id: 'carte-de-test', label: 'Carte', routes: [],
  regions: [
    { id: 'lustrie', label: 'Lustrie', maladiesALArrivee: [BROUILLARD], provenanceDesMaladiesALArrivee: { source: { book: 'lustria', page: 187 } } },
    { id: 'cote', label: 'Côte', parent: { id: 'lustrie' } },
  ],
  places: [lieu('port'), lieu('autre-port'), lieu('colonie', 'cote'), lieu('skeggi', 'lustrie')],
});

/** Une partie au jour 0 déjà entretenu, le groupe `ids` au lieu `depart` de la carte. */
function partie(depart: IdDeLieu, ...ids: string[]) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 6, gameTime: 0, lastUpkeepDay: 0, worldMap: CARTE } });
  const { candidats } = deuxCompagnies(banc.getState);
  for (const id of ids) banc.getState().recruterLeHeros(engage(id));
  deplacer(banc, depart);
  return { banc, candidats };
}
const deplacer = (banc: Banc, vers: IdDeLieu, compagnie?: IdDeCompagnie) =>
  jouerLeDeplacement(banc.getState, banc.setState, { op: 'deplacerCompagnie', vers: { lieu: { id: vers } }, ...(compagnie ? { compagnie: { id: compagnie } } : {}) });

/** Joue `corps` et tout ce qu'il ouvre, chaque d100 à `d100` ; rend qui a tiré l'épreuve. */
function aux(banc: Banc, d100: number, corps: () => void): string[] {
  const eprouves: string[] = [];
  lesDesA(5, d100, () => {
    corps();
    for (const e of draineEtapes(banc.getState)) if (JSON.stringify(e).includes(BROUILLARD)) eprouves.push(...(e.actorId ? [e.actorId] : []));
  });
  return [...new Set(eprouves)];
}
/** Le groupe quitte son lieu pour la route, puis arrive en `vers` (`quitterLeLieu`, `arriverAuLieu`, le trajet du voyage). */
const voyager = (banc: Banc, vers: IdDeLieu) => {
  banc.setState(quitterLeLieu(banc.getState()));
  arriverAuLieu(banc.getState, banc.setState, garanti(CARTE.places.find((p) => p.id === vers), vers, 'lieu'));
};
const unJour = (banc: Banc, n = 1) => banc.getState().avancerLeTemps(n * MINUTES_PER_DAY);
const heros = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros').heros;
const malade = (banc: Banc, id: string) => !!heros(banc, id).diseases?.some((d) => d.id === BROUILLARD);
const accoutume = (banc: Banc, id: string) => !!heros(banc, id).maladiesSurvecues?.some((m) => m === BROUILLARD);

describe('l’arrivée dans une région à maladies', () => {
  it('éprouve chaque membre du groupe parti le premier jour d’un port sans région', () => {
    const { banc } = partie(PORT, 'a', 'b');
    expect(aux(banc, RATE, () => voyager(banc, COLONIE))).toEqual(['a', 'b']);
    expect([malade(banc, 'a'), malade(banc, 'b')]).toEqual([true, true]);
  });

  it('réussie, elle accoutume : plus d’épreuve d’un lieu à l’autre ni au fil des jours', () => {
    const { banc } = partie(PORT, 'a');
    expect(aux(banc, REUSSI, () => voyager(banc, COLONIE))).toEqual(['a']);
    expect([malade(banc, 'a'), accoutume(banc, 'a')]).toEqual([false, true]);
    expect(aux(banc, RATE, () => voyager(banc, SKEGGI))).toEqual([]);
    expect(aux(banc, RATE, () => unJour(banc, 2))).toEqual([]);
    expect(malade(banc, 'a')).toBe(false);
  });

  it('le départ lève l’accoutumance : le retour rouvre l’épreuve', () => {
    const { banc } = partie(PORT, 'a');
    aux(banc, REUSSI, () => voyager(banc, COLONIE));
    expect(aux(banc, RATE, () => voyager(banc, AUTRE_PORT))).toEqual([]);
    expect(accoutume(banc, 'a')).toBe(false);
    expect(aux(banc, RATE, () => voyager(banc, COLONIE))).toEqual(['a']);
    expect(malade(banc, 'a')).toBe(true);
  });

  it('le passage du jour y suffit, quand un autre geste a écrit la position', () => {
    const { banc } = partie(PORT, 'a');
    banc.setState(avecLaPosition(banc.getState(), { lieu: COLONIE }));
    expect(aux(banc, RATE, () => unJour(banc))).toEqual(['a']);
  });

  it('s’ouvre dès qu’une op y pose le groupe, qui peut en repartir le jour même', () => {
    const { banc } = partie(PORT, 'a');
    expect(aux(banc, RATE, () => deplacer(banc, COLONIE))).toEqual(['a']);
    expect(aux(banc, RATE, () => voyager(banc, SKEGGI))).toEqual([]);
  });

  it('n’éprouve ni le groupe qui commence en Lustrie ni la recrue qui le rejoint sur place', () => {
    const { banc } = partie(COLONIE, 'a');
    expect(aux(banc, RATE, () => unJour(banc))).toEqual([]);
    banc.getState().recruterLeHeros(engage('r'));
    expect(aux(banc, RATE, () => { unJour(banc); voyager(banc, SKEGGI); })).toEqual([]);
    expect([malade(banc, 'a'), malade(banc, 'r')]).toEqual([false, false]);
  });

  it('laisse le réserviste logé ailleurs, et éprouve celui qui se tient avec sa compagnie', () => {
    const { banc } = partie(PORT, 'a');
    for (const id of ['loge', 'present']) {
      banc.getState().recruterLeHeros(engage(id));
      draineEtapes(banc.getState);
      banc.getState().mettreEnReserve(id);
    }
    banc.getState().installerLeMembre('loge', { lieu: PORT });
    expect(reserveDuHeros(banc.getState(), 'loge')?.membre.lieu?.noeud).toEqual({ lieu: PORT });
    expect(reserveDuHeros(banc.getState(), 'present')?.membre.lieu).toBeNull();
    aux(banc, RATE, () => voyager(banc, COLONIE));
    expect([malade(banc, 'loge'), malade(banc, 'present'), malade(banc, 'a')]).toEqual([false, true, true]);
  });

  it('éprouve au passage du jour une compagnie que le groupe ne joue pas', () => {
    const { banc, candidats } = partie(PORT, 'a');
    banc.getState().recruterLeHeros(engage('r'), candidats);
    deplacer(banc, PORT, candidats);
    banc.setState(avecLaPosition(banc.getState(), { lieu: COLONIE }, candidats));
    aux(banc, RATE, () => unJour(banc));
    expect([malade(banc, 'r'), malade(banc, 'a')]).toEqual([true, false]);
  });
});

it('la sauvegarde rend la région vue par chaque compagnie, et refuse celle d’une maladie inconnue', () => {
  const { banc } = partie(PORT, 'a');
  aux(banc, REUSSI, () => voyager(banc, COLONIE));
  const save = snapshotSave(banc.getState(), '2026-12-25T00:00:00.000Z');
  const avec = (maladies: string[]) => lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((c) => (c.maladiesDeLaRegion ? { ...c, maladiesDeLaRegion: maladies } : c)) } }), null);
  expect(save.data.compagnies!.map((c) => c.maladiesDeLaRegion)).toContainEqual([BROUILLARD]);
  expect(avec([BROUILLARD])).toEqual(JSON.parse(JSON.stringify(save)));
  expect(avec(['maladie-inconnue'])).toBe('sceneInvalide');
});

describe('la fin du Brouillard des pensées', () => {
  /** `a`, malade en Lustrie, passe la fin de la Durée au lieu `ou` ; rend s'il y passe un Test. */
  const finir = (ou: IdDeLieu) => {
    const { banc } = partie(PORT, 'a');
    aux(banc, RATE, () => voyager(banc, COLONIE));
    expect(malade(banc, 'a')).toBe(true);
    if (ou !== COLONIE) aux(banc, RATE, () => voyager(banc, ou));
    const testes = aux(banc, REUSSI, () => unJour(banc, 10));
    return { teste: testes.includes('a'), malade: malade(banc, 'a'), accoutume: accoutume(banc, 'a') };
  };

  it('se dit au bilan du jour où elle vient, l’entretien même l’ayant fait venir', () => {
    const { banc } = partie(PORT, 'a');
    aux(banc, RATE, () => voyager(banc, COLONIE));
    aux(banc, RATE, () => voyager(banc, AUTRE_PORT));
    aux(banc, RATE, () => banc.getState().avancerLeTemps(8 * 60));
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, diseases: h.diseases!.map((d) => ({ ...d, minutesLeft: 20 * 60 })) })) });
    unJour(banc);
    expect(malade(banc, 'a')).toBe(false);
    expect(JSON.stringify(draineEtapes(banc.getState))).toContain('"issue":"guerie"');
  });

  it('se joue par son Test en Lustrie, et accoutume', () => {
    expect(finir(COLONIE)).toEqual({ teste: true, malade: false, accoutume: true });
  });

  it('vient sans Test ni accoutumance hors de Lustrie', () => {
    expect(finir(AUTRE_PORT)).toEqual({ teste: false, malade: false, accoutume: false });
  });
});
