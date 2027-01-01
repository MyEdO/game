import { crochetDuPhenomene } from '../magieDuLieu';
import { crochetDuSortDetourne } from '../combat/sortDetourne';
import { lierLesTirages } from '../../engine/tiragesDeFlow';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { appliquerJusquAuSol, crochetDuSol } from '../objetsAuSol';
import type { Get, Set as SetFn } from '../flowTypes';
import { tablesPosees } from '../tablesPosees';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import type { ClotureALier, OpsCtxPorte, Suite } from '../pendings/cloture';
import type { Combatant, ShipPoste } from '../../engine/types';
import { gelerOpsCtx, type OpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { poserLesDes, DECISION_DE_RELANCE, cleDeDe, demandesDeDes, type DemandeDe } from '../../engine/faitsDOp';
import { seJoueSurLesHerosVises } from '../../engine/famillesDOps';
import { referentDuLancer, valeurAuxDes } from '../../engine/formule';
import type { Referent } from '../../engine/formule';
import { catalogueDu } from '../../engine/catalogueDu';
import { choixDeLAuteur } from '../../engine/opAChoix';
import type { OpAChoix } from '../../engine/opAChoix';
import { crochetsDeCorruption } from '../corruptionFlow';
import { degatsDeChute } from '../../engine/movement';
import { lanceDeuxFois } from '../../engine/combatFeatures/dispatch';
import { nomDIndividu, pnjDeSceneHorsRencontre } from '../monde/sceneNpc';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { etatAZeroTenu } from '../../engine/shipBuild';
import { etatDeLaJauge, jaugeDuCatalogue, jaugesTenues, sureteDe } from '../../engine/jauges';
import { emitCombatEvent } from '../combatEvents';
import { crochetDePoussee } from '../combat/poussee';
import { crochetDImparfaite } from '../combat/contrecoupDuSort';
import { crochetDuCavalier, crochetDeTeleportation, crochetsDInvocation, crochetDeLaFrayeur } from '../combat/crochets';
import { crochetDeZoneDeplacee } from '../combat/poseDuSort';
import { crochetDeZone } from '../combat/coup';
import { crochetDeLOups } from '../combat/passive';
import { ouvrirLesContagions } from '../combat/contagionsDeFin';
import { crochetsDeBlessure } from '../combat/perteHorsCoup';
import { crochetDuTourPerdu } from '../mount';
import { reporterALaProchaineAventure } from '../opsDIntermede';
import { jouerLesFinsDEffet } from '../combat/testsSubis';
import { jouerLesOpsDuMonde } from '../opsDuMonde';
import type { ContexteDuMonde } from '../opsDuMonde';
import type { EffectOp } from '../../engine/flowCore';
import { leafOpsCtx } from '../../engine/flowCore';
import { pushStep } from '../cascade';
import { accueilDuMonde } from '../sequenceOuverte';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import { gardeDeDeuxJets, tableStep } from '../etapesATable';
import { choiceStep } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { touchActors } from '../combatOrParty';
import { actorIn, coqueParId, porteurParId } from '../monde/combatants';
import { referentDeScene, referentDuHeros } from '../navireOps';
import { garanti } from '../../lib/garanti';
import { crochetDuLien } from '../lienDeLaBete';
import { crochetDuBruit } from '../combat/entreeDansLAura';
import { crochetDuFeu } from '../feuDuDecor';
import { crochetDuDecorAgrandi } from '../decorAgrandi';
import { crochetDesPieges } from '../pieges';
import { crochetDeLaPorte } from '../porteDuDecor';
import { crochetDeRevelation } from '../revelation';
import { crochetDeLEtatDuLieu } from '../etatsPosesDesLieux';
import { crochetDeLaConception } from '../enfants';
import { crochetDuRetraitDuJeu } from '../retraitDuJeu';
import { crochetDuCiel } from '../meteoDuLieu';
import { journaliser } from '../combatLog';
import { tenuParUnHumain } from '../sieges';
import { metaDesVoyageurs, voyageursDuHeros } from '../voyageursDuTrajet';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { campAdvantageHooks } from '../combat/advantagePool';
import { placeDuHeros } from '../compagnies';
import type { EntreeDuJournal } from '../../engine/journal';
import { MAIN_RENDUE } from './marche';
import { comptePorteursDeSuite } from './suites';
import { drainPendingLog, enfilerAuJournal, revealPurpose } from './journal';
import { scheduleDelayedOps } from './echeances';
import { rattraperLaChute, jouerLaChute } from './chute';
import { deSansFenetre } from '../testSansFenetre';
import { desDuMJMontres } from '../etalLotFlow';

/** Applique les ops d'UNE feuille EffectOp à `c` — SOURCE UNIQUE des exécuteurs d'EffectOp (handler de
 *  scène `ops`, `runCombatFlow`, runner de consommable) : pendant un interlude, celles « pendant la prochaine aventure »
 *  partent à la clôture (`reporterALaProchaineAventure`), les `delayed` sont PROGRAMMÉES
 *  (`scheduleDelayedOps`), celles des héros visés jouées d'abord sur `c` (`jouerLesOpsDuMonde`), les `zone` qui portent leur durée posées (`crochetDeZone`), les invocations jouées (`crochetsDInvocation`), les Imparfaites tirées (`crochetDImparfaite`), l'occupant d'un objet joué (`crochetDeLOccupant`), les poussées (`crochetDePoussee`) et les téléportations (`crochetDeTeleportation`), les temps de maladie remis à l'ouvreur de l'appelant s'il en a un, le reste passe par `applyOps` avec le contexte de la FEUILLE (`leafOpsCtx` —
 *  untilTime/label bakés priment, sinon le contexte appelant ; sans lanceur au contexte, celui du lancer dont la feuille vient). Renvoie le journal, ou `MAIN_RENDUE`
 *  si les dés de la feuille sont partis à la porte (l'appelant confie alors SA SUITE à l'étape ouverte,
 *  cf. `confierLaSuite`).
 *
 *  FAIL-FAST assumé : l'énumération des dés (`demandesDeDes`) LÈVE sur donnée malformée (table de chute
 *  inconnue, coque absente au contexte) AVANT qu'aucune op de la feuille ne s'applique — une feuille
 *  qu'on ne sait pas annoncer entièrement ne s'applique pas à moitié. Même politique que le `case`
 *  correspondant du moteur, qui levait déjà au même endroit. */
export function applyLeafOps(get: Get, set: SetFn, visee: Combatant, feuille: EffectOp, base: OpsCtx): EntreeDuJournal[] | typeof MAIN_RENDUE {
  const e = structuredClone(feuille); // #2097
  const etat = get();
  const catalogue = base.catalogue ?? etat.catalogue;
  const now = base.now ?? etat.gameTime;
  const lancer = e.source?.lancer, lanceur = base.caster ?? (lancer && (porteurParId(etat, lancer.parId) ?? pnjDeSceneHorsRencontre(etat, lancer.parId, null))); // LDB 43 l.20
  const ctx = leafOpsCtx({
    ...base, ...(base.drDIncantation === undefined && lancer ? { drDIncantation: lancer.dr, drDOption: lancer.drDOption ?? 0 } : {}), ...(lanceur ? { caster: lanceur } : {}), now, catalogue, resolveTrapping: objetDuNarratif(etat.campaignNarratif, catalogue),
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...crochetDeZone(get, set), ...crochetsDInvocation(get, set), ...crochetDImparfaite(get, set), ...crochetDeLOups(get, set), ...crochetDeLaFrayeur(get, set), ...crochetDeLOccupant(get, set), ...crochetDePoussee(get, set),
    ...crochetDeTeleportation(get, set), ...crochetDeZoneDeplacee(get, set), ...crochetDuRetraitDuJeu(get, set), ...crochetDuSortDetourne(get, set), ...crochetDuLien(get, set), ...crochetDuCavalier(get, set), ...crochetDuCiel(get, set), ...crochetDeRevelation(get, set), ...crochetDeLEtatDuLieu(get, set), ...crochetDuPhenomene(get, set), ...crochetDeLaConception(get, set), ...crochetDuBruit(get, set), ...crochetDuFeu(get, set), ...crochetDuDecorAgrandi(get, set), ...crochetDeLaPorte(get, set), ...crochetDesPieges(get, set),
    onChoixDOp: crochetDuChoixDOp(get, set),
    ...(base.onTempsDeMaladie ? { onTempsDeMaladie: base.onTempsDeMaladie } : {}),
  }, e);
  const maintenant = reporterALaProchaineAventure(get, set, visee.id, e.ops, ctx);
  const avant = comptePorteursDeSuite(get());
  const { reste: rest, lignes: duMonde } = jouerLesOpsDuMonde(get, set, maintenant, {
    label: ctx.label, referent: () => visee, heros: () => [visee.id], surObjet: ctx.objet !== undefined, ...(ctx.source !== undefined ? { source: ctx.source } : {}), ...(ctx.issue !== undefined ? { issue: ctx.issue } : {}),
  });
  const lignes = [...duMonde];
  const c = apresLesOpsDuMonde(get, visee, maintenant);
  // CANAL op → applier (#1508) : les dés que ces ops DEMANDENT (`demandesDeDes`) passent par la porte
  // avant que quoi que ce soit ne s'applique — une étape à dé nu par dé, appendue à la séquence en vol,
  // affichable/lançable/posable comme un Critique. La feuille s'applique à la RÉSOLUTION du dernier dé
  // (`operationsDe`), avec les valeurs tombées. Aucune demande ⇒ chemin inchangé.
  if (ouvrirLesDes(get, set, c, rest, ctx)) {
    if (lignes.length) journaliser(get, set, lignes, 'etat', { actorId: c.id });
    // Des dés joués d'office (`ouvrirAuSlotLibre`) ne tiennent pas la main : la feuille est déjà appliquée.
    return comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : [];
  }
  programmerLesDifferees(get, set, c, rest, ctx);
  const immediates = rest.filter((o) => o.op !== 'delayed');
  const portes = c.activeEffects;
  if (immediates.length) lignes.push(...appliquerLesOps(get, set, c, immediates, ctx));
  // LDB 46 l.163 ; RM 48 l.83
  if (portes && immediates.some((o) => o.op === 'leverLEffetDurable' || o.op === 'fermerLeGesteOffert')) lignes.push(...jouerLesFinsDEffet(get, set, c, portes.filter((e) => !c.activeEffects?.includes(e))));
  // La touche de la feuille se lit aux nœuds suivants du Flow, comme au marcheur pur (`runPureFlowLines`).
  base.woundsDealt = ctx.woundsDealt;
  base.blessuresRecues = ctx.blessuresRecues;
  base.miracleCompte = ctx.miracleCompte;
  if (!get().battle) lignes.push(...drainPendingLog(get, set).map((e) => e.entree));
  if (comptePorteursDeSuite(get()) <= avant) return lignes;
  set(touchActors(get()));
  journaliser(get, set, lignes, 'etat', { actorId: c.id });
  return MAIN_RENDUE;
}

/** Applique `ops` à `c` (`appliquerJusquAuSol`), puis juge la réserve ou la plage sûre qu'elles déplacent (`emettreHorsSurete`), leurs lignes déjà au journal. */
function appliquerLesOps(get: Get, set: SetFn, c: Combatant, ops: GameOp[], ctx: OpsCtx): EntreeDuJournal[] {
  const avant = ecartALaSurete(c, catalogueDu(ctx)) === undefined ? undefined : photoDeLaReserve(c);
  const lignes = appliquerJusquAuSol(get, set, c, ops, ctx);
  if (!avant || ctx.horsDuTour || ecartALaSurete({ ...c, ...avant }, catalogueDu(ctx)) === ecartALaSurete(c, catalogueDu(ctx))) return lignes;
  enfilerAuJournal(get, set, lignes, c.id);
  emettreHorsSurete(get, set, c, { etat: avant, dUnServant: !!ctx.caster && ctx.caster.id !== c.id });
  return [];
}

/** Ce qu'il faut du véhicule `c` pour juger sa réserve après coup (`emettreHorsSurete`). */
const photoDeLaReserve = ({ conditions, jauges }: Combatant): Pick<Combatant, 'conditions' | 'jauges'> => structuredClone({ conditions, jauges });

/** De combien la réserve du véhicule `c` sort de sa plage sûre (`sureteDe`) ; `undefined` sans réserve à plage. EW 18 l.13-15 */
function ecartALaSurete(c: Combatant, cat: Catalogue): number | undefined {
  const jauge = jaugesTenues(c, cat).find((j) => j.surete);
  const surete = jauge && sureteDe(c, jauge, cat);
  if (!surete) return undefined;
  const { score } = etatDeLaJauge(c.jauges, jauge);
  return Math.max(0, surete.min - score, score - surete.max);
}

/** ÉMETTEUR UNIQUE d'`onHorsSurete`, sur le véhicule `c` dont la réserve est hors de sa plage sûre (`Jauge.surete`) : au début du
 *  Round (sans `avant`) ; pendant un Tour, quand elle en sort, le score ou la borne déplacés, ou quand le geste d'un servant l'en
 *  éloigne. Une épave n'en émet pas (`etatAZeroTenu`). EW 17 l.28 ; EW 18 l.13-15 ; EW 19 l.122 */
export function emettreHorsSurete(get: Get, set: SetFn, c: Combatant, avant?: { etat: Pick<Combatant, 'conditions' | 'jauges'>; dUnServant: boolean }): void {
  const { battle, catalogue } = get();
  if (!battle || isOutOfAction(c, catalogue) || etatAZeroTenu(c, catalogue)) return;
  const dehors = ecartALaSurete(c, catalogue);
  const deja = avant && (ecartALaSurete({ ...c, ...avant.etat }, catalogue) ?? 0);
  if (!dehors || (deja !== undefined && (dehors <= deja || (deja > 0 && !avant?.dUnServant)))) return;
  emitCombatEvent('onHorsSurete', { get, set, battle, audience: [c], sink: (e, porteur) => enfilerAuJournal(get, set, [e], (porteur ?? c).id) });
}

/** Joue `ops` sur `cible` par le chemin complet d'une feuille (`applyLeafOps`) ; rend les lignes du journal à dire tout de
 *  suite, aucune quand ses dés sont partis à la porte : la conséquence se dit alors à leur chute. */
export function jouerDesOps(get: Get, set: SetFn, cible: Combatant, ops: readonly GameOp[], base: OpsCtx): EntreeDuJournal[] {
  if (!ops.length) return [];
  const issue = applyLeafOps(get, set, cible, { type: 'ops', ops: [...ops] }, base);
  return issue === MAIN_RENDUE ? [] : issue;
}

/** Prend `cout` à la réserve de `coque`, au nom de `auteur`. EW 16 l.17-31 ; EW 18 l.31 ; EW 19 l.7 */
export const payerDeLaReserve = (get: Get, set: SetFn, auteur: Combatant, coque: Combatant, { en, points }: NonNullable<ShipPoste['cout']>): EntreeDuJournal[] =>
  jouerDesOps(get, set, coque, [{ op: 'jauge', jauge: { id: jaugeDuCatalogue(en.id, get().catalogue).id }, delta: -points }], { idNeuf: get().forgerUnId, auteurId: auteur.id, caster: auteur });

/** L'acteur `c` relu de l'état quand une op de `ops` s'est jouée sur les héros visés, dont le geste écrit un acteur neuf
 *  (`ecrireActeur`) ; `c` sinon. */
export const apresLesOpsDuMonde = <C extends Combatant | undefined>(get: Get, c: C, ops: readonly GameOp[]): C =>
  (c && ops.some(seJoueSurLesHerosVises) ? (actorIn(get(), c.id) as C | undefined) ?? c : c);

/** L'invite et l'icône du choix que laisse l'op `o`. */
function inviteDuChoixDOp(o: OpAChoix, cat: Catalogue): Pick<Parameters<typeof choiceStep>[0], 'label' | 'icon'> {
  if (o.op === 'grantTrait') return { label: t('step.choixDOp.trait', { trait: refLabel('traits', o.trait, undefined, cat) }), icon: 'magie/puissance' };
  if (o.op === 'augmentWeapon') return { label: t('step.choixDOp.arme'), icon: 'objet/arme' };
  if (o.op === 'suspendreLObjet') return { label: t('step.choixDOp.suspension'), icon: 'magie/puissance' };
  if (o.op === 'effetsDeclenches' || o.op === 'push') return { label: t('step.choixDOp.cap'), icon: 'voyage/boussole' };
  if (o.op === 'sortOuvert') return { label: t('step.choixDOp.sort'), icon: 'magie/puissance' };
  if (o.op === 'grantPsychTrait' || o.op === 'aura') return { label: t('step.choixDOp.psychologie'), icon: 'mecanique/psychologie' };
  if (o.op === 'meteoImposee') return { label: t(`step.choixDOp.ciel.${o.auChoix[0]}`), icon: 'meteo/pluie' };
  if (o.op === 'perdreUnAcquis') return { label: t('step.choixDOp.acquis'), icon: 'magie/puissance' };
  if (o.op === 'objetPerdu') return { label: t(o.aLaTire ? 'step.choixDOp.objetVole' : 'step.choixDOp.objetPerdu'), icon: 'objet/divers' };
  if (o.op === 'ecouler') return { label: t('step.choixDOp.vente'), icon: 'objet/divers' };
  if (o.op === 'damageArmour') return { label: t('step.choixDOp.localisation'), icon: 'objet/divers' };
  if (o.op !== 'poserDesQualites') return { label: t('step.choixDOp.objet'), icon: 'objet/divers' };
  return { label: t(`step.choixDOp.${o.auChoix}`), icon: 'objet/divers' };
}

/** Le crochet d'`applyOps` qui joue les ops de l'occupant des objets de la cible (`OpsCtx.onOccupant`), sous la Qualité qui les
 *  porte (`jouerLOccupant`). ADE II 21 l.177 */
export const crochetDeLOccupant = (get: Get, set: SetFn): Required<Pick<OpsCtx, 'onOccupant'>> => ({
  onOccupant: (op, cible, { source, now }) => (source?.kind === 'qualite' ? tablesPosees().jouerLOccupant(get, set, cible, op, source.id, now ?? get().gameTime) : []),
});

/** Le crochet d'`applyOps` qui ouvre à l'humain qui tient la cible le choix qu'une op lui laisse (`OpsCtx.onChoixDOp`).
 *  EDOC 100 l.20, EDOC 103 l.15 ; LDB 85 l.207 ; ADE II 21 l.109, l.113, l.247 ; HEPG 42 l.35, l.81 ; LDB 40 l.80 ; LDB 47 l.236 */
export function crochetDuChoixDOp(get: Get, set: SetFn): NonNullable<OpsCtx['onChoixDOp']> {
  return (cible, op, options, ctx) => {
    const decideur = choixDeLAuteur(op) ? ctx.caster ?? cible : cible;
    if (!tenuParUnHumain(get(), decideur.id)) return false;
    pushStep(set, (index) => choiceStep({
      id: `choixDOp-${cible.id}-${index}`,
      kind: 'choixDOp',
      actorId: decideur.id,
      ...inviteDuChoixDOp(op, ctx.catalogue ?? get().catalogue),
      options,
      meta: { differeLaSuite: true, ...(decideur.id === cible.id ? {} : { choiceTargetId: cible.id }), operationsDe: [op], opsDeCtx: porterOpsCtx(ctx) },
    }), revealPurpose('sequence', false));
    return true;
  };
}

/** Pousse l'étape à DÉ NU `spec` dans la séquence de `purpose` ; la séquence qu'elle ouvre hors combat et qu'aucun siège ne
 *  tient se joue d'office (`ouvrirAuSlotLibre`). MyEdO/game#6612 */
function pousserLeDe(get: Get, set: SetFn, spec: Parameters<typeof pushDie>[1], purpose: Parameters<typeof pushDie>[2]): void {
  ouvrirAuSlotLibre(get, set, () => pushDie(set, spec, purpose));
}

/** Le choix de garder le tirage tombé, `resultat`, ou de le relancer (`DECISION_DE_RELANCE`) ; l'automate garde. DSLF 022 l.5 */
const choixDeRelance = (resultat: string) => ({
  icon: 'navigation/des' as const, defaultChoice: 'garder',
  options: [{ key: 'garder', label: t('op.tirage.garder', { resultat }) }, { key: 'relancer', label: t('verbe.relancer') }],
});

/** OUVRE à la porte UN dé demandé par les ops de `cible`, au porteur qui le jette : l'auteur de l'effet pour un dé posé
 *  (`DemandeDe.posee`), la cible sinon, le monde pour la coque du navire de campagne. #1508 ; `.claude/rules/moteur-et-flux.md` */
export function ouvrirDesDOps(get: Get, set: SetFn, cible: Combatant, ops: GameOp[], ctx: OpsCtx, demande: DemandeDe, groupe?: string): void {
  const porteur = demande.posee ? ctx.caster ?? cible : cible;
  const duMonde = !porteurParId(get(), porteur.id);
  const spec = {
    id: `operationsDe-${cible.id}-${demande.cle}`,
    kind: 'operationsDe',
    label: demande.libelle,
    ...(duMonde ? { worldOwner: true as const } : { actorId: porteur.id }),
    meta: {
      differeLaSuite: true,
      ...(duMonde || porteur.id !== cible.id ? { choiceTargetId: cible.id } : {}),
      operationsDe: ops,
      opsDeCle: demande.cle,
      ...(groupe ? { opsDeGroupe: groupe } : {}),
      opsDeCtx: porterOpsCtx(ctx),
    },
  } as const;
  const purpose = revealPurpose('sequence', false);
  if (demande.decision !== undefined) {
    const { label, ...etape } = spec;
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => choiceStep({
      ...etape, id: `${spec.id}-${i}`, label, actorId: porteur.id, ...choixDeRelance(demande.decision!),
    }), purpose));
    return;
  }
  const deuxFois = demande.deuxJets !== undefined && lanceDeuxFois(cible, demande.deuxJets, get().catalogue); // MSRC 61 l.181
  if (demande.table) {
    const { enjeu, ...table } = demande.table;
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => {
      const etape = { ...spec, id: `${spec.id}-${i}`, icon: 'navigation/des', table, stake: enjeu } as const;
      return deuxFois ? gardeDeDeuxJets(get, etape, cible.id) : tableStep(etape);
    }, purpose));
    return;
  }
  const etape = { ...spec, icon: 'journal/chute', spec: demande.spec, ...(demande.unite ? { unite: demande.unite } : {}) } as const;
  if (deuxFois) ouvrirAuSlotLibre(get, set, () => pushStep(set, () => gardeDeDeuxJets(get, etape, cible.id), purpose));
  else pousserLeDe(get, set, etape, purpose);
}

