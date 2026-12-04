/** LDB 48 l.11, l.106, l.203, l.302, l.399, l.501, l.588, l.690 */
import type { FabriqueDId } from './fabriqueDId';
import type { Combatant, HitLocation } from './types';
import { lierLesTirages, type TriggeredEffect } from './flowCore';
import { RNG } from './dice';
import { groupMatch, groupesDe } from './groups';
import { bypassedAP } from './armourBypass';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import { arcaneDomainOf } from './combatFeatures/dispatch';
import { applyOps } from './ops';
import { resolveFormula } from './formule';
import type { EntreeDuJournal } from './journal';

/** Forme MINIMALE d'un sort pour la résolution de son Domaine : le RUNTIME lit le seul `domainId` ;
 *  absent = Sort sans Domaine (Magie Mineure, Prière…). */
type SpellDomainRef = { domainId?: { id: string } };

/** Le combattant possède-t-il le Talent « Magie des Arcanes (Domaine) » (exemption des riders) ?
 *  Taxonomie des 4 types de Sorts (mineurs/Arcane/Domaine/Chaos), LDB 46 l.14. */
export function hasArcaneTalent(c: Combatant, domain: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const arc = arcaneDomainOf(c, cat);
  return arc != null && arc.toLowerCase() === domain.toLowerCase();
}

// PA de métal, PA magiques et ignorance générale : moteur UNIQUE engine/armourBypass.
export { metalAPAt } from './armourBypass';

/** Modulation de la MITIGATION d'un Projectile par l'attribut du Domaine (Cieux/Métal/Ombres) — PARAMÈTRE
 *  lu en DONNÉES (`DomainData.missile`) : `bypass` (matière ignorée) + `bonusFromBypass` (Métal : ajoute
 *  les PA ignorés aux Dégâts). `totalAP` = PA effectifs de la cible à la localisation. */
export function domainMissileMods(
  target: Combatant,
  spell: SpellDomainRef,
  loc: HitLocation,
  totalAP: number,
  cat: Catalogue = catalogueDuProcessus(),
): { apIgnored: number; bonusDamage: number } {
  const missile = entreeDe('domains', spell.domainId?.id, cat)?.missile;
  if (!missile) return { apIgnored: 0, bonusDamage: 0 };
  const ignored = bypassedAP(target, loc, missile.bypass, totalAP, cat);
  return { apIgnored: ignored, bonusDamage: missile.bonusFromBypass ? ignored : 0 };
}

/** Appartenance au Groupe « mort-vivant » (LDB 85 : catégorie déclarée par l'entrée du bestiaire OU
 *  par le Trait porté — `groupesDe`) — GROUPE, pas le trait lui-même (une créature du Groupe sans porter le
 *  Trait n'est pas ciblable par un effet qui exige LE TRAIT, cf. `capabilities.undead` pour ce cas). */
const isUndead = (c: Combatant): boolean => groupMatch('mort-vivant', groupesDe(c));
const isDaemon = (c: Combatant): boolean => groupMatch('demon', groupesDe(c));
/** « cible vivante » (Mort/Vie) : ni Mort-vivant ni Démon. */
export const isLiving = (c: Combatant): boolean => !isUndead(c) && !isDaemon(c);

/** Riders « à la touche » d'un Sort du Domaine (Feu → En flammes ; Lumière → Aveuglé + frappe ;
 *  Mort → Exténué ; Vie → purge/flétrissure) — DONNÉE éditable (`DomainData.onHitEffects`, `TriggeredEffect[]`).
 *  Le gating (cible adverse / vivante / mort-vivante / résistance par Talent) vit dans les Conditions Flow
 *  `relation`/`has`. Appliqués par le dispatcher `noyau/triggeredEffects` (walker `runPureFlowLines`, `noyau/combat/flowEval`). */
