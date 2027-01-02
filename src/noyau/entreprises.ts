/**
 * LES ENTREPRISES (MyEdO/game#5481, `docs/plans/2026-12-01-lieu-unique.md` § 3.4) : l'état joué d'un établissement dont la
 * sorte déclare du crédit (`credit` d'un niveau, `lieux-services.json`), keyé par le nœud de la carte qu'il occupe
 * (`EtatDeJeu.entreprises`, `cleDuNoeud`) : ce que chaque héros y a investi, et la dette qui court auprès de son
 * créancier, les Sources de revenu que ses niveaux ouvrent et relèvent, l'atelier qu'ils ouvrent à la Compétence que ses
 * investisseurs ont choisie, et ce que ses Événements posent sur elle. Ses
 * lectures pures, et les écritures pures que les Effets `batir` et `developper`, les ops de l'Entreprise et la clôture de
 * l'interlude composent. ADE3 06 ; ADE3 07 ; ADE3 08 ; ADE3 09
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu, EtatObserve } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeHeros } from './designations';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { catalogueDu } from '../engine/catalogueDu';
import { entrepriseGeree, etablissementDe, memeVille, noeudsDuLieu } from '../engine/factions';
import { garanti } from '../lib/garanti';
import { maxBy } from '../engine/pick';
import {
  dansLaRegion,
  ecrireLaCarte,
  lieuDuHeros,
  lieuxDeLaVille,
  lignee,
  niveauQuiSuit,
  ouSeTient,
  placeById,
  regionDe,
  villeDuLieu,
  type PlaceService,
} from './worldMap';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import { priestCult } from '../engine/canauxDeMagie';
import {
  etendueDeRegionSchema,
  type ApportDuNiveau,
  type Avantage,
  type EtendueDeRegion,
  type Creancier,
  type NiveauDEtablissement,
} from '../data/schemas/grammaire/etablissement';
import type { Combatant, EntrepriseDeDepart } from '../engine/types';
import { idDuCatalogue, possessionLabel, type Possession } from '../engine/possession';
import { fromBrass } from '../engine/money';
import {
  amenagementsActifs,
  apportsActifs,
  enFonction,
  estALOeuvre,
  gensDuNiveau,
  marqueDeLaSorte,
  marquesActives,
  niveauSousLesMarques,
  sourcesAtteintes,
  type SourceAtteinte,
} from '../engine/croissances';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from '../engine/ops/passifs';
import type { NomDeDonnee } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import type { ModLine } from '../engine/combat';
import type { TestDesigne } from '../engine/skills';
import { actorStatus, statusMeets } from '../engine/social';
import { type Creance, creanceApresLEcheance, creanceDiminuee, creanceMajoree, creanceRefusee, type RefusDeLaDette } from '../engine/dettes';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { ModificateurDIntermede } from './opsDIntermede';
import { ravitaillementApporte } from './recoltes';
import { t } from '../i18n';

/** La dette d'une Entreprise, en sous de cuivre, le créancier qui l'a prêtée, les intérêts manqués depuis qu'elle
 *  court, le facteur qui majore l'intérêt dû jusqu'au premier payé (`majoration`), celui qui le multiplie tant qu'elle
 *  court (`facteur`), et les avantages de son dernier niveau suspendus jusqu'à ce qu'elle soit soldée (`niveauSuspendu`) :
 *  ces champs meurent avec elle. ADE3 07 l.13, l.23, l.27-29 ; ADE3 09 l.11, l.23 */
export interface DetteDEntreprise extends Creance { facteur?: number; niveauSuspendu?: true }

/** Une Source de revenu d'une sorte d'établissement, par son id (`apporte.sources`, `lieux-services.json`). ADE3 06 l.40 */
export type IdDeSource = string;

/** Jusqu'où vaut ce qu'un Événement pose sur une Entreprise : la clôture de l'interlude (`cloture`), ou l'ouverture de
 *  l'interlude suivant, au bout de la prochaine aventure (`aventure`). ADE3 09 l.15, l.35, l.107 */
export type BorneDeLaPeriode = 'cloture' | 'aventure';

/** Un modificateur de la période posé sur l'Entreprise (`ModificateurDIntermede`), et sa borne : une horloge, ou le compte de
 *  Revenus que porte l'op (`fois`). ADE3 09 l.15 ; ADE3 18 l.19 */
export interface EffetDePeriode { op: ModificateurDIntermede; jusqua: BorneDeLaPeriode | 'epuisement' }

/** Le Standing d'une Source de l'Entreprise (`source`), ou de toutes, changé de `standing` jusqu'à `jusqua`.
 *  ADE3 09 l.43, l.107, l.127 */
export interface ReleveDeStatut { source?: IdDeSource; standing: number; jusqua: BorneDeLaPeriode | 'durable' }

/** Une Source de revenu inventée par l'Entreprise : ses Tests de gain, son Statut, son nom (sans lui, celui de
 *  l'Innovation), la borne où elle meurt (sans elle, durable), et le seul héros qui la prend (sans lui, tous ses
 *  investisseurs). ADE3 09 l.123 ; ADE3 14 l.37 ; ADE3 17 l.37 */
export interface SourceInventee {
  id: IdDeSource; tests: SourceAtteinte['tests']; statut: SourceAtteinte['statut']; label?: string; jusqua?: BorneDeLaPeriode; heroId?: IdDeHeros;
}

/** Une Source de l'Entreprise par laquelle un de ses investisseurs a pris ses Revenus. ADE3 09 l.35 ; ADE3 10 l.21 */
export interface SourcePrise { heroId: IdDeHeros; source: IdDeSource }

/** Une suite d'un Événement que l'Entreprise garde (`suiteDEvenement`) : la rangée de table `rangee`, jouée à
 *  l'ouverture de l'interlude suivant pour son tireur `heroId` (`interludeSuivant`), qui tombe avec lui sous `duTireur`,
 *  ou de chaque interlude jusqu'à sa levée (`chaqueInterlude`) ;
 *  ou après chaque tirage de la table `apres` par l'un de ses investisseurs. ADE3 09 l.31 ; ADE3 11 l.27 ; ADE3 12 l.39 ; ADE3 15 l.27 ;
 *  ADE3 16 l.29 ; ADE3 18 l.31 ; ADE3 19 l.33 */
export type SuiteDEntreprise =
  | { rangee: string; heroId: IdDeHeros; moment: 'interludeSuivant'; duTireur?: true }
  | { rangee: string; heroId: IdDeHeros; moment: 'chaqueInterlude' }
  | { rangee: string; apres: string };

/** Les biens que l'Entreprise compte à la clôture d'un interlude (`pieces`), et ceux qu'elle a perdus d'une aventure à l'autre
 *  depuis sa dernière baisse de Statut (`perdus`). ADE3 06 l.42 ; MyEdO/game#5481 (maison) */
export interface InventaireDEntreprise { pieces: number; perdus: number }

/** Une Entreprise : ce que chaque héros y a investi, en sous de cuivre, ses investisseurs étant ses clés (un apport nul
 *  compris) ; la dette qui court ; la Source que relève
 *  au choix chaque niveau atteint qui en relève une (`relevesChoisis[niveau]`) ; ce que ses Événements posent pour la
 *  période (`periode`) et sur le Statut de ses Sources (`relevesDeStatut`) ; les Sources que ses investisseurs ont prises
 *  à l'interlude précédent, chacune par qui, une par Revenus pris (`dernieresPrises`) ; ses Sources inventées ; le modificateur de ses
 *  Tests de gain et la rangée qui l'a posé (`modDeGain`) ; les suites de ses Événements (`suites`) ; la Compétence à
 *  Spécialisation que sert son atelier (`competence`) ; le compte de ses biens (`inventaire`). ADE3 05 l.9 ; ADE3 11 l.19 ; ADE3 06 l.22, l.24, l.42, l.46 ; ADE3 07 l.13, l.23,
 *  l.29 ; ADE3 09 ; ADE3 12 l.19 ; ADE3 18 l.27, l.31 ; ADE3 19 l.25 */
