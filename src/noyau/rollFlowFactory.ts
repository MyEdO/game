/**
 * Fabrique générique des « flux de jet différé ».
 *
 * Chaque jet suit le MÊME cycle de vie :
 *
 *   ouvrir (pending posé) → Lancer (`lancer`) → Chance : relancer (`relancer`) ou +1 DR (`ajouterUnDR`) →
 *   réussite forcée (`forcerLaReussite`), chaque dépense telle que sa réserve l'offre (`characteristics.options`) →
 *   Appliquer / Annuler. LDB 12 l.40 ; LDB 17 l.23-24, l.68 ; CRB 025 l.10, l.32
 *
 * La fabrique centralise la plomberie commune (gardes, dépense de Chance/Résilience, drapeau
 * `rerolled`, patch de re-rendu) ; chaque flux ne déclare QUE sa partie métier via `RollFlowSpec`
 * (cf. `rollFlowSpecs.ts`). Le corps de « Appliquer » (`CloturesDuJet`, joué par `jetValider(flux)`) reste écrit à la
 * main : ses effets sont tous différents — c'est la règle, pas la plomberie.
 *
 * Garde-fou : les primitives de résolution (RNG, moteur) ne sont appelées QUE par `resolve`/`reresolve`/`bonus.derive`/
 * `force.derive`, que seuls les résolveurs générés ici invoquent (`roll-modal-invariant.hors-store.test.ts`).
 */
import type { FermetureDuJet, RaisonDuRefus } from '../engine/journal';
import type { Jeu } from './etat';
import { compagnieDeLaPlace, effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, depenseOfferteDe, entreeDe, entreeOfferteDe, type Catalogue, type DepenseDeReserve } from '../data/schemas/catalogue/catalogue';
import type { TestPolicy } from '../engine/testPolicy';
import { POLITIQUES_DU_COEUR } from '../engine/politiqueDuCoeur';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import type { ActiveEffect, Combatant, ContexteDeTest, Difficulty, LigneDeSource, ReverseQuery } from '../engine/types';
import { RULE_REF } from '../engine/ruleRefs';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { chanceInterdite } from '../engine/skills';
import { acteursEnJeu, porteurParId } from './monde/combatants';
import { chanceDisponible } from './reserveCommune';
import { lanceursDeLaRelance, payeurDeLaRelance, payeurHumain, relanceDOffice } from './relanceImposee';
import { apportsDuPorteur, lireLePorteur } from './soldeDuJet';
import { entreeDUsage, leveeDuJet, levierSansMalus, subitUnMalus } from './usagesDeSeanceDuJet';
import { malusDeLaLigne, type RollLineParts } from './ligneDeJet';
import { prendreLUsageDeSeance } from '../engine/usagesDeSeance';
import type { MenaceId } from '../engine/menace';
import { changeLIssue, issuesOffertes, type SourceDUsage } from '../engine/issueDeSeance';
import {
  consommerLaRelance,
  relanceGratuite,
  relanceVautApres,
  type JetARelancer,
} from '../engine/activeFlags';
import { relanceTenueDe, type JetRelance } from '../engine/relanceTenue';
import { finDEffet, modificateurAuChoix } from '../engine/conditions';
import { cadenceAuto } from '../engine/cadence';
import { d100, type DiceSpec } from '../engine/dice';
import { battleRng } from './battleRng';
import { touchActors } from './combatOrParty';
import { journaliser } from './combatLog';
import { surfaceOf } from './rollSeam';
import { tenuParUnHumain } from './sieges';
import { payerLaRelance } from './combat/triggeredTest';
import { requeteDuTesteur } from './voyageursDuTrajet';
import { corrompreParLaChance, depenserLaChance, payerLePacte } from './corruptionFlow';
import { faveurDuPacte, recoitLaCorruption, type FaveurDuPacte } from '../engine/corruption';
import { effectivelyHostile, estUnHeros } from '../engine/relations';

import type { Get, PatchDeFlux, Set } from './flowTypes';
import { hoteHorsDuCurseur } from './slotsDeJet';
import { issueDecideeDe, marquerLeChefDeGuerre } from './cascade';
import type { Cloture } from './pendings/cloture';
import {
  bumpSL,
  evaluateTest,
  maxForcedRoll,
  forcedTR,
  reussiteForcee,
  bestForcedRoll,
  cibleBrute,
  sansCibleMesuree,
  cibleDe,
  forcerSansDe,
  relancer,
  jeterLeDe,
  avecLaSourceDuPorteur,
  avecLeDeImpose,
  type CadreDuTest,
  type CeQueTeste,
  type JetDeTest,
  type MalusDuJet,
  type TestResult,
  cibleDuTest,
  type Cible,
  type RelanceOfferte,
  type CibleMesuree,
  contexteDuJet,
  deciderLeTest,
  type IssueDecidee,
  type VerdictDuJet,
  suivreLaRelanceAuDe,
  jeterLeD100,
  ECHEC_SANS_JET,
} from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import {
  applyReverse,
  inverseSansAvantage,
  reverseAvailable as engineReverseAvailable,
  reversePreview as engineReversePreview,
  type EvaluationDeRangee,
  type IssueDuDe,
  deCompte,
} from '../engine/reverseToken';
import { clampFixedRoll } from '../engine/fixedDie';
import { TestOutcome } from '../engine/testOutcome';
import { canFixDie, influencesLocally } from './netOwnership';
import { VERBES_DE_JET, type RollVerb } from './flowVerbs';
import { tableTotale } from '../lib/tableTotale';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import { valeurDeLaReserve, varierLaReserve, type ReserveVariee } from '../engine/talentEffects';
import { entreeDeFait, type Applique, type FaitDeReserve } from '../engine/faits';

// FENÊTRES D'INFLUENCE — prédicats PURS, écrits UNE fois, à côté des ops qui les exécutent
// (`opReroll`, `opBonusSL`, `opDarkPact`, `opForceSuccess`) et qui les appellent pour se garder. Ils rendent
// ce qui FERME le verbe (`FermetureDuJet`), `null` quand il est ouvert. La coquille d'affichage les consomme
// (rangée, influence, Chance), et la fabrique les compose en `fermetures` pour le
// lecteur des verbes ouverts (`verbesOuverts.ts`) : une modale ne déclare que les FAITS de son jet, jamais une
// éligibilité.
//
// Ce qu'ils NE disent PAS : si le flux OFFRE le verbe. Cela se lit à la PRÉSENCE du handler
// (`onReroll`/`onDarkPact`/`onForce`) — un flux qui n'offre pas la Résilience ne passe pas `onForce`,
// et aucun booléen ne peut le rallumer.


/** Les fermetures dont la fenêtre affiche le geste refusé avec sa raison. */
export const FERMETURES_DITES: ReadonlySet<FermetureDuJet> = new Set<FermetureDuJet>([
  'choixCritiqueDu', 'actionEngagee', 'etapeHoteEnAttente', 'horsSiege', 'noteNonCouverte', 'revenusObliges', 'choixAReprendre',
]);

/** Ce qui ferme chaque verbe de jet (`null` : ouvert), clôture (`valider`) comprise, lu par `RollFlowHandlers.fermetures`. */
export type FermeturesDuJet = Record<RollVerb, FermetureDuJet | null>;

/** Ressources d'influence du jeteur — dérivées du `Combatant`, ou fournies en primitives par une
 *  vue pure (rangée sans objet `Combatant`). Construite par `actorInfluenceView`, jamais à la main. */
export interface RollActorView {
  peutPactiser: boolean;
  fortune: number;
  /** Ce que porte la réserve que débite le forçage (`forcerLaReussite.reserve`). LDB 17 l.68 ; CRB 025 l.30 ; CRB 116 l.35 ;
   *  #6017 */
  resilience: number;
  /** Les dépenses de Chance et de Résilience que jouent les verbes de même nom, telles que l'édition de la partie les
   *  offre (`characteristics.options`), absentes sinon. LDB 17 l.23-24, l.68 ; CRB 025 l.9-10, l.32 */
  relancer?: DepenseDeReserve;
  ajouterUnDR?: DepenseDeReserve;
  gagnerUnAvantage?: DepenseDeReserve;
  forcerLaReussite?: DepenseDeReserve;
  /** Un Test relancé ne se relance plus : la règle de cadre `relance`, offerte à l'édition de la partie. LDB 12 l.40 */
  relanceUnique: boolean;
  /** Relance GRATUITE armée, après un échec ou une réussite seulement si sa source la restreint (`freeRerollAvailable`).
   *  LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101 ; HEPG 09 l.158 ; TT 11 l.96 */
  freeReroll?: Pick<RelanceOfferte, 'apres'>;
  /** Aucun point de Chance à ce Test (`chanceInterdite`, CRB 047 l.77). */
  chanceInterdite: boolean;
}

/** État du jet de la rangée. `failed` se juge sur le jet PROPRE, jamais sur l'issue d'une opposition, qui a son propre
 *  champ, `lost`. LDB 12 l.13 */
export interface RollInfluenceView {
  rolled: boolean;
  failed: boolean;
  rerolled?: boolean;
  /** Son résultat tient, d'une relance qui le dit (`PendingBase.relanceTenue`). TT 11 l.96 */
  relanceTenue?: boolean;
  /** L'Avantage de la Chance est déjà acheté pour ce Test (`PendingBase.avantageAchete`). CRB 025 l.9 */
  avantageAchete?: boolean;
  /** Test OPPOSÉ : cette rangée PERD l'opposition, jet propre réussi compris. LDB 17 l.68 ; LDB 12 l.13 */
  lost?: boolean;
  /** Résultat choisi par une réussite forcée (`PendingBase.forcee`) : aucun dé à relancer. CRB 025 l.32 ; CRB 076 l.97 */
  forcee?: boolean;
}

/** Le joueur a-t-il acheté la réussite de ce jet, dont il choisit alors le dé ? LDB 17 l.68 */
const reussiteAchetee = (slot: PendingBase): boolean => !!slot.forcee && !slot.sansDe;

/** La Compétence (id) d'un Test, ou `undefined`. */
const competenceDuTest = (teste: CeQueTeste | undefined): string | undefined => (teste && 'skill' in teste ? teste.skill?.id : undefined);

/** Ce que la relance lit d'un jet : ce qu'il teste, ce qu'en lit une relance gratuite, et celle que lui offre l'adversaire
 *  (`relanceContreLui`) ou son porteur (`relanceTenueDe`). */
type JetLuParLaRelance = Partial<Pick<JetDeTest, 'teste' | 'relanceOfferte'>> & JetARelancer & { readonly compagnons?: readonly Combatant[] };

/** La relance gratuite de `actor` pour `jet`, à défaut celle que porte un de ses `compagnons`. DSLF 079 l.69 */
function relanceDuJet(actor: Combatant, jet: JetLuParLaRelance | null | undefined, echec: boolean): { porteur: Combatant; effet: ActiveEffect } | undefined {
  for (const porteur of [actor, ...(jet?.compagnons ?? [])]) {
    const effet = relanceGratuite(porteur, competenceDuTest(jet?.teste), echec, { ...jet, dAutrui: porteur !== actor });
    if (effet) return { porteur, effet };
  }
  return undefined;
}

/** Ce que la relance du porteur `id` lit du cadre de `jet` : un Test d'Activité de voyage, et les compagnons qui l'y aident. */
function voyageDuJet(s: Jeu & Partial<CatalogueDeLaPartie>, id: string | null | undefined, jet: Pick<JetDeTest, 'cadre'> | null | undefined): Pick<JetLuParLaRelance, 'enVoyage' | 'compagnons'> {
  const activite = jet?.cadre?.activite && entreeDe('activities', jet.cadre.activite.id, catalogueDu(s));
  const place = id == null ? undefined : placeDuHeros(s, id);
  if (!place || !activite?.contexts?.includes('voyage')) return {};
  return { enVoyage: true, compagnons: effectifDeLaCompagnie(s, compagnieDeLaPlace(s, place)).filter((h) => h.id !== id && !h.dead) };
}

/** Relance GRATUITE du jet `jet` de l'acteur, qu'elle soit armée sur lui ou offerte au jet : après quelle issue elle vaut,
 *  les deux sans `apres`. LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101 ; HEPG 09 l.158 ; TT 11 l.96 */
export function freeRerollAvailable(actor: Combatant | null | undefined, jet: JetLuParLaRelance | null | undefined): RollActorView['freeReroll'] {
  const vaut = (echec: boolean): boolean => (!!actor && !!relanceDuJet(actor, jet, echec)) || relanceVautApres(jet?.relanceOfferte, echec);
  const [echec, reussite] = [vaut(true), vaut(false)];
  if (!echec && !reussite) return undefined;
  return echec && reussite ? {} : { apres: echec ? 'echec' : 'reussite' };
}

/** Construit la vue de ressources — CONSTRUCTEUR UNIQUE : l'acteur fait foi, les primitives ne
 *  servent qu'aux vues sans `Combatant` et priment quand elles sont fournies. */
export function actorInfluenceView(
  actor?: Combatant | null,
  over?: { fortune?: number; resilience?: number },
  jet?: JetLuParLaRelance | null,
  cat: Catalogue = catalogueDuProcessus(),
): RollActorView {
  const teste = jet?.teste;
  const forcerLaReussite = depenseOfferteDe('resilience', 'je-ne-faillirai-pas', cat);
  const reserve = forcerLaReussite?.reserve;
  return {
    peutPactiser: !!entreeOfferteDe('regles', 'sombre-pacte', cat) && !!actor && estUnHeros(actor) && recoitLaCorruption(actor),
    fortune: over?.fortune ?? actor?.fortune ?? 0,
    resilience: over?.resilience ?? (actor && reserve ? valeurDeLaReserve(actor, reserve) : 0),
    relancer: depenseOfferteDe('chance', 'relancer', cat),
    ajouterUnDR: depenseOfferteDe('chance', 'ajouterUnDR', cat),
    gagnerUnAvantage: depenseOfferteDe('chance', 'gagnerUnAvantage', cat),
    forcerLaReussite,
    relanceUnique: !!entreeOfferteDe('regles', 'relance', cat),
    freeReroll: freeRerollAvailable(actor, jet),
    chanceInterdite: !!actor && chanceInterdite(actor, teste && !('puissance' in teste) ? teste : undefined, cat),
  };
}

/** Chance, ou relance gratuite. `failed` se juge sur le jet propre. Fenêtre de `opReroll`. LDB 17 l.23 ; LDB 12 l.13,
 *  l.40 ; CRB 025 l.10 ; CRB 076 l.97 ; LDB 41 */
export function fermetureDeLaRelance(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!v.rolled) return 'jetNonLance';
  if (v.relanceTenue || (a.relanceUnique && v.rerolled)) return 'dejaRelance';
  if (relanceVautApres(a.freeReroll, v.failed)) return null;
  if (!a.relancer) return !a.freeReroll ? 'nonOffert' : v.failed ? 'jetRate' : 'jetReussi';
  if (a.relancer.surEchecSeulement && !v.failed) return 'jetReussi';
  if (v.forcee) return 'jetImpose';
  if (a.chanceInterdite) return 'chanceInterdite';
  return a.fortune > 0 ? null : 'sansChance';
}

/** Chance « +1 DR » : LDB 17 l.24 ; #1816. Fenêtre de `opBonusSL`. */
export function fermetureDuBonus(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!a.ajouterUnDR) return 'nonOffert';
  if (!v.rolled) return 'jetNonLance';
  if (a.chanceInterdite) return 'chanceInterdite';
  return a.fortune > 0 ? null : 'sansChance';
}

