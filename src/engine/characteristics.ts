/**
 * Calculs dérivés des Caractéristiques — Livre de base, chapitre Personnage.
 */
import { CHAR_KEYS, CharKey, Characteristics, Combatant, effectRef, type ActiveEffect, type MaximumDesBlessures } from './types';
import { isPrayerFamily } from './combatFeatures/types';
import type { CibleEnVue, CodexTarget } from './ruleRefs';
import { volatilsDeCarac, passiveCharLines, caracteristiqueTenueANul, sommeCharModsAdditifs, passiveMods, sommeAttrMods } from './trauma';
import type { PassiveMod } from './ops/passifs';
import { traitCharMods, traitCapability, isSwarm } from './traits/dispatch';
import { apportsDesTalents } from './talentsPossedes';
import { blessuresDeTaille, SizeCategory, woundsForSize, tailleCourante } from './size';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ModLine } from './combat';
import type { TraitList } from './statEntry';
import {
  armourPhysiqueAt,
  effetsDArmureContre,
  type ArmeMitigee,
  excedentDePA,
} from './armourBypass';
import { encumbrancePenalties, palierAtteint } from './encumbrance';
import { refDeRegle } from './reglesChiffrees';
import { cibleEnVue, refLabel } from '../data/schemas/catalogue/libelles';
import { effetsAgissants, malusTu, parLancement } from './suspension';
import { tableTotale } from '../lib/tableTotale';
import { caracteristiqueInexistante, type PorteurDeProfil } from './caracteristiqueInexistante';
import { liveMorphRef } from './formeDEmprunt';

/** Le malus `mod` (≤ 0) borné pour que `base + mod` ne descende pas sous `plancher`, sans relever une `base` déjà en
 *  dessous : `max(mod, min(0, plancher − base))`. EDO 82 l.21 ; LDB 61 l.38-39 ; CRB 085 l.41-42 */
export const malusAuPlancher = (mod: number, plancher: number, base: number): number => Math.max(mod, Math.min(0, plancher - base));

/** Le modificateur `mod` posé sur `base`, borné pour que la valeur obtenue ne descende pas sous `min` ni ne passe `max`,
 *  sans ramener une `base` déjà au-delà (`malusAuPlancher`). LDB 51 l.33 ; VDM 69 l.180 ; VDM 57 l.262 */
export function modEntreBornes(mod: number, { min, max }: { min?: number; max?: number }, base: number): number {
  if (mod < 0) return min === undefined ? mod : malusAuPlancher(mod, min, base);
  return max === undefined ? mod : Math.max(0, Math.min(mod, max - base));
}

/** Bonus de Caractéristique = chiffre des dizaines (ex. 37 → 3). */
export function bonus(value: number): number {
  return Math.floor(value / 10);
}

/** La Caractéristique `key` du profil de `c`, le +5 d'un Talent compris (« de départ », LDB 10 l.36 ; CRB 021 l.584) : sa
 *  valeur stockée, les `charMod` de ses Traits en direct (`liveTraits`) et de ses Talents acquis, au niveau borné
 *  (`apportsDesTalents`) ; 0 inexistante (`caracteristiqueInexistante`). Mutations, séquelles, maladies et effets actifs s'y ajoutent dans `effectiveChar`. */
export function caracDeProfil(
  c: Pick<Combatant, 'characteristics'> & PorteurDeProfil & Partial<Pick<Combatant, 'liveTraits' | 'talents'>>, key: CharKey, cat: Catalogue = catalogueDuProcessus(),
): number {
  if (caracteristiqueInexistante(c, key, cat)) return 0;
  return c.characteristics[key] + (traitCharMods(c.liveTraits, cat)[key] ?? 0) + (apportsDesTalents(c.talents ?? [], cat).caracteristiques[key] ?? 0);
}

/** `rendu` points de `key` revenus à `c` se retirent de ce que ses pertes ont encore à regagner. Mute `c`. LRCC 23 l.303 */
export function solderLesPertes(c: Combatant, key: CharKey, rendu: number): void {
  let solde = rendu;
  const restantes = (c.caracteristiquesPerdues ?? []).flatMap((perte) => {
    const pris = perte.characteristic === key ? Math.min(perte.reste, Math.max(0, solde)) : 0;
    solde -= pris;
    return perte.reste > pris ? [{ ...perte, reste: perte.reste - pris }] : [];
  });
  if (restantes.length) c.caracteristiquesPerdues = restantes;
  else delete c.caracteristiquesPerdues;
}

