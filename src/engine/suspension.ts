/**
 * SUSPENSION d'une SOURCE passive — mécanisme GÉNÉRAL, module FEUILLE (types + durée seuls).
 *
 * Une source (entité Codex : symptôme, État, mutation, trait, objet, talent…) portée par un
 * `ActiveEffect` à durée voit TOUT ce qu'elle émet ignoré tant que l'effet dure : ses `PassiveMod`
 * sont écartés par le collecteur unique (`passiveMods`), donc les États qu'elle porte tombent à la
 * réconciliation (`syncDerivedConditions`) et reviennent d'office à l'expiration (l'effet quitte la
 * liste ; `LDB 16 l.117`).
 *
 * Quatre porteurs, un seul mécanisme : le délai entre deux emplois d'une manœuvre (`ManeuverDef.delaiHeures`,
 * `CRB 115 l.374`), l'op `suppressSymptom` (Racine de terre,
 * `LDB 72 l.28`) et l'op `suppressTalents` (Colère des dieux, `LDB 40 l.80`, `l.82`), qui suspendent la source
 * ENTIÈRE — un Talent suspendu manque aussi à la porte de possession `effectiveTalents` —, et la dépense
 * de Détermination sur un État porté (`LDB 17 l.61`, fenêtre `ResolveWindow`), qui ne suspend que l'ÉTAT
 * nommé (`suppressedCondition`).
 *
 * LIMITE MESURÉE : seules les sources qui s'ANNONCENT (`PassiveMod.src`) sont suspendables. Les
 * séquelles émettent SANS `src` (`engine/trauma.ts`) — rien ne les suspend par ce canal.
 */
import type { Combatant, ActiveEffect } from './types';
import type { Duration } from './duration';
import type { CodexTarget } from './ruleRefs';

/** Deux identités Codex désignent-elles la MÊME entité ? (comparaison par ids STABLES). */
export function memeSource(a: CodexTarget | undefined, b: CodexTarget | undefined): boolean {
  return !!a && !!b && a.category === b.category && a.id === b.id;
}

/**
 * La source `src` est-elle SUSPENDUE chez `c` par un effet actif ? `conditionId` = l'État que le mod interrogé porte,
 * quand c'en est un. Une suspension GRANULAIRE (`suppressedCondition`) n'écarte que l'État qu'elle nomme, tout autre mod
 * de la source reste émis ; une suspension PLEINE (`suppressedCondition` absent, op `suppressSymptom`) écarte tout ce
 * que la source émet. LDB 17 l.61 ; LDB 20 l.170 ; LDB 72 l.28 ; CRB 042 l.137
 */
export function sourceSuspended(c: { readonly activeEffects?: readonly ActiveEffect[] }, src: CodexTarget | undefined, conditionId?: string): boolean {
  return !!suspensionDe(c, src, conditionId);
}

/** L'effet qui suspend `src` chez `c` (`sourceSuspended`) : son échéance dit quand elle revient. */
export function suspensionDe(c: { readonly activeEffects?: readonly ActiveEffect[] }, src: CodexTarget | undefined, conditionId?: string): ActiveEffect | undefined {
  if (!src) return undefined;
  return (c.activeEffects ?? []).find((e) => memeSource(e.suppressedSource, src)
    && (e.suppressedCondition == null || e.suppressedCondition === conditionId));
}

/** POSEUR UNIQUE de la suspension — miroir de `sourceSuspended`. `effectId` (facultatif) REMPLACE
 *  l'effet de même id : un porteur qui ne doit jamais empiler deux fenêtres concurrentes le nomme.
 *  `conditionId` (facultatif) RESTREINT la suspension à cet État (LDB 17 l.61, un pion à la fois). */
export function suspendSource(c: Combatant, src: CodexTarget, duration: Duration, label: string, effectId?: string, conditionId?: string): void {
  const garde = (c.activeEffects ?? []).filter((e) => !effectId || e.effectId !== effectId);
  const effet: ActiveEffect = { label, bonus: 0, duration, suppressedSource: src, ...(effectId ? { effectId } : {}), ...(conditionId ? { suppressedCondition: conditionId } : {}) };
  c.activeEffects = [...garde, effet];
}
