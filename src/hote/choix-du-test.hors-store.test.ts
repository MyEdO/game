/**
 * Le Test au choix du joueur, une épreuve par famille : le héros de l'épreuve sait deux des Tests que la règle lui offre ;
 * la fenêtre les offre, le meilleur retenu, et le réglage `voie` fait jeter l'autre. LDB 12 l.195 ; MyEdO/game#6651
 */
import { describe, expect, it } from 'vitest';
import { cleDuTeste, type TestDesigne } from '../engine/skills';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { startCascade } from '../noyau/cascade';
import { avanceEtapeCascade, avanceJusquAuGenre } from '../noyau/cascade.testkit';
import { avecLaPosition } from '../noyau/compagnies';
import { pratiquer, tirerSansEffet } from '../noyau/interlude.testkit';
import type { BatchParticipant, CascadeStep } from '../noyau/pendings/cascade';
import type { WorldMap } from '../noyau/worldMap';
import { ouvrirLaPoursuite } from '../noyau/pursuitFlow';
import { adversaireDeCourse } from '../noyau/pursuit.testkit';
import { buildStageSteps } from '../noyau/travelPostes';
import { freshState, get as enMer, banc as bancDeMer, poserLeBancDeMer, set as poserEnMer } from '../voyageEnMer.testkit';
import { fenetreADessiner } from './gestes';
import { etatInitialDuJeu } from '../noyau/etatInitial';

const JOUEUR = 'joueur';
/** Le héros de l'épreuve, à `savoirs` : chaque Compétence et ses Augmentations. */
const heros = (...savoirs: [skill: string, spec: string | undefined, advances: number][]): Combatant => combattantDeTest({
  id: JOUEUR, label: 'Joueur', camp: 'groupe', skills: savoirs.map(([id, spec, advances]) => ({ id, ...(spec ? { spec } : {}), advances })) as never,
});

/** Une route entre deux lieux du milieu `milieu`. */
const carteDe = (milieu: string): WorldMap => ({
  id: 'carte', label: 'Carte', regions: [{ id: 'pays', label: 'Pays', milieux: [milieu] }],
  places: ['pa', 'pb'].map((id, x) => ({ id, label: id, pos: { x, y: 0 }, region: { id: 'pays' }, services: [] })), routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' }, km: 24, modes: ['pied'] }],
} as never);

/** Le rang, en ville, de l'épreuve de poursuite à deux Compétences. LDB 15 l.117 */
const EPREUVE_DES_GARDES = 4;

interface Famille {
  /** Ouvre la fenêtre où le héros jette son Test. */
  ouvrir: () => Banc;
  /** Ses Tests au choix, le meilleur d'abord. */
  voies: [meilleure: string, autre: string, ...string[]];
  /** Il tient sa rangée d'un jet commun. */
  enBande?: true;
}

