/** Les listes de valeurs que l'éditeur offre. */
import type { FacadeFeature, RoofDefaults } from '../monde/scene';
import { eaveSideSchema, facadeFeatureKindSchema, roofProfileSchema } from '../../data/schemas/defs-scenes/architecture';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { optionsDuNoeud } from '../../data/schemas/grammaire/meta';
import { qualiteDeReposSchema, type QualiteDeRepos } from '../../data/schemas/grammaire/valeurs/enums';

/** Les hauteurs offertes au pinceau de hauteur, en mètres (`relief.ts`) : `plat` remet la surface à 0. */
export const HAUTEURS = [
  { cle: 'plat', metres: 0 },
  { cle: 'estrade', metres: 1 },
  { cle: 'surface', metres: 2 },
  { cle: 'haute', metres: 4 },
  { cle: 'contrebas', metres: -2 },
] as const;

/** Les profils de toit et leur libellé (`roofProfileSchema`). */
export const PROFILS_DE_TOIT = optionsDuNoeud(roofProfileSchema) as [NonNullable<RoofDefaults['profilDuToit']>, string][];

/** Les côtés d'égout bas d'un appentis (`eaveSideSchema`). */
export const COTES_D_EGOUT = eaveSideSchema.options;

/** Les qualités d'une offre de repos, chacune son libellé. */
export const QUALITES_DE_REPOS = optionsDuNoeud(qualiteDeReposSchema) as [QualiteDeRepos, string][];
/** Les environnements d'une scène ; ses ambiances. */
export const ENVIRONNEMENTS = sceneSchema.shape.environment.unwrap().options;
export const AMBIANCES = sceneSchema.shape.ambiance.unwrap().options;

/** Les sortes d'ouverture d'une façade et leur libellé (`facadeFeatureKindSchema`). */
export const SORTES_D_OUVERTURE = optionsDuNoeud(facadeFeatureKindSchema) as [FacadeFeature['kind'], string][];

/** Le nombre de copies d'une troupe (`{ geste: 'troupe' }`), bornes comprises. */
export const BORNES_DE_LA_TROUPE = { min: 2, max: 30 } as const;
