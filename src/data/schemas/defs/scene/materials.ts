/**
 * Schéma de `materials.json` — LE dataset des matières du monde (#1686 lot 2), consommé comme
 * `MaterialEntry[]` (`src/data/schemas/materials.types.ts`), en cinq domaines : les matières de décor
 * volumique, celles de toiture (les couvertures et le « plan » vu du dessus, marqué `vueDeDessus`),
 * celles de relief, les palettes de teintes d’objet du domaine `objet` et les couleurs nommées du nuancier
 * (`couleur`).
 *
 * Le champ de charge `domain` porte l'identité : ses valeurs sont celles de `DOMAINES_MATIERE`
 * (`src/data/schemas/materials.types.ts`), tenues sous `satisfies` contre les domaines de `MaterialRef` plus
 * `objet` et `couleur`, qui vivent hors du pivot de rendu du sol.
 *
 * UNE SEULE FORME D'ENTRÉE, la disjonction portée par la charge par domaine, que `document()` borne
 * au parse (`refusDeCharge`, `grammaire/collection-cle.ts`) : toutes les clés de charge sont déclarées
 * `.optional()`, et la charge (1) EXIGE par domaine ses clés requises, (2) REFUSE toute clé d'un AUTRE
 * domaine, nommément. Une union de
 * cinq `strictObject` dirait la même chose au parse, mais elle n'a ni `.shape` ni enveloppe :
 * `document()` ne saurait y poser ni sa provenance, ni son `type`, ni ses métas d'édition.
 *
 * CHARGE COMMUNE = ∅ : aucune clé n'est partagée par les cinq domaines — `couleur` l'est par `prop` et
 * `couleur`, et par eux seuls. `N`/`E`/`S`/`O` (pentes de toit),
 * `face` (relief) et `palette` (teinte d’objet) portent des charges distinctes.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couleurHexSchema, surchargePaletteSchema } from '../../grammaire/valeurs/apparence';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { tuileDeMotifSchema } from '../../grammaire/valeurs/plages';
import { type MaterialDomain } from '../../materials.types';
import { estObjet } from '../../../../lib/objet.mjs';
import { kitDeToitSchema } from './structureAppearance';
import { pluriel } from '../../../../i18n';

export const file = 'materials.json';
export const famille = 'entite';

/**
 * Libellés FR des DOMAINES — les valeurs du champ discriminant, nommées à UN endroit : cette table EST
 * l'univers du champ (`enumNomme`, plus bas), le Codex en titre ses groupes et le `select` de l'atelier
 * en fait ses options.
 */
const LIBELLES_DE_DOMAINE = {
  prop: 'Décor',
  roof: 'Toiture',
  relief: 'Relief',
  objet: 'Objet',
  couleur: 'Couleur',
} as const satisfies Record<MaterialDomain, string>;

/**
 * Clés de CHARGE par domaine (`espace.chargeParDiscriminant`) — la déclaration dont `document()` tire ses DEUX verdicts
 * au parse (requis manquant, clé étrangère : `refusDeCharge`, `grammaire/collection-cle.ts`) et le type de chaque
 * domaine : une entrée de matière ne porte et n'édite que les champs de SON domaine.
 */
const chargeParDiscriminant = {
  objet: ['palette'],
  couleur: ['couleur'],
  prop: ['couleur', 'roughness', 'metalness', 'opacity'],
  roof: [
    'couverture', 'vueDeDessus', 'N', 'E', 'S', 'O', 'line',
    'eaveOverhangM', 'soffite', 'fasciaDropM', 'fasciaThickM', 'fascia', 'ridgeCap', 'kit', 'motif',
  ],
  relief: ['built', 'face', 'foot', 'slopeTop', 'shadeDark'],
} as const satisfies Record<MaterialDomain, readonly string[]>;

/** Clés EXIGÉES d'un domaine qui n'exige pas toute sa charge (`espace.requisesParDiscriminant`) ; le reste de sa charge
 *  y est optionnel. */
const requisesParDiscriminant = {
  prop: ['couleur', 'roughness', 'metalness'],
  roof: [],
  relief: ['face'],
} as const satisfies { readonly [D in MaterialDomain]?: readonly (typeof chargeParDiscriminant)[D][number][] };

