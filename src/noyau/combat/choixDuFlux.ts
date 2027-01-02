/** Ce qu’un nœud de flux demande au joueur : refus, coût, quantité et désignation. */
import { lierLesTirages } from '../../engine/tiragesDeFlow';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { nomDe } from '../../engine/nom';
import { refusDeDetermination } from '../../engine/porteeDUnTest';
import { determinationDe, valeurDeLaReserve, varierCeQueDitLaDonnee } from '../../engine/talentEffects';
import { type OpsCtx } from '../../engine/ops/contexte';
import type { Formula, FormuleAuDR } from '../../engine/ops/formules';
import { entreeDeFait, nomDeSource, sourceDuLot } from '../../engine/faits';
import { areGrappling } from '../../engine/grapple';
import { campOf } from '../../engine/relations';
import { libelleDeDifficulte, type Combatant } from '../../engine/types';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import type { PlayerText } from '../../i18n/playerText';
import { getTestPolicy } from '../../engine/testPolicy';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { deSaReserve, type CoutChiffre } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { AuChoixDeLAuteur } from '../../data/schemas/grammaire/mecanique/fabrique';
import { evalCondition, type ConditionCtx } from '../../engine/conditionsDuFlux';
import {
  type ActeReconnu,
  type Flow as FlowDuMoteur,
  issuesDuFlow,
  repartitionHorsDuLancer,
  spellEffectOps,
  type NoeudDeRepartition,
} from '../../engine/flowCore';
import { flowHasFreeAttack } from '../../engine/marcheDuFlux';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { TEST_DE_PRIERE } from '../../engine/testDeMagie';
import { viseLeTest } from '../../engine/talentsPossedes';
import type { FaitAccompli } from '../../engine/actesReconnus';
import { flowMuet, humanizeFlow } from '../codex/mots/flux';
import { detailDeBranche } from '../effets/branches';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CumulsOpposes } from '../pendings/gels';
import type { Cloture } from '../pendings/cloture';
import type { RepartitionEnCours } from '../pendings/butin';
import { porterOpsCtx } from '../effets/ops';
import { jouerLesClotures } from '../effets/suites';
import { journaliser } from '../combatLog';
import { agressionDe, sortSEnPrendA } from '../infraction';
import { resoudreOppositionDeCascade } from '../jetDeLEtape';
import { surfaceDuChoix } from '../surfaceDesJets';
import { pushChoice } from '../rollSeam';
import { HORIZON_DE_BENEFICE } from '../monde/pesees';
import { meilleureCible } from '../monde/valeurDUneManoeuvre';
import { meilleurGroupe } from '../monde/vortex';
import { faitsDuLieu } from '../faitsDuLieu';
import { actorIn, acteursEnJeu, inBattleId } from '../monde/combatants';
import { type Personne } from '../personneChoisie';
import { campSpend, direAuJournal, spendableAdvantage } from './advantagePool';
import { refusDeLaChance } from '../reserveCommune';
import { adversairesADesigner } from '../monde/combatGeometry';
import { voileDuLieu } from '../meteoDuLieu';
import { parValeurAttendue } from '../monde/aiSpellValue';
import { CIBLE_CHOISIE_KIND } from '../targetingHolder';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { casesDansLaPortee } from '../../engine/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { resolveFormula, valeurAuDR, valeurSansTirage, type Referent } from '../../engine/formule';
import { etatDeLaJauge, jaugesTenues, sureteDe } from '../../engine/jauges';
import { deElide, t } from '../../i18n';
import { depenserLaChance } from '../corruptionFlow';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { type RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { conditionsDuFlow, type ExecCtx } from './jetDuTestDeclenche';
import { extendedTestStep } from '../../engine/testEtendu';
import { type CascadeStepMeta } from '../pendings/metaDEtape';
import { refusDuProdige, payerLeProdige } from '../../engine/petitsProdiges';

/** Le reste d'une pile de combat, en clôture (#2689) : sa cible en id, le contexte de la pile porté. */
export function suiteDeCombat(ctx: ExecCtx, porteur: Combatant, oc: OpsCtx, flow: Flow): Extract<Cloture, { verbe: 'reprendreFlowDeCombat' }> {
  return { verbe: 'reprendreFlowDeCombat', flow, cibleId: (ctx.target ?? porteur).id, ctx: porterOpsCtx(oc), label: ctx.label, ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}) };
}