/** La Caractéristique initiale de `c` : celle de son profil (`caracDeProfil`), ses Augmentations (`charAdvances`) ôtées.
 *  LDB 10 l.36 ; CRB 021 l.584 */
export function caracInitiale(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): number {
  return caracDeProfil(c, key, cat) - (c.charAdvances?.[key] ?? 0);
}

/** Pool de NON-CUMUL d'une contribution, déduit de l'id STABLE de son entité source lu au catalogue :
 *  Prière → `priere:<id>` (LDB 40 l.19), Sort → `sort` (LDB 46 l.122), règle optionnelle → `regle:<id>` (GMB 23 l.23),
 *  autre catégorie → hors pool, sommée (LDB 14 l.93). */
export function poolDeNonCumul(ref: CodexTarget | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (ref?.category === 'reglesOptionnelles') return `regle:${ref.id}`;
  if (ref?.category !== 'spells') return undefined;
  return isPrayerFamily(entreeDe('spells', ref.id, cat)?.famille) ? `priere:${ref.id}` : 'sort';
}

/** Pool d'un effet actif (`poolDeNonCumul` de son entité source). */
export function effectPool(e: ActiveEffect, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return poolDeNonCumul(effectRef(e) ?? (e.spell ? { category: 'spells', id: e.spell.spellId } : undefined), cat);
}

/** `c` est-il sans la Caractéristique `key` en ce moment : elle n'existe pas à son profil (`caracteristiqueInexistante`), et
 *  la forme qu'il emprunte (`liveMorphRef`) ne la lui donne pas ? VDM 69 l.221 */
export const caracteristiqueAbsente = (c: Combatant, key: CharKey, cat: Catalogue): boolean =>
  caracteristiqueInexistante(c, key, cat) && typeof entreeDe('creatures', liveMorphRef(c), cat)?.char[key] !== 'number';

interface VolatileEntry { label: string; value: number; ref?: CibleEnVue; pool?: string; lancement?: string }

/** Contributions VOLATILES étiquetées RETENUES pour une Caractéristique — source UNIQUE de
 *  `effectiveChar` (leur Σ) et de `volatileCharLines` (leur affichage, issue #202). Un pool ne garde que
 *  son meilleur bonus et sa pire pénalité (`effectPool`) ; le reste — effets hors pool, passifs
 *  volatils (traumatisme, faim, effet…, `traumaCharPenaltiesLabeled`) — est retenu en entier. Sépare la BASE
 *  (permanente : `characteristics` + `passiveCharSum`) des contributions volatiles ; l'Agilité y ajoute son malus
 *  d'Encombrement, hors pool (`chargeSurLAgilite`). `mods` : `passiveMods(c, cat)`. */
function volatileCharEntries(c: Combatant, key: CharKey, retenu: (e: ActiveEffect) => boolean, cat: Catalogue, mods: readonly PassiveMod[]): VolatileEntry[] {
  if (caracteristiqueAbsente(c, key, cat) || caracteristiqueTenueANul(mods, key)) return [];
  const retenues = volatilesHorsCharge(c, key, retenu, cat, mods);
  if (key !== 'agilite') return retenues;
  const charge = chargeSurLAgilite(c, retenues, cat, mods);
  if (!charge) return retenues;
  const regle = refDeRegle('encombrement');
  return [...retenues, { label: refLabel('regles', regle, undefined, cat), value: charge, ref: regle, pool: undefined }];
}

/** `volatileCharEntries` sans le malus d'Encombrement. */
function volatilesHorsCharge(c: Combatant, key: CharKey, retenu: (e: ActiveEffect) => boolean, cat: Catalogue, mods: readonly PassiveMod[]): VolatileEntry[] {
  // Effet actif : son `label` propre + son renvoi (`effectRef`) — MÊME règle que les passifs (#1153).
  const entries: VolatileEntry[] = effetsAgissants(c).filter((e) => e.characteristic === key && retenu(e) && !malusTu(c, key, e.bonus))
    .map((e) => ({ label: e.label, value: e.bonus, ref: cibleEnVue(effectRef(e)), pool: effectPool(e, cat), lancement: e.lancement }));
  entries.push(...volatilsDeCarac(mods, key, cat).map((p) => ({ label: p.label, value: p.mod, ref: p.ref, pool: poolDeNonCumul(p.src, cat) })));
  return retenirParPool(entries);
}

