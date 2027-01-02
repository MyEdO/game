import { nommerChamps, nommerNoeud, metaDesChamps } from '../../grammaire/meta';
/** VDM 84-93 ; EER 040 l.15 ; EER 084 l.7-423. */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { ref, refs, type PorteeLocale } from '../../grammaire/ref';
import { jugerLaNature } from '../../grammaire/etatMagique';
import { META_PROSE, proseAdressable, type ContexteProse } from '../../grammaire/prose';
import { listeCle, ouvrirPortees } from '../../grammaire/collection-cle';
import { chiffresDuTestSchema } from '../../grammaire/sort';
import { conditionSurLaVue } from '../../grammaire/mecanique/conditions';
import { passifsDe, triggeredEffectSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { offresDuCatalogueSchema } from '../../grammaire/offre';
import { diceSpecSchema } from '../../grammaire/valeurs/des';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { castingNumberModSchema, magieDuChaosSchema } from '../../grammaire/valeurs/incantation';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';

export const file = 'arcane-phenomena.json';
export const famille = 'config';

/** Le texte d'un phénomène, d'un palier de Saturation ou d'une table : adressé au livre, ou écrit ici. */
const PROSE: ContexteProse = { type: 'arcane-phenomena', exigeProse: true };

/** VDM 84-93. */
export const phenomenonTestSchema = enumNomme({
  incantation: 'Incantation',
  focalisation: 'Focalisation',
  dissipation: 'Dissipation',
  'langue-magick': 'Langue (Magick)',
});


const scope = nommerChamps(z.strictObject({
  domains: refs('domain', { min: 1 }).optional(),

  domainsExcept: refs('domain', { min: 1 }).optional(),
  /** Les Vents dont le Test est celui de leur Focalisation. EDOC 098 l.46 */
  focalisation: refs('domain', { min: 1 }).optional(),
  chaosMagic: magieDuChaosSchema.optional(),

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
  dr: z.number().optional(),
  /** Modificateur du jet lui-même, avant le dé. EERC 080 l.25 */
  mod: z.number().optional(),

  drMax: z.number().optional(),

  /** Le dé que tire le phénomène à chaque Round, divisé et arrondi au supérieur. VDM 87 l.63, l.69 */
  drDie: nommerChamps(z.strictObject({ faces: z.number(), divide: z.number() }), {
    faces: { label: 'faces du dé' },
    divide: { label: 'diviser' },
  }).optional(),
  scope: scope.optional(),
  /** VDM 84-93. */
  windRestricted: z.boolean().optional(),
  /** Ne compte que sur un Test réussi. EER 084 l.7 */
  surReussite: z.literal(true).optional(),
  /** Ce que vaut le modificateur quand un des deux dés du Test montre ce chiffre, à la place de `dr`. EDO 21 l.25 */
  siLeDe: nommerChamps(z.strictObject({ contient: z.number().int().min(0).max(9), dr: diceSpecSchema, imparfaite: enumNomme({ mineure: 'Mineure', majeure: 'Majeure' }).optional() }), {
    contient: { label: 'l’un des deux dés' },
    dr: { label: 'DR' },
    imparfaite: { label: 'Incantation Imparfaite' },
  }).optional(),
  /** Valeur maison ÉDITABLE portant sa justification, quand le RAW ne chiffre qu'une fourchette sans
   *  cas général (AGENTS.md règle 7 ; #831). Comptée comme citation par `citationCoverage.mjs`. */
  maison: maisonSchema.optional(),
  source: sourceRefSchema,
}).refine((m) => (m.dr === undefined) !== (m.mod === undefined), { path: ['dr'], message: 'Un DR ou un modificateur du jet, exactement l’un des deux.' })
  .refine((m) => m.mod === undefined || !m.surReussite, { path: ['mod'], message: 'Un modificateur du jet vaut avant le dé, jamais sur sa réussite.' }), {
  tests: { label: 'Tests' },
  dr: { label: 'DR' },
  mod: { label: 'modificateur du jet' },
  drMax: { label: 'DR maximal' },
  drDie: { label: 'dé de DR', hint: 'Tiré à chaque Round, quand la scène n’écrit pas le DR' },
  scope: { label: 'portée' },
  windRestricted: { label: 'Vent restreint' },
  surReussite: { label: 'si le Test réussit' },
  siLeDe: { label: 'quand le dé montre', hint: 'Ce DR remplace alors celui du modificateur' },
  maison: { label: 'arbitrage maison' },
  source: { label: 'source' },
});


const saturationEffect = nommerChamps(z.strictObject({

  levelsPerYear: z.number().optional(),

  levelsPerMonth: z.number().optional(),

  niveaux: z.number().optional(),

  /** Les phénomènes qui, présents au lieu ou dans sa région, retiennent cet effet. VDM 86 l.37, l.52, l.58, l.64, l.82 ; VDM 87 l.9, l.63 */
  saufAvec: refs('phenomeneArcanique', { min: 1 }).optional(),
  source: sourceRefSchema,
}), {
  levelsPerYear: { label: 'niveaux par an' },
  levelsPerMonth: { label: 'niveaux par mois' },
  niveaux: { label: 'niveaux' },
  saufAvec: { label: 'sauf avec', hint: 'Les phénomènes qui, présents au lieu ou dans sa région, retiennent cet effet' },
  source: { label: 'source' },
});


export const saturationTierSchema = enumNomme({
  premier: 'Premier signe',
  courant: 'Signe courant',
  extreme: 'Signe extrême',
});

/** VDM 84-93. */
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

/** Les tables du chapitre, que désignent `fluxTableId` et `tableId`. */
const TABLES = { collection: 'tables', catalogue: 'tables arcaniques' } as const satisfies PorteeLocale;

const tableArcanique = tableTiree(
  nommerChamps(z.strictObject({
    ...plageSchema.shape,
    label: z.string(),

    domains: refs('domain', { min: 1 }).optional(),

    chaosMagic: magieDuChaosSchema.optional(),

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

      /** Le palier se corrompt : chaque nuit où `astre` est plein, une région au plus haut des autres paliers a `chance` % d'y passer, sous la
       *  nature `nature` que sa région ne dit pas (`Region.magie.corruption`). VDM 85 l.29, l.31 */
      corruption: nommerChamps(affinerAvecCatalogues(z.strictObject({
        astre: ref('astre'), chance: z.number().int().min(1).max(100), nature: ref('phenomeneArcanique'), maison: maisonSchema, source: sourceRefSchema,
      }), jugerLaNature('nature')), {
        astre: { label: 'astre' }, chance: { label: 'chance (%)', hint: 'À chaque nuit où cet astre est plein' }, nature: { label: 'nature à défaut', hint: 'Quand la région ne dit pas la sienne' },
        maison: { label: 'arbitrage maison' }, source: { label: 'source' },
      }).optional(),
      testMods: z.array(testMod).optional(),
      source: sourceRefSchema,
    }), PROSE), {
      id: { label: 'identifiant' },
      label: { label: 'libellé' },
      ordre: { label: 'ordre' },
      gatedByRule: { label: 'règle optionnelle requise', hint: 'Présente : le palier ne joue que si cette règle optionnelle est active' },
      effectsMin: { label: 'nombre minimal d’effets' },
      effectsMax: { label: 'nombre maximal d’effets' },
      corruption: { label: 'corruption' },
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
      /** VDM 89 l.29. */
      niMods: z.array(castingNumberModSchema).optional(),
      /** EDOC 101 l.13 */
      chiffres: chiffresDuTestSchema.optional(),
      saturation: saturationEffect.optional(),
      /** LDB 19 l.25-31. */
      influenceMalveillante: z.boolean().optional(),

      /** Le phénomène qu'il devient : les nuits où `astre` est plein, et pour toujours après `ans` années de calendrier. VDM 87 l.57, l.75 */
      devient: ref('phenomeneArcanique', {
        astre: nommerNoeud(ref('astre'), { nom: 'Astre' }), ans: nommerNoeud(z.number().int().min(1), { nom: 'Années' }), maison: nommerNoeud(maisonSchema, { nom: 'Arbitrage maison' }), source: nommerNoeud(sourceRefSchema, { nom: 'Source' }),
      }).optional(),

      critOnTens: z.boolean().optional(),

      /** Les Sorts et les Rituels lancés près de lui appellent deux fois plus de créatures de ce Trait. VDM 87 l.63, l.69 */
      doubleLesInvocationsDe: ref('trait').optional(),

      /** Seuls se lancent les Sorts des Vents que porte son occurrence. TOS 27 l.44 */
      seulsSesVents: z.literal(true).optional(),

      cancelsTraitId: ref('trait').optional(),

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

      /** Les DR que le lieu verse à la Surincantation de chaque Sort lancé, sur un axe au hasard. VDM 85 l.103 */
      overcastPerSpell: nommerChamps(z.strictObject({ dice: diceSpecSchema, maison: maisonSchema.optional(), source: sourceRefSchema }), {
        dice: { label: 'dés' },
        maison: { label: 'arbitrage maison' },
        source: { label: 'source' },
      }).optional(),

      /** HEPG 44 l.195 */
      acces: conditionSurLaVue('Accès au phénomène').optional(),
      /** HEPG 44 l.195 */
      offres: offresDuCatalogueSchema.optional(),
      /** VDM 92 l.17 */
      passive: passifsDe().optional(),
      /** VDM 92 l.17 */
      effects: z.array(triggeredEffectSchema).refine((l) => l.every((e) => e.trigger === 'onHorloge'), { message: 'Un phénomène n’agit qu’à l’horloge.' }).optional(),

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
      devient: { label: 'devient', hint: 'Les nuits où l’astre est plein, et pour toujours au bout du nombre d’années' },
      critOnTens: { label: 'critiques sur les dizaines' },
      doubleLesInvocationsDe: { label: 'invocations doublées', hint: 'Le Trait des créatures que ses Sorts et ses Rituels appellent deux fois plus nombreuses' },
      seulsSesVents: { label: 'aucun Sort d’un autre Vent' },
      cancelsTraitId: { label: 'Trait annulé' },
      stonePropertySlots: { label: 'emplacements de propriétés de pierre' },
      fluxTableId: { label: 'table de flux' },
      controlFlux: { label: 'contrôle du flux' },
      overcastPerSpell: { label: 'surincantation par sort' },
      acces: { label: 'accès', hint: 'Ses modificateurs de Test ne jouent que pour qui la remplit' },
      offres: { label: 'Offres', hint: 'Ce qu’un héros peut y entreprendre hors combat' },
      passive: { label: 'effets passifs', hint: 'Ce que subit chaque héros tant qu’il se tient au lieu' },
      effects: { label: 'effets déclenchés', hint: 'Ce que l’horloge fait à chaque héros qui se tient au lieu' },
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
