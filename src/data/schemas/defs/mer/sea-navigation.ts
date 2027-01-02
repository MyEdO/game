import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable, type ContexteProse } from '../../grammaire/prose';
/** MDG 61 l.3-72, MDG 62 l.3-49, MDG 63 l.3-140, MDG 64 l.3-47 */
import { z } from 'zod';
import { document, tableTiree, type EnveloppeDocument } from '../../grammaire/document';
import { cibleEtendueSchema, deDuParse, plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { shipSizeSchema } from '../../grammaire/valeurs/plan';
import { tirageSchema } from '../../grammaire/valeurs/des';
import { ref } from '../../grammaire/ref';
import { guetEnMerSchema } from '../../grammaire/guetEnMer';
import { cielEcritSchema } from '../../grammaire/valeurs/meteo';
import { palierDeSalissuresSchema, zoneDeMerSchema } from '../../grammaire/zoneDeMer';
import { ventDeNavigationSchema } from '../../grammaire/ventDeNavigation';
import { listeCle } from '../../grammaire/collection-cle';
import { facesDuDe } from '../../../../engine/tables';
import { totalDuDe } from '../../../../engine/dice';

export const file = 'sea-navigation.json';
export const famille = 'config';

/** Le texte d'une rangée : adressé au livre, ou écrit ici. */
const PROSE: ContexteProse = { type: 'sea-navigation', exigeProse: true };

const tableRange = plageOuverteSchema;

/** Le Test étendu de Force qui lève l’Ancre en hâte, selon la Taille du navire. MDG 56 l.21 */
const ancreALeverSchema = nommerChamps(z.strictObject({
  ...cibleEtendueSchema.shape,
  difficulties: z.array(nommerChamps(z.strictObject({ maxSize: shipSizeSchema.optional(), difficulty: difficultySchema }), {
    maxSize: { label: 'Taille maximale' }, difficulty: { label: 'Difficulté' },
  })).min(1),
  source: sourceRefSchema,
}), { drCible: { label: 'DR à atteindre' }, difficulties: { label: 'Difficultés selon la Taille' }, source: { label: 'Source' } });

const champs = {
  epuisement: nommerChamps(z.strictObject({ difficulty: difficultySchema, forcedDifficulty: difficultySchema, source: sourceRefSchema }), {
    difficulty: { label: 'Difficulté' },
    forcedDifficulty: { label: 'Difficulté au rythme forcé' },
    source: { label: 'Source' },
  }),
  vitesseMax: nommerChamps(z.strictObject({
    safeBonus: z.number(),
    source: sourceRefSchema,
    table: z.array(
      nommerChamps(tableRange.extend({
        difficulty: difficultySchema,
        per: z.enum(['heure', 'minute', 'round']),
        damage: z.number(),
        source: sourceRefSchema,
      }), {
        ...metaDesChamps(tableRange, { exigees: true }),
        difficulty: { label: 'Difficulté' },
        per: { label: 'Périodicité' },
        damage: { label: 'Dégâts' },
        source: { label: 'Source' },
      }),
    ),
  }), { safeBonus: { label: 'Bonus sûr' }, source: { label: 'Source' }, table: { label: 'Table' } }),
  salissures: nommerChamps(z.strictObject({
    weeklyTest: z.boolean(),
    source: sourceRefSchema,
    niveaux: z.array(palierDeSalissuresSchema),
  }), {
    weeklyTest: { label: 'Test hebdomadaire' },
    source: { label: 'Source' },
    niveaux: { label: 'Niveaux' },
  }),
  orientation: nommerChamps(z.strictObject({
    testsPerDay: z.number(),
    source: sourceRefSchema,
    reperes: z.array(
      nommerChamps(proseAdressable(tableRange.extend({
        tenueDuCap: z.enum(['exact', 'correct', 'derive-mineure', 'derive', 'derive-majeure']),
        source: sourceRefSchema,
      }), PROSE), {
        ...metaDesChamps(tableRange, { exigees: true }),
        tenueDuCap: { label: 'Tenue du cap' },
        ...META_PROSE,
        source: { label: 'Source' },
      }),
    ),
    bonusDeDeriveMajeure: z.number(),
    coteDeLaDerive: nommerChamps(z.strictObject({ tribordMax: z.number() }), { tribordMax: { label: 'Maximum vers tribord' } }),
    /** MDG 64 l.22 */
    changementDeCap: tableTiree(
      nommerChamps(proseAdressable(tableRange.extend({
        issue: z.enum(['aucun', 'retard', 'quart-de-tour', 'demi-tour']),
        delayPct: z.number().optional(),
        source: sourceRefSchema,
      }), PROSE), {
        ...metaDesChamps(tableRange, { exigees: true }),
        issue: { label: 'Issue' },
        delayPct: { label: 'Retard (%)' },
        ...META_PROSE,
        source: { label: 'Source' },
      }),
    ),
  }), {
    testsPerDay: { label: 'Tests par jour' },
    source: { label: 'Source' },
    reperes: { label: 'Repères' },
    bonusDeDeriveMajeure: { label: 'Bonus de dérive majeure' },
    coteDeLaDerive: { label: 'Côté de dérive' },
    changementDeCap: { label: 'Changement de cap' },
  }),
  /** SWC 02 l.35-67 */
  zones: listeCle(zoneDeMerSchema, 'id'),
  phares: nommerChamps(z.strictObject({
    voirLaLumiere: z.array(nommerChamps(tableRange.extend({ difficulty: difficultySchema, source: sourceRefSchema }), { ...metaDesChamps(tableRange, { exigees: true }), difficulty: { label: 'Difficulté' }, source: { label: 'Source' } })),
    perilSpotBonus: z.number(),
    source: sourceRefSchema,
    clocher: nommerChamps(z.strictObject({ orientationDR: z.number(), distanceDiviseur: z.number(), source: sourceRefSchema }), {
      orientationDR: { label: 'DR d’orientation' },
      distanceDiviseur: { label: 'Diviseur de distance' },
      source: { label: 'Source' },
    }),
  }), {
    voirLaLumiere: { label: 'Voir la lumière' },
    perilSpotBonus: { label: 'Bonus de détection des périls' },
    source: { label: 'Source' },
    clocher: { label: 'Clocher' },
  }),
  longsVoyages: nommerChamps(z.strictObject({
    millesParJourParM: z.number(),
    sansVoguerDeNuitDiviseur: z.number(),
    /** MDG 54 l.41-43 ; MDG 78 l.75 */
    bordeesDeNuit: z.number().positive(),
    progressionPctParDR: z.number(),
    source: sourceRefSchema,
    vivresDeCale: z.array(ref('trapping')).min(1),
    tonneauDeCale: ref('trapping'),
    /** MDG 76 l.9 */
    litresParTonneau: z.number().positive(),
    maison: maisonSchema,
  }), {
    millesParJourParM: { label: 'Milles par jour et par point de Mouvement' },
    sansVoguerDeNuitDiviseur: { label: 'Diviseur sans navigation de nuit' },
    bordeesDeNuit: { label: 'Bordées pour voguer de nuit', hint: 'Combien de fois le minimum requis (É) se relaie pour naviguer jour et nuit, sans dépasser l’Équipage du navire' },
    progressionPctParDR: { label: 'Progression par DR (%)' },
    source: { label: 'Source' },
    vivresDeCale: { label: 'Vivres de la cale, dans l’ordre où l’équipage les mange', texte: { regime: 'technique' } },
    tonneauDeCale: { label: 'Tonneau d’eau acheté pour la cale', texte: { regime: 'technique' } },
    litresParTonneau: { label: 'Litres d’un tonneau d’eau' },
    maison: { label: 'Arbitrage maison' },
  }),
  poursuite: nommerChamps(z.strictObject({
    distanceUnitM: z.number(),
    source: sourceRefSchema,
    escapeDistances: z.array(
      nommerChamps(z.strictObject({ id: z.string(), label: z.string(), distance: z.number(), auLarge: z.array(cielEcritSchema).min(1).optional(), source: sourceRefSchema }), {
        id: { label: 'Identifiant' },
        label: { label: 'Libellé' },
        distance: { label: 'Distance' },
        auLarge: { label: 'Ciels du large', hint: 'Au large, la rangée vaut sous chacun de ces ciels ; la plus longue Distance l’emporte' },
        source: { label: 'Source' },
      }),
    ),
    drDeltas: z.array(nommerChamps(tableRange.extend({ delta: z.number(), source: sourceRefSchema }), { ...metaDesChamps(tableRange, { exigees: true }), delta: { label: 'Variation' }, source: { label: 'Source' } })),
    lowMPenalty: z.array(nommerChamps(z.strictObject({ m: z.number(), dr: z.number(), source: sourceRefSchema }), { m: { label: 'Mouvement' }, dr: { label: 'Degrés de Réussite' }, source: { label: 'Source' } })),
    voileSansProfil: z.number().int().min(1),
    voilesSansVent: z.number().int().min(0),
    roundsParManche: z.number().int().min(1),
    ancre: ancreALeverSchema,
    guet: guetEnMerSchema,
    maison: maisonSchema,
  }), {
    distanceUnitM: { label: 'Unité de distance (m)' },
    source: { label: 'Source' },
    escapeDistances: { label: 'Distances d’échappement' },
    drDeltas: { label: 'Variations de DR' },
    lowMPenalty: { label: 'Pénalité de faible Mouvement' },
    voileSansProfil: { label: 'Voile du Poursuivant sans profil' },
    voilesSansVent: { label: 'Mouvement des voiles sans vent' },
    roundsParManche: { label: 'Rounds par manche' },
    ancre: { label: 'Ancre à lever', hint: 'Le Test étendu de Force d’un navire à l’ancre, avant de fuir' },
    guet: { label: 'Guet d’une route de mer' },
    maison: { label: 'Arbitrage maison' },
  }),
  reparation: nommerChamps(z.strictObject({
    portCostGoldPerWound: z.number(),
    testHours: tirageSchema,
    woundsPerTest: tirageSchema,
    charpentierMalus: z.number().int().max(0),
    piecesEncParTranche: z.number().int().min(1),
    piecesBlessuresParTranche: z.number().int().min(1),
    source: sourceRefSchema,
    temporaire: nommerChamps(z.strictObject({
      woundsPerRepair: tirageSchema,
      failDamage: tirageSchema,
    }), {
      woundsPerRepair: { label: 'Blessures par réparation' },
      failDamage: { label: 'Dégâts à l’échec' },
    }),
    entretienCrewTestDR: z.number(),
    constructeurLocal: z.number().int().min(1),
    joursDePose: tirageSchema,
    maison: maisonSchema,
  }), {
    portCostGoldPerWound: { label: 'Coût au port par Blessure (co)' },
    testHours: { label: 'Durée du Test (heures)' },
    woundsPerTest: { label: 'Blessures par Test' },
    charpentierMalus: { label: 'Malus du Métier (Charpentier)' },
    piecesEncParTranche: { label: 'Enc de pièces détachées par tranche' },
    piecesBlessuresParTranche: { label: 'Blessures restaurées par tranche de pièces' },
    source: { label: 'Source' },
    temporaire: { label: 'Temporaire' },
    entretienCrewTestDR: { label: 'DR du Test d’entretien de l’équipage' },
    constructeurLocal: { label: 'Métier (Constructeur de navires) du constructeur local' },
    joursDePose: { label: 'Durée de pose d’une Amélioration (jours)' },
    maison: { label: 'Arbitrage maison' },
  }),
  /** Le vent qui mène un navire. MDG 63 l.89-140 */
  vent: ventDeNavigationSchema,
};

const doc = document(
  'sea-navigation',
  famille,
  champs,
  {
    epuisement: { label: 'Épuisement', hint: "Difficulté du Test d'Épuisement de l'équipage, normal et forcé" },
    vitesseMax: {
      label: 'Vitesse maximum',
      hint: 'Seuil de vitesse sûre et, au-delà, table par BONUS DE VITESSE (M − M de conception) : Difficulté, périodicité, Dégâts',
    },
    salissures: { label: 'Salissures de coque', hint: 'Paliers d’encrassement — pénalités de manœuvre/Navigation et coût de nettoyage' },
    orientation: { label: 'Orientation', hint: 'Repères de route et Changement de cap : issues par fourchette de DR' },
    zones: { label: 'Zones de mer', hint: 'Bandes de mer devant des ports, où un Test quotidien à table propre remplace celui d’Orientation' },
    phares: { label: 'Phares et clochers', hint: 'Portée de détection des phares, orientation par clocher' },
    longsVoyages: { label: 'Longs voyages', hint: 'Milles par jour et par point de Mouvement, progression par DR, vivres et eau achetés pour la cale' },
    poursuite: { label: 'Course-poursuite', hint: "Distances d'échappement, delta de DR, pénalité à faible Mouvement" },
    vent: { label: 'Navigation au vent', hint: 'Bascules et rose des vents, gréement de course, voiles à affaler, navire encalminé' },
    reparation: { label: 'Réparations au port', hint: 'Coût, durée et rendement des réparations de coque, dont la réparation temporaire' },
  },
  { codex: { keys: ['seaNavigation'] }, edit: { object: 'unique' } },
  {
    // MDG 62 l.15, l.30 (vitesseMax) ; MDG 64 l.12, l.16 (reperes) ; l.16, l.22 (changementDeCap) ;
    // MDG 65 l.30, l.44 (drDeltas) ; MDG 64 l.40, l.41 (phares.voirLaLumiere) ; patron `structure-criticals.ts`.
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        type Bande = { min?: number | null; max?: number | null };
        const d = v as Partial<SeaNavigationData>;
        const cap = d.orientation?.changementDeCap;
        const deDuCap = cap ? deDuParse(cap) : null;
        const tables: [string[], Bande[], number | 'ouverte', number | 'ouverte'][] = [
          [['vitesseMax', 'table'], d.vitesseMax?.table ?? [], (d.vitesseMax?.safeBonus ?? 0) + 1, 'ouverte'],
          [['orientation', 'reperes'], d.orientation?.reperes ?? [], 'ouverte', 'ouverte'],
          ...(d.zones ?? []).map((zone, i) => [['zones', String(i), 'reperes'], zone.reperes, 'ouverte', 'ouverte'] as [string[], Bande[], 'ouverte', 'ouverte']),
          [['poursuite', 'drDeltas'], d.poursuite?.drDeltas ?? [], 'ouverte', 'ouverte'],
          [['phares', 'voirLaLumiere'], d.phares?.voirLaLumiere ?? [], 'ouverte', 15],
          ...(cap && deDuCap ? [[['orientation', 'changementDeCap', 'entries'], cap.entries, totalDuDe(deDuCap, deDuCap.n), facesDuDe(deDuCap) + (d.orientation?.bonusDeDeriveMajeure ?? 0)] as [string[], Bande[], number, number]] : []),
        ];
        const echappement = d.poursuite?.guet?.echappement;
        if (echappement !== undefined && !d.poursuite?.escapeDistances?.some(({ id }) => id === echappement)) {
          ctx.addIssue({ code: 'custom', path: ['poursuite', 'guet', 'echappement'], message: `sea-navigation.json › poursuite.guet.echappement : « ${echappement} » n’est pas une rangée d’escapeDistances.` });
        }
        for (const [path, bandes, depuis, jusqua] of tables) {
          const ecarts = ecartsDeCouverture(bandes, depuis, jusqua, (b) => `la rangée n° ${bandes.indexOf(b) + 1}`);
          if (ecarts.length) {
            ctx.addIssue({
              code: 'custom',
              path,
              message: `sea-navigation.json › ${path.join('.')} : les bandes ne couvrent pas leur domaine d'un seul tenant — ${ecarts.join(' ; ')}.`,
            });
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
type SeaNavigationData = EnveloppeDocument & z.infer<z.ZodObject<typeof champs>>;
