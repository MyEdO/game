/**
 * LES SORTS ACTIFS (LDB 46 l.119) et leur DISSIPATION (LDB 46 l.158-162) — partie PURE.
 *
 * Réfs : LDB 46 l.160 (le Test et sa condition d'aboutissement), LDB 46 l.162 (pluralité de
 * dissipateurs).
 *
 * Le CUMUL du DR → NI est porté par `extendedTestStep` (engine/tests, mutualisé), le bonus de coopération
 * par `assistedTest`. Ici : ÉNUMÉRER les sorts actifs (`sortsActifs` : effets portés, invocations, zones) et RETIRER leurs effets portés proprement à la dissipation (réversion des octrois via
 * `removeActiveEffects`) en rendant ce qui part, dont le noyau joue la fin (`flowAtExpiry`). NB : ne couvre que les imprints portés par `ActiveEffect` (buffs/débuffs, traits
 * octroyés, armes invoquées, ops `perRound`, États PORTÉS `passive`/`carried` — #1695, LDB 48 l.495 : ils
 * partent avec l'effet, par la réconciliation que `removeActiveEffects` clôt) — un État pur à durée
 * (`Condition.roundsLeft`) n'est pas marqué.
 */
import { Combatant, ActiveEffect } from './types';
import type { Applique } from './faits';
import { finDEffet, isOutOfAction, removeActiveEffects } from './conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isPrayerFamily } from './combatFeatures/types';

/** Un Sort ou une Prière en vigueur : son identité, le NI qu'un de ses effets porte, et ses supports. */
export interface SortActif {
  spellId: string;
  casterId: string;
  label: string;
  ni?: number;
  /** ids des combattants qui le portent : l'affecté, la créature invoquée, le lanceur d'une zone. */
  carriers: string[];
}

/** Un Sort actif et dissipable : son NI est le DR à atteindre. LDB 46 l.160 */
export type DispellableSpell = SortActif & { ni: number };

/** Ce qu'un lancement laisse en jeu et qui le nomme : un effet porté, une zone. */
type TraceDeLancer = Pick<ActiveEffect, 'spell' | 'source'>;

/** Le lancer (sort, lanceur) dont `trace` est l'œuvre. */
function lancerDe({ spell, source }: TraceDeLancer): Pick<SortActif, 'spellId' | 'casterId'> | undefined {
  if (spell) return spell;
  return source?.lancer && (source.kind === 'sort' || source.kind === 'priere') ? { spellId: source.id, casterId: source.lancer.parId } : undefined;
}

/** Les Sorts et Prières actifs, un par (sort, lanceur) : SEULE lecture de « ce Sort de ce lanceur est actif », par les effets
 *  portés de `combatants`, leurs invocations en jeu et `zones`. LDB 46 l.119 ; LDB 40 l.17 */
export function sortsActifs(combatants: readonly Combatant[], zones: readonly (TraceDeLancer & { label: string })[], cat: Catalogue = catalogueDuProcessus()): SortActif[] {
  const actifs = new Map<string, SortActif>();
  const compter = (lancer: Pick<SortActif, 'spellId' | 'casterId'> | undefined, label: string, support: string, ni?: number): void => {
    if (!lancer) return;
    const { spellId, casterId } = lancer;
    const cle = `${spellId}@${casterId}`;
    const actif = actifs.get(cle) ?? { spellId, casterId, label, carriers: [] };
    actifs.set(cle, actif);
    if (ni !== undefined) actif.ni ??= ni;
    if (!actif.carriers.includes(support)) actif.carriers.push(support);
  };
  for (const c of combatants) {
    for (const e of c.activeEffects ?? []) compter(lancerDe(e), e.spell?.label ?? e.label, c.id, e.spell?.ni);
    const { summon } = c;
    if (summon?.spellId && !isOutOfAction(c, cat)) compter({ spellId: summon.spellId, casterId: summon.byId }, summon.label ?? summon.spellId, c.id);
  }
  for (const z of zones) {
    const lancer = lancerDe(z);
    if (lancer) compter(lancer, z.label, lancer.casterId);
  }
  return [...actifs.values()];
}

/** Les Sorts actifs qui se dissipent : ceux dont un effet porte le NI, ou à qui `niDe` en donne un. LDB 46 l.160 */
export function dispellableSpellsOn(
  combatants: readonly Combatant[], zones: Parameters<typeof sortsActifs>[1],
  niDe: (sort: SortActif) => number | undefined, cat: Catalogue = catalogueDuProcessus(),
): DispellableSpell[] {
  return sortsActifs(combatants, zones, cat).flatMap((sort) => {
    const ni = sort.ni ?? niDe(sort);
    return ni === undefined ? [] : [{ ...sort, ni }];
  });
}

/** `trace` est-elle l'œuvre du sort (sort, lanceur) donné ? */
export function isFromSpell(trace: TraceDeLancer, spellId: string, casterId: string): boolean {
  const lancer = lancerDe(trace);
  return lancer?.spellId === spellId && lancer.casterId === casterId;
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
