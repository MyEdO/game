import { nommerChamps } from '../../grammaire/meta';
/** LDB 21 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { combatDePsychologieSchema } from '../../grammaire/valeurs/combat';
import { enumNomme, gatingDeStatutSchema, varianteDeCibleSchema } from '../../grammaire/valeurs/enums';
import { enjeuParIssueSchema, stakeFormSchema } from '../../grammaire/valeurs/enjeu';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/opsRecursives';
import { REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { socialEnversLaCibleSchema } from '../../grammaire/mecanique/valeursDOp';
import { testFixeSchema } from '../../grammaire/mecanique/tests';
import { idDe, ref, refs } from '../../grammaire/ref';
import { champsDeMarque, META_DE_LA_MARQUE } from '../../grammaire/marque';

export const file = 'psychology.json';
export const famille = 'entite';

const doc = document(
  'psychology',
  famille,
  {
    /** L'attaque d'Arme gratuite « disponible » de l'État psy, plafonnée par `sourcesDesGratuitesDArme` (`noyau/refusDuTour.ts`). LDB 21 l.33 */
    passive: passifsDe(mecaniqueDe({ attaquesGratuites: 'admis' }).gameOp).optional(),
    /** Effets d'une affliction : seuls à lire son instance (`endPsych.instance`) et sa Cible en vue (Condition
     *  `cibleEnVue`). LDB 21 l.19, l.39, l.48 */
    effects: z.array(mecaniqueDe({ 'endPsych.instance': 'admis', 'condition.cibleEnVue': 'admis', ...REGIMES_DES_EFFETS_DECLENCHES }).triggeredEffect).optional(),
    gating: gatingDeStatutSchema.optional(),
    psychImmune: z.boolean().optional(),
    /** CRB 041 l.25 */
    pasDeGainDElan: z.literal(true).optional(),
    /** CRB 041 l.23, l.43 */
    saufAllies: z.literal(true).optional(),
    /** CRB 041 l.23, l.43 */
    testUniqueAuPlusHaut: z.literal(true).optional(),
    /** LDB 21 l.27 */
    calmeDApproche: z.literal(true).optional(),
    targets: z.array(varianteDeCibleSchema).min(1).optional(),
    endedByOtherPsych: z.boolean().optional(),
    immuneToFromTarget: refs('psychology').optional(),
    /** CRB 041 l.39 */
    enversLaCibleToujours: z.literal(true).optional(),
    /** LDB 21 l.21, l.41 ; CRB 041 l.17, l.37 */
    attaqueSaCible: z.literal(true).optional(),
    /** LDB 21 l.39 ; CRB 041 l.37 */
    aucunTestSocialEnvers: z.literal(true).optional(),
    /** CRB 041 l.31 */
    combat: combatDePsychologieSchema.optional(),
    attackDR: nommerChamps(z.strictObject({ amount: z.number(), vs: z.enum(['source', 'group', 'any']) }), { amount: { label: 'Quantité' }, vs: { label: 'Contre' } }).optional(),
    immuneWhileActive: refs('psychology').optional(),
    containedSocialMod: z.number().optional(),
    /** CRB 041 l.17 ; CRB 115 l.15 */
    socialEnversLaCible: socialEnversLaCibleSchema.optional(),
    targetCauses: nommerChamps(z.strictObject({ kind: idDe('psychology'), indice: z.number() }), { kind: { label: 'Type' }, indice: { label: 'Indice' } }).optional(),
    triggerOn: z.enum(['encounter', 'threatened']).optional(),
    retestAt: enumNomme({ roundStart: 'début du Round', roundEnd: 'fin du Round' }).optional(),
    /** ENJEU du Test de Psychologie (#1117 L2) — porté par l'ENTRÉE, pas par un gabarit de `kind` :
     *  les conséquences diffèrent d'une entrée à l'autre (`resolution`/`failCondition`/`failAmount`/
     *  `becomes`), donc un texte au `kind` serait tautologique. Patron `ActivityDef.stake` : l'entité
     *  qui PORTE la règle porte aussi ce que son jet met en jeu. `{indice}` = trou rempli par le flux. */
    stake: enjeuParIssueSchema.optional(),
    /** FORME DÉCLARÉE du `stake` (même contrat que `stakes.objet`/`activities`). */
    stakeForm: stakeFormSchema.optional(),
    resolution: z.enum(['etendu', 'terreur', 'simple']).optional(),
    failCondition: ref('etat').optional(),
    failAmount: nommerChamps(z
      .strictObject({
        base: z.union([z.literal('indice'), z.number()]).optional(),
        perDegreeOfFailure: z.number().optional(),
        /** CRB 041 l.43 */
        apresLePremier: z.literal(true).optional(),
      }), { base: { label: 'Base' }, perDegreeOfFailure: { label: 'Par degré d’échec' }, apresLePremier: { label: 'au-delà du premier DR d’échec' } })
      .optional(),
    becomes: ref('psychology').optional(),
    test: testFixeSchema.optional(),
    rendu: ref('rendu').nullable(),
    ...champsDeMarque,
  },
  {
    passive: { label: 'Effets passifs' },
    effects: { label: 'Effets déclenchés' },
    gating: { label: 'Restrictions Action/Mouvement/défense' },
    psychImmune: { label: 'Immunise à toute Psychologie' },
    pasDeGainDElan: { label: 'Aucun gain de Momentum', hint: 'Son porteur ne gagne pas de Momentum tant qu’elle est active' },
    saufAllies: { label: 'Sauf alliés connus', hint: 'Une source du camp du porteur ne la lui cause pas' },
    calmeDApproche: { label: 'Calme d’approche', hint: 'S’approcher de sa source, ou la voir s’approcher, demande un Test de Calme' },
    testUniqueAuPlusHaut: {
      label: 'Un seul Test au plus haut Indice',
      hint: 'Plusieurs sources se testent en un seul Test contre l’Indice le plus haut, dont l’issue vaut pour toute source d’Indice égal ou inférieur',
    },
    targets: {
      label: 'Cibles admises',
      hint: 'Ce que la Cible peut désigner : un Groupe, une personne (Amour : des individus seulement)',
    },
    endedByOtherPsych: { label: 'Levée par un autre état psy' },
    immuneToFromTarget: { label: 'Immunités face à la Cible' },
    enversLaCibleToujours: {
      label: 'Toujours envers la Cible',
      hint: 'Le DR d’attaque et les immunités envers la Cible jouent dès que le Trait est possédé, affliction contenue comprise',
    },
    attaqueSaCible: { label: 'Contraint d’attaquer sa Cible', hint: 'L’affliction active pousse son porteur à s’en prendre d’abord à sa Cible' },
    aucunTestSocialEnvers: {
      label: 'Aucun Test social envers la Cible',
      hint: 'Le porteur du Trait ne mène ni ne soutient un Test de Sociabilité avec un membre de sa Cible',
    },
    combat: { label: 'Capacités de combat', hint: 'Capacités de combat de l’affliction active, au niveau 1' },
    attackDR: { label: 'DR d’attaque', hint: 'Modificateur de DR en attaque, selon la cible (source/groupe/n’importe)' },
    immuneWhileActive: { label: 'Immunités pendant l’état' },
    containedSocialMod: {
      label: 'Modificateur social (contenue)',
      hint: 'Malus au Test de Sociabilité du porteur envers sa Cible tant que le Trait reste contenu (Test réussi) — Animosité −20, Préjugé −10',
    },
    socialEnversLaCible: {
      label: 'Tests de Sociabilité envers la Cible',
      hint: 'Désavantage tant que le Trait est possédé, DR tant que l’affliction est active, aux Tests fondés sur la Sociabilité envers un membre perçu de la Cible',
    },
    targetCauses: {
      label: 'Régime causé par sa Cible',
      hint: 'L’objet visé devient, POUR LE PORTEUR, une source de Peur/Terreur de cet Indice (Phobie → Peur 1)',
    },
    triggerOn: { label: 'Déclenché par', hint: 'Rencontre ou menace' },
    retestAt: { label: 'Re-test', hint: 'Moment du re-test d’une affliction active : début (défaut) ou fin de Round' },
    stake: { label: 'Enjeu' },
    stakeForm: { label: 'Forme de l’enjeu' },
    resolution: { label: 'Mode de résolution', hint: 'Étendu / Terreur / Simple' },
    failCondition: { label: 'État infligé à l’échec', hint: 'État posé quand le Test échoue' },
    failAmount: {
      label: 'Quantité infligée à l’échec',
      hint: 'Part fixe (ou l’Indice) + N par degré d’échec — nombre de rangs de l’État posé',
    },
    becomes: {
      label: 'Devient',
      hint: 'Psychologie posée à la suite du Test, quel qu’en soit le résultat (Terreur → Peur de même Indice)',
    },
    test: { label: 'Test associé', hint: 'Compétence/Difficulté du Test de Psychologie' },
    rendu: { label: 'Rendu du geste', hint: 'Rendu dont l’impact joue sous la vignette du geste (`rendus.json`) ; vide : la vignette seule' },
    ...META_DE_LA_MARQUE,
  },
  {
    codex: { keys: ['psychologies'] },
    edit: { dataset: 'psychologies' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: 'completes',
    // `psychImmune` : sous-liste marquée de `traits.json › capabilities.psychType`.
    espace: { marqueurs: ['psychImmune', 'targets'] },
    // `sourcesDesGratuitesDArme` (`noyau/refusDuTour.ts`) ne joue que l'attaque gratuite « proposée ». #5676
    affinerEntree: (entree) => entree.superRefine((valeur, ctx) => {
      (valeur as { passive?: readonly { op: string; when?: string }[] }).passive?.forEach((o, i) => {
        if (o.op === 'grantFreeAttack' && o.when !== 'available')
          ctx.addIssue({ code: 'custom', path: ['passive', i, 'when'], message: 'L’attaque gratuite passive d’un État psychologique ne se joue que « proposée ».' });
      });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
/** #1816 ; #6165 */
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
