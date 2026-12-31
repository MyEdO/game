import type { PlayerText } from '../../i18n/playerText';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { memeCleDObjectif, relireLaTenue } from '../etatDeBataille';
import type { Jeu } from '../etat';
import type { Objective, PorteurDObjectif } from '../etatDeBataille';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import { armChapterRecapIfDue } from '../chapitreRecap';
import { ambitionsDuPorteur, sorteDe } from '../partyFlow';
import { consignerLeSolde, franchirLesEtapes, proposerLesReprises, transmettreDesDefunts } from '../paieDesAmbitions';
import type { CascadeStepMeta } from '../pendings/etape';
import type { Suite } from '../pendings/cloture';
import type { ScheduledEffect } from '../pendings/echeances';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { haisDeLInterlocuteur } from '../accueil';
import type { Combatant } from '../../engine/types';
import { DE_CENT } from '../../engine/dice';
import { type OpDesAmbitions } from '../../engine/famillesDOps';
import type { Applique } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { possesses } from '../../engine/skills';
import { ECHEC_SANS_JET } from '../../engine/tests';
import { issueDeTest } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { acquisitionPsychoActive } from '../../engine/psych/ciblesAcquises';
import { testerLeTrauma } from '../cibleAcquise';
import type { IdDeCompagnie } from '../designations';
import { ambitionsDeLaPartie, objetDuNarratif } from '../monde/resolveursDuNarratif';
import { harvestSizeOf, harvestYield, testsDeConservation, testsDeRecolte } from '../../engine/harvest';
import { harvestProfileFor } from '../recolteDeLaCreature';
import { applySummon, attendLeGroupe } from '../summonFlow';
import { bourseOf } from '../../engine/bourse';
import { toBrass, fromBrass } from '../../engine/money';
import {
  totalDesBourses,
  membresDeLaCotisation,
  cotisationDeLaCompagnie,
  cotisationQuiPaieLeHeros,
  creditBourse,
  partagerLeGain,
  payerUnHerosDeLaCompagnie,
  bourseDeLaCotisation,
} from '../bourseFlow';
import { flowFromEffects } from '../monde/flow';
import type { FlowTest, ArretDeFlow, ResteDuFlow } from '../../engine/flowCore';
import type { ConditionCtx } from '../../engine/conditionsDuFlux';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { executerFlow, repartitionHorsDuLancer, EMPTY_FLOW, optionDOffice, testFlow } from '../../engine/flowCore';
import { denouerLesReponsesEchues } from '../intrigueFlow';
import { stepDetail } from '../libellesDeJet';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { designeGaranti } from '../ligneDeJet';
import { ouvrirLeTestDEquipage } from '../navireOps';
import { garanti } from '../../lib/garanti';
import { chasseEncore } from '../mandats';
import { naissanceAuTerme } from '../enfants';
import { bandesDesJoueurs, drapeauxDeLaBande } from '../sieges';
import { t } from '../../i18n';
import { ouiOuNon } from '../noeudDeChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { compagnieParId, membreParId, porteurDuFlow } from '../compagnies';
import { bandeDeLaMinuterie, porteurDeLaBande } from '../bandesDeJoueurs';
import { entreeDeRefus, entreeDePiste, entreeDuJetCache } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { SignalDeSuite } from './marche';
import { gearFromEffects } from './butin';
import { confierLaSuite, jouerLesClotures, comptePorteursDeSuite } from './suites';
import { jouerFlowEntier, MAIN_RENDUE } from './marche';
import { eteindreLeFoyer } from './echeances';
import { direLeSoinPerdu, soinRompu } from './soins';
import { lierLaSuite } from './ops';
import type { EffectEnv } from './environnement';
import { priantDeLaPetitePriere } from './soinPayant';
import { seuilDeLaPetitePriere, ouvrirLeDeDeLEffet } from './feuille';
import { ouvrirEtConfier, voiesDuTestDeFlux, jouerLeTestSecret } from './testDuFlux';
import { ccDuPorteurDuFlow, demanderLesVolontaires, dispenseDuFlow } from './flux';
import { makeEffectEnv } from './environnement';
import {
  metaDeBranche,
  ouvrirLeTestDeLInterlocuteur,
  ouvrirLeTestDeChacun,
  ouvrirLeTestOppose,
  testeursAdmis,
  ouvrirLeTestDuFlow,
  ouvrirLeChoixDuFlow,
} from './branches';
import type { EffectHandler } from './contratDesEffets';
import type { EffectHandlerMap } from './semis';
import { sansRefus, refusSansHeros } from './refus';
import {
  porteurDeLaSorte,
  titrePublic,
  placeAAccorder,
  herosVivantDuPorteur,
  designeLePorteur,
  idDuPorteur,
  contexteDuPorteur,
  consignerLesAbattus,
  tenirLesTraitsDesAmbitions,
  annoncerLesContrats,
} from './objectifs';
import { EFFETS_DU_RECIT } from './effetsDuRecit';
import { EFFETS_DU_CORPS } from './effetsDuCorps';
import { EFFETS_DU_LIEU } from './effetsDuLieu';

/** applyEffects + fenêtre de loot : hors combat, l'équipement trouvé (giveTrapping sans heroId)
 *  devient ATTRIBUABLE dans `pendingLoot` au lieu d'aller en silence au 1er héros ; l'argent
 *  s'applique à la bourse ET s'affiche, sauf celui qu'apporte un membre entré par ce lot (`engagerAGages`) ; les textes `journal` du lot deviennent le texte
 *  d'ambiance de la fenêtre. Sans butin (ou en combat : Ramasser/victoire ont leurs flux, ou porté par
 *  une compagnie hors du groupe, `porteurDuFlow` : MyEdO/game#7312), strictement équivalent à applyEffects. Fenêtre déjà ouverte → le butin s'y AJOUTE. */
