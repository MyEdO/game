/**
 * NIVEAU D'INCANTATION EFFECTIF — primitive UNIQUE (`VDM 12 l.21`, LDB 46).
 *
 * Le NI est une donnée du Sort (`SpellData.cn` — un Rituel EST un Sort, `VDM 12 l.5`/`l.21`,
 * distingué par sa seule rubrique d'anatomie `VDM 12 l.19-35`) que plusieurs
 * porteurs MODIFIENT : un bâton enchanté (`VDM 73 l.11`), un support de lecture (LDB 47 l.21,
 * `VDM 76 l.23`), un breuvage (`VDM 75` folio 162), un lieu (`VDM 91 l.56`, VDM 93 l.27, VDM 89 l.29), une
 * Activité (`VDM 13 l.13`). Aucun de ces porteurs n'est nommé ici : chacun apporte une liste de
 * `CastingNumberMod` en DONNÉE, et un 8ᵉ porteur ne coûte pas une ligne de moteur.
 *
 * Vocabulaire calqué sur celui de la magie environnementale (`arcane-phenomena.ts`,
 * `PhenomenonScope`) : mêmes clés de portée, même sémantique de OU entre les clauses de Domaine.
 *
 * SITE DE LECTURE : `engine/magic.ts` (`castingNumberOf`), consommé par `evaluateCasting`
 * (comparaison `DR ≥ NI`) et son miroir déterministe `castLandProbability`.
 */

import type { SourceRef } from '../data/schemas/grammaire/valeurs/source';

/** Sens d'arrondi d'une division — le RAW le CHIFFRE à chaque fois, et il DIVERGE d'un porteur à
 *  l'autre (`VDM 75` folio 162 : au supérieur ; `VDM 91 l.56` et VDM 93 l.27 : à l'inférieur). */
export type CastingNumberRounding = 'inferieur' | 'superieur';

/** Un Rituel est un Sort (`VDM 12 l.5`) ; plusieurs modificateurs ne visent pourtant QUE l'un des
 *  deux (`VDM 76 l.22-23` : ×2 un Sort, ×4 un Rituel ; `VDM 93 l.27` : les Rituels seulement).
 *  D'où cet axe — un TAG de l'entrée de sort, jamais une mécanique de résolution distincte. */
export type CastingNumberKind = 'sort' | 'rituel';

/**
 * À QUOI s'applique le modificateur. Les clauses de DOMAINE (`domains`, `domainsExcept`,
 * `chaosMagic`, `commun`, `spellIds`) se combinent en OU — comme `PhenomenonScope`. `kinds` est une
 * RESTRICTION préalable (ET) : « le NI des Rituels qui utilisent *Ghyran* » (`VDM 93 l.27`) ne
 * touche pas les Sorts de Vie. Portée absente = tout NI.
 */
export interface CastingNumberScope {
  /** Ids de `domains.json`. */
  domains?: string[];
  /** Ids de `domains.json` EXCLUS (le modificateur porte sur tous les autres Domaines). */
  domainsExcept?: string[];
  /** Magie du Chaos — résolue par l'appelant, qui pose `CastingNumberSubject.chaosMagic`. */
  chaosMagic?: boolean;
  /** Les Sorts d'Arcane communs à tous les Domaines (`SpellData.commun`). VDM 73 l.11 */
  commun?: true;
  /** Ids de sorts NOMMÉS par le RAW (`VDM 89 l.29`). */
  spellIds?: string[];
  /** Restreint le modificateur aux Sorts, ou aux Rituels. Absent = les deux. */
  kinds?: CastingNumberKind[];
}

/**
 * Un modificateur de NI en DONNÉE. Ordre d'application FIXE, arbitrage MAISON [entériné 2026-08-03]
 * là où aucun passage ne règle le cumul de deux porteurs : facteur (`multiply` puis `divide`),
 * puis `delta`, puis le plancher `min` du modificateur. Le NI s'arrondit une fois, à la fin (`round`) : valeur maison, #6925.
 */