export interface Entreprise {
  investi: Record<IdDeHeros, number>;
  dette?: DetteDEntreprise;
  relevesChoisis?: Partial<Record<number, IdDeSource>>;
  periode?: EffetDePeriode[];
  relevesDeStatut?: ReleveDeStatut[];
  dernieresPrises?: SourcePrise[];
  sourcesInventees?: SourceInventee[];
  modDeGain?: { mod: number; rangee: string };
  suites?: SuiteDEntreprise[];
  competence?: RefDesignee;
  inventaire?: InventaireDEntreprise;
}

/** Ce que lisent les lectures des Entreprises. */
export type EtatDesEntreprises = Pick<Jeu, 'entreprises' | 'worldMap'> & Partial<CatalogueDeLaPartie>;

/** Ce que lisent les lectures de l'atelier d'une Entreprise : elle, et le lieu où se tient chaque héros. */
export type EtatDeLAtelier = EtatDesEntreprises & Pick<Jeu, 'possessions' | 'party' | 'detenus' | 'compagnies' | 'compagnieDuGroupe' | 'ravitaillementEchange' | 'postesDesLieux'>;

/** Ce qu'investissent des héros dans une Entreprise, en sous de cuivre, par héros, le créancier qui prête le reste
 *  d'un coût qu'ils ne paient pas en entier, et la Compétence qu'ils choisissent pour son atelier. ADE3 06 l.24 ;
 *  ADE3 08 l.7 ; ADE3 11 l.19 */
export interface ApportsDEntreprise { apports: Record<IdDeHeros, number>; creancier?: string; competence?: RefDesignee }

/** Un niveau à crédit : son coût et son crédit, en sous de cuivre, les créanciers que suggère sa sorte, et l'atelier
 *  qu'il ouvre. ADE3 06 l.24 ; ADE3 07 l.7 ; ADE3 11 l.19 */
export interface NiveauACredit {
  cout: number; credit: NonNullable<NiveauDEtablissement['credit']>; creanciers: readonly Creancier[]; atelier?: NonNullable<ApportDuNiveau['atelier']>;
}

/** Le niveau `niveau` de la sorte `sorte` à crédit (`NiveauACredit`) ; `undefined` sans crédit ou sans coût littéral. PUR. */
export function niveauACredit(sorte: EntreeDuDataset<'lieuxServices'>, niveau: NiveauDEtablissement | undefined): NiveauACredit | undefined {
  const cout = niveau?.price.montant.brass;
  return niveau?.credit && typeof cout === 'number' ? {
    cout, credit: niveau.credit, creanciers: sorte.creanciers ?? [], ...(niveau.apporte?.atelier ? { atelier: niveau.apporte.atelier } : {}),
  } : undefined;
}

/** Refus des apports `somme`, en sous de cuivre, au niveau à crédit `niveau`, sous le créancier `creancier` : au-delà du
 *  coût ; puis, les apports conclus (`conclus`), sous l'apport minimal, ou un créancier hors de ceux de la sorte quand ils
 *  ne couvrent pas le coût ; `null` : ils financent le niveau. PUR. ADE3 06 l.24 ; ADE3 07 l.7 */
export function refusDesApports(niveau: NiveauACredit, somme: number, creancier: string | undefined, conclus = true): RaisonDuRefus | null {
  if (somme > niveau.cout) return { motif: 'apportAuDela', cout: fromBrass(niveau.cout) };
  if (!conclus) return null;
  if (somme < niveau.credit.minimum) return { motif: 'apportMinimal', minimum: fromBrass(niveau.credit.minimum) };
  return somme < niveau.cout && !niveau.creanciers.some((x) => x.nom === creancier) ? { motif: 'choixAFaire', choix: 'creancier' } : null;
}

/** Les Compétences que peut choisir l'atelier `atelier` : chaque Spécialisation (`poolDeSpecs`) de celles qu'il laisse au
 *  choix. PUR. ADE3 11 l.19 */
export const competencesDeLAtelier = (atelier: NiveauACredit['atelier'], cat: Catalogue): RefDesignee[] =>
  (atelier?.skills ?? []).flatMap((id) => { const skill = entreeDe('skills', id, cat); return skill ? poolDeSpecs(skill, cat).map((spec) => ({ id, spec })) : []; });

/** Refus de la Compétence `competence` que choisit la fondation du niveau à crédit `niveau`, quand il ouvre un atelier :
 *  à choisir (`conclus`) parmi celles qu'il laisse au choix (`competencesDeLAtelier`). PUR. ADE3 11 l.19 */
export function refusDeLaCompetence(niveau: NiveauACredit, competence: RefDesignee | undefined, cat: Catalogue, conclus = true): RaisonDuRefus | null {
  if (!niveau.atelier || (competence === undefined && !conclus)) return null;
  return competence && competencesDeLAtelier(niveau.atelier, cat).some((x) => refCouvre(x, competence)) ? null : { motif: 'choixAFaire', choix: 'competence' };
}

/** Le niveau 1 à crédit d'une Entreprise de départ de la sorte `sorte` ; `undefined` : elle ne se fonde pas à crédit. PUR.
 *  ADE3 06 l.20, l.24 */
export const niveauDeDepart = (sorte: EntreeDuDataset<'lieuxServices'>): NiveauACredit | undefined => niveauACredit(sorte, niveauQuiSuit({}, sorte.niveaux));

/** Refus de l'Entreprise de départ `e` sous `cat` : un apport qui n'est pas un entier positif ou nul, une sorte dont le
 *  niveau 1 ne porte pas de crédit, son apport refusé (`refusDesApports`), ou la Compétence de son atelier
 *  (`refusDeLaCompetence`) ; `null` : elle se fonde. PUR. ADE3 06 l.20, l.24 ; ADE3 11 l.19 */
export function refusDeLEntrepriseDeDepart(e: EntrepriseDeDepart, cat: Catalogue): RaisonDuRefus | null {
  if (!Number.isInteger(e.apport) || e.apport < 0) return { motif: 'apportInvalide' };
  const sorte = entreeDe('lieuxServices', e.sorte, cat);
  const niveau = sorte && niveauDeDepart(sorte);
  return niveau ? refusDesApports(niveau, e.apport, e.creancier) ?? refusDeLaCompetence(niveau, e.competence, cat) : { motif: 'etablissementSansCredit', sorte: { id: e.sorte } };
}

/** L'Entreprise de l'établissement `ref` ; `undefined` : il n'en porte aucune. PUR. */
export const entrepriseDe = (s: Pick<Jeu, 'entreprises'>, ref: RefDeLieu): Entreprise | undefined => s.entreprises[cleDuNoeud(ref)];


/** Le nombre d'investisseurs de l'Entreprise `e` ; un seul pour l'établissement qui n'est celle de personne. PUR. */
export const nombreDInvestisseurs = (e: Pick<Entreprise, 'investi'> | undefined): number => (e ? Object.keys(e.investi).length : 1);

/** Les établissements de la carte de l'état qui portent une Entreprise. PUR. */
export const etablissementsDEntreprise = (s: EtatDesEntreprises): RefDeLieu[] =>
  (s.worldMap?.places ?? []).flatMap(noeudsDuLieu).filter((ref) => ref.etablissement !== undefined && entrepriseDe(s, ref) !== undefined);

/** L'établissement dont le héros `heroId` est investisseur (`entrepriseGeree`) ; `undefined` : aucun. PUR. ADE3 06 l.22 */
export const entrepriseDuHeros = (s: EtatDesEntreprises, heroId: IdDeHeros): RefDeLieu | undefined => entrepriseGeree(s, [heroId]);

/** La sorte de l'établissement `ref` d'une Entreprise sur la carte de l'état (`etablissementDe`). PUR. */
export const sorteDeLEntreprise = (s: Pick<Jeu, 'worldMap'>, ref: RefDeLieu) =>
  garanti(etablissementDe(s.worldMap, ref), cleDuNoeud(ref), 'établissement de l’Entreprise').kind.id;