/** Chance « Gagner un Avantage », avant le jet, une fois par Test : CRB 025 l.9. Fenêtre de `gagnerUnAvantage`. */
export function fermetureDeLAvantage(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!a.gagnerUnAvantage) return 'nonOffert';
  if (v.rolled) return 'jetLance';
  if (v.avantageAchete) return 'dejaPris';
  if (a.chanceInterdite) return 'chanceInterdite';
  return a.fortune > 0 ? null : 'sansChance';
}

/** Sombre Pacte : LDB 19 l.17 ; #1816. Fenêtre de `opDarkPact`. */
export function fermetureDuPacte(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!v.rolled) return 'jetNonLance';
  return a.peutPactiser ? null : 'reserveAuxHeros';
}

/** « Je ne faillirai pas ! » : LDB 17 l.68 ; CRB 025 l.30-32. Composée par `fermetureDuForcage`, fenêtre de
 *  `forcerLaReussite`. */
export function fermetureDeLaResilience(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!a.forcerLaReussite || (v.rolled && !a.forcerLaReussite.apresLeJet)) return 'nonOffert';
  if (v.rolled && !v.failed && !v.lost) return 'jetReussi';
  return a.resilience > 0 ? null : 'sansResilience';
}

/** Ce qu'un slot, ou le pending entier, range de la ligne de son jet. */
type LigneRangee = Partial<Pick<RollLineParts, 'mods' | 'modsDR' | 'difficulty' | 'difficultyParts' | 'difficultyCombined'>>;

/** Champs communs à tous les objets `pending*` gérés par la fabrique. */
export interface PendingBase {
  rerolled?: boolean;
  /** Le lanceur qui a payé la relance imposée au jet du slot, ou au jet figé qui lui fait face. LDB 48 l.197 */
  relanceImposee?: string;
  /** Le jet posé vient d'une relance dont le résultat tient (op `relanceTenue`) : il ne se relance plus. TT 11 l.96 */
  relanceTenue?: true;
  /** Avantage acheté par la Chance avant le jet, posé par `gagnerUnAvantage` : il vaut pour chaque jet du porteur de ce
   *  Test, relances comprises (`avecLaSourceDuPorteur`), et meurt avec lui. CRB 025 l.9-10 ; CRB 024 l.52-54 */
  avantageAchete?: true;
  /** Le Test se joue sans modificateur négatif, posé par `jouerSansMalus` avant le jet : il vaut pour chaque jet du porteur
   *  de ce Test, relances comprises, et meurt avec lui. CRB 021 l.652 */
  sansMalus?: true;
  /** Le bonus qu'un effet laissait au choix du porteur, posé par `jouerLeModificateur` avant le jet : il vaut pour chaque jet du
   *  porteur de ce Test, relances comprises, et meurt avec lui. PDTC 27 l.363 */
  modificateurJoue?: LigneDeSource;
  /** Dé qu'un objet du porteur impose à ce Test, décidé avant le jet : il vaut pour chaque jet du porteur, relances comprises
   *  (`avecLeDeImpose`). DPG 34 l.219, l.437 */
  deImpose?: number;
  /** Le jet posé a pris le DR du Chef de guerre en vue (`chefDeGuerreRound`) : le jet qui le remplace le lui rend. LDB 10 l.1085 */
  chefDeGuerrePris?: true;
  /** Réussite forcée, posée par `forcerLaReussite`, qui ouvre `imposerLeResultat`. LDB 17 l.68 ; CRB 025 l.32 */
  forcee?: true;
  /** Issue que le porteur a décidée (`deciderLIssue`), et la source de l'usage pris (`null` : aucun) : elle ferme toute influence.
   *  LDB 10 l.1016-1020 ; CRB 021 l.514 ; HEPG 17 l.21 */
  decidee?: { issue: VerdictDuJet; de: SourceDUsage | null };
  /** MENACE à laquelle ce Test résiste, posée par le site qui ouvre le pending ou l'étape ; lue par le verbe
   *  `deciderLIssue`. LDB 10 l.1016-1020 */
  menace?: MenaceId;
  /** Le jet qu'un pending porte à plat est pris d'office (`TestResult.sansDe`) : son `forcee` n'est pas une réussite
   *  achetée, dont le joueur choisit le dé. LDB 10 l.1020 ; LDB 17 l.68 */
  sansDe?: true;
  /** DÉ FIXÉ à la main (option de confort « Dés fixés », `engine/fixedDie.ts`) — PROVENANCE, pas une
   *  règle : distingue le dé saisi par le joueur (aucun coût, jet évalué au naturel) du dé CHOISI de la
   *  Résilience (`forcee`, réussite garantie). Lu par l'UI (mention « dé fixé » sur la rangée). */
  fixed?: boolean;
}

/**
 * Résolution FORCÉE, 5ᵉ argument de `resolve` : `{}` pour `forcerLaReussite` (dé par défaut du flux), `{ roll: n }`
 * pour `imposerLeResultat` (dé choisi), `{ decidee }` pour `deciderLIssue` (issue et DR posés). Absent : jet normal (RNG).
 * LDB 17 l.68 ; CRB 025 l.32 ; LDB 10 l.1016-1020
 */
export interface ForcedResolve {
  roll?: number;
  /** Issue décidée d'office — seulement via le verbe `deciderLIssue` (`caps.deciderLIssue`) ; les flux qui ne le
   *  déclarent pas ne la reçoivent jamais. */
  decidee?: IssueDecidee;
  /** Le dé `roll` est FIXÉ par le joueur (option « Dés fixés »), pas choisi au titre de la Résilience :
   *  le résolveur l'évalue AU NATUREL (`evaluateTest`) — réussite, DR et double se dérivent du dé, aucune
   *  réussite garantie ni plancher de DR. Jamais posé par `forcerLaReussite`/`deciderLIssue`. */
  fixed?: boolean;
}

/**
 * Props du sélecteur de dé PARTAGÉ (« Je ne faillirai pas ! », LDB 17 l.68). Renvoyé par
 * `caps.picker` quand le Test forcé offre un CHOIX du dé (attaque/défense/incantation/piétinement/
 * Peur) — `null` = pas de picker (flux binaire, ou avant `forcerLaReussite`). Le dé choisi pilote le DR,
 * le Critique (11) ET la localisation inversée. Co-localisé avec `resolve` : un seul endroit connaît
 * la forme du résultat du flux.
 */
export interface ForcedPick {
  roll: number;
  /** Cible du dé (`cibleDe` du jet posé) : le constructeur qui réévalue le dé (`evaluateTest`/`forcedTR`) la borne
   *  et en mesure l'écrêtage lui-même. */
  cible: Cible;
  /** Valeur NUE testée (avant Difficulté et modificateurs), quand le slot la porte : le `TestResult`
   *  reconstruit sur un dé CHOISI ou FIXÉ la reconduit, faute de quoi le départage d'un Test opposé
   *  (LDB 12 l.160) retombe sur les cibles modifiées des deux camps. */
  base?: number;
  /** Le double (11) a un effet (Coup/Incantation Critique) → bouton « 11 · Critique ». */
  critable?: boolean;
  /** Les dés du jet, la plage de ce qu'ils sortent, et le nombre d'un lot lu dé par dé (`CascadeDeDecl.chacunSous`), et
   *  s'il se lit au seul siège MJ (`auMJ`, GMI 01 l.38-64) ; absent : un d100. */
  tirage?: { des: Pick<DiceSpec, 'n' | 'sides'>; plage: { min: number; max: number }; chacunSous?: number; auMJ?: true };
}

/** Dé LU sur un jet posé (`TestResult`, `RollBreakdown`, ou sa projection stockée) : la cible d'un dé qui le remplace
 *  (`cibleDe`) et sa valeur nue. SEULE forme de lecture des accesseurs de dé. */
export function deDuJet(t: CibleMesuree & { roll: number; base?: number }, critable = false): ForcedPick {
  return { roll: t.roll, cible: cibleDe(t), ...(t.base != null ? { base: t.base } : {}), critable };
}

/**
 * Lentille de DÉRIVATION des verbes d'influence (Chance +1 DR / Résilience « Je ne faillirai pas ! » /
 * Résistance Menace). Ces règles sont GLOBALES (LDB 17 l.24/68) : quand un flux fournit sa lentille,
 * la fabrique compose `ajouterUnDR`/`forcerLaReussite`/`imposerLeResultat`/`deciderLIssue` DEPUIS elle — la mécanique vit
 * seulement ICI, le flux ne déclare que SA FORME. Un flux sans lentille retombe sur le chemin `resolve(forced)`
 * / `bonus.derive` (repli). Le `+1 DR` passe TOUJOURS par `bumpSL`, qui n'écrit jamais `success`
 * (LDB 17 l.24 ; succès du Test : LDB 12 l.11).
 */
export interface RollFlowLens<P extends PendingBase, Slot extends PendingBase = P> {
  /** TestResult ACTEUR courant du slot (post-jet), ou `null` (pas encore lancé / rien à re-dériver). */
  actorTR: (slot: Slot) => TestResult | null;
  /** Re-dérive le patch du slot depuis un TestResult acteur canonique — FINISHER PUR (aucun RNG) : re-oppose
   *  contre le figé si opposé, projette vers la forme concrète. `null` = cas interdit (pas de dépense). */
  applyRoll: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, get: Get, tr: TestResult, p: P) => Partial<Slot> | null;
  /** Cible du dé de l'acteur (valeur ≤ = réussite) → source de `maxForcedRoll`/`evaluateTest`. ABSENT ⇒ le
   *  flux ne construit jamais de dé forcé (opposé binaire → `forceWin` ; pas de picker → pas de setForcedRoll). */
  dieTarget?: (slot: Slot, actor: Combatant, s?: Jeu & Partial<CatalogueDeLaPartie>) => Cible | null;
  /** Plancher de DR d'une réussite forcée (défaut 1 ; opposé attaque/défense : DR de l'opposant + 1). */
  floorSL?: (slot: Slot, actor: Combatant) => number;
  /** forceSuccess « sans re-dériver le dé » : opposé BINAIRE (→ issue « success ») ou flip-success simple.
   *  PRÉSENT ⇒ forceSuccess l'utilise au lieu de `applyRoll(forcedTR(…))`. `null` = interdit / déjà réussi. */
  forceWin?: (slot: Slot, actor: Combatant, tr: TestResult | null) => Partial<Slot> | null;
  /** Ce que teste le dé de l'acteur (#4848), le sujet qui calcule sa cible : le jet que la fabrique construit
   *  (`forcedTR`, `jeterLeDe`) le nomme. */
  teste: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, p: P) => CeQueTeste;
}

/** La clé du store où vit l'attente d'un flux. */
type CleDAttente = Exclude<keyof Jeu, 'journal'> & string;

/** L'attente d'un flux que porte autre chose qu'une clé du store (une étape de la séquence) : ce qui l'y lit, `null` hors de sa
 *  main, et l'écriture qui l'y range. */
export interface AttenteDuFlux<P> {
  lire: (s: Jeu) => P | null;
  ranger: (s: Jeu, p: P) => PatchDeFlux;
}

