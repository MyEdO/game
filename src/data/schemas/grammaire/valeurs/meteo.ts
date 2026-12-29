import { nommerChamps, nommerNoeud } from '../meta';
import type { NomDeNoeud } from '../meta';
import { z } from 'zod';
import { ref } from '../ref';
import { marquerProduit } from '../interne/produits';
import { enumNomme } from './enums';

/** Axes de la MÉTÉO MARINE (`SeaWeather`, `engine/seaWeather.ts`) : une rangée de sa table, ou le climat
 *  qu'un événement impose. MDG 63 l.11 */
const AXES_DE_LA_METEO_MARINE = {
  precipitations: ref('seaPrecipitation'),
  temperature: ref('temperature'),
  visibilite: ref('visibilite'),
  vent: ref('seaWind'),
};
const META_DE_LA_METEO_MARINE = {
  precipitations: { label: 'Précipitations' },
  temperature: { label: 'Température' },
  visibilite: { label: 'Visibilité' },
  vent: { label: 'Vent' },
};
export const meteoMarineSchema = nommerChamps(z.strictObject(AXES_DE_LA_METEO_MARINE), META_DE_LA_METEO_MARINE);
/** Climat IMPOSÉ : les seuls axes qu'il fixe, un au moins. MDG 79 l.73, l.78, l.167 */
export const meteoImposeeSchema = nommerChamps(z.strictObject({
  precipitations: AXES_DE_LA_METEO_MARINE.precipitations.optional(),
  temperature: AXES_DE_LA_METEO_MARINE.temperature.optional(),
  visibilite: AXES_DE_LA_METEO_MARINE.visibilite.optional(),
  vent: AXES_DE_LA_METEO_MARINE.vent.optional(),
}).refine((m) => Object.keys(m).length > 0, { message: 'météo imposée VIDE : nommer au moins un axe (précipitations, température, visibilité, vent).' }), META_DE_LA_METEO_MARINE);
export type MeteoImposee = z.output<typeof meteoImposeeSchema>;
/** Les axes du ciel qu'une météo imposée laisse à son auteur : le temps à terre, puis ceux de la météo marine. TOS 28 l.164 */
export const axeDuCielSchema = enumNomme({ temps: 'le temps', precipitations: 'les précipitations', temperature: 'la température', visibilite: 'la visibilité', vent: 'le vent' });
export type AxeDuCiel = z.output<typeof axeDuCielSchema>;

/** Les noms de `saisonSchema` et de `parSaison` : leurs saisons se nomment par `weather.json › saisons[]`. Le type
 *  déclaré `NomDeNoeud` garde leur inférence hors du type du `Catalogue`, qui les compose. */
const SAISONS_AU_CATALOGUE: NomDeNoeud = { libellesAuCatalogue: 'weather' };
const PAR_SAISON: NomDeNoeud = { ...SAISONS_AU_CATALOGUE, label: 'par saison' };

/**
 * UNE VALEUR PAR SAISON — quatre colonnes saisonnières (`Season`, `src/engine/travelStages.ts`) :
 * disponibilité d100 (MDG 81 l.98-110, MSRC 40 l.71-76) et prix de base (MDG 81 l.114-126,
 * MSRC 40 l.82-87) des cargaisons, modificateur de la météo marine (MDG 63 l.5-7). Les quatre clés se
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