export function applyEffectsLoot(get: Get, set: SetFn, effects: Effect[], title: PlayerText, issue?: IssueDeTest, porteur?: PorteurDuFlow): SignalDeSuite {
  const etat = get();
  if (etat.battle) return applyEffects(get, set, effects, issue, undefined, porteur);
  if (porteurDuFlow(etat, porteur?.heroId)) return applyEffects(get, set, effects, issue, title, porteur);
  const cat = etat.catalogue;
  const { gear, rest } = gearFromEffects(structuredClone(effects), objetDuNarratif(etat.campaignNarratif, cat), etat.forgerUnId, cat); // #2097
  // #2689
  const avant = toBrass(totalDesBourses(etat.party));
  const membres = new Set(etat.party.map((h) => h.id));
  const differe = applyEffects(get, set, rest, issue, title, porteur);
  if (differe) {
    if (gear.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: flowFromEffects(gear.map((g) => g.effect)), label: title, ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { porteur } : {}) }]);
    return differe;
  }
  const found = toBrass(totalDesBourses(get().party.filter((h) => membres.has(h.id)))) - avant;
  if (!gear.length && found <= 0) return undefined; // dépense ou simple récit : pas de fenêtre
  const messages = effects.flatMap((e) => (e.type === 'journal' && e.desc ? [e.desc] : []));
  set((s: Jeu) => {
    const prev = s.pendingLoot;
    if (!prev) return { pendingLoot: { title, messages: messages.length ? messages : undefined, gold: found > 0 ? fromBrass(found) : undefined, gear } };
    return {
      pendingLoot: {
        ...prev,
        gear: [...prev.gear, ...gear],
        gold: found > 0 ? fromBrass(toBrass(prev.gold ?? { gold: 0, silver: 0, brass: 0 }) + found) : prev.gold,
        messages: [...(prev.messages ?? []), ...messages.filter((m) => !(prev.messages ?? []).includes(m))],
      },
    };
  });
  return undefined;
}

/** Récolte « Précieuses Entrailles » (ZI) d'une créature vaincue (écran de victoire) : un nœud Flow
 *  `test` de Savoir (Bêtes) → `giveTrapping` — la réussite donne les pièces fraîches à pleine quantité,
 *  l'échec une quantité réduite (un cran de Taille en moins). Les pièces, une unité par point d'Encombrement, gardent leur
 *  créature (`ItemInstance.spec`) et la minute de leur récolte, et portent la valeur de marché de leur lot, conservées
 *  (`giveTrapping.price`). */
export function harvestVictoryCreature(get: Get, set: SetFn, creatureId: string) {
  const cat = get().catalogue;
  const pv = garanti(get().pendingVictory, creatureId, 'écran de victoire (`refusDuChoix`)');
  const c = garanti(entreeDe('creatures', creatureId, cat), creatureId, 'créature à dépecer');
  const p = garanti(harvestProfileFor(creatureId, cat), creatureId, 'profil de récolte');
  const name = c.label; // affichage depuis le record (résolu par id)
  const size = harvestSizeOf(c, cat);
  const [{ difficulty, ...conserver }, ...autrement] = testsDeConservation(c, cat);
  /** Les pièces prélevées au DR `dr` du jet, à conserver aussitôt si le groupe en a le matériel et le veut ; aucune quand la
   *  quantité tombe à 0. ZI 46 l.64, l.127-129 */
  const pieces = (dr: number): Flow => {
    const { enc, total } = harvestYield(p, size, dr, 'conserve', cat);
    const lot = (recolte: 'fraiche' | 'conservee'): Flow =>
      flowFromEffects([{ type: 'giveTrapping', objet: { id: cat['recolte.json'].piece.id, spec: creatureId }, count: enc, price: total, recolte }]);
    const [oui, non] = ouiOuNon(testFlow<Effect>({ ...conserver, difficulty, ...(autrement.length ? { ou: autrement } : {}), label: t('eff.conservation') }, lot('conservee'), EMPTY_FLOW), lot('fraiche'));
    return enc > 0 ? {
      kind: 'choix', invite: t('eff.conserver', { objet: name }), icon: 'objet/divers',
      options: [
        { ...oui, price: { montant: { brass: 0 }, objets: cat['recolte.json'].conservation.materiel.map((id) => ({ objet: { id }, count: enc })), payeur: 'groupe' } },
        non,
      ],
    } : EMPTY_FLOW;
  };
  /** L'échec, Degré par Degré, jusqu'à la quantité nulle : un cran de moins par DR sous 0. ZI 46 l.64 */
  const parDegre = (dr: number): Flow => (harvestYield(p, size, dr, 'conserve', cat).enc === 0
    ? EMPTY_FLOW
    : { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: dr }, alors: pieces(dr), sinon: parDegre(dr - 1) });
  const titre = stepDetail(t('eff.recolte'), dataLabel(name));
  // ZI 46 l.64
  const [{ skill }, ...ou] = testsDeRecolte(c, cat);
  set({ pendingVictory: { ...pv, harvested: [...(pv.harvested ?? []), creatureId] } }); // grise le bouton
  jouerFlowEntier(runFlow(get, set, testFlow<Effect>(
    { skill, ...(ou.length ? { ou } : {}), difficulty: 'intermediaire', label: titre, stake: combatStakeRef('recolte-creature', { values: { encPlein: harvestYield(p, size, 0, 'conserve', cat).enc } }, cat) },
    pieces(0),
    parDegre(0),
  ), titre));
}

/** Lot 0 — déclenche les effets PROGRAMMÉS (file `scheduledEffects`, et `reconstitutions` de la rencontre) dont l'échéance est atteinte.
 *  Tiré par `avancerLHorloge` à chaque avance d'horloge (le temps progresse par actions discrètes →
 *  un événement programmé entre deux pas se déclenche dès le pas qui le dépasse). Un effet dont le
 *  `cancelFlag` a été posé est CONSOMMÉ sans s'appliquer (désamorçage). Les entrées dues sont
 *  retirées AVANT application (pas de re-déclenchement) ; une reconstitution hors de la rencontre de sa scène attend le
 *  groupe (`attendLeGroupe`) ; celle d'un joueur sans bande attend qu'il en
 *  tienne une (`bandeDeLaMinuterie`). */
