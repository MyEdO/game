/** LDB 18 l.17+53 ; AA 45 l.15 ; CRB 038 l.45-53 */
import type { CleCodex } from '../data/schemas/_cles-de-dataset.generated';
import { findTableEntry, tableOuverte } from './tables';
import { bonusDe } from './characteristics';
import { brasPresents } from './localisationDuCoup';
import { BodyShape, Combatant, FORMES_DE_PERSONNAGE, HitLocation } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import { regimeDesBlessures } from './regimeDesBlessures';
import {
  critTableKeyFor, critiqueDoc,
  type CritDoc,
  type CritEntry,
  type CritEscalation,
  type CritTableKey,
  type JeuDeCritique,
} from '../data/schemas/catalogue/criticals';
import { categorieDeLaNiche } from '../data/schemas/catalogue/libelles';
import { combatStakeRef, type CatalogStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { memoParIdentite } from '../lib/memoParIdentite';
import { garanti } from '../lib/garanti';
import type { CodexTarget } from './ruleRefs';
import { opsDuPorteur, fireCritTriggers, type SequelleNeuve } from './trauma';
import { traumaAvecConvalescence, stampCriticalEscalation } from './evolutionDesTraumas';
import { poserEnjeu, walkFlow, type Flow, type FlowTestNode } from './flowCore';
import { reecrireFlow } from './marcheDuFlux';
import type * as criticalsDef from '../data/schemas/defs/combat/criticals';
import { suiteDesEntrees } from '../data/schemas/grammaire/cle-d-espace';
import { auPlus } from './formule';
import type { Formula } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { isStructure, isEngin, isInanimate } from './structures';
import { isVehicle, type CoqueEnVoie } from './coque';
import { etatAZeroTenu, tableDeLaCoque } from './shipBuild';
import { usesSuddenDeath } from './poseDesEtats';
import { immuniseAuxCritiques } from './immunites';

export type { CritTableKey, JeuDeCritique };

/**
 * ENJEU (#1117) du Test d'une rangée de Critique — patron `miscast.mkTest` : le producteur nomme la
 * LIGNE qui exige le jet, et sa catégorie Codex se choisit au tirage parmi les 8 tables (porte (b)
 * `entryCategory`, `src/data/index.ts`). PUR.
 */
function enjeuDeRangee(rangee: CodexTarget, cat: Catalogue): CatalogStake {
  return combatStakeRef('critique-ligne-test', { entryId: rangee.id, entryCategory: rangee.category }, cat);
}

/**
 * Le nœud `test` d'une rangée, ENJEU POSÉ, prêt à partir par la porte — jumelle de `miscast.mkTest` :
 * une fabrique PURE, séparée du résolveur, qui ne tire AUCUN dé. Les branches `echec`/`reussite` sont
 * déjà en donnée ; il n'y a rien à composer, seulement l'enjeu à nommer.
 */
function noeudDeRangee(entry: CritEntry, enjeu: CatalogStake): FlowTestNode | undefined {
  if (!entry.test) return undefined;
  const noeud: FlowTestNode = { ...entry.test, test: poserEnjeu(entry.test.test, enjeu) };
  return noeud;
}

function situerAmputation(flow: Flow, enjeu: CatalogStake, location: HitLocation): Flow {
  return reecrireFlow(flow, (n) => {
    if (n.kind === 'test') return { ...n, test: poserEnjeu(n.test, enjeu) };
    if (n.kind !== 'effet') return n;
    return {
      ...n,
      effet: {
        ...n.effet,
        ops: n.effet.ops.map((op) => op.op === 'amputer' ? { ...op, localisation: location } : op),
      },
    };
  });
}

/**
 * Amputations DIFFÉRÉES à la fin de la rencontre (LDB 18 l.171) — CONSOMME les dues
 * (`Combatant.amputationsDues`) et rend leurs Flows à ouvrir par la porte canonique. En 5e, chaque
 * blessure reste ouverte entre ce retrait et le dernier Test de la plaie (CRB 038 l.76+188+252).
 */
export function prendreAmputationsDifferees(c: Combatant): NonNullable<Combatant['amputationsDues']> {
  const dues = c.amputationsDues ?? [];
  delete c.amputationsDues;
  for (const { critiqueId } of dues) {
    const occurrence = critiqueId && c.critiquesEnCours?.find((x) => x.id === critiqueId);
    if (occurrence) occurrence.enResolution = true;
  }
  return dues;
}

/** Une Blessure critique telle que le journal la dit : sa Localisation sur la `forme` du corps touché, sa rangée
 *  désignée au Codex dans la table du tirage, et sa létalité, gelées au tirage (#4574). `rangee.id` est appendé à
 *  `critEntriesSuffered` par `applyCriticalToTarget` (escalade `onRepeat`, LDB 18 l.71). */
export interface CritiqueDuCombattant { localisation: HitLocation; forme?: BodyShape; rangee: CodexTarget; mortelle: boolean }

/** Un Coup critique tiré, avec ce que sa rangée applique au blessé. */
export interface CriticalResolved {
  /** Les effets visent un bras du blessé, que la porte tire (`OpsCtx.membreAleatoire`), distinct de la localisation du coup.
   *  CRB 038 l.160 */
  membreAleatoire?: 'bras';
  critique: CritiqueDuCombattant;
  label: string;
  /** Effet IMMÉDIAT RÉSOLU (PB ignorant BE+PA + États immédiats), appliqué par `applyOps`
   *  chez l'appelant ; leurs dés tombent à la porte (`demandesDeDes`). */
  ops: GameOp[];
  /** Le(s) Test(s) que la Blessure impose, à OUVRIR PAR LA PORTE canonique — le nœud `test` de la
   *  rangée (LDB 18 / AA 45) et ceux qu'un déclencheur de séquelle fait feu (`Trauma.critTrigger`,
   *  LDB 18 l.74), enjeu posé. Un nœud `test` EST déjà un `Flow` ; plusieurs voyagent en `sequence`, joué
   *  en séquence par l'exécuteur. L'appelant (`noyau`) l'ouvre (`routeTriggeredTest`), le moteur ne le
   *  roule jamais — patron `MiscastResult.testFlow` (`miscast.ts`). */
  testFlow?: Flow;
  /** Traumatismes posés (LDB 18), à la localisation du critique ; leur `uid` leur vient du porteur (`avecSequelles`). */
  traumas: SequelleNeuve[];
  /** L'amputation que la rangée remet à la fin de la rencontre. LDB 18 l.171 ; CRB 038 l.188 */
  amputationsDues?: Combatant['amputationsDues'];
  /** Jet effectif au dé du tableau (après modificateur de sévérité). */
  roll: number;
  /** Dé du tableau lancé (`critiqueDie`), avant modificateur de sévérité : « le lancer du tableau des Critiques », LDB 10 l.769 ;
   *  #1595 c.6227274650 Q3. Absent d'une rangée désignée sans dé. CRB 021 l.191 ; AA 83 l.87 */
  naturel?: number;
}

/** Catégorie Codex EXACTE d'un Coup Critique, par table + jeu : celle de la niche `[id].entries` de son
 *  document (`critiqueDoc`, `categorieDeLaNiche`). Un document que le Codex n'expose pas est une anomalie levée
 *  (`garanti`), jamais un nom inventé ni un repli. */
export function critEntryCodexCategory(table: CritTableKey, jeu: JeuDeCritique, cat: Catalogue = catalogueDuProcessus()): CleCodex {
  const { id } = critiqueDoc(jeu, table, cat);
  return garanti(categorieDeLaNiche('criticals.json' satisfies typeof criticalsDef.file, suiteDesEntrees(id)), id, 'catégorie Codex des rangées de la table de Critique');
}

/** Retrouve l'entrée de Coup Critique portant cet id STABLE — un id de `critEntriesSuffered`
 *  (`Combatant`) n'a PAS de localisation attachée (compteur d'occurrence pour l'escalade `onRepeat`
 *  seulement, LDB 18 l.71) : `bras`/`jambe` regroupent les deux côtés, on ne peut donc afficher que la
 *  TABLE (« Bras »/« Jambe »), pas le côté précis (G/D). SOURCE UNIQUE de lecture d'un id de
 *  `critEntriesSuffered` — l'onglet État (rendu du journal des Blessures critiques subies) et tout
 *  futur point d'affichage passent par ici. UNE boucle sur les 8 documents : un 9ᵉ tableau y entre
 *  sans une ligne de plus. */
export function findCritEntrySuffered(
  id: string, cat: Catalogue = catalogueDuProcessus(),
): { entry: CritEntry; table: CritTableKey; jeu: JeuDeCritique } | undefined {
  for (const doc of cat['criticals.json'] ?? []) {
    const entry = doc.entries.find((e) => e.id === id);
    if (entry) return { entry, table: doc.localisation, jeu: doc.jeu };
  }
  return undefined;
}

/** LDB 18 l.17 ; #1595 c.6222318751. */
function severiteLdb(target: Combatant, overkill: number, cat: Catalogue): number {
  return overkill > 0 && overkill < bonusDe(target, 'endurance', undefined, cat) ? -20 : 0;
}

/** AA 45 l.15 ; CRB 038 l.45 */
export function aaCriticalOffset(overkill: number): number {
  return 10 * Math.max(0, overkill);
}

/** Ce qu'un JEU adresse — le reste de la résolution est au socle. */
interface RegimeCritique {
  /** Modificateur appliqué au jet NATUREL du tableau avant le lookup (le plancher 01 est au socle). */
  severite(target: Combatant, overkill: number, cat: Catalogue): number;
  /** Ce qu'emporte le passage à 0 Blessure, lu sur les tables du cœur. LDB 18 l.15 ; CRB 038 l.9 */
  aZero: 'aTerreEtDecompte' | 'critiquesSeules';
}

/**
 * CE QUE COÛTE UN JEU DE PLUS — sa valeur au schéma (`jeu`, `schemas/defs/combat/criticals.ts`) et une DÉCLARATION ici, totale
 * sur les jeux : la séquence de résolution, le lookup, la lecture des id subis et l'exposition Codex sont pilotés par la
 * DONNÉE (les documents-tables de `criticals.json`).
 */
const severiteParBlessure = (_target: Combatant, overkill: number): number => aaCriticalOffset(overkill);

/** Rattache chaque jeu de tables au calcul de sévérité de ses rangées. */
export const REGIMES_DE_CRITIQUE: Readonly<Record<JeuDeCritique, RegimeCritique>> = {
  ldb: { severite: severiteLdb, aZero: 'aTerreEtDecompte' },
  aa: { severite: severiteParBlessure, aZero: 'aTerreEtDecompte' },
  crb: { severite: severiteParBlessure, aZero: 'critiquesSeules' },
};

/** Ce que `target` ajoute au jet du tableau du `jeu` : sa part de régime, et ce que ses effets aggravent (`severiteSubie`)
 *  d'une Blessure critique d'`origine`. RM 48 l.183, l.381 ; VDM 57 l.17 */
export const severiteDuPorteur = (jeu: JeuDeCritique, target: Combatant, overkill: number, cat: Catalogue, origine?: OrigineCritique): number =>
  opsDuPorteur(target, 'severiteSubie', cat).reduce((n, o) => (o.coupCritique && !estUnCoupCritique(origine) ? n : n + o.amount), REGIMES_DE_CRITIQUE[jeu].severite(target, overkill, cat));

/** LDB 41 l.170 ; AA 41 l.5 */
export function jeuDeCritique(twice = false, cat: Catalogue = catalogueDuProcessus()): JeuDeCritique {
  const { tablesDuCoeur, regime } = regimeDesBlessures(cat);
  return twice ? tablesDuCoeur : regime;
}

/** Le jeu de tables dont la Blessure critique `crit` est tombée, lu à sa rangée. */
export const jeuDuCritique = ({ critique: { rangee } }: Pick<CriticalResolved, 'critique'>, cat: Catalogue): JeuDeCritique =>
  garanti(findCritEntrySuffered(rangee.id, cat), rangee.id, 'rangée de la Blessure critique').jeu;

/** Porteur d'une Blessure critique : le régime qui compte les Critiques d'un coup. */
export type Porteur = 'personnage' | 'immunise' | 'structure' | 'coque' | 'inerte';
/** Ce qui ouvre une Blessure critique : le Coup Critique (LDB 13 l.183, LDB 14 l.3 ; en `aa`, le passage à 0
 *  d'un Personnage, AA 45 l.13, l.15, l.17 ; #1595 c.6226467544), le dépassement des Blessures (LDB 13 l.161,
 *  LDB 18 l.23 ; EDOC 047 l.25), un coup sur une coque à 0 (AA 77 l.22 ; MDG 70 l.5), ou une règle qui l'impose
 *  (op `blessureCritique`, CRB 037 l.45). */
export type OrigineCritique = 'coup-critique' | 'depassement' | 'a-zero' | 'imposee';
/** Cause d'un Coup Critique : double (LDB 13 l.183), Empaleuse (LDB 62 l.246), palier d'une manœuvre déclarée
 *  (AA 85 l.15), Incantation critique (LDB 46 l.28, l.30). */
export type CauseCoupCritique = 'double' | 'empaleuse' | 'palier' | 'incantation-critique';
/** Un Critique qu'un coup inflige : son origine et le dépassement de ses Blessures. */
export interface CritiqueDuCoup { origine: OrigineCritique; overkill: number }
/** Ce que `critiquesDuCoup` compte d'un coup. `current` = Blessures AVANT le coup ; `touche` : vrai pour un coup (AA 45 l.15 ;
 *  AA 77 l.22 ; MDG 70 l.5), faux pour une perte de Blessures hors d'un coup (LDB 18 l.17) ; `relance` = verdict de `relanceLaLocalisation` à la naissance du coup (LDB 18 l.53, l.55 ;
 *  AA 45 l.5, l.11) ; `blessures` = Blessures du coup à sa Localisation (LDB 13 l.159). */
export interface CoupACompter {
  coupCritique: CauseCoupCritique | null;
  prise: boolean;
  current: number;
  touche: boolean;
  relance: boolean;
  blessures: number;
  /** La perte qui mène à 0 Blessure ouvre le Critique (`atteintZero`), et non la seule perte au-delà. CRB 042 l.41 */
  critiqueAZero?: boolean;
}
declare const marqueDuCompte: unique symbol;
/** `relance` : LDB 17 l.68 ; LDB 18 l.53 ; AA 45 l.11. `blessures` : LDB 13 l.159. Marque anti-littéral :
 *  seul `critiquesDuCoup` la pose, le spread la conserve (#2694). */
export interface CompteDesCritiques {
  critiques: readonly CritiqueDuCoup[];
  mortSubite: boolean;
  /** Un Coup Critique que la Mort subite de son porteur écarte. LDB 18 l.44 */
  critiqueEcarte?: true;
  relance: boolean;
  readonly blessures: number;
  readonly [marqueDuCompte]: true;
}

/** Ce Critique est-il un Coup Critique ? SOURCE UNIQUE des lecteurs d'un Critique déjà compté (Bâclée,
 *  `onCrit` filtré, titre). Partielle et Points faibles se lisent AVANT le compte : au jet
 *  (`applyHit`, `AttackResult.critical`) et à la Localisation relancée (`woundsAtCritLocation`), qui
 *  n'existe que par `CompteDesCritiques.relance`. Relance ⇒ Coup Critique ; pas la réciproque (#1595 c.6226467544,
 *  branche 2). LDB 13 l.183 ; LDB 14 l.3 ; LDB 18 l.23 ; AA 45 l.13, l.17 ; #1595 c.6226467544. */
export function estUnCoupCritique(origine: OrigineCritique | null | undefined): boolean {
  return origine === 'coup-critique';
}

/** Ce qu'un PORTEUR adresse au compte — table jumelle de `REGIMES_DE_CRITIQUE`. */
interface RegimeDePorteur {
  /** AA 77 l.22 ; MDG 70 l.5 ; MSRC 29 l.31. */
  aZeroToutCoup: boolean;
  /** AA 77 l.22 ; #1595 c.6221792068 Q5. */
  coupCritiqueCompte(lost: number, current: number): boolean;
  /** LDB 13 l.161 ; AA 45 l.15 ; EDOC 047 l.25, LDB 14 l.3. */
  depassement: boolean;
  /** LDB 14 l.3, LDB 13 l.161, #1595 c.6220635824 ; AA 45 l.21 ; #1595 c.6221792068 Q1. */
  plafond(jeu: JeuDeCritique): 0 | 1 | 2;
  /** LDB 18 l.53 : d100 nu du Coup Critique (`ldb`, Personnage). */
  coupCritiqueNu(jeu: JeuDeCritique): boolean;
  /** AA 45 l.11 ; LDB 18 l.53 ; LDB 13 l.133 ; AA 77 l.13 ; MDG 68 l.7 ; EDOC 047 l.25. */
  relance: boolean;
  /** AA 45 l.5, l.13, l.15, l.17 ; LDB 18 l.23 ; #1595 c.6226467544, c.6227274650 Q4. */
  passageAZeroEstCoupCritique(jeu: JeuDeCritique): boolean;
  /** LDB 63 l.30 : la victime choisit (fenêtre Dévier/Subir). */
  fenetre: boolean;
  /** Ce que les Blessures d'une attaque règlent de ses Critiques (`tables-de-coque.json`). EW 19 l.124 */
  surBlessures?: { seuil?: number; minimum?: number };
  /** Le coup se clôt sur les PB du porteur : Premier sang, 0 PB (LDB 18 l.15), liens levés ; AA 77 l.35. */
  clore: boolean;
}

const toujours = (): boolean => true;
const jamais = (): boolean => false;

/** Le régime des Critiques de chaque sorte de porteur. */
export const REGIMES_DE_PORTEUR: Record<Porteur, RegimeDePorteur> = {
  personnage: { aZeroToutCoup: false, coupCritiqueCompte: toujours, depassement: true, plafond: (jeu) => (jeu === 'aa' ? 1 : 2), coupCritiqueNu: (jeu) => jeu !== 'aa', relance: true, passageAZeroEstCoupCritique: (jeu) => jeu === 'aa', fenetre: true, clore: true },
  structure: { aZeroToutCoup: true, coupCritiqueCompte: (lost, current) => lost >= current * 0.25, depassement: false, plafond: () => 1, coupCritiqueNu: jamais, relance: false, passageAZeroEstCoupCritique: jamais, fenetre: false, clore: false },
  immunise: { aZeroToutCoup: false, coupCritiqueCompte: toujours, depassement: true, plafond: () => 1, coupCritiqueNu: jamais, relance: false, passageAZeroEstCoupCritique: jamais, fenetre: false, clore: true },
  coque: { aZeroToutCoup: false, coupCritiqueCompte: toujours, depassement: true, plafond: () => 1, coupCritiqueNu: jamais, relance: false, passageAZeroEstCoupCritique: jamais, fenetre: false, clore: true },
  inerte: { aZeroToutCoup: false, coupCritiqueCompte: jamais, depassement: false, plafond: () => 0, coupCritiqueNu: jamais, relance: false, passageAZeroEstCoupCritique: jamais, fenetre: false, clore: true },
};

const EST_UN_PERSONNAGE: ReadonlySet<BodyShape> = new Set(FORMES_DE_PERSONNAGE);

/** Porteur d'un combattant — SEUL classifieur du régime de Critique, TOTAL : une forme sans ligne lève. */
export function porteurDeCritique(
  c: Pick<Combatant, 'bodyShape' | 'creatureId' | 'inert' | 'label' | 'traits'>, cat: Catalogue = catalogueDuProcessus(),
): Porteur {
  if (isStructure(c)) return 'structure';
  if (isVehicle(c)) return 'coque';
  if (isInanimate(c) || isEngin(c)) return 'inerte';
  const forme = c.bodyShape ?? 'humanoide';
  if (EST_UN_PERSONNAGE.has(forme)) return immuniseAuxCritiques(c, cat) ? 'immunise' : 'personnage';
  throw new Error(`porteurDeCritique : « ${c.label} » (forme « ${forme} ») n'a pas de ligne dans REGIMES_DE_PORTEUR.`);
}

/** Le régime d'un porteur, celui d'une coque sous la règle de sa table. MDG 70 l.5 ; MSRC 29 l.31 ; EDOC 047 l.25 */
export function regimeDePorteur(
  c: Pick<Combatant, 'bodyShape' | 'creatureId' | 'inert' | 'label' | 'traits'> & CoqueEnVoie, cat: Catalogue = catalogueDuProcessus(),
): RegimeDePorteur {
  const porteur = porteurDeCritique(c, cat);
  const regime = REGIMES_DE_PORTEUR[porteur];
  const table = porteur === 'coque' ? tableDeLaCoque(c, cat) : undefined;
  if (!table) return regime;
  const { critiqueAZero, critiqueSurBlessures: surBlessures } = table;
  return { ...regime, aZeroToutCoup: critiqueAZero === 'toutCoup', depassement: critiqueAZero === 'depassement', ...(surBlessures ? { surBlessures } : {}) };
}

/** La Localisation de la Blessure critique se relance-t-elle ? SEUL prédicat, lu à la naissance du coup ;
 *  `current` = Blessures AVANT le coup. AA 45 l.5, l.11, l.31 ; LDB 18 l.53, l.55 ; LDB 18 l.44, l.46 ;
 *  AA 45 l.43, l.45 ; #1595 c.6226467544, c.6227274650 Q1, Q2, Q4. */
export function relanceLaLocalisation(
  c: Combatant, coup: Pick<CoupACompter, 'coupCritique' | 'prise' | 'current'>,
  jeu: JeuDeCritique | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  if (!coup.prise || usesSuddenDeath(c, cat)) return false;
  const R = regimeDePorteur(c, cat);
  // CRB 070 l.15+31
  if (coup.coupCritique === 'incantation-critique' && (jeu ?? jeuDeCritique(false, cat)) === 'crb') return false;
  return R.relance && (coup.coupCritique !== null || (R.passageAZeroEstCoupCritique(jeu ?? jeuDeCritique(false, cat)) && coup.current <= 0));
}

/** Le coup est-il « supérieur au total » (LDB 13 l.161) ou fait-il « tomber à 0 » (AA 45 l.15) ? Une perte hors d'un coup
 *  (`touche` faux) dépasse toujours le total. LDB 18 l.17 */
function depasse(jeu: JeuDeCritique, touche: boolean, lost: number, current: number): boolean {
  return jeu === 'aa' && touche ? lost >= current : lost > current;
}

/** La perte mène-t-elle à 0 Blessure ? CRB 038 l.96-98 ; CRB 042 l.41 */
const atteintZero = (lost: number, current: number): boolean => lost > 0 && lost >= current;

/** Le compte, marqué : seul constructeur de `CompteDesCritiques`. */
function compteNe(critiques: readonly CritiqueDuCoup[], mortSubite: boolean, relance: boolean, blessures: number): CompteDesCritiques {
  // eslint-disable-next-line murs/marques -- #5509 : l'unique cast de la marque de compte — `compteNe` en est le seul constructeur.
  return { critiques, mortSubite, relance, blessures } as CompteDesCritiques;
}

/**
 * Les Blessures critiques d'UN coup, dans leur ordre d'application — SOURCE UNIQUE du compte, pour l'arme
 * et la magie. `coup.relance` est le verdict de `relanceLaLocalisation`, jamais recalculé ici.
 * Prise : ADE II 29 l.187, l.191 ; MDG 68 l.41, l.49 ; LDB 85 l.98, l.278 ; LDB 47 l.356.
 * Coque à `surBlessures` : une attaque seule ouvre, au `seuil` ou au Critique d'au moins `minimum` Blessures ; plus rien une fois
 * son État à 0 Blessure tenu. EW 19 l.122-124.
 * Mort subite : LDB 18 l.44, l.46 ; AA 45 l.43, l.45 ; CRB 038 l.96-98 ; #1595 c.6219992594.
 */
export function critiquesDuCoup(
  c: Combatant, coup: CoupACompter, jeuForce: JeuDeCritique | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CompteDesCritiques {
  const { current, blessures: lost } = coup;
  if (!coup.prise) return compteNe([], false, false, lost);
  const R = regimeDePorteur(c, cat);
  const jeu = jeuForce ?? jeuDeCritique(false, cat);
  if (usesSuddenDeath(c, cat)) {
    const seuilAtteint = jeu === 'crb' ? atteintZero(lost, current) : depasse(jeu, coup.touche, lost, current);
    const compte = compteNe([], R.depassement && jeu !== 'aa' && seuilAtteint, false, lost);
    return coup.coupCritique === null ? compte : { ...compte, critiqueEcarte: true };
  }
  const { surBlessures } = R;
  if (surBlessures && (!coup.touche || etatAZeroTenu(c, cat))) return compteNe([], false, false, lost);
  const overkill = Math.max(0, lost - current);
  const critiques: CritiqueDuCoup[] = [];
  const cc = coup.coupCritique !== null && R.coupCritiqueCompte(lost, current);
  if (cc) critiques.push({ origine: 'coup-critique', overkill: R.coupCritiqueNu(jeu) ? 0 : overkill });
  else if (coup.touche && R.aZeroToutCoup && current <= 0) critiques.push({ origine: 'a-zero', overkill });
  if (R.depassement && (coup.critiqueAZero ? atteintZero(lost, current) : depasse(jeu, coup.touche, lost, current))) critiques.push({ origine: coup.touche && R.passageAZeroEstCoupCritique(jeu) ? 'coup-critique' : 'depassement', overkill });
  if (lost < (surBlessures?.minimum ?? 0)) critiques.length = 0;
  if (surBlessures?.seuil !== undefined && lost >= surBlessures.seuil) critiques.push({ origine: 'imposee', overkill });
  // CRB 038 l.45+51+53 ; #6164 c.7652331641
  if (jeu === 'crb' && R.plafond(jeu) === 2) critiques.reverse();
  return compteNe(critiques.slice(0, R.plafond(jeu)), false, coup.relance, lost);
}

/** AA 46 l.38, l.63, l.88, l.113. */
const rangeesOuvertes = memoParIdentite((cat: Catalogue) =>
  new Map((cat['criticals.json'] ?? []).map((doc: CritDoc) => [doc, tableOuverte(doc.entries)])));

/** Les rangées de la table de Critiques `key` du jeu `jeu`, avec leurs bornes de dé. */
export function critTableRows(
  jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue = catalogueDuProcessus(),
): (CritEntry & { min: number; max: number })[] {
  return rangeesOuvertes(cat).get(critiqueDoc(jeu, key, cat))!;
}

/** Les Blessures que fait perdre la rangée du dé `roll` à `location` ; une rangée mortelle, le plus haut nombre de sa table. VDM 67 l.19 */
export function blessuresDeLaRangee(jeu: JeuDeCritique, location: HitLocation, roll: number, cat: Catalogue): number {
  const rangees = critTableRows(jeu, critTableKeyFor(location), cat);
  const perte = (e: CritEntry): number => (e.ops ?? []).reduce((n, o) => (o.op === 'wounds' && typeof o.amount === 'number' ? n + o.amount : n), 0);
  const entry = findTableEntry(rangees, Math.max(1, roll));
  return entry.lethal ? Math.max(...rangees.map(perte)) : perte(entry);
}

/**
 * Une Blessure critique est-elle TRIVIALE (« T », AA 46 l.13) — non comptée pour la mort par
 * accumulation ? DÉRIVÉE, jamais authorée : une rangée non létale qui ne fait perdre AUCUNE Blessure.
 * Lue par la couche combat pour ne pas incrémenter `criticalWounds`. PUR.
 */
export function critiqueTriviale(jeu: JeuDeCritique, location: HitLocation, roll: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (jeu !== 'aa') return false;
  const entry = findTableEntry(critTableRows(jeu, critTableKeyFor(location), cat), Math.max(1, roll));
  return !entry.lethal && !(entry.ops ?? []).some((o) => o.op === 'wounds');
}

/** LDB 18 l.34 ; AA 46 l.7. */
export function aaDeathByCriticalCount(inconscient: boolean, wounds: number, criticalWounds: number, be: number): boolean {
  return inconscient && wounds <= 0 && criticalWounds > be;
}

/** D'où vient la rangée d'une Blessure critique : son dé tombé, le mode de touche ou la règle qui la nomme. */
export type TirageDuCritique = {
  /**
   * Le dé de sévérité tombé (dé de l'étape à table, dé posé, test) : c'est le dé NATUREL — le
   * modificateur de sévérité du jeu reste appliqué ICI. Un dé de sévérité tiré deux fois
   * arrive ici déjà gardé, par la porte de garde (`etapesATable.gardeDeDeuxJets`). LDB 41 l.170 ; AA 86 l.57 ; CRB 086 l.304
   */
  forcedRoll: number; modeDeTouche?: undefined; entree?: undefined;
} | {
  /** Le mode de touche dont la rangée s'applique sans dé (`CritEntry.modeDeTouche`). CRB 021 l.191 */
  modeDeTouche: ModeDeTouche; forcedRoll?: undefined; entree?: undefined;
} | {
  /** La rangée que la règle nomme, appliquée sans dé. AA 83 l.87 */
  entree: string; forcedRoll?: undefined; modeDeTouche?: undefined;
};

/** Ce que l'appelant peut moduler sur un Coup Critique — tout est optionnel, le socle a ses défauts. */
export interface ModulationDuCritique {
  /** PB perdus au-delà des PB courants : LDB 18 l.17 ; AA 45 l.15. */
  overkill?: number;
  /** Ce que la règle qui impose la Blessure ajoute au jet du tableau. AA 85 l.58 */
  severite?: number;
  /** D'où naît la Blessure critique, que lit `severiteSubie`. VDM 57 l.17 */
  origine?: OrigineCritique;
}

/** La rangée que le mode de touche `mode` désigne dans la table `table`. CRB 021 l.191 */
const rangeeDuMode = (jeu: JeuDeCritique, table: CritTableKey, mode: ModeDeTouche, cat: Catalogue) =>
  garanti(critTableRows(jeu, table, cat).find((r) => r.modeDeTouche === mode), `${jeu}/${table}`, `rangée du mode de touche ${mode}`);

/** Les États que pose au Corps la rangée que désigne `mode`, d'office ou par son Test. CRB 038 l.157 ; LDB 18 l.136 */
export function etatsDuModeDeTouche(mode: ModeDeTouche, cat: Catalogue): string[] {
  const { ops, test } = rangeeDuMode(jeuDeCritique(false, cat), critTableKeyFor('corps'), mode, cat);
  const poses: GameOp[] = [...(ops ?? [])];
  if (test) walkFlow(test, (n) => { if (n.kind === 'effet') poses.push(...n.effet.ops); });
  return poses.flatMap((o) => (o.op === 'condition' ? [o.id.id] : []));
}

/**
 * Résout une Blessure critique sur `target` à la `location`, dans le `jeu` donné. Le nœud `test` de
 * l'entrée n'est PAS joué ici : il ressort en `testFlow`, enjeu posé, et l'appelant (`noyau`) l'ouvre
 * par la porte canonique (`user-doctrine-forme-canonique-unique-jets`).
 * La Localisation n'est JAMAIS re-tirée ici (LDB 18 l.53 / AA 45 l.11) — l'appelant la fournit.
 */
export function resolveCritique(
  jeu: JeuDeCritique,
  target: Combatant,
  location: HitLocation,
  { overkill = 0, severite = 0, origine, forcedRoll, modeDeTouche, entree }: TirageDuCritique & ModulationDuCritique,
  cat: Catalogue = catalogueDuProcessus(),
): CriticalResolved {
  const be = bonusDe(target, 'endurance', undefined, cat);
  const table = critTableKeyFor(location);
  const rangees = critTableRows(jeu, table, cat);
  const nommee = modeDeTouche ? rangeeDuMode(jeu, table, modeDeTouche, cat) : entree !== undefined ? garanti(rangees.find((r) => r.id === entree), entree, 'rangée nommée du tableau des Critiques') : undefined;
  const roll = nommee ? nommee.min : Math.max(1, (forcedRoll ?? 0) + severiteDuPorteur(jeu, target, overkill, cat, origine) + severite);
  const entry = structuredClone(nommee || findTableEntry(rangees, roll)); // LDB 76 l.21 ; #2097
  const membreAleatoire = entry.membreAleatoire && brasPresents(target, cat).length ? entry.membreAleatoire : undefined;
  // Sans membre possible, la colonne des PB reste due. CRB 038 l.72+160
  const ops: GameOp[] = (entry.ops ?? []).filter((o) => !entry.membreAleatoire || membreAleatoire || o.op === 'wounds');
  const designee: CodexTarget = { category: critEntryCodexCategory(table, jeu, cat), id: entry.id };
  const enjeu = enjeuDeRangee(designee, cat);
  const rangee = noeudDeRangee(entry, enjeu);
  const tests: Flow[] = rangee ? [rangee] : [];
  // Occurrence-count PAR ID D'ENTRÉE (LDB 18 l.71 : « Si vous tombez une seconde fois sur cette blessure… » ;
  // AA 46 l.29) : la MÊME entrée déjà subie → effet ALTERNATIF `escalation.onRepeat` (séquelles REMPLACÉES,
  // ops immédiates AJOUTÉES). L'effet IMMÉDIAT de base reste appliqué (le coup blesse toujours).
  const repeated = (target.critEntriesSuffered ?? []).includes(entry.id);
  const escalation: CritEscalation | undefined = entry.escalation;
  const repeat = repeated ? escalation?.onRepeat : undefined;
  if (repeat?.ops) ops.push(...repeat.ops.map((o) => ({ ...o })));
  const traumaRefs = repeat?.traumas ?? entry.traumas ?? [];
  const traumas = traumaRefs.map((id) => traumaAvecConvalescence(id, be, location, cat, jeu === 'crb'));
  let amputationsDues: Combatant['amputationsDues'];
  // LDB 18 l.124/171/180/235 ; AA 46 l.61/101/110.
  if (!entry.lethal && entry.amputation) {
    const { flow, timing } = entry.amputation;
    const amputation = situerAmputation(flow, enjeu, location);
    if (timing === 'postEncounter') amputationsDues = [{ label: entry.label, location, flow: amputation }];
    else tests.push(amputation);
  }
  // Escalade GATÉE par les soins (« Main ouverte » : doigt/Round ; « Pied écrasé » : perte du pied sans
  // Chirurgie sous 1d10 jours ; « Épaule luxée »/« Genou démis » : membre désactivé jusqu'au Test étendu de
  // Guérison) — placée en DERNIER (ne décale que les critiques à escalade).
  stampCriticalEscalation(traumas, escalation, location, target, target.traumas ?? [], enjeu, cat);
  // Déclencheurs armés par un critique ANTÉRIEUR (« Commotion cérébrale » : autre critique tête pendant
  // Exténué, LDB 18 l.74) — lus sur `target.traumas` (jamais la séquelle stampée à l'instant : elle n'est pas
  // encore sur la cible), et kind-agnostiques (un critique LDB peut avoir armé ce qu'un critique AA fait
  // feu). Leurs nœuds rejoignent le `testFlow` : même porte, même fenêtre, dans le geste du critique.
  tests.push(...fireCritTriggers(target, location));
  return {
    critique: { localisation: location, ...(target.bodyShape ? { forme: target.bodyShape } : {}), rangee: designee, mortelle: !!entry.lethal },
    label: entry.label,
    ...(membreAleatoire ? { membreAleatoire } : {}),
    ops,
    ...(tests.length ? { testFlow: tests.length === 1 ? tests[0] : { kind: 'sequence' as const, etapes: tests } } : {}),
    traumas,
    ...(amputationsDues ? { amputationsDues } : {}),
    roll,
    ...(forcedRoll === undefined ? {} : { naturel: forcedRoll }),
  };
}

export { critTableKeyFor };

/** Les ops d'une Blessure critique illusoire, sous le Sort de `rounds` Rounds qui la donne : elles ne durent pas plus que lui.
 *  Ses États et ses membres perdus sont portés par l'effet du Sort et ne laissent pas de suite ; rien n'y blesse ni n'y rend
 *  malade, et sans Hémorragique (`sauf`) aucune main n'est ensanglantée. RM 48 l.403-405 ; AA 46 l.49 */
export function opsIllusoires(ops: readonly GameOp[], sauf: readonly { id: string }[], rounds: number | undefined): GameOp[] {
  return ops.flatMap((o): GameOp[] => {
    if (o.op === 'wounds' || o.op === 'contractDisease' || o.op === 'handGate') return [];
    if (o.op === 'condition') {
      if (sauf.some((e) => e.id === o.id.id)) return [];
      const { id, value, valueParDR, durationRounds } = o;
      return [{ op: 'condition', id, ...(value === undefined ? {} : { value }), ...(valueParDR ? { valueParDR } : {}), ...dureeDuSort(durationRounds, rounds), carried: true, sansSuite: true }];
    }
    if (o.op === 'amputer') return [{ ...o, passagere: true }];
    if (!('durationRounds' in o || 'durationHours' in o || 'durationMinutes' in o || 'durationDays' in o || 'durationWeeks' in o)) return [o];
    const bornee: { [cle: string]: unknown; op: GameOp['op'] } = { ...o, ...dureeDuSort('durationRounds' in o ? o.durationRounds : undefined, rounds) };
    for (const horloge of ['durationHours', 'durationMinutes', 'durationDays', 'durationWeeks']) delete bornee[horloge];
    if (!('durationRounds' in o)) delete bornee.durationRounds;
    return [bornee as GameOp];
  });
}

/** Les Rounds `propres` d'une op, au plus ceux du Sort ; sans les siens, elle prend ceux de son contexte. RM 48 l.405 */
const dureeDuSort = (propres: Formula | undefined, rounds: number | undefined): { durationRounds?: Formula } =>
  propres === undefined ? {} : rounds === undefined ? { durationRounds: propres } : { durationRounds: auPlus(propres, rounds) };
