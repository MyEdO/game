import { joueLObjetVise } from '../../../../engine/faitsDOp';
import { nommerChamps, variante } from '../../grammaire/meta';
/**
 * Schéma de `spells.json`, d'où dérivent `SpellData` (`src/data/index.ts`), `SpellRange`/`SpellTarget`
 * (`src/engine/spellRange.ts`) et `SpellDuration` (`src/engine/spellDuration.ts`) ; ses formules sont
 * `Formula` (`src/engine/ops/formules.ts`).
 * `effects` (`Flow<EffectOp>`) : MÊME algèbre que talents/etats (`engine/flowCore.ts`), PROMUE dans
 * `grammaire/mecanique/declarationsRecursives.ts` (`mecaniqueDe`), `grammaire/mecanique/opsRecursives.ts` (`conditionSurLaVue`) et `grammaire/valeurs/formules.ts` (`formulaSchema`).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { perSLSchema } from '../../grammaire/valeurs/plages';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { enumNomme, coeurSchema } from '../../grammaire/valeurs/enums';
import { castingKindSchema, castingNumberModSchema } from '../../grammaire/valeurs/incantation';
import { deDeTirageSchema } from '../../grammaire/valeurs/des';
import { armourBypassSchema, sujetDuJetSchema, objetsDuPrixSchema, cibleObjetSchema } from '../../grammaire/mecanique/valeursDOp';
import { portesSansDuree, REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { triggeredEffectSchema, mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { conditionAuxKinds, conditionSurLaVue } from '../../grammaire/mecanique/conditions';
import { impactDiffereSchema, souffleDuSortSchema, voisinsDuProjectileSchema } from '../../grammaire/projectile';
import { ref, refs } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { clausesDOption } from '../../../../engine/overcast';
import { cibleLue, opsRetenues, type Condition } from '../../../../engine/flowCore';
import { ancreDeLaZdE, murDuSort } from '../../../../engine/spellRange';
import {
  effetsDeSortSchema,
  refuserLesPosesEnTrop,
  spellRangeSchema,
  spellTargetSchema,
  surincantationSchema,
  degatsContreSchema,
  partDeSortSchema,
} from '../../grammaire/sort';
import { hitLocationSchema } from '../../grammaire/valeurs/armure';
import { spellDurationSchema } from '../../grammaire/valeurs/plages';
import { CIBLE_D_APPARTENANCE } from '../../grammaire/sousListes';
import { creaturesDuGroupeSchema } from '../../grammaire/mecanique/fabrique';
import {
  familierDuRituelSchema,
  niSousConditionSchema,
  prealableDuRituelSchema,
  recherchesDuRituelSchema,
  sorteDuRituelSchema,
  traitOffertSchema,
} from '../../grammaire/familierDuRituel';
import { spellOps } from '../../../../engine/flowCore';
import { avecUnBienDeLaCibleSchema } from '../../grammaire/sort';

export const file = 'spells.json';
export const famille = 'entite';

/** Ce que lit la Condition de lancement d'un sort : la vue du lanceur et de la cible, le lieu où ils se tiennent, la fiche de la
 *  cible et l'heure (`refusSelonLaCible`, `noyau/combat/incantation.ts`). LDB 43 l.115 ; DSLF 024 l.13 */
const KINDS_DU_LANCEMENT: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>([
  'always', 'all', 'any', 'not', 'time', 'compare', 'capability', 'has', 'relation', 'casterChaosDomain', 'visiblePassive', 'ouvrage', 'personnageJoueur', 'immunitePsychologique', 'profane',
  'eclairage', 'terrain', 'pleinAir', 'dansLaBrume', 'calculDHumeur', 'milieu', 'phenomene', 'astreVisible', 'environnement', 'engaged', 'regarde', 'hasItem', 'skill', 'talent', 'career', 'species', 'status', 'effetDurable', 'interlude',
]);

/** La Condition que juge le lancement d'un sort. LDB 43 l.115 */
const conditionDeLancementSchema = conditionAuxKinds(KINDS_DU_LANCEMENT, (hors) => `Condition de lancement « ${hors.join(' », « ')} » : elle lit un état qu’un lancement ne porte pas.`);

/** Le Flow de l'échec d'un sort ou d'un temps du Rituel, joué par le walker de combat, en combat comme hors combat. */
const flowHorsDuLancer = mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow;

