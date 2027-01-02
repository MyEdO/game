import { nommerLaCible } from '../cibleDesignee';
import { metierDeLaPersonne, porteurDeLExecutant } from '../creation/engagement';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import type { SourceDeDes } from '../../engine/dice';
import { contexteDuJet, cibleDe } from '../../engine/tests';
import { pushStep } from '../cascade';
import { jouerFlowEntier } from '../effets/marche';
import { runFlow } from '../effets/effets';
import { tirerEnSecret } from '../testSansFenetre';
import { designeGaranti, rollLine } from '../ligneDeJet';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { Cloture } from '../pendings/cloture';
import { pnjSansCase } from '../monde/spawn';
import { ouvrirLesNaissancesPuis } from '../naissances';
import type { ConfierUneActivite, Flow, SeFaireAider } from '../../data/schemas/defs-scenes/effets';
import type { CascadeApplier } from '../cascade';
import { conditionCtxDe, ccDuTesteur } from '../bourseFlow';
import { lieuDuGroupe, savoirsDuLieu, tailleDuLieu } from '../worldMap';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { COMMANDEMENT } from '../gages';
import { conscienceEnSilence, conscienceTiree } from '../conscience';
import { CONSCIENCE_PROFESSIONNELLE, conscienceDe } from '../../engine/gages';
import { fautesDeLActiviteConfiee, testConfie } from '../verdictsDInterlude/ouverture';
import { flowDeLActivite } from '../verdictsDInterlude/cibles';
import { activitiesFor, activityById } from '../../engine/activities';
import { issueDeTest } from '../../engine/issueDeTest';
import { peutTenter, refusNePeutTenter } from '../../engine/skills';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { surLeDRDuJeteur, lieuDuJeteur } from '../combat/jetDuTestDeclenche';
import { offertASonEdition, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { enjeuDuTestDeScene } from '../effets/testDuFlux';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { effectTableDie } from '../../data/schemas/catalogue/effectTables';
import type { Combatant } from '../../engine/types';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import { idDansLaSequence, monoStep, sourceAuxFaces, sourceDeLaGraine, openRoll } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import { stepDetail } from '../libellesDeJet';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { nomDe } from '../../engine/nom';
import { refusDAccesDuPreneur } from '../interactionsDExploration';
import { entreeDeDonnee, entreeDuJetCache } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { CONSCIENCE_DE_L_EXECUTANT, ORDRE_A_L_EXECUTANT } from './tables';
import { INTERLUDE_PURPOSE } from './budget';

/** Étape de l'effet différé `o` que porte `hero`, `rang` son rang dans la file : son Flow est la suite de l'étape, joué
 *  sous lui et sous le libellé de son lot. MyEdO/game#7489 */
export function etapeDeLEffetDiffere(hero: Combatant, { flow, label }: Extract<Jeu['pendingOrders'][number], { genre: 'differe' }>, rang: number): CascadeStep {
  return {
    id: `interlude-differe-${hero.id}-${rang}`,
    kind: 'effetDiffere', actorId: hero.id, icon: 'interface/attendre',
    label: dataLabel(label),
    meta: { apresSuite: [{ verbe: 'reprendreFlow', flow, label, porteur: { heroId: hero.id } }] },
  };
}

/** Le PNJ `id` d'un exécutant payé, aux dés de `des`, à sa carrière sous l'édition de la partie, qui le nomme, les
 *  Savoirs du lieu `savoirs` à la Compétence que son profil laisse à la région. MyEdO/game#7489 ; LDB 08 l.140 */
export const executantDe = (executant: ConfierUneActivite['executant'], id: string, des: SourceDeDes, cat: Catalogue, savoirs: readonly string[]): Combatant =>
  pnjSansCase(porteurDeLExecutant(executant, cat), id, metierDeLaPersonne(executant, undefined, cat), des, cat, savoirs.map((spec) => ({ id: 'savoir', spec })));

/** Pourquoi l'employeur `heroId` ne confie pas l'Activité de `e` : absent du groupe, Activité hors de l'interlude ou de son
 *  édition (`offertASonEdition`), qui ne se confie pas (`fautesDeLActiviteConfiee`) ou qui lui est réservée, Test que l'exécutant ne peut tenter.
 *  PUR. CRB 116 l.3-35 ; LDB 09 l.30 ; MyEdO/game#7489 */
export function refusDeConfier(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string | undefined, e: ConfierUneActivite): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const h = s.party.find((x) => x.id === heroId);
  if (!h) return { motif: 'aucuneCible' };
  const def = garanti(activityById(e.activite.id, cat), e.activite.id, 'Activité confiée');
  const ouverte = activitiesFor('interlude', cat).some((a) => a.id === def.id) && offertASonEdition(def, cleDeProgression(h), cat);
  const confie = def.flow && testConfie(def.flow);
  if (!ouverte || !confie || fautesDeLActiviteConfiee(e, cat).length) return { motif: 'activiteFermee', activite: dataLabel(def.label) };
  const acces = refusDAccesDuPreneur(s, def, h);
  if (acces) return acces;
  const executant = executantDe(e.executant, def.id, sourceDeLaGraine, cat, savoirsDuLieu(s));
  const { skill } = confie.test;
  return skill && !peutTenter(executant, { skill }, cat) ? refusNePeutTenter(executant, { skill }, cat) : null;
}