/**
 * OUVRE à la porte UN dé de MONDE (#1508) : étape à DÉ NU, ou à TABLE quand la demande en porte une (`DemandeDe.table`), sans acteur (`worldOwner`), appendue à la séquence en vol
 * (`accueilDuMonde`, MyEdO/game#7138), posable sous « Dés fixés », qui fait attendre la suite de l'appelant (`differeLaSuite`), avec les
 * voyageurs du héros porteur `porteurId` (`voyageursDuHeros`), dont le dé suit la tenue (`cascade.porteurDe`). La grappe se reconnaît par
 * `opsDeCle`/`opsDeGroupe` (`desDeLaGrappe`) ; l'applier du `kind` ouvre le dé suivant ou joue le demandeur.
 */
export function pousserUnDeDuMonde(get: Get, set: SetFn, kind: 'operationsDuMondeDe' | 'valeurLieeDe' | 'possessionDe' | 'effetDe', demande: DemandeDe, porteurId: string | undefined, meta: CascadeStepMeta, groupe?: string): void {
  const porte = { ...(porteurId === undefined ? {} : metaDesVoyageurs(voyageursDuHeros(get(), porteurId))), ...meta, differeLaSuite: true, opsDeCle: demande.cle, ...(groupe ? { opsDeGroupe: groupe } : {}) };
  const { decision } = demande;
  if (decision !== undefined) {
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => choiceStep({
      id: `${kind}-${demande.cle}-${i}`, kind, label: demande.libelle, actorId: garanti(porteurId, kind, 'porteur de la décision'), meta: porte, ...choixDeRelance(decision),
    }), accueilDuMonde));
    return;
  }
  if (demande.table) {
    const { enjeu, ...table } = demande.table;
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => tableStep({ id: `${kind}-${demande.cle}-${i}`, kind, label: demande.libelle, icon: 'navigation/des', worldOwner: true, table, stake: enjeu, meta: porte }), accueilDuMonde));
    return;
  }
  pousserLeDe(get, set, {
    id: `${kind}-${demande.cle}`,
    kind,
    label: demande.libelle,
    icon: 'navigation/des',
    spec: demande.spec,
    worldOwner: true,
    ...(demande.unite ? { unite: demande.unite } : {}),
    ...(demande.auMJ ? { auMJ: demande.auMJ } : {}),
    meta: porte,
  }, accueilDuMonde);
}

