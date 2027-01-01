/**
 * Construction de Combattants depuis le bestiaire (réf.) ou un statblock
 * personnalisé d'une scène. Sert au combat tactique.
 */
import { reachTiles } from '../../engine/engagement';
import { distanceEntre } from '../../engine/grid';
import { echelleDe } from '../../geometry/grid';
import { dataLabel } from '../../data/schemas/dataLabel';
import { ELAN_NUL } from '../../engine/elan';
import {
  Combatant,
  Characteristics,
  CHAR_KEYS,
  type CharKey,
  BodyShape,
  type ItemInstance,
  TalentInstance,
  type AuthoredShipPoste,
  type NavalTraitRef,
} from '../../engine/types';
import { skillCharacteristicById } from '../../engine/character';
import {
  isOptionalNote,
  resoudreTrait,
  traitsDuPorteur,
  type PorteurDeTraits,
  type TraitInstance,
  type TraitList,
  type TraitsDesignes,
  type OptionalEntry,
  type OptionalSwap,
} from '../../engine/statEntry';
import { choixDeLArg, type TraitPose } from '../../data/schemas/grammaire/reference';
import { tablesDAttacheSchema, type TableDAttache } from '../../data/schemas/grammaire/valeurs/enums';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { memeSpecialisation, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, libelleDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { estDotationDArgent, estDotationDObjet, estMention } from '../../data/schemas/catalogue/objets';
import { isNamed, tailleDuProfil } from '../../data/schemas/catalogue/porteurs';
import type { CreatureData } from '../../data/schemas/creatures.types';
import type { SkillRef, TalentRef } from '../../data/schemas/catalogue/refFormatLivre';
import type { SkillRefDesignee } from '../../data/schemas/defs-scenes/communs';
import { postesDeLaCoque, profilDeLaPiece, vehicleCombatant } from '../../engine/vehicle';
import {
  idsDesTraitsGagnes,
  type LivingRef,
  type Possession,
  type PossessionVivante,
  estNeeEnPersonnage,
  objetsSurElle,
  possessionLabel,
  tientSonSac,
} from '../../engine/possession';
import { nomDuCorps } from '../../engine/nom';
import { estNavire } from '../../engine/coque';
import { inanimateCombatant } from '../../engine/inanimate';
import { fichePossedee, hullArmourBonus, hullNavalTraits } from '../../engine/navalTraits';
import { requiredTerrains } from '../../engine/ops/passifs';
import { type Scene, layerTiles, tileAt } from './scene';
import { competencesDesignees, skillsFromBook, specialisees, talentsDesignes } from './designationsDuProfil';
import { porteParLaScene } from './footprint';
import { positionPosee, serreEn } from './poseDuCorps';
import { corpsEntraines } from './combatants';
import type { BattleState } from '../etat';
import type { InventaireDAuteur, ObjetsLibres } from '../../data/schemas/defs-scenes/scene';
import { terrainAbsent } from './terrain';
import { sansCaracteristique, type PorteurDeProfil } from '../../engine/caracteristiqueInexistante';
import { profilDuPorteur, randomizeChars, type PorteurDeFiche, CustomStatblock } from '../../engine/statblock';
import type { EntityAppearance } from '../../engine/authoringAppearance';
import { apparencesObjetsDe, choisirApparenceDObjet, deciderApparencesDesArmes } from '../../engine/items/apparence';
import {
  armuresSousLesRegles,
  equipConflicts,
  ensureDefaultLoadout,
  estUneVraieArme,
  chargerLesArmesDuCombattant,
  objetsDeLInventaire,
  objetDeSlot,
  recomputeLoadout,
} from '../../engine/items/armesDuPorteur';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { emptyArmour } from '../../engine/items/charge';
import { hydraterLesPostes } from '../../engine/items/postes';
import { loadoutSetActive, newLoadoutId } from '../../engine/items/lots';
import { resoudreLesDotations } from '../../engine/items/dotations';
import { attacherLaMutation, rapprocherDesMutations } from '../../engine/items/usure';
import { customTrapping } from '../../engine/items/don';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { argentDuPnj, dotationsDeLaFiche, porterAuParcours } from '../../engine/pnjDeCarriere';
import {
  doterLePorteur,
  reunirLesBourses,
} from '../../engine/bourse';
import { itemCapability } from '../../engine/capabilities';
import { estUnTraitDArmure } from '../../engine/armourBypass';
import { lierLesComposants } from '../../engine/magic';
import { ecrireLesGrimoires } from '../../engine/grimoire';
import { sortsSousSesGabarits } from '../../engine/sortsDuPnj';
import { bonus, blessuresReconciliees, blessuresPosees, blessuresDUneCreatureType } from '../../engine/characteristics';
import { indiceSurLeProfil } from '../../engine/formule';
import { resizeBySteps, SIZE_ORDER, SizeCategory, sizeFromTraits } from '../../engine/size';
import { acquerirTalent, predictionEcrite } from '../../engine/acquisitionTalents';
import { appliquerAcquisitions } from '../../engine/talentEffects';
import { apportsDesTalents } from '../../engine/talentsPossedes';
import { parsePsychTraits } from '../../engine/psychology';
import { reposerLesEffetsActifs } from '../../engine/conditions';
import { traitCharMods, traitPassiveMods, mutationsAtSpawn, markMutationsAtSpawn, constructionDeNuee, isSwarm } from '../../engine/traits/dispatch';
import {
  mutationById,
  mutationTablePlayerLabel,
  tirerLaMutation,
} from '../../data/schemas/catalogue/mutations';
import { cibleTiree, deDeCible } from '../../data/schemas/catalogue/obsessions';
import { totalDuDe, type FluxDeDes, type SourceDeDes } from '../../engine/dice';
import { DeSansPorte, sourceAuxFaces, sourceSansDe } from '../rollSeam';
import { nomAuDeDeLaDotation, refLabel } from '../../data/schemas/catalogue/libelles';
import { t as tr } from '../../i18n';
import { alignementDesTablesEdoc, mutationTableIdFor } from '../../engine/corruption';
import {
  detachMutation,
  poserLesTraitsDeLaMutation,
  type Mutation,
  tablesDeCiblesDe,
} from '../../engine/corruption';
import { heroDeFiche } from '../../engine/heroDeFiche';
import { altitudeDe } from '../../engine/trauma';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { partDeLaFiche, possessionsAuxDes, quantiteImprimee, type FicheDeHerosEcrite } from '../../data/schemas/grammaire/ficheDeHeros';
import { groupsFor } from '../../engine/groups';
import { creatureAttacks } from '../../engine/creatureAttacks';
import { freeAttackWeapon } from '../../engine/combat';
import { talentDamageBonus } from '../../engine/combatFeatures/dispatch';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { weaponFromTrait, weaponsFromTraits, ajusterTraitsDuProfil } from '../../engine/creatureEquip';
import { planDeLEspece } from '../../data/schemas/catalogue/planDeBestiaire';
import { garanti } from '../../lib/garanti';
import { estPoseParSesPonts } from '../planDeNavire';
import type { GabaritApplique } from '../../data/schemas/grammaire/gabaritDeCreature';
import {
  completerLaPose,
  memePose,
  deplierLeProfil,
  deplierLesDotations,
  faimDesGabarits,
} from '../../engine/gabaritsDeCreature';

/**
 * Pose la position d'un combattant (`positionPosee`) et re-dérive ses drapeaux positionnels — SOURCE UNIQUE de la
 * cohérence position↔scène. À appeler au SPAWN et à CHAQUE déplacement (combat, poussée/traction, course, téléport,
 * chute, avance navale). Un corps que la scène porte (`porteParLaScene`) se tient à la case de son entité dans `scene`,
 * sinon à la sienne : `p` ne le déplace pas, et `false` dit qu'il n'est pas allé en `p`.
 */
export function placeCombatant(c: Combatant, scene: Scene | null | undefined, p: { x: number; y: number; z?: number }, cat: Catalogue = catalogueDuProcessus()): boolean {
  const porte = porteParLaScene(c, cat);
  const entite = porte ? scene?.entities.find((e) => e.id === c.id) : undefined;
  const ancre = entite ? { ...entite.pos, z: entite.z ?? 0 } : porte ? c.pos : undefined;
  const pose = ancre ?? p;
  const z = pose.z ?? 0;
  if (c.escalade && (c.pos?.x !== pose.x || c.pos.y !== pose.y || (c.pos.z ?? 0) !== z)) c.escalade = undefined;
  c.pos = { ...positionPosee(scene, pose, cat, altitudeDe(c, cat)), ...serreEn(scene, pose, c, cat) };
  // HEPG 40 l.15
  if (c.activeEffects?.some((e) => e.aPorteeDeBras)) {
    const echelle = echelleDe(scene);
    c.activeEffects = c.activeEffects.filter((e) => !e.aPorteeDeBras || (e.aPorteeDeBras.z ?? 0) === z && distanceEntre(echelle, e.aPorteeDeBras, pose) <= reachTiles(null, echelle));
  }
  // Drapeau POSITIONNEL « hors de son terrain » (op passive `offTerrainMod` — Créature marine MDG 82 l.17 /
  // Aquatique MSRC 52 l.9) : re-dérivé à CHAQUE placement (chokepoint UNIQUE du positionnement). Un porteur
  // dont la case n'est pas de son terrain d'élection (`eau`) subit mSet/testDR ; sans passif, no-op.
  const req = c.traits || c.activeEffects?.length ? requiredTerrains(c, cat) : [];
  if (req.length) c.offTerrain = !req.includes(terrainSousLeCorps(scene ?? null, pose, cat));
  else if (c.offTerrain) delete c.offTerrain;
  // Drapeau POSITIONNEL « navire sur ses ponts » (#3686) : re-dérivé au même chokepoint.
  if (scene && estPoseParSesPonts(scene, c.id, cat)) c.surSesPonts = true;
  else if (c.surSesPonts) delete c.surSesPonts;
  return pose.x === p.x && pose.y === p.y && z === (p.z ?? 0);
}

/** Pose `c` sur `p` (`placeCombatant`) et les corps qu'il emmène avec lui (`corpsEntraines`) ; rend la pose de
 *  `c`. LDB 14 l.177 ; VDM 27 l.65 */
export function placerLeCouple(battle: Pick<BattleState, 'combatants'> | null, scene: Scene | null | undefined, c: Combatant, p: { x: number; y: number; z?: number }, cat: Catalogue = catalogueDuProcessus()): boolean {
  return corpsEntraines(battle, c).map((corps) => placeCombatant(corps, scene, p, cat))[0];
}

/** Terrain sous un corps posé en `p` : celui de sa case, le seul de la ville au déplacement libre. PAS de scène = pas de tuile, donc le terrain que le
 *  dataset déclare comme l'ABSENCE (`terrainAbsent`, `noyau/monde/terrain`) — aucun porteur ne l'élit, le
 *  drapeau `offTerrain` tombe donc à VRAI, comme avec le repli d'id récité qui vivait ici (#1789). */
export function terrainSousLeCorps(scene: Scene | null, p: { x: number; y: number; z?: number }, cat: Catalogue): string {
  if (!scene) return terrainAbsent(cat);
  return scene.deplacement === 'libre' ? layerTiles(scene)[0] : tileAt(scene, p.x, p.y, p.z ?? 0, cat);
}

/** Forme du corps d'un Combattant aux Traits `traits` (Tableau de Localisation, LDB 76 l.15-29), lue de même par le spawn
 *  d'une créature et celui d'un statbloc : celle que déclare le plan de son espèce (`planDeLEspece`), la table par défaut
 *  pour une Nuée (LDB 85 l.253) ou un statbloc sans espèce. */
function formeDuCorps(traits: TraitsDesignes, species: string | undefined, cat: Catalogue): BodyShape {
  if (species === undefined || isSwarm(traits, cat)) return 'humanoide';
  return garanti(planDeLEspece(species, cat), species, 'espèce du plan de bestiaire').localisations;
}

function charsFrom(src: Partial<Record<string, number | null>>, fallback = 30): Characteristics {
  const chars = {} as Characteristics;
  for (const k of CHAR_KEYS) {
    const v = src[k];
    chars[k] = v === null ? 0 : v ?? fallback;
  }
  return chars;
}


/** Ce qu'une Nuée parmi `traits` ajoute au profil, non imprimé. LDB 85 l.253 ; ZI 13 l.17-19 (Nuée imprimée). Ses Blessures : `effectiveMaxWounds`. */
const caracsDeNuee = (traits: TraitsDesignes | undefined, cat: Catalogue): Partial<Characteristics> =>
  (isSwarm(traits, cat) ? { 'capacite-de-combat': constructionDeNuee(traits, cat)!.capaciteDeCombat } : {});

function applySwarmBuild(chars: Characteristics, traits: TraitsDesignes | undefined, cat: Catalogue): Characteristics {
  for (const [k, v] of Object.entries(caracsDeNuee(traits, cat))) chars[k as keyof Characteristics] += v;
  return chars;
}

/** Mutation / Corruption mentale (LDB 85 l.92/245 ; EDOC 084 l.7, l.12) : les mutations d'un statbloc, tirées sur les
 *  Tableaux des Corruptions, à la colonne de l'alignement du Trait quand la règle met les tables d'EDOC en jeu, sur le
 *  `flux` du porteur ; seul l'arg ABSENT tire. Un `arg` irrésolu LÈVE : le schéma d'instance le refuse
 *  (`refusDArgHorsRegistre`, `data/schemas/grammaire/reference.ts`) — #1853. */
function spawnMutations(traits: TraitList | undefined, flux: FluxDeDes, cat: Catalogue): Mutation[] {
  const specs = mutationsAtSpawn(traits, cat);
  const mark = markMutationsAtSpawn(traits, cat);
  const tirer = (table: string): Mutation => garanti(tirerLaMutation(table, (id, de) => totalDuDe(de, flux(de, mutationTablePlayerLabel(id, cat))), cat), table, 'mutation tirée');
  const mutations = specs.map((s) => {
    if (!s.mutationId) {
      const table = s.alignement && alignementDesTablesEdoc(cat) ? mutationTableIdFor(s.kind, s.alignement, cat) : s.kind;
      return tirer(table);
    }
    const m = mutationById(s.mutationId, cat);
    if (!m) throw new Error(`spawn : la mutation « ${s.mutationId} » d'un trait de statbloc ne résout aucune entrée (#1853).`);
    return m;
  });
  // Marque du Chaos (EDOC 104 l.131-133) : ⌈1d`countDie`/`countDivide`⌉ tirages, alternant `first` puis
  // l'autre nature, sur les tables `mentalTable`/`physTable` — MÊME flux (ordre de tirage stable).
  if (mark) {
    const count = Math.ceil(flux({ n: 1, sides: mark.countDie }, tr('pnj.de.mutations')) / mark.countDivide);
    const other = mark.first === 'mentale' ? 'physique' : 'mentale';
    for (let i = 0; i < count; i++) {
      const kind = i % 2 === 0 ? mark.first : other;
      mutations.push(tirer(kind === 'mentale' ? mark.mentalTable : mark.physTable));
    }
  }
  return mutations;
}

/** Le porteur NÉ avec ses mutations les porte comme celui qui les a GAGNÉES en jeu : armé de ses Traits
 *  (`weaponsFromTraits`), chaque instance attachée par `porterLesMutations`, sur le flux `mut:<id>` de
 *  `des`. LDB 85 l.245 ; #1853. */
function attacherMutationsDeSpawn(c: Combatant, traits: TraitList | undefined, des: SourceDeDes, cat: Catalogue): void {
  const flux = des(`mut:${c.id}`);
  c.weapons = weaponsFromTraits(c.traits ?? [], c.size, cat);
  porterLesMutations(c, spawnMutations(traits, flux, cat), flux, cat);
}

/** Les mutations que l'auteur choisit au personnage `c` (`SceneEntity.mutations`), attachées après celles de son profil
 *  par `porterLesMutations`. #5704 */
function porterLesMutationsChoisies(c: Combatant, ids: readonly string[], des: SourceDeDes, cat: Catalogue): void {
  porterLesMutations(c, ids.map((id) => {
    const m = mutationById(id, cat);
    if (!m) throw new Error(`spawn : la mutation choisie « ${id} » de « ${c.id} » ne résout aucune entrée (#5704).`);
    return m;
  }), des(`mutations-choisies:${c.id}`), cat);
}

/** `c` porte chaque mutation de `mutations` comme la mutation gagnée en jeu (`attacherLaMutation`), ses Cibles tirées
 *  sur `flux`. EDOC 084 l.166, l.183 */
function porterLesMutations(c: Combatant, mutations: readonly Mutation[], flux: FluxDeDes, cat: Catalogue): void {
  const cible = (table: TableDAttache): string => {
    const de = deDeCible(table, cat);
    return cibleTiree(table, totalDuDe(de, flux(de, dataLabel(libelleDeValeur(tablesDAttacheSchema, table)))), cat);
  };
  for (const m of mutations) attacherLaMutation(c, m, tablesDeCiblesDe(m).map(cible), null, cat);
}

/** Les entrées `livre` d'un profil (Compétences, Talents), celles de l'auteur `auteur` posées par-dessus : une entrée de
 *  l'auteur remplace celle du profil qu'elle désigne (`meme`), les autres s'ajoutent. MyEdO/game#5815 */
const parDessus = <T>(livre: readonly T[], auteur: readonly T[], meme: (a: T, b: T) => boolean): T[] =>
  [...livre.filter((s) => !auteur.some((a) => meme(a, s))), ...auteur];
/** L'entrée d'auteur `a` désigne l'entrée du profil `b` : même id, et même Spécialisation (`memeSpecialisation`) ou
 *  celle que `a` précise à `b`, imprimée sans elle (LDB 10 l.17). MyEdO/game#5817 */
const memeEntree = (a: { id: string; spec?: string }, b: { id: string; spec?: string }) => a.id === b.id && (memeSpecialisation(a.spec, b.spec) || b.spec === undefined);
/** Les Talents que l'auteur `extras` écrit : les siens (`SpawnExtras.talents`) et ceux de ses notes « swap ». */
const talentsEcrits = (extras: SpawnExtras | undefined): TalentRef[] => [...(extras?.talents ?? []), ...swapsDe(extras).flatMap((s) => s.ajouteTalents ?? [])];
/** Les Talents d'un profil `livre`, ceux de l'auteur (`talentsEcrits`) posés par-dessus (`parDessus`). */
const talentsDAuteur = (livre: readonly TalentRef[] | undefined, extras: SpawnExtras | undefined): TalentRef[] =>
  parDessus(livre ?? [], talentsEcrits(extras), memeEntree);
/** Les Compétences et les Talents imprimés de la créature `c`, désignés pour le porteur `id` (`competencesDesignees`,
 *  `talentsDesignes`) : un choix du livre que l'auteur `extras` tranche (`specialisees`) l'est par lui. LDB 09 l.40 */
function imprimesDesignes(c: CreatureData, id: string, extras: SpawnExtras | undefined, des: SourceDeDes, cat: Catalogue): { skills: SkillRefDesignee[]; talents: TalentRef[] } {
  const skills = competencesDesignees(specialisees(c.skills, extras?.specialisations), `spec:${id}`, des, cat);
  return { skills, talents: talentsDesignes(specialisees(c.talents, talentsEcrits(extras)) ?? [], skills, `spec:${id}`, des, cat) };
}
/** Le profil `profil` sans `mods`. */
const ote = (profil: Characteristics, mods: Partial<Record<CharKey, number>>): Characteristics => {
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
    if (t) out.push({ talentId: t.id, spec: ref.spec, times: ref.times ?? 1 });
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

/** L'auteur de `extras` tranche-t-il par ses options tout le choix que le Trait imprimé `t` laisse (`choixDeLArg`) ? #7800 */
function choixTranche(t: TraitPose, extras: SpawnExtras | undefined): boolean {
  const choix = choixDeLArg(t.arg);
  const precises = (extras?.optionals ?? []).filter((e) => !isOptionalNote(e) && e.id === t.id && e.arg !== undefined && !choixDeLArg(e.arg));
  return choix > 0 && precises.length >= choix;
}

/** Les Traits imprimés `imprimes`, hors ceux dont l'auteur a tranché le choix, que les Traits des gabarits de `extras` ne posent pas, et ceux-ci, chacun complétant
 *  le même Trait imprimé (`memePose`, `completerLaPose`) ; un Indice imprimé qu'un gabarit réduit l'est (`traitsAMoitie`).
 *  TT 10 l.117-227 ; TNP 14 l.5 ; MyEdO/game#6016 */
function traitsSousLesGabarits<T extends TraitPose>(imprimes: readonly T[], extras: SpawnExtras | undefined, cat: Catalogue): { gardes: T[]; poses: (T | TraitPose)[] } {
  const desGabarits = extras?.traitsDesGabarits ?? [];
  const moitie = (t: T): T => (typeof t.value === 'number' && extras?.traitsAMoitie?.includes(t.id) ? { ...t, value: Math.floor(t.value / 2) } : t);
  const gardes = imprimes.filter((t) => !choixTranche(t, extras) && !desGabarits.some((x) => memePose(x, t, cat))).map(moitie);
  const completes = desGabarits.map((pose) => {
    const imprime = extras?.traitsRemplaces?.includes(pose.id) ? undefined : imprimes.find((t) => memePose(t, pose, cat));
    return imprime ? completerLaPose(imprime, pose) : pose;
  });
  return { gardes, poses: [...gardes, ...completes] };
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
  }, dejaPortes),
  ...gagnes.map((t) => resoudreTrait(t)),
];