/** Le travail qu'un héros paie à un employé : mener une Activité à sa place, ou l'y aider. HOW 02 l.17 */
type TravailPaye = ConfierUneActivite | SeFaireAider;

/** Ouvre le travail `travail` que `heroId` paie, `label` le libellé du Flow qui le porte : la Conscience professionnelle de
 *  l'employé se tire d'abord, en silence ou par le dé du MJ (`conscienceEnSilence`), sous sa règle optionnelle, puis il le
 *  fait (`travaillerSelonSaConscience`).
 *  HOW 02 l.17 ; AA 74 l.190 ; MyEdO/game#7489 */
export function ouvrirLeTravailPaye(get: Get, set: Set, travail: TravailPaye, heroId: string, label: string): void {
  const cat = get().catalogue;
  if (!regle(CONSCIENCE_PROFESSIONNELLE, cat)) return faireLeTravailPaye(get, set, { travail, flowLabel: label, flowPorteur: { heroId } });
  const meta: CascadeStepMeta = { differeLaSuite: true, travail, flowLabel: label, flowPorteur: { heroId } };
  const jet = conscienceEnSilence(get);
  if (jet !== undefined) return travaillerSelonSaConscience(get, set, meta, jet);
  pushDie(set, {
    id: 'interlude-conscience', kind: CONSCIENCE_DE_L_EXECUTANT, actorId: heroId, icon: 'navigation/des', worldOwner: true, auMJ: true,
    label: t('gages.conscience.de', { name: nomDeLEmploye(travail, cat) }),
    spec: effectTableDie(CONSCIENCE_PROFESSIONNELLE, cat), meta,
  }, INTERLUDE_PURPOSE);
}

/** La carrière de l'employé du travail `travail`, qui le nomme. */
const carriereDeLEmploye = (travail: TravailPaye) => (travail.type === 'seFaireAider' ? travail.carriere : travail.executant.carriere);
const nomDeLEmploye = (travail: TravailPaye, cat: Catalogue): PlayerText => refLabel('careers', carriereDeLEmploye(travail), undefined, cat);

/** La Conscience professionnelle tirée au dé `jet` pour l'employé du travail payé que porte `meta` : absent, il a disparu ;
 *  bâclé sans l'ordre de l'employeur, celui-ci teste son Commandement ; bâclé sans sa présence, il l'est quand l'employeur le confie ;
 *  sinon l'employé le fait. AA 74 l.186-206 */
export function travaillerSelonSaConscience(get: Get, set: Set, meta: CascadeStepMeta, jet: number): void {
  const cat = get().catalogue;
  const travail = garanti(meta.travail, 'travail', 'travail payé');
  const nom = nomDeLEmploye(travail, cat);
  const { rangee, dite } = conscienceTiree(cat, jet, nom);
  const conscience = conscienceDe(rangee, cat);
  const bacle = conscience?.bacle;
  get().ecrireAuJournal([dite, ...(conscience?.absent ? [entreeDeDonnee({ category: 'careers', id: carriereDeLEmploye(travail).id }, { nature: 'employeDisparu' })] : [])]);
  if (bacle?.ordre) {
    openRoll(get, set, {
      side: { actorId: garanti(meta.flowPorteur?.heroId, travail.type, 'employeur') }, actionLabel: t('gages.ordre', { name: nom }), test: COMMANDEMENT, difficulty: bacle.ordre,
      stake: combatStakeRef('travail-bacle', undefined, cat),
    }, ORDRE_A_L_EXECUTANT, { ...meta, malus: bacle.mod });
  } else if (!conscience?.absent) faireLeTravailPaye(get, set, meta, travail.type === 'seFaireAider' ? undefined : bacle?.mod);
}

/** L'employé fait le travail payé que porte `meta`, au modificateur `malus` quand il le bâcle : il mène l'Activité
 *  (`jouerLActiviteConfiee`), ou son aide se joue, perdue s'il la bâcle. HOW 02 l.17 ; AA 74 l.203-206 */
export function faireLeTravailPaye(get: Get, set: Set, { travail, flowLabel, flowPorteur }: CascadeStepMeta, malus?: number): void {
  const e = garanti(travail, 'travail', 'travail payé');
  const heroId = garanti(flowPorteur?.heroId, e.type, 'employeur');
  if (e.type === 'confierUneActivite') jouerLActiviteConfiee(get, set, e, heroId, garanti(flowLabel, e.type, 'libellé du Flow'), malus);
  else if (malus === undefined) jouerFlowEntier(runFlow(get, set, e.aide, flowLabel, flowPorteur));
}