export function fireScheduledEffects(get: Get, set: SetFn) {
  const { gameTime: now, scheduledEffects: all, battle } = get();
  const enRencontre = battle?.reconstitutions ?? [];
  const echu = (s: ScheduledEffect): boolean => s.executeAt <= now && !(s.respawn && attendLeGroupe(get(), s.respawn)) && !!bandeDeLaMinuterie(get(), s);
  const due = [...all, ...enRencontre].filter(echu);
  if (!due.length) return;
  set({ scheduledEffects: all.filter((s) => !due.includes(s)) });
  if (battle && enRencontre.length) battle.reconstitutions = enRencontre.filter((s) => !due.includes(s));
  jouerEffetsProgrammes(get, set, due);
}

/** Fait échoir les reconstitutions encore à venir quand la rencontre se clôt. SWC 06 l.89 */
export function echoirLesReconstitutions(get: Get, set: SetFn): void {
  const { battle } = get();
  if (!battle?.reconstitutions?.length) return;
  const dues = battle.reconstitutions;
  battle.reconstitutions = [];
  jouerEffetsProgrammes(get, set, dues);
}

/**
 * JOUE des entrées programmées DUES, dans leur ordre. REPRENABLE par construction : si l'une d'elles
 * ouvre un dé (#1508), celles qui restent partent en CLÔTURE avec ce dé (`effetsProgrammes`) au lieu de
 * se jouer devant lui. Elles voyagent telles quelles, `respawn` compris — la file `scheduledEffects`
 * porte quatre charges, et une seule est un `Flow` : d'où une clôture qui les transporte, et non un Flow.
 * L'échéance sans participant est à toute la partie : ce qu'elle pose l'est à chaque bande (`donnerAuxAutresBandes`), un
 * `cancelFlag` de l'une d'elles la désamorce ; celle d'un participant (`ScheduledEffect.participant`) n'est qu'à sa bande, dont un membre porte le Flow
 * (`porteurDeLaBande`).
 * MyEdO/game#5325
 */
export function jouerEffetsProgrammes(get: Get, set: SetFn, entrees: ScheduledEffect[]): void {
  const drapeaux = bandesDesJoueurs(get()).map((b) => ({ participant: b.participant, flags: drapeauxDeLaBande(get(), b.compagnie) }));
  for (let i = 0; i < entrees.length; i++) {
    const s = entrees[i];
    const commune = s.participant === undefined;
    if (drapeaux.some(({ participant, flags }) => (commune || participant === s.participant) && s.cancelFlag && flags[s.cancelFlag])) continue;
    if (soinRompu(get(), s)) {
      direLeSoinPerdu(get, s);
      continue;
    }
    // Reconstitution DIFFÉRÉE (Gardien éternel) : ré-invoque la créature programmée à la mort, près de sa
    // position de chute et dans son camp (`applySummon`, MÊME résolveur que les invocations de sort). Le
    // `caster` est un instantané minimal du défunt — applySummon n'en lit que id/name/kind/pos.
    if (s.respawn) {
      eteindreLeFoyer(get, set, s.respawn);
      for (const line of applySummon(get, set, s.respawn.caster as unknown as Combatant, s.respawn.summon, {})) get().ecrireAuJournal(line);
      continue;
    }
    if (s.evenementDePort) {
      const restants = entrees.slice(i + 1);
      jouerLesClotures(get, set, [{ verbe: 'evenementDePort', ...s.evenementDePort }, ...(restants.length ? [{ verbe: 'effetsProgrammes' as const, restants }] : [])]);
      return;
    }
    const naissance = s.naissance && naissanceAuTerme(get, set, s.naissance, s.executeAt);
    const lie = naissance && lierLaSuite(get, set, naissance);
    if (lie && lie !== MAIN_RENDUE) jouerLesClotures(get, set, [lie]);
    const { flags, scheduledEffects } = get();
    const don: Suite = commune && drapeaux.length > 1 ? [{ verbe: 'donnerAuxAutresBandes', avant: { flags, scheduledEffects } }] : [];
    const bande = bandeDeLaMinuterie(get(), s);
    const heroId = s.detenu ?? (bande && porteurDeLaBande(get(), bande));
    const issue = lie === MAIN_RENDUE ? lie : s.flow && runFlow(get, set, s.flow, t('eff.titreDEvenement'), heroId === undefined ? undefined : { heroId });
    if (issue === MAIN_RENDUE) {
      const restants = entrees.slice(i + 1);
      confierLaSuite(set, [...don, ...(restants.length ? [{ verbe: 'effetsProgrammes' as const, restants }] : [])]);
      return;
    }
    jouerLesClotures(get, set, don);
  }
}

/** Joue la Petite Prière `e` : son d100, que le MJ seul lit, puis, tombé à `de`, la récompense d'une prière entendue. LDB 25 l.20-22 */
export function jouerLaPetitePriere(env: EffectEnv, e: Extract<Effect, { type: 'petitePriere' }>, de?: number): void {
  const p = priantDeLaPetitePriere(env.get(), e);
  if ('refus' in p) return void (p.dite && env.get().ecrireAuJournal(entreeDeRefus(p.refus), env.porteurId));
  const seuil = seuilDeLaPetitePriere(p.priant, env.get().catalogue);
  if (de === undefined) ouvrirLeDeDeLEffet(env, { cle: 'priere', spec: DE_CENT, libelle: t('eff.petitePriere.de', { nom: nomDe(p.priant), seuil }), auMJ: true }, { ...e, heroId: p.priant.id });
  else if (de <= seuil) jouerFlowEntier(runFlow(env.get, env.set, e.reward, t('eff.recompenseDePetitePriere')));
}

/**
 * Exécute un Flow (logique authorée : séquence/branches/Test) — SOURCE UNIQUE. `effet` accumule les
 * Effets et les applique en lot (butin attribuable via `applyEffectsLoot`) ; `si` vide d'abord le lot
 * (la condition lit l'état VIVANT — flags/horloge — donc après les Effets émis) puis branche ; `test`,
 * `choix` et les volontaires vident le lot puis OUVRENT leur décision, dont l'étape joue la branche.
 * Pas de boucle → terminaison garantie.
 *
 * Rend `MAIN_RENDUE` (#1508, #2689) quand l'application a rendu la main (dé à la porte, geste joueur, décision
 * ouverte) : la pile RESTANTE a été confiée au porteur, et l'appelant n'a plus rien à jouer. CHAQUE vidange du lot
 * est un point d'application, donc chacune consulte le signal — le `si` et le `test` compris, dont le NŒUD COURANT
 * reste à consommer et repart en tête de la continuation (il branchera quand le porteur sera clos, sur
 * l'état que sa conséquence aura produit).
 */
