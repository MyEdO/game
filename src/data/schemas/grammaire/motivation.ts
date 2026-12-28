/**
 * L'ACTE RECONNU (MyEdO/game#7318, MyEdO/game#7680) : ce que fait ou vit un héros et que le jeu reconnaît, à la Motivation
 * qu'il sert (`motivations.json`), au commandement qu'il enfreint ou à la pénitence qu'il accomplit (`gods.json`), et ce que rend l'acte de Motivation (la
 * règle `motivation` de `regles.json`). LDB 05 l.431-443 ; LDB 17 l.79-83 ; LDB 40 l.25-31, l.100
 */
import { z } from 'zod';
import { DECLENCHEURS_DE_L_ISSUE_D_UN_TEST } from '../../../engine/flowCore';
import { structureDuDomaine } from './interne/domaine';
import { champsDuTestVise, controlerLeTestVise, META_DU_TEST_VISE } from './mecanique/tests';
import { conditionSurLaVue } from './mecanique/conditions';
import { effectTriggerSchema } from './mecanique/declencheurs';
import { listeCle } from './collection-cle';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { charKeySchema } from './valeurs/profil';
import { maisonSchema } from './valeurs/source';
import { periodeDHorlogeSchema } from './valeurs/durees';

const champsDeLActe = {
  id: z.string().min(1),
  label: z.string().min(1),
  trigger: effectTriggerSchema,
  /** `target` : la victime ; `caster` : le porteur. */
  target: conditionSurLaVue('Cible de l’acte').optional(),
  test: nommerChamps(z.strictObject(champsDuTestVise).superRefine(controlerLeTestVise), META_DU_TEST_VISE).optional(),
  objets: nommerChamps(z.strictObject({
    groupes: refs('weaponGroup', { min: 1 }),
    objets: refs('trapping', { min: 1 }).optional(),
    sauf: refs('trapping', { min: 1 }).optional(),
  }), {
    groupes: { label: 'Groupes d’objets' },
    objets: { label: 'Objets', hint: 'Ceux que l’acte vise hors de ces Groupes' },
    sauf: { label: 'Sauf', hint: 'Les objets de ces Groupes que l’acte ne vise pas' },
  }).optional(),
  activites: refs('activity', { min: 1 }).optional(),
  /** MDG 11 l.72-74 */
  avantLaCaracteristique: charKeySchema.optional(),
  parLieu: z.literal(true).optional(),
  maison: maisonSchema.optional(),
};

const META_DE_L_ACTE = {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  trigger: { label: 'Déclenchement', hint: 'Ce que fait ou vit le héros' },
  target: { label: 'Cible', hint: 'Ce que vérifie la victime de l’acte, dont le héros est le lanceur ; absent, toute victime' },
  test: { label: 'Test', hint: 'Le Test que l’acte exige ; absent, tout Test' },
  objets: { label: 'Objets', hint: 'Les objets que vise l’acte ; absent, tout objet' },
  activites: { label: 'Activités', hint: 'Les Activités que vise l’acte ; absent, toute Activité' },
  avantLaCaracteristique: { label: 'Avant la Caractéristique', hint: 'L’acte vise toute autre Caractéristique, tant que celle-ci n’a pas les Augmentations que demande le Niveau suivant' },
  parLieu: { label: 'Par lieu', hint: 'Le même acte compte à nouveau dans un autre lieu' },
  maison: { label: 'Arbitrage maison' },
} as const;

/** Les déclencheurs qui portent ce que vise chaque champ de l'acte. */
const PORTEURS_DU_CHAMP = {
  target: { declencheurs: ['onAgression', 'onKill'], message: 'Seules une agression et une mise hors de combat ont une victime.' },
  test: { declencheurs: DECLENCHEURS_DE_L_ISSUE_D_UN_TEST, message: 'Seule l’issue d’un Test nomme le Test visé.' },
  objets: { declencheurs: ['onPort'], message: 'Seul un objet mis en usage nomme les objets visés.' },
  activites: { declencheurs: ['onActivite'], message: 'Seule une Activité accomplie nomme les Activités visées.' },
  avantLaCaracteristique: { declencheurs: ['onAugmentation'], message: 'Seule une Augmentation nomme une Caractéristique.' },
} as const satisfies Record<string, { declencheurs: readonly z.output<typeof effectTriggerSchema>[]; message: string }>;
type ChampPorte = keyof typeof PORTEURS_DU_CHAMP;

