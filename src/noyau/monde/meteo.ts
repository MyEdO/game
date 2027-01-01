/**
 * LA MÉTÉO À L'ÉCRAN (#3625) : la porte unique de ce que la météo du lieu montre (`fxDuLieu`) et ce qui en tombe
 * (`chuteDuCiel`), que tout hôte du noyau pose tel quel. Densité, chute, vent, taille, teinte et plafond viennent de la
 * donnée (`ambiance.json › iso.weather` par temps, `iso.precipitations` par degré de précipitations, `iso.visibilite`
 * par palier de visibilité) ; aucun temps ni palier n'est nommé ici. X = est, Y = haut, Z = sud, en mètres.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { MeteoDuLieu } from '../meteoDuLieu';

type RegistreMeteo = Catalogue['ambiance.json']['iso']['weather'];
type RegistreVisibilite = Catalogue['ambiance.json']['iso']['visibilite'];
type WeatherFxDef = NonNullable<RegistreMeteo[keyof RegistreMeteo]>;
type VisibiliteFxDef = NonNullable<RegistreVisibilite[keyof RegistreVisibilite]>;

/** Plafond du nombre de particules d'une scène : au-delà de quelques milliers, la pluie est déjà un rideau plein. */
export const MAX_PRECIP = 4000;

/** Ce que la météo du lieu montre : le rendu de son temps, sinon de ses précipitations, et celui de sa visibilité, chacun `null` sans entrée au
 *  catalogue. */
export interface FxDuLieu {
  temps: WeatherFxDef | null;
  visibilite: VisibiliteFxDef | null;
}

/** PORTE UNIQUE de la météo à l'écran (#1176 P2-6) : ce que montre la météo du lieu `meteo` (`meteoDuLieu`, vide en
 *  intérieur). */
export function fxDuLieu(meteo: MeteoDuLieu, cat: Catalogue = catalogueDuProcessus()): FxDuLieu {
  const parTemps: Partial<Record<string, WeatherFxDef>> | undefined = cat['ambiance.json']?.iso.weather;
  const parPrecipitations: Partial<Record<string, WeatherFxDef>> | undefined = cat['ambiance.json']?.iso.precipitations;
  const parVisibilite: Partial<Record<string, VisibiliteFxDef>> | undefined = cat['ambiance.json']?.iso.visibilite;
  return {
    temps: (meteo.temps ? parTemps?.[meteo.temps] : meteo.precipitations && parPrecipitations?.[meteo.precipitations]) || null,
    visibilite: (meteo.visibilite && parVisibilite?.[meteo.visibilite]) || null,
  };
}

/** Les voiles de `fx` (son temps, puis sa visibilité) : la teinte, l'opacité et la brume de chacun. */
export const voilesDuLieu = (fx: FxDuLieu): (WeatherFxDef | VisibiliteFxDef)[] =>
  [fx.temps, fx.visibilite].filter((v): v is WeatherFxDef | VisibiliteFxDef => v !== null);

/** Ce qui tombe sous un ciel : le nombre de particules, le plafond d'où elles tombent (m), le sens unitaire de la chute vent
 *  compris et sa vitesse (m/s), la taille d'une particule (m), sa teinte et son opacité. */
export interface ChuteDuCiel {
  nombre: number;
  plafondM: number;
  sens: { x: number; y: number; z: number };
  vitesseMs: number;
  largeurM: number;
  traineeM: number;
  couleur: string;
  opacite: number;
}

/** Ce que `fx` fait tomber sur `surfaceM2` mètres carrés de sol, à la densité de la donnée écrêtée au plafond du nombre
 *  (`MAX_PRECIP`) ; `null` si rien ne tombe. */
export function chuteDuCiel(fx: FxDuLieu, surfaceM2: number): ChuteDuCiel | null {
  const precip = fx.temps?.precip;
  if (!precip) return null;
  const vitesseMs = Math.hypot(precip.windMs.x, precip.fallMs, precip.windMs.z);
  return {
    nombre: Math.min(MAX_PRECIP, Math.round(precip.density * surfaceM2)),
    plafondM: precip.ceilingM,
    sens: { x: precip.windMs.x / vitesseMs, y: -precip.fallMs / vitesseMs, z: precip.windMs.z / vitesseMs },
    vitesseMs,
    largeurM: precip.largeurM,
    traineeM: precip.longueurM,
    couleur: precip.couleur,
    opacite: precip.opacity,
  };
}