export function runFlow(get: Get, set: SetFn, flow: Flow, label: string = t('eff.titreDeFlux'), porteur?: PorteurDuFlow, issue?: IssueDeTest): SignalDeSuite {
  const batch: Effect[] = [];
  const flush = (): SignalDeSuite => {
    return batch.length ? applyEffectsLoot(get, set, batch.splice(0), dataLabel(label), issue, porteur) : undefined;
  };
  const suiteDuTest = { ...(porteur !== undefined ? { porteur } : {}), ...(issue !== undefined ? { issue } : {}) };
  const confier = (flow: Flow): ArretDeFlow<SignalDeSuite> => {
    confierLaSuite(set, [{ verbe: 'reprendreFlow', flow, label, ...suiteDuTest }]);
    return { arret: MAIN_RENDUE };
  };
  /** Le lot vient de rendre la main : `node` (non consommé) et le reste de la pile deviennent la suite du porteur. */
  const vidange = (node: Flow, reste: ResteDuFlow<Effect>): ArretDeFlow<SignalDeSuite> | undefined =>
    (flush() ? confier({ kind: 'sequence', etapes: [node, ...reste().etapes] }) : undefined);
  /** `sinon` : la pile quand la décision n'a pas été ouverte (rien à décider), `after` quand elle s'est résolue aussitôt. */
  const ouvrir = (ouvre: () => boolean, after: Flow, sinon: Flow): ArretDeFlow<SignalDeSuite> | Flow => {
    let ouverte = false;
    if (ouvrirEtConfier(get, set, () => { ouverte = ouvre(); }, after, label, porteur, issue)) return { arret: MAIN_RENDUE };
    return ouverte ? after : sinon;
  };
  const ccDuFlow = (): ConditionCtx => ccDuPorteurDuFlow(get, porteur);
  // L'issue du Test dont ce Flow est la branche se lit aux Conditions (`slThreshold`, `maladresse`).
  const conditions = (): ConditionCtx => ({ ...ccDuFlow(), ...(issue !== undefined ? { issue } : {}) });
  // Un `si` de tête se branche avant de lier : seules se tirent les valeurs de la branche tenue.
  let tenu = flow;
  while (tenu.kind === 'si') tenu = (evalCondition(tenu.condition, conditions(), get().catalogue) ? tenu.alors : tenu.sinon) ?? EMPTY_FLOW;
  const lie = lierLaSuite(get, set, { verbe: 'reprendreFlow', flow: structuredClone(tenu), label, ...suiteDuTest }); // #2097
  if (lie === MAIN_RENDUE) return MAIN_RENDUE;
  /** `heros` a-t-il la Compétence d'une voie du Test, ou en est-il une sans Compétence ? LDB 09 l.30 ; CRB 020 l.17 */
  const saitTenter = (heros: Combatant, test: FlowTest, cc: ConditionCtx): boolean =>
    voiesDuTestDeFlux(test, cc.monde?.savoirs() ?? []).some((v) => !v.skill || possesses(heros, v.skill, get().catalogue));
  /** Le groupe du Flow (`EffectEnv.targets`) : celui de la compagnie de son porteur. MyEdO/game#7105 */
  const groupeDuFlow = () => makeEffectEnv(get, set, issue, label, porteur).targets('groupe');
  return executerFlow<Effect, SignalDeSuite>(lie.flow, {
    conditions,
    avantDecision: vidange,
    feuille: (node, reste) => {
      // Les VOLONTAIRES décident avant la feuille : même patron que le `choix` ci-dessous.
      const volontaires = node.effet.type === 'ops' && typeof node.effet.on === 'object' && 'volontaires' in node.effet.on ? node.effet.on.volontaires : undefined;
      if (volontaires !== undefined) {
        const differe = vidange(node, reste);
        if (differe) return differe;
        const after = reste();
        return ouvrir(() => demanderLesVolontaires(get, set, groupeDuFlow(), volontaires, {
          ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
        }, ouiOuNon({ kind: 'effet', effet: node.effet }), label, undefined, issue), after, after);
      }
      batch.push(node.effet);
      return undefined;
    },
    test: (node, reste) => {
      const after = reste();
      if (node.test.crewTestType) {
        return ouvrir(() => {
          // Aucun marin apte à bord : aucun DR au total, échec. MDG 72 l.9
          if (!ouvrirLeTestDEquipage(get, set, node, label, porteur)) jouerLaBranche(get, set, metaDeBranche(node, label, porteur), issueDeTest(ECHEC_SANS_JET, { requis: 0 }, get().catalogue));
          return true;
        }, after, after);
      }
      // Personne ne peut tenter : on reprend directement la continuation, comme le Test simple.
      if (node.test.interlocuteur) return ouvrir(() => ouvrirLeTestDeLInterlocuteur(get, set, node, label, ccDuFlow(), groupeDuFlow(), porteur), after, after);
      if (node.test.chacun) {
        const hais = haisDeLInterlocuteur(get());
        const groupe = groupeDuFlow().filter((h) => !hais.has(h.id));
        const cc = ccDuFlow();
        const capables = node.test.chacun === 'unSuffit' ? groupe.filter((h) => saitTenter(h, node.test, cc)) : groupe;
        // LDB 09 l.30 ; CRB 020 l.17
        if (groupe.length && !capables.length) return { kind: 'sequence', etapes: [node.echec, after] };
        return ouvrir(() => (node.test.opposed ? ouvrirLeTestOppose(get, set, node, label, cc, capables, porteur) : ouvrirLeTestDeChacun(get, set, node, label, cc, capables, porteur)), after, after);
      }
      // Test non joué ou personne ne peut tenter → on reprend directement la continuation. Le `when` et le `testeur`
      // d'un Flow porté se jugent sur son porteur seul, ou sur chaque membre de la compagnie pour qui il le porte.
      const cc = ccDuFlow();
      if (node.test.opposed) return ouvrir(() => ouvrirLeTestOppose(get, set, node, label, cc, undefined, porteur), after, after);
      const seul = porteur?.pourSaCompagnie ? undefined : porteur?.heroId;
      const porteurEnJeu = seul !== undefined ? membreParId(get(), seul) : undefined;
      const parmi = testeursAdmis(porteur === undefined ? get().party : seul === undefined ? groupeDuFlow() : porteurEnJeu ? [porteurEnJeu] : [], node.test, cc, get().catalogue);
      if (seul !== undefined && parmi && !parmi.includes(seul)) return after;
      // LDB 09 l.30 ; CRB 020 l.17
      if (porteurEnJeu && !saitTenter(porteurEnJeu, node.test, cc)) {
        if (node.test.secret) get().ecrireAuJournal(entreeDuJetCache(nomDe(porteurEnJeu), designeGaranti(node.test, porteurEnJeu.id)));
        return { kind: 'sequence', etapes: [node.echec, after] };
      }
      const teneurs = porteurEnJeu ? [porteurEnJeu] : (porteur === undefined ? get().party : groupeDuFlow()).filter((h) => !h.dead && (!parmi || parmi.includes(h.id)));
      const dispense = dispenseDuFlow(get(), teneurs, node.test, cc);
      if (dispense) {
        get().ecrireAuJournal([dispense]);
        return { kind: 'sequence', etapes: [node.reussite, after] };
      }
      const qui = seul !== undefined ? { actorId: seul } : parmi ? { parmi } : {};
      if (node.test.secret) {
        const reussi = jouerLeTestSecret(get, node.test, cc, { ...qui, ...(porteur !== undefined ? { porteur } : {}) });
        return reussi === undefined ? after : { kind: 'sequence', etapes: [reussi ? node.reussite : node.echec, after] };
      }
      return ouvrir(() => ouvrirLeTestDuFlow(get, set, node, cc, qui, label, porteur), after, after);
    },
    choix: (node, reste) => {
      const after = reste();
      return ouvrir(() => ouvrirLeChoixDuFlow(get, set, node, label, conditions(), porteur, issue), after, { kind: 'sequence', etapes: [optionDOffice(node.options).flow ?? EMPTY_FLOW, after] });
    },
    repartition: repartitionHorsDuLancer,
    // Vidange FINALE : la pile est vide, il n'y a plus de suite à confier — le signal est rendu tel quel
    // à l'appelant, à qui de décider (c'est lui qui sait s'il enchaîne quelque chose).
    fin: flush,
  }, get().catalogue);
}