/** Malus d'Encombrement de l'Agilité de `c`, borné par le plancher du palier (`agilityFloor`) sur l'Agilité sans ce malus
 *  (base et contributions `horsCharge`). LDB 61 l.38-39 ; CRB 085 l.41-42, l.47 */
function chargeSurLAgilite(c: Combatant, horsCharge: readonly VolatileEntry[], cat: Catalogue, mods: readonly PassiveMod[]): number {
  if (palierAtteint(c, cat) === 0) return 0;
  const { agilityPenalty, agilityFloor } = encumbrancePenalties(c, cat);
  if (!agilityPenalty || agilityFloor == null) return agilityPenalty;
  const sansCharge = horsCharge.reduce((s, e) => s + e.value, c.characteristics.agilite + sommeCharModsAdditifs(c, mods, 'agilite'));
  return malusAuPlancher(agilityPenalty, agilityFloor, sansCharge);
}

/** Le malus d'Encombrement que porte l'Agilité effective de `c` (`effectiveChar`). LDB 61 l.38-39 ; CRB 085 l.41-42 */
export function malusDAgiliteDEncombrement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const mods = passiveMods(c, cat);
  return chargeSurLAgilite(c, volatilesHorsCharge(c, 'agilite', () => true, cat, mods), cat, mods);
}

/** Contributions RETENUES d'une liste à pools de non-cumul : chaque pool garde son meilleur bonus et sa
 *  pire pénalité (`poolDeNonCumul`), sommés sur leur lancer (`parLancement`) ; hors pool, tout est retenu (LDB 14 l.93). Les nulles tombent. */
export function retenirParPool<T extends { value: number; pool?: string; lancement?: string }>(entries: readonly T[]): T[] {
  const retained: T[] = [];
  const pools = new Map<string, T[]>();
  for (const e of entries) {
    if (!e.value) continue;
    if (e.pool == null) retained.push(e);
    else pools.set(e.pool, [...(pools.get(e.pool) ?? []), e]);
  }
  for (const members of pools.values()) {
    for (const signe of [1, -1]) {
      const total = (lancer: readonly T[]): number => lancer.reduce((s, e) => s + e.value * signe, 0);
      retained.push(...parLancement(members.filter((e) => e.value * signe > 0)).reduce((a, b) => (total(b) > total(a) ? b : a), []));
    }
  }
  return retained;
}

/** BASE + contributions volatiles retenues (`volatileCharEntries`) des effets actifs que `retenu` garde,
 *  écartés AVANT les pools de non-cumul. `mods` : `passiveMods(c, cat)`. */
function charRetenue(c: Combatant, key: CharKey, retenu: (e: ActiveEffect) => boolean, cat: Catalogue, mods: readonly PassiveMod[]): number {
  // Mutations de Corruption (LDB 19) : modifs PERMANENTES de la caractéristique (« +5 Force », « -10
  // Sociabilité »…) — s'ajoutent à la BASE via le collecteur passif unifié (kind `intrinseque`, sommé).
  const base = caracteristiqueInexistante(c, key, cat) ? 0 : c.characteristics[key] + sommeCharModsAdditifs(c, mods, key);
  return volatileCharEntries(c, key, retenu, cat, mods).reduce((s, e) => s + e.value, base);
}

/** Valeur effective d'une Caractéristique : tous les effets actifs (`charRetenue`). */
export function effectiveChar(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): number {
  return charRetenue(c, key, () => true, cat, passiveMods(c, cat));
}

/** La Caractéristique `key` de `c` sans les effets actifs du pool de non-cumul `pool` : celle qu'un modificateur de ce pool
 *  vient changer. LDB 46 l.122 */
export function caracHorsDuPool(c: Combatant, key: CharKey, pool: string | undefined, cat: Catalogue): number {
  return charRetenue(c, key, (e) => pool === undefined || effectPool(e, cat) !== pool, cat, passiveMods(c, cat));
}

/** La valeur effective de chaque Caractéristique de `c` (`effectiveChar`). */
export function caracteristiquesEffectives(c: Combatant, cat: Catalogue): Record<CharKey, number> {
  const mods = passiveMods(c, cat);
  return tableTotale(CHAR_KEYS, (k) => charRetenue(c, k, () => true, cat, mods));
}

