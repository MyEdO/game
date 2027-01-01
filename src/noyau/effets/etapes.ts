import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById, issueDeTable } from '../../data/schemas/catalogue/effectTables';
import { findTableEntry } from '../../engine/tables';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import type { Suite } from '../pendings/cloture';
import { demandesDeDes, demandesDeDesDuMonde } from '../../engine/faitsDOp';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { estOpAChoix, resoudreLeChoixDOp } from '../../engine/opAChoix';
import { fallFromTest } from '../../engine/movement';
import { estJete } from '../../engine/tests';
import { recitDeLaRangee } from '../recitDeRangee';
import { contracterABord } from '../shipCrew';
import { apresLaPrise, CHASSE, activiteDuChoix, flowDeLaChasse, flowDuRetour, RECOLTE, RENTRER, TERMINER } from '../recolte';
import { flowDeLActivite } from '../verdictsDInterlude/cibles';
import { periodeDuFlow } from '../verdictsDInterlude/periode';
import { tablesDIntermedeDe } from '../verdictsDInterlude/tirage';
import { activityById } from '../../engine/activities';
import { issueDeLEtape } from '../combat/triggeredTest';
import { suiteDuTest } from '../testCombine';
import { echeanceTombee } from '../../engine/trauma';
import { dayIndex } from '../../engine/clock';
import { participantsDuJet } from '../rollSeam';
import { payerLePrix, prixDeLEtape, porteursDeLaCotisation } from '../bourseFlow';
import { jouerLesOpsDuMonde } from '../opsDuMonde';
import { appliquerLaBeteCedee, BETE_CEDEE } from '../opsDuTrajet';
import type { ContexteDuMonde } from '../opsDuMonde';
import { refuserGeste } from '../refusVisible';
import type { CibleDeVolontaires } from '../../engine/flowCore';
import { EMPTY_FLOW, optionDOffice, reecrireFlow } from '../../engine/flowCore';
import { avecLesParticipants } from '../../engine/brancheDuTest';
import type { TableStepDef } from '../cascade';
import { touchActors } from '../combatOrParty';
import { ecrireActeur, porteurParId } from '../monde/combatants';
import { coqueReprise, referentDeScene } from '../navireOps';
import { optionPrise } from '../noeudDeChoix';
import type { OptionPortee } from '../noeudDeChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { alliesDuHeros, membreParId } from '../compagnies';
import { donnerAuxAutresBandes } from '../bandesDeJoueurs';
import { entreeDeConsequencePerdue, entreeDeSansObjet } from '../../engine/journal';
import { WATER_EXPOSURE_KINDS, MALADIE_DE_L_EAU, tableDesMaladiesDeLEau, appliquerLExpositionHydrique, appliquerLaMaladieDeLEau } from './exposition';
import { DE_DU_TEST_SOCIAL } from './testDuFlux';
import { CHUTE_RATTRAPEE, jouerLaChute } from './chute';
import { MALADIE_DE_L_EQUIPAGE } from './equipage';
import { jouerFlowEntier, MAIN_RENDUE, nePeutPasDifferer } from './marche';
import { applyEffects, runFlow, jouerLaPetitePriere, jouerLaBranche, jouerLaBrancheDeChacun, jouerEffetsProgrammes } from './effets';
import {
  opsDeLEtape,
  ctxRepris,
  desDeLaGrappe,
  ouvrirDesDOps,
  groupeDe,
  applyOpsReprises,
  suiteALaTouche,
  ouvrirLeDeDuMonde,
  lierLaSuite,
  donResolu,
  ouvrirLesDegatsDeChute,
} from './ops';
import { porteeDeLOpDuMonde } from './opsDuMonde';
import { jouerLesClotures } from './suites';
import { makeEffectEnv } from './environnement';
import { jouerLaFeuille } from './feuille';
import { rouvrirLeTestSocial, brancheDeLEtape, jouerLeTestDuTiers, jouerLeTestOppose } from './branches';
import { ccDuPorteurDuFlow, serieDuVote } from './flux';
import { ouvrirLaRecolte } from './appliquer';
import { ouvrirLeTestDeChacun } from './testEtendu';
import { entrepris } from '../gardesDuTest';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [...WATER_EXPOSURE_KINDS, MALADIE_DE_L_EAU, RECOLTE, CHASSE, 'operationsDe', 'operationsDuMondeDe', 'valeurLieeDe', 'possessionDe', 'effetDe', DE_DU_TEST_SOCIAL, 'choixDOp', 'chuteDe', CHUTE_RATTRAPEE, 'echeanceDe', 'choixDeFlux', 'testDeChacun', 'testOppose', 'volontaireDeFlux', MALADIE_DE_L_EQUIPAGE, BETE_CEDEE] as const;

