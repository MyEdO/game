/**
 * Ce qu'un SORT compose et que d'autres défs relisent : sa Portée, sa Cible, sa Durée, le Flow de ses effets et ses
 * options de Surincantation ; ce qu'un DOMAINE y ajoute. Lu par `spells.json`, `talents.json` et `domains.json`.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import {
  enumNomme,
  formuleAuDRSchema,
  formuleSansTirageSchema,
  maisonSchema,
  spellDurationSchema,
} from './valeurs';
import {
  conditionSchema,
  executeesDe,
  mecaniqueDe,
  REGIMES_DES_EFFETS_DECLENCHES,
  refuserLesLecturesDuDR,
  type Condition,
  flowSchema,
} from './mecanique';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { ref, refs } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { structureDuDomaine } from './interne/domaine';
import { choixDuLancement } from '../../../engine/spellRange';
import {
  attendUnArgument,
  carriedFlows,
  conditionAttendUnArgument,
  isEffectOp,
  isFlowNode,
  opsRetenues,
  walkConditionLeaves,
  walkFlow,
  type Flow,
} from '../../../engine/flowCore';

/** Portée d'un Sort (`SpellRange` en dérive, `engine/spellRange.ts`). */
export const spellRangeSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('self') }), { kind: { label: 'Type' } }, { label: 'Vous' }),
  nommerChamps(z.strictObject({ kind: z.literal('touch') }), { kind: { label: 'Type' } }, { label: 'Contact' }),
  nommerChamps(z.strictObject({ kind: z.literal('distance'), value: formuleSansTirageSchema, unit: z.enum(['m', 'km']) }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, unit: { label: 'Unité' } }, { label: 'Distance' }),
  nommerChamps(z.strictObject({
    kind: z.literal('special'), text: z.string(),
    /** Le Sort est posé sur un objet, dont la magie n'est pas un maléfice de qui le porte. RM 48 l.45 */
    surUnObjet: z.literal(true).optional(),
  }), { kind: { label: 'Type' }, text: { label: 'Texte' }, surUnObjet: { label: 'Posé sur un objet' } }, { label: 'Spéciale' }),
]);

/** Cible d'un Sort (`SpellTarget` en dérive, `engine/spellRange.ts`). `maison` : valeur maison ÉDITABLE portant sa
 *  justification, quand le RAW laisse un point ouvert — AGENTS.md règle 7. */