/** Le plus haut des `niveaux` jusqu'à `reel` dont l'établissement `service` a les gens : un niveau auquel il manque deux
 *  présents ou plus, et plus de la moitié de ses gens (`gensDuNiveau`), se perd avec ceux d'au-dessus, jamais le premier.
 *  PUR. ADE3 06 l.40, l.42 ; MyEdO/game#5481 (maison) */
function niveauPeuple(service: PlaceService, niveaux: readonly NiveauDEtablissement[], reel: number, investisseurs: number, cat: Catalogue): number {
  const amenages = amenagementsActifs(service, reel, cat);
  const presents = marquesActives(service).reduce((n, m) => n + (marqueDeLaSorte(service.kind.id, m.id, cat)?.poste ? m.compte ?? 1 : 0), 0);
  const depeuple = niveaux.slice(0, reel).findIndex((_, k) => {
    const dus = [...gensDuNiveau(niveaux, k + 1, investisseurs, amenages).values()].reduce((n, x) => n + x, 0);
    return dus - presents >= 2 && presents * 2 < dus;
  });
  return depeuple < 0 ? reel : Math.max(1, depeuple);
}

/** Les niveaux de la sorte de l'établissement `ref`, son niveau réel (`reel`), et le niveau dont son Entreprise a les
 *  avantages (`atteint`) : le réel, un de moins quand sa dette le suspend, au plus celui dont elle a les gens
 *  (`niveauPeuple`), un de plus pour la période qui le lui prête avec les siens (`prete`), dans les niveaux de sa sorte. SEULE lecture
 *  du niveau effectif d'une Entreprise. PUR. ADE3 09 l.11, l.115 */
function niveauxDe(s: EtatDesEntreprises, ref: RefDeLieu): { niveaux: readonly NiveauDEtablissement[]; atteint: number; reel: number; prete: number } {
  const service = etablissementDe(s.worldMap, ref);
  const niveaux = (service && entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux) ?? [];
  const reel = service?.niveau ?? 0;
  const e = entrepriseDe(s, ref);
  const ecart = (e?.periode ?? []).filter((x) => x.op.op === 'niveauProvisoire').length > 0 ? 1 : 0;
  const peuple = service ? niveauPeuple(service, niveaux, reel, nombreDInvestisseurs(e), catalogueDu(s)) : reel;
  const propre = Math.min(reel - (e?.dette?.niveauSuspendu ? 1 : 0), peuple);
  const atteint = Math.max(0, Math.min(niveaux.length, propre + ecart));
  return { niveaux, reel, atteint, prete: Math.max(0, atteint - propre) };
}

/** Ce que les niveaux 1 à `niveau` de l'établissement `ref` et leurs aménagements lui apportent (`apportsActifs`). PUR. */
function apportsDe(s: EtatDesEntreprises, ref: RefDeLieu, niveau: number): ReturnType<typeof apportsActifs> {
  const service = etablissementDe(s.worldMap, ref);
  return service ? apportsActifs(entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux, niveau, service, catalogueDu(s)) : [];
}

/** Ce qu'apporte à l'Entreprise de l'établissement `ref` le niveau dont elle a les avantages (`apportsDe`). PUR. */
export const apportsEffectifs = (s: EtatDesEntreprises, ref: RefDeLieu): ReturnType<typeof apportsActifs> => apportsDe(s, ref, niveauxDe(s, ref).atteint);

/** Les niveaux de la sorte de l'établissement `ref`, son niveau réel, celui dont il a les avantages (`niveauxDe`) et le dernier
 *  dont il a les pièces (`livre`) : ses gens absents n'en ôtent aucune, une dette qui suspend un niveau ôte les siennes. PUR.
 *  ADE3 09 l.11, l.115 */
export function rangsDe(s: EtatDesEntreprises, ref: RefDeLieu): Pick<ReturnType<typeof niveauxDe>, 'niveaux' | 'reel' | 'atteint'> & { livre: number } {
  const { niveaux, reel, atteint } = niveauxDe(s, ref);
  return { niveaux, reel, atteint, livre: Math.max(atteint, reel - (entrepriseDe(s, ref)?.dette?.niveauSuspendu ? 1 : 0)) };
}

/** Le niveau dont l'établissement `ref` a les avantages (`niveauxDe`). PUR. ADE3 09 l.11, l.115 */
export const niveauAtteint = (s: EtatDesEntreprises, ref: RefDeLieu): number => niveauxDe(s, ref).atteint;

/** Le niveau dont chaque établissement marqué (`niveauSousLesMarques`) ou d'Entreprise (`niveauxDe`) a les avantages, par
 *  clé de nœud : ce que lisent les apports de niveau (`VueDuRavitaillement.niveauxEffectifs`). PUR. ADE3 09 l.11, l.115 ;
 *  DSLF 060 l.25 */
export const niveauxEffectifs = (s: EtatDesEntreprises): Record<string, number> => Object.fromEntries([
  ...(s.worldMap?.places ?? []).flatMap((p) => (p.services ?? []).flatMap((sv) => (sv.marques && sv.niveau
    ? [[cleDuNoeud({ lieu: p.id, etablissement: sv.id }), niveauSousLesMarques(sv, sv.niveau, catalogueDu(s))] as const] : []))),
  ...etablissementsDEntreprise(s).map((ref) => [cleDuNoeud(ref), niveauxDe(s, ref).atteint] as const),
]);

/** Une Entreprise en fonction (`entrepriseEnFonction`) : son nœud, son établissement, et ce que lit `niveauxDe`. */
interface EntrepriseEnFonction { ref: RefDeLieu; service: PlaceService; niveaux: readonly NiveauDEtablissement[]; atteint: number; prete: number }

/** L'Entreprise de l'établissement `ref` quand il est en fonction (`enFonction`) ; `undefined` sinon. PUR. Lustria 86 l.30 */
export function entrepriseEnFonction(s: EtatDesEntreprises & Pick<Jeu, 'ravitaillementEchange' | 'postesDesLieux'>, ref: RefDeLieu): EntrepriseEnFonction | undefined {
  const place = s.worldMap ? placeById(s.worldMap, ref.lieu) : undefined;
  const service = etablissementDe(s.worldMap, ref);
  if (!place || !service || !enFonction(place, service, { cat: catalogueDu(s), colonie: (lieu) => lieuxDeLaVille(s.worldMap, lieu), ravitaillementApporte: ravitaillementApporte(s), niveauxEffectifs: niveauxEffectifs(s) })) return undefined;
  const { niveaux, atteint, prete } = niveauxDe(s, ref);
  return { ref, service, niveaux, atteint, prete };
}

/** L'Entreprise en fonction (`entrepriseEnFonction`) du héros `heroId` quand il est dans sa ville (`memeVille`) ;
 *  `undefined` sinon. PUR. ADE3 11 l.19-21 */
function entrepriseEnVille(s: EtatDeLAtelier, heroId: IdDeHeros): EntrepriseEnFonction | undefined {
  const ref = entrepriseDuHeros(s, heroId);
  const ici = ref && lieuDuHeros(s, heroId);
  return ici && memeVille({ villeDuLieu: (lieu) => villeDuLieu(s.worldMap, lieu) }, ici.id, ref.lieu) ? entrepriseEnFonction(s, ref) : undefined;
}

/** Un atelier que l'Entreprise d'un héros lui ouvre dans sa ville : la Compétence qu'il sert, son modificateur, et s'il en
 *  offre les matériaux. ADE3 11 l.19, l.25 */
interface AtelierDuHeros { competence: RefDesignee; mod: number; materiauxOfferts: boolean; sorte: string }

/** Les ateliers de l'Entreprise du héros `heroId` dans sa ville (`entrepriseEnVille`) : ceux de ses niveaux effectifs et de
 *  ses aménagements (`apportsActifs`), pour la Compétence que précise l'aménagement, sinon celle choisie à la fondation.
 *  PUR. ADE3 11 l.19, l.25 ; ADE3 13 l.23 ; ADE3 17 l.27 */