export function domainOnHitEffects(spell: SpellDomainRef, cat: Catalogue = catalogueDuProcessus()): TriggeredEffect[] {
  // `DomainData.effects` est typé avec la feuille `Effect` complète (couche state, pour l'éditeur de
  // Flow partagé) ; un rider de Domaine ne porte JAMAIS de transition/dialogue (que des `GameOp`), donc
  // le rétrécir à la feuille `EffectOp` engine-pure est SAIN (signature publique du moteur = pure, #8).
  return entreeDe('domains', spell.domainId?.id, cat)?.effects ?? [];
}

/** Bonus d'incantation lié à l'ENVIRONNEMENT (LDB 48 l.690 — Vie/Ghyran : « Recevez un bonus de +10 aux
 *  lancers pour Incanter ou Focaliser dans un environnement rural ou sauvage »). Lu en DONNÉE
 *  (`DomainData.environmentBonus`) ; `env` = classification de la Scène (`Scene.environment`). 0 si le
 *  Domaine n'a pas d'attribut d'environnement ou si l'environnement courant n'y figure pas. */
export function domainEnvironmentBonus(spell: SpellDomainRef, env: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const eb = entreeDe('domains', spell.domainId?.id, cat)?.environmentBonus;
  if (!eb || !env) return 0;
  return eb.environments.includes(env) ? eb.mod : 0;
}

/** Le Sort relève-t-il du Domaine de la SORCELLERIE (LDB 49) ? Marqueur DONNÉE (`DomainData.sorcery`). */
export function isSorceryDomain(spell: SpellDomainRef, cat: Catalogue = catalogueDuProcessus()): boolean {
  return entreeDe('domains', spell.domainId?.id, cat)?.sorcery === true;
}

/** Ops post-incantation appliquées AU LANCEUR après un Sort de Domaine réussi — PARAMÈTRE en données
 *  (`DomainData.casterOps` : `GameOp[]`). Ex. Bête (Ghur) : `grantTrait` Peur 1 pendant 1d10 Rounds.
 *  Une valeur liée (`{tire, de}`) se tire UNE fois pour toutes les ops (Ruine, LRCC 23 l.183 ; MyEdO/game#5888).
 *  Exécutées via `applyOps` — source unique, pas de réimplémentation de grantTrait ici. */
export function domainCasterOps(caster: Combatant, spell: SpellDomainRef, rng: RNG, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const domaine = entreeDe('domains', spell.domainId?.id, cat);
  const ops = domaine?.casterOps;
  if (!domaine || !ops?.length) return [];
  const lies = lierLesTirages(ops, (de) => resolveFormula(de, caster, rng, undefined, undefined, undefined, undefined, undefined, undefined, cat));
  return applyOps(caster, lies, { rng, idNeuf, auteurId: null, label: 'Attribut de domaine', source: { kind: 'domaine', id: domaine.id }, catalogue: cat });
}

/**
 * Magie des mers (MDG 02 l.178-186 : « Les modificateurs suivants s'appliquent aux tentatives de
 * Focalisation et d'Incantation en mer. ») — 4 Domaines portent un `seaModifier` (`DomainData`).
 * PARAMÈTRE en données ; `atSea` = contexte navigation fourni par l'appelant (état, hors du moteur pur).
 */
/** Les vents que nomme la Magie des mers. MDG 02 l.184 */
const VENT = { tempete: 'violente-tempete', calme: 'calme-plat' } as const satisfies Record<string, IdsParEspace['sea-weather.json#vents']>;

/** Feu (Aqshy, l.182) : « Les Tests de Focalisation pour ce Domaine subissent -1 DR. »
 *  Omission ASSUMÉE (#337) : l'exception « +1 DR si le sort cible un vaisseau EN FLAMMES » (même
 *  ligne) n'est pas modélisée — `resolveFocus` n'a pas de cible physique (pas de `target: Combatant`),
 *  donc rien à tester pour l'État *En flammes* d'une COQUE. Nécessiterait de faire porter une cible
 *  au Test de Focalisation (chantier hors périmètre #337). */
export function domainSeaFocalisationDR(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  if (!atSea) return 0;
  return entreeDe('domains', spell.domainId?.id, cat)?.seaModifier?.focalisationDR ?? 0;
}

