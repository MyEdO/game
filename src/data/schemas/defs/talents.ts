import { metaDesChamps, nommerChamps, nommerNoeud } from '../grammaire/meta';
/** LDB 05 l.484 */
import { z } from 'zod';
import {
  combatFeatureSchema,
  sizeCategorySchema,
  specsSchema,
  specsSourceSchema,
  termeBonusDe,
  contexteDeTestSchema,
  difficultySchema,
  enumNomme,
  maxiParSpecialisation,
  maxiSortsDuDomaine,
} from '../grammaire/valeurs';
import type { ContexteDeTest } from '../../../engine/types';
import { document } from '../grammaire/document';
import {
  auraSchema,
  chefDeGuerreSchema,
  conditionSchema,
  exigerLeRenduDuGeste,
  mecaniqueDe,
  menaceSchema,
  passifsDe,
  porteLaCondition,
  REGIMES_DES_EFFETS_DECLENCHES,
  sujetDuJetSchema,
  type EntreeAGeste,
} from '../grammaire/mecanique';
import { champsDeMarqueFacultative, META_DE_LA_MARQUE } from '../grammaire/marque';
import { structureDuDomaine } from '../grammaire/interne/domaine';
import { ref, refs } from '../grammaire/ref';
import { sommeSchema } from '../grammaire/reference';
import { surincantationDuDomaineSchema } from '../grammaire/sort';
import { DECLARABLE_PAR_UN_PORTEUR } from '../grammaire/sousListes';

/** Les déclencheurs dont l'émetteur pose `elanEnJeu`. CRB 021 l.518 ; CRB 021 l.522 */
const DECLENCHEURS_DE_L_ELAN_EN_JEU: readonly string[] = ['onGainCondition', 'onToucheMalgreLaDefense'];

export const file = 'talents.json';
export const famille = 'entite';

/** Ce que la ligne « Tests » d'un Talent donne au Test qu'elle vise. CRB 024 l.50-54 ; CRB 021 l.680 ; CRB 021 l.530 */
export const donneDuTalentSchema = enumNomme({
  avantage: 'l’Avantage',
  unites: 'le DR ou le dé des unités, au mieux',
  dispense: 'la dispense du Test',
});

/** Les contextes dont le flux lit la dispense (`talentQuiDispense`). CRB 021 l.530, l.562 */
const CONTEXTES_DISPENSABLES = ['perilDesEaux', 'premierJourEnMer'] as const satisfies readonly ContexteDeTest[];

/** LDB 10 l.636-644 */
const testMatchSchema = nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  specFromInstance: z.boolean().optional(),
  sauf: z.literal(true).optional(),
  when: conditionSchema.optional(),
  manual: z.boolean().optional(),
  /** CRB 021 l.612 */
  contexte: contexteDeTestSchema.optional(),
  /** CRB 021 l.105, l.366 */
  menace: menaceSchema.optional(),
  /** CRB 021 l.514 */
  menaceDeLInstance: z.literal(true).optional(),
  apresLUsage: z.literal(true).optional(),
  /** CRB 024 l.50-54 ; CRB 021 l.680 ; CRB 021 l.530, l.562 ; absent : LDB 10 l.19 */
  donne: donneDuTalentSchema.optional(),
  /** CRB 021 l.530 */
  jusqua: difficultySchema.optional(),
}).superRefine((v, ctx) => {
  const skill = v.skill;
  if (skill === undefined && v.characteristic === undefined && v.menace === undefined && v.menaceDeLInstance === undefined) {
    ctx.addIssue({ code: 'custom', path: [], message: 'Nommer le Test : sa Compétence, sa Caractéristique ou sa menace.' });
  }
  if (v.menace !== undefined && v.menaceDeLInstance) {
    ctx.addIssue({ code: 'custom', path: ['menaceDeLInstance'], message: 'La menace nommée et celle de l’instance désignent toutes deux la menace.' });
  }
  if (v.jusqua !== undefined && v.donne !== 'dispense') {
    ctx.addIssue({ code: 'custom', path: ['jusqua'], message: 'Une Difficulté plafond ne borne qu’une dispense.' });
  }
  if (v.donne === 'dispense' && !CONTEXTES_DISPENSABLES.some((c) => c === v.contexte)) {
    ctx.addIssue({ code: 'custom', path: ['contexte'], message: `Choisir le contexte du Test dispensé : ${CONTEXTES_DISPENSABLES.join(', ')}.` });
  }
  if (v.sauf && skill?.spec === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['sauf'],
      message: 'Choisir la spécialisation à exclure.',
    });
  }
  if (skill?.spec !== undefined && v.specFromInstance) {
    ctx.addIssue({
      code: 'custom',
      path: ['specFromInstance'],
      message: `« ${skill.id} (${skill.spec}) » : la spécialisation de l’instance (« specFromInstance ») et « skill.spec » désignent toutes deux la spécialisation.`,
    });
  }
}), {
  ...metaDesChamps(sujetDuJetSchema, { exigees: true }),
  characteristic: { label: 'Caractéristique' },
  specFromInstance: { label: 'Spécialisation de l’instance' },
  sauf: { label: 'Exclure la spécialisation' },
  when: { label: 'Condition' },
  manual: { label: 'Manuel' },
  contexte: { label: 'Contexte' },
  menace: { label: 'Menace' },
  menaceDeLInstance: { label: 'Menace de l’instance' },
  apresLUsage: { label: 'Après l’usage de séance', hint: 'Compte une fois l’usage de séance du Talent pris' },
  donne: { label: 'Donne', hint: 'Absent : +1 DR par Niveau sur un Test réussi' },
  jusqua: { label: 'Dispense jusqu’à', hint: 'Absent : quelle que soit la Difficulté' },
});