/** Les acteurs en jeu à `metres` au plus de la cible du Flow, elle exceptée, ou du `lanceur` (`repartition.autour`). VDM 63 l.115 ; VDM 45 l.246 */
export function idsAutour(ctx: ExecCtx, { de, metres }: NonNullable<NoeudDeRepartition<Effect>['autour']>, lanceur: Combatant, cat: Catalogue): string[] {
  const s = ctx.get(), pivot = de === 'cible' ? ctx.target : lanceur;
  if (!s.scene || !pivot?.pos) return [];
  const scene = s.scene, portee = casesDansLaPortee(valeurSansTirage(metres, lanceur, cat), echelleDe(scene));
  return acteursEnJeu(s).filter((c) => !!c.pos && !(de === 'cible' && c.id === pivot.id) && distanceDeCombat(scene, pivot, c, cat) <= portee).map((c) => c.id);
}

/** Les adversaires que `auteur` désigne une fois son Test réussi (`pourChaque.qui.auChoix`) : tous quand le nombre les couvre,
 *  d'office les meilleurs (`parValeurAttendue`) sans siège qui surface l'auteur ; sinon une étape par adversaire, le premier
 *  au réticule de la carte (`DESIGNATION_MODE`). Autour de la cible du Flow, elle subit la première, et l'auteur peut s'arrêter là.
 *  HEPG 30 ; TOS 28 l.180 ; TOS 29 */
export function designerLesAdversaires(ctx: ExecCtx, auteur: Combatant, qui: AuChoixDeLAuteur, faire: Flow, oc: OpsCtx, after: Flow): void {
  const { battle, scene, catalogue: cat } = ctx.get();
  const quantite = (f: FormuleAuDR): number => Math.max(0, Math.round(valeurAuDR(f, auteur, oc, cat)));
  const candidats = !battle ? [] : parValeurAttendue(faire as Parameters<typeof parValeurAttendue>[0], auteur, adversairesADesigner(
    { scene, combatants: battle.combatants, voile: voileDuLieu(ctx.get(), auteur) }, auteur, { ...qui, portee: qui.range === undefined ? undefined : quantite(qui.range) }, ctx.target, cat,
  ), { catalogue: cat, combatants: battle.combatants, scene, lieu: faitsDuLieu(ctx.get) });
  const nombre = quantite(qui.count);
  const centre = qui.autourDeLaCible && ctx.target ? [ctx.target] : [];
  const facultatif = !!centre.length && !!candidats.length;
  if ((candidats.length <= nombre && !facultatif) || nombre === 0 || !surfaceDuChoix(ctx.get, auteur.id)) { jouerContreLesDesignes(ctx, [...centre, ...candidats.slice(0, nombre)], faire, oc, after); return; }
  ouvrirLaDesignation(ctx.set, auteur, candidats, {
    designation: { faire, choisis: centre.map((c) => c.id), reste: nombre, ...(facultatif ? { facultatif: true as const } : {}) }, after, opsDeCtx: porterOpsCtx(oc), ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}), differeLaSuite: true,
  }, nomDeSource(oc));
}

/** L'option d'une désignation facultative qui la clôt. TOS 28 l.180 */
export const PERSONNE_D_AUTRE = 'personneDAutre';

/** L'étape où `auteur` désigne l'un des `candidats` pour le sous-Flow que porte `meta.designation`. */
export function ouvrirLaDesignation(set: SetFn, auteur: Combatant, candidats: readonly Combatant[], meta: CascadeStepMeta & Required<Pick<CascadeStepMeta, 'designation'>>, src: string): void {
  pushChoice(set, (i) => ({
    id: `${CIBLE_CHOISIE_KIND}-${auteur.id}-${i}`, kind: CIBLE_CHOISIE_KIND, actorId: auteur.id, icon: 'action/attaque-gratuite',
    label: t('step.cibleChoisie', { src, n: meta.designation.reste }),
    options: [...candidats.map((c) => ({ key: c.id, label: nomDe(c) })), ...(meta.designation.facultatif ? [{ key: PERSONNE_D_AUTRE, label: t('step.cibleChoisie.personne') }] : [])], defaultChoice: candidats[0].id, meta,
  }));
}

/** Joue `faire` contre chacun des `designes`, l'un après l'autre, puis `after` : chacun est à la portée que la désignation a
 *  jugée. */
export function jouerContreLesDesignes(ctx: ExecCtx, designes: readonly Combatant[], faire: Flow, oc: OpsCtx, after: Flow): void {
  const freeAttack = ctx.freeAttack && { ...ctx.freeAttack, designee: true as const };
  jouerLesClotures(ctx.get, ctx.set, [
    ...designes.map((c) => suiteDeCombat({ ...ctx, target: c, ...(freeAttack ? { freeAttack } : {}) }, c, oc, faire)),
    suiteDeCombat(ctx, garanti(ctx.target ?? ctx.caster, CIBLE_CHOISIE_KIND, 'porteur du Flow'), oc, after),
  ]);
}

