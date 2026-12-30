/**
 * Ce qu'un SORT compose et que d'autres défs relisent : sa Portée, sa Cible, sa Durée, le Flow de ses effets et ses
 * options de Surincantation ; ce qu'un DOMAINE y ajoute ; et ce que les dieux disent des Prières qu'ils ouvrent. Lu par
 * `spells.json`, `talents.json`, `domains.json` et `gods.json`.
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { enumNomme, exposureLevelSchema } from './valeurs/enums';
import { formuleAuDRSchema, formuleSansTirageSchema } from './valeurs/formules';
import { maisonSchema } from './valeurs/source';
import { spellDurationSchema } from './valeurs/plages';
import { conditionSchema, type Condition } from './mecanique/conditions';
import { effetDeclencheDeManoeuvreSchema } from './mecanique/usages';
import { executeesDe, flowSchema, mecaniqueDe } from './mecanique/opsRecursives';
import { flowTestSchema } from './mecanique/tests';
import { REGIMES_DES_EFFETS_DECLENCHES } from './mecanique/regimes';
import { refuserLesLecturesDuDR } from './mecanique/valeursDOp';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { idDe, ref, refs } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { choixDuLancement } from '../../../engine/spellRange';
import { estOpABord } from '../../../engine/famillesDOps';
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
  nommerChamps(z.strictObject({ kind: z.literal('distance'), value: formuleSansTirageSchema, unite: z.enum(['m', 'km']), maximum: z.literal(true).optional() }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, unite: { label: 'Unité' }, maximum: { label: 'Maximum', hint: 'La Surincantation n’allonge pas la portée' } }, { label: 'Distance' }),
  nommerChamps(z.strictObject({
    kind: z.literal('special'), texte: z.string(),
    /** Le Sort est posé sur un objet, dont la magie n'est pas un maléfice de qui le porte. RM 48 l.45 */
    surUnObjet: z.literal(true).optional(),
  }), { kind: { label: 'Type' }, texte: { label: 'Texte' }, surUnObjet: { label: 'Posé sur un objet' } }, { label: 'Spéciale' }),
]);

/** La Portée et la Durée d'un Sort dont le lanceur porte un bien de la cible. CRB 072 l.124-128 */
export const avecUnBienDeLaCibleSchema = structureDuDomaine(nommerChamps(z.strictObject({ range: spellRangeSchema, duration: spellDurationSchema }), {
  range: { label: 'Portée' }, duration: { label: 'Durée' },
}), { raison: 'la Portée et la Durée qu’un bien de la cible donne à un Sort : seul le def des Sorts les compose', ticket: 6255 });

/** Cible d'un Sort (`SpellTarget` en dérive, `engine/spellRange.ts`). `maison` : valeur maison ÉDITABLE portant sa
 *  justification, quand le RAW laisse un point ouvert — AGENTS.md règle 7. */