function controlerLActe(acte: { trigger: string } & { [C in ChampPorte]?: unknown }, ctx: z.RefinementCtx): void {
  for (const champ of Object.keys(PORTEURS_DU_CHAMP) as ChampPorte[]) {
    const { declencheurs, message } = PORTEURS_DU_CHAMP[champ];
    if (acte[champ] !== undefined && !(declencheurs as readonly string[]).includes(acte.trigger)) ctx.addIssue({ code: 'custom', path: [champ], message });
  }
}

/** Un acte est un événement du porteur, borné à ce qu'il vise : sa victime, le Test joué, l'objet, l'Activité ou la
 *  Caractéristique ; `parLieu` : le même acte compte à nouveau dans un autre lieu. LDB 17 l.81-83 */
export const acteReconnuSchema = nommerChamps(z.strictObject(champsDeLActe).superRefine(controlerLActe), META_DE_L_ACTE);

/** Un commandement que le jeu reconnaît : l'acte qui l'enfreint et les Points de Péché qu'il vaut. LDB 40 l.25-31 */
export const commandementSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...champsDeLActe, peche: z.number().int().min(1).max(3) }).superRefine(controlerLActe),
  { ...META_DE_L_ACTE, peche: { label: 'Points de Péché' } }),
  { raison: 'l’acte qui enfreint le commandement d’un dieu : seuls les dieux en portent', ticket: 7680 });

/** La Détermination que rend un acte où le héros suit sa Motivation, et la période où le même acte ne paie qu'une fois.
 *  LDB 17 l.81-83 */
export const gainDActeReconnuSchema = structureDuDomaine(nommerChamps(z.strictObject({ determination: z.number().int().min(1), uneFoisPar: periodeDHorlogeSchema }), {
  determination: { label: 'Points de Détermination' },
  uneFoisPar: { label: 'Une fois par', hint: 'Le même acte ne paie qu’une fois dans la période' },
}), { raison: 'ce que rend un acte de Motivation, chiffré par sa seule règle', ticket: 7318 });

/** La période où un même commandement enfreint ne pèse qu'une fois, celle où les pénitences d'un culte n'en valent
 *  qu'une, les pénitences de tout culte, qui s'ajoutent aux siennes, et la période où un Test de Conscience raté ferme le
 *  geste hors combat. LDB 40 l.29, l.50, l.100 ; LDB 41 l.76 */
export const actesDeFoiSchema = structureDuDomaine(nommerChamps(z.strictObject({ commandement: periodeDHorlogeSchema, penitence: periodeDHorlogeSchema, penitencesDeTousLesCultes: listeCle(acteReconnuSchema, 'id'), gesteFerme: periodeDHorlogeSchema }), {
  commandement: { label: 'Un commandement enfreint', hint: 'Le même commandement ne pèse qu’une fois dans la période' },
  penitence: { label: 'Une pénitence', hint: 'Les actes de pénitence d’un culte n’en valent qu’une dans la période' },
  penitencesDeTousLesCultes: { label: 'Pénitences de tous les cultes', hint: 'Les actes de pénitence que tout dieu reconnaît, en plus des siens' },
  gesteFerme: { label: 'Un geste fermé', hint: 'Hors combat, un Test de Conscience raté ferme le geste pour la période' },
}), { raison: 'la cadence et les pénitences communes des cultes, dites par leur seule règle', ticket: 7680 });

/** Ce que le joueur peut prendre de plus à un acte d'une Motivation ruineuse, et ce qu'il paie. GMB 30 l.129-131 */
export const echangeDActeRuineuxSchema = structureDuDomaine(nommerChamps(z.strictObject({ determination: z.number().int().min(1), corruption: z.number().int().min(1) }), {
  determination: { label: 'Points de Détermination' },
  corruption: { label: 'Points de Corruption' },
}), { raison: 'l’échange d’un acte de Motivation ruineuse, chiffré par la seule règle de la Motivation', ticket: 7495 });
