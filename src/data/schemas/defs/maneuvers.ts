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
  difficultySchema,
} from '../grammaire/valeurs';
import { ref } from '../grammaire/ref';
import { structureDuDomaine } from '../grammaire/interne/domaine';
import { document } from '../grammaire/document';
import {
  conditionSurLaVue,
  effetDeclencheDeManoeuvreSchema,
} from '../grammaire/mecanique';
import { flowHasFreeAttack, flowJeteParLAuteur, flowPorteUneOp, isFlowNode, type Flow } from '../../../engine/flowCore';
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

/** Un palier de DR du Test d'un coup déclaré, tous cumulés. AA 12 l.11-16 */
export const palierDuCoupSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dr: z.number().int().positive(),
  localisationAuChoix: z.literal(true).optional(),
  coupCritique: z.literal(true).optional(),
  atout: ref('quality').optional(),
  degatsSiDejaPorte: z.number().int().positive().optional(),
  atoutSiDejaPorte: ref('quality').optional(),
}).refine((p) => p.atout || (p.degatsSiDejaPorte === undefined && !p.atoutSiDejaPorte), { path: ['atout'], message: 'Ce que vaut un Atout déjà porté suppose l’Atout du palier.' }), {
  dr: { label: 'DR atteint' },
  localisationAuChoix: { label: 'Localisation au choix', hint: 'L’attaquant choisit la Localisation des Dégâts' },
  coupCritique: { label: 'Coup Critique', hint: 'La touche est un Coup Critique d’office' },
  atout: { label: 'Atout gagné', hint: 'L’arme le gagne pour ce coup' },
  degatsSiDejaPorte: { label: 'Dégâts s’il est déjà porté' },
  atoutSiDejaPorte: { label: 'Atout s’il est déjà porté' },
}), { raison: 'le DR d’une seule attaque d’arme déclarée y gradue l’arme et la touche : aucun autre jet ne porte ces gains', ticket: 7696 });

/** Une manœuvre déclarée sur une attaque d'arme : ce qui l'ouvre, ce qu'elle ôte à la défense et ses paliers. AA 12 l.7-30 */
export const surLAttaqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  apres: enumNomme({ visee: 'un Round à viser la cible', engagement: 'un Round Engagé contre la cible' }),
  acquisAdversesSuspendus: z.literal(true).optional(),
  paliers: z.array(palierDuCoupSchema).min(1).optional(),
}), {
  apres: { label: 'Après' },
  acquisAdversesSuspendus: { label: 'Défense sans acquis', hint: 'La cible se défend sans ses Talents ni ses Augmentations de Compétence' },
  paliers: { label: 'Paliers de DR', hint: 'Cumulés, au DR du Test d’attaque' },
}), { raison: 'la déclaration d’une manœuvre sur le Test d’une attaque d’arme, que nulle autre donnée ne porte', ticket: 7696 });

/** Champs qu'une variante de `maneuvers.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue
 *  composé (`entreeDe`, `collectionDuCatalogue`). CRB 115 ; #1816 */
export const VARIANT_RESOLVED_FIELDS = ['source', 'activation', 'coutEnAvantage', 'stat', 'defense', 'damage', 'range', 'blast', 'modeDAvantage', 'effects', 'stake', 'entraine', 'cibleVivante', 'subType', 'ciblage', 'localisationDuCritique', 'trajet', 'rayonDeLaCible', 'ouverte', 'difficulty', 'mouvement', 'delaiHeures'] as const;

/** Les ciblages qui rendent plusieurs cibles, sous lesquels l'auteur ne jette pas le Test (`jeteur`) et n'accorde de
 *  frappe que contre chaque adversaire Engagé (`flowHasFreeAttack`). #7491 */
const CIBLAGES_A_PLUSIEURS: readonly unknown[] = ['zone', 'adversairesAutour', 'toutAutour', 'surLeTrajet'];

