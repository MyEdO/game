import { nommerChamps, metaDesChamps, variante } from '../../grammaire/meta';
/** VDM 14 ; EER 040 l.15 ; EER 084 l.7-423. */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { idDe, ref, refs, type PorteeLocale } from '../../grammaire/ref';
import { META_PROSE, proseAdressable, type ContexteProse } from '../../grammaire/prose';
import { listeCle, ouvrirPortees } from '../../grammaire/collection-cle';
import { chiffresDuTestSchema } from '../../grammaire/sort';
import { conditionSurLaVue } from '../../grammaire/mecanique/conditions';
import { offresDuCatalogueSchema } from '../../grammaire/offre';
import { diceSpecSchema } from '../../grammaire/valeurs/des';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { castingNumberModSchema } from '../../grammaire/valeurs/incantation';

export const file = 'arcane-phenomena.json';
export const famille = 'config';

/** Le texte d'un phénomène, d'un palier de Saturation ou d'une table : adressé au livre, ou écrit ici. */
const PROSE: ContexteProse = { type: 'arcane-phenomena', exigeProse: true };

/** VDM 14. */
export const phenomenonTestSchema = enumNomme({
  incantation: 'Incantation',
  focalisation: 'Focalisation',
  dissipation: 'Dissipation',
});


const scope = nommerChamps(z.strictObject({
  domains: refs('domain', { min: 1 }).optional(),

  domainsExcept: refs('domain', { min: 1 }).optional(),
  /** Les Vents dont le Test est celui de leur Focalisation. EDOC 13 l.215 */
  focalisation: refs('domain', { min: 1 }).optional(),
  /** Magie du Chaos, du sort ou de son lanceur (`estMagieDuChaos`, `src/engine/combatFeatures/dispatch.ts`). */
  chaosMagic: z.boolean().optional(),

  dominantWinds: z.boolean().optional(),

  nonDominantWinds: z.boolean().optional(),
}), {
  domains: { label: 'domaines' },
  domainsExcept: { label: 'domaines exclus' },
  focalisation: { label: 'Focalisations testées', hint: 'Le Test est celui de la Focalisation de l’un de ces Vents, quel que soit le Domaine du Sort' },
  chaosMagic: { label: 'magie du Chaos' },
  dominantWinds: { label: 'Vents dominants' },
  nonDominantWinds: { label: 'Vents non dominants' },
});

const testMod = nommerChamps(z.strictObject({
  tests: z.array(phenomenonTestSchema).min(1),
  /** Delta de DR appliqué au Test (borne BASSE quand `drMax` est présent). */
  dr: z.number(),

  drMax: z.number().optional(),

  drDie: nommerChamps(z.strictObject({ faces: z.number(), divide: z.number(), perRound: z.boolean().optional() }), {
    faces: { label: 'faces du dé' },
    divide: { label: 'diviser' },
    perRound: { label: 'par Round' },
  }).optional(),
  scope: scope.optional(),
  /** VDM 14. */
  windRestricted: z.boolean().optional(),
  /** Ne compte que sur un Test réussi. EER 084 l.7 */
  surReussite: z.literal(true).optional(),
  /** Valeur maison ÉDITABLE portant sa justification, quand le RAW ne chiffre qu'une fourchette sans
   *  cas général (AGENTS.md règle 7 ; #831). Comptée comme citation par `citationCoverage.mjs`. */
  maison: maisonSchema.optional(),
  source: sourceRefSchema,
}), {
  tests: { label: 'Tests' },
  dr: { label: 'DR' },
  drMax: { label: 'DR maximal' },
  drDie: { label: 'dé de DR' },
  scope: { label: 'portée' },
  windRestricted: { label: 'Vent restreint' },
  surReussite: { label: 'si le Test réussit' },
  maison: { label: 'arbitrage maison' },
  source: { label: 'source' },
});


/** VDM 14. */
export const phenomenonKindSchema = enumNomme({
  'ligne-de-force': 'Ligne de force',
  'pierre-gardienne': 'Pierre gardienne',
  vortex: 'Vortex',
  nexus: 'Jonction tellurique',
  'appui-arcanique': 'Appui arcanique',
  tempete: 'Tempête de magie',
  corruption: 'Corruption',
  site: 'Site',
});

