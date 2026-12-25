/**
 * LA MÉMOIRE DES GESTES (MyEdO/game#7765) : ce qu'un hôte retient des parties qu'il ouvre, pour les refaire ailleurs dans
 * le même état. Chaque partie retenue garde un départ (`snapshotSave`) et la suite de ses appels, chacun avec l'empreinte
 * de la partie à sa sortie ou l'erreur qu'il a levée. `refaireLaPartie` (`signalement.ts`) les rejoue depuis ce départ.
 */
import { snapshotSave, type EtatDeJeu, type Jeton, type Partie, type ResultatDeLAppel, type SaveGame } from '../noyau/index';
import type { EntreesDeLEntete } from './partie';

/** Les verbes d'une partie que la mémoire retient : ceux qui l'écrivent, hors ceux qui posent un départ neuf. */
const GESTES = [
  'reprojeterLEquipement', 'tirerUnBrouillon', 'leverLeBrouillon', 'leverLeTirage', 'reprendreLaCadence', 'envoyer', 'lancer', 'entrer',
  'poserLeGroupe', 'jouerLeFlowDeScene', 'installerLeReserviste', 'transfererLeReservisteSurPlace', 'renvoyerLesHeros', 'remettreLesDotations',
  'rendreLaRencontre', 'reprendre', 'relever',
] as const satisfies readonly (keyof Partie)[];
/** Les verbes qui remplacent l'état ou le catalogue de la partie : le départ suivant se prend après eux. */
const DEPARTS_NEUFS = ['recevoir', 'recomposer'] as const satisfies readonly (keyof Partie)[];

/** Un appel retenu : son verbe, ses arguments en JSON (le jeton de `reprendre` par son rang d'arrivée dans la partie),
 *  le nombre d'ids que l'hôte a forgés lui-même avant lui (`forgerUnId`), l'empreinte de la partie à sa sortie, le
 *  message de l'erreur qu'il a levée, et sa durée. */
export interface AppelRetenu {
  geste: (typeof GESTES)[number];
  args: unknown[];
  forges?: number;
  empreinte: string;
  erreur?: string;
  ms: number;
}

/** Une page de mémoire : son départ, le rang du premier jeton programmé après lui, et les appels joués depuis. */
interface Page {
  depart: SaveGame;
  premierJeton: number;
  appels: AppelRetenu[];
}

/** Une partie retenue : une page, le pilotage et le réseau sous lesquels son départ se rouvre, et l'état où ses appels
 *  l'ont menée. */
export interface PartieRetenue extends Page {
  pilotage: Pick<EntreesDeLEntete, 'cadence' | 'desFixes'>;
  net: EtatDeJeu['net'];
  arrivee: SaveGame;
}

/** Le nombre d'appels d'une page : la partie en garde la page courante et la précédente. */
export const APPELS_PAR_PAGE = 40;
/** Le nombre de pages où un jeton programmé, qu'aucune sauvegarde ne porte, retarde le départ suivant. */
const PAGES_AU_PLUS = 5;
/** Le nombre de parties retenues, les dernières jouées : le monde, la rencontre ou la visite qu'il a ouverte. */
const PARTIES_AU_PLUS = 3;

/** Les parties retenues, dans l'ordre où elles ont été jouées, chacune par sa lecture ; `null` : l'hôte ne
 *  retient rien. */
let memoire: Set<() => PartieRetenue> | null = null;

/** Ouvre la mémoire de l'hôte : toute partie ouverte ensuite y est retenue. */
export const retenirLesGestes = (): void => { memoire ??= new Set(); };

/** Les parties retenues, dans l'ordre où elles ont été jouées. */
export const partiesRetenues = (): PartieRetenue[] => [...(memoire ?? [])].map((lire) => lire());

const enJson = (args: readonly unknown[]): unknown[] => JSON.parse(JSON.stringify(args)) as unknown[];
export const messageDe = (erreur: unknown): string => (erreur instanceof Error ? erreur.message : String(erreur));

