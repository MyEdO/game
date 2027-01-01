/** LDB 62 l.133, l.260 */
import type { Combatant, Weapon, WeaponEnchant, ArmourBypass, WeaponRangeSpec, AmmoRangeMod } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import type { ConsequenceDeManiement, TrappingResolver } from '../data/schemas/trappings.types';
import type { QualityRef } from '../data/schemas/grammaire/reference';
import { appliquerAtoutOptionnel } from './atoutsOptionnels';
import { t } from '../i18n';
import { sansAugmentationDuGroupe, type ManiementRetenu } from './weaponGroup';
import type { TriggeredEffect } from './flowCore';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { valeurSansTirage } from './formule';
import { groupesDe, groupMatch, type PorteurDeGroupes } from './groups';
import { isUnbreakable, qualiteACapacite, resolveQualities } from './qualities/dispatch';
import { groupeDeLArme, qualityInstance } from '../data/schemas/catalogue/objets';
import { longerThanShort } from './engagement';

/** LDB 60 l.30 */
function effectiveDamageTaken(w: Pick<Weapon, 'damageTaken' | 'qualities'>, cat: Catalogue): number {
  return Math.max(0, (w.damageTaken ?? 0) - (qualiteACapacite(w, 'encaisse', cat)?.indice ?? 0));
}

/** LDB 62 l.133 ; LDB 85 l.35 ; LDB 21 l.33 ; Lustria 38 l.31 */
export function effectiveWeaponDamage(
  w: Weapon,
  force: { bf: number; passif: number },
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const d = w.damage;
  const usesBF = 'plusBF' in d && d.plusBF;
  const passif = 'bfInclus' in d && d.bfInclus ? force.passif : 0; // LDB 85 l.35 ; LDB 21 l.33
  const flat = 'flat' in d ? d.flat : 0;
  const dt = effectiveDamageTaken(w, cat);
  const reduced = flat >= 0 ? Math.max(0, flat - dt) : flat;
  const salve = qualiteACapacite(appliquerAtoutOptionnel(w, undefined, cat), 'salvo', cat)?.qualite.caps?.salvo?.damage ?? 0;
  return Math.max(0, (usesBF ? force.bf : 0) + passif + reduced + salve);
}

/** Portée d'arme EFFECTIVE en mètres (MIROIR de `effectiveWeaponDamage` pour les Dégâts) : résout une
 *  `WeaponRangeSpec` non résolue avec le BF du porteur. `number` (mètres fixes) → lui-même ; `{ bf }`
 *  (arme de jet) → `BF * bf` ; null/undefined (pas de Portée) → null. Appelée AUX SITES d'usage (combat :
 *  bandes de portée ; affichage : récap/Codex), jamais stockée — dynamique au BF courant. `strBonus` peut
 *  être un fournisseur PARESSEUX (`() => BF`) : il n'est évalué QUE pour une Portée `{bf}` — une Portée
 *  fixe n'exige donc PAS le BF (ni les caractéristiques) du porteur. */
export function effectiveRange(range: WeaponRangeSpec | null | undefined, strBonus: number | (() => number)): number | null {
  if (range == null) return null;
  if (typeof range === 'number') return range;
  return (typeof strBonus === 'function' ? strBonus() : strBonus) * range.bf;
}

/** Applique le modificateur de la MUNITION sélectionnée à la Portée déjà résolue de l'arme (mètres, LDB 62
 *  colonne « Portée ») : `{ facteur }` → `round(rangeM * facteur)` (« Moitié de l'arme » = ×0.5) ; `{ add }` →
 *  `max(0, rangeM + add)` (± mètres) ; mod absent/null OU arme sans Portée (`rangeM` null) → inchangé. */
export function applyAmmoMod(rangeM: number | null, mod: AmmoRangeMod | null | undefined): number | null {
  if (rangeM == null || mod == null) return rangeM;
  return 'facteur' in mod ? Math.round(rangeM * mod.facteur) : Math.max(0, rangeM + mod.add);
}