export const spellTargetSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('self') }), { kind: { label: 'Type' } }, { label: 'Vous' }),
  nommerChamps(z.strictObject({ kind: z.literal('count'), n: formuleSansTirageSchema, maximum: z.literal(true).optional(), morts: z.literal(true).optional(), affects: conditionSchema.optional() })
    .superRefine((t, ctx) => refuserLesLecturesDuDR(ctx, 'affects', t.affects, true)), { kind: { label: 'Type' }, n: { label: 'Nombre' }, affects: { label: 'Cibles admises' }, morts: { label: 'Vise aussi un cadavre' }, maximum: { label: 'Maximum', hint: 'La Surincantation n’ajoute aucune cible' } }, { label: 'Cibles' }),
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
    /** Sans adversaire dans la zone, elle frappe le lanceur seul. CRB 067 l.350 */
    lanceurSansEnnemi: z.literal(true).optional(),
    /** VDM 06 l.268-270 */
    morts: z.literal(true).optional(),
    /** Elle touche aussi les Inconscients. VDM 06 l.304 */
    inconscients: z.literal(true).optional(),
    affects: conditionSchema.optional(),
    /** Cibles que désigne le lanceur : un camp, ou tous avec ou sans lui. VDM 09 l.346-354 ; RM 48 l.19 */
    choixDeCibles: enumNomme({ camp: 'le camp visé', lanceur: 'le lanceur s’épargne ou non' }).optional(),
    /** Joué sur chaque structure, mur ou porte que la Zone d'Effet franchit. LRCC 23 l.195-197 */
    structures: mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow.optional(),
    maison: maisonSchema.optional(),
  }).superRefine((t, ctx) => {
    refuserLesLecturesDuDR(ctx, 'affects', t.affects, true);
    const ligne = t.span === 'ligne-largeur' || t.span === 'ligne-longueur';
    if ((t.span === 'ligne-longueur') !== (t.largeur !== undefined))
      ctx.addIssue({ code: 'custom', path: ['largeur'], message: 'une ligne « ligne-longueur » porte sa largeur, et elle seule.' });
    if (ligne && t.anchor !== undefined)
      ctx.addIssue({ code: 'custom', path: ['anchor'], message: 'une ligne part du lanceur : sans « anchor ».' });
    if (t.anchor === 'target' && t.choixDeCibles)
      ctx.addIssue({ code: 'custom', path: ['choixDeCibles'], message: 'Le choix des cibles exige une Zone d’Effet centrée sur le lanceur ou sur un point.' });
  }), {
    kind: { label: 'Type' },
    span: { label: 'Envergure' },
    meters: { label: 'Mètres' },
    largeur: { label: 'Largeur en mètres' },
    anchor: { label: 'Ancre sur la cible' },
    excludesCaster: { label: 'Lanceur exclu' },
    lanceurSansEnnemi: { label: 'Frappe le lanceur, sans ennemi dans la zone' },
    morts: { label: 'Vise aussi un cadavre' },
    inconscients: { label: 'Touche aussi les Inconscients' },
    affects: { label: 'Cibles affectées' },
    choixDeCibles: { label: 'Choix des cibles' },
    structures: { label: 'Effets sur les structures franchies' },
    maison: { label: 'Arbitrage maison' },
  }, { label: 'Zone' }),
  nommerChamps(z.strictObject({
    kind: z.literal('special'), text: z.string(),
    /** Le Sort est posé sur un objet, dont la magie n'est pas un maléfice de qui le porte. RM 48 l.45 */
    surUnObjet: z.literal(true).optional(),
  }), { kind: { label: 'Type' }, text: { label: 'Texte' }, surUnObjet: { label: 'Posé sur un objet' } }, { label: 'Spéciale' }),
  /** VDM 02 l.336 */
  nommerChamps(z.strictObject({ kind: z.literal('bete'), traits: refs('trait', { min: 1 }), text: z.string() }), {
    kind: { label: 'Type' }, traits: { label: 'Traits admis' }, text: { label: 'Texte' },
  }, { label: 'Bête du lanceur' }),
  /** MDG 10 l.262 ; LDB 42 l.19 */
  nommerChamps(z.strictObject({ kind: z.literal('navire'), affects: conditionSchema.optional() })
    .superRefine((t, ctx) => refuserLesLecturesDuDR(ctx, 'affects', t.affects, true)), {
    kind: { label: 'Type' }, affects: { label: 'Navires affectés' },
  }, { label: 'Un navire' }),
  /** Une structure, le bâtiment entier que tient celle qu'il vise : ses murs, ses portes et ceux qui s'y trouvent, une porte ou un
   *  contenant à verrous (`fermetureDe`, `noyau/monde/decorVise.ts`). LDB 42 l.181 ; LDB 47 l.107, l.267 ; Lustria 53 l.151 ; DSLF 079 l.13 ; LDB 47 l.392 ; CRB 070 l.537 */
  nommerChamps(z.strictObject({ kind: z.literal('decor'), quoi: listeSansCle(z.array(enumNomme({ structure: 'Une structure', batiment: 'Un bâtiment', objet: 'Un objet posé', porte: 'Une porte ou un contenant verrouillé' })).min(1)), tailleMax: formuleAuDRSchema.optional(), /** VDM 04 l.507 */ encMax: formuleAuDRSchema.optional(), vegetal: z.literal(true).optional() })
    .refine((t) => t.tailleMax === undefined || t.quoi.includes('objet'), { path: ['tailleMax'], message: '« tailleMax » borne un objet : ajouter « objet » à « quoi ».' })
    .refine((t) => t.encMax === undefined || t.tailleMax !== undefined, { path: ['encMax'], message: '« encMax » pèse les objets au sol : « tailleMax » borne le décor sans Encombrement.' })
    .refine((t) => !t.vegetal || t.quoi.every((q) => q === 'objet'), { path: ['vegetal'], message: '« vegetal » ne retient que des objets posés : écrire « quoi: [objet] ».' }), {
    kind: { label: 'Type' }, quoi: { label: 'Décor visé' }, vegetal: { label: 'Une plante ou un arbre' }, encMax: { label: 'Encombrement au plus', hint: 'Pèse les objets au sol ; tout autre décor se mesure', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, tailleMax: { label: 'Plus grande dimension en mètres', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }, { label: 'Un décor' }),
]);