export const spellTargetSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('self') }), { kind: { label: 'Type' } }, { label: 'Vous' }),
  nommerChamps(z.strictObject({ kind: z.literal('count'), n: formuleSansTirageSchema, maximum: z.literal(true).optional(), morts: z.literal(true).optional(), affects: conditionSchema.optional() })
    .superRefine((t, ctx) => refuserLesLecturesDuDR(ctx, 'affects', t.affects, true)), { kind: { label: 'Type' }, n: { label: 'Nombre' }, affects: { label: 'Cibles admises' }, morts: { label: 'Vise aussi un cadavre' }, maximum: { label: 'Maximum', hint: 'La Surincantation n’ajoute aucune cible' } }, { label: 'Cibles' }),
  nommerChamps(z.strictObject({
    kind: z.literal('area'),
    /** La dimension que `metres` nomme, celle que la Cible du sort chiffre et que l'axe Zone de Surincantation multiplie
     *  (LDB 47 l.15). Une ligne part du lanceur vers la visée : `ligne-largeur`, `metres` = largeur et longueur = portée
     *  effective (LRCC 23 l.381) ; `ligne-longueur`, `metres` = longueur et `largeurM` requise (LRCC 23 l.191, l.195). */
    span: enumNomme({ radius: 'rayon', diameter: 'diamètre', 'ligne-largeur': 'ligne, largeur nommée', 'ligne-longueur': 'ligne, longueur nommée' }),
    metres: formuleSansTirageSchema,
    maximum: z.literal(true).optional(),
    /** Largeur en mètres d'une ligne `ligne-longueur`, refusée ailleurs. LRCC 23 l.195 */
    largeurM: formuleSansTirageSchema.optional(),
    anchor: z.literal('target').optional(),
    excludesCaster: z.boolean().optional(),
    /** Sans adversaire dans la zone, elle frappe le lanceur seul. CRB 067 l.350 */
    lanceurSansEnnemi: z.literal(true).optional(),
    /** VDM 06 l.268-270 */
    morts: z.literal(true).optional(),
    /** Elle touche aussi les Inconscients. VDM 06 l.304 */
    inconscients: z.literal(true).optional(),
    affects: conditionSchema.optional(),
    /** Cibles que désigne le lanceur : un camp, ou tous avec ou sans lui. VDM 09 l.345-353 ; RM 48 l.19 */
    choixDeCibles: enumNomme({ camp: 'le camp visé', lanceur: 'le lanceur s’épargne ou non' }).optional(),
    /** Joué sur chaque structure, mur ou porte que la Zone d'Effet franchit. LRCC 23 l.195-197 */
    structures: mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow.optional(),
    /** Joué sur chacun qui se tient entre le lanceur et la Zone d'Effet. HCVM p.503 */
    enChemin: mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow.optional(),
    maison: maisonSchema.optional(),
  }).superRefine((t, ctx) => {
    refuserLesLecturesDuDR(ctx, 'affects', t.affects, true);
    const ligne = t.span === 'ligne-largeur' || t.span === 'ligne-longueur';
    if ((t.span === 'ligne-longueur') !== (t.largeurM !== undefined))
      ctx.addIssue({ code: 'custom', path: ['largeurM'], message: 'une ligne « ligne-longueur » porte sa largeur, et elle seule.' });
    if (ligne && t.anchor !== undefined)
      ctx.addIssue({ code: 'custom', path: ['anchor'], message: 'une ligne part du lanceur : sans « anchor ».' });
    if (t.anchor === 'target' && t.choixDeCibles)
      ctx.addIssue({ code: 'custom', path: ['choixDeCibles'], message: 'Le choix des cibles exige une Zone d’Effet centrée sur le lanceur ou sur un point.' });
  }), {
    kind: { label: 'Type' },
    span: { label: 'Envergure' },
    metres: { label: 'Mètres' },
    maximum: { label: 'Maximum', hint: 'La Surincantation n’agrandit pas la zone' },
    largeurM: { label: 'Largeur en mètres' },
    anchor: { label: 'Ancre sur la cible' },
    excludesCaster: { label: 'Lanceur exclu' },
    lanceurSansEnnemi: { label: 'Frappe le lanceur, sans ennemi dans la zone' },
    morts: { label: 'Vise aussi un cadavre' },
    inconscients: { label: 'Touche aussi les Inconscients' },
    affects: { label: 'Cibles affectées' },
    choixDeCibles: { label: 'Choix des cibles' },
    structures: { label: 'Effets sur les structures franchies' },
    enChemin: { label: 'Effets entre le lanceur et la Zone' },
    maison: { label: 'Arbitrage maison' },
  }, { label: 'Zone' }),
  nommerChamps(z.strictObject({
    kind: z.literal('special'), texte: z.string(),
    /** Le Sort est posé sur un objet, dont la magie n'est pas un maléfice de qui le porte. RM 48 l.45 */
    surUnObjet: z.literal(true).optional(),
  }), { kind: { label: 'Type' }, texte: { label: 'Texte' }, surUnObjet: { label: 'Posé sur un objet' } }, { label: 'Spéciale' }),
  /** VDM 02 l.336 */
  nommerChamps(z.strictObject({ kind: z.literal('bete'), traits: refs('trait', { min: 1 }), texte: z.string() }), {
    kind: { label: 'Type' }, traits: { label: 'Traits admis' }, texte: { label: 'Texte' },
  }, { label: 'Bête du lanceur' }),
  /** MDG 10 l.262 ; LDB 42 l.19 */
  nommerChamps(z.strictObject({ kind: z.literal('navire'), affects: conditionSchema.optional() })
    .superRefine((t, ctx) => refuserLesLecturesDuDR(ctx, 'affects', t.affects, true)), {
    kind: { label: 'Type' }, affects: { label: 'Navires affectés' },
  }, { label: 'Un navire' }),
  /** Une structure, le bâtiment entier que tient celle qu'il vise : ses murs, ses portes et ceux qui s'y trouvent, une porte ou un
   *  contenant à verrous (`fermetureDe`, `noyau/monde/decorVise.ts`). LDB 42 l.181 ; LDB 47 l.107, l.267 ; Lustria 53 l.151 ; DSLF 079 l.13 ; LDB 47 l.392 ; CRB 070 l.537 */
  nommerChamps(z.strictObject({ kind: z.literal('decor'), quoi: listeSansCle(z.array(enumNomme({ structure: 'Une structure', batiment: 'Un bâtiment', objet: 'Un objet posé', porte: 'Une porte ou un contenant verrouillé', flamme: 'La flamme que porte quelqu’un' })).min(1)), tailleMax: formuleAuDRSchema.optional(), /** VDM 04 l.507 */ encMax: formuleAuDRSchema.optional(), vegetal: z.literal(true).optional(),
    /** Ses cibles supplémentaires, les plus proches de la première, chacune une fois ; le sol s'ouvre de l'une à l'autre, et `flow` se joue sur qui s'y tient. Lustria 53 l.162 */
    entreLesCibles: nommerChamps(z.strictObject({ largeurM: z.number().positive(), profondeurM: z.number().positive(), flow: mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow }), {
      largeurM: { label: 'largeur (m)' }, profondeurM: { label: 'profondeur (m)' }, flow: { label: 'Effets sur qui s’y tient' },
    }).optional() })
    .refine((t) => !t.entreLesCibles || t.quoi.every((q) => q === 'structure' || q === 'batiment'), { path: ['entreLesCibles'], message: '« entreLesCibles » va d’un bâtiment à l’autre : « quoi » ne nomme que « structure » ou « batiment ».' })
    .refine((t) => t.tailleMax === undefined || t.quoi.includes('objet'), { path: ['tailleMax'], message: '« tailleMax » borne un objet : ajouter « objet » à « quoi ».' })
    .refine((t) => t.encMax === undefined || t.tailleMax !== undefined, { path: ['encMax'], message: '« encMax » pèse les objets au sol : « tailleMax » borne le décor sans Encombrement.' })
    .refine((t) => !t.vegetal || t.quoi.every((q) => q === 'objet'), { path: ['vegetal'], message: '« vegetal » ne retient que des objets posés : écrire « quoi: [objet] ».' }), {
    kind: { label: 'Type' }, quoi: { label: 'Décor visé' }, vegetal: { label: 'Une plante ou un arbre' }, entreLesCibles: { label: 'Crevasse entre les cibles', hint: 'Présente : la Surincantation ajoute les cibles les plus proches de la première' }, encMax: { label: 'Encombrement au plus', hint: 'Pèse les objets au sol ; tout autre décor se mesure', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, tailleMax: { label: 'Plus grande dimension en mètres', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }, { label: 'Un décor' }),
]);

