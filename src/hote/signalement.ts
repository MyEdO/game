/**
 * LE SIGNALEMENT D'UN PROBLÈME (MyEdO/game#7765) : le fichier qu'un joueur rend de sa partie, son message, l'image de son
 * écran, les parties que sa page retient (`memoireDesGestes.ts`) et les traces de la page (`tracesDePage.ts`). Il se lit et
 * se rejoue hors de la page, par `npm run signalement:rejouer`. Le même, sans image ni document, se copie en un texte
 * assez court pour un message (`corpsDuTexte`).
 */
import type { Livre } from '../data/schemas/catalogue/composition';
import type { Jeton } from '../noyau/index';
import { deflateB64, inflateB64 } from './coop/compression';
import { empreinteDe, jetonsProgrammes, messageDe, saveDuDepart, type AppelRetenu, type PartieRetenue } from './memoireDesGestes';
import { ErreurDeGeste, rouvrirLaSauvegarde, valider, type JeuOuvert, type PartieAuGroupe } from './partie';
import type { ErreurDePage, LigneDeConsole, Pression } from '../lib/tracesDePage';
import { estObjet } from '../lib/objet.mjs';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const FORMAT = 'signalement/2';

export interface Signalement {
  format: typeof FORMAT;
  /** Le chemin de la page qui l'a écrit, et la version du jeu qu'elle porte, `null` hors d'une construction. */
  page: string;
  version: string | null;
  quand: string;
  message: string;
  /** L'image de l'écran, en URL de données ; `null` sans image. */
  image: string | null;
  navigateur: string;
  /** La fenêtre du navigateur, en pixels de la page, sa densité, et si elle se touche. */
  ecran: { largeur: number; hauteur: number; densite: number; tactile: boolean };
  /** Le document affiché, en HTML ; `null` d'un signalement copié en texte. */
  document: string | null;
  /** Les derniers éléments pressés. */
  pressions: readonly Pression[];
  /** Les réglages et les sauvegardes que garde le navigateur : la valeur courte, ou la longueur de la longue. */
  stockage: Readonly<Record<string, string | number>>;
  erreurs: readonly ErreurDePage[];
  console: readonly LigneDeConsole[];
  parties: readonly PartieRetenue[];
  /** Le fichier de l'ouvrage qu'un atelier tient, tel qu'il l'enregistre ou l'exporte ; `null` sur une page de jeu. */
  ouvrage: OuvrageTenu | null;
}

/** Un fichier d'atelier : son nom, sans extension, et son contenu en JSON. */
export interface OuvrageTenu { nom: string; contenu: string }

/** Ce qu'un fil de la page retient : ses parties, les erreurs qu'il n'a pas rattrapées et ce que sa console a dit. */
export type Retenu = Pick<Signalement, 'erreurs' | 'console' | 'parties'>;

/** Le signalement de ce que retiennent les fils `fils` de la page, à cette heure. */
export const signaler = (dit: Omit<Signalement, 'format' | 'quand' | keyof Retenu>, fils: readonly Retenu[]): Signalement =>
  ({ format: FORMAT, quand: new Date().toISOString(), ...dit, erreurs: fils.flatMap((f) => f.erreurs), console: fils.flatMap((f) => f.console), parties: fils.flatMap((f) => f.parties) });

/** Le corps du texte qu'un joueur colle dans un message : le signalement `s` compressé, sans image ni document, entre
 *  crochets ; son message s'écrit au-dessus, en clair (`texteDuSignalement`). */
export const corpsDuTexte = (s: Signalement): Promise<string> =>
  deflateB64(JSON.stringify({ ...s, message: '', image: null, document: null } satisfies Signalement)).then((z) => `[${FORMAT} ${z}]`);

/** Le texte à coller : le message `message` du joueur, puis le `corps` (`corpsDuTexte`). */
export const texteDuSignalement = (message: string, corps: string): string => `${message}\n\n${corps}`;

/** Un texte collé : le message, puis le corps, que la messagerie a pu couper en lignes. */
const COLLE = new RegExp(`^([\\s\\S]*)\\[${FORMAT} ([\\w\\s-]+)\\]?`);

/** Relit un signalement, un fichier en JSON ou un texte collé, ou lève l'erreur de validation qui le refuse. */
export async function lireLeSignalement(texte: string): Promise<Signalement> {
  const colle = COLLE.exec(texte);
  if (!colle) return duJson(texte);
  const json = await inflateB64(colle[2].replace(/\s/g, ''));
  valider(json, 'signalement illisible : le texte collé est incomplet');
  return { ...duJson(json!), message: colle[1].trim() };
}

function duJson(texte: string): Signalement {
  let v: unknown;
  try {
    v = JSON.parse(texte);
  } catch (cause) {
    throw new ErreurDeGeste('validation', 'signalement illisible : un document JSON attendu', { cause });
  }
  valider(estObjet(v) && (v as Partial<Signalement>).format === FORMAT, `signalement d’un autre format que ${FORMAT}`);
  return v as Signalement;
}

/** Le premier écart d'une partie refaite : le rang de l'appel, son verbe, et ce qu'il devait rendre contre ce qu'il a
 *  rendu, empreinte ou erreur. */
export interface Ecart { rang: number; geste: AppelRetenu['geste']; attendu: string; obtenu: string }

/** Une partie refaite : la partie rouverte et menée au bout de ses appels, l'erreur que le dernier a levée, avec sa
 *  pile, et son premier écart. */
export interface PartieRefaite extends PartieAuGroupe { erreur: unknown; ecart: Ecart | null }

/** Refait la partie retenue sur le jeu `jeu` qui l'avait ouverte. Un jeton programmé avant son départ, qu'aucune
 *  sauvegarde ne porte, se reprend par la cadence de la partie (`Partie.reprendreLaCadence`). */
export function refaireLaPartie({ depart, premierJeton, pilotage, net, appels }: PartieRetenue, jeu: JeuOuvert<Livre>, cat: Catalogue = catalogueDuProcessus()): PartieRefaite {
  const o = rouvrirLaSauvegarde(saveDuDepart(depart, jeu.campagnes ?? []), jeu, () => {}, 0, pilotage, cat);
  o.partie.etat().poserLeReseau(net);
  const jetons: Jeton[] = [];
  let erreur: unknown = null;
  let ecart: Ecart | null = null;
  const appeler = ({ geste, args, dedans }: AppelRetenu, rang: number): unknown => {
    if (geste === 'leverUneRecrue') return o.partie.leverUneRecrue(() => { for (const appel of dedans ?? []) refaire(appel, rang); }, args[0] as string | undefined);
    if (geste !== 'reprendre') return (o.partie[geste] as (...a: unknown[]) => unknown)(...args);
    const jeton = jetons[(args[0] as number) - premierJeton];
    return jeton ? o.partie.reprendre(jeton) : o.partie.reprendreLaCadence();
  };
  const refaire = (appel: AppelRetenu, rang: number): void => {
    const { geste, empreinte, erreur: levee, forges = 0 } = appel;
    erreur = null;
    for (let i = 0; i < forges; i++) o.partie.etat().forgerUnId('scene');
    try {
      jetons.push(...jetonsProgrammes(appeler(appel, rang)));
    } catch (e) {
      erreur = e;
    }
    const attendu = levee ?? empreinte;
    const obtenu = erreur === null ? empreinteDe(o.partie) : messageDe(erreur);
    if (attendu !== obtenu) ecart ??= { rang, geste, attendu, obtenu };
  };
  appels.forEach(refaire);
  return { ...o, erreur, ecart };
}
