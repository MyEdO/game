/**
 * Le banc du tour de campagne (MyEdO/game#5753) : la chaîne de cinq lieux A-B-C-D-E, à 4 km à pied l'un de l'autre, A à D
 * tenus par la guilde, E par personne ; la scène de chaque lieu, à la rencontre du réglage ; le jeu du tour ;
 * les compagnies posées et ralliées par les ops du monde d'un Flow de scène (plan `docs/plans/2026-12-03-tour-de-campagne.md`
 * § 3.2). Factions de fixture : `factionsDeTest.testkit.ts`. La partie s'ouvre chez l'hôte (`ouvrirLeLancement`), que le
 * noyau n'importe pas : chaque suite la lance sur `ENTREES`, `JEU` et les scènes de `sceneDu`.
 */
import { refusDeRecruter } from './compositionDuGroupe';
import massBattle from '../data/mass-battle.json';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { buildScene } from './mapSpec';
import { engage } from './creation/engagement.testkit';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { FaitDuTour } from '../engine/journal';
import type { WorldMap } from './worldMap';
import type { Scene } from './monde/scene';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { OrdreDeCampagne, ReglageDuTour } from './tourDeCampagne/etat';
import type { Partie } from './partie';

export const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map((id) => lieuDeTest(`tour-${id}`));
export const LIEUX = [A, B, C, D, E];
export const REGLAGE = { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' } satisfies ReglageDuTour;
/** Le combat de chaque route des cartes du tour : la scène de route, à la rencontre du réglage. MyEdO/game#6082 */
export const COMBAT_DE_ROUTE = { scene: { id: 'scene-route' }, encounter: 'rencontre' };
/** Règles maison du banc : la Conscience professionnelle éteinte, chaque recrue posée y reste. MyEdO/game#7472 */
export const REGLES: Composition['regles'] = { 'conscience-professionnelle': false };
export const ENTREES = { graine: 5753, regles: REGLES, cadence: 'auto', desFixes: false } as const;
/** Le profil des conquérants : la période passe la partie, le pilote ne recrute pas pendant les tours. */
export const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: 10_000_000, recompense: { bareme: 'seance/bonne' }, ordres: { buts: { conquerir: 1 }, portee: 10 },
};
/** Une compagnie qui garde son lieu : un profil sans ordres. */
export const GARDIENS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: undefined };
/** Les conquérants qui marchent à 8 h de route par jour (plan § 3.17). */
export const MARCHEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { conquerir: 1 }, portee: 10, heuresParJour: 8 } };
/** Les conquérants à deux recrues, un soldat puis un chasseur. */
export const RECRUTEURS: ProfilDeCompagnie = { ...CONQUERANTS, effectif: 2, recrues: [CONQUERANTS.recrues[0], { ...CONQUERANTS.recrues[0], carriere: 'chasseur' }] };
const SOURCE_DE_LA_BATAILLE = { book: 'archives-de-l-empire-2', page: 82 };
/** Les aléas d'une bataille de fixture : dix rangées d'un dé de 10, à la prose de la première rangée du livre. */
export const ALEAS_DE_FIXTURE = {
  die: { n: 1, sides: 10 },
  entries: Array.from({ length: 10 }, (_, i) => ({ id: `alea-${i + 1}`, min: i + 1, max: i + 1, label: `Aléa ${i + 1}`, descRef: massBattle.hazards.entries[0].descRef, source: SOURCE_DE_LA_BATAILLE })),
};
/** La table des Puissances de bataille d'une fixture, posée par la bibliothèque de l'hôte : la force égale 50 contre 50,
 *  et l'écrasante 160 contre 30, qui décide l'issue (l.47) d'une rencontre résumée. ADE II 27 l.14-20 */
export const BATAILLE_DE_FIXTURE = {
  id: 'mass-battle', type: 'mass-battle', label: 'Puissances de fixture',
  puissanceDeBase: 50, provenanceDeLaBase: { source: SOURCE_DE_LA_BATAILLE },
  powerEstimate: [
    { id: 'egale', label: 'Égale', allie: 50, ennemi: 50, seuil: 100, example: '', source: SOURCE_DE_LA_BATAILLE },
    { id: 'ecrasante', label: 'Écrasante', allie: 160, ennemi: 30, seuil: 200, example: '', source: SOURCE_DE_LA_BATAILLE },
  ],
  mightModifiers: [], warMachines: [], structures: [], travaux: [],
  hazards: ALEAS_DE_FIXTURE,
};
/** Le jeu du tour sous le réglage `reglageDuTour`, ses profils les conquérants, les marcheurs et les recruteurs. */
export const jeu = (reglageDuTour: ReglageDuTour | null) => ({
  tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: { conquerants: CONQUERANTS, marcheurs: MARCHEURS, recruteurs: RECRUTEURS, gardiens: GARDIENS }, reglageDuTour, composition: { regles: {} },
});
export const JEU = jeu(REGLAGE);
/** Le jeu dont le tour dure un jour (plan § 3.17, « La fatigue tombe à la fin de la marche »). */
export const JEU_D_UN_JOUR = jeu({ ...REGLAGE, duree: MINUTES_PER_DAY });