/** Fait naître l'exécutant de l'Effet `effet`, puis en ouvre le Test (`jeterLActiviteConfiee`), au modificateur `malus` du
 *  travail qu'il bâcle. HOW 02 l.17 ; AA 74 l.203-206 ; MyEdO/game#7489 */
function jouerLActiviteConfiee(get: Get, set: Set, effet: ConfierUneActivite, heroId: string, label: string, malus?: number): void {
  const id = idDansLaSequence(get, 'activiteConfiee', INTERLUDE_PURPOSE);
  ouvrirLesNaissancesPuis(get, set, { individus: [{ id: `${id}-executant`, porteur: porteurDeLExecutant(effet.executant, get().catalogue), sansBourse: true }] },
    { verbe: 'jeterLActiviteConfiee', id, effet, heroId, label, ...(malus ? { malus } : {}) });
}

/** Pose le Test de l'Activité confiée `c`, l'exécutant né aux faces tombées (`Cloture`) : une étape de l'interlude, jetée
 *  par l'exécutant, sa Difficulté jugée sur lui, porteuse de la suite (`differeLaSuite`), ou, secret, le tire et joue sa
 *  suite (`tirerEnSecret`). MyEdO/game#7489 */
export function jeterLActiviteConfiee(get: Get, set: Set, { id, effet: { activite, executant, target: cible, revers }, heroId, label, malus, faces }: Extract<Cloture, { verbe: 'jeterLActiviteConfiee' }>): void {
  const cat = get().catalogue;
  const def = garanti(activityById(activite.id, cat), activite.id, 'Activité confiée');
  const cc = conditionCtxDe(get());
  const ici = lieuDuGroupe(get());
  const flow = garanti(testConfie(flowDeLActivite({ ...def, flow: garanti(def.flow, def.id, 'Flow de l’Activité confiée') }, undefined, undefined, { ...(ici ? { taille: tailleDuLieu(ici, cc) } : {}), ...(cible ? { designee: nommerLaCible(get(), cible) } : {}) }, get().catalogue)), def.id, 'Test de l’Activité confiée');
  const { test } = flow;
  const actor = executantDe(executant, `${id}-executant`, sourceAuxFaces(new Map(Object.entries(faces))).des, cat, savoirsDuLieu(get()));
  const sien = ccDuTesteur(cc, actor, cat);
  const decision = resoudreFlowTest(test, { cc: sien, sujet: actor, catalogue: cat });
  const suite = (branche: Flow): Flow => structuredClone({ kind: 'sequence', etapes: [branche, ...(revers ? [revers] : [])] });
  if (!decision.joue) return;
  const ligne = {
    test: { ...decision.sujet, sense: test.sense, modificateurs: test.modificateurs, monde: cc.monde }, surLeDR: [...(surLeDRDuJeteur(test, sien, cat).surLeDR ?? []), ...lieuDuJeteur(test, actor, sien, cat)],
    ...(malus ? { surLaCible: [{ label: libelleDeValeur(effetDurableSchema, 'travail-bacle'), value: malus, famille: 'jet' as const, ref: { category: 'reglesOptionnelles', id: CONSCIENCE_PROFESSIONNELLE } }] } : {}),
  };
  if (test.secret) {
    const teste = designeGaranti(decision.sujet, actor.id);
    get().ecrireAuJournal(entreeDuJetCache(nomDe(actor), teste));
    const reussi = tirerEnSecret({ porteur: actor.id, teste, ...contexteDuJet(test) }, cibleDe(rollLine({ ...ligne, actor, difficulty: decision.difficulty }, cat)), test.drRequis ?? 0, cat);
    return jouerFlowEntier(runFlow(get, set, suite(reussi ? flow.reussite : flow.echec), label, { heroId }));
  }
  const etape = monoStep({
    id, kind: 'activiteConfiee', label: stepDetail(dataLabel(def.label), dataLabel(actor.label)), icon: def.icon, actor, difficulty: decision.difficulty,
    ligne,
    stake: enjeuDuTestDeScene(test, { activite: def.id }, cat), ...(test.drRequis ? { requireSL: test.drRequis } : {}),
    meta: {
      differeLaSuite: true, source: { kind: 'activite', id: def.id }, onSuccess: suite(flow.reussite), onFail: suite(flow.echec), flowLabel: label, flowPorteur: { heroId },
    },
  }, cat);
  if (etape) pushStep(set, etape, INTERLUDE_PURPOSE);
}

/** Joue pour l'employeur la branche du verdict de l'exécutant, puis le revers, au DR et à la Maladresse de son jet.
 *  HOW 09 l.7-11 ; LDB 12 l.92-112 */
export const appliquerLActiviteConfiee: CascadeApplier = (get, set, { result, requireSL, meta }) => {
  if (!result) return;
  const issue = issueDeTest(result, { requis: requireSL ?? 0 }, get().catalogue);
  jouerFlowEntier(runFlow(get, set, (issue.reussi ? meta?.onSuccess : meta?.onFail) ?? EMPTY_FLOW, meta?.flowLabel, meta?.flowPorteur, issue));
  return { applique: [] };
};
