import { nommerChamps } from '../../grammaire/meta';
/** MDG 55 l.3-87 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { profilDePropulsionSchema } from '../../grammaire/deplacement';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { shipSizeSchema } from '../../grammaire/valeurs/plan';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { listeCle, marquerCollection, marqueDeListe } from '../../grammaire/collection-cle';

export const file = 'ship-construction.json';
export const famille = 'config';

const champs = {
  standard: marquerCollection(
    z.array(
      nommerChamps(z.strictObject({
        /** id STABLE = `size` (déjà une clé fermée à 7 valeurs) — identité d'entrée pour le Codex (#422). */
        id: z.string(),
        size: shipSizeSchema,
        costGold: z.number(),
        crew: z.number(),
        /** MDG 55 l.28 */
        propulsions: z.array(profilDePropulsionSchema).min(1),
        /** Colonne « Taille » du tableau standard (MDG 55 l.15-22), en mètres : une FOURCHETTE `{min, max}`
         *  que `shipSizeOfLength` (`src/engine/shipBuild.ts`) lit. La dernière bande est OUVERTE — le livre
         *  imprime « 81+ » (MDG 55 l.22) et aucun plafond (`plageOuverteSchema`). */
        longueurM: plageOuverteSchema,
        e: z.number(),
        b: z.number(),
        capacity: z.number(),
        source: sourceRefSchema,
      }), {
        id: { label: 'Identifiant' },
        size: { label: 'Taille' },
        costGold: { label: 'Coût en couronnes d’or' },
        crew: { label: 'Équipage' },
        propulsions: { label: 'Propulsions' },
        longueurM: { label: 'Longueur (m)' },
        e: { label: 'Endurance' },
        b: { label: 'Extrémité d’arrivée' },
        capacity: { label: 'Capacité' },
        source: { label: 'Source' },
      }),
    ).superRefine((rangees, ctx) => {
      // Les bandes couvrent chaque longueur entière depuis 1 m, sans trou ni chevauchement.
      const ecarts = ecartsDeCouverture(
        rangees.map((r) => ({ ...r.longueurM, size: r.size })),
        1,
        'ouverte',
        (f) => `la taille « ${f.size} » (${f.min}–${f.max ?? '+'} m)`,
      );
      if (ecarts.length) {
        ctx.addIssue({
          code: 'custom',
          message: `ship-construction.json › standard : les longueurs ne couvrent pas la colonne « Taille » d'un seul tenant depuis 1 m — ${ecarts.join(' ; ')}.`,
        });
      }
    }),
    marqueDeListe<{ id: string }>('id'),
  ),
  propulsion: nommerChamps(z.strictObject({ secondaryMalus: z.number(), secondaryMinM: z.number(), source: sourceRefSchema }), {
    secondaryMalus: { label: 'Malus du mode secondaire' },
    secondaryMinM: { label: 'Mouvement minimal du mode secondaire' },
    source: { label: 'Source' },
  }),
  manoeuvrability: z.array(nommerChamps(z.strictObject({ manDR: z.number(), costPct: z.number(), source: sourceRefSchema }), { manDR: { label: 'DR de manœuvre' }, costPct: { label: 'Coût (%)' }, source: { label: 'Source' } })),
  speedTraits: listeCle(
    nommerChamps(z.strictObject({
      id: z.string(),
      label: z.string(),
      mMod: z.number(),
      capacityPct: z.number(),
      manDR: z.number(),
      costPct: z.number(),
      source: sourceRefSchema,
    }), {
      id: { label: 'Identifiant' },
      label: { label: 'Libellé' },
      mMod: { label: 'Modificateur de Mouvement' },
      capacityPct: { label: 'Capacité (%)' },
      manDR: { label: 'DR de manœuvre' },
      costPct: { label: 'Coût (%)' },
      source: { label: 'Source' },
    }),
    'id',
  ),
  constructionTraits: listeCle(
    nommerChamps(z.strictObject({
      id: z.string(),
      maxLevel: z.number(),
      costPctPerLevel: z.number(),
      ePerLevel: z.number().optional(),
      bPctPerLevel: z.number().optional(),
      capacityPctPerLevel: z.number().optional(),
      source: sourceRefSchema,
    }), {
      id: { label: 'Identifiant' },
      maxLevel: { label: 'Niveau maximal' },
      costPctPerLevel: { label: 'Coût par niveau (%)' },
      ePerLevel: { label: 'Endurance par niveau' },
      bPctPerLevel: { label: 'Blessures par niveau (%)' },
      capacityPctPerLevel: { label: 'Capacité par niveau (%)' },
      source: { label: 'Source' },
    }),
    'id',
  ),
};

const doc = document(
  'ship-construction',
  famille,
  champs,
  {
    standard: { label: 'Caractéristiques standard', hint: 'Une ligne par taille de coque : coût, équipage, propulsion, gabarit, capacité' },
    propulsion: { label: 'Propulsion secondaire', hint: "Malus et Mouvement minimum d'une propulsion secondaire (rames sur voilier, etc.)" },
    manoeuvrability: { label: 'Manœuvrabilité', hint: 'Table DR de manœuvre vers surcoût de construction' },
    speedTraits: { label: 'Traits de vitesse', hint: 'Traits de coque agissant sur Mouvement/capacité/manœuvre/coût' },
    constructionTraits: { label: 'Traits de construction', hint: 'Traits de coque à paliers (E/Blindage/capacité par niveau)' },
  },
  {
    edit: { niche: { categories: { shipHullSizes: 'standard', shipSpeedTraits: 'speedTraits', shipConstructionTraits: 'constructionTraits' } } },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