/** Les Traits que l'individu ajoute à ses `poses` (`idsDesTraitsGagnes`), sans ce que confère un Trait `retires` par une
 *  variante. LDB 23 l.128 ; LDB 85 l.108 ; ZI 13 l.17-19 */
function posesGagnees(poses: readonly TraitPose[], extras: SpawnExtras | undefined, retires: ReadonlySet<string>, cat: Catalogue): Pick<TraitInstance, 'id' | 'value'>[] {
  const appris = (extras?.learnedTraits ?? []).filter((id) => !retires.has(id));
  return idsDesTraitsGagnes(poses.filter((t) => !retires.has(t.id)), appris, cat).map((id) => {
    const value = extras?.valeursDesTraitsAppris?.[id];
    return value === undefined ? { id } : { id, value };
  });
}

/** Le porteur d'un profil IMPRIMÉ (« – » → 0, #2304) : ses Indices formulés se lisent sur ce profil. Rendu
 *  d'exploration d'une entité, invocation. MCLB 39 l.18 */
export const porteurDuProfil = (id: string, char: Partial<Record<string, number | null>>, cat: Catalogue = catalogueDuProcessus()): PorteurDeTraits => {
  const profil = charsFrom(char, 0);
  return { id, indice: indiceSurLeProfil((k) => profil[k], cat) };
};

