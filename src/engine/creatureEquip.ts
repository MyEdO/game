/**
 * Dérivation PURE « traits → équipement » (armes jouables + armure en PA) d'une créature/statbloc.
 * SOURCE UNIQUE, partagée par le SPAWN de combat (`noyau/monde/spawn`), `recomputeLoadout` ET le RENDU d'exploration.
 * Vit dans `engine` (pur, ne dépend de rien d'en haut) → importable par le noyau ET par le rendu
 * (`scripts/guards/lib/couches.mjs`).
 */
import type { Combatant, HitLocation, ItemInstance, Weapon } from './types';
import type { SizeCategory } from './size';
import type { TraitInstance, TraitList, TraitsDesignes } from './statEntry';
import { appliquerProfilDuTrait, type ProfilDArmePorte } from './items/profilEffectif';
import { armeNaturelleAccordee, unarmedWeapon } from './items/mainsNues';
import { buildWeapon, isUnarmed } from './items/arme';
import {
  armeDeriveeDe,
  cleDInstanceDeTrait,
  estUneVraieArme,
  mainsNuesSiDesarme,
  peutEtreTenu,
  uidDArme,
  mainsDesArmes,
} from './items/armesDuPorteur';
import { deciderApparencesDesArmes } from './items/apparence';
import { gabaritDObjet, type GabaritDObjet } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { wornArmourPoints } from './items/armure';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { estUnTraitDArmure } from './armourBypass';
import { itemCapability } from './capabilities';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { paDeLaPiece } from './pieceDArmure';
import { tableTotale } from '../lib/tableTotale';
import { chargeDeLInstance } from './weaponLoad';
import type { WeaponDamageSpec } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, libelleDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { lireCleDEspace, retenuParFiltre } from '../data/schemas/grammaire/cle-d-espace';
import { SOURCES_DE_SPECS } from '../data/schemas/grammaire/sourcesDeSpecs';

const resoudreAuCatalogue = (cat: Catalogue): TrappingResolver => (id) => entreeDe('trappings', id, cat);

/** LDB 85 l.9, l.31-35 */
function catalogItem(
  arg: string | undefined,
  source: 'weaponsMelee' | 'weaponsRanged',
  taille: SizeCategory | undefined,
  resolveTrapping: TrappingResolver,
  cat: Catalogue,
): GabaritDObjet | undefined {
  const entree = arg ? resolveTrapping(arg) : undefined;
  const { filtre } = lireCleDEspace(SOURCES_DE_SPECS[source].univers);
  return entree && retenuParFiltre(filtre!, entree as unknown as Readonly<Record<string, unknown>>)
    ? (gabaritDObjet(entree.id, resolveTrapping, { taille }, cat) ?? undefined) : undefined;
}

/** LDB 85 l.9, l.31 ; ZI 44 l.85, l.101, l.103 */
export function profilDArmeDuTrait(t: TraitInstance, cat: Catalogue = catalogueDuProcessus()): ProfilDArmePorte {
  // LDB 85 l.31
  const passif = t.value == null ? passifDeLArmeNaturelleDuTrait(t, undefined, cat) : undefined;
  const damage: WeaponDamageSpec = t.value != null
    ? { plusBF: false, flat: t.value, ...(entreeDe('traits', t.id, cat)?.bfInclus ? { bfInclus: true as const } : {}), ...(t.talentsInclus ? { talentsInclus: t.talentsInclus } : {}) }
    : passif ? armeNaturelleAccordee(passif, indiceLitteralDArme(passif.damage), { uid: uidDuTraitArmant(t) }).damage
      : { plusBF: true, flat: 0, bare: true };
  return { damage, range: t.range, traitsConferes: t.confere, ajustements: t.profilDArme };
}

