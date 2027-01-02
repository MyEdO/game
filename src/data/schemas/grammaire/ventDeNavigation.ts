/**
 * Le VENT qui mène un navire (`sea-navigation.json › vent`) : ses bascules, sa rose, les voiles à affaler, l'encalminage. La force du
 * vent, elle, est un degré du ciel (`grammaire/degresDuCiel.ts`). MDG 63 l.89-140
 */
import { z } from 'zod';
import { tableTiree } from './document';
import { metaDesChamps, nommerChamps } from './meta';
import { ref } from './ref';
import { deDeTirageSchema } from './valeurs/des';
import { difficultySchema } from './valeurs/difficulte';
import { windAspectSchema } from './valeurs/meteo';
import { plageSchema } from './valeurs/plages';
import { maisonSchema, sourceRefSchema } from './valeurs/source';

/** MDG 63 l.91-92 */
export const directionDeLaRoseSchema = z.enum(['dominant', 'nord', 'sud', 'ouest', 'est']);

const rangeeDeLaRoseSchema = nommerChamps(z.strictObject({
  ...plageSchema.shape,
  direction: directionDeLaRoseSchema,
  source: sourceRefSchema,
}), { ...metaDesChamps(plageSchema, { exigees: true }), direction: { label: 'Direction' }, source: { label: 'Source' } });

const affalerSchema = nommerChamps(z.strictObject({
  difficulty: difficultySchema,
  failCritLocation: ref('localisationDeCoque'),
  driftPctOfSpeed: z.number(),
}), {
  difficulty: { label: 'Difficulté' },
  failCritLocation: { label: 'Localisation du critique à l’échec' },
  driftPctOfSpeed: { label: 'Dérive (% de vitesse)' },
});

const encalmineSchema = nommerChamps(z.strictObject({
  currentM: z.number(),
  towEmbarcation: ref('navalTrait'),
  towPropulsion: ref('propulsion'),
  towM: z.number(),
  towManDR: z.number(),
  maison: maisonSchema.optional(),
}), {
  currentM: { label: 'Mouvement du courant' },
  towEmbarcation: { label: 'Embarcation qui remorque' },
  towPropulsion: { label: 'Propulsion du remorqueur' },
  towM: { label: 'Mouvement de remorquage' },
  towManDR: { label: 'DR de manœuvre en remorquage' },
  maison: { label: 'Arbitrage maison' },
});

export const ventDeNavigationSchema = nommerChamps(z.strictObject({
  windTickDie: deDeTirageSchema,
  windTickThreshold: z.number(),
  windTicksPerDay: z.number(),
  /** MDG 63 l.91 */
  roseDesVents: tableTiree(rangeeDeLaRoseSchema),
  /** MSRC 39 l.133 */
  effetDuVentGreementDelta: z.record(windAspectSchema, z.number()),
  affaler: affalerSchema,
  encalmine: encalmineSchema,
}), {
  windTickDie: { label: 'Dé des bascules du vent' },
  windTickThreshold: {
    label: 'Résultat de bascule du vent',
    hint: 'Résultat exact du dé qui fait changer la FORCE du vent d’un cran',
  },
  windTicksPerDay: { label: 'Bascules par jour', hint: 'Nombre de tirages de vent par journée en mer' },
  roseDesVents: { label: 'Rose des vents', hint: 'Tirage de la direction du vent (« dominant » = vents dominants du plan d’eau)' },
  effetDuVentGreementDelta: { label: 'Delta gréement de course', hint: 'Delta de % voiles ajouté au tableau standard, par vent relatif' },
  affaler: { label: 'Affaler les voiles', hint: 'Difficulté, localisation d’échec critique et dérive induite' },
  encalmine: { label: 'Encalminé', hint: 'Le courant et le remorquage en absence de vent' },
});