/** Ce qui distingue deux sorties d'un même appel : le temps, les ids forgés, le journal, le combat et l'étape en cours. */
export const empreinteDe = (partie: Partie): string => {
  const s = partie.etat();
  return [s.gameTime, s.prochainId, s.lignesAuJournal, s.combatsOuverts, s.battle?.log.length ?? '-', s.pendingCascade?.cursor ?? '-'].join('/');
};

/** Les jetons qu'une suite d'appels programme, chacun à son rang d'arrivée. */
export const jetonsProgrammes = (resultat: unknown): Jeton[] =>
  ((resultat as Partial<ResultatDeLAppel> | undefined)?.evenements ?? []).flatMap((e) => (e.type === 'programme' ? [e.jeton] : []));

/** La partie `partie` sous la mémoire de l'hôte, ouverte à la cadence `cadence`, dés fixés ou non ; telle quelle quand l'hôte ne retient
 *  rien. */
export function retenir(partie: Partie, { cadence, desFixes }: PartieRetenue['pilotage']): Partie {
  if (!memoire) return partie;
  const retenues = memoire;
  const rangs = new Map<unknown, number>();
  let programmes = 0;
  let prochainId = 0;
  let precedente: Page | null = null;
  let courante: Page | null = null;
  const etatEnSave = (): SaveGame => snapshotSave(partie.etat(), new Date().toISOString());
  /** La page de l'appel suivant, ouverte sur l'état présent quand il en faut une neuve. */
  const page = (): Page => {
    const pleine = courante && courante.appels.length >= APPELS_PAR_PAGE && (!rangs.size || courante.appels.length >= APPELS_PAR_PAGE * PAGES_AU_PLUS);
    if (courante && !pleine) return courante;
    precedente = courante;
    prochainId = partie.etat().prochainId;
    return (courante = { depart: etatEnSave(), premierJeton: programmes, appels: [] });
  };
  const lire = (): PartieRetenue => {
    const derniere = page();
    const { depart, premierJeton, appels } = precedente ?? derniere;
    return { depart, premierJeton, appels: precedente ? [...appels, ...derniere.appels] : [...appels], pilotage: { cadence, desFixes }, net: enJson([partie.etat().net])[0] as EtatDeJeu['net'], arrivee: etatEnSave() };
  };
  const jouer = (geste: AppelRetenu['geste']) => (...args: unknown[]): unknown => {
    retenues.delete(lire);
    retenues.add(lire);
    for (const ancienne of [...retenues].slice(0, -PARTIES_AU_PLUS)) retenues.delete(ancienne);
    const { appels } = page();
    const appel: AppelRetenu = { geste, args: geste === 'reprendre' ? [rangs.get(args[0]) ?? -1] : enJson(args), empreinte: '', ms: 0 };
    const forges = partie.etat().prochainId - prochainId;
    if (forges) appel.forges = forges;
    if (geste === 'reprendre') rangs.delete(args[0]);
    appels.push(appel);
    const debut = performance.now();
    try {
      const resultat = (partie[geste] as (...a: unknown[]) => unknown)(...args);
      for (const jeton of jetonsProgrammes(resultat)) rangs.set(jeton, programmes++);
      return resultat;
    } catch (erreur) {
      appel.erreur = messageDe(erreur);
      throw erreur;
    } finally {
      appel.ms = Math.round(performance.now() - debut);
      appel.empreinte = empreinteDe(partie);
      prochainId = partie.etat().prochainId;
    }
  };
  const repartir = (geste: (typeof DEPARTS_NEUFS)[number]) => (...args: unknown[]): unknown => {
    precedente = courante = null;
    return (partie[geste] as (...a: unknown[]) => unknown)(...args);
  };
  return {
    ...partie,
    ...Object.fromEntries([...GESTES.map((geste) => [geste, jouer(geste)]), ...DEPARTS_NEUFS.map((geste) => [geste, repartir(geste)])]),
    fermer: () => {
      retenues.delete(lire);
      partie.fermer();
    },
  };
}
