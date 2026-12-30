import { nommerChamps, variante } from '../../grammaire/meta';
/** LDB 85. */
import { z } from 'zod';
import { attackKindSchema, enumNomme } from '../../grammaire/valeurs/enums';
import { charKeySchema, sizeCategorySchema } from '../../grammaire/valeurs/profil';
import { hitLocationSchema } from '../../grammaire/valeurs/armure';
import { stakeFormSchema } from '../../grammaire/valeurs/enjeu';
import { weaponDamageSpecSchema } from '../../grammaire/valeurs/armes';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { ref, refOuSpec } from '../../grammaire/ref';
import { surLAttaqueSchema } from '../../grammaire/manoeuvreDuCoup';
import { document } from '../../grammaire/document';
import { conditionSurLaVue } from '../../grammaire/mecanique/conditions';
import { coutEnReserveSchema } from '../../grammaire/mecanique/valeursDOp';
import { effetDeclencheDeManoeuvreSchema } from '../../grammaire/mecanique/usages';
import { flowHasFreeAttack, flowJeteParLAuteur, flowPorteUneOp, isFlowNode, type Flow } from '../../../../engine/flowCore';
import { estNomDOpDuWalkerDeCombat } from '../../../../engine/famillesDOps';
import type { GameOp } from '../../grammaire/mecanique/typesDesOps';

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
export const VARIANT_RESOLVED_FIELDS = ['source', 'activation', 'coutEnAvantage', 'magic', 'stat', 'statParDefaut', 'defense', 'damage', 'range', 'blast', 'modeDAvantage', 'effects', 'stake', 'entraine', 'cibleVivante', 'subType', 'ciblage', 'localisationDuCritique', 'trajet', 'rayonDeLaCible', 'ouverte', 'difficulty', 'movement', 'delaiHeures', 'cout'] as const;

/** Les ciblages qui rendent plusieurs cibles, sous lesquels l'auteur ne jette pas le Test (`jeteur`) et n'accorde de
 *  frappe que contre chaque adversaire Engagé (`flowHasFreeAttack`). #7491 */
const CIBLAGES_A_PLUSIEURS: readonly unknown[] = ['zone', 'adversairesAutour', 'toutAutour', 'surLeTrajet'];

/** Les sujets que `ouverte` lit en plus de la vue de l'acteur : son Engagement, du moment ou du début de son Tour
 *  (`refusDeLaManoeuvre`, `noyau/combatManeuvers.ts`). HEPG 30 l.33 ; CRB 115 l.374 */
const SUJETS_DE_L_OUVERTURE: ReadonlySet<string> = new Set(['engaged']);

/** Les ops de conduite que porte `flow`. */
function conduitesDe(flow: Flow): GameOp[] {
  const ops: GameOp[] = [];
  flowPorteUneOp(flow, (o) => { if (o.op === 'avancerLaCoque' || o.op === 'conduire' || o.op === 'subirUnProbleme') ops.push(o); return false; });
  return ops;
}

