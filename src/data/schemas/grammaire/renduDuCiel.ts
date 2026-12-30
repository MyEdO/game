/**
 * Le RENDU d'un degré du ciel (`ambiance.json › iso`) : sa teinte, ce qui tombe, ses nappes de brume, son son.
 *
 * Structures du domaine (`structureDuDomaine`) : seul `ambiance.json` les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { couleurHexSchema } from './valeurs/apparence';
import { ref } from './ref';
import { structureDuDomaine } from './interne/domaine';

/** Dérive du VENT (m/s) dans le plan du sol (`x` = est, `z` = sud). */
const deriveDuVentSchema = structureDuDomaine(nommerChamps(z.strictObject({ x: z.number().min(-30).max(30), z: z.number().min(-30).max(30) }), { x: { label: 'abscisse' }, z: { label: 'axe sud' } }), {
  raison: 'la dérive au vent d’un semis de particules, que seul le rendu du ciel compose',
  ticket: 6655,
});

/** #1176 P2-6 — PRÉCIPITATION MONDE d'un type de météo : le semis de particules qui tombe dans le
 *  volume de la voie volumique. Toutes les bornes sont des bornes de PLAUSIBILITÉ physique et de
 *  BUDGET : une donnée hors bornes ne fait pas une météo étrange, elle fait un semis qui ne tombe
 *  pas (vitesse nulle), qui remonte (négative) ou qui noie la frame (densité). */
const precipSchema = structureDuDomaine(nommerChamps(z
  .strictObject({
    /** Particules par m² de SOL couvert — c'est elle qui fixe le budget d'instances de la scène. */
    density: z.number().gt(0).max(2),
    /** Vitesse de CHUTE (m/s). */
    fallMs: z.number().gt(0).max(40),
    windMs: deriveDuVentSchema,
    /** Largeur et longueur (m) d'une particule — la longueur court dans le sens de la chute. */
    largeurM: z.number().gt(0).max(1),
    longueurM: z.number().gt(0).max(4),
    /** Hauteur (m) du PLAFOND de semis au-dessus du sol : le volume où les particules vivent. */
    ceilingM: z.number().gt(0).max(60),
    couleur: couleurHexSchema,
    opacity: z.number().gt(0).max(1),
  })
  .refine((p) => p.longueurM >= p.largeurM, {
    message: 'precip : `longueurM` ≥ `largeurM` — une particule s’étire dans le sens de sa chute, elle n’est jamais plus large que longue',
  })
  .refine((p) => Math.hypot(p.windMs.x, p.windMs.z) < p.fallMs, {
    message: 'precip : la dérive du vent doit rester SOUS la vitesse de chute — au-delà, la précipitation file à l’horizontale et ne touche plus le sol',
  }), {
  density: { label: 'densité' },
  fallMs: { label: 'vitesse de chute en mètres par seconde' },
  windMs: { label: 'vent en mètres par seconde' },
  largeurM: { label: 'largeur en mètres' },
  longueurM: { label: 'longueur en mètres' },
  ceilingM: { label: 'plafond en mètres' },
  couleur: { label: 'couleur' },
  opacity: { label: 'opacité' },
}), {
  raison: 'les particules que fait tomber un degré du ciel, que seul son rendu compose',
  ticket: 6655,
});

const nappeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** Cote (m) de la nappe au-dessus du sol le plus BAS de la carte. */
  hauteurM: z.number().min(0).max(60),
  alpha: z.number().gt(0).max(1),
}), { hauteurM: { label: 'hauteur en mètres' }, alpha: { label: 'opacité' } }), {
  raison: 'une nappe de la brume, que seul le rendu du ciel compose',
  ticket: 6655,
});

/** #1247 — BRUME MONDE d'un type de météo : des nappes horizontales translucides posées à des cotes
 *  fixes au-dessus du sol (`meteoSurLesBandes`, `src/noyau/monde/meteo.ts`).
 *
 *  RÉFÉRENCE de `hauteurM` : cote ABSOLUE monde, comptée au-dessus du sol le plus BAS de l'emprise de la
 *  carte (`sceneGroundSpan`). Une carte à fort relief a donc des nappes qui rasent ses creux et enterrent
 *  ses sommets : c'est le prix d'une cote unique par scène, et c'est mesurable à l'authoring.
 *
 *  Les bornes sont des bornes de BUDGET et de TRI : quatre nappes au plus (au-delà, c'est un voile
 *  plein), des cotes STRICTEMENT croissantes (deux nappes à la même cote ne se trient pas — leur
 *  ordre de mélange dépendrait de l'ordre de montage), et un alpha non nul (une nappe invisible se
 *  supprime, elle ne s'écrit pas `alpha: 0`). */
const brumeSchema = structureDuDomaine(nommerChamps(z
  .strictObject({
    couleur: couleurHexSchema,
    layers: z
      .array(nappeSchema)
      .min(1)
      .max(4),
    /** RESSERREMENT de la portée première personne sous cette météo (part de la portée du milieu) :
     *  1 = portée intacte. Multiplie le début et la fin de la brume dans `lumiereDeLaScene`. */
    povTightenK: z.number().gt(0).max(1).optional(),
  })
  .refine((b) => b.layers.every((l, i) => i === 0 || l.hauteurM > b.layers[i - 1].hauteurM), {
    message: 'brume : les cotes `hauteurM` doivent croître STRICTEMENT — deux nappes à la même cote ne se trient pas',
  }), {
  couleur: { label: 'couleur' },
  layers: { label: 'couches' },
  povTightenK: { label: 'facteur de réduction de portée' },
}), {
  raison: 'les nappes de brume d’un degré du ciel, que seul son rendu compose',
  ticket: 6655,
});

/** Le rendu d'un degré du ciel (`meteoDuLieu`), quel que soit son axe : un temps, des précipitations, une visibilité. #239, #6655 */
export const renduDuCielSchema = structureDuDomaine(nommerChamps(z.strictObject({
  tint: z.string(),
  alpha: z.number(),
  /** Absent = ce degré ne fait TOMBER aucune particule. */
  precip: precipSchema.optional(),
  /** Absent = ce degré ne pose AUCUNE nappe de brume (la pluie et la neige n'en posent pas : leur
   *  expression volumique est le semis plus la teinte dérivée de `tint`/`alpha`). */
  brume: brumeSchema.optional(),
  /** #3834 : joué en boucle tant que ce degré fait au lieu ; absent, il ne s'entend pas. */
  son: ref('son').optional(),
}), {
  tint: { label: 'teinte' },
  alpha: { label: 'opacité' },
  precip: { label: 'précipitations' },
  brume: { label: 'brume' },
  son: { label: 'son' },
}), {
  raison: 'le rendu d’un degré du ciel, le même pour un temps, des précipitations et une visibilité : seul `ambiance.json` le compose',
  ticket: 6655,
});