/** LA PORTE des branches d'un Test de Flow de scène : des deux branches de `meta`, joue celle que l'`issue` du Test
 *  désigne, sous cette issue, le libellé et le porteur de son Flow. #6204 */
export function jouerLaBranche(get: Get, set: SetFn, meta: Pick<CascadeStepMeta, 'onSuccess' | 'onFail' | 'flowLabel' | 'flowPorteur'> | undefined, issue: IssueDeTest): void {
  jouerFlowEntier(runFlow(get, set, (issue.reussi ? meta?.onSuccess : meta?.onFail) ?? EMPTY_FLOW, meta?.flowLabel, meta?.flowPorteur, issue));
}

/** Joue l'une après l'autre les `branches`, chacune portée par son héros : quand l'une rend la main, les suivantes sont la
 *  suite de son porteur (`confierLaSuite`). HEPG 49 l.45 */
export function jouerLaBrancheDeChacun(get: Get, set: SetFn, branches: readonly { heroId: string; flow: Flow }[], { flowLabel: label, flowPorteur, issue }: CascadeStepMeta): void {
  const { pourSaCompagnie: _seul, ...commun } = flowPorteur ?? { heroId: '' };
  branches.some(({ heroId, flow }, i) => {
    const avant = comptePorteursDeSuite(get());
    const rendue = runFlow(get, set, flow, label, { ...commun, heroId }, issue) === MAIN_RENDUE;
    if (!rendue && comptePorteursDeSuite(get()) <= avant) return false;
    confierLaSuite(set, branches.slice(i + 1).map((b) => ({
      verbe: 'reprendreFlow' as const, flow: b.flow, porteur: { ...commun, heroId: b.heroId },
      ...(label !== undefined ? { label } : {}), ...(issue !== undefined ? { issue } : {}),
    })));
    return true;
  });
}

/** La raison du refus d'un effet qui tient le Flow `flow` (`tientLeFlow`), parmi les étapes que rien ne garde. */
const refusDeCeQuiTient = (s: Jeu & Partial<CatalogueDeLaPartie>, flow: Flow, porteurId?: string): RaisonDuRefus | null => {
  if (flow.kind === 'sequence') return flow.etapes.reduce<RaisonDuRefus | null>((refus, etape) => refus ?? refusDeCeQuiTient(s, etape, porteurId), null);
  if (flow.kind !== 'effet') return null;
  const effet = EFFECT_HANDLERS[flow.effet.type] as EffectHandler;
  return effet.tientLeFlow ? effet.refusDOuverture(flow.effet, s, porteurId) : null;
};

/** La raison du refus d'ouverture du Flow `flow` sur l'état `s`, porté par le héros `porteurId` : celle de son effet
 *  (`refusDOuverture`) ; une `sequence` est refusée quand l'est une étape qui la tient (`tientLeFlow`), ou quand
 *  CHACUNE de ses étapes l'est, et dit alors le refus de la première ; `null` quand il s'ouvre, ou pour une
 *  décision (`si`, `choix`, `test`) qui se tranche au jeu. Une étape refusée ne change pas l'état : aucune ne rend
 *  jouable la suivante. PUR. */
export function refusDOuvrirLeFlow(s: Jeu & Partial<CatalogueDeLaPartie>, flow: Flow, porteurId?: string): RaisonDuRefus | null {
  if (flow.kind === 'sequence') {
    const refus = flow.etapes.map((etape) => refusDOuvrirLeFlow(s, etape, porteurId));
    return refusDeCeQuiTient(s, flow, porteurId) ?? (refus.length && refus.every((r) => r !== null) ? refus[0] : null);
  }
  return flow.kind === 'effet' ? (EFFECT_HANDLERS[flow.effet.type] as EffectHandler).refusDOuverture(flow.effet, s, porteurId) : null;
}