/** Le chemin `chemin` d'un nœud des effets `flow`, compté depuis l'option du choix fait au lancement qui le porte. VDM 07 l.465 */
function sousLeChoixDuLancement(flow: Flow<unknown>, chemin: readonly (string | number)[]): readonly (string | number)[] {
  const rang = chemin.indexOf('options');
  const noeud = choixDuLancement(flow)?.noeud;
  const porteur = rang === 0 ? flow : rang === 2 && flow.kind === 'sequence' ? flow.etapes[Number(chemin[1])] : undefined;
  return porteur && porteur === noeud ? chemin.slice(rang + 3) : chemin;
}

/** La zone d'un sort est posée par `placeSpellZone`, et son rebond déclaré par `applyCast` (`noyau/combat/resolutionDuSort.ts`), qui
 *  les lisent aux feuilles `on: caster` : des zones, un seul vortex, et un rebond par sort, chacun dans une feuille `on: caster` de premier
 *  niveau, d'une option du choix fait au lancement (`choixDuLancement`), ou, pour la zone, de chaque branche d'un « si » sur le lanceur
 *  (`zonesDuSort`), joués quelle que soit l'issue d'un Test ; la zone sans `durationRounds`, qu'elle tient du sort. #5676 #5698 ; TT 11 l.200 */
function refuserLesOpsDuLancerHorsDuLanceur(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  const vues: Record<'zone' | 'chain' | 'vortex', (readonly (string | number)[])[]> = { zone: [], chain: [], vortex: [] };
  const estBranche = (cle: string | number | undefined): boolean => cle === 'alors' || cle === 'sinon';
  const exclusifs = (a: readonly (string | number)[], b: readonly (string | number)[]): boolean => {
    const i = a.findIndex((cle, k) => cle !== b[k]);
    return i >= 0 && estBranche(a[i]) && estBranche(b[i]);
  };
  const nom = { zone: 'la zone', chain: 'le rebond' } as const;
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet)) return;
    const feuille = noeud.effet;
    const sous = sousLeChoixDuLancement(flow, chemin);
    feuille.ops.forEach((o, i) => {
      if (o.op !== 'zone' && o.op !== 'chain') return;
      const path = [...chemin, 'effet', 'ops', i];
      const niveau = o.op === 'zone' && estBranche(sous[sous.length - 1]) ? sous.slice(0, -1) : sous;
      const premierNiveau = niveau.length === 0 || (niveau.length === 2 && niveau[0] === 'etapes');
      const avec = (quoi: keyof typeof vues): boolean => vues[quoi].some((autre) => !exclusifs(autre, chemin));
      const vortex = o.op === 'zone' && o.vortex !== undefined;
      if (o.op === 'chain' && avec('chain')) ctx.addIssue({ code: 'custom', path, message: 'un sort déclare un seul rebond.' });
      if (o.op === 'zone' && (avec('vortex') || (vortex && avec('zone')))) ctx.addIssue({ code: 'custom', path, message: 'un sort à vortex ne pose que lui.' });
      vues[o.op].push(chemin);
      if (vortex) vues.vortex.push(chemin);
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

/** Une répartition se joue une fois par lancer, après ses cibles (`applyCast`, `noyau/combat/resolutionDuSort.ts`) : jamais sous un Test,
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
    if (noeud.count === undefined && !noeud.parDR) ctx.addIssue({ code: 'custom', path: [...chemin, ...ici, 'count'], message: 'une répartition porte son nombre de désignations, par DR ou de base.' });
    if (chemin.length || sous.some((cle) => ['reussite', 'echec', 'options', 'effects'].includes(String(cle))))
      ctx.addIssue({ code: 'custom', path: [...chemin, ...ici], message: 'une répartition se joue une fois par lancer : l’écrire hors de tout Test, choix par cible, autre répartition ou effet différé.' });
  });
}

/** Un sort frappe la coque qu'il vise, amie ou ennemie (`appliquerAuNavire`, `noyau/navireOps.ts`) : les ops de navire
 *  qu'il y joue sont `shipCritical`, d'un nombre fixe, sur toute coque, et, sur le navire de campagne, `jauge`, `provisions`, le
 *  `perilDeMer` qu'il apaise et le `navireMod` qui le garde `intact` ; les autres règlent son voyage. HEPG 46 l.123 ; MDG 10 l.242, l.284 ; MDG 02 l.212 ; ISS 14 l.19 */
function refuserLesOpsDuVoyage(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet) || noeud.effet.on !== 'navire') return;
    noeud.effet.ops.forEach((o, i) => {
      if (o.op === 'shipCritical' ? typeof o.count === 'number' : o.op === 'perilDeMer' ? !!o.apaise : o.op === 'navireMod' ? !!o.intact : o.op === 'jauge' || o.op === 'provisions' || !estOpABord(o)) return;
      ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i], message: 'un sort ne porte à la coque visée qu’un effet ordinaire, une « jauge », des « provisions », un « perilDeMer » apaisé, un « navireMod » intact, ou « shipCritical » d’un nombre fixe.' });
    });
  });
}

