import { voiesDuTestDeFlux } from '../../engine/voiesDuTest';
import { chasseAvecDesBetes } from '../../engine/postesDEtape';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { EtatDeJeu, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import type { TestDeScene } from '../pendings/test';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { entiteInterlocutrice } from '../dialogue';
import { ficheDeLInterlocuteur, haisDeLInterlocuteur } from '../accueil';
import type { Combatant, LigneDeDR, LigneDeModificateur, ModificateursDuTest, ModLine } from '../../engine/types';
import { estLigneDeDR } from '../../engine/types';
import type { DiceSpec, FacesDeNaissance } from '../../engine/dice';
import { groupesPercus, groupsFor } from '../../engine/groups';
import { culteDe } from '../../engine/magic';
import { contexteDuSujet, isSocialTest, modificateursSociauxPsy, testSocialInterdit } from '../../engine/skills';
import { drDuCapricieux, reactionAuStatutDe } from '../../engine/social';
import type { IssueDeReaction } from '../../engine/social';
import { cibleDe } from '../../engine/tests';
import type { Verdict } from '../../engine/tests';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { sourceCombattant, sourceInterlocuteur, type SourcePsy } from '../../engine/psychology';
import { cielSubiPar } from '../meteoDuLieu';
import { ouSeTient } from '../worldMap';
import { betesDeChasse } from '../recolte';
import { activityById } from '../../engine/activities';
import { lignesDuJeteur, withDerivedStake } from '../combat/jetDuTestDeclenche';
import { ccDuTesteur } from '../bourseFlow';
import { caseDuRegard, eclairagePourLePorteur } from '../visionState';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import type { Pt } from '../monde/path';
import type { FlowTest } from '../../engine/flowCore';
import type { ConditionCtx } from '../../engine/conditionsDuFlux';
import { tirerEnSecret, deSansFenetre } from '../testSansFenetre';
import { candidatsDuTest } from '../jetDeGroupe';
import { etapeDuJeuDeGroupe, idDansLaSequence, openSequence } from '../rollSeam';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { regleDeLEnjeu, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../../data';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { lignesDuTestALObjet, lignesDuTestRateALObjet } from '../../engine/qualities/dispatch';
import { groupesDesPresents } from '../personneChoisie';
import { groupeEnJeu, porteurParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import { porteurDuFlow } from '../compagnies';
import { entreeDuJetCache } from '../../engine/journal';
import { conditionsTenues } from '../soldeDuJet';
import { deDeReactionAuStatut, deDuCapricieux } from '../../data/schemas/catalogue/social';
import { lignesDuStatut, reactionAuStatutActive } from './feuille';
import { soutiensPossibles } from './testEtendu';
import { adjacentAuMeneur, effectifDuFlow } from './environnement';
import { comptePorteursDeSuite, confierLaSuite } from './suites';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { modDeLAtelier } from '../entreprises';
import { seFaitALAtelier } from '../verdictsDInterlude/ouvrages';
import { voiesDuTest } from '../verdictsDInterlude/voiesDuTest';
import { jeuDuCombine } from '../testCombine';
import { traitCapability } from '../../engine/traits/dispatch';
import { tableTotale } from '../../lib/tableTotale';

/** Les lignes du Test à la vue des cases `regarde` pour `acteur`, qui les regarde de sa case (`caseDuRegard`) : aucune
 *  case éclairée pour lui (`eclairagePourLePorteur`), la cible est dans le noir, à la rangée en vigueur. CRB 024 l.31 ; LSS 38 l.43 */
function lignesDuRegard(s: EtatDeJeu, regarde: readonly Pt[], acteur: Combatant, cat: Catalogue): LigneDeModificateur[] {
  const depuis = caseDuRegard(s, acteur);
  if (!depuis || regarde.some((c) => eclairagePourLePorteur(s, acteur, depuis, c, cat) !== 'noir')) return [];
  return (['obscurite', 'regard-dans-le-noir'] as const).flatMap((cle) => ligneDeRegle('cible-dissimulee', cle, undefined, cat) ?? []);
}

/** La ligne de DR de l'humeur capricieuse tirée au dé `de`, sous le libellé et la règle de son enjeu ; aucune quand elle ne
 *  change rien. MSRC 52 l.19-29 */
export function humeurCapricieuse(de: number | undefined, cat: Catalogue): LigneDeDR[] {
  const dr = de === undefined ? 0 : drDuCapricieux(de, cat);
  if (!dr) return [];
  const { label } = garanti(entreeDe('stakes', 'capricieux', cat), 'capricieux', 'enjeu de l’humeur capricieuse');
  return [{ label, dr, famille: 'jet', ref: regleDeLEnjeu(stakeRef('flux', 'capricieux', undefined, cat), cat) }];
}

/** Qui fait face au Test `spec` : l'adversaire qu'il nomme hors combat, aux Groupes de sa fiche du bestiaire, sinon l'interlocuteur du
 *  dialogue. */
function enFaceDuTest(s: EtatDeJeu & Partial<CatalogueDeLaPartie>, { opposed }: FlowTest, cat: Catalogue): SourcePsy | undefined {
  if (opposed?.adversaire) {
    const creature = garanti(entreeDe('creatures', opposed.adversaire.id, cat), opposed.adversaire.id, 'adversaire du Test hors combat');
    return sourceInterlocuteur(groupesPercus({ groups: groupsFor({ creature }, cat), traits: creature.traits }, cat));
  }
  const pnj = ficheDeLInterlocuteur(s);
  return pnj && sourceCombattant(pnj);
}

/** Ce que les Psychologies font du Test `spec` face à `enFace` (`enFaceDuTest`), ou à l'interlocuteur que décrivent ses Groupes (`vsGroups`) : les lignes
 *  qu'elles donnent à son testeur (`sociauxPsy`), à un Test social, et qui elles empêchent de le tenter ou de le soutenir
 *  (`interdit`), par la sienne ou par celle de l'interlocuteur du dialogue (`haisDeLInterlocuteur`).
 *  LDB 21 l.19, l.39, l.45 ; CRB 041 l.17, l.37 ; CRB 115 l.15 */
export function rapportsDuTestSocial(s: EtatDeJeu & Partial<CatalogueDeLaPartie>, spec: FlowTest, cat: Catalogue, enFace = enFaceDuTest(s, spec, cat)) {
  const envers = !isSocialTest(spec, cat) ? undefined : spec.vsGroups?.length ? sourceInterlocuteur(spec.vsGroups) : enFace;
  const hais = haisDeLInterlocuteur(s);
  return {
    sociauxPsy: (acteur: Combatant): ModificateursDuTest => (envers ? modificateursSociauxPsy(acteur, envers, cat) : { mods: [], modsDR: [], sources: [] }),
    interdit: (c: Combatant): boolean => hais.has(c.id) || (!!envers && testSocialInterdit(c, envers, cat)),
  };
}

/** La préparation du Test `spec` pour qui peut le jeter ; d'un Test combiné, celle de ses deux lectures (`jeuDuCombine`), la seconde
 *  sans le sens, les cases regardées ni l'outil de la première. LDB 12 l.187-208 */
export function preparerLeTestDeScene(...[s, spec, cc, parmi, cat, options]: Parameters<typeof preparerUneLecture>): ReturnType<typeof preparerUneLecture> {
  const { combined, ...premiere } = spec;
  if (!combined) return preparerUneLecture(s, spec, cc, parmi, cat, options);
  const { skill, characteristic, difficulty } = combined;
  const seconde: FlowTest = { ...premiere, skill, characteristic, ...(difficulty ? { difficulty } : {}), sense: undefined, regarde: undefined, tool: undefined };
  const groupe = [...(options?.impose ? [options.impose] : []), ...(options?.groupe ?? groupeEnJeu(s))];
  return jeuDuCombine(
    preparerUneLecture(s, premiere, cc, parmi, cat, options), preparerUneLecture(s, seconde, cc, parmi, cat, options), spec.contexte,
    (id) => garanti(groupe.find((c) => c.id === id), id, 'candidat du Test combiné'), cat,
  );
}

export function preparerUneLecture(
  s: EtatDeJeu & Partial<CatalogueDeLaPartie>, spec: FlowTest, cc: ConditionCtx, parmi: readonly string[] | undefined, cat: Catalogue,
  options?: { impose: Combatant | undefined; reaction: IssueDeReaction | undefined; capricieux?: number; groupe: readonly Combatant[] | undefined; dresses: readonly string[]; surLaVoie?: (sujet: SujetDuJet) => ModLine[] },
) {
  const groupe = options?.groupe ?? groupeEnJeu(s);
  const imposed = options?.impose;
  if (imposed?.dead) return undefined;
  const duStatut = (acteur: Combatant) => lignesDuStatut(s, ouSeTient(s), acteur, { ...spec, monde: cc.monde, reaction: options?.reaction }, cat);
  const adversaire = ficheDeLInterlocuteur(s);
  const pnj = isSocialTest(spec, cat) ? adversaire : undefined;
  const { sociauxPsy, interdit } = rapportsDuTestSocial(s, spec, cat);
  const lignesPsy = (acteur: Combatant) => sociauxPsy(acteur).mods;
  const lignesSociales = (acteur: Combatant): ModLine[] => [...lignesPsy(acteur), ...duStatut(acteur).mods];
  const admis = (c: Combatant): boolean => (!parmi || parmi.includes(c.id)) && !interdit(c);
  if (imposed && !admis(imposed)) return undefined;
  // Sous `parmi` (le `when` jugé par héros) comme sous un sujet imposé, la décision se lit sur chaque testeur, seul.
  // MDG 79 l.77 ; LDB 23 l.195
  const parTesteur = !!parmi || !!imposed;
  const decisionDe = (acteur: Combatant, voie: FlowTest = spec) => resoudreFlowTest(voie, parTesteur
    ? { cc: ccDuTesteur(cc, acteur, cat), ...(imposed ? { sujet: imposed } : {}), groupe, catalogue: cat }
    : { cc, groupe, catalogue: cat });
  if (!parTesteur && !resoudreFlowTest(spec, { cc, groupe, catalogue: cat }).joue) return undefined;
  const membres = groupe.filter(admis);
  const acteurDe = (id: string): Combatant => garanti(imposed?.id === id ? imposed : membres.find((c) => c.id === id), id, 'candidat du Test de scène');
  // EDOC 050 l.9, EDOC 053 l.37
  const voies = voiesDuTestDeFlux(spec, cc.monde?.savoirs() ?? []).map((sujet) => {
    const test = { ...spec, ...sujet, monde: cc.monde, adversaire };
    return { test, difficulty: (acteur: Combatant) => decisionDe(acteur, test).difficulty, ...(options?.surLaVoie ? { surLaCible: options.surLaVoie(sujet) } : {}) };
  });
  const { regarde } = spec;
  // Objet catalogué : par `trappingId` STABLE.
  const outilDe = (acteur: Combatant) => (spec.tool ? acteur.items?.find((i) => i.trappingId === spec.tool && !i.destroyed) : undefined);
  const humeur = humeurCapricieuse(options?.capricieux, cat);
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
    surLeDR: (acteur: Combatant) => [...duRegard(acteur).filter(estLigneDeDR), ...sociauxPsy(acteur).modsDR, ...duStatut(acteur).modsDR, ...lignesDuJeteur(spec, acteur, ccDuTesteur(cc, acteur, cat), cat, s.battle).surLeDR, ...humeur, ...lignesDuTestALObjet(outilDe(acteur), () => groupesDesPresents(s, acteur), cat)], // ADE II 21 l.168
    sense: spec.sense, modificateurs: spec.modificateurs, contexte: spec.contexte, menace: spec.menace, vsGroups: spec.vsGroups, ...(pnj ? { vsCulte: culteDe(pnj, cat) } : {}), vsStatus: spec.vsStatus, etat: spec.etat, autrePartie: spec.autrePartie, adversaire, monde: cc.monde, ciel: (acteur: Combatant) => cielSubiPar(s, acteur.id), // MDG 63 l.26 ; EDOC 052 l.33
    whenHolds: conditionsTenues(s),
  }, cat);
  if (!jeu) return undefined;
  if (!decisionDe(jeu.acteur).joue) return undefined;
  const habiller = <C extends { id: string }>(c: C): C => {
    const outil = outilDe(acteurDe(c.id));
    const siRate = lignesDuTestRateALObjet(outil, false, cat);
    return { ...c, ...(outil ? { itemUid: outil.uid } : {}), ...(siRate.length ? { drSiRate: siRate } : {}) };
  };
  const voie = jeu.voies && jeu.voie !== undefined
    ? { voie: jeu.voie, voies: Object.fromEntries(Object.entries(jeu.voies).map(([cle, v]) => [cle, { ...v, candidats: v.candidats.map(habiller) }])) }
    : {};
  return { acteur: jeu.acteur, candidats: jeu.candidats.map(habiller), ...voie, propose: habiller(jeu.propose) };
}

/** L'étape d'un dé social (`ouvrirLeDeSocial`). */
export const DE_DU_TEST_SOCIAL = 'deDuTestSocial';

/** Un dé de table d'un Test social : la Réaction au Statut, l'humeur de qui lui fait face, et celle que tire chaque testeur
 *  d'un Test que chacun fait (`humeurPour`). LDB 08 l.38-46 ; MSRC 52 l.19-29 */
export type CleDeDeSocial = 'reaction' | 'capricieux' | `capricieux:${string}`;

/** La clé du dé d'humeur que tire le testeur `id`. MSRC 52 l.19-29 */
export const humeurPour = (id: string): CleDeDeSocial => `capricieux:${id}`;

/** Les dés de table qu'un Test social fait tomber avant lui, par leur total. */
export type DesDuTestSocial = { [Cle in CleDeDeSocial]?: number };

/** Ceux par qui la porte d'un Test de scène le reprend : qui peut jeter le Test simple, les `heros` de celui que chacun fait,
 *  ou ceux du Test opposé et leur `rival` aux faces de sa naissance. */
export type TesteursALaPorte =
  | { actorId?: string; parmi?: string[]; heros?: undefined; rival?: undefined }
  | { heros: string[]; rival?: { id: string; faces: FacesDeNaissance } };

/** Le Test social qu'attend son dé `cle` (`CascadeStepMeta.testSocial`). */
export type TestSocialEnAttente = { test: FlowTest; qui: TesteursALaPorte; des: DesDuTestSocial; cle: CleDeDeSocial };

/** Le dé que le Test `sujet` tire de l'humeur de ceux qui lui font face, s'il est de Sociabilité et que l'un d'eux en a une
 *  (`humeurCapricieuse`). MSRC 52 l.19-29 */
export const deDeLHumeur = (sujet: SujetDuJet, enFace: readonly (Combatant | undefined)[], cat: Catalogue): DiceSpec | undefined =>
  (isSocialTest(sujet, cat) && enFace.some((c) => traitCapability(c, 'humeurCapricieuse', cat)) ? deDuCapricieux(cat) : undefined);

/** Les dés sociaux que le Test `spec` demande face à son autre partie (`FlowTest.autrePartie`), à défaut l'interlocuteur du
 *  dialogue, et face au `rival` qui s'y oppose : une Réaction au Statut, et une humeur, ou une par testeur quand chacun fait
 *  le sien (`testeurs`). LDB 08 l.38-46 ; MSRC 52 l.19-29 */
export function desDuTestSocial(s: EtatDeJeu, spec: FlowTest, cat: Catalogue, { rival, testeurs }: { rival?: Combatant; testeurs?: readonly Combatant[] } = {}): { [Cle in CleDeDeSocial]?: DiceSpec } {
  const humeur = deDeLHumeur(spec, [spec.autrePartie === undefined ? ficheDeLInterlocuteur(s) : porteurParId(s, spec.autrePartie), rival], cat);
  const cles: readonly CleDeDeSocial[] = testeurs?.map((h) => humeurPour(h.id)) ?? ['capricieux'];
  return { ...(reactionAuStatutActive(spec, cat) ? { reaction: deDeReactionAuStatut(cat) } : {}), ...(humeur ? tableTotale(cles, () => humeur) : {}) };
}

/** La Réaction au Statut tombée parmi `des` (`reactionAuStatutDe`). LDB 08 l.38-46 */
export const reactionTombee = ({ reaction }: DesDuTestSocial, cat: Catalogue): IssueDeReaction | undefined =>
  (reaction === undefined ? undefined : reactionAuStatutDe(reaction, cat));

/** La préparation (`preparerLeTestDeScene`) du Test que porte le Flow de `porteur`, jeté par `impose` ou l'un de `parmi` ; le Test d'une
 *  Activité d'interlude se jette seul, sauf prise en commun, aux modificateurs de sa composition (`voiesDuTest`) et de l'atelier où elle
 *  se fait. LDB 23 l.5 ; ADE3 11 l.19 */
export function preparerLeTestDuPorteur(
  s: Jeu, spec: FlowTest, cc: ConditionCtx, { parmi, porteur }: { parmi?: readonly string[]; porteur?: PorteurDuFlow } = {}, cat: Catalogue,
  { impose, reaction, capricieux }: { impose: Combatant | undefined; reaction?: IssueDeReaction; capricieux?: number },
) {
  const { heroId, activiteDuTest, composition } = porteur ?? {};
  const activite = activiteDuTest && activityById(activiteDuTest.id, cat);
  const dresses = activite && chasseAvecDesBetes(activite, activiteDuTest.gibier, cat)
    ? betesDeChasse(s, porteurDuFlow(s, heroId) ?? 'groupe').map((b) => b.id) : [];
  const pratiquee = composition && activityById(composition.activite, cat);
  const pratiquant = pratiquee && !pratiquee.enCommun ? impose : undefined;
  return preparerLeTestDeScene(s, spec, cc, parmi, cat, {
    impose, reaction, capricieux, dresses, groupe: pratiquant ? [pratiquant] : effectifDuFlow(s, heroId),
    ...(composition && pratiquant && pratiquee ? { surLaVoie: ({ skill }) => [
      ...(voiesDuTest(s, pratiquant, pratiquee, composition.cibles)?.mods ?? []),
      ...(seFaitALAtelier(pratiquee, composition) ? [modDeLAtelier(s, pratiquant.id, { skill }) ?? []].flat() : []),
    ] } : {}),
  });
}

/** Joue le Test SECRET `spec` (`FlowTest.secret`) du candidat que proposerait sa fenêtre (`preparerLeTestDeScene`), ses dés
 *  sociaux tirés comme lui à l'insu des joueurs (`deSansFenetre`) : sa ligne « jet caché » au journal, et s'il est réussi ;
 *  `undefined` si personne ne le tente. LDB 23 l.116 ; CRB 048 l.90 ; MSRC 52 l.19-29 */
export function jouerLeTestSecret(get: Get, spec: FlowTest, cc: ConditionCtx, qui: { actorId?: string; parmi?: readonly string[]; porteur?: PorteurDuFlow }): Verdict | undefined {
  const s = get();
  const impose = qui.actorId === undefined ? undefined : porteurParId(s, qui.actorId);
  const preparer = (des: DesDuTestSocial) => preparerLeTestDeScene(s, spec, cc, qui.parmi, s.catalogue, {
    impose, reaction: reactionTombee(des, s.catalogue), capricieux: des.capricieux, groupe: effectifDuFlow(s, qui.porteur?.heroId), dresses: [],
  });
  const sansDe = preparer({});
  if (!sansDe) return undefined;
  const dus = Object.entries(desDuTestSocial(s, spec, s.catalogue)) as [CleDeDeSocial, DiceSpec][];
  const preparation = dus.length ? garanti(preparer(Object.fromEntries(dus.map(([cle, de]) => [cle, deSansFenetre(de)]))), sansDe.propose.id, 'Test secret sous ses dés sociaux') : sansDe;
  const { propose } = preparation;
  const teste = garanti(propose.teste, propose.id, 'ce que teste le Test secret');
  s.ecrireAuJournal(entreeDuJetCache(nomDe(garanti(porteurParId(s, propose.id), propose.id, 'jeteur du Test secret')), teste));
  return tirerEnSecret({ porteur: propose.id, teste, ...contexteDuSujet({ ...spec, adversaire: ficheDeLInterlocuteur(s) }, s.catalogue) }, cibleDe(propose), spec.drRequis ?? 0, s.catalogue);
}

/** Le genre d'étape du Test de scène (`openSkillTest`), qu'applique `testsDeScene`. */
export const TEST_DE_SCENE = 'testDeScene';

/** L'enjeu du Test de scène `spec` (`withDerivedStake`), l'Activité de son `porteur` pour entité qui l'exige. */
export const enjeuDuTestDeScene = (spec: FlowTest, porteur: Pick<PorteurDuFlow, 'activite'> | undefined, cat: Catalogue): StakeRef =>
  withDerivedStake(spec, porteur?.activite ? { kind: 'activite', id: porteur.activite } : undefined, cat).stake;

/** Ouvre l'étape d'un Test de compétence — SOURCE UNIQUE (le nœud Flow `test` et `Effect.test` y passent), jeté et
 *  soutenu par le groupe du Flow de son `porteur` (`effectifDuFlow`), sous son enjeu
 *  (`enjeuDuTestDeScene`). `onSuccess`/`onFailure`, `premiereSeule`/`secondeSeule` : ses branches, jouées à la validation (`TEST_DE_SCENE`).
 *  Retourne false si aucun héros vivant ne peut tenter (le flux continue sans Test). */
export function openSkillTest(
  get: Get, set: SetFn, spec: FlowTest, cc: ConditionCtx, onSuccess: Flow, onFailure: Flow,
  opts?: Pick<TestDeScene, 'porteur' | 'subi' | 'combatAdvantage' | 'escalade' | 'premiereSeule' | 'secondeSeule'> & {
    actorId?: string;
    issueTue?: boolean;
    /** Le Test s'annule avant son dé : un Test de COMBAT dont l'Action n'est pas encore dépensée. */
    cancellable?: boolean;
    /** Les seuls héros qui peuvent jeter le Test (`FlowTest.gate`) ; le meilleur d'entre eux est proposé. */
    parmi?: readonly string[];
    /** Le nom du Flow dont le Test est une étape, sous lequel sa branche se joue ; absent : celui du Test. */
    flowLabel?: string;
    /** Les dés sociaux du Test, tombés à la porte avant lui (`ouvrirLeTestDuFlow`). */
    des?: DesDuTestSocial;
  },
): boolean {
  const cat = get().catalogue;
  const des = opts?.des ?? {};
  const reaction = reactionAuStatutActive(spec, cat) ? garanti(reactionTombee(des, cat), 'reaction', 'dé social du Test') : undefined;
  const impose = opts?.actorId ? porteurParId(get(), opts.actorId) : undefined;
  if (opts?.actorId && !impose) return false;
  const jeu = preparerLeTestDuPorteur(get(), spec, cc, opts, cat, { impose, reaction, capricieux: des.capricieux });
  if (!jeu) return false;
  // L'interlocuteur d'un dialogue déclare sur sa fiche ce qu'il est (amateur d'art, de théâtre) : ACE 93 l.60-62.
  const parle = entiteInterlocutrice(get());
  const contrepartie = parle?.amateur;
  const { porteur, subi, combatAdvantage, escalade, premiereSeule, secondeSeule } = opts ?? {};
  // Le titre nomme le Test entier, toutes ses voies ; la ligne de jet, la voie jetée. EDOC 050 l.9
  const label = dataLabel(garanti(spec.label || testSkillLabel(spec, cat), jeu.propose.id, 'libellé du Test de scène'));
  const etape = etapeDuJeuDeGroupe({
    id: idDansLaSequence(get, 'test-jet', 'test'), kind: TEST_DE_SCENE, label, stake: enjeuDuTestDeScene(spec, porteur, cat),
    contexte: contrepartie ?? spec.contexte, menace: spec.menace, ...contexteDuSujet({ vsGroups: spec.vsGroups, adversaire: ficheDeLInterlocuteur(get()) }, cat), vsStatus: spec.vsStatus, etat: spec.etat, autrePartie: spec.autrePartie ?? parle?.id,
    ...(spec.drRequis ? { requireSL: spec.drRequis } : {}),
    ...(porteur?.activiteDuTest ? { cadreDuTest: { activite: porteur.activiteDuTest } } : {}),
    ...(opts?.cancellable ? { annulable: {} } : {}),
    meta: {
      differeLaSuite: true,
      ...(opts?.issueTue ? { issueTue: true } : {}), ...(opts?.flowLabel === undefined ? {} : { flowLabel: opts.flowLabel }),
      ...(spec.subi ? { subi: true } : {}),
      testDeScene: structuredClone({ onSuccess, onFailure, ...(premiereSeule ? { premiereSeule } : {}), ...(secondeSeule ? { secondeSeule } : {}), ...(porteur ? { porteur } : {}), ...(subi ? { subi } : {}), ...(combatAdvantage ? { combatAdvantage } : {}), ...(escalade ? { escalade } : {}) }), // #2097
    },
  }, jeu, cat);
  if (!etape) return false;
  openSequence(get, set, { title: label, icon: 'navigation/des', purpose: 'test', steps: [etape] });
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