/** La scène du lieu `lieu` : la rencontre du réglage, son adversaire ancré au point d'entrée `adverse`, si `rencontre` ;
 *  ses déclencheurs `triggers`. */
export const sceneDu = (lieu: string, rencontre = true, triggers: Parameters<typeof buildScene>[0]['triggers'] = []): Scene => buildScene({
  id: `scene-${lieu}`, label: lieu, size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
  encounters: rencontre ? [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }] : [], triggers,
});

/** La chaîne A-B-C-D-E, 4 km à pied d'un lieu au suivant ; A à D tenus par la guilde, E par personne. */
export const carte = (): WorldMap => ({
  id: 'carte-du-tour', label: 'Carte du tour',
  places: LIEUX.map((id, i) => ({ id, label: `Lieu ${i}`, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === E ? {} : { tenant: { faction: { id: GUILDE } } }) })),
  routes: LIEUX.slice(1).map((id, i) => ({ id: `route-${i}`, a: { id: LIEUX[i] }, b: { id }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE })),
});

/** La carte `c`, ses lieux et routes d'ids `ids` (tous sans) dans une cité dont le seul milieu est la ville (`enVille`).
 *  MyEdO/game#7191 */
const CITE = regionDeTest('cite-de-fixture');
export const enVilleSur = (c: WorldMap, ids?: readonly string[]): WorldMap => {
  const dedans = <N extends { id: string }>(n: N): N => (ids === undefined || ids.includes(n.id) ? { ...n, region: { id: CITE } } : n);
  return { ...c, regions: [{ id: CITE, label: 'Cité', milieux: ['ville' as never], provenanceDesMilieux: { maison: 'cité de la fixture' } }], places: c.places.map(dedans), routes: c.routes.map(dedans) };
};

/** Les faits du tour au journal de la partie. */
export const faitsDuTour = (o: { partie: Partie }): FaitDuTour[] => o.partie.etat().journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
/** Le siège de l'hôte (`net.mySeat`) donne l'ordre `ordre` à la compagnie `id`. */
export const ordonnerAuSiege = (o: { partie: Partie }, id: string, ordre: OrdreDeCampagne) =>
  o.partie.envoyer({ type: 'ordonner', args: [id, ordre], siege: o.partie.etat().net.mySeat } as never);
/** Joue les ops du monde `ops` par un Flow de la scène courante. */
export const jouerLesOps = (o: { partie: Partie }, ...ops: GameOp[]) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops } } });

/** Crée la compagnie `label` (pilotée sous les conquérants si `pilotee`), y recrute `membre`, la pose à `lieu` et la
 *  rallie à `faction`. */
export const poser = (o: { partie: Partie }, label: string, membre: string, lieu: string, faction: string | null, pilotee = true): string =>
  poserSous(o, label, [membre], lieu, faction, pilotee ? 'conquerants' : undefined);

/** Crée la compagnie `label` (pilotée sous le profil `profil`, s'il est donné), y recrute `membres`, tirés sous `sous`
 *  (`engage`), la pose à `lieu` et la rallie à `faction` ; lève si l'un d'eux se refuse (`refusDeRecruter`). */
export function poserSous(o: { partie: Partie }, label: string, membres: readonly string[], lieu: string, faction: string | null, profil: string | undefined, sous?: Catalogue): string {
  o.partie.etat().creerLaCompagnie(label, profil);
  const { compagnies } = o.partie.etat();
  const id = compagnies[compagnies.length - 1].id;
  for (const membre of membres) {
    const recrue = engage(membre, undefined, sous);
    const refus = refusDeRecruter(o.partie.etat(), recrue, id);
    if (refus) throw new Error(`poserSous : « ${label} » n’engage pas « ${membre} » — ${JSON.stringify(refus)}`);
    o.partie.etat().recruterLeHeros(recrue, id);
  }
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as GameOp, { op: 'changerDeFaction', compagnie: { id }, faction: faction && { id: faction } } as GameOp);
  return id;
}
