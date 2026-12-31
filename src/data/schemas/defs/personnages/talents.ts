import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/** LDB 06 l.168 */
import { z } from 'zod';
import { combatFeatureSchema } from '../../grammaire/valeurs/combat';
import { sizeCategorySchema } from '../../grammaire/valeurs/profil';
import { specsSchema } from '../../grammaire/valeurs/specs';
import { specsSourceSchema } from '../../grammaire/valeurs/sources';
import { termeBonusDe, maxiParSpecialisation, maxiSortsDuDomaine } from '../../grammaire/valeurs/formules';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { enumNomme } from '../../grammaire/valeurs/enums';
import type { CirconstanceDuTest, ContexteDeTest } from '../../../../engine/types';
import { destineeDuTalentSchema } from '../../grammaire/destinee';
import { document } from '../../grammaire/document';
import { armeDuTestSchema, chefDeGuerreSchema, controlerLeTestVise, META_DU_TEST_VISE, champsDuTestVise } from '../../grammaire/mecanique/tests';
import { conditionDe } from '../../grammaire/mecanique/conditions';
import { exigerLeRenduDuGeste, type EntreeAGeste } from '../../grammaire/mecanique/usages';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { porteLaCondition, REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { champsDAura } from '../../grammaire/mecanique/valeursDOp';
import { champsDeMarqueFacultative, META_DE_LA_MARQUE } from '../../grammaire/marque';
import { champsDAccesDuPorteur, META_DE_L_ACCES, refuserLAccesMuet } from '../../grammaire/acces';
import { metierIllegalSchema } from '../../grammaire/metierIllegal';
import { passifsDUneSpecSchema } from '../../grammaire/passifsDUneSpec';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { offresDuCatalogueSchema } from '../../grammaire/offre';
import { ref, refs } from '../../grammaire/ref';
import { incompatibleSchema, metaDIncompatible } from '../../grammaire/reference';
import { surincantationDuDomaineSchema } from '../../grammaire/sort';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';

/** Les déclencheurs dont l'émetteur pose `elanEnJeu`. CRB 021 l.518 ; CRB 021 l.522 */
const DECLENCHEURS_DE_L_ELAN_EN_JEU: readonly string[] = ['onGainCondition', 'onToucheMalgreLaDefense'];

export const file = 'talents.json';
export const famille = 'entite';

/** Ce que la ligne « Tests » d'un Talent donne au Test qu'elle vise. CRB 024 l.50-54 ; CRB 021 l.680 ; CRB 021 l.530 ; LDB 10 l.792 ; MDG 39 l.54 */
export const donneDuTalentSchema = enumNomme({
  avantage: 'l’Avantage',
  unites: 'le DR ou le dé des unités, au mieux',
  dispense: 'la dispense du Test',
  sansOpposition: 'un Test que nul n’oppose',
  drParNiveau: '+1 DR par Niveau',
});

/** Les contextes dont le flux lit la dispense (`talentQuiDispense`). CRB 021 l.93, l.530, l.562 */
const CONTEXTES_DISPENSABLES = ['perilDesEaux', 'premierJourEnMer', 'potDeVin'] as const satisfies readonly ContexteDeTest[];

/** LDB 10 l.28, l.76, l.164, l.220, l.477, l.901 ; LDB 11 l.99 ; AA 86 l.33 */
const circonstanceDuTestSchema = enumNomme({
  defense: 'en défense',
  charge: 'en charge',
  auContact: 'au contact de l’adversaire',
  attaqueSupplementaire: 'pour une attaque supplémentaire',
  tirRapide: 'pour un Tir rapide',
  viseLaTete: 'en visant la tête',
  armeDEquipe: 'avec une arme d’équipe',
  enSelle: 'en selle',
  testEtendu: 'pour un Test étendu',
} satisfies Record<CirconstanceDuTest, string>);

/** Ce qu'une ligne « Tests » lit du Test, hors de ce qu'il teste : une ligne narrative (`manual`) n'en porte aucun. MyEdO/game#6817 */
const CIRCONSTANCES_LUES = ['contexte', 'menace', 'when', 'circonstance', 'arme', 'contre', 'etat', 'groupeDeLInstance', 'sensDeLInstance', 'menaceDeLInstance'] as const;

/** Ce que testent les Tests que porte `noeud`, à toute profondeur : l'id de leur Compétence ou leur Caractéristique. */
function testesPar(noeud: unknown): string[] {
  if (Array.isArray(noeud)) return noeud.flatMap(testesPar);
  if (typeof noeud !== 'object' || noeud === null) return [];
  const { test } = noeud as { test?: { skill?: { id?: string }; characteristic?: string } | null };
  const teste = test?.skill?.id ?? test?.characteristic;
  return [...(teste ? [teste] : []), ...Object.values(noeud).flatMap(testesPar)];
}

/** LDB 10 l.635-643 */
const testMatchSchema = nommerChamps(z.strictObject({
  ...champsDuTestVise,
  specFromInstance: z.boolean().optional(),
  when: conditionDe({ 'condition.enEspaceClos': 'admis', 'condition.allieAuContact': 'admis' }).optional(),
  /** Le contexte du Test est narratif, ou aucun Test du jeu ne le joue. */
  manual: z.boolean().optional(),
  circonstance: circonstanceDuTestSchema.optional(),
  /** LDB 10 l.477 ; DPG 21 l.63 ; LRCC 21 l.39 */
  arme: armeDuTestSchema.optional(),
  /** LDB 10 l.1045 ; LDB 11 l.182 ; CRB 021 l.366 */
  contre: ref('skill').optional(),
  /** LDB 10 l.196 ; LDB 10 l.675 */
  etat: ref('etat').optional(),
  /** LDB 10 l.1045, l.1065 */
  groupeDeLInstance: z.literal(true).optional(),
  /** LDB 10 l.1087 */
  sensDeLInstance: z.literal(true).optional(),
  /** CRB 021 l.514 */
  menaceDeLInstance: z.literal(true).optional(),
  apresLUsage: z.literal(true).optional(),
  /** CRB 021 l.688 */
  siAugmentee: z.literal(true).optional(),
  /** CRB 024 l.50-54 ; CRB 021 l.680 ; CRB 021 l.530, l.562 ; MDG 39 l.54 ; absent : LDB 10 l.19 ; CRB 021 l.5 */
  donne: donneDuTalentSchema.optional(),
  /** CRB 021 l.530 */
  jusqua: difficultySchema.optional(),
}).superRefine((v, ctx) => {
  const { skill } = v;
  controlerLeTestVise(v, ctx, v.menaceDeLInstance);
  if (v.menace !== undefined && v.menaceDeLInstance) {
    ctx.addIssue({ code: 'custom', path: ['menaceDeLInstance'], message: 'La menace nommée et celle de l’instance désignent toutes deux la menace.' });
  }
  for (const champ of v.manual ? CIRCONSTANCES_LUES : []) {
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Une ligne « Manuel » ne se lit pas : « ${champ} » n’y jouerait jamais.` });
  }
  if (v.jusqua !== undefined && v.donne !== 'dispense') {
    ctx.addIssue({ code: 'custom', path: ['jusqua'], message: 'Une Difficulté plafond ne borne qu’une dispense.' });
  }
  if (v.donne === 'dispense' && !CONTEXTES_DISPENSABLES.some((c) => c === v.contexte)) {
    ctx.addIssue({ code: 'custom', path: ['contexte'], message: `Choisir le contexte du Test dispensé : ${CONTEXTES_DISPENSABLES.join(', ')}.` });
  }
  if (skill?.spec !== undefined && v.specFromInstance) {
    ctx.addIssue({
      code: 'custom',
      path: ['specFromInstance'],
      message: `« ${skill.id} (${skill.spec}) » : la spécialisation de l’instance (« specFromInstance ») et « skill.spec » désignent toutes deux la spécialisation.`,
    });
  }
}), {
  ...META_DU_TEST_VISE,
  characteristic: { label: 'Caractéristique' },
  specFromInstance: { label: 'Spécialisation de l’instance' },
  when: { label: 'Condition' },
  manual: { label: 'Manuel' },
  circonstance: { label: 'Circonstance' },
  arme: { label: 'Arme employée' },
  contre: { label: 'Opposé à', hint: 'La Compétence du Test auquel celui-ci s’oppose' },
  etat: { label: 'État à retirer' },
  groupeDeLInstance: { label: 'Groupe de l’instance', hint: 'L’interlocuteur, ou la source de la Psychologie, est du Groupe de la spécialisation' },
  sensDeLInstance: { label: 'Sens de l’instance' },
  menaceDeLInstance: { label: 'Menace de l’instance' },
  apresLUsage: { label: 'Après l’usage de séance', hint: 'Compte une fois l’usage de séance du Talent pris' },
  siAugmentee: { label: 'Compétence augmentée', hint: 'Compte si le porteur a une Augmentation au moins dans la Compétence du Test' },
  donne: { label: 'Donne', hint: 'Absent : le DR par Niveau de la règle « Niveaux d’un Talent »' },
  jusqua: { label: 'Dispense jusqu’à', hint: 'Absent : quelle que soit la Difficulté' },
});

const talentTestSchema = nommerChamps(z.strictObject({
  raw: z.string().optional(),
  matches: z.array(testMatchSchema),
}), { raw: { label: 'Texte source' }, matches: { label: 'Correspondances' } });

// ── CombatFeature (src/engine/combatFeatures/types.ts) — PROMU dans `grammaire/valeurs/combat.ts` (#563, SOURCE
// UNIQUE) : `combatFeatureSchema` importé ci-dessus ; `variantOf` est composé par la fabrique.

/** Champs qu'une variante de `talents.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`entreeDe`, `collectionDuCatalogue`). #563 #1816 */
export const VARIANT_RESOLVED_FIELDS = ['desc', 'descRef', 'source', 'maison', 'test', 'max', 'combat', 'chefDeGuerre', 'effects', 'passive', 'aura', 'passiveParSpec', 'confereTrait', 'identite', 'rachat', 'colereAuRachat', 'incompatible', 'size', 'metierIllegal'] as const;

const doc = document(
  'talents',
  famille,
  {
    max: z.union([nommerNoeud(z.number(), { label: 'nombre' }), termeBonusDe, maxiParSpecialisation, maxiSortsDuDomaine]).nullable(),
    test: talentTestSchema.nullable(),
    /** DPG 21 l.37 */
    races: refs('race').optional(),
    /** DPG 32 l.17 */
    secretDuMetier: z.literal(true).optional(),
    editionExclusive: z.literal(true).optional(),
    specs: specsSchema.optional(),
    size: sizeCategorySchema.optional(),
    specsSource: specsSourceSchema.optional(),
    /** EDOC 084 l.119-141 ; #3045 */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    grantSpecGroups: z.literal(true).optional(),
    /** LDB 46 l.180 ; VDM 10 l.190-192 */
    grantsArcaneDomain: z.literal(true).optional(),
    specsOpen: z.boolean().optional(),
    /** LDB 10 l.80, l.309 ; HEPG 29 l.9-11 ; LDB 43 l.129 ; LDB 48 l.227 */
    sansSpecialisation: z.literal(true).optional(),
    /** LDB 10 l.504, l.546 */
    confereTrait: ref('trait').optional(),
    /** LDB 10 l.568 ; CRB 021 l.574-576 */
    identite: enumNomme({ testsSociaux: 'aux Tests sociaux', interlude: 'aux Tests sociaux, à la banque et aux Revenus' }).optional(),
    /** CRB 021 l.35, l.81, l.171, l.350, l.470, l.746 */
    rachat: z.number().int().min(1).optional(),
    /** Le porteur qui se défait du Talent prend la Colère des dieux. CRB 021 l.81, l.350 */
    colereAuRachat: z.literal(true).optional(),
    /** `elanEnJeu` n'y est admise qu'aux déclencheurs qui la posent (`DECLENCHEURS_DE_L_ELAN_EN_JEU`, `affinerEntree`). */
    effects: z.array(mecaniqueDe({ 'condition.elanEnJeu': 'admis', ...REGIMES_DES_EFFETS_DECLENCHES }).triggeredEffect).optional(),
    /** Désignateur : `careerSkillAdditions` (`engine/talentEffects.ts`), la spec du Talent porteur. */
    passive: passifsDe(mecaniqueDe({ 'grantCareerSkill.skill': 'specOuChoixFacultatifs' }).gameOp).optional(),
    /** HEPG 45 l.55, l.69, l.77 */
    offres: offresDuCatalogueSchema.optional(),
    /** HEPG 19 l.25, l.27 ; HEPG 20 l.24-26 */
    passiveParSpec: listeSansCle(z.array(passifsDUneSpecSchema).min(1)).optional(),
    /** ADE3 71 l.11 ; DPG 21 l.117 */
    aura: champsDAura(passifsDe()).optional(),
    combat: combatFeatureSchema.optional(),
    /** CRB 021 l.720 */
    chefDeGuerre: chefDeGuerreSchema.optional(),
    /** LDB 10 l.313 ; CRB 021 l.203 */
    destinee: destineeDuTalentSchema.optional(),
    surincantation: surincantationDuDomaineSchema.optional(),
    /** CRB 021 l.81, l.350, l.394 */
    incompatible: incompatibleSchema.optional(),
    /** CRB 021 l.169-171 */
    metierIllegal: metierIllegalSchema.nullable().optional(),
    // Contenu de RÉFÉRENCE (PNJ/campagne, RAW cité par entrée) : hors graphe d'obtenabilité (#326).
    codexOnly: z.literal(true).optional(),
    /** HEPG 38 l.15, l.21 */
    ...champsDAccesDuPorteur,
    /** Exigé, nullable, d'un talent à `effects` (`affinerEntree`). */
    rendu: ref('rendu').nullable().optional(),
    ...champsDeMarqueFacultative,
  },
  {
    ...META_DE_L_ACCES,
    max: { label: 'Maximum', hint: 'Nombre maximum d’achats du Talent' },
    test: { label: 'Test associé', hint: 'Compétence/Caractéristique/spécialisation dont le Talent modifie le jet' },
    editionExclusive: { label: 'Propre à son édition', hint: 'Seule l’édition du livre source propose ce Talent en Apprentissage.' },
    races: { label: 'Races', hint: 'Seules ces races l’apprennent ; vide : toutes' },
    secretDuMetier: { label: 'Secret du métier', hint: 'Un tuteur ne l’enseigne qu’à qui porte ou a porté une Carrière qui l’ouvre' },
    specs: { label: 'Spécialisations', hint: 'Liste fermée de spécialisations proposées' },
    size: { label: 'Taille requise' },
    rachat: { label: 'PX pour s’en défaire', hint: 'Absent : le Talent ne se quitte pas' },
    colereAuRachat: { label: 'Colère des dieux à l’abandon', hint: 'Un jet sur la table de la Colère des dieux' },
    specsSource: { label: 'Registre de spécialisations' },
    grantGroups: { label: 'Groupes accordés' },
    grantSpecGroups: {
      label: 'Groupes de la spécialisation',
      hint: 'La spécialisation nomme une entrée du registre (culte, Domaine) dont les Groupes sont accordés au porteur',
    },
    grantsArcaneDomain: { label: 'Ouvre un Domaine arcanique' },
    specsOpen: { label: 'Spécialisation ouverte' },
    sansSpecialisation: { label: 'Se tient aussi sans Spécialisation', hint: 'Talent que l’on prend aussi sans nommer de Spécialisation' },
    confereTrait: { label: 'Trait conféré', hint: 'Trait de créature que le Talent confère, sa spécialisation en argument' },
    identite: { label: 'Identité d’emprunt', hint: 'Sa spécialisation est une Carrière dont le porteur prend le Statut ; chaque Niveau en désigne une autre' },
    effects: { label: 'Effets déclenchés' },
    passive: {
      label: 'Effets passifs',
      inverseCodex: { operations: { grantCareerSkill: 'skill', grantTalent: 'talent', grantCareerTalent: 'talent', ouvrirDesTalents: 'talent' } },
    },
    passiveParSpec: { label: 'Effets passifs par spécialisation', hint: 'Joués par le seul porteur de l’une de ces spécialisations' },
    aura: { label: 'Aura', hint: 'Effets passifs que le Talent projette autour de son porteur, leur montant multiplié par le Niveau' },
    combat: {
      label: 'Fonction de combat',
      hint: 'Capacité de combat à laquelle le Talent se rattache (parade, initiative, avantage de groupe…)',
    },
    chefDeGuerre: { label: 'Chef de guerre', hint: 'Forme `resiste` : les alliés commandés résistent à une Psychologie par le Commandement du porteur ; forme `niveauAuDR` : les alliés en vue ajoutent son Niveau au DR d’un Test de la Caractéristique nommée' },
    destinee: { label: 'Destinée', hint: 'Le Talent prédit la mort de son porteur, et ce que rapporte une mort conforme' },
    offres: { label: 'Offres', hint: 'Ce que le porteur peut entreprendre hors combat' },
    surincantation: { label: 'Options de Surincantation', hint: 'Options que le Talent ouvre aux sorts d’un Domaine' },
    incompatible: metaDIncompatible,
    metierIllegal: { label: 'Métier illégal', hint: 'Présent : le Talent ajoute aux Revenus et coûte un Échelon de Statut devant qui n’est pas du milieu' },
    codexOnly: { label: 'Codex seulement', hint: 'Jamais proposé à l’achat/création (PNJ/campagne)' },
    rendu: { label: 'Rendu du geste', hint: 'Rendu dont l’impact joue sous la vignette du geste (`rendus.json`) ; vide : la vignette seule' },
    ...META_DE_LA_MARQUE,
  },
  {
    codex: { keys: ['talents'] },
    edit: { dataset: 'talents' },
  },
  // `specsOpen` et `sansSpecialisation` : lus par `entreeOuverte` et `admiseSansSpecialisation` (`catalogue/marqueurs.ts`) ;
  // `destinee`, par `chargeDuTalent` (`grammaire/reference.ts`).
  {
    exiges: ['source'], variantes: VARIANT_RESOLVED_FIELDS, espace: { marqueurs: ['specsOpen', 'sansSpecialisation', 'destinee'] },
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      refuserLAccesMuet(v, ctx, 'un Talent');
      type ASpecs = {
        specs?: { id: string }[]; test?: { matches?: { skill?: { id: string }; specFromInstance?: boolean }[] } | null; passiveParSpec?: { specs: string[] }[];
      };
      const { specs, test, passiveParSpec } = v as ASpecs;
      passiveParSpec?.forEach((p, i) => p.specs.forEach((id, j) => {
        if (!specs?.some((s) => s.id === id)) ctx.addIssue({ code: 'custom', path: ['passiveParSpec', i, 'specs', j], message: `« ${id} » n’est aucune spécialisation de ce Talent.` });
      }));
      const jouee = test?.matches?.find((m) => m.specFromInstance)?.skill;
      if (specs?.length && jouee) {
        ctx.addIssue({ code: 'custom', path: ['specs'], message: `Sa spécialisation est celle de « ${jouee.id} » : « specsSource » en lit la liste, « specs » la recopierait.` });
      }
      type ALanceur = { combat?: { castingKind?: string; apprentissage?: unknown } };
      for (const { combat } of [v as ALanceur, ...((v as { variants?: ALanceur[] }).variants ?? [])]) {
        if ((combat?.castingKind === 'mineure' || combat?.castingKind === 'arcane') && !combat.apprentissage) {
          ctx.addIssue({ code: 'custom', path: ['combat', 'apprentissage'], message: 'Un Talent de Magie mineure ou des Arcanes donne le prix de ses Sorts (LDB 10 l.679-685, l.711).' });
        }
      }
      exigerLeRenduDuGeste(v as EntreeAGeste, ctx);
      type AJouer = { test?: { matches: { manual?: boolean; skill?: { id: string }; characteristic?: string }[] } | null; effects?: unknown; passive?: unknown };
      const base = v as AJouer;
      for (const { test, effects = base.effects, passive = base.passive } of [base, ...((v as { variants?: AJouer[] }).variants ?? [])]) {
        const testes = testesPar([effects, passive]);
        for (const m of test?.matches ?? []) {
          const teste = m.skill?.id ?? m.characteristic;
          if (m.manual && teste && testes.includes(teste)) ctx.addIssue({ code: 'custom', path: ['test'], message: `« ${teste} » : un effet du Talent jette ce Test, sa ligne « Tests » nomme son contexte au lieu de « Manuel » (#6817).` });
        }
      }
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