/** Vie (Ghyran, l.186) : « Les DR des Tests de Focalisation sont doublés sur les mers. » */
export function domainSeaFocalisationDoubled(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return atSea && !!entreeDe('domains', spell.domainId?.id, cat)?.seaModifier?.focalisationDrDoubled;
}

/** Vie (Ghyran, l.186) : « une Focalisation Critique donne une Incantation Imparfaite Majeure au lieu
 *  de Mineure » (l'exception « Harmonisation aethyrique » reste gérée par l'appelant, LDB 46). */
export function domainSeaFocusCritMiscastMajeure(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return atSea && !!entreeDe('domains', spell.domainId?.id, cat)?.seaModifier?.focusCritMiscastMajeure;
}

/** Cieux (Azyr, l.184) : « +1 DR sur les Tests d'Incantation » en Violente tempête, « -1 DR » en Calme plat. */
export function domainSeaIncantationDR(spell: SpellDomainRef, atSea: boolean, wind: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (!atSea) return 0;
  const sm = entreeDe('domains', spell.domainId?.id, cat)?.seaModifier;
  if (!sm) return 0;
  if (wind === VENT.tempete) return sm.incantationStormDR ?? 0;
  if (wind === VENT.calme) return sm.incantationCalmDR ?? 0;
  return 0;
}

/** Bête (Ghur, l.180) : « les Incantations et Focalisations critiques ainsi que les Maladresses se
 *  produisent à la fois sur les doubles et les résultats se terminant par un 0. » */
export function domainSeaWidensCritFumble(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return atSea && !!entreeDe('domains', spell.domainId?.id, cat)?.seaModifier?.critFumbleOnTens;
}

/**
 * Modificateurs de DR propres au VENT du Domaine (`DomainData.windModifiers`) — hors mer
 * (`seaModifier`, MDG). Les huit Vents en portent une rubrique dans Les Vents de Magie :
 * `VDM 04 l.48-56` (Hysh, folio 55) · `VDM 05 l.38-44` (Chamon, 67) · `VDM 06 l.34-38` (Ghyran, 79)
 * `VDM 07 l.42-48` (Azyr, 91) · `VDM 08 l.36-40` (Ulgu, 103) · `VDM 09 l.38-42` (Shyish, 115)
 * `VDM 10 l.38-42` (Aqshy, 127) · `VDM 11 l.38-44` (Ghur, 139).
 *
 * POINT DE LECTURE UNIQUE de la donnée : `resolveCasting`/`resolveFocus`/`castLandProbability`
 * (`engine/magic`) n'appellent que cette fonction, et aucun Domaine n'y est nommé.
 */
export type WindTest = 'incantation' | 'focalisation' | 'seconde-vue';

/** Contexte des modificateurs de Vent, fourni par l'appelant (état) : ids des circonstances du monde
 *  courant (météo, saison, relief, lieu…) ET des annulations en cours (`cancelledBy.circumstance`,
 *  ex. l'assistant qui chante pour un sorcier Lumineux). Vide = aucune circonstance connue. */
export interface WindContext {
  circumstances?: readonly string[];
}

/** Delta de DR du Vent pour `test`, somme des modificateurs dont la circonstance tient et dont
 *  l'annulation ne tient pas. 0 si le Domaine n'a pas de rubrique de Vent. */
export function domainWindDR(spell: SpellDomainRef, test: WindTest, ctx: WindContext = {}, cat: Catalogue = catalogueDuProcessus()): number {
  const mods = entreeDe('domains', spell.domainId?.id, cat)?.windModifiers;
  if (!mods?.length) return 0;
  const circ = ctx.circumstances ?? [];
  let dr = 0;
  for (const m of mods) {
    if (!m.tests.includes(test)) continue;
    if (m.when && !m.when.some((c) => circ.includes(c))) continue;
    if (m.cancelledBy && circ.includes(m.cancelledBy.circumstance)) continue;
    dr += m.dr;
  }
  return dr;
}
