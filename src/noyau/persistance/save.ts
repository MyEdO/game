/**
 * LA SAUVEGARDE, sa forme et ses décisions (#3041, Jalon 5) : l'instantané de l'état du JEU (`EtatDeJeu`, jamais
 * l'état d'affichage d'un hôte), sa validation au format courant, sa forme texte (lecture, export, import), son
 * élagage, son chargement en état de jeu et le refus de l'écrire. La procédure sur les emplacements d'un stockage : `hote/sauvegardes.ts`.
 *
 * Snapshot ZÉRO-MAINTENANCE : toute clé de `etatInitialDuJeu()` entre dans la save, hors `HORS_SAVE` ; aucune liste
 * de champs tenue à la main. Les règles du catalogue de la partie (hors état) voyagent à part dans `rules`, son cœur dans `coeur`, l'état du
 * tirage de la partie (`battleRng`, hors état) dans `tirage` (#5304).
 *
 * FORMAT (#2404, `.claude/memory/user-arbitrage-saves-reset-pas-migration.md`, #3041) : l'écriture prend
 * `FORMAT_SAVE`, dérivé du type `SaveGame` (`scripts/gen-formats.mjs`) ; la lecture n'admet que lui. Une save
 * qui nomme une règle, un État, la Cible d'un Trait psychologique ou une entrée de dataset hors du catalogue de la
 * partie qui la reprend se charge élaguée de ces ids (`elaguerSave`, #1463 LD.1, MyEdO/game#5081).
 */
import { memoParIdentite } from '../../lib/memoParIdentite';
import { findArcanePhenomenonById } from '../../data/schemas/catalogue/arcanePhenomena';
import type { RuleValue } from '../../engine/policy';
import { jaugeDuCatalogue } from '../../engine/jauges';
import { CONDITIONS_DE_REDDITION } from '../../engine/siegeDUnePlace';
import type { Coeur } from '../../engine/modeleDeProgression';
import { biensDeLaRumeur, rangeeDeRumeur, SENS_DE_RUMEUR, TABLES_DE_RUMEURS } from '../../engine/landCargo';
import { CATEGORY_BY_SOURCE_KIND, type Combatant } from '../../engine/types';
import { etatInitialDuJeu, initialNet, type EtatDeJeu, type Objective } from '../etat';
import type { InterludeState } from '../interlude/etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { avecLesZonesPosees } from '../monde/zones';
import { pruneSeatAssignments } from '../monde/seating';
import { rencontreEngagee } from '../monde/combatants';
import { servantsALeurPiece } from '../monde/shipPostes';
import { narratifDuPaquet } from '../monde/registreDesScenes';
import { combattantsReecrits } from '../combattantsDeLEtat';
import { competencesDeLAtelier, refusDeLEntrepriseDeDepart, type SuiteDEntreprise } from '../entreprises';
import { designeLaCompagnie, herosPlaces } from '../compagnies';
import { geoleSchema, graviteSchema } from '../../data/schemas/grammaire/justice';
import { relationDuContactSchema, serviceDuContactSchema } from '../../data/schemas/grammaire/contacts';
import { estVivante, exemplairesDeLaPossession } from '../../engine/possession';
import { memeContact } from '../../engine/contacts';
import { INTEGRITE } from '../../engine/persuasion';
import { elaguerLePersiste, rienDElague, type RetraitsDElagage } from './elagage';
import { sequenceRelue } from '../tavernFlow';
import { champsDeLEtatDEtape, etatDEtapeIncoherent } from './etatDEtape';
import { FORMAT_SAVE } from './formats.generated';
import { paquetPartage } from './paquetPartage';
import { exigerUnRefus, lieuDuGroupe, modeDesservi, parseSceneDeProjet, type EtatDuLieuDuGroupe, type Region, type PlaceService } from '../worldMap';
import { seNavigue } from '../bateauDuVoyage';
import { APPROCHES } from '../approches';
import { allureRefusee } from '../tourDeCampagne/ordres';
import { type OrdreDeCampagne, type RencontreDuTour, type IssuesDuTour } from '../tourDeCampagne/etat';
import { z } from 'zod';
import { sceneEntitySchema } from '../../data/schemas/defs-scenes/scene';
import { reposDAubergeSchema } from '../../data/schemas/grammaire/hebergement';
import {
  fauteDeLaBenediction,
  fauteDuNiveau,
  fauteDuRavitaillementEnPlus,
  niveauAtteintSchema,
} from '../../data/schemas/defs-scenes/worldmap';
import { listeCle } from '../../data/schemas/grammaire/collection-cle';
import { cleDuNoeud, idDeLieuSchema, refDeLieuEtatSchema, type RefDeLieu } from '../../data/schemas/grammaire/lieu';
import { compagnieDeDepartSchema, tenantDeFactionSchema } from '../../data/schemas/grammaire/faction';
import { nommerNoeud } from '../../data/schemas/grammaire/meta';
import {
  idDe,
  refCouvre,
  refOuSpec,
  refs,
  ref,
  recordDIds,
} from '../../data/schemas/grammaire/ref';
import { niveauDImpotSchema, soinDesRuesSchema } from '../../data/schemas/grammaire/affaire-de-ville';
import { gouvernementSchema } from '../../data/schemas/grammaire/gouvernement';
import { ecartDHabitantSchema } from '../../data/schemas/grammaire/mecanique/habitant';
import { chefsDuLieuSchema, effectifDuLieuSchema, guetDuLieuSchema, posteDuLieuSchema } from '../../data/schemas/grammaire/effectif';
import { coeurSchema, etatPoseAuLieuSchema, refusDeLaDetteSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { essaiDArmureSchema } from '../../data/schemas/grammaire/valeurs/armure';
import { sizeCategorySchema } from '../../data/schemas/grammaire/valeurs/profil';
import { statutSchema } from '../../data/schemas/grammaire/valeurs/recolte';
import { gabaritAppliqueSchema } from '../../data/schemas/grammaire/gabaritDeCreature';
import { axeDuCielSchema, cielEcritSchema } from '../../data/schemas/grammaire/valeurs/meteo';
import { champsDeSourceNeuve } from '../../data/schemas/grammaire/mecanique/tests';
import { expertConnuSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { marqueDeLaSorte } from '../../engine/croissances';
import { noeudDe } from '../../engine/factions';
import { CONSCIENCE_PROFESSIONNELLE } from '../../engine/gages';
import { BUTS_DE_CAMPAGNE, type FaitDuTour } from '../../engine/journal';
import { siteDuLieuSchema } from '../../data/schemas/grammaire/sites';
import { fautesDImbrication } from '../../data/schemas/defs-scenes/worldmap';
import { decalageMeteoSchema } from '../../data/schemas/grammaire/region';
import { caractereDeChefSchema } from '../../data/schemas/grammaire/jauge';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { rangeeDeSite } from '../../data/schemas/catalogue/sites';
import { effectTableDie, findEffectTableById, rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { facesDuDe } from '../../engine/tables';
import { dayIndex } from '../../engine/clock';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { tirageDEtablissementSchema, tirageDuGenerateurSchema } from '../../data/schemas/grammaire/generateur';
import { champsDeLEtatDIntrigue, controleDeLaMethode } from '../../data/schemas/grammaire/intrigue';
import { sceneFlowSchema } from '../../data/schemas/defs-scenes/effets';
import { EVT } from '../bus';
import { graineDuTirage } from '../battleRng';
import { SORTIES_DEFINITIVES } from '../succession';
import type { Evenement } from '../partie/appels';

export interface SaveGame {
  version: string;
  /** ISO — horodatage réel de la sauvegarde (méta d'affichage). */
  savedAt: string;
  /** Étiquette du slot (nom de la scène courante). */
  sceneLabel: string;
  /** Horloge de jeu (minutes) au moment de la sauvegarde. */
  gameTime: number;
  data: DonneesDeSave;
  /** Surcharges de règles maison (`policy.ts`) actives à la sauvegarde. */
  rules: Record<string, RuleValue>;
  /** Le cœur de règles de la partie à la sauvegarde (`coeurDeLaPartie`), sous lequel elle se rouvre. #6167 */
  coeur: Coeur;
  /** Les livres que la partie ne propose pas à la sauvegarde (`livreEcarte`). #4919 */
  livresEcartes: string[];
  /** L'état du tirage de la partie à la sauvegarde : la graine qui, posée à son chargement, reprend la suite de ses
   *  tirages (`RNGAGraine.graine`). */
  tirage: number;
}

/**
 * Les clés de `EtatDeJeu` qui ne partent PAS en save, une raison par clé. Le contrat du snapshot est POSITIF : une
 * exclusion qui n'est pas ici n'existe pas. La même couture sert l'instantané coop (`noyau/coop.ts`).
 */
const HORS_SAVE = {
  cadenceHote: 'cadence de table reçue dans la session coop',
  tailleDuGroupe: 'déclarée par le jeu, posée par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  formatDuContenu: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  successionDuPatron: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  offreLesPretires: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  richesseDeDepartDeCompagnie: 'déclarée par le jeu, posée par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  profilsDeCompagnie: 'déclarés par le jeu, posés par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  reglageDuTour: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  // #767 · #766
  campaignNarratif: 'couche runtime de projet, re-dérivée de `campaignDoc` (`narratifDuPaquet`, registreDesScenes.ts)',
  recapAjourne: 'report du récap jusqu’à la prochaine intention : une partie rouverte le repose',
  levee: 'levée d’un générateur, posée et retirée dans le même appel (`leverLeBrouillon`) : jamais en cours à la sauvegarde',
} as const satisfies Partial<Record<keyof EtatDeJeu, string>>;

/** Le `data` d'une save : `EtatDeJeu` moins `HORS_SAVE`. */
export type DonneesDeSave = Omit<EtatDeJeu, keyof typeof HORS_SAVE>;

/** Le nom de la scène de `etat`, `null` hors scène. */
const nomDeLaScene = (etat: Pick<EtatDeJeu, 'scene'>): string | null => etat.scene?.label ?? etat.scene?.id ?? null;

/** Où se tient la partie `etat`, le nom que sa sauvegarde garde (`SaveGame.sceneLabel`) : sa scène, hors scène le lieu de
 *  la carte où se tient le groupe (`lieuDuGroupe`), hors carte la compagnie du groupe (`designeLaCompagnie`). */
const ouSeTientLaPartie = (etat: Pick<EtatDeJeu, 'scene'> & EtatDuLieuDuGroupe): string =>
  nomDeLaScene(etat) ?? lieuDuGroupe(etat)?.label ?? designeLaCompagnie(etat, etat.compagnieDuGroupe).nom;

/** L'instantané de `etat`, l'état de la partie branchée : ses clés de jeu (`etatInitialDuJeu`) hors `HORS_SAVE`, en copie
 *  JSON, son paquet de campagne partagé (`paquetPartage`), les règles de son catalogue (`CatalogueDeLaPartie`, #5232) et l'état de son tirage (`battleRng`) ; les auras reçues
 *  (`Combatant.passifsProjetes`) se reprojettent à la reprise (`transitionDuJeu`). */
export function snapshotSave(etat: EtatDeJeu & CatalogueDeLaPartie, savedAt: string): SaveGame {
  const data: Record<string, unknown> = {};
  for (const k of Object.keys(etatInitialDuJeu(etat.gameTime)) as (keyof EtatDeJeu)[]) {
    if (k in HORS_SAVE) continue;
    data[k] = k === 'campaignDoc' ? null : etat[k] ?? null;
  }
  const copie = { ...(JSON.parse(JSON.stringify(data)) as DonneesDeSave), campaignDoc: paquetPartage(etat.campaignDoc) };
  purgeFoldMemo(copie.pendingCascade);
  purgeFoldMemo(copie.suspendedCascades);
  const sansAuras = combattantsReecrits(copie, ({ passifsProjetes: _derives, ...c }) => c);
  return {
    version: FORMAT_SAVE,
    savedAt,
    sceneLabel: ouSeTientLaPartie(etat),
    gameTime: etat.gameTime,
    data: { ...copie, ...sansAuras },
    rules: { ...etat.catalogue.composition.regles },
    coeur: coeurDeLaPartie(etat.catalogue),
    livresEcartes: [...(etat.catalogue.composition.livresEcartes ?? [])],
    tirage: graineDuTirage(),
  };
}

/**
 * SECRET DES POSES — le mémo de pli d'une étape à table (`CascadeStep.foldMemo`, `cascade.tableStepResolved`) porte
 * les conséquences des dés EXPLORÉS PUIS ABANDONNÉS par le siège qui pose. Il ne quitte JAMAIS ce siège : ni dans la
 * sauvegarde, ni dans le snapshot coop, qui passe par `snapshotSave`. Un rechargement re-dérive le pli à la première
 * re-pose.
 */
function purgeFoldMemo(v: unknown): void {
  if (Array.isArray(v)) { for (const x of v) purgeFoldMemo(x); return; }
  if (!v || typeof v !== 'object') return;
  const o = v as Record<string, unknown>;
  delete o.foldMemo;
  for (const k of Object.keys(o)) purgeFoldMemo(o[k]);
}

/** Clé réservée du snapshot COOP qui transporte les règles maison (hors état). */
const HOUSE_RULES_KEY = '__houseRules';
/** Clé réservée du snapshot COOP qui transporte le cœur de règles de la partie (hors état). #6167 */
const COEUR_KEY = '__coeur';

/** Joint les règles maison et le cœur de règles `coeur` au snapshot coop (sous leurs clés réservées). */
export function packHouseRules(data: Record<string, unknown>, rules: Record<string, RuleValue>, coeur: Coeur): Record<string, unknown> {
  return { ...data, [HOUSE_RULES_KEY]: rules, [COEUR_KEY]: coeur };
}

/** Sépare les règles maison et le cœur de règles du reste du snapshot coop (clés réservées retirées de `game`) ; un
 *  cœur que `coeurSchema` refuse lève. */
export function unpackHouseRules(data: Record<string, unknown>): { game: Record<string, unknown>; rules?: Record<string, RuleValue>; coeur: Coeur } {
  const { [HOUSE_RULES_KEY]: rules, [COEUR_KEY]: coeur, ...game } = data;
  return { game, rules: rules as Record<string, RuleValue> | undefined, coeur: coeurSchema.parse(coeur) };
}

const participantsDeCampagneSchema = z.array(z.strictObject({ id: z.int().positive(), nom: z.string().refine((nom) => nom.trim().length > 0) }))
  .refine((participants) => participants.every(({ id }, index) => id === index + 1));

const idParticipantDeSuccession = z.int().nonnegative();
const idHerosDeSuccession = z.string().min(1);
const prophetieDeSuccessionSchema = z.union([
  z.strictObject({ nature: z.enum(['proposee', 'convenue']), texte: z.string().min(1) }),
  z.strictObject({ nature: z.literal('table'), rangee: z.string().min(1) }),
]);
const herosRetireSchema = z.union([
  z.strictObject({ sortie: z.enum(SORTIES_DEFINITIVES) }),
  z.strictObject({ destinee: prophetieDeSuccessionSchema.optional(), fate: z.int().nonnegative().optional() })
    .refine(({ destinee, fate }) => destinee !== undefined || fate !== undefined),
]);
const droitDeSuccession = {
  sortantId: idHerosDeSuccession,
  participantId: idParticipantDeSuccession,
  successeurId: idHerosDeSuccession.optional(),
};
const successionSchema = z.strictObject({
  titulaireParHeros: z.record(idHerosDeSuccession, idParticipantDeSuccession),
  droits: z.array(z.discriminatedUnion('don', [
    z.strictObject({ ...droitDeSuccession, don: z.literal('destin') }),
    z.strictObject({ ...droitDeSuccession, don: z.literal('px'), px: z.int().nonnegative() }),
    z.strictObject({ ...droitDeSuccession, don: z.literal('ambitions'), nom: z.string().min(1), ambitions: z.array(z.string().min(1)).min(1), offerte: z.literal(true).optional() }),
  ])),
  retires: z.record(idHerosDeSuccession, herosRetireSchema).optional(),
});

function successionValide(valeur: unknown, nombreParticipants: number): boolean {
  const lue = successionSchema.safeParse(valeur);
  if (!lue.success) return false;
  const { titulaireParHeros, droits, retires } = lue.data;
  const titulaires = new Map(Object.entries(titulaireParHeros));
  if ([...titulaires.values()].some((participant) => participant > nombreParticipants)) return false;
  const successeurs = new Set(droits.flatMap(({ don, successeurId }) => (don === 'destin' ? [successeurId] : [])));
  return new Set(droits.map(({ don, sortantId }) => `${don}:${sortantId}`)).size === droits.length
    && droits.every(({ sortantId, participantId, successeurId }) =>
      titulaires.get(sortantId) === participantId
      && (successeurId === undefined || (successeurId !== sortantId && titulaires.get(successeurId) === participantId)))
    && Object.entries(retires ?? {}).every(([id, retire]) => !('fate' in retire) || successeurs.has(id));
}

const sourceDeLaCauseSchema = z.strictObject({
  kind: z.enum(Object.keys(CATEGORY_BY_SOURCE_KIND)), id: z.string().min(1), tue: z.literal(true).optional(),
  lancer: z.strictObject({ parId: z.string().min(1), dr: z.number(), drDOption: z.number().optional() }).optional(),
});
const causeDuDecesSchema = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('coup'), assaillantId: idHerosDeSuccession.optional(), source: sourceDeLaCauseSchema.optional() }),
  z.strictObject({ genre: z.literal('agonie') }),
  z.strictObject({ genre: z.literal('hemorragie') }),
  z.strictObject({ genre: z.literal('maladie'), maladieId: z.string().min(1).optional() }),
  z.strictObject({ genre: z.literal('effet'), source: sourceDeLaCauseSchema.optional() }),
  z.strictObject({ genre: z.literal('noyade') }),
  z.strictObject({ genre: z.literal('suffocation') }),
  z.strictObject({ genre: z.literal('bannissement'), source: sourceDeLaCauseSchema.optional() }),
  z.strictObject({ genre: z.literal('dissolution') }),
  z.strictObject({ genre: z.literal('captivite'), source: sourceDeLaCauseSchema }),
]);