const doc = document(
  'maneuvers',
  famille,
  {
    kind: attackKindSchema,
    ouverte: conditionSurLaVue('Ouverture de la manœuvre', SUJETS_DE_L_OUVERTURE).optional(),
    activation: enumNomme({ action: 'Action', free: 'Gratuite (coût d’Avantage)', charge: 'À la Charge' }),
    coutEnAvantage: z.number(),
    /** EW 16 l.17-31 */
    cout: coutEnReserveSchema.optional(),
    /** CRB 115 l.374 */
    movement: enumNomme({ entier: 'Tout le Mouvement du tour' }).optional(),
    /** CRB 115 l.374 */
    delaiHeures: z.number().int().positive().optional(),
    modeDAvantage: enumNomme({ fixe: 'Coût fixe', variable: 'Au choix (+1 DR/Av)', tout: 'Tout l’Avantage' }).optional(),
    /** LDB 85 l.170 ; EW 19 l.66 */
    stat: z.union([
      variante('Caractéristique', enumNomme({ 'capacite-de-combat': 'CC (mêlée)', 'capacite-de-tir': 'CT (distance)' })),
      variante('Compétence', refOuSpec('skill')),
    ]).optional(),
    /** CRB 115 l.41 */
    statParDefaut: z.number().int().positive().optional(),
    /** LDB 85 l.445 ; CRB 115 l.374 */
    difficulty: difficultySchema.optional(),
    defense: enumNomme({ esquive: 'Esquive', parade: 'Parade', init: 'Initiative', resist: 'Résistance (cible)', auto: 'Meilleure (auto)' }).optional(),
    ciblage: enumNomme({ melee: 'Mêlée', distance: 'Distance', zone: 'Zone, tout camp', adversairesAutour: 'Tous les ennemis', toutAutour: 'Tout le monde alentour', surLaRoute: 'Sur la route du véhicule', surLeTrajet: 'Tout le monde sous son Mouvement du tour', soi: 'Sur soi' }),
    range: maneuverMeasure.optional(),
    blast: maneuverMeasure.nullable().optional(),
    /** LDB 85 l.213 ; CRB 115 l.328 */
    entraine: enumNomme({ proie: 'La proie plus petite', proieEngagee: 'La proie plus petite, Engagée' }).optional(),
    /** LDB 85 l.170 ; Middenheim 04 l.22 ; CRB 115 l.198 */
    cibleVivante: z.literal(true).optional(),
    /** CRB 115 l.118 */
    localisationDuCritique: hitLocationSchema.optional(),
    /** LDB 85 l.318 */
    rayonDeLaCible: z.literal(true).optional(),
    /** LDB 85 l.318 */
    trajet: z.literal(true).optional(),
    magic: z.boolean().optional(),
    /** LDB 85 l.329 */
    fumee: z.boolean().optional(),
    /** EW 19 l.66 */
    sansElan: z.literal(true).optional(),
    /** LDB 85 l.387 */
    ecartDeTailleMin: z.number().int().min(1).optional(),
    subType: ref('weaponGroup').optional(),
    damage: weaponDamageSpecSchema.optional(),
    /** AA 12 l.7-30 */
    surLAttaque: surLAttaqueSchema.optional(),
    effects: z.array(effetDeclencheDeManoeuvreSchema),
    /** ENJEU de l'ENTRÉE (#1117) — ce que la manœuvre met en jeu, COLLÉ à ses `effects` (éditable au
     *  Codex). `{consequence}` et `{fumee}` y reçoivent ce que la touche fait à sa cible (`valeursDeLEnjeu`,
     *  `noyau/combatManeuvers.ts`). Rendu par `resolveStake` et PRIORITAIRE sur le gabarit de l’enjeu `combat-manoeuvre-defense`. */
    stake: z.string().optional(),
    stakeForm: stakeFormSchema.optional(),
    rendu: ref('rendu').nullable(),
  },
  {
    kind: { label: 'Type d’attaque', hint: 'Anime et illustre la manœuvre, et range la file des attaques gratuites de l’IA' },
    ouverte: { label: 'Ouverture', hint: 'Condition sur le porteur, « Engagé » jugé au moment de la jouer, ou au début de son tour si elle le dit ; tant qu’elle est fausse, la manœuvre se montre fermée avec sa raison' },
    activation: { label: 'Activation', hint: 'Action / gratuite / charge' },
    coutEnAvantage: { label: 'Coût en Avantage' },
    cout: { label: 'Coût en réserve', hint: 'Les points que la manœuvre prend à la réserve du véhicule de son auteur' },
    movement: { label: 'Mouvement', hint: 'Le Mouvement que la manœuvre prend en plus de son activation' },
    delaiHeures: { label: 'Délai (heures)', hint: 'Heures de jeu entre deux emplois' },
    modeDAvantage: { label: 'Mode de coût', hint: 'Fixe / variable / tout l’Avantage' },
    stat: { label: 'Test de l’attaquant', hint: 'La Caractéristique ou la Compétence qu’il jette une seule fois ; vide : aucun Test' },
    statParDefaut: { label: 'Caractéristique par défaut', hint: 'Valeur de la Caractéristique de test pour un attaquant qui n’en a pas' },
    difficulty: { label: 'Difficulté', hint: 'Difficulté du Test de l’attaquant, à défaut Intermédiaire' },
    defense: { label: 'Défense opposée' },
    ciblage: { label: 'Ciblage' },
    range: { label: 'Portée' },
    blast: { label: 'Zone d’effet' },
    entraine: { label: 'Entraîne', hint: 'La touche qui pose l’État Empêtré entraîne vers l’attaquant une proie de Taille inférieure, Engagée avec lui ou non' },
    cibleVivante: { label: 'Cibles vivantes', hint: 'Ne vise que des créatures vivantes : ni Mort-vivant, ni objet inanimé' },
    localisationDuCritique: { label: 'Localisation du critique', hint: 'Localisation de toute Blessure critique que causent ses Dégâts' },
    rayonDeLaCible: { label: 'Rayon de la cible', hint: 'Le bonus qui mesure la zone est celui de la cible visée, pas celui de l’attaquant' },
    trajet: { label: 'Entre l’attaquant et la cible', hint: 'La zone touche aussi les créatures entre l’attaquant et la cible visée' },
    magic: { label: 'Magique' },
    fumee: { label: 'Fumée', hint: 'La zone se remplit de fumée qui bloque les Lignes de vue pendant Bonus d’Endurance Rounds' },
    sansElan: { label: 'Sans Avantage', hint: 'Celui qui la porte n’y gagne ni n’y perd d’Avantage' },
    ecartDeTailleMin: { label: 'Écart de Taille minimal', hint: 'Ouverte à tout combattant plus grand que sa cible d’au moins ce nombre de catégories de Taille' },
    subType: { label: 'Groupe d’armes', hint: 'Spécialisation de Corps à corps du jet d’attaque' },
    damage: { label: 'Dégâts', hint: 'Dégâts de l’attaque, à défaut l’Indice du trait qui l’octroie' },
    surLAttaque: { label: 'Sur l’attaque', hint: 'Manœuvre déclarée avant le jet d’une attaque d’arme, à la portée de son ciblage ; elle use l’effet qui l’accorde' },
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
        const e = v as { id: string; desc?: string; activation?: unknown; stat?: unknown; ciblage?: unknown; effects?: readonly { flow: Flow }[]; variants?: readonly { activation?: unknown; stat?: unknown; ciblage?: unknown; effects?: readonly { flow: Flow }[] }[] };
        if (e.desc !== undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['desc'],
            message: `${e.id} : une manœuvre ne porte AUCUNE prose (#1226) — le verbatim vit sur le Trait qui la projette`,
          });
        }
        for (const [path, x] of [[[], e], ...(e.variants ?? []).map((v, i) => [['variants', i], v] as const)] as const) {
          const [activation, stat, ciblage, effects] = [x.activation ?? e.activation, x.stat ?? e.stat, x.ciblage ?? e.ciblage, x.effects ?? e.effects];
          if (path.length && x.activation === undefined && x.stat === undefined && x.ciblage === undefined && x.effects === undefined) continue;
          const conduites = effects?.flatMap((y) => conduitesDe(y.flow)) ?? [];
          const walker = (o: GameOp): boolean => estNomDOpDuWalkerDeCombat(o.op) && !(ciblage === 'surLaRoute' && conduites.includes(o));
          if (ciblage !== 'soi' && effects?.some((y) => flowPorteUneOp(y.flow, walker)))
            ctx.addIssue({ code: 'custom', path: [...path, x.effects === undefined ? 'ciblage' : 'effects'], message: `${e.id} : une op du walker de combat ne se joue que d’une manœuvre sur soi (« ciblage: soi »)` });
          const visees = new Set(conduites.flatMap((o) => (o.op === 'avancerLaCoque' && o.vers ? [o.vers] : [])));
          if (visees.size !== (ciblage === 'surLaRoute' ? 1 : 0) || (ciblage !== 'surLaRoute' && conduites.some((o) => o.op === 'avancerLaCoque' && o.reste)))
            ctx.addIssue({ code: 'custom', path: [...path, x.effects === undefined ? 'ciblage' : 'effects'], message: `${e.id} : « avancerLaCoque » mène à une cible (« vers », un seul) et finit son avance (« reste ») sous le ciblage « surLaRoute », et sous lui seul.` });
          if (CIBLAGES_A_PLUSIEURS.includes(ciblage) && effects?.some((y) => isFlowNode(y.flow) && flowJeteParLAuteur(y.flow)))
            ctx.addIssue({ code: 'custom', path: [...path, x.effects === undefined ? 'ciblage' : 'effects'], message: `${e.id} : \`jeteur\` — l’auteur jette un Test contre une seule cible, jamais sous le ciblage « ${String(ciblage)} ».` });
          if ((CIBLAGES_A_PLUSIEURS.includes(ciblage) || ciblage === 'soi') && effects?.some((y) => isFlowNode(y.flow) && flowHasFreeAttack(y.flow, true)))
            ctx.addIssue({ code: 'custom', path: [...path, x.effects === undefined ? 'ciblage' : 'effects'], message: `${e.id} : « grantFreeAttack » oppose l’auteur à une seule cible : sous le ciblage « ${String(ciblage)} », la frappe s’écrit sous « pourChaque ».` });
          if (activation !== 'action' && stat !== undefined && ciblage === 'melee' && effects?.some((y) => isFlowNode(y.flow) && flowHasFreeAttack(y.flow)))
            ctx.addIssue({ code: 'custom', path: [...path, x.effects === undefined ? 'ciblage' : 'effects'], message: `${e.id} : « grantFreeAttack » — une attaque gratuite de mêlée (« stat ») est elle-même une frappe et n’en accorde aucune : l’activation est l’Action.` });
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

export const cles = doc.cles;
