/**
 * Types d'APPARENCE — couche NEUTRE partagée : l'éditeur/scène (`noyau`) AUTHORE `EntityAppearance`, le
 * Combattant (`engine`) PORTE l'override brut (`Combatant.appearanceOverride`) et l'apparence résolue
 * (`Combatant.appearance`). Vivent ici (moteur) pour qu'aucun consommateur n'inverse les couches
 * (#187, #2884). Structurels purs (aucune valeur de rendu).
 */

import type { z } from 'zod';
import type { entityAppearanceSchema, Sexe } from '../data/schemas/grammaire/valeurs/apparence';

declare const ESPECE_D_APPARENCE: unique symbol;

/** Vocabulaire (marque NOMINALE, #406) : id d'espèce jouable, de créature ou de race d'apparence
 *  (`especeDApparenceSchema`) — jamais un `SpeciesData.label` (« Humains (Reiklander) »). UNE seule
 *  monnaie : un littéral `string` (dont un `.label`) n'est pas assignable à `Appearance.species`
 *  (échec STRUCTUREL). Producteur sanctionné : `especeDApparence`, ci-dessous. */
export type EspeceDApparence = string & { readonly [ESPECE_D_APPARENCE]: true };

/** Espèce d'APPARENCE (clé `appearance.species`) d'un id d'espèce RULES : l'id passe tel quel, sans lecture de donnée.
 *  Pont UNIQUE règles→apparence (pregens/draft/creator/defaultAppearance). */
export const especeDApparence = (rulesId: string): EspeceDApparence =>
  // eslint-disable-next-line murs/marques -- #5509 : l'unique cast de la marque d'espèce d'apparence — le pont règles→apparence forge l'id qu'il fait passer.
  rulesId as EspeceDApparence;

/** Surcharge d'apparence : l'entrée de son schéma (`entityAppearanceSchema`), ses identifiants nus. */
export type EntityAppearance = z.input<typeof entityAppearanceSchema>;

/** Descripteur d'apparence COSMÉTIQUE RÉSOLU (type pur ; l'engine ne le lit jamais). */
export interface Appearance {
  species: EspeceDApparence;
  sex: Sexe;
  /** L'id de la tenue de garde-robe que l'engagement a fixée ; absente, celle de sa faction ou de sa carrière
   *  (`porteeDuCombattant`). MyEdO/game#5215 */
  tenue?: string;
  /** La forme sous laquelle il reçoit chacun de ses objets de départ, par trapping (`createHero`). */
  apparencesObjets?: EntityAppearance['apparencesObjets'];
}