/** Le Flow des effets d'un Sort. Famille des sorts : le Trait psy d'un sort vise une personne choisie, à durée d'horloge
 *  (VDM 10 l.326-329) ; l'op différée se programme à sa feuille (`runCastFlow` → `applyLeafOps`), comme se jouent les ops
 *  des autres crochets du walker ; l'op de navire vit dans une feuille `on: navire`, que joue la passe de la cible ; la réparation et l'altération, sur l'objet que vise le sort (`cibleObjet`) ; la zone et le rebond sont ceux du sort (`refuserLesOpsDuLancerHorsDuLanceur`). */
export const effetsDeSortSchema = mecaniqueDe({
  'grantPsychTrait.envers': 'admis',
  'grantPsychTrait.auChoix': 'admis',
  'grantPsychTrait.resistanceSiAmis': 'admis',
  'grantPsychTrait.durationRounds': 'admis',
  'grantPsychTrait.durationHours': 'admis',
  'grantPsychTrait.durationWeeks': 'admis',
  'grantTalent.talent': 'specOuChoixFacultatifs',
  'grantTalent.envers': 'admis',
  'grantTrait.choix': 'admis',
  opsDifferees: 'admis',
  zones: 'admis',
  opsDuNavire: 'admis', critiquesDeCoque: 'admis',
  opsDuGroupe: 'admis',
  opsDuWalkerDeCombat: 'admis',
  opsDeConduite: 'admis',
  poussees: 'admis',
  teleportations: 'admis',
  meteos: 'admis',
  rebonds: 'admis',
  jeteurDuTest: 'admis',
  ciblesDuSort: 'admis',
  repetitions: 'admis',
  choixDeLaCible: 'admis',
  parAdversaireEngage: 'admis',
  attaquesGratuites: 'admis',
  'grantFreeAttack.aLaRonde': 'admis',
  'grantFreeAttack.nue': 'admis',
  dureeDeLaSource: 'admis',
  'condition.incantationCritique': 'admis',
  'condition.touches': 'admis',
  'condition.cibleEnVue': 'admis',
  'charMod.min': 'admis',
  'charMod.max': 'admis',
  repartitions: 'admis',
  reparations: 'admis',
  alterations: 'admis',
}).flow
  .superRefine((v, ctx) => {
    if (!isFlowNode(v)) return;
    refuserLesOpsDuLancerHorsDuLanceur(v, ctx);
    refuserLeGabaritHorsDUneSource(v, ctx);
    refuserLaRepartitionHorsDuLancer(v, ctx);
    refuserLesOpsDuVoyage(v, ctx);
  });

// ── Options de Surincantation. LDB 47 l.17 ──────────────────────────────────────────────────────────────────────────

/** Les Dégâts du projectile magique contre certaines cibles, à la place de ceux du Sort : la première rangée que la cible
 *  remplit. HEPG 42 l.151, l.225 */
export const degatsContreSchema = listeSansCle(z.array(nommerChamps(z.strictObject({ contre: conditionSchema, damage: z.number() }), {
  contre: { label: 'Contre', hint: 'Condition sur la cible frappée' }, damage: { label: 'Dégâts' },
})).min(1));

/** Les valeurs du Sort qu'une option change. */
const valeursDOptionSchema = nommerChamps(z.strictObject({
  range: spellRangeSchema.optional(),
  target: spellTargetSchema.optional(),
  duration: spellDurationSchema.optional(),
  damage: z.number().optional(),
  degatsContre: degatsContreSchema.optional(),
}).superRefine((v, ctx) => {
  if (!Object.keys(v).length) ctx.addIssue({ code: 'custom', message: 'écrire la Portée, la Cible, la Durée ou les Dégâts que l’option change, ou retirer « valeursDuSort ».' });
  if (v.target?.kind === 'area' && v.target.choixDeCibles)
    ctx.addIssue({ code: 'custom', path: ['target', 'choixDeCibles'], message: 'les cibles se choisissent au lancement, avant toute option : retirer « choixDeCibles » de la Cible de l’option.' });
}), {
  range: { label: 'Portée' },
  target: { label: 'Cible' },
  duration: { label: 'Durée' },
  damage: { label: 'Dégâts (projectile magique)' },
  degatsContre: { label: 'Dégâts contre certaines cibles' },
});

/** Ce que chaque prise d'une option ajoute aux valeurs du Sort. */
const ajoutsDOptionSchema = nommerChamps(z.strictObject({
  zone: formuleSansTirageSchema.optional(),
  targets: formuleSansTirageSchema.optional(),
  duration: formuleSansTirageSchema.optional(),
  /** Les mètres du mur que le sort pose. VDM 04 l.359 ; LDB 47 l.471 */
  longueurM: formuleSansTirageSchema.optional(),
  largeurM: formuleSansTirageSchema.optional(),
  hauteurM: formuleSansTirageSchema.optional(),
  /** VDM 04 l.359 */
  courbeDeg: formuleSansTirageSchema.optional(),
  ouvertures: formuleSansTirageSchema.optional(),
}).superRefine((v, ctx) => {
  if (!Object.keys(v).length) ctx.addIssue({ code: 'custom', message: 'écrire la Zone d’Effet, les Cibles, la Durée, ou la dimension, la courbure ou les ouvertures du mur que l’option ajoute, ou retirer « ajoute ».' });
}), {
  zone: { label: 'Mètres de Zone d’Effet' },
  targets: { label: 'Cibles' },
  duration: { label: 'Durée', hint: 'Dans l’unité de la Durée du sort' },
  longueurM: { label: 'Longueur du mur (m)' },
  largeurM: { label: 'Largeur du mur (m)' },
  hauteurM: { label: 'Hauteur du mur (m)' },
  courbeDeg: { label: 'Courbure du mur (degrés)' },
  ouvertures: { label: 'Ouvertures dans le mur' },
});

