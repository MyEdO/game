import { nommerChamps } from '../meta';
import { z } from 'zod';
import type { Money } from '../../../../engine/money';
import { sourceRefSchema } from './source';
import { enumNomme } from './enums';
import { parSaison } from './meteo';

/** `Money` (`src/engine/money.ts`) — bourse à 3 dénominations, toutes CHIFFRÉES : la forme des
 *  CATALOGUES (`trappings`/`creatures`/`vehicles`/`mass-battle`), qui impriment un montant complet. */
export const moneySchema = nommerChamps(z.strictObject({ gold: z.number(), silver: z.number(), brass: z.number() }), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } }, { label: 'montant' });

/** Barème d'embauche d'un mercenaire, coût quotidien et hebdomadaire. MDG 14 l.293-302 */
export const baremeDEmbaucheSchema = nommerChamps(z.strictObject({ daily: moneySchema, weekly: moneySchema, source: sourceRefSchema }), {
  daily: { label: 'paie quotidienne' },
  weekly: { label: 'paie hebdomadaire' },
  source: { label: 'source' },
});

/** Ce que coûte la nourriture d'une bête que le fourrage ne nourrit pas. AA 09 l.167 */
export const pitanceDeBeteSchema = nommerChamps(z.strictObject({ parSemaine: moneySchema, source: sourceRefSchema }), {
  parSemaine: { label: 'coût par semaine' },
  source: { label: 'source' },
});

/** Ce que vaut une bête vendue jeune. ADE3 69 l.13 */
export const venteDeJeuneSchema = nommerChamps(z.strictObject({ price: moneySchema }), { price: { label: 'prix' } });

/** La pièce d'une somme (`keyof Money`), ses libellés au pluriel. LDB 57 */
export const monnaieSchema = enumNomme({ gold: 'couronnes d’or', silver: 'pistoles d’argent', brass: 'sous de cuivre' } satisfies Record<keyof Money, string>);

/** La nature d'une mention (`DotationDeMention`), son libellé de rubrique. #4053 */
export const natureDeMentionSchema = enumNomme({ personne: 'Personnes', bete: 'Bêtes', vehicule: 'Véhicules', immeuble: 'Lieux', titre: 'Titres et droits', intangible: 'Réputation et tempérament' });
export type NatureDeMention = z.infer<typeof natureDeMentionSchema>;

/** Montant PARTIEL authoré (coût d'un choix, mise minimale, octroi) — mêmes 3 dénominations, chacune
 *  facultative ; `toMoney` (`src/engine/money.ts`) normalise en `Money` plein les dénominations absentes. */
export const moneyPartialSchema = nommerChamps(z.strictObject({ gold: z.number().optional(), silver: z.number().optional(), brass: z.number().optional() }), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } });

/**
 * PRIX DE BASE d'une cargaison par SAISON (MDG 15 l.422-434, MSRC 13 l.80-90) : le résolveur y lit la
 * colonne de la saison courante.
 */
export const prixSaisonnierSchema = parSaison(z.number());

/** UNITÉ du prix de base du livre d'une voie : l'Encombrement que couvre un prix (MSRC 13 l.91, MDG 15 l.436),
 *  lue par `prixParPointDEnc` (`src/engine/cargo.ts`). */
export const prixDuLivreSchema = nommerChamps(z.strictObject({ encParPrix: z.number().positive(), source: sourceRefSchema }), {
  encParPrix: { label: 'Encombrement couvert par un prix' },
  source: { label: 'Source' },
});