const doc = document(
  'materials',
  famille,
  {
    domain: enumNomme(LIBELLES_DE_DOMAINE),
    palette: surchargePaletteSchema.optional(),
    // ── domaine `prop`
    couleur: couleurHexSchema.optional(),
    roughness: z.number().min(0).max(1).optional(),
    metalness: z.number().min(0).max(1).optional(),
    opacity: z.number().gt(0).lt(1).optional(),
    // ── domaine `roof`
    couverture: z.literal(true).optional(),
    vueDeDessus: z.literal(true).optional(),
    N: z.string().optional(),
    E: z.string().optional(),
    S: z.string().optional(),
    O: z.string().optional(),
    line: z.string().optional(),
    eaveOverhangM: z.number().optional(),
    soffite: z.string().optional(),
    fasciaDropM: z.number().optional(),
    fasciaThickM: z.number().optional(),
    fascia: z.string().optional(),
    ridgeCap: z.string().optional(),
    kit: kitDeToitSchema.optional(),
    motif: tuileDeMotifSchema.optional(),
    // ── domaine `relief`
    built: z.boolean().optional(),
    face: z.string().optional(),
    foot: z.string().optional(),
    slopeTop: z.string().optional(),
    shadeDark: z.number().optional(),
  },
  {
    domain: {
      label: 'Domaine',
      hint: 'Ce que la matière peint : décor volumique, toiture, relief, objet — les clés admises en dépendent',
    },
    palette: { label: 'Palette' },
    couleur: { label: 'Couleur', hint: 'Teinte hexadécimale `#rrggbb` du matériau' },
    roughness: { label: 'Rugosité', hint: 'Réponse mate/brillante à la lumière' },
    metalness: { label: 'Métallicité', hint: 'Part de réponse métallique à la lumière' },
    opacity: { label: 'Opacité', hint: 'Part de ce qui est derrière que cache chaque face de la matière, entre 0 et 1 — absente, la matière est opaque' },
    couverture: {
      label: 'Couvre un pan',
      hint: 'Matériau POSABLE sur une masse de toit — absent : entrée de rendu qui ne couvre rien (vue de dessus)',
    },
    vueDeDessus: {
      label: 'Plan vu du dessus',
      hint: 'Entrée de rendu du PLAN vu du dessus (vue carrée) — elle ne couvre aucun pan ; le dataset en porte exactement une',
    },
    N: { label: 'Couleur face nord' },
    E: { label: 'Couleur face est' },
    S: { label: 'Couleur face sud' },
    O: { label: 'Couleur face ouest' },
    line: { label: 'Couleur de liseré de structure', hint: 'Liseré de structure : faîte, arêtiers et égouts' },
    eaveOverhangM: {
      label: 'Débord d’avant-toit',
      hint: 'Débord horizontal du soffite au-delà de l’égout, en mètres ; sa chute suit la pente du pan — absent, aucun débord',
    },
    soffite: { label: 'Couleur de soffite', hint: 'Sous-face de l’avant-toit' },
    fasciaDropM: { label: 'Hauteur de planche de rive', hint: 'En mètres' },
    fasciaThickM: { label: 'Épaisseur de planche de rive', hint: 'En mètres' },
    fascia: { label: 'Couleur de planche de rive' },
    ridgeCap: { label: 'Couleur de faîtière' },
    kit: {
      label: 'Famille du kit de toit',
      hint: 'Les pièces 3D (faîtière) que l’immersion pose sur les faîtes d’une nappe de cette couverture',
    },
    motif: {
      label: 'Tuile de couverture',
      hint: 'La tuile vectorielle nue, carrée (cadre « 0 0 64 64 », raccord sans couture d’un bord à l’autre), que l’hôte 2D pose sur chaque pan de toit de cette couverture : deux mètres de pan vus de face, le faîtage en haut et l’égout en bas, teinte par les variables CSS --teinte, --clair et --sombre. Une couverture sans tuile se montre par la couleur de son pan.',
    },
    built: { label: 'Relief bâti', hint: 'Ouvrage maçonné (vs relief naturel type talus)' },
    face: { label: 'Couleur de face', hint: 'Teinte de la face principale du relief' },
    foot: { label: 'Couleur de pied', hint: 'Falaise : ombre de pied' },
    slopeTop: { label: 'Couleur de nez de pente', hint: 'Rampe : arête haute éclairée de la pente (le pied est dérivé par ombrage)' },
    shadeDark: { label: 'Assombrissement', hint: 'Facteur d’assombrissement de la face sombre' },
  },
  {
    codex: { keys: ['materials'] },
    edit: { dataset: 'materials' },
  },
  {
    espace: { discriminant: 'domain', chargeParDiscriminant, requisesParDiscriminant },
    // Une matière de toiture COUVRE un pan, ou elle EST le plan vu du dessus (#1691) — jamais les deux : le plan n'a ni
    // pente ni égout, la couverture n'est pas une convention de plan.
    affinerEntree: (entree) =>
      entree.refine((e): e is { couverture?: undefined } | { vueDeDessus?: undefined } => e.couverture === undefined || e.vueDeDessus === undefined, {
        path: ['vueDeDessus'],
        error: (iss) => `materials : « ${String(estObjet(iss.input) ? iss.input.id : iss.input)} » ne peut pas être à la fois une couverture de pan et le plan vu du dessus.`,
      }),
    // Le PLAN vu du dessus est une entrée NOMMÉE par sa donnée, pas par un id littéral : son marqueur est celui que
    // la migration #1691 pose et relit (`scripts/migrations/2026-09-07-1691-relief-en-donnee.mjs`), et le dataset en
    // porte EXACTEMENT une.
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const plans = (v as { id: string; vueDeDessus?: true }[]).filter((e) => e.vueDeDessus);
        if (plans.length === 1) return;
        ctx.addIssue({
          code: 'custom',
          path: [],
          message:
            `materials.json : ${plans.length} entrée${pluriel(plans.length)} marquée${pluriel(plans.length)} « plan vu du dessus » ` +
            `(${plans.map((e) => e.id).join(', ') || 'aucune'}) — il en faut EXACTEMENT une.`,
        });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