/** L'intitulé du Round d'un Test opposé étendu : ce que chaque camp a cumulé, et le but. LDB 12 l.160-174 */
export const intituleDuRound = (label: PlayerText, { defenseur, attaquant }: CumulsOpposes, cible: number): PlayerText =>
  t('flow.opposeEtendu', { label, defenseur, attaquant, cible });

/** Le Round d'un Test opposé étendu : l'écart de l'opposition `o` s'ajoute au cumul du vainqueur et se retranche de l'autre, au pas
 *  d'un Test étendu (`extendedTestStep`) sans échec sous 0 dans aucun cœur ; `clos` quand un camp atteint `drCible`, l'issue y étant celle du
 *  défenseur, à l'écart des cumuls. Une égalité parfaite ne compte pas. LDB 12 l.160-174 ; PDTC 27 l.303, l.337 */
export function roundOppose(cumuls: CumulsOpposes, drCible: number, o: ReturnType<typeof resoudreOppositionDeCascade>, cat: Catalogue): { cumuls: CumulsOpposes; clos?: { gagne: boolean; net: number } } {
  if (o.winner === 'egalite') return { cumuls };
  const net = Math.abs(o.attacker.sl - o.defender.sl);
  const { etendu, ...policy } = getTestPolicy(cat);
  const pas = (camp: keyof CumulsOpposes) => {
    const success = o.winner === camp;
    return extendedTestStep(cumuls[camp], { success, sl: success ? net : -net, isDouble: false }, drCible, { ...policy, etendu: { ...etendu, sousZero: 'repart' } });
  };
  const [attaquant, defenseur] = [pas('attaquant'), pas('defenseur')];
  const suite = { attaquant: attaquant.total, defenseur: defenseur.total };
  return { cumuls: suite, ...(attaquant.done || defenseur.done ? { clos: { gagne: defenseur.done, net: suite.defenseur - suite.attaquant } } : {}) };
}

/** Pourquoi `decideur` ne peut pas payer `cout`, celui d'un nœud `choix` : sa Chance (`refusDeLaChance`), sa Détermination (`refusDeDetermination`), sa réserve de Focalisation (`refusDuProdige`), son Destin, l'Avantage dépensable de son camp (`spendableAdvantage`, `AA 84 l.29`) sous le
 *  prix ; `null` payable, ou sans coût. LDB 14 l.217 ; LDB 17 ; EDOC 104 l.39 ; ADE3 79 l.7-9 */
export function refusDuCout(get: Get, decideur: Combatant, cout: CoutChiffre | undefined): RaisonDuRefus | null {
  if (!cout) return null;
  if (cout.en === 'fortune') return refusDeLaChance(get(), decideur, cout.points, get().catalogue);
  if (cout.en === 'focalisation') return refusDuProdige(decideur, cout.points);
  if (cout.en === 'fate') {
    const stock = valeurDeLaReserve(decideur, 'fate');
    return stock < cout.points ? { motif: 'reserveInsuffisante', qui: nomDe(decideur), reserve: 'fate', n: cout.points, stock } : null;
  }
  if (deSaReserve(cout)) return refusDeDetermination(decideur, undefined, get().catalogue) ?? (determinationDe(decideur) < cout.points ? { motif: 'sansDetermination' } : null);
  const avantage = spendableAdvantage(get().battle, decideur);
  return avantage < cout.points ? { motif: 'elanInsuffisant', qui: nomDe(decideur), cout: cout.points, avantage } : null;
}

/** Débite `cout`, payable (`refusDuCout`), à `decideur` : sa Chance, sa Détermination, son Destin, sa réserve de Focalisation, ou la réserve de son camp. */
export function payerLeCout(get: Get, set: SetFn, decideur: Combatant, cout: CoutChiffre): void {
  if (cout.en === 'fortune') depenserLaChance(decideur, get, set, (depense) => depense(), cout.points);
  else if (cout.en === 'focalisation') payerLeProdige(decideur, cout.points);
  else if (cout.en === 'determination' || cout.en === 'fate') {
    journaliser(get, set, varierCeQueDitLaDonnee(decideur, cout.en, -cout.points, get().catalogue).map((fait) => entreeDeFait(decideur, fait)), 'information', { actorId: decideur.id });
  } else direAuJournal(get, set, decideur, campSpend(get, decideur, cout.points));
}

