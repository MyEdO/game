/**
 * LA MÉMOIRE DES GESTES (MyEdO/game#7765) : ce qu'un hôte retient des parties qu'il ouvre, pour les refaire ailleurs dans
 * le même état. Chaque partie retenue garde un départ (`DepartRetenu`) et la suite de ses appels, chacun avec l'empreinte
 * de la partie à sa sortie ou l'erreur qu'il a levée. `refaireLaPartie` (`signalement.ts`) les rejoue depuis ce départ.
 */
import {
  campagneEnPartie,
  snapshotSave,
  type BuiltinCampaign,
  type EtatDeJeu,
  type Jeton,
  type Partie,
  type ResultatDeLAppel,
  type SaveGame,
} from '../noyau/index';
import { ecartDeJson, rendreLEcart, type EcartDeJson } from '../lib/ecartDeJson';
import { memoParIdentite, memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import type { EntreesDeLEntete } from './partie';

/** Ce que la mémoire fait de chaque membre d'une partie : un `geste` qui l'écrit, qu'elle retient ; un verbe qui remplace
 *  l'état ou le catalogue, ou qui échange une sauvegarde, et le `depart` suivant se prend après lui ; ou rien. */
const MEMBRES = {
  reprojeterLEquipement: 'geste', tirerUnBrouillon: 'geste', leverLeBrouillon: 'geste', leverLeTirage: 'geste', leverUneRecrue: 'geste', leverLeDeDuPlan: 'geste',
  reprendreLaCadence: 'geste', envoyer: 'geste', lancer: 'geste', entrer: 'geste', poserLeGroupe: 'geste', jouerLArrivee: 'geste', jouerLeFlowDeScene: 'geste', installerLeReserviste: 'geste',
  transfererLeReservisteSurPlace: 'geste', renvoyerLesHeros: 'geste', remettreLesDotations: 'geste', rappelerLesPretes: 'geste', rendreLaRencontre: 'geste', reprendre: 'geste', laisserLesJetons: 'geste', relever: 'geste',
  recevoir: 'depart', recomposer: 'depart', envoyerLaBande: 'depart', rendreLaBande: 'depart',
  etat: null, abonner: null, suspendre: null, fermer: null,
} as const satisfies Record<keyof Partie, 'geste' | 'depart' | null>;
type Membre<S> = { [K in keyof Partie]: (typeof MEMBRES)[K] extends S ? K : never }[keyof Partie];
const membres = <S extends 'geste' | 'depart'>(sorte: S) => (Object.keys(MEMBRES) as (keyof Partie)[]).filter((k): k is Membre<S> => MEMBRES[k] === sorte);

/** Un appel retenu : son verbe, ses arguments en JSON (le jeton de `reprendre` par son rang d'arrivée dans la partie, `leverUneRecrue` sans sa
 *  suite, dont les appels sont `dedans`),
 *  le nombre d'ids que l'hôte a forgés lui-même avant lui (`forgerUnId`), l'empreinte de la partie à sa sortie, le
 *  message de l'erreur qu'il a levée, et sa durée. */
export interface AppelRetenu {
  geste: Membre<'geste'>;
  args: unknown[];
  dedans?: AppelRetenu[];
  forges?: number;
  empreinte: string;
  erreur?: string;
  ms: number;
}

/** Ce que la sauvegarde d'une partie en campagne tient du paquet de cette campagne : ses scènes et leur narratif, sa carte. */
const DU_PAQUET = ['campaignDoc', 'worldMap'] as const satisfies readonly (keyof SaveGame['data'])[];

/** Un départ : la sauvegarde de la partie, et la campagne livrée dont ses clés `DU_PAQUET` ne gardent que l'écart, `null`
 *  quand elle les porte entières. */
export interface DepartRetenu {
  save: Omit<SaveGame, 'data'> & { data: Partial<SaveGame['data']> };
  campagne: { id: string; ecarts: Record<(typeof DU_PAQUET)[number], EcartDeJson | null> } | null;
}

/** Ce que la campagne `campagne` pose sous les clés `DU_PAQUET` d'une partie neuve, en JSON. */
const poseParLeJeu = (campagne: BuiltinCampaign): Record<(typeof DU_PAQUET)[number], unknown> =>
  JSON.parse(JSON.stringify(campagneEnPartie(campagne))) as ReturnType<typeof poseParLeJeu>;

/** `poseParLeJeu`, une fois par campagne : à lire, jamais à emporter. */
export const poseLue = memoParIdentite(poseParLeJeu);

const ecartsDesPaquets = memoParIdentiteEtDeps<NonNullable<SaveGame['data']['campaignDoc']>, EcartDeJson | null>();
/** L'écart du paquet `campaignDoc` à celui que la campagne `campagne` pose : une partie garde le sien d'une sauvegarde à l'autre (`snapshotSave`). */
export function ecartDuPaquet(campagne: BuiltinCampaign, campaignDoc: NonNullable<SaveGame['data']['campaignDoc']>): EcartDeJson | null {
  const pose = poseLue(campagne).campaignDoc;
  return ecartsDesPaquets(campaignDoc, [pose], () => ecartDeJson(pose, campaignDoc));
}

/** Le départ de la sauvegarde `save`, sous les campagnes `campagnes` du jeu. */
function departDe(save: SaveGame, campagnes: readonly BuiltinCampaign[]): DepartRetenu {
  const { campaignDoc, worldMap, ...data } = save.data;
  const campagne = campagnes.find((c) => c.id === campaignDoc?.projet?.id);
  if (!campaignDoc || !campagne) return { save, campagne: null };
  return { save: { ...save, data }, campagne: { id: campagne.id, ecarts: { campaignDoc: ecartDuPaquet(campagne, campaignDoc), worldMap: ecartDeJson(poseLue(campagne).worldMap, worldMap) } } };
}

/** La sauvegarde du départ `depart`, entière, sous les campagnes `campagnes` du jeu qui l'a retenu. */
export function saveDuDepart({ save, campagne }: DepartRetenu, campagnes: readonly BuiltinCampaign[]): SaveGame {
  if (!campagne) return save as SaveGame;
  const livree = campagnes.find((c) => c.id === campagne.id);
  if (!livree) throw new Error(`campagne « ${campagne.id} » : ce jeu ne la livre pas`);
  const pose = poseParLeJeu(livree);
  return { ...save, data: { ...save.data, ...tableTotale(DU_PAQUET, (cle) => rendreLEcart(pose[cle], campagne.ecarts[cle])) } as SaveGame['data'] };
}

/** Une page de mémoire : son départ, le rang du premier jeton programmé après lui, et les appels joués depuis. */
interface Page {
  depart: DepartRetenu;
  premierJeton: number;
  appels: AppelRetenu[];
}

/** Une partie retenue : une page, le pilotage et le réseau sous lesquels son départ se rouvre. */
export interface PartieRetenue extends Page {
  pilotage: Pick<EntreesDeLEntete, 'cadence' | 'desFixes'>;
  net: EtatDeJeu['net'];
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

/** La partie `partie` sous la mémoire de l'hôte, ouverte à la cadence `cadence`, dés fixés ou non, par un jeu qui livre
 *  `campagnes` ; telle quelle quand l'hôte ne retient rien. */
export function retenir(partie: Partie, { cadence, desFixes }: PartieRetenue['pilotage'], campagnes: readonly BuiltinCampaign[] = []): Partie {
  if (!memoire) return partie;
  const retenues = memoire;
  const rangs = new Map<unknown, number>();
  let programmes = 0;
  let prochainId = 0;
  let precedente: Page | null = null;
  let courante: Page | null = null;
  let dedans: AppelRetenu[] | null = null;
  /** La page de l'appel suivant, ouverte sur l'état présent quand il en faut une neuve. */
  const page = (): Page => {
    const pleine = courante && courante.appels.length >= APPELS_PAR_PAGE && (!rangs.size || courante.appels.length >= APPELS_PAR_PAGE * PAGES_AU_PLUS);
    if (courante && !pleine) return courante;
    precedente = courante;
    prochainId = partie.etat().prochainId;
    return (courante = { depart: departDe(snapshotSave(partie.etat(), new Date().toISOString()), campagnes), premierJeton: programmes, appels: [] });
  };
  const lire = (): PartieRetenue => {
    const derniere = page();
    const { depart, premierJeton, appels } = precedente ?? derniere;
    return { depart, premierJeton, appels: precedente ? [...appels, ...derniere.appels] : [...appels], pilotage: { cadence, desFixes }, net: enJson([partie.etat().net])[0] as EtatDeJeu['net'] };
  };
  const noter = (geste: AppelRetenu['geste'], args: unknown[], appeler: (appel: AppelRetenu) => unknown): unknown => {
    retenues.delete(lire);
    retenues.add(lire);
    for (const ancienne of [...retenues].slice(0, -PARTIES_AU_PLUS)) retenues.delete(ancienne);
    const appels = dedans ?? page().appels;
    const appel: AppelRetenu = { geste, args: enJson(args), empreinte: '', ms: 0 };
    const forges = partie.etat().prochainId - prochainId;
    if (forges) appel.forges = forges;
    prochainId = partie.etat().prochainId;
    appels.push(appel);
    const debut = performance.now();
    try {
      const resultat = appeler(appel);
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
  const jouer = (geste: AppelRetenu['geste']) => (...args: unknown[]): unknown => noter(geste, args, () => (partie[geste] as (...a: unknown[]) => unknown)(...args));
  const reprendre: Partie['reprendre'] = (jeton) => {
    const rang = rangs.get(jeton) ?? -1;
    rangs.delete(jeton);
    return noter('reprendre', [rang], () => partie.reprendre(jeton)) as ResultatDeLAppel;
  };
  const leverUneRecrue: Partie['leverUneRecrue'] = (mener, compagnie) => noter('leverUneRecrue', compagnie ? [compagnie] : [], (appel) => {
    const autour = dedans;
    dedans = appel.dedans = [];
    try {
      return partie.leverUneRecrue(mener, compagnie);
    } finally {
      dedans = autour;
    }
  }) as ReturnType<typeof mener>;
  const repartir = (geste: Membre<'depart'>) => (...args: unknown[]): unknown => {
    precedente = courante = null;
    return (partie[geste] as (...a: unknown[]) => unknown)(...args);
  };
  return {
    ...partie,
    ...Object.fromEntries([...membres('geste').map((geste) => [geste, jouer(geste)]), ...membres('depart').map((geste) => [geste, repartir(geste)])]),
    reprendre,
    leverUneRecrue,
    fermer: () => {
      retenues.delete(lire);
      partie.fermer();
    },
  };
}