const dossiersDeDestineeSchema = z.record(idHerosDeSuccession, z.strictObject({
  nom: z.string().min(1),
  talent: z.strictObject({ id: z.string().min(1) }),
  px: z.int().nonnegative().optional(),
  prophetie: prophetieDeSuccessionSchema.refine((p) => p.nature !== 'proposee'),
  cause: causeDuDecesSchema,
  allies: z.array(idHerosDeSuccession),
  participantId: idParticipantDeSuccession.optional(),
  issue: z.enum(['attente', 'conforme', 'ecartee']),
}));

function dossiersDeDestineeValides(data: DonneesDeSave): boolean {
  const lus = dossiersDeDestineeSchema.safeParse(data.dossiersDeDestinee);
  if (!lus.success) return false;
  const dossiers = Object.entries(lus.data);
  const titulaires = new Map(Object.entries(data.succession.titulaireParHeros));
  return dossiers.length === Object.keys(data.dossiersDeDestinee).length
    && dossiers.every(([defunt, d]) => !d.allies.includes(defunt) && new Set(d.allies).size === d.allies.length
      && (d.participantId === undefined
        || (d.participantId <= data.participantsDeCampagne.length && titulaires.get(defunt) === d.participantId)));
}

/** Validation de l'enveloppe de sauvegarde à la lecture. */
function isValidSave(s: unknown): s is SaveGame {
  if (!s || typeof s !== 'object') return false;
  const { version, savedAt, data, tirage, coeur } = s as SaveGame;
  return version === FORMAT_SAVE
    && typeof savedAt === 'string'
    && coeurSchema.safeParse(coeur).success
    && !!data && typeof data === 'object'
    && participantsDeCampagneSchema.safeParse(data.participantsDeCampagne).success
    && (data.joueurLocal === null || (typeof data.joueurLocal === 'string' && data.joueurLocal.trim() !== ''))
    && successionValide(data.succession, data.participantsDeCampagne.length)
    && dossiersDeDestineeValides(data)
    && Array.isArray(data.compagnies) && data.compagnies.some((c) => c?.id === data.compagnieDuGroupe)
    && Number.isInteger(tirage) && tirage >>> 0 === tirage;
}

/** CAUSE du rejet d'une sauvegarde — l'écran de chargement en fait un message DISTINCT : une save d'un
 *  autre format, un contenu de projet d'un autre format et un contenu illisible ne se disent pas d'un même mot. */
export const CAUSES_DE_REFUS_DE_SAVE = ['autreFormat', 'autreContenu', 'illisible', 'sceneInvalide'] as const;
export type ObsoleteCause = (typeof CAUSES_DE_REFUS_DE_SAVE)[number];

/** Un texte de save : la save au `FORMAT_SAVE`, ou la CAUSE de son refus, ses ids jugés sous `cat`. Son contenu de projet
 *  (`EtatDeJeu.contenuDuProjet`), quand elle en porte un, est au format `formatDuContenu` que le jeu qui lit dérive de
 *  son type ; `null` : un jeu sans contenu de projet. Source unique de la lecture d'un emplacement et de l'import.
 *  MyEdO/game#5300 */
export function lireSave(brut: string, formatDuContenu: string | null, cat: Catalogue = catalogueDuProcessus()): SaveGame | ObsoleteCause {
  let parsed: unknown;
  try {
    parsed = JSON.parse(brut);
  } catch {
    return 'illisible';
  }
  if (!isValidSave(parsed)) return 'autreFormat';
  const contenu = parsed.data.contenuDuProjet;
  if (contenu && contenu.format !== formatDuContenu) return 'autreContenu';
  if (scenesRefusees(parsed.data, cat)) return 'sceneInvalide';
  return parsed;
}

/** Le logement d'un membre de la réserve (`Logement`) à la frontière de la save : le nœud de la carte et la minute
 *  d'arrivée. MyEdO/game#5302 ; MyEdO/game#5474 */
const logementSchema = z.strictObject({
  noeud: refDeLieuEtatSchema,
  depuis: z.number(),
});

const sejourDeLaReserveSchema = logementSchema.extend({ jusqua: z.number() })
  .refine(({ depuis, jusqua }) => depuis < jusqua);

const lieuxDuMembreSchema = z.object({
  lieu: logementSchema.nullable(),
  sejoursPasses: z.array(sejourDeLaReserveSchema).min(1).optional(),
  homme: ref('creature', { poste: posteDuLieuSchema }).optional(),
  chef: posteDuLieuSchema.optional(),
}).refine(({ sejoursPasses = [], lieu }) => sejoursPasses.every((sejour, i) =>
  (i === 0 || sejoursPasses[i - 1].jusqua <= sejour.depuis) && (!lieu || sejour.jusqua <= lieu.depuis)));

/** Ce que la partie écrit d'un établissement (`EtatDeLEtablissement`) à la frontière de la save. DSLF 060 ;
 *  DSLF 061 l.11 ; DSLF 066 l.31-35 */
const etatDeLEtablissementSchema = z.object({
  marques: z.array(z.strictObject({ id: z.string(), compte: z.int().min(1).optional(), reste: z.int().min(1).optional(), attente: z.literal(true).optional(), conscience: z.string().optional(), recrue: z.literal(true).optional(),
    competence: refOuSpec('skill').optional(), origine: z.strictObject({ niveau: z.int().min(1), choix: z.string().min(1) }).optional(), servis: z.array(z.string().min(1)).min(1).optional() })).min(1)
    .refine((marques) => new Set(marques.map(({ compte: _, ...m }) => JSON.stringify(m))).size === marques.length).optional(),
  ordre: z.literal(true).optional(),
  dernierCout: z.int().nonnegative().optional(),
  membres: listeCle(z.strictObject({ id: z.string(), quota: z.int() }), 'id').optional(),
  recels: listeCle(z.strictObject({ id: z.string(), mois: z.int(), brass: z.int().min(1) }), 'id').optional(),
  exploitation: z.array(z.strictObject({ marque: z.string(), ligne: z.string(), part: z.int().min(1).max(100).optional(), pct: z.int().min(1).optional(), unites: z.int().min(1), brass: z.int().optional() })).min(1).optional(),
  tiragesDus: z.int().min(1).optional(),
  miracle: z.strictObject({ id: z.string().min(1) }).optional(),
});

/** L'état de l'établissement `service` est-il hors de sa forme, ou porte-t-il une marque que sa sorte ne déclare pas
 *  (`marqueDeLaSorte`) ou une Conscience professionnelle hors de sa table ou d'un poste qui n'en tire pas, un membre d'une sorte sans quota, un recel d'une sorte sans receleur, le compte d'une ligne
 *  d'exploitation que sa sorte ne déclare pas, ou des tirages dus d'une sorte sans échéance ? DSLF 060 ; DSLF 061 l.11 ;
 *  DSLF 066 l.31-35 ; Salzenmund 65 l.74-95 */
function etatDEtablissementRefuse(service: PlaceService, cat: Catalogue): boolean {
  if (!etatDeLEtablissementSchema.safeParse(service).success) return true;
  const sorte = entreeDe('lieuxServices', service.kind.id, cat);
  return !!service.marques?.some((m) => !marqueDeLaSorte(service.kind.id, m.id, cat)
    || (m.conscience !== undefined && !marqueDeLaSorte(service.kind.id, m.id, cat)?.poste?.conscience)
    || (m.conscience !== undefined && !findEffectTableById(CONSCIENCE_PROFESSIONNELLE, cat).entries.some((r) => r.id === m.conscience)))
    || (service.membres !== undefined && !sorte?.quotaParNiveau)
    || (service.recels !== undefined && !sorte?.niveaux?.some((n) => n.recel))
    || !!service.exploitation?.some((c) => !marqueDeLaSorte(service.kind.id, c.marque, cat)?.exploitation?.some((l) => l.id === c.ligne))
    || (service.tiragesDus !== undefined && !sorte?.evenementDInterlude?.tousLes);
}

/** Le travail d'une compagnie (`Compagnie.travail`) à la frontière de la save. MyEdO/game#5906 */
const travailSchema = z.strictObject({
  semaine: z.int().nonnegative(), depuis: z.record(z.string(), z.int().nonnegative()),
}).optional();

/** Les ventes à cours d'une compagnie, son billet en main et ses Marchandages de billet à la frontière de la save. MyEdO/game#5215 ; MyEdO/game#6406 */
const ventesSchema = z.strictObject({ semaine: z.int().nonnegative(), nombres: z.record(z.string(), z.int().positive()) }).optional();
const billetSchema = z.strictObject({ routeId: z.string(), vehicule: z.string(), classeId: z.string(), routesRestantes: z.array(z.string()).min(1) }).optional();
const marchandagesDeBilletSchema = z.record(z.string(), z.strictObject({ won: z.boolean(), drNet: z.number(), negotiator: z.boolean() })).optional();

/** Les captifs qu'une compagnie laisse à régler au monde (`Compagnie.captifsARegler`) à la frontière de la save. MyEdO/game#5325 */
const captifsAReglerSchema = z.array(z.union([
  z.strictObject({ captif: z.string().min(1), sort: z.enum(['rancon', 'liberation', 'justice']) }),
  z.strictObject({ captif: z.string().min(1), sort: z.literal('rachat'), montant: z.int().positive() }),
  z.strictObject({ captif: z.string().min(1), sort: z.literal('enrolement'), hommes: z.int().nonnegative(), essai: z.number() }),
  z.strictObject({ captif: z.string().min(1), sort: z.literal('echange'), contre: z.string().min(1) }),
  z.strictObject({ captif: z.string().min(1), sort: z.literal('voie'), activite: idDe('activity') }),
  z.strictObject({ verse: z.int().positive(), lieu: idDeLieuSchema, gardien: z.string().min(1).optional() }),
])).optional();