/** VDM 12 l.19-35 */
const ritualSchema = nommerChamps(z.strictObject({
  /** VDM 12 l.23 */
  type: z.string(),
  /** VDM 12 l.56 ; LDB 50 ; LDB 47 l.307 */
  domains: refs('domain'),
  /** Le NI lu sur la créature du Rituel (`creature`). VDM 12 l.207, l.260, l.350 */
  cnFrom: formuleSansTirageSchema.optional(),
  /** La créature que vise ou nomme le Rituel, choisie avant tout paiement. VDM 12 l.211, l.260, l.354 */
  creature: creaturesDuGroupeSchema.optional(),
  /** VDM 12 l.25 */
  xp: z.number(),
  /** VDM 12 l.40 */
  reduced: nommerChamps(z.strictObject({
    domains: refs('domain'),
    /** VDM 12 l.40 */
    chaosMagic: z.literal(true).optional(),
    cn: z.number(),
    xp: z.number(),
  }), {
    domains: { label: 'Domaines' },
    chaosMagic: { label: 'Magie du Chaos' },
    cn: { label: 'Seuil d’incantation' },
    xp: { label: 'Points d’Expérience' },
  }).optional(),
  /** Rubrique **Composants** (`VDM 12 l.27`) VERBATIM ; absente, comme les trois suivantes, d'un Rituel que rend son `descRef`. */
  components: z.string().optional(),
  /** Rubrique **Conditions** (`VDM 12 l.29`) VERBATIM. */
  conditions: z.string().optional(),
  /** Rubrique **Sacrifices** (`VDM 12 l.31`) VERBATIM. */
  sacrifices: z.string().optional(),
  /** Rubrique **Conséquences** (`VDM 12 l.33`) VERBATIM. */
  consequences: z.string().optional(),
  /** Le Rituel vise une bête de son lanceur, en harmonie avec lui : celle que déclare l'`harmonie` de ce Trait (son Groupe,
   *  son prérequis, sa durée). Absent : le Rituel vise son lanceur. ADE3 70 l.7, l.15 */
  beteEnHarmonie: ref('trait').optional(),
  /** Le modificateur du NI, appliqué une fois par bête vivante du lanceur qui porte déjà le Trait que lie le Rituel
   *  (`lierLaBete`). ADE3 70 l.23 */
  niParBeteLiee: castingNumberModSchema.optional(),
  /** Les modificateurs du NI là où leur Condition tient, au début du Rituel. VDM 12 l.181, l.370 */
  niMods: z.array(niSousConditionSchema(conditionDeLancementSchema)).min(1).optional(),
  /** VDM 12 l.211 */
  portail: z.literal(true).optional(),
  familier: familierDuRituelSchema.optional(),
  /** VDM 12 l.86-103 */
  sortes: z.array(sorteDuRituelSchema(spellDurationSchema, effetsDeSortSchema)).min(2).optional(),
  /** VDM 12 l.112-133, l.160-173 */
  traits: listeSansCle(z.array(traitOffertSchema).min(1)).optional(),
  /** Joués dans l'ordre après le paiement. VDM 12 l.211, l.234 */
  prealables: listeSansCle(z.array(prealableDuRituelSchema).min(1)).optional(),
  recherches: recherchesDuRituelSchema.optional(),
  /** VDM 12 l.27 */
  composants: objetsDuPrixSchema.optional(),
  /** Des bêtes du lanceur mises à mort au début, dont les Blessures valent le NI. VDM 12 l.27, l.264 */
  carnage: z.literal(true).optional(),
  /** VDM 12 l.31 */
  sacrifice: flowHorsDuLancer.optional(),
  /** VDM 12 l.183 */
  heuresDePreparation: deDeTirageSchema.optional(),
  /** Joué avant chaque Test de Focalisation du Rituel. VDM 12 l.60 */
  chaqueRound: flowHorsDuLancer.optional(),
}), {
  type: { label: 'Type' },
  domains: { label: 'Domaines' },
  cnFrom: { label: 'Seuil d’incantation lu sur la créature', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  creature: { label: 'Créature du Rituel' },
  xp: { label: 'Points d’Expérience' },
  reduced: { label: 'Réduit' },
  components: { label: 'Composants' },
  conditions: { label: 'Conditions' },
  sacrifices: { label: 'Sacrifices' },
  consequences: { label: 'Conséquences' },
  beteEnHarmonie: { label: 'Bête visée, par son Trait d’harmonie' },
  niParBeteLiee: { label: 'Modificateur du NI par bête déjà liée' },
  niMods: { label: 'Modificateurs du NI selon le lieu' },
  portail: { label: 'Vise un accès', hint: 'Choisi avant sa créature, qui se tient au-delà ; ses zones en gardent le seuil' },
  familier: { label: 'Familier créé', hint: 'Choix du Rituel qui crée un familier, posés avant tout paiement' },
  sortes: { label: 'Sortes au choix', hint: 'Choisie avant tout paiement ; ce qu’une sorte ne déclare pas est celui du Rituel' },
  traits: { label: 'Traits offerts', hint: 'Deux lignes du même Trait s’excluent ; à une créature invoquée, les seuls Traits facultatifs de sa fiche' },
  prealables: { label: 'Tests préalables', hint: 'Manqué, l’un d’eux arrête le Rituel sans ses conséquences' },
  recherches: { label: 'Recherches préalables' },
  composants: { label: 'Composants consommés' },
  carnage: { label: 'Vies à prendre', hint: 'Des bêtes du lanceur, dont les Blessures valent ensemble le Seuil d’incantation' },
  sacrifice: { label: 'Sacrifice au début' },
  heuresDePreparation: { label: 'Heures de préparation', hint: 'Passées avant le premier tour, hors d’une Activité' },
  chaqueRound: { label: 'Épreuve de chaque Round' },
});

// ── Champs d'où dérive SpellData (src/data/index.ts) ───────────────────────────────────────────────────────────────
/** Champs PROPRES d'une entrée de `spells.json` — l'enveloppe (id/label/desc/source/alsoIn/variants)
 *  est posée par `document()`. */
const champs = {
  /** VDM */
  ecole: z.string(),
  subType: z.string().nullable(),
  domain: ref('domain').optional(),
  /** LDB 47 l.307 ; VDM 11 l.5-7. MyEdO/game#5868 */
  commun: z.literal(true).optional(),
  /** HEPG 37 l.5 */
  ventsDeMagie: refs('domain', { min: 2 }).optional(),
  /** Lustria 53 l.136 */
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
  /** VDM 12 l.5 ; VDM 76 l.22-23 ; VDM 93 l.27 */
  isRitual: z.boolean().optional(),
  /** VDM 12 l.19-35 */
  ritual: ritualSchema.optional(),
  /** `runique` : DPG 34 l.441-443 */
  famille: castingKindSchema,
  cn: z.number().nullable(),
  /** VDM 98 l.37 */
  parts: z.array(partDeSortSchema).length(2).optional(),
  range: spellRangeSchema.nullable(),
  target: spellTargetSchema.nullable(),
  duration: spellDurationSchema.nullable(),
  /** CRB 072 l.124-128 */
  avecUnBienDeLaCible: avecUnBienDeLaCibleSchema.optional(),
  missile: z.boolean().optional(),
  /** LDB 48 l.421 ; LDB 50 l.71 */
  damage: formuleSansTirageSchema.optional(),
  /** HEPG 42 l.151 */
  degatsContre: degatsContreSchema.optional(),
  /** LDB 51 l.17 */
  damageParDR: perSLSchema.optional(),
  bypass: armourBypassSchema.optional(),
  /** LRCC 23 l.257 */
  bonusFromBypass: z.literal(true).optional(),
  ignoreBE: z.boolean().optional(),
  /** ADE II 21-22 */
  severiteDesCritiques: z.number().int().positive().optional(),
  /** LDB 48 l.580 ; CRB 071 l.127 */
  missileContre: conditionSurLaVue('Cibles du projectile').optional(),
  /** LDB 48 l.250 ; CRB 071 l.207 */
  voisins: voisinsDuProjectileSchema.optional(),
  /** CRB 071 l.65 */
  localisationAuChoix: z.literal(true).optional(),
  /** TT 11 l.346 */
  localisation: hitLocationSchema.optional(),
  /** LDB 48 l.421 ; VDM 33 l.84 ; CRB 071 l.444 */
  cibleObjet: cibleObjetSchema.optional(),
  impactDiffere: impactDiffereSchema.optional(),
  /** Le Sort joué sur le lanceur à la place de l'Incantation Imparfaite. TOS 28 l.33 */
  imparfaite: ref('spell').optional(),
  breathAttack: souffleDuSortSchema.optional(),
  /** LDB 51 l.17 */
  breathType: ref('breathType').optional(),
  opposed: nommerChamps(z.strictObject({
    ...sujetDuJetSchema.shape,
    /** Évaluée par cible, lanceur et cible : fermée, la cible ne s'oppose pas (`oppositionDue`, `contactDuSort.ts`). #6035 */
    garde: conditionSurLaVue('Cibles qui s’opposent').optional(),
  }), { skill: { label: 'Compétence' }, characteristic: { label: 'Caractéristique' }, garde: { label: 'Cibles qui s’opposent' } }).optional(),
  /** CRB 071 l.87 */
  contactALaMain: z.literal(true).optional(),
  /** #3666 */
  titreVO: z.string().optional(),
  livreVO: ref('book').optional(),
  effects: effetsDeSortSchema.optional(),
  /** VDM 12 l.33 ; LDB 43 l.91 ; EDOC 103 l.66, EDOC 104 l.128 */
  echec: flowHorsDuLancer.optional(),
  /** LDB 43 l.91, l.115 ; VDM 11 l.63 */
  conditionDeLancement: conditionDeLancementSchema.optional(),
  /** LDB 42 l.86 ; EDOC 103 l.109 */
  once: enumNomme({ parCible: 'Une fois par cible', parDomaine: 'Une fois par cible et par Domaine' }).optional(),
  /** Joués quand l'événement est causé par ce sort, ou vécu par qui porte un État dû à lui, Instantané compris, le lanceur pour
   *  référent (`declenchesDesSorts`). EDOC 104 l.52 ; VDM 63 l.267 */
  declenches: z.array(triggeredEffectSchema).min(1).optional(),
  /** LDB 47 l.17 */
  surincantation: surincantationSchema.optional(),
  /** LDB 46 l.122 ; LRCC 23 l.361 */
  plusieursExemplaires: z.union([
    variante('Sans borne', z.literal(true)),
    variante('Au plus (lu sur le lanceur)', formuleSansTirageSchema),
  ]).optional(),
  /** VDM 45 l.131 */
  unSeulParCible: z.literal(true).optional(),
  /** Lustria 35 l.135 ; HEPG 46 l.121 */
  indissipable: z.literal(true).optional(),
  editionExclusive: z.literal(true).optional(),
  /** #7492 */
  coeur: coeurSchema.optional(),
  /** LDB 48 l.586 ; CRB 071 l.507 */
  protection: z.literal(true).optional(),
};

/** Champs qu'une variante de `spells.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`findSpellById`, `entreeDe`) ; un champ n'entre dans la liste qu'une fois exercé par une donnée réelle. #729 */
export const VARIANT_RESOLVED_FIELDS = ['desc', 'descRef', 'source', 'cn', 'range', 'target', 'duration', 'avecUnBienDeLaCible', 'missile', 'damage', 'damageParDR', 'bypass', 'ignoreBE', 'voisins', 'localisationAuChoix', 'cibleObjet', 'impactDiffere', 'imparfaite', 'breathAttack', 'effects', 'surincantation', 'contactALaMain', 'opposed', 'declenches', 'conditionDeLancement', 'maison'] as const;

/** La Durée porte-t-elle le « + » de fin ? LDB 47 l.309 */
const ajoutDeDuree = (d: object | null | undefined): boolean => !!d && 'plus' in d && d.plus !== undefined;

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
    domain: { label: 'Domaine', inverseCodex: true, hint: 'Domaine arcanique ou de culte auquel le sort appartient' },
    commun: { label: 'Sort d’Arcane commun', hint: 'Ouvert au Talent Magie des Arcanes de tout Domaine' },
    onlyGroups: { label: 'Groupes autorisés', hint: 'Présent : seuls leurs membres apprennent ce Sort' },
    ventsDeMagie: { label: 'Vents réunis', inverseCodex: true, hint: 'Les Domaines que le lanceur doit tous pratiquer et canaliser ; exclut le Domaine et le Sort d’Arcane commun' },
    isRitual: { label: 'Est un Rituel' },
    ritual: {
      label: 'Rubriques de Rituel',
      hint: 'Rubriques qu’un Rituel imprime en plus d’un Sort : Type, Domaines, PX d’apprentissage, Composants, Conditions, Sacrifices, Conséquences — plus le NI porté par la cible et la Difficulté réduite pour certains Domaines',
    },
    famille: { label: 'Famille de sort', hint: 'Mineure/Arcane/Invocation/Béni/Chaos/Runique — discriminant de logique' },
    cn: { label: 'Niveau d’Incantation' },
    parts: { label: 'Parts de deux lanceurs', hint: 'Deux lanceurs différents l’unissent au même Round, chacun à son Domaine et à son Niveau d’Incantation' },
    range: { label: 'Portée' },
    target: { label: 'Cible' },
    duration: { label: 'Durée' },
    missile: { label: 'Est un projectile magique' },
    damage: { label: 'Dégâts (projectile magique)', hint: 'Bonus additif de Dégâts du projectile magique', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    degatsContre: { label: 'Dégâts contre certaines cibles', hint: 'La première rangée que la cible remplit remplace les Dégâts du projectile magique' },
    damageParDR: { label: 'Dégâts par DR (projectile magique)', hint: 'Dégâts que l’option du Sort ajoute au projectile magique, payés sur le surplus' },
    bypass: { label: 'PA ignorés', hint: 'Les Points d’Armure de la cible que le projectile magique ignore : un nombre, ou une matière' },
    bonusFromBypass: { label: 'PA ignorés ajoutés aux Dégâts', hint: 'Les Points d’Armure que le projectile magique ignore s’ajoutent à ses Dégâts' },
    ignoreBE: { label: 'Ignore le Bonus d’Endurance', hint: 'Le projectile magique ignore le Bonus d’Endurance de la cible' },
    severiteDesCritiques: { label: 'Ajout au Tableau des Critiques', hint: 'Ce que le projectile magique ajoute au jet du Tableau des Critiques de la Blessure critique qu’il inflige' },
    missileContre: { label: 'Projectile contre', hint: 'Les cibles que le projectile magique frappe ; les autres ne subissent que les effets du sort' },
    voisins: { label: 'Autres cibles de la Zone', hint: 'Ce que subissent les autres cibles de la Zone d’Effet, à la place de la cible' },
    localisationAuChoix: { label: 'Localisation au choix', hint: 'Le lanceur choisit la Localisation touchée' },
    localisation: { label: 'Localisation touchée', hint: 'Celle que le projectile magique frappe toujours' },
    cibleObjet: { label: 'Objet visé', hint: 'Les objets de la cible parmi lesquels le lanceur choisit ; un Projectile magique ne la frappe que si elle porte l’objet sur elle' },
    imparfaite: { label: 'Sort de son Incantation Imparfaite', hint: 'Joué sur le lanceur à la place d’un tirage sur la table' },
    impactDiffere: { label: 'Impact différé', hint: 'Le projectile magique tombe à la fin d’un Round suivant, là où un Test le guide' },
    breathAttack: { label: 'Sort Souffle', hint: 'Délégué à l’attaque de zone du Trait Souffle, au Type du Domaine du lanceur sans Type fixé' },
    breathType: { label: 'Type de Souffle fixé', hint: 'Type de Souffle du sort Souffle, à la place de celui du Domaine du lanceur' },
    opposed: { label: 'Test opposé', hint: 'Le sort exige un Test de résistance de la cible' },
    contactALaMain: { label: 'Contact de la main', hint: 'Le Sort ne se transmet que par la main, jamais par un objet tenu' },
    titreVO: { label: 'Titre VO', hint: 'Titre VO d’un sort qu’un livre fan traduit : sa VF officielle le remplacera' },
    livreVO: { label: 'Livre VO', hint: 'Livre VO que le livre fan nomme pour ce sort' },
    effects: { label: 'Effets déclenchés' },
    echec: { label: 'Effets de l’échec', hint: 'Joués quand le Test d’Incantation ou de Prière échoue, jamais quand un Contre-sort dissipe le sort ; les conséquences d’un Rituel' },
    avecUnBienDeLaCible: { label: 'Avec un bien de la cible', hint: 'Portée et Durée du Sort quand son lanceur porte une chose qui vient de la cible ; il n’a plus à la voir' },
    conditionDeLancement: { label: 'Condition de lancement', hint: 'Fermée, le sort ne se lance pas ; elle lit le lanceur, la cible et le lieu' },
    once: { label: 'Usage unique', hint: 'Une cible qui l’a déjà subi ne peut plus en être la cible' },
    declenches: { label: 'À la suite du sort', hint: 'Effets joués quand le sort, ou un État qu’il a posé, réduit à 0 Blessure, tue ou fait muter' },
    surincantation: { label: 'Options de Surincantation', hint: 'Bénéfices à prix fixe en DR que la description du sort offre, par groupe de même condition et de même prix' },
    plusieursExemplaires: { label: 'Plusieurs exemplaires', hint: 'Son texte permet de le relancer tant qu’il est actif' },
    unSeulParCible: { label: 'Un seul par cible', hint: 'Son lanceur ne peut pas viser une cible qui le porte déjà de lui' },
    indissipable: { label: 'Ne se dissipe pas', hint: 'Aucune Dissipation ne le vise ; la météo qu’il impose n’est pas magique' },
    protection: { label: 'Sort de protection', hint: 'Sort qui garde des coups, des tirs ou de la magie : ce que lisent les attributs de Domaine' },
    editionExclusive: { label: 'Propre à son édition', hint: 'Seule l’édition du livre source offre ce Sort.' },
    coeur: { label: 'Cœur de règles', hint: 'Le cœur de partie sous lequel le Sort est offert, quand son livre ne le dit pas ; vide = celui de son livre' },
  },
  {
    codex: { keys: ['spells'] },
    edit: { dataset: 'spells' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: VARIANT_RESOLVED_FIELDS,
    nullables: ['damageParDR', 'surincantation', 'opposed', 'maison'],
    espace: { discriminant: 'famille', marqueurs: ['cn'] },
    /** LDB 48 l.493 */
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree.superRefine((v, ctx) => {
        type Duree = { duration?: { kind?: string } | null; effects?: unknown };
        const e = v as Duree & { isRitual?: boolean; surincantation?: z.output<typeof surincantationSchema>; variants?: Duree[] };
        const options = (e.surincantation ?? []).flatMap((groupe, i) =>
          (groupe.options ?? []).map((option, j) => ({ ...option, chemin: ['surincantation', i, 'options', j] })));
        refuserLesPosesEnTrop(ctx, ['surincantation'], e.effects, options);
        if ((v as { breathType?: unknown }).breathType !== undefined && !(v as { breathAttack?: true }).breathAttack) {
          ctx.addIssue({ code: 'custom', path: ['breathType'], message: 'un Type de Souffle fixé exige un Sort Souffle (« breathAttack »).' });
        }
        const { cibleObjet } = v as { cibleObjet?: unknown };
        for (const forme of [e, ...(e.variants ?? [])]) {
          if (cibleObjet === undefined && !opsRetenues(forme.effects, joueLObjetVise).next().done) ctx.addIssue({ code: 'custom', path: ['cibleObjet'], message: 'une op qui joue l’objet visé exige le filtre des objets visés (« cibleObjet »).' });
        }
        const { ritual, descRef } = v as { ritual?: z.output<typeof ritualSchema>; descRef?: unknown };
        for (const rubrique of ['components', 'conditions', 'sacrifices', 'consequences'] as const) {
          if (ritual && ritual[rubrique] === undefined && descRef === undefined) ctx.addIssue({ code: 'custom', path: ['ritual', rubrique], message: 'une rubrique ne manque qu’au Rituel que rend son « descRef ».' });
        }
        if (ritual?.cnFrom !== undefined && (ritual.creature === undefined || (v as { cn?: unknown }).cn !== null)) {
          ctx.addIssue({ code: 'custom', path: ['ritual', 'cnFrom'], message: 'un NI lu sur la créature exige cette créature (« creature ») et aucun NI chiffré (« cn »).' });
        }
        if (ritual?.niParBeteLiee && opsRetenues(e.effects, (n) => n.op === 'lierLaBete').next().done) {
          ctx.addIssue({ code: 'custom', path: ['ritual', 'niParBeteLiee'], message: 'le NI par bête déjà liée exige l’op « lierLaBete » qui nomme le Trait du lien.' });
        }
        if (ritual && (ritual.familier !== undefined) === opsRetenues(e.effects, (n) => n.op === 'naitreLeFamilier').next().done) {
          ctx.addIssue({ code: 'custom', path: ['ritual', 'familier'], message: 'les choix d’un familier (« familier ») et l’op « naitreLeFamilier » vont ensemble.' });
        }
        // MyEdO/game#5868
        const s = v as { commun?: true; famille?: string; domain?: unknown; ritual?: unknown; ventsDeMagie?: unknown };
        if (s.ventsDeMagie && (s.famille !== 'arcane' || s.domain !== undefined || s.commun || s.ritual !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['ventsDeMagie'], message: 'un Sort à plusieurs Vents est de la famille « arcane », sans Domaine propre, ni commun, ni rubriques de Rituel.' });
        }
        const { parts, cn } = v as { parts?: { id: string }[]; cn?: number | null };
        if (parts && (cn !== null || parts[0].id === parts[1].id)) {
          ctx.addIssue({ code: 'custom', path: ['parts'], message: 'les parts d’un Sort uni ont deux Domaines différents et portent seules son Niveau d’Incantation.' });
        }
        if (s.commun && (s.famille !== 'arcane' || s.domain !== undefined || s.ritual !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['commun'], message: 'un Sort d’Arcane commun est de la famille « arcane », sans Domaine ni rubriques de Rituel.' });
        }
        const { conditionDeLancement: lancement, once } = v as { conditionDeLancement?: Condition; once?: string };
        const ancre = ancreDeLaZdE(v as Parameters<typeof ancreDeLaZdE>[0]);
        if (lancement && ancre === 'point' && cibleLue(lancement) === 'corps') {
          ctx.addIssue({ code: 'custom', path: ['conditionDeLancement'], message: 'un sort qui vise un point n’a pas de cible : sa Condition de lancement lit le lanceur ou le lieu.' });
        }
        if (once && (ancre === 'point' || ancre === 'caster')) {
          ctx.addIssue({ code: 'custom', path: ['once'], message: 'un sort à usage unique désigne sa cible : sans zone à un point ni au lanceur.' });
        }
        const { missile, bypass, bonusFromBypass, damageParDR, degatsContre, voisins } = v as { missile?: boolean; degatsContre?: unknown; bypass?: unknown; bonusFromBypass?: true; damageParDR?: z.output<typeof perSLSchema>; voisins?: z.output<typeof voisinsDuProjectileSchema> };
        if (bonusFromBypass && (!missile || bypass === undefined)) {
          ctx.addIssue({ code: 'custom', path: ['bonusFromBypass'], message: 'les PA ajoutés aux Dégâts sont ceux qu’ignore (« bypass ») un Projectile magique (« missile »).' });
        }
        if (voisins?.damage !== undefined && !missile) {
          ctx.addIssue({ code: 'custom', path: ['voisins', 'damage'], message: 'les Dégâts des autres cibles sont ceux d’un Projectile magique (« missile »).' });
        }
        if (damageParDR && (!missile || damageParDR.de !== 'option')) {
          ctx.addIssue({ code: 'custom', path: ['damageParDR'], message: 'des Dégâts par DR sont ceux de l’option (« de: option ») d’un Projectile magique (« missile »).' });
        }
        const { localisation, localisationAuChoix } = v as { localisation?: unknown; localisationAuChoix?: true };
        if (localisation && (!missile || localisationAuChoix)) ctx.addIssue({ code: 'custom', path: ['localisation'], message: 'une Localisation toujours touchée est celle d’un Projectile magique (« missile ») dont le lanceur ne la choisit pas.' });
        if (degatsContre && !missile) ctx.addIssue({ code: 'custom', path: ['degatsContre'], message: 'des Dégâts contre certaines cibles sont ceux d’un Projectile magique (« missile »).' });
        const { range, target, breathAttack } = v as Parameters<typeof ancreDeLaZdE>[0] & { breathAttack?: true };
        // HEPG 42 l.199 : la zone au lanceur se pose à un point
        const pose = (forme: Parameters<typeof ancreDeLaZdE>[0]) => { const a = ancreDeLaZdE(forme); return a === 'caster' ? 'point' : a; };
        for (const { valeursDuSort: sort, ajoute, chemin } of options) {
          const attendre = (quoi: 'zone' | 'targets' | 'duration' | 'longueurM' | 'largeurM' | 'hauteurM', tenu: boolean, valeur: string): void => {
            if (ajoute?.[quoi] !== undefined && !tenu) ctx.addIssue({ code: 'custom', path: [...chemin, 'ajoute', quoi], message: `« ajoute.${quoi} » augmente ${valeur}, que le sort n’a pas sous cette option.` });
          };
          const cible = sort?.target ?? target;
          attendre('zone', cible?.kind === 'area', 'une zone chiffrée');
          const mur = murDuSort(v as Parameters<typeof murDuSort>[0]);
          for (const dimension of ['longueurM', 'largeurM'] as const) attendre(dimension, !!mur, 'une dimension de mur');
          attendre('hauteurM', spellOps(e.effects as Parameters<typeof spellOps>[0], 'caster').some((o) => o.op === 'zone' && o.hauteurM !== undefined), 'la hauteur d’une zone');
          attendre('targets', cible?.kind === 'count', 'un nombre de cibles');
          attendre('duration', [e, ...(e.variants ?? [])].every((forme) => ['rounds', 'clock'].includes((sort?.duration ?? forme.duration ?? e.duration)?.kind ?? '')), 'une Durée chiffrée');
          if (!sort) continue;
          if (pose({ range: sort.range ?? range, target: sort.target ?? target }) !== pose({ range, target })) {
            ctx.addIssue({ code: 'custom', path: [...chemin, 'spell', sort.target ? 'target' : 'range'], message: 'une option garde l’ancrage de la Cible du sort : sans zone, zone à la cible, ou zone au lanceur ou à un point.' });
          }
          if ((sort.damage !== undefined || sort.degatsContre) && (!missile || breathAttack)) {
            ctx.addIssue({ code: 'custom', path: [...chemin, 'spell', sort.damage === undefined ? 'degatsContre' : 'damage'], message: 'les Dégâts d’une option sont ceux d’un Projectile magique (« missile »), hors Souffle.' });
          }
          if (sort.duration && [e, ...(e.variants ?? [])].some((forme) => forme.duration !== undefined && ajoutDeDuree(forme.duration) !== ajoutDeDuree(sort.duration))) {
            ctx.addIssue({ code: 'custom', path: [...chemin, 'spell', 'duration'], message: 'la Durée d’une option garde le « + » de la Durée du sort (« plus ») : l’écrire aux deux, ou à aucune.' });
          }
        }
        // LDB 47 l.338
        for (const porteur of [{ effects: e.effects, chemin: [] }, ...options]) {
          if (!(v as { missile?: boolean }).missile && !opsRetenues(porteur.effects, (n) => n.op === 'chain').next().done) {
            ctx.addIssue({ code: 'custom', path: [...porteur.chemin, 'effects'], message: 'op « chain » : le rebond est celui d’un Projectile magique (« missile »).' });
          }
        }
        const formes = [{ ...e, chemin: [] as (string | number)[] }, ...(e.variants ?? []).map((variante, i) => ({ duration: e.duration, effects: e.effects, ...variante, chemin: ['variants', i] }))];
        // LDB 46 l.106 ; #4995
        const projectile = e as { missile?: boolean; damage?: unknown; breathAttack?: unknown };
        for (const { chemin, ...forme } of formes as ({ chemin: (string | number)[] } & typeof projectile)[]) {
          if (forme.missile && (forme.damage ?? projectile.damage) === undefined && !(forme.breathAttack ?? projectile.breathAttack)) {
            ctx.addIssue({ code: 'custom', path: [...chemin, 'damage'], message: 'un Projectile magique (« missile ») écrit ses Dégâts, « 0 » compris, hors Souffle.' });
          }
        }
        const sousOption = formes.flatMap((forme) => options.map(({ valeursDuSort: sort, remplace, effects, chemin }) => ({
          duration: sort?.duration ?? forme.duration, effects: [sort?.duration && !remplace ? forme.effects : undefined, effects], chemin,
        })));
        for (const forme of [...formes, ...sousOption]) {
          if (forme.duration != null && forme.duration.kind !== 'instant' && forme.duration.kind !== 'special') continue;
          const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: [...forme.chemin, 'effects'], message });
          // #6043
          if (!opsRetenues(forme.effects, (n) => n.op === 'atExpiry' && n.durationRounds === undefined).next().done) refuser('op « atExpiry » : un sort sans durée ne s’achève pas, sa fin ne se jouerait jamais.');
          // LRCC 23 l.245 ; VDM 69 l.42 ; un Rituel sans durée pose ses effets à demeure (LSS 55 l.49)
          if (!(e.isRitual && forme.duration == null) && !opsRetenues(forme.effects, (n) => n.op === 'effetsDeclenches' && [n.sansEcheance, n.jusquALaFinDuTourDuPorteur, n.durationRounds, n.durationHours, n.commeLEffet].every((d) => d === undefined)).next().done) refuser('op « effetsDeclenches » : un sort sans durée ne porte ses effets déclenchés à aucun moment, sauf à leur propre échéance.');
          // #1695 ; #6723
          for (const message of portesSansDuree(forme.effects)) refuser(message);
        }
      }), (lire) => {
        const cat = lire.catalogueLu('table');
        // LDB 47 l.17 ; #6288
        return (v, ctx) => {
          const sort = v as Parameters<typeof clausesDOption>[0];
          const clauses = clausesDOption(sort, cat());
          const intervalles = new Set(clauses.filter((c) => c.kind !== 'slThreshold').map((c) => c.every));
          // VDM 27 l.65
          const premiersCrans = new Set([...opsRetenues(sort.effects, (n) => n.kind === 'si')]
            .filter((si) => clausesDOption({ effects: si.alors as (typeof sort)['effects'] }, cat()).some((c) => c.every !== undefined && c.every === (si.condition as { value?: unknown }).value))
            .map((si) => si.condition));
          if (!clauses.length && (v as { surincantation?: { echelle?: true }[] }).surincantation?.some((g) => g.echelle)) {
            ctx.addIssue({ code: 'custom', path: ['surincantation'], message: '« echelle » gouverne l’option « par +N DR » du sort : écrire sa clause (« de: option ») dans les effets, ou retirer « echelle ».' });
          }
          const paliers = clauses.filter((c) => c.kind === 'slThreshold');
          if (intervalles.size + (paliers.some((p) => !premiersCrans.has(p)) ? 1 : 0) > 1) {
            ctx.addIssue({ code: 'custom', path: ['effects'], message: 'un Sort porte une seule clause d’option : des échelles de même intervalle, ou des paliers.' });
          }
          if (paliers.some((p) => p.op !== '>=' || typeof p.value !== 'number')) {
            ctx.addIssue({ code: 'custom', path: ['effects'], message: 'un palier d’option se lit « >= » un nombre de DR.' });
          }
        };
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
