/** Apparence de base d'une race : son gabarit, ses couleurs, son allure, son corps dessiné (#6464), ce qu'elle porte
 *  par nature (#6432), et ce qui varie d'un de ses membres à l'autre (#6063). */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { nommerChamps } from '../../grammaire/meta';
import { ref, refs } from '../../grammaire/ref';
import { couleursSchema, sexeSchema } from '../../grammaire/valeurs/apparence';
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

/** Ce que chaque membre d'une race tire à lui, toujours le même : ses cheveux et son teint, celui de sa race ou l'un de ceux
 *  nommés, et sa coiffure par sexe, une entrée vide gardant les cheveux de sa tête. MyEdO/game#6063 */
const traitsSchema = nommerChamps(z.strictObject({
  cheveux: refs('material', { sousListe: 'couleur' }),
  teints: refs('material', { sousListe: 'couleur' }),
  coiffures: z.partialRecord(sexeSchema, z.array(nommerChamps(
    z.strictObject({ coiffure: ref('gardeRobe', undefined, 'coiffure').optional() }),
    { coiffure: { label: 'Coiffure', hint: 'Absente, les cheveux de la tête' } },
  )).min(1)).optional(),
}), {
  cheveux: { label: 'Cheveux', hint: 'Les couleurs que prennent les cheveux, celle de la race en plus' },
  teints: { label: 'Teints', hint: 'Les couleurs que prend la peau, celle de la race en plus' },
  coiffures: { label: 'Coiffures tirées', hint: 'Par sexe, les coiffures de qui n’en porte aucune de leur nature ; une entrée répétée sort plus souvent' },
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
    tenue: ref('gardeRobe', undefined, 'tenue').optional(),
    corps: ref('gardeRobe', undefined, 'corps-de-race').optional(),
    facture: factureSchema.optional(),
    tailleDeLaTete: z.number().positive().optional(),
    traits: traitsSchema.optional(),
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
    tenue: { label: 'Tenue', hint: 'La tenue que porte tout membre de la race sans tenue de carrière' },
    corps: { label: 'Corps', hint: 'La peau dessinée de la race, partie par partie ; absente, la peau unie de son allure' },
    facture: { label: 'Facture des armes', hint: 'Le métal et la taille des armes de la race : grossières ou rongées ; absente, l’ouvrage ordinaire' },
    tailleDeLaTete: { label: 'Taille de la tête', hint: 'La tête d’un petit peuple, grosse sur des jambes courtes ; absente, celle d’un corps élancé' },
    traits: { label: 'Traits tirés', hint: 'Ce qui varie d’un membre de la race à l’autre ; absents, les nuances du pelage et de la peau d’une créature' },
  },
  {
    codex: { keys: ['raceAppearance'] },
    edit: { dataset: 'raceAppearance' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