export function ateliersDuHeros(s: EtatDeLAtelier, heroId: IdDeHeros): AtelierDuHeros[] {
  const e = entrepriseEnVille(s, heroId);
  if (!e) return [];
  const choisie = entrepriseDe(s, e.ref)?.competence;
  return apportsActifs(e.niveaux, e.atteint, e.service, catalogueDu(s)).flatMap(({ apporte: { atelier }, competence = choisie }) =>
    (atelier && competence ? [{ competence, mod: atelier.mod ?? 0, materiauxOfferts: (atelier.materiauxOfferts ?? []).some((id) => id === competence.id), sorte: e.service.kind.id }] : []));
}

/** Le seuil où se trouve une planque que le héros `heroId` cache dans sa ville à son Entreprise (`planque`) ; `undefined` :
 *  elle n'en cache pas. PUR. ADE3 12 l.27 */
export function seuilDeLaPlanque(s: EtatDeLAtelier, heroId: IdDeHeros): number | undefined {
  const e = entrepriseEnVille(s, heroId);
  return e && apportsEffectifs(s, e.ref).flatMap(({ apporte }) => apporte.planque ?? [])[0];
}

/** L'id sous lequel le `rang`-ième des gens du poste `poste` de l'établissement `ref` soutient un Test (`PassiveMod.de`). */
const idDeLAidant = (ref: RefDeLieu, poste: string, rang: number): string => [cleDuNoeud(ref), poste, rang].join('#');

/** Le nom de l'employé qui soutient un Test sous l'id `id` (`idDeLAidant`), celui de son poste ; `null` : ce n'en est pas un.
 *  PUR. */
export function nomDeLAidant(s: EtatDesEntreprises, id: string): NomDeDonnee | null {
  const [cle, poste] = id.split('#');
  const ref = poste === undefined ? undefined : etablissementsDEntreprise(s).find((x) => cleDuNoeud(x) === cle);
  const marque = ref && marqueDeLaSorte(sorteDeLEntreprise(s, ref), poste, catalogueDu(s));
  return marque ? dataLabel(marque.label) : null;
}

/** Les gens de l'Entreprise `e` qui soutiennent `heroId`, un de ses investisseurs, chacun par le Soutien du plus haut niveau
 *  effectif qui le donne à son poste ou à celui dont il vient (`promu`) : ceux qui sont à l'œuvre sous son œil
 *  (`estALOeuvre`), et ceux que lui prête une Expansion passagère (`prete`) ; au plus ce qu'en dit le plus haut de ces
 *  niveaux (`aidants`) ; puis ceux qu'un Événement a instruits, chacun pour sa Compétence. PUR. ADE3 09 l.11, l.91, l.115 ; ADE3 11 l.21-23 ; ADE3 14 l.27 ; AA 74 l.206 */
function aidantsDe(s: EtatDesEntreprises, { ref, service, niveaux, atteint, prete }: EntrepriseEnFonction): { poste: string; soutien: Omit<Extract<GameOp, { op: 'assistance' }>, 'op'> }[] {
  const cat = catalogueDu(s);
  const venuDe = (poste: string | undefined): string[] => (poste === undefined ? [] : [poste, ...venuDe(marqueDeLaSorte(service.kind.id, poste, cat)?.poste?.promu)]);
  const aides = apportsActifs(niveaux, atteint, service, cat).flatMap(({ apporte: { assistance }, niveau }) => (assistance ? [{ ...assistance, niveau }] : [])).reverse();
  const presents = marquesActives(service).filter((m) => estALOeuvre(service, m, cat, true)).map((m) => ({ id: m.id, postes: venuDe(m.id), n: m.compte ?? 1 }));
  const soutiens = aides.flatMap((aide, rang) => {
    const { poste, aidants: _, niveau, ...soutien } = aide;
    const siens = presents.filter(({ postes }) => aides.findIndex((a) => postes.includes(a.poste)) === rang);
    const pretes = niveau > atteint - prete ? gensDuNiveau(niveaux, niveau, nombreDInvestisseurs(entrepriseDe(s, ref)), []).get(poste) ?? 0 : 0;
    return [...siens, { id: poste, n: pretes }].flatMap(({ id, n }) => Array.from({ length: n }, () => ({ poste: id, soutien })));
  }).slice(0, aides[0]?.aidants);
  const instruits = marquesActives(service).flatMap((m) => (m.competence && estALOeuvre(service, m, cat, true) && marqueDeLaSorte(service.kind.id, m.id, cat)?.poste ? [{ poste: m.id, soutien: { tests: [{ skill: m.competence }] } }] : []));
  return [...soutiens, ...instruits];
}

/** Le Soutien que les gens de son Entreprise (`aidantsDe`) projettent sur chaque investisseur du groupe dans sa ville
 *  (`entrepriseEnVille`), par id de héros. PUR. ADE3 11 l.21-23 */
export function passifsDuPersonnel(s: EtatDeLAtelier): Map<string, PassiveMod[]> {
  return new Map(s.party.flatMap(({ id }) => {
    const e = entrepriseEnVille(s, id);
    const aidants = e ? structuredClone(aidantsDe(s, e)) : []; // #2097
    return e && aidants.length ? [[id, aidants.map(({ poste, soutien }, rang) =>
      ({ op: { op: 'assistance' as const, ...soutien }, src: { category: 'lieuxServices' as const, id: e.service.kind.id }, de: idDeLAidant(e.ref, poste, rang), horsJeu: true as const }))]] : [];
  }));
}

/** Ce que lisent les avantages d'une Entreprise : elle, où se tient chaque héros, et si un interlude court. */
export type EtatDesAvantages = EtatDeLAtelier & Pick<EtatObserve, 'interlude' | 'travelPlan' | 'tourDeCampagne'>;

const ETENDUES: readonly EtendueDeRegion[] = etendueDeRegionSchema.options;

/** Le héros `heroId` se tient-il dans le territoire d'étendue `etendue` de l'établissement `ref` : la plus large des régions
 *  de son lieu d'une étendue au plus égale, sinon son lieu seul. PUR. ADE3 10 l.21, l.27 */
function dansLeTerritoire(s: EtatDesAvantages, ref: RefDeLieu, etendue: EtendueDeRegion, heroId: IdDeHeros): boolean {
  const place = placeDuHeros(s, heroId);
  const ou = place && ouSeTient(s, compagnieDeLaPlace(s, place));
  const territoire = lignee(s.worldMap, regionDe(s.worldMap, { lieu: ref.lieu })).filter((r) => r.etendue !== undefined && ETENDUES.indexOf(r.etendue) <= ETENDUES.indexOf(etendue)).pop();
  if (!ou) return false;
  return territoire ? dansLaRegion(s.worldMap, territoire.id, regionDe(s.worldMap, ou)) : 'lieu' in ou && ou.lieu === ref.lieu;
}

/** Les avantages en vigueur du héros `h` (`Avantage`), chacun avec l'établissement qui le donne : ceux du niveau effectif de
 *  son Entreprise et de ses aménagements, et ceux qu'une autre donne à tous ceux de son enceinte. PUR. ADE3 10 l.21 ;
 *  ADE3 13 l.19 ; ADE3 14 l.19-21 ; ADE3 16 l.19 ; ADE3 17 l.19 ; ADE3 19 l.19 */
function avantagesDe(s: EtatDesAvantages, h: Combatant): { avantage: Avantage; service: PlaceService }[] {
  const cat = catalogueDu(s);
  return etablissementsDEntreprise(s).flatMap((ref) => {
    const service = etablissementDe(s.worldMap, ref);
    const e = entrepriseDe(s, ref);
    if (!service || !e) return [];
    const investi = e.investi[h.id];
    const enceinte = lieuDuHeros(s, h.id)?.id === ref.lieu;
    if (investi === undefined && !enceinte) return [];
    const culte = priestCult(h, cat);
    const vaut = (a: Avantage): boolean => (investi !== undefined ? investi >= (a.investi ?? 0) : a.tous === true)
      && (!a.gagnant || (s.interlude === null && (e.dernieresPrises ?? []).some((x) => x.heroId === h.id && (a.gagnant === true || a.gagnant!.includes(x.source)))))
      && (a.ou === undefined || (a.ou === 'enceinte' ? enceinte : dansLeTerritoire(s, ref, a.ou, h.id)))
      && (a.dieu === undefined || a.dieu.id === service.dieu?.id)
      && (!a.sansRival || culte === undefined || culte === service.dieu?.id);
    return apportsEffectifs(s, ref).flatMap(({ apporte }) => (apporte.avantages ?? []).filter(vaut).map((avantage) => ({ avantage, service })));
  });
}

