import { regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { EtatDeJeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { ficheDeLInterlocuteur, haisDeLInterlocuteur } from '../accueil';
import type { Combatant, Difficulty, ModificateursDuTest, ModLine } from '../../engine/types';
import type { FacesDeNaissance, DiceSpec } from '../../engine/dice';
import { incomingTestLines } from '../../engine/ops/passifs';
import { voiesDuTestDeFlux } from '../../engine/voiesDuTest';
import { valeurSansTirage } from '../../engine/formule';
import { catalogueDu } from '../../engine/catalogueDu';
import { contexteDuSujet, isSocialTest, modificateursSociauxPsy, testValue } from '../../engine/skills';
import { combineAuPlusHaut } from '../../engine/combatFeatures/dispatch';
import { testSansOpposition } from '../../engine/talentsPossedes';
import { secondeLecture } from '../testCombine';
import type { SujetContextualise, TestDesigne } from '../../engine/skills';
import { cibleDe, cibleMesuree } from '../../engine/tests';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { contexteDeQuiSOppose, resoudreFlowTest } from '../../engine/decisionDuTest';
import { sourceCombattant } from '../../engine/psychology';
import { objetsAPerdre, objetsAPrix } from '../../engine/items/inventaire';
import { cielSubiPar } from '../meteoDuLieu';
import { maxBy } from '../../engine/pick';
import { groupesDe, groupMatch } from '../../engine/groups';
import {
  opposedAttackerFreeze,
  rollFrozenOpposedAttacker,
  sujetDeLOpposition,
  ligneDeLOpposition,
  drAccordesALOpposition,
  lignesDuJeteur,
} from '../combat/jetDuTestDeclenche';
import { entrepriseDe, entrepriseDuHeros } from '../entreprises';
import { ccDuTesteur, conditionCtxDe } from '../bourseFlow';
import { spawnEnemy } from '../monde/spawn';
import type { FlowTest, ConditionCtx, Condition } from '../../engine/flowCore';
import { flowEffects, evalCondition, EMPTY_FLOW, optionDOffice, reecrireFlow } from '../../engine/flowCore';
import { blessuresAttendues } from '../monde/aiSpellValue';
import {
  rollStep,
  stepDetail,
  idDansLaSequence,
  monoStep,
  openBand,
  openChoice,
  openSequence,
  sourceAuxFaces,
  dieStep,
  jouerLaSequence,
  composerLeJet,
  libelleDuTeste,
} from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CascadeStepMeta } from '../pendings/etape';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { designeGaranti } from '../ligneDeJet';
import { groupeEnJeu, meneurDeboutDuMonde, meneurDuMonde, porteurParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { humanizeFlowSentence } from '../codex/mots/flux';
import { faitsDuLieu } from '../faitsDuLieu';
import { ouvrirLesNaissancesPuis } from '../naissances';
import { valeurDeLaReserve } from '../../engine/talentEffects';
import { t } from '../../i18n';
import { choixDeploye, choixDu, offreDesOptions, optionPrise, optionsOuvertes } from '../noeudDeChoix';
import type { NoeudDeChoix, OptionOuverte } from '../noeudDeChoix';
import type { LigneMontee } from '../rollSeam';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { herosPlaces, membreParId, alliesDuHeros } from '../compagnies';
import type { RaisonDuRefus } from '../../engine/journal';
import { chancesDuJet, conditionsTenues, seuilDuJet } from '../soldeDuJet';
import { lignesDuStatut, reactionAuStatutActive } from './feuille';
import { ouSeTient } from '../worldMap';
import {
  enjeuDuTestDeScene,
  preparerLeTestDeScene,
  desDuTestSocial,
  openSkillTest,
  preparerLeTestDuPorteur,
  rapportsDuTestSocial,
  DE_DU_TEST_SOCIAL,
  humeurCapricieuse,
  humeurPour,
  reactionTombee,
} from './testDuFlux';
import type { CleDeDeSocial, DesDuTestSocial, TesteursALaPorte } from './testDuFlux';
import { demanderLesVolontaires } from './flux';
import { makeEffectEnv } from './environnement';

/** La ligne du jet que composent les `participants` (`composerLeJet`), le seuil qu'il annoncera (`seuilDuJet`) et la
 *  probabilité (0 à 1) de réussite de son d100 naturel. `undefined` si aucune ligne certaine ne peut être préparée pour ces participants. LDB 12 l.187-200 */
export function previsualiserLeTest(
  s: EtatDeJeu & Partial<CatalogueDeLaPartie>, participants: readonly string[], noeud: { test: FlowTest },
): { ligne: Pick<LigneMontee, 'target' | 'clamped' | 'sources' | 'base' | 'mods'> & { difficulty: Difficulty }; seuil: number; chances: number; teste: TestDesigne } | undefined {
  const { test } = noeud;
  const cat = catalogueDu(s);
  if (test.crewTestType || reactionAuStatutActive(test, cat)) return undefined;
  const cc = conditionCtxDe(s);
  const candidats = preparerLeTestDeScene(s, test, cc, testeursAdmis(s.party, test, cc, cat), cat);
  if (!candidats) return undefined;
  const candidat = composerLeJet(candidats.candidats, participants, (id) => groupeEnJeu(s).find((c) => c.id === id));
  if ('refus' in candidat) return undefined;
  const { base, mods, difficulty, teste } = candidat;
  if (!teste) return undefined;
  const ligne = { ...cibleMesuree(candidat), base, mods, difficulty };
  const jet = { porteur: candidat.id, teste, ...contexteDuSujet({ ...test, adversaire: ficheDeLInterlocuteur(s) }, cat) };
  return { ligne, seuil: seuilDuJet(s, jet, cibleDe(ligne)), chances: Math.min(chancesDuJet(s, jet, cibleDe(ligne)), ...(candidat.second ? [chancesDuJet(s, { ...jet, teste: candidat.second.teste }, cibleDe(candidat.second))] : [])), teste };
}

/** Celui du `groupe` qui a le moins de chances au Test `test`, parmi ceux qu'il admet (`testeursAdmis`). EDO, page 103 */
export function leMoinsDoue(s: EtatDeJeu & CatalogueDeLaPartie, groupe: readonly Combatant[], test: FlowTest, cc: ConditionCtx): Combatant[] {
  const admis = testeursAdmis(groupe, test, cc, s.catalogue);
  const faible = maxBy(groupe.filter((h) => !h.dead && (!admis || admis.includes(h.id))), (h) => -(previsualiserLeTest(s, [h.id], { test })?.chances ?? 0));
  return faible ? [faible.item] : [];
}

/** Ouvre au monde le premier dé social que le Test du nœud `node` attend encore, `des` tombés (`desDuTestSocial`), et qui le
 *  reprendra par les testeurs `qui` (`DE_DU_TEST_SOCIAL`), sous le nom du testeur pour qui il tombe. `false` : il n'en
 *  attend aucun. LDB 08 l.38-46 ; MSRC 52 l.19-29 */
function ouvrirLeDeSocial(
  get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, titre: string | undefined, porteur: PorteurDuFlow | undefined,
  qui: TesteursALaPorte, face: { rival?: Combatant; testeurs?: readonly Combatant[] }, des: DesDuTestSocial,
): boolean {
  const { catalogue } = get();
  const du = (Object.entries(desDuTestSocial(get(), node.test, catalogue, face)) as [CleDeDeSocial, DiceSpec][]).find(([cle]) => !(cle in des));
  if (!du) return false;
  const [cle, spec] = du;
  const testeur = face.testeurs?.find((h) => humeurPour(h.id) === cle);
  const label = t(cle === 'reaction' ? 'step.reactionAuStatut' : 'step.capricieux');
  const de = garanti(dieStep({
    id: idDansLaSequence(get, DE_DU_TEST_SOCIAL, 'test'), kind: DE_DU_TEST_SOCIAL, worldOwner: true, icon: 'navigation/des',
    label: testeur ? stepDetail(nomDe(testeur), label) : label, spec,
    stake: stakeRef('flux', cle === 'reaction' ? 'reaction-de-l-interlocuteur' : 'capricieux', undefined, catalogue),
    meta: { ...metaDeBranche(node, titre, porteur), testSocial: { test: structuredClone(node.test), qui, des, cle } }, // #2097
  }), cle, 'dé social du Test');
  jouerLaSequence(get, set, { title: titre === undefined ? t('eff.titreDeFlux') : dataLabel(titre), icon: 'navigation/des', purpose: 'test', steps: [de] });
  return true;
}

/** Ouvre le Test du nœud `node` d'un Flow, jeté par `qui`, sous le contexte `cc` ; ses dés sociaux qui manquent à `des`
 *  tombent d'abord au monde, un par étape (`ouvrirLeDeSocial`). `false` : personne ne peut le tenter. LDB 08 l.38-46 ;
 *  MSRC 52 l.19-29 */
export function ouvrirLeTestDuFlow(
  get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, cc: ConditionCtx, qui: { actorId?: string; parmi?: string[] }, titre: string | undefined,
  porteur: PorteurDuFlow | undefined, des: DesDuTestSocial = {},
): boolean {
  const { catalogue } = get();
  if (Object.keys(desDuTestSocial(get(), node.test, catalogue)).some((cle) => !(cle in des))) {
    const impose = qui.actorId ? porteurParId(get(), qui.actorId) : undefined;
    if ((qui.actorId && !impose) || !preparerLeTestDuPorteur(get(), node.test, cc, { ...qui, porteur }, catalogue, { impose })) return false;
    return ouvrirLeDeSocial(get, set, node, titre, porteur, qui, {}, des);
  }
  return openSkillTest(get, set, node.test, cc, node.reussite, node.echec, { ...qui, ...branchesPartiellesDe(node), ...(porteur !== undefined ? { porteur } : {}), ...(titre === undefined ? {} : { flowLabel: titre }), des });
}

/** Ce qui reste à juger de la Condition `c` une fois lues les règles optionnelles de la table : `true` ou `false` si elles la tranchent. */
function selonLesRegles(c: Condition, cat: Catalogue): Condition | boolean {
  if (c.kind === 'regle') return regleActive(c.rule.id, cat) === c.value;
  if (c.kind !== 'all') return c;
  const reste = c.of.map((x) => selonLesRegles(x, cat)).filter((x) => x !== true);
  return !reste.includes(false) && (reste.length === 0 || { ...c, of: reste as Condition[] });
}

/** Ce que fait une branche de choix, en prose joueur : la conséquence chiffrée (valeurs liées déjà tirées) se
 *  lit avant de trancher, sous les règles de la table (`selonLesRegles`). MDG 79 l.165 */
export const detailDeBranche = (f: Flow | undefined, cat: Catalogue): { detail?: string } => {
  const jouee = f && reecrireFlow(f, (n): Flow => {
    if (n.kind !== 'si') return n;
    const condition = selonLesRegles(n.condition, cat);
    return condition === true ? n.alors : condition === false ? n.sinon ?? EMPTY_FLOW : { ...n, condition };
  });
  const detail = jouee ? humanizeFlowSentence(jouee, [], cat).replace(/\*/g, '') : '';
  return detail ? { detail } : {};
};

/** Ce qui empêche `decideur` de payer la branche `f`, `null` s'il le peut : un bien de prix (`objetPerdu`, hors ce qu'un peuple réclame et l'objet désigné) qu'il n'a pas
 *  (`objetsAPrix`), ou à vendre (`ecouler`), un allié (`alliePerdu`) quand il n'en a pas parmi les `allies`, plus de points d'une réserve (`gainResource` négatif) qu'il n'en a (`valeurDeLaReserve`), ou tout son
 *  maximum de Blessures (`attrMod` négatif au total). `fois` : payée autant de fois. Un choix se paie dès que ses
 *  options, mélangées, se paient `fois` fois. Lustria 83 l.116-117 ; VDM 12 l.147, l.153, l.252 */
export function refusDeLaBranche(f: Flow | undefined, decideur: Combatant, allies: readonly Combatant[], cat: Catalogue, fois = 1): RaisonDuRefus | null {
  if (f?.kind === 'sequence') return f.etapes.map((s) => refusDeLaBranche(s, decideur, allies, cat, fois)).find((r) => r !== null) ?? null;
  if (f?.kind === 'choix') {
    let dus = fois;
    for (const o of f.options) for (let n = dus; n > 0; n--) if (!refusDeLaBranche(o.flow, decideur, allies, cat, n)) { dus -= n; break; }
    return dus > 0 ? refusDeLaBranche(f.options[0].flow, decideur, allies, cat, fois) : null;
  }
  if (f?.kind !== 'effet' || f.effet.type !== 'ops') return null;
  if (f.effet.ops.some((o) => o.op === 'objetPerdu' && o.tirage !== 'reclames' && o.tirage !== 'designe' && o.tirage !== 'vise' && !objetsAPerdre(decideur, o, cat).length)) return { motif: 'sansBienDePrix' };
  if (f.effet.ops.some((o) => o.op === 'ecouler' && o.objet === undefined) && !objetsAPrix(decideur, cat).length) return { motif: 'sansBienDePrix' };
  if (f.effet.ops.some((o) => o.op === 'alliePerdu') && allies.length < fois) return { motif: 'sansAllie' };
  for (const o of f.effet.ops) {
    const stock = o.op === 'gainResource' && !o.parDR ? valeurDeLaReserve(decideur, o.resource) : Infinity;
    if (o.op === 'gainResource' && stock < -o.amount * fois) return { motif: 'reserveInsuffisante', qui: nomDe(decideur), reserve: o.resource, n: -o.amount * fois, stock };
    const { max } = decideur.wounds;
    if (o.op === 'attrMod' && o.attr === 'wounds' && o.auTotal && typeof o.mod === 'number' && max <= -o.mod * fois) return { motif: 'blessuresInsuffisantes', qui: nomDe(decideur), n: -o.mod * fois, max };
  }
  return null;
}

/** La branche `f` coûte-t-elle à `decideur`, en moyenne, toutes les Blessures qui lui restent ? */
const lAbat = (f: Flow | undefined, decideur: Combatant, cat: Catalogue): boolean =>
  blessuresAttendues((f ? flowEffects(f) : []).flatMap((e) => (e.type === 'ops' ? e.ops : [])), decideur, cat) >= decideur.wounds.current;

/** L'offre d'`ouvertes` à `decideur` (`offreDesOptions`), chaque option qu'il ne peut payer refusée (`refusDeLaBranche`), et
 *  proposée d'avance la première qui se paie et le laisse debout (`lAbat`), à défaut la première qui se paie, puis la dernière. */
export function offreAuDecideur(ouvertes: readonly OptionOuverte[], decideur: Combatant, allies: readonly Combatant[], cat: Catalogue): ReturnType<typeof offreDesOptions> & Pick<BuiltCascadeStep, 'defaultChoice'> & { options: NonNullable<BuiltCascadeStep['options']> } {
  const { options: libellees, optionsDuChoix } = offreDesOptions(ouvertes, cat);
  const options = libellees.map((o, i): NonNullable<BuiltCascadeStep['options']>[number] => {
    const refus = refusDeLaBranche(optionsDuChoix[i].flow, decideur, allies, cat);
    return refus ? { ...o, refus } : o;
  });
  const payables = options.flatMap(({ key, refus }, i) => (refus ? [] : [{ key, flow: optionsDuChoix[i].flow }]));
  const { key: defaultChoice } = payables.find(({ flow }) => !lAbat(flow, decideur, cat)) ?? payables[0] ?? options[options.length - 1];
  return { options, optionsDuChoix, defaultChoice };
}

/** L'index du premier de `heros` qui sait Prier, que vise un Péché sans coupable nommé. LDB 40 l.25 */
export const premierPriant = (heros: readonly Combatant[]): number => Math.max(0, heros.findIndex((h) => h.skills.some((sk) => sk.id === 'priere' && sk.advances >= 1)));

/** Ce que joue une étape de choix de Flow : l'effet de l'option prise (`optionPrise`), `undefined` sans clé connue. Un choix
 *  dû (`choixDu`) dont cette option ne se paie plus (`refusDeLaBranche`, jugé sur `decideur` au moment de jouer) se repose
 *  tant qu'une autre se paie. VDM 12 l.252 */
export function brancheDeLEtape(step: Pick<BuiltCascadeStep, 'id' | 'chosen' | 'label' | 'icon' | 'options' | 'meta'>, decideur: Combatant | undefined, allies: readonly Combatant[], cat: Catalogue): Flow | undefined {
  const prise = optionPrise(step);
  if (!prise) return undefined;
  const offertes = step.meta!.optionsDuChoix!;
  const noeud: NoeudDeChoix = {
    kind: 'choix', invite: garanti(step.label, step.id, 'libellé de l’étape de choix'), ...(step.icon ? { icon: step.icon } : {}),
    options: offertes.map(({ id, flow }) => ({ id, label: garanti(step.options?.find((o) => o.key === id), id, 'option offerte').label, ...(flow ? { flow } : {}) })),
  };
  const seRepose = decideur && choixDu(offertes) && refusDeLaBranche(prise.flow, decideur, allies, cat) && !refusDeLaBranche(noeud, decideur, allies, cat);
  return seRepose ? noeud : prise.flow ?? EMPTY_FLOW;
}

/**
 * Ouvre la DÉCISION d'un nœud `choix` d'un Flow de scène (`runFlow`) : une étape de choix `choixDeFlux`
 * au PORTEUR du Flow (le héros qui a tiré la rangée, donc le siège qui le tient, résolu par `membreParId`), sinon au MENEUR du groupe, ses
 * options ouvertes (`optionsOuvertes`, sous les Conditions `cc` du Flow, sans coût (`cout`), LDB 14 l.217),
 * porteuse de la suite (`differeLaSuite`), dont l'applier joue l'option. Un porteur qu'aucun siège ne tient
 * (`tenuParUnHumain`) se résout d'office et prend celle qu'on lui propose d'avance (`offreAuDecideur`), la dernière quand le choix n'est qu'au
 * joueur (`auJoueur`), comme la décision automatique d'un choix de
 * combat (`resolveFlowChoice`). `false` quand rien ne se choisit : la dernière option seule ouverte, ou personne pour
 * décider — elle se joue alors (`optionDOffice`). Un nœud `unanime` se vote (`demanderLesVolontaires`, `flowUnanime`) : la question va
 * à chaque investisseur vivant de l'Entreprise du porteur, héros placé (`herosPlaces`), qui participe à l'interlude
 * ouvert (`perHero`), dans l'ordre des héros placés. Un nœud `chacunParmi` se pose à chaque membre du groupe du Flow qui est
 * de l'un de ces Groupes (`flowDeChacun`). ADE3 09 l.139 ; HEPG 49 l.45
 */
export function ouvrirLeChoixDuFlow(get: Get, set: SetFn, choix: Extract<Flow, { kind: 'choix' }>, label: string, cc: ConditionCtx, porteur?: PorteurDuFlow, issue?: IssueDeTest): boolean {
  const decideur = porteur !== undefined ? membreParId(get(), porteur.heroId) : meneurDeboutDuMonde(get()) ?? meneurDuMonde(get());
  const node = choixDeploye(choix, decideur, get().catalogue, undefined, faitsDuLieu(get).entreesDuMonde(decideur));
  if (node.unanime) {
    const s = get();
    const ref = porteur && entrepriseDuHeros(s, porteur.heroId);
    const investi = (ref && entrepriseDe(s, ref)?.investi) ?? {};
    const votants = herosPlaces(s).filter((h) => !h.dead && investi[h.id] !== undefined && (!s.interlude || s.interlude.perHero[h.id]));
    return demanderLesVolontaires(get, set, votants, node.invite, {
      flowUnanime: true,
      ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
    }, node.options, label, node.icon, issue);
  }
  if (node.chacunParmi) {
    const { catalogue: cat } = get();
    const { chacunParmi } = node;
    const votants = makeEffectEnv(get, set, issue, label, porteur).targets('groupe').filter((h) => chacunParmi.some((g) => groupMatch(g, groupesDe(h, cat), cat)));
    return demanderLesVolontaires(get, set, votants, node.invite, {
      flowDeChacun: true,
      ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
    }, node.options, label, node.icon, issue);
  }
  if (!decideur) return false;
  const { catalogue } = get();
  const derniere = optionDOffice(node.options);
  const ouvertes = optionsOuvertes(get(), node, decideur.id, (o) => o === derniere || (o.cout === undefined && (!o.when || evalCondition(o.when, cc, catalogue))));
  if (ouvertes.length < 2) return false;
  const { options, optionsDuChoix, defaultChoice } = offreAuDecideur(ouvertes, decideur, alliesDuHeros(get(), decideur.id), catalogue);
  openChoice(get, set, {
    title: dataLabel(label), purpose: 'test', icon: node.icon ?? 'interface/reflexion',
    id: idDansLaSequence(get, 'choixDeFlux', 'test'), kind: 'choixDeFlux', actorId: decideur.id, label: dataLabel(node.invite),
    options: options.map((o, i) => ({ ...o, ...detailDeBranche(optionsDuChoix[i].flow, catalogue) })),
    defaultChoice: node.auJoueur ? derniere.id : defaultChoice,
    meta: { differeLaSuite: true, optionsDuChoix, flowLabel: label, ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { flowPorteur: porteur } : {}) },
  });
  return true;
}

/** Ceux du `groupe` qui font le Test `test` que chacun fait, face à `enFace` : le `when` les admet (`testeursAdmis`) et la
 *  décision de chacun (`resoudreFlowTest`) le joue. EDOC 054 l.48 */
function testeursDeChacun(groupe: readonly Combatant[], test: FlowTest, cc: ConditionCtx, enFace: Combatant | undefined, cat: Catalogue) {
  const parmi = testeursAdmis(groupe, test, cc, cat);
  return groupe.filter((h) => !parmi || parmi.includes(h.id)).flatMap((actor) => {
    const decision = resoudreFlowTest(test, { cc: ccDuTesteur(cc, actor, cat), sujet: actor, adversaire: enFace, catalogue: cat });
    return decision.joue ? [{ actor, decision }] : [];
  });
}

/** Ouvre le Test d'un nœud `test` que chaque héros du `groupe` fait (`chacun`) face à l'interlocuteur du dialogue
 *  (`ouvrirLaBandeDeChacun`) ; ses dés sociaux qui manquent à `des` tombent d'abord au monde, l'humeur une fois par testeur
 *  (`ouvrirLeDeSocial`). `false` : personne ne peut tenter. EDOC 054 l.48 ; LDB 08 l.38-46 ; MSRC 52 l.19-29 */
export function ouvrirLeTestDeChacun(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, groupe: readonly Combatant[], porteur?: PorteurDuFlow, des: DesDuTestSocial = {}): boolean {
  const enFace = ficheDeLInterlocuteur(get());
  const testeurs = testeursDeChacun(groupe, node.test, cc, enFace, get().catalogue).map(({ actor }) => actor);
  if (!testeurs.length) return false;
  if (ouvrirLeDeSocial(get, set, node, label, porteur, { heros: testeurs.map((h) => h.id) }, { testeurs }, des)) return true;
  const { sociauxPsy } = rapportsDuTestSocial(get(), node.test, get().catalogue);
  return ouvrirLaBandeDeChacun(get, set, node, label, cc, groupe, porteur, { subis: sociauxPsy, enFace }, des);
}

/**
 * Ouvre le Test d'un nœud `test` que chaque héros fait (`chacun`) : une bande (`openBand`) d'une rangée par testeur du
 * `groupe` (`testeursDeChacun`), sous le contexte `cc` du Flow, chacune à la Difficulté que sa décision lui donne, sous ses
 * dés sociaux `des` (`humeurCapricieuse`, `lignesDuStatut`),
 * sur la voie que son joueur retient (`PorteurAVoies`) ; son applier `testDeChacun` joue la branche du verdict commun (`tous`,
 * `unSuffit`, `lePlusFaible`, ou `compter`, au DR du nombre de réussites) sous le `porteur` du Flow, celle de chacun sous lui (`pourSoi`), ou l'échec sous le premier qui échoue (`premierEchec`), porteuse de la suite (`differeLaSuite`).
 * `subis` : ce que l'autre camp impose à chacun et ce que lui valent ses Psychologies, et qui leur fait face (`enFace`), son jet figé quand il s'oppose au leur (`opposed`) ; `subi`, il répond à celui d'un autre, ou le nœud le dit (`FlowTest.subi`). `false` : personne ne peut tenter. EDOC 054 l.48 ;
 * Lustria 83 l.114-127 ; MyEdO/game#7105
 */
function ouvrirLaBandeDeChacun(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, groupe: readonly Combatant[], porteur: PorteurDuFlow | undefined, { subis, enFace, opposed, subi }: { subis: (testeur: Combatant) => ModificateursDuTest; enFace?: Combatant } & Pick<CascadeStepMeta, 'opposed' | 'subi'>, des: DesDuTestSocial): boolean {
  const cat = get().catalogue;
  const s = get();
  const whenHolds = conditionsTenues(s);
  const voies = voiesDuTestDeFlux(node.test, cc.monde?.savoirs() ?? []);
  const porteurs = testeursDeChacun(groupe, node.test, cc, enFace, cat).map(({ actor, decision }) => {
    const apports = lignesDuJeteur(node.test, actor, cc, cat, s.battle);
    const { skill, characteristic, value, ...situation } = testEnSituation(node.test, decision.sujet, cc, enFace);
    const ciel = cielSubiPar(s, actor.id);
    const duStatut = lignesDuStatut(s, ouSeTient(s), actor, { ...node.test, monde: cc.monde, reaction: reactionTombee(des, cat) }, cat);
    const { mods, modsDR, sources: dAutrui } = subis(actor);
    const surLeDR = [...modsDR, ...apports.surLeDR, ...duStatut.modsDR, ...humeurCapricieuse(des[humeurPour(actor.id)], cat)];
    const sources = [...dAutrui, ...duStatut.sources];
    const commun = { whenHolds, surLaCible: [...mods, ...apports.surLaCible, ...duStatut.mods] };
    return {
      actor, difficulty: decision.difficulty, ...(porteur?.activiteDuTest ? { cadreDuTest: { activite: porteur.activiteDuTest } } : {}),
      ...(voies.length > 1 ? {
        voies: voies.map(({ difficulty, ...test }) => ({ test: { ...situation, value, ...test }, ...(difficulty ? { difficulty } : {}) })),
        ligne: { ...situation, ...commun, ciel: () => ciel, sources: () => sources, surLeDR: () => surLeDR },
      } : { ligne: { ...commun, test: { ...situation, skill, characteristic, value }, ciel, sources, surLeDR } }),
    };
  });
  if (!porteurs.length) return false;
  openBand(get, set, {
    id: idDansLaSequence(get, 'testDeChacun', 'test'), kind: 'testDeChacun', icon: 'navigation/des', label: dataLabel(node.test.label, testSkillLabel(node.test, cat) ?? label),
    aggregate: node.test.chacun === 'pourSoi' ? 'none' : node.test.chacun === 'premierEchec' || node.test.chacun === 'lePlusFaible' ? 'tous' : node.test.chacun,
    difficulty: resoudreFlowTest(node.test, { cc, catalogue: cat }).difficulty, porteurs,
    stake: enjeuDuTestDeScene(node.test, porteur, cat),
    ...(node.test.drRequis ? { requireSL: node.test.drRequis } : {}),
    meta: { ...metaDeBranche(node, label, porteur), ...(opposed ? { opposed } : {}), ...(node.test.chacun === 'premierEchec' ? { echecAuPremier: true as const } : {}), ...(subi ?? node.test.subi ? { subi: true } : {}) },
    title: dataLabel(label), purpose: 'test',
  });
  return true;
}

/** Le Test que lit la ligne de son jeteur : son sujet `sujet`, et ce que le nœud `test` dit de sa situation (sens, modificateurs,
 *  groupes, Statut, monde), face à `adversaire`. LDB 12 l.137 */
const testEnSituation = (test: FlowTest, sujet: ReturnType<typeof resoudreFlowTest>['sujet'], { monde }: ConditionCtx, adversaire: Combatant | undefined) => ({
  ...sujet, sense: test.sense, modificateurs: test.modificateurs, vsGroups: test.vsGroups, vsStatus: test.vsStatus ?? sujet.vsStatus, etat: test.etat, monde, adversaire,
});

/** Ce que le héros `h` impose au `test` que jette le personnage `pnj` (`incomingTestLines`), et ce que valent à celui-ci ses
 *  Psychologies à un Test social (`modificateursSociauxPsy`). LDB 21 l.19, l.45 */
function imposeAuPnj(s: EtatDeJeu & CatalogueDeLaPartie, pnj: Combatant, h: Combatant, test: SujetContextualise): ModificateursDuTest {
  const psy = isSocialTest(test, s.catalogue) ? modificateursSociauxPsy(pnj, sourceCombattant(h), s.catalogue) : { mods: [], modsDR: [], sources: [] };
  const subi = incomingTestLines(h, test, s.scene?.environment, s.catalogue);
  return { mods: [...subi.surLaCible, ...psy.mods], modsDR: [...subi.surLeDR, ...psy.modsDR], sources: psy.sources };
}

/** Le vivant du `groupe` face à qui le personnage `pnj` a le moins de chances à son `test`, et ce qu'il lui impose. LDB 21 l.19 ; ADE II 21 l.496 */
function quiLeGeneLePlus(s: EtatDeJeu & CatalogueDeLaPartie, pnj: Combatant, test: FlowTest, difficulty: Difficulty, groupe: readonly Combatant[]): (ModificateursDuTest & { enFace: Combatant }) | undefined {
  const subis = groupe.filter((h) => !h.dead).map((h) => ({ ...imposeAuPnj(s, pnj, h, test), enFace: h }));
  const chances = ({ mods, modsDR, sources, enFace }: (typeof subis)[number]) => chancesDuJet(
    s, { porteur: pnj.id, teste: designeGaranti(test, 'Test d’un personnage'), ...contexteDuSujet({ ...test, adversaire: enFace }, s.catalogue) },
    cibleDe(rollStep({ actor: pnj, test: { ...test, adversaire: enFace }, difficulty, surLaCible: mods, surLeDR: modsDR, sources }, s.catalogue)),
  );
  return maxBy(subis, (m) => -chances(m))?.item;
}

/** Ouvre le Test que fait l'interlocuteur du dialogue (`FlowTest.interlocuteur`), à sa fiche de scène : une rangée de
 *  `ouvrirLaBandeDeChacun`, sous ce que lui impose (`incomingTestLines`) et lui vaut de ses Psychologies à un Test social
 *  (`modificateursSociauxPsy`) le membre du `groupe` face à qui il a le moins de chances, hors de ceux avec qui il refuse
 *  d'interagir. `false` : aucun interlocuteur à fiche. ADE II 21 l.496 ; LDB 21 l.19, l.39, l.45 */
export function ouvrirLeTestDeLInterlocuteur(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, groupe: readonly Combatant[], porteur?: PorteurDuFlow): boolean {
  const s = get();
  const cat = s.catalogue;
  const pnj = ficheDeLInterlocuteur(s);
  if (!pnj) return false;
  const { test } = node;
  const { difficulty } = resoudreFlowTest(test, { cc, catalogue: cat });
  const hais = haisDeLInterlocuteur(s);
  const pire = quiLeGeneLePlus(s, pnj, test, difficulty, groupe.filter((h) => !hais.has(h.id)));
  return ouvrirLaBandeDeChacun(get, set, node, label, cc, [pnj], porteur, { subis: () => pire ?? { mods: [], modsDR: [], sources: [] }, enFace: pire?.enFace, subi: true }, {});
}

/** Ouvre le Test que fait une créature hors dialogue (`FlowTest.tiers`), dont les dés passent d'abord par la porte
 *  (`ouvrirLesNaissancesPuis`, puis `jouerLeTestDuTiers`), face au `groupe`. DSLF 041 l.91 */
export function ouvrirLeTestDuTiers(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, groupe: readonly Combatant[], porteur?: PorteurDuFlow): true {
  const tiers = garanti(node.test.tiers, label, 'créature qui jette le Test');
  const id = get().forgerUnId('tiers');
  ouvrirLesNaissancesPuis(get, set, { individus: [{ id, porteur: { ref: tiers.id } }] }, { verbe: 'faireJeterLeTiers', noeud: node, label, groupe: groupe.map((h) => h.id), tiers: id, ...(porteur !== undefined ? { porteur } : {}) });
  return true;
}

/** Met au monde le Test du nœud `node` que fait la créature `ne`, son id et ses faces de naissance, sous ce que lui impose celui
 *  du `groupe` qui la gêne le plus (`quiLeGeneLePlus`) ; l'applier `testDeChacun` joue la branche du verdict sous le
 *  `porteur` du Flow, porteuse de la suite (`differeLaSuite`). DSLF 041 l.91 */
export function jouerLeTestDuTiers(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, groupe: readonly Combatant[], porteur: PorteurDuFlow | undefined, ne: { id: string; faces: FacesDeNaissance }): void {
  const cat = get().catalogue;
  const tiers = spawnEnemy({ ref: garanti(node.test.tiers, label, 'créature qui jette le Test').id }, ne.id, undefined, sourceAuxFaces(new Map(Object.entries(ne.faces))).des, undefined, cat);
  const { sujet, difficulty } = resoudreFlowTest(node.test, { cc, sujet: tiers, catalogue: cat });
  const { mods = [], modsDR = [], sources = [] } = quiLeGeneLePlus(get(), tiers, node.test, difficulty, groupe) ?? {};
  const etape = monoStep({
    id: idDansLaSequence(get, 'testDeChacun', 'test'), kind: 'testDeChacun', icon: 'navigation/des', monde: nomDe(tiers),
    ligne: { test: sujet, valeur: testValue(tiers, sujet, undefined, cat), surLaCible: mods, surLeDR: modsDR, sources },
    label: dataLabel(node.test.label, testSkillLabel(node.test, cat) ?? label), difficulty, stake: enjeuDuTestDeScene(node.test, porteur, cat),
    meta: { ...metaDeBranche(node, label, porteur), subi: true },
  }, cat);
  if (etape) openSequence(get, set, { title: dataLabel(label), icon: 'navigation/des', purpose: 'test', steps: [etape] });
}

/**
 * Ouvre le Test OPPOSÉ d'un nœud `test` hors combat (`FlowTest.opposed.adversaire`) contre la fiche de l'adversaire, dont les dés
 * passent d'abord par la porte (`ouvrirLesNaissancesPuis`, puis `jouerLeTestOppose`) : les `heros` d'un Test que chacun fait
 * (`chacun`) ; sinon le porteur du Flow, le meneur du groupe, ou le premier membre vivant que l'interlocuteur du dialogue ne refuse pas
 * et que sa propre Haine n'écarte pas (`rapportsDuTestSocial`). `false` : le Test ne se joue pas. LDB 21 l.39 ; LDB 12 l.160-166 ; DSLF 060 l.51, l.55 ; #7589
 */
export function ouvrirLeTestOppose(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, heros?: readonly Combatant[], porteur?: PorteurDuFlow): boolean {
  const cat = get().catalogue;
  const adversaire = garanti(node.test.opposed?.adversaire, label, 'adversaire du Test hors combat');
  const { interdit } = rapportsDuTestSocial(get(), node.test, cat);
  const meneur = meneurDeboutDuMonde(get()) ?? meneurDuMonde(get());
  const seul = porteur !== undefined ? membreParId(get(), porteur.heroId) : meneur && interdit(meneur) ? get().party.find((h) => !h.dead && !interdit(h)) : meneur;
  const testeurs = (heros ?? (seul ? [seul] : [])).filter((h) => !h.dead && !interdit(h) && resoudreFlowTest(node.test, { cc: ccDuTesteur(cc, h, cat), sujet: h, catalogue: cat }).joue);
  if (!testeurs.length) return false;
  const id = get().forgerUnId('assaillant');
  ouvrirLesNaissancesPuis(get, set, { individus: [{ id, porteur: { ref: adversaire.id } }] }, { verbe: 'opposerLeRival', noeud: node, label, heros: testeurs.map((h) => h.id), rival: id, ...(porteur !== undefined ? { porteur } : {}) });
  return true;
}

/** Joue le Test opposé du nœud `node` entre les `heros` et l'adversaire `ne`, son id et ses faces de naissance ; ses dés sociaux qui manquent
 *  à `des` tombent d'abord au monde (`ouvrirLeDeSocial`) : le jet de l'adversaire, un seul, est figé
 *  (`rollFrozenOpposedAttacker`) sous ses `modificateurs` et ce que lui impose le héros qui le gêne le plus ; les bonus de DR dont la Condition est
 *  vraie s'ajoutent à celui des héros (`drAccordesALOpposition`) ; un Talent peut en dispenser le héros (`testSansOpposition`). Une bande au Test que chacun fait (`ouvrirLaBandeDeChacun`), sinon une étape
 *  dont l'applier `testOppose` joue la branche du verdict au DR net, porteuse de la suite (`differeLaSuite`). LDB 12 l.160-166 ; LDB 08 l.38-46 ; MSRC 52 l.19-29 */
export function jouerLeTestOppose(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, heros: readonly Combatant[], porteur: PorteurDuFlow | undefined, ne: { id: string; faces: FacesDeNaissance }, des: DesDuTestSocial = {}): void {
  const cat = get().catalogue;
  const opp = garanti(node.test.opposed, label, 'opposition du Test');
  const rival = spawnEnemy({ ref: garanti(opp.adversaire, label, 'adversaire du Test hors combat').id }, ne.id, undefined, sourceAuxFaces(new Map(Object.entries(ne.faces))).des, undefined, cat);
  const testeurs = node.test.chacun ? testeursDeChacun(heros, node.test, cc, rival, cat).map(({ actor }) => actor) : undefined;
  if (ouvrirLeDeSocial(get, set, node, label, porteur, { heros: heros.map((h) => h.id), rival: ne }, { rival, testeurs }, des)) return;
  const milieu = get().scene?.environment;
  const subiDe = (h: Combatant) => imposeAuPnj(get(), rival, h, { ...sujetDeLOpposition(opp), contexte: node.test.contexte });
  const gene = ({ mods, modsDR }: ModificateursDuTest) => -mods.reduce((n, m) => n + m.value, 0) - 10 * modsDR.reduce((n, m) => n + m.dr, 0);
  const hero = garanti(maxBy(heros, (h) => gene(subiDe(h)))?.item, label, 'héros du Test opposé');
  const siennes = ccDuTesteur(cc, hero, cat);
  const decision = resoudreFlowTest(node.test, { cc: siennes, sujet: hero, adversaire: rival, catalogue: cat });
  const vaut = ({ when }: { when?: Condition }) => !when || evalCondition(when, siennes, cat);
  const ref = porteur?.source === undefined ? undefined : { category: 'effectTableRows', id: porteur.source } as const;
  const contreLeHeros = subiDe(hero);
  const surLaCible: ModLine[] = [...(opp.modificateurs ?? []).filter(vaut).map((m) => ({ label: m.label, value: Math.round(valeurSansTirage(m.mod, rival, cat)), famille: 'circonstance' as const, ref })),
    ...contreLeHeros.mods];
  const whenHolds = conditionsTenues(get());
  const aT = rollFrozenOpposedAttacker(rival, { ...sujetDeLOpposition(opp), ...contexteDeQuiSOppose(node.test, cat), adversaire: hero }, decision.declaree, whenHolds, cat, ligneDeLOpposition(opp, { surLaCible, surLeDR: contreLeHeros.modsDR, sources: contreLeHeros.sources }));
  const opposed = { aT, attackerName: nomDe(rival), ...opposedAttackerFreeze(opp), difficulty: decision.declaree, ...drAccordesALOpposition(node.test, siennes, cat), ...(opp.defenderMustWin ? { defenderMustWin: true } : {}) };
  const impose = incomingTestLines(rival, decision.sujet, milieu, cat);
  const { sociauxPsy } = rapportsDuTestSocial(get(), node.test, cat, sourceCombattant(rival));
  const subis = (h: Combatant): ModificateursDuTest => {
    const psy = sociauxPsy(h);
    return { mods: [...impose.surLaCible, ...psy.mods], modsDR: [...impose.surLeDR, ...psy.modsDR], sources: psy.sources };
  };
  if (node.test.chacun) {
    ouvrirLaBandeDeChacun(get, set, node, label, cc, heros, porteur, { subis, enFace: rival, opposed }, des);
    return;
  }
  const duStatut = lignesDuStatut(get(), ouSeTient(get()), hero, { ...node.test, monde: cc.monde, reaction: reactionTombee(des, cat) }, cat);
  const sien = subis(hero);
  const surSonJet = { surLaCible: [...sien.mods, ...duStatut.mods], surLeDR: [...sien.modsDR, ...duStatut.modsDR, ...humeurCapricieuse(des.capricieux, cat)], sources: [...sien.sources, ...duStatut.sources] };
  const skillLabel = testSkillLabel(node.test, cat) ?? label;
  const { combined, contexte } = node.test;
  // LDB 10 l.354
  const simple = combineAuPlusHaut(hero, contexte, cat);
  const sujet = combined && simple && testValue(hero, { ...combined, contexte }, undefined, cat) > testValue(hero, { ...decision.sujet, contexte }, undefined, cat) ? { ...decision.sujet, skill: combined.skill, characteristic: combined.characteristic } : decision.sujet;
  const second = combined && !simple ? secondeLecture({ actor: hero, teste: designeGaranti(combined, label), difficulty: combined.difficulty ?? decision.difficulty, contexte, surLaCible: sien.mods }, cat) : undefined;
  const situation = testEnSituation(node.test, sujet, siennes, rival);
  const sansOpposition = testSansOpposition(hero, { ...situation, contexte }, whenHolds, cat);
  const etape = monoStep({
    id: idDansLaSequence(get, 'testOppose', 'test'), kind: 'testOppose', icon: 'navigation/des', rollLabel: combined ? libelleDuTeste(designeGaranti(sujet, label), cat) : skillLabel, ...(second ? { second } : {}),
    actor: hero, ligne: { test: situation, whenHolds, ciel: cielSubiPar(get(), hero.id), ...surSonJet }, label: dataLabel(node.test.label, skillLabel), difficulty: decision.difficulty, stake: enjeuDuTestDeScene(node.test, porteur, cat),
    ...(porteur?.activiteDuTest ? { cadreDuTest: { activite: porteur.activiteDuTest } } : {}),
    meta: { ...metaDeBranche(node, label, porteur), ...(sansOpposition ? {} : { opposed }), ...(node.test.subi ? { subi: true } : {}) },
  }, cat);
  if (etape) openSequence(get, set, { title: dataLabel(label), icon: 'navigation/des', purpose: 'test', steps: [etape] });
}

/** Rouvre le Test social du nœud `node` par la porte de ses testeurs `qui`, ses dés `des` tombés : le dé suivant, sinon le
 *  Test (`ouvrirLeTestDuFlow`, `ouvrirLeTestDeChacun`, `jouerLeTestOppose`). LDB 08 l.38-46 ; MSRC 52 l.19-29 */
export function rouvrirLeTestSocial(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, cc: ConditionCtx, qui: TesteursALaPorte, titre: string | undefined, porteur: PorteurDuFlow | undefined, des: DesDuTestSocial): void {
  if (!qui.heros) { ouvrirLeTestDuFlow(get, set, node, cc, qui, titre, porteur, des); return; }
  const label = garanti(titre, DE_DU_TEST_SOCIAL, 'libellé du Flow du Test');
  const heros = qui.heros.flatMap((id) => membreParId(get(), id) ?? []);
  if (qui.rival) jouerLeTestOppose(get, set, node, label, cc, heros, porteur, qui.rival, des);
  else ouvrirLeTestDeChacun(get, set, node, label, cc, heros, porteur, des);
}

/** Les branches d'un Test combiné dont une seule lecture réussit, là où le nœud les écrit. LDB 12 l.206 */
const branchesPartiellesDe = ({ premiereSeule, secondeSeule }: Extract<Flow, { kind: 'test' }>) => ({ ...(premiereSeule ? { premiereSeule } : {}), ...(secondeSeule ? { secondeSeule } : {}) });

/** Ce qu'une étape garde du nœud `test` qui l'ouvre, et que `jouerLaBranche` lit : ses branches, le libellé et le
 *  porteur de son Flow. L'issue du Flow parent n'y entre pas : sa suite la garde (`ouvrirEtConfier`). */
export const metaDeBranche = (node: Extract<Flow, { kind: 'test' }>, titre: string | undefined, porteur?: PorteurDuFlow) => ({
  differeLaSuite: true as const, onSuccess: node.reussite, onFail: node.echec, ...branchesPartiellesDe(node),
  ...(titre !== undefined ? { flowLabel: titre } : {}),
  ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
});

/** Les héros vivants de `heros` qui ouvrent le `when` du Test, évalué sur chacun seul. MDG 79 l.77, l.93 */
export function testeursAdmis(heros: readonly Combatant[], test: FlowTest, cc: ConditionCtx, cat: Catalogue): string[] | undefined {
  // lecture déclarée : le `when` d'un Test de scène se juge par héros, chacun par `resoudreFlowTest` (MDG 79 l.77)
  if (!test.when && !test.testeur) return undefined;
  return heros.filter((h) => !h.dead && (!test.testeur || h.id === test.testeur)
    && resoudreFlowTest(test, { cc: ccDuTesteur(cc, h, cat), catalogue: cat }).joue).map((h) => h.id);
}
