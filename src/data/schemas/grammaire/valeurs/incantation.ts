import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import { structureDuDomaine } from '../interne/domaine';
import { idDe, refs } from '../ref';
import { marquerProduit } from '../interne/produits';
import { enumNomme } from './enums';
import { termeBonusDe } from './formules';
import { maisonSchema, sourceRefSchema } from './source';
import { deDeTirageSchema } from './des';

// ============================================================================
// COMBAT FEATURE (`src/engine/combatFeatures/types.ts`) — sac de flags CLOS conféré par un Talent/Trait.
// Promu ici (partagé avec `talents.ts`) : SOURCE UNIQUE pour tout schéma qui porte `combat`/`variants[].combat`, dont `CombatFeature`
// (`src/engine/combatFeatures/types.ts`) est la sortie.
// ============================================================================

export const castingKindSchema = enumNomme({ mineure: 'Magie mineure', arcane: 'Magie des Arcanes', invocation: 'Invocation', beni: 'Béni', chaos: 'Magie du Chaos', runique: 'Rune' });

/** Les dés qu'une capacité « lancez deux fois, gardez l'un » double (`deuxJets`). MSRC 17 l.307 ; CRB 021 l.141 ;
 *  LDB 41 l.170 ; AA 13 l.57 ; CRB 021 l.17 */
export const genreDeDeuxJetsSchema = enumNomme({
  mutation: 'Mutation', initiative: 'Initiative', critique: 'Blessure critique', imparfaiteMineure: 'Imparfaite Mineure', imparfaiteMajeure: 'Imparfaite Majeure',
});

/** Un nombre fixe, ou le Bonus d'une Caractéristique du porteur. */
const nombreOuBonus = z.lazy(() => z.union([nommerNoeud(z.number().int().min(0), { label: 'nombre' }), termeBonusDe]));

/** Ce que le dernier Domaine tenu exige avant un Domaine de plus. LDB 46 l.177 ; CRB 070 l.159 ; HEPG 35 l.23 */
export const seuilsDesDomainesSchema = nommerChamps(z.strictObject({ sorts: z.number().int().min(1), augmentations: z.number().int().min(1).optional() }), {
  sorts: { label: 'Sorts connus du Domaine précédent' }, augmentations: { label: 'Augmentations de sa Focalisation' },
});

/** Ce que coûtent les Sorts qu'un Talent de lanceur ouvre : `offerts` sans PX par instance du Talent, puis `cout`, plus `pas`
 *  à chaque tranche de `tranche` Sorts connus, au plus `plafond` tranches. `domaines` : les seuls Domaines où le Talent
 *  choisit ses Sorts, comptés entre eux ; `unePrise` : chaque Sort payé est une prise de plus ; `corruption` : les Points
 *  que vaut chaque Sort obtenu ; `domaineSombreSeul` : un Domaine sombre s'apprend sans autre Domaine ; `domaineSuivant` :
 *  ce qu'un nouveau Domaine exige du précédent.
 *  LDB 10 l.625, l.681-687, l.705-709, l.715 ; LDB 46 l.177 ; CRB 021 l.31-35, l.115-121, l.346, l.466, l.744 ; CRB 070 l.159 */
export const apprentissageDesSortsSchema = z.lazy(() => structureDuDomaine(nommerChamps(z.strictObject({
  offerts: nombreOuBonus,
  cout: z.number().int().min(0),
  pas: z.number().int().min(0),
  tranche: nombreOuBonus,
  plafond: z.number().int().min(1).optional(),
  domaines: refs('domain', { min: 1 }).optional(),
  unePrise: z.literal(true).optional(),
  corruption: z.number().int().min(1).optional(),
  domaineSombreSeul: z.literal(true).optional(),
  domaineSuivant: seuilsDesDomainesSchema.optional(),
}), {
  offerts: { label: 'Sorts offerts', hint: 'Par instance du Talent' },
  cout: { label: 'PX de la première tranche' },
  pas: { label: 'PX en plus par tranche' },
  tranche: { label: 'Sorts connus par tranche' },
  plafond: { label: 'Tranches au plus', hint: 'Absent : sans limite' },
  domaines: { label: 'Domaines ouverts', hint: 'Absent : celui de la spécialisation' },
  unePrise: { label: 'Un Sort payé est une prise' },
  corruption: { label: 'Corruption par Sort' },
  domaineSombreSeul: { label: 'Domaine sombre sans autre Domaine' },
  domaineSuivant: { label: 'Pour un Domaine de plus' },
}), { raison: 'le barème d’apprentissage des Sorts d’un Talent : seules les capacités de combat le composent', ticket: 7376 }));