/** Les routes finies d'une compagnie (`Compagnie.routesFinies`) à la frontière de la save. */
const routesFiniesSchema = z.array(z.strictObject({ route: z.string(), jour: z.int().nonnegative(), heures: z.number().nonnegative().optional() })).optional();

/** Ceux que le groupe a abattus (`EtatDeJeu.abattus`, `EtatDeJeu.combatsRapportes`) à la frontière de la save. */
const abattusSchema = z.object({ abattus: z.array(z.string().min(1)), combatsRapportes: z.array(z.array(z.strictObject({ id: z.string().min(1), groupes: z.array(z.string()) }))) });
/** Les Ambitions soldées depuis le dernier interlude (`EtatDeJeu.ambitionsSoldees`) à la frontière de la save. */
const ambitionsSoldeesSchema = z.array(z.strictObject({ ambition: z.string().min(1), sorte: idDe('sorteDAmbition'), perdue: z.literal(true).optional() }));

/** L'état d'une jauge (`EtatDeJauge`, `engine/jauges.ts`) à la frontière de la save. */
const etatDeJaugeSchema = z.strictObject({
  score: z.int(), appliques: z.record(z.string(), z.int()).optional(), notes: z.array(z.string()).optional(), depuis: z.number().optional(),
  tenue: z.strictObject({ score: z.int(), jusqua: z.number() }).optional(),
});
/** Les jauges de campagne d'une compagnie (`EtatDeJeu.jauges`) à la frontière de la save. MyEdO/game#7486 */
const jaugesDeCampagneSchema = recordDIds('jauge', etatDeJaugeSchema, 'campagne');

/** La mémoire d'une compagnie (`Compagnie.memoire`) à la frontière de la save. MyEdO/game#5325 */
const memoireSchema = z.strictObject({
  explored: z.record(z.string(), z.array(z.string())), personnesVues: z.record(z.string(), z.record(z.string(), z.string())), meneurChoisi: z.string().nullable(),
  journal: z.array(z.looseObject({ sorte: z.string() })), reperesDuJournal: z.array(z.strictObject({ rang: z.int().nonnegative(), heure: z.int() })), clues: z.record(z.string(), z.looseObject({ stadeCourant: z.string(), statut: z.string() })),
  dialogueHistory: z.array(z.looseObject({ choiceText: z.string(), dialogueId: z.string() })), ...abattusSchema.shape, ambitionsSoldees: ambitionsSoldeesSchema, jauges: jaugesDeCampagneSchema,
}).refine((m) => m.journal.length === m.reperesDuJournal.length).optional();

/** Le départ d'une compagnie chez son joueur (`Compagnie.sortie`) à la frontière de la save. MyEdO/game#5325 */
const sortieSchema = z.int().nonnegative().optional();
/** Ce qu'une compagnie a vécu chez son joueur (`Compagnie.vecu`) à la frontière de la save. MyEdO/game#5325 */
const vecuSchema = z.strictObject({ minute: z.int(), jour: z.int(), aube: z.int() }).optional();

/** La tenue d'un établissement de la carte de l'état à la frontière de la save : son tenant d'auteur et les factions
 *  présentes, jugés sous le catalogue de la partie. MyEdO/game#5587 */
const tenueDuNoeudSchema = z.object({ tenant: tenantDeFactionSchema.optional(), presences: refs('faction').optional() });

/** Les accords en cours et les pourparlers (`engine/accords.ts`) à la frontière de la save. MyEdO/game#7712 */
const partieDAccordSchema = z.union([z.strictObject({ faction: z.strictObject({ id: z.string() }) }), z.strictObject({ compagnie: z.strictObject({ id: z.string() }) })]);
const lienDAccord = { nature: ref('accord'), entre: z.tuple([partieDAccordSchema, partieDAccordSchema]) };
const accordsSchema = z.array(z.strictObject({
  ...lienDAccord, depuis: z.number(), epoux: z.string().optional(), faveur: z.string().optional(), fief: z.strictObject({ id: idDeLieuSchema }).optional(),
  du: z.strictObject({ echeance: z.number(), regle: z.literal(true).optional(), servi: z.literal(true).optional(), manques: z.int().nonnegative() }).optional(),
}));
const pourparlersSchema = z.array(z.strictObject({ ...lienDAccord, de: z.union([z.literal(0), z.literal(1)]), le: z.number(), refuse: z.enum(['refuse', 'trahi']).optional() }));

/** La vie d'un chef (`VieDeChef`, `engine/vieDeChef.ts`) à la frontière de la save. MyEdO/game#7711 */
const vieDeChefSchema = z.strictObject({
  caractere: caractereDeChefSchema,
  jauges: recordDIds('jauge', etatDeJaugeSchema, 'chef').optional(),
  avis: z.record(z.string(), recordDIds('jauge', etatDeJaugeSchema, 'avisDeChef')).optional(),
  souvenirs: z.array(z.strictObject({ jauge: z.string(), facteur: z.string(), effet: z.int() })).optional(),
  gestes: z.record(z.string(), z.strictObject({ parole: z.number().optional(), present: z.number().optional() })).optional(),
});

/** La solde des hommes d'une compagnie (`Compagnie.solde`) ou d'une garnison (`EtatDesPostes.solde`) à la frontière de la save. ADE II 27 l.42 */
const soldeSchema = z.strictObject({
  demie: z.literal(true).optional(), impayee: z.strictObject({ jours: z.int().positive(), tenueJusquA: z.int().nonnegative().optional() }).optional(),
}).optional();

/** Les postes d'un lieu (`EtatDeJeu.postesDesLieux`) à la frontière de la save : leurs chefs, ses morts à remplacer, ses travaux de défense, ses jauges, ce qui a changé à ses habitants. MyEdO/game#7672 */
const etatDesPostesSchema = z.strictObject({
  chefs: z.partialRecord(posteDuLieuSchema, ref('creature', {
    nom: nommerNoeud(z.string().min(1).optional(), { nom: 'nom du chef' }),
    heros: nommerNoeud(z.strictObject({ id: z.string().min(1) }).optional(), { nom: 'héros à ce poste' }),
    vacantDepuis: nommerNoeud(z.number().optional(), { nom: 'vacant depuis' }),
    mort: nommerNoeud(z.literal(true).optional(), { nom: 'dernier chef mort' }),
    vie: nommerNoeud(vieDeChefSchema.optional(), { nom: 'vie du chef' }),
  })).optional(),
  manquants: effectifDuLieuSchema.optional(),
  travaux: recordDIds('travail', z.strictObject({ journees: z.int().nonnegative(), equipe: effectifDuLieuSchema.optional() })).optional(),
  jauges: recordDIds('jauge', etatDeJaugeSchema).optional(),
  notoire: z.strictObject({ ordre: z.int().nonnegative(), jour: z.int().nonnegative() }).optional(),
  solde: soldeSchema, chantier: z.strictObject({ sorte: idDe('serviceDeLieu'), jours: z.int().positive() }).optional(),
  complices: z.array(z.string().min(1)).min(1).optional(),
  refugies: z.strictObject({ origines: z.partialRecord(idDeLieuSchema, effectifDuLieuSchema), renvoi: z.number().optional() }).optional(),
  habitants: z.record(z.string().min(1), ecartDHabitantSchema).optional(),
  prisonniers: z.array(z.strictObject({
    id: z.string().min(1), faction: ref('faction'), depuis: z.number(), hommes: effectifDuLieuSchema,
    chef: z.strictObject({ lieu: idDeLieuSchema, poste: posteDuLieuSchema, nom: z.string().min(1), vie: vieDeChefSchema.optional() }).optional(),
    rancon: z.int().positive().optional(), essai: z.number().optional(),
  })).optional(),
  vivres: z.strictObject({
    rations: z.int().nonnegative(), faim: z.int().positive().optional(), tenueJusquA: z.int().optional(), sommee: z.number().optional(), offre: z.enum(CONDITIONS_DE_REDDITION).optional(), enfermee: z.literal(true).optional(),
  }).optional(),
});

/** Une ville gouvernée (`EtatDeJeu.villes`) à la frontière de la save. MyEdO/game#7769 */
const deliberationSchema = z.strictObject({ echeance: z.number(), dites: z.record(z.string(), z.string()).optional() });
const herosDesigneSchema = z.strictObject({ id: z.string().min(1) });
const etatDeVilleSchema = z.strictObject({
  caisse: z.int().nonnegative(), impot: niveauDImpotSchema.optional(), rues: soinDesRuesSchema.optional(), corvee: z.literal(true).optional(),
  affaires: recordDIds('affaireDeVille', deliberationSchema).optional(),
  tranchees: recordDIds('affaireDeVille', z.number()).optional(),
  scrutins: z.record(z.string(), deliberationSchema.extend({ candidat: herosDesigneSchema })).optional(),
  tenus: z.record(z.string(), z.array(herosDesigneSchema).min(1)).optional(),
  tentatives: z.record(z.string(), z.int().positive()).optional(), percees: z.record(z.string(), z.strictObject({ integrite: z.string(), revenu: z.number().positive().optional() })).optional(), proposition: z.number().optional(),
});

/** Le contrat d'une compagnie franche (`Compagnie.franche`) à la frontière de la save, à l'heure `maintenant`. AA 21 l.5 */
const francheSchema = (maintenant: number) => z.strictObject({
  capitaine: z.string().min(1).optional(), depuis: z.number().max(maintenant), jusqua: z.number().optional(), rejointe: z.number().max(maintenant).optional(), sansCapitaine: z.number().max(maintenant).optional(),
}).optional();

/** La tenue d'un lieu de la carte de l'état à la frontière de la save : celle d'un établissement, ses compagnies de
 *  départ, ses hommes en armes et leurs chefs de départ. MyEdO/game#5587 ; MyEdO/game#7672 */
const tenueDuLieuSchema = tenueDuNoeudSchema.extend({ compagnies: z.array(compagnieDeDepartSchema).optional(), site: siteDuLieuSchema.optional(), effectif: effectifDuLieuSchema.optional(), guet: guetDuLieuSchema.optional(),
  controle: ref('table', undefined, 'tiree').optional(), gouvernement: gouvernementSchema.optional(), chefs: chefsDuLieuSchema.optional() });

/** Une fouille close appartient à la rangée du site et ne s'y répète pas. La découverte d'un lieu reste attachée
 *  au site déclaré sur la carte, même lorsque celui-ci n'imposait pas de rangée. Lustria 84 l.9-11, l.44 */
const siteConnuSchema = z.strictObject({
  rangee: z.string(), surPiste: z.boolean(), closes: z.array(z.string()), vaincues: z.array(z.string()).min(1).optional(),
});
const visiteDuGroupeSchema = z.strictObject({ vague: z.number().int().positive().optional(), voieLibre: z.boolean().optional() });
const siteOuvertSchema = z.union([visiteDuGroupeSchema.extend({ lieu: z.string() }), visiteDuGroupeSchema.extend({ horsCarte: siteConnuSchema })]);

function sitesRefuses(data: DonneesDeSave, cat: Catalogue): boolean {
  /** Le site connu `site`, du lieu `lieu` s'il est sur la carte ; `null` : refusé. */
  const connu = (site: unknown, lieu?: string) => {
    const lecture = siteConnuSchema.safeParse(site);
    if (!lecture.success) return null;
    const { rangee, surPiste, closes, vaincues = [] } = lecture.data;
    const def = rangeeDeSite(rangee, cat);
    if (!def || new Set(closes).size !== closes.length || closes.some((f) => def.repetable || !def.fouilles.some((id) => id === f))) return null;
    if (new Set(vaincues).size !== vaincues.length || vaincues.some((f) => !entreeDe('activities', f, cat)?.defense || !def.fouilles.some((id) => id === f))) return null;
    if (lieu === undefined) return def;
    const pose = data.worldMap?.places.find((p) => p.id === lieu)?.site;
    return pose && (pose.rangee === undefined || pose.rangee === rangee) && (pose.surPiste ?? false) === surPiste ? def : null;
  };
  const sites = data.sitesVisites ?? {};
  if (Object.entries(sites).some(([lieu, site]) => !connu(site, lieu))) return true;
  if (data.site == null) return false;
  const ouvert = siteOuvertSchema.safeParse(data.site);
  if (!ouvert.success) return true;
  const def = 'lieu' in ouvert.data ? connu(new Map(Object.entries(sites)).get(ouvert.data.lieu), ouvert.data.lieu) : connu(ouvert.data.horsCarte);
  const { voieLibre, vague } = ouvert.data;
  return !def || (!!voieLibre && !def.fouilles.some((f) => vague !== undefined && entreeDe('activities', f, cat)?.defense === vague));
}

/** Le grief d'un objet (`ItemInstance.grief`) à la frontière de la save : son auteur (`GriefDeLObjet.auteur`) jugé par sa
 *  forme seule, une compagnie dissoute pouvant l'avoir pris. MyEdO/game#6501 ; MyEdO/game#7023 */
const griefSchema = z.strictObject({
  lese: z.string().optional(), poursuite: z.string(), site: z.string().optional(), depuis: z.number(), parti: z.literal(true).optional(),
  levees: z.int().nonnegative().optional(), auteur: z.string().min(1).optional(),
});

/** Pour qui l'armure est faite (`ItemInstance.mesures`) à la frontière de la save. ADE3 22 l.11-33 */
const mesuresSchema = z.strictObject({
  pour: z.strictObject({ id: z.string().min(1), taille: sizeCategorySchema }).optional(), essais: z.record(z.string().min(1), essaiDArmureSchema),
  ouvrage: z.int().positive().optional(),
});