/** Le chemin `chemin` d'un nœud des effets `flow`, compté depuis l'option du choix fait au lancement qui le porte. VDM 07 l.465 */
function sousLeChoixDuLancement(flow: Flow<unknown>, chemin: readonly (string | number)[]): readonly (string | number)[] {
  const rang = chemin.indexOf('options');
  const noeud = choixDuLancement(flow)?.noeud;
  const porteur = rang === 0 ? flow : rang === 2 && flow.kind === 'sequence' ? flow.etapes[Number(chemin[1])] : undefined;
  return porteur && porteur === noeud ? chemin.slice(rang + 3) : chemin;
}

/** La zone d'un sort est posée par `placeSpellZone`, et son rebond déclaré par `applyCast` (`noyau/combatFlow.ts`), qui
 *  les lisent aux feuilles `on: caster` : des zones, un seul vortex, et un rebond par sort, chacun dans une feuille `on: caster` de premier
 *  niveau, ou d'une option du choix fait au lancement (`choixDuLancement`), joués quelle que soit l'issue d'un Test ; la zone sans `durationRounds`, qu'elle tient du sort. #5676 #5698 */
function refuserLesOpsDuLancerHorsDuLanceur(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  const vues = { zone: 0, chain: 0, vortex: 0 };
  const nom = { zone: 'la zone', chain: 'le rebond' } as const;
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet)) return;
    const feuille = noeud.effet;
    const sous = sousLeChoixDuLancement(flow, chemin);
    const premierNiveau = sous.length === 0 || (sous.length === 2 && sous[0] === 'etapes');
    feuille.ops.forEach((o, i) => {
      if (o.op !== 'zone' && o.op !== 'chain') return;
      const path = [...chemin, 'effet', 'ops', i];
      vues[o.op]++;
      if (o.op === 'zone' && o.vortex) vues.vortex++;
      if (o.op === 'chain' && vues.chain > 1) ctx.addIssue({ code: 'custom', path, message: 'un sort déclare un seul rebond.' });
      if (o.op === 'zone' && vues.vortex && vues.zone > 1) ctx.addIssue({ code: 'custom', path, message: 'un sort à vortex ne pose que lui.' });
      if (o.op === 'zone' && o.durationRounds !== undefined) ctx.addIssue({ code: 'custom', path: [...path, 'durationRounds'], message: 'la zone d’un sort dure ce que dure le sort : sans « durationRounds ».' });
      if (feuille.on !== 'caster' || !premierNiveau) ctx.addIssue({ code: 'custom', path, message: `${nom[o.op]} d’un sort se pose depuis une feuille « on: caster » de premier niveau.` });
    });
  });
}

/** Un gabarit d'option (`avecLArgument`), d'op ou de Condition, ne se remplit que sous une option à source (`parmi`). */
function refuserLeGabaritHorsDUneSource(flow: Flow<unknown>, ctx: z.RefinementCtx, chemin: readonly (string | number)[] = []): void {
  const message = 'une valeur au choix se remplit sous une option « parmi ».';
  walkFlow(flow, (noeud, ici) => {
    if (conditionAttendUnArgument(noeud)) ctx.addIssue({ code: 'custom', path: [...chemin, ...ici], message });
    if (noeud.kind === 'choix') {
      noeud.options.forEach((o, i) => { if (o.flow && !o.parmi) refuserLeGabaritHorsDUneSource(o.flow, ctx, [...chemin, ...ici, 'options', i, 'flow']); });
      return 'ignorer';
    }
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet)) return;
    noeud.effet.ops.forEach((o, i) => {
      if (attendUnArgument(o)) ctx.addIssue({ code: 'custom', path: [...chemin, ...ici, 'effet', 'ops', i], message });
    });
  });
}