export interface RollFlowSpec<P extends PendingBase, Slot extends PendingBase = P> {
  /** Où vit l'attente du flux : sa clé dans le store (ex. `'pendingCascade'`), ou ce qui la porte ailleurs (`AttenteDuFlux`). */
  key: CleDAttente | AttenteDuFlux<P>;
  /**
   * MULTI (N jets dans une modale) : énumère les SLOTS de jet du pending, leur id, et les ré-injecte.
   * ABSENT ⇒ MONO : le pending EST le slot unique (`pid` ignoré par les handlers). Une SEULE fabrique
   * pour les deux — le mono est le cas dégénéré N=1 (plus de `makeMultiRollFlow` recopié).
   */
  multi?: {
    slots: (p: P, s: Jeu & Partial<CatalogueDeLaPartie>) => Slot[];
    idOf: (slot: Slot) => string;
    replace: (p: P, slots: Slot[]) => P;
    /** Flux SÉQUENTIEL : le refus du slot `pid` qui ne se joue pas maintenant, `null` s'il se joue. Un verbe refusé
     *  le dit (`refuserGeste`) et ne fait rien ; une lecture (`reverseAvailable`) n'en écrit rien. Absent : tout slot
     *  se joue. */
    refusDuSlot?: (s: Jeu & Partial<CatalogueDeLaPartie>, pid: string, enFace?: boolean) => RaisonDuRefus | null;
    /** Le jet sans rangée de la fenêtre, quand il n'est pas celui de chaque rangée à lancer (`rangeesALancer`) : la
     *  séquence entière (« Tout résoudre », `cascade`). Absent : chaque rangée à lancer. */
    sansRangee?: (get: Get, set: Set) => void;
    /** Ce qui ferme les verbes de jet du slot `pid` dont le jet n'est pas le sien (affichage, bande), ses réglages suivant leur
     *  phase ; `null` : le slot jette le sien, ou n'a pas la main. */
    fermetureSansJet?: (p: P, pid: string) => FermetureDuJet | null;
  };
  /** Le jet du slot porte une attaque. PDTC 35 l.13 */
  attaque?: true;
  /** Le jet a-t-il déjà été lancé ? (`slot.result != null` / `slot.roll != null`). */
  rolled: (slot: Slot, s: Jeu & Partial<CatalogueDeLaPartie>) => boolean;
  /** L'acteur qui dépense Chance/Résilience. `undefined` → l'action de dépense est ignorée. */
  actor: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, p: P) => Combatant | undefined;
  /**
   * Patch du SLOT qui pose le jet (appelle le moteur + RNG). `null` → abandon silencieux
   * (précondition manquante : cible disparue, sort introuvable…) — AVANT toute dépense de point.
   * `actor` peut être `undefined` au premier jet (certains flux n'en ont pas besoin pour lancer).
   * `get` : accès au store pour les résolveurs qui lisent l'environnement (resolveAttack). `forced`
   * (seulement si `caps.forcer`) : Résilience — cf. `ForcedResolve`. Absent → jet normal. `p` (dernier
   * arg) : le pending parent, pour un flux multi qui lit un contexte partagé (MONO : `slot === p`).
   */
  resolve: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, get: Get, forced?: ForcedResolve, p?: P) => Partial<Slot> | null;
  /** Les modificateurs négatifs du jet du slot avant son dé (`malusDeLaLigne`), quand il ne range pas la ligne qui les nomme.
   *  CRB 021 l.652 */
  malus?: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, p: P, get: Get) => MalusDuJet | undefined;
  /** Patch de RELANCE (défaut : `resolve`) — utile en Test opposé où l'adversaire garde son jet figé. */
  reresolve?: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, get: Get, p?: P) => Partial<Slot> | null;
  /**
   * ISSUE CANONIQUE du slot, SCELLÉE (#275 Décision 2 : seul `TestOutcome.seal` la construit) : SOURCE UNIQUE de « réussi + de combien ». La fabrique
   * DÉRIVE d'elle le gating de la Chance/Pacte/Résistance (`failed = !outcome(slot).won`), sans
   * prédicat `failed` séparé qui pourrait DIVERGER de l'issue réelle du flux. `won` lit un jet EXISTANT ;
   * le « a-t-il été lancé ? » reste porté par `rolled(slot)` (Chance : LDB 12, jet propre raté, 1× max).
   */
  outcome: (slot: Slot, s: Jeu & Partial<CatalogueDeLaPartie>) => TestOutcome;
  /** Chance « +1 DR » (absent → le flux ne l'offre pas). `guard` → cas interdits (ex. Test binaire). */
  bonus?: { guard?: (slot: Slot) => boolean; derive: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, p?: P) => Partial<Slot> | null };
  /**
   * Inversion de Test (LDB 23 l.209/218, jeton d'Activité ; LDB 10, Talents « vous pouvez inverser ») :
   * un CHOIX du joueur (jamais automatique, #558). Deux gates DISTINCTES (`engine/reverseToken.ts`,
   * #508 réfutation) : le Talent seulement sur un jet RATÉ qu'elle transformerait en réussite ; le
   * jeton d'Activité SANS restriction (réussi ou raté — le choix, et son issue possiblement dégradée,
   * appartiennent au joueur). Absent → le flux n'offre pas l'inversion.
   */
  reverse?: {
    /** Test de CE jet (Compétence `{skill, spec}` et contexte), matché STRUCTURÉ contre Talent/jeton.
     *  `null` → non concerné. */
    skillOf: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, get: Get<Jeu>, p: P) => ReverseQuery | null;
    /** Le jet POSÉ de l'acteur (avant inversion), que son dé inversé garde pour cible, DR du porteur compris
     *  (`cibleBrute`). `null` → rien à inverser. */
    current: (slot: Slot, p: P, s: Jeu & Partial<CatalogueDeLaPartie>) => (CibleMesuree & { roll: number }) | null;
    /** ÉVALUATION de la rangée pour le Test naturel `tr` (dé contre la cible du jet de `current`) : l'issue,
     *  lue sans tirer de dé, et le `patch` du slot, que le seul verbe joué appelle. SOURCE UNIQUE de l'offre du Talent (« si cela entraîne un succès »),
     *  de l'aperçu et de l'application — `success` REFLÈTE le jet réel, jamais forcé. */
    evaluate: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, get: Get<Jeu>, tr: TestResult, p: P) => { patch: () => Partial<Slot>; issue: IssueDuDe } | null;
  };
  /** Lentille de dérivation des verbes d'influence (cf. `RollFlowLens`). PRÉSENTE ⇒ la fabrique compose
   *  bonusSL/forceSuccess/setForcedRoll/resist depuis elle (le `bonus` et la branche `if(forced)` de
   *  `resolve` deviennent inutiles pour ce flux). ABSENTE ⇒ repli byte-identique sur le chemin actuel. */
  lens?: RollFlowLens<P, Slot>;
  /**
   * ACCESSEUR DE DÉ — la SEULE chose qu'un flux déclare pour recevoir, du socle : le sélecteur de dé
   * (Résilience « vous choisissez le résultat », LDB 17 l.68), l'ÉVALUATION d'un dé FIXÉ (option de
   * confort) et son marquage. Aucune logique locale : `read` dit OÙ vivent `{roll, target}` du slot,
   * `write` PROJETTE un `TestResult` re-dérivé sur la forme de ce slot.
   *
   * Un flux à `lens` l'obtient GRATUITEMENT (`actorTR` → `read`, `applyRoll` → `write`) : ne le déclarer
   * que si la forme du résultat est propre au flux (attaque, incantation, étape de cascade…). Ajouter un
   * flux demain = déclarer cet accesseur, rien d'autre — l'évaluation, elle, vit dans `makeRollFlow`.
   *
   * `write` reçoit un `TestResult` NATUREL (issu d'`evaluateTest`) sans plancher de DR :
   * les planchers (DR +1 d'un Test opposé, NI d'une incantation) appartiennent au chemin RÉSILIENCE, pas
   * au dé fixé, dont l'issue est celle du dé, échec compris.
   */
  die?: {
    read: (slot: Slot, actor: Combatant | undefined, p?: P, s?: Jeu & Partial<CatalogueDeLaPartie>) => ForcedPick | null;
    write: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, get: Get, tr: TestResult, p: P) => Partial<Slot> | null;
    /** LDB 12 l.28, l.77, l.102 */
    policy?: (s: Jeu & Partial<CatalogueDeLaPartie>, p: P) => TestPolicy | undefined;
    /** POLITIQUE Résilience : plancher de DR d'une réussite forcée (défaut 1). Un Test OPPOSÉ le porte à
     *  « DR de l'opposant + 1 » — LDB 17 l.68 : « vous l'emportez avec au moins DR +1 ». PARAMÈTRE, pas
     *  une branche : il ne concerne QUE le dé choisi au titre de la Résilience (un dé FIXÉ n'a aucun
     *  plancher, son issue est celle du dé). */
    floorSL?: (slot: Slot, actor: Combatant | undefined, p: P) => number;
    /** ÉCRIVAIN de la seule voie RÉSILIENCE, quand la réussite achetée entraîne plus qu'une projection
     *  (incantation : DR de Talent, doublement de malepierre, plancher de NI). Absent = `write`. */
    resilience?: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, get: Get, tr: TestResult, p: P) => Partial<Slot> | null;
    /** Ce que teste le dé du slot (#4848), le sujet qui calcule sa cible : le jet que la fabrique construit sur un dé
     *  choisi ou fixé le nomme. `undefined` : un dé qui n'est pas un Test (pourcentage, dé de table, dé d'étal). */
    teste: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, p: P) => CeQueTeste | undefined;
    /** Le jet compose les DR de son porteur (`JetDeTest.composeSonDR`). LDB 46 l.173 */
    composeSonDR?: true;
    /** Le genre du jet, hors d'une défense que dit `enDefense`, pour la relance que garde son porteur (`relanceTenueDe`). TT 11 l.96, l.104 */
    jetRelance?: JetRelance;
    /** Le contexte du Test que jette le dé du slot, quand le slot ne le porte pas (`contexteDuJet`). */
    contexte?: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, p: P) => Pick<JetDeTest, 'contexte' | 'domaine' | 'enDefense' | 'relanceOfferte'>;
    /** Le dé est au choix de l'acteur par la règle, sans l'option « Dés fixés » ni dépense : cible sans défense
     *  (`deAuChoixContre`). CRB 036 l.183 */
    auChoix?: (s: Jeu & Partial<CatalogueDeLaPartie>, p: P) => boolean;
  };
  /**
   * Traits déclaratifs du flux. `forcer` : ce flux offre la Résilience (LDB 17 l.68, GLOBALE),
   * résolue DANS `resolve(…, forced)` — un seul résolveur porte les trois cas (jet normal,
   * `forcerLaReussite` = dé par défaut, `imposerLeResultat` = dé choisi). Un flux qui NE pose PAS `forcer`
   * n'offre simplement pas la Résilience (`forcerLaReussite`/`imposerLeResultat` y sont des no-op : reload,
   * marchandage, évaluation…). Aucune dérive `force`/`forceRoll` séparée — cf. `ForcedResolve`.
   * OÙ vit le dé du flux se déclare par l'ACCESSEUR (`die`) ou la lentille (`lens`), jamais ici.
   */
  caps?: {
    forcer?: boolean;
    /** Ce flux accepte une issue décidée d'office : son `resolve` (ou sa lentille) porte `forced.decidee`. Offerte
     *  selon la menace et le contexte du slot (`issuesOffertes`). LDB 10 l.1016-1020 ; CRB 021 l.514 ; HEPG 17 l.21 */
    deciderLIssue?: boolean;
  };
  /**
   * Undo MÉTIER optionnel de l'annulation (ex. défaire-charge de l'attaque…).
   * PRÉSENT ⇒ il OWN la fermeture (il fait lui-même tous les `set`, y compris nuller le pending et
   * avancer/nuller la cascade-hôte selon les cas) : `annuler` lui délègue tout et ne touche à rien
   * d'autre. ABSENT ⇒ `annuler` applique le teardown par défaut (nulle le pending, et la cascade
   * quand elle l'héberge, cf. `annuler`). */
  onCancel?: (get: Get, set: Set, p: P) => void;
  /** Refus de l'annulation, dit au joueur (`refuserGeste`), `null` quand elle se joue. Lu avant
   *  `onCancel` et le teardown par défaut. */
  refusDAnnuler?: (s: Jeu, p: P) => RaisonDuRefus | null;
  /** Jet INITIAL métier (garde de phase, effets avant le jet, journal), symétrique d'`onCancel`.
   *  PRÉSENT ⇒ il OWN le jet tant qu'il n'est pas lancé : `lancer` lui délègue tout. ABSENT ⇒ `lancer` résout par
   *  `spec.resolve`. */
  onRoll?: (get: Get, set: Set, p: P) => void;
  /** Le crochet du PREMIER jet d'un slot, joué au seul point d'écriture des ops (`Commit`) par tout geste qui le pose
   *  (lancer, dé choisi, Résilience, Résistance), avant la dépense du geste : `false` arrête l'écriture (refus dit, ou
   *  une autre voie que le crochet a prise). Absent : tout premier jet s'écrit. */
  premierJet?: (get: Get, set: Set, p: P) => boolean;
  /** Patch de re-rendu après mutation en place de l'acteur. Défaut : `touchActors` (combat ⇄ groupe). */
  touch?: (s: Jeu) => PatchDeFlux;
  /** Le jet du slot est IMPOSÉ (2ᵉ frappe du Maniement de deux armes, LDB 10 l.767-773 ; dé que l'étape vaut, SWC 05 l.125) : ni relance, ni Pacte, ni
   *  inversion, ni annulation. Absent : aucun jet imposé. */
  jetImpose?: (slot: Slot) => boolean;
  /** Le jet du pending est FIGÉ par une réaction déjà jouée contre lui : ce qui le change (relance, +1 DR, Pacte,
   *  Résilience, dé choisi, inversion) et son annulation se ferment ; sa clôture et ses réglages restent. Absent :
   *  jamais figé. */
  jetFige?: (p: P) => boolean;
  /** MULTI : le jet de la FENÊTRE est posé, quand ce ne sont pas tous ses slots (une rangée déclarée sans Test, un
   *  Test du fuyard qui n'est pas dû). Absent : chaque slot est lancé. */
  jetPose?: (p: P) => boolean;
  /** QUAND la fenêtre se clôt (`valider`) et s'annule (`annuler`) : par défaut, la clôture une fois le jet posé
   *  (`jetPose`) et l'annulation tant qu'aucun jet n'est lancé ; `toujours`, à tout moment de la fenêtre ; un prédicat,
   *  l'annulation aussi tant qu'il tient, jet lancé, figé ou action engagée (`refusDAnnuler`). Les gardes
   *  de `annuler` et de `valider` (`fermetures(…)`) lisent cette déclaration. */
  clotures?: { valider?: 'toujours'; annuler?: 'toujours' | ((p: P) => boolean) };
  /** Ce qui ferme l'annulation du pending au-delà de son jet, lu sur l'état `s` (`null` : rien). Absent : rien. */
  annulation?: (p: P, s: Jeu) => FermetureDuJet | null;
  /** Ce qui ferme la clôture (`valider`) du jet posé, lu sur l'état `s` (`null` : rien). Absent : rien. */
  cloture?: (p: P, s: Jeu & Partial<CatalogueDeLaPartie>) => FermetureDuJet | null;
  /** L’acte déclaré se valide sans jet. Il reste réglable et annulable selon les règles de la fenêtre. */
  sansJet?: (p: P, s: Jeu & Partial<CatalogueDeLaPartie>) => boolean;
  /** Le jet FIGÉ qui fait face au slot : son porteur, ce qui ferme déjà sa relance (`null` : rien), et le patch du slot, ce jet
   *  rejeté (`rejeter`), ou celui de la fenêtre quand ce jet fait face à tous ses slots, son `payeur` posé
   *  (`rejeterPourTous`). `null` : aucun. Absent : le flux n'en porte pas. LDB 48 l.197 */
  jetEnFace?: (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, p: P, get: Get) => ({ porteur: string; fermeture: FermetureDuJet | null } & JetARejeter<P, Slot>) | null;
  /** Test OPPOSÉ : le slot PERD l'opposition, jet propre réussi compris (`RollInfluenceView.lost`, LDB 17 l.68). */
  perdu?: (slot: Slot, s: Jeu & Partial<CatalogueDeLaPartie>) => boolean;
  /** Les slots dont l'issue du Test (`jouerLIssueDuTest`) se joue ailleurs qu'à la clôture de la fenêtre : au corps de
   *  cette clôture, ou à une clôture passée. Absent : aucun. */
  issueDejaJouee?: (slot: Slot, p: P) => boolean;
  /** La coque sur laquelle porte le Test. MDG 12 l.315 */
  coqueDuTest?: (p: P) => string;
  /** Le corps de la clôture joue la Colère de ses Tests de Prière (`jouerLaColereDuTest`), sous ses cibles. Absent : leur issue la
   *  joue. LDB 40 l.36, l.64 */
  colereAuCorps?: true;
  /** Test OPPOSÉ à l'adversaire figé : l'issue des deux Tests, à la place de celle de chaque slot ; vide à l'égalité.
   *  LDB 12 l.160 */
  issuesOpposees?: (s: Jeu & Partial<CatalogueDeLaPartie>, p: P) => Extract<Cloture, { verbe: 'issueDuTest' }>[];
}

/** Ce que le jet d'en face rejeté change : le slot qu'il affronte, ou la fenêtre dont il affronte tous les slots. */
type JetARejeter<P, Slot> = { rejeter: () => Partial<Slot> | null } | { rejeterPourTous: (payeur: string) => Partial<P> | null };