/**
 * OUVRE à la porte UN dé demandé par une op du MONDE (#1508, `demandesDeDesDuMonde`) ; l'applier `operationsDuMondeDe`
 * enchaîne le dé suivant de la grappe, ou rejoue l'op par `jouerLesOpsDuMonde` avec les dés tombés. Le contexte du
 * monde (libellé, héros visés, porteur, rangée source, issue du Test, compagnie qui cotise) est porté en ids, sous la tenue du porteur, sinon du premier héros visé. CRB 046 l.9 ; MyEdO/game#7138
 */
export function ouvrirLeDeDuMonde(get: Get, set: SetFn, o: GameOp, ctx: Pick<ContexteDuMonde, 'label' | 'heros' | 'porteur' | 'source' | 'cotisation' | 'objet' | 'cuvee' | 'issue'>, demande: DemandeDe, groupe?: string): void {
  const heros = ctx.heros();
  pousserUnDeDuMonde(get, set, 'operationsDuMondeDe', demande, ctx.porteur ?? heros[0], {
    operationsDe: [o],
    mondeHeros: [...heros],
    ...(ctx.label !== undefined ? { mondeLabel: ctx.label } : {}),
    ...(ctx.porteur !== undefined ? { mondePorteur: ctx.porteur } : {}),
    ...(ctx.source !== undefined ? { mondeSource: ctx.source } : {}),
    ...(ctx.objet !== undefined ? { mondeObjet: ctx.objet } : {}),
    ...(ctx.cuvee !== undefined ? { mondeCuvee: ctx.cuvee } : {}),
    ...(ctx.issue !== undefined ? { issue: ctx.issue } : {}),
    ...(ctx.cotisation !== undefined ? { mondeCompagnie: ctx.cotisation.compagnie } : {}),
  }, groupe);
}

