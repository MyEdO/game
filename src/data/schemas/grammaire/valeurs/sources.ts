import type { z } from 'zod';
import { enumNomme } from './enums';

/** Les libellés des sources de spécialisations d'un objet (`specsSourceDObjetSchema`). */
const LIBELLES_DES_SOURCES_D_OBJET = { arcaneDomains: 'Domaines arcaniques', sorts: 'Sorts', potions: 'Potions', remedes: 'Symptômes soignés par un remède', poisons: 'Poisons', metiers: 'Métiers', lieuxDeLaCarte: 'Routes et régions de la carte du monde', creaturesVisees: 'Créatures que vise un artefact', creatures: 'Créatures à dépecer', difficulties: 'Difficultés' } as const;

/**
 * Registre d'où DÉRIVE le pool de spécialisations d'une def (`SpecsSource` ;
 * catalogue `SPEC_SOURCES`) — UNE déclaration pour les defs qui portent ce champ
 * (`skills`/`talents`/`traits` ; `trappings`, par `specsSourceDObjetSchema`). La couverture est TOTALE (toutes les clés de
 * `SPEC_SOURCES`, verrouillée par `grammaire/enums-nommes-grammaire.test.ts`) : elle ne peut pas être
 * partielle, les options SONT les clés de la table. `weaponsMelee`/`weaponsRanged` portent le
 * libellé de la catégorie de catalogue que leur `pool()` FILTRE (`trappings.categorie`,
 * `defs/objets/trappings.ts`), seule graphie FR déjà posée sur ce filtre.
 */
export const specsSourceSchema = enumNomme({
  weaponGroupsMelee: 'Groupes d’arme (mêlée)',
  weaponGroupsRanged: 'Groupes d’arme (distance)',
  winds: 'Vents de magie',
  cultBlessings: 'Bénédictions (dieux)',
  cultMiracles: 'Miracles (dieux)',
  cultChaos: 'Magie du Chaos (dieux)',
  seaShanties: 'Chansons de marin',
  careers: 'Carrières',
  ciblesPsy: 'Cibles psychologiques (Groupes, personnes)',
  vices: 'Vices',
  diseases: 'Maladies',
  sizes: 'Tailles',
  mutations: 'Mutations',
  breathTypes: 'Types de Souffle',
  damageTypes: 'Types de Dégâts (immunité)',
  weaponsMelee: 'Armes de mêlée',
  weaponsRanged: 'Armes à distance',
  exposureLevels: 'Degrés d’Exposition',
  terrainsDElection: 'Terrains d’élection',
  astres: 'Astres (soleil et lunes)',
  runes: 'Runes naines',
  runesMajeures: 'Runes naines maîtresses',
  groupesDAppartenance: 'Groupes d’appartenance (hors Groupes relatifs)',
  metauxEtGemmes: 'Métaux et gemmes',
  arts: 'Arts (spécialisations de la Compétence)',
  savoirs: 'Savoirs (spécialisations de la Compétence)',
  ...LIBELLES_DES_SOURCES_D_OBJET,
});
/** Les sources de spécialisations d'un objet (`trappings.specsSource`) : un objet de `trappings.json`, que lisent l'axe
 *  `ouvrage` et le Flow de l'Activité, un symptôme que soigne un remède, le poison que combat un antidote, un lieu de la carte du monde, ou le Domaine d'un objet magique, posé à la naissance de l'objet, le Groupe que vise son pouvoir, la créature dont vient une pièce, ou la Difficulté de son Test. VDM 72 l.19, VDM 73 l.11, VDM 75 l.255 ; CRB 097 l.37 ;
 *  ZI 46 l.23, ZI 47 l.113 ; EDOC 053 l.35 ; MDG 80 l.27 ; ADE II 21 l.118-133, l.466 ; LSS 42 l.50 */
export const specsSourceDObjetSchema = enumNomme(LIBELLES_DES_SOURCES_D_OBJET);
/** Registre partagé qui DÉRIVE le pool d'ids d'une `specs[]` (résolu en libellé par `specLabel`, énuméré
 *  par `wildcardSpecs`) — chaque valeur pointe UNE entrée du catalogue `SPEC_SOURCES` (SSOT, fin des
 *  `specs[]` maintenues à la main qui dérivaient) : `weaponGroupsMelee`/`weaponGroupsRanged` (Corps à
 *  corps / Projectiles — ids de `weaponGroups.json` filtrés par `combat`), `winds` (Focalisation —
 *  Domaines à `ventDeMagie` de `domains.json`, AFFICHE le Vent), `arcaneDomains` (Magie des Arcanes — Domaines
 *  `arcane` de `domains.json`, AFFICHE le Lore), `cultBlessings`/`cultMiracles`/`cultChaos` (Béni /
 *  Invocation / Magie du Chaos — `gods.id` filtrés par `blessings`/`miracles`/`chaosSpells`, AFFICHE le
 *  nom du dieu), `seaShanties` (Chanson de marin — ids de `sea-shanties.json`), `careers` (Identité secrète — ids de `careers.json`). Sources d'ARGUMENT de Trait
 *  (Immunité, Peur, Vulnérabilité, Mutation, Souffle…) : `ciblesPsy` (Cible d'un Trait psy ciblé — un Groupe de `groups.json` ; une scène admet en plus `@id`, un
 *  individu, `refusDuTraitPose` de `grammaire/reference.ts`),
 *  `groupesDAppartenance` (Ennemi de Sans Peur — la sous-liste `CIBLE_D_APPARTENANCE` de `groups.json`),
 *  `creaturesVisees` (De fléau, Anneau de protection — les Groupes du Tableau de créature aléatoire),
 *  `diseases` (Maladie — `maladies.json`), `sizes` (catégorie de Taille — `engine/size`), `mutations`
 *  (Mutation — `mutations.json`), `breathTypes` (Type de Souffle — `breath-types.json`), `damageTypes`
 *  (Immunité aux Dégâts — `damage-types.json`, lue par la Condition `has … what:'immunity'`), `weaponsMelee`/
 *  `weaponsRanged` (Arme / À distance, LDB 85 l.33/9 — `arg` = une arme PRÉCISE du catalogue `trappings`
 *  filtrée par `type`, `specsOpen` car ces traits acceptent aussi une attaque naturelle/générique hors
 *  catalogue), `exposureLevels` (Degré de Corruption — vocabulaire `ExposureLevel`), `difficulties`
 *  (Difficulté du Venin — vocabulaire `Difficulty`), `terrainsDElection` (terrain d'un marcheur —
 *  `terrains-d-election.json`), `arts`/`metiers`/`savoirs` (Artiste, Maître artisan et Travailleur qualifié, Savant — la liste
 *  `specs[]` de la Compétence). Absent = specs inline (`SpecEntry[]`). */
export type SpecsSource = z.output<typeof specsSourceSchema>;