export interface RollFlowHandlers {
  /** `pid` : id du slot ciblé (MULTI). Absent ⇒ MONO (le pending est le slot unique). */
  lancer: (get: Get, set: Set, pid?: string) => void;
  /** Chance « Gagner un Avantage » avant le jet (CRB 025 l.9). */
  gagnerUnAvantage: (get: Get, set: Set, pid?: string) => void;
  /** Joue le Test du slot sans aucun modificateur négatif : l'usage de séance d'un Talent, avant le jet, sous
   *  `fermetureDuSansMalus`. CRB 021 l.652 */
  jouerSansMalus: (get: Get, set: Set, pid?: string) => void;
  /** Joue au Test du slot le bonus qu'un effet laisse au choix de son porteur (`modificateurAuChoix`), avant le jet, sous
   *  `fermetureDuModificateur`. PDTC 27 l.363 */
  jouerLeModificateur: (get: Get, set: Set, pid?: string) => void;
  /** Le porteur du slot `pid` et les sources qu'il y a prises avant le jet, levée des malus, bonus joué et avantage de la Chance, que comptera son dé
   *  à venir ; `null` sans elles. */
  prisesEnAttente: (get: Get<Jeu & Partial<CatalogueDeLaPartie>>, pid?: string) => { porteur: string; sources: LigneDeSource[] } | null;
  relancer: (get: Get, set: Set, pid?: string) => void;
  /** Le lanceur d'un Sort paie de sa Chance la relance du jet que lui livre son porteur : celui qui fait face au slot
   *  (`jetEnFace`), sinon celui du slot, sous `relanceDuTiers`. LDB 48 l.197 */
  imposerLaRelance: (get: Get, set: Set, pid?: string) => void;
  ajouterUnDR: (get: Get, set: Set, pid?: string) => void;
  /** Résilience (LDB 17 l.68). Avant le jet, `auJet` encadre le geste pré-jet (`creerVerbesDeJet`) : `forcer` se passe
   *  du dé quand le flux le sait (vrai : un point dépensé), sinon le jet du flux tombe d'abord, puis il est forcé. */
  forcerLaReussite: (get: Get, set: Set, pid?: string, auJet?: (forcer: () => boolean) => void) => void;
  /** Choix du dé d'un Test forcé (no-op sans `caps.forced` ou avant `forcerLaReussite`). */
  imposerLeResultat: (get: Get, set: Set, roll: number, pid?: string) => void;
  /** Décide l'issue `issue` du Test du slot, une fois par séance et par source (`issuesOffertes`). LDB 10 l.1016-1020 ;
   *  CRB 021 l.514 ; HEPG 17 l.21 */
  deciderLIssue: (get: Get, set: Set, issue: VerdictDuJet, pid?: string) => void;
  /** Ce qui ferme la décision de `issue` sur le slot `pid` maintenant (`null` : ouverte). PUR. */
  fermetureDeLIssue: (get: Get<Jeu & Partial<CatalogueDeLaPartie>>, issue: VerdictDuJet, pid?: string) => FermetureDuJet | null;
  /** Ce flux sait-il RÉÉVALUER un dé saisi (option « Dés fixés ») ? Vrai ssi son ACCESSEUR DE DÉ est
   *  complet (lire où vit le dé ET réécrire l'issue re-dérivée). Faux ⇒ aucune affordance côté UI et
   *  verbe inerte côté store — jamais une réussite gratuite. */
  fixable: boolean;
  /** Où vit le dé du slot (l'ACCESSEUR `read`). `slot` est le pending/participant CONCRET ; `s` (l'état)
   *  permet au socle de retrouver le pending PARENT — certaines formes multi y rangent la cible (Test
   *  Étendu). `any` ici : les handlers ne portent pas `Slot`. */
  picker?: (slot: any, actor: Combatant | undefined, s?: Jeu) => ForcedPick | null;
  /** Slot CONCRET visé (MONO : le pending ; MULTI : le participant `pid`, ou le premier). Accesseur
   *  PUR en LECTURE SEULE — extraction de `locate` sans son `commit`. Il ouvre à l'UI la provenance du
   *  slot (`forcee`/`fixed`) et sa forme, sans qu'elle ait à connaître la clé de pending du flux :
   *  c'est ce qui permet à `RollShell` de dériver le sélecteur de dé pour TOUT flux. `null` si le
   *  pending est fermé ou le `pid` inconnu. */
  slotOf: (get: Get, pid?: string) => PendingBase | null;
  /** Le verbe `relancer` ne coûte-t-il rien au slot visé (`RollActorView.freeReroll`). */
  relanceGratuite: (get: Get<Jeu>, pid?: string) => boolean;
  /** Les ids des rangées du flux ouvert (`multi.idOf` de chaque slot) ; vide : un flux à un jet, ou fermé. */
  rangees: (get: Get<Jeu>) => string[];
  /** Le jet sans rangée d'un flux multi : son corps propre (`multi.sansRangee`), sinon chaque rangée à lancer, sans jet
   *  et que le flux ne refuse pas ; `duSiege` (la rangée est son acteur, `pidIsActor`), les seules rangées `interactive`
   *  que le siège qui décide influence (`influencesLocally`). */
  lancerSansRangee: (get: Get, set: Set, duSiege: boolean) => void;
  /** ACTEUR du slot visé — celui que les verbes d'influence DÉBITENT (`spec.actor`, l'entrée de
   *  `opReroll`/`opBonusSL`/`opForceSuccess`/`opDarkPact`). Accesseur PUR en LECTURE SEULE, même
   *  patron que `slotOf` ci-dessus (extraction de `locate` sans son `commit`). Il ouvre le PORTEUR
   *  du jet sans connaître la clé de pending du flux — c'est ce qui permet de CONFRONTER la table
   *  de possession (`FLOW_VERBS.jetOwner`) au site qui dépense. `undefined` si le pending est fermé,
   *  le `pid` inconnu, ou l'acteur absent de l'état. */
  actorOf: (get: Get, pid?: string) => Combatant | undefined;
  /** ISSUE CANONIQUE du slot visé (`spec.outcome`) — accesseur PUR en LECTURE SEULE, même patron que
   *  `slotOf`/`actorOf`. Elle porte le VERDICT (`won`) **et les chiffres qui le fondent**
   *  (`roll`/`target`) : c'est ce qui rend CONFRONTABLE le ✓/✗ que la rangée imprime et la fenêtre
   *  que le seam ouvre (`isFailed = !won`). Un flux dont le `won` contredit ses propres chiffres ne
   *  peut avoir de ligne à la fois VRAIE et alignée sur le seam — d'où la garde
   *  `rollflow-outcome-invariant`. `null` si le pending est fermé ou le `pid` inconnu. */
  outcomeOf: (get: Get, pid?: string) => TestOutcome | null;
  /** L'issue de chaque Test lancé de la fenêtre que sa clôture ne joue pas (`issueDejaJouee`), sa décision
   *  (`issueDecideeDe`) et l'épreuve du moteur de sa coque (`coqueDuTest`) : un dé qui n'est pas un Test n'en a pas.
   *  MSRC 16 l.152 ; LDB 17 l.81 ; HEPG 17 l.21 */
  issuesDesTests: (get: Get) => Cloture[];
  annuler: (get: Get, set: Set) => void;
  /** Sombre Pacte (LDB 19 l.17) : +1 Point de Corruption pour RELANCER un Test déjà jeté, répétable
   *  (chaque usage corrompt). Héros only. */
  pactiser: (get: Get, set: Set, pid?: string) => void;
  /** Inversion de Test (LDB 23/LDB 10, `spec.reverse`) : CHOIX du joueur. Talent = jet raté qu'elle
   *  transformerait en réussite ; jeton = libre (réussi ou raté). No-op sans `spec.reverse`, jet non
   *  lancé, ou aucune voie applicable. */
  inverser: (get: Get, set: Set, pid?: string) => void;
  /** Le verbe `inverser` est-il OFFERT (Talent ET/OU jeton applicable) ? Pure (aucune consommation) —
   *  pilote l'affichage du bouton « Inverser » dans la rangée d'influence. `false` sans `spec.reverse`. */
  reverseAvailable: (get: Get<Jeu>, pid?: string) => boolean;
  /** Le dé que le verbe `inverser` compte au lieu d'inverser (`deCompte`), `undefined` sinon. PUR. DPG 34 l.447 */
  compteLeDe: (get: Get<Jeu & Partial<CatalogueDeLaPartie>>, pid?: string) => number | undefined;
  /** Prévisualisation PURE de l'issue de l'inversion (dé renversé, DR, succès) — rend le choix LISIBLE
   *  avant le clic. `null` sans `spec.reverse`, jet non lancé, ou aucune voie applicable (miroir de
   *  `reverseAvailable`, jamais appelé sans elle en pratique). */
  reversePreview: (get: Get<Jeu>, pid?: string) => IssueDuDe | null;
  /** Ce qui FERME chaque verbe du cycle sur le slot `pid` maintenant (`null` : ouvert), d'après les gardes des ops
   *  (`opRoll`, `gagnerUnAvantage`, `opReroll`, `opBonusSL`, `opDarkPact`, `opForceSuccess`, `opSetForcedRoll`, `offreDeLIssue`, inversion,
   *  annulation) et la clôture `valider`. Sans `pid`, un flux MULTI se juge en fenêtre : son jet posé (`jetPose`), son
   *  annulation tant qu'aucun slot n'est lancé. PUR, lu par `verbesOuverts.ts`. */
  fermetures: (get: Get<Jeu & Partial<CatalogueDeLaPartie>>, pid?: string) => FermeturesDuJet;
}

// Plomberie d'influence PARTAGÉE (mono ET multi). Chaque opération agit sur un « slot » de jet
// (`PendingBase` : le pending entier en mono, un participant en multi) et écrit son patch via un
// `commit` qui sait OÙ ranger le résultat. Les résolveurs métier sont passés PRÉ-LIÉS (closures sur
// s/p/actor/get) → le même corps sert les deux fabriques sans rien recopier (garde-fou :
// `roll-modal-invariant.hors-store.test.ts`).

/** L'écriture d'un patch sur le slot — SEUL point d'écriture des ops. Rend `false` quand le premier jet du slot est
 *  arrêté par le crochet du flux (`RollFlowSpec.premierJet`) : rien ne s'écrit, et la dépense `depense` (la ressource
 *  que le geste brûle) n'est jouée qu'une fois l'écriture admise. */
type Commit<P> = (patch: Partial<P>, opts?: { rerolled?: boolean; tenue?: true; forced?: boolean; fixed?: boolean; touch?: boolean; depense?: () => void }) => boolean;

/** La source d'Avantage qu'achète la Chance, une par Test (`avecSource`), nommée sous `cat`. CRB 025 l.9 ; CRB 024 l.54 */
const sourceDeLAvantageAchete = (cat: Catalogue): LigneDeSource => {
  const ref = RULE_REF.chance;
  return { label: refLabel(ref.category, { id: ref.id }, undefined, cat), famille: 'jet', ref, sens: 'avantage', cause: `${ref.category}/${ref.id}` };
};

/** Lancer : le slot n'est pas encore lancé. Fenêtre de `opRoll`. */
const fermetureDuLancer = (rolled: boolean): FermetureDuJet | null => (rolled ? 'jetLance' : null);

/** Lance un slot non encore lancé (pas de dépense de point, pas de re-rendu). */
function opRoll<P extends PendingBase>(
  rolled: boolean, resolveNormal: () => Partial<P> | null, commit: Commit<P>,
): void {
  if (fermetureDuLancer(rolled)) return;
  const { valeur: patch, relance } = suivreLaRelanceAuDe(resolveNormal);
  if (patch) commit(patch, relance ? { rerolled: true } : undefined);
}

/** Relance par la Chance ou par une relance gratuite ; sa fenêtre est `fermetureDeLaRelance`. Une relance trompeuse
 *  (`ActiveEffect.relanceTrompeuse`) jette deux fois et garde le `pire` des deux. LDB 17 l.23 ;
 *  LDB 23 l.118 ; LDB 41 ; CRB 025 l.10 ; CRB 048 l.90 ; PDTC 35 l.13 ; EDOC 13 l.481 */
export function opReroll<P extends PendingBase>(
  slot: P, actor: Combatant | undefined, rolled: boolean, failed: boolean,
  reresolve: () => Partial<P> | null, pire: (a: Partial<P>, b: Partial<P>) => Partial<P>, get: Get, set: Set, commit: Commit<P>, jetTeste?: JetLuParLaRelance | null,
): void {
  const { catalogue: cat } = get();
  const jet = { ...jetTeste, relance: slot.rerolled };
  if (!actor || fermetureDeLaRelance(actorInfluenceView(actor, { fortune: chanceDisponible(actor, acteursEnJeu(get())) }, jet, cat), { rolled, failed, rerolled: slot.rerolled, relanceTenue: slot.relanceTenue, forcee: slot.forcee })) return;
  const offerte = relanceVautApres(jet?.relanceOfferte, failed) ? jet?.relanceOfferte : undefined;
  const gratuite = offerte ? undefined : relanceDuJet(actor, jet, failed);
  const premier = reresolve();
  const second = premier && gratuite?.effet.relanceTrompeuse ? reresolve() : null;
  const patch = premier && second ? pire(premier, second) : premier;
  if (!patch) return;
  if (offerte) { commit(patch, { rerolled: true, ...(offerte.tenue ? { tenue: true } : {}), touch: true }); return; }
  if (gratuite) {
    const { porteur, effet } = gratuite;
    if (consommerLaRelance(porteur, effet)) journaliser(get, set, [finDEffet(porteur, effet)], 'information', { actorId: porteur.id });
    commit(patch, { rerolled: true, touch: true });
    payerLaRelance(get, set, porteur.id, effet);
    return;
  }
  depenserLaChance(actor, get, set, (depense) => commit(patch, { rerolled: true, touch: true, depense }));
}

/** Le dé de la relance qu'un lanceur sans siège humain, ou sous une cadence déférée à un automate, impose au Test réussi `jet` du
 *  porteur de son Sort, son adversaire (`effectivelyHostile`), son Point de Chance dépensé ; `undefined` : aucune. Politique maison. LDB 48 l.197 */
export function relanceDeLIA(get: Get, set: Set, jet: JetDeTest): number | undefined {
  const s = get();
  const c = payeurDeLaRelance(s, jet.porteur);
  const porteur = jet.porteur === null ? undefined : porteurParId(s, jet.porteur);
  if (!c || !porteur || !effectivelyHostile(c, porteur) || (tenuParUnHumain(s, c.id) && !cadenceAuto())) return undefined;
  depenserLaChance(c, get, set, (depense) => depense());
  return d100(battleRng());
}

/** Le dé de la relance gratuite que le porteur sans siège humain de `jet`, raté en `rendu`, joue aussitôt
 *  (`relanceDuJet`), le pire de deux si elle est trompeuse ; `undefined` : aucune, ou une qui coûte. Politique maison.
 *  LDB 41 l.64 ; LDB 23 l.118 ; PDTC 35 l.13 ; LDB 12 l.40 */
function relanceGratuiteDeLIA(get: Get, set: Set, jet: JetDeTest, rendu: TestResult): number | undefined {
  const s = get();
  const c = jet.porteur === null || rendu.forcee ? null : porteurParId(s, jet.porteur);
  if (!c || tenuParUnHumain(s, c.id)) return undefined;
  const gratuite = relanceDuJet(c, { teste: jet.teste, psych: jet.psych, domaine: jet.domaine, ...voyageDuJet(s, jet.porteur, jet), ...(jet.attaque ? { attaque: { manquee: true } } : {}) }, true);
  if (!gratuite || gratuite.effet.regimeDeRelance?.cout) return undefined;
  if (consommerLaRelance(gratuite.porteur, gratuite.effet)) journaliser(get, set, [finDEffet(gratuite.porteur, gratuite.effet)], 'information', { actorId: gratuite.porteur.id });
  const de = () => jeterLeD100(jet, cibleDe(rendu), battleRng(), s.catalogue).roll;
  const premier = de();
  return gratuite.effet.relanceTrompeuse ? Math.max(premier, de()) : premier;
}

/** Le dé que le jet `jet`, rendu en `rendu`, relance aussitôt sans fenêtre : d'office (`relanceDOffice`), imposé à un succès ou
 *  gratuit sur un échec ; `undefined` : aucun. CRB 072 l.130 ; LDB 48 l.197 ; LDB 41 l.64 */
export function relanceAuDe(get: Get, set: Set, jet: JetDeTest, rendu: TestResult): number | undefined {
  if (relanceDOffice(get(), jet.porteur, rendu.deNaturel ?? rendu.roll)) return d100(battleRng());
  return rendu.success ? relanceDeLIA(get, set, jet) : relanceGratuiteDeLIA(get, set, jet, rendu);
}

/** Chance « +1 DR » (LDB 17 l.24). */
export function opBonusSL<P extends PendingBase>(
  actor: Combatant | undefined, rolled: boolean, allowed: boolean,
  derive: () => Partial<P> | null, get: Get, set: Set, commit: Commit<P>, jet: JetLuParLaRelance | null | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  if (!allowed || !actor || fermetureDuBonus(actorInfluenceView(actor, { fortune: chanceDisponible(actor, acteursEnJeu(get())) }, jet, cat), { rolled, failed: false })) return;
  const patch = derive();
  if (!patch) return;
  depenserLaChance(actor, get, set, (depense) => commit(patch, { touch: true, depense }));
}

/** « Je ne faillirai pas ! », dé par défaut ; sa fenêtre est `fermetureDuForcage`, jugée par l'appelant. Le point de
 *  la réserve `reserve` que la dépense débite (`RollActorView.forcerLaReussite`) se journalise une fois le slot forcé
 *  posé, sur le canal du moment (`journaliser`). LDB 17 l.68 ; CRB 025 l.30-32 ; CRB 116 l.35 ; #6017 */
function opForceSuccess<P extends PendingBase>(
  actor: Combatant, reserve: ReserveVariee, resolveForced: () => Partial<P> | null, get: Get, set: Set, commit: Commit<P>,
): boolean {
  const patch = resolveForced();
  if (!patch) return false; // `null` = rien à forcer sur ce dé → pas de dépense
  let fait: FaitDeReserve | null = null;
  const commis = commit(patch, { forced: true, touch: true, depense: () => { fait = varierLaReserve(actor, reserve, -1); } });
  if (fait) journaliser(get, set, [entreeDeFait(actor, fait)], 'information', { actorId: actor.id });
  corrompreParLaChance(get, set, actor, fait);
  return commis;
}

