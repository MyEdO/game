/**
 * LES SORTS ACTIFS (LDB 46 l.119) et leur DISSIPATION (LDB 46 l.158-162) — partie PURE.
 *
 * Réfs : LDB 46 l.160 (le Test et sa condition d'aboutissement), LDB 46 l.162 (pluralité de
 * dissipateurs).
 *
 * Le CUMUL du DR → NI est porté par `extendedTestStep` (engine/tests, mutualisé), le bonus de coopération
 * par `assistedTest`. Ici : ÉNUMÉRER les sorts actifs (`sortsActifs`) et les RETIRER proprement à la dissipation (réversion des octrois via
 * `removeActiveEffects`) en rendant ce qui part, dont le noyau joue la fin (`flowAtExpiry`). Un Sort levé emporte ses
 * effets actifs (buffs/débuffs, traits octroyés, armes invoquées, ops `perRound`, contrecoups d'incantation, États PORTÉS
 * `passive`/`carried` — #1695, LDB 48 l.495) et les pions d'État qu'il a posés (`pionsLies.spell`).
 */
import { Combatant, ActiveEffect } from './types';
import type { Applique } from './faits';
import { finDEffet, isConditionLocked, removeActiveEffects, retirerLesPions } from './conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { tenusSur } from './suspension';

/** Un Sort ou une Prière en vigueur : son identité, son NI s'il en a un, et ses supports. */
export interface SortActif {
  spellId: string;
  casterId: string;
  label: string;
  ni?: number;
  /** ids des combattants portant ≥ 1 effet actif ou pion d'État de ce sort (un sort de zone touche plusieurs cibles), ou
   *  invoqués par lui ; aucun pour un sort qui ne tient que par sa zone. */
  carriers: string[];
}

/** Un Sort actif et dissipable : son NI est le DR à atteindre. LDB 46 l.160 */
export type DispellableSpell = SortActif & { ni: number };

/** Les Sorts et Prières actifs, un par (sort, lanceur) : SEULE lecture de « ce Sort de ce lanceur est actif », par ce qui les
 *  tient sur `combatants` (`tenusSur`) et par leurs `zones`. LDB 46 l.119 ; LDB 40 l.16-19 */
export function sortsActifs(combatants: readonly Combatant[], zones: readonly Pick<ActiveEffect, 'spell'>[], cat: Catalogue): SortActif[] {
  const actifs = new Map<string, SortActif>();
  const compter = (spell: ActiveEffect['spell'], porteur?: string) => {
    if (!spell) return;
    const { spellId, casterId, label, ni } = spell;
    const cle = `${spellId}@${casterId}`;
    const actif = actifs.get(cle) ?? { spellId, casterId, label, carriers: [] };
    actifs.set(cle, actif);
    if (ni !== undefined) actif.ni ??= ni;
    if (porteur !== undefined && !actif.carriers.includes(porteur)) actif.carriers.push(porteur);
  };
  for (const c of combatants) for (const spell of tenusSur(c, cat)) compter(spell, c.id);
  for (const z of zones) compter(z.spell);
  return [...actifs.values()];
}

/** Les Sorts actifs qui se dissipent (`sortsActifs`) ; une Prière, sans NI, ne se dissipe pas. LDB 46 l.160 */
export function dispellableSpellsOn(combatants: readonly Combatant[], zones: readonly Pick<ActiveEffect, 'spell'>[], cat: Catalogue): DispellableSpell[] {
  return sortsActifs(combatants, zones, cat).flatMap(({ ni, ...sort }) => (ni === undefined ? [] : [{ ...sort, ni }]));
}

/** Le Sort ou la Prière `spellId`, qui dure, est-il encore actif (`sortsActifs`) sur `porteurs` ou dans `zones` : celui du
 *  lanceur `casterId`, ou de quiconque ? LDB 46 l.119 ; LDB 40 l.16-19 ; VDM 02 l.118 */
export function isSpellActive(spellId: string, casterId: string | undefined, porteurs: readonly Combatant[], zones: readonly Pick<ActiveEffect, 'spell'>[], cat: Catalogue): boolean {
  const duree = entreeDe('spells', spellId, cat)?.duration;
  if (!duree || duree.kind === 'instant') return false;
  return sortsActifs(porteurs, zones, cat).some((a) => a.spellId === spellId && (casterId === undefined || a.casterId === casterId));
}

/** L'effet ou le pion d'État `e` appartient-il au sort `spellId` de `casterId`, ou, sans lanceur désigné, à ce Sort ou à cette
 *  Prière de quiconque ? */
export function isFromSpell(e: Pick<ActiveEffect, 'spell' | 'sourceSpellId' | 'source'>, spellId: string, casterId?: string): boolean {
  if (casterId !== undefined) return e.spell?.spellId === spellId && e.spell.casterId === casterId;
  return (e.spell?.spellId ?? e.sourceSpellId ?? (e.source?.kind === 'priere' ? e.source.id : undefined)) === spellId;
}

/** Les effets qu'un retrait a ôtés à `porteur`, que l'appelant passe au collecteur des fins (`jouerLesFinsDEffet`). */
export interface EffetsRetires {
  porteur: Combatant;
  echus: ActiveEffect[];
}

/** Lève de TOUS les combattants un Sort, celui du lanceur `casterId` ou de quiconque : ses effets actifs (réversion propre
 *  des octrois via `removeActiveEffects`, comme l'expiration naturelle) et ses pions d'État, hors ceux qu'un verrou tient ;
 *  une créature qu'il a invoquée échoit sur l'heure (`purgeExpiredSummons`).
 *  Couture UNIQUE de la Dissipation et de l'op `leverLEffetDurable{sort}`. Rend, par combattant nettoyé, les effets retirés,
 *  dont l'appelant joue la fin (`flowAtExpiry`) (LDB 46 l.160 ; VDM 08 l.518). `recueil` reçoit, par porteur, la fin de
 *  chaque effet puis ses États qui partent avec le Sort (#1695), que l'appelant verse à son journal. */
export function dissipateSpell(combatants: Combatant[], spellId: string, casterId: string | undefined, recueil: Applique, cat: Catalogue = catalogueDuProcessus()): EffetsRetires[] {
  return combatants.flatMap((porteur) => {
    const local: Applique = [];
    if (porteur.summon && isFromSpell(porteur.summon, spellId, casterId)) porteur.summon.expiresAtRound = 0;
    const echus = removeActiveEffects(porteur, (e) => isFromSpell(e, spellId, casterId), local, cat);
    retirerLesPions(porteur, (p, inst) => isFromSpell(p, spellId, casterId) && !isConditionLocked(inst, porteur, cat), local, cat);
    recueil.push(...echus.map((e) => finDEffet(porteur, e)), ...local);
    return echus.length ? [{ porteur, echus }] : [];
  });
}