const saturationEffect = nommerChamps(z.strictObject({

  levelsPerYear: z.number().optional(),

  levelsPerMonth: z.number().optional(),

  niveaux: z.number().optional(),

  viaGrandVortex: z.boolean().optional(),

  blocksPropagation: z.boolean().optional(),

  preventsJonctionSaturee: z.boolean().optional(),

  /** VDM 14 l.179, l.197, l.266 */
  saufEnPresenceDe: z.array(z.union([
    variante('Tout phénomène de ce type', phenomenonKindSchema),
    variante('Ce phénomène', idDe('phenomeneArcanique')),
  ])).min(1).optional(),
  source: sourceRefSchema,
}), {
  levelsPerYear: { label: 'niveaux par an' },
  levelsPerMonth: { label: 'niveaux par mois' },
  niveaux: { label: 'niveaux' },
  viaGrandVortex: { label: 'par le Grand Vortex' },
  blocksPropagation: { label: 'propagation bloquée' },
  preventsJonctionSaturee: { label: 'jonction saturée empêchée' },
  saufEnPresenceDe: { label: 'sauf en présence de', hint: 'L’un d’eux au lieu, le phénomène n’ajoute rien à la Saturation' },
  source: { label: 'source' },
});


export const saturationTierSchema = enumNomme({
  premier: 'Premier signe',
  courant: 'Signe courant',
  extreme: 'Signe extrême',
});

/** Les tables du chapitre, que désignent `fluxTableId` et `tableId`. */
const TABLES = { collection: 'tables', catalogue: 'tables arcaniques' } as const satisfies PorteeLocale;

const attestedNote = nommerChamps(z.strictObject({ source: sourceRefSchema }), { source: { label: 'source' } });

const tableArcanique = tableTiree(
  nommerChamps(z.strictObject({
    ...plageSchema.shape,
    label: z.string(),

    domains: refs('domain', { min: 1 }).optional(),

    chaosMagic: z.boolean().optional(),

    maison: maisonSchema.optional(),
  }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    label: { label: 'libellé' },
    domains: { label: 'domaines' },
    chaosMagic: { label: 'magie du Chaos' },
    maison: { label: 'arbitrage maison' },
  }),
  {
    champs: { id: z.string(), label: z.string(), source: sourceRefSchema },
    meta: { id: { label: 'identifiant' }, label: { label: 'libellé' }, source: { label: 'source' } },
  },
);

