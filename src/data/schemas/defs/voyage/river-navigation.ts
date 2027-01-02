import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** MSRC 26-32 */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { deDeTirageSchema, tirageSchema } from '../../grammaire/valeurs/des';

import { baremeDeSurchargeSchema } from '../../grammaire/deplacement';
import { ref } from '../../grammaire/ref';

export const file = 'river-navigation.json';
export const famille = 'config';

/** MSRC 28 l.9-17 */
export const riverWindDirId = z.enum(['arriere', 'cote', 'contraire']);
export type RiverWindDirId = z.output<typeof riverWindDirId>;

/** Rangée d'une table de tirage par fourchette, d'id `id`. */
const bandRow = <I extends z.ZodType<string, string>>(id: I) => nommerChamps(z.strictObject({ ...plageSchema.shape, id, label: z.string(), source: sourceRefSchema }), { ...metaDesChamps(plageSchema, { exigees: true }), id: { label: 'Identifiant' }, label: { label: 'Libellé' }, source: { label: 'Source' } });

/** `RiverWindEffect` (`src/engine/riverNavigation.ts`). */
const riverWindEffect = nommerChamps(z.strictObject({
  pourcentage: z.number().optional(),
  derive: z.boolean().optional(),
  louvoyage: z.boolean().optional(),
  risqueDeChavirage: z.boolean().optional(),
  risqueDeGreement: z.boolean().optional(),
}), {
  pourcentage: { label: 'Pourcentage' },
  derive: { label: 'Dérive' },
  louvoyage: { label: 'Louvoyage' },
  risqueDeChavirage: { label: 'Risque de chavirage' },
  risqueDeGreement: { label: 'Risque pour le gréement' },
});

const forceRow = bandRow(z.string());

const champs = {
  /** MSRC 28 l.11 */
  windForces: tableTiree(nommerChamps(forceRow.extend({ effet: z.record(riverWindDirId, riverWindEffect) }), { ...metaDesChamps(forceRow, { exigees: true }), effet: { label: 'Effet du vent' } })),
  /** MSRC 28 l.9 */
  windDirections: tableTiree(bandRow(riverWindDirId)),
  windTickDie: deDeTirageSchema,
  windTickThreshold: z.number(),
  windTicksPerDay: z.number(),
  driftPctOfSpeed: z.number(),
  driftNavPenalty: z.number(),
  navBaseDifficulty: difficultySchema,
  tackDifficulty: difficultySchema,
  savoirVoiesFluvialesDR: z.number(),
  /** MSRC 27 l.11 */
  barreurSansVoile: nommerChamps(z.strictObject({
    difficulty: difficultySchema,
    echecPct: z.int().negative(),
    echecSpectaculaire: nommerChamps(z.strictObject({ maxDR: z.int().negative(), pct: z.int().negative() }), { maxDR: { label: 'DR au plus' }, pct: { label: '% de vitesse' } }),
    source: sourceRefSchema,
  }), {
    difficulty: { label: 'Difficulté du Test d’Agilité' },
    echecPct: { label: '% de vitesse à l’échec' },
    echecSpectaculaire: { label: 'Échec spectaculaire' },
    source: { label: 'Source' },
  }),
  /** Le nautonier des écueils : son prix, par la longueur du bateau, et le naufrageur qui se fait passer pour lui, la rangée `value` de `table`.
   *  MSRC 31 l.17 ; MSRC 42 l.19-21 */
  nautonier: nommerChamps(z.strictObject({
    petitBateau: nommerChamps(z.strictObject({ longueurAuPlus: z.int().positive(), sous: z.int().positive() }), { longueurAuPlus: { label: 'Longueur au plus (m)' }, sous: { label: 'Prix (sous de cuivre)' } }),
    grandBateau: nommerChamps(z.strictObject({ sous: z.int().positive() }), { sous: { label: 'Prix (sous de cuivre)' } }),
    imposteur: nommerChamps(z.strictObject({ chance: z.int().min(0).max(100), table: ref('table', undefined, 'parValeur'), value: z.int().positive() }), {
      chance: { label: 'Chance (%)' }, table: { label: 'Table' }, value: { label: 'Rangée' },
    }),
    source: sourceRefSchema,
    maison: maisonSchema,
  }), {
    petitBateau: { label: 'Petit bateau' },
    grandBateau: { label: 'Grand bateau' },
    imposteur: { label: 'Naufrageur déguisé' },
    source: { label: 'Source' },
    maison: { label: 'Arbitrage maison' },
  }),
  /** MSRC 32 l.31 */
  surcharge: baremeDeSurchargeSchema,
  capsize: nommerChamps(z.strictObject({
    removeSailDifficulty: difficultySchema,
    rightDifficulty: difficultySchema,
    rightCumulativePenalty: z.number(),
    /** MSRC 28 l.25 */
    failCritLocation: ref('localisationDeCoque'),
    source: sourceRefSchema,
  }), {
    removeSailDifficulty: { label: 'Difficulté pour amener la voile' },
    rightDifficulty: { label: 'Difficulté de redressement' },
    rightCumulativePenalty: { label: 'Pénalité cumulative de redressement' },
    failCritLocation: { label: 'Localisation du Critique quand la voile n’est pas amenée à temps' },
    source: { label: 'Source' },
  }),
  horsDeControle: nommerChamps(z.strictObject({ navPenalty: z.number(), source: sourceRefSchema }), { navPenalty: { label: 'Pénalité de Navigation' }, source: { label: 'Source' } }),
  echouage: nommerChamps(z.strictObject({ hullDamage: z.number(), source: sourceRefSchema, maison: maisonSchema.optional() }), {
    hullDamage: { label: 'Dégâts de coque' }, source: { label: 'Source' }, maison: { label: 'Arbitrage maison' },
  }),
  /** MSRC 30 l.5-7 */
  permanentRepairCarpenterPenalty: z.int().nonpositive(),
  permanentRepairGoldPerDamage: z.int().positive(),
  permanentRepairWounds: tirageSchema,
  permanentRepairHours: tirageSchema,
  temporaryRepair: nommerChamps(z.strictObject({
    woundsPerRepair: tirageSchema,
    enduranceDifficulty: difficultySchema,
    failDamage: tirageSchema,
    source: sourceRefSchema,
    maison: maisonSchema,
  }), {
    woundsPerRepair: { label: 'Blessures par réparation' },
    enduranceDifficulty: { label: 'Difficulté du Test d’Endurance' },
    failDamage: { label: 'Dégâts à l’échec' },
    source: { label: 'Source' },
    maison: { label: 'Arbitrage maison' },
  }),
};