/** Une option à prix fixe, prise une fois, ou plusieurs (`chaque`) ; à 0 DR, une forme du Sort qui en remplace l'effet, ou l'effet qu'ouvre la marge de son groupe.
 *  `epreuve` : les valeurs du Sort et les effets que le lanceur n'a qu'en réussissant ce Test, jeté une fois pour tout le lancer.
 *  `echec` : les effets qu'il joue en le manquant. TOS 28 l.97
 *  `epargne` : les Points de Corruption que le contrecoup du lancer n'inflige pas au lanceur, ou `tout` ce contrecoup, tirages compris ;
 *  `attribut` : des effets que le Sort joue avec les attributs de son Domaine (`effetsDesAttributs`).
 *  HEPG 42 l.69, l.95, l.153, l.163, l.247 ; TOS 27 l.33 ; TOS 28 l.5-15 */
const optionDeSurincantationSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  /** 0 : gratuite. VDM 11 l.448 */
  dr: z.number().int().min(0),
  chaque: z.literal(true).optional(),
  max: formuleSansTirageSchema.optional(),
  remplace: z.literal(true).optional(),
  valeursDuSort: valeursDOptionSchema.optional(),
  ajoute: ajoutsDOptionSchema.optional(),
  epreuve: nommerChamps(z.strictObject({ test: flowTestSchema, valeursDuSort: valeursDOptionSchema.optional(), effects: effetsDeSortSchema.optional(), echec: effetsDeSortSchema.optional() })
    .refine((v) => v.valeursDuSort || v.effects, 'le Test d’une option ouvre des valeurs (« valeursDuSort »), des effets (« effects »), ou les deux.'), {
    test: { label: 'Test du lanceur' }, valeursDuSort: { label: 'Valeurs du sort changées, à la réussite' }, effects: { label: 'Effets, à la réussite' }, echec: { label: 'Effets, à l’échec' },
  }).optional(),
  effects: effetsDeSortSchema.optional(),
  epargne: z.union([nommerNoeud(z.number().int().min(1), { label: 'Points de Corruption' }), nommerNoeud(z.literal('tout'), { label: 'tout' })]).optional(),
  attribut: z.array(effetDeclencheDeManoeuvreSchema).min(1).optional(),
}).superRefine((v, ctx) => {
  if (!v.valeursDuSort && !v.ajoute && !v.epreuve && !v.effects && !v.epargne && !v.attribut) ctx.addIssue({ code: 'custom', message: 'une option change le sort (« valeursDuSort »), en augmente une valeur (« ajoute »), lui ajoute des effets (« effects », « attribut »), ou épargne son contrecoup au lanceur (« epargne »).' });
  if (v.max !== undefined && !v.chaque) ctx.addIssue({ code: 'custom', path: ['max'], message: '« max » borne les prises d’une option « chaque » : écrire « chaque », ou retirer « max ».' });
  if (v.chaque && !v.dr && v.max === undefined) ctx.addIssue({ code: 'custom', path: ['chaque'], message: 'une option gratuite se prend une fois, ou « max » fois : lui donner un coût en DR, borner ses prises, ou retirer « chaque ».' });
  if (v.chaque && !v.ajoute && !v.effects) ctx.addIssue({ code: 'custom', path: ['chaque'], message: '« valeursDuSort » remplace une valeur et ne gagne rien à la deuxième prise : écrire « ajoute » ou « effects », ou retirer « chaque ».' });
  for (const [i, e] of (v.attribut ?? []).entries())
    if (e.trigger !== 'onHit' && e.trigger !== 'onCastResolved') ctx.addIssue({ code: 'custom', path: ['attribut', i, 'trigger'], message: 'un attribut du sort joue à la touche (« onHit ») ou une fois le sort lancé (« onCastResolved »).' });
  if (!opsRetenues([v.effects, v.epreuve?.effects], (n) => n.op === 'push' && n.direction === 'auChoix', (n) => n.op === 'effetsDeclenches').next().done)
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
  valeursDuSort: { label: 'Valeurs du sort changées' },
  ajoute: { label: 'Valeurs du sort augmentées', hint: 'Ajoutées par chaque prise, après les valeurs changées' },
  epreuve: { label: 'Sous un Test du lanceur' },
  effects: { label: 'Effets' },
  epargne: { label: 'Épargne au lanceur', hint: 'Ce que le contrecoup de ce lancer ne lui inflige pas' },
  attribut: { label: 'Effets d’attribut', hint: 'Joués avec l’attribut du Domaine' },
});

/** La feuille de Condition se lit-elle sur le seul lanceur (ou sur les règles de la partie), ou sur ce qu'est la cible pour lui ? VDM 11 l.448 */
const seLitSurLeLanceur = (f: Condition): boolean => {
  if (f.kind === 'regle' || f.kind === 'casterChaosDomain') return true;
  if (f.kind === 'relation') return f.who === 'target';
  const acteurs = [...opsRetenues(f, (n) => 'who' in n)];
  return acteurs.length > 0 && acteurs.every((n) => n.who === 'caster');
};

/** Des options de même condition et de même prix. `marge` : les DR du Test au-delà du NI qui les ouvrent, une seule de toutes
 *  celles-là par lancer ; `siDegats` : elles suivent un Sort qui inflige des Dégâts ; `exclusif` : une seule, à la place de
 *  toute autre Surincantation du lancer. TOS 28 l.5 ; TT 11 l.124 */