/** Un jour de campagne (`dayIndex`) persisté : un entier positif ou nul. MyEdO/game#7023 */
const jourSchema = z.int().nonnegative();

/** Un objet d'un combattant, d'une possession, du navire de campagne ou du sol de `data` est-il refusé : son grief par sa porte (`griefSchema`), une
 *  puissance lésée absente du catalogue, une activité sans poursuite, ou un site hors de la carte de l'état ; le jour de
 *  son sujet (`ItemInstance.jourDuSujet`) par sa porte (`jourSchema`), sans sujet ou après le jour de la save ; ses
 *  mesures par la leur (`mesuresSchema`) ? Lustria 85 l.23-51 ; MyEdO/game#6501 ; MyEdO/game#7023 */
function objetsRefuses(data: DonneesDeSave, cat: Catalogue): boolean {
  const portes: Combatant[] = [];
  combattantsReecrits(data, (c) => {
    portes.push(c);
    return c;
  });
  const objets = [...portes.flatMap((c) => c.items ?? []), ...(data.possessions ?? []).flatMap(exemplairesDeLaPossession), ...(data.vessel?.pieces ?? []).map((p) => p.item), ...Object.values(data.objetsAuSol ?? {}).flat()];
  return objets.some(({ grief, spec, jourDuSujet, mesures }) => {
    if (mesures !== undefined && !mesuresSchema.safeParse(mesures).success) return true;
    if (jourDuSujet !== undefined && (!jourSchema.safeParse(jourDuSujet).success || spec === undefined || jourDuSujet > dayIndex(data.gameTime))) return true;
    if (grief === undefined) return false;
    const lu = griefSchema.safeParse(grief);
    return !lu.success || (lu.data.lese !== undefined && !entreeDe('factions', lu.data.lese, cat)) || !entreeDe('activities', lu.data.poursuite, cat)?.poursuite
      || (lu.data.site !== undefined && !data.worldMap?.places.some((p) => p.id === lu.data.site));
  });
}

/** Ce que le journal désigne (`Designe`, `engine/journal.ts`), à la frontière de la save. */
const designeSchema = z.strictObject({ id: z.string(), nom: z.string() });

/** Une rumeur (`noyau/rumeurs.ts`) à la frontière de la save : son porteur, et la compagnie dont elle parle, jugés par leur
 *  forme seule, comme l'auteur d'un grief. MSRC 40 l.176 ; MyEdO/game#7023 ; MyEdO/game#7128 */
const rumeurSchema = z.discriminatedUnion('genre', [
  z.strictObject({
    genre: z.literal('prix'), porteur: z.string().min(1), placeId: z.string(), biens: z.array(z.string()).min(1), mult: z.number().positive(),
    table: z.enum(TABLES_DE_RUMEURS), rangee: z.string(), sens: z.enum(SENS_DE_RUMEUR), jour: jourSchema,
  }),
  z.strictObject({ genre: z.literal('site'), porteur: z.string().min(1), neeA: z.string().optional(), jour: jourSchema, lieu: z.string(), fausse: z.literal(true).optional(), vue: z.literal(true).optional() }),
  z.strictObject({ genre: z.literal('detenteur'), porteur: z.string().min(1), neeA: z.string().optional(), jour: jourSchema, objet: designeSchema, compagnie: designeSchema, lieu: z.string() }),
  z.strictObject({ genre: z.literal('garnison'), porteur: z.string().min(1), neeA: z.string().optional(), jour: jourSchema, lieu: z.string(), hommes: z.int().nonnegative(), vue: z.literal(true).optional() }),
]);

/** Les rumeurs de `data` (`EtatDeJeu.rumeurs`) sont-elles refusées : par leur porte (`rumeurSchema`), entendues après le jour
 *  de la save, un Lieu hors de la carte de l'état, un site qui n'en est pas un, une garnison d'un lieu qui ne compte pas ses hommes ; pour celles de prix, un bien que le catalogue ne porte pas (`cargoes`), une rangée absente de sa table
 *  (`rangeeDeRumeur`) ou muette dans son sens (`biensDeLaRumeur`) ? MSRC 40 l.176 ; MyEdO/game#7023 ; MyEdO/game#7128 */
function rumeursRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const lues = z.array(rumeurSchema).safeParse(data.rumeurs);
  const enTable = ({ rangee, table, sens }: Extract<z.output<typeof rumeurSchema>, { genre: 'prix' }>) => {
    const lue = rangeeDeRumeur(rangee, table, cat);
    return lue !== undefined && biensDeLaRumeur(lue, sens) !== undefined;
  };
  const place = (id: string) => data.worldMap?.places.find((p) => p.id === id);
  return !lues.success || lues.data.some((r) => {
    if (r.jour > dayIndex(data.gameTime)) return true;
    if (r.genre === 'prix') return !place(r.placeId) || !r.biens.every((b) => entreeDe('cargoes', b, cat)) || !enTable(r);
    return !place(r.lieu) || (r.neeA !== undefined && !place(r.neeA)) || (r.genre === 'site' && !place(r.lieu)?.site) || (r.genre === 'garnison' && !place(r.lieu)?.effectif);
  });
}

/** Un lot de cargaison (`CargoLot`), au fret d'un lieu ou chez un porteur, à la frontière de la save. Lustria 86 l.40 ;
 *  MyEdO/game#5480 ; MyEdO/game#7473 */
const lotSchema = z.strictObject({
  uid: z.string().min(1), cargoId: z.string().min(1), enc: z.number().positive(), basePriceGold: z.number().nonnegative(),
  nature: z.string().optional(), papiers: z.string().optional(),
  achat: z.strictObject({ lieu: idDeLieuSchema, jour: jourSchema, prixGold: z.number().nonnegative() }).optional(),
  refus: z.strictObject({ lieu: idDeLieuSchema, jour: jourSchema }).optional(), passe: idDeLieuSchema.optional(),
});

/** Les lots `lots` passent-ils leur porte (`lotSchema`), leur marchandise (`cargoes`) et leurs natures (`contrebande.json`)
 *  au catalogue de la partie ? */
function lotsAdmis(lots: unknown, cat: Catalogue): boolean {
  const lus = z.array(lotSchema).safeParse(lots);
  const { natures } = cat['contrebande.json'];
  return lus.success && lus.data.every((l) => entreeDe('cargoes', l.cargoId, cat)
    && [l.nature, l.papiers].every((id) => id === undefined || natures.some((n) => n.id === id)));
}

/** La cargaison d'un porteur de `data`, cale du navire de campagne ou vrac d'une possession, est-elle refusée (`lotsAdmis`) ?
 *  MyEdO/game#7473 */
const cargaisonsRefusees = (data: DonneesDeSave, cat: Catalogue): boolean =>
  [data.vessel?.cargo, ...(data.possessions ?? []).map((p) => p.cargo)].some((lots) => lots !== undefined && !lotsAdmis(lots, cat));

/** Une pièce du navire de campagne ou d'un véhicule possédé de `data` est-elle d'un engin, ou son coffre d'une munition, que le catalogue ne porte
 *  pas, ou en quantité qui n'est pas un entier positif ? MDG 57 l.45-59 */
const piecesRefusees = ({ vessel, possessions }: DonneesDeSave, cat: Catalogue): boolean => [vessel, ...(possessions ?? [])].flatMap((x) => (x && 'pieces' in x && x.pieces) || []).some(({ item, ammo }) =>
  !entreeDe('siegeEngines', item.trappingId, cat) || (ammo ?? []).some((m) => !entreeDe('trappings', m.trappingId, cat) || !z.int().positive().safeParse(m.qty).success));

/** L'échange de ravitaillement d'un lieu (`EtatDeJeu.ravitaillementEchange`) à la frontière de la save : un entier non
 *  nul. Lustria 86 l.37, l.40 ; MyEdO/game#5480 */
const echangeDuLieuSchema = z.int().refine((n) => n !== 0);

/** Le mécène d'un lieu (`EtatDeJeu.mecenes`) à la frontière de la save : la Faveur qu'on lui doit. Lustria 86 l.38 ;
 *  MyEdO/game#5480 */
const meceneDuLieuSchema = z.strictObject({ faveur: z.string().min(1) });

/** L'état de la terre d'un lieu (`EtatDeJeu.terre`) à la frontière de la save : la minute où finit chacun. RM 48 l.67 */
const etatsPosesDuLieuSchema = z.partialRecord(etatPoseAuLieuSchema, z.int().nonnegative());

/** Les états tenus par lieu de `data` sont-ils refusés : un lieu absent de la carte de l'état, ou une valeur refusée par
 *  sa porte : un lot du fret par la porte des lots (`lotsAdmis`), un échange
 *  de ravitaillement (`echangeDuLieuSchema`), un mécène (`meceneDuLieuSchema`) dont la Faveur est de la partie, une ruine
 *  annoncée, un chantier dont la sorte ne se bâtit pas, un blocus ou un Guet renforcé autre que `true`, une recherche de contrebande d'un jour à venir, une jungle qui n'est pas un entier positif, une région corrompue absente de la carte ou d'une nature qui n'est pas une corruption, une terre (`etatsPosesDuLieuSchema`) ; ou une Faveur contractée en un
 *  lieu absent de la carte ? Lustria 87 l.15, l.75, l.83, l.91 ; DSLF 084 l.18 */
function etatsParLieuRefuses(data: DonneesDeSave, cat: Catalogue): boolean {
  const lieux = data.worldMap?.places ?? [];
  if ((data.favors ?? []).some((f) => f.lieu !== undefined && !lieux.some((p) => p.id === f.lieu))) return true;
  const refuse = <V>(etat: Readonly<Record<string, V>> | undefined, admise: (v: V) => boolean) =>
    Object.entries(etat ?? {}).some(([lieu, v]) => !lieux.some((p) => p.id === lieu) || !admise(v));
  return refuse(data.fretDesLieux, (lots) => lotsAdmis(lots, cat))
    || refuse(data.ravitaillementEchange, (n) => echangeDuLieuSchema.safeParse(n).success)
    || refuse(data.mecenes, (m) => meceneDuLieuSchema.safeParse(m).success && (data.favors ?? []).some((f) => f.id === m.faveur && f.sens === 'due'))
    || refuse(data.ruinesAnnoncees, (v) => v === true)
    || refuse(data.blocus, (v) => v === true)
    || refuse(data.guetRenforce, (v) => v === true)
    || refuse(data.postesDesLieux, (e) => parserSousCatalogue(etatDesPostesSchema, e, cat).success && (!e.chantier || !!entreeDe('lieuxServices', e.chantier.sorte, cat)?.construction) && Object.keys(e.refugies?.origines ?? {}).every((origine) => lieux.some((p) => p.id === origine))
      && Object.keys(e.jauges ?? {}).every((id) => ['lieu', 'pays'].includes(jaugeDuCatalogue(id, cat).porteur)))
    || refuse(data.villes, (e) => parserSousCatalogue(etatDeVilleSchema, e, cat).success)
    || Object.entries(data.villes ?? {}).some(([lieu, v]) => [...Object.keys(v?.scrutins ?? {}), ...Object.keys(v?.tenus ?? {})]
      .some((siege) => !lieux.find((p) => p.id === lieu)?.gouvernement?.sieges.some((x) => x.id === siege))
      || Object.values(v?.percees ?? {}).some((x) => !findEffectTableById(INTEGRITE, cat).entries.some((r) => r.id === x.integrite)))
    || refuse(data.recherchesDuMilieu, (jour) => jourSchema.safeParse(jour).success && jour <= dayIndex(data.gameTime))
    || refuse(data.marchandagesDesLieux, (e) => z.record(z.string(), z.strictObject({ jour: jourSchema.max(dayIndex(data.gameTime)), achat: z.number(), vente: z.number() })).safeParse(e).success)
    || Object.entries(data.regionsCorrompues ?? {}).some(([region, nature]) => !data.worldMap?.regions?.some((r) => r.id === region) || findArcanePhenomenonById(nature, cat)?.kind !== 'corruption')
    || refuse(data.etatsPosesDesLieux, (e) => etatsPosesDuLieuSchema.safeParse(e).success)
    || refuse(data.jungle, (n) => z.int().positive().safeParse(n).success);
}

/** Une Entreprise (`EtatDeJeu.entreprises`) à la frontière de la save : ce que chaque héros y a investi, sa dette (sa
 *  majoration, ce que refuse son débiteur, la minute d'où elle court, son facteur, son niveau suspendu), la Source que relève au choix
 *  chaque niveau (clé : le niveau), ce que ses Événements posent pour la période et sur le Statut de ses Sources, les
 *  Sources prises à l'interlude précédent, ses Sources inventées (leur nom, leur borne, le héros à qui elles sont
 *  ouvertes), le modificateur de ses Tests de gain, les suites de ses Événements, la Compétence de son atelier et le compte de ses biens.
 *  ADE3 11 l.19 ;
 *  ADE3 06 l.22-24, l.46 ; ADE3 07 l.13, l.23, l.27, l.29 ; ADE3 09 ; ADE3 14 l.37 ; ADE3 17 l.37 ; ADE3 18 l.27, l.31 */
