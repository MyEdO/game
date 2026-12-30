import { nommerChamps, nommerNoeud } from '../meta';
import type { NomDeNoeud } from '../meta';
import { z } from 'zod';
import { ref } from '../ref';
import { marquerProduit } from '../interne/produits';
import { enumNomme } from './enums';

/** Les axes du CIEL : le temps de route et ce que la mer tire à part. EDOC 08 l.52-59 ; MDG 13 l.162-170 */
const AXES_DU_CIEL = {
  temps: ref('weatherCondition').optional(),
  precipitations: ref('precipitation').optional(),
  temperature: ref('temperature').optional(),
  visibilite: ref('visibilite').optional(),
  vent: ref('forceDeVent').optional(),
};
export const META_DU_CIEL = {
  temps: { label: 'Temps' },
  precipitations: { label: 'Précipitations' },
  temperature: { label: 'Température' },
  visibilite: { label: 'Visibilité' },
  vent: { label: 'Vent' },
};
/** Un axe du ciel, dans l'ordre où il se dit. */
export const axeDuCielSchema = enumNomme({ temps: 'le temps', precipitations: 'les précipitations', temperature: 'la température', visibilite: 'la visibilité', vent: 'le vent' });
export type AxeDuCiel = z.output<typeof axeDuCielSchema>;
/** Un ciel ÉCRIT : les seuls axes qu'il dit, un au moins. MDG 13 l.162-170 ; MDG 15 l.152, l.157, l.247 ; TOS 28 l.164 */
export const cielEcritSchema = nommerChamps(z.strictObject(AXES_DU_CIEL)
  .refine((ciel) => Object.keys(ciel).length > 0, { message: 'ciel VIDE : nommer au moins un axe (temps, précipitations, température, visibilité, vent).' }), META_DU_CIEL);
export type CielEcrit = z.output<typeof cielEcritSchema>;

/** Le vent relatif au cap d'un navire. MDG 13 l.266-269 */
export const windAspectSchema = enumNomme({ arriere: 'vent arrière', lateral: 'vent latéral', face: 'vent de face' });

/** Les noms de `saisonSchema` et de `parSaison` : leurs saisons se nomment par `weather.json › saisons[]`. Le type
 *  déclaré `NomDeNoeud` garde leur inférence hors du type du `Catalogue`, qui les compose. */
const SAISONS_AU_CATALOGUE: NomDeNoeud = { libellesAuCatalogue: 'weather' };
const PAR_SAISON: NomDeNoeud = { ...SAISONS_AU_CATALOGUE, label: 'par saison' };

/**
 * UNE VALEUR PAR SAISON — quatre colonnes saisonnières (`Season`, `src/engine/travelStages.ts`) :
 * disponibilité d100 (MDG 15 l.405-417, MSRC 13 l.73-78) et prix de base (MDG 15 l.421-433,
 * MSRC 13 l.84-89) des cargaisons, modificateur de la météo marine (MDG 13 l.164-166). Les quatre clés se
 * déclarent ICI, une seule fois pour le dépôt ; ce que la colonne CONTIENT reste au porteur. Chaque clé se
 * nomme par `weather.json › saisons[]` sous le catalogue (`libellesDesCles`).
 */
export const parSaison = <T extends z.ZodType>(valeur: T) =>
  marquerProduit(nommerNoeud(z.strictObject({ printemps: valeur, ete: valeur, automne: valeur, hiver: valeur }), PAR_SAISON), 'parSaison', 'saisons');

/** Les clés de `parSaison`, lues sur son nœud. */
type Saison = keyof ReturnType<typeof parSaison<z.ZodNever>>['shape'];

/** Une SAISON, valeur d'un champ : les clés de `parSaison`, chacune nommée par `weather.json › saisons[]` sous le
 *  catalogue (`valeursSous`). */
export const saisonSchema = nommerNoeud(z.enum(Object.keys(parSaison(z.never()).shape) as [Saison, ...Saison[]]), SAISONS_AU_CATALOGUE);
