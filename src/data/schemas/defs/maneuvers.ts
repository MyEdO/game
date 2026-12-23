import { nommerChamps } from '../grammaire/meta';
/** LDB 85. */
import { z } from 'zod';
import {
  attackKindSchema,
  charKeySchema,
  enumNomme,
  hitLocationSchema,
  sizeCategorySchema,
  stakeFormSchema,
  weaponDamageSpecSchema,
} from '../grammaire/valeurs';
import { ref } from '../grammaire/ref';
import { document } from '../grammaire/document';
import { mecaniqueDe, type triggeredEffectSchema } from '../grammaire/mecanique';
import { flowPorteUneOp, type Flow } from '../../../engine/flowCore';
import { estNomDOpDuWalkerDeCombat } from '../../../engine/faitsDOp';

export const file = 'maneuvers.json';
export const famille = 'entite';

/** Portée/Souffle en mètres (`ManeuverMeasure` en dérive, `src/data/index.ts`) = `bonus(ref) + valeur(ref) + plus`,
 *  l'ajout pris à `parTaille` pour un référent de cette Taille. LDB 85 l.170 ; CRB 115 l.118 ; CRB 115 l.328 */
const maneuverMeasure = nommerChamps(z.strictObject({
  bonusOf: charKeySchema.optional(),
  charOf: charKeySchema.optional(),
  plus: z.number().optional(),
  parTaille: z.partialRecord(sizeCategorySchema, z.number().positive()).optional(),
}), {
  bonusOf: { label: 'bonus de caractéristique' },
  charOf: { label: 'valeur de caractéristique' },
  plus: { label: 'ajout' },
  parTaille: { label: 'ajout par Taille', hint: 'Remplace l’ajout pour un référent de cette Taille' },
});

/** Champs qu'une variante de `maneuvers.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue
 *  composé (`entreeDe`, `collectionDuCatalogue`). CRB 115 ; #1816 */
export const VARIANT_RESOLVED_FIELDS = ['source', 'activation', 'coutEnAvantage', 'stat', 'defense', 'damage', 'range', 'blast', 'modeDAvantage', 'effects', 'stake', 'entraine', 'cibleVivante', 'subType', 'ciblage', 'engage', 'coutDeplacement', 'delaiHeures', 'localisationDuCritique', 'trajet', 'rayonDeLaCible'] as const;