const entrepriseSchema = z.strictObject({
  investi: z.record(z.string().min(1), z.int().nonnegative()),
  dette: z.strictObject({
    montant: z.int().positive(), creancier: z.string().min(1), impayes: z.int().nonnegative(), majoration: z.int().min(2).optional(),
    refus: refusDeLaDetteSchema.optional(), depuis: z.int().nonnegative().optional(), facteur: z.int().min(2).optional(), niveauSuspendu: z.literal(true).optional(),
  }).optional(),
  relevesChoisis: z.record(z.string().regex(/^[1-9]\d*$/), z.string().min(1)).optional(),
  periode: z.array(z.strictObject({ op: z.looseObject({ op: z.string().min(1) }), jusqua: z.enum(['cloture', 'aventure', 'epuisement']) })).min(1).optional(),
  relevesDeStatut: z.array(z.strictObject({ source: z.string().min(1).optional(), standing: z.int().refine((n) => n !== 0), jusqua: z.enum(['cloture', 'aventure', 'durable']) })).min(1).optional(),
  dernieresPrises: z.array(z.strictObject({ heroId: z.string().min(1), source: z.string().min(1) })).min(1).optional(),
  sourcesInventees: z.array(z.strictObject({
    id: z.string().min(1), tests: champsDeSourceNeuve.tests, statut: statutSchema, label: z.string().min(1).optional(),
    jusqua: z.enum(['cloture', 'aventure']).optional(), heroId: z.string().min(1).optional(),
  })).min(1).optional(),
  modDeGain: z.strictObject({ mod: z.int(), rangee: z.string().min(1) }).optional(),
  suites: z.array(z.union([
    z.strictObject({ rangee: z.string().min(1), heroId: z.string().min(1), moment: z.literal('interludeSuivant'), duTireur: z.literal(true).optional() } satisfies ChampsDe<Extract<SuiteDEntreprise, { moment: 'interludeSuivant' }>>),
    z.strictObject({ rangee: z.string().min(1), heroId: z.string().min(1), moment: z.literal('chaqueInterlude') } satisfies ChampsDe<Extract<SuiteDEntreprise, { moment: 'chaqueInterlude' }>>),
    z.strictObject({ rangee: z.string().min(1), apres: z.string().min(1) }),
  ])).min(1).optional(),
  competence: refOuSpec('skill').optional(),
  inventaire: z.strictObject({ pieces: z.int().nonnegative(), perdus: z.int().nonnegative() }).optional(),
});

/** L'Entreprise `e` porte-t-elle une suite dont la rangée n'est d'aucune table du catalogue, dont la table `apres` n'y est
 *  pas, ou dont le tireur, comme celui d'une Source inventée, n'est pas son investisseur ? ADE3 17 l.37 ; ADE3 18 l.31 */
const suitesRefusees = (e: z.output<typeof entrepriseSchema>, cat: Catalogue): boolean =>
  (e.suites ?? []).some((x) => !rangeesNommees(cat).some((r) => r.rangee.id === x.rangee)
    || ('apres' in x ? !entreeDe('effectTables', x.apres, cat) : !(x.heroId in e.investi)))
  || (e.sourcesInventees ?? []).some((x) => x.heroId !== undefined && !(x.heroId in e.investi));

/** Les Entreprises de `data` sont-elles refusées : une clé qui ne désigne aucun établissement de la carte de l'état dont la
 *  sorte porte un crédit, une Entreprise refusée par sa porte (`entrepriseSchema`), ou la Compétence d'un atelier qu'aucun
 *  niveau de sa sorte n'offre (`competencesDeLAtelier`) ? ADE3 06 l.24 ; ADE3 11 l.19 */
function entreprisesRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const aCredit = new Map((data.worldMap?.places ?? []).flatMap((p) => (p.services ?? []).flatMap((sv) => {
    const niveaux = entreeDe('lieuxServices', sv.kind.id, cat)?.niveaux;
    return niveaux?.some((n) => n.credit) ? [[cleDuNoeud({ lieu: p.id, etablissement: sv.id }), niveaux] as const] : [];
  })));
  return Object.entries(data.entreprises ?? {}).some(([cle, e]) => {
    const lue = parserSousCatalogue(entrepriseSchema, e, cat);
    if (!aCredit.has(cle) || !lue.success || suitesRefusees(lue.data, cat)) return true;
    const { competence } = lue.data;
    return competence !== undefined && !(aCredit.get(cle) ?? []).some((n) => competencesDeLAtelier(n.apporte?.atelier, cat).some((x) => refCouvre(x, competence)));
  });
}

/** L'Entreprise de départ d'un combattant (`Combatant.entrepriseDeDepart`) à la frontière de la save. ADE3 06 l.20, l.24 */
const entrepriseDeDepartSchema = z.strictObject({ sorte: z.string().min(1), apport: z.int().nonnegative(), creancier: z.string().min(1).optional(), competence: refOuSpec('skill').optional() });

/** Une Entreprise de départ que porte un combattant de `data` est-elle refusée : par sa porte (`entrepriseDeDepartSchema`),
 *  ou parce qu'elle ne se fonde pas sous `cat` (`refusDeLEntrepriseDeDepart`) ? ADE3 06 l.20, l.24 */
function entreprisesDeDepartRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const portes: Combatant[] = [];
  combattantsReecrits(data, (c) => {
    portes.push(c);
    return c;
  });
  return portes.some(({ entrepriseDeDepart: e }) => e !== undefined && (!parserSousCatalogue(entrepriseDeDepartSchema, e, cat).success || refusDeLEntrepriseDeDepart(e, cat) !== null));
}

const bienDInterludeSchema = z.strictObject({
  bienEnJeu: refDeLieuEtatSchema.optional(), biensTires: z.array(z.string()).optional(),
  contactEnJeu: z.strictObject({ sorte: z.string(), lieu: z.string() }).optional(), contactsTires: z.array(z.string()).optional(), tablesTirees: z.array(z.string()).optional(),
});

/** L'événement tiré d'un héros d'intermède (`InterludeHeroState.evenement`) à la frontière de la save : sa table, au
 *  catalogue de la partie, et son jet, un entier dans les faces du dé de la table ; et le héros qui a inversé son jet cet
 *  interlude (`InterludeState.inversion`), un héros de l'intermède ou de la période `periode` qu'il poursuit ; l'établissement dont l'Événement se joue (`bienEnJeu`) et
 *  les clés de ceux qui en ont tiré un (`biensTires`), de même des Contacts (`contactEnJeu`, `contactsTires`), et les tables
 *  que le groupe a tirées (`tablesTirees`).
 *  La période entre deux aventures garde les mêmes. Lustria 86 l.100 ; Lustria 87 l.7 ; MyEdO/game#5480 ; DSLF 053 l.9 ; DSLF 060 l.5 */
function evenementsDInterludeRefuses(itl: DonneesDeSave['interlude'] | DonneesDeSave['entreDeuxAventures'], cat: Catalogue, periode?: DonneesDeSave['entreDeuxAventures']): boolean {
  const inversion = itl?.inversion;
  if (inversion !== undefined && ![itl, periode].some((x) => Object.prototype.hasOwnProperty.call(x?.perHero ?? {}, inversion))) return true;
  const { bienEnJeu, biensTires, contactEnJeu, contactsTires, tablesTirees }: Partial<Pick<InterludeState, 'bienEnJeu' | 'biensTires' | 'contactEnJeu' | 'contactsTires' | 'tablesTirees'>> = itl ?? {};
  if (!bienDInterludeSchema.safeParse({ bienEnJeu, biensTires, contactEnJeu, contactsTires, tablesTirees }).success) return true;
  return Object.values(itl?.perHero ?? {}).some((st) => {
    if (!z.array(z.string()).optional().safeParse(st?.sejours).success) return true;
    const ev = st?.evenement;
    if (!ev) return false;
    if (!entreeDe('effectTables', ev.tableId, cat)) return true;
    return !Number.isInteger(ev.roll) || ev.roll < 1 || ev.roll > facesDuDe(effectTableDie(ev.tableId, cat));
  });
}

/** La période entre deux aventures (`EtatDeJeu.entreDeuxAventures`) s'est-elle ouverte à une minute qui n'est pas passée. MyEdO/game#7026 */
const periodeRefusee = ({ entreDeuxAventures: periode, gameTime }: DonneesDeSave): boolean => !!periode && !(Number.isInteger(periode.ouverte) && periode.ouverte <= gameTime);

/** Les états d'Étape de `data` sont-ils refusés : celui du plan du groupe (`travelPlan`) par la forme de ses champs
 *  (`champsDeLEtatDEtape`), lui ou celui d'un trajet du tour incohérent (`etatDEtapeIncoherent`) à l'effectif de sa
 *  compagnie, réserve comprise. MyEdO/game#7127 */
function etatsDEtapeRefuses(data: DonneesDeSave): boolean {
  const effectif = (compagnie: string) => new Set([
    ...(compagnie === data.compagnieDuGroupe ? data.party : []),
    ...(data.compagnies ?? []).filter((c) => c.id === compagnie).flatMap((c) => c.reserve.map((m) => m.heros)),
  ].map((h) => h.id));
  const plan = data.travelPlan && z.looseObject(champsDeLEtatDEtape).safeParse(data.travelPlan);
  if (plan && (!plan.success || etatDEtapeIncoherent(plan.data, effectif(data.compagnieDuGroupe)))) return true;
  return Object.entries(data.tourDeCampagne?.trajets ?? {}).some(([compagnie, tr]) => tr !== undefined && etatDEtapeIncoherent(tr, effectif(compagnie)));
}

/** Un ordre du tour (`OrdreDeCampagne`) à la frontière de la save, un schéma par verbe. MyEdO/game#5753 */
const ORDRES_DU_TOUR = {
  tenir: z.strictObject({ verbe: z.literal('tenir'), occupee: z.literal(true).optional() }),
  travailler: z.strictObject({ verbe: z.literal('travailler') }),
  rejoindre: z.strictObject({ verbe: z.literal('rejoindre') }),
  assaillir: z.strictObject({ verbe: z.literal('assaillir') }),
  embusquer: z.strictObject({ verbe: z.literal('embusquer'), route: z.string().optional(), lieu: idDeLieuSchema.optional() }).refine((o) => (o.route === undefined) !== (o.lieu === undefined)),
  sortir: z.strictObject({ verbe: z.literal('sortir'), lieu: idDeLieuSchema }),
  camper: z.strictObject({ verbe: z.literal('camper'), lieu: idDeLieuSchema }),
  reperer: z.strictObject({ verbe: z.literal('reperer'), lieu: idDeLieuSchema }),
  infiltrer: z.strictObject({ verbe: z.literal('infiltrer'), lieu: idDeLieuSchema }),
  pister: z.strictObject({ verbe: z.literal('pister'), proie: z.string() }),
  deplacer: z.strictObject({ verbe: z.literal('deplacer'), route: z.string(), vers: refDeLieuEtatSchema, mode: z.string(), heuresParJour: z.int().positive().optional(), bateau: z.string().optional() }),
} satisfies { [V in OrdreDeCampagne['verbe']]: z.ZodType<{ verbe: V }> };

/** Un schéma par champ de `T`, les optionnels compris : un champ neuf du type s'écrit aussi à la frontière de la save. */
type ChampsDe<T> = { [K in keyof T]-?: z.ZodType };

const champsDeLaRencontre = {
  camps: z.tuple([z.array(z.string()), z.array(z.string())], z.array(z.string())), fait: z.int().nonnegative(),
  enfuis: z.array(z.string()).optional(), introductions: z.array(z.string()).optional(),
  issues: z.array(z.enum(['victoire', 'defaite', 'fuite', 'impasse'] as const satisfies IssuesDuTour)).optional(), vaincus: z.array(z.array(z.string())).optional(), auxPrises: z.boolean().optional(),
};

/** Le tour de campagne (`EtatDeJeu.tourDeCampagne`) à la frontière de la save. MyEdO/game#5753 */
const tourDeCampagneSchema = z.strictObject({
  numero: z.int().positive(),
  debut: z.number(),
  graine: z.int().nonnegative(),
  ordres: z.record(z.string(), z.discriminatedUnion('verbe', [ORDRES_DU_TOUR.tenir, ORDRES_DU_TOUR.travailler, ORDRES_DU_TOUR.rejoindre, ORDRES_DU_TOUR.assaillir, ORDRES_DU_TOUR.embusquer, ORDRES_DU_TOUR.reperer, ORDRES_DU_TOUR.infiltrer, ORDRES_DU_TOUR.pister, ORDRES_DU_TOUR.sortir, ORDRES_DU_TOUR.camper, ORDRES_DU_TOUR.deplacer])),
  trajets: z.record(z.string(), z.strictObject({
    route: z.string(), mode: z.string(), depuis: refDeLieuEtatSchema, vers: refDeLieuEtatSchema, depart: z.number(), heures: z.number().positive(), H: z.number().positive(), arrivee: z.number(),
    aConfronterDepuis: z.number(), tranchesJugees: z.int().nonnegative(), faitDuDepart: z.int().nonnegative(), ...champsDeLEtatDEtape,
    contourne: z.literal(true).optional(),
    piste: z.strictObject({ routes: z.array(z.string()).min(1), apres: z.number() }).optional(), bateau: z.string().optional(),
    assaillants: z.array(z.strictObject({ profil: ref('creature'), effectif: z.int().positive(), gabarits: z.array(gabaritAppliqueSchema).min(1).optional() })).min(1).optional(),
    surpris: z.literal(true).optional(),
    victoire: sceneFlowSchema.optional(),
  }).refine(({ depart, arrivee, aConfronterDepuis }) => depart < arrivee && depart <= aConfronterDepuis)),
  rencontres: z.array(z.union([
    z.strictObject({ lieu: refDeLieuEtatSchema, rixe: z.literal(true).optional(), rase: z.literal(true).optional(), ...champsDeLaRencontre } satisfies ChampsDe<Extract<RencontreDuTour, { camps: unknown; lieu: unknown }>>),
    z.strictObject({ route: z.string(), minute: z.number(), surpris: z.literal(true).optional(), victoire: z.strictObject({ compagnie: z.string(), flow: sceneFlowSchema }).optional(), ...champsDeLaRencontre } satisfies ChampsDe<Extract<RencontreDuTour, { route: unknown }>>),
    z.strictObject({ visite: z.string(), lieu: refDeLieuEtatSchema, minute: z.number(), fait: z.int().nonnegative() } satisfies ChampsDe<Extract<RencontreDuTour, { visite: unknown }>>),
  ])),
  mainRendue: z.literal(true).optional(),
  disperses: z.array(z.strictObject({ lieu: idDeLieuSchema, hommes: effectifDuLieuSchema })).optional(),
} satisfies Record<keyof NonNullable<DonneesDeSave['tourDeCampagne']>, z.ZodType>).nullable();

