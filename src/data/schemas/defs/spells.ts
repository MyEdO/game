import { nommerChamps } from '../grammaire/meta';
/**
 * Schéma de `spells.json`, d'où dérivent `SpellData` (`src/data/index.ts`), `SpellRange`/`SpellTarget`
 * (`src/engine/spellRange.ts`) et `SpellDuration` (`src/engine/spellDuration.ts`) ; ses formules sont
 * `Formula` (`src/engine/ops.ts`).
 * `effects` (`Flow<EffectOp>`) : MÊME algèbre que talents/etats (`engine/flowCore.ts`), PROMUE dans
 * `grammaire/mecanique.ts` (famille `mecaniqueDe`, `conditionSchema`) et `grammaire/valeurs.ts` (`formulaSchema`).
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { castingNumberModSchema, enumNomme, formulaSchema, formuleSansTirageSchema, maisonSchema } from '../grammaire/valeurs';
import {
  conditionSchema,
  mecaniqueDe,
  objetsDuPrixSchema,
  REGIMES_DES_EFFETS_DECLENCHES,
  sujetDuJetSchema,
  portesSansDuree,
} from '../grammaire/mecanique';
import { ref, refs } from '../grammaire/ref';
import { cibleBeteDuSortSchema } from '../grammaire/cibleBeteDuSort';
import { familierDuRituelSchema } from '../grammaire/familierDuRituel';
import { isEffectOp, isFlowNode, walkFlow, type Flow } from '../../../engine/flowCore';

export const file = 'spells.json';
export const famille = 'entite';

/** Toute op de l'arbre d'effets d'une entrée que `retenue` retient. */
function* opsRetenues(noeud: unknown, retenue: (n: Record<string, unknown>) => boolean): Generator<Record<string, unknown>> {
  if (Array.isArray(noeud)) { for (const e of noeud) yield* opsRetenues(e, retenue); return; }
  if (noeud == null || typeof noeud !== 'object') return;
  const n = noeud as Record<string, unknown>;
  if (retenue(n)) yield n;
  for (const v of Object.values(n)) yield* opsRetenues(v, retenue);
}

/** Portée d'un Sort (`SpellRange` en dérive, `engine/spellRange.ts`). */
const spellRangeSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('self') }), { kind: { label: 'Type' } }, { label: 'Vous' }),
  nommerChamps(z.strictObject({ kind: z.literal('touch') }), { kind: { label: 'Type' } }, { label: 'Contact' }),
  nommerChamps(z.strictObject({ kind: z.literal('distance'), value: formuleSansTirageSchema, unit: z.enum(['m', 'km']) }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, unit: { label: 'Unité' } }, { label: 'Distance' }),
  nommerChamps(z.strictObject({ kind: z.literal('special'), text: z.string() }), { kind: { label: 'Type' }, text: { label: 'Texte' } }, { label: 'Spéciale' }),
]);

/** Cible d'un Sort (`SpellTarget` en dérive, `engine/spellRange.ts`). `maison` : valeur maison ÉDITABLE portant sa
 *  justification, quand le RAW laisse un point ouvert — AGENTS.md règle 7. */
const spellTargetSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('self') }), { kind: { label: 'Type' } }, { label: 'Vous' }),
  nommerChamps(z.strictObject({ kind: z.literal('count'), n: formuleSansTirageSchema }), { kind: { label: 'Type' }, n: { label: 'Nombre' } }, { label: 'Cibles' }),
  nommerChamps(z.strictObject({
    kind: z.literal('area'),
    /** La dimension que `meters` nomme, celle que la Cible du sort chiffre et que l'axe Zone de Surincantation multiplie
     *  (LDB 47 l.15). Une ligne part du lanceur vers la visée : `ligne-largeur`, `meters` = largeur et longueur = portée
     *  effective (LRCC 23 l.381) ; `ligne-longueur`, `meters` = longueur et `largeur` requise (LRCC 23 l.191, l.195). */
    span: enumNomme({ radius: 'rayon', diameter: 'diamètre', 'ligne-largeur': 'ligne, largeur nommée', 'ligne-longueur': 'ligne, longueur nommée' }),
    meters: formuleSansTirageSchema,
    /** Largeur en mètres d'une ligne `ligne-longueur`, refusée ailleurs. LRCC 23 l.195 */
    largeur: formuleSansTirageSchema.optional(),
    anchor: z.literal('target').optional(),
    excludesCaster: z.boolean().optional(),
    affects: conditionSchema.optional(),
    choixDeCibles: z.literal(true).optional(),
    maison: maisonSchema.optional(),
  }).superRefine((t, ctx) => {
    const ligne = t.span === 'ligne-largeur' || t.span === 'ligne-longueur';
    if ((t.span === 'ligne-longueur') !== (t.largeur !== undefined))
      ctx.addIssue({ code: 'custom', path: ['largeur'], message: 'une ligne « ligne-longueur » porte sa largeur, et elle seule.' });
    if (ligne && t.anchor !== undefined)
      ctx.addIssue({ code: 'custom', path: ['anchor'], message: 'une ligne part du lanceur : sans « anchor ».' });
  }), {
    kind: { label: 'Type' },
    span: { label: 'Envergure' },
    meters: { label: 'Mètres' },
    largeur: { label: 'Largeur en mètres' },
    anchor: { label: 'Ancre sur la cible' },
    excludesCaster: { label: 'Lanceur exclu' },
    affects: { label: 'Cibles affectées' },
    choixDeCibles: { label: 'Choix du camp' },
    maison: { label: 'Arbitrage maison' },
  }, { label: 'Zone' }),
  cibleBeteDuSortSchema,
  nommerChamps(z.strictObject({ kind: z.literal('special'), text: z.string() }), { kind: { label: 'Type' }, text: { label: 'Texte' } }, { label: 'Spéciale' }),
]);

