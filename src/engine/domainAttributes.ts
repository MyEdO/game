/** LDB 48 l.9, l.106, l.201, l.300, l.397, l.499, l.586, l.686 */
import type { Id } from '../data/schemas/grammaire/ref';
import type {
  Combatant,
  EffectSource,
  HitLocation,
  LigneDeSource,
} from './types';
import type { EffectOp, Flow, TriggeredEffect } from './flowCore';
import { dieuDuLancement, domaineDuLancement } from './grimoire';
import { bypassedAP } from './armourBypass';
import { canauxDuDomaine } from './items/gabarit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { arcaneDomainOf } from './combatFeatures/dispatch';
import type { EnvironnementDeScene } from '../data/schemas/grammaire/valeurs/enums';
import type { domainCircumstanceSchema } from '../data/schemas/grammaire/valeurs/circonstances';
import type { z } from 'zod';
import { t } from '../i18n';

/** Forme MINIMALE d'un sort pour la résolution de son Domaine : le RUNTIME lit le seul `domain` ;
 *  absent = Sort sans Domaine (Magie Mineure, Prière…). `ventsDeMagie` : les Vents d'un Sort qui en réunit plusieurs. */
type SpellDomainRef = { domain?: { id: string }; ventsDeMagie?: readonly string[] };

/** Les modificateurs en mer de chacun des Vents de `spell`, ou de son Domaine. HEPG 37 l.7 ; MDG 11 l.7-15 */
const enMerDesVents = (spell: SpellDomainRef, cat: Catalogue) =>
  (spell.ventsDeMagie ?? [spell.domain?.id]).map((d) => entreeDe('domains', d, cat)?.seaModifier);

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
  const missile = entreeDe('domains', spell.domain?.id, cat)?.missile;
  if (!missile) return { apIgnored: 0, bonusDamage: 0 };
  const ignored = bypassedAP(target, loc, missile.bypass, totalAP, cat);
  return { apIgnored: ignored, bonusDamage: missile.bonusFromBypass ? ignored : 0 };
}

/** Les effets déclenchés des attributs que porte `spell` lancé par `caster` : celui de son Domaine (`domains.json › effects`)
 *  et celui de son Dieu Sombre (`gods.json › effects`, `dieuDuLancement`), chacun sous sa source, puis ceux du Sort
 *  (`declenches`) et ceux des options prises (`attributs`). CRB 071 ; CRB 074 ; TOS 28 l.5.
 *  Le gating (cible adverse / vivante / mort-vivante / résistance par Talent) vit dans les Conditions Flow
 *  `relation`/`has`. Appliqués par le dispatcher `noyau/triggeredEffects` (walker `runPureFlowLines`, `noyau/combat/flowEval`). */
export function effetsDesAttributs(caster: Combatant, spell: SpellDomainRef & { id?: string; attributs?: readonly TriggeredEffect[]; declenches?: readonly TriggeredEffect[] }, cat: Catalogue = catalogueDuProcessus()): TriggeredEffect[] {
  // `DomainData.effects` est typé avec la feuille `Effect` complète (couche state, pour l'éditeur de
  // Flow partagé) ; un rider de Domaine ne porte JAMAIS de transition/dialogue (que des `GameOp`), donc
  // le rétrécir à la feuille `EffectOp` engine-pure est SAIN (signature publique du moteur = pure, #8).
  const domaine = entreeDe('domains', domaineDuLancement(caster, spell, cat), cat);
  const dieu = entreeDe('gods', dieuDuLancement(caster, spell, cat), cat);
  const sous = (effects: TriggeredEffect[] | undefined, source: EffectSource): TriggeredEffect[] => (effects ?? []).map((e) => ({ ...e, source }));
  return [
    ...(domaine ? sous(domaine.effects, { kind: 'domaine', id: domaine.id }) : []),
    ...(dieu ? sous(dieu.effects, { kind: 'dieu', id: dieu.id }) : []),
    ...(spell.id ? sous([...(spell.declenches ?? [])], { kind: 'sort', id: spell.id }) : []),
    ...(spell.attributs ?? []),
  ];
}

/** Le bonus que le Domaine du Sort tire de l'environnement `env` de la Scène au Test `kind`
 *  (`DomainData.environmentBonus`), 0 hors de ceux qu'il nomme. LDB 48 l.686 */
