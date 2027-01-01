/** Les pièges qu'un piégeur pose, ce qui les fait voir, ce qu'ils font et ce qui les désarme. CRB 027 l.100-180 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { opsExecutees } from './mecanique/opsExecutees';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { bandeDeDR } from './valeurs/plages';
import { maisonSchema } from './valeurs/source';

/** Une sorte de piège. CRB 027 l.152-160 */
const sorteDePiegeSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  difficulty: difficultySchema,
  objet: ref('trapping').optional(),
  lame: z.literal(true).optional(),
  aLaPorte: z.literal(true).optional(),
  autourM: z.number().positive().optional(),
  maladresse: opsExecutees(),
  declenche: opsExecutees(),
  poids: z.number().positive(),
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  difficulty: { label: 'Difficulté de la pose' },
  objet: { label: 'Objet posé', hint: 'Pris au piégeur ; rendu si personne ne le déclenche' },
  lame: { label: 'Exige une lame', hint: 'Une arme à lame non tenue du piégeur, dont les Dégâts s’ajoutent au coup' },
  aLaPorte: { label: 'À une porte', hint: 'Il ne se pose qu’au pied d’une porte' },
  autourM: { label: 'Rayon en mètres', hint: 'Touche aussi qui se tient à cette distance ; absent : sa seule victime' },
  maladresse: { label: 'À la Maladresse du piégeur' },
  declenche: { label: 'Déclenché' },
  poids: { label: 'Préférence', hint: 'Le poids de ce piège quand le jeu choisit pour une bande' },
});

/** La Difficulté de repérer un piège posé à partir de `drMin`. CRB 027 l.171-180 */
const reperageSchema = nommerChamps(z.strictObject({ drMin: bandeDeDR.drMin, difficulty: difficultySchema }), {
  drMin: { label: 'DR de la pose', hint: 'À partir duquel la rangée se lit' }, difficulty: { label: 'Difficulté de le repérer' },
});

export const piegesSchema = nommerChamps(z.strictObject({
  pose: ref('skill'),
  reperer: ref('skill'),
  reperage: z.array(reperageSchema).min(1).refine((t) => t.every(({ drMin = 0 }, i) => drMin >= 0 && (!i || drMin < (t[i - 1].drMin ?? 0))) && !t[t.length - 1].drMin, 'les rangées vont du plus haut DR à 0.'),
  fouilleM: z.number().positive(),
  crans: z.number().int().positive(),
  declenche: opsExecutees(),
  sortes: listeCle(sorteDePiegeSchema, 'id', { min: { taille: 1, message: 'au moins une sorte de piège.' } }),
  maison: maisonSchema,
}), {
  pose: { label: 'Compétence qui pose et désarme' },
  reperer: { label: 'Compétence qui repère' },
  reperage: { label: 'Repérage' },
  fouilleM: { label: 'Rayon fouillé (m)', hint: 'Le petit espace que l’on examine, avec Avantage' },
  crans: { label: 'Désarmer, crans plus dur' },
  declenche: { label: 'À qui en déclenche un' },
  sortes: { label: 'Sortes de pièges' },
  maison: { label: 'Arbitrage maison' },
});

export type Pieges = z.output<typeof piegesSchema>;
export type SorteDePiege = z.output<typeof sorteDePiegeSchema>;