/** Marqueur « + » de fin de Durée. LDB 47 l.311 ; LRCC 23 l.107 */
const plusDeDuree = { schema: z.literal(true).optional(), libelle: { label: 'Ajout' } };
/** Durée d'un Sort (`SpellDuration` en dérive, `engine/spellDuration.ts`). */
const spellDurationSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('instant') }), { kind: { label: 'Type' } }, { label: 'Instantané' }),
  nommerChamps(z.strictObject({ kind: z.literal('rounds'), value: formulaSchema, plus: plusDeDuree.schema }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, plus: plusDeDuree.libelle }, { label: 'Rounds' }),
  nommerChamps(z.strictObject({ kind: z.literal('clock'), value: formulaSchema, unit: z.enum(['minutes', 'hours', 'days']), plus: plusDeDuree.schema }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, unit: { label: 'Unité' }, plus: plusDeDuree.libelle }, { label: 'Durée chiffrée' }),
  nommerChamps(z.strictObject({ kind: z.literal('untilDawn') }), { kind: { label: 'Type' } }, { label: "Jusqu'au lever du soleil" }),
  nommerChamps(z.strictObject({ kind: z.literal('special'), text: z.string() }), { kind: { label: 'Type' }, text: { label: 'Texte' } }, { label: 'Spéciale' }),
]);

/** Le Flow d'un temps du Rituel, joué sur son lanceur par le walker de combat, en combat comme hors combat. */
const flowDuRituel = mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow;

/** VDM 02 l.377-393 */
const ritualSchema = nommerChamps(z.strictObject({
  /** VDM 02 l.381 */
  type: z.string(),
  /** VDM 02 l.414 ; LDB 50 ; LDB 47 l.309 */
  domains: refs('domain'),
  /** VDM 02 l.620 */
  cnFrom: z.string().optional(),
  /** VDM 02 l.383 */
  xp: z.number(),
  /** VDM 02 l.398 */
  reduced: nommerChamps(z.strictObject({
    domains: refs('domain'),
    /** VDM 02 l.398 */
    chaosMagic: z.literal(true).optional(),
    cn: z.number(),
    xp: z.number(),
  }), {
    domains: { label: 'Domaines' },
    chaosMagic: { label: 'Magie du Chaos' },
    cn: { label: 'Seuil d’incantation' },
    xp: { label: 'Points d’Expérience' },
  }).optional(),
  /** Rubrique **Composants** (`l.385`) VERBATIM ; absente, comme les trois suivantes, d'un Rituel que rend son `descRef`. */
  components: z.string().optional(),
  /** Rubrique **Conditions** (`l.387`) VERBATIM. */
  conditions: z.string().optional(),
  /** Rubrique **Sacrifices** (`l.389`) VERBATIM. */
  sacrifices: z.string().optional(),
  /** Rubrique **Conséquences** (`l.391`) VERBATIM. */
  consequences: z.string().optional(),
  /** Le Rituel vise une bête de son lanceur, en harmonie avec lui : celle que déclare l'`harmonie` de ce Trait (son Groupe,
   *  son prérequis, sa durée). Absent : le Rituel vise son lanceur. ADE3 70 l.7, l.15 */
  beteEnHarmonie: ref('trait').optional(),
  /** Le modificateur du NI, appliqué une fois par bête vivante du lanceur qui porte déjà le Trait que lie le Rituel
   *  (`lierLaBete`). ADE3 70 l.23 */
  niParBeteLiee: castingNumberModSchema.optional(),
  familier: familierDuRituelSchema.optional(),
  /** VDM 02 l.385 */
  composants: objetsDuPrixSchema.optional(),
  /** VDM 02 l.389 */
  sacrifice: flowDuRituel.optional(),
  /** Joué avant chaque Test de Focalisation du Rituel. VDM 02 l.418 */
  chaqueRound: flowDuRituel.optional(),
  /** VDM 02 l.391 */
  echec: flowDuRituel.optional(),
}), {
  type: { label: 'Type' },
  domains: { label: 'Domaines' },
  cnFrom: { label: 'Seuil d’incantation d’origine' },
  xp: { label: 'Points d’Expérience' },
  reduced: { label: 'Réduit' },
  components: { label: 'Composants' },
  conditions: { label: 'Conditions' },
  sacrifices: { label: 'Sacrifices' },
  consequences: { label: 'Conséquences' },
  beteEnHarmonie: { label: 'Bête visée, par son Trait d’harmonie' },
  niParBeteLiee: { label: 'Modificateur du NI par bête déjà liée' },
  familier: { label: 'Familier créé', hint: 'Choix du Rituel qui crée un familier, posés avant tout paiement' },
  composants: { label: 'Composants consommés' },
  sacrifice: { label: 'Sacrifice au début' },
  chaqueRound: { label: 'Épreuve de chaque Round' },
  echec: { label: 'Effets des conséquences' },
});