/** L'op `op` d'un avantage de l'établissement `service` telle que la porte le héros `h` : le sort ouvert, celui de sa
 *  Bénédiction ou de son Miracle, prié sous son dieu ; un Talent qu'il a déjà, un Niveau de plus ; `undefined` : rien à ouvrir. ADE3 13 l.25-27, l.54 */
function portee(op: PassiveMod['op'], service: PlaceService, h: Combatant): PassiveMod['op'] | undefined {
  if (op.op === 'grantTalent' && h.talents.some((x) => x.talentId === op.talent.id && memeSpecialisation(x.spec, op.talent.spec))) return { ...op, enPlus: 1 };
  if (op.op !== 'sortOuvert' || op.spell) return op;
  const { duMiracle, ...sans } = op;
  const spell = duMiracle ? service.miracle : service.benediction;
  return spell && { ...sans, spell, ...(service.dieu ? { dieu: service.dieu } : {}) };
}

/** Ce que les avantages des Entreprises (`avantagesDe`) projettent sur chaque héros du groupe, par id de héros. PUR. */
export function passifsDesAvantages(s: EtatDesAvantages): Map<string, PassiveMod[]> {
  return new Map(Object.keys(s.entreprises).length === 0 ? [] : s.party.flatMap((h) => {
    const mods = avantagesDe(s, h).flatMap(({ avantage, service }) => (avantage.ops ?? []).flatMap((o): PassiveMod[] => {
      const op = portee(o, service, h);
      return op ? [{ op: structuredClone(op), src: { category: 'lieuxServices', id: service.kind.id } }] : []; // #2097
    }));
    return mods.length ? [[h.id, mods] as const] : [];
  }));
}

/** Les modificateurs que les avantages du héros `heroId` donnent aux Tests de ses Activités (`modDActivite`). PUR.
 *  ADE3 19 l.19 */
export function modificateursDesAvantages(s: EtatDesAvantages, heroId: IdDeHeros): Extract<ModificateurDIntermede, { op: 'modificateurDActivite' }>[] {
  const h = s.party.find((x) => x.id === heroId);
  return (h ? avantagesDe(s, h) : []).flatMap(({ avantage: { modDActivite }, service }) =>
    (modDActivite ? [{ op: 'modificateurDActivite' as const, ...modDActivite, label: garanti(entreeDe('lieuxServices', service.kind.id, catalogueDu(s)), service.kind.id, 'sorte de l’Entreprise').label }] : []));
}

/** Le meilleur modificateur que donne au Test `test` un atelier de l'Entreprise du héros `heroId` (`ateliersDuHeros`).
 *  PUR. ADE3 11 l.19 */
export function modDeLAtelier(s: EtatDeLAtelier, heroId: IdDeHeros, test: Pick<TestDesigne, 'skill'>): ModLine | undefined {
  const { skill } = test;
  const atelier = skill && maxBy(ateliersDuHeros(s, heroId).filter((x) => x.mod !== 0 && refCouvre(x.competence, skill)), (x) => x.mod)?.item;
  return atelier
    ? { label: t('entreprise.atelier'), value: atelier.mod, famille: 'circonstance', ref: { category: 'lieuxServices', id: atelier.sorte } } : undefined;
}

/** Les Sources de revenu de l'Entreprise de l'établissement `ref` pour le héros `heroId` : celles de son niveau effectif
 *  (`sourcesAtteintes`, `niveauxDe`), puis celles qu'elle a inventées pour tous, et pour lui seul quand il est nommé,
 *  chacune remplaçant la Source de même id, toutes au Standing que ses relevés de Statut changent (jamais sous 0), avec
 *  le modificateur de ses Tests de gain. SEULE lecture des Sources d'une Entreprise. PUR. ADE3 06 l.40, l.46 ;
 *  ADE3 09 l.43, l.67, l.107, l.123, l.127 ; ADE3 14 l.37 ; ADE3 17 l.37 ; valeur maison (M28, #5481) */
export function sourcesDeLEntreprise(s: EtatDesEntreprises, ref: RefDeLieu, heroId?: IdDeHeros): SourceAtteinte[] {
  const e = entrepriseDe(s, ref);
  const inventees = (e?.sourcesInventees ?? []).filter((x) => x.heroId === undefined || x.heroId === heroId).map(({ jusqua: _, heroId: __, label, ...x }): SourceAtteinte => {
    const skill = x.tests.find((test) => test.skill)?.skill;
    return { ...x, label: label ?? t('entreprise.innovation', { competence: skill ? refLabel('skills', skill, undefined, catalogueDu(s)) : '' }) };
  });
  const parId = new Map([...sourcesAtteintes(apportsDe(s, ref, niveauxDe(s, ref).atteint), e?.relevesChoisis), ...inventees].map((x) => [x.id, x]));
  return [...parId.values()].map((x) => {
    const delta = (e?.relevesDeStatut ?? []).filter((r) => r.source === undefined || r.source === x.id).reduce((n, r) => n + r.standing, 0);
    return { ...x, ...(delta ? { statut: { ...x.statut, standing: Math.max(0, x.statut.standing + delta) } } : {}), ...(e?.modDeGain ? { mod: e.modDeGain } : {}) };
  });
}

/** Les pièces en état qui servent la Source `source` à l'Entreprise de l'établissement `ref` (`exige`) : ses biens, et les
 *  possessions de ses investisseurs ; ni perdue, ni convalescente. PUR. ADE3 06 l.40 ; ADE3 10 l.15-17 ; MyEdO/game#5481 (maison) */
export function piecesQuiServent(s: EtatDesEntreprises & Pick<Jeu, 'possessions'>, ref: RefDeLieu, source: Pick<SourceAtteinte, 'exige'>): Possession[] {
  const investi = entrepriseDe(s, ref)?.investi ?? {};
  return s.possessions.filter((p) => !p.destroyed && !(p.nature === 'bete' && p.convalescente)
    && (p.bien?.etablissement === cleDuNoeud(ref) || investi[p.ownerId] !== undefined)
    && (source.exige ?? []).some((x) => x.id === idDuCatalogue(p) && (x.type === 'creature') === (p.nature === 'bete')));
}

/** Ce que la meilleure des pièces qui servent la Source `source` au héros `heroId` (`piecesQuiServent`) change à ses Tests de
 *  gain : le DR de ses Qualités (`weaponRollMod`), 10 points chacun. PUR. ADE3 10 l.19 ; MyEdO/game#5481 (maison) */
export function modDeLaPiece(s: EtatDesEntreprises & Pick<Jeu, 'possessions'>, heroId: IdDeHeros, source: Pick<SourceAtteinte, 'exige'>): ModLine | undefined {
  const ref = entrepriseDuHeros(s, heroId);
  const cat = catalogueDu(s);
  const drDe = (p: Possession): number => (('qualities' in p ? p.qualities : undefined) ?? []).flatMap((q) => entreeDe('qualities', q.id, cat)?.passive ?? [])
    .reduce((n, op) => n + (op.op === 'weaponRollMod' && typeof op.drMod === 'number' ? op.drMod : 0), 0);
  const meilleure = ref && source.exige && maxBy(piecesQuiServent(s, ref, source), drDe)?.item;
  const dr = meilleure ? drDe(meilleure) : 0;
  return meilleure && dr ? { label: dataLabel(possessionLabel(meilleure, cat)), value: 10 * dr, famille: 'circonstance', ref: { category: 'lieuxServices', id: sorteDeLEntreprise(s, ref) } } : undefined;
}