export function domainEnvironmentBonus(spell: SpellDomainRef, env: EnvironnementDeScene | undefined, kind: 'incantation' | 'focalisation', cat: Catalogue = catalogueDuProcessus()): number {
  const eb = entreeDe('domains', spell.domain?.id, cat)?.environmentBonus;
  if (!eb?.mod || !env || (eb.tests && !eb.tests.includes(kind))) return 0;
  return eb.environments.includes(env) ? eb.mod : 0;
}

/** L'Avantage qu'une Focalisation du Vent `vent` tire du lieu où ce Vent se rassemble : un environnement que nomme son
 *  Domaine, ou un Vent prépondérant de la Scène (`Scene.magie`), le sien ou celui qui le focalise. `recu` : le Vent dont un prisme lui
 *  donne les environnements (`sousLePrisme`). CRB 070 l.71, l.95-109 ; VDM 21 l.154-166 */
export function avantageDuLieu(vent: string | undefined, lieu: { environment?: EnvironnementDeScene; dominantWinds?: readonly string[] }, cat: Catalogue, recu: string | undefined = vent): LigneDeSource[] {
  const domaine = entreeDe('domains', vent, cat);
  const eb = domaine?.environmentBonus;
  if (!domaine || eb?.donne !== 'avantage') return [];
  const vents: readonly string[] = [domaine.id, ...canauxDuDomaine(domaine.id, cat)];
  const rassemble = (!!lieu.environment && !!entreeDe('domains', recu, cat)?.environmentBonus?.environments.includes(lieu.environment)) || !!lieu.dominantWinds?.some((v) => vents.includes(v));
  if (!rassemble) return [];
  return [{ label: t('incantation.avantage.lieu', { vent: domaine.ventDeMagie ?? domaine.label }), famille: 'circonstance', ref: { category: 'domains', id: domaine.id }, sens: 'avantage', cause: `domains/${domaine.id}` }];
}

/** Le Flow que le Domaine d'un Sort réussi joue AU LANCEUR (`DomainData.casterOps`) et l'entité qui le pose, ou `null`. Une
 *  valeur liée (`{tire, de}`) y vaut pour toutes les ops. LDB 48 l.9 ; LRCC 23 l.183 ; MyEdO/game#5888 */
export function flowDuDomaine(spell: SpellDomainRef, cat: Catalogue = catalogueDuProcessus()): { flow: Flow<EffectOp>; label: string; source: EffectSource } | null {
  const domaine = entreeDe('domains', spell.domain?.id, cat);
  if (!domaine?.casterOps?.length) return null;
  return { flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: domaine.casterOps } }, label: domaine.label, source: { kind: 'domaine', id: domaine.id } };
}

// Magie des mers (MDG 11 l.7-15 : « Les modificateurs suivants s'appliquent aux tentatives de
// Focalisation et d'Incantation en mer. ») — 4 Domaines portent un `seaModifier` (`DomainData`).
// PARAMÈTRE en données ; `atSea` = contexte navigation fourni par l'appelant (état, hors du moteur pur).
/** Les vents que nomme la Magie des mers. MDG 11 l.13 */
const VENT = { tempete: 'violente-tempete', calme: 'calme-plat' } as const satisfies Record<string, Id<'forceDeVent'>>;

/** Feu (Aqshy, MDG 11 l.11) : « Les Tests de Focalisation pour ce Domaine subissent -1 DR. »
 *  Omission ASSUMÉE (#337) : l'exception « +1 DR si le sort cible un vaisseau EN FLAMMES » (même
 *  ligne) n'est pas modélisée — le Test de Focalisation n'a pas de cible physique,
 *  donc rien à tester pour l'État *En flammes* d'une COQUE. Nécessiterait de faire porter une cible
 *  au Test de Focalisation (chantier hors périmètre #337). */
export function domainSeaFocalisationDR(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  if (!atSea) return 0;
  return entreeDe('domains', spell.domain?.id, cat)?.seaModifier?.focalisationDR ?? 0;
}

/** Vie (Ghyran, MDG 11 l.15) : « Les DR des Tests de Focalisation sont doublés sur les mers. » */
export function domainSeaFocalisationDoubled(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return atSea && enMerDesVents(spell, cat).every((m) => m?.focalisationDrDoubled === true);
}

/** Vie (Ghyran, MDG 11 l.15) : « une Focalisation Critique donne une Incantation Imparfaite Majeure au lieu
 *  de Mineure » (l'exception « Harmonisation aethyrique » reste gérée par l'appelant, LDB 46). */
