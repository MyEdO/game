/**
 * Le VENT qui mène un navire (`sea-navigation.json › vent`) : ses bascules, sa rose, les voiles à affaler, l'encalminage. La force du
 * vent, elle, est un degré du ciel (`grammaire/degresDuCiel.ts`). MDG 13 l.249-305
 *
 * Structures du domaine (`structureDuDomaine`) : seul `sea-navigation.json` les compose.
 */
import { z } from 'zod';
import { tableTiree } from './document';
import { metaDesChamps, nommerChamps } from './meta';
import { ref } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { windAspectSchema } from './valeurs/meteo';
import { plageSchema } from './valeurs/plages';
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { structureDuDomaine } from './interne/domaine';

/** MDG 13 l.251-252 */
export const directionDeLaRoseSchema = z.enum(['dominant', 'nord', 'sud', 'ouest', 'est']);

const rangeeDeLaRoseSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...plageSchema.shape,
  direction: directionDeLaRoseSchema,
  source: sourceRefSchema,
}), { ...metaDesChamps(plageSchema, { exigees: true }), direction: { label: 'Direction' }, source: { label: 'Source' } }), {
  raison: 'une rangée de la rose des vents, que seul le vent d’un navire compose',
  ticket: 6655,
});

const affalerSchema = structureDuDomaine(nommerChamps(z.strictObject({
  difficulty: difficultySchema,
  failCritLocation: ref('localisationDeCoque'),
  driftPctOfSpeed: z.number(),
}), {
  difficulty: { label: 'Difficulté' },
  failCritLocation: { label: 'Localisation du critique à l’échec' },
  driftPctOfSpeed: { label: 'Dérive (% de vitesse)' },
}), {
  raison: 'la manœuvre qui affale les voiles, que seul le vent d’un navire compose',
  ticket: 6655,
});

const encalmineSchema = structureDuDomaine(nommerChamps(z.strictObject({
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
}), {
  raison: 'le navire encalminé, que seul le vent d’un navire compose',
  ticket: 6655,
});

export const ventDeNavigationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  windTickThreshold: z.number(),
  windTicksPerDay: z.number(),
  /** MDG 13 l.251 */
  roseDesVents: tableTiree(rangeeDeLaRoseSchema),
  /** MSRC 12 l.137 */
  effetDuVentGreementDelta: z.record(windAspectSchema, z.number()),
  affaler: affalerSchema,
  encalmine: encalmineSchema,
}), {
  windTickThreshold: {
    label: 'Résultat de bascule du vent',
    hint: 'Résultat exact du d10 qui fait changer la FORCE du vent d’un cran',
  },
  windTicksPerDay: { label: 'Bascules par jour', hint: 'Nombre de tirages de vent par journée en mer' },
  roseDesVents: { label: 'Rose des vents', hint: 'Tirage de la direction du vent (« dominant » = vents dominants du plan d’eau)' },
  effetDuVentGreementDelta: { label: 'Delta gréement de course', hint: 'Delta de % voiles ajouté au tableau standard, par vent relatif' },
  affaler: { label: 'Affaler les voiles', hint: 'Difficulté, localisation d’échec critique et dérive induite' },
  encalmine: { label: 'Encalminé', hint: 'Le courant et le remorquage en absence de vent' },
}), {
  raison: 'le vent qui mène un navire, que seul `sea-navigation.json` compose',
  ticket: 6655,
});
