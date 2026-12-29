/** Les tableaux des poursuites : celle où chaque coureur compte sa Distance, et les épreuves d'une manche.
 *  AA 83 l.3-48, AA 83 l.50-114 ; LDB 15 l.117 */
import { z } from 'zod';
import { listeCle, ouvrirPortees } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe } from './mecanique/opsRecursives';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { nommerChamps } from './meta';
import { ref, refs, type PorteeLocale } from './ref';
import { diceSpecSchema } from './valeurs/des';
import { difficultySchema } from './valeurs/difficulte';
import { maisonSchema, sourceRefSchema } from './valeurs/source';

/** Ces structures ne servent qu'à la règle de la poursuite. */
const DE_LA_POURSUITE = { raison: 'les tableaux d’une poursuite, que seule sa règle compose', ticket: 451 } as const;

const OBSTACLES = { collection: 'obstacles', catalogue: 'Obstacles de la poursuite' } as const satisfies PorteeLocale;

/** Un Test à sa Difficulté. AA 83 l.78, l.92 */
const voieSchema = structureDuDomaine(nommerChamps(z.strictObject({ skill: ref('skill'), difficulty: difficultySchema }), {
  skill: { label: 'Compétence' }, difficulty: { label: 'Difficulté' },
}), DE_LA_POURSUITE);

/** Un Test et ce que son échec pose sur qui le jette. AA 83 l.92, l.97-98 */
const epreuveSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  passant: ref('creature').optional(),
  echec: executeesDe(),
}), 'difficulty'), {
  test: { label: 'Test' },
  passant: { label: 'Passant', hint: 'Le figurant qui le jette ; absent : le coureur' },
  echec: { label: 'À l’échec' },
}), DE_LA_POURSUITE);

/** L'enlisement : l'étreinte se resserre d'un dé par Round ; au dernier, l'épreuve, puis, ratée, la noyade. AA 83 l.92 */
const enlisementSchema = structureDuDomaine(nommerChamps(z.strictObject({ parRound: diceSpecSchema, rounds: z.number().int().positive(), epreuve: voieSchema, noyade: epreuveSchema }), {
  parRound: { label: 'Force ajoutée par Round' }, rounds: { label: 'Rounds avant l’épreuve' }, epreuve: { label: 'Épreuve' }, noyade: { label: 'Noyade, à l’épreuve ratée' },
}), DE_LA_POURSUITE);

/** Un Obstacle : qui l'aperçoit, le Test qui le négocie et les suites de son échec. AA 83 l.50-98 */
const obstacleSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
  milieux: refs('milieu', { min: 1 }).optional(),
  objets: refs('trapping', { min: 1 }).optional(),
  perception: difficultySchema.optional(),
  skill: ref('skill'),
  difficulty: difficultySchema,
  inapercu: difficultySchema.optional(),
  echec: executeesDe(),
  pireEchec: executeesDe().optional(),
  siBlesse: executeesDe().optional(),
  epreuve: epreuveSchema.optional(),
  enlisement: enlisementSchema.optional(),
  casse: diceSpecSchema.optional(),
  bloque: z.literal(true).optional(),
  devient: refs(OBSTACLES).optional(),
  laisse: ref(OBSTACLES).optional(),
}).superRefine((o, ctx) => {
  if ((o.perception === undefined) !== (o.inapercu === undefined)) ctx.addIssue({ code: 'custom', path: ['inapercu'], message: `Obstacle « ${o.id} » : qui peut passer inaperçu porte son Test de Perception et sa Difficulté inaperçue.` });
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  source: { label: 'Source', hint: 'Absente : celle de la règle' },
  maison: { label: 'Arbitrage maison' },
  milieux: { label: 'Milieux', hint: 'Les lieux où il se rencontre ; absent : partout' },
  objets: { label: 'Objets qui le créent', hint: 'Lâchés par un poursuivi ; l’Obstacle ne se rencontre pas autrement' },
  perception: { label: 'Perception', hint: 'La Difficulté du Test qui l’aperçoit ; absente : aperçu d’office' },
  skill: { label: 'Compétence' },
  difficulty: { label: 'Difficulté' },
  inapercu: { label: 'Difficulté inaperçu' },
  echec: { label: 'À l’échec' },
  pireEchec: { label: 'À l’Échec Impressionnant' },
  siBlesse: { label: 'À l’échec, si le coureur est blessé' },
  epreuve: { label: 'Épreuve après l’échec' },
  enlisement: { label: 'Enlisement' },
  casse: { label: 'Marchandises cassées' },
  bloque: { label: 'Barre la route', hint: 'L’échec laisse le coureur devant l’Obstacle jusqu’au Round suivant' },
  devient: { label: 'Devient à l’échec', texte: { regime: 'technique' } },
  laisse: { label: 'Laisse à l’échec', hint: 'L’Obstacle laissé derrière le coureur' },
}), DE_LA_POURSUITE);

/** Un milieu de course : la Distance qui sème, et le Test qui y trouve de quoi faire un Obstacle. AA 83 l.11-19, AA 83 l.64-66 */
const environnementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  evasion: z.number().int().positive(),
  milieux: refs('milieu', { min: 1 }),
  trouver: difficultySchema.optional(),
}), {
  evasion: { label: 'Distance d’évasion' },
  milieux: { label: 'Milieux' },
  trouver: { label: 'Trouver un Obstacle', hint: 'La Difficulté du Test de Perception ; absente : impossible' },
}), DE_LA_POURSUITE);