/** Profil de l'individu au spawn : ses Caractéristiques aléatoires demandées, tirées sur le profil imprimé, `chars` et ses
 *  `imprimes`, ou celles de sa naissance en Personnage (`charsRolled`). LDB 77 l.107 ; CRB 102 l.19 */
const profilDeLIndividu = (chars: Characteristics, imprimes: Partial<Record<CharKey, number>>, id: string, charsRolled: Characteristics | undefined, aleatoire: boolean | undefined, des: SourceDeDes, cat: Catalogue): Characteristics =>
  charsRolled ? { ...charsRolled } : aleatoire ? ote(randomizeChars(ajoute(chars, imprimes), id, des, cat), imprimes) : chars;

/** `profil` à 0 sur chaque Caractéristique que l'individu n'a pas : celles que le tirage de sa naissance en Personnage laisse
 *  à 0 (`charsRolled`), sinon celles que son profil d'origine `origine` n'a pas (`sansCaracteristique`) et que ni
 *  gabarit ni variante ne lui donnent (`fixees`). LDB 77 l.107 ; EERC 027 l.17 ; ZI 13 l.17-19 ; ADE3 68 l.14-31 ; MyEdO/game#5912 */
const sansLesInexistantes = <P extends Partial<Record<CharKey, number>>>(profil: P, origine: PorteurDeProfil, { fixees, charsRolled }: { fixees?: Partial<Record<CharKey, number>>; charsRolled?: Characteristics }, cat: Catalogue): P => {
  const out = { ...profil };
  for (const k of CHAR_KEYS) if (out[k] && (charsRolled ? !charsRolled[k] : fixees?.[k] === undefined && sansCaracteristique(origine, k, cat))) out[k] = 0;
  return out;
};

/** Profil + modificateurs de PROFIL des traits `live` (Élite/Coriace/Brutal…) — pour les Indices formulés
 *  lus au spawn, qui doivent refléter les traits, alors que `characteristics` ne stocke que la base. */
function withTraitChars(chars: Characteristics, live: TraitsDesignes | undefined, cat: Catalogue): Characteristics {
  const out = { ...chars };
  for (const [k, v] of Object.entries(traitCharMods(live, cat))) out[k as keyof Characteristics] += v ?? 0;
  return out;
}

/** Ce qu'ajoutent au profil de base les Traits `traits` et les Talents `talents` d'un profil imprimé : leurs `charMod`, la
 *  construction d'une Nuée. EDO 79 l.11 */
function modsDuProfilImprime(traits: TraitsDesignes, talents: readonly TalentRef[] | undefined, cat: Catalogue): Partial<Record<CharKey, number>> {
  const mods = traitCharMods(traits, cat);
  const ajouts = [apportsDesTalents(talentsFromBook(talents, cat), cat).caracteristiques, caracsDeNuee(traits, cat)];
  for (const [k, v] of ajouts.flatMap((a) => Object.entries(a))) mods[k as CharKey] = (mods[k as CharKey] ?? 0) + v;
  return mods;
}

/** Les notes « swap » des options de l'auteur `extras`. */
const swapsDe = (extras: SpawnExtras | undefined): OptionalSwap[] =>
  (extras?.optionals ?? []).filter((e): e is OptionalSwap => isOptionalNote(e) && e.note === 'swap');

/** Le profil `profil` augmenté de `mods`. */
const ajoute = (profil: Characteristics, mods: Partial<Record<CharKey, number>>): Characteristics => {
  const out = { ...profil };
  for (const [k, v] of Object.entries(mods)) out[k as CharKey] += v ?? 0;
  return out;
};