/** Les sujets que `ouverte` lit en plus de la vue de l'acteur : son Engagement, du moment ou du début de son Tour
 *  (`refusDeLaManoeuvre`, `noyau/combatManeuvers.ts`). HEPG 30 l.33 ; CRB 115 l.374 */
const SUJETS_DE_L_OUVERTURE: ReadonlySet<string> = new Set(['engaged']);

const doc = document(
  'maneuvers',
  famille,
  {
    kind: attackKindSchema,
    ouverte: conditionSurLaVue('Ouverture de la manœuvre', SUJETS_DE_L_OUVERTURE).optional(),
    activation: enumNomme({ action: 'Action', free: 'Gratuite (coût d’Avantage)', charge: 'À la Charge' }),
    coutEnAvantage: z.number(),
    /** CRB 115 l.374 */
    mouvement: enumNomme({ entier: 'Tout le Mouvement du tour' }).optional(),
    /** CRB 115 l.374 */
    delaiHeures: z.number().int().positive().optional(),
    modeDAvantage: enumNomme({ fixe: 'Coût fixe', variable: 'Au choix (+1 DR/Av)', tout: 'Tout l’Avantage' }).optional(),
    stat: enumNomme({ 'capacite-de-combat': 'CC (mêlée)', 'capacite-de-tir': 'CT (distance)' }).optional(),
    /** LDB 85 l.445 ; CRB 115 l.374 */
    difficulty: difficultySchema.optional(),
    defense: enumNomme({ esquive: 'Esquive', parade: 'Parade', init: 'Initiative', resist: 'Résistance (cible)', auto: 'Meilleure (auto)' }).optional(),
    ciblage: enumNomme({ melee: 'Mêlée', distance: 'Distance', zone: 'Zone, tout camp', adversairesAutour: 'Tous les ennemis', toutAutour: 'Tout le monde alentour', surLeTrajet: 'Tout le monde sous son Mouvement du tour', soi: 'Sur soi' }),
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
    /** LDB 85 l.387 */
    ecartDeTailleMin: z.number().int().min(1).optional(),
    subType: ref('weaponGroup').optional(),
    damage: weaponDamageSpecSchema.optional(),
    /** AA 12 l.7-30 */
    surLAttaque: surLAttaqueSchema.optional(),
    effects: z.array(effetDeclencheDeManoeuvreSchema),
    /** ENJEU de l'ENTRÉE (#1117) — ce que la manœuvre met en jeu, COLLÉ à ses `effects` (éditable au
     *  Codex). Rendu par `resolveStake` et PRIORITAIRE sur le gabarit de l’enjeu `combat-manoeuvre-defense`. */
    stake: z.string().optional(),
    stakeForm: stakeFormSchema.optional(),
    rendu: ref('rendu').nullable(),
  },
  {
    kind: { label: 'Type d’attaque', hint: 'Anime et illustre la manœuvre, et range la file des attaques gratuites de l’IA' },
    ouverte: { label: 'Ouverture', hint: 'Condition sur le porteur, « Engagé » jugé au moment de la jouer, ou au début de son tour si elle le dit ; tant qu’elle est fausse, la manœuvre se montre fermée avec sa raison' },
    activation: { label: 'Activation', hint: 'Action / gratuite / charge' },
    coutEnAvantage: { label: 'Coût en Avantage' },
    mouvement: { label: 'Mouvement', hint: 'Le Mouvement que la manœuvre prend en plus de son activation' },
    delaiHeures: { label: 'Délai (heures)', hint: 'Heures de jeu entre deux emplois' },
    modeDAvantage: { label: 'Mode de coût', hint: 'Fixe / variable / tout l’Avantage' },
    stat: { label: 'Caractéristique de test' },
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
          if (ciblage !== 'soi' && effects?.some((y) => flowPorteUneOp(y.flow, (o) => estNomDOpDuWalkerDeCombat(o.op))))
            ctx.addIssue({ code: 'custom', path: [...path, x.effects === undefined ? 'ciblage' : 'effects'], message: `${e.id} : une op du walker de combat ne se joue que d’une manœuvre sur soi (« ciblage: soi »)` });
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