const groupeDeSurincantationSchema = nommerChamps(z.strictObject({
  when: conditionSchema.optional(),
  price: executeesDe().optional(),
  echelle: z.literal(true).optional(),
  marge: z.number().int().min(1).optional(),
  siDegats: z.literal(true).optional(),
  exclusif: z.literal(true).optional(),
  options: listeCle(optionDeSurincantationSchema, 'id').optional(),
}).superRefine((v, ctx) => {
  if (!v.echelle && !v.options?.length) ctx.addIssue({ code: 'custom', message: 'un groupe ouvre au moins une option (« options ») ou l’échelle du sort (« echelle »).' });
  if (v.marge === undefined && !v.when) for (const [i, o] of (v.options ?? []).entries())
    if (!o.dr && !o.remplace && !o.ajoute) ctx.addIssue({ code: 'custom', path: ['options', i, 'dr'], message: 'une option à 0 DR est une autre forme du sort, dont elle remplace l’effet (« remplace ») ou augmente une valeur (« ajoute »), ou s’ouvre à la « marge » ou au « when » de son groupe.' });
  if (v.when) walkConditionLeaves(v.when, (f) => {
    if (!seLitSurLeLanceur(f)) ctx.addIssue({ code: 'custom', path: ['when'], message: `la condition d’une option se juge sur le lanceur : « ${f.kind} » doit le nommer (« who: caster »), ou dire la relation de la cible au lanceur, jamais la scène.` });
  });
  // HEPG 42 l.35 : une option qui remplace l'effet du sort en reprend l'échelle ; HEPG 46 l.155 : celle qu'ouvre le groupe de l'échelle la lit
  if (!opsRetenues([v.price, v.options?.map((o) => (o.remplace || v.echelle ? { ...o, effects: undefined } : o))], (n) => n.de === 'option' || n.dr === 'option', (n) => n.de === 'objetsDeLaCible').next().done)
    ctx.addIssue({ code: 'custom', message: 'une option a un prix fixe : « de: option » appartient à l’échelle, dans les effets du sort, de l’option qui les remplace ou de celle du groupe qui ouvre l’échelle (« echelle »).' });
}), {
  when: { label: 'Condition', hint: 'Lue sur le lanceur, ou sur la relation de la cible au lanceur' },
  price: { label: 'Prix', hint: 'Opérations subies une fois par le lanceur dès qu’une option du groupe est prise' },
  echelle: { label: 'Gouverne l’échelle du sort', hint: 'Condition et prix valent aussi pour l’option « par +N DR » écrite dans les effets du sort' },
  marge: { label: 'DR au-delà du NI', hint: 'Une seule des options ouvertes par une marge joue par lancer' },
  siDegats: { label: 'Si le sort inflige des Dégâts' },
  exclusif: { label: 'À la place de toute autre Surincantation' },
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

/** Refuse, sous `chemin`, un rebond en trop entre les effets `deBase` et les `options`, et la zone d'une option qui s'ajoute à
 *  celle du sort. Deux options à zone, ou qui remplacent l'effet du sort, s'excluent au lancement (`optionsEnTrop`).
 *  HEPG 42 l.53 ; HEPG 46 l.133 */
export function refuserLesPosesEnTrop(ctx: z.RefinementCtx, chemin: (string | number)[], deBase: unknown, options: readonly { chaque?: true; remplace?: true; effects?: unknown; epreuve?: { effects?: unknown } }[]): void {
  for (const [op, nom] of [['zone', 'une zone'], ['chain', 'un rebond']] as const) {
    const porte = (effets: unknown): boolean => !opsRetenues(effets, (n) => n.op === op).next().done;
    const porteuses = options.filter((o) => porte([o.effects, o.epreuve?.effects]));
    if ((porteuses.length > 1 && op === 'chain') || porteuses.some((o) => o.chaque) || (porte(deBase) && porteuses.some((o) => !o.remplace)))
      ctx.addIssue({ code: 'custom', path: chemin, message: `le sort et ses options jouent au plus ${nom} : une seule option en pose, une fois, avec « remplace » si le sort en pose déjà.` });
  }
}

/** Les groupes d'options d'un porteur qui ignore le sort lancé : un Talent, un Domaine. */
export const surincantationHorsDuSortSchema = listeSansCle(surincantationSchema.superRefine((groupes, ctx) => {
  if (groupes.some((g) => g.echelle)) ctx.addIssue({ code: 'custom', message: '« echelle » gouverne l’échelle d’un sort : elle s’écrit au sort, jamais à qui ignore le sort lancé.' });
  if (groupes.some((g) => g.options?.some((o) => o.valeursDuSort || o.ajoute))) ctx.addIssue({ code: 'custom', message: '« valeursDuSort » et « ajoute » changent les valeurs d’un sort : les écrire au sort, jamais à qui ignore le sort lancé.' });
  // Rien n'y dit ce que pose le sort lancé : une zone ou un rebond y exige toujours « remplace ».
  refuserLesPosesEnTrop(ctx, [], [{ op: 'zone' }, { op: 'chain' }], groupes.flatMap((g) => g.options ?? []));
}));

/** Les options qu'un Talent ouvre aux Sorts d'un Domaine que lance son porteur. */
export const surincantationDuDomaineSchema = structureDuDomaine(nommerChamps(z.strictObject({
  domain: ref('domain'),
  groupes: surincantationHorsDuSortSchema,
}), {
  domain: { label: 'Domaine', hint: 'Les sorts lancés dans ce Domaine offrent ces options au porteur' },
  groupes: { label: 'Groupes d’options' },
}), { raison: 'le Domaine dont un Talent ouvre les options de Surincantation : seul le def des Talents la compose', ticket: 7492 });

/** Un nombre par Talent de Prière. */
const parTalentDePriere = <V extends z.ZodType>(valeur: V) =>
  marquerProduit(nommerChamps(z.strictObject({ beni: valeur, invocation: valeur }), { beni: { label: 'Béni' }, invocation: { label: 'Invocation' } }), 'parTalentDePriere', 'talents');

/** ADE3 53 l.13-15 */
export const prieresAuChoixSchema = structureDuDomaine(parTalentDePriere(z.number().int().min(0)),
  { raison: 'les Prières qu’un fidèle choisit à chaque Talent de Prière : seuls les dieux en laissent le choix', ticket: 6721 });

/** MDG 11 l.148 */
export const verrousDePecheSchema = parTalentDePriere(z.number().optional());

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

/** Ce que coûtent certains résultats du dé d'un Test d'Incantation ou de Focalisation, au d100 lu de 01 à 00 : la première
 *  rangée qui vaut joue seule. EDOC 13 l.230-232, l.258 ; LDB 46 l.89 ; VDM 02 l.157 ; TOS 27 l.13 */
export const chiffresDuTestSchema = listeSansCle(z.array(nommerChamps(z.strictObject({
  resultat: z.union([
    nommerChamps(z.strictObject({ double: z.literal(true) }), { double: { label: 'double' } }),
    nommerChamps(z.strictObject({ contient: z.number().int().min(0).max(9) }), { contient: { label: 'l’un des deux dés' } }),
    nommerChamps(z.strictObject({ unites: z.number().int().min(0).max(9) }), { unites: { label: 'dé des unités' } }),
    nommerChamps(z.strictObject({ value: z.number().int().min(1).max(100) }), { value: { label: 'résultat exact' } }),
    nommerChamps(z.strictObject({ echec: z.literal(true) }), { echec: { label: 'Test raté' } }),
  ]),
  zone: nommerChamps(z.strictObject({ radiusM: formuleSansTirageSchema, onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional() }), {
    radiusM: { label: 'rayon (m)' },
    onlyGroups: { label: 'Groupes concernés' },
  }).optional(),
  ops: executeesDe(mecaniqueDe({ opsDuWalkerDeCombat: 'admis' }).gameOp).optional(),
  imparfaite: enumNomme({ mineure: 'Mineure', majeure: 'Majeure' }).optional(),
  aggrave: z.literal(true).optional(),
}).superRefine((v, ctx) => {
  if (!v.ops && !v.imparfaite) ctx.addIssue({ code: 'custom', message: 'une rangée de chiffres joue des opérations, tire une Incantation Imparfaite, ou les deux.' });
  if (v.aggrave && !v.imparfaite) ctx.addIssue({ code: 'custom', path: ['aggrave'], message: '« aggrave » relève une Incantation Imparfaite Mineure déjà due : nommer celle que tire la rangée à défaut.' });
}), {
  resultat: { label: 'Quand le dé donne' },
  zone: { label: 'Autour du lanceur', hint: 'Lui compris : chacun subit les opérations et le même tirage ; vide : le lanceur seul' },
  ops: { label: 'Opérations' },
  imparfaite: { label: 'Incantation Imparfaite' },
  aggrave: { label: 'Aggrave', hint: 'Une Incantation Imparfaite Mineure déjà due à ce Test devient Majeure, à la place de celle de la rangée' },
})).min(1));

const FOULE_D_UN_DOMAINE = { raison: 'ce qu’un Domaine compte autour du lanceur : seul le def des Domaines le compose', ticket: 7695 };

/** Le compte des pions d'un État. LDB 48 l.203 */
const compteDUnEtatSchema = structureDuDomaine(nommerChamps(z.strictObject({ etat: idDe('etat') }), { etat: { label: 'État', hint: 'Chaque pion porté vaut une unité' } }, { label: 'Un État porté' }), FOULE_D_UN_DOMAINE);

/** Un Groupe compté, et ce qu'il faut de ses membres pour une unité. TT 11 l.22 */
const groupeCompteSchema = structureDuDomaine(nommerChamps(z.strictObject({ groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE), pour: z.number().int().min(2).optional() }), {
  groupe: { label: 'Groupe' },
  pour: { label: 'Membres pour une unité', hint: 'Vide : un seul' },
}), FOULE_D_UN_DOMAINE);

/** Le Test que nourrit une foule. */
export const testDeFouleSchema = enumNomme({ incantation: 'Incantation', focalisation: 'Focalisation' });

/** Ce qu'un Domaine compte autour du lanceur, et ce que chaque unité donne à ses Tests de Focalisation et d'Incantation : un
 *  modificateur ou un DR par unité, ou un Avantage dès la première. `isole` : le DR des deux Tests quand la scène n'a personne
 *  d'autre de ces Groupes. LDB 48 l.203 ; TT 11 l.21-22 ; CRB 070 l.71, l.109 */
export const foulePorteeSchema = nommerChamps(z.strictObject({
  compte: z.union([
    compteDUnEtatSchema,
    structureDuDomaine(nommerChamps(z.strictObject({ groupes: listeSansCle(z.array(groupeCompteSchema).min(1)) }), { groupes: { label: 'Groupes', hint: 'Le lanceur ne se compte pas' } }, { label: 'Des combattants' }), FOULE_D_UN_DOMAINE),
  ]),
  radiusM: formuleSansTirageSchema,
  tests: z.array(testDeFouleSchema).min(1).optional(),
  mod: z.number().optional(),
  dr: z.number().int().optional(),
  donne: enumNomme({ avantage: 'Avantage' }).optional(),
  isole: z.number().int().optional(),
}).superRefine((v, ctx) => {
  if ([v.mod, v.dr, v.donne].filter((x) => x !== undefined).length !== 1) ctx.addIssue({ code: 'custom', path: ['mod'], message: 'une unité comptée donne un modificateur, un DR ou un Avantage, exactement l’un des trois.' });
  if (v.donne !== undefined && v.tests?.join() !== 'focalisation') ctx.addIssue({ code: 'custom', path: ['tests'], message: 'l’Avantage de la foule vaut au seul Test de Focalisation (CRB 070 l.71).' });
  if (v.isole !== undefined && !('groupes' in v.compte)) ctx.addIssue({ code: 'custom', path: ['isole'], message: 'l’isolement se juge sur des Groupes, jamais sur un État.' });
}), {
  compte: { label: 'Ce qui se compte' },
  radiusM: { label: 'rayon (m)' },
  tests: { label: 'Tests', hint: 'Vide : l’Incantation et la Focalisation' },
  mod: { label: 'modificateur par unité' },
  dr: { label: 'DR par unité' },
  donne: { label: 'don', hint: 'Dès la première unité' },
  isole: { label: 'DR de l’isolé', hint: 'À la Focalisation et à l’Incantation, quand la scène n’a personne d’autre de ces Groupes' },
});

/** La table des Imparfaites d'un Domaine, et ce que chaque unité de sa foule ajoute au jet. TT 11 l.23 */
const imparfaitesDuDomaineSchema = nommerChamps(z.strictObject({
  table: ref('tableDImparfaite'),
  foule: nommerChamps(z.strictObject({ radiusM: formuleSansTirageSchema, mod: z.number().int() }), { radiusM: { label: 'rayon (m)' }, mod: { label: 'ajout au jet, par unité' } }).optional(),
}), { table: { label: 'Table' }, foule: { label: 'Ajout de la foule', hint: 'Les unités que compte le Domaine (`castBonus`)' } });

/** Ce que risque qui n'est d'aucun des Groupes `sauf`, à un Test manqué sur un Sort de ce Domaine ou un objet de son énergie : une
 *  Exposition à la Corruption et un tirage sur la table des Imparfaites du Domaine. TT 11 l.114-120 */
const etrangerAuDomaineSchema = nommerChamps(z.strictObject({
  sauf: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }),
  exposition: exposureLevelSchema,
}), { sauf: { label: 'Groupes familiers de cette énergie' }, exposition: { label: 'Exposition à la Corruption' } });