/**
 * Dé CHOISI d'un jet, trois provenances : la réussite forcée (slot `forcee`, le point déjà dépensé par
 * `forcerLaReussite`), le dé fixé de l'option de confort « Dés fixés » (`fixed`), la cible sans défense
 * (`die.auChoix`). Aucune garde de possession : l'option s'arme au siège qui clique (`netOwnership.canFixDie`), un geste
 * reçu par le réseau se juge au siège émetteur (`netOwnership.intentAllowedFor`). Renvoie `true` si un patch a été
 * commis. LDB 17 l.68 ; CRB 025 l.32 ; CRB 036 l.183
 */
function opSetForcedRoll<P extends PendingBase>(
  roll: number, resolveChosen: (roll: number) => Partial<P> | null, commit: Commit<P>,
  fixed = false, plage?: { min: number; max: number },
): boolean {
  const chosen = fixed ? clampFixedRoll(roll, plage) : Math.floor(roll);
  if (!fixed && chosen < 1) return false;
  const patch = resolveChosen(chosen);
  if (!patch) return false;
  return commit(patch, fixed ? { fixed: true } : undefined);
}

/** Sombre Pacte ; sa fenêtre est `fermetureDuPacte`, `faveur` ce qu'une règle y ajoute (`faveurDuPacte`). LDB 19 l.17 ; HEPG 48 l.29 */
function opDarkPact<P extends PendingBase>(
  actor: Combatant | undefined, rolled: boolean,
  reresolve: () => Partial<P> | null, get: Get, set: Set, commit: Commit<P>, cat: Catalogue, faveur: FaveurDuPacte | undefined,
): void {
  if (!actor || fermetureDuPacte(actorInfluenceView(actor, undefined, undefined, cat), { rolled, failed: false })) return;
  const patch = faveur ? avecLaSourceDuPorteur(actor.id, faveur.source, reresolve) : reresolve();
  if (!patch) return;
  const lines = payerLePacte(get, set, actor, faveur);
  for (const l of lines) get().ecrireAuJournal(l);
  commit(patch, { touch: true });
}

/**
 * Fabrique UNIQUE des flux de jet (mono ET multi). `locate(p, pid)` trouve le SLOT ciblé + un
 * `commit` qui ré-injecte le patch au bon endroit : MONO → le slot EST le pending (`pid` ignoré) ;
 * MULTI → `participants[pid]` (ou le 1er), ré-inséré via la lentille `spec.multi`. Le câblage des
 * 7 verbes est écrit UNE fois — plus de `makeMultiRollFlow` qui recopiait la structure.
 */