/** Les détenus (`EtatDeJeu.detenus`) à la frontière de la save. MyEdO/game#7420 */
const detenusSchema = z.array(z.union([z.strictObject({
  heros: z.looseObject({ id: z.string() }), compagnie: z.string(), depuis: z.number(), terme: z.number().optional(), horsDuMonde: z.literal(true),
}), z.strictObject({
  heros: z.looseObject({ id: z.string() }), compagnie: z.string(), lieu: refDeLieuEtatSchema, geole: geoleSchema, gravite: graviteSchema, depuis: z.number(),
  terme: z.number().optional(), amende: z.int().positive().optional(),
  ensuite: z.array(z.strictObject({ geole: geoleSchema, jours: z.int().positive().optional(), amende: z.int().positive().optional(), puis: z.array(z.looseObject({ op: z.string() })).optional() })).optional(),
  homme: ref('creature', { poste: posteDuLieuSchema }).optional(), captif: z.strictObject({ gardien: z.string().optional() }).optional(), essai: z.number().optional(),
}).refine((d) => d.terme === undefined || d.amende === undefined)]));

/** Le casier d'un héros (`Combatant.casier`) à la frontière de la save. MyEdO/game#7420 */
const casierSchema = z.strictObject({
  gravite: graviteSchema.optional(), flagrant: z.literal(true).optional(), contrebande: z.literal(true).optional(), condamnations: z.int().positive().optional(), horsLaLoi: z.array(z.string()).optional(),
  mandats: z.array(z.strictObject({ lieu: z.string(), vivant: z.int().positive(), mort: z.int().positive().optional(), gravite: graviteSchema.optional(), poseur: z.string().optional(), placarde: z.literal(true).optional() })).optional(),
});

/** Les enfants d'un héros (`Combatant.enfants`) à la frontière de la save. LDB 43 l.50 */
const enfantsSchema = z.array(z.strictObject({
  concuLe: z.number(), terme: z.number(), avec: z.strictObject({ id: z.string().min(1), nom: z.string() }), mere: z.string().min(1),
  neLe: z.number().optional(), sexe: z.enum(['M', 'F']).optional(), longevite: z.number().positive().optional(),
}).refine((e) => (e.neLe === undefined) === (e.sexe === undefined)));

/** Les Contacts d'un héros (`Combatant.contacts`) à la frontière de la save. MyEdO/game#7420 */
const contactsSchema = z.array(z.strictObject({
  sorte: z.string(), lieu: idDeLieuSchema, service: serviceDuContactSchema, relation: relationDuContactSchema, absentJusqua: z.number().optional(), suiviJusqua: z.number(),
  recel: z.strictObject({ mois: z.int(), brass: z.int().min(1) }).optional(),
}));

/** Les Contacts d'un héros placé de `data` sont-ils refusés : leur forme, une sorte que le catalogue ne porte pas, un lieu
 *  absent de la carte de l'état (`resolu`), ou deux de la même sorte au même lieu ? MyEdO/game#7420 */
function contactsRefuses(data: DonneesDeSave, resolu: (ref: RefDeLieu) => boolean, cat: Catalogue): boolean {
  return herosPlaces({ party: data.party ?? [], compagnies: data.compagnies ?? [], detenus: data.detenus }).some((h) => {
    if (h.contacts === undefined) return false;
    const lus = contactsSchema.safeParse(h.contacts);
    return !lus.success || lus.data.some((c, i) => !entreeDe('contacts', c.sorte, cat) || !resolu({ lieu: c.lieu }) || lus.data.findIndex((x) => memeContact(x, c)) !== i);
  });
}

/** L'expert d'un héros placé de `data` (`Combatant.expertConnu`) est-il refusé : sa forme, un profil ou une carrière que le
 *  catalogue ne porte pas ? MyEdO/game#7489 */
const expertsRefuses = (data: DonneesDeSave, cat: Catalogue): boolean =>
  herosPlaces({ party: data.party ?? [], compagnies: data.compagnies ?? [], detenus: data.detenus })
    .some((h) => !parserSousCatalogue(expertConnuSchema.optional(), h.expertConnu, cat).success);

/** L'archive des faits du tour (`EtatDeJeu.faitsDuTour`) à la frontière de la save : chaque fait à son rang entier, d'un genre
 *  de `FaitDuTour`, à son numéro de tour, à une `origine` entière sur un départ, une arrivée, une issue et
 *  les trois faits d'une expédition, sur eux seuls, et au grief ou à la prétention qui cause une levée, sur elle seule. MyEdO/game#7008,
 *  MyEdO/game#7014, MyEdO/game#6501 */
const faitsDuTourSchema = z.array(z.strictObject({
  rang: z.int().nonnegative(),
  fait: z.looseObject({
    genre: z.enum({ construction: 'construction', 'solde-du-lieu': 'solde-du-lieu', ordre: 'ordre', approche: 'approche', 'siege-d-une-place': 'siege-d-une-place', depart: 'depart', arrivee: 'arrivee', rencontre: 'rencontre', issue: 'issue', croisement: 'croisement', defense: 'defense', coffre: 'coffre', eclaireur: 'eclaireur', fouille: 'fouille', piste: 'piste', repli: 'repli', 'plans-suivis': 'plans-suivis', 'hommes-equipes': 'hommes-equipes', prise: 'prise', mort: 'mort', dissolution: 'dissolution', levee: 'levee', rumeur: 'rumeur', cloture: 'cloture', 'objectif-rempli': 'objectif-rempli', 'objectif-echoue': 'objectif-echoue', 'objectif-revele': 'objectif-revele', 'expedition-partie': 'expedition-partie', 'expedition-rentree': 'expedition-rentree', 'expedition-perdue': 'expedition-perdue', 'grief-deplace': 'grief-deplace', 'grief-eteint': 'grief-eteint', 'contrat-offert': 'contrat-offert', oubli: 'oubli', 'reponse-rentree': 'reponse-rentree', 'bras-de-fer': 'bras-de-fer', delit: 'delit', chasse: 'chasse', embuscade: 'embuscade', rapport: 'rapport', pertes: 'pertes', 'garnison-repliee': 'garnison-repliee', 'garnison-rejointe': 'garnison-rejointe', 'equipe-rentree': 'equipe-rentree', 'poste-vacant': 'poste-vacant', 'poste-pris': 'poste-pris', releve: 'releve', aguerris: 'aguerris', 'recrues-formees': 'recrues-formees', 'travail-fini': 'travail-fini', 'humeur-du-lieu': 'humeur-du-lieu', entente: 'entente', politique: 'politique', 'loyaute-d-un-chef': 'loyaute-d-un-chef', defection: 'defection', accord: 'accord', franche: 'franche', 'affaire-tranchee': 'affaire-tranchee', 'siege-de-ville': 'siege-de-ville', prisonniers: 'prisonniers', solde: 'solde', 'troupe-partie': 'troupe-partie', 'pays-du-lieu': 'pays-du-lieu', refugies: 'refugies', deserteurs: 'deserteurs', 'bande-partie': 'bande-partie' } satisfies { [G in FaitDuTour['genre']]: G }),
    numero: z.int().positive(),
    origine: z.int().nonnegative().optional(),
    grief: z.strictObject({ objet: designeSchema, poursuite: designeSchema }).optional(),
    pretention: z.strictObject({ lieu: designeSchema, tenante: designeSchema }).optional(),
  }).refine(({ genre, origine }) => (origine !== undefined) === ['depart', 'arrivee', 'issue', 'expedition-partie', 'expedition-rentree', 'expedition-perdue'].includes(genre))
    .refine(({ genre, grief, pretention }) => (grief === undefined && pretention === undefined) || genre === 'levee'),
}));

/** Le tour de campagne de `data` est-il refusé : l'archive de ses faits (`faitsDuTourSchema`) à rangs non strictement
 *  croissants ou atteignant `lignesAuJournal`, une origine d'un fait archivé, le fait du départ d'un trajet
 *  (`TrajetDuTour.faitDuDepart`) ou le fait d'une rencontre (`RencontreDuTour.fait`) qui ne résout dans cette archive à aucun
 *  rang (MyEdO/game#7008), sa forme (`tourDeCampagneSchema`, un trajet qui arrive avant son départ
 *  ou se confronte d'avant), une compagnie qu'il nomme (ordre, trajet, camp d'une rencontre, visite) absente de la save,
 *  un lieu qu'il nomme (ordre, trajet, rencontre, visite) qui ne désigne aucun nœud de la carte de l'état (`resolu`), une
 *  route qu'il nomme (ordre, trajet, rencontre en chemin) absente de cette carte, un trajet parti dans l'avenir ou
 *  dont les lieux ne sont pas les deux bouts de sa route, un ordre ou un trajet à un mode que sa route ne dessert pas
 *  (`modeDesservi`, qui juge aussi le mode lui-même) et qu'aucun bateau de la save ne mène (`TrajetDuTour.bateau`), ou un ordre de marche à une allure que cette carte refuse (`allureRefusee`) ? MyEdO/game#5753,
 *  MyEdO/game#5585, MyEdO/game#5803, MyEdO/game#5956, MyEdO/game#5894, MyEdO/game#7015 */
function tourRefuse(data: DonneesDeSave, resolu: (ref: RefDeLieu) => boolean, cat: Catalogue): boolean {
  const archive = faitsDuTourSchema.safeParse(data.faitsDuTour);
  if (!archive.success) return true;
  const rangs = new Set(archive.data.map(({ rang }) => rang));
  if (archive.data.some(({ rang }, i) => rang >= data.lignesAuJournal || (i > 0 && rang <= archive.data[i - 1]!.rang))
    || !archive.data.every(({ fait }) => fait.origine === undefined || rangs.has(fait.origine))) return true;
  const lu = parserSousCatalogue(tourDeCampagneSchema, data.tourDeCampagne, cat);
  if (!lu.success) return true;
  if (!lu.data) return false;
  const { ordres, trajets, rencontres, disperses = [] } = lu.data;
  if (![...Object.values(trajets).flatMap((t) => (t ? [t.faitDuDepart] : [])), ...rencontres.map((r) => r.fait)].every((rang) => rangs.has(rang))) return true;
  const compagnies = new Set((data.compagnies ?? []).map((c) => c.id));
  const nommees = [...Object.keys(ordres), ...Object.values(ordres).flatMap((o) => (o?.verbe === 'pister' ? [o.proie] : [])), ...Object.keys(trajets), ...rencontres.flatMap((r) => ('visite' in r ? [r.visite] : [...r.camps, ...(r.vaincus ?? [])].flat()))];
  const lieux = [
    ...Object.values(ordres).flatMap((o) => (o?.verbe === 'deplacer' ? [o.vers] : o && 'lieu' in o && o.lieu !== undefined ? [{ lieu: o.lieu }] : [])),
    ...Object.values(trajets).flatMap((t) => (t ? [t.depuis, t.vers] : [])),
    ...rencontres.flatMap((r) => ('lieu' in r ? [r.lieu] : [])),
    ...disperses,
  ];
  const routes = new Map((data.worldMap?.routes ?? []).map((r) => [r.id, r]));
  const trajetIncoherent = Object.values(trajets).some((t) => {
    const route = t && routes.get(t.route);
    const deBoutEnBout = (de: string, a: string) => t?.depuis.lieu === de && t.vers.lieu === a;
    return t && (t.depart > data.gameTime || (route && !deBoutEnBout(route.a.id, route.b.id) && !deBoutEnBout(route.b.id, route.a.id)));
  });
  const voyages = [
    ...Object.values(ordres).flatMap((o) => (o?.verbe === 'deplacer' ? [o] : [])),
    ...Object.values(trajets).flatMap((t) => (t ? [t] : [])),
  ];
  const routesNommees = [...voyages.map((v) => v.route), ...Object.values(trajets).flatMap((t) => t?.piste?.routes ?? []), ...Object.values(ordres).flatMap((o) => (o?.verbe === 'embusquer' && o.route !== undefined ? [o.route] : [])), ...rencontres.flatMap((r) => ('lieu' in r ? [] : [r.route]))];
  const modeNonDesservi = voyages.some((v) => {
    const route = routes.get(v.route);
    if (v.bateau !== undefined) return !(data.possessions ?? []).some((q) => q.uid === v.bateau && q.nature === 'navire' && !q.destroyed && q.vehicleId === v.mode);
    return route !== undefined && !modeDesservi(route, v.mode) && !('depart' in v && v.mode === 'pied' && seNavigue(route, cat));
  });
  const allureRefuseeParLaCarte = Object.values(ordres)
    .some((o) => o?.verbe === 'deplacer' && o.heuresParJour !== undefined && allureRefusee(o.heuresParJour, data.worldMap ?? null));
  return !nommees.every((id) => compagnies.has(id)) || !lieux.every(resolu) || !routesNommees.every((id) => routes.has(id)) || trajetIncoherent
    || modeNonDesservi || allureRefuseeParLaCarte;
}

/** Les détenus de `data` (`EtatDeJeu.detenus`) sont-ils refusés : leur forme, un terme et une amende ensemble, une détention
 *  datée à venir, une geôle qui ne désigne aucun nœud de la carte de l'état (`resolu`), une compagnie ou un gardien absents de la save, un
 *  héros placé deux fois, le casier d'un héros placé (`Combatant.casier`), ses enfants (`Combatant.enfants`) ou les lieux de ses Revenus interdits
 *  (`Combatant.revenusInterditsAux`) hors de leur forme, un terme à venir sans son effet
 *  programmé (`ScheduledEffect.detenu`), ou l'effet du terme d'un héros qui n'est pas détenu ? MyEdO/game#7420 */
