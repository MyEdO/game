import { metaDesChamps, nommerChamps } from '../../grammaire/meta';
/**
 * Schéma de `etats.json`, d'où dérive `EtatData` (`src/data/index.ts`). `effects` (`TriggeredEffect[]`) et
 * son `Flow` récursif : MÊME algèbre que talents.json (`engine/flowCore.ts`), PROMUE dans
 * `grammaire/mecanique/declarationsRecursives.ts` (`flowSchema`/`conditionSchema`/`triggeredEffectSchema`).
 * `icon` et `maison` sont des clés d'ENVELOPPE, posées par la fabrique.
 */
import { z } from 'zod';
import type { Coeur } from '../../../../engine/modeleDeProgression';
import { POLITIQUES_DU_COEUR } from '../../../../engine/politiqueDuCoeur';
import { cibleEtendueSchema, perSLSchema } from '../../grammaire/valeurs/plages';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { formulaSchema } from '../../grammaire/valeurs/formules';
import { gatingDeStatutSchema } from '../../grammaire/valeurs/enums';
import { stakeFormSchema } from '../../grammaire/valeurs/enjeu';
import { document } from '../../grammaire/document';
import { autreSortieSchema, exigenceDeSortieSchema, META_DE_L_EXIGENCE } from '../../grammaire/mecanique/tests';
import { conditionSurLaVue } from '../../grammaire/mecanique/conditions';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { jetSchema, refuserHorsDUneSortie, retireParSoinsSchema } from '../../grammaire/mecanique/valeursDOp';
import { REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { ref, refs } from '../../grammaire/ref';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { champsDeMarque, META_DE_LA_MARQUE } from '../../grammaire/marque';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

export const file = 'etats.json';
export const famille = 'entite';

const recoverSchema = nommerChamps(z.strictObject({
  ...jetSchema.shape,
  opposedBy: z.literal('source').optional(),
  opposedDifficulty: difficultySchema.optional(),
  /** Enjeu du jet de récupération, porté par l'État (patron `ActivityDef.stake`) — lu par `stakeEntry`. */
  stake: z.string(),
  /** Forme déclarée de `enjeu` (garde `stake-form.test.ts`). */
  form: stakeFormSchema,
  /** Pions retirés en plus du premier. Absent : un par DR. CRB 042 l.43 */
  parDR: perSLSchema.optional(),
  /** Pions retirés dès la réussite, avant ceux du DR. Absent : un. MDG 70 l.25 */
  aLaReussite: z.number().int().min(0).optional(),
  /** Le total de DR du Test étendu qui retire l'État entier. MDG 67 l.27 */
  ...cibleEtendueSchema.partial().shape,
  /** Rounds consacrés avant chaque Test. Absent : le Test se joue aussitôt. MDG 70 l.25 */
  rounds: z.number().int().min(1).optional(),
  /** MDG 56 l.135-154 ; MSRC 39 l.255-257 */
  ensuite: opsExecutees().optional(),
  /** SWC 05 l.101 ; EDOC 044 l.103 ; EW 17 l.20 */
  stations: refs('station', { min: 1 }).optional(),
  exige: exigenceDeSortieSchema.optional(),
  /** L'autre Test qui retire l'État entier. EDOC 043 l.47 */
  autrement: autreSortieSchema.optional(),
}), {
  ...metaDesChamps(jetSchema, { exigees: true }),
  opposedBy: { label: 'opposition' },
  opposedDifficulty: { label: 'difficulté de l’opposant', hint: 'Absente : Intermédiaire (LDB 12 l.166)' },
  stake: { label: 'enjeu' },
  form: { label: 'forme' },
  parDR: { label: 'pions en plus, par DR', hint: 'Absent : un pion de plus par DR' },
  aLaReussite: { label: 'pions retirés à la réussite', hint: 'Absent : un pion' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  rounds: { label: 'Rounds consacrés avant le Test', hint: 'Absent : aucun' },
  ensuite: { label: 'ensuite', hint: 'Effets joués sur le porteur quand un Test réussi retire l’État entier, avec les DR de ce Test' },
  stations: { label: 'stations qui le tentent', hint: 'Sur un véhicule, qui tient l’une d’elles passe seul le Test ; absent : tout l’équipage' },
  exige: META_DE_L_EXIGENCE,
  autrement: { label: 'autre Test', hint: 'Un second Test, au choix, qui retire l’État entier' },
});

const doc = document(
  'etats',
  famille,
  {
    passive: passifsDe().optional(),
    /** MDG 68 l.24 ; MDG 70 l.49-102 */
    localisation: ref('localisationDeCoque').optional(),
    /** CRB 042 l.15-29 */
    condition: z.literal(true).optional(),
    effects: z.array(mecaniqueDe({ ...REGIMES_DES_EFFETS_DECLENCHES, critiquesDeCoque: 'admis' }).triggeredEffect).optional(),
    gating: gatingDeStatutSchema.optional(),
    gravite: z.number().optional(),
    perStack: z.boolean().optional(),

    restrictsAction: z.boolean().optional(),
    /** LDB 16 l.115. */
    nonCumulable: z.boolean().optional(),
    recover: recoverSchema.optional(),
    /** LDB 18 l.15. */
    lockedUntil: conditionSurLaVue('Verrou d’État').optional(),
    lockedReason: z.string().optional(),
    /** LDB 17 l.61. */
    resolveHeals: z.number().int().min(1).optional(),
    /** LDB 16 l.74 ; CRB 042 l.103 */
    bloqueLeSoinAZero: z.literal(true).optional(),
    /** LDB 62 l.248 ; CRB 086 l.234 */
    blessureRetenueParPion: z.literal(true).optional(),
    retireParSoins: retireParSoinsSchema.optional(),
    /** LDB 16 l.56/70/84/92/107/117 ; LDB 62 l.248. */
    persistsAfterCombat: z.boolean().optional(),
    /** LDB 16 l.35-40 ; LDB 47 l.275 */
    faitAccompli: z.literal(true).optional(),
    /** LDB 16 l.105 */
    aStabiliserAvantLeRepos: z.literal(true).optional(),
    /** LDB 16 l.95 ; CRB 042 l.93-95 */
    renduParLeRepos: z.literal(true).optional(),
    /** CRB 042 l.47 */
    retireParLaToilette: z.literal(true).optional(),
    /** CRB 042 l.135 */
    heuresParDefaut: formulaSchema.optional(),
    /** LDB 16 l.58, l.78, l.109, l.119, l.129 ; AA 42 l.11. */
    aLaSortie: opsExecutees().optional(),
    /** MDG 70 l.74 */
    sansVirage: z.literal(true).optional(),
    /** EDOC 044 l.99, l.103 */
    aLEcheance: mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow.optional(),
    /** CRB 042 l.137 */
    revientSiSaCauseTient: z.literal(true).optional(),
    /** LDB 43 l.281 */
    delitDeLeFrapper: z.literal(true).optional(),
    /** EER 084 l.77-85 */
    retireAvec: refs('etat').optional(),
    /** EDOC 084 l.119-141 ; #3045 */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** LDB 85 l.174 ; VDM 61 l.25 */
    typeDeDegats: ref('damageType').optional(),
    /** MDG 68 l.24 ; EER 014 l.68 */
    surUneCoque: ref('etat').optional(),
    /** EDOC 044 l.74-99 ; EW 17 l.24-28 ; EW 19 l.139 */
    reparation: mecaniqueDe({}).reparationDeCritique.optional(),
    ...champsDeMarque,
    rendu: ref('rendu').optional(),
  },
  {
    condition: { label: 'Condition du livre', hint: 'Sa pose gagnée fait perdre le Momentum au cœur 5e' },
    passive: { label: 'Effets passifs', hint: 'Effets mécaniques appliqués en continu tant que l’État est actif' },
    localisation: { label: 'Localisation de coque', hint: 'La partie du navire que l’État frappe : ses effets passifs ne pèsent que sur les propulsions de cette localisation ; vide : sur tout le navire' },
    effects: { label: 'Effets déclenchés' },
    rendu: { label: 'Rendu', hint: 'Rendu visuel et sonore de l’État quand il prend son porteur (`rendus.json`), sous sa vignette ; absent : son nom seul' },
    gating: { label: 'Restrictions Action/Mouvement/défense', hint: 'Limite Action/Mouvement/défense pendant l’État' },
    gravite: { label: 'Sévérité' },
    perStack: { label: 'Par cumul', hint: 'L’effet se recalcule à chaque palier de cumul, pas une seule fois' },
    nonCumulable: { label: 'Ne se cumule pas', hint: 'Un seul pion, quelle que soit la cause — le porteur l’a ou ne l’a pas' },
    restrictsAction: {
      label: 'Action verrouillée',
      hint: 'État bloquant (Brisé) : l’IA dépense sa Détermination pour le lever',
    },
    sansVirage: { label: 'Le navire ne vire plus', hint: 'Sa barre n’obéit pas : aucune manœuvre ne change son cap, et il ne fait plus route' },
    recover: { label: 'Guérison', hint: 'Test (Compétence/Caractéristique/Difficulté) qui met fin à l’État' },
    lockedUntil: {
      label: 'Verrouillé tant que',
      hint: 'Tant que la Condition est fausse, l’État ne se retire par aucun moyen (À Terre à 0 Blessure)',
    },
    lockedReason: { label: 'Raison du verrou', hint: 'Ce que le joueur lit quand le verrou refuse le geste' },
    resolveHeals: {
      label: 'Blessures rendues par la Détermination',
      hint: 'Blessures regagnées quand un point de Détermination retire cet État (À Terre : 1)',
    },
    bloqueLeSoinAZero: { label: 'Soin bloqué à 0 Blessure', hint: 'Le porteur à 0 Blessure ne regagne aucune Blessure tant qu’il porte l’État' },
    blessureRetenueParPion: { label: 'Une Blessure retenue par pion', hint: 'Chaque pion porté retient une Blessure que nul soin ne rend' },
    retireParSoins: { label: 'Retiré par un Test de soin', hint: 'L’acte de soin qui retire l’État, de soi ou d’autrui' },
    persistsAfterCombat: { label: 'Persiste hors combat' },
    faitAccompli: { label: 'Fait accompli', hint: 'La fin du Sort qui l’a posé sans durée ne le retire pas' },
    aStabiliserAvantLeRepos: { label: 'À stabiliser avant le repos', hint: 'Son porteur ne tire rien d’une nuit de repos' },
    retireParLaToilette: { label: 'Retiré par la toilette', hint: 'Se laver et se changer retire l’État en entier' },
    renduParLeRepos: { label: 'Rendu par le repos', hint: 'Une nuit de repos en retire tous les pions qu’aucune autre cause ne tient' },
    heuresParDefaut: { label: 'Durée par défaut (heures)', hint: 'Un pion posé sans durée, sans verrou et hors d’un Critique tombe après ce nombre d’heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    aLaSortie: { label: 'À la sortie', hint: 'Effets joués quand le dernier pion de cet État quitte son porteur, quelle que soit la voie, sans tirer de dé ni créer d’objet' },
    aLEcheance: { label: 'À l’échéance', hint: 'Effets joués quand la durée en Rounds de l’État s’achève, et elle seule ; demande un État qui ne se cumule pas' },
    revientSiSaCauseTient: { label: 'Revient si sa cause tient', hint: 'Retiré par une dépense de réserve à fenêtre, l’État revient à la fin de la fenêtre si son verrou tient encore' },
    delitDeLeFrapper: { label: 'Le frapper est un délit', hint: 'Attaquer un porteur de l’État est un délit de l’attaquant et de l’auteur de l’État' },
    retireAvec: { label: 'Retiré avec', hint: 'Ce qui retire l’un de ces États retire aussi celui-ci, que le porteur ait l’autre ou non' },
    grantGroups: { label: 'Groupes accordés', hint: 'Groupes du porteur tant qu’il porte l’État' },
    typeDeDegats: { label: 'Type de Dégâts', hint: 'Les effets déclenchés de l’État sont des Dégâts de ce Type : une Immunité à ce Type les annule' },
    surUneCoque: { label: 'Sur une coque', hint: 'L’État que prend un véhicule à la place de celui-ci' },
    reparation: { label: 'Réparation', hint: 'Sur un véhicule hors du combat : une réussite ôte un pion' },
    ...META_DE_LA_MARQUE,
  },
  {
    codex: { keys: ['etats'] },
    edit: { dataset: 'etats' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: 'completes',
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const e = v as { aLEcheance?: unknown; nonCumulable?: boolean; aLaSortie?: readonly unknown[]; variants?: readonly { aLaSortie?: readonly unknown[] | null; when?: { coeur?: Coeur }; passive?: readonly { op: string; unite?: string }[] | null }[] };
      refuserHorsDUneSortie(e.aLaSortie, ctx, 'aLaSortie');
      if (e.aLEcheance && !e.nonCumulable) ctx.addIssue({ code: 'custom', path: ['aLEcheance'], message: 'Un État à échéance porte une seule durée : « nonCumulable » manque.' });
      (e.variants ?? []).forEach((variante, i) => {
        refuserHorsDUneSortie(variante.aLaSortie ?? undefined, ctx, `variants.${i}.aLaSortie`);
        const coeur = variante.when?.coeur;
        if (!coeur || POLITIQUES_DU_COEUR[coeur].echelle !== 'dr') return;
        (variante.passive ?? []).forEach((op, j) => {
          if (op.op === 'testMod' && !op.unite) ctx.addIssue({ code: 'custom', path: ['variants', i, 'passive', j, 'unite'], message: 'Un modificateur de Test d’une variante du cœur 5e se compte en DR ou en Désavantage (CRB 042 l.13) : « unite » manque.' });
        });
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