export interface CastingNumberMod {
  /** NI multiplié (`VDM 76 l.23` : ×2 pour un Sort lu au grimoire, ×4 pour un Rituel). */
  multiply?: number;
  /** NI divisé (`VDM 75` folio 162 : « de moitié » = 2). Exige `round`. */
  divide?: number;
  /** Sens d'arrondi de `divide`, tel qu'imprimé. */
  round?: CastingNumberRounding;
  /** Delta appliqué APRÈS le facteur (`VDM 73 l.11` : −1 ; `VDM 89 l.29` : −2). */
  delta?: number;
  /** Plancher EXPLICITE du RAW (`VDM 73 l.11` : « jusqu'à un minimum de 0 »). */
  min?: number;
  scope?: CastingNumberScope;
  /** Valeur maison ÉDITABLE portant sa justification (AGENTS.md règle 7) — le sens d'arrondi que le
   *  RAW n'imprime pas se pose ici, jamais en silence. */
  maison?: string;
  source: SourceRef;
  /** Passage RAW VERBATIM qui porte le modificateur, quand son porteur n'adresse pas déjà le sien (règle stricte 5), absent quand l'entrée qui le porte l'a déjà. */
  desc?: string;
}

/** Le NI dont on calcule la valeur effective : sa nature, son Domaine, son id. */
export interface CastingNumberSubject {
  /** Id du Sort/Rituel (`spellIds`). */
  id?: string;
  /** Id de `domains.json` du Sort/Rituel. */
  domain?: string | null;
  kind: CastingNumberKind;
  /** Le lanceur manipule la Magie du Chaos (`chaosDomainOf`), posé par l'appelant. */
  chaosMagic?: boolean;
  /** `SpellData.commun`. */
  commun?: boolean;
}

/**
 * Plancher ABSOLU du NI. Le RAW ne le pose explicitement que pour le bâton enchanté
 * (`VDM 73 l.11`) ; ailleurs il est arithmétiquement neutre — la comparaison du Test d'Incantation
 * est `DR ≥ NI` sur une RÉUSSITE, dont le DR est déjà ≥ 0, donc un NI négatif se comporte comme 0.
 * Le poser ici n'accorde donc rien au joueur ; il empêche seulement un NI négatif d'être AFFICHÉ.
 */
export const CASTING_NUMBER_FLOOR = 0;

/** Le modificateur porte-t-il sur CE NI ? `kinds` filtre d'abord (ET), les clauses de Domaine
 *  s'unissent ensuite (OU) — portée absente = tout NI. */
export function castingNumberScopeMatches(scope: CastingNumberScope | undefined, subject: CastingNumberSubject): boolean {
  if (!scope) return true;
  if (scope.kinds && !scope.kinds.includes(subject.kind)) return false;
  const clauses = scope.domains || scope.domainsExcept || scope.chaosMagic || scope.commun || scope.spellIds;
  if (!clauses) return true;
  const domain = subject.domain ?? null;
  if (scope.domains && domain != null && scope.domains.includes(domain)) return true;
  if (scope.domainsExcept && domain != null && !scope.domainsExcept.includes(domain)) return true;
  if (scope.chaosMagic && subject.chaosMagic) return true;
  if (scope.commun && subject.commun) return true;
  if (scope.spellIds && subject.id != null && scope.spellIds.includes(subject.id)) return true;
  return false;
}

/** Applique UN modificateur (facteur → delta → plancher du modificateur), sans arrondir. Une division sans sens
 *  d'arrondi déclaré ne s'applique pas : le RAW l'imprime toujours, l'omettre serait une devinette. */
function applyMod(ni: number, mod: CastingNumberMod): number {
  let v = ni;
  if (mod.multiply != null) v *= mod.multiply;
  if (mod.divide != null && mod.round) v /= mod.divide;
  if (mod.delta != null) v += mod.delta;
  if (mod.min != null) v = Math.max(mod.min, v);
  return v;
}

/**
 * NI EFFECTIF d'un Sort/Rituel : le NI imprimé, passé par tous les modificateurs dont la portée
 * tient, dans l'ordre de la liste, arrondi une seule fois (à l'inférieur si toutes ses divisions s'y arrondissent),
 * planché à `CASTING_NUMBER_FLOOR`. PUR.
 */
export function effectiveCastingNumber(
  base: number,
  subject: CastingNumberSubject,
  mods: readonly CastingNumberMod[] = [],
): number {
  const admis = mods.filter((mod) => castingNumberScopeMatches(mod.scope, subject));
  const ni = admis.reduce(applyMod, base);
  const arrondis = admis.flatMap((mod) => (mod.divide != null && mod.round ? [mod.round] : []));
  return Math.max(CASTING_NUMBER_FLOOR, !arrondis.length ? ni : arrondis.includes('superieur') ? Math.ceil(ni) : Math.floor(ni));
}