/** Le référent d'une formule que porte le héros `porteurId` : ce héros placé, sinon le référent de la scène
 *  (`referentDeScene`). */
export function referentDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string | undefined): Referent | undefined {
  const heros = porteurId === undefined ? undefined : placeDuHeros(s, porteurId)?.heros;
  return heros ? referentDuHeros(s, heros) : referentDeScene(s);
}

/** Le héros qui porte la suite `reprise` hors du combat ; `undefined` sans porteur, ou pour une suite de combat. */
const porteurDeLaReprise = (reprise: ClotureALier): string | undefined =>
  (reprise.verbe === 'reprendreFlow' ? reprise.porteur?.heroId : reprise.verbe === 'reprendreFlowDeCombat' || reprise.verbe === 'denouerLeContrecoup' || reprise.verbe === 'passerLesTravaux' || reprise.verbe === 'naitre' ? undefined : reprise.heroId);

type DonDePossession = Extract<Effect, { type: 'givePossession' }>;

/** Le dé que le don `e` attend : s'il a lieu (`chance`), son espèce parmi `parmi` (`auHasard`), puis son âge
 *  (`jeune.chance`) ; `undefined` : tout est tombé. ADE3 69 l.5-11 */
export function tirageDuDon(e: DonDePossession): DemandeDe | undefined {
  if (e.chance !== undefined) return { cle: 'chance', spec: { n: 1, sides: 100 }, libelle: t('eff.possession.chance', { chance: e.chance }) };
  if (e.auHasard && e.parmi) return { cle: 'espece', spec: { n: 1, sides: e.parmi.length }, libelle: t('eff.possession.espece') };
  return typeof e.jeune === 'object' ? { cle: 'jeune', spec: { n: 1, sides: 100 }, libelle: t('eff.possession.jeune', { chance: e.jeune.chance }) } : undefined;
}