/** Part PASSIVE du Bonus de Force de `c` : Σ des passifs `sbBonus`. LDB 21 l.33 */
export function bonusPassifDeForce(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return sommeSbBonus(passiveMods(c, cat));
}

/** `bonusPassifDeForce` repliée sur la liste `mods` déjà collectée pour le porteur (`passiveMods`). */
function sommeSbBonus(mods: readonly PassiveMod[]): number {
  return mods.reduce((n, m) => n + (m.op.op === 'sbBonus' ? m.op.amount : 0), 0);
}

/** Bonus de la Caractéristique `k` de valeur `valeur`, plus `passifDeForce()` pour la Force (`bonusDe`). LDB 21 l.33 */
function bonusAvecPassifDeForce(k: CharKey, valeur: number, passifDeForce: () => number): number {
  return bonus(valeur) + (k === 'force' ? passifDeForce() : 0);
}

/** Bonus de la Caractéristique `k` de `c`, lue par `lire` (défaut : `effectiveChar`) ; la Force y ajoute sa
 *  part passive (`bonusPassifDeForce`). SOURCE UNIQUE de tout lecteur d'un Bonus de Caractéristique d'un
 *  combattant. LDB 21 l.33 */
export function bonusDe(
  c: Combatant,
  k: CharKey,
  lire: ((k: CharKey) => number) | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  return bonusAvecPassifDeForce(k, lire ? lire(k) : effectiveChar(c, k, cat), () => bonusPassifDeForce(c, cat));
}

/** Bonus de Force de `c` (`bonusDe`) : Dégâts, Portée `{bf}`, fiche, IA. LDB 21 l.33 */
export function bonusDeForce(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return bonusDe(c, 'force', undefined, cat);
}

/** Le Bonus de Force de `c` tel que les Dégâts d'une arme le lisent (`effectiveWeaponDamage`) : total, et
 *  part passive pour un Indice qui inclut déjà le BF. LDB 21 l.33 ; LDB 85 l.35 */