/** Une répartition se joue une fois par lancer, après ses cibles (`applyCast`, `noyau/combatFlow.ts`) : jamais sous un Test,
 *  un choix joué par cible, une autre répartition ou le Flow que porte une op. Le choix fait au lancement (`choixDuLancement`) se joue une fois au lancer.
 *  VDM 06 l.427 */
function refuserLaRepartitionHorsDuLancer(flow: Flow<unknown>, ctx: z.RefinementCtx, chemin: readonly (string | number)[] = []): void {
  walkFlow(flow, (noeud, ici) => {
    if (noeud.kind === 'effet') {
      for (const porte of carriedFlows(noeud.effet)) refuserLaRepartitionHorsDuLancer(porte.flow, ctx, [...chemin, ...ici, 'effet', ...porte.chemin]);
      return;
    }
    if (noeud.kind !== 'repartition') return;
    const sous = sousLeChoixDuLancement(flow, ici);
    if (noeud.nombre === undefined && !noeud.parDR) ctx.addIssue({ code: 'custom', path: [...chemin, ...ici, 'nombre'], message: 'une répartition porte son nombre de désignations, par DR ou de base.' });
    if (chemin.length || sous.some((cle) => ['reussite', 'echec', 'options', 'effets'].includes(String(cle))))
      ctx.addIssue({ code: 'custom', path: [...chemin, ...ici], message: 'une répartition se joue une fois par lancer : l’écrire hors de tout Test, choix par cible, autre répartition ou effet différé.' });
  });
}

/** Le Flow des effets d'un Sort. Famille des sorts : le Trait psy d'un sort vise une personne choisie, à durée d'horloge
 *  (VDM 10 l.327-330) ; l'op différée se programme à sa feuille (`runCastFlow` → `applyLeafOps`), comme se jouent les ops
 *  des autres crochets du walker ; l'op de navire vit dans une feuille `on: navire`, que joue la passe du lanceur ; la réparation et l'altération, sur l'objet que vise le sort (`cibleObjet`) ; la zone et le rebond sont ceux du sort (`refuserLesOpsDuLancerHorsDuLanceur`). */
export const effetsDeSortSchema = mecaniqueDe({
  'grantPsychTrait.envers': 'admis',
  'grantPsychTrait.resistanceSiAmis': 'admis',
  'grantPsychTrait.durationHours': 'admis',
  'grantPsychTrait.durationWeeks': 'admis',
  'grantTalent.talent': 'specOuChoixFacultatifs',
  'grantTrait.choix': 'admis',
  opsDifferees: 'admis',
  zones: 'admis',
  opsDuWalkerDeCombat: 'admis',
  poussees: 'admis',
  teleportations: 'admis',
  rebonds: 'admis',
  jeteurDuTest: 'admis',
  ciblesDuSort: 'admis',
  repetitions: 'admis',
  choixDeLaCible: 'admis',
  dureeDeLaSource: 'admis',
  'condition.incantationCritique': 'admis',
  'condition.touches': 'admis',
  'condition.cibleEnVue': 'admis',
  'charMod.min': 'admis',
  'charMod.max': 'admis',
  opsDuNavire: 'admis',
  repartitions: 'admis',
  reparations: 'admis',
  alterations: 'admis',
}).flow
  .superRefine((v, ctx) => {
    if (!isFlowNode(v)) return;
    refuserLesOpsDuLancerHorsDuLanceur(v, ctx);
    refuserLeGabaritHorsDUneSource(v, ctx);
    refuserLaRepartitionHorsDuLancer(v, ctx);
  });

