/**
 * DISSIPATION DE SORTS PERMANENTS (LDB 46 l.158-162) — partie PURE.
 *
 * Réfs : LDB 46 l.160 (le Test et sa condition d'aboutissement), LDB 46 l.162 (pluralité de
 * dissipateurs).
 *
 * Le CUMUL du DR → NI est porté par `extendedTestStep` (engine/tests, mutualisé), le bonus de coopération
 * par `assistedTest`. Ici : ÉNUMÉRER les sorts permanents actifs (effets marqués `ActiveEffect.spell` à
 * l'incantation, cf. Stage 1) et les RETIRER proprement à la dissipation (réversion des octrois via
 * `removeActiveEffects`) en rendant ce qui part, dont le noyau joue la fin (`flowAtExpiry`) ; une zone qui porte son lancer se
 * retire au noyau (`changerLaZone`). NB : ne couvre que les imprints portés par `ActiveEffect` (buffs/débuffs, traits
 * octroyés, armes invoquées, ops `perRound`, États PORTÉS `passive`/`carried` — #1695, LDB 48 l.495 : ils
 * partent avec l'effet, par la réconciliation que `removeActiveEffects` clôt) — un État pur à durée
 * (`Condition.roundsLeft`) n'est pas marqué.
 */
import { Combatant, ActiveEffect } from './types';
import type { Applique } from './faits';
import { finDEffet, removeActiveEffects } from './conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Un Sort PERMANENT actif et dissipable : identité + NI (le DR à atteindre) + porteurs de ses effets. */
export interface DispellableSpell {
  spellId: string;
  casterId: string;
  label: string;
  ni: number;
  /** ids des combattants portant ≥ 1 effet actif de ce sort (un sort de zone touche plusieurs cibles). */
  carriers: string[];
}

/** Énumère les Sorts permanents actifs sur un ensemble de combattants (effets durables marqués à
 *  l'incantation), REGROUPÉS par (sort, lanceur) — un même sort sur plusieurs cibles = UNE entrée. `poses` : l'identité
 *  de ceux dont une zone de combat porte le lancer, que leur lanceur porte. LDB 46 l.160 */
export function dispellableSpellsOn(combatants: Combatant[], poses: readonly NonNullable<ActiveEffect['spell']>[] = []): DispellableSpell[] {
  const byKey = new Map<string, DispellableSpell>();
  const porter = ({ spellId, casterId, label, ni }: NonNullable<ActiveEffect['spell']>, porteurId: string): void => {
    const key = `${spellId}@${casterId}`;
    const d = byKey.get(key) ?? { spellId, casterId, label, ni, carriers: [] };
    byKey.set(key, d);
    if (!d.carriers.includes(porteurId)) d.carriers.push(porteurId);
  };
  for (const c of combatants) for (const e of c.activeEffects ?? []) if (e.spell) porter(e.spell, c.id);
  for (const s of poses) porter(s, s.casterId);
  return [...byKey.values()];
}

/** Vrai si l'effet appartient au sort (sort, lanceur) donné. */
export function isFromSpell(e: ActiveEffect, spellId: string, casterId: string): boolean {
  return e.spell?.spellId === spellId && e.spell?.casterId === casterId;
}

/** Les effets qu'un retrait a ôtés à `porteur`, que l'appelant passe au collecteur des fins (`jouerLesFinsDEffet`). */
export interface EffetsRetires {
  porteur: Combatant;
  echus: ActiveEffect[];
}

/** Retire de TOUS les combattants les effets actifs d'un Sort DISSIPÉ (réversion propre des octrois via
 *  `removeActiveEffects`, comme l'expiration naturelle). Rend, par combattant nettoyé, les effets retirés : le Sort
 *  dissipé s'achève, sa fin (`flowAtExpiry`) se joue (LDB 46 l.160 ; VDM 08 l.518). `recueil` reçoit, par porteur, la
 *  fin de chaque effet puis ses États PORTÉS qui partent avec le Sort (#1695), que l'appelant verse à son journal. */
export function dissipateSpell(combatants: Combatant[], spellId: string, casterId: string, recueil: Applique, cat: Catalogue = catalogueDuProcessus()): EffetsRetires[] {
  return combatants.flatMap((porteur) => {
    const local: Applique = [];
    const echus = removeActiveEffects(porteur, (e) => isFromSpell(e, spellId, casterId), local, cat);
    recueil.push(...echus.map((e) => finDEffet(porteur, e)), ...local);
    return echus.length ? [{ porteur, echus }] : [];
  });
}