/** Joue `flow` sous le héros `referent`, pour toute sa compagnie, dans la séquence en cours, `plus` : l'Activité qui le joue et l'issue du Test dont il est la suite ; le refus d'ouvrir s'écrit à
 *  l'étape. Sans `referent`, rien ne se joue. EDOC 050 l.9, EDOC 052 l.39 ; ADE II 29 l.206-207 */
export function jouerLeFlowDeLaCompagnie(get: Get, set: SetFn, referent: Combatant | undefined, flow: Flow, label: string, { issue, ...plus }: Pick<PorteurDuFlow, 'activite' | 'activiteDuTest'> & { issue?: IssueDeTest } = {}): { applique: Applique } {
  if (!referent) return { applique: [] };
  const refus = refusDOuvrirLeFlow(get(), flow, referent.id);
  if (!refus) jouerFlowEntier(runFlow(get, set, flow, label, { heroId: referent.id, pourSaCompagnie: true, ...plus }, issue));
  return { applique: refus ? [entreeDeRefus(refus)] : [] };
}

/**
 * REGISTRE des effets — source unique des fabriques, de leur application et de la validation des références.
 */
export const EFFECT_HANDLERS: EffectHandlerMap = {
  ...EFFETS_DU_RECIT,
  clearObjective: {
    group: 'Narration', label: libelleEffet('clearObjective'), icon: 'interface/fermer',
    make: () => ({ type: 'clearObjective' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Les objectifs du porteur du Flow (`porteurDuFlow`), comme `setObjective`, et, nommé, celui de son héros. MyEdO/game#7105 ; MyEdO/game#5278
      const porteurs = [porteurDuFlow(env.get(), env.porteurId), ...(e.id !== undefined && env.porteurId !== undefined ? [{ heros: env.porteurId }] : [])];
      solderLesObjectifs(env.get, env.set, env.get().objectives.filter((o) => porteurs.some((porteur) => memeCleDObjectif(o, { id: e.id ?? o.id, porteur }))));
    },
  },
  petitePriere: {
    group: 'Récompenses', label: libelleEffet('petitePriere'), icon: 'foi/priere',
    make: () => ({ type: 'petitePriere', reward: EMPTY_FLOW }),
    refusDOuverture: (e, s) => { const p = priantDeLaPetitePriere(s, e); return 'refus' in p ? p.refus : null; },
    apply: (e, env) => jouerLaPetitePriere(env, e),
  },
  ...EFFETS_DU_CORPS,
  ambitionLost: {
    group: 'Afflictions', label: libelleEffet('ambitionLost'), icon: 'journal/ambition-brisee',
    make: () => ({ type: 'ambitionLost', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) =>
      (e.ambitionId !== undefined || acquisitionPsychoActive(catalogueDu(s)) ? refusSansHeros(s, porteurId, e.heroId) : { motif: 'regleEteinte', regle: { id: 'psycho-acquisition-optionnelle' } }),
    apply: (e, env) => {
      // ADE II 33 l.7
      const cible = env.hero(e.heroId);
      if (!cible || (e.ambitionId !== undefined && !perdreLAmbition(env.get, env.set, e.ambitionId, cible.id))) return;
      testerLeTrauma(env.get, env.set, cible);
    },
  },
  ...EFFETS_DU_LIEU,
};

/**
 * Applique une liste d'Effets via le REGISTRE `EFFECT_HANDLERS` (1 effet = 1 handler). Un effet qui ouvre un
 * porteur de suite (dé à la porte, geste joueur) lui laisse le RESTE du lot : la boucle s'arrête là, aucun Effet
 * ne se perd ni ne passe devant.
 */
export function applyEffects(get: Get, set: SetFn, effects: Effect[], issue?: IssueDeTest, label?: string, porteur?: PorteurDuFlow): SignalDeSuite {
  const env = makeEffectEnv(get, set, issue, label, porteur);
  const file = structuredClone(effects); // #2097
  let differe: SignalDeSuite;
  while (file.length) {
    const e = file.shift()!;
    const handler = EFFECT_HANDLERS[e.type] as EffectHandler;
    // CONTINUATION (#1508, #2689) : si l'effet OUVRE un porteur (dé à la porte, geste joueur), le reste du lot
    // est SA suite — même geste que le `test` d'un hôte d'`executerFlow`, qui empaquette le reste de la pile. Le
    // signal REMONTE ensuite : ce qui suit CET appel est lui aussi la suite du porteur, pas la suite immédiate.
    const differesAvant = comptePorteursDeSuite(get());
    handler.apply(e, env);
    if (comptePorteursDeSuite(get()) > differesAvant) {
      const reste = file.splice(0);
      if (reste.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: flowFromEffects(reste), ...(label ? { label } : {}), ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { porteur } : {}) }]);
      differe = MAIN_RENDUE;
      break;
    }
  }
  return differe;
}

/** Solde en échec les étapes en cours de l'Ambition `ambitionId`, au porteur qu'en fait sa sorte pour le héros `heroId`
 *  (`porteurDeLaSorte`) ; `false` s'il n'en a aucune en cours. ADE II 33 l.7 */
function perdreLAmbition(get: Get, set: SetFn, ambitionId: string, heroId: string): boolean {
  const s = get();
  const ambition = garanti(ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).get(ambitionId), ambitionId, 'Ambition de la partie');
  const porteur = porteurDeLaSorte(s, sorteDe(ambition, s), heroId);
  const enCours = s.objectives.filter((o) => ambition.etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur })));
  solderLesObjectifs(get, set, enCours, true);
  return enCours.length > 0;
}

/** Joue l'op d'Ambition `o` sur les héros `heros` : une place par porteur distinct, la plus ancienne accomplie de chacun, ou celles d'une sorte perdues. */
export function jouerLOpDesAmbitions(get: Get, set: SetFn, o: OpDesAmbitions, heros: readonly string[]): [] {
  if (o.op === 'accomplirUneAmbition') heros.forEach((id) => accomplirLaPlusAncienne(get, set, o.sortes, id, !!o.partout));
  else if (o.op === 'abandonnerLAmbition') heros.forEach((id) => abandonnerLaSorte(get, set, o.sorte.id, id));
  else {
    const places = heros.flatMap((id) => placeAAccorder(get(), o.sortes, id) ?? []);
    const memePorteur = (a: PorteurDObjectif | undefined, b: PorteurDObjectif | undefined) => memeCleDObjectif({ id: '', porteur: a }, { id: '', porteur: b });
    set((s) => ({ placesDAmbition: [...s.placesDAmbition, ...places.filter((x, i) => places.findIndex((y) => memePorteur(x.porteur, y.porteur)) === i)] }));
  }
  return [];
}

