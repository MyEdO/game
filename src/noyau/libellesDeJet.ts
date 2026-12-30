/** Les LIBELLÉS d'un jet et de ses étapes : cible effective, intitulé, sujet, précision, manche. */
import { nomDe } from '../engine/nom';
import type { Get } from './flowTypes';
import type { Combatant, Difficulty } from '../engine/types';
import type { OpposedFreeze } from './pendings/gels';
import type { PlayerText } from '../i18n/playerText';
import { campDuJet, type EntreeDuJournal } from '../engine/journal';
import { type VainqueurOppose } from '../engine/testOppose';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { clampTarget, cibleDuTest, type CeQueTeste, type CibleMesuree } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDuTesteur } from '../engine/conditions';
import { PSY, sansPeurLabel } from '../engine/psychology';
import type { RollRequest } from './jetMonte';

/** Cible EFFECTIVE MESURÉE d'un Test skill/characteristic (écrêtage RÉELLEMENT subi, modificateurs de DR) — même arithmétique que
 *  `rollTest`, par la primitive PARTAGÉE `clampTarget` (`engine/tests.ts`, plus de `clamp` recopié
 *  ici). L'écrêtage est RENDU, pas jeté : une base SOUTENUE peut franchir le plafond, et l'écart
 *  doit se NOMMER sur la ligne (« plafond 99 ») au lieu d'être avoué « autres » (#1117).
 *  `baseOverride` couvre une valeur que l'appelant a DÉJÀ résolue sans acteur à qui la demander (valeur
 *  de table d'un adversaire abstrait, `tavernFlow.combinedSecondRead`) : un acteur désigné calcule
 *  TOUJOURS `testValue` ICI. */