/** Le don `e` une fois tombé le dé que `tirageDuDon` lui demande ; `null` : il n'a pas lieu. ADE3 69 l.5-11 */
export function donResolu(e: DonDePossession, total: number): DonDePossession | null {
  if (e.chance !== undefined) {
    const { chance, ...don } = e;
    return total <= chance ? don : null;
  }
  if (e.auHasard && e.parmi) {
    const { auHasard: _, parmi, ...don } = e;
    return { ...don, possession: parmi[total - 1] };
  }
  const { jeune, ...don } = e;
  return typeof jeune === 'object' && total <= jeune.chance ? { ...don, jeune: true } : don;
}

/** Le référent des valeurs liées d'une suite, lu de sa reprise : le lanceur et la cible de la pile pour un Flow de combat
 *  (`surLaCible`), le lanceur d'un contrecoup, l'acteur qui la porte pour une durée, le porteur de la suite sinon (`referentDuPorteur`). */
function referentDeLaReprise(get: Get, reprise: ClotureALier): Combatant | Referent {
  if (reprise.verbe === 'jouerLUsage' || reprise.verbe === 'poserLaPeineDeReeducation') return garanti(porteurParId(get(), reprise.heroId), reprise.heroId, 'porteur de la durée');
  if (reprise.verbe === 'denouerLeContrecoup') return garanti(actorIn(get(), reprise.contrecoup.casterId), reprise.contrecoup.casterId, 'lanceur du contrecoup');
  if (reprise.verbe !== 'reprendreFlowDeCombat') return garanti(referentDuPorteur(get(), porteurDeLaReprise(reprise)), 'valeur liée', 'porteur ou meneur du groupe');
  const cible = garanti(actorIn(get(), reprise.cibleId), 'valeur liée', 'cible de la pile');
  const lanceur = reprise.ctx.casterId ? actorIn(get(), reprise.ctx.casterId) : undefined;
  return referentDuLancer(lanceur ?? cible, cible, get().catalogue);
}