/** Les tables tirées du catalogue, sauf celles d'intermède, que `interlude/` déclare (`tablesDIntermedeDe`). */
function tablesDeLOperation(cat: Catalogue): ReadonlyMap<string, TableStepDef> {
  const tables = new Map<string, TableStepDef>();
  const dIntermede = new Set(tablesDIntermedeDe(cat));
  for (const entree of collectionDuCatalogue('effectTables', cat)) {
    if (dIntermede.has(entree.id)) continue;
    const t = findEffectTableById(entree.id, cat);
    const issue = issueDeTable(t);
    if (!issue) continue;
    tables.set(t.id, {
      label: t.label,
      die: effectTableDie(t.id, cat),
      rows: issue.entries,
      lines: (roll, ctx) => {
        const rangee = findTableEntry(issue.entries, roll);
        // Le journal écrit la prose d'une rangée de voyage à son heure : le tirage la nomme.
        if (entree.kind === 'voyage' && rangee.label !== undefined) return [rangee.label];
        return [(ctx && rangee.id !== undefined ? recitDeLaRangee(ctx.get(), rangee.id) : undefined) ?? rangee.desc ?? rangee.label ?? rangee.id];
      },
      entryCategory: 'effectTableRows',
    });
  }
  return tables;
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['opsDuPorteur', 'suiteDuMeneur', 'testDeChacun'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  issuesDeTestEtendu: {
    /** Les ops de `extendedTest.reussite`, sur celui qui l'a mené. HEPG 47 l.59 */
    opsDuPorteur: (get, set, p, done) => {
      if (done) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: String(p.outcome?.meta?.heroId), ops: p.outcome?.meta?.operationsDe as GameOp[] }], undefined, p.label));
    },
    /** La `reussite` d'un Test étendu en chemin, sous celui qui l'a mené. DSLF 114 l.33-75 */
    suiteDuMeneur: (get, set, p, done) => {
      const { onSuccess, flowPorteur } = p.outcome?.meta ?? {};
      if (done && onSuccess) jouerFlowEntier(runFlow(get, set, onSuccess, p.label, { ...flowPorteur, heroId: p.meneur }));
    },
    /** Le héros suivant jette le sien ; au dernier, l'échec de l'un d'eux joue celui de l'op (`echec`), sur lui. LRC 093 l.61 */
    testDeChacun: (get, set, p, done) => {
      const { op, heros, reste, echoue = done ? undefined : heros } = garanti(p.outcome?.meta?.testDeChacun, 'testDeChacun', 'Test étendu de chacun');
      if (ouvrirLeTestDeChacun(get, op, reste, echoue) && echoue && op.echec) {
        jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: echoue, ops: [...op.echec] }], undefined, p.label));
      }
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
  famillesTirables: [tablesDeLOperation, tableDesMaladiesDeLEau],
  appliers: {
    ...tableTotale(WATER_EXPOSURE_KINDS, () => appliquerLExpositionHydrique),
    [MALADIE_DE_L_EAU]: appliquerLaMaladieDeLEau,
    /**
     * APPLIER du canal op → applier (#1508) : le dé de cette étape est tombé (lancé ou POSÉ). S'il reste
     * une demande non servie pour la MÊME grappe, elle s'ouvre à son tour ; sinon les ops s'appliquent AVEC
     * tous les dés de la grappe (`OpsCtx.des`), donc sans qu'aucun d'eux ne soit retiré, et la CONTINUATION
     * confiée par le walker qui a différé est rejouée APRÈS.
     *
     * Les dés déjà tombés se relisent sur les ÉTAPES SŒURS de la séquence (même grappe) : rien n'est
     * recopié dans le `meta`, donc rien ne peut diverger de ce que la fenêtre a montré.
     */
    operationsDe: (get, set, step, porteur, sctx) => {
      const ops = opsDeLEtape(step);
      if (!ops || (!step.de?.result && !step.table?.result && !step.chosen)) return;
      const cibleId = step.meta?.choiceTargetId;
      const membre = cibleId ? porteurParId(get(), cibleId) : porteur;
      const visee = membre || !cibleId ? null : coqueReprise(get, set, cibleId);
      const cible = membre ?? visee?.coque;
      // Cible introuvable = conséquence PERDUE : elle se DIT, comme la coque disparue (`ctxRepris`).
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const ctx = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!ctx) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const des = desDeLaGrappe(step, sctx);
      const reste = demandesDeDes(ops, cible, { ...ctx, des }).filter((d) => !des.has(d.cle));
      if (reste.length) { ouvrirDesDOps(get, set, cible, ops, ctx, reste[0], groupeDe(step)); return { applique: [] }; }
      // La suite confiée à cette étape est rejouée par le GOULOT (`cascade.commitStep`), une fois cette
      // conséquence journalisée (`jouerLesClotures`).
      const repris: OpsCtx = { ...ctx, des };
      const { applique } = applyOpsReprises(get, set, cible, ops, repris);
      visee?.persister(applique);
      return { applique, suite: suiteALaTouche(step.meta?.apresSuite ?? [], repris) };
    },
    /** APPLIER du dé d'une op du MONDE (`ouvrirLeDeDuMonde`) : les dés de la grappe relus sur les étapes sœurs, le
     *  suivant ouvert s'il en reste, sinon l'op rejouée avec eux. CRB 046 l.9 */
    operationsDuMondeDe: (get, set, step, _hero, sctx) => {
      const o = opsDeLEtape(step)?.[0];
      if (!o || (!step.de?.result && !step.table?.result && !step.chosen)) return;
      const des = desDeLaGrappe(step, sctx);
      const heros = Array.isArray(step.meta?.mondeHeros) ? step.meta.mondeHeros.filter((x): x is string => typeof x === 'string') : [];
      const label = typeof step.meta?.mondeLabel === 'string' ? step.meta.mondeLabel : undefined;
      const source = typeof step.meta?.mondeSource === 'string' ? step.meta.mondeSource : undefined;
      const porteur = typeof step.meta?.mondePorteur === 'string' ? step.meta.mondePorteur : undefined;
      const compagnie = step.meta?.mondeCompagnie;
      const cotisation = compagnie === undefined ? undefined : { compagnie };
      const ctx: ContexteDuMonde = {
        referent: (op) => (cotisation && porteursDeLaCotisation(get(), cotisation).find((h) => !h.dead)) ?? heros.flatMap((id) => porteurParId(get(), id) ?? []).find((h) => !h.dead) ?? referentDeScene(get(), porteeDeLOpDuMonde(op)),
        heros: () => heros, des, groupe: groupeDe(step),
        ...(label !== undefined ? { label } : {}),
        ...(porteur !== undefined ? { porteur } : {}),
        ...(source !== undefined ? { source } : {}),
        ...(step.meta?.issue !== undefined ? { issue: step.meta.issue } : {}),
        ...(cotisation ? { cotisation } : {}),
        ...(step.meta?.mondeObjet ? { objet: step.meta.mondeObjet } : {}),
        ...(step.meta?.mondeCuvee ? { cuvee: step.meta.mondeCuvee } : {}),
      };
      const reste = demandesDeDesDuMonde([o]).filter((d) => !des.has(d.cle));
      if (reste.length) { ouvrirLeDeDuMonde(get, set, o, ctx, reste[0], groupeDe(step)); return; }
      return { applique: jouerLesOpsDuMonde(get, set, [o], ctx).lignes };
    },
    /** APPLIER du dé d'une valeur liée (`lierLaSuite`) : la grappe relue, le dé suivant ouvert s'il en reste, sinon la
     *  suite jouée liée. MDG 79 l.164 */
    valeurLieeDe: (get, set, step, _hero, sctx) => {
      const reprise = step.meta?.valeursALier?.[0];
      if (!reprise || !step.de?.result) return;
      const lie = lierLaSuite(get, set, reprise, desDeLaGrappe(step, sctx), groupeDe(step));
      if (lie === MAIN_RENDUE) return;
      jouerLesClotures(get, set, [lie]);
      return { applique: [] };
    },
    /** APPLIER du dé d'un don au hasard (`tirageDuDon`) : le don résolu de sa face, rejoué s'il a lieu. ADE3 69 l.5-11 */
    possessionDe: (get, set, step) => {
      const total = step.de?.result?.total;
      const { possessionATirer, flowLabel, flowPorteur } = step.meta ?? {};
      if (!possessionATirer || total === undefined) return;
      jouerFlowEntier(runFlow(get, set, reecrireFlow(possessionATirer, (n) => {
        if (n.kind !== 'effet' || n.effet.type !== 'givePossession') return n;
        const effet = donResolu(n.effet, total);
        return effet ? { ...n, effet } : EMPTY_FLOW;
      }), flowLabel, flowPorteur));
      return { applique: [] };
    },
    /** APPLIER du dé d'un effet de scène (`ouvrirLeDeDeLEffet`) : la Petite Prière à son dé, ou la feuille rejouée avec ceux de sa
     *  grappe. MDG 79 l.65, l.84 ; LDB 25 l.22 */
    effetDe: (get, set, step, _hero, sctx) => {
      const { effetATirer, flowLabel, flowPorteur, issue } = step.meta ?? {};
      if (!effetATirer || !step.de?.result) return;
      const env = makeEffectEnv(get, set, issue, flowLabel, flowPorteur);
      const [effet] = effetATirer;
      if (effet.type === 'petitePriere') jouerLaPetitePriere(env, effet, step.de.result.total);
      else jouerLaFeuille(env, effet, desDeLaGrappe(step, sctx), groupeDe(step));
      return { applique: [] };
    },
    /** APPLIER d'un dé social (`ouvrirLeDeSocial`) : la porte du Test, rouverte avec les dés déjà tombés, ouvre le suivant, sinon le Test. LDB 08 l.38-46 ; MSRC 52 l.19-29 */
    [DE_DU_TEST_SOCIAL]: (get, set, step) => {
      const { testSocial, onSuccess, onFail, premiereSeule, secondeSeule, flowLabel, flowPorteur } = step.meta ?? {};
      if (!testSocial || !onSuccess || !onFail || !step.de?.result) return;
      const { test, cle, qui, des } = testSocial;
      rouvrirLeTestSocial(get, set, { kind: 'test', test, reussite: onSuccess, echec: onFail, premiereSeule, secondeSeule }, ccDuPorteurDuFlow(get, flowPorteur), qui, flowLabel, flowPorteur, { ...des, [cle]: step.de.result.total });
      return { applique: [] };
    },
    choixDOp: (get, set, step, decideur) => {
      const cible = typeof step.meta?.choiceTargetId === 'string' ? porteurParId(get(), step.meta.choiceTargetId) : decideur;
      const op = opsDeLEtape(step)?.[0];
      const choix = step.options?.find(({ key }) => key === step.chosen);
      if (!op || !estOpAChoix(op) || !choix) return;
      if (!cible || cible.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const ctx = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!ctx) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      return applyOpsReprises(get, set, cible, [resoudreLeChoixDOp(op, choix.key, get().catalogue)], ctx);
    },
    /** Décision d'un nœud `choix` de `runFlow` (`ouvrirLeChoixDuFlow`) : l'option choisie, sous le libellé et l'issue
     *  du Flow qui l'a ouverte. La continuation est la suite confiée à l'étape (`apresSuite`). */
    choixDeFlux: (get, set, step, decideur) => {
      const prise = optionPrise(step);
      const choisie = brancheDeLEtape(step, decideur, decideur ? alliesDuHeros(get(), decideur.id) : [], get().catalogue);
      if (!prise || !choisie) return;
      const porteur = step.meta?.flowPorteur;
      const prix = prixDeLEtape(get(), prise, porteur?.heroId ?? step.actorId);
      const refus = prix ? payerLePrix(get, set, prix, { libelle: dataLabel(step.meta?.flowLabel ?? step.label) }) : null;
      if (refus) refuserGeste(get, set, refus);
      const branche = refus ? optionDOffice(step.meta!.optionsDuChoix!).flow ?? EMPTY_FLOW : choisie;
      jouerFlowEntier(runFlow(get, set, branche, step.meta?.flowLabel, porteur, step.meta?.issue));
      return { applique: [] };
    },
    /** Verdict du Test que chaque héros fait (`ouvrirLeTestDeChacun`) : sa branche ; chacun pour soi, celle de
     *  chaque héros, portée par lui sous l'issue de son jet, l'une après l'autre ; ou l'échec du premier qui échoue (`echecAuPremier`), porté par lui. La continuation est la
     *  suite confiée à l'étape. EDOC 054 l.48 ; Lustria 83 l.114-127 */
    testDeChacun: entrepris((get, set, step) => {
      const { meta } = step;
      if (step.aggregate === 'none') {
        jouerLesClotures(get, set, (step.participants ?? []).flatMap((rangee): Suite => {
          const { id, result } = rangee;
          const issue = result && issueDeLEtape(step, result, get().catalogue, rangee);
          const flow = issue && (issue.reussi ? meta?.onSuccess : meta?.onFail);
          return flow ? [{ verbe: 'reprendreFlow', flow, label: meta?.flowLabel, issue, porteur: { heroId: id, ...(meta?.flowPorteur?.source !== undefined ? { source: meta.flowPorteur.source } : {}) } }] : [];
        }));
        return { applique: [] };
      }
      if (!step.result) return;
      const premier = meta?.echecAuPremier && !step.result.success ? (step.participants ?? []).find((r) => r.result && !r.result.success) : undefined;
      if (premier) jouerLaBranche(get, set, { ...meta, flowPorteur: { ...(meta?.flowPorteur?.source !== undefined ? { source: meta.flowPorteur.source } : {}), heroId: premier.id } }, issueDeLEtape(step, garanti(premier.result, step.id, 'jet du premier qui échoue'), get().catalogue, premier));
      else jouerLaBranche(get, set, meta, issueDeLEtape(step, step.result, get().catalogue));
      return { applique: [] };
    }),
    /** Verdict du Test opposé hors combat (`ouvrirLeTestOppose`) : la branche, au DR net de l'opposition, cuite sur ses
     *  participants (`avecLesParticipants`). LDB 12 l.160 */
    testOppose: entrepris((get, set, step, hero) => {
      const { onSuccess, onFail, premiereSeule, secondeSeule, flowLabel, flowPorteur } = step.meta ?? {};
      if (!step.result || !onSuccess || !onFail) return;
      const { issue, flow, echange } = suiteDuTest(hero, step, step.result, { reussite: onSuccess, echec: onFail, premiereSeule, secondeSeule }, get().catalogue);
      jouerFlowEntier(runFlow(get, set, avecLesParticipants(flow, participantsDuJet(step)), flowLabel, echange && hero ? flowPorteur ?? { heroId: hero.id, pourSaCompagnie: true } : flowPorteur, issue));
      return { applique: [] };
    }),
    /** Réponse d'un votant à la question de `demanderLesVolontaires` : la dernière étape de la série joue la feuille
     *  de la première option sur chaque héros qui l'a prise, ou, au vote unanime (`flowUnanime`), l'option que tous ont
     *  prise, sinon la dernière ; à chacun (`flowDeChacun`), celle qu'il a prise, qu'il porte ; la continuation est la suite
     *  confiée à l'étape. MDG 79 l.75 ; ADE3 09 l.139 ; HEPG 49 l.45 */
    volontaireDeFlux: (get, set, step, _hero, sctx) => {
      if (step.chosen === undefined) return;
      const meta = step.meta;
      if (!meta?.differeLaSuite) return { applique: [] };
      const serie = serieDuVote(step);
      const voix = sctx.steps.slice(0, sctx.index + 1).filter((x) => x.kind === 'volontaireDeFlux' && x.id.startsWith(serie));
      const offertes = meta.optionsDuChoix ?? [];
      if (meta.flowDeChacun) {
        const branches = voix.flatMap((x) => (x.actorId ? [{ heroId: x.actorId, flow: offertes.find((o) => o.id === x.chosen)?.flow ?? EMPTY_FLOW }] : []));
        jouerLaBrancheDeChacun(get, set, branches, meta);
        return { applique: [] };
      }
      const feuilles = ({ id, flow: feuille }: OptionPortee): Flow => {
        if (feuille?.kind !== 'effet' || feuille.effet.type !== 'ops') return EMPTY_FLOW;
        const e = feuille.effet;
        const oui = voix.filter((x) => x.chosen === id && x.actorId).map((x) => x.actorId!);
        if (!oui.length) get().ecrireAuJournal(entreeDeSansObjet(dataLabel((e.on as CibleDeVolontaires).volontaires), { motif: 'sansVolontaire' }));
        return { kind: 'sequence', etapes: oui.map((heroId) => ({ kind: 'effet', effet: { ...e, on: 'heros', heroId } })) };
      };
      const branche = meta.flowUnanime ? (offertes.find((o) => voix.every((x) => x.chosen === o.id)) ?? optionDOffice(offertes)).flow : feuilles(offertes[0]);
      const porteur = meta.flowPorteur;
      jouerFlowEntier(runFlow(get, set, branche ?? EMPTY_FLOW, meta.flowLabel, porteur, meta.issue));
      return { applique: [] };
    },
    /** Contraction de l'équipage collectif (`contracterABord`) : le verdict de sa rangée. LDB 20 l.25 ; MDG 79 l.65 */
    [MALADIE_DE_L_EQUIPAGE]: (get, set, step) => ({
      applique: (step.participants ?? []).flatMap((row) => contracterABord(get, set, row, String(step.meta?.disease ?? ''), dayIndex(get().gameTime), { instant: !!step.meta?.instant })),
    }),
    [BETE_CEDEE]: appliquerLaBeteCedee,
    /** Le choix de la récolte : une dose de l'herbe choisie (`giveTrapping`), puis le choix du reste ; « Terminer » perd
     *  le DR qui reste. MSRC 08 l.13 */
    [RECOLTE]: (get, set, step) => {
      const r = step.meta?.recolte;
      if (!r || !step.chosen || step.chosen === TERMINER || !step.actorId) return;
      nePeutPasDifferer(applyEffects(get, set, [{ type: 'giveTrapping', objet: { id: step.chosen }, heroId: step.actorId }]), 'effets.recolte');
      ouvrirLaRecolte(get, set, step.actorId, apresLaPrise(get(), r, step.chosen));
      return { applique: [] };
    },
    /** Le choix d'une chasse : le Flow de son Test et de ce qui reste (`flowDeLaChasse`), sous l'enjeu et la période de
     *  l'Activité d'interlude qui la porte (`flowDeLActivite`) ; « Rentrer » la clôt (`flowDuRetour`). DSLF 121 l.17 */
    [CHASSE]: (get, set, step, chasseur) => {
      const { chasse, flowPorteur: porteur } = step.meta ?? {};
      if (!chasse || !porteur || !chasseur || !step.chosen) return;
      const cat = get().catalogue;
      if (step.chosen === RENTRER) {
        jouerFlowEntier(runFlow(get, set, flowDuRetour(chasse), undefined, porteur));
        return { applique: [] };
      }
      const flow = flowDeLaChasse(chasseur, chasse, step.chosen, cat);
      const activite = porteur.activite === undefined ? undefined : activityById(porteur.activite, cat);
      jouerFlowEntier(runFlow(get, set, activite
        ? flowDeLActivite({ ...activite, flow }, undefined, undefined, { periode: periodeDuFlow(get(), porteur.heroId, activite.id) })
        : flow, activite?.label, { ...porteur, activiteDuTest: activiteDuChoix(get(), chasse, step.chosen) }));
      return { applique: [] };
    },
    [CHUTE_RATTRAPEE]: (get, set, step) => {
      const metres = step.meta?.chuteMetres;
      const rangee = step.participants?.[0];
      if (typeof metres !== 'number' || !rangee || !estJete(rangee.result)) return;
      const cible = porteurParId(get(), rangee.id);
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const { effectiveMetres } = fallFromTest(rangee.result, metres, get().catalogue);
      if (effectiveMetres <= 0) return { applique: [entreeDeSansObjet(nomDe(cible), { motif: 'chuteSansDegat' })] };
      ouvrirLesDegatsDeChute(get, set, cible, effectiveMetres);
      return { applique: [] };
    },
    chuteDe: (get, set, step, hero) => {
      const metres = step.meta?.chuteMetres;
      // Le dé n'a pas encore de résultat : l'étape est ouverte, rien à appliquer — le goulot repassera.
      if (typeof metres !== 'number' || !step.de?.result) return;
      // Cible introuvable = conséquence PERDUE : elle se DIT, comme la coque disparue (`ctxRepris`).
      if (!hero) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const applique = jouerLaChute(get, set, hero, metres, step.de.result.total);
      set(touchActors(get()));
      return { applique };
    },
    /** APPLIER du dé d'une échéance de séquelle (`ouvrirLesEcheances`). LDB 18 l.180, l.200 */
    echeanceDe: (_get, set, step, hero) => {
      const jours = step.de?.result?.total;
      if (!hero || jours === undefined) return;
      set((s: Jeu) => ecrireActeur(s, hero.id, (h) => ({ ...h, traumas: h.traumas?.map((x) => {
        if (x.uid !== step.meta?.sequelleUid || !x.joursDus) return x;
        const echue = structuredClone(x);
        echeanceTombee(echue, jours);
        return echue;
      }) })));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    donnerAuxAutresBandes: (_get, set, c) => donnerAuxAutresBandes(set, c.avant),
    effetsProgrammes: (get, set, c) => jouerEffetsProgrammes(get, set, c.restants),
    reprendreFlow: (get, set, c) => jouerFlowEntier(runFlow(get, set, c.flow, c.label, c.porteur, c.issue)),
    faireJeterLeTiers: (get, set, { noeud, label, porteur, groupe, tiers, faces }) => { jouerLeTestDuTiers(get, set, noeud, label, ccDuPorteurDuFlow(get, porteur), groupe.flatMap((id) => membreParId(get(), id) ?? []), porteur, { id: tiers, faces }); },
    opposerLeRival: (get, set, { noeud, label, porteur, heros, rival, faces }) => { jouerLeTestOppose(get, set, noeud, label, ccDuPorteurDuFlow(get, porteur), heros.flatMap((id) => membreParId(get(), id) ?? []), porteur, { id: rival, faces }); },
  },
} satisfies FragmentDeTables;