const doc = document(
  'river-navigation',
  famille,
  champs,
  {
    windForces: { label: 'Forces de vent', hint: 'Table de tirage des forces de vent fluviales, et l’effet de chacune par vent relatif (% de vitesse, dérive, virement, risque de chavirage/gréement)' },
    windDirections: { label: 'Vent relatif', hint: 'Table de tirage du vent relatif au bateau' },
    windTickDie: { label: 'Dé des bascules du vent' },
    windTickThreshold: {
      label: 'Résultat de bascule du vent',
      hint: 'Résultat exact du dé qui fait changer la FORCE du vent d’un cran (la direction n’est tirée qu’au départ)',
    },
    windTicksPerDay: { label: 'Bascules par jour', hint: 'Nombre de tirages de vent par journée de navigation' },
    driftPctOfSpeed: { label: '% de dérive', hint: 'Part de la vitesse perdue en dérive' },
    driftNavPenalty: { label: 'Malus de dérive', hint: 'Pénalité au Test de Navigation en dérive' },
    navBaseDifficulty: { label: 'Difficulté de base', hint: 'Difficulté de base du Test de Navigation fluviale' },
    tackDifficulty: { label: 'Difficulté du louvoyage', hint: 'Difficulté du Test pour louvoyer contre le vent' },
    savoirVoiesFluvialesDR: { label: 'DR Savoir (Voies fluviales)', hint: 'Bonus de DR apporté par cette spécialisation' },
    barreurSansVoile: { label: 'Barreur sans Voile', hint: 'Test d’Agilité du matin sur un voilier dont le barreur n’a pas la Compétence, et ce que l’échec ôte à la vitesse du jour' },
    nautonier: { label: 'Nautonier', hint: 'Celui qui fait passer rochers et eaux peu profondes, son prix, et le naufrageur qui se fait passer pour lui' },
    surcharge: { label: 'Surcharge de la cale', hint: 'DR perdus aux Tests de Navigation par tranche au-delà du Chargement' },
    capsize: { label: 'Chavirage', hint: 'Difficultés d’amener la voile et de redresser, pénalité cumulative' },
    horsDeControle: { label: 'Hors de contrôle', hint: 'Malus au Test de Navigation quand le bateau est hors de contrôle' },
    echouage: { label: 'Échouage', hint: 'Dégâts de coque infligés par un échouage' },
    permanentRepairCarpenterPenalty: { label: 'Malus du Charpentier en cale sèche' },
    permanentRepairGoldPerDamage: { label: 'Couronnes d’or par Dégât restauré en cale sèche' },
    permanentRepairWounds: { label: 'Dégâts restaurés par Test réussi en cale sèche' },
    permanentRepairHours: { label: 'Heures par Test réussi en cale sèche' },
    temporaryRepair: { label: 'Réparation temporaire', hint: 'Blessures réparées par Test, Test d’Endurance de suivi' },
  },
  { codex: { keys: ['riverNavigation'] }, edit: { object: 'unique' } },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
