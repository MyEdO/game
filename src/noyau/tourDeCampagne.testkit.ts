/**
 * Le banc du tour de campagne (MyEdO/game#5753) : la chaîne de cinq lieux A-B-C-D-E, à 4 km à pied l'un de l'autre, A à D
 * tenus par la guilde, E par personne ; la scène de chaque lieu, à la rencontre du réglage ; le jeu du tour ;
 * les compagnies posées et ralliées par les ops du monde d'un Flow de scène (plan `docs/plans/2026-12-03-tour-de-campagne.md`
 * § 3.2). Factions de fixture : `factionsDeTest.testkit.ts`. La partie s'ouvre chez l'hôte (`ouvrirLeLancement`), que le
 * noyau n'importe pas : chaque suite la lance sur `ENTREES`, `JEU` et les scènes de `sceneDu`.
 */
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { buildScene } from './mapSpec';
import { engage } from './creation/engagement.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../engine/ops';
import type { WorldMap } from './worldMap';
import type { Scene } from './monde/scene';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { ReglageDuTour } from './tourDeCampagne';
import type { Partie } from './partie';

export const [A, B, C, D, E] = ['a', 'b', 'c', 'd', 'e'].map((id) => lieuDeTest(`tour-${id}`));
export const LIEUX = [A, B, C, D, E];
export const REGLAGE = { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' } satisfies ReglageDuTour;
/** Le combat de chaque route des cartes du tour : la scène de route, à la rencontre du réglage. MyEdO/game#6082 */
export const COMBAT_DE_ROUTE = { scene: { id: 'scene-route' }, encounter: 'rencontre' };
export const ENTREES = { graine: 5753, regles: {}, cadence: 'auto', desFixes: false } as const;
/** Le profil des conquérants : la période passe la partie, le pilote ne recrute pas pendant les tours. */
export const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: 10_000_000, recompense: { bareme: 'seance/bonne' }, ordres: { buts: { conquerir: 1 }, portee: 10 },
};
/** Les conquérants qui marchent à 8 h de route par jour (plan § 3.17). */
export const MARCHEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { conquerir: 1 }, portee: 10, heuresParJour: 8 } };
/** Les conquérants à deux recrues, un soldat puis un chasseur. */
export const RECRUTEURS: ProfilDeCompagnie = { ...CONQUERANTS, effectif: 2, recrues: [CONQUERANTS.recrues[0], { ...CONQUERANTS.recrues[0], carriere: 'chasseur' }] };
/** Le jeu du tour sous le réglage `reglageDuTour`, ses profils les conquérants, les marcheurs et les recruteurs. */
export const jeu = (reglageDuTour: ReglageDuTour | null) => ({
  tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: { conquerants: CONQUERANTS, marcheurs: MARCHEURS, recruteurs: RECRUTEURS }, reglageDuTour, composition: { regles: {} },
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

/** Joue les ops du monde `ops` par un Flow de la scène courante. */
export const jouerLesOps = (o: { partie: Partie }, ...ops: GameOp[]) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops } } });

/** Crée la compagnie `label` (pilotée sous les conquérants si `pilotee`), y recrute `membre`, la pose à `lieu` et la
 *  rallie à `faction`. */
export const poser = (o: { partie: Partie }, label: string, membre: string, lieu: string, faction: string | null, pilotee = true): string =>
  poserSous(o, label, [membre], lieu, faction, pilotee ? 'conquerants' : undefined);

/** Crée la compagnie `label` (pilotée sous le profil `profil`, s'il est donné), y recrute `membres`, tirés sous `sous`
 *  (`engage`), la pose à `lieu` et la rallie à `faction`. */
export function poserSous(o: { partie: Partie }, label: string, membres: readonly string[], lieu: string, faction: string | null, profil: string | undefined, sous?: Catalogue): string {
  o.partie.etat().creerLaCompagnie(label, profil);
  const { compagnies } = o.partie.etat();
  const id = compagnies[compagnies.length - 1].id;
  for (const membre of membres) o.partie.etat().recruterLeHeros(engage(membre, undefined, sous), id);
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as GameOp, { op: 'changerDeFaction', compagnie: { id }, faction: faction && { id: faction } } as GameOp);
  return id;
}