/** La zone d'un sort est posée par `placeSpellZone`, et son rebond déclaré par `applyCast` (`noyau/combatFlow.ts`), qui
 *  les lisent aux feuilles `on: caster` : une zone et un rebond par sort, chacun dans une feuille `on: caster` de premier
 *  niveau, joués quelle que soit l'issue d'un Test ; la zone sans `durationRounds`, qu'elle tient du sort. #5676 #5698 */
function refuserLesOpsDuLancerHorsDuLanceur(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  const vues = { zone: 0, chain: 0 };
  const nom = { zone: 'la zone', chain: 'le rebond' } as const;
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet)) return;
    const feuille = noeud.effet;
    const premierNiveau = chemin.length === 0 || (chemin.length === 2 && chemin[0] === 'etapes');
    feuille.ops.forEach((o, i) => {
      if (o.op !== 'zone' && o.op !== 'chain') return;
      const path = [...chemin, 'effet', 'ops', i];
      if (++vues[o.op] > 1) ctx.addIssue({ code: 'custom', path, message: o.op === 'zone' ? 'un sort pose une seule zone.' : 'un sort déclare un seul rebond.' });
      if (o.op === 'zone' && o.durationRounds !== undefined) ctx.addIssue({ code: 'custom', path: [...path, 'durationRounds'], message: 'la zone d’un sort dure ce que dure le sort : sans « durationRounds ».' });
      if (feuille.on !== 'caster' || !premierNiveau) ctx.addIssue({ code: 'custom', path, message: `${nom[o.op]} d’un sort se pose depuis une feuille « on: caster » de premier niveau.` });
    });
  });
}

// ── Champs d'où dérive SpellData (src/data/index.ts) ───────────────────────────────────────────────────────────────
/** Champs PROPRES d'une entrée de `spells.json` — l'enveloppe (id/label/desc/source/alsoIn/variants)
 *  est posée par `document()`. */