/** La branche `oui` entamerait-elle une Empoignade (op `condition` à `grapple`) que l'auteur et la cible du Flow tiennent
 *  déjà ? LDB 85 l.71 ; LDB 14 l.157 ; CRB 115 l.66 */
export const entameUneEmpoignadeTenue = ({ caster, target }: ExecCtx, oui: Flow): boolean =>
  !!caster && !!target && areGrappling(caster, target) && spellEffectOps(oui).some((o) => o.op === 'condition' && !!o.grapple);

/** Le `puis` du nœud `quantite`, sa valeur choisie `n` liée (`lierLesTirages`). */
export const quantiteLiee = <F>({ tire, puis }: { tire: string; puis: F }, n: number): F =>
  lierLesTirages({ choisie: { tire, de: n }, puis }, () => n).puis;

/** La réserve du véhicule de l'auteur sortirait-elle de sa plage sûre, son score déplacé par une op `jauge` de `puis` ? Un Test
 *  s'y lit réussi ou manqué, à 0 DR. EW 18 l.13-15 */
export function risqueLaSurete(ctx: ExecCtx, puis: Flow, ref: Referent): boolean {
  const { catalogue: cat } = ctx.get();
  const { hull } = ctx.opsCtx ?? {};
  const reserve = hull && jaugesTenues(hull, cat).find((j) => j.surete);
  const surete = reserve && sureteDe(hull, reserve, cat);
  if (!surete) return false;
  const { min, max } = surete;
  const { score } = etatDeLaJauge(hull.jauges, reserve);
  const cc = conditionsDuFlow(ctx, cat);
  const valeur = (f: Formula) => Math.round(resolveFormula(f, ref, undefined, undefined, undefined, undefined, undefined, { issue: ctx.opsCtx?.issue, jetDeLAuteur: { sl: 0 } }, cat));
  const issues = issuesDuFlow(puis as FlowDuMoteur, (n) => (n.kind === 'si' ? [evalCondition(n.condition, cc, cat) ? n.alors : n.sinon]
    : n.kind === 'test' ? [n.reussite, n.echec] : n.kind === 'choix' ? n.options.map((o) => o.flow) : n.kind === 'repartition' ? repartitionHorsDuLancer()
      : [n.kind === 'quantite' ? quantiteLiee(n, valeur(n.defaut)) : n.faire]).map((flow) => ({ flow, poids: 1 })));
  return issues.some(({ feuilles }) => feuilles.some(({ effet }) => effet.ops.some((o) => {
    if (o.op !== 'jauge' || o.facteur !== undefined || o.jauge.id !== reserve.id || (typeof o.delta === 'object' && 'sign' in o.delta)) return false;
    const apres = o.delta === undefined ? o.score : score + valeur(o.delta);
    return apres < min || apres > max;
  })));
}

/** Les combattants que le lanceur peut désigner : encore en jeu, admis par la condition du nœud, à `dispersion` mètres de
 *  chaque cible désignée, et dont le groupe a encore quelqu'un à toucher. */
export function ciblesADesigner(ctx: ExecCtx, { noeud, ids, groupes, reperes = [] }: RepartitionEnCours): Combatant[] {
  const { catalogue, scene } = ctx.get();
  const metres = noeud.dispersion === undefined ? Infinity : valeurSansTirage(noeud.dispersion, garanti(ctx.caster, undefined, 'lanceur de la répartition'), catalogue);
  const proche = (c: Combatant): boolean => reperes.every((r) => distanceDeCombat(scene, r, c, catalogue) * sceneMetresPerTile(scene) <= metres);
  return ids.flatMap((id) => {
    const c = actorIn(ctx.get(), id);
    return c && !c.dead && !c.outOfRencontre && proche(c) && (!groupes || groupes.couverts[id].length > 0) && (!noeud.parmi || evalCondition(noeud.parmi, conditionsDuFlow({ ...ctx, target: c }, catalogue), catalogue)) ? [c] : [];
  });
}

/** La répartition une fois `id` désigné : le rang suivant, `id` retiré si les cibles sont distinctes, et ceux que son groupe a
 *  touchés retirés de tous les autres. */
export const repartitionSuivante = (e: RepartitionEnCours, { id, pos, camp, size, footprint }: Combatant): RepartitionEnCours => ({
  ...e, rang: e.rang + 1, ...(e.noeud.dispersion === undefined || !pos ? {} : { reperes: [...e.reperes ?? [], structuredClone({ pos, camp, size, footprint })] }), ids: e.noeud.distinctes ? e.ids.filter((x) => x !== id) : e.ids,
  ...(e.groupes ? { groupes: { ...e.groupes, couverts: tableTotale(Object.keys(e.groupes.couverts), (x) => e.groupes!.couverts[x].filter((c) => !e.groupes!.couverts[id].includes(c))) } } : {}),
});

