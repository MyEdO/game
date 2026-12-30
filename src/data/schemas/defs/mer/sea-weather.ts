import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** MDG 63 l.3-140, MDG 64 l.3 */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { meteoMarineSchema, parSaison } from '../../grammaire/valeurs/meteo';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { ref, refOuSpec } from '../../grammaire/ref';
import { listeCle } from '../../grammaire/collection-cle';

export const file = 'sea-weather.json';
export const famille = 'config';

/** MDG 63 l.103-106 */
export const windAspectSchema = enumNomme({ arriere: 'vent arrière', lateral: 'vent latéral', face: 'vent de face' });
const windEffectCell = nommerChamps(z.strictObject({
  pctSail: z.number().optional(),
  pctOther: z.number().optional(),
  encalmine: z.boolean().optional(),
  affaler: z.boolean().optional(),
  virement: z.boolean().optional(),
}), {
  pctSail: { label: 'Vitesse à la voile (%)' },
  pctOther: { label: 'Autres vitesses (%)' },
  encalmine: { label: 'Encalminé' },
  affaler: { label: 'Amener les voiles' },
  virement: { label: 'Virement' },
});
const windEffectRow = z.record(windAspectSchema, windEffectCell);
/** MDG 63 l.91-92 */
export const directionDeLaRoseSchema = z.enum(['dominant', 'nord', 'sud', 'ouest', 'est']);

const champs = {
  /** MDG 63 l.11 */
  table: tableTiree(
    nommerChamps(z.strictObject({
      ...plageSchema.shape,
      ...meteoMarineSchema.shape,
      source: sourceRefSchema,
    }), {
      ...metaDesChamps(plageSchema, { exigees: true }),
      ...metaDesChamps(meteoMarineSchema, { exigees: true }),
      source: { label: 'Source' },
    }),
  ),
  seasonMod: nommerChamps(z.strictObject({
    saisons: parSaison(z.number()),
    source: sourceRefSchema,
  }), {
    saisons: { label: 'Saisons' },
    source: { label: 'Source' },
  }),
  warmSeaMod: z.number(),
  precipitations: listeCle(
    nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      desc: z.string().optional(),
      skillMods: z
        .array(
          nommerChamps(z.strictObject({
            /** MDG 63 l.28-41 */
            skills: z.array(refOuSpec('skill')),
            mod: z.number(),
          }), { skills: { label: 'Compétences' }, mod: { label: 'Modificateur' } }),
        )
        .optional(),
      otherMod: z.number().optional(),
      source: sourceRefSchema,
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      desc: { label: 'Description' },
      skillMods: { label: 'Modificateurs de Compétence' },
      otherMod: { label: 'Autre modificateur' },
      source: { label: 'Source' },
    }),
    'id',
    { espace: {} },
  ),
  visibilites: listeCle(
    nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      drPenalty: z.number().optional(),
      beyondM: z.number().optional(),
      source: sourceRefSchema,
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      drPenalty: { label: 'Pénalité de DR' },
      beyondM: { label: 'Au-delà de la portée (m)' },
      source: { label: 'Source' },
    }),
    'id',
    { espace: {} },
  ),
  /** MDG 63 l.112-122 ; MDG 56 l.63-71 */
  vents: listeCle(
    nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      /** HEPG 46 l.121 */
      tempete: z.literal(true).optional(),
      effet: windEffectRow,
      effetClinfoc: windEffectRow,
      source: sourceRefSchema,
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      effet: { label: 'Effet du vent' },
      effetClinfoc: { label: 'Effet du vent (clinfoc)' },
      tempete: { label: 'Tempête', hint: 'Le Sort qui révèle les tempêtes la nomme' },
      source: { label: 'Source' },
    }),
    'id',
    { espace: {} },
  ),
  windTickThreshold: z.number(),
  windTicksPerDay: z.number(),
  /** MDG 63 l.91 */
  roseDesVents: tableTiree(
    nommerChamps(z.strictObject({
      ...plageSchema.shape,
      direction: directionDeLaRoseSchema,
      source: sourceRefSchema,
    }), { ...metaDesChamps(plageSchema, { exigees: true }), direction: { label: 'Direction' }, source: { label: 'Source' } }),
  ),
  /** MSRC 39 l.133 */
  effetDuVentGreementDelta: z.record(windAspectSchema, z.number()),
  affaler: nommerChamps(z.strictObject({
    difficulty: difficultySchema,
    failCritLocation: ref('localisationDeCoque'),
    driftPctOfSpeed: z.number(),
  }), {
    difficulty: { label: 'Difficulté' },
    failCritLocation: { label: 'Localisation du critique à l’échec' },
    driftPctOfSpeed: { label: 'Dérive (% de vitesse)' },
  }),
  encalmine: nommerChamps(z.strictObject({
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
  }),
};

const doc = document(
  'sea-weather',
  famille,
  champs,
  {
    table: {
      label: 'Tirage quotidien',
      hint: 'Tirage au dé de la table + modificateur saisonnier, PAR ASPECT (4 tirages : précipitations/température/visibilité/vent)',
    },
    seasonMod: { label: 'Modificateur saisonnier', hint: 'Décalage du tirage météo par saison' },
    warmSeaMod: { label: 'Modificateur mer chaude', hint: 'Décalage du tirage météo en mer chaude' },
    precipitations: {
      label: 'Précipitations',
      hint: "Catalogue des paliers de précipitations et de leurs pénalités (dont par spécialisation d'arme)",
    },
    visibilites: { label: 'Visibilités', hint: 'Catalogue des paliers de visibilité et de leur pénalité/portée' },
    vents: { label: 'Forces de vent', hint: 'Les 6 forces de vent, du calme plat à la violente tempête, et leur effet par vent relatif (% voiles/autre, encalminage, affalage, virement), standard et clinfoc' },
    windTickThreshold: {
      label: 'Résultat de bascule du vent',
      hint: 'Résultat exact du d10 qui fait changer la FORCE du vent d’un cran',
    },
    windTicksPerDay: { label: 'Bascules par jour', hint: 'Nombre de tirages de vent par journée en mer' },
    roseDesVents: { label: 'Rose des vents', hint: 'Tirage de la direction du vent (« dominant » = vents dominants du plan d’eau)' },
    effetDuVentGreementDelta: { label: 'Delta gréement de course', hint: 'Delta de % voiles ajouté au tableau standard, par vent relatif' },
    affaler: { label: 'Affaler les voiles', hint: 'Difficulté, localisation d’échec critique et dérive induite' },
    encalmine: { label: 'Encalminé', hint: 'Le courant et le remorquage en absence de vent' },
  },
  { codex: { keys: ['seaWeather'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