/** Perd chaque Ambition en cours du héros `heroId` qu'il porte sous la sorte `sorteId` (Effet `ambitionLost`). HEPG 17 l.46 */
function abandonnerLaSorte(get: Get, set: SetFn, sorteId: string, heroId: string): void {
  for (const { ambition } of ambitionsDuPorteur(get(), { heros: heroId }).filter(({ sorte, enPile }) => sorte.id === sorteId && enPile.length > 0)) perdreLAmbition(get, set, ambition.id, heroId);
}

/** Accomplit la plus ancienne Ambition en cours du héros `heroId` parmi les sortes `sortes` : ses étapes en cours se soldent,
 *  atteintes ; `partout`, chez tous ceux qui la portent. LSS 41 l.105, l.133 */
function accomplirLaPlusAncienne(get: Get, set: SetFn, sortes: readonly string[], heroId: string, partout: boolean): void {
  const s = get();
  const siennes = [...ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).values()].map((ambition) => ({ ambition, porteur: porteurDeLaSorte(s, sorteDe(ambition, s), heroId) }))
    .filter(({ ambition, porteur }) => sortes.includes(sorteDe(ambition, s, porteur).id));
  const ancienne = s.objectives.flatMap((o) => siennes.find(({ ambition, porteur }) => ambition.etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur }))) ?? [])[0];
  if (!ancienne) return;
  solderLesObjectifs(get, set, s.objectives.filter((o) => ancienne.ambition.etapes.some((e) => (partout ? o.id === e.id : memeCleDObjectif(o, { id: e.id, porteur: ancienne.porteur })))));
}

/** Solde `soldes`, atteints, ou échoués sous `echoue` : les retire de la pile et les ARCHIVE (`objectifsSoldes`, #717), une
 *  fois par clé (`memeCleDObjectif`), puis paie le `montantAuSolde` de chaque atteint : débité de la cotisation de son
 *  `poseur` qui le paie (`cotisationQuiPaieLeHeros`) à hauteur de ce qu'elle a (`payerUnHerosDeLaCompagnie`), crédité au héros porteur vivant (`herosVivantDuPorteur`), au
 *  premier membre vivant de la compagnie porteuse, qui le partage (`partagerLeGain`) ; sans
 *  poseur, crédité sans débit. Consigne chaque étape d'Ambition atteinte (`franchirLesEtapes`), et l'Ambition que son porteur vivant perd (`consignerLeSolde`). Puis joue l'`auSolde` de chaque atteint au contexte de son porteur : son héros, sinon le
 *  premier de la cotisation de sa compagnie, le groupe pour la partie. Chaque solde se dit au journal : sous un tour de campagne ouvert, en fait du tour
 *  (`objectif-rempli`, `objectif-echoue`) ; sinon, en piste ; celui d'un secret se tait, et ce qu'il paie ou joue ne le nomme pas (`Objective.secret`, MyEdO/game#5278). Sans objectif soldé, l'état ne change pas.
 *  CRB 101 l.5 (maison) ; MyEdO/game#7017 */
export function solderLesObjectifs(get: Get, set: SetFn, soldes: readonly Objective[], echoue?: true): void {
  if (!soldes.length) return;
  set((s: Jeu) => ({
    objectives: s.objectives.filter((o) => !soldes.some((solde) => memeCleDObjectif(o, solde))),
    objectifsSoldes: [...s.objectifsSoldes, ...soldes.filter((o) => !s.objectifsSoldes.some((archive) => memeCleDObjectif(archive, o)))
      .map((o) => (echoue ? { ...o, issue: 'echoue' as const } : o))],
  }));
  for (const o of soldes) {
    const s = get();
    const porteuse = o.porteur && 'compagnie' in o.porteur ? o.porteur.compagnie : s.compagnieDuGroupe;
    const beneficiaire = echoue ? undefined : o.porteur && 'heros' in o.porteur ? herosVivantDuPorteur(s, o)
      : membresDeLaCotisation(s, cotisationDeLaCompagnie(s, porteuse)).find((h) => !h.dead);
    const du = beneficiaire ? o.montantAuSolde ?? 0 : 0;
    const paye = o.poseur === undefined ? du : Math.min(du, toBrass(bourseDeLaCotisation(s, cotisationQuiPaieLeHeros(s, o.poseur, beneficiaire?.id))));
    if (beneficiaire && paye > 0) {
      const source = { libelle: titrePublic(o) };
      get().ecrireAuJournal(o.poseur === undefined ? creditBourse(get, set, beneficiaire.id, fromBrass(paye), source)
        : garanti(payerUnHerosDeLaCompagnie(get, set, o.poseur, beneficiaire.id, fromBrass(paye), { motif: 'gages', source }), o.id, 'récompense que la bourse du poseur couvre'), porteuse);
      if (!(o.porteur && 'heros' in o.porteur)) get().ecrireAuJournal(partagerLeGain(get, set, beneficiaire.id, toBrass(bourseOf(beneficiaire))), porteuse);
    }
    if (o.secret) continue;
    const tour = s.tourDeCampagne;
    const objectif = { id: o.id, nom: o.titre ?? o.texte };
    const porteur = o.porteur ? { porteur: designeLePorteur(s, o.porteur) } : {};
    if (!tour) get().ecrireAuJournal(entreeDePiste({ genre: 'objectif', issue: echoue ? 'echoue' : 'accompli', objectif, ...porteur }), idDuPorteur(o.porteur));
    else get().ecrireAuJournal({ sorte: 'tour', fait: echoue ? { genre: 'objectif-echoue', numero: tour.numero, objectif, ...porteur }
      : { genre: 'objectif-rempli', numero: tour.numero, objectif, paye, enEntier: paye >= (o.montantAuSolde ?? 0), ...porteur } });
  }
  if (echoue) {
    const s = get();
    const perdues = soldes.filter((o) => o.porteur === undefined || herosVivantDuPorteur(s, o));
    for (const a of ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).values()) {
      const perdue = perdues.find((o) => a.etapes.some((e) => e.id === o.id));
      if (perdue) consignerLeSolde(get, set, a, perdue.porteur, true);
    }
    return;
  }
  franchirLesEtapes(get, set, soldes);
  for (const o of soldes) {
    if (!o.auSolde) continue;
    const s = get();
    const heroId = o.porteur && 'heros' in o.porteur ? o.porteur.heros
      : membresDeLaCotisation(s, cotisationDeLaCompagnie(s, o.porteur?.compagnie ?? s.compagnieDuGroupe))[0]?.id;
    jouerFlowEntier(runFlow(get, set, o.auSolde, o.secret ? t('eff.affairePrivee') : o.texte, heroId === undefined ? undefined : { heroId }));
  }
}