/** L'arme du Trait `t` d'un porteur de Taille `taille`, faite à sa Taille. LDB 85 l.9, l.31-35 ; ADE II 12 l.106 ; #4091 */
export function weaponFromTrait(
  t: TraitInstance, taille: SizeCategory | undefined, resolveTrapping: TrappingResolver | undefined, cat: Catalogue = catalogueDuProcessus(),
): Weapon | null {
  if (t.etatDArme?.lachee) return null;
  const profil = profilDArmeDuTrait(t, cat);
  const arme = armeDuTrait(t, taille, profil.damage, resolveTrapping ?? resoudreAuCatalogue(cat), cat);
  if (!arme) return null;
  const damageTaken = t.etatDArme?.damageTaken;
  return appliquerProfilDuTrait(damageTaken === undefined ? arme : { ...arme, damageTaken }, profil, cat);
}

/** L'arme d'un Trait d'attaque, avant les indications propres au profil. */
function armeDuTrait(t: TraitInstance, taille: SizeCategory | undefined, dmg: WeaponDamageSpec, resolveTrapping: TrappingResolver, cat: Catalogue): Weapon | null {
  const uid = uidDuTraitArmant(t);
  const def = entreeDe('traits', t.id, cat);
  const source = def?.specsSource;
  if (source === 'weaponsRanged') {
    if (t.value == null) return null; // LDB 85 l.9
    const it = t.natural ? undefined : catalogItem(t.arg, source, taille, resolveTrapping, cat);
    if (it) return weaponFromItem({ ...it, uid }, undefined, undefined, undefined, cat);
    return buildWeapon({ label: t.arg || 'Attaque à distance', type: 'distance', damage: dmg, natural: t.natural, shape: t.shape, matiere: t.matiere, uid });
  }
  if (source === 'weaponsMelee') {
    const label = t.arg ?? libelleDe('maneuvers', 'arme', cat); // LDB 85 l.33
    if (t.natural) return buildWeapon({ label, damage: dmg, natural: true, attackKind: t.id, uid });
    const it = catalogItem(t.arg, source, taille, resolveTrapping, cat);
    if (it) return weaponFromItem({ ...it, uid }, undefined, undefined, undefined, cat);
    // ADE II 12 l.7 ; LDB 85 l.33
    return buildWeapon({ label, damage: dmg, sizeless: true, shape: t.shape, matiere: t.matiere, uid });
  }
  // LDB 85 l.405
  const nat = def?.capabilities?.naturalWeapon;
  if (!nat) return null;
  const passif = passifDeLArmeNaturelleDuTrait(t, undefined, cat);
  const libelle = libelleDe('traits', t.id, cat);
  return buildWeapon({
    label: t.value === undefined ? passif?.label ?? libelle : libelle,
    type: nat.ranged ? 'distance' : 'melee',
    damage: dmg,
    natural: true,
    attackKind: t.id,
    subType: passif?.subType?.id,
    qualities: passif?.qualities?.map((id) => ({ id })),
    uid,
    source: { kind: 'trait', id: t.id },
  });
}

const uidDuTraitArmant = (t: TraitInstance) => t.uid ?? `trait-${cleDInstanceDeTrait(t)}`;
const prefixeDAttaquePassive = (uid: string) => `nat-${encodeURIComponent(uid)}:`;
const indiceLitteralDArme = (damage: unknown) => typeof damage === 'number' ? damage : 0;

function passifsArmants(t: TraitInstance, cat: Catalogue) {
  return (entreeDe('traits', t.id, cat)?.passive ?? []).filter((op) => op.op === 'grantNaturalWeapon');
}

function passifDeLArmeNaturelleDuTrait(t: TraitInstance, passifs: ReturnType<typeof passifsArmants> | undefined, cat: Catalogue) {
  return entreeDe('traits', t.id, cat)?.capabilities?.naturalWeapon
    ? (passifs ?? passifsArmants(t, cat)).find((op) => op.attackKind === t.id)
    : undefined;
}