/** Les bonus de Caractéristique des notes « swap » de l'auteur, qui donnent à la créature celle qu'elle n'a pas. ZI 13 l.17-19 */
function bonusDesVariantes(extras: SpawnExtras | undefined): Partial<Record<CharKey, number>> {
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
function auteurAvecLesGabarits(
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
function posesALaForceAugmentee(poses: readonly TraitPose[], force: number, augmentation: number, cat: Catalogue): TraitPose[] {
  const ecart = augmentation ? bonus(force) - bonus(force - augmentation) : 0;
  if (!ecart) return [...poses];
  return poses.map((t) => (typeof t.value === 'number' && entreeDe('traits', t.id, cat)?.bfInclus ? { ...t, value: t.value + ecart } : t));
}

/** Les poses `poses` du profil imprimé `profil` de `id`, chacune avec ce que son Indice compte déjà des Dégâts en plus que
 *  ses Talents `talents` donnent sans condition (`TraitInstance.talentsInclus`) ; tous, valeur maison (#7793), pour une arme
 *  sans Dégâts au catalogue. LDB 85 l.35 ; LDB 10 l.283 ; LDB 11 l.95 */
function posesAuxTalentsInclus(poses: readonly TraitPose[], talents: readonly TalentRef[] | undefined, profil: Characteristics, id: string, des: SourceDeDes, cat: Catalogue): (TraitPose & Pick<TraitInstance, 'talentsInclus'>)[] {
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
function profilDAuteur(base: Characteristics, imprimes: Partial<Record<CharKey, number>>, tailleDeBase: SizeCategory, id: string, extras: SpawnExtras | undefined, des: SourceDeDes, cat: Catalogue) {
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
function aLaValeurFixee(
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
const augmentationsGardees = (augmentations: Partial<Record<CharKey, number>>): Pick<Combatant, 'charAdvances'> =>
  (Object.values(augmentations).some((n) => n) ? { charAdvances: { ...augmentations } } : {});

/** Les Traits de l'individu, sans ceux que ses variantes retirent ni la Taille imprimée (les `imprimes` premiers) qu'une Taille facultative remplace. LDB 85 l.340 */
function traitsGardes<T extends TraitsDesignes[number]>(individu: readonly T[], imprimes: number, { retires, optPoses }: ReturnType<typeof profilDAuteur>): T[] {
  const tailleChangee = sizeFromTraits(optPoses) !== null;
  return individu.filter((t, i) => !retires.has(t.id) && !(tailleChangee && i < imprimes && sizeFromTraits([t]) !== null));
}

/** Ce que tout corps posé tient de son profil : ses Caractéristiques, sa psychologie lue de ses Traits, ses Compétences et
 *  Talents, sans arme ni armure. LDB 21 ; LDB 85 l.253 */
const socleDuCorps = (corps: {
  id: string; label: Combatant['label']; chars: Combatant['characteristics']; augmentations: Partial<Record<CharKey, number>>; size: Combatant['size'];
  traits: NonNullable<Combatant['traits']>; liveTraits: NonNullable<Combatant['liveTraits']>; species: string | undefined;
  skills: Combatant['skills']; talents: Combatant['talents']; talentsPortes: readonly TalentRef[];
  sorts: Combatant['spells']; movement: number; pos: { x: number; y: number; z?: number } | undefined;
}, cat: Catalogue): Omit<Combatant, 'wounds' | 'groups'> => ({
  id: corps.id,
  label: corps.label,
  camp: 'ennemis',
  ...(corps.liveTraits.length ? { liveTraits: corps.liveTraits } : {}),
  characteristics: corps.chars,
  ...augmentationsGardees(corps.augmentations),
  advantage: ELAN_NUL,
  conditions: [],
  weapons: [],
  armour: emptyArmour(),
  size: corps.size,
  bodyShape: formeDuCorps(corps.traits, corps.species, cat),
  ...parsePsychTraits(corps.traits, cat), // Peur/Terreur/Immunité (Nuée, Fabriqué compris) + traits ciblés depuis les traits (LDB 21+85)
  ...(isSwarm(corps.traits, cat) ? { swarm: true } : {}), // LDB 85 l.253
  ...(corps.sorts?.length ? { spells: corps.sorts } : {}),
  traits: corps.traits, // facultatifs inclus → attaques gratuites de créature en combat
  skills: corps.skills,
  talents: corps.talents,
  ...predictionEcrite(corps.talentsPortes),
  movement: corps.movement,
  ...(corps.pos ? { pos: corps.pos } : {}),
});

/** Le combattant que naît `corps`, aux Blessures que son `livre` pose sur son profil `imprime`, ses mutations et acquis reçus.
 *  LDB 77 l.89-93 ; LDB 06 l.682 ; LDB 10 l.109 */
function naitre(corps: Omit<Combatant, 'wounds'>, imprime: Omit<Combatant, 'wounds'>, livre: number | undefined, traits: NonNullable<Combatant['traits']>, des: SourceDeDes, cat: Catalogue): Combatant {
  const ne: Combatant = { ...corps, wounds: blessuresPosees(imprime, livre, undefined, cat) };
  const combattant: Combatant = { ...ne, wounds: blessuresReconciliees(ne, cat) };
  attacherMutationsDeSpawn(combattant, traits, des, cat);
  appliquerAcquisitions(combattant, cat);
  return combattant;
}

export function creatureToCombatant(creature: CreatureData, id: string, des: SourceDeDes, pos?: { x: number; y: number; z?: number }, extras?: SpawnExtras, cat: Catalogue = catalogueDuProcessus()): Combatant {
  // « – » imprimé (`null`) → 0 : #2304. Int/FM nulles d'un Fabriqué : LDB 85 l.142. Individu nommé jamais varié : LDB 77 l.83, MyEdO/game#5883.
  const base = charsFrom(creature.char, 0);
  const livreDesigne = imprimesDesignes(creature, id, extras, des, cat);
  const avecGabarits = auteurAvecLesGabarits(extras, livreDesigne.skills, livreDesigne.talents, base, {}, id, des, cat);
  const deLAuteur = isNamed(creature) ? { ...avecGabarits, randomChars: undefined } : avecGabarits;
  const sousLesGabarits = traitsSousLesGabarits(posesAuxTalentsInclus(creature.traits, livreDesigne.talents, base, id, des, cat), avecGabarits, cat);
  const talentsPortes = talentsDAuteur(livreDesigne.talents, avecGabarits);
  const auteur = profilDAuteur(base, {}, tailleDuProfil({ ...creature, traits: sousLesGabarits.poses, talents: talentsPortes }, cat), id, deLAuteur, des, cat);
  const { optPoses, size } = auteur;
  const posees = [...sousLesGabarits.poses, ...optPoses];
  const gagnes = posesGagnees(posees, avecGabarits, auteur.retires, cat);
  // Le profil imprimé compte déjà ses Talents, que `effectiveChar` et `effectiveMovement` ajoutent. EDO 79 l.11
  const talentsImprimes = talentsFromBook(livreDesigne.talents, cat);
  const apports = apportsDesTalents(talentsImprimes, cat);
  const dejaComptes = extras?.charsRolled ? {} : apports.caracteristiques;
  const fixe = aLaValeurFixee(auteur, avecGabarits?.caracteristiquesFixees, [...posees.slice(sousLesGabarits.gardes.length), ...gagnes], talentsPortes, dejaComptes, cat);
  const existantes = <P extends Partial<Record<CharKey, number>>>(profil: P): P => sansLesInexistantes(profil, { porteurDeFiche: { presetCreature: creature, presetId: id } }, { fixees: { ...bonusDesVariantes(extras), ...avecGabarits?.caracteristiquesFixees }, charsRolled: extras?.charsRolled }, cat);
  const augmentations = existantes(fixe.augmentations);
  const { forceAjoutee } = fixe;
  let { chars } = fixe;
  const talents = talentsFromBook(talentsPortes, cat);
  const poses = posesALaForceAugmentee(posees, chars.force, forceAjoutee, cat);
  const charsEff = existantes(withTraitChars(chars, [...optPoses, ...gagnes], cat));
  // Traits de l'individu, leurs Indices formulés lus sur ce profil (MCLB 39 l.18). Variante « swap »
  // (ZI) : RETIRE les Traits qu'elle nomme (Bestial/Dressé/Territorial) — en échange d'un bonus (appliqué
  // plus haut). Traits FACULTATIFS (LDB 76 l.45) fusionnés AVANT toutes les dérivations (armes, armure,
  // psy, nuée…), puis les Traits retirés par les variantes sont ôtés.
  const porteur = { id, indice: indiceSurLeProfil((k) => charsEff[k], cat) };
  const individu = traitsDeLIndividu(poses, porteur, des, { gagnes }, cat);
  const traits = traitsGardes(individu, sousLesGabarits.gardes.length, auteur);
  const ajoutes = new Set(individu.slice(sousLesGabarits.gardes.length));
  const liveTraits = traits.filter((t) => ajoutes.has(t));
  const livre = auteur.blessuresImposees ?? (typeof creature.char.B === 'number' && !auteur.profilChange ? creature.char.B : undefined);
  const skills = parDessus(skillsFromBook(livreDesigne.skills, auteur.avantTirage, `spec:${id}`, des, cat), auteur.competences, memeEntree);
  const swarm = isSwarm(traits, cat);
  if (swarm && !isSwarm(creature.traits, cat)) chars = applySwarmBuild(chars, traits, cat);
  chars = existantes(ote(chars, dejaComptes));
  const movement = (typeof creature.char.M === 'number' ? creature.char.M - apports.mouvement : 4) + (avecGabarits?.mouvement ?? 0); // facultatifs → liveTraits (effectiveMovement) ; TT 10 l.179, l.193, l.205
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    ...socleDuCorps({
      id, label: nomDuCorps(creature), chars, augmentations, size, traits, liveTraits, species: creature.appearance?.species,
      skills, talents, talentsPortes, sorts: creature.spells, movement, pos,
    }, cat),
    creatureId: creature.id, // identité bestiaire STABLE, résolue par id (jamais par `name`)
    ...(creature.appearance?.species ? { species: creature.appearance.species } : {}), // espèce du record (P2)
    ...(creature.followsCharacterRules ? { followsCharacterRules: true } : {}), // #152 : bestiaire HUMAIN rétro-flagué (CreatureData) — même prédicat unique que statblockToCombatant (#143)
    ...(creature.corruption != null ? { corruption: creature.corruption } : {}), // EDO 12 l.147 ; LDB 19
    groups: groupsFor({ creature }, cat), // Groupes déclarés par l'entrée et son genre ; Traits et culte lus en direct (`groupesDe`). LDB 21
  };
  // Écart du livre posé sur le profil imprimé, sans les facultatifs ni les Talents et Augmentations d'auteur, qui
  // déplacent ensuite le maximum : LDB 77 l.89-93, LDB 06 l.682.
  const imprime: Omit<Combatant, 'wounds'> = {
    ...sansBlessures, traits: traitsDeLIndividu(creature.traits, porteur, des, {}, cat), liveTraits: [], characteristics: ote(chars, augmentations),
    talents: talentsImprimes, size: auteur.optSize ?? tailleDuProfil(creature, cat),
  };
  return naitre(sansBlessures, imprime, livre, traits, des, cat);
}

/** Statbloc personnalisé COPIÉ de la créature `c` du Bestiaire pour le porteur `id`, que `statblockToCombatant` rend comme
 *  `creatureToCombatant` rend `c` sous cet `id` (#5762, #5766) : son profil imprimé (« – » gardé) ramené au profil de
 *  base, ôté de ce que le spawn du statbloc réapplique (`traitPassiveMods`, `apportsDesTalents`, `caracsDeNuee`), les
 *  Blessures d'une Nuée à celles d'une créature type (`blessuresDUneCreatureType`), ses Compétences et Talents
 *  désignés pour `id` (`imprimesDesignes`), les premières à leur valeur sur ce profil ; ses Traits, sorts et sa dotation, par id ;
 *  ses Groupes et ceux de son genre (`groupsFor`). */
export function statblockDeLaCreature(c: CreatureData, id: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): CustomStatblock {
  const { skills, talents } = imprimesDesignes(c, id, undefined, des, cat);
  const retire = modsDuProfilImprime(c.traits, talents, cat);
  const nuee = isSwarm(c.traits, cat);
  const groupes = groupsFor({ creature: c }, cat);
  const char: CustomStatblock['char'] = {};
  const imprimee = (k: CharKey) => typeof c.char[k] === 'number';
  for (const k of CHAR_KEYS) char[k] = imprimee(k) ? c.char[k]! - (retire[k] ?? 0) : null;
  const mouvement = traitPassiveMods(c.traits, cat).reduce((n, m) => (m.op.op === 'moveMod' ? n + m.op.mod : n), apportsDesTalents(talentsFromBook(talents, cat), cat).mouvement);
  if (typeof c.char.M === 'number') char.M = c.char.M - mouvement;
  if (typeof c.char.B === 'number') char.B = nuee ? blessuresDUneCreatureType(creatureToCombatant(c, id, des, undefined, undefined, cat), cat) : c.char.B;
  return {
    type: 'statblock', label: c.label, char, traits: c.traits,
    ...(skills.length ? { skills: skills.map((s) => {
      const k = skillCharacteristicById(s.id, cat);
      return { ...s, value: s.value - (imprimee(k) ? retire[k] ?? 0 : 0) };
    }) } : {}),
    ...(talents.length ? { talents } : {}),
    ...(c.spells.length ? { spells: c.spells } : {}),
    ...(c.trappings.length ? { trappings: c.trappings } : {}),
    ...(groupes.length ? { groupes } : {}),
    ...(c.followsCharacterRules ? { followsCharacterRules: true } : {}),
    ...(isNamed(c) ? { named: true } : {}),
  };
}

export function statblockToCombatant(sb: CustomStatblock, id: string, des: SourceDeDes, pos?: { x: number; y: number; z?: number }, appearance?: EntityAppearance, extras?: SpawnExtras, cat: Catalogue = catalogueDuProcessus()): Combatant {
  // Traits à modificateurs de PROFIL (Élite, Coriace, Brutal, Rapide… — LDB 85) : un statbloc d'ÉDITEUR
  // part d'un profil standard et AJOUTE les Traits (LDB 77) → tous appliqués en DIRECT via `liveTraits`
  // (collecteur passif). `characteristics` reste le profil de BASE saisi ; `effectiveChar` ajoute les traits.
  const base = charsFrom(sb.char);
  const apportsImprimes = apportsDesTalents(talentsFromBook(sb.talents, cat), cat).caracteristiques;
  const imprimesSurLeProfil = modsDuProfilImprime(sb.traits ?? [], sb.talents, cat);
  const avecGabarits = auteurAvecLesGabarits(extras, sb.skills, sb.talents, base, imprimesSurLeProfil, id, des, cat);
  const deLAuteur = isNamed(sb) ? { ...avecGabarits, randomChars: undefined } : avecGabarits; // LDB 77 l.83
  const sousLesGabarits = traitsSousLesGabarits(posesAuxTalentsInclus(sb.traits ?? [], sb.talents, ajoute(base, imprimesSurLeProfil), id, des, cat), avecGabarits, cat);
  const talentsPortes = talentsDAuteur(sb.talents, avecGabarits);
  const tailleDesGabarits = sizeFromTraits(avecGabarits?.traitsDesGabarits) !== null;
  const auteur = profilDAuteur(base, imprimesSurLeProfil, tailleDuProfil({ size: tailleDesGabarits ? undefined : sb.size, traits: sousLesGabarits.poses, talents: talentsPortes }, cat), id, deLAuteur, des, cat);
  const { size } = auteur;
  const posees = [...sousLesGabarits.poses, ...auteur.optPoses];
  const gagnes = posesGagnees(posees, avecGabarits, auteur.retires, cat);
  const fixe = aLaValeurFixee(auteur, avecGabarits?.caracteristiquesFixees, [...posees, ...gagnes], talentsPortes, {}, cat);
  const existantes = <P extends Partial<Record<CharKey, number>>>(profil: P): P => sansLesInexistantes(profil, { porteurDeFiche: { statblock: sb } }, { fixees: { ...bonusDesVariantes(extras), ...avecGabarits?.caracteristiquesFixees }, charsRolled: extras?.charsRolled }, cat);
  const augmentations = existantes(fixe.augmentations);
  const { forceAjoutee } = fixe;
  let { chars } = fixe;
  const poses = posesALaForceAugmentee(posees, chars.force + (imprimesSurLeProfil.force ?? 0), forceAjoutee, cat);
  const designes = [...poses, ...gagnes];
  const skills = parDessus(skillsFromBook(sb.skills, auteur.avantTirage, `spec:${id}`, des, cat), auteur.competences, memeEntree);
  const talents = talentsFromBook(talentsPortes, cat);
  // Blessures : `char.B` saisi, réputé final avec ses Traits (LDB 77 l.89-93), écart figé à la naissance
  // (`blessuresPosees`) ; sinon, ou si le profil a changé, la formule par Taille (LDB 85).
  const livre = auteur.blessuresImposees ?? (!auteur.profilChange && typeof sb.char.B === 'number' ? sb.char.B : undefined);
  const charsEff = existantes(withTraitChars(ajoute(chars, apportsImprimes), designes, cat));
  const porteur = { id, indice: indiceSurLeProfil((k) => charsEff[k], cat) }; // MCLB 39 l.18
  const individu = traitsDeLIndividu(poses, porteur, des, { gagnes }, cat);
  const traits = traitsGardes(individu, sousLesGabarits.gardes.length, auteur);
  const swarm = isSwarm(traits, cat);
  chars = existantes(swarm ? applySwarmBuild(chars, traits, cat) : chars);
  const movement = (typeof sb.char.M === 'number' ? (sb.char.M as number) : 4) + (avecGabarits?.mouvement ?? 0); // traits → liveTraits (effectiveMovement) ; TT 10 l.179, l.193, l.205
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    ...socleDuCorps({
      id, label: sb.label, chars, augmentations, size, traits, liveTraits: [...traits], species: appearance?.species, // statbloc d'éditeur : tous les traits en direct
      skills, talents, talentsPortes, sorts: sb.spells, movement, pos,
    }, cat),
    ...(sb.inert ? { inert: true } : {}), // affût inerte servi (AA/MDG 54-58) : ciblable, sans réaction de combat ni tour
    ...(sb.followsCharacterRules ? { followsCharacterRules: true } : {}), // #143 : PNJ humain hostile MODÉLISÉ (Corruption/composant/maladie de personnage)
    groups: groupsFor({ extras: sb.groupes }, cat), // Groupes déclarés du statbloc ; Traits et culte lus en direct (`groupesDe`). LDB 21
  };
  // `char.B` d'une Nuée : celui d'une créature type, LDB 85 l.253 ; facultatifs, Talents et Augmentations d'auteur hors
  // de l'écart : LDB 77 l.89-93.
  const horsNuee = traitsDeLIndividu(sb.traits ?? [], porteur, des, {}, cat).filter((t) => !isSwarm([t], cat));
  const imprime: Omit<Combatant, 'wounds'> = {
    ...sansBlessures, traits: horsNuee, liveTraits: horsNuee, characteristics: ote(chars, augmentations),
    talents: talentsFromBook(sb.talents, cat), size: auteur.optSize ?? tailleDuProfil({ size: sb.size, traits: sb.traits, talents: sb.talents }, cat),
  };
  return naitre(sansBlessures, imprime, livre, traits, des, cat);
}

/** Un corps hors de son catalogue a franchi la porte (`sceneEntitySchema`, #1882) : bogue du jeu. */
export class RefIrresoluble extends Error {
  constructor(readonly ref: string, readonly entite: string) {
    super(`[spawn] réf. irrésoluble « ${ref} » (entité « ${entite} ») (#1882)`);
    this.name = 'RefIrresoluble';
  }
}

/** La fiche du corps que porte `porteur` : sa créature, portée à son `parcours` de carrière s'il en a un
 *  (`porterAuParcours`), sa coque, son engin ; lève `RefIrresoluble` hors de son catalogue. */
function ficheDuCorps(porteur: Extract<PorteurDeFiche, { ref: string } | { vehicule: string } | { engin: string }>, cat: Catalogue, id: string, des: SourceDeDes, pos?: { x: number; y: number; z?: number }, opts?: SpawnExtras): Combatant {
  if (porteur.vehicule !== undefined) {
    // MDG 59-70 : la coque (`vehicleCombatant`, facette `hull`), à PV, sans arme ni Mouvement, immune à la Psychologie,
    // sans `inert` : elle garde son tour ; objet inanimé, elle ne tient pas son camp (`checkBattleOver`). `camp: 'ennemis'`, que
    // `camp: 'groupe'` du membre change en `'heros'` (`combat/ouverture.ts`).
    const coque = fichePossedee({ vehicleId: porteur.vehicule, upgrades: opts?.upgrades }, cat);
    const c = coque && vehicleCombatant(coque, id);
    if (!c) throw new RefIrresoluble(porteur.vehicule, id);
    return { ...c, camp: 'ennemis', ...(pos ? { pos: { ...pos } } : {}) };
  }
  if (porteur.engin !== undefined) {
    const t = entreeDe('siegeEngines', porteur.engin, cat);
    if (!t) throw new RefIrresoluble(porteur.engin, id);
    const { endurance, B } = profilDeLaPiece(t, cat);
    return { ...inanimateCombatant({ id, label: t.label, refId: porteur.engin, bodyShape: 'engin', hull: { e: endurance, woundsB: B }, inert: true, footprint: t.siegeFootprint }, cat), camp: 'ennemis', ...(pos ? { pos: { ...pos } } : {}) };
  }
  const creature = entreeDe('creatures', porteur.ref, cat);
  if (!creature) throw new RefIrresoluble(porteur.ref, id);
  const c = creatureToCombatant(creature, id, des, pos, opts, cat);
  if (porteur.parcours) porterAuParcours(c, porteur.parcours, des, cat);
  return c;
}

/** LDB 77 l.7 ; #3684 ; #4348 ; #4208 */
function equiperDeLInventaire(
  c: Combatant,
  inventaire: InventaireDAuteur,
  resolveTrapping: TrappingResolver,
  trappings: CreatureData['trappings'] | undefined,
  traitsImprimes: TraitsDesignes,
  des: SourceDeDes,
  sansBourse: boolean,
  cat: Catalogue,
): void {
  const contexte = contexteDeNaissanceDObjet(c, cat);
  const objetsDeLaFiche = trappings ?? [];
  const armureDecriteParLeTrait = new Set<string>(objetsDeLaFiche.flatMap((r) => 'decritLeTraitArmure' in r ? [r.id] : []));
  let n = 0;
  const flux = des(`dotations-de-fiche:${c.id}`);
  const dues = dotationsDeLaFiche(objetsDeLaFiche, c, flux, cat);
  const refs = dues.prises.filter((r) => (estDotationDObjet(r) && !('decritLeTraitArmure' in r)) || estMention(r) || (!sansBourse && estDotationDArgent(r)));
  const fiche = doterLePorteur(resoudreLesDotations(refs, (de, ref) => totalDuDe(de, flux(de, nomAuDeDeLaDotation(ref, cat)))), () => `${c.id}-fiche-${n++}`, contexte, resolveTrapping, cat);
  const choisies = apparencesObjetsDe(c.appearanceOverride, c.creatureId, cat);
  for (const o of fiche.items) {
    o.possessionDeDepart = c.id;
    const apparence = choisies[o.trappingId ?? '']?.id;
    if (apparence !== undefined) choisirApparenceDObjet(o, apparence, resolveTrapping, cat);
  }
  const objets = dues.ecartees.filter(estDotationDObjet).map((ref) => ({ ref }));
  const ecartees = doterLePorteur({ objets, sommes: [], mentions: [] }, () => `${c.id}-ecartee-${n++}`, contexte, resolveTrapping, cat).items;
  if (fiche.mentions) c.mentions = [...c.mentions ?? [], ...fiche.mentions];
  const auteur = objetsDeLInventaire(inventaire, (t) => `${c.id}-objet-${t}`, choisies, resolveTrapping, contexte, cat)
    .filter((o) => !armureDecriteParLeTrait.has(o.trappingId ?? ''));
  if (!c.items?.length && !fiche.items.length && !auteur.length) return;

  const retire = (o: ItemInstance): boolean => {
    const v = inventaire[o.trappingId ?? ''];
    return typeof v === 'object' && v.count === 0;
  };
  const carriere = (c.items ?? []).filter((o) => !retire(o));
  const duProfil = fiche.items.filter((o) => !retire(o));
  for (const o of duProfil) {
    if (itemCapability(o, 'armureDeMonture')) o.equipped = !equipConflicts({ items: duProfil }, o, cat).length;
    if (o.equipped && equipConflicts({ items: carriere }, o, cat).length) o.equipped = false;
  }
  const auteurSeul = [];
  const redefinis: ItemInstance[] = [];
  for (const o of auteur) {
    const tenus = [carriere, duProfil].find((l) => l.some((i) => i.trappingId === o.trappingId && !redefinis.includes(i)));
    const index = tenus?.findIndex((i) => i.trappingId === o.trappingId && !redefinis.includes(i)) ?? -1;
    if (!tenus || index < 0) auteurSeul.push(o);
    else {
      const original = tenus[index];
      const redefini = { ...original, uid: o.uid, equipped: o.equipped, apparence: o.apparence ?? original.apparence, ...(o.money ? { money: o.money } : {}) };
      tenus[index] = redefini;
      redefinis.push(redefini);
    }
  }
  // À arme égale, celle de la fiche prend la main (`ensureDefaultLoadout`).
  const dotations = [...duProfil, ...carriere];
  for (const o of [...auteurSeul, ...redefinis]) {
    if (o.equipped) for (const x of equipConflicts({ items: dotations }, o, cat)) x.equipped = false;
  }
  c.items = armuresSousLesRegles([...dotations, ...auteurSeul], cat);
  reunirLesBourses(c);
  const deLaFiche = new Set(duProfil.map((o) => o.uid));
  ajusterTraitsDuProfil(c, c.items.filter((o) => deLaFiche.has(o.uid)), c.items.filter((o) => !deLaFiche.has(o.uid)), { armureDecriteParLeTrait: armureDecriteParLeTrait.size > 0, traitsImprimes, retires: [...fiche.items.filter(retire), ...ecartees] }, cat);
  const armeDEquipe = duProfil.find((o) => o.bouclierDEquipe && objetDeSlot(c, o.uid, cat));
  if (armeDEquipe) {
    ensureDefaultLoadout(c, cat);
    // ZI 44 l.55.
    const panoplie = c.loadouts?.find((set) => set.main === armeDEquipe.uid);
    if (panoplie) loadoutSetActive(c, panoplie.id);
  }
  recomputeLoadout(c, cat);
}

/** Donne son set à chaque arme de `c` qu'aucun de ses sets ne tient. LDB 14 l.136 */
function panoplierChaqueArme(c: Combatant, cat: Catalogue): void {
  for (const { uid } of c.items ?? []) {
    if (objetDeSlot(c, uid, cat) && !c.loadouts?.some((set) => set.main === uid || set.secondaire === uid)) c.loadouts = [...c.loadouts ?? [], { id: newLoadoutId(c), main: uid }];
  }
}

/** Un objet hors catalogue d'un personnage de scène (`objetsLibresSchema`). */
type ObjetLibre = ObjetsLibres[number];

/** Les objets sans stats (`customTrapping`) des objets hors catalogue `libres` du porteur `id`, chacun autant de fois que
 *  son nombre fixé (`quantiteImprimee` ; un nombre tiré aux dés est refusé, `refusDeLEntite`). MyEdO/game#5816 */
function objetsLibresDe(libres: readonly ObjetLibre[], id: string): ItemInstance[] {
  let n = 0;
  return libres.flatMap((l) => Array.from({ length: quantiteImprimee(l.count) }, () => customTrapping(l.texte, () => `${id}-libre-${n++}`)));
}

/** Un PNJ de la fiche `porteur` nommé `label`, aux dés de `des`, sans case, rencontre ni bourse, à ses `specialisations`
 *  (`SpawnExtras`) : le marin d'un rôle, l'exécutant d'une tâche payée. */
export const pnjSansCase = (porteur: PorteurDeFiche, id: string, label: string, des: SourceDeDes, cat: Catalogue, specialisations?: readonly RefDesignee[]): Combatant =>
  ({ ...spawnEnemy(porteur, id, undefined, des, { sansBourse: true, specialisations }, cat), camp: 'neutre', label: dataLabel(label) });

/** Le PNJ créé façon PJ de la fiche `fiche` (`heroDeFiche`) : il n'est pas un héros (`porteurDeFiche`). Son nom
 *  d'appoint est celui de son espèce. #5704 */
function ficheDuHeros(fiche: FicheDeHerosEcrite, cat: Catalogue, id: string, pos?: { x: number; y: number; z?: number }): Combatant {
  let n = 0;
  const label = libelleDe('species', fiche.species.id, cat);
  const c = heroDeFiche({ ...partDeLaFiche(fiche), id, label }, () => `${id}-heros-${n++}`, cat);
  return { ...c, camp: 'ennemis', ...(pos ? { pos: { ...pos } } : {}) };
}

/** Le combattant `id` de la fiche `porteur`, en `pos`, sous ce que l'auteur pose (`opts`) ; tout dé que sa fiche laisse à
 *  tirer est rendu par `des`. `portes` : tout ce que porte l'individu, déjà né, à la place des dotations de sa
 *  fiche et des Traits d'arme et d'armure qui les décrivent, sans objet compris, et ses sets d'armes dès que l'un d'eux
 *  tient un objet du sac. `gardes` : ce que l'individu, déjà né, garde de ses dotations et ce qu'il y a joint, une fois ses
 *  Traits ajustés à la dotation imprimée, sous ses sets d'armes. LDB 85 l.31-39 ; VDM 83 l.136-140 ; #6267 */
export function spawnEnemy(
  porteur: PorteurDeFiche,
  id: string,
  pos: { x: number; y: number; z?: number } | undefined, // z (étage) conservé sur c.pos via les spreads/shorthands ; absente : un assaillant sans case (`serieSubie`)
  des: SourceDeDes,
  opts?: { appearance?: EntityAppearance; inventaire?: InventaireDAuteur; objetsLibres?: readonly ObjetLibre[]; resolveTrapping?: TrappingResolver; mutations?: readonly string[]; sansBourse?: true } & Partial<Record<'portes' | 'gardes', Pick<Possession, 'items'> & Pick<Combatant, 'loadouts' | 'activeLoadoutId'>>> & Omit<SpawnExtras, 'gabarits'>,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant {
  const { gabarits } = porteur;
  const extras = { ...opts, gabarits };
  const c = porteur.presetCreature ? creatureToCombatant(porteur.presetCreature, id, des, pos, extras, cat)
    : porteur.statblock ? statblockToCombatant(porteur.statblock, id, des, pos, opts?.appearance, extras, cat)
    : porteur.heros ? ficheDuHeros(porteur.heros, cat, id, pos)
    : ficheDuCorps(porteur, cat, id, des, pos, extras);
  c.porteurDeFiche = porteur;
  if (opts?.mutations?.length) porterLesMutationsChoisies(c, opts.mutations, des, cat);
  const sorts = sortsSousSesGabarits(c, opts?.spells ?? [], des, cat, gabarits);
  if (sorts.length) c.spells = sorts;
  const faim = faimDesGabarits(gabarits, cat);
  if (faim) c.hunger = faim;
  const vehicule = porteur.vehicule === undefined ? undefined : fichePossedee({ vehicleId: porteur.vehicule, upgrades: opts?.upgrades }, cat);
  const pieces = postesDeLaCoque(opts?.postes, vehicule);
  if (pieces) c.postes = hydraterLesPostes(pieces, id, cat); // #222 — réf catalogue → base HYDRATÉE (couture unique)
  if (opts?.upgrades) c.upgrades = opts.upgrades;
  // Blindage (MDG 56 l.41/43) : PA de coque depuis les Traits du TYPE (`ship.traits`) + les Améliorations
  // d'INSTANCE (`upgrades`). Self-contained → posé ici (pas de post-pass type `applyShipPostes`). Consommé par
  // les dégâts navals (`applyOps` op `wounds` déduit `armour.corps`).
  if (estNavire(c, cat)) {
    const navalTraits = hullNavalTraits(c, cat);
    const ap = hullArmourBonus(navalTraits, cat);
    if (ap) c.armour.corps = (c.armour.corps ?? 0) + ap;
  }

  const a = opts?.appearance;
  if (a?.species) c.species = a.species; // espèce/race d'auteur, en combat comme en exploration
  if (a && Object.values(a).some((v) => v !== undefined)) c.appearanceOverride = a;
  // Tenue d'auteur (id) → `Combatant.career`, en combat comme en exploration.
  if (a?.tenue) c.career = a.tenue;
  const resolveTrapping: TrappingResolver = opts?.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat));
  const profil = profilDuPorteur(porteur, cat);
  const portes = opts?.portes;
  if (portes) {
    const { items, loadouts, activeLoadoutId } = structuredClone(portes);
    c.items = items;
    if (loadouts?.some((set) => items.some(({ uid }) => uid === set.main || uid === set.secondaire))) Object.assign(c, { loadouts, activeLoadoutId });
    c.traits = c.traits?.filter((x) => {
      const arme = weaponFromTrait(x, undefined, resolveTrapping, cat);
      return !(arme && estUneVraieArme(arme)) && (x.matiere === 'peau' || !estUnTraitDArmure(x, cat));
    });
  }
  const trappings = portes ? undefined : porteur.heros ? possessionsAuxDes(porteur.heros) : profil?.trappings;
  const inventaire = deplierLesDotations(gabarits ?? [], opts?.inventaire ?? {}, cat); // TT 03 l.341 ; MyEdO/game#6005
  if (trappings?.length || c.items?.length || Object.keys(inventaire).length) {
    equiperDeLInventaire(c, inventaire, resolveTrapping, trappings, profil?.traits ?? [], des, !!opts?.sansBourse, cat);
  }
  if (portes) {
    panoplierChaqueArme(c, cat);
    recomputeLoadout(c, cat);
  }
  if (opts?.gardes) {
    const { items, ...sets } = structuredClone(opts.gardes);
    if (items.length || c.items?.length || sets.loadouts) {
      c.items = items;
      if (sets.loadouts) Object.assign(c, sets);
      recomputeLoadout(c, cat);
    }
  }
  if (opts?.objetsLibres?.length) c.items = [...(c.items ?? []), ...objetsLibresDe(opts.objetsLibres, id)];
  if ((porteur.parcours || porteur.heros) && !opts?.sansBourse) argentDuPnj(c, des, cat);
  lierLesComposants(c, cat);
  ecrireLesGrimoires(c, cat);
  deciderApparencesDesArmes(resolveTrapping, c.weapons, c.appearanceOverride, c.creatureId, c.items, cat);
  chargerLesArmesDuCombattant(resolveTrapping, c, cat);
  return structuredClone(c); // #2097
}

/** La fiche du vivant que désigne `ref`, sans case ni dé, par la couture de spawn (`spawnEnemy`). */
export const ficheDuVivant = (ref: LivingRef, id: string, cat: Catalogue): Combatant =>
  spawnEnemy('id' in ref ? { ref: ref.id } : { statblock: ref.custom }, id, undefined, sourceSansDe, undefined, cat);

/** L'individu `id` né de `porteur` aux dés de `des`, et les Traits qu'il tire de ses poses `ajoutes`. */
export function naitreAuxTraits(porteur: PorteurDeFiche, ajoutes: TraitsDesignes, id: string, des: SourceDeDes, options: Parameters<typeof spawnEnemy>[4], cat: Catalogue): { c: Combatant; traits: TraitInstance[] } {
  const c = spawnEnemy(porteur, id, undefined, des, options, cat);
  return { c, traits: traitsDeLIndividu(ajoutes, { id, indice: indiceSurLeProfil(c, cat) }, des, { dejaPortes: c.traits }, cat) };
}

/** Ce que décide le premier dé que demande la fiche du porteur `porteur`, ses Traits `ajoutes` compris, qu'un figurant né
 *  sans dé (`sourceSansDe`) ne tire pas ; `null` : aucun. #7589 */
export function deDuFigurant(porteur: PorteurDeFiche, ajoutes: TraitsDesignes = [], cat: Catalogue): string | null {
  try {
    naitreAuxTraits(porteur, ajoutes, '__figurant__', sourceSansDe, undefined, cat);
    return null;
  } catch (e) {
    if (!(e instanceof DeSansPorte)) throw e;
    return e.quoi;
  }
}

/** Le refus d'auteur du figurant `porteur`, posé à l'emplacement `ou`, dont la fiche demande un dé ;
 *  `null` s'il n'en demande aucun. #7589 */
export function refusDuFigurant(ou: string, porteur: PorteurDeFiche, cat: Catalogue): string | null {
  const quoi = porteur.ref !== undefined && !entreeDe('creatures', porteur.ref, cat) ? null : deDuFigurant(porteur, [], cat);
  return quoi && tr('naissance.figurantAuTirageLibre', { ou, nom: profilDuPorteur(porteur, cat)?.label ?? porteur.ref ?? '', quoi });
}

/** Les refus des figurants que `valeur` (Effet, op, entrée de donnée) fait naître sans dé : l'équipage d'un navire hostile, dont les vagues montent (`monterLesVagues`), les adversaires d'une poursuite (`startPursuit`), le passant qu'un Obstacle de course met en péril, à toute profondeur. #7589 */
export function refusDesFigurants(valeur: unknown, cat: Catalogue): string[] {
  if (Array.isArray(valeur)) return valeur.flatMap((v) => refusDesFigurants(v, cat));
  if (typeof valeur !== 'object' || valeur === null) return [];
  const v = valeur as { op?: unknown; type?: unknown; foes?: LivingRef[]; crew?: { id: string }; passant?: { id: string } };
  const siens = [
    v.op === 'navireHostile' && v.crew ? refusDuFigurant('Équipage hostile', { ref: v.crew.id }, cat) : null,
    v.passant ? refusDuFigurant('Passant', { ref: v.passant.id }, cat) : null,
    ...(v.type === 'startPursuit' ? v.foes ?? [] : []).map((f) => refusDuFigurant('Poursuite', 'id' in f ? { ref: f.id } : { statblock: f.custom }, cat)),
  ].filter((r): r is string => r !== null);
  return [...siens, ...Object.values(valeur).flatMap((x) => refusDesFigurants(x, cat))];
}

/** Les Traits, les armes, l'armure et les Blessures de la bête `b` suivent les `mutations` que garde son corps, et ses Talents
 *  ceux qu'elles lui ont acquis (`Mutation.talentsAcquis`). Née en Personnage (`personnage`), ses Talents sont déjà ceux de son
 *  corps, son Trait de Taille dit la Taille de son corps, et ses Blessures se calculent sur son profil, ses Talents et ses Traits
 *  (`blessuresPosees`), sans l'écart imprimé au bestiaire. Mute `b`. ADE3 68 l.9, l.31, l.33-37 ; LDB 85 l.245 ; #6268 */
function poserLeCorps(b: Combatant, mutations: Mutation[] | undefined, personnage: boolean, cat: Catalogue): void {
  if (personnage) b.traits = b.traits?.map((t) => (sizeFromTraits([t]) ? { ...t, arg: b.size } : t));
  if (mutations?.length) {
    b.mutations = [];
    rapprocherDesMutations(b, () => {
      b.mutations = mutations;
      for (const m of mutations) {
        poserLesTraitsDeLaMutation(b, m, cat);
        if (!personnage) for (const talent of m.talentsAcquis ?? []) acquerirTalent(b, talent, cat);
      }
    }, null, cat);
  }
  if (personnage) b.wounds = blessuresPosees(b, undefined, undefined, cat);
}

/** La fiche de la bête ou du serviteur `p` sous les dés de `des`, à l'id de sa possession, les Traits appris d'une bête compris ; née en Personnage, à
 *  ses Caractéristiques et ses Augmentations, les objets de son sac et ses sets d'armes si elle le tient (`tientSonSac`) ;
 *  toute autre, à la dotation de sa fiche, ou, déjà `nee`, aux objets qu'elle a sur elle (`objetsSurElle`) et à ses sets.
 *  LDB 23 l.128 ; ADE3 68 l.5 ; VDM 83 l.136-146 ; #6267 ; #6536 */
export const ficheDeLaBete = (p: PossessionVivante, pos: { x: number; y: number; z?: number } | undefined, des: SourceDeDes, cat: Catalogue, nee?: true): Combatant => {
  const { ref, uid, corps } = p;
  const surElle = { items: objetsSurElle(p, cat), loadouts: corps?.loadouts, activeLoadoutId: corps?.activeLoadoutId };
  return spawnEnemy('id' in ref ? { ref: ref.id } : { statblock: ref.custom }, uid, pos, des, {
    charAdvances: corps?.charAdvances,
    ...(p.nature === 'bete' ? { charsRolled: p.charsRolled, learnedTraits: p.learnedTraits, valeursDesTraitsAppris: p.valeursDesTraitsAppris } : {}),
    ...(tientSonSac(p, cat) ? { portes: surElle } : nee ? { gardes: surElle } : {}),
  }, cat);
};

/** Une bête ou un serviteur possédé en combattant allié, à l'id de sa possession (`Possession.uid`), sous son nom (`possessionLabel`) : née aux
 *  faces tombées à son acquisition (`Possession.faces`), à celles de sa graine sans elles, ses Blessures courantes bornées au
 *  maximum du profil, ses objets (`ficheDeLaBete`), son état de corps (`corps`, `poserLeCorps`), et son Personnage si elle y
 *  est née ; détruite sans être morte, elle est hors du jeu. Source unique de la rencontre et du repos. #4804 #6143 #6267 #6268 #6536 #7465 */
export function projeterLaBete(p: PossessionVivante, pos: { x: number; y: number; z?: number } | undefined, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const c = ficheDeLaBete(p, pos, sourceAuxFaces(new Map(Object.entries(p.faces ?? {}))).des, cat, true);
  c.label = possessionLabel(p, cat);
  c.camp = 'groupe';
  const { activeEffects, psychTraits: acquis, loadouts: _sets, activeLoadoutId: _actif, ...corps } = structuredClone(p.corps ?? {});
  const tirees = c.mutations;
  if (tirees && corps.mutations) rapprocherDesMutations(c, () => { for (const m of tirees) detachMutation(c, m); }, null, cat);
  const b: Combatant = { ...c, ...corps };
  if (acquis) b.psychTraits = [...(b.psychTraits ?? []), ...acquis];
  poserLeCorps(b, corps.mutations, estNeeEnPersonnage(p), cat);
  if (activeEffects) reposerLesEffetsActifs(b, activeEffects, cat);
  if (p.blessures !== undefined) b.wounds = { ...b.wounds, current: Math.min(p.blessures, b.wounds.max) };
  if (p.destroyed && !b.dead) b.outOfRencontre = true;
  return b;
}

const projectionHorsRencontre = memoParIdentite((_cat: Catalogue) => new WeakMap<Possession, Combatant>());

/** La projection hors rencontre de la bête ou du serviteur `p` (`projeterLaBete`, sans case), une par version de la possession
 *  et par catalogue ; `ecrite`, celle dont `p` vient de reprendre le corps, reste la sienne. #4804 ; #7726 */
export function laBeteHorsRencontre(p: PossessionVivante, cat: Catalogue = catalogueDuProcessus(), ecrite?: Combatant): Combatant {
  const projections = projectionHorsRencontre(cat);
  const projection = ecrite ?? projections.get(p) ?? projeterLaBete(p, undefined, cat);
  projections.set(p, projection);
  return projection;
}