/** Ce que canaliser un Vent, ou lancer dans un Domaine, fait risquer au lanceur. EDOC 13 l.228-232 ; LDB 49 l.5 ; TOS 27 l.11-13 ; TT 11 l.23 */
export const contrecoupSchema = nommerChamps(z.strictObject({
  gatedByRule: ref('regleOptionnelle').optional(),
  toutSortCanalise: z.literal(true).optional(),
  pasDeSurincantation: z.number().int().min(1).optional(),
  toutesMajeuresSauf: refs('talent', { min: 1 }).optional(),
  sansComposant: enumNomme({ mineure: 'Mineure', majeure: 'Majeure' }).optional(),
  composantSansEffet: z.literal(true).optional(),
  corruptionParTirage: z.number().int().min(1).optional(),
  chiffres: chiffresDuTestSchema.optional(),
  imparfaites: imparfaitesDuDomaineSchema.optional(),
  etranger: etrangerAuDomaineSchema.optional(),
}), {
  gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : le contrecoup ne joue que si cette règle optionnelle est active' },
  toutSortCanalise: { label: 'Tout Sort canalisé', hint: 'Vaut au lancer de tout Sort que ce Vent canalise ; vide : des seuls Sorts du Domaine' },
  pasDeSurincantation: { label: 'DR d’un pas de Surincantation' },
  toutesMajeuresSauf: { label: 'Toute Imparfaite est Majeure, sauf Talent', hint: 'Présent : toute Incantation Imparfaite devient Majeure, sauf pour qui possède l’un de ces Talents' },
  sansComposant: { label: 'Imparfaite sans composant', hint: 'Due à tout Test de Focalisation ou d’Incantation sans composant' },
  composantSansEffet: { label: 'Composant sans effet', hint: 'Le composant n’allège aucune Incantation Imparfaite' },
  corruptionParTirage: { label: 'Corruption par tirage', hint: 'Points de Corruption gagnés à chaque jet sur une table d’Incantation Imparfaite' },
  chiffres: { label: 'Chiffres du dé' },
  imparfaites: { label: 'Table des Imparfaites', hint: 'Tirée à la place de la Mineure et de la Majeure' },
  etranger: { label: 'Ce que risque un étranger à cette énergie', hint: 'À un Test manqué sur l’un de ses Sorts ou un objet de cette énergie' },
});

/** La part d'un lanceur dans un Sort que deux lanceurs unissent : le Domaine où il la lance, et son NI. VDM 15 l.406 */
export const partDeSortSchema = structureDuDomaine(ref('domain', { cn: nommerNoeud(z.number().int().min(0), { nom: 'Niveau d’Incantation' }) }), {
  raison: 'la part d’un lanceur dans un Sort uni (Peau d’écorce et d’os), que seuls les Sorts composent', ticket: 5042 });