const doc = document(
  'arcane-phenomena',
  famille,
  {
  saturationLevels: listeCle(
    nommerChamps(proseAdressable(z.strictObject({
      id: z.string(),
      label: z.string(),
      /** Rang du palier (1 = Basse … 5 = Corrompue) — l'ORDRE est une donnée, pas l'index du tableau. */
      ordre: z.number(),
      gatedByRule: ref('regleOptionnelle').optional(),

      effectsMin: z.number(),
      effectsMax: z.number(),

      corrupts: z.boolean().optional(),
      testMods: z.array(testMod).optional(),
      source: sourceRefSchema,
    }), PROSE), {
      id: { label: 'identifiant' },
      label: { label: 'libellé' },
      ordre: { label: 'ordre' },
      gatedByRule: { label: 'règle optionnelle requise', hint: 'Présente : le palier ne joue que si cette règle optionnelle est active' },
      effectsMin: { label: 'nombre minimal d’effets' },
      effectsMax: { label: 'nombre maximal d’effets' },
      corrupts: { label: 'corruption' },
      testMods: { label: 'modificateurs de Test' },
      source: { label: 'source' },
      ...META_PROSE,
    }),
    'id',
    { espace: {} },
  ),
  windSaturationEffects: z.array(
    nommerChamps(z.strictObject({
      id: z.string(),
      /** Domaine porté par le Vent. */
      domain: ref('domain'),
      /** Nom du Vent tel qu'imprimé (`DomainData.ventDeMagie`). */
      ventDeMagie: z.string(),

      environments: z.array(z.string()).min(1),

      effects: z.array(nommerChamps(z.strictObject({ label: z.string(), tier: saturationTierSchema }), { label: { label: 'libellé' }, tier: { label: 'niveau' } })).min(1),
      /** Surnoms populaires de la condition météorologique. */
      surnoms: z.array(z.string()).min(1),
      source: sourceRefSchema,
    }), {
      id: { label: 'identifiant' },
      domain: { label: 'domaine' },
      ventDeMagie: { label: 'Vent' },
      environments: { label: 'environnements' },
      effects: { label: 'effets' },
      surnoms: { label: 'surnoms' },
      source: { label: 'source' },
    }),
  ),
  phenomena: listeCle(
    nommerChamps(proseAdressable(z.strictObject({
      id: z.string(),
      label: z.string(),

      kind: phenomenonKindSchema,
      gatedByRule: ref('regleOptionnelle').optional(),
      /** Mètres autour de la case où il se dresse. TT 11 l.444 */
      radiusM: formuleSansTirageSchema.optional(),
      testMods: z.array(testMod).optional(),
      /** VDM 14 l.353. */
      niMods: z.array(castingNumberModSchema).optional(),
      /** EDOC 13 l.258 */
      chiffres: chiffresDuTestSchema.optional(),
      saturation: saturationEffect.optional(),
      /** LDB 19 l.25-31. */
      influenceMalveillante: z.boolean().optional(),

      critOnTens: z.boolean().optional(),

      daemonsDoubled: z.boolean().optional(),

      singleWind: z.boolean().optional(),

      /** Seuls se lancent les Sorts des Vents que porte son occurrence. TOS 27 l.44 */
      seulsSesVents: z.literal(true).optional(),

      cancelsTraitId: ref('trait').optional(),

      refractedWindsOnly: attestedNote.optional(),

      stonePropertySlots: nommerChamps(z.strictObject({ max: z.number(), maison: maisonSchema.optional(), source: sourceRefSchema }), {
        max: { label: 'maximum' },
        maison: { label: 'valeur maison' },
        source: { label: 'source' },
      }).optional(),

      fluxTableId: ref(TABLES).optional(),

      controlFlux: nommerChamps(z.strictObject({ difficulty: difficultySchema, source: sourceRefSchema }), {
        difficulty: { label: 'difficulté' },
        source: { label: 'source' },
      }).optional(),

      overcastPerSpell: nommerChamps(z.strictObject({ dice: diceSpecSchema, source: sourceRefSchema }), {
        dice: { label: 'dés' },
        source: { label: 'source' },
      }).optional(),

      /** HEPG 44 l.195 */
      acces: conditionSurLaVue('Accès au phénomène').optional(),
      /** HEPG 44 l.195 */
      offres: offresDuCatalogueSchema.optional(),

      tableId: ref(TABLES).optional(),
      draws: z.number().optional(),
      source: sourceRefSchema,
    }), PROSE), {
      id: { label: 'identifiant' },
      label: { label: 'libellé' },
      kind: { label: 'type' },
      gatedByRule: { label: 'règle optionnelle requise', hint: 'Présente : le phénomène ne joue que si cette règle optionnelle est active' },
      testMods: { label: 'modificateurs de Test' },
      radiusM: { label: 'rayon (m)', hint: 'Vide : tout le lieu' },
      niMods: { label: 'modificateurs du NI' },
      chiffres: { label: 'chiffres du dé', hint: 'Ce que coûtent certains résultats d’un Test d’Incantation ou de Focalisation' },
      saturation: { label: 'saturation' },
      influenceMalveillante: { label: 'influence malveillante' },
      critOnTens: { label: 'critiques sur les dizaines' },
      daemonsDoubled: { label: 'démons doublés' },
      singleWind: { label: 'Vent unique' },
      seulsSesVents: { label: 'aucun Sort d’un autre Vent' },
      cancelsTraitId: { label: 'Trait annulé' },
      refractedWindsOnly: { label: 'Vents réfractés uniquement' },
      stonePropertySlots: { label: 'emplacements de propriétés de pierre' },
      fluxTableId: { label: 'table de flux' },
      controlFlux: { label: 'contrôle du flux' },
      overcastPerSpell: { label: 'surincantation par sort' },
      acces: { label: 'accès', hint: 'Ses modificateurs de Test ne jouent que pour qui la remplit' },
      offres: { label: 'Offres', hint: 'Ce qu’un héros peut y entreprendre hors combat' },
      tableId: { label: 'table' },
      draws: { label: 'tirages' },
      source: { label: 'source' },
      ...META_PROSE,
    }),
    'id',
    { espace: {} },
  ),
  tables: listeCle(
    nommerChamps(proseAdressable(tableArcanique, PROSE), { ...metaDesChamps(tableArcanique, { exigees: true }), ...META_PROSE }),
    'id',
  ),
  },
  {
    saturationLevels: {
      label: 'Paliers de Saturation',
      hint: "Les cinq paliers de Saturation environnementale, leurs modificateurs de Test et leur nombre d'Effets",
    },
    windSaturationEffects: {
      label: 'Effets de Saturation par Vent',
      hint: 'Rangée du tableau des Effets de Saturation propre à chaque Vent de Magie',
    },
    phenomena: { label: 'Phénomènes arcaniques', hint: 'Un phénomène nommé, ses modificateurs de Test et son action sur la Saturation' },
    tables: { label: 'Tables tirées', hint: 'Les tables d10/d100 du chapitre, consultées par identifiant' },
  },
  { codex: { keys: ['arcanePhenomena'] }, edit: { object: 'unique' } },
  { affinerEntree: (entree) => ouvrirPortees(entree, [TABLES]) },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
