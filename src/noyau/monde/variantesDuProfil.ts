/** Un profil imprimé et ses variantes : ce qu’elles changent, ce que l’auteur y pose. */
import { Combatant, Characteristics, type CharKey, TalentInstance, type AuthoredShipPoste, type NavalTraitRef } from '../../engine/types';
import {
  isOptionalNote,
  resoudreTrait,
  traitsDuPorteur,
  type PorteurDeTraits,
  type TraitInstance,
  type TraitsDesignes,
  type OptionalEntry,
  type OptionalSwap,
} from '../../engine/statEntry';
import { type TraitPose } from '../../data/schemas/grammaire/reference';
import { memeSpecialisation, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { SkillRef, TalentRef } from '../../data/schemas/catalogue/refFormatLivre';
import { competencesDesignees, skillsFromBook } from './designationsDuProfil';
import { randomizeChars } from '../../engine/statblock';
import { bonus } from '../../engine/characteristics';
import { indiceSurLeProfil } from '../../engine/formule';
import { resizeBySteps, SIZE_ORDER, SizeCategory, sizeFromTraits } from '../../engine/size';
import { apportsDesTalents } from '../../engine/talentsPossedes';
import { constructionDeNuee, traitCharMods, isSwarm } from '../../engine/traits/dispatch';
import { totalDuDe, type SourceDeDes } from '../../engine/dice';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { t as tr } from '../../i18n';
import { creatureAttacks } from '../../engine/creatureAttacks';
import { freeAttackWeapon } from '../../engine/combat';
import { talentDamageBonus } from '../../engine/combatFeatures/dispatch';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { weaponFromTrait } from '../../engine/creatureEquip';
import type { GabaritApplique } from '../../data/schemas/grammaire/gabaritDeCreature';
import { deplierLeProfil } from '../../engine/gabaritsDeCreature';

/** Ce qu'une Nuée parmi `traits` ajoute au profil, non imprimé. LDB 85 l.253 ; ZI 13 l.17-19 (Nuée imprimée). Ses Blessures : `effectiveMaxWounds`. */
export const caracsDeNuee = (traits: TraitsDesignes | undefined, cat: Catalogue): Partial<Characteristics> =>
  (isSwarm(traits && { traits }, cat) ? { 'capacite-de-combat': constructionDeNuee(traits, cat)!.capaciteDeCombat } : {});

/** Les entrées `livre` d'un profil (Compétences, Talents), celles de l'auteur `auteur` posées par-dessus : une entrée de
 *  l'auteur remplace celle du profil qu'elle désigne (`meme`), les autres s'ajoutent. MyEdO/game#5815 */
export const parDessus = <T>(livre: readonly T[], auteur: readonly T[], meme: (a: T, b: T) => boolean): T[] =>
  [...livre.filter((s) => !auteur.some((a) => meme(a, s))), ...auteur];
/** L'entrée d'auteur `a` désigne l'entrée du profil `b` : même id, et même Spécialisation (`memeSpecialisation`) ou
 *  celle que `a` précise à `b`, imprimée sans elle (LDB 10 l.17). MyEdO/game#5817 */
export const memeEntree = (a: { id: string; spec?: string }, b: { id: string; spec?: string }) => a.id === b.id && (memeSpecialisation(a.spec, b.spec) || b.spec === undefined);
/** Le profil `profil` sans `mods`. */
export const ote = (profil: Characteristics, mods: Partial<Record<CharKey, number>>): Characteristics => {
  const out = { ...profil };
  for (const [k, n] of Object.entries(mods)) out[k as CharKey] -= n;
  return out;
};

/** Talents d'une créature/statbloc → `TalentInstance[]` (`talentId` + `spec` + `times`), depuis les refs
 *  STRUCTURÉES `TalentRef` ; un id hors catalogue est écarté. */
export function talentsFromBook(list: readonly TalentRef[] | undefined, cat: Catalogue = catalogueDuProcessus()): TalentInstance[] {
  const out: TalentInstance[] = [];
  for (const ref of list ?? []) {
    const t = entreeDe('talents', ref.id, cat);
    if (t) out.push({ id: t.id, spec: ref.spec, times: ref.times ?? 1 });
  }
  return out;
}

/** Personnalisations d'AUTEUR au spawn d'une créature (portées par SceneEntity.combat). */
export interface SpawnExtras {
  /** OPTIONNELS choisis (LDB 76 l.45) : Traits posés ordinaires (résolus et fusionnés avant dérivation) OU
   *  NOTES composées (joker « tous les traits », variante « swap » qui RETIRE des Traits + octroie un bonus). */
  optionals?: OptionalEntry[];
  /** Sorts choisis par l'auteur (`combat.spells`), complétés au spawn (`sortsDuPnj`). */
  spells?: string[];
  /** Caractéristiques aléatoires (LDB 77 l.107), sans objet sur un individu nommé (`isNamed`, LDB 77 l.83). */
  randomChars?: boolean;
  /** Graine du tirage de `randomChars`, mêlée à l'id ; absente, l'id seul. MyEdO/game#5815 */
  graineDuTirage?: number;
  /** Caractéristiques d'une bête née en Personnage (`Possession.charsRolled`), du Tableau de son espèce, sans les Talents d'un
   *  profil imprimé : PRIMENT sur le profil et sur `randomChars`. ADE3 68 l.14-31 ; #7465 */
  charsRolled?: Characteristics;
  /** LDB 23 l.128 ; LDB 85 l.100-118 */
  learnedTraits?: string[];
  valeursDesTraitsAppris?: Record<string, number>;

  /** Coque/navire : pièces d'artillerie MONTÉES (postes AUTHORÉS, MDG 54-70) — HYDRATÉES (`hydratePoste`)
   *  et posées sur le Combattant-coque au spawn. Réf catalogue → base résolue, jamais une base copiée (#222). */
  postes?: AuthoredShipPoste[];
  /** Coque/navire : Améliorations d'INSTANCE (MDG 54-58, réfs par id) — posées sur le Combattant ;
   *  Blindage est appliqué ici même (PA de coque). */
  upgrades?: NavalTraitRef[];
  /** Compétences d'AUTEUR ajoutées (réfs `SkillRef` : id + valeur de Test imprimée) — FUSIONNÉES par-dessus
   *  celles du bestiaire au spawn. Qualifie p.ex. un servant de pièce pour le Groupe de Projectiles APPROPRIÉ
   *  à son engin (AA 79 l.5 : sans cette Compétence, il n'est « pas un membre de l'équipe », AA 79 l.28). */
  skills?: SkillRef[];
  /** Les Spécialisations que sa place désigne aux Compétences que son profil laisse au choix, sans dé (`specialisees`). LDB 09 l.44 */
  specialisations?: readonly RefDesignee[];
  /** Talents d'AUTEUR posés par-dessus ceux du profil, chacun à son rang (LDB 10 l.9). MyEdO/game#5815 */
  talents?: TalentRef[];
  /** Augmentations d'AUTEUR de Caractéristiques, ajoutées au profil de l'individu (LDB 06 l.147). MyEdO/game#5815 */
  charAdvances?: Partial<Record<CharKey, number>>;
  /** Gabarits de créature appliqués, dépliés dans les canaux ci-dessus (`auteurAvecLesGabarits`). CRB 113 ; MyEdO/game#6005 */
  gabarits?: GabaritApplique[];
  /** Caractéristiques que les gabarits fixent, posées par `aLaValeurFixee`. EERC 027 l.17 */
  caracteristiquesFixees?: Partial<Record<CharKey, number>>;
  /** Traits imprimés dont un gabarit réduit l'Indice de moitié, arrondi à l'inférieur. TNP 14 l.5 */
  traitsAMoitie?: string[];
  /** Traits imprimés qu'un gabarit retire et repose à sa valeur. WBM 14 l.5 */
  traitsRemplaces?: string[];
  /** Traits que posent les gabarits : chacun complète le même Trait imprimé (`memePose`, `completerLaPose`), et la Taille qu'il pose
   *  ne change pas le profil. TT 10 l.117-227 ; MyEdO/game#6016 */
  traitsDesGabarits?: TraitPose[];
  /** Mouvement ajouté par les gabarits. TT 10 l.179, l.193, l.205 ; MyEdO/game#6016 */
  mouvement?: number;
}

/** Traits d'un individu : ses poses tirées pour lui (`traitsDuPorteur`), chaque fourchette un dé du flux
 *  `fourchette:<graine>` de `des`, puis ses Traits gagnés
 *  (`posesGagnees`). Spawn, invocation et rendu d'exploration en lisent les mêmes
 *  valeurs. */
export const traitsDeLIndividu = (
  poses: readonly TraitPose[],
  porteur: PorteurDeTraits,
  des: SourceDeDes,
  { gagnes = [], dejaPortes }: { gagnes?: readonly Pick<TraitInstance, 'id' | 'value'>[]; dejaPortes?: TraitsDesignes } = {},
  cat: Catalogue = catalogueDuProcessus(),
): TraitInstance[] => [
  ...traitsDuPorteur(poses, porteur, ({ min, max }, graine, trait) => {
    const de = { n: 1, sides: max - min + 1, plus: min - 1 };
    return totalDuDe(de, des(`fourchette:${graine}`)(de, tr('pnj.de.indice', { trait: refLabel('traits', { id: trait }, undefined, cat) })));
  }, dejaPortes, cat),
  ...gagnes.map((t) => resoudreTrait(t, undefined, cat)),
];

/** Profil de l'individu au spawn : ses Caractéristiques aléatoires demandées, tirées sur le profil imprimé, `chars` et ses
 *  `imprimes`, ou celles de sa naissance en Personnage (`charsRolled`). LDB 77 l.107 ; CRB 102 l.19 */
const profilDeLIndividu = (chars: Characteristics, imprimes: Partial<Record<CharKey, number>>, id: string, charsRolled: Characteristics | undefined, aleatoire: boolean | undefined, des: SourceDeDes, cat: Catalogue): Characteristics =>
  charsRolled ? { ...charsRolled } : aleatoire ? ote(randomizeChars(ajoute(chars, imprimes), id, des, cat), imprimes) : chars;

/** Ce qu'ajoutent au profil de base les Traits `traits` et les Talents `talents` d'un profil imprimé : leurs `charMod`, la
 *  construction d'une Nuée. EDO 79 l.11 */
export function modsDuProfilImprime(traits: TraitsDesignes, talents: readonly TalentRef[] | undefined, cat: Catalogue): Partial<Record<CharKey, number>> {
  const mods = traitCharMods(traits, cat);
  const ajouts = [apportsDesTalents(talentsFromBook(talents, cat), cat).caracteristiques, caracsDeNuee(traits, cat)];
  for (const [k, v] of ajouts.flatMap((a) => Object.entries(a))) mods[k as CharKey] = (mods[k as CharKey] ?? 0) + v;
  return mods;
}

/** Les notes « swap » des options de l'auteur `extras`. */
export const swapsDe = (extras: SpawnExtras | undefined): OptionalSwap[] =>
  (extras?.optionals ?? []).filter((e): e is OptionalSwap => isOptionalNote(e) && e.note === 'swap');

/** Le profil `profil` augmenté de `mods`. */
export const ajoute = (profil: Characteristics, mods: Partial<Record<CharKey, number>>): Characteristics => {
  const out = { ...profil };
  for (const [k, v] of Object.entries(mods)) out[k as CharKey] += v ?? 0;
  return out;
};

/** Les bonus de Caractéristique des notes « swap » de l'auteur, qui donnent à la créature celle qu'elle n'a pas. ZI 13 l.17-19 */
export function bonusDesVariantes(extras: SpawnExtras | undefined): Partial<Record<CharKey, number>> {
  const out: Partial<Record<CharKey, number>> = {};
  for (const g of swapsDe(extras).flatMap((s) => s.grant)) if ('characteristic' in g) out[g.characteristic] = (out[g.characteristic] ?? 0) + g.value;
  return out;
}

/** Le profil `base` avant le tirage, aux bonus de Caractéristique des notes « swap » de l'auteur : celui où se lisent les
 *  avances des Compétences imprimées. ZI 13 l.17-19 */
const avantLeTirage = (base: Characteristics, extras: SpawnExtras | undefined): Characteristics => ajoute(base, bonusDesVariantes(extras));

/** `extras` aux gabarits de créature dépliés dans ses canaux (`deplierLeProfil`) : Augmentations sommées, Compétences sur
 *  le profil de l'auteur, Talents sous ceux de l'auteur, notes « swap » des Traits retirés. Les Compétences `livre` et les
 *  Talents `talentsDuLivre` du profil `base` (`imprimes` : `modsDuProfilImprime`) fixent les avances et rangs déjà portés.
 *  CRB 113 ; MyEdO/game#6005 */
export function auteurAvecLesGabarits(
  extras: SpawnExtras | undefined, livre: readonly SkillRef[] | undefined, talentsDuLivre: readonly TalentRef[] | undefined,
  base: Characteristics, imprimes: Partial<Record<CharKey, number>>, id: string, des: SourceDeDes, cat: Catalogue,
): SpawnExtras | undefined {
  if (!extras?.gabarits?.length) return extras;
  const baseDuLivre = avantLeTirage(base, extras);
  const d = deplierLeProfil(extras.gabarits, {
    livre: competencesDesignees(livre, `spec:${id}`, des, cat), talentsDuLivre: talentsDuLivre ?? [],
    baseDuLivre, base: ajoute(baseDuLivre, imprimes), auteur: competencesDesignees(extras.skills, `spec:auteur:${id}`, des, cat),
  }, cat);
  const charAdvances = { ...extras.charAdvances };
  for (const [k, n] of Object.entries(d.charAdvances)) charAdvances[k as CharKey] = (charAdvances[k as CharKey] ?? 0) + n;
  return {
    ...extras, gabarits: undefined, charAdvances, caracteristiquesFixees: d.caracteristiquesFixees, traitsAMoitie: d.traitsAMoitie, traitsRemplaces: d.traitsRemplaces, skills: d.skills,
    talents: parDessus(d.talents, extras.talents ?? [], memeEntree), optionals: [...extras.optionals ?? [], ...d.optionals],
    ...(d.traits.length ? { traitsDesGabarits: d.traits } : {}), ...(d.mouvement ? { mouvement: d.mouvement } : {}),
  };
}

/** Les poses `poses` dont l'Indice de Dégâts imprimé inclut le BF (`bfInclus`), portées au Bonus de Force `force` que
 *  l'auteur a changé de `augmentation` : ses Augmentations et la Taille facultative. LDB 85 l.35, l.340 ; LDB 06 l.147 ;
 *  CRB 115 l.294-300 */
export function posesALaForceAugmentee(poses: readonly TraitPose[], force: number, augmentation: number, cat: Catalogue): TraitPose[] {
  const ecart = augmentation ? bonus(force) - bonus(force - augmentation) : 0;
  if (!ecart) return [...poses];
  return poses.map((t) => (typeof t.value === 'number' && entreeDe('traits', t.id, cat)?.bfInclus ? { ...t, value: t.value + ecart } : t));
}

/** Les poses `poses` du profil imprimé `profil` de `id`, chacune avec ce que son Indice compte déjà des Dégâts en plus que
 *  ses Talents `talents` donnent sans condition (`TraitInstance.talentsInclus`) ; tous, valeur maison (#7793), pour une arme
 *  sans Dégâts au catalogue. LDB 85 l.35 ; LDB 10 l.283 ; LDB 11 l.95 */
export function posesAuxTalentsInclus(poses: readonly TraitPose[], talents: readonly TalentRef[] | undefined, profil: Characteristics, id: string, des: SourceDeDes, cat: Catalogue): (TraitPose & Pick<TraitInstance, 'talentsInclus'>)[] {
  const traits = traitsDeLIndividu(poses, { id, indice: indiceSurLeProfil((k) => profil[k], cat) }, des, undefined, cat);
  const porteur = { talents: talentsFromBook(talents, cat), traits };
  return poses.map((pose, i) => {
    const t = traits[i];
    const arme = t.value === undefined ? undefined : weaponFromTrait(t, undefined, undefined, cat) ?? creatureAttacks([t], cat).map((a) => freeAttackWeapon(a, cat))[0];
    if (t.value === undefined || !arme) return pose;
    const enPlus = talentDamageBonus(porteur, arme, {}, cat);
    const damage = entreeDe('trappings', arme.trappingId, cat)?.damage;
    const talentsInclus = damage && 'flat' in damage
      ? Math.min(enPlus, Math.max(0, t.value - effectiveWeaponDamage({ ...arme, damage }, { bf: bonus(profil.force), passif: 0 }, cat)))
      : enPlus;
    return talentsInclus ? { ...pose, talentsInclus } : pose;
  });
}

/** Ce que l'auteur pose sur le profil `base` d'un individu `id` de Taille `tailleDeBase` (`SpawnExtras`), lu de même par
 *  le spawn d'une créature et celui d'un statbloc (#5774) : ses options (LDB 76 l.45), Traits facultatifs ordinaires
 *  (`optPoses`, fusionnés et appliqués en direct) ou notes « swap » (ZI : bonus de Caractéristique sur la base, Compétences
 *  sur le profil final, Taille, Traits retirés, Blessures imposées) ; le joker « all-traits » n'est qu'une indication au
 *  choix ; ses Compétences d'auteur (AA 78 l.9-13) ; son tirage figé ou ses Caractéristiques aléatoires
 *  (LDB 77 l.107) ; la Taille facultative (LDB 85 l.340). `base` reste intacte ; `avantTirage` est le profil où se lisent les
 *  avances des Compétences imprimées, `imprimes` ce que les Traits et Talents imprimés y ajoutent, et où se lisent, de
 *  plus, celles de l'auteur. */
export function profilDAuteur(base: Characteristics, imprimes: Partial<Record<CharKey, number>>, tailleDeBase: SizeCategory, id: string, extras: SpawnExtras | undefined, des: SourceDeDes, cat: Catalogue) {
  const optEntries = extras?.optionals ?? [];
  const swaps = swapsDe(extras);
  const optPoses = [...optEntries.filter((e): e is TraitPose => !isOptionalNote(e)), ...swaps.flatMap((s) => s.ajouteTraits ?? [])];
  const avantTirage = avantLeTirage(base, extras);
  const swapGrants = swaps.flatMap((s) => s.grant);
  const surLImprime = (profil: Characteristics) => ajoute(profil, imprimes);
  const competencesDAuteur = skillsFromBook(extras?.skills, surLImprime(avantTirage), `spec:auteur:${id}`, des, cat);
  let chars = profilDeLIndividu(avantTirage, imprimes, extras?.graineDuTirage === undefined ? id : `${id}#${extras.graineDuTirage}`, extras?.charsRolled, extras?.randomChars, des, cat);
  const optSize = sizeFromTraits(optPoses) ?? swaps.map((s) => s.size).find((x): x is SizeCategory => !!x) ?? null;
  const resize = optSize != null && optSize !== tailleDeBase;
  const forceDorigine = chars.force;
  if (resize) chars = resizeBySteps(chars, SIZE_ORDER[optSize] - SIZE_ORDER[tailleDeBase]);
  const surLeProfil = surLImprime(chars);
  const augmentations = Object.fromEntries(Object.entries(extras?.charAdvances ?? {}).map(([k, n]) => [k, Math.max(n, -Math.max(0, surLeProfil[k as CharKey]))])) as Partial<Record<CharKey, number>>;
  chars = ajoute(chars, augmentations); // LDB 06 l.147
  const swapSkillRefs = swapGrants.flatMap((g) => ('id' in g ? [{ id: g.id, spec: g.spec, value: g.value }] : []));
  return {
    avantTirage, chars, optPoses, optSize,
    size: optSize ?? tailleDeBase,
    /** LDB 77 l.89-93 ; ZI 13 l.17-19 */
    profilChange: !!extras?.randomChars || !!extras?.charsRolled || resize,
    augmentations,
    /** Ce que la Taille facultative et les Augmentations ajoutent à la Force. LDB 85 l.340 ; LDB 06 l.147 */
    forceAjoutee: chars.force - forceDorigine,
    retires: new Set(swaps.flatMap((s) => s.remove)),
    blessuresImposees: swaps.map((s) => s.blessures).find((w): w is number => w != null),
    competences: [...competencesDAuteur, ...skillsFromBook(swapSkillRefs, surLImprime(chars), `spec:swap:${id}`, des, cat)],
  };
}

/** Le profil et les Augmentations de `auteur`, chaque Caractéristique que ses gabarits fixent (`fixees`) portée à sa valeur
 *  par une Augmentation, une fois comptés les Traits `enDirect` et les Talents `talents` de l'individu (`effectiveChar`),
 *  moins `dejaComptes`, ce que son profil compte déjà de ses Talents. EERC 027 l.17 */
export function aLaValeurFixee(
  auteur: ReturnType<typeof profilDAuteur>, fixees: Partial<Record<CharKey, number>> | undefined,
  enDirect: TraitsDesignes, talents: readonly TalentRef[], dejaComptes: Partial<Record<CharKey, number>>, cat: Catalogue,
): Pick<ReturnType<typeof profilDAuteur>, 'chars' | 'augmentations' | 'forceAjoutee'> {
  const chars = { ...auteur.chars };
  const augmentations = { ...auteur.augmentations };
  const mods = modsDuProfilImprime(enDirect.filter((t) => !auteur.retires.has(t.id)), talents, cat);
  for (const [cle, valeur] of Object.entries(fixees ?? {})) {
    const k = cle as CharKey;
    const ecart = valeur - chars[k] - (mods[k] ?? 0) + (dejaComptes[k] ?? 0);
    chars[k] += ecart;
    augmentations[k] = (augmentations[k] ?? 0) + ecart;
  }
  return { chars, augmentations, forceAjoutee: auteur.forceAjoutee + chars.force - auteur.chars.force };
}

/** Les Augmentations `augmentations` de l'individu, gardées à `Combatant.charAdvances`. LDB 06 l.147 ; LDB 07 l.45 */
export const augmentationsGardees = (augmentations: Partial<Record<CharKey, number>>): Pick<Combatant, 'charAdvances'> =>
  (Object.values(augmentations).some((n) => n) ? { charAdvances: { ...augmentations } } : {});