export function effectiveTarget(actor: Combatant | undefined, test: RollRequest['test'], difficulty: Difficulty, baseOverride: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Omit<CibleMesuree, 'forcee' | 'drDAvantage'> {
  const policy = getTestPolicy(cat);
  return clampTarget(actor ? cibleDuTesteur(actor, test, difficulty, cat, { valeur: baseOverride }) : cibleDuTest(baseOverride ?? 0, difficulty, 0, policy), policy, cat);
}

/**
 * LE LIBELLÉ DU CÔTÉ ATTAQUANT d'un Test opposé à jet FIGÉ (`meta.opposed`) — SOURCE UNIQUE des trois
 * surfaces qui le nomment : la rangée témoin et l'en-tête A→B de la fenêtre, et la
 * ligne de JOURNAL (jet inline de combat, manche de séquence). Un ordre, une vérité :
 *  1. le libellé AUTHORÉ, quand la donnée en porte un qu'aucune structure n'exprime (« Force/
 *     Athlétisme », une alternative — `FlowTest.opposed.attackerLabel` ; le nom d'une manœuvre) ;
 *  2. sinon la STRUCTURE figée du Test (`opposed.test`), passée au catalogue (`testSkillLabel`).
 * Dériver d'abord écraserait l'authoré à chaque fois : un `FlowTest.opposed` nomme TOUJOURS sa
 * Caractéristique (`attacker` est requis).
 */
export function opposedAttackerLabel(opp: { test?: RollRequest['test'] | CeQueTeste; attackerLabel?: string } | undefined, cat: Catalogue = catalogueDuProcessus()): PlayerText | undefined {
  return opp?.attackerLabel != null ? dataLabel(opp.attackerLabel) : opp?.test && !('puissance' in opp.test) ? testSkillLabel(opp.test, cat) : undefined;
}

type EntreeDOpposition = Extract<EntreeDuJournal, { sorte: 'opposition' }>;

/** L'entrée d'un Test OPPOSÉ à jet FIGÉ, que l'hôte rédige : l'attaquant figé, nommé comme la fenêtre le nomme
 *  (`opposedAttackerLabel`), contre le jet du `defenseur`, son DR accordé compris (`bonusSL`). LDB 12 l.160 ; LDB 62 l.278 */
export function entreeDOppositionFigee(
  opp: Pick<OpposedFreeze, 'aT' | 'attackerName' | 'test' | 'attackerLabel' | 'bonusSL' | 'auMJ'>,
  defenseur: Omit<EntreeDOpposition['defenseur'], 'drAccorde'>, vainqueur: VainqueurOppose, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal {
  return {
    sorte: 'opposition',
    attaquant: campDuJet(opp.attackerName, { libelle: garanti(opposedAttackerLabel(opp, cat), opp.attackerName, 'libellé du jet figé') }, opp.aT),
    defenseur: { ...defenseur, ...(opp.bonusSL ? { drAccorde: opp.bonusSL } : {}) },
    vainqueur, ...(opp.auMJ ? { auMJ: opp.auMJ } : {}),
  };
}

/** Cible Codex du NOM d'un jet (la Compétence ou la Caractéristique lancée) — identité STABLE, jamais un
 *  libellé de recherche. */
export interface RollLabelRef {
  category: string;
  id: string;
  label: string;
}

/** COMPOSE l'affichage détaillé d'une étape mono depuis les ids déclarés — SOURCE UNIQUE (mandat
 *  coordinateur) : plus un call-site n'assemble `${actor.name} — ${action} (${skill})` à la main.
 *  `action` = `req.actionLabel` (nom seul) ; le détail (compétence/carac) est omis si le Test ne porte
 *  ni compétence ni caractéristique. Position : `step.label` (sous-titre d'étape) — JAMAIS le titre de
 *  cascade (`rollTitle`, plus court, pas de duplication).
 *  La DIFFICULTÉ n'est PAS ici (#1072) : elle vit sur la LIGNE du jet (`CascadeStep.difficulty` →
 *  `RollLine`). L'écrire aussi dans ce sous-titre serait le double rendu de classe #352.
 *
 *  MINTEUR (c) de `PlayerText` (#1318 V8a₀) — la FABRIQUE DE FORME du seam : elle est déjà l'unique
 *  composeur de ce sous-titre, elle en devient donc l'unique origine typée. */
export function composeRollLabel(actor: Combatant | undefined, action: string, test: RollRequest['test'], cat: Catalogue = catalogueDuProcessus()): PlayerText {
  const detail = testSkillLabel(test, cat);
  // eslint-disable-next-line murs/marques -- #1318 : minteur de `PlayerText` — composer le libellé de jet est le corps de `composeRollLabel`.
  return `${actor ? `${nomDe(actor)} — ` : ''}${action}${detail ? ` (${detail})` : ''}` as PlayerText;
}

/*
 * FABRIQUES DE FORME du libellé d'étape (#1318 V8a₁) — minteur (c), la famille de `composeRollLabel`.
 * Chacune rend un GABARIT du catalogue (`step.*`, `i18n/messages/fr/`) : une étape N+1 d'une forme
 * déjà connue est UN appel, ZÉRO clé neuve. Les parties variables sont elles-mêmes des `PlayerText` —
 * un littéral FR ne s'y glisse pas, et une 2ᵉ langue réordonne le gabarit sans toucher aux call-sites.
 */

/** « {sujet} — {detail} » : le sujet d'une étape et la précision qui le qualifie. */
export function stepDetail(sujet: PlayerText, detail: PlayerText): PlayerText {
  return t('step.sujetDetail', { sujet, detail });
}

/** « {sujet} ({precision}) » : le sujet d'une étape et sa parenthèse (localisation, source, variante). */
export function stepPrecision(sujet: PlayerText, precision: PlayerText): PlayerText {
  return t('step.sujetPrecision', { sujet, precision });
}

/** « Manche {n} — {quoi} » : une étape d'un sous-système à manches numérotées (poursuite, jeu). */
export function stepManche(n: number | string, quoi: PlayerText): PlayerText {
  return t('step.manche', { n, quoi });
}

/** « {n}/{m} » : un RANG dans un total (phase courante, lancer d'une volée). Purement numérique — le
 *  gabarit ne porte AUCUN mot, il porte le séparateur, qui est ce qu'une 2ᵉ langue déplace. C'est la
 *  raison d'être d'une fabrique ici plutôt que d'un gabarit au flux : sans elle, chaque site qui
 *  compte « n sur m » écrirait sa propre barre oblique hors du catalogue. */
export function stepFraction(n: number | string, m: number | string): PlayerText {
  return t('step.fraction', { n, m });
}

/** « Prolonger {quoi} [?] » : reconduire un effet en cours — la variante interrogative est la DÉCISION,
 *  l'affirmative le Test qui la suit. */
export function stepProlonger(quoi: PlayerText, question = false): PlayerText {
  return t(question ? 'step.prolongerQ' : 'step.prolonger', { quoi });
}

/** « Terreur/Peur {indice} » : l'entrée de psychologie affrontée, nommée par son type et son Indice. */
export function stepPsych(kind: string, indice: number | string): PlayerText {
  return t('step.psychIndice', { kind: t(kind === PSY.terreur ? 'step.terreur' : 'step.peur'), indice });
}

/** « {compétence} · Sans Peur » : la RANGÉE dont le Test est allégé par Sans Peur (Ennemi). LDB 10 l.1047 */
export function stepSansPeur(skill: PlayerText, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  return t('step.sansPeur', { skill, talent: sansPeurLabel(cat) });
}

/**
 * TITRE d'un jet — SOURCE UNIQUE (#295 Lot 0, Décision 1a ; réduit au fix de classe #352). C'est
 * `req.actionLabel` SEUL — jamais recomposé avec acteur/compétence/difficulté : ce détail vit DÉJÀ
 * dans `step.label` (`buildMonoStep`, via `composeRollLabel`), rendu en SOUS-TITRE par la fenêtre.
 * Un titre composé comme `step.label` produirait un DOUBLE RENDU exact (#352 — bug rapporté : la même
 * ligne « Héros — Action (Compétence Difficulté) » deux fois dans la modale).
 */
export function rollTitle(get: Get, req: RollRequest): string {
  void get;
  return req.actionLabel;
}
