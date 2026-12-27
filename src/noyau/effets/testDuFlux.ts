import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { EtatDeJeu, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import type { PendingTest } from '../pendings/test';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { entiteInterlocutrice } from '../dialogue';
import { accueilDuGroupe, haisDeLInterlocuteur } from '../accueil';
import type { Combatant, LigneDeModificateur, ModLine } from '../../engine/types';
import { estLigneDeDR } from '../../engine/types';
import type { DiceSpec } from '../../engine/dice';
import { culteDe } from '../../engine/magic';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';
import { isSocialTest, socialPsychLabel, modificateursSociauxPsy, testSocialInterdit } from '../../engine/skills';
import { drDuCapricieux, reactionAuStatutDe } from '../../engine/social';
import type { IssueDeReaction } from '../../engine/social';
import { cibleDe, cibleMesuree, ISSUE_AVANT_LE_JET, contexteDuJet } from '../../engine/tests';
import type { Verdict } from '../../engine/tests';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { sourceInterlocuteur } from '../../engine/psychology';
import { activeSeaPrecipitation } from '../voyageEnMer/journal';
import { tempsSubiPar } from '../meteoDuLieu';
import { ouSeTient } from '../worldMap';
import { betesDeChasse } from '../recolte';
import { activityById, chasseAvecDesBetes } from '../../engine/activities';
import { lignesDuJeteur } from '../combat/triggeredTest';
import { ccDuTesteur } from '../bourseFlow';
import { caseDuRegard, eclairagePourLePorteur } from '../visionState';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import type { Pt } from '../monde/path';
import type { FlowTest, ConditionCtx } from '../../engine/flowCore';
import { tirerEnSecret } from '../testSansFenetre';
import { candidatsDuTest, hostStep, idDansLaSequence, libelleDuTeste, openSequence } from '../rollSeam';
import { groupesLabel, refLabel, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { sujetDeLaVoie } from '../ligneDeJet';
import { groupeEnJeu, porteurParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { nomDe } from '../../engine/nom';
import { porteurDuFlow } from '../compagnies';
import { entreeDuJetCache } from '../../engine/journal';
import { conditionsTenues } from '../soldeDuJet';
import { deDeReactionAuStatut, deDuCapricieux } from '../../data/schemas/catalogue/social';
import { lignesDuStatut, reactionAuStatutActive } from './feuille';
import { soutiensPossibles } from './testEtendu';
import { adjacentAuMeneur, effectifDuFlow } from './environnement';
import { comptePorteursDeSuite, confierLaSuite } from './suites';

/** Une voie d'un Test de flux : le sujet complet de son jet, et sa Difficulté propre s'il en a une. */
export type VoieDeFlux = SujetDuJet & Pick<FlowTest, 'difficulty'>;

/** Les voies du Test `test` : sa Compétence ou sa Caractéristique, puis chacune de ses voies au choix (`ou`), le Savoir
 *  du lieu (`duTrajet`) déplié en un Savoir par spécialisation `savoirs` du trajet (`TrajetEnLecture.savoirs`), chacune
 *  le sujet complet de son jet, à sa Difficulté quand elle en déclare une. EDOC 08 l.27, l.163 ; CRB 040 l.5 ; Lustria 83 l.117 */
export function voiesDuTestDeFlux(test: Pick<FlowTest, 'skill' | 'characteristic' | 'ou'>, savoirs: readonly string[]): VoieDeFlux[] {
  return [{ skill: test.skill, characteristic: test.characteristic }, ...(test.ou ?? []).flatMap(({ duTrajet, skill, characteristic, difficulty }) => (duTrajet
    ? savoirs.map((savoir) => ({ skill: { id: garanti(skill, 'duTrajet', 'Compétence de la voie du trajet').id, spec: savoir }, characteristic: undefined }))
    : [{ skill, characteristic }]).map((voie) => (difficulty ? { ...voie, difficulty } : voie)))];
}

/** Les lignes du Test à la vue des cases `regarde` pour `acteur`, qui les regarde de sa case (`caseDuRegard`) : aucune
 *  case éclairée pour lui (`eclairagePourLePorteur`), la cible est dans le noir, à la rangée en vigueur. CRB 024 l.31 ; LSS 38 l.43 */
function lignesDuRegard(s: EtatDeJeu, regarde: readonly Pt[], acteur: Combatant, cat: Catalogue): LigneDeModificateur[] {
  const depuis = caseDuRegard(s, acteur);
  if (!depuis || regarde.some((c) => eclairagePourLePorteur(s, acteur, depuis, c, cat) !== 'noir')) return [];
  return (['obscurite', 'regard-dans-le-noir'] as const).flatMap((cle) => ligneDeRegle('cible-dissimulee', cle, undefined, cat) ?? []);
}

export function preparerLeTestDeScene(
  s: EtatDeJeu & Partial<CatalogueDeLaPartie>, spec: FlowTest, cc: ConditionCtx, parmi: readonly string[] | undefined, cat: Catalogue,
  options?: { impose: Combatant | undefined; reaction: IssueDeReaction | undefined; groupe: readonly Combatant[] | undefined; dresses: readonly string[] },
) {
  const groupe = options?.groupe ?? groupeEnJeu(s);
  const imposed = options?.impose;
  if (imposed?.dead) return undefined;
  const groupes = isSocialTest(spec, cat) && spec.vsGroups?.length ? spec.vsGroups : undefined;
  const duStatut = (acteur: Combatant) => lignesDuStatut(s, ouSeTient(s), acteur, { ...spec, monde: cc.monde, reaction: options?.reaction }, cat);
  // LDB 21 ; LDB 08 ; CRB 041 l.17 ; CRB 115 l.15
  const interlocuteur = groupes && sourceInterlocuteur(groupes);
  const parle = entiteInterlocutrice(s);
  const adversaire = parle && ficheDuPnjDeScene(s, parle.id, accueilDuGroupe(s));
  const sociauxPsy = (acteur: Combatant) => (interlocuteur ? modificateursSociauxPsy(acteur, interlocuteur, cat) : { mods: [], modsDR: [], sources: [] });
  const lignesPsy = (acteur: Combatant) => sociauxPsy(acteur).mods;
  const lignesSociales = (acteur: Combatant): ModLine[] => [...lignesPsy(acteur), ...duStatut(acteur).mods];
  // LDB 21 l.39 ; CRB 041 l.37
  const hais = haisDeLInterlocuteur(s);
  const interdit = (c: Combatant): boolean => hais.has(c.id) || (!!interlocuteur && testSocialInterdit(c, interlocuteur, cat));
  const admis = (c: Combatant): boolean => (!parmi || parmi.includes(c.id)) && !interdit(c);
  if (imposed && !admis(imposed)) return undefined;
  // Sous `parmi` (la `gate` jugée par héros) comme sous un sujet imposé, la décision se lit sur chaque testeur, seul.
  // MDG 15 l.157 ; LDB 23 l.197
  const parTesteur = !!parmi || !!imposed;
  const decisionDe = (acteur: Combatant, voie: FlowTest = spec) => resoudreFlowTest(voie, parTesteur
    ? { cc: ccDuTesteur(cc, acteur, cat), ...(imposed ? { sujet: imposed } : {}), groupe, catalogue: cat }
    : { cc, groupe, catalogue: cat });
  if (!parTesteur && !resoudreFlowTest(spec, { cc, groupe, catalogue: cat }).joue) return undefined;
  const membres = groupe.filter(admis);
  const acteurDe = (id: string): Combatant => garanti(imposed?.id === id ? imposed : membres.find((c) => c.id === id), id, 'candidat du Test de scène');
  // EDOC 08 l.27, l.163
  const voies = voiesDuTestDeFlux(spec, cc.monde?.trajet?.savoirs ?? []).map((sujet) => {
    const test = { ...spec, ...sujet, monde: cc.monde, adversaire };
    return { test, difficulty: (acteur: Combatant) => decisionDe(acteur, test).difficulty };
  });
  const { regarde } = spec;
  const entite = isSocialTest(spec, cat) ? entiteInterlocutrice(s) : undefined;
  const pnj = entite && ficheDuPnjDeScene(s, entite.id, accueilDuGroupe(s));
  const duRegard = (acteur: Combatant) => (regarde ? lignesDuRegard(s, regarde, acteur, cat) : []);
  const jeu = candidatsDuTest({
    membres,
    ...(imposed ? { impose: imposed } : {}),
    // LDB 12 l.187-197
    soutiens: (jeteur, sujet) => soutiensPossibles(s, jeteur, sujet, groupe),
    eligible: (aidant, jeteur, sujet) => (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true) && !interdit(aidant),
    dresses: options?.dresses,
    ...(spec.noSupport ? { sansSoutien: true } : {}),
    dansLaValeur: (acteur) => [...lignesSociales(acteur), ...duRegard(acteur).filter((l) => 'value' in l)],
  }, voies, {
    difficulty: (acteur) => decisionDe(acteur).difficulty,
    sources: (acteur: Combatant) => [...duRegard(acteur).filter((l) => 'sens' in l), ...sociauxPsy(acteur).sources, ...duStatut(acteur).sources],
    surLeDR: (acteur: Combatant) => [...duRegard(acteur).filter(estLigneDeDR), ...sociauxPsy(acteur).modsDR, ...duStatut(acteur).modsDR, ...lignesDuJeteur(spec, acteur, ccDuTesteur(cc, acteur, cat), cat, s.battle).surLeDR],
    sense: spec.sense, modificateurs: spec.modificateurs, contexte: spec.contexte, menace: spec.menace, vsGroups: spec.vsGroups, ...(pnj ? { vsCulte: culteDe(pnj, cat) } : {}), vsStatus: spec.vsStatus, etat: spec.etat, autrePartie: spec.autrePartie, adversaire, monde: cc.monde, pont: activeSeaPrecipitation(() => s), temps: (acteur: Combatant) => tempsSubiPar(s, acteur.id), // MDG 13 l.185 ; EDOC 08 l.82
    whenHolds: conditionsTenues(s),
  }, cat);
  if (!jeu) return undefined;
  const proposeDecision = decisionDe(jeu.acteur);
  if (!proposeDecision.joue) return undefined;
  // L'allègement se NOMME : la difficulté affichée porte ce qui l'a permise (compétence ou talent).
  const cause = proposeDecision.allegePar;
  const easedBy = cause ? ('skill' in cause ? refLabel('skills', cause.skill, undefined, cat) : refLabel('talents', { id: cause.talent }, undefined, cat)) : undefined;
  const habiller = <C extends { id: string }>(c: C): C => {
    const acteur = acteurDe(c.id);
    const psychMod = lignesPsy(acteur).reduce((total, ligne) => total + ligne.value, 0);
    const psychLabel = interlocuteur && socialPsychLabel(acteur, interlocuteur, cat);
    // Objet catalogué → match par `trappingId` STABLE (id, jamais le libellé).
    const tool = spec.tool ? acteur.items?.find((i) => i.trappingId === spec.tool && !i.destroyed) : undefined;
    return {
      ...c,
      ...(psychMod ? { psychMod } : {}),
      ...(groupes && psychLabel ? { psychDetail: t('eff.psychologieSocialeEnvers', { mods: psychLabel, groupes: groupesLabel(groupes, cat) }) } : {}),
      ...(tool ? { itemUid: tool.uid } : {}),
    };
  };
  const voie = jeu.voies && jeu.voie !== undefined
    ? { voie: jeu.voie, voies: Object.fromEntries(Object.entries(jeu.voies).map(([cle, v]) => [cle, { ...v, candidats: v.candidats.map(habiller) }])) }
    : {};
  return { candidats: jeu.candidats.map(habiller), ...voie, propose: habiller(jeu.propose), easedBy };
}

/** L'étape d'un dé social (`ouvrirLeTestDuFlow`). */
export const DE_DU_TEST_SOCIAL = 'deDuTestSocial';

/** Les dés de table qu'un Test social fait tomber avant lui, par leur total : la Réaction au Statut et le Capricieux de
 *  l'interlocuteur. LDB 08 l.38-46 ; MSRC 15 l.160-170 */
export type DesDuTestSocial = { reaction?: number; capricieux?: number };

/** Le Test social qu'attend son dé `cle` (`CascadeStepMeta.testSocial`). */
export type TestSocialEnAttente = { test: FlowTest; actorId?: string; parmi?: string[]; des: DesDuTestSocial; cle: keyof DesDuTestSocial };

/** Les dés sociaux que le Test `spec` demande. LDB 08 l.38-46 ; MSRC 15 l.160-170 */
export const desDuTestSocial = (spec: FlowTest, cat: Catalogue): { [Cle in keyof DesDuTestSocial]?: DiceSpec } => ({
  ...(reactionAuStatutActive(spec, cat) ? { reaction: deDeReactionAuStatut(cat) } : {}),
  ...(isSocialTest(spec, cat) && spec.vsCapricieux ? { capricieux: deDuCapricieux(cat) } : {}),
});

/** La préparation (`preparerLeTestDeScene`) du Test que porte le Flow de `porteur`, jeté par `impose` ou l'un de `parmi`. */
export function preparerLeTestDuPorteur(
  s: Jeu, spec: FlowTest, cc: ConditionCtx, { parmi, porteur }: { parmi?: readonly string[]; porteur?: PorteurDuFlow } = {}, cat: Catalogue,
  { impose, reaction }: { impose: Combatant | undefined; reaction?: IssueDeReaction },
) {
  const { heroId, activiteDuTest } = porteur ?? {};
  const activite = activiteDuTest && activityById(activiteDuTest.id, cat);
  const dresses = activite && chasseAvecDesBetes(activite, activiteDuTest.gibier, cat)
    ? betesDeChasse(s, porteurDuFlow(s, heroId) ?? 'groupe').map((b) => b.id) : [];
  return preparerLeTestDeScene(s, spec, cc, parmi, cat, { impose, reaction, groupe: effectifDuFlow(s, heroId), dresses });
}

/** Joue le Test SECRET `spec` (`FlowTest.secret`) du candidat que proposerait sa fenêtre (`preparerLeTestDeScene`) : sa
 *  ligne « jet caché » au journal, et s'il est réussi ; `undefined` si personne ne le tente. LDB 23 l.118 ; CRB 048 l.90 */
export function jouerLeTestSecret(get: Get, spec: FlowTest, cc: ConditionCtx, qui: { actorId?: string; parmi?: readonly string[]; porteur?: PorteurDuFlow }): Verdict | undefined {
  const s = get();
  const impose = qui.actorId === undefined ? undefined : porteurParId(s, qui.actorId);
  const preparation = preparerLeTestDeScene(s, spec, cc, qui.parmi, s.catalogue, { impose, reaction: undefined, groupe: effectifDuFlow(s, qui.porteur?.heroId), dresses: [] });
  if (!preparation) return undefined;
  const { propose } = preparation;
  const teste = garanti(propose.teste, propose.id, 'ce que teste le Test secret');
  s.ecrireAuJournal(entreeDuJetCache(nomDe(garanti(porteurParId(s, propose.id), propose.id, 'jeteur du Test secret')), teste));
  return tirerEnSecret({ porteur: propose.id, teste, ...contexteDuJet(spec) }, cibleDe(propose), spec.requireSL ?? 0, s.catalogue);
}

/** Ouvre la modale d'un Test de compétence — SOURCE UNIQUE (le nœud Flow `test` ET `Effect.test` y
 *  passent), jeté et soutenu par le groupe du Flow de son `porteur` (`effectifDuFlow`). `onSuccess`/`onFailure` = branches (Flows) ; `after` = continuation reprise APRÈS la
 *  branche (suite d'un `sequence`). Choix du meilleur PJ effectif (malus social compris), candidats,
 *  `easierIf`, outil. Retourne false si aucun héros vivant ne peut tenter (le flux continue sans Test). */
export function openSkillTest(
  get: Get, set: SetFn, spec: FlowTest, cc: ConditionCtx, onSuccess: Flow, onFailure: Flow,
  opts?: {
    actorId?: string;
    issueTue?: boolean;
    /** Action de combat « Cumuler l'Avantage » (LDB 09 l.305-308) : l'octroi porté par le pending et
     *  appliqué par `jetValider('test')` — la couture reste la même, seule la conséquence est déclarée ici. */
    combatAdvantage?: { combatantId: string; cap: number };
    escalade?: PendingTest['escalade'];
    /** Test initié en COMBAT : annulable pré-jet (l'Action n'est pas encore dépensée). */
    cancellable?: boolean;
    /** Test SUBI : le vocabulaire de sa branche (`PendingTest.subi`) — posé par `routeTriggeredTest`. */
    subi?: PendingTest['subi'];
    /** Les seuls héros qui peuvent jeter le Test (`FlowTest.gate`) ; le meilleur d'entre eux est proposé. */
    parmi?: readonly string[];
    /** Le héros qui porte le Flow du Test (`runFlow`) et sa rangée : ses branches se jouent portées par lui. */
    porteur?: PorteurDuFlow;
    /** Les dés sociaux du Test, tombés à la porte avant lui (`ouvrirLeTestDuFlow`). */
    des?: DesDuTestSocial;
  },
): boolean {
  const cat = get().catalogue;
  const attendus = desDuTestSocial(spec, cat);
  const [reactionTiree, capricieuxTire] = (['reaction', 'capricieux'] as const).map((cle) => (attendus[cle] ? garanti(opts?.des?.[cle], cle, 'dé social du Test') : undefined));
  const reaction = reactionTiree === undefined ? undefined : reactionAuStatutDe(reactionTiree, cat);
  const capDR = capricieuxTire === undefined ? 0 : drDuCapricieux(capricieuxTire, cat);
  const impose = opts?.actorId ? porteurParId(get(), opts.actorId) : undefined;
  if (opts?.actorId && !impose) return false;
  const preparation = preparerLeTestDuPorteur(get(), spec, cc, opts, cat, { impose, reaction });
  if (!preparation) return false;
  const { candidats, voie, voies, propose: def, easedBy } = preparation;
  // L'interlocuteur d'un dialogue déclare sur sa fiche ce qu'il est (amateur d'art, de théâtre) : ACE 12 l.60-62.
  const parle = get().dialogue?.speakerId;
  const contrepartie = parle ? get().scene?.entities.find((e) => e.id === parle)?.amateur : undefined;
  // Compétence/Caractéristique RÉELLE (cadre de jet) ≠ intitulé de situation (titre). Char → libellé long.
  const skill = def.teste ? libelleDuTeste(def.teste, cat) : testSkillLabel(spec, cat);
  // Le titre nomme le Test entier, toutes ses voies ; la ligne de jet, la voie jetée. EDOC 08 l.27
  const label = spec.label || testSkillLabel(spec, cat) || 'Test';
  set({
    pendingTest: {
      actorId: def.id, label, skill, skillValue: def.value, difficulty: def.difficulty,
      sujet: sujetDeLaVoie(def.teste, { skill: spec.skill && structuredClone(spec.skill), characteristic: spec.characteristic }), // #2097 ; réf structurée pour `niveauxAuDR` (LDB 10)
      requireSL: spec.requireSL ?? 0, ...cibleMesuree(def), base: def.base, mods: def.mods, ...(def.modsDR ? { modsDR: def.modsDR } : {}), psychMod: def.psychMod, psychDetail: def.psychDetail,
      itemUid: def.itemUid, roll: null, ...ISSUE_AVANT_LE_JET,
      support: def.support, easedBy,
      capriciousRoll: capricieuxTire, capriciousDR: capDR || undefined,
      ...contexteDuJet({ contexte: contrepartie ?? spec.contexte, menace: spec.menace, vsGroups: spec.vsGroups, vsStatus: spec.vsStatus, etat: spec.etat, autrePartie: spec.autrePartie ?? entiteInterlocutrice(get())?.id }),
      ...structuredClone({ onSuccess, onFailure }), // #2097
      ...(opts?.issueTue ? { issueTue: true } : {}),
      ...(opts?.combatAdvantage ? { combatAdvantage: opts.combatAdvantage } : {}),
      ...(opts?.escalade ? { escalade: structuredClone(opts.escalade) } : {}),
      ...(opts?.cancellable ? { cancellable: true } : {}),
      ...(opts?.subi ? { subi: opts.subi } : {}),
      ...(opts?.porteur !== undefined ? { porteur: opts.porteur } : {}),
    },
  });
  // « Une situation = une modale » : le Test EST une cascade à une étape `jet:'test'`, rendue par
  // `CascadeModal` (via `useTestJetProps`). `pendingTest` coexiste comme porteur de données (comme
  // `pendingAttack` pour l'attaque) ; `jetValider('test')` ferme les deux. Pas d'applier : la conséquence
  // (branche onSuccess/onFailure + continuation) est lancée par `jetValider('test')`.
  // ENJEU (#1117) : `FlowTest.stake` DESCEND sur l'étape qui lance — c'est elle que `CascadeModal` lit.
  // Second transporteur du champ, à parité avec les deux fabriques de `combat/triggeredTest.ts` : sans
  // lui, tout Flow joué par `runFlow` (Escalade, Saut, Récolte…) porterait un enjeu que rien n'affiche.
  const jet = hostStep(get, {
    id: idDansLaSequence(get, 'test-jet', 'test'), kind: 'jetDeTestDeScene', jet: 'test', actorId: def.id,
    meta: { differeLaSuite: true }, ...(spec.stake ? { stake: spec.stake } : {}), candidats, voie, voies,
  });
  if (!jet) return false; // le mint ne refuse QUE si `pendingTest` manque — rien à défaire, il vient d'être posé
  openSequence(get, set, { title: label, icon: 'navigation/des', purpose: 'test', steps: [jet] });
  return true;
}

/**
 * OUVRE une décision (Test, choix, question) puis MESURE (#2689) : si un porteur tient la main — la décision, ou ce que
 * sa résolution immédiate (pilote automatique) a ouvert —, `reste` lui est confié et la fonction rend `true` ; sinon
 * rien ne tient la main et l'appelant continue par `reste`. La mesure, et non « ai-je ouvert ? », dit qui tient.
 */
export function ouvrirEtConfier(get: Get, set: SetFn, ouvre: () => void, reste: Flow, label?: string, porteur?: PorteurDuFlow, issue?: IssueDeTest): boolean {
  const avant = comptePorteursDeSuite(get());
  ouvre();
  if (comptePorteursDeSuite(get()) <= avant) return false;
  if (reste.kind !== 'sequence' || reste.etapes.length) {
    confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: reste, ...(label !== undefined ? { label } : {}), ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { porteur } : {}) }]);
  }
  return true;
}