/** Les Sources de revenu de l'Entreprise de l'établissement `ref` au niveau suivant son niveau réel : celles dont la
 *  sienne relève une au choix (`releveAuChoix`), avec le Statut de ce relevé ; `undefined` : ce niveau n'en relève aucune.
 *  PUR. ADE3 06 l.46 */
export function sourcesARelever(s: EtatDesEntreprises, ref: RefDeLieu): { sources: SourceAtteinte[]; niveau: number } | undefined {
  const { niveaux, reel } = niveauxDe(s, ref);
  return niveaux[reel]?.apporte?.releveAuChoix ? { sources: sourcesAtteintes(apportsDe(s, ref, reel + 1), entrepriseDe(s, ref)?.relevesChoisis), niveau: reel + 1 } : undefined;
}

/** Les Sources que le niveau suivant le niveau réel de l'Entreprise de l'établissement `ref` ouvre au héros `heroId` :
 *  celles de ce niveau (`sourcesAtteintes`) qui diffèrent des siennes (`sourcesDeLEntreprise`), par un id neuf ou un
 *  Statut plus haut ; aucune sans niveau suivant. PUR. ADE3 17 l.37 */
export function sourcesDuNiveauSuivant(s: EtatDesEntreprises, ref: RefDeLieu, heroId: IdDeHeros): SourceAtteinte[] {
  const { niveaux, reel } = niveauxDe(s, ref);
  if (reel >= niveaux.length) return [];
  const siennes = new Map(sourcesDeLEntreprise(s, ref, heroId).map((x) => [x.id, x]));
  return sourcesAtteintes(apportsDe(s, ref, reel + 1), entrepriseDe(s, ref)?.relevesChoisis).filter((x) => {
    const sienne = siennes.get(x.id);
    return !sienne || !statusMeets(sienne.statut, x.statut);
  });
}

/** La Source `sourceId` de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) ; `undefined` : il n'en gère aucune, ou
 *  elle n'en a pas. PUR. ADE3 09 l.47 */
export function sourceDuHeros(s: EtatDesEntreprises, heroId: IdDeHeros, sourceId: IdDeSource | undefined): SourceAtteinte | undefined {
  const ref = sourceId === undefined ? undefined : entrepriseDuHeros(s, heroId);
  return ref && sourcesDeLEntreprise(s, ref, heroId).find((x) => x.id === sourceId);
}

/** Les Sources de l'Entreprise de l'établissement `ref` qui se reposent : celles d'un interlude sur deux (`alterne`) que
 *  ses investisseurs ont prises à l'interlude précédent (`dernieresPrises`). PUR. ADE3 18 l.27 ; ADE3 19 l.25 ; valeur
 *  maison (M20, #5481) */
export function sourcesEnRepos(s: EtatDesEntreprises, ref: RefDeLieu): IdDeSource[] {
  const prises = new Set((entrepriseDe(s, ref)?.dernieresPrises ?? []).map((x) => x.source));
  return sourcesDeLEntreprise(s, ref).filter((x) => x.alterne && prises.has(x.id)).map((x) => x.id);
}

/** Les modificateurs de la période posés sur l'Entreprise du héros `heroId` (`periode`), qui valent pour chacun de ses
 *  investisseurs ; aucun s'il n'en gère pas. PUR. ADE3 09 l.15, l.35, l.67 */
export function modificateursDeLEntreprise(s: EtatDesEntreprises, heroId: IdDeHeros): ModificateurDIntermede[] {
  const ref = entrepriseDuHeros(s, heroId);
  return ((ref && entrepriseDe(s, ref)?.periode) ?? []).map((x) => x.op);
}

/** Le modificateur `m` vise-t-il les Revenus pris par la Source `sourceId` (`undefined` : par la carrière) ? Une portée
 *  d'Entreprise (`parLEntreprise`) ne vise que ceux d'une Source, la sienne quand il en nomme une (`sourceId`).
 *  ADE3 09 l.15, l.31, l.35, l.67 */
export const viseLesRevenus = (m: { parLEntreprise?: true; sourceId?: IdDeSource }, sourceId: IdDeSource | undefined): boolean =>
  !m.parLEntreprise || (sourceId !== undefined && (m.sourceId === undefined || m.sourceId === sourceId));

/** Le modificateur de `mods` qui interdit les Revenus par la Source `sourceId` de l'Entreprise à qui en a pris `prises`
 *  par ses Sources cet interlude (`once` : après le premier) ; `undefined` : aucun. ADE3 09 l.15, l.35, l.67 ;
 *  ADE3 12 l.39 */
export const sourceInterditeDe = (mods: readonly ModificateurDIntermede[], sourceId: IdDeSource, prises = 0): ModificateurDIntermede | undefined =>
  mods.find((m) => m.op === 'revenusInterdits' && m.parLEntreprise && viseLesRevenus(m, sourceId) && (!m.once || prises >= 1));

/** Les Sources de l'Entreprise du héros `heroId` qui servent maintenant : ni au repos (`sourcesEnRepos`), ni interdites par
 *  la période de l'Entreprise (`sourceInterditeDe`), ni sans pièce que n'occupe une des Sources `prises` par d'autres
 *  (`piecesQuiServent`) ; aucune s'il n'en gère pas. PUR. ADE3 06 l.40 ; ADE3 09 l.15, l.35, l.47, l.67 ; ADE3 10 l.15-17 ;
 *  ADE3 18 l.27 ; ADE3 19 l.25 */
export function sourcesOuvertes(s: EtatDesEntreprises & Pick<Jeu, 'possessions'>, heroId: IdDeHeros, prises: readonly IdDeSource[]): SourceAtteinte[] {
  const ref = entrepriseDuHeros(s, heroId);
  if (!ref) return [];
  const repos = sourcesEnRepos(s, ref);
  const effets = modificateursDeLEntreprise(s, heroId);
  return sourcesDeLEntreprise(s, ref, heroId).filter((x) => !repos.includes(x.id) && !sourceInterditeDe(effets, x.id)
    && (!x.exige || piecesQuiServent(s, ref, x).length > prises.filter((id) => id === x.id).length));
}

/** La Source de l'Entreprise de l'établissement `ref` que ses investisseurs ont le plus prise à l'interlude précédent
 *  (`dernieresPrises`) ; à égalité ou sans prise, la première. PUR. ADE3 09 l.35 ; valeur maison (M22, #5481) */
export function sourceLaPlusPrise(s: EtatDesEntreprises, ref: RefDeLieu): SourceAtteinte | undefined {
  const prises = entrepriseDe(s, ref)?.dernieresPrises ?? [];
  const compte = (id: IdDeSource) => prises.filter((x) => x.source === id).length;
  return sourcesDeLEntreprise(s, ref).reduce<SourceAtteinte | undefined>((meilleure, x) => (meilleure === undefined || compte(x.id) > compte(meilleure.id) ? x : meilleure), undefined);
}

/** La Source de revenu par laquelle le héros `h`, du groupe ou d'une compagnie, gagne sa vie (LDB 08 l.105-112) : parmi les Sources de son Entreprise
 *  qui servent (`sourcesOuvertes`, au compte des `prises` des autres), celle au plus haut Statut qui passe le sien (`statusMeets`), à égalité la
 *  première ; `undefined` : aucune ne le passe, sa Carrière vaut. PUR. ADE3 06 l.40 ; valeur maison (M21, #5481) */
export function sourceDeGain(s: EtatDesEntreprises & Pick<Jeu, 'possessions'>, h: Combatant, prises: readonly IdDeSource[]): SourceAtteinte | undefined {
  const sien = actorStatus(h, catalogueDu(s));
  return sourcesOuvertes(s, h.id, prises).filter((x) => !statusMeets(sien, x.statut))
    .reduce<SourceAtteinte | undefined>((meilleure, x) => (meilleure === undefined || !statusMeets(meilleure.statut, x.statut) ? x : meilleure), undefined);
}