/** Ceux du groupe de `cible` à qui le Sort de `lanceur` s'en prend ; une désignation sans groupe se juge au lancer. LDB 40 l.25-31 */
export const agressesDuGroupe = (get: Get, lanceur: Combatant, { groupes }: RepartitionEnCours, cible: Combatant): Combatant[] =>
  (groupes?.couverts[cible.id] ?? []).flatMap((id) => actorIn(get(), id) ?? []).filter((c) => sortSEnPrendA(lanceur, c, groupes!.lancer.spell, get().catalogue));

/** La désignation qui vaut le plus pour `lanceur` parmi `cibles`, à égalité la première ; aucune si aucune ne vaut rien. */
export function designationDOffice(ctx: ExecCtx, lanceur: Combatant, { noeud, groupes }: RepartitionEnCours, cibles: readonly Combatant[]): Combatant | undefined {
  const evalue = { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: ctx.get().catalogue, drDOption: ctx.opsCtx?.drDOption, lieu: faitsDuLieu(ctx.get) };
  if (!groupes) return meilleureCible(lanceur, garanti(noeud.effects, lanceur.id, 'effets de la répartition'), cibles, evalue);
  const mieux = meilleurGroupe(lanceur, groupes.lancer.spell, cibles.map((c) => ({ centre: c, couverts: groupes.couverts[c.id].flatMap((id) => actorIn(ctx.get(), id) ?? []) })), { ...evalue, landProb: 1 });
  return mieux?.item.centre;
}

/** La clé de l'option qui renonce aux désignations restantes. */
export const PASSER = 'passer';

/** L'entrée de journal qui dit la personne désignée pour `cible`, ou qu'il n'y en a aucune. */
export function ligneDeDesignation(cible: Combatant, personne: Pick<Personne, 'id' | 'label'> | undefined, oc: Pick<OpsCtx, 'label' | 'source'>): EntreeDuJournal {
  return personne
    ? entreeDeFait(cible, { genre: 'designation', cible: cible.id, camp: campOf(cible), valeur: 0, designe: { quoi: 'personne', personne: { id: personne.id, nom: personne.label } } }, sourceDuLot(oc))
    : entreeDeSansObjet(dataLabel(nomDeSource(oc)), { motif: 'sansPersonneADesigner' });
}

/** Ce qu'une option offerte à `c`, celle qui décline (`decline`) ou une autre, engage : son effet `branche` en prose joueur (`detailDeBranche`), un Test
 *  sous `cc` avec sa Difficulté et la Colère qu'il risque ; pour l'offre d'un `acte`, ce qu'elle dépense de sa période.
 *  LDB 40 l.36, l.95 */
export function detailDeLOffre(c: Combatant, decline: boolean, branche: Flow | undefined, cc: ConditionCtx, acte: ActeReconnu | undefined, cat: Catalogue): { detail?: string } {
  if (branche?.kind !== 'test') return branche && !flowMuet(branche) ? detailDeBranche(branche, cat) : acte && decline ? { detail: t('offre.acte.non') } : {};
  const { test } = branche;
  const { difficulty } = resoudreFlowTest(test, { cc, sujet: c, catalogue: cat });
  const dite = (f: Flow): string => (flowMuet(f) ? t('codex.flow.rien') : humanizeFlow(f, [], cat));
  return { detail: [
    t('offre.test', { sujet: deElide(testSkillLabel(test, cat) ?? t('codex.flow.unTest')), difficulte: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)), ok: dite(branche.reussite), ko: dite(branche.echec) }),
    ...(viseLeTest(TEST_DE_PRIERE, test, cat) && c.sinPoints ? [t('offre.colere', { n: c.sinPoints })] : []),
    ...(acte ? [t('offre.acte.oui')] : []),
  ].join(' ') };
}

/** Ce qu'accomplirait l'effet `flow` d'une option sous `ctx` : l'attaque gratuite qu'il accorde. LDB 40 l.25-31 */
export function faitsDeLaGratuite(ctx: Pick<ExecCtx, 'get' | 'freeAttack'>, flow: Flow | undefined): FaitAccompli[] {
  const cible = ctx.freeAttack && 'targetId' in ctx.freeAttack && flow && flowHasFreeAttack(flow) ? inBattleId(ctx.get().battle, ctx.freeAttack.targetId) : undefined;
  return cible ? [agressionDe(cible)] : [];
}