function detenusRefuses(data: DonneesDeSave, resolu: (ref: RefDeLieu) => boolean): boolean {
  const lus = detenusSchema.safeParse(data.detenus);
  if (!lus.success) return true;
  const compagnies = new Set((data.compagnies ?? []).map((c) => c.id));
  const places = herosPlaces({ party: data.party ?? [], compagnies: data.compagnies ?? [], detenus: data.detenus });
  const termes = new Set((data.scheduledEffects ?? []).flatMap((e) => e.detenu ?? []));
  return lus.data.some((d) => d.depuis > data.gameTime || !compagnies.has(d.compagnie) || ('geole' in d && (!resolu(d.lieu) || (d.captif?.gardien !== undefined && !compagnies.has(d.captif.gardien)) || (d.terme !== undefined && d.terme > data.gameTime && !termes.has(d.heros.id)))))
    || new Set(places.map((h) => h.id)).size !== places.length
    || !places.every((h) => casierSchema.optional().safeParse(h.casier).success && enfantsSchema.optional().safeParse(h.enfants).success && z.array(idDeLieuSchema).optional().safeParse(h.revenusInterditsAux).success)
    || !(data.scheduledEffects ?? []).every((e) => e.detenu === undefined || lus.data.some((d) => 'geole' in d && d.heros.id === e.detenu && d.terme !== undefined));
}

/** Le texte de la dernière scène que la porte des scènes a admise sous chaque catalogue, par son rang dans la save. MyEdO/game#8108 */
const scenesAdmises = memoParIdentite((_cat: Catalogue) => new Map<number, string>());

/** Une scène de `data` (la courante, avec les entités du paquet que la partie en a retirées, que ses dialogues nomment encore ; celles du paquet de campagne) est-elle refusée par la porte des scènes
 *  (`parseSceneDeProjet`), le repos d'un établissement de la carte de l'état par la porte du repos
 *  (`reposDAubergeSchema`), le niveau d'un établissement que sa sorte ne déclare pas (`fauteDuNiveau`), son ravitaillement
 *  en plus autre que 1 ou sur une sorte dont le niveau n'en apporte pas (`fauteDuRavitaillementEnPlus`), une Bénédiction d'établissement fautive (`fauteDeLaBenediction`), les séjours d'un membre de réserve par la leur (`lieuxDuMembreSchema`), un logement ou la
 *  position d'une compagnie qui ne désigne aucun nœud de la carte de l'état (`noeudDe`), son travail (`travailSchema`), ses ventes (`ventesSchema`), ses routes finies (`routesFiniesSchema`), ses captifs à régler (`captifsAReglerSchema`), ce qu'elle a vu des autres (`Compagnie.aVu`) hors de sa forme, daté à venir ou d'un lieu hors de cette carte, son camp (`Compagnie.camp`) hors de cette carte, le
 *  motif gardé de son pilotage (`Compagnie.pilotage.motif`) par sa forme ou par une cible hors de cette carte, sa
 *  défaite (`Compagnie.vaincue`), sa cachette (`Compagnie.cachee`) ou sa marque de candidats (`Compagnie.candidats`) autre que `true` ou hors de toute position, ses drapeaux (`Compagnie.flags`) ou son attente (`Compagnie.enAttente`) hors de leur forme, un participant
 *  (`Compagnie.participant`) inconnu de la campagne, une faction d'une compagnie, d'un
 *  tenant posé ou d'une attitude posée que le catalogue ne porte pas (`factions`), la tenue d'un lieu, d'un établissement ou
 *  d'une région de la carte de l'état par la porte de sa tenue (`tenueDuLieuSchema`, `tenueDuNoeudSchema`), une région
 *  parente, d'un lieu ou d'une route que la carte ne porte pas, des régions qui se contiennent (`fautesDImbrication`), le
 *  décalage de météo d'une région par sa porte (`decalageMeteoSchema`), un chef-lieu de région ou un lieu de départ que la carte ne porte pas, le tour de campagne
 *  (`tourRefuse`), les détenus (`detenusRefuses`), les Contacts d'un héros (`contactsRefuses`), son expert (`expertsRefuses`), les états d'Étape (`etatsDEtapeRefuses`), les états tenus par lieu (`etatsParLieuRefuses`), l'événement tiré d'un héros d'intermède
 *  (`evenementsDInterludeRefuses`), les Entreprises (`entreprisesRefusees`), l'Entreprise de départ d'un combattant
 *  (`entreprisesDeDepartRefusees`), un objectif de la pile dont le porteur nomme une compagnie absente de la save
 *  (MyEdO/game#7017) ou un héros qui n'est ni du groupe ni d'une réserve de la save (`herosPlaces`, MyEdO/game#7019), sa
 *  tenue (`Objective.tenue`) hors de sa forme ou datée à venir (MyEdO/game#7216), son tirage ou celui d'un établissement (`Objective.tirage`, `PlaceService.tirage`) par sa porte
 *  (`tirageDuGenerateurSchema`), une
 *  expédition de compagnie (`Compagnie.pilotage.expedition`) dont le site ne résout pas ou dont le fait de départ manque à
 *  l'archive des faits du tour (MyEdO/game#7014), un objet (`objetsRefuses`), la cargaison d'un porteur (`cargaisonsRefusees`), les pièces du navire (`piecesRefusees`), une rumeur (`rumeursRefusees`), le grief qui a levé une compagnie
 *  (`Compagnie.pilotage.grief`) hors de sa forme (MyEdO/game#6501) ou dont le foyer ne résout pas (MyEdO/game#7224), une prétention (`Compagnie.pilotage.pretention`) hors de sa forme ou dont un lieu ne résout pas, le repaire dont elle est une équipe (`Compagnie.pilotage.equipe`) hors de sa forme (MyEdO/game#7728), la minute depuis laquelle elle ne tient rien
 *  (`Compagnie.pilotage.libreDepuis`) hors de sa forme ou à venir (MyEdO/game#7022), ou une entité qu'une instance de scène réinjecte (`SceneMutation.entitesChangees`) par la porte des entités (`sceneEntitySchema`) ? */
function scenesRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const paquet = data.campaignDoc;
  const { scene } = data;
  const retirees = (paquet?.scenes.find(({ id }) => id === scene?.id)?.entities ?? []).filter(({ id }) => !scene?.entities.some((e) => e.id === id));
  const scenes = [...(scene ? [avecLesZonesPosees({ ...scene, entities: [...scene.entities, ...retirees] }, [])] : []), ...(paquet?.scenes ?? [])];
  const lieux = data.worldMap?.places ?? [];
  if (lieux.some((p) => p.site?.repli && !lieux.some((l) => l.id === p.site?.repli?.id))) return true;
  const services = lieux.flatMap((p) => p.services ?? []);
  const repos = services.flatMap((sv) => (sv.rest === undefined ? [] : [sv.rest]));
  if (!repos.every((rest) => parserSousCatalogue(reposDAubergeSchema, rest, cat).success)) return true;
  if (services.some((sv) => sv.niveau !== undefined && (!niveauAtteintSchema.safeParse(sv.niveau).success || fauteDuNiveau(sv, cat) !== null))) return true;
  if (services.some((sv) => sv.ravitaillementEnPlus !== undefined && (sv.ravitaillementEnPlus !== 1 || fauteDuRavitaillementEnPlus(sv, cat) !== null))) return true;
  if (services.some((sv) => etatDEtablissementRefuse(sv, cat))) return true;
  if (services.some((sv) => fauteDeLaBenediction(sv, cat) !== null)) return true;
  const resolu = (ref: RefDeLieu) => noeudDe(data.worldMap, ref) !== undefined;
  const factions = [
    ...(data.compagnies ?? []).flatMap((c) => (c.faction === undefined ? [] : [c.faction])),
    ...Object.values(data.tenants ?? {}).flatMap((tenant) => (tenant && 'faction' in tenant ? [tenant.faction.id] : [])),
    ...Object.entries(data.ententes ?? {}).flatMap(([de, envers]) => [de, ...Object.keys(envers ?? {})]),
    ...Object.values(data.reputations ?? {}).flatMap((de) => Object.keys(de ?? {})), ...Object.keys(data.tresors ?? {}),
    ...[...(data.accords ?? []), ...(data.pourparlers ?? [])].flatMap((x) => x.entre.flatMap((p) => ('faction' in p ? [p.faction.id] : []))),
  ];
  if (![data.ententes, data.reputations].every((x) => z.record(z.string(), z.record(z.string(), etatDeJaugeSchema)).safeParse(x ?? {}).success)
    || !z.record(z.string(), z.int().nonnegative()).safeParse(data.tresors ?? {}).success) return true;
  if (!parserSousCatalogue(accordsSchema, data.accords, cat).success || !parserSousCatalogue(pourparlersSchema, data.pourparlers, cat).success) return true;
  if (!factions.every((id) => entreeDe('factions', id, cat)) || tourRefuse(data, resolu, cat) || etatsDEtapeRefuses(data) || etatsParLieuRefuses(data, cat) || sitesRefuses(data, cat) || objetsRefuses(data, cat) || cargaisonsRefusees(data, cat) || piecesRefusees(data, cat) || rumeursRefusees(data, cat)
    || evenementsDInterludeRefuses(data.interlude, cat, data.entreDeuxAventures) || evenementsDInterludeRefuses(data.entreDeuxAventures, cat) || periodeRefusee(data) || entreprisesRefusees(data, cat)
    || entreprisesDeDepartRefusees(data, cat)) return true;
  if (!services.every((sv) => parserSousCatalogue(tenueDuNoeudSchema, sv, cat).success)
    || !lieux.every((p) => parserSousCatalogue(tenueDuLieuSchema, p, cat).success)) return true;
  const regions = data.worldMap?.regions ?? [];
  const regionResolue = (region: { id: string } | undefined) => region === undefined || regions.some((r) => r.id === region.id);
  const lieuResolu = (lieu: { id: string } | undefined) => lieu === undefined || lieux.some((p) => p.id === lieu.id);
  const regionRefusee = (r: Region) => !parserSousCatalogue(tenueDuNoeudSchema, r, cat).success || !regionResolue(r.parent) || !lieuResolu(r.chefLieu)
    || !decalageMeteoSchema.optional().safeParse(r.decalageMeteo).success;
  if (regions.some(regionRefusee) || fautesDImbrication(regions).length > 0
    || ![...lieux, ...(data.worldMap?.routes ?? [])].every((noeud) => regionResolue(noeud.region))
    || !lieuResolu(data.worldMap?.depart)) return true;
  const compagnies = new Set((data.compagnies ?? []).map((c) => c.id));
  const heros = new Set(herosPlaces({ party: data.party ?? [], compagnies: data.compagnies ?? [], detenus: data.detenus }).map((h) => h.id));
  if (data.objectives.some((o) => o.porteur !== undefined && !('compagnie' in o.porteur ? compagnies.has(o.porteur.compagnie) : heros.has(o.porteur.heros)))) return true;
  const porteurPlace = z.strictObject({ heros: z.string().refine((id) => heros.has(id)) }).optional();
  const prisesSchema = z.array(z.strictObject({
    ambition: z.string().min(1), sorte: idDe('sorteDAmbition').optional(), porteur: porteurPlace,
    chance: z.int().positive().optional(), fin: z.number().max(data.gameTime).optional(),
  }));
  const placesSchema = z.array(z.strictObject({ sortes: z.array(z.string().refine((id) => !!entreeDe('sortesDAmbition', id, cat))).min(1), porteur: porteurPlace }));
  if (!parserSousCatalogue(z.array(z.strictObject({
    compagnie: z.string().min(1), label: z.string(), jusqua: z.number(), meteo: cielEcritSchema.optional(), magique: z.literal(true).optional(),
    avant: z.record(z.string(), z.string()).transform((axes) => Object.fromEntries(Object.entries(axes).map(([axe, id]) => [axe, { id }]))).pipe(cielEcritSchema.refine((ciel) => axeDuCielSchema.options.every((axe) => (axe === 'temps') !== !!ciel[axe]))).optional(),
  })), data.meteosDuCiel, cat).success) return true;
  if (!abattusSchema.safeParse(data).success || !parserSousCatalogue(ambitionsSoldeesSchema, data.ambitionsSoldees, cat).success || !parserSousCatalogue(jaugesDeCampagneSchema, data.jauges, cat).success) return true;
  if (!parserSousCatalogue(prisesSchema, data.ambitionsPrises, cat).success || !placesSchema.safeParse(data.placesDAmbition).success) return true;
  if (detenusRefuses(data, resolu) || contactsRefuses(data, resolu, cat) || expertsRefuses(data, cat)) return true;
  const tenueSchema = z.strictObject({ minutes: z.number().positive(), depuis: z.number().max(data.gameTime).optional() }).optional();
  if (!data.objectives.every((o) => tenueSchema.safeParse(o.tenue).success)) return true;
  if (![...data.objectives, ...data.objectifsSoldes].every((o) => parserSousCatalogue(tirageDuGenerateurSchema.optional(), o.tirage, cat).success)
    || !services.every((sv) => parserSousCatalogue(tirageDEtablissementSchema.optional(), sv.tirage, cat).success)) return true;
  if (![...data.objectives, ...data.objectifsSoldes].every((o) => z.literal(true).optional().safeParse(o.secret).success)) return true;
  const mandatSchema = z.strictObject({ target: z.string(), lieu: z.string(), piste: z.literal(true).optional(), refus: z.literal(true).optional() } satisfies ChampsDe<NonNullable<Objective['mandat']>>).optional();
  if (!data.objectives.every((o) => mandatSchema.safeParse(o.mandat).success)) return true;
  const participantSchema = z.int().min(0).max(data.participantsDeCampagne.length);
  const parParticipant = <V extends z.ZodType>(valeur: V) => z.record(z.string(), valeur).refine((r) => Object.keys(r).every((id) => participantSchema.safeParse(Number(id)).success));
  if (!parParticipant(z.record(z.string(), z.number().max(data.gameTime))).safeParse(data.finsTenues).success) return true;
  if (!parParticipant(z.string().refine((fin) => !!paquet?.narratif.clotures.some(({ id }) => id === fin))).safeParse(data.finsAtteintes).success) return true;
  if (!data.scheduledEffects.every((effet) => participantSchema.optional().safeParse(effet.participant).success)) return true;
  if (!z.array(participantSchema).refine((ids) => new Set(ids).size === ids.length).safeParse(data.victoiresLues).success) return true;
  if (![data.exclusifsTenus, data.personnagesTenus].every((ids) => z.array(z.string()).safeParse(ids).success)) return true;
  const intrigueSchema = z.strictObject({ ...champsDeLEtatDIntrigue, demasque: sceneFlowSchema.optional() }).check(controleDeLaMethode).optional();
  if (![...data.objectives, ...data.objectifsSoldes].every((o) => parserSousCatalogue(intrigueSchema, o.intrigue, cat).success)) return true;
  for (const compagnie of data.compagnies ?? []) {
    if ((compagnie.position && !resolu(compagnie.position)) || !travailSchema.safeParse(compagnie.travail).success || !ventesSchema.safeParse(compagnie.ventes).success || !parserSousCatalogue(recordDIds('trapping', z.int().positive()).optional(), compagnie.coffre, cat).success
      || !routesFiniesSchema.safeParse(compagnie.routesFinies).success || !parserSousCatalogue(captifsAReglerSchema, compagnie.captifsARegler, cat).success
      || !billetSchema.safeParse(compagnie.billet).success || !marchandagesDeBilletSchema.safeParse(compagnie.marchandagesDeBillet).success
      || !parserSousCatalogue(refs('maladie').optional(), compagnie.maladiesDeLaRegion, cat).success) return true;
    if ([compagnie.vaincue, compagnie.cachee, compagnie.candidats].some((marque) => marque !== undefined && (marque !== true || !compagnie.position))) return true;
    if (compagnie.garde !== undefined && (compagnie.garde !== true || (!compagnie.position && !data.tourDeCampagne?.rencontres.some((r) => 'camps' in r && !('lieu' in r) && [...r.camps, ...r.vaincus ?? []].flat().includes(compagnie.id))))) return true;
    if (compagnie.assiege !== undefined && (!z.number().max(data.gameTime).safeParse(compagnie.assiege).success || !compagnie.position)) return true;
    if (!parserSousCatalogue(effectifDuLieuSchema.optional(), compagnie.effectif, cat).success || !soldeSchema.safeParse(compagnie.solde).success
      || !parserSousCatalogue(z.strictObject({ membre: z.string().min(1), vie: vieDeChefSchema }).optional(), compagnie.chef, cat).success) return true;
    if (!z.array(idDeLieuSchema).optional().safeParse(compagnie.lieuxPerdus).success || compagnie.lieuxPerdus?.some((lieu) => !resolu({ lieu }))) return true;
    if (!parserSousCatalogue(z.record(z.string().min(1), effectifDuLieuSchema).optional(), compagnie.travaux, cat).success) return true;
    if (!z.string().min(1).optional().safeParse(compagnie.sert).success || !francheSchema(data.gameTime).safeParse(compagnie.franche).success) return true;
    if (!z.record(z.string(), z.boolean()).optional().safeParse(compagnie.flags).success) return true;
    if (!z.int().nonnegative().optional().safeParse(compagnie.epargne).success) return true;
    if (!z.record(idDeLieuSchema, z.partialRecord(z.enum(APPROCHES), z.number().max(data.gameTime))).optional().safeParse(compagnie.approches).success) return true;
    if (!z.record(z.string(), z.strictObject({ lieu: idDeLieuSchema, minute: z.number().max(data.gameTime), effectif: z.int().nonnegative(), composition: z.array(z.string().min(1)).optional() })).optional().safeParse(compagnie.aVu).success
      || Object.values(compagnie.aVu ?? {}).some(({ lieu }) => !resolu({ lieu }))) return true;
    if (compagnie.camp !== undefined && !resolu({ lieu: compagnie.camp })) return true;
    if (!z.strictObject({ membre: z.string().min(1), lieu: idDeLieuSchema }).optional().safeParse(compagnie.eclaireur).success
      || (compagnie.eclaireur && !resolu({ lieu: compagnie.eclaireur.lieu }))) return true;
    if (!z.array(z.string().min(1)).optional().safeParse(compagnie.lieutenants).success) return true;
    if (!participantSchema.optional().safeParse(compagnie.participant).success) return true;
    if (!parserSousCatalogue(memoireSchema, compagnie.memoire, cat).success || !sortieSchema.safeParse(compagnie.sortie).success || !vecuSchema.safeParse(compagnie.vecu).success) return true;
    const motif = compagnie.pilotage?.motif;
    if (motif !== undefined && (!z.strictObject({ but: z.enum(BUTS_DE_CAMPAGNE), cible: refDeLieuEtatSchema }).safeParse(motif).success || !resolu(motif.cible))) return true;
    const expedition = compagnie.pilotage?.expedition;
    if (expedition !== undefined && (!z.strictObject({ site: z.string(), fait: z.int().nonnegative(), visitee: z.literal(true).optional() }).safeParse(expedition).success
      || !resolu({ lieu: expedition.site }) || !data.faitsDuTour.some(({ rang }) => rang === expedition.fait))) return true;
    const grief = compagnie.pilotage?.grief;
    if (grief !== undefined && (!z.strictObject({ objet: z.string().min(1), site: z.string() }).safeParse(grief).success || !resolu({ lieu: grief.site }))) return true;
    const pretention = compagnie.pilotage?.pretention;
    if (pretention !== undefined && (!z.strictObject({ lieu: z.string(), site: z.string() }).safeParse(pretention).success || !resolu({ lieu: pretention.lieu }) || !resolu({ lieu: pretention.site }))) return true;
    const equipe = compagnie.pilotage?.equipe;
    if (equipe !== undefined && !z.strictObject({ lieu: z.string(), etablissement: z.string(), poste: z.string().min(1) }).safeParse(equipe).success) return true;
    const libreDepuis = compagnie.pilotage?.libreDepuis;
    if (libreDepuis !== undefined && (!z.number().safeParse(libreDepuis).success || libreDepuis > data.gameTime)) return true;
    for (const membre of compagnie.reserve) {
      const lieux = parserSousCatalogue(lieuxDuMembreSchema, membre, cat);
      if (!lieux.success || (lieux.data.lieu && lieux.data.lieu.depuis > data.gameTime)
        || lieux.data.sejoursPasses?.some(({ jusqua }) => jusqua > data.gameTime)
        || ![...(lieux.data.lieu ? [lieux.data.lieu] : []), ...(lieux.data.sejoursPasses ?? [])].every(({ noeud }) => resolu(noeud))) return true;
    }
  }
  const entites = Object.values(data.sceneInstances ?? {}).flatMap((m) => m.entitesChangees ?? []);
  if (!entites.every((e) => parserSousCatalogue(sceneEntitySchema, e, cat).success)) return true;
  const admises = scenesAdmises(cat);
  try {
    scenes.forEach((s, rang) => {
      const texte = JSON.stringify(s);
      if (admises.get(rang) === texte) return;
      parseSceneDeProjet(s, cat);
      admises.set(rang, texte);
    });
    return false;
  } catch (e) {
    exigerUnRefus(e);
    return true;
  }
}

