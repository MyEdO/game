// Cibles de GRAMMAIRE du rapport « consommateurs par champ » (#903) : les sous-schémas NOMMÉS, partagés
// entre documents ou internes à une entrée, qui n'ont pas de dataset propre. Les cibles de CATALOGUE ne
// s'écrivent pas ici : `ciblesDeCatalogue` (`schemaFieldConsumers.mjs`) les dérive de la jointure des
// chargements. Lecteurs : le générateur (`scripts/docs/build-field-consumers.mts`) et la mesure des
// champs de schéma (`schemaFieldConsumers.mjs`).
import { enfantsDe } from '../../../src/data/schemas/grammaire/descente'
import { nomDeNoeud } from '../../../src/data/schemas/grammaire/meta'
import { castingNumberModSchema, countSpecSchema } from '../../../src/data/schemas/grammaire/valeurs/incantation'
import { detailRecipeSchema } from '../../../src/data/schemas/grammaire/valeurs/variantes'
import { diceSpecSchema } from '../../../src/data/schemas/grammaire/valeurs/des'
import { entityAppearanceSchema } from '../../../src/data/schemas/grammaire/valeurs/apparence'
import { secondarySourceRefSchema, sourceRefSchema } from '../../../src/data/schemas/grammaire/valeurs/source'
import * as reference from '../../../src/data/schemas/grammaire/reference'
import { talentDEspece } from '../../../src/data/schemas/grammaire/avancement'
import * as conditions from '../../../src/data/schemas/grammaire/mecanique/conditions'
import { flowTestSchema } from '../../../src/data/schemas/grammaire/mecanique/tests'
import { shipCrewHitSchema, shipCritEntrySchema } from '../../../src/data/schemas/grammaire/mecanique/usages'
import { sequelleDeMonteSchema } from '../../../src/data/schemas/grammaire/tablesDeVoyage'
import { critEscalationSchema } from '../../../src/data/schemas/defs/combat/criticals'
import {
  propVolumeRecipeSchema, propPrimitiveSchema, propSeatSlotSchema, propPoint3Schema, propSize3Schema,
} from '../../../src/data/schemas/defs/scene/props'

const FOYER_DES_CONDITIONS = 'src/data/schemas/grammaire/mecanique/conditions.ts'
const formesMecaniquesNommees = new Map()
for (const schema of new Set(Object.values(conditions))) {
  const type = nomDeNoeud(schema)?.typeNomme
  if (!type) continue
  if (formesMecaniquesNommees.has(type)) throw new Error(`Deux formes mécaniques portent le type ${type}.`)
  formesMecaniquesNommees.set(type, { schema, type, home: FOYER_DES_CONDITIONS })
}

/** `type` + `home` = l'IDENTITÉ de la cible : `scanFieldReads` résout la déclaration de ce type DANS
 *  ce module et compare des SYMBOLES — un homonyme d'un autre module n'entre pas, et aucune
 *  annotation littérale n'est cherchée. Un `home` qui ne déclare pas le type est une ERREUR
 *  levée, jamais une table muette. */
export const CIBLES_DE_GRAMMAIRE = [
  { schema: reference.traitInstanceSchema, type: 'TraitInstance', home: 'src/engine/statEntry.ts' },
  { schema: sourceRefSchema, type: 'SourceRef', home: 'src/data/schemas/grammaire/valeurs/source.ts' },
  { schema: secondarySourceRefSchema, type: 'SecondaryRef', home: 'src/data/schemas/grammaire/valeurs/source.ts' },
  { schema: detailRecipeSchema, type: 'DetailRecipe', home: 'src/data/schemas/materials.types.ts' },
  { schema: diceSpecSchema, type: 'DiceSpec', home: 'src/engine/dice.ts' },
  { schema: reference.qualityRefSchema, type: 'QualityRef', home: 'src/data/schemas/grammaire/reference.ts' },
  { schema: castingNumberModSchema, type: 'CastingNumberMod', home: 'src/engine/castingNumber.ts' },
  { schema: countSpecSchema, type: 'CountSpec', home: 'src/data/schemas/grammaire/valeurs/incantation.ts' },
  { schema: reference.trappingRefSchema, type: 'TrappingRef', home: 'src/data/schemas/grammaire/reference.ts' },
  { schema: talentDEspece, type: 'AdvancementRef', home: 'src/data/schemas/catalogue/libelles.ts' },
  { schema: entityAppearanceSchema, type: 'EntityAppearance', home: 'src/engine/authoringAppearance.ts' },
  { schema: flowTestSchema, type: 'FlowTest', home: 'src/engine/flowCore.ts' },
  ...formesMecaniquesNommees.values(),
  { schema: sequelleDeMonteSchema, type: 'MountIncidentEffects', home: 'src/engine/travelTables.ts' },
  { schema: shipCrewHitSchema, type: 'ShipCrewHit', home: 'src/data/schemas/catalogue/shipCriticals.ts' },
  { schema: shipCritEntrySchema, type: 'ShipCritEntry', home: 'src/data/schemas/catalogue/shipCriticals.ts' },
  { schema: propVolumeRecipeSchema, type: 'PropVolumeRecipe', home: 'src/data/schemas/props.types.ts' },
  { schema: propPrimitiveSchema, type: 'PropPrimitive', home: 'src/data/schemas/props.types.ts' },
  { schema: propSeatSlotSchema, type: 'PropSeatSlot', home: 'src/data/schemas/props.types.ts' },
  { schema: propPoint3Schema, type: 'PropPoint3', home: 'src/data/schemas/props.types.ts' },
  { schema: propSize3Schema, type: 'PropSize3', home: 'src/data/schemas/props.types.ts' },
  { schema: critEscalationSchema, type: 'CritEscalation', home: 'src/data/schemas/catalogue/criticals.ts' },
]

/** Champs top-level d'un schéma zod (`.shape`), fusionnés à travers les branches d'une union
 *  (`z.union`/`z.discriminatedUnion` — un champ présent sur UNE SEULE branche compte pour le type
 *  entier). PÉRIMÈTRE : les clés top-level. ANGLE MORT : le rapport ne distingue pas « lu sur la
 *  branche A » de « lu sur la branche B ». */
export function fieldsOf(schema) {
  const enfants = enfantsDe(schema)
  const cles = enfants.flatMap((e) => (e.cle === undefined ? [] : [e.cle]))
  if (cles.length) return cles
  return [...new Set(enfants.filter((e) => e.segment.startsWith('|')).flatMap((e) => fieldsOf(e.noeud)))]
}
