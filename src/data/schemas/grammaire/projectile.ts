/** Ce qu'un Sort fait de sa touche : son Souffle, son impact différé, les autres cibles de sa Zone.
 *  LDB 47 l.505 ; LDB 48 l.147-149, l.250 ; CRB 070 l.441-453 ; CRB 071 l.207, l.237-239 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { deDeTirageSchema } from './valeurs/des';
import { formuleSansTirageSchema } from './valeurs/formules';
import { maisonSchema } from './valeurs/source';
import { armourBypassSchema } from './mecanique/valeursDOp';
import { conditionSurLaVue } from './mecanique/conditions';
import { flowSchema } from './mecanique/declarationsRecursives';
import { SUJETS_DU_REGARD } from './mecanique/regimes';
import { voieDuTestSchema } from './mecanique/tests';
import { ref, refs } from './ref';

/** Le Type de Souffle que donne le Domaine qui sert au lancer. CRB 070 l.445-453 */
const typeDuSouffleDuDomaineSchema = nommerChamps(z.strictObject({
  type: ref('breathType'),
  damage: z.number().int().optional(),
  domains: refs('domain'),
  dieux: refs('god').optional(),
}), {
  type: { label: 'Type' },
  damage: { label: 'Dégâts en plus', hint: 'Absents, le Souffle de ce Type n’inflige aucun Dégât' },
  domains: { label: 'Domaines qui le lancent' },
  dieux: { label: 'Domaines du Chaos qui le lancent' },
});

/** L'attaque de Souffle qu'un Sort déclenche. LDB 47 l.505 ; LDB 51 l.17 ; CRB 070 l.441-453 ; CRB 074 l.33 */
export const souffleDuSortSchema = nommerChamps(z.strictObject({
  indice: formuleSansTirageSchema,
  range: formuleSansTirageSchema.optional(),
  radiusM: formuleSansTirageSchema.optional(),
  sansOpposition: z.literal(true).optional(),
  fumee: formuleSansTirageSchema.optional(),
  types: z.array(typeDuSouffleDuDomaineSchema).optional(),
}), {
  indice: { label: 'Dégâts', hint: 'Les Dégâts du Souffle, avant ceux que tout Projectile magique ajoute' },
  range: { label: 'Portée de la cible visée, en mètres', hint: 'Absente : la Portée du Sort' },
  radiusM: { label: 'Rayon autour de la cible visée, en mètres', hint: 'Absent : celui du Trait Souffle' },
  sansOpposition: { label: 'Sans Test opposé', hint: 'Le Souffle touche sans jet du lanceur ni Esquive' },
  fumee: { label: 'Rounds de fumée', hint: 'Ce que dure la fumée d’un Souffle de Fumée ; absents : ceux du Trait Souffle' },
  types: { label: 'Type selon le Domaine', hint: 'Le Type que donne le Domaine qui sert au lancer, avec ses Dégâts en plus' },
});

/** L'impact différé d'un Projectile magique. LDB 48 l.147-149 ; CRB 071 l.237-239 */
export const impactDiffereSchema = nommerChamps(z.strictObject({
  rounds: z.number().int().min(1),
  tests: z.array(voieDuTestSchema).min(1),
  metresParDR: formuleSansTirageSchema,
  metresParDRNegatif: z.union([deDeTirageSchema, formuleSansTirageSchema]),
  maison: maisonSchema,
}), {
  rounds: { label: 'Rounds d’attente', hint: 'L’impact tombe à la fin de ce Round, compté après celui du lancer' },
  tests: { label: 'Tests au choix' },
  metresParDR: { label: 'Mètres par DR', hint: 'Ce que chaque DR d’une réussite laisse déplacer l’impact, au choix du lanceur' },
  metresParDRNegatif: { label: 'Mètres par DR négatif', hint: 'Ce que chaque DR négatif déplace l’impact, au hasard' },
  maison: { label: 'Arbitrage maison' },
});

/** Ce que subissent les autres cibles de la Zone d'un Sort, ou de la Zone de `metres` au même centre.
 *  LDB 48 l.250 ; CRB 071 l.207 ; HEPG 45 l.135 */
export const voisinsDuProjectileSchema = nommerChamps(z.strictObject({
  damage: z.number().int().optional(),
  bypass: armourBypassSchema.optional(),
  parmi: conditionSurLaVue('Autres cibles touchées', SUJETS_DU_REGARD).optional(),
  effects: flowSchema.optional(),
  metres: formuleSansTirageSchema.optional(),
}), {
  metres: { label: 'Zone des autres cibles, en mètres', hint: 'Mesurée comme celle du Sort ; absente, la Zone du Sort' },
  damage: { label: 'Dégâts', hint: 'Ceux d’un Projectile magique ; absents, les seuls Effets' },
  bypass: { label: 'PA ignorés' },
  parmi: { label: 'Autres cibles touchées', hint: 'Celles que le Sort touche ; absentes, toutes' },
  effects: { label: 'Effets', hint: 'Ce que la touche fait ensuite à chacune ; absents, ses seuls Dégâts' },
});