/** Les armes qu'un Trait projette, principales et passives. LDB 85 l.9, l.31-35, l.405 */
export function armesDUnTrait(
  t: TraitInstance, taille: SizeCategory | undefined, resolveTrapping: TrappingResolver | undefined, cat: Catalogue = catalogueDuProcessus(),
): Weapon[] {
  const principale = uidDeLArmeDuTrait(t) ? null : weaponFromTrait(t, taille, resolveTrapping, cat);
  const passifs = passifsArmants(t, cat);
  const inclus = principale ? passifDeLArmeNaturelleDuTrait(t, passifs, cat) : undefined;
  const uid = uidDuTraitArmant(t);
  const armes = principale ? [principale] : [];
  for (const [rang, op] of passifs.entries()) {
    if (op === inclus) continue;
    armes.push({ hand: 'main', ...armeNaturelleAccordee(op, indiceLitteralDArme(op.damage), {
      uid: `${prefixeDAttaquePassive(uid)}${rang}`,
      source: { kind: 'trait', id: t.id },
    }) });
  }
  return armes;
}

/** Armes des Traits pour le rendu, sans les mains nues de repli. */
export function renderWeaponsFromTraits(
  traits: TraitList, resolveTrapping: TrappingResolver | undefined, cat: Catalogue = catalogueDuProcessus(),
): Weapon[] {
  const weapons: Weapon[] = [];
  for (const trait of traits) for (const arme of armesDUnTrait(trait, undefined, resolveTrapping, cat)) {
    weapons.push({ ...arme, uid: uidDArme(arme.uid!, weapons) });
  }
  return weapons;
}

/** LDB 85 l.31 ; LDB 14 l.153 ; LDB 62 l.28 */
export function weaponsFromTraits(traits: TraitList, taille: SizeCategory | undefined, cat: Catalogue = catalogueDuProcessus()): Weapon[] {
  const weapons = armesDuProfil(traits, taille, cat);
  return weapons.length ? weapons : [unarmedWeapon(undefined, cat)];
}

/**
 * Armes autonomes des Traits, en attribuant les uid aux instances natives à leur première projection.
 * L'uid d'une arme déjà née reste réservé jusqu'au retrait de son Trait. De ses armes de mêlée, tenues avec celles
 * d'`autres`, les autres armes du porteur, chacune que `mainsDesArmes` met à la main secondaire la porte (`Weapon.hand`) ;
 * la main principale reste implicite. #2907, #3693 ; LDB 18 l.115
 */
export function armesDuProfil(traits: TraitList, taille: SizeCategory | undefined, cat: Catalogue = catalogueDuProcessus(), autres: readonly Weapon[] = []): Weapon[] {
  const profil = traits.flatMap((trait) => {
    const armes = armesDUnTrait(trait, taille, undefined, cat);
    if (!armes.length) return armes;
    if (armes.some(estUneVraieArme)) trait.etatDArme ??= {};
    if (trait.uid !== undefined) return armes;
    trait.uid = uidDArme(uidDuTraitArmant(trait), traits);
    return armesDUnTrait(trait, taille, undefined, cat);
  });
  for (const { arme, hand } of mainsDesArmes([...autres, ...profil].filter((w) => w.type === 'melee'), {}, cat).tenues) if (hand === 'secondaire' && arme.hand !== hand) arme.hand = hand;
  return profil;
}

/** L'arme du Trait Arme de `c` : celle du Trait dont la spécialisation est une arme de corps à corps. LDB 85 l.33 ;
 *  CRB 115 l.328 */
export function armeDuTraitArme(c: Pick<Combatant, 'traits' | 'weapons'>, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const trait = (c.traits ?? []).find((t) => entreeDe('traits', t.id, cat)?.specsSource === 'weaponsMelee');
  return trait && c.weapons.find((w) => w.uid === uidDuTraitArmant(trait));
}