const champs = {
  /** VDM */
  ecole: z.string(),
  subType: z.string().nullable(),
  domainId: ref('domain').optional(),
  /** LDB 47 l.309 ; VDM 02 l.268-270. MyEdO/game#5868 */
  commun: z.literal(true).optional(),
  /** VDM 02 l.363 ; VDM 12 l.646-647 ; VDM 14 l.489 */
  isRitual: z.boolean().optional(),
  /** VDM 02 l.377-393 */
  ritual: ritualSchema.optional(),
  family: z.enum(['mineure', 'arcane', 'invocation', 'beni', 'chaos']),
  cn: z.number().nullable(),
  range: spellRangeSchema.nullable(),
  target: spellTargetSchema.nullable(),
  duration: spellDurationSchema.nullable(),
  missile: z.boolean().optional(),
  damage: z.number().optional(),
  ignorePA: z.boolean().optional(),
  ignoreBE: z.boolean().optional(),
  /** LDB 47 l.509 */
  breathAttack: z.literal(true).optional(),
  /** LDB 51 l.17 */
  breathType: ref('breathType').optional(),
  opposed: nommerChamps(z.strictObject({
    kind: z.enum(['resist', 'contact']),
    ...sujetDuJetSchema.shape,
    /** Évaluée par cible, lanceur et cible : fermée, la cible ne s'oppose pas (`openCastOpposition`). #6035 */
    garde: conditionSchema.optional(),
  }), { kind: { label: 'Type' }, skill: { label: 'Compétence' }, characteristic: { label: 'Caractéristique' }, garde: { label: 'Cibles qui s’opposent' } }).optional(),
  /** #3666 */
  titreVO: z.string().optional(),
  livreVO: ref('book').optional(),
  /** Famille des sorts : le Trait psy d'un sort vise une personne choisie, à durée d'horloge (VDM 10 l.327-330) ; l'op
   *  différée se programme à sa feuille (`runCastFlow` → `applyLeafOps`), comme se jouent les ops des autres crochets du
   *  walker ; la zone et le rebond sont ceux du sort (`refuserLesOpsDuLancerHorsDuLanceur`). */
  effects: mecaniqueDe({
    'grantPsychTrait.envers': 'admis',
    'grantPsychTrait.resistanceSiAmis': 'admis',
    'grantPsychTrait.durationHours': 'admis',
    'grantPsychTrait.durationWeeks': 'admis',
    opsDifferees: 'admis',
    zones: 'admis',
    opsDuWalkerDeCombat: 'admis',
    poussees: 'admis',
    teleportations: 'admis',
    rebonds: 'admis',
    dureeDeLaSource: 'admis',
  }).flow
    .superRefine((v, ctx) => { if (isFlowNode(v)) refuserLesOpsDuLancerHorsDuLanceur(v, ctx); }).optional(),
};

/** Champs qu'une variante de `spells.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`findSpellById`, `entreeDe`) ; un champ n'entre dans la liste qu'une fois exercé par une donnée réelle. #729 */
export const VARIANT_RESOLVED_FIELDS = ['desc', 'source', 'cn', 'duration', 'effects'] as const;