/**
 * LIE les valeurs d'une suite différée (`lierLesTirages` sur la clôture entière) sur les dés que la porte a posés (#5488) :
 * chaque terme `{dice}` d'une définition est un dé de MONDE, sous la clé `cleDeDe(rang, nom)` ; la valeur est la formule
 * évaluée sur ces dés (`valeurAuxDes`) contre le référent de la reprise. Tous tombés (`des`) ou aucun demandé : la clôture
 * liée. Sinon le premier manquant s'ouvre (`pousserUnDeDuMonde`), libellé par `reprise.label` ou du titre d'un Flow, porteur de `reprise`, et
 * `MAIN_RENDUE`. Un dé que le meneur seul lit tombe aussitôt, sans fenêtre, sauf quand ses dés se montrent (`desDuMJMontres`). MDG 79 l.164-166
 */
export function lierLaSuite<C extends ClotureALier>(get: Get, set: SetFn, reprise: C, des?: ReadonlyMap<string, number>, groupe?: string): C | typeof MAIN_RENDUE {
  let manque: DemandeDe | undefined;
  const lie = lierLesTirages(reprise, (de, nom, auMJ) => Math.round(valeurAuxDes(de, referentDeLaReprise(get, reprise), (spec, rang) => {
    const cle = cleDeDe(rang, nom);
    const pose = des?.get(cle);
    if (pose !== undefined) return pose;
    if (auMJ && !desDuMJMontres(get())) return deSansFenetre(spec);
    manque ??= { cle, spec, libelle: t('eff.valeurLiee.de', { label: dataLabel(reprise.label, t('eff.titreDeFlux')) }), ...(auMJ ? { auMJ } : {}) };
    return 0;
  }, get().catalogue)));
  if (!manque) return lie;
  pousserUnDeDuMonde(get, set, 'valeurLieeDe', manque, porteurDeLaReprise(reprise), { valeursALier: [reprise] }, groupe);
  return MAIN_RENDUE;
}