// ── Options de Surincantation. LDB 47 l.17 ──────────────────────────────────────────────────────────────────────────

/** Les valeurs du Sort qu'une option change. */
const valeursDOptionSchema = nommerChamps(z.strictObject({
  range: spellRangeSchema.optional(),
  target: spellTargetSchema.optional(),
  duration: spellDurationSchema.optional(),
  damage: z.number().optional(),
}).superRefine((v, ctx) => {
  if (!Object.keys(v).length) ctx.addIssue({ code: 'custom', message: 'écrire la Portée, la Cible, la Durée ou les Dégâts que l’option change, ou retirer « sort ».' });
  if (v.target?.kind === 'area' && v.target.choixDeCibles)
    ctx.addIssue({ code: 'custom', path: ['target', 'choixDeCibles'], message: 'les cibles se choisissent au lancement, avant toute option : retirer « choixDeCibles » de la Cible de l’option.' });
}), {
  range: { label: 'Portée' },
  target: { label: 'Cible' },
  duration: { label: 'Durée' },
  damage: { label: 'Dégâts (projectile magique)' },
});

/** Ce que chaque prise d'une option ajoute aux valeurs du Sort. */
const ajoutsDOptionSchema = nommerChamps(z.strictObject({
  zone: formuleSansTirageSchema.optional(),
  cibles: formuleSansTirageSchema.optional(),
  duree: formuleSansTirageSchema.optional(),
  /** Les mètres du mur que le sort pose. VDM 04 l.359 ; LDB 47 l.471 */
  lengthMeters: formuleSansTirageSchema.optional(),
  largeurM: formuleSansTirageSchema.optional(),
  hauteurM: formuleSansTirageSchema.optional(),
}).superRefine((v, ctx) => {
  if (!Object.keys(v).length) ctx.addIssue({ code: 'custom', message: 'écrire la Zone d’Effet, les Cibles, la Durée ou la dimension du mur que l’option ajoute, ou retirer « ajoute ».' });
}), {
  zone: { label: 'Mètres de Zone d’Effet' },
  cibles: { label: 'Cibles' },
  duree: { label: 'Durée', hint: 'Dans l’unité de la Durée du sort' },
  lengthMeters: { label: 'Longueur du mur (m)' },
  largeurM: { label: 'Largeur du mur (m)' },
  hauteurM: { label: 'Hauteur du mur (m)' },
});

/** Une option à prix fixe, prise une fois, ou plusieurs (`chaque`). */
const optionDeSurincantationSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  /** 0 : gratuite. VDM 11 l.448 */
  dr: z.number().int().min(0),
  chaque: z.literal(true).optional(),
  max: formuleSansTirageSchema.optional(),
  remplace: z.literal(true).optional(),
  sort: valeursDOptionSchema.optional(),
  ajoute: ajoutsDOptionSchema.optional(),
  effects: effetsDeSortSchema.optional(),
}).superRefine((v, ctx) => {
  if (!v.sort && !v.ajoute && !v.effects) ctx.addIssue({ code: 'custom', message: 'une option change le sort (« sort »), en augmente une valeur (« ajoute ») ou lui ajoute des effets (« effects »).' });
  if (v.max !== undefined && !v.chaque) ctx.addIssue({ code: 'custom', path: ['max'], message: '« max » borne les prises d’une option « chaque » : écrire « chaque », ou retirer « max ».' });
  if (v.chaque && !v.dr) ctx.addIssue({ code: 'custom', path: ['chaque'], message: 'une option gratuite se prend une fois : lui donner un coût en DR, ou retirer « chaque ».' });
  if (v.chaque && !v.ajoute && !v.effects) ctx.addIssue({ code: 'custom', path: ['chaque'], message: '« sort » remplace une valeur et ne gagne rien à la deuxième prise : écrire « ajoute » ou « effects », ou retirer « chaque ».' });
  if (!opsRetenues(v.effects, (n) => n.op === 'push' && n.direction === 'auChoix').next().done)
    ctx.addIssue({ code: 'custom', path: ['effects'], message: 'une option ne demande aucun cap au lanceur : écrire la direction de la poussée à la place de « auChoix ».' });
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  dr: { label: 'Coût en DR', hint: '0 : gratuite' },
  chaque: {
    label: 'Pour chaque +N DR',
    hint: 'L’option se prend plusieurs fois : une alternative entre options, ou un effet qui ne se met pas à l’échelle. Une seule quantité qui grandit s’écrit « de: option » dans les effets du sort ; « avec +N DR », un palier « slThreshold » à « de: option »',
  },
  max: { label: 'Prises au plus', hint: 'Lu sur le lanceur' },
  remplace: { label: 'Remplace les effets du sort' },
  sort: { label: 'Valeurs du sort changées' },
  ajoute: { label: 'Valeurs du sort augmentées', hint: 'Ajoutées par chaque prise, après les valeurs changées' },
  effects: { label: 'Effets' },
});

