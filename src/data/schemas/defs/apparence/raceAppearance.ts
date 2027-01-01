/** Apparence de base d'une race : son gabarit, ses couleurs, son allure, son corps dessiné (#6464), et ce qu'elle porte
 *  par nature (#6432). */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref } from '../../grammaire/ref';
import { couleursSchema, sexeSchema } from '../../grammaire/valeurs/apparence';
import { nommerChamps } from '../../grammaire/meta';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { surchargeDeGabaritSchema } from './gabarits';

export const file = 'raceAppearance.json';
export const famille = 'entite';

/** Les allures d'un corps humanoïde autres que debout : voûté, en brute massive ou en os. */
const LIBELLES_DES_AUTRES_ALLURES = { voute: 'Voûtée', brute: 'Brute', os: 'Os' } as const;
/** Une allure autre que debout, celle d'une coupe de pièce (`allures` de `defs/apparence/garde-robe.ts`). */
export const autreAllureSchema = enumNomme(LIBELLES_DES_AUTRES_ALLURES);
/** Les allures d'un corps humanoïde : debout ou une autre. */
const allureSchema = enumNomme({ debout: 'Debout', ...LIBELLES_DES_AUTRES_ALLURES });
/** L'allure d'une race, `debout` si elle n'en déclare pas. */
export type Allure = z.output<typeof allureSchema>;

/** La facture des armes d'une race. */
export const factureSchema = enumNomme({ brutale: 'Brutale', rongee: 'Rongée' });
export type Facture = z.output<typeof factureSchema>;

/** Une coiffure du tirage d'une race ; vide, la tête reste nue. */
const coiffureTireeSchema = nommerChamps(z.strictObject({ coiffure: ref('gardeRobe', undefined, 'coiffure').optional() }), {
  coiffure: { label: 'Coiffure', hint: 'Vide : tête nue' },
});

/** Les couleurs du nuancier que tirent les gens d'une race, en plus de celle de la race (`couleurs`). */
const couleursTireesSchema = z.array(ref('material', undefined, 'couleur')).min(1);
const teintsDesGensSchema = nommerChamps(z.strictObject({ cheveux: couleursTireesSchema, peau: couleursTireesSchema }), {
  cheveux: { label: 'Cheveux', hint: 'Les couleurs que tire chaque membre, avec celle de la race' },
  peau: { label: 'Peau', hint: 'Les teints que tire chaque membre, avec celui de la race' },
});

const doc = document(
  'raceAppearance',
  famille,
  {
    gabarit: ref('gabarit'),
    gabaritOverride: surchargeDeGabaritSchema.optional(),
    couleurs: couleursSchema.optional(),
    allure: allureSchema.optional(),
    nu: z.boolean().optional(),
    imberbe: z.boolean().optional(),
    coiffures: z.partialRecord(sexeSchema, ref('gardeRobe', undefined, 'coiffure')).optional(),
    coiffuresTirees: z.partialRecord(sexeSchema, z.array(coiffureTireeSchema).min(1)).optional(),
    teintsDesGens: teintsDesGensSchema.optional(),
    tailleDeTete: z.number().positive().optional(),
    tenue: ref('gardeRobe', undefined, 'tenue').optional(),
    corps: ref('gardeRobe', undefined, 'corps-de-race').optional(),
    facture: factureSchema.optional(),
  },
  {
    gabarit: { label: 'Gabarit', hint: 'Identifiant du gabarit de silhouette par défaut de la race' },
    gabaritOverride: {
      label: 'Surcharge de gabarit',
      hint: 'Mesures du gabarit surchargées pour cette race (longueur et épaisseur globales, jambes, bras, tête)',
    },
    couleurs: { label: 'Couleurs', hint: 'Couleur du nuancier par emplacement de palette, que porte tout membre de la race sauf couleur propre ; absente, la matière du modèle' },
    allure: { label: 'Allure', hint: 'La silhouette du corps : debout, voûtée, brute ou en os ; absente, debout' },
    nu: { label: 'Nu', hint: 'Sans tenue de race, le membre de la race ne porte aucune tenue, pas même la tenue par défaut' },
    imberbe: { label: 'Imberbe', hint: 'Aucune barbe ne pousse au visage d’un membre de la race, même sous une tenue qui en porte une' },
    coiffures: { label: 'Coiffures', hint: 'Par sexe, la coiffure que porte tout membre de la race à qui sa tenue n’en donne pas une de même nature, la barbe par exemple' },
    coiffuresTirees: { label: 'Coiffures tirées', hint: 'Par sexe, celles dont chaque membre de la race porte une, toujours la même, quand sa tenue ne le coiffe pas ; une rangée vide laisse les cheveux de la tête' },
    teintsDesGens: { label: 'Teints des gens', hint: 'Cheveux et teint varient d’un membre à l’autre ; absent, la peau et le pelage ne varient que d’une nuance' },
    tailleDeTete: { label: 'Taille de la tête', hint: 'La tête d’un petit peuple, grosse sur un corps court, rapportée à celle d’un humain ; absente, la tête d’un humanoïde' },
    tenue: { label: 'Tenue', hint: 'La tenue que porte tout membre de la race sans tenue de carrière' },
    corps: { label: 'Corps', hint: 'La peau dessinée de la race, partie par partie ; absente, la peau unie de son allure' },
    facture: { label: 'Facture des armes', hint: 'Le métal et la taille des armes de la race : grossières ou rongées ; absente, l’ouvrage ordinaire' },
  },
  {
    codex: { keys: ['raceAppearance'] },
    edit: { dataset: 'raceAppearance' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