/** Les ops DIFFÉRÉES que porte une étape — le `meta` est une union (il porte aussi des ids), donc la
 *  lecture NOMME ce qu'elle attend : un tableau d'objets à `op`. Rien d'autre n'est appliqué. */
export function opsDeLEtape(step: CascadeStep): GameOp[] | null {
  const v = step.meta?.operationsDe;
  if (!Array.isArray(v) || !v.every((o) => typeof o === 'object' && o !== null && 'op' in o)) return null;
  return v as GameOp[];
}

/** Programme chaque op `delayed` d'`ops` sur `cible`, aux dés que la porte a posés (`ctx.des`). */
function programmerLesDifferees(get: Get, set: SetFn, cible: Combatant, ops: readonly GameOp[], ctx: OpsCtx): void {
  const posees = structuredClone(ops);
  if (ctx.des) poserLesDes(posees, ctx.des);
  for (const o of posees) {
    if (o.op === 'delayed') scheduleDelayedOps(get, set, cible, o, { now: ctx.now ?? get().gameTime, label: ctx.label, source: ctx.source, catalogue: ctx.catalogue, drs: ctx, lanceur: ctx.caster });
  }
}

export function applyOpsReprises(get: Get, set: SetFn, cible: Combatant, ops: GameOp[], ctx: OpsCtx) {
  programmerLesDifferees(get, set, cible, ops, ctx);
  const journal = appliquerLesOps(get, set, cible, ops, ctx);
  set(touchActors(get(), [cible, ...(ctx.caster ? [ctx.caster] : [])].map((c) => c.id)));
  if (!get().battle) ouvrirLesContagions(get, set, [cible.id]);
  return { applique: [...drainPendingLog(get, set).map((e) => e.entree), ...journal] };
}

/** La suite d'une feuille de combat différée, sa touche (`woundsDealt`, `blessuresRecues`, `miracleCompte`) écrite par les ops reprises :
 *  les nœuds suivants du Flow la lisent, comme au marcheur (`applyLeafOps`). */
export const suiteALaTouche = (suite: Suite, { woundsDealt, blessuresRecues, miracleCompte }: Pick<OpsCtx, 'woundsDealt' | 'blessuresRecues' | 'miracleCompte'>): Suite => suite.map((c) =>
  (c.verbe === 'reprendreFlowDeCombat' ? { ...c, ctx: { ...c.ctx, gele: { ...c.ctx.gele, woundsDealt, blessuresRecues, ...(miracleCompte ? { miracleCompte } : {}) } } } : c));

/** IDENTITÉ de la grappe de dés d'une étape : celle qu'elle DÉCLARE, sinon la SIENNE (elle l'ouvre). */
export const groupeDe = (s: CascadeStep): string => (typeof s.meta?.opsDeGroupe === 'string' ? s.meta.opsDeGroupe : s.id);

/** Les dés TOMBÉS de la grappe de `step`, par clé (`opsDeCle`), relus sur les étapes sœurs jusqu'à elle : rien n'est
 *  recopié dans le `meta`, donc rien ne peut diverger de ce que la fenêtre a montré. */
export function desDeLaGrappe(step: CascadeStep, { steps, index }: { steps: CascadeStep[]; index: number }): Map<string, number> {
  const groupe = groupeDe(step);
  const des = new Map<string, number>();
  for (const s of steps.slice(0, index + 1)) {
    const cle = s.meta?.opsDeCle;
    const valeur = s.de?.result?.total ?? s.table?.result?.roll ?? ((s.kind === 'operationsDe' || s.kind === 'operationsDuMondeDe') && (s.chosen === 'garder' || s.chosen === 'relancer') ? DECISION_DE_RELANCE[s.chosen] : undefined);
    if (groupeDe(s) === groupe && typeof cle === 'string' && valeur !== undefined) des.set(cle, valeur);
  }
  return des;
}

/** PORTE l'`OpsCtx` d'une feuille jusqu'à sa reprise (`OpsCtxPorte`) — pendant d'écriture de `ctxRepris`.
 *  Un contexte non rebâtissable lève ici (`refuserSiNonRebatissable`). */
export function porterOpsCtx(ctx: OpsCtx): OpsCtxPorte {
  return {
    gele: gelerOpsCtx(ctx),
    ...(ctx.caster ? { casterId: ctx.caster.id } : {}),
    ...(ctx.victime ? { victimeId: ctx.victime.id } : {}),
    ...(ctx.hull ? { hullId: ctx.hull.id } : {}),
    ...(ctx.crew ? { crewIds: ctx.crew.map((m) => m.id) } : {}),
  };
}

/**
 * RECONSTRUIT l'`OpsCtx` porté à sa reprise (étapes `operationsDe`, `testDeclenche`, `choixDeclenche`,
 * `personneChoisie`, clôture `reprendreFlowDeCombat`) — lecture UNIQUE de la partition totale d'`OpsCtx`
 * (`engine/ops`) : la part GELÉE revient verbatim, les Combattants sont retrouvés par ID, et ce qui ne se
 * sérialise pas se REBÂTIT par un chemin nommé (le catalogue de la partie, les hooks de Corruption et de gain
 * d'Avantage branchés sur l'état, cf. `OPS_CTX_REBATIS`).
 * `des` est monté par l'applier depuis les étapes sœurs, jamais recopié.
 *
 * Rend `null` quand la COQUE déclarée a disparu entre le mint et la résolution (voyage clos, cascade
 * suspendue puis reprise) : l'appelant le DIT au lieu de jouer la conséquence à moitié.
 */