const talentTestSchema = nommerChamps(z.strictObject({
  raw: z.string().optional(),
  matches: z.array(testMatchSchema),
}), { raw: { label: 'Texte source' }, matches: { label: 'Correspondances' } });

// ── CombatFeature (src/engine/combatFeatures/types.ts) — PROMU dans `grammaire/valeurs.ts` (#563, SOURCE
// UNIQUE) : `combatFeatureSchema` importé ci-dessus ; `variantOf` est composé par la fabrique.

/** Le métier illégal que donne un Talent. LDB 10 l.287-300 ; DPG 20 l.53 */
const metierIllegalSchema = structureDuDomaine(nommerChamps(z.strictObject({
  revenus: z.array(sommeSchema).min(1),
  entreSoi: refs('groupe', { min: 1 }),
  levePar: ref('talent'),
  auChoixChezLesSiens: structureDuDomaine(nommerChamps(z.strictObject({
    regle: ref('regleOptionnelle'),
    race: ref('race'),
    quand: conditionSchema,
    aupresDe: refs('groupe', { min: 1 }),
  }), {
    regle: { label: 'règle optionnelle requise' }, race: { label: 'race du porteur' }, quand: { label: 'lieu où il s’en garde' }, aupresDe: { label: 'public devant qui il s’en garde' },
  }), { raison: 'la réserve d’une race chez les siens, que seul ce métier déclare', ticket: 7493 }),
}), {
  revenus: { label: 'Revenus en plus', hint: 'Par Niveau de carrière et par fois où le Talent est pris ; au-delà du dernier, le dernier' },
  entreSoi: { label: 'Entre soi', hint: 'Devant ces groupes, le Statut du porteur se compte sans perte' },
  levePar: { label: 'Talent qui rend le Statut perdu' },
  auChoixChezLesSiens: { label: 'Sans effet chez les siens' },
}), { raison: 'le métier illégal d’un Talent : ses Revenus en plus et le Statut qu’il coûte', ticket: 7493 });

/** Champs qu'une variante de `talents.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`entreeDe`, `collectionDuCatalogue`). #563 #1816 */
export const VARIANT_RESOLVED_FIELDS = ['desc', 'descRef', 'source', 'maison', 'test', 'max', 'combat', 'chefDeGuerre', 'effects', 'passive', 'aura', 'confereTrait'] as const;