const FAMILLES: Record<string, Famille> = {
  'une Activité de voyage': {
    enBande: true, voies: ['metier|cartographe', 'art|dessin'],
    ouvrir: () => {
      const banc = ouvrirLeBanc();
      banc.setState({
        party: [heros(['metier', 'cartographe', 30], ['art', 'dessin', 5])],
        worldMap: carteDe('foret'),
        travelPlan: { routeId: 'r', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, kmDone: 0, interrupted: false, km: 24, etapes: 1, postes: { [JOUEUR]: { activityId: 'etablir-cartes' } }, extendedProgress: 0 } as never,
      });
      const poste = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0).filter((e) => e.kind === 'etapePosteEnBande');
      startCascade(banc.getState, banc.setState, { title: fixtureText('Étape'), purpose: 'test', steps: poste });
      return banc;
    },
  },
  'une Activité d’interlude': {
    voies: ['corps-a-corps', 'projectiles'],
    ouvrir: () => {
      const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [heros(['corps-a-corps', 'base', 30], ['projectiles', 'arc', 5])], ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) } });
      banc.actions.ouvrirLInterlude(3);
      tirerSansEffet(banc.getState);
      pratiquer(banc.getState, JOUEUR, 'entrainement-au-combat');
      return banc;
    },
  },
  'une préparation de bataille': {
    voies: ['charme', 'intimidation', 'commandement'],
    ouvrir: () => {
      const banc = ouvrirLeBanc();
      banc.setState({ party: [heros(['charme', undefined, 30], ['intimidation', undefined, 5])], battle: null, interlude: { semaines: 3, phase: 'activities', perHero: { [JOUEUR]: { left: 3, revenueBrass: 0 } } } as never });
      banc.getState().amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3, situations: [['motivation']] });
      banc.getState().menerLActionDeBataille(JOUEUR, 'rassembler-des-forces');
      return banc;
    },
  },
  'un rôle d’équipage': {
    enBande: true, voies: ['voile|cogue', 'ramer'],
    ouvrir: () => {
      freshState();
      const matelot = heros(['voile', 'cogue', 30], ['ramer', undefined, 5]);
      poserEnMer({ party: [{ ...matelot, shipRole: 'mousse' }, ...enMer().party.slice(1)] });
      enMer().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      avanceJusquAuGenre(enMer, 'equipage-progression');
      return bancDeMer;
    },
  },
  'une épreuve de poursuite': {
    enBande: true, voies: ['commandement', 'intimidation'],
    ouvrir: () => {
      const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'poursuite-epreuves-du-terrain': true }) });
      banc.setState((s) => ({ party: [heros(['commandement', undefined, 30], ['intimidation', undefined, 5])], worldMap: carteDe('ville'), ...avecLaPosition(s, { lieu: lieuDeTest('pa') }) }));
      ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: JOUEUR }], poursuivants: [{ id: 'x' }], fiches: [adversaireDeCourse('x', 'x')], distance: 5, suite: { verbe: 'ouvrirLaRencontre', encounter: 'enc' } });
      avanceJusquAuGenre(banc.getState, 'terrainDePoursuite', () => 40);
      avanceEtapeCascade(banc.getState, () => EPREUVE_DES_GARDES);
      return banc;
    },
  },
};

describe('le Test au choix du joueur', () => {
  poserLeBancDeMer();

  it.each(Object.entries(FAMILLES))('%s : ses Tests offerts, le meilleur retenu, l’autre jeté sur sa demande', (_, { ouvrir, voies, enBande }) => {
    const [meilleure, autre] = voies;
    const banc = ouvrir();
    const flux = enBande ? 'cascadeEnBande' : 'cascade';
    const etape = (): CascadeStep => { const p = garanti(banc.getState().pendingCascade, flux, 'fenêtre du Test'); return p.participants[p.cursor]; };
    const jeteur = (): CascadeStep | BatchParticipant => (enBande ? garanti(etape().participants?.find((r) => r.id === JOUEUR), JOUEUR, 'rangée') : etape());
    const offert = () => fenetreADessiner(banc.getState())?.gestes.find((g) => g.cle === `jetRegler@${flux}#voie`)?.ouvert ?? false;
    const teste = () => cleDuTeste(garanti(jeteur().teste, flux, 'ce que teste le jeteur') as TestDesigne);

    expect(offert()).toBe(true);
    expect(Object.keys(jeteur().voies ?? {}).sort()).toEqual([...voies].sort());
    expect(teste()).toBe(meilleure);
    const cible = garanti(jeteur().target, flux, 'cible');

    banc.getState().jetRegler(flux, 'voie', autre, enBande ? JOUEUR : etape().id);
    expect(teste()).toBe(autre);
    expect(jeteur().target!, 'la cible suit la voie').toBeLessThan(cible);

    const visee = jeteur().target;
    banc.getState().jetLancer(flux, enBande ? JOUEUR : etape().id);
    expect(jeteur().result, 'le dé tombe sur la voie réglée').toMatchObject({ target: visee });
    expect(offert(), 'le dé tombé, la voie ne se règle plus').toBe(false);
  });
});