const doc = document(
  'spells',
  famille,
  champs,
  {
    ecole: {
      label: 'École',
      hint: 'Libellé d’école hérité, non normalisé (18 valeurs, casse double) — la famille de logique vit sur Famille de sort et Domaine',
    },
    subType: { label: 'Sous-type' },
    domainId: { label: 'Domaine', inverseCodex: true, hint: 'Domaine arcanique ou de culte auquel le sort appartient' },
    commun: { label: 'Sort d’Arcane commun', hint: 'Ouvert au Talent Magie des Arcanes de tout Domaine' },
    isRitual: { label: 'Est un Rituel' },
    ritual: {
      label: 'Rubriques de Rituel',
      hint: 'Rubriques qu’un Rituel imprime en plus d’un Sort : Type, Domaines, PX d’apprentissage, Composants, Conditions, Sacrifices, Conséquences — plus le NI porté par la cible et la Difficulté réduite pour certains Domaines',
    },
    family: { label: 'Famille de sort', hint: 'Mineure/Arcane/Invocation/Béni/Chaos — discriminant de logique' },
    cn: { label: 'Niveau d’Incantation' },
    range: { label: 'Portée' },
    target: { label: 'Cible' },
    duration: { label: 'Durée' },
    missile: { label: 'Est un projectile magique' },
    damage: { label: 'Dégâts (projectile magique)', hint: 'Bonus additif de Dégâts du projectile magique' },
    ignorePA: { label: 'Ignore les PA', hint: 'Le projectile magique ignore les Points d’armure de la cible' },
    ignoreBE: { label: 'Ignore le Bonus d’Endurance', hint: 'Le projectile magique ignore le Bonus d’Endurance de la cible' },
    breathAttack: { label: 'Sort Souffle', hint: 'Délégué à l’attaque de zone du Trait Souffle, au Type du Domaine du lanceur sans Type fixé' },
    breathType: { label: 'Type de Souffle fixé', hint: 'Type de Souffle du sort Souffle, à la place de celui du Domaine du lanceur' },
    opposed: { label: 'Test opposé', hint: 'Le sort exige un Test de résistance ou de contact de la cible' },
    titreVO: { label: 'Titre VO', hint: 'Titre VO d’un sort qu’un livre fan traduit : sa VF officielle le remplacera' },
    livreVO: { label: 'Livre VO', hint: 'Livre VO que le livre fan nomme pour ce sort' },
    effects: { label: 'Effets déclenchés' },
  },
  {
    codex: { keys: ['spells'] },
    edit: { dataset: 'spells' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: VARIANT_RESOLVED_FIELDS,
    espace: { discriminant: 'family' },
    /** LDB 48 l.495 */
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        type Duree = { duration?: { kind?: string } | null; effects?: unknown };
        const e = v as Duree & { target?: z.output<typeof spellTargetSchema> | null; variants?: Duree[] };
        if ((v as { breathType?: unknown }).breathType !== undefined && !(v as { breathAttack?: true }).breathAttack) {
          ctx.addIssue({ code: 'custom', path: ['breathType'], message: 'un Type de Souffle fixé exige un Sort Souffle (« breathAttack »).' });
        }
        const { ritual, descRef } = v as { ritual?: z.output<typeof ritualSchema>; descRef?: unknown };
        for (const rubrique of ['components', 'conditions', 'sacrifices', 'consequences'] as const) {
          if (ritual && ritual[rubrique] === undefined && descRef === undefined) ctx.addIssue({ code: 'custom', path: ['ritual', rubrique], message: 'une rubrique ne manque qu’au Rituel que rend son « descRef ».' });
        }
        if (ritual?.niParBeteLiee && opsRetenues(e.effects, (n) => n.op === 'lierLaBete').next().done) {
          ctx.addIssue({ code: 'custom', path: ['ritual', 'niParBeteLiee'], message: 'le NI par bête déjà liée exige l’op « lierLaBete » qui nomme le Trait du lien.' });
        }
        if (ritual && (ritual.familier !== undefined) === opsRetenues(e.effects, (n) => n.op === 'naitreLeFamilier').next().done) {
          ctx.addIssue({ code: 'custom', path: ['ritual', 'familier'], message: 'les choix d’un familier (« familier ») et l’op « naitreLeFamilier » vont ensemble.' });
        }
        // MyEdO/game#5868
        const s = v as { commun?: true; family?: string; domainId?: unknown; ritual?: unknown };
        if (s.commun && (s.family !== 'arcane' || s.domainId !== undefined || s.ritual !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['commun'], message: 'un Sort d’Arcane commun est de la famille « arcane », sans Domaine ni rubriques de Rituel.' });
        }
        if (e.target?.kind === 'area' && e.target.anchor === 'target' && e.target.choixDeCibles) {
          ctx.addIssue({ code: 'custom', path: ['target', 'choixDeCibles'], message: 'Le choix des cibles exige une Zone d’Effet centrée sur le lanceur ou sur un point.' });
        }
        // LDB 47 l.15 ; #4202.
        if (!opsRetenues(e.effects, (n) => n.op === 'zone' && n.durationRounds !== undefined).next().done) {
          ctx.addIssue({ code: 'custom', path: ['effects'], message: 'op « zone » d’un sort : « durationRounds » interdit, la zone dure le temps du sort.' });
        }
        // LDB 47 l.340
        if (!(v as { missile?: boolean }).missile && !opsRetenues(e.effects, (n) => n.op === 'chain').next().done) {
          ctx.addIssue({ code: 'custom', path: ['effects'], message: 'op « chain » : le rebond est celui d’un Projectile magique (« missile »).' });
        }
        for (const forme of [{ ...e, chemin: [] }, ...(e.variants ?? []).map((variante, i) => ({ duration: e.duration, effects: e.effects, ...variante, chemin: ['variants', i] }))]) {
          if (forme.duration != null && forme.duration.kind !== 'instant' && forme.duration.kind !== 'special') continue;
          const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: [...forme.chemin, 'effects'], message });
          // #6043
          if (!opsRetenues(forme.effects, (n) => n.op === 'atExpiry').next().done) refuser('op « atExpiry » : un sort sans durée ne s’achève pas, sa fin ne se jouerait jamais.');
          // LRCC 23 l.245
          if (!opsRetenues(forme.effects, (n) => n.op === 'effetsDeclenches').next().done) refuser('op « effetsDeclenches » : un sort sans durée ne porte ses effets déclenchés à aucun moment.');
          // #1695 ; #6723
          for (const message of portesSansDuree(forme.effects)) refuser(message);
        }
      }),
  },
);

export const schema = doc.schema;
/** L'ENTRÉE scellée (un Sort), pour les lecteurs qui valident une entrée isolée — `schema` emballe le
 *  FICHIER (`z.array`, famille `entite`). */
export const entree = doc.entree;
export const meta = doc.meta;
export const exposition = doc.exposition;
/** Clés top-level relevées AVANT le sceau — le nœud rendu n'a plus de `.shape`
 *  (`variants-integrity.test.ts`). */
export const cles = doc.cles;