/** Une rangée du tableau de progression, lue au DR. AA 83 l.29-39 */
const progressionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dr: z.number().int().optional(),
  ecart: z.number().int().optional(),
  chute: z.literal(true).optional(),
}), {
  dr: { label: 'DR', hint: 'Le DR à partir duquel la rangée se lit ; absent : tout DR plus bas' },
  ecart: { label: 'Points ajoutés à la course', hint: 'Absent : le coureur n’avance pas' },
  chute: { label: 'Chute' },
}), DE_LA_POURSUITE);

/** L'épuisement d'une allure : le Test de Résistance de chaque Round nommé. AA 83 l.101-114 */
const epuisementSchema = z.array(structureDuDomaine(nommerChamps(z.strictObject({ round: z.number().int().positive(), difficulty: difficultySchema, mod: z.number().int().optional() }), {
  round: { label: 'Round' }, difficulty: { label: 'Difficulté' }, mod: { label: 'Modificateur', hint: 'Ce que le livre ajoute à la plus dure des Difficultés' },
}), DE_LA_POURSUITE)).min(1);

/** Déployer un Obstacle : le Test, les points perdus à l'échec, et l'Échec Impressionnant. AA 83 l.68 */
const deployerSchema = structureDuDomaine(nommerChamps(z.strictObject({ skill: ref('skill'), difficulty: difficultySchema, recul: z.number().int().positive(), pireEchec: executeesDe() }), {
  skill: { label: 'Compétence' }, difficulty: { label: 'Difficulté' }, recul: { label: 'Points perdus à l’échec' }, pireEchec: { label: 'À l’Échec Impressionnant' },
}), DE_LA_POURSUITE);

/** Ce qu'un échec à la Résistance ajoute à une bête forcée. EDOC 044 l.72 */
const betesSchema = structureDuDomaine(nommerChamps(z.strictObject({ pireEchec: executeesDe(), stupefiant: executeesDe() }), {
  pireEchec: { label: 'À l’Échec Impressionnant' }, stupefiant: { label: 'À l’Échec Stupéfiant' },
}), DE_LA_POURSUITE);

export const courseComplexeSchema = structureDuDomaine(nommerChamps(ouvrirPortees(z.strictObject({
  metresParPoint: z.number().int().positive(),
  ecartDuGroupe: z.number().int().positive(),
  evasionParDefaut: z.number().int().positive(),
  contournerDes: z.number().int().positive(),
  environnements: z.array(environnementSchema).min(1),
  allures: z.array(structureDuDomaine(nommerChamps(z.strictObject({ movement: z.number().int().positive(), difficulty: difficultySchema }), { movement: { label: 'Mouvement' }, difficulty: { label: 'Difficulté' } }), DE_LA_POURSUITE)),
  progression: z.array(progressionSchema).min(1),
  deployer: deployerSchema,
  chuteDeSelle: z.number().positive(),
  epuisement: structureDuDomaine(nommerChamps(z.strictObject({ aPied: epuisementSchema, enSelle: epuisementSchema, attele: epuisementSchema, betes: betesSchema }), {
    aPied: { label: 'À pied' }, enSelle: { label: 'La monture' }, attele: { label: 'Les animaux de trait' }, betes: { label: 'Ce que l’échec ajoute à une bête' },
  }), DE_LA_POURSUITE),
  relancer: z.array(voieSchema).min(1),
  obstacles: listeCle(obstacleSchema, 'id', { min: { taille: 1, message: 'La poursuite porte au moins un Obstacle.' } }),
}), [OBSTACLES]), {
  metresParPoint: { label: 'Mètres par point de Distance' },
  ecartDuGroupe: { label: 'Écart d’un groupe resserré (m)' },
  evasionParDefaut: { label: 'Distance d’évasion hors de tout milieu connu' },
  contournerDes: { label: 'Contourner dès', hint: 'La Distance d’évasion à partir de laquelle un Obstacle aperçu se contourne' },
  environnements: { label: 'Environnements' },
  allures: { label: 'Coureurs lents', hint: 'La Difficulté du Test à pied à ce Mouvement' },
  progression: { label: 'Progression', hint: 'De la meilleure rangée à la pire' },
  deployer: { label: 'Déployer un Obstacle' },
  chuteDeSelle: { label: 'Chute de selle ou de véhicule (m)' },
  epuisement: { label: 'Épuisement' },
  relancer: { label: 'Relancer des animaux Exténués' },
  obstacles: { label: 'Obstacles' },
}), DE_LA_POURSUITE);
export type CourseComplexe = z.output<typeof courseComplexeSchema>;
export type ObstacleDeCourse = CourseComplexe['obstacles'][number];

/** Les épreuves d'une poursuite par manches : ce que la manche fait tester, selon le lieu. LDB 15 l.117 */
export const epreuvesDePoursuiteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  source: sourceRefSchema,
  maison: maisonSchema,
  epreuves: listeCle(structureDuDomaine(nommerChamps(z.strictObject({
    id: z.string(), label: z.string().min(1), skills: refs('skill', { min: 1 }), milieux: refs('milieu', { min: 1 }).optional(), course: z.literal(true).optional(),
  }), {
    id: { label: 'Identifiant', texte: { regime: 'technique' } },
    label: { label: 'Libellé', texte: { regime: 'designation' } },
    skills: { label: 'Compétences au choix' },
    milieux: { label: 'Milieux', hint: 'Les lieux où elle se rencontre ; absent : partout' },
    course: { label: 'Manche courue', hint: 'Le bonus de Mouvement y compte' },
  }), DE_LA_POURSUITE), 'id', { min: { taille: 1, message: 'La poursuite porte au moins une épreuve.' } }),
}), {
  source: { label: 'Source' }, maison: { label: 'Arbitrage maison' }, epreuves: { label: 'Épreuves' },
}), DE_LA_POURSUITE);
export type EpreuveDePoursuite = z.output<typeof epreuvesDePoursuiteSchema>['epreuves'][number];
