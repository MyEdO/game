/** Une mine jouée dans le monde d'un projet par les gestes du jeu : le filon prospecté, le personnel et l'équipement pris à
 *  ses offres, ses semaines, son interlude et son Événement, dés posés. Salzenmund 65 l.35-151 ; MyEdO/game#7472 */
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import type { Catalogue } from '../data/schemas/_catalogue.generated';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, jetSansEffet } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import type { CleDEtablissement } from './designations';
import { clore, confirmerLeTestDuFlow, pratiquer } from './interlude.testkit';
import { refusDePrendreLOffre } from './lieuFlow';
import { pursuitOf } from './pursuitFlow';
import type { WorldMap } from './worldMap';

const MINEUR = 'mineur';
const MINE = 'mine' as CleDEtablissement;
export const CO = 240;

/** Les dés posés : l'Événement de la mine, le DR des Tests que le héros jette seul, son d100 à chaque manche d'une
 *  poursuite, tout autre dé. */
export interface DesDeLaMine { evenement?: number; dr?: number; poursuite?: number; de?: number }

/** Les `paires` réunies par clé, leurs nombres additionnés. */
const comptes = (paires: readonly (readonly [string, number])[]): Record<string, number> =>
  paires.reduce<Record<string, number>>((tout, [cle, n]) => ({ ...tout, [cle]: (tout[cle] ?? 0) + n }), {});

/** La partie d'un héros à `lieu` dans le monde `worldMap`, sa Perception assez haute pour un filon sûr, le MJ à la table. */
export function mineDuMonde(worldMap: WorldMap | undefined, catalogue: Catalogue, lieu: string) {
  const heros = withBourseMoney(combattantDeTest({ id: MINEUR, label: MINEUR, camp: 'groupe', characteristics: { initiative: 95 } as never }), fromBrass(400 * CO), idsDeTest);
  const banc: Banc = ouvrirLeBanc({ catalogue, graine: 3, desFixes: true, etat: { gameTime: 0, lastUpkeepDay: 0, party: [heros] } });
  banc.setState((s) => ({ worldMap: worldMap ?? null, ...avecLaPosition(s, { lieu: lieu as never }) }));
  mettreLeMJ(banc);
  const service = () => banc.getState().worldMap!.places.find((p) => p.id === lieu)!.services?.find((x) => x.id === MINE);
  /** Joue les étapes ouvertes, l'Événement de la mine sur `evenement`, tout Test seul au DR `dr`, tout autre dé, sévérité d'une
   *  Blessure critique comprise, sur `de` ;
   *  rend les adversaires de la poursuite traversée. */
  const drainer = ({ evenement = 1, de = 1, poursuite = 1, dr }: DesDeLaMine = {}): readonly string[] => {
    let adversaires: readonly string[] = [];
    for (let p = banc.getState().pendingCascade; p; p = banc.getState().pendingCascade) {
      adversaires = pursuitOf(banc.getState())?.fiches?.map(nomDe) ?? adversaires;
      if (dr !== undefined && p.participants[p.cursor]?.kind === 'testDeScene') confirmerLeTestDuFlow(banc, dr >= 0, dr);
      else avanceEtapeCascade(banc.getState, (e) => (e.table && !e.table.result && !e.critSeverity ? (e.table.tableId === 'evenements-de-la-mine' ? evenement : jetSansEffet(e.table.tableId)) : e.kind === 'mouvementDePoursuite' ? poursuite : de));
    }
    return adversaires;
  };
  const interlude = (des?: DesDeLaMine, semaines = 1): void => {
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(semaines);
    drainer(des);
    if (banc.getState().interlude?.phase === 'achats') banc.actions.fenetreValider('interlude');
  };
  return {
    service, interlude,
    clore: () => { clore(banc); },
    etat: banc.getState,
    /** Le MJ quitte la table (`mettreLeMJ`). */
    sansMJ: () => { mettreLeMJ(banc, false); },
    bourse: () => toBrass(bourseOf(banc.getState().party[0])),
    marques: () => comptes((service()?.marques ?? []).map((m) => [m.id, m.compte ?? 1])),
    /** Les gens de la mine, comptés par Conscience professionnelle. */
    consciences: () => comptes((service()?.marques ?? []).flatMap((m) => (m.conscience === undefined ? [] : [[m.conscience.replace('conscience-', ''), m.compte ?? 1]]))),
    /** La bourse du héros tombe à `sous` sous de cuivre. */
    ruiner(sous: number) { banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, fromBrass(sous), idsDeTest)) })); },
    /** Les semaines passées, l'entretien joué. */
    semaines(n: number) {
      for (let i = 0; i < n; i++) {
        banc.getState().avancerLeTemps(joursParSemaine() * MINUTES_PER_DAY);
        drainer();
      }
    },
    /** Ouvre un interlude de `semaines`, y prospecte au DR `dr`, tout choix accepté, puis le clôt ; rend les Blessures que la
     *  prospection a coûtées, les Activités qu'elle a prises et ses poursuivants ; `poursuite` : le d100 du héros à chaque manche de sa fuite. */
    prospecter(dr = 6, de = 1, semaines = 1, poursuite?: number): { blessures: number; activites: number; poursuivants: readonly string[] } {
      interlude(undefined, semaines);
      const reste = () => banc.getState().interlude!.perHero[MINEUR].left;
      const budget = reste();
      const avant = banc.getState().party[0].wounds.current;
      pratiquer(banc.getState, MINEUR, 'prospecter');
      const poursuivants = drainer({ dr, de, poursuite });
      const rendu = { poursuivants, blessures: avant - banc.getState().party[0].wounds.current, activites: budget - reste() };
      clore(banc);
      return rendu;
    },
    refus: (offre: string) => refusDePrendreLOffre(banc.getState(), MINE, offre as never),
    prendre(...offres: string[]) {
      for (const offre of offres) this.prendreAux({}, offre);
    },
    /** Prend l'offre `offre`, ses dés posés à `des`. */
    prendreAux(des: DesDeLaMine, offre: string) {
      banc.getState().prendreLOffre(MINE, offre as never);
      drainer(des);
    },
    /** Pose une mine de rang 4 du héros, ses marques, un Événement dû. */
    poser(marques: Partial<Record<string, number>>) {
      const mine = { id: MINE, kind: { id: 'mine' }, niveau: 4, tiragesDus: 1, marques: Object.entries(marques).map(([id, compte]) => ({ id, ...(compte && compte > 1 ? { compte } : {}) })) };
      banc.setState((s) => ({
        worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id !== lieu ? p : { ...p, services: [...(p.services ?? []).filter((x) => x.id !== MINE), mine] })) },
        tenants: { ...s.tenants, [cleDuNoeud({ lieu: lieu as never, etablissement: MINE as never })]: { heros: { id: MINEUR } } },
      }) as never);
    },
  };
}