/** Portée EFFECTIVE de l'arme avec la munition sélectionnée : `applyAmmoMod(effectiveRange(weapon.range,
 *  strBonus), ammoMod)`. SOURCE UNIQUE pour les sites combat (bandes de portée) — le BF reste paresseux. */
export function effectiveWeaponRange(weapon: { range?: WeaponRangeSpec | null }, ammoMod: AmmoRangeMod | null | undefined, strBonus: number | (() => number)): number | null {
  return applyAmmoMod(effectiveRange(weapon.range, strBonus), ammoMod);
}

/**
 * Replie les ALTÉRATIONS d'une arme (op `augmentWeapon` / arme invoquée) dans son profil de combat :
 * Atouts ajoutés (Magique → `estMagique` → touche l'Éthéré ; Percutante…), bonus de Dégâts (ajouté
 * au `flat` de la `WeaponDamageSpec`), ignorance de PA, effets « à la touche » (→ `w.onHitEffects`, lus par
 * `effectsOf`), et — sens DÉGRADANT (VDM 33, *Défaut*) — qualités retirées (`removeQualities`/`removeType`),
 * passifs d'arme conférés (`passive`) et neutralisation des enchantements pré-existants (`suppressEnchants`).
 * Appelé par `recomputeLoadout` → l'arme dérivée `c.weapons` est DÉJÀ altérée, donc visible partout
 * (récap, popover, preview) ET appliquée à la résolution. Sans altération : arme inchangée.
 */
export function applyEnchants(w: Weapon, enchants: Omit<WeaponEnchant, 'id'>[]): Weapon {
  if (!enchants.length) return w;
  // VDM 28-33
  const live = enchants.some((e) => e.suppressEnchants) ? enchants.filter((e) => e.suppressEnchants) : enchants;
  const out: Weapon = { ...w, qualities: [...(w.qualities ?? [])] };
  let dmgPlus = 0;
  let fixes: number | undefined;
  const onHit: TriggeredEffect[] = [...(w.onHitEffects ?? [])];
  const passive: OpPassive[] = [...(w.passive ?? [])];
  const removed = new Set(w.removedQualities ?? []);
  for (const e of live) {
    for (const id of e.addQualities ?? []) if (!out.qualities.some((x) => x.id === id)) out.qualities.push({ id }); // addQualities = ids (valueless)
    for (const id of e.removeQualities ?? []) removed.add(id);
    dmgPlus += e.damageBonus ?? 0;
    fixes = e.damage ?? fixes;
    if (e.onHitEffects?.length) onHit.push(...e.onHitEffects);
    if (e.passive?.length) passive.push(...e.passive);
  }
  // Retraits : les ids partent d'ici, le TYPE (Atout/Défaut) est résolu PAR LE REGISTRE au point de fusion
  // (`resolveQualities`, engine/qualities/dispatch) — qui voit AUSSI les qualités de FAMILLE du Groupe.
  const types = [...new Set(live.map((e) => e.removeType).filter((t): t is 'atout' | 'defaut' => t != null))];
  if (removed.size) out.removedQualities = [...removed];
  if (types.length) out.removedTypes = [...new Set([...(w.removedTypes ?? []), ...types])];
  if (live.some((e) => e.empirerLesDefauts)) out.defautsEmpires = true;
  const severite = live.reduce((n, e) => n + (e.severiteDesCritiques ?? 0), 0);
  if (severite) out.severiteDesCritiques = severite;
  const enPlus = live.reduce((n, e) => n + (e.allongeEnPlus ?? 0), 0);
  if (enPlus) out.allongeEnPlus = enPlus;
  if (live.some((e) => e.allongeAEgalite)) out.allongeAEgalite = true;
  if (fixes !== undefined) out.damage = { plusBF: true, flat: fixes }; // CRB 071 l.195
  if (dmgPlus > 0 && 'flat' in out.damage) out.damage = { ...out.damage, flat: out.damage.flat + dmgPlus };
  const bypasses = live.map((e) => e.bypass).filter((b): b is ArmourBypass => b != null);
  if (bypasses.length) out.bypass = bypasses.includes('all') ? 'all' : bypasses[bypasses.length - 1]; // 'all' prime
  if (live.some((e) => e.paEnDegats)) out.paEnDegats = true;
  if (onHit.length) out.onHitEffects = onHit;
  if (passive.length) out.passive = passive;
  return out;
}