const doc = document(
  'talents',
  famille,
  {
    max: z.union([nommerNoeud(z.number(), { label: 'nombre' }), termeBonusDe, maxiParSpecialisation, maxiSortsDuDomaine]).nullable(),
    test: talentTestSchema.nullable(),
    editionExclusive: z.literal(true).optional(),
    specs: specsSchema.optional(),
    size: sizeCategorySchema.optional(),
    specsSource: specsSourceSchema.optional(),
    /** EDOC 12 l.170-197 ; #3045 */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    grantSpecGroups: z.literal(true).optional(),
    /** LDB 46 l.177 ; VDM 02 l.190-192 */
    grantsArcaneDomain: z.literal(true).optional(),
    specsOpen: z.boolean().optional(),
    /** LDB 10 l.506, l.548 */
    confereTrait: ref('trait').optional(),
    /** `elanEnJeu` n'y est admise qu'aux déclencheurs qui la posent (`DECLENCHEURS_DE_L_ELAN_EN_JEU`, `affinerEntree`). */
    effects: z.array(mecaniqueDe({ 'condition.elanEnJeu': 'admis', ...REGIMES_DES_EFFETS_DECLENCHES }).triggeredEffect).optional(),
    /** Désignateur : `careerSkillAdditions` (`engine/talentEffects.ts`), la spec du Talent porteur. */
    passive: passifsDe(mecaniqueDe({ 'grantCareerSkill.skill': 'specOuChoixFacultatifs' }).gameOp).optional(),
    /** DPG 21 l.117 */
    aura: auraSchema.optional(),
    combat: combatFeatureSchema.optional(),
    /** CRB 021 l.720 */
    chefDeGuerre: chefDeGuerreSchema.optional(),
    surincantation: surincantationDuDomaineSchema.optional(),
    metierIllegal: metierIllegalSchema.optional(),
    // Contenu de RÉFÉRENCE (PNJ/campagne, RAW cité par entrée) : hors graphe d'obtenabilité (#326).
    codexOnly: z.literal(true).optional(),
    /** Exigé, nullable, d'un talent à `effects` (`affinerEntree`). */
    rendu: ref('rendu').nullable().optional(),
    ...champsDeMarqueFacultative,
  },
  {
    max: { label: 'Maximum', hint: 'Nombre maximum d’achats du Talent' },
    test: { label: 'Test associé', hint: 'Compétence/Caractéristique/spécialisation dont le Talent modifie le jet' },
    editionExclusive: { label: 'Propre à son édition', hint: 'Seule l’édition du livre source propose ce Talent en Apprentissage.' },
    specs: { label: 'Spécialisations', hint: 'Liste fermée de spécialisations proposées' },
    size: { label: 'Taille requise' },
    specsSource: { label: 'Registre de spécialisations' },
    grantGroups: { label: 'Groupes accordés' },
    grantSpecGroups: {
      label: 'Groupes de la spécialisation',
      hint: 'La spécialisation nomme une entrée du registre (culte, Domaine) dont les Groupes sont accordés au porteur',
    },
    grantsArcaneDomain: { label: 'Ouvre un Domaine arcanique' },
    specsOpen: { label: 'Spécialisation ouverte' },
    confereTrait: { label: 'Trait conféré', hint: 'Trait de créature que le Talent confère, sa spécialisation en argument' },
    effects: { label: 'Effets déclenchés' },
    passive: {
      label: 'Effets passifs',
      inverseCodex: { operations: { grantCareerSkill: 'skill', grantCareerTalent: 'talent' } },
    },
    aura: { label: 'Aura', hint: 'Passifs projetés sur les autres combattants à portée, leur montant multiplié par le Niveau' },
    combat: {
      label: 'Fonction de combat',
      hint: 'Capacité de combat à laquelle le Talent se rattache (parade, initiative, avantage de groupe…)',
    },
    chefDeGuerre: { label: 'Chef de guerre', hint: 'Forme `resiste` : les alliés commandés résistent à une Psychologie par le Commandement du porteur ; forme `niveauAuDR` : les alliés en vue ajoutent son Niveau au DR d’un Test de la Caractéristique nommée' },
    surincantation: { label: 'Options de Surincantation', hint: 'Options que le Talent ouvre aux sorts d’un Domaine' },
    metierIllegal: { label: 'Métier illégal', hint: 'Présent : le Talent ajoute aux Revenus et coûte un Échelon de Statut devant qui n’est pas du milieu' },
    codexOnly: { label: 'Codex seulement', hint: 'Jamais proposé à l’achat/création (PNJ/campagne)' },
    rendu: { label: 'Rendu du geste', hint: 'Rendu dont l’impact joue sous la vignette du geste (`rendus.json`) ; vide : la vignette seule' },
    ...META_DE_LA_MARQUE,
  },
  {
    codex: { keys: ['talents'] },
    edit: { dataset: 'talents' },
  },
  // `specsOpen` : lu par `entreeOuverte` (`catalogue/marqueurs.ts`).
  {
    exiges: ['source'], variantes: VARIANT_RESOLVED_FIELDS, espace: { marqueurs: ['specsOpen'] },
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      exigerLeRenduDuGeste(v as EntreeAGeste, ctx);
      type AEffets = { effects?: { trigger: string; flow: unknown }[] };
      for (const e of [v as AEffets, ...((v as { variants?: AEffets[] }).variants ?? [])].flatMap((x) => x.effects ?? [])) {
        if (porteLaCondition(e.flow, 'elanEnJeu') && !DECLENCHEURS_DE_L_ELAN_EN_JEU.includes(e.trigger)) {
          ctx.addIssue({ code: 'custom', message: `Condition « elanEnJeu » sur le déclencheur « ${e.trigger} » : elle ne se lit qu'au gain d'un État et à la touche malgré la défense (${DECLENCHEURS_DE_L_ELAN_EN_JEU.join(', ')}, CRB 021 l.518, l.522).` });
        }
      }
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
/** Clés top-level de l'entrée (enveloppe + champs), relevées AVANT le sceau — le nœud rendu par la
 *  fabrique n'a plus de `.shape`. Consommée par `src/data/variants-integrity.test.ts`. */
export const cles = doc.cles;