export function makeRollFlow<P extends PendingBase, Slot extends PendingBase = P>(spec: RollFlowSpec<P, Slot>): RollFlowHandlers {
  const { key } = spec;
  const attente: AttenteDuFlux<P> = typeof key === 'string'
    ? { lire: (s) => (s[key] as P | null | undefined) ?? null, ranger: (_s, p) => ({ [key]: p }) as PatchDeFlux }
    : key;
  const pendingOf = attente.lire;
  /** L'étape-hôte de ce flux est-elle ailleurs qu'au curseur ? */
  const horsDuCurseur = (s: Jeu): boolean => typeof key === 'string' && hoteHorsDuCurseur(s, key);
  const touch = spec.touch ?? touchActors;
  /** Le pending, quand son flux a la main : l'étape-hôte de son slot hors du curseur (`hoteHorsDuCurseur`) ferme tous
   *  ses verbes, la même fermeture que `fermetures` dit (`etapesDues`). */
  const pendingJouable = (s: Jeu & Partial<CatalogueDeLaPartie>, annulation = false): P | null | undefined => {
    const p = pendingOf(s);
    if (!p || horsDuCurseur(s) || (!annulation && spec.sansJet?.(p, s))) return null;
    return p;
  };
  /** L'annulation du pending est-elle ouverte par le prédicat de sa déclaration (`clotures.annuler`) ? */
  const annulationLevee = (p: P): boolean => typeof spec.clotures?.annuler === 'function' && spec.clotures.annuler(p);
  /** Le pending jouable dont le jet peut encore changer : un jet figé (`jetFige`) refuse le geste, et le dit. */
  const pendingInfluencable = (get: Get, set: Set, annulation = false, pid?: string): P | null | undefined => {
    const p = pendingJouable(get(), annulation);
    const slot = p && !annulation ? slotLu(get, p, pid) : null;
    if (p && slot && jetDUnTiers(get(), slot, p)) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: 'rangeeTemoin' }); return null; }
    if (p && spec.jetFige?.(p) && !(annulation && annulationLevee(p))) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: 'jetFige' }); return null; }
    return p;
  };
  /** Le SLOT ciblé, en LECTURE : un slot que le flux séquentiel refuse n'est pas lu, et rien ne s'écrit. */
  const slotLu = (get: Get<Jeu>, p: P, pid?: string): Slot | null => {
    if (!spec.multi) return p as unknown as Slot;
    if (pid != null && spec.multi.refusDuSlot?.(get(), pid)) return null;
    return slotDe(p, get(), pid);
  };
  /** Le slot `pid` (le premier sans `pid`) d'un flux séquentiel, sans juger son refus. */
  const slotDe = (p: P, s: Jeu, pid?: string): Slot | null => {
    const slots = spec.multi!.slots(p, s);
    return (pid != null ? slots.find((x) => spec.multi!.idOf(x) === pid) : slots[0]) ?? null;
  };
  /** Le PREMIER jet du slot (non lancé, que le patch pose), quel que soit le geste qui le pose — lancer, dé choisi,
   *  Résilience, issue décidée : le crochet du flux (`premierJet`) l'admet ou l'arrête. Puis la dépense du geste. */
  const admis = (get: Get, set: Set, p: P, slot: Slot, patch: Partial<Slot>, opts: Parameters<Commit<Slot>>[1]): boolean => {
    if (spec.premierJet) {
      const s = get();
      if (!spec.rolled(slot, s) && spec.rolled({ ...slot, ...patch } as Slot, s) && !spec.premierJet(get, set, p)) return false;
    }
    opts?.depense?.();
    return true;
  };
  /** Le slot après `patch` : un jet rangé à plat (`target`) y remplace toute la cible mesurée du jet d'avant, le forçage du
   *  slot gardé. */
  const apresLePatch = (slot: Slot, patch: Partial<Slot>, opts: Parameters<Commit<Slot>>[1]) => ({
    ...('target' in patch ? { ...sansCibleMesuree(slot), ...(slot.forcee ? { forcee: true } : {}) } : slot), ...patch,
    ...(opts?.rerolled ? { rerolled: true } : {}), ...(opts?.tenue ? { relanceTenue: true } : {}), ...(opts?.forced ? { forcee: true, fixed: false } : {}), ...(opts?.fixed ? { fixed: true } : {}),
  } as Slot);
  const locate = (set: Set, get: Get, p: P, pid?: string, enFace?: boolean): { slot: Slot; commit: Commit<Slot> } | null => {
    if (!spec.multi) {
      const slot = p as unknown as Slot;
      return { slot, commit: (patch, opts) => {
        if (!admis(get, set, p, slot, patch, opts)) return false;
        set({ ...attente.ranger(get(), apresLePatch(slot, patch, opts) as unknown as P), ...(opts?.touch ? touch(get()) : {}) } as PatchDeFlux);
        return true;
      } };
    }
    const s = get();
    const refus = pid != null ? spec.multi.refusDuSlot?.(s, pid, enFace) : null;
    if (refus) {
      refuserGeste(get, set, refus);
      return null;
    }
    const slot = slotDe(p, s, pid);
    if (!slot) return null;
    const slots = spec.multi.slots(p, s);
    return { slot, commit: (patch, opts) => {
      if (!admis(get, set, p, slot, patch, opts)) return false;
      set({
        ...attente.ranger(get(), spec.multi!.replace(p, slots.map((x) => x === slot
          ? apresLePatch(slot, patch, opts)
          : x))),
        ...(opts?.touch ? touch(get()) : {}),
      } as PatchDeFlux);
      return true;
    } };
  };
  // Slot TÉMOIN d'un multi (façon MultiRollList) : pas d'INFLUENCE joueur (Résilience, issue
  // décidée, renversement). Son jet est NÉ ROULÉ chez un porteur qu'aucun siège ne surface (cible IA
  // d'une incantation opposée, marin PNJ d'un Test d'équipage, nageur d'un naufrage non piloté) — il n'y
  // a personne, devant aucun écran, à qui offrir de le retoucher.
  //
  // DÉRIVÉ, jamais DÉCLARÉ (#1262 V2 L4) : jet POSÉ (`spec.rolled`) + porteur NON SURFACÉ (`surfaceOf`,
  // LA définition de surface du seam). Le drapeau d'étape `interactive` qui portait ce rôle était
  // write-only côté rangée et n'était posé à `false` que par un seul producteur — un booléen dont
  // personne ne garantissait la cohérence avec le jet réellement posé.
  //
  // `spec.rolled` SEUL ne suffit pas — MESURÉ : la Résilience (LDB 17 l.68) et la décision de l'issue
  // (LDB 10 l.1016-1020) se jouent APRÈS un échec, et les trois verbes de renversement EXIGENT un jet
  // posé (`spec.rolled`, ci-dessous). Un `passive = rolled` fermerait le cas nominal et tuerait le
  // renversement entier. C'est la POSSESSION qui tranche, pas la seule présence du dé.
  const passive = (slot: Slot, s: Jeu, get: Get<Jeu>, p: P) =>
    !!spec.multi && spec.rolled(slot, s) && !surfaceOf(get, spec.actor(s, slot, p)?.id);
  /** Les modificateurs négatifs du jet du slot : ceux que déclare le flux (`spec.malus`), sinon ceux de la ligne qu'il range. */
  const malusDuSlot = (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, p: P, get: Get): MalusDuJet | undefined => {
    if (spec.malus) return spec.malus(s, slot, actor, p, get);
    const range = slot as Slot & LigneRangee & { ligne?: LigneRangee };
    const { mods, modsDR, difficultyParts, difficultyCombined, difficulty } = range.ligne ?? range;
    return malusDeLaLigne({ mods, modsDR, difficultyParts, difficultyCombined, difficulty: difficulty ?? range.difficulty ?? (p as P & LigneRangee).difficulty }, catalogueDu(s));
  };
  /** Joue `fn`, un jet du slot, sous ce que son porteur a pris avant le jet, posé sur ses seuls jets : l'Avantage acheté
   *  (`avantageAchete`), la levée des malus (`sansMalus`), le bonus joué (`modificateurJoue`), le dé imposé (`deImpose`).
   *  CRB 025 l.9-10 ; CRB 024 l.52-54 ; CRB 021 l.652 ; PDTC 27 l.363 ; DPG 34 l.219, l.437 */
  const sousLesPrises = <T>(s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, p: P, get: Get, fn: () => T): T => {
    const { deImpose } = slot;
    const porteur = slot.avantageAchete || slot.sansMalus || slot.modificateurJoue || deImpose !== undefined ? spec.actor(s, slot, p) : undefined;
    if (!porteur) return fn();
    const cat = catalogueDu(s);
    const auDe = (): T => (deImpose === undefined ? fn() : avecLeDeImpose(porteur.id, deImpose, fn));
    const sansMalus = (): T => (slot.sansMalus
      ? avecLaSourceDuPorteur(porteur.id, (jet, cible) => leveeDuJet(porteur, { ...jet, malus: jet.malus ?? malusDuSlot(s, slot, porteur, p, get) }, cible, cat), auDe) : auDe());
    const modificateur = (): T => (slot.modificateurJoue ? avecLaSourceDuPorteur(porteur.id, slot.modificateurJoue, sansMalus) : sansMalus());
    return slot.avantageAchete ? avecLaSourceDuPorteur(porteur.id, sourceDeLAvantageAchete(cat), modificateur) : modificateur();
  };
  /** Joue `fn`, un jet du slot de `actor`, et rend son patch : le jet qu'il remplace rend le DR du Chef de guerre en vue qu'il
   *  avait pris, le neuf le prend à son tour s'il réussit (`chefDeGuerrePris`). LDB 10 l.1085 */
  const auChefDeGuerre = (get: Get, slot: Slot, actor: Combatant | undefined, fn: () => Partial<Slot> | null): Partial<Slot> | null => {
    const porteur = actor && porteurParId(get(), actor.id);
    if (!porteur) return fn();
    const pose = porteur.chefDeGuerreRound;
    if (slot.chefDeGuerrePris) delete porteur.chefDeGuerreRound;
    const avant = porteur.chefDeGuerreRound;
    const patch = fn();
    if (!patch) { if (pose !== undefined) porteur.chefDeGuerreRound = pose; return null; }
    const pris = porteurParId(get(), porteur.id)?.chefDeGuerreRound !== avant;
    return pris === !!slot.chefDeGuerrePris ? patch : { ...patch, chefDeGuerrePris: pris || undefined };
  };
  const reresolveOf = (s: Jeu, slot: Slot, actor: Combatant, get: Get, p: P) => auChefDeGuerre(get, slot, actor, () =>
    sousLesPrises(s, slot, p, get, () => relancer(() => spec.reresolve ? spec.reresolve(s, slot, actor, get, p) : spec.resolve(s, slot, actor, get, undefined, p))));
  const L = spec.lens; // lentille de dérivation des verbes d'influence (Chance/Résilience/Résistance)
  // « Échec » (gating de la Chance/Pacte/Résistance) DÉRIVÉ de l'issue canonique, sans prédicat
  // `failed` séparé qui pourrait diverger de l'issue réelle du flux (`won`). `won` est lu sur un jet
  // EXISTANT — les consommateurs (opReroll/opDarkPact) court-circuitent tous sur `rolled` d'abord.
  const isFailed = (slot: Slot, s: Jeu) => !spec.outcome(slot, s).won;
  // CIBLE du dé de l'acteur pour un flux à lentille. Le jet POSÉ fait foi (`actorTR().target`) : sa cible
  // reste vraie même une fois le Test réussi, alors que `dieTarget` encode « reste-t-il quelque chose à
  // forcer ? » et renvoie `null` sur une réussite — le joueur pourrait alors CHOISIR son dé de Résilience
  // (LDB 17 l.68) sur un Test qu'il vient de forcer, et le sélecteur disparaîtrait sous ses doigts.
  // Avant le jet, repli sur `dieTarget` (la cible n'existe encore nulle part ailleurs).
  const lensDieTarget = (slot: Slot, actor: Combatant | undefined, s?: Jeu): Cible | null =>
    (L?.actorTR(slot) ? cibleDe(L.actorTR(slot)!) : null) ?? (actor && L?.dieTarget ? L.dieTarget(slot, actor, s) : null);
  // ACCESSEUR DE DÉ, dérivé UNE fois : déclaré par la spec, sinon obtenu de la lentille (le jet POSÉ fait
  // foi — sa cible reste vraie une fois le Test réussi, là où `dieTarget` encode « reste-t-il à forcer ? »
  // et s'éteint).
  const dieRead: ((slot: Slot, actor: Combatant | undefined, p?: P, s?: Jeu) => ForcedPick | null) | undefined =
    spec.die?.read
    ?? (L
      ? (slot: Slot, actor: Combatant | undefined, _p?: P, s?: Jeu) => {
          const tr = L.actorTR(slot);
          if (tr) return deDuJet(tr);
          const tgt = lensDieTarget(slot, actor, s);
          return tgt == null ? null : { roll: bestForcedRoll(tgt.valeur), cible: tgt, critable: false };
        }
      : undefined);
  // Un écrivain de lentille exige un acteur LIVE ; l'accesseur déclaré, lui, peut s'en passer
  // (étape MONDE d'une cascade : aucun acteur à porter).
  const dieWrite: ((s2: Jeu, slot: Slot, a: Combatant | undefined, g: Get, tr: TestResult, p2: P) => Partial<Slot> | null) | undefined =
    spec.die?.write ?? (L ? (s2, slot, a, g, tr, p2) => (a ? L.applyRoll(s2, slot, a, g, tr, p2) : null) : undefined);
  /** Le jet d'un slot (#4848), composé ICI pour les trois constructions de la fabrique (dé par défaut de la Résilience,
   *  dé choisi ou fixé, issue décidée) : son porteur, l'acteur du slot (`spec.actor`, `null` sans acteur), ce qu'il teste, son cadre, son
   *  contexte et sa menace, celle du pending à défaut de celle du slot. */
  const jetDuSlot = (s2: Jeu & Partial<CatalogueDeLaPartie>, a: Combatant | undefined, teste: CeQueTeste, slot: Slot, p2: P): JetDeTest => {
    const { cadreDuTest: cadre } = slot as Slot & Pick<RollParticipant, 'cadreDuTest'>;
    const contexte = contexteDuSlot(s2, a, slot, p2);
    const genre = contexte.enDefense ? 'defense' : spec.die?.jetRelance;
    const tenue = a && genre && relanceTenueDe(a, genre, competenceDuTest(teste), catalogueDu(s2));
    return {
      porteur: a?.id ?? null, teste, ...(cadre ? { cadre } : {}), ...(spec.die?.composeSonDR ? { composeSonDR: true as const } : {}),
      ...contexte, ...(tenue ? { relanceOfferte: tenue.offerte } : {}),
    };
  };
  const contexteDuSlot = (s2: Jeu, a: Combatant | undefined, slot: Slot, p2: P): ReturnType<typeof contexteDuJet> => {
    const { contexte, psych, domaine, menace, vsStatus, competenceAdverse, autrePartie, enDefense } = slot as Slot & Pick<JetDeTest, 'contexte' | 'psych' | 'domaine' | 'vsStatus' | 'competenceAdverse' | 'autrePartie' | 'enDefense'>;
    return contexteDuJet({ contexte, psych, domaine, menace: menace ?? p2.menace, vsStatus, competenceAdverse, autrePartie, enDefense, ...spec.die?.contexte?.(s2, slot, a, p2) });
  };
  /** Le jet du dé choisi ou fixé : ce qu'il teste vient de la source de l'écrivain (`die.teste`, sinon `lens.teste`).
   *  `null` : le dé n'est pas un Test. */
  const jetDuDe = (s2: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, a: Combatant | undefined, p2: P): JetDeTest | null => {
    const teste = spec.die ? spec.die.teste(s2, slot, a, p2) : a && L ? L.teste(s2, slot, a, p2) : undefined;
    return teste ? jetDuSlot(s2, a, teste, slot, p2) : null;
  };
  /** Les DR que le porteur `a` ajoute à une réussite du slot (`lireLePorteur`). LDB 10 l.19 */
  const partsDuPorteur = (s2: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, a: Combatant, p2: P): number => {
    const jet = jetDuDe(s2, slot, a, p2);
    const lu = dieRead?.(slot, a, p2, s2);
    if (!jet || !lu) return 0;
    const { toute, reussite } = lireLePorteur(s2, jet, lu.cible);
    return toute + reussite;
  };
  /** Le Test que le porteur `a` jettera au slot échoue-t-il d'office (`apportsDuPorteur`). CRB 038 l.302 */
  const echoueraDOffice = (s2: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, a: Combatant, p2: P): boolean => {
    const jet = jetDuDe(s2, slot, a, p2);
    return !!jet && !('puissance' in jet.teste) && apportsDuPorteur(s2, { ...jet, teste: jet.teste }, a, cibleDuTest(0)).echec;
  };
  /** Ce flux sait-il RÉÉVALUER un dé saisi ? (lire où vit le dé ET réécrire l'issue re-dérivée.) */
  const fixable = !!dieRead && !!dieWrite;
  /** Plancher de DR d'une réussite forcée par la Résilience (défaut 1, cf. `die.floorSL`). */
  const dieFloor = (slot: Slot, actor: Combatant | undefined, p: P): number =>
    spec.die?.floorSL?.(slot, actor, p) ?? (actor ? L?.floorSL?.(slot, actor) : undefined) ?? 1;
  /** Le jet de la fenêtre est POSÉ : chaque slot l'est (mono : le pending). */
  const jetPose = (p: P, s: Jeu): boolean =>
    (spec.multi ? spec.jetPose?.(p) ?? spec.multi.slots(p, s).every((slot) => spec.rolled(slot, s)) : spec.rolled(p as unknown as Slot, s));
  /** L'annulation du pending, sauf ce que ferme sa déclaration (`annulation`), selon la clôture déclarée
   *  (`clotures.cancel`) : tant qu'aucun jet de la fenêtre n'est lancé ; avant le jet, l'action engagée
   *  (`refusDAnnuler`, refus dit au joueur) puis le jet imposé la ferment. */
  const fermetureDeLAnnulation = (s: Jeu, p: P): FermetureDuJet | null => {
    const propre = spec.annulation?.(p, s);
    if (propre) return propre;
    if (annulationLevee(p)) return null;
    const toujours = spec.clotures?.annuler === 'toujours';
    if (!toujours && (spec.multi ? spec.multi.slots(p, s).some((slot) => spec.rolled(slot, s)) : spec.rolled(p as unknown as Slot, s))) return 'jetLance';
    if (spec.refusDAnnuler?.(s, p)) return 'actionEngagee';
    if (toujours) return null;
    return !spec.multi && spec.jetImpose?.(p as unknown as Slot) ? 'jetImpose' : null;
  };
  /** Le verdict du slot est imposé : décidé par son porteur, ou en échec automatique (`TestResult.echecImpose`). CRB 038 l.302 */
  const verdictImpose = (slot: Slot, s: Jeu): boolean => !!slot.decidee || !!L?.actorTR(slot)?.echecImpose || (spec.rolled(slot, s) && spec.outcome(slot, s).echecImpose);
  /** Le jet du slot est imposé par le flux (`jetImpose`), ou son verdict (`verdictImpose`). */
  const impose = (slot: Slot, s: Jeu): boolean => verdictImpose(slot, s) || !!spec.jetImpose?.(slot);
  /** La voie d'INVERSION du slot (LDB 23 l.209/218 ; LDB 10) : l'acteur, le dé courant, le Test visé et l'ÉVALUATION
   *  de la rangée, ou ce qui la ferme. La MÊME pour le verbe, sa disponibilité, son aperçu et `fermetures`. Offerte selon
   *  l'`inversion` de la politique du cœur (LDB 12 l.42 ; CRB 024 l.50-54), ou par le jeton de l'acteur (`inverseSansAvantage`). */
  const voieDInversion = (s: Jeu & Partial<CatalogueDeLaPartie>, get: Get<Jeu>, p: P, slot: Slot):
    { actor: Combatant; cur: { roll: number; cible: Cible }; q: ReverseQuery; evaluer: EvaluationDeRangee; evaluerLaRangee: (tr: TestResult) => { patch: () => Partial<Slot>; issue: IssueDuDe } | null; policy: TestPolicy | undefined } | FermetureDuJet => {
    const rev = spec.reverse;
    const acteur = rev && spec.actor(s, slot, p);
    if (!rev || (POLITIQUES_DU_COEUR[coeurDeLaPartie(catalogueDu(s))].inversion !== 'verbe' && !(acteur && inverseSansAvantage(acteur)))) return 'nonOffert';
    if (impose(slot, s)) return 'jetImpose';
    if (passive(slot, s, get, p)) return 'rangeeTemoin';
    if (!spec.rolled(slot, s)) return 'jetNonLance';
    const actor = acteur; if (!actor) return 'sansActeur';
    const pose = rev.current(slot, p, s);
    const teste = pose && rev.skillOf(s, slot, actor, get, p);
    const q = teste && { ...teste, ...requeteDuTesteur(s, actor.id, teste.contexte) };
    if (!pose || !q) return 'sansVoieDInversion';
    const cur = { roll: pose.roll, cible: cibleBrute(pose) };
    const evaluerLaRangee = (tr: TestResult) => rev.evaluate(s, slot, actor, get, { ...tr, ...(pose.drDeSequelle ? { drDeSequelle: pose.drDeSequelle } : {}) }, p);
    const evaluer: EvaluationDeRangee = (tr) => evaluerLaRangee(tr)?.issue ?? null;
    const policy = spec.die?.policy?.(s, p);
    // L'aperçu nul (rangée sans évaluation : cible ou porteur absent) ferme la voie : le jeton ne se dépense jamais pour rien.
    const voieOuverte = engineReverseAvailable(actor, q, cur.roll, cur.cible, evaluer, policy) && !!engineReversePreview(actor, q, cur.roll, cur.cible, evaluer, policy);
    return voieOuverte ? { actor, cur, q, evaluer, evaluerLaRangee, policy } : 'sansVoieDInversion';
  };
  /** Le dé CHOISI (Résilience, slot `forcee`) ou FIXÉ (option « Dés fixés ») : un accesseur qui lit le dé du slot et
   *  sait réécrire son issue. Fenêtre de `opSetForcedRoll` ; l'option, elle, se juge au siège (`canFixDie`). */
  const fermetureDuDeChoisi = (slot: Slot, actor: Combatant | undefined, p: P, s: Jeu): FermetureDuJet | null => {
    if (!spec.caps?.forcer) return 'nonOffert';
    if (verdictImpose(slot, s)) return 'jetImpose';
    if (slot.forcee && !actor) return 'sansActeur';
    if (!fixable) return 'deNonFixable';
    return dieRead?.(slot, actor, p, s) ? null : 'jetNonLance';
  };
  /** Fenêtre UNIQUE de `forcerLaReussite`, lue par l'op et par `fermetures`. Avant le jet, le geste force sans dé quand
   *  le flux le sait, sinon il lance puis force. LDB 17 l.68 ; CRB 025 l.32 */
  const fermetureDuForcage = (s: Jeu & Partial<CatalogueDeLaPartie>, get: Get<Jeu>, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
    if (!spec.caps?.forcer) return 'nonOffert';
    if (verdictImpose(slot, s)) return 'jetImpose';
    if (passive(slot, s, get, p)) return 'rangeeTemoin';
    if (!actor) return 'sansActeur';
    if (!spec.rolled(slot, s) && echoueraDOffice(s, slot, actor, p)) return 'jetImpose';
    return fermetureDeLaResilience(actorInfluenceView(actor, undefined, undefined, catalogueDu(s)), { rolled: spec.rolled(slot, s), failed: isFailed(slot, s), rerolled: slot.rerolled, lost: !!spec.perdu?.(slot, s) });
  };
  /** Le slot est-il le jet d'un porteur qu'aucun siège humain ne tient, montré au lanceur du Sort qui peut le faire relancer ? Ses
   *  propres dépenses restent fermées. LDB 48 l.197 */
  const jetDUnTiers = (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, p: P): boolean => {
    const id = spec.actor(s, slot, p)?.id;
    return id !== undefined && !tenuParUnHumain(s, id) && (!!slot.relanceImposee || !!payeurHumain(s, id));
  };
  /** Fenêtre UNIQUE de `imposerLaRelance`, lue par le verbe et par `fermetures` : ce qui la ferme, ou son payeur et le jet qu'elle
   *  rejette. LDB 48 l.197 ; LDB 12 l.40 */
  const relanceDuTiers = (s: Jeu & Partial<CatalogueDeLaPartie>, get: Get, p: P, slot: Slot): FermetureDuJet | { payeur: Combatant; enFace: boolean; jet: JetARejeter<P, Slot> } => {
    const cat = catalogueDu(s);
    const face = spec.jetEnFace?.(s, slot, p, get) ?? null;
    const actor = spec.actor(s, slot, p);
    const enFace = !!face && lanceursDeLaRelance(s, face.porteur).length > 0;
    const vise = enFace ? face.porteur : actor?.id;
    const lanceurs = lanceursDeLaRelance(s, vise);
    if (slot.relanceImposee) return 'dejaRelance';
    if (!lanceurs.length || !actor && !enFace) return 'nonOffert';
    if (!enFace && !jetDuDe(s, slot, actor, p)) return 'nonOffert';
    if (enFace ? face.fermeture : !spec.rolled(slot, s)) return enFace ? face.fermeture! : 'jetNonLance';
    if (!enFace && slot.rerolled) return 'dejaRelance';
    if (!enFace && slot.forcee) return 'jetImpose';
    const payeur = payeurDeLaRelance(s, vise);
    if (!payeur) return lanceurs.some((c) => chanceInterdite(c, undefined, cat)) ? 'chanceInterdite' : 'sansChance';
    return { payeur, enFace, jet: enFace ? face : { rejeter: () => reresolveOf(s, slot, actor!, get, p) } };
  };
  /** Fenêtre UNIQUE de `gagnerUnAvantage`, lue par le verbe et par `fermetures`. CRB 025 l.9 */
  const fermetureDeLAchat = (s: Jeu & Partial<CatalogueDeLaPartie>, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
    if (spec.jetImpose?.(slot)) return 'jetImpose';
    if (!actor) return 'sansActeur';
    const vue = actorInfluenceView(actor, { fortune: chanceDisponible(actor, acteursEnJeu(s)) }, jetARelancer(s, slot, actor, p), catalogueDu(s));
    return fermetureDeLAvantage(vue, { rolled: spec.rolled(slot, s), failed: false, avantageAchete: !!slot.avantageAchete });
  };
  /** Le jet que le slot jettera, malus compris ; `null` : son dé n'est pas un Test. */
  const jetAVenir = (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant, p: P, get: Get): JetDeTest | null => {
    const jet = jetDuDe(s, slot, actor, p);
    return jet && { ...jet, malus: malusDuSlot(s, slot, actor, p, get) };
  };
  /** Fenêtre UNIQUE de `jouerSansMalus`, lue par le verbe et par `fermetures`. CRB 021 l.652 */
  const fermetureDuSansMalus = (s: Jeu & Partial<CatalogueDeLaPartie>, get: Get, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
    if (!actor) return 'sansActeur';
    const levier = levierSansMalus(actor, catalogueDu(s));
    if (!levier) return 'nonOffert';
    if (spec.jetImpose?.(slot)) return 'jetImpose';
    if (spec.rolled(slot, s)) return 'jetLance';
    if (slot.sansMalus) return 'dejaPris';
    if (levier.pris) return 'usageDeSeancePris';
    const jet = jetAVenir(s, slot, actor, p, get);
    return jet && subitUnMalus(s, actor, jet, null) ? null : 'sansMalusALever';
  };
  /** Fenêtre UNIQUE de `jouerLeModificateur`, lue par le verbe et par `fermetures`. PDTC 27 l.363 */
  const fermetureDuModificateur = (s: Jeu & Partial<CatalogueDeLaPartie>, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
    if (!actor) return 'sansActeur';
    if (slot.modificateurJoue) return 'dejaPris';
    const jet = jetDuDe(s, slot, actor, p);
    if (!jet || !modificateurAuChoix(actor, jet, catalogueDu(s))) return 'nonOffert';
    if (spec.jetImpose?.(slot)) return 'jetImpose';
    return spec.rolled(slot, s) ? 'jetLance' : null;
  };
  /** Ce que la relance lit du jet du slot : son Test, l'attaque qu'il porte, et s'il est déjà relancé. PDTC 35 l.13 */
  const jetARelancer = (s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, actor: Combatant | undefined, p: P): JetLuParLaRelance =>
{
    const jet = jetDuDe(s, slot, actor, p);
    return { teste: jet?.teste, psych: jet?.psych, domaine: jet?.domaine, relanceOfferte: jet?.relanceOfferte, ...voyageDuJet(s, actor?.id, jet), ...(spec.attaque ? { attaque: { manquee: !!spec.perdu?.(slot, s) } } : {}), relance: slot.rerolled };
  };
  /** La décision de `issue` offerte sur le slot, la première de ses sources qui soit ouverte, au DR qu'elle pose ; ou ce qui la
   *  ferme. Lue par le verbe et par `fermetures`. LDB 10 l.1016-1020 ; CRB 021 l.514 ; HEPG 17 l.21 */
  const offreDeLIssue = (s: Jeu & Partial<CatalogueDeLaPartie>, get: Get<Jeu>, p: P, slot: Slot, actor: Combatant | undefined, issue: VerdictDuJet): { de: SourceDUsage | null; sl: number } | FermetureDuJet => {
    if (!spec.caps?.deciderLIssue) return 'nonOffert';
    if (slot.decidee) return 'jetImpose';
    if (passive(slot, s, get, p) || jetDUnTiers(s, slot, p)) return 'rangeeTemoin';
    if (!actor) return 'sansActeur';
    const rolled = spec.rolled(slot, s);
    const { extendedDrTarget = 0, extendedDrDone = 0, requireSL = 0 } = slot as Slot & { extendedDrTarget?: number; extendedDrDone?: number; requireSL?: number };
    let fermee: FermetureDuJet = 'sansIssueOfferte';
    for (const { issue: offerte, de, avantLeJet, dr = Math.max(0, extendedDrTarget - extendedDrDone, requireSL) } of issuesOffertes(actor, { ...contexteDuSlot(s, actor, slot, p), skill: competenceDuTest(jetDuDe(s, slot, actor, p)?.teste) }, catalogueDu(s))) {
      if (offerte !== issue) continue;
      const sl = issue === 'reussite' ? dr : 0;
      if (!rolled || (!avantLeJet && changeLIssue({ issue, sl: sl + (issue === 'reussite' ? partsDuPorteur(s, slot, actor, p) : 0) }, spec.outcome(slot, s)))) return { de, sl };
      fermee = avantLeJet ? 'jetLance' : issue === 'reussite' ? 'jetReussi' : 'jetRate';
    }
    return fermee;
  };
  const fermetureDeLOffre = (...a: Parameters<typeof offreDeLIssue>): FermetureDuJet | null => { const o = offreDeLIssue(...a); return typeof o === 'string' ? o : null; };
  /** Ce qui ferme toute décision sur le slot (`null` : une issue au moins s'offre) : la raison d'une issue que son porteur
   *  tient, avant celle d'une issue qu'il n'a pas. */
  const fermetureDesIssues = (s: Jeu & Partial<CatalogueDeLaPartie>, get: Get<Jeu>, p: P, slot: Slot, actor: Combatant | undefined): FermetureDuJet | null => {
    const reussite = fermetureDeLOffre(s, get, p, slot, actor, 'reussite');
    const echec = reussite && fermetureDeLOffre(s, get, p, slot, actor, 'echec');
    return echec === 'sansIssueOfferte' ? reussite : echec;
  };
  /** Le flux offre « +1 DR » sur ce slot (lentille, ou `bonus` sans garde ou dont la garde l'admet). */
  const bonusOffert = (slot: Slot): boolean => !!L || (!!spec.bonus && (!spec.bonus.guard || spec.bonus.guard(slot)));
  /** Le forçage `fn` du slot, son Test neuf si aucun dé ne l'a jugé (`forcerSansDe`). LDB 17 l.68 */
  const forcerLeJet = <T>(s: Jeu & Partial<CatalogueDeLaPartie>, slot: Slot, fn: () => T): T => (spec.rolled(slot, s) ? fn() : forcerSansDe(fn));
  /** Force le slot `pid` par la Résilience, sans juger sa fenêtre : son appelant l'a jugée (`fermetureDuForcage`). Vrai
   *  quand un point est dépensé. */
  const forcer = (get: Get, set: Set, pid?: string): boolean => {
    const s = get(); const p = pendingOf(s); if (!p) return false;
    const loc = locate(set, get, p, pid); if (!loc) return false;
    const actor = spec.actor(s, loc.slot, p); if (!actor) return false;
    // LDB 17 l.68 ; CRB 025 l.32. Lentille : opposé binaire ou flip → `forceWin` ; sinon `applyRoll(forcedTR au
    // plancher)`. Repli = `resolve(…,{})`.
    const resolveForced = L
      ? () => {
          const cur = L.actorTR(loc.slot);
          if (L.forceWin) return L.forceWin(loc.slot, actor!, cur);
          const aForcer = L.dieTarget?.(loc.slot, actor!, s); if (aForcer == null) return null;
          const tgt = cur ? cibleDe({ ...cur, drDAvantage: undefined }) : aForcer;
          const floor = L.floorSL?.(loc.slot, actor!) ?? 1;
          // `bestForcedRoll` : le dé DR-max selon la policy. Le plancher de DR vient du flux (`floorSL`, défaut 1 ;
          // 0 pour un Test rendu aux dés, #1000). LDB 17 l.68 ; CRB 025 l.32
          const die = bestForcedRoll(tgt.valeur);
          return L.applyRoll(s, loc.slot, actor!, get, forcedTR(jetDuSlot(s, actor, L.teste(s, loc.slot, actor!, p), loc.slot, p), die, tgt, { plancher: floor }, cur?.base), p);
        }
      : () => spec.resolve(s, loc.slot, actor, get, {}, p);
    const reserve = garanti(actorInfluenceView(actor, undefined, undefined, catalogueDu(s)).forcerLaReussite?.reserve, actor.id, 'réserve du forçage');
    return opForceSuccess(actor, reserve, () => auChefDeGuerre(get, loc.slot, actor, () => sousLesPrises(s, loc.slot, p, get, () => forcerLeJet(s, loc.slot, resolveForced))), get, set, loc.commit);
  };
  const handlers: RollFlowHandlers = {
    fermetures(get, pid) {
      const s = get(); const p = pendingOf(s);
      const cat = catalogueDu(s);
      const partout = (f: FermetureDuJet): FermeturesDuJet => tableTotale(VERBES_DE_JET, () => f);
      if (!p) return partout('sansJet');
      if (horsDuCurseur(s)) return partout('etapesDues');
      if (spec.sansJet?.(p, s)) return { ...partout('nonOffert'), annuler: fermetureDeLAnnulation(s, p), valider: spec.cloture?.(p, s) ?? null };
      const fenetre = !!spec.multi && pid == null;
      const valider = spec.clotures?.valider === 'toujours' || jetPose(p, s) ? spec.cloture?.(p, s) ?? null : 'jetNonLance';
      const slot = fenetre ? slotDe(p, s) : slotLu(get, p, pid);
      const sansJet = fenetre || pid == null ? null : spec.multi?.fermetureSansJet?.(p, pid) ?? null;
      if (!slot) {
        const tiers = sansJet && pid != null ? relanceDuTiers(s, get as Get, p, garanti(slotDe(p, s, pid) ?? undefined, pid, 'rangée sans jet')) : null;
        return fenetre || sansJet ? { ...partout(sansJet ?? 'sansJet'), ...(tiers ? { imposerLaRelance: typeof tiers === 'string' ? tiers : null } : {}), annuler: fermetureDeLAnnulation(s, p), valider } : partout('sansJet');
      }
      const actor = spec.actor(s, slot, p);
      const rolled = spec.rolled(slot, s);
      const faits: RollInfluenceView = { rolled, failed: isFailed(slot, s), rerolled: slot.rerolled, relanceTenue: slot.relanceTenue, forcee: slot.forcee };
      const vue = actorInfluenceView(actor, actor ? { fortune: chanceDisponible(actor, acteursEnJeu(s)) } : undefined, jetARelancer(s, slot, actor, p), cat);
      const tiers = relanceDuTiers(s, get as Get, p, slot);
      const duTiers = jetDUnTiers(s, slot, p);
      const parActeur = (f: (a: Combatant) => FermetureDuJet | null): FermetureDuJet | null => (duTiers ? 'rangeeTemoin' : actor ? f(actor) : 'sansActeur');
      const voie = voieDInversion(s, get, p, slot);
      // Le jet figé ferme ce qui le change, et son annulation, quand le flux les offre (`jetFige`).
      const fige = (f: FermetureDuJet | null): FermetureDuJet | null => (f !== 'nonOffert' && spec.jetFige?.(p) ? 'jetFige' : f);
      const duPorteur = (f: FermetureDuJet | null): FermetureDuJet | null => (duTiers && f !== 'nonOffert' ? 'rangeeTemoin' : fige(f));
      return {
        lancer: fenetre ? (jetPose(p, s) ? 'jetLance' : null) : fermetureDuLancer(rolled),
        gagnerUnAvantage: duPorteur(fermetureDeLAchat(s, p, slot, actor)),
        jouerSansMalus: duPorteur(fermetureDuSansMalus(s, get as Get, p, slot, actor)),
        jouerLeModificateur: duPorteur(fermetureDuModificateur(s, p, slot, actor)),
        relancer: fige(impose(slot, s) ? 'jetImpose' : parActeur(() => fermetureDeLaRelance(vue, faits))),
        imposerLaRelance: fige(typeof tiers === 'string' ? tiers : null),
        ajouterUnDR: fige(verdictImpose(slot, s) ? 'jetImpose' : parActeur(() => fermetureDuBonus(vue, faits) ?? (bonusOffert(slot) ? null : 'nonOffert'))),
        pactiser: fige(impose(slot, s) ? 'jetImpose' : parActeur(() => fermetureDuPacte(vue, faits))),
        forcerLaReussite: duPorteur(fermetureDuForcage(s, get, p, slot, actor)),
        // Le dé FIXÉ se juge au siège qui le pose (`canFixDie`) ; l'op ne le rejuge pas (`VerbesDeJet.jetImposerLeResultat`).
        imposerLeResultat: duPorteur(fermetureDuDeChoisi(slot, actor, p, s) ?? (!reussiteAchetee(slot) && !spec.die?.auChoix?.(s, p) && !canFixDie(s, actor?.id) ? 'desFixesInactifs' : null)),
        deciderLIssue: fige(fermetureDesIssues(s, get, p, slot, actor)),
        annuler: annulationLevee(p) ? fermetureDeLAnnulation(s, p) : fige(fermetureDeLAnnulation(s, p)),
        inverser: duPorteur(typeof voie === 'string' ? voie : null),
        valider: fenetre || !spec.multi ? valider : spec.clotures?.valider === 'toujours' || rolled ? null : 'jetNonLance',
      };
    },
    fermetureDeLIssue(get, issue, pid) {
      const s = get(); const p = pendingJouable(s); const slot = p && (spec.multi && pid == null ? slotDe(p, s) : slotLu(get, p, pid));
      if (!slot) return 'sansJet';
      return spec.jetFige?.(p) ? 'jetFige' : fermetureDeLOffre(s, get, p, slot, spec.actor(s, slot, p), issue);
    },
    relanceGratuite(get, pid) {
      const s = get(); const p = pendingOf(s); const slot = p && slotLu(get, p, pid);
      if (!slot) return false;
      const actor = spec.actor(s, slot, p);
      return relanceVautApres(freeRerollAvailable(actor, jetARelancer(s, slot, actor, p)), isFailed(slot, s));
    },
    slotOf(get, pid) {
      const s = get(); const p = pendingOf(s);
      if (!p) return null;
      return spec.multi ? slotDe(p, s, pid) : p as unknown as PendingBase;
    },
    rangees(get) {
      const s = get(); const p = pendingOf(s);
      return p && spec.multi ? spec.multi.slots(p, s).map(spec.multi.idOf) : [];
    },
    lancerSansRangee(get, set, duSiege) {
      const s = get(); const p = pendingJouable(s);
      if (!p || !spec.multi) return;
      const multi = spec.multi;
      if (multi.sansRangee) { multi.sansRangee(get, set); return; }
      const aLancer = multi.slots(p, s)
        .filter((slot) => !spec.rolled(slot, s) && (!duSiege || (!!(slot as { interactive?: boolean }).interactive && influencesLocally(s, multi.idOf(slot)))))
        .map((slot) => multi.idOf(slot))
        .filter((id) => !multi.refusDuSlot?.(s, id));
      for (const id of aLancer) handlers.lancer(get, set, id);
    },
    actorOf(get, pid) {
      const s = get(); const p = pendingOf(s); if (!p) return undefined;
      const slot = handlers.slotOf(get, pid); if (!slot) return undefined;
      return spec.actor(s, slot as unknown as Slot, p);
    },
    outcomeOf(get, pid) {
      const slot = handlers.slotOf(get, pid);
      return slot ? spec.outcome(slot as unknown as Slot, get()) : null;
    },
    issuesDesTests(get) {
      const s = get(); const p = pendingOf(s);
      if (!p) return [];
      if (spec.issuesOpposees) return spec.issuesOpposees(s, p);
      return (spec.multi ? spec.multi.slots(p, s) : [p as unknown as Slot]).flatMap((slot) => {
        const acteur = spec.rolled(slot, s) && !spec.issueDejaJouee?.(slot, p) ? spec.actor(s, slot, p) : undefined;
        const jet = acteur && jetDuDe(s, slot, acteur, p);
        if (!acteur || !jet) return [];
        const { won, sl, roll } = spec.outcome(slot, s);
        const coqueId = spec.coqueDuTest?.(p);
        const de = dieRead?.(slot, acteur, p, s);
        const cat = catalogueDu(s);
        const naturel = de ? evaluateTest(de.roll, de.cible, undefined, getTestPolicy(cat), cat) : ECHEC_SANS_JET;
        return [{ verbe: 'issueDuTest' as const, actorId: acteur.id, issue: issueDeTest(naturel, { gagne: won, net: sl }, cat), de: spec.colereAuCorps ? null : de?.roll ?? null, jet: structuredClone(jet), peche: acteur.sinPoints ?? 0 }, ...issueDecideeDe(acteur.id, slot), // #2097
          ...(coqueId !== undefined && jet.teste.skill ? [{ verbe: 'eprouverLeMoteur' as const, coqueId, teste: structuredClone(jet.teste.skill), reussi: won, sl, roll }] : [])];
      });
    },
    // OÙ vit le dé de ce slot (LDB 17 l.68 : « vous choisissez le résultat ») : l'ACCESSEUR, point.
    picker: ((slot: Slot, actor: Combatant | undefined, st?: Jeu) =>
      dieRead?.(slot, actor, st ? pendingOf(st) ?? undefined : undefined, st) ?? null) as RollFlowHandlers['picker'],
    fixable,
    lancer(get, set, pid) {
      const s = get(); const p = pendingJouable(s); if (!p) return;
      if (spec.onRoll) {
        if (fermetureDuLancer(jetPose(p, s))) return;
        const { relance } = suivreLaRelanceAuDe(() => sousLesPrises(s, p as unknown as Slot, p, get, () => spec.onRoll!(get, set, p)));
        const pose = relance && pendingOf(get());
        if (pose) locate(set, get, pose, pid)?.commit({}, { rerolled: true });
        return;
      }
      // PAS de garde `passive` : le jet INITIAL d'un témoin doit être résolu (auto-roll IA à l'ouverture).
      const loc = locate(set, get, p, pid); if (!loc) return;
      const actor = spec.actor(s, loc.slot, p);
      opRoll(spec.rolled(loc.slot, s), () => auChefDeGuerre(get, loc.slot, actor, () => sousLesPrises(s, loc.slot, p, get, () => spec.resolve(s, loc.slot, actor, get, undefined, p))), loc.commit);
    },
    gagnerUnAvantage(get, set, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const actor = spec.actor(s, loc.slot, p);
      const fermee = fermetureDeLAchat(s, p, loc.slot, actor);
      if (fermee) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: fermee }); return; }
      depenserLaChance(actor!, get, set, (depense) => loc.commit({ avantageAchete: true } as Partial<Slot>, { touch: true, depense }));
    },
    jouerSansMalus(get, set, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const actor = spec.actor(s, loc.slot, p);
      const fermee = fermetureDuSansMalus(s, get, p, loc.slot, actor);
      if (fermee || !actor) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: fermee ?? 'sansActeur' }); return; }
      const de = { category: 'talents', id: garanti(levierSansMalus(actor, s.catalogue), actor.id, 'Talent sans malus').id };
      loc.commit({ sansMalus: true } as Partial<Slot>, { touch: true, depense: () => prendreLUsageDeSeance(actor, de) });
      journaliser(get, set, [entreeDUsage(actor, de)], 'information', { actorId: actor.id });
    },
    jouerLeModificateur(get, set, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const actor = spec.actor(s, loc.slot, p);
      const fermee = fermetureDuModificateur(s, p, loc.slot, actor);
      if (fermee || !actor) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: fermee ?? 'sansActeur' }); return; }
      const jet = garanti(jetDuDe(s, loc.slot, actor, p), actor.id, 'Test du bonus joué');
      const { source } = garanti(modificateurAuChoix(actor, jet, s.catalogue), actor.id, 'bonus au choix du porteur');
      loc.commit({ modificateurJoue: source } as Partial<Slot>, { touch: true });
    },
    prisesEnAttente(get, pid) {
      const s = get(); const p = pendingOf(s); if (!p) return null;
      const slot = spec.multi ? slotDe(p, s, pid) : p as unknown as Slot;
      const actor = slot && (slot.sansMalus || slot.modificateurJoue || slot.avantageAchete) && !spec.rolled(slot, s) ? spec.actor(s, slot, p) : undefined;
      if (!slot || !actor) return null;
      const cat = catalogueDu(s);
      const jet = slot.sansMalus && jetAVenir(s, slot, actor, p, get as Get);
      const levee = jet ? leveeDuJet(actor, jet, cibleDuTest(0), cat) : null;
      return { porteur: actor.id, sources: [...(levee ? [levee] : []), ...(slot.modificateurJoue ? [slot.modificateurJoue] : []), ...(slot.avantageAchete ? [sourceDeLAvantageAchete(cat)] : [])] };
    },
    relancer(get, set, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      if (impose(loc.slot, s)) return;
      const actor = spec.actor(s, loc.slot, p);
      const issueDe = (patch: Partial<Slot>) => spec.outcome({ ...loc.slot, ...patch }, s);
      const pire = (a: Partial<Slot>, b: Partial<Slot>): Partial<Slot> => {
        const [x, y] = [issueDe(a), issueDe(b)];
        return (x.won === y.won ? y.sl < x.sl : x.won) ? b : a;
      };
      opReroll(loc.slot, actor, spec.rolled(loc.slot, s), isFailed(loc.slot, s), () => reresolveOf(s, loc.slot, actor!, get, p), pire, get, set, loc.commit, jetARelancer(s, loc.slot, actor, p));
    },
    imposerLaRelance(get, set, pid) {
      const p = pendingJouable(get()); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid, true); if (!loc) return;
      const tiers = spec.jetFige?.(p) ? 'jetFige' : relanceDuTiers(s, get, p, loc.slot);
      if (typeof tiers === 'string') { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: tiers }); return; }
      if ('rejeterPourTous' in tiers.jet) {
        const fenetre = tiers.jet.rejeterPourTous(tiers.payeur.id);
        if (fenetre) depenserLaChance(tiers.payeur, get, set, (depense) => { depense(); set({ ...attente.ranger(get(), { ...p, ...fenetre }), ...touch(get()) } as PatchDeFlux); });
        return;
      }
      const patch = tiers.jet.rejeter();
      if (!patch) return;
      depenserLaChance(tiers.payeur, get, set, (depense) => loc.commit({ ...patch, relanceImposee: tiers.payeur.id }, { touch: true, depense, ...(tiers.enFace ? {} : { rerolled: true }) }));
    },
    ajouterUnDR(get, set, pid) {
      if (!spec.bonus && !L) return;
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      if (verdictImpose(loc.slot, s)) return;
      const actor = spec.actor(s, loc.slot, p);
      const allowed = L ? true : (!spec.bonus!.guard || spec.bonus!.guard(loc.slot));
      // +1 DR de Chance (LDB 17 l.24) : lentille = `applyRoll(bumpSL)` — `bumpSL` n'écrit jamais `success`
      // (celui-ci reste dérivé du d100, LDB 12 l.11). Repli = le `bonus.derive` du flux.
      const derive = L
        ? () => { const cur = L.actorTR(loc.slot); return cur ? L.applyRoll(s, loc.slot, actor!, get, bumpSL(cur), p) : null; }
        : () => spec.bonus!.derive(s, loc.slot, actor!, p);
      opBonusSL(actor, spec.rolled(loc.slot, s), allowed, derive, get, set, loc.commit, jetARelancer(s, loc.slot, actor, p), s.catalogue);
    },
    forcerLaReussite(get, set, pid, auJet) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const fermee = fermetureDuForcage(s, get, p, loc.slot, spec.actor(s, loc.slot, p));
      if (fermee) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: fermee }); return; }
      // Avant le jet, le geste s'encadre par `auJet`, sa fenêtre jugée avant le jet.
      if (auJet && !spec.rolled(loc.slot, s)) auJet(() => forcer(get, set, pid));
      else forcer(get, set, pid);
    },
    imposerLeResultat(get, set, roll, pid) {
      if (!spec.caps?.forcer) return;
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const actor = spec.actor(s, loc.slot, p);
      const fermee = fermetureDuDeChoisi(loc.slot, actor, p, s);
      if (fermee) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: fermee }); return; }
      // Provenance du dé : slot `forcee`, le point déjà dépensé ; sinon dé fixé (option de confort).
      const fixed = !reussiteAchetee(loc.slot);
      // Un seul chemin pour les deux provenances : la cible vient de l'accesseur (`read`), l'issue s'y réécrit par le
      // même accesseur (`write`), sans résolveur de flux ; le dé fixé s'évalue au naturel, le dé choisi garde la réussite
      // achetée (`maxForcedRoll`, `floorSL`, `reussiteForcee`). Un dé qui n'est pas un Test (`jetDuDe` nul) se lit sans
      // jet (`evaluateTest`). LDB 17 l.68 ; CRB 025 l.32
      const resolveChosen = (r: number) => {
        const cur = dieRead?.(loc.slot, actor, p, s);
        if (!cur || !dieWrite) return null;
        const jet = jetDuDe(s, loc.slot, actor, p);
        const policy = spec.die?.policy?.(s, p);
        if (fixed) {
          const tr = jet ? sousLesPrises(s, loc.slot, p, get, () => jeterLeDe(jet, r, cur.cible, cur.base, policy)) : evaluateTest(r, cur.cible, cur.base, policy);
          return dieWrite(s, loc.slot, actor, get, tr, p);
        }
        if (r > maxForcedRoll(cur.cible.valeur, policy)) return null;
        const floor = dieFloor(loc.slot, actor, p);
        const tr = jet ? reussiteForcee(jet, r, cur.cible, { plancher: floor }, cur.base, policy) : evaluateTest(r, cur.cible, cur.base, policy);
        if (actor && jet && !('puissance' in jet.teste)) marquerLeChefDeGuerre(get, set, actor.id, jet.teste); // un dé choisi n'est pas observé
        return (spec.die?.resilience ?? dieWrite)(s, loc.slot, actor, get, tr, p);
      };
      if (!opSetForcedRoll(roll, (r) => auChefDeGuerre(get, loc.slot, actor, () => resolveChosen(r)), loc.commit, fixed, dieRead?.(loc.slot, actor, p, s)?.tirage?.plage) || !fixed) return;
      // Journal : la valeur RÉELLEMENT APPLIQUÉE, relue sur le slot FRAIS par le même `picker` qui dit où
      // vit le dé — jamais la valeur saisie (le résolveur peut en appliquer une autre).
      const fresh = handlers.slotOf(get, pid);
      const pose = fresh ? handlers.picker?.(fresh, actor, get()) : null;
      const { des = { n: 1, sides: 100 }, chacunSous, auMJ } = pose?.tirage ?? {};
      if (pose) journaliser(get, set, [{ sorte: 'dePose', nom: actor ? nomDe(actor) : null, des, ...(chacunSous === undefined ? {} : { chacunSous }), roll: pose.roll, ...(auMJ ? { auMJ } : {}) }], 'information', { actorId: actor?.id });
    },
    deciderLIssue(get, set, issue, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const actor = spec.actor(s, loc.slot, p);
      const offre = offreDeLIssue(s, get, p, loc.slot, actor, issue);
      if (typeof offre === 'string') { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: offre }); return; }
      const { de, sl } = offre;
      const cur = L?.actorTR(loc.slot);
      // Le jet POSÉ fait foi (`lensDieTarget`) : `dieTarget` s'éteint sur un Test réussi.
      const patch = auChefDeGuerre(get, loc.slot, actor, () => forcerLeJet(s, loc.slot, () => (L
        ? L.applyRoll(s, loc.slot, actor!, get, deciderLeTest(jetDuSlot(s, actor, L.teste(s, loc.slot, actor!, p), loc.slot, p), lensDieTarget(loc.slot, actor, s) ?? cibleDuTest(0), { issue, sl }, cur?.base), p)
        : spec.resolve(s, loc.slot, actor, get, { decidee: { issue, sl } }, p))));
      if (patch && loc.commit({ ...patch, decidee: { issue, de } }, { touch: true, ...(de ? { depense: () => prendreLUsageDeSeance(actor!, de) } : {}) }) && de) journaliser(get, set, [entreeDUsage(actor!, de)], 'information', { actorId: actor!.id });
    },
    annuler(get, set) {
      const p = pendingInfluencable(get, set, true);
      if (!p) return; // rien d'ouvert : no-op (pas d'undo à jouer, pas de cascade à toucher)
      const refus = annulationLevee(p) ? null : spec.refusDAnnuler?.(get(), p);
      if (refus) { refuserGeste(get, set, refus); return; }
      // Le jet posé (ou imposé) engage la fenêtre (`clotures.cancel`), ou la déclaration du flux la ferme : le refus se dit.
      const fermee = fermetureDeLAnnulation(get(), p);
      if (fermee) { refuserGesteDuSiege(get, set, { motif: 'jetFerme', fermeture: fermee }); return; }
      // Undo métier présent ⇒ il OWN toute la fermeture. SINON le pending seul se ferme ; une cascade reste ouverte.
      if (spec.onCancel) spec.onCancel(get, set, p);
      else set({ [garanti(typeof key === 'string' ? key : null, 'annulation', 'clé du flux sans annulation métier')]: null } as PatchDeFlux);
    },
    pactiser(get, set, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      if (impose(loc.slot, s)) return;
      const actor = spec.actor(s, loc.slot, p);
      const cat = catalogueDu(s);
      opDarkPact(actor, spec.rolled(loc.slot, s), () => reresolveOf(s, loc.slot, actor!, get, p), get, set, loc.commit, cat, actor && faveurDuPacte(actor, jetDuDe(s, loc.slot, actor, p)?.teste, cat));
    },
    inverser(get, set, pid) {
      const p = pendingInfluencable(get, set, false, pid); const s = get(); if (!p) return;
      const loc = locate(set, get, p, pid); if (!loc) return;
      const voie = voieDInversion(s, get, p, loc.slot); if (typeof voie === 'string') return;
      const jeton: Applique = [];
      const tr = applyReverse(voie.actor, voie.q, voie.cur.roll, voie.cur.cible, jeton, voie.evaluer, voie.policy); if (!tr) return;
      if (jeton.length) get().ecrireAuJournal(jeton);
      const ev = voie.evaluerLaRangee(tr); if (!ev) return;
      const patch = auChefDeGuerre(get, loc.slot, voie.actor, () => { if (ev.issue?.success) marquerLeChefDeGuerre(get, set, voie.actor.id, voie.q); return ev.patch(); });
      if (patch) loc.commit(patch, { touch: true });
    },
    reverseAvailable(get, pid) {
      return handlers.fermetures(get, pid).inverser === null;
    },
    compteLeDe(get, pid) {
      const s = get(); const p = pendingOf(s); const slot = p && slotLu(get, p, pid);
      const voie = slot ? voieDInversion(s, get, p, slot) : undefined;
      return typeof voie === 'object' ? deCompte(voie.actor, voie.q, catalogueDu(s)) : undefined;
    },
    reversePreview(get, pid) {
      const s = get(); const p = pendingOf(s); if (!p) return null;
      const slot = slotLu(get, p, pid); if (!slot) return null;
      const voie = voieDInversion(s, get, p, slot);
      return typeof voie === 'string' ? null : engineReversePreview(voie.actor, voie.q, voie.cur.roll, voie.cur.cible, voie.evaluer, voie.policy);
    },
  };
  return handlers;
}