/** Le lancement qu'un Talent ouvre en Action gratuite, contre le Momentum : le NI le plus haut qu'il admet. CRB 021 l.728 */
export const incantationLibreSchema = structureDuDomaine(nommerChamps(z.strictObject({ niMax: z.number().int().min(0) }), { niMax: { label: 'NI le plus haut' } }),
  { raison: 'le lancement en Action gratuite d’un Talent : seules les capacités de combat le composent', ticket: 7376 });

/**
 * `CastingNumberMod` (`src/engine/castingNumber.ts`) — modificateur de NIVEAU D'INCANTATION porté
 * par un objet, un lieu, un support de lecture ou une Activité. Partagé par tous les datasets qui
 * en portent (`arcane-phenomena.json`, `regles.json`, `trappings.json`).
 */
export const castingNumberModDe = <D extends z.ZodType<string, string>>(domaine: D) => marquerProduit(nommerChamps(z
  .strictObject({
    multiply: z.number().optional(),
    divide: z.number().optional(),
    round: z.enum(['inferieur', 'superieur']).optional(),
    delta: z.number().optional(),
    min: z.number().optional(),
    scope: marquerProduit(nommerChamps(z
      .strictObject({
        domains: z.array(domaine).min(1).optional(),
        domainsExcept: refs('domain', { min: 1 }).optional(),
        chaosMagic: z.boolean().optional(),
        commun: z.literal(true).optional(),
        spellIds: refs('spell', { min: 1 }).optional(),
        kinds: z.array(z.enum(['sort', 'rituel'])).min(1).optional(),
      }), { domains: { label: "domaines", texte: { regime: "technique" } }, domainsExcept: { label: "domaines exclus", texte: { regime: "technique" } }, chaosMagic: { label: "magie du Chaos" }, commun: { label: "Sorts d’Arcane communs" }, spellIds: { label: "sorts", texte: { regime: "technique" } }, kinds: { label: "types" } }), 'castingNumberModDe', 'portee', { domains: domaine })
      .optional(),
    /** Valeur maison ÉDITABLE portant sa justification, quand le RAW laisse un point ouvert
     *  (sens d'arrondi non imprimé…) — AGENTS.md règle 7. */
    maison: maisonSchema.optional(),
    source: sourceRefSchema,
    /** Passage RAW VERBATIM qui porte le modificateur, quand son porteur n'adresse pas déjà le sien (règle stricte 5), absent quand l'entrée qui le porte l'a déjà. */
    desc: z.string().optional(),
  })
  .refine((m) => m.divide == null || m.round != null, {
    message: 'castingNumberMod : une division de NI doit déclarer son sens d’arrondi (`round`)',
  })
  .refine((m) => m.multiply != null || m.divide != null || m.delta != null, {
    message: 'castingNumberMod : un modificateur sans `multiply`/`divide`/`delta` ne modifie rien',
  }), { multiply: { label: "multiplier" }, divide: { label: "diviser" }, round: { label: "arrondi" }, delta: { label: "variation" }, min: { label: "minimum" }, scope: { label: "portée" }, maison: { label: "arbitrage maison" }, source: { label: "source" }, desc: { label: "texte", texte: { regime: "technique", usage: "passage du livre qui porte le modificateur" } } }), 'castingNumberModDe', 'modificateur', { domains: domaine });
/** Le modificateur de NI d'une entrée, ses Domaines nommés au catalogue. */
export const castingNumberModSchema = castingNumberModDe(idDe('domain'));

/** Quantité fixe ou tirage de dés (`CountSpec`) : un entier de 1, ou un dé de tirage NdM. LDB 08 l.238, l.965, l.1667 #4056 */
export const countSpecSchema = z.union([
  nommerChamps(z.strictObject({ fixed: z.number().int().min(1) }), { fixed: { label: "fixé" } }),
  nommerChamps(z.strictObject({ roll: deDeTirageSchema }), { roll: { label: "jet" } }),
]);
/** Quantité d'une dotation : nombre fixe ou jet de dés. */
export type CountSpec = z.infer<typeof countSpecSchema>;
