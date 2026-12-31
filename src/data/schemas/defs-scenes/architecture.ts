/** L’architecture d’une scène : étages, façades, toits et corps de bâtiment. */
import { nommerChamps } from '../grammaire/meta';
import { tableTotale } from '../../../lib/tableTotale';
import { z } from 'zod';
import { rectDeCasesSchema } from '../grammaire/valeurs/plan';
import { enumNomme } from '../grammaire/valeurs/enums';
import { wallSideSchema } from '../grammaire/arete';
import { idDe, type PorteeLocale, ref, refs } from '../grammaire/ref';
import { penteDeToitSchema, typeDeBatimentSchema } from '../grammaire/bati';
import { listeCle } from '../grammaire/collection-cle';
import { PARTS_RELIEF } from '../materials.types';

/** Les pièces que désignent les étages et façades des bâtiments de la scène. */
export const PIECES_DE_LA_SCENE = { collection: 'effectZones', catalogue: 'zones intérieures de la scène', retient: [{ champ: 'presentation', vaut: 'interior' }] } as const satisfies PorteeLocale;

// ── Architecture ────────────────────────────────────────────────────────────────────────────────

/** `ArchitectureEdgeRef` — arête porteuse d'une façade/d'un ornement. */
export const architectureEdgeRefSchema = nommerChamps(z.strictObject({ x: z.number(), y: z.number(), side: wallSideSchema, z: z.number().optional() }), { x: { label: "abscisse" }, y: { label: "ordonnée" }, side: { label: "côté"  }, z: { label: "étage" } });
/** `ArchitecturePart` — empreinte nommée d'un étage. */
export const architecturePartSchema = nommerChamps(z.strictObject({ id: z.string(), foot: rectDeCasesSchema }), { id: { label: "identifiant" , texte: { regime: "technique"} }, foot: { label: "emprise" } });
/** `ArchitectureStorey` — un étage : ses parts et les zones-pièces qu'il couvre. */
export const architectureStoreySchema = nommerChamps(z.strictObject({
  id: z.string(),
  z: z.number(),
  parts: listeCle(architecturePartSchema, 'id'),
  roomZoneIds: refs(PIECES_DE_LA_SCENE),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, z: { label: "étage" }, parts: { label: "parties" }, roomZoneIds: { label: "pièces" , texte: { regime: "technique"} } });
/** Nature d'un ornement de façade — les trois `KINDS_DE_DECOR` (`noyau/monde/facades`) portent le libellé
 *  du prop que le catalogue de façades leur pose par défaut (`data/props.json`). */
export const facadeFeatureKindSchema = enumNomme({
  gable: 'Pignon',
  'stone-entry': 'Entrée de pierre',
  sign: 'Enseigne',
  'window-band': 'Bande de fenêtres',
  belfry: 'Clocheton',
  faitage: 'Épi de faîtage',
});
/** `FacadeFeature` — ornement posé sur une arête de façade. */
export const facadeFeatureSchema = nommerChamps(z.strictObject({
  id: z.string(),
  kind: facadeFeatureKindSchema,
  edge: architectureEdgeRefSchema,
  offset: z.number().optional(),
  width: z.number().optional(),
  appearance: z.union([idDe('structureAppearance', undefined, { nue: true }), idDe('prop', undefined, { nue: true })], {
    error: (iss) => `apparence « ${String(iss.input)} » inconnue : ni apparence de structure (structureAppearance.json), ni décor (props.json).`,
  }).optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, kind: { label: "type"  }, edge: { label: "arête" }, offset: { label: "décalage" }, width: { label: "largeur" }, appearance: { label: "apparence" , texte: { regime: "technique"} } });
/** `FacadeSection` — pan de façade d'un étage. */
export const facadeSectionSchema = nommerChamps(z.strictObject({
  id: z.string(),
  z: z.number(),
  edges: z.array(architectureEdgeRefSchema),
  appearance: z.union([idDe('facade', undefined, { nue: true }), idDe('structureAppearance', undefined, { nue: true })], {
    error: (iss) => `apparence « ${String(iss.input)} » inconnue : ni façade composée, ni apparence de structure (structureAppearance.json).`,
  }),
  roomZoneIds: refs(PIECES_DE_LA_SCENE).optional(),
  features: listeCle(facadeFeatureSchema, 'id').optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, z: { label: "étage" }, edges: { label: "arêtes" }, appearance: { label: "apparence" , texte: { regime: "technique"} }, roomZoneIds: { label: "pièces" , texte: { regime: "technique"} }, features: { label: "détails" } });
/** Profil de toiture d'une masse/d'une intention de toiture. */
export const roofProfileSchema = enumNomme({
  hip: 'Croupe (hip) — 4 pans',
  gable: 'Pignon (gable) — 2 pans + faîte',
  shed: 'Appentis (shed) — 1 pan',
  flat: 'Terrasse (flat) — plat',
});
/** Côté d'égout bas (OBLIGATOIRE pour `shed`, ignoré sinon) : un côté de l'emprise, ou `cour`, l'égout qui fait le
 *  tour des cours que l'emprise enclôt (appentis de cloître : faîte au bord extérieur, noues aux angles). */
export const eaveSideSchema = z.enum(['N', 'E', 'S', 'O', 'cour']);
/**
 * Matière de COUVERTURE d'une masse : `ref('material')` sur la sous-liste `roof` de `materials.json` (une
 * matière de décor ou de relief posée sur un toit n'entre pas). La FORME DE SORTIE est DÉCLARÉE `{ id: string }`
 * et non inférée (même patron que `RefASpecialisation`, `grammaire/ref.ts`) : `BuildingMass`/`RoofDefaults`
 * sont des `z.infer` LUS par l'éditeur et par la dérivation, où la matière se pose depuis une valeur de
 * `<select>` et un littéral d'authoring. Que la matière COUVRE vraiment un pan (champ `couverture`) reste un
 * sous-filtre de SCÈNE, dit par `noyau/validateScene.ts` : le domaine `roof` porte aussi le « plan » vu du
 * dessus.
 */
const couvertureSchema: z.ZodType<{ id: string }, { id: string }> = ref('material', undefined, 'roof');
/** Matière de RELIEF — `ref('material')` sur la sous-liste `relief` de `materials.json` (une couverture de
 *  toit ou une matière de décor posée sur une falaise n'entre pas), sortie élargie comme `couvertureSchema`. */
const matiereReliefSchema: z.ZodType<{ id: string }, { id: string }> = ref('material', undefined, 'relief');
/**
 * MATIÈRES DE RELIEF de la scène, UNE par PARTIE émise (#1691) : falaise, rampe, dalle de tablier,
 * pilier. Les clés sont EXACTEMENT le vocabulaire `PARTS_RELIEF` de la couche donnée — celui que
 * `noyau/monde/volume/floors.ts` pose en `MaterialRef.part`, jamais une traduction.
 *
 * Le champ est EXIGÉ sur la scène : le builder n'a AUCUN choix de matière à faire, donc aucun
 * repli à offrir — une scène qui n'en porte pas est refusée AU PARSE, nommément, plutôt que rendue
 * avec une valeur devinée. La face d'un terrain à BLOC PLEIN, elle, tient sa matière du TERRAIN
 * (`terrains.json › matiere`) : ce record ne couvre que le relief du sol lui-même.
 */
export const reliefDefaultsSchema = nommerChamps(z.strictObject(
  tableTotale(PARTS_RELIEF, () => matiereReliefSchema),
), { cliff: { label: 'falaise', texte: { regime: 'technique', usage: 'id de matière du relief' } }, ramp: { label: 'rampe', texte: { regime: 'technique', usage: 'id de matière du relief' } }, deck: { label: 'tablier', texte: { regime: 'technique', usage: 'id de matière du relief' } }, pilier: { label: 'pilier', texte: { regime: 'technique', usage: 'id de matière du relief' } } });
/** `Scene.reliefDefaults` — la matière de chaque PARTIE de relief (#1691), clés = `PARTS_RELIEF`. */
export type ReliefDefaults = z.infer<typeof reliefDefaultsSchema>;
/**
 * TOITURE PAR DÉFAUT de la scène (#1715) — les trois valeurs que la dérivation des masses LIT quand
 * ni le corps ni le TYPE de bâtiment ne les surchargent (`toitureEffective`, `noyau/sceneEdit/toitures.ts`).
 *
 * Le champ est EXIGÉ sur la scène : la dérivation n'a AUCUN choix de toiture à faire, donc aucun
 * repli à offrir — une scène qui n'en porte pas est refusée AU PARSE, nommément. Pas de `profilDuToit`
 * ici : un profil non posé se choisit par PORTÉE (`ROOF_GABLE_SPAN_MAX_M`), c'est le socle qui le
 * résout ; un `profilDuToit` de scène serait soit mort, soit une seconde vérité face à la portée.
 */
export const sceneRoofDefaultsSchema = nommerChamps(z.strictObject({
  /** Matière de COUVERTURE de dernier recours — même porte que `BuildingMass.material`. Le TYPE de
   *  bâtiment du corps (`buildings.json › roofMaterial`) et le corps lui-même passent avant. */
  material: couvertureSchema,
  /** Pente de RÉFÉRENCE en DEGRÉS : la plus RAIDE que la dérivation pose. `fittedPitchDeg`
   *  (`noyau/sceneEdit/toitures.ts`) la rabat jusqu'à ce que le comble tienne dans `riseMaxStoreys`. Bornée à
   *  `PENTE_TOIT_DEG` — la MÊME plage que celle dont `validateScene.ts` signale la sortie sur une
   *  masse matérialisée : une toiture plate ou verticale n'est pas une toiture. */
  pitchDeg: penteDeToitSchema,
  /** BORNE de comble en hauteurs d'ÉTAGE (`METRES_PER_LEVEL`) — c'est elle qui fait s'adapter la
   *  pente à la portée (#947). */
  riseMaxStoreys: z.number().int().min(1),
}), { material: { label: "matériau" , texte: { regime: "technique"} }, pitchDeg: { label: "pente en degrés" }, riseMaxStoreys: { label: "élévation maximale" } });
/** `Scene.roofDefaults` — matière, pente de référence et borne de comble de la scène (#1715). */
export type SceneRoofDefaults = z.infer<typeof sceneRoofDefaultsSchema>;
/** MASSE de bâtiment (#823, remplace `RoofSection` authoré à la main) : l'INTENTION, jamais la
 *  géométrie du toit — `noyau/monde/volume/toits.ts` DÉRIVE pans/faîte/noues/croupes par une formule
 *  UNIQUE (`hauteur(case) = hauteurÉgout + distance(case, bord de la masse) × métresParCase ×
 *  tan(pente)`), et `roomZoneIds` par intersection avec `Scene.effectZones` (plus de redistribution
 *  manuelle). `z` = étage du PLANCHER SOMMET couvert par le toit (le dessous immédiat de la masse) ;
 *  c'est la COUCHE sur laquelle se lit la cote du plancher, jamais l'altitude elle-même : l'égout vaut
 *  la cote la plus HAUTE que `heightAt` porte sous l'emprise à cet étage + `WALL_H_M` — le toit
 *  s'assoit sur le sommet des murs, qui s'assoient sur le relief de LEUR case (cf. `resolveMass`,
 *  `buildWalls`). `niveaux` = nombre de niveaux couverts DEPUIS `z`
 *  en descendant : il désigne la PLAGE d'étages que la masse coiffe (`roomZoneIds`, couverture,
 *  chevauchement), jamais une hauteur. `footprint` doit être CONTIGU (4-connexe) et
 *  coïncider EXACTEMENT avec le plancher intérieur réel à l'étage `z` — fail-fast dans `buildScene`
 *  sinon (`validateBuildingMasses`, `noyau/validationDuDessin.ts`), pas une redevance silencieuse.
 *
 *  Note #829 : `ArchitectureBody.masses` déclarées ici sont des SURCHARGES, plus la règle. Par défaut,
 *  `buildScene` DÉRIVE les masses manquantes depuis le plancher réel (`deriveArchitectureMasses`,
 *  `noyau/sceneEdit/toitures.ts`) — éditer un mur/une pièce fait suivre la toiture sans redéclaration. Une masse
 *  authorée ici CORRIGE la dérivation là où elle se trompe (passage couvert, appentis,
 *  cour à ne pas coiffer via `ArchitectureBody.roofExclusions`, encorbellement voulu). */
export const buildingMassSchema = nommerChamps(z.strictObject({
  id: z.string(),
  z: z.number(),
  footprint: z.array(rectDeCasesSchema),
  niveaux: z.number(),
  profilDuToit: roofProfileSchema,
  /** Pente en DEGRÉS (jamais des mètres par case — c'est cette unité qui a écrasé les toits d'un
   *  facteur deux, #825). */
  pitchDeg: z.number(),
  material: couvertureSchema,
  /** Axe de faîtage (gable/hip) — optionnel, défaut = le long axe de la masse ; OBLIGATOIRE si la
   *  masse est carrée (ambigu, fail-fast plutôt que deviner). Sans effet sur `shed`/`flat`. */
  ridge: z.enum(['x', 'y']).optional(),
  /** Côté d'égout bas — OBLIGATOIRE pour `shed` (aucun défaut deviné), ignoré sinon. */
  eaveSide: eaveSideSchema.optional(),
  /** Masse POSÉE par la dérivation (`deriveArchitectureMasses`, `noyau/sceneEdit/toitures.ts`) et non par un
   *  auteur : re-calculable à volonté — toute re-dérivation jette ces masses et les refait depuis le
   *  plan et `ArchitectureBody.roofDefaults`. Une masse SANS ce drapeau est une SURCHARGE authorée,
   *  jamais écrasée. C'est ce qui rend la dérivation IDEMPOTENTE, donc rejouable dans l'éditeur
   *  (#841) : l'intention de toiture y produit un effet immédiat sur le rendu, qui ne lit QUE les
   *  masses matérialisées. */
  derived: z.literal(true).optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, z: { label: "étage" }, footprint: { label: "empreinte" }, niveaux: { label: "niveaux" }, profilDuToit: { label: "profil"  }, pitchDeg: { label: "pente en degrés" }, material: { label: "matériau" , texte: { regime: "technique"} }, ridge: { label: "faîtage"  }, eaveSide: { label: "côté de l’égout"  }, derived: { label: "dérivé" } });
/** Intention de toiture pour les masses DÉRIVÉES d'un corps (#829) — réglée dans l'outil Architecture
 *  de l'éditeur. SURCHARGE PARTIELLE de la toiture de la SCÈNE (`Scene.roofDefaults`, #1715) : chaque
 *  champ absent se résout par `toitureEffective` (`sceneEdit/toitures.ts`) — type de bâtiment du corps puis
 *  scène pour la matière, corps puis scène pour la borne de comble ; la pente de RÉFÉRENCE, elle,
 *  reste celle de la scène (un `pitchDeg` de corps POSE une pente qui ne s'adapte jamais, il ne
 *  surcharge pas la référence) ; un profil absent se choisit par PORTÉE.
 *  Cette intention s'applique telle quelle à CHAQUE corps : le plancher réel se décompose en
 *  composantes 4-connexes, et chacune reçoit UNE masse (`deriveArchitectureMasses`, `sceneEdit/toitures.ts`),
 *  faîtage le long de sa plus grande dimension. Le profil déclaré ici PRIME sur la lecture de portée
 *  (`ROOF_GABLE_SPAN_MAX_M`) qui, à défaut, choisit entre pignon et croupe. */
export const roofDefaultsSchema = nommerChamps(z.strictObject({
  /** Profil POSÉ par l'auteur : il PRIME sur la lecture de portée. ABSENT : la portée tranche entre
   *  pignon et croupe (`ROOF_GABLE_SPAN_MAX_M`, `sceneEdit/toitures.ts`) — la scène n'en porte aucun. */
  profilDuToit: roofProfileSchema.optional(),
  /** Pente en DEGRÉS POSÉE par l'auteur : elle ne s'adapte JAMAIS à la portée. ABSENTE : la
   *  dérivation calcule la pente de CHAQUE masse par `fittedPitchDeg` (`sceneEdit/toitures.ts`) — pente de
   *  référence rabattue jusqu'à ce que le comble tienne dans `riseMaxStoreys` (#947). Bornée à
   *  `PENTE_TOIT_DEG`, la même plage que la pente de référence de la scène. */
  pitchDeg: penteDeToitSchema.optional(),
  /** Matière de COUVERTURE des masses DÉRIVÉES — même porte que `BuildingMass.material`. SURCHARGE :
   *  absente = celle du TYPE de bâtiment du corps (`buildings.json › roofMaterial`) si le corps en
   *  porte un, sinon celle de la scène (`Scene.roofDefaults.material`). */
  material: couvertureSchema.optional(),
  /** Côté d'égout bas des masses dérivées — OBLIGATOIRE dès que `profilDuToit` vaut `shed` (le côté bas
   *  d'un appentis est une intention d'AUTEUR, aucun défaut deviné ; même contrat que
   *  `BuildingMass.eaveSide`, que la dérivation recopie depuis ici). Ignoré par les autres profils. */
  eaveSide: eaveSideSchema.optional(),
  /** BORNE de comble des masses dérivées, en hauteurs d'ÉTAGE (`METRES_PER_LEVEL`) : c'est elle qui
   *  fait s'adapter la PENTE à la portée (#947) — un corps profond porte un toit plus PLAT, sa
   *  couverture ne se découpe jamais. Absente = celle de la scène (`Scene.roofDefaults`). Sans effet
   *  dès que `pitchDeg` est posé : l'intention de l'auteur passe avant la borne. */
  riseMaxStoreys: sceneRoofDefaultsSchema.shape.riseMaxStoreys.optional(),
}), { profilDuToit: { label: "profil"  }, pitchDeg: { label: "pente en degrés" }, material: { label: "matériau" , texte: { regime: "technique"} }, eaveSide: { label: "côté de l’égout"  }, riseMaxStoreys: { label: "élévation maximale" } });
/** `ArchitectureBody` — corps architectural authoré (volumes, façades, toitures). */
export const architectureBodySchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().optional(),
  /** TYPE de bâtiment du corps (`buildings.json`) : il porte la couverture de référence du type et
   *  ses ornements d'identité (`buildingFeatures`). ABSENT =
   *  corps sans identité de bâtiment (un bourg, un hameau : plusieurs bâtiments sous UN corps) — la
   *  dérivation le coiffe, aucun ornement n'est émis. */
  style: typeDeBatimentSchema.optional(),
  storeys: listeCle(architectureStoreySchema, 'id'),
  facades: listeCle(facadeSectionSchema, 'id'),
  /** SURCHARGES (#829, cf. doc `buildingMassSchema`) — jamais l'obligation de couvrir tout le bâti à
   *  la main : la dérivation couvre le reste. */
  masses: listeCle(buildingMassSchema, 'id'),
  /** Intention des masses DÉRIVÉES (#829) — SURCHARGE de `Scene.roofDefaults`, champ par champ. */
  roofDefaults: roofDefaultsSchema.optional(),
  /** Cases à NE JAMAIS couvrir par la dérivation par défaut (cour intérieure à ciel ouvert…), par
   *  étage — surcharge NÉGATIVE (#829), symétrique des `masses` (surcharge positive). */
  roofExclusions: z.array(nommerChamps(z.strictObject({ z: z.number(), rect: rectDeCasesSchema }), { z: { label: "étage" }, rect: { label: "rectangle" } })).optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, style: { label: "style" , texte: { regime: "technique"} }, storeys: { label: "étages" }, facades: { label: "façades" }, masses: { label: "toitures" }, roofDefaults: { label: "toit par défaut" }, roofExclusions: { label: "exclusions de toit" } });