/** La feuille de Condition se lit-elle sur le seul lanceur (ou sur les règles de la partie), ou sur ce qu'est la cible pour lui ? VDM 11 l.448 */
const seLitSurLeLanceur = (f: Condition): boolean => {
  if (f.kind === 'regle' || f.kind === 'casterChaosDomain') return true;
  if (f.kind === 'relation') return f.who === 'target';
  const acteurs = [...opsRetenues(f, (n) => 'who' in n)];
  return acteurs.length > 0 && acteurs.every((n) => n.who === 'caster');
};

/** Des options de même condition et de même prix. */
const groupeDeSurincantationSchema = nommerChamps(z.strictObject({
  condition: conditionSchema.optional(),
  prix: executeesDe().optional(),
  echelle: z.literal(true).optional(),
  options: listeCle(optionDeSurincantationSchema, 'id').optional(),
}).superRefine((v, ctx) => {
  if (!v.echelle && !v.options?.length) ctx.addIssue({ code: 'custom', message: 'un groupe ouvre au moins une option (« options ») ou l’échelle du sort (« echelle »).' });
  if (v.condition) walkConditionLeaves(v.condition, (f) => {
    if (!seLitSurLeLanceur(f)) ctx.addIssue({ code: 'custom', path: ['condition'], message: `la condition d’une option se juge sur le lanceur : « ${f.kind} » doit le nommer (« who: caster »), ou dire la relation de la cible au lanceur, jamais la scène.` });
  });
  if (!opsRetenues([v.prix, v.options], (n) => n.de === 'option', (n) => n.de === 'objetsDeLaCible').next().done)
    ctx.addIssue({ code: 'custom', message: 'une option a un prix fixe : « de: option » appartient à l’échelle, dans les effets du sort.' });
}), {
  condition: { label: 'Condition', hint: 'Lue sur le lanceur, ou sur la relation de la cible au lanceur' },
  prix: { label: 'Prix', hint: 'Opérations subies une fois par le lanceur dès qu’une option du groupe est prise' },
  echelle: { label: 'Gouverne l’échelle du sort', hint: 'Condition et prix valent aussi pour l’option « par +N DR » écrite dans les effets du sort' },
  options: { label: 'Options' },
});

/** Les groupes d'options d'un porteur. */
export const surincantationSchema = listeSansCle(z.array(groupeDeSurincantationSchema).min(1).superRefine((groupes, ctx) => {
  if (groupes.filter((g) => g.echelle).length > 1) ctx.addIssue({ code: 'custom', message: 'un sort n’a qu’une échelle : un seul groupe porte « echelle ».' });
  const vus = new Set<string>();
  for (const [i, g] of groupes.entries()) {
    for (const o of g.options ?? []) if (vus.has(o.id)) ctx.addIssue({ code: 'custom', path: [i, 'options'], message: `l’option « ${o.id} » est déjà dans un autre groupe : lui donner un autre id.` });
    for (const o of g.options ?? []) vus.add(o.id);
  }
}));