/** L'export d'une save : JSON lisible (téléchargement, presse-papier). */
export function exporterLaSauvegarde(save: SaveGame): string {
  return JSON.stringify(save, null, 2);
}

/** La save prête à charger sous `cat` : ses surcharges de règles, et chaque combattant de son état
 *  (`CHEMINS_DES_COMBATTANTS` : groupe, réserves des compagnies, fiches gardées des PNJ de scène, PNJ hébergés, rencontre…)
 *  et chaque corps de bête ou de serviteur possédé, élagués de ce que `cat` ne connaît pas (`elaguerLePersiste` : États, Cibles de Traits psychologiques, entrées de
 *  dataset dont la faction d'un PNJ), et les ids retirés, à nommer au joueur. #2333 ; MyEdO/game#5251 ; MyEdO/game#5350 ;
 *  MyEdO/game#5587 */
function elaguerSave(save: SaveGame, cat: Catalogue): { save: SaveGame; retraits: RetraitsDElagage } {
  const portes: Combatant[] = [];
  combattantsReecrits(save.data, (c) => {
    portes.push(c);
    return c;
  });
  const corps = (save.data.possessions ?? []).flatMap((p) => (estVivante(p) && p.corps ? [p.corps] : []));
  const { regles, porteurs, retraits } = elaguerLePersiste({ regles: save.rules ?? {}, porteurs: [...portes, ...corps] }, cat);
  let rang = 0;
  const elagues = combattantsReecrits(save.data, () => porteurs[rang++] as Combatant);
  const possessions = save.data.possessions?.map((p) => (estVivante(p) && p.corps ? { ...p, corps: porteurs[rang++] } : p));
  return { save: { ...save, rules: regles, data: { ...save.data, ...elagues, ...(possessions ? { possessions } : {}), ...(save.data.sequence ? { sequence: sequenceRelue(save.data.sequence) } : {}) } }, retraits };
}

/** Une save chargée : l'état de jeu à ouvrir (`creerPartie`), ses règles maison, la graine de la partie qui l'ouvre
 *  (`EntreesDeLaPartie.graine`), et ce que l'élagage a retiré (`null` : rien). */
export interface SaveChargee {
  etat: EtatDeJeu;
  regles: Record<string, RuleValue>;
  /** L'état du tirage à la sauvegarde (`SaveGame.tirage`) : la partie ouverte sur cette graine reprend sa suite. */
  graine: number;
  retraits: RetraitsDElagage | null;
}

/**
 * Charge une copie de `lue` (au `FORMAT_SAVE`, `lireSave`), que la partie ouverte ne partage pas, hors son paquet de campagne (`paquetPartage`), ses ids jugés sous `cat` : élaguée
 * (#1463 LD.1), posée sur l'état initial du jeu, écran campagne. La session réseau est celle de l'hôte qui charge, jamais celle figée dans la save.
 * L'assise de la scène est élaguée de ce que CE groupe ne porte plus (`pruneSeatAssignments`) ; une scène sans assise
 * n'en gagne pas le champ. Le paquet de campagne re-dérive `HORS_SAVE` (`narratifDuPaquet`) ; ses scènes s'enregistrent
 * à l'ouverture de la partie sur l'état chargé (`ouvrirLeProprietaire`).
 */
export function chargerLaSave(lue: SaveGame, cat: Catalogue = catalogueDuProcessus()): SaveChargee {
  const { save, retraits } = elaguerSave(structuredClone({ ...lue, data: { ...lue.data, campaignDoc: null } }), cat);
  const data = { ...save.data, campaignDoc: paquetPartage(lue.data.campaignDoc) };
  const scene = data.scene?.seatAssignments
    ? { ...data.scene, seatAssignments: pruneSeatAssignments(data.scene, (data.party ?? []).length, cat) }
    : data.scene;
  const etat: EtatDeJeu = {
    ...etatInitialDuJeu(save.gameTime),
    ...data,
    ...(scene ? { scene } : {}),
    ...(data.battle ? { battle: servantsALeurPiece(data.battle) } : {}),
    vessel: data.vessel ?? null,
    pendingCouncil: data.pendingCouncil ?? null,
    screen: 'campaign',
    net: initialNet(),
    ...narratifDuPaquet(data.campaignDoc),
  };
  return { etat, regles: save.rules, graine: save.tirage, retraits: rienDElague(retraits) ? null : retraits };
}

/** Si l'événement `e` d'un appel pose un point de reprise, que l'hôte garde à son emplacement automatique : l'arrivée
 *  du groupe dans une autre scène de la partie en cours. */
export const estUnPointDeReprise = (e: Evenement): boolean => e.type === 'emis' && e.evt === EVT.ARRIVEE_EN_SCENE && !e.payload.neuve;

/** Pourquoi une save ne s'écrit pas : en combat, pendant une bataille de masse ou pendant une série d'attaques subies (`serieSubie`) — l'état
 *  tactique suspendu n'est pas un point de reprise sûr —, le groupe anéanti hors combat (`partyWiped`, que la save ne
 *  porte pas), ou chez un invité (`NetState.mode`) : la save vit chez l'hôte. */
export type RefusDeSauvegarde = 'combat' | 'aneanti' | 'invite';

/** La raison de ne pas écrire la save de `etat`, `null` si elle s'écrit. MyEdO/game#6355 */
export function refusDeSauvegarde(etat: Pick<EtatDeJeu, 'battle' | 'massBattle' | 'serieSubie' | 'partyWiped' | 'net'>): RefusDeSauvegarde | null {
  if (rencontreEngagee(etat) || etat.massBattle) return 'combat';
  if (etat.partyWiped) return 'aneanti';
  return etat.net.mode === 'invite' ? 'invite' : null;
}

/** Si le point de reprise de `etat` se garde : la partie d'une campagne lancée
 *  (`CampaignDoc.projet`), jamais celle d'un scénario de test ni d'un essai, et que rien ne refuse d'écrire
 *  (`refusDeSauvegarde`). */
export function pointDeRepriseAGarder(etat: Pick<EtatDeJeu, 'battle' | 'massBattle' | 'serieSubie' | 'partyWiped' | 'net' | 'campaignDoc'>): boolean {
  return etat.campaignDoc?.projet != null && refusDeSauvegarde(etat) === null;
}