export function domainSeaFocusCritMiscastMajeure(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return atSea && enMerDesVents(spell, cat).some((m) => m?.focusCritMiscastMajeure === true);
}

/** Cieux (Azyr, MDG 11 l.13) : « +1 DR sur les Tests d'Incantation » en Violente tempête, « -1 DR » en Calme plat. */
export function domainSeaIncantationDR(spell: SpellDomainRef, atSea: boolean, wind: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (!atSea) return 0;
  const sm = entreeDe('domains', spell.domain?.id, cat)?.seaModifier;
  if (!sm) return 0;
  if (wind === VENT.tempete) return sm.incantationStormDR ?? 0;
  if (wind === VENT.calme) return sm.incantationCalmDR ?? 0;
  return 0;
}

/** Bête (Ghur, MDG 11 l.9) : « les Incantations et Focalisations critiques ainsi que les Maladresses se
 *  produisent à la fois sur les doubles et les résultats se terminant par un 0. » */
export function domainSeaWidensCritFumble(spell: SpellDomainRef, atSea: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return atSea && enMerDesVents(spell, cat).some((m) => m?.critFumbleOnTens === true);
}

/**
 * Modificateurs de DR propres au VENT du Domaine (`DomainData.windModifiers`) — hors mer
 * (`seaModifier`, MDG). Les huit Vents en portent une rubrique dans Les Vents de Magie :
 * `VDM 23 l.25-33` (Hysh, folio 55) · `VDM 29 l.21-27` (Chamon, 67) · `VDM 35 l.19-23` (Ghyran, 79)
 * `VDM 41 l.25-31` (Azyr, 91) · `VDM 47 l.19-23` (Ulgu, 103) · `VDM 53 l.19-23` (Shyish, 115)
 * `VDM 59 l.23-27` (Aqshy, 127) · `VDM 65 l.19-25` (Ghur, 139).
 *
 * POINT DE LECTURE UNIQUE de la donnée : `castTestDRModsInconditionnels` (`engine/magic`)
 * n'appelle que cette fonction, et aucun Domaine n'y est nommé.
 */
export type WindTest = 'incantation' | 'focalisation' | 'seconde-vue';

/** Une circonstance du monde que lit un Vent (`circonstancesDuVent`, `noyau/`), ou ce qui annule l'un de ses modificateurs (`cancelledBy.circumstance`,
 *  l'assistant qui chante pour un sorcier Lumineux). */
export type CirconstanceDuVent = z.output<typeof domainCircumstanceSchema>;

/** Delta de DR du Vent pour `test`, somme des modificateurs dont la circonstance tient et dont
 *  l'annulation ne tient pas. Un Domaine qui réunit des Vents (`plafondDeFocalisation`) lit à sa Focalisation combien
 *  sont en malus et combien en bonus (`ventsAffaiblis`). `recu` : le Sort au Domaine dont un prisme lui donne les circonstances
 *  (`sousLePrisme`), ce que son Vent porte en tout lieu lui restant. 0 si le Domaine n'a pas de rubrique de Vent. HEPG 38 l.7 ; VDM 21 l.154-166 */
export function domainWindDR(spell: SpellDomainRef, test: WindTest, circonstances: readonly CirconstanceDuVent[] = [], cat: Catalogue = catalogueDuProcessus(), recu: SpellDomainRef = spell): number {
  const domaine = entreeDe('domains', spell.domain?.id, cat);
  if (test === 'focalisation' && domaine?.ventsAffaiblis) {
    const parVent = (domaine.plafondDeFocalisation ?? []).map((id) => domainWindDR({ domain: { id } }, test, circonstances, cat));
    const palier = (n: number): number => Math.max(0, ...domaine.ventsAffaiblis!.filter((p) => n >= p.des).map((p) => p.dr));
    return palier(parVent.filter((dr) => dr > 0).length) - palier(parVent.filter((dr) => dr < 0).length);
  }
  const mods = [...(domaine?.windModifiers ?? []).filter((m) => !m.when), ...(entreeDe('domains', recu.domain?.id, cat)?.windModifiers ?? []).filter((m) => m.when)];
  let dr = 0;
  for (const m of mods) {
    if (!m.tests.includes(test)) continue;
    if (m.when && !m.when.some((c) => circonstances.includes(c))) continue;
    if (m.unless?.some((c) => circonstances.includes(c))) continue;
    if (m.cancelledBy && circonstances.includes(m.cancelledBy.circumstance)) continue;
    dr += m.dr;
  }
  return dr;
}