/** Refuse, sous `chemin`, plus d'un rebond joué par les effets `deBase` et les `options` prises ensemble, et une zone que
 *  poserait une option prise plusieurs fois. */
export function refuserLesPosesEnTrop(ctx: z.RefinementCtx, chemin: (string | number)[], deBase: unknown, options: readonly { chaque?: true; remplace?: true; effects?: unknown }[]): void {
  const porte = (op: 'zone' | 'chain', effets: unknown): boolean => !opsRetenues(effets, (n) => n.op === op).next().done;
  if (options.some((o) => o.chaque && porte('zone', o.effects)))
    ctx.addIssue({ code: 'custom', path: chemin, message: 'une option prise plusieurs fois ne pose pas de zone.' });
  const rebonds = options.filter((o) => porte('chain', o.effects));
  if (rebonds.length > 1 || rebonds.some((o) => o.chaque) || (porte('chain', deBase) && rebonds.some((o) => !o.remplace)))
    ctx.addIssue({ code: 'custom', path: chemin, message: 'le sort et ses options jouent au plus un rebond : une seule option en pose, une fois, avec « remplace » si le sort en pose déjà.' });
}

/** Les options qu'un Talent ouvre aux Sorts d'un Domaine que lance son porteur. */
export const surincantationDuDomaineSchema = structureDuDomaine(nommerChamps(z.strictObject({
  domaine: ref('domain'),
  groupes: surincantationSchema,
}).superRefine((v, ctx) => {
  if (v.groupes.some((g) => g.echelle)) ctx.addIssue({ code: 'custom', path: ['groupes'], message: '« echelle » gouverne l’échelle d’un sort : elle s’écrit au sort, jamais au Talent.' });
  if (v.groupes.some((g) => g.options?.some((o) => o.sort || o.ajoute))) ctx.addIssue({ code: 'custom', path: ['groupes'], message: '« sort » et « ajoute » changent les valeurs d’un sort : les écrire au sort, jamais au Talent, qui ignore le sort lancé.' });
  // Le Talent ignore ce que pose le sort lancé : un rebond y exige toujours « remplace ».
  refuserLesPosesEnTrop(ctx, ['groupes'], [{ op: 'chain' }], v.groupes.flatMap((g) => g.options ?? []));
}), {
  domaine: { label: 'Domaine', hint: 'Les sorts lancés dans ce Domaine offrent ces options au porteur' },
  groupes: { label: 'Groupes d’options' },
}), { raison: 'le Domaine dont un Talent ouvre les options de Surincantation : seul le def des Talents la compose', ticket: 7492 });

/** Les DR que des Vents affaiblis retirent à la Focalisation du Domaine qui les réunit, par seuil. HEPG 38 l.7 */
export const ventsAffaiblisSchema = z.array(structureDuDomaine(nommerChamps(z.strictObject({
  des: z.number().int().min(1),
  dr: z.number().int().min(1),
}), { des: { label: 'Vents touchés, au moins' }, dr: { label: 'DR' } }), { raison: 'un seuil de Vents affaiblis : seul le def des Domaines le compose', ticket: 7492 })).min(1);

/** Ce qu'une Surincantation excessive fait risquer au lanceur d'un Domaine. HEPG 39 l.11-15 ; HEPG 41 l.21 */
export const surmenageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }),
  franchise: formuleSansTirageSchema,
  temporaire: flowSchema,
  definitif: flowSchema,
  marque: flowSchema,
}), {
  onlyGroups: { label: 'Groupes concernés' },
  franchise: { label: 'DR sans risque', hint: 'Chaque DR de Surincantation dépensé au-delà donne 1 % de risque' },
  temporaire: { label: 'Au résultat simple', hint: 'Joué sur le lanceur, le résultat du dé en main' },
  definitif: { label: 'Au double', hint: 'Joué sur le lanceur' },
  marque: { label: 'À la place d’une Marque arcanique', hint: 'Joué sur le lanceur' },
}), { raison: 'le surmenage magique d’un Domaine : seul le def des Domaines le compose', ticket: 7492 });