/** Re-compose le seul armement autonome des Traits. #3693 */
export function synchroniserArmesDuProfil(c: Combatant, traitsAvant: TraitList = c.traits ?? [], cat: Catalogue = catalogueDuProcessus()): void {
  const uids = new Set(traitsAvant.flatMap((trait) => trait.uid === undefined ? [] : [trait.uid]));
  const passifs = Array.from(uids, prefixeDAttaquePassive);
  const duProfil = (arme: Weapon): boolean => arme.uid !== undefined
    && (uids.has(arme.uid) || (arme.source?.kind === 'trait' && passifs.some((prefixe) => arme.uid!.startsWith(prefixe))));
  const precedentes = c.weapons ?? [];
  const profil = armesDuProfil(c.traits ?? [], c.size, cat, precedentes.filter((arme) => !duProfil(arme)));
  if (!profil.length && !precedentes.some(duProfil)) return;

  deciderApparencesDesArmes(resoudreAuCatalogue(cat), profil, c.appearanceOverride, c.creatureId, undefined, cat);
  const restant = new Map(profil.map((arme) => [arme.uid, arme]));
  const armes = precedentes.flatMap((precedente) => {
    if (isUnarmed(precedente)) return [];
    if (!duProfil(precedente)) return [precedente];
    const arme = restant.get(precedente.uid);
    restant.delete(precedente.uid);
    return arme ? [{ ...arme, ...chargeDeLInstance(precedente) }] : [];
  });
  armes.push(...restant.values());
  if (c.loadouts?.length || !armes.length || precedentes.some((arme) => isUnarmed(arme) || estUneVraieArme(arme))) {
    mainsNuesSiDesarme(c, armes, armes.some((arme) => arme.mountSide === undefined && !arme.derivedFromItem && estUneVraieArme(arme)), cat);
  }
  c.weapons = armes;
}

/** LDB 85 l.31 ; #773 */
export function traitsDevantLEquipement(
  traits: readonly TraitInstance[],
  objets: readonly GabaritDObjet[],
  resolveTrapping: TrappingResolver | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): TraitInstance[] {
  const tenus = new Set(objets.filter((o) => peutEtreTenu(o, cat)).map((o) => o.kind));
  return traits.filter((t) => {
    const w = weaponFromTrait(t, undefined, resolveTrapping, cat);
    return !(w && estUneVraieArme(w) && tenus.has(w.type));
  });
}

/** LDB 85 l.31-39 ; #773. Seuls les Traits que le profil imprime (`traitsImprimes`) se lient à sa dotation (#5766) ; ce que
 *  l'auteur en retire (`retires`) emporte le Trait de son arme et les PA de sa pièce. #7800 */
export function ajusterTraitsDuProfil(
  c: Combatant,
  profil: readonly ItemInstance[],
  autres: readonly ItemInstance[],
  { armureDecriteParLeTrait, traitsImprimes, retires = [] }: { armureDecriteParLeTrait: boolean; traitsImprimes: TraitsDesignes; retires?: readonly ItemInstance[] },
  cat: Catalogue = catalogueDuProcessus(),
): void {
  const traits = c.traits ?? [];
  const imprime = (t: TraitInstance): boolean => traitsImprimes.some((p) => p.id === t.id && p.arg === t.arg);
  const restent = new Set(autres.length ? traitsDevantLEquipement(traits, autres, undefined, cat) : traits);
  const dotation = [...profil, ...retires];
  const armuresDuProfil = dotation.filter((i) => localisationsDeLArmure(i).length);
  const couvertes = new Set(autres.filter((i) => i.equipped).flatMap(localisationsDeLArmure));
  const armes = new Set<string>();
  const retenus = new Map<TraitInstance, TraitInstance>();
  for (const t of traits) {
    const lie = !t.src && imprime(t) ? lierArmeDuProfil(t, dotation, armes, traitsImprimes, cat) : undefined;
    if (lie && retires.some((i) => i.uid === uidDeLArmeDuTrait(lie))) continue;
    let reste = lie ?? (restent.has(t) ? t : undefined);
    if (estUnTraitDArmure(t, cat)) {
      if (armureDecriteParLeTrait) reste = t;
      else if (t.matiere !== 'peau' && (armuresDuProfil.length || couvertes.size)) reste = armureRestante(t, armuresDuProfil, couvertes, cat);
    }
    if (reste) retenus.set(t, reste);
  }
  c.traits = [...retenus.values()];
  if (c.liveTraits) c.liveTraits = c.liveTraits.flatMap((t) => retenus.get(t) ?? []);
}