export function ctxRepris(get: Get, set: SetFn, porte: OpsCtxPorte): OpsCtx | null {
  const etat = get();
  const hull = porte.hullId ? coqueParId(etat, porte.hullId) : undefined;
  if (porte.hullId && !hull) return null;
  const caster = porte.casterId ? actorIn(etat, porte.casterId) : undefined;
  const victime = porte.victimeId ? actorIn(etat, porte.victimeId) : undefined;
  const crew = porte.crewIds?.map((id) => actorIn(etat, id)).filter((m): m is Combatant => !!m);
  return {
    ...porte.gele,
    idNeuf: etat.forgerUnId,
    catalogue: etat.catalogue,
    nomDIndividu: nomDIndividu(etat),
    ...crochetsDeCorruption(get, set),
    ...crochetsDeBlessure(get, set),
    ...campAdvantageHooks(get),
    ...crochetDuSol(get, set),
    ...crochetDeZone(get, set),
    ...crochetsDInvocation(get, set),
    ...crochetDImparfaite(get, set),
    ...crochetDeLOups(get, set),
    ...crochetDeLaFrayeur(get, set),
    ...crochetDeLOccupant(get, set),
    ...crochetDePoussee(get, set),
    ...crochetDeTeleportation(get, set),
    ...crochetDeZoneDeplacee(get, set), ...crochetDuRetraitDuJeu(get, set), ...crochetDuSortDetourne(get, set),
    ...crochetDuLien(get, set), ...crochetDuCavalier(get, set), ...crochetDuCiel(get, set), ...crochetDeRevelation(get, set), ...crochetDeLEtatDuLieu(get, set), ...crochetDuPhenomene(get, set), ...crochetDeLaConception(get, set), ...crochetDuBruit(get, set), ...crochetDuFeu(get, set), ...crochetDuDecorAgrandi(get, set), ...crochetDeLaPorte(get, set), ...crochetDesPieges(get, set),
    ...crochetDuTourPerdu(get, set),
    onChoixDOp: crochetDuChoixDOp(get, set),
    ...(hull ? { hull } : {}),
    ...(caster ? { caster } : {}),
    ...(victime ? { victime } : {}),
    ...(crew?.length ? { crew } : {}),
  };
}

/** Le contexte d'ops que porte l'étape `step` (`ctxRepris`). */
export const ctxDeLEtape = (get: Get, set: SetFn, step: Pick<CascadeStep, 'meta'>): OpsCtx | null =>
  ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });

/** CANAL op → applier (#1508) : les dés que les ops DEMANDENT sur `cible` (`demandesDeDes`) passent par la porte avant que quoi que ce
 *  soit ne s'applique — une étape à dé nu par dé, appendue à la séquence en vol. Les ops s'appliquent à la RÉSOLUTION du
 *  dernier (`operationsDe`). Rend si un dé s'est ouvert : l'appelant confie alors sa suite (`confierLaSuite`). */
export function ouvrirLesDes(get: Get, set: SetFn, cible: Combatant, ops: GameOp[], ctx: OpsCtx): boolean {
  const [premiere] = demandesDeDes(ops, cible, ctx);
  if (premiere) ouvrirDesDOps(get, set, cible, ops, ctx, premiere);
  return !!premiere;
}

/** La chute subie d'une hauteur CONNUE (effondrement d'une passerelle, chute de selle, projection (`poserLeRecul`), Effet
 *  d'auteur) : rattrapée par qui la fait compter comme délibérée (`rattraperLaChute`), sinon entière. CRB 021 l.109 */
export function ouvrirChute(get: Get, set: SetFn, cible: Combatant, metres: number): void {
  if (!rattraperLaChute(get, set, cible, metres)) ouvrirLesDegatsDeChute(get, set, cible, metres);
}

/** Les Dégâts d'une chute de `metres`, son Test joué ou sans objet. Le dé de Dégâts de la règle (`degatsDeChute`) s'OUVRE
 *  à la porte, comme celui d'un Critique ; une règle sans dé se joue aussitôt. */
export function ouvrirLesDegatsDeChute(get: Get, set: SetFn, cible: Combatant, metres: number): void {
  const { de } = degatsDeChute(get().catalogue);
  if (!de) {
    const lignes = jouerLaChute(get, set, cible, metres);
    set(touchActors(get()));
    journaliser(get, set, lignes, 'degats', { actorId: cible.id });
    return;
  }
  pousserLeDe(get, set, {
    id: `chute-${cible.id}`,
    kind: 'chuteDe',
    label: t('op.chute.deDegats'),
    icon: 'journal/chute',
    spec: de,
    actorId: cible.id,
    meta: { differeLaSuite: true, chuteMetres: metres },
  }, revealPurpose('sequence', false));
}

/** OUVRE à la porte le dé de l'échéance due à chacune des séquelles que `cible` porte depuis le rang `depuis` (`Trauma.joursDus`).
 *  LDB 18 l.180, l.200 */
export function ouvrirLesEcheances(get: Get, set: SetFn, cible: Combatant, depuis: number): void {
  for (const { uid, joursDus } of (cible.traumas ?? []).slice(depuis)) {
    if (joursDus) pousserLeDe(get, set, {
      id: `echeance-${uid}`,
      kind: 'echeanceDe',
      label: t(`eff.deDEcheance.${joursDus.echeance}`),
      icon: 'journal/critique',
      spec: joursDus.de,
      unite: 'jours',
      actorId: cible.id,
      meta: { differeLaSuite: true, sequelleUid: uid },
    }, revealPurpose('sequence', false));
  }
}
