import { nommerChamps } from '../meta';
import { z } from 'zod';
import type { Money } from '../../../../engine/money';
import { sourceRefSchema } from './source';
import { enumNomme } from './enums';
import { parSaison } from './meteo';

/** `Money` (`src/engine/money.ts`) — bourse à 3 dénominations, toutes CHIFFRÉES : la forme des
 *  CATALOGUES (`trappings`/`creatures`/`vehicles`/`mass-battle`), qui impriment un montant complet. */
export const moneySchema = nommerChamps(z.strictObject({ gold: z.number(), silver: z.number(), brass: z.number() }), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } }, { label: 'montant' });

/** Barème d'embauche d'un mercenaire, coût quotidien et hebdomadaire, part de prise. MDG 77 l.9-20 */
export const baremeDEmbaucheSchema = nommerChamps(z.strictObject({ daily: moneySchema, weekly: moneySchema, partDePrise: z.literal(true).optional(), source: sourceRefSchema }), {
  daily: { label: 'paie quotidienne' },
  weekly: { label: 'paie hebdomadaire' },
  partDePrise: { label: 'part de prise', hint: 'Attend sa part de la vente d’un navire pris' },
  source: { label: 'source' },
});

/** Ce que coûte la nourriture d'une bête que le fourrage ne nourrit pas. AA 70 l.29 */
export const pitanceDeBeteSchema = nommerChamps(z.strictObject({ parSemaine: moneySchema, source: sourceRefSchema }), {
  parSemaine: { label: 'coût par semaine' },
  source: { label: 'source' },
});

/** Ce que vaut une bête vendue jeune. ADE3 69 l.13 */
export const venteDeJeuneSchema = nommerChamps(z.strictObject({ price: moneySchema }), { price: { label: 'prix' } });

/** La pièce d'une somme (`keyof Money`), ses libellés au pluriel. LDB 57 */
export const monnaieSchema = enumNomme({ gold: 'couronnes d’or', silver: 'pistoles d’argent', brass: 'sous de cuivre' } satisfies Record<keyof Money, string>);

/** La nature d'une mention (`DotationDeMention`), son libellé de rubrique. #4053 */
export const natureDeMentionSchema = enumNomme({ personne: 'Personnes', bete: 'Bêtes', vehicule: 'Véhicules et engins', immeuble: 'Lieux', titre: 'Titres et droits', intangible: 'Réputation et tempérament' });
export type NatureDeMention = z.infer<typeof natureDeMentionSchema>;

/** Montant PARTIEL authoré (coût d'un choix, mise minimale, octroi) — mêmes 3 dénominations, chacune
 *  facultative ; `toMoney` (`src/engine/money.ts`) normalise en `Money` plein les dénominations absentes. */
export const moneyPartialSchema = nommerChamps(moneySchema.partial(), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } });

/**
 * PRIX DE BASE d'une cargaison par SAISON (MDG 81 l.114-126, MSRC 40 l.78-88) : le résolveur y lit la
 * colonne de la saison courante.
 */
export const prixSaisonnierSchema = parSaison(z.number());

/** La Compétence tirée d'un marchand de cargaisons : ses dés à dix faces et leur ajout. MSRC 40 l.89-103 ; MDG 81 l.3-128 */
export const competenceDuMarchandSchema = nommerChamps(z.strictObject({ d10: z.number(), plus: z.number() }), { d10: { label: 'Dés à dix faces' }, plus: { label: 'Ajout' } });

/** Ce qui multiplie la Disponibilité d'une cargaison chez un marchand. */
export const multiplicateurDeDisponibiliteSchema = z.number();

/** Ce qu'une bande d'offre donne du prix d'une cargaison, en pour cent. */
export const pctDeLOffreSchema = z.number();

/** Les deux réglages communs à la vente d'une cargaison, par terre et par mer. */
export const champsDeVenteDeCargaison = { bonusDeCommerce: z.number(), pctDeBradage: z.number() };

/** UNITÉ du prix de base du livre d'une voie : l'Encombrement que couvre un prix (MSRC 40 l.89, MDG 81 l.128),
 *  lue par `prixParPointDEnc` (`src/engine/cargo.ts`). */
export const prixDuLivreSchema = nommerChamps(z.strictObject({ encParPrix: z.number().positive(), source: sourceRefSchema }), {
  encParPrix: { label: 'Encombrement couvert par un prix' },
  source: { label: 'Source' },
});