/** L'intérêt que doit l'Entreprise de l'établissement `ref` à la clôture de l'interlude, en sous de cuivre : celui de son
 *  niveau réel, au moins du premier, tant qu'une dette court, multiplié par sa majoration et son facteur ; 0 sans dette, ou
 *  quand la période l'en dispense (`interetOffert`). PUR. ADE3 06 l.36 ; ADE3 07 l.27 ; ADE3 08 l.9 ; ADE3 09 l.11, l.23,
 *  l.103, l.115, l.135 */
export function interetDu(s: EtatDesEntreprises, ref: RefDeLieu): number {
  const e = entrepriseDe(s, ref);
  const dette = e?.dette;
  if (!dette || (e.periode ?? []).some((x) => x.op.op === 'interetOffert')) return 0;
  return interetDuNiveau(s, ref) * (dette.majoration ?? 1);
}

/** L'intérêt du niveau de l'Entreprise de l'établissement `ref`, en sous de cuivre : celui de son niveau réel, au moins du
 *  premier, multiplié par le facteur de sa dette, dû ou non. SEULE lecture de l'intérêt d'un niveau. PUR. ADE3 06 l.36 ;
 *  ADE3 09 l.11, l.23, l.115 ; ADE3 10 l.31 ; ADE3 17 l.33 ; valeur maison (M30, #5481) */
export function interetDuNiveau(s: EtatDesEntreprises, ref: RefDeLieu): number {
  const { niveaux, reel } = niveauxDe(s, ref);
  return (niveaux[Math.max(1, reel) - 1]?.credit?.interet ?? 0) * (entrepriseDe(s, ref)?.dette?.facteur ?? 1);
}

/** Le montant, en sous de cuivre, que vaut `pct` pour cent de la base `base` de l'établissement `ref` : son coût de
 *  référence (`coutDeReference`), l'intérêt de son niveau (`interetDuNiveau`) ou le dernier coût payé pour lui
 *  (`dernierCout`), arrondi au supérieur. PUR. ADE3 09 l.39 ; ADE3 10 l.31 ; ADE3 17 l.33 ; DSLF 060 l.11, l.15 */
export function montantDeLEtablissement(s: EtatDesEntreprises, ref: RefDeLieu, { base, pct }: { base: 'cout' | 'interet' | 'dernierCout'; pct: number }): number {
  const montant = { cout: coutDeReference, interet: interetDuNiveau, dernierCout }[base](s, ref);
  return Math.ceil((montant * pct) / 100);
}

/** Le dernier coût payé pour l'établissement `ref`, en sous de cuivre, à défaut son coût de référence : il est né de
 *  l'auteur. PUR. DSLF 060 l.15, l.53 */
export const dernierCout = (s: EtatDesEntreprises, ref: RefDeLieu): number => etablissementDe(s.worldMap, ref)?.dernierCout ?? coutDeReference(s, ref);

/** Le coût de référence de l'établissement `ref`, en sous de cuivre : le plus haut du coût de fondation et
 *  du coût de son dernier niveau réel. PUR. ADE3 09 l.39, l.131, l.139 */
export function coutDeReference(s: EtatDesEntreprises, ref: RefDeLieu): number {
  const { niveaux, reel } = niveauxDe(s, ref);
  const cout = (n: NiveauDEtablissement | undefined) => (typeof n?.price.montant.brass === 'number' ? n.price.montant.brass : 0);
  return Math.max(cout(niveaux[0]), cout(niveaux[Math.max(1, reel) - 1]));
}

/** Le héros qui reçoit le palier d'un intérêt manqué de l'Entreprise de l'établissement `ref` : l'investisseur vivant
 *  parmi les `membres` dont l'entre-deux se clôt, au plus grand `investi`, à égalité le premier investi ; `undefined` :
 *  aucun. PUR. ADE3 07 l.27-29 */
export function porteurDuPalier(s: Pick<Jeu, 'entreprises'>, ref: RefDeLieu, membres: readonly Combatant[]): IdDeHeros | undefined {
  const investi = entrepriseDe(s, ref)?.investi ?? {};
  const vivants = Object.keys(investi).filter((id) => membres.some((h) => h.id === id && !h.dead));
  return vivants.reduce<IdDeHeros | undefined>((meilleur, id) => (meilleur === undefined || investi[id] > investi[meilleur] ? id : meilleur), undefined);
}

/** `investi` accru de `montants`, héros par héros, un montant nul faisant du héros un investisseur. PUR.
 *  ADE3 12 l.19 */
export const investiAccru = (investi: Readonly<Record<IdDeHeros, number>>, montants: Readonly<Record<IdDeHeros, number>>): Record<IdDeHeros, number> =>
  Object.entries(montants).reduce((acc, [id, n]) => ({ ...acc, [id]: (acc[id] ?? 0) + n }), { ...investi });

/** L'Entreprise `e` (absente : une neuve) où des héros investissent `apports` dans un niveau de coût `cout` : leurs apports
 *  investis, la Compétence de son atelier quand ils la choisissent, le reste du coût ajouté à la dette qui court, prêté par
 *  son créancier, sinon par celui des apports, et comptée depuis la minute `minute` quand elle naît (`Creance.depuis`). PUR. ADE3 06 l.24 ; ADE3 07 l.13 ; ADE3 09 l.103 ; ADE3 11 l.19 */
export function entrepriseInvestie(e: Entreprise | undefined, apports: ApportsDEntreprise, cout: number, minute?: number): Entreprise {
  const reste = cout - Object.values(apports.apports).reduce((n, a) => n + a, 0);
  const investie: Entreprise = { ...e, investi: investiAccru(e?.investi ?? {}, apports.apports), ...(apports.competence ? { competence: apports.competence } : {}) };
  if (reste <= 0) return investie;
  const creancier = e?.dette?.creancier ?? apports.creancier;
  if (creancier === undefined) throw new Error('entrepriseInvestie : un reste à emprunter sans créancier');
  const depuis = e?.dette?.depuis ?? minute;
  return { ...investie, dette: { ...e?.dette, montant: (e?.dette?.montant ?? 0) + reste, creancier, impayes: e?.dette?.impayes ?? 0, ...(depuis === undefined ? {} : { depuis }) } };
}

/** L'Entreprise `e` dont la dette diminue de `montant`, effacée avec tout ce qu'elle porte quand elle est soldée. PUR.
 *  ADE3 07 l.15 ; ADE3 09 l.11, l.23, l.79, l.95 */
export function entrepriseDesendettee(e: Entreprise, montant: number): Entreprise {
  const { dette, ...sans } = e;
  const reste = dette && creanceDiminuee(dette, montant);
  return reste ? { ...sans, dette: reste } : sans;
}

/** L'Entreprise `e` où le héros `heroId` rembourse `montant` de sa dette (`entrepriseDesendettee`), le remboursement
 *  investi. PUR. ADE3 07 l.15 ; ADE3 12 l.19 */
export const entrepriseRemboursee = (e: Entreprise, heroId: IdDeHeros, montant: number): Entreprise =>
  ({ ...entrepriseDesendettee(e, montant), investi: investiAccru(e.investi, { [heroId]: montant }) });

/** L'Entreprise `e` après l'intérêt de la clôture : payé par `debits` (sous de cuivre par héros), investi, sa majoration
 *  effacée ; manqué (`null`), un impayé de plus, au moins `exemple` quand la dette est reniée ; le refus levé. PUR.
 *  ADE3 07 l.19, l.23, l.27, l.29 ; ADE3 12 l.19 */
export function entrepriseApresLInteret(e: Entreprise, debits: Readonly<Record<IdDeHeros, number>> | null, exemple: number): Entreprise {
  if (!e.dette) return e;
  const dette = creanceApresLEcheance(e.dette, debits !== null, exemple);
  return debits ? { ...e, investi: investiAccru(e.investi, debits), dette } : { ...e, dette };
}

/** Les Entreprises de l'état réécrites par `f`, par l'écrivain de la carte dont les nœuds les portent (`ecrireLaCarte`). */
export function ecrireLesEntreprises(get: Get, set: Set, f: (es: Jeu['entreprises']) => Jeu['entreprises']): void {
  ecrireLaCarte(get, set, (carte) => carte, { entreprises: f(get().entreprises) });
}