const doc = document(
  'maneuvers',
  famille,
  {
    kind: attackKindSchema,
    activation: enumNomme({ action: 'Action', free: 'Gratuite (coût d’Avantage)', charge: 'À la Charge' }),
    coutEnAvantage: z.number(),
    modeDAvantage: enumNomme({ fixe: 'Coût fixe', variable: 'Au choix (+1 DR/Av)', tout: 'Tout l’Avantage' }).optional(),
    stat: enumNomme({ 'capacite-de-combat': 'CC (mêlée)', 'capacite-de-tir': 'CT (distance)' }).optional(),
    defense: enumNomme({ esquive: 'Esquive', parade: 'Parade', init: 'Initiative', resist: 'Résistance (cible)', auto: 'Meilleure (auto)' }).optional(),
    ciblage: enumNomme({ melee: 'Mêlée', distance: 'Distance', zone: 'Zone, tout camp', adversairesAutour: 'Tous les ennemis', toutAutour: 'Tout le monde alentour', soi: 'Sur soi' }),
    range: maneuverMeasure.optional(),
    blast: maneuverMeasure.nullable().optional(),
    /** LDB 85 l.213 ; CRB 115 l.328 */
    entraine: enumNomme({ proie: 'La proie plus petite', proieEngagee: 'La proie plus petite, Engagée' }).optional(),
    /** LDB 85 l.170 ; Middenheim 04 l.11 ; CRB 115 l.198 */
    cibleVivante: z.literal(true).optional(),
    /** CRB 115 l.374 */
    engage: z.literal(true).optional(),
    /** CRB 115 l.374 */
    coutDeplacement: z.literal(true).optional(),
    /** CRB 115 l.374 */
    delaiHeures: z.number().int().positive().optional(),
    /** CRB 115 l.118 */
    localisationDuCritique: hitLocationSchema.optional(),
    /** LDB 85 l.318 */
    rayonDeLaCible: z.literal(true).optional(),
    /** LDB 85 l.318 */
    trajet: z.literal(true).optional(),
    magic: z.boolean().optional(),
    /** LDB 85 l.329 */
    fumee: z.boolean().optional(),
    /** LDB 85 l.387 */
    ecartDeTailleMin: z.number().int().min(1).optional(),
    subType: ref('weaponGroup').optional(),
    damage: weaponDamageSpecSchema.optional(),
    effects: z.array<typeof triggeredEffectSchema>(mecaniqueDe({ opsDuWalkerDeCombat: 'admis' }).triggeredEffect),
    /** ENJEU de l'ENTRÉE (#1117) — ce que la manœuvre met en jeu, COLLÉ à ses `effects` (éditable au
     *  Codex). Rendu par `resolveStake` et PRIORITAIRE sur le gabarit de l’enjeu `combat-manoeuvre-defense`. */
    stake: z.string().optional(),
    stakeForm: stakeFormSchema.optional(),
    rendu: ref('rendu').nullable(),
  },
  {
    kind: { label: 'Type d’attaque', hint: 'Anime et illustre la manœuvre, fixe la Difficulté du jet d’attaquant et la file des attaques gratuites de l’IA' },
    activation: { label: 'Activation', hint: 'Action / gratuite / charge' },
    coutEnAvantage: { label: 'Coût en Avantage' },
    modeDAvantage: { label: 'Mode de coût', hint: 'Fixe / variable / tout l’Avantage' },
    stat: { label: 'Caractéristique de test' },
    defense: { label: 'Défense opposée' },
    ciblage: { label: 'Ciblage' },
    range: { label: 'Portée' },
    blast: { label: 'Zone d’effet' },
    entraine: { label: 'Entraîne', hint: 'La touche qui pose l’État Empêtré entraîne vers l’attaquant une proie de Taille inférieure, Engagée avec lui ou non' },
    cibleVivante: { label: 'Cibles vivantes', hint: 'Ne vise que des créatures vivantes : ni Mort-vivant, ni objet inanimé' },
    engage: { label: 'Au début d’un tour Engagé', hint: 'Ne s’active que par une créature Engagée qui n’a pas bougé de son tour' },
    coutDeplacement: { label: 'Coûte le Mouvement', hint: 'Consomme aussi le Mouvement du tour' },
    delaiHeures: { label: 'Délai (heures)', hint: 'Heures de jeu avant qu’une même créature l’active de nouveau' },
    localisationDuCritique: { label: 'Localisation du critique', hint: 'Localisation de toute Blessure critique que causent ses Dégâts' },
    rayonDeLaCible: { label: 'Rayon de la cible', hint: 'Le bonus qui mesure la zone est celui de la cible visée, pas celui de l’attaquant' },
    trajet: { label: 'Entre l’attaquant et la cible', hint: 'La zone touche aussi les créatures entre l’attaquant et la cible visée' },
    magic: { label: 'Magique' },
    fumee: { label: 'Fumée', hint: 'La zone se remplit de fumée qui bloque les Lignes de vue pendant Bonus d’Endurance Rounds' },
    ecartDeTailleMin: { label: 'Écart de Taille minimal', hint: 'Ouverte à tout combattant plus grand que sa cible d’au moins ce nombre de catégories de Taille' },
    subType: { label: 'Groupe d’armes', hint: 'Spécialisation de Corps à corps du jet d’attaque' },
    damage: { label: 'Dégâts', hint: 'Dégâts de l’attaque, à défaut l’Indice du trait qui l’octroie' },
    effects: { label: 'Effets déclenchés' },
    stake: { label: 'Enjeu', hint: 'Ce que la manœuvre met en jeu, collé à ses effets déclenchés' },
    rendu: { label: 'Rendu', hint: 'Rendu visuel et sonore d’une manœuvre de zone et impact sous la vignette de son geste (`rendus.json`) ; celui d’un Souffle est celui de son Type ; vide : la vignette seule' },
    stakeForm: { label: 'Forme de l’enjeu' },
  },
  {
    codex: { keys: ['maneuvers'] },
    edit: { dataset: 'maneuvers' },
  },
  {
    exiges: ['source'],
    variantes: VARIANT_RESOLVED_FIELDS,
    nullables: ['trajet', 'rayonDeLaCible'],
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const e = v as { id: string; desc?: string; ciblage?: string; effects?: readonly { flow: Flow }[]; variants?: readonly { effects?: readonly { flow: Flow }[] }[] };
        if (e.ciblage !== 'soi' && [e, ...(e.variants ?? [])].some((x) => x.effects?.some((eff) => flowPorteUneOp(eff.flow, (o) => estNomDOpDuWalkerDeCombat(o.op))))) {
          ctx.addIssue({ code: 'custom', path: ['effects'], message: `${e.id} : une op du walker de combat ne se joue que d’une manœuvre sur soi (« ciblage: soi »)` });
        }
        if (e.desc !== undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['desc'],
            message: `${e.id} : une manœuvre ne porte AUCUNE prose (#1226) — le verbatim vit sur le Trait qui la projette`,
          });
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

export const cles = doc.cles;