// ── Multi-participants : types des SLOTS d'un flux multi (le câblage vit dans `makeRollFlow` via
//    `spec.multi`). Cf. docs/superpowers/specs/2026-06-14-multi-roll-modal-design.md. ──

/** État d'UN jet dans un groupe (mêmes drapeaux d'influence que le mono). Les flux concrets
 *  l'ÉTENDENT pour porter leur résultat. */
export interface RollParticipant extends PendingBase {
  /** Combattant qui lance ce jet. */
  id: string;
  /** Libellé de rangée (sinon le nom du combattant). */
  label?: string;
  /** Rangée TÉMOIN (lecture seule, façon `MultiRollList`) si faux/absent → pas d'influence. */
  interactive?: boolean;
  /** Difficulté du Test de CE jet — donnée de LIGNE (#1072) : `RollLine` la rend en texte + valeur,
   *  elle n'est JAMAIS une chip de `mods` (réservées au circonstanciel). Sa valeur reste comprise
   *  dans la cible déjà calculée par le flux. */
  difficulty?: Difficulty;
  /** Le cadre du Test de CE jet (`JetDeTest.cadre`). LDB 10 l.19 */
  cadreDuTest?: CadreDuTest;
  /** Valeur cible d'un Test ÉTENDU : sa présence fait de ce jet un Test étendu. LDB 12 l.174 */
  extendedDrTarget?: number;
  /** Cumul AVANT ce jet d'un Test étendu. EDOC 8 l.161 ; LDB 12 l.174 */
  extendedDrDone?: number;
  /** Contexte du Test de CE jet (`rollStep`), lu par la porte des jets (`JetDeTest`). LDB 09 l.126 */
  contexte?: ContexteDeTest;
  /** Sous le contexte `psych`, le Trait Psychologique que CE jet résiste (`rollStep`). CRB 028 l.220 */
  psych?: string;
  /** Le Domaine où CE jet lance ou focalise un Sort (`JetDeTest.domaine`). */
  domaine?: string;
  /** CE jet défend son porteur (`JetDeTest.enDefense`). CRB 036 l.175 */
  enDefense?: true;
}

/** Le pending d'un flux multi (parallèle ou séquentiel) porte SES slots. Le câblage vit dans
 *  `makeRollFlow` via `spec.multi = { slots: (p) => p.participants, idOf, replace }`. Étend
 *  `PendingBase` pour satisfaire la contrainte de la fabrique (ses drapeaux d'influence restent
 *  inutilisés au niveau conteneur — l'influence vit sur chaque participant). */
export interface MultiPending<Part extends RollParticipant = RollParticipant> extends PendingBase {
  participants: Part[];
}