/** LDB 62 l.133 */
export function isImprovised(
  w: Pick<Weapon, 'damage' | 'damageTaken' | 'qualities'>,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  if (!('flat' in w.damage)) return false; // « Spécial » (literal) et « – » (aucun) : jamais improvisé
  const flat = w.damage.flat;
  const dt = effectiveDamageTaken(w, cat);
  return dt > 0 && flat >= 0 && flat - dt <= 0;
}

/** LDB 62 l.31, l.58, l.133 ; ADE II 29 l.140 */
export function improvisedProfile(
  w: Weapon,
  resolveTrapping: TrappingResolver | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Weapon {
  const t = resolveTrapping === undefined
    ? entreeDe('trappings', 'arme-improvisee', cat)
    : resolveTrapping('arme-improvisee');
  if (!t?.damage) throw new Error('improvisedProfile : entrée de catalogue « arme-improvisee » absente ou sans profil d’arme (src/data/trappings.json).');
  return {
    ...w,
    passifDArme: undefined,
    onHitEffects: undefined,
    damage: { ...t.damage },
    qualities: (t.qualities ?? []).map(qualityInstance),
    ...(w.atoutOptionnel !== undefined ? { atoutOptionnel: undefined, atoutsPayants: undefined } : {}),
    reach: t.reach ?? undefined,
    damageTaken: 0,
    noFamilyQualities: true,
  };
}

/** Contexte d'usage d'une arme — règles d'arme CONTEXTUELLES de Groupe (LDB 62), dérivé de l'attaquant
 *  au moment où l'arme est liée à l'attaque (cf. `firedWeapon`). */
export interface WeaponContext {
  /** L'attaquant a Chargé ce Round (`Combatant.chargedThisTurn`). */
  charged?: boolean;
  /** L'attaquant est monté (`Combatant.mountId`). */
  mounted?: boolean;
  /** L'attaquant manie l'arme sans Augmentation dans la Spé de son Groupe (`manieSansAugmentation`). LDB 62 l.137 ;
   *  CRB 086 l.19 */
  sansAugmentation?: boolean;
  /** LDB 62 l.174 */
  auContact?: boolean;
  /** ADE II 29 l.140 */
  improvised?: boolean;
  /** ADE II 12 l.75 ; #476 */
  harpoonRopeCut?: boolean;
  /** AA 53 l.11, AA 57 l.46, AA 59 l.7 */
  maniement?: ManiementRetenu;
  /** AA 78 l.15 ; ZI 44 l.55 */
  sansEquipe?: boolean;
  /** Celui que l'arme frappe, dont les Groupes ouvrent les `contre`. EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33 */
  cible?: PorteurDeGroupes;
  /** Les Atouts que le porteur donne à ses armes improvisées. CRB 021 l.640 */
  atoutsDesImprovisees?: readonly QualityRef['id'][];
  /** Les Défauts de l'arme que le porteur ignore. CRB 021 l.302 */
  defautsIgnores?: readonly string[];
  /** Les Qualités que l'arme gagne sur ce coup (`confereDesQualites`). EER 010 l.539 ; DPG 21 l.91 */
  qualitesConferees?: readonly QualityRef[];
  /** Les passifs que l'arme reçoit (`armureIgnoreeEnPlus`). DPG 21 l.91 */
  passifsConferes?: readonly OpPassive[];
  /** Les Atouts de l'arme dont le porteur relève l'Indice. DPG 21 l.179 */
  atoutsReleves?: readonly QualityRef[];
}

/** AA 78 l.15 ; ZI 44 l.55 */
export function sansEquipe(presents: number): boolean {
  return presents <= 1;
}

/** Les retraits de qualités `o`, dits au joueur : « −Pointue », « tous ses Atouts disparaissent ». */
export function retraitsDits(
  o: Pick<WeaponEnchant, 'removeQualities' | 'removeType' | 'empirerLesDefauts'>,
  cat: Catalogue = catalogueDuProcessus(),
): string[] {
  return [
    ...(o.removeQualities ?? []).map((id) => `−${qualityRefLabel({ id }, cat)}`),
    ...(o.removeType ? [t(o.removeType === 'atout' ? 'op.frag.atoutsPerdus' : 'op.frag.defautsPerdus')] : []),
    ...(o.empirerLesDefauts ? [t('op.frag.defautsEmpires')] : []),
  ];
}

/** `w` sous la conséquence `c` d'un maniement ou d'un tir sans équipe : ses qualités de même id remplacées par
 *  `qualites`, ses retraits (`removedQualities`, `removedTypes`) étendus, ses Dégâts décalés de `damageBonus` ; `w` tel
 *  quel sans conséquence. Le DR de `c` pèse sur le Test (`attackModifiers`). AA 53 l.11 ; AA 57 l.46 ; AA 59 l.7 ;
 *  AA 78 l.15 ; ZI 44 l.55 ; LDB 62 l.137 ; CRB 086 l.19 ; CRB 086 l.98 */
export function armeSousLaConsequence(w: Weapon, c: ConsequenceDeManiement | undefined): Weapon {
  if (!c || (!c.qualities?.length && !c.removeQualities?.length && !c.removeType && !c.damageBonus)) return w;
  const remplacees = c.qualities ?? [];
  return {
    ...w,
    ...(remplacees.length ? { qualities: [...w.qualities.filter((q) => !remplacees.some((r) => r.id === q.id)), ...remplacees.map(qualityInstance)] } : {}),
    ...(c.removeQualities?.length ? { removedQualities: [...new Set([...(w.removedQualities ?? []), ...c.removeQualities])] } : {}),
    ...(c.removeType ? { removedTypes: [...new Set([...(w.removedTypes ?? []), c.removeType])] } : {}),
    ...(c.damageBonus && 'flat' in w.damage ? { damage: { ...w.damage, flat: w.damage.flat + c.damageBonus } } : {}),
  };
}

/** Ce que l'attaque gratuite `op` d'`auteur` ajoute à son arme (`armeSousLaConsequence`) : ses Dégâts et ses Qualités. TOS 29 ;
 *  HEPG 30 l.33 */
export const supplementDeLaFrappe = ({ bonusDegats, qualities: qualites }: Pick<Extract<GameOp, { op: 'grantFreeAttack' }>, 'bonusDegats' | 'qualities'>, auteur: Combatant, cat: Catalogue): ConsequenceDeManiement => ({
  ...(bonusDegats === undefined ? {} : { damageBonus: valeurSansTirage(bonusDegats, auteur, cat) }),
  ...(qualites ? { qualities: qualites.map((id) => ({ id })) } : {}),
});

/** L'arme `w` s'emploie-t-elle comme improvisée dans le contexte `ctx`. LDB 62 l.58, l.133, l.174 ; AA 53 l.23 ;
 *  ADE II 29 l.140 ; CRB 086 l.23 */
function sEmploieImprovisee(w: Weapon, ctx: WeaponContext | undefined, cat: Catalogue): boolean {
  if (isImprovised(w, cat)) return true;
  if (ctx?.charged === false && w.capabilities?.improvisedWithoutCharge) return true;
  const groupe = entreeDe('weaponGroups', groupeDeLArme(w, cat), cat);
  if (ctx?.mounted === false && w.hands !== 2 && !ctx.maniement?.aPied && groupe?.kind === 'weapon' && groupe.improviseeAPied) return true;
  return !!(ctx?.auContact && longerThanShort(w)) || !!ctx?.improvised;
}

/** L'arme employée `arme` dans le contexte `ctx`, et ce que son porteur en change. LDB 62 l.58/133/137/145/174/182/186 ;
 *  AA 53 l.11 ; AA 53 l.23 ; AA 57 l.46 ; AA 59 l.7 ; ADE II 12 l.75 ; AA 78 l.15 ; ZI 44 l.55 ; CRB 086 l.19 ; CRB 086 l.23 ; CRB 086 l.27 ; CRB 086 l.31 ;
 *  CRB 021 l.302, l.640 ; EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33 ; DPG 21 l.179 */
export function effectiveWeapon(arme: Weapon, ctx: WeaponContext | undefined, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const employee = armeEmployee(arme, ctx, cat);
  const improvisee = !!ctx?.atoutsDesImprovisees?.length && (employee.improvisee || !!entreeDe('trappings', arme.trappingId, cat)?.improvised);
  const gagnees = [...(ctx?.qualitesConferees ?? []), ...(improvisee ? ctx.atoutsDesImprovisees!.map((id) => ({ id })) : []), ...(ctx?.atoutsReleves ?? [])];
  const w = armeSousLaConsequence(employee.arme, {
    ...(gagnees.length ? { qualities: gagnees } : {}),
    ...(ctx?.defautsIgnores?.length ? { removeQualities: [...ctx.defautsIgnores] } : {}),
  });
  return ctx?.passifsConferes?.length ? { ...w, passive: [...(w.passive ?? []), ...ctx.passifsConferes] } : w;
}

function armeEmployee(arme: Weapon, ctx: WeaponContext | undefined, cat: Catalogue): { arme: Weapon; improvisee: boolean } {
  const profil = appliquerAtoutOptionnel(arme, undefined, cat);
  const servie = ctx?.sansEquipe ? armeSousLaConsequence(profil, profil.perteSansEquipe) : profil;
  const cible = ctx?.cible;
  const w = cible
    ? [servie.contre, ...resolveQualities(servie, cat).map((q) => q.data?.contre)]
      .filter((c) => c?.onlyGroups.some((g) => groupMatch(g, groupesDe(cible, cat), cat)))
      .reduce<Weapon>((arme, c) => armeSousLaConsequence(arme, c), servie)
    : servie;
  if (sEmploieImprovisee(w, ctx, cat)) return { arme: improvisedProfile(w, undefined, cat), improvisee: true };
  const enMain = (a: Weapon) => ({ arme: a, improvisee: false });
  // ADE II 12 l.75
  if (ctx?.harpoonRopeCut) return enMain({ ...w, range: 60, qualities: w.qualities.filter((q) => q.id !== 'immobilisante') });
  // AA 53 l.11 ; AA 57 l.46 ; AA 59 l.7
  const manie = armeSousLaConsequence(w, ctx?.maniement);
  if (!ctx?.sansAugmentation) return enMain(manie);
  return enMain(armeSousLaConsequence(manie, sansAugmentationDuGroupe(manie, cat))); // LDB 62 l.137 ; LDB 62 l.145 ; CRB 086 l.19 ; CRB 086 l.31
}

/** LDB 62 l.133, l.260 */
export function damageWeapon(w: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (isUnbreakable(w, cat)) return false;
  w.damageTaken = (w.damageTaken ?? 0) + 1;
  return true;
}

/** LDB 60 l.30 */
export function solideSaveThreshold(w: Weapon, cat: Catalogue = catalogueDuProcessus()): number | null {
  const solide = qualiteACapacite(w, 'encaisse', cat);
  return solide ? 10 - solide.indice : null;
}

/** LDB 60 l.30 */
export const sauvegardeImperdable = (seuil: number): boolean => seuil <= 1;
