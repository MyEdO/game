/**
 * Schéma de `gods.json` — dérivé du contenu RÉEL (script d'inventaire) et de
 * `GodData` (`src/data/index.ts`). `blessings`/`miracles`/`chaosSpells` = ids de sort (`refs('spell')`).
 */
import { z } from 'zod';
import { listeCle } from '../../grammaire/collection-cle';
import { document } from '../../grammaire/document';
import { acteReconnuSchema, commandementSchema } from '../../grammaire/motivation';
import { effetDeclencheHorsSourcesSchema } from '../../grammaire/mecanique/usages';
import { ref, refs } from '../../grammaire/ref';
import { prieresAuChoixSchema, verrousDePecheSchema } from '../../grammaire/sort';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { couleurHexSchema } from '../../grammaire/valeurs/apparence';
import { emblemeSchema } from '../../grammaire/valeurs/objets';

export const file = 'gods.json';
export const famille = 'entite';

/** Champs qu'une variante de `gods.json` republie, lus sur l'entrée effective du catalogue composé (`entreeDe`). CRB 060 l.41 ; CRB 074 */
export const VARIANT_RESOLVED_FIELDS = ['commandements', 'penitences', 'chaosSpells', 'effects', 'source'] as const;

const doc = document(
  'gods',
  famille,
  {
    /** Ids de `groups.json` accordés au fidèle de ce culte — poussés par un Talent ou un Trait qui porte
     *  `grantSpecGroups` et dont la spécialisation nomme ce dieu (`groupesDe`). Absent = aucun Groupe. */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    titre: z.string().optional(),
    /** LDB 26-35 ; MyEdO/game#7801 */
    couleur: couleurHexSchema.optional(),
    /** DSLF 005 l.3 ; DSLF 016 l.31, l.37. */
    aspectDe: ref('god').optional(),
    blessings: refs('spell'),
    miracles: refs('spell'),
    /** PDTC 35 l.5 */
    miraclesFacultatifs: refs('spell', { min: 1 }).optional(),
    prieresAuChoix: prieresAuChoixSchema.optional(),
    /** LDB 10. */
    chaosSpells: refs('spell').optional(),
    /** EDOC 102 l.5 */
    arcanesDuChaos: z.literal(true).optional(),
    sinLocks: verrousDePecheSchema.optional(),
    /** L'attribut que portent les Sorts lancés sous ce dieu (`dieuDuLancement`). CRB 074 l.11, l.39, l.69 */
    effects: z.array(effetDeclencheHorsSourcesSchema).optional(),
    /** LDB 40 l.61, l.67 : liste maison, sa raison au `maison` de l'entrée. */
    associatedSkills: refs('skill', { min: 1 }),
    /** LDB 40 l.25-31 */
    commandements: listeCle(commandementSchema, 'id').optional(),
    /** LDB 40 l.95 */
    penitences: listeCle(acteReconnuSchema, 'id').optional(),
    /** LDB 40 l.84, l.91 */
    serviteur: ref('creature').optional(),
    /** Le symbole sacré du culte (`emblemeDe`). LDB 26-35 */
    embleme: emblemeSchema.optional(),
  },
  {
    grantGroups: { label: 'Groupes accordés' },
    titre: { label: 'Épithète', hint: 'Sous-titre affiché sous le nom du dieu' },
    couleur: { label: 'Couleur de ses Prières', hint: 'Teinte `#rrggbb` du contour de ses Bénédictions, de ses Miracles et de ses Sorts, prise à la tenue ou au symbole de ses fidèles ; un aspect prend celle de son dieu' },
    aspectDe: { label: 'Aspect de', hint: 'Dieu dont ce culte est un aspect : l’aspect porte ses Miracles, le dieu ses Bénédictions' },
    blessings: { label: 'Bénédictions', inverseCodex: { detail: 'Bénédiction' } },
    miracles: { label: 'Miracles', inverseCodex: { detail: 'Miracle' } },
    miraclesFacultatifs: { label: 'Miracles facultatifs', hint: 'Miracles que la règle « Miracles facultatifs » ouvre aux fidèles', inverseCodex: { detail: 'Miracle facultatif' } },
    prieresAuChoix: { label: 'Bénédictions au choix', hint: 'Nombre de Bénédictions que le fidèle choisit parmi celles du culte à chaque Talent de Prière ; absent : Béni les donne toutes' },
    chaosSpells: { label: 'Sorts du Chaos accordés', inverseCodex: { detail: 'Sort du Chaos' } },
    arcanesDuChaos: { label: 'Magie du Chaos sans Domaine propre', hint: 'La Magie du Chaos sous ce nom n’ouvre que les Sorts d’Arcane et d’Arcanes du Chaos' },
    sinLocks: {
      label: 'Verrou de Péché',
      hint: 'Seuil de Points de Péché à partir duquel le dieu retire l’usage d’un Talent de Prière',
    },
    effects: { label: 'Attribut de ses Sorts', hint: 'Effets à la touche d’un Sort du Chaos de ce dieu' },
    associatedSkills: {
      label: 'Compétences associées',
      hint: 'Compétences que la Colère du dieu pénalise (liste maison : le livre laisse le choix au MJ)',
    },
    commandements: {
      label: 'Commandements reconnus',
      hint: 'Les actes du fidèle qui enfreignent un commandement, chacun puni une fois par jour ; les autres commandements se lisent au texte du dieu',
    },
    penitences: {
      label: 'Pénitences reconnues',
      hint: 'Les actes du fidèle qui valent pénitence, au rythme de la règle « Actes de foi » pour tout le culte ; les autres pénitences se lisent au texte du dieu',
    },
    serviteur: { label: 'Serviteur divin', hint: 'La créature du bestiaire dont le Serviteur que la Colère du dieu envoie prend l’apparence (choix maison)' },
    embleme: { label: 'Emblème', hint: 'Symbole sacré du culte, emblème de la garde-robe que portent ses fidèles' },
  },
  {
    codex: { keys: ['gods'] },
    edit: { dataset: 'gods' },
  },
  // Pools des sources `cultBlessings`/`cultMiracles`/`cultChaos` (`grammaire/sourcesDeSpecs.ts`).
  { espace: { marqueurs: ['blessings', 'miracles', 'chaosSpells', 'arcanesDuChaos', 'prieresAuChoix'] }, variantes: VARIANT_RESOLVED_FIELDS },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

export const cles = doc.cles;
