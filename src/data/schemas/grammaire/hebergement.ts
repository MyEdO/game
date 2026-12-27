import { nommerChamps } from './meta';
/**
 * COUCHAGES D'AUBERGE d'un hébergement (couchages et repas) : ceux d'un établissement de la carte (`worldMap.places[].services[].rest.couchages`,
 * `defs-scenes/worldmap.ts`), ceux d'une scène (`Scene.rest.couchages`, `defs-scenes/scene.ts`) et ceux d'un type
 * d'hébergement du catalogue (`lieux-services.json`, `defs/lieux/lieux-services.ts`), de la même forme. LDB 66 l.12-16 ; LDB 66 l.28 ; ACE 04 l.247. #4277
 */
import { z } from 'zod';
import { enumNomme, qualiteDeReposSchema } from './valeurs/enums';
import { moneyPartialSchema } from './valeurs/monnaie';
import { sourceRefSchema } from './valeurs/source';
import { ref } from './ref';
import { listeCle } from './collection-cle';

/** `RisqueDExposition` — le risque d'exposition à la maladie `maladie`, à `pourcent` %, de qui prend un couchage. ACE 04 l.247 */
export const risqueDExpositionSchema = nommerChamps(
  z.strictObject({ disease: ref('maladie'), pourcent: z.number().int().min(1).max(100) }),
  { disease: { label: 'maladie' }, pourcent: { label: 'pourcentage' } },
);

/** `CouchageDAuberge` — un couchage d'auberge : `price` absolu, jamais multiplié par la qualité ; `risque` d'exposition à une
 *  maladie de qui le prend. LDB 66 l.12-16, l.28 ; ACE 04 l.247 ; TAV 18 l.29-31 */
export const couchageDAubergeSchema = nommerChamps(z.strictObject({
  id: enumNomme({ commune: 'Chambre commune', chambre: 'Chambre', grande: 'Grande chambre', belle: 'Belle chambre', repas: 'Repas' }),
  price: moneyPartialSchema.optional(),
  risque: risqueDExpositionSchema.optional(),
  source: sourceRefSchema,
}), { id: { label: 'couchage' }, price: { label: 'prix' }, risque: { label: 'risque' }, source: { label: 'source' } });

/** Les couchages d'auberge d'un hébergement, un par `id`. */
export const couchagesDAubergeSchema = listeCle(couchageDAubergeSchema, 'id');

/** `ReposDAuberge` — la qualité et les couchages d'auberge d'un hébergement : ceux d'un établissement de la carte
 *  (`placeServiceSchema.rest`, `defs-scenes/worldmap.ts`) et ceux d'une scène (`sceneSchema.rest`,
 *  `defs-scenes/scene.ts`) ; `couchages` absent : ceux du catalogue. LDB 66 l.5 #5149 */
export const reposDAubergeSchema = nommerChamps(z.strictObject({
  qualiteDuRepos: qualiteDeReposSchema.optional(),
  couchages: couchagesDAubergeSchema.optional(),
}), { qualiteDuRepos: { label: 'qualité' }, couchages: { label: 'couchages' } });