/** Avant que les héros `membres`, et leur compagnie `compagnie` si elle en sort aussi, sortent de l'état : ce que les défunts laissent
 *  (`transmettreDesDefunts`), puis les objectifs qu'eux ou elle portent, échoués (`solderLesObjectifs`), tant que l'état sait encore
 *  les nommer. DPG 22 l.73 ; MyEdO/game#7128 */
export function solderCeQuiSEnVa(get: Get, set: SetFn, membres: ReadonlySet<string>, compagnie?: IdDeCompagnie): void {
  transmettreDesDefunts(get, set);
  solderLesObjectifs(get, set, get().objectives.filter(({ porteur }) => porteur && ('compagnie' in porteur ? porteur.compagnie === compagnie : membres.has(porteur.heros))), true);
}

/** Relit chaque objectif de la pile au contexte de son porteur (`contexteDuPorteur`), dans l'ordre : son `when` vrai, il est atteint, à tenue
 *  (`Objective.tenue`) seulement vrai à chaque relecture depuis au moins ses `minutes` (`relireLaTenue`) ; son échéance passée, son
 *  porteur absent, sa chasse finie (`chasseEncore`), ou son intrigue démasquée, il échoue. La minute `tenue.depuis` se pose à la première relecture vraie et s'efface à une fausse,
 *  l'état écrit seulement quand elle change, la pile dans son ordre. Une compagnie est absente hors des compagnies, un
 *  héros mort ou sans place. #5213 ; MyEdO/game#7017 ; MyEdO/game#7019 ; MyEdO/game#7216 */
function solderLesObjectifsAtteints(get: Get, set: SetFn): void {
  const etat = get();
  const present = (o: Objective) => o.porteur === undefined
    || ('compagnie' in o.porteur ? !!compagnieParId(etat, o.porteur.compagnie) : !!herosVivantDuPorteur(etat, o));
  const vrai = (o: Objective) => {
    const cc = o.when && contexteDuPorteur(etat, o.porteur);
    return !o.intrigue?.demasquee && !!o.when && !!cc && evalCondition(o.when, cc, etat.catalogue);
  };
  const relus = etat.objectives.map((o): { o: Objective; atteinte: boolean } => {
    const { depuis, atteinte } = relireLaTenue(vrai(o), o.tenue ?? { minutes: 0 }, etat.gameTime);
    if (!o.tenue || depuis === o.tenue.depuis) return { o, atteinte };
    return { o: { ...o, tenue: { minutes: o.tenue.minutes, ...(depuis === undefined ? {} : { depuis }) } }, atteinte };
  });
  if (relus.some(({ o }, i) => o !== etat.objectives[i])) set({ objectives: relus.map(({ o }) => o) });
  const echoue = (o: Objective) => (o.deadline !== undefined && etat.gameTime > o.deadline) || !present(o) || !chasseEncore(etat, o) || o.intrigue?.demasquee !== undefined;
  const atteints = relus.filter(({ atteinte }) => atteinte).map(({ o }) => o);
  solderLesObjectifs(get, set, atteints);
  // Un `auSolde` joué ci-dessus a pu retirer un objectif de la pile. MyEdO/game#7093
  solderLesObjectifs(get, set, get().objectives.filter((o) => !atteints.includes(o) && echoue(o)), true);
}

/** Couture UNIQUE des Conditions d'état authorées (#717, #5213) : les abattus du combat (`consignerLesAbattus`), ce qu'un défunt laisse, ses Ambitions encore à la pile
 *  (`transmettreDesDefunts`), ce que son successeur en reprend (`proposerLesReprises`), les réponses échues des intrigues (`denouerLesReponsesEchues`), le `when` d'un objectif, les Traits des Ambitions en
 *  cours (`tenirLesTraitsDesAmbitions`), les contrats ouverts au groupe
 *  (`annoncerLesContrats`) puis la CLÔTURE du chapitre se relisent à la fin de CHAQUE verbe de premier niveau
 *  (`partie.ts`, `appeler`), jamais par un branchement chez un écrivain de fait (un `when` peut porter sur l'horloge, la
 *  bourse, le groupe autant que sur un drapeau). L'invité n'a pas l'autorité du jeu. Hors les abattus, rien ne se relit tant qu'une affaire
 *  du tour attend (`TourDeCampagne.rencontres`) : sa partie dérivée (`partieDeLAffaire`) n'a pas les autres compagnies.
 *  MyEdO/game#7018 ; MyEdO/game#7432 ; MyEdO/game#7467 */
export function relireLesConditionsDEtat(get: Get, set: SetFn): void {
  if (get().net.mode === 'invite') return;
  consignerLesAbattus(get, set);
  if (get().tourDeCampagne?.rencontres.length) return;
  transmettreDesDefunts(get, set);
  proposerLesReprises(get, set);
  denouerLesReponsesEchues(get, set);
  solderLesObjectifsAtteints(get, set);
  tenirLesTraitsDesAmbitions(get, set);
  annoncerLesContrats(get, set);
  armChapterRecapIfDue(get, set);
  const relus = ({ combatsRapportes }: Pick<Jeu, 'combatsRapportes'>) => combatsRapportes.length > 0;
  if (relus(get())) set({ combatsRapportes: [] });
  if (get().compagnies.some((c) => c.memoire && relus(c.memoire))) {
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.memoire ? { ...c, memoire: { ...c.memoire, combatsRapportes: [] } } : c)) }));
  }
}