/** `es` où l'Entreprise de l'établissement `ref` est réécrite par `f`. PUR. */
export const avecLEntreprise = (es: Jeu['entreprises'], ref: RefDeLieu, f: (e: Entreprise) => Entreprise): Jeu['entreprises'] => {
  const e = es[cleDuNoeud(ref)];
  return e ? { ...es, [cleDuNoeud(ref)]: f(e) } : es;
};

/** L'Entreprise `e` dont les investisseurs refusent l'intérêt ou renient la dette (`refus`), ou paient (`undefined`) à
 *  la clôture. PUR. ADE3 07 l.23, l.29 */
export const entrepriseQuiRefuse = (e: Entreprise, refus: RefusDeLaDette | undefined): Entreprise =>
  (e.dette ? { ...e, dette: creanceRefusee(e.dette, refus) } : e);

/** L'Entreprise `e` dont l'intérêt suivant est multiplié par `facteur`, jusqu'au premier payé. PUR. ADE3 07 l.27 */
export function entrepriseMajoree(e: Entreprise, facteur: number): Entreprise {
  return e.dette ? { ...e, dette: creanceMajoree(e.dette, facteur) } : e;
}

/** L'Entreprise `e` dont le niveau `niveau` relève au choix la Source `source`. PUR. ADE3 06 l.46 */
export function entrepriseReleve(e: Entreprise, niveau: number, source: IdDeSource): Entreprise {
  return { ...e, relevesChoisis: { ...e.relevesChoisis, [niveau]: source } };
}

/** L'Entreprise `e` dont la dette multiplie l'intérêt par `facteur` tant qu'elle court. PUR. ADE3 09 l.23 */
export function entrepriseMultipliee(e: Entreprise, facteur: number): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, facteur } } : e;
}

/** L'Entreprise `e` dont la dette suspend les avantages du dernier niveau tant qu'elle court. PUR. ADE3 09 l.11 */
export function entrepriseSuspendue(e: Entreprise): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, niveauSuspendu: true } } : e;
}

/** L'Entreprise `e` dont la dette passe au créancier `creancier`, son montant et ses impayés gardés. PUR. ADE3 09 l.63 */
export function entrepriseCedee(e: Entreprise, creancier: string): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, creancier } } : e;
}

/** L'Entreprise `e` où se pose `effet` pour la période ; compté en Revenus, il remplace celui du même libellé. PUR.
 *  ADE3 09 l.15 ; ADE3 18 l.19 */
export const entrepriseAvecEffet = (e: Entreprise, effet: EffetDePeriode): Entreprise =>
  ({ ...e, periode: [...(e.periode ?? []).filter((x) => effet.jusqua !== 'epuisement' || x.jusqua !== 'epuisement' || x.op.label !== effet.op.label), effet] });

/** L'Entreprise `e` dont un investisseur vient de prendre ses Revenus par la Source `source` : ses effets comptés en Revenus
 *  qui la visent (`viseLesRevenus`) en ont un de moins à courir. PUR. ADE3 18 l.19 */
export function entrepriseApresRevenus(e: Entreprise, source: IdDeSource): Entreprise {
  const { periode = [], ...sans } = e;
  const restants = periode.flatMap((x): EffetDePeriode[] => {
    if (x.op.op !== 'revenusDIntermede' || !x.op.fois || !viseLesRevenus(x.op, source)) return [x];
    return x.op.fois > 1 ? [{ ...x, op: { ...x.op, fois: x.op.fois - 1 } }] : [];
  });
  return { ...sans, ...(restants.length ? { periode: restants } : {}) };
}

/** L'Entreprise `e` où un Événement change le Statut d'une Source, ou de toutes (`releve`). PUR. ADE3 09 l.43, l.107, l.127 */
export const entrepriseAvecReleve = (e: Entreprise, releve: ReleveDeStatut): Entreprise =>
  ({ ...e, relevesDeStatut: [...(e.relevesDeStatut ?? []), releve] });

/** L'Entreprise `e` qui invente la Source `source`. PUR. ADE3 09 l.123 ; ADE3 14 l.37 ; ADE3 17 l.37 */
export const entrepriseInnovante = (e: Entreprise, source: SourceInventee): Entreprise =>
  ({ ...e, sourcesInventees: [...(e.sourcesInventees ?? []), source] });

/** La suite `suite` est-elle celle de `x` : même rangée, même déclencheur ? PUR. */
const memeSuite = (x: SuiteDEntreprise, suite: SuiteDEntreprise): boolean =>
  x.rangee === suite.rangee && ('apres' in x ? 'apres' in suite && x.apres === suite.apres : 'moment' in suite);

/** L'Entreprise `e` qui garde la suite `suite`, sauf si elle la garde déjà (même rangée, même déclencheur). PUR.
 *  ADE3 18 l.31 */
export const entrepriseAvecSuite = (e: Entreprise, suite: SuiteDEntreprise): Entreprise =>
  ((e.suites ?? []).some((x) => memeSuite(x, suite)) ? e : { ...e, suites: [...(e.suites ?? []), suite] });

/** L'Entreprise `e` sans les suites que `retiree` désigne. PUR. ADE3 18 l.31 */
export function entrepriseSansSuites(e: Entreprise, retiree: (x: SuiteDEntreprise) => boolean): Entreprise {
  const { suites, ...sans } = e;
  const restent = (suites ?? []).filter((x) => !retiree(x));
  return restent.length ? { ...sans, suites: restent } : sans;
}

/** L'Entreprise `e` dont les Tests de gain prennent le modificateur `modDeGain` de sa rangée, posé et non cumulé. PUR.
 *  ADE3 09 l.67 ; valeur maison (M28, #5481) */
export const entrepriseAuModDeGain = (e: Entreprise, modDeGain: NonNullable<Entreprise['modDeGain']>): Entreprise => ({ ...e, modDeGain });

/** Les Entreprises de `s` à la clôture de l'interlude où chaque héros a pris ses Revenus par les Sources `prises` : chacune
 *  garde les Sources que ses investisseurs ont prises, une par Revenus pris (`dernieresPrises`). PUR. ADE3 09 l.35 ;
 *  ADE3 18 l.27 ; ADE3 19 l.25 */
export function entreprisesALaCloture(s: EtatDesEntreprises, prises: Readonly<Record<IdDeHeros, readonly IdDeSource[]>>): Jeu['entreprises'] {
  return { ...s.entreprises, ...Object.fromEntries(etablissementsDEntreprise(s).map((ref) => {
    const { dernieresPrises: _, ...e } = entrepriseDe(s, ref)!;
    const dernieres = Object.keys(e.investi).flatMap((heroId) => (prises[heroId] ?? []).map((source) => ({ heroId, source })));
    return [cleDuNoeud(ref), dernieres.length ? { ...e, dernieresPrises: dernieres } : e];
  })) };
}

/** `es` où meurt ce que les Événements ont posé jusqu'à la borne `borne` : effets de période, relevés de Statut et Sources
 *  inventées. SEULE purge des Entreprises. PUR. ADE3 09 l.15, l.35, l.107 ; ADE3 14 l.37 ; ADE3 17 l.37 */
export function entreprisesPurgees(es: Jeu['entreprises'], borne: BorneDeLaPeriode): Jeu['entreprises'] {
  return Object.fromEntries(Object.entries(es).map(([cle, e]) => {
    const { periode, relevesDeStatut, sourcesInventees, ...sans } = e;
    const effets = (periode ?? []).filter((x) => x.jusqua !== borne);
    const releves = (relevesDeStatut ?? []).filter((x) => x.jusqua !== borne);
    const inventees = (sourcesInventees ?? []).filter((x) => x.jusqua !== borne);
    return [cle, { ...sans, ...(effets.length ? { periode: effets } : {}), ...(releves.length ? { relevesDeStatut: releves } : {}), ...(inventees.length ? { sourcesInventees: inventees } : {}) }];
  }));
}