const localisationsDeLArmure = (i: ItemInstance): readonly HitLocation[] =>
  i.kind === 'armor' && !itemCapability(i, 'armureDeMonture') ? i.locs ?? [] : [];

const PREFIXE_SOURCE_ARME_DE_FICHE = 'arme-de-fiche:';

/** UID de l'arme qui concrétise le Trait du statbloc. LDB 85 l.31-35 ; #773. */
export function uidDeLArmeDuTrait(t: TraitInstance): string | undefined {
  return t.src?.kind === 'objet' && t.src.id.startsWith(PREFIXE_SOURCE_ARME_DE_FICHE)
    ? t.src.id.slice(PREFIXE_SOURCE_ARME_DE_FICHE.length) : undefined;
}

/** L'Indice que le corps porte par l'instance `t` : sa valeur ; lecture maison (#6552) : le plus haut de ses PA par
 *  Localisation, et 0 pour l'arme qu'un objet concrétise (`uidDeLArmeDuTrait`). LDB 85 l.35, l.39 ; AA 70 l.46 */
export const indiceDuTrait = (t: TraitInstance): number =>
  uidDeLArmeDuTrait(t) !== undefined ? 0 : t.parLocalisation ? Math.max(...Object.values(t.parLocalisation)) : t.value ?? 0;

/** L'arme de la dotation `profil` que le Trait `t` décrit, hors `armes` déjà liées ; sans arme nommée, la première du même genre au
 *  catalogue `cat` (l'arme que forge une campagne garde ses Dégâts) qu'aucun des `traitsImprimes` ne nomme. LDB 85 l.33 ; LRC 008 l.29-33 */
function lierArmeDuProfil(t: TraitInstance, profil: readonly ItemInstance[], armes: Set<string>, traitsImprimes: TraitsDesignes, cat: Catalogue): TraitInstance | undefined {
  const w = weaponFromTrait(t, undefined, undefined, cat);
  if (!w || !estUneVraieArme(w)) return undefined;
  const objet = profil.find((i) => !armes.has(i.uid) && (
    (w.trappingId != null && i.trappingId === w.trappingId && peutEtreTenu(i, cat))
    || (t.arg != null && i.trappingId === t.arg && armeDeriveeDe(i, cat)?.type === w.type)
    || (t.arg == null && i.kind === w.type && entreeDe('trappings', i.trappingId, cat) && peutEtreTenu(i, cat) && !traitsImprimes.some((p) => p.arg === i.trappingId))
  ));
  if (!objet) return undefined;
  armes.add(objet.uid);
  return { ...t, src: { kind: 'objet', id: `${PREFIXE_SOURCE_ARME_DE_FICHE}${objet.uid}` } };
}

/** L'Indice imprimé moins les PA des pièces `duProfil` à chaque Localisation, maison, [entériné 2026-12-24] (#7798) ; 0
 *  sous une pièce d'une autre origine (`couvertes`). LDB 85 l.39 ; #773 */
function armureRestante(t: TraitInstance, duProfil: readonly ItemInstance[], couvertes: ReadonlySet<HitLocation>, cat: Catalogue): TraitInstance | undefined {
  const { value, ...sansValeur } = t;
  const portes = wornArmourPoints(duProfil.map((i) => ({ ...i, equipped: true })), (i) => paDeLaPiece(i, cat), cat);
  const parLocalisation = tableTotale(LOCALISATIONS_DE_COUP, (loc) =>
    (couvertes.has(loc) ? 0 : Math.max(0, (t.parLocalisation?.[loc] ?? value ?? 0) - portes[loc])));
  return Object.values(parLocalisation).some((pa) => pa > 0) ? { ...sansValeur, parLocalisation } : undefined;
}
