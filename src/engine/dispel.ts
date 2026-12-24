/**
 * DISSIPATION DE SORTS PERMANENTS (LDB 46 l.158-162) — partie PURE.
 *
 * Réfs : LDB 46 l.160 (le Test et sa condition d'aboutissement), LDB 46 l.162 (pluralité de
 * dissipateurs).
 *
 * Le CUMUL du DR → NI est porté par `extendedTestStep` (engine/tests, mutualisé), le bonus de coopération
 * par `assistedTest`. Ici : ÉNUMÉRER les sorts permanents actifs (effets marqués `ActiveEffect.spell` à
 * l'incantation, cf. Stage 1) et les RETIRER proprement à la dissipation (réversion des octrois via
 * `removeActiveEffects`) en rendant ce qui part, dont le noyau joue la fin (`flowAtExpiry`). NB : ne couvre que les imprints portés par `ActiveEffect` (buffs/débuffs, traits
 * octroyés, armes invoquées, ops `perRound`, États PORTÉS `passive`/`carried` — #1695, LDB 48 l.495 : ils
 * partent avec l'effet, par la réconciliation que `removeActiveEffects` clôt) — un État pur à durée
 * (`Condition.roundsLeft`) n'est pas marqué.
 */
import { Combatant, ActiveEffect } from './types';
import type { Applique } from './faits';
import { finDEffet, removeActiveEffects } from './conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isPrayerFamily } from './combatFeatures/types';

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
 *  l'incantation), REGROUPÉS par (sort, lanceur) — un même sort sur plusieurs cibles = UNE entrée. */
export function dispellableSpellsOn(combatants: Combatant[]): DispellableSpell[] {
  const byKey = new Map<string, DispellableSpell>();
  for (const c of combatants) {
    for (const e of c.activeEffects ?? []) {
      if (!e.spell) continue;
      const key = `${e.spell.spellId}@${e.spell.casterId}`;
      let d = byKey.get(key);
      if (!d) {
        d = { spellId: e.spell.spellId, casterId: e.spell.casterId, label: e.spell.label, ni: e.spell.ni, carriers: [] };
        byKey.set(key, d);
      }
      if (!d.carriers.includes(c.id)) d.carriers.push(c.id);
    }
  }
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
  return combatants.flatMap((porteur) => retirer(porteur, (e) => isFromSpell(e, spellId, casterId), recueil, cat));
}

/** Retire de `porteur` les effets des Bénédictions et Miracles qu'il porte, comme `dissipateSpell` ceux d'un Sort. HEPG 42 l.95 */
export const dissiperLesPrieres = (porteur: Combatant, recueil: Applique, cat: Catalogue): EffetsRetires[] =>
  retirer(porteur, (e) => !!e.sourceSpellId && isPrayerFamily(entreeDe('spells', e.sourceSpellId, cat)?.family), recueil, cat);

function retirer(porteur: Combatant, vise: (e: ActiveEffect) => boolean, recueil: Applique, cat: Catalogue): EffetsRetires[] {
  const local: Applique = [];
  const echus = removeActiveEffects(porteur, vise, local, cat);
  recueil.push(...echus.map((e) => finDEffet(porteur, e)), ...local);
  return echus.length ? [{ porteur, echus }] : [];
}