export function forceDuPorteur(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { bf: number; passif: number } {
  return { bf: bonusDeForce(c, cat), passif: bonusPassifDeForce(c, cat) };
}

/** Caractéristique qui entre dans le recalcul des Blessures max : sans les effets `blessuresAuTotal` (#3060).
 *  `mods` : `passiveMods(c, cat)`. */
function charDesBlessures(c: Combatant, key: CharKey, cat: Catalogue, mods: readonly PassiveMod[]): number {
  return charRetenue(c, key, (e) => !e.blessuresAuTotal, cat, mods);
}

/** Lignes ÉTIQUETÉES des contributions volatiles retenues (issue #202 — affichage dans la modale
 *  d'attaque). `famille: 'jet'` : hors table des Difficultés de Combat (`LDB 14 l.48`) — ces valeurs
 *  vivent dans `effectiveChar`, aucun plafond de combinaison. */
export function volatileCharLines(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return volatileCharEntries(c, key, () => true, cat, passiveMods(c, cat)).map((e) => ({ label: e.label, value: e.value, famille: 'jet', ref: e.ref }));
}

/** Lignes ÉTIQUETÉES de tout ce qui porte la Caractéristique `key` de `c` au-delà de son profil
 *  (`characteristics`) : ses passifs additifs (`passiveCharLines`), puis ses contributions volatiles retenues
 *  (`volatileCharLines`) ; leur Σ fait `effectiveChar` moins le profil. MyEdO/game#5815 */
export function charModLines(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return [...(caracteristiqueInexistante(c, key, cat) ? [] : passiveCharLines(c, key, cat)), ...volatileCharLines(c, key, cat)];
}

/** `attaque` : l'arme de l'attaque mitigée, qui retient les PA d'effet réservés à son type ou à sa matière (`apContre`) ; absent, hors
 *  attaque d'arme, ils ne comptent pas. LDB 47 ; VDM 32 ; LDB 85 l.39 ; LDB 48 l.134. */
export function effectiveArmourAt(
  c: Combatant, location: keyof Combatant['armour'], cat: Catalogue = catalogueDuProcessus(), attaque?: ArmeMitigee,
): number {
  let ap = armourPhysiqueAt(c, location, cat);
  for (const e of effetsDArmureContre(c, attaque)) if (!e.apNonCumules) ap += (e.apAll ?? 0) + (e.apAt?.[location] ?? 0);
  ap += excedentDePA(c, location, attaque, cat);
  // Plancher 0 du TOTAL : un `apAll`/`apAt` NÉGATIF (op `ap` de retrait — VDM 33) érode l'armure portée
  // sans jamais la rendre négative.
  return Math.max(0, ap);
}

/** Points de Blessure d'un profil (`woundsForSize`) : LDB 06 l.49, LDB 85 l.391-401, CRB 115 l.262-272 ; `traits` : LDB 85 l.142
 *  (Fabriqué), LDB 85 l.130 (Endurant), ADE3 68 l.9, l.35, l.37 (`bonusWoundsBFM`). */
export function maxWounds(
  chars: Characteristics, size: SizeCategory = 'moyenne', traits: TraitList | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): number {
  return blessuresDesBonus((k) => bonus(chars[k]), size, traits, cat);
}

/** Points de Blessure d'après les Bonus `b` du porteur (`maxWounds`). */
function blessuresDesBonus(b: (k: CharKey) => number, size: SizeCategory, traits: TraitList | undefined, cat: Catalogue): number {
  const parLaForce = traitCapability(traits, 'woundsUseForce', cat);
  const bonusDe = (k: CharKey): number => b(parLaForce && k === 'force-mentale' ? 'force' : k);
  const { termes } = blessuresDeTaille(size, cat);
  const sansBfm = termes.some((t) => t.bonus) && !termes.some((t) => t.bonus === 'force-mentale');
  const avantTaille = (traitCapability(traits, 'bonusWoundsBE', cat) ? bonusDe('endurance') : 0) + (sansBfm && traitCapability(traits, 'bonusWoundsBFM', cat) ? bonusDe('force-mentale') : 0);
  return woundsForSize(bonusDe, size, cat, avantTaille);
}

/** Parts du maximum des Blessures (LDB 06 l.682, LDB 10 l.382, LDB 48 l.23, LDB 71 l.20, LDB 85 l.253) :
 *  `derive` (`maxWounds` sur `charDesBlessures`, à `tailleCourante`), `facteur` (`facteurDesBlessures`), `plats`
 *  (`attrMod{wounds}` de `passiveMods` et des effets actifs). `passiveMods` collecté une fois par évaluation (#5982). */
function partsDesBlessures(c: Combatant, cat: Catalogue): { derive: number; facteur: number; plats: number } {
  const mods = passiveMods(c, cat);
  const lire = (k: CharKey): number => charDesBlessures(c, k, cat, mods);
  const bonusDuPorteur = (k: CharKey): number => bonusAvecPassifDeForce(k, lire(k), () => sommeSbBonus(mods));
  const effets = effetsAgissants(c).reduce((s, e) => s + (e.attrMods?.wounds ?? 0), 0);
  return {
    derive: blessuresDesBonus(bonusDuPorteur, tailleCourante(c), c.traits, cat),
    facteur: facteurDesBlessures(c.traits, cat),
    plats: sommeAttrMods(mods, 'wounds', { carac: lire, bonusDe: bonusDuPorteur }, cat) + effets,
  };
}

/** Facteur des Blessures que les Traits `traits` donnent : celui d'une Nuée, 1 sinon. LDB 85 l.253 */
export const facteurDesBlessures = (traits: TraitList | undefined, cat: Catalogue = catalogueDuProcessus()): number => (isSwarm(traits, cat) ? 5 : 1);

/** Maximum des Blessures (#1463) : `(derive + wounds.ecart) × facteur + plats` (`partsDesBlessures`), entier : l'écart d'une
 *  Nuée est une fraction de son facteur. */
export function effectiveMaxWounds(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { derive, facteur, plats } = partsDesBlessures(c, cat);
  return Math.round((derive + c.wounds.ecart) * facteur) + plats;
}

/** Blessures d'une créature type de la Nuée `c` : son maximum hors du facteur de Nuée (`partsDesBlessures`). LDB 85 l.253 */
export function blessuresDUneCreatureType(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { derive, plats } = partsDesBlessures(c, cat);
  return derive + c.wounds.ecart + plats;
}

/**
 * Réconciliation des Blessures (LDB 06 l.682, LDB 48 l.23) : `wounds.max` recalé sur `effectiveMaxWounds`.
 * Les Points perdus se conservent, plancher 0 (LDB 48 l.27) : la part perdue sous 0 par une baisse du
 * maximum reste dans `perduesSousZero` tant que le courant est 0, et s'éteint dès qu'il remonte au-dessus.
 * PURE et IDEMPOTENTE : rend l'objet `wounds` reçu quand rien ne bouge.
 * En jeu, la seule porte est `reconcilierLesBlessures` (`engine/conditions.ts`), qui dit la baisse du courant ;
 * hors jeu, la naissance et l'achat d'une progression (`pnjDeCarriere.ts`, `noyau/partyFlow.ts`, `noyau/monde/spawn.ts`),
 * la fiche qui se dérive avec ses mutations et ses effets (`rapprocherDesMutations`, `reposerLesEffetsActifs`)
 * et toute écriture de l'état (`noyau/transitionDuJeu.ts`).
 */
export function blessuresReconciliees(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant['wounds'] {
  const w = c.wounds;
  const max = effectiveMaxWounds(c, cat);
  const sousZero = w.current > 0 ? 0 : w.perduesSousZero ?? 0;
  if (Object.is(max, w.max) && sousZero === (w.perduesSousZero ?? 0)) return w;
  const perdues = w.max - w.current + sousZero;
  return pose(max, Math.max(0, max - perdues), w.ecart, Math.max(0, perdues - max), w.deFeu);
}

/** Écrit `blessures` sur `c`, sans fait : une naissance, la reprise d'une fiche gardée, un soin annulé avant d'être dit. MyEdO/game#6884 */
export function poserLesBlessures(c: Pick<Combatant, 'wounds'>, blessures: Combatant['wounds']): void {
  (c as { wounds: Combatant['wounds'] }).wounds = blessures;
}

/** Les Blessures perdues de `c` que le feu lui a prises (`Combatant.wounds.deFeu`), bornées à celles qui lui manquent.
 *  LDB 85 l.298 ; CRB 115 l.202 */
export const blessuresDeFeu = (c: Pick<Combatant, 'wounds'>): number => Math.min(c.wounds.deFeu ?? 0, Math.max(0, c.wounds.max - c.wounds.current));

/** Rabat le relevé des Blessures de feu de `c` sur celles qui lui manquent encore : un soin ordinaire rend d'abord les
 *  autres (valeur maison). */
export function bornerLesBlessuresDeFeu(c: Combatant): void {
  if (c.wounds.deFeu === undefined) return;
  const { deFeu: _, ...reste } = c.wounds;
  const n = blessuresDeFeu(c);
  poserLesBlessures(c, n ? { ...reste, deFeu: n } : reste);
}

/** Blessures d'un porteur NÉ, son profil en main : au maximum dérivé (`ecart` 0), ou à `maximum` imprimé
 *  (B explicite d'un statbloc, coque, Puissance), l'écart posé dans l'unité de `derive` (`partsDesBlessures`). */
export function blessuresPosees(
  c: Omit<Combatant, 'wounds'>,
  maximum: number | undefined = undefined,
  restantes: number | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant['wounds'] {
  const { derive, facteur, plats } = partsDesBlessures({ ...c, wounds: pose(0, 0, 0, 0) }, cat);
  const max = maximum ?? derive * facteur + plats;
  return pose(max, restantes ?? max, (max - plats) / facteur - derive, 0);
}

const pose = (max: number, current: number, ecart: number, perduesSousZero: number, deFeu = 0): Combatant['wounds'] =>
  ({ current, max: maximumDe(max), ecart, ...(perduesSousZero ? { perduesSousZero } : {}), ...(deFeu ? { deFeu } : {}) });

const maximumDe = (n: number): MaximumDesBlessures =>
  // eslint-disable-next-line murs/marques -- #1463 : l'unique cast de ce module — forger la marque EST le corps de métier de `blessuresPosees` et `blessuresReconciliees`.
  n as MaximumDesBlessures;

/** Donne à `c` les acquis propres de `modele`, sans ses effets portés : Caractéristiques, Mouvement, Blessures, Compétences,
 *  Talents et Sorts (`summon.acquis`). ADE3 56 l.65-79 */
export function prendreLesAcquis(c: Combatant, modele: Combatant): void {
  const { characteristics, movement, wounds, skills, talents, spells } = modele;
  Object.assign(c, structuredClone({ characteristics, movement, wounds, skills, talents, spells }));
}
