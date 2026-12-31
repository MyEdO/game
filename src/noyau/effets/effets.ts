import type { PlayerText } from '../../i18n/playerText';
import { cleDeLaCible } from '../../engine/cibleDesignee';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { memeCleDObjectif, relireLaTenue } from '../etat';
import type { Jeu, Objective, PorteurDObjectif } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { emporterHorsDuBord } from '../stationABord';
import type { Get, Set as SetFn } from '../flowTypes';
import { armChapterRecapIfDue } from '../chapitreRecap';
import { ambitionsDuPorteur, sorteDe, recruterLeHeros, refusDeRecruter } from '../partyFlow';
import { consignerLeSolde, franchirLesEtapes, terminerLaSeance, proposerLesReprises, transmettreDesDefunts } from '../paieDesAmbitions';
import { engagementDeLaPersonne, engagementDeLExpert, engagementDuPersonnage, refusDeLaFiche } from '../creation/engagement';
import { avecLeDepart } from '../generateur';
import { etablissementEcrit, majLieu } from '../worldMapEdit';
import { tableTotale } from '../../lib/tableTotale';
import { tablesPosees } from '../tablesPosees';
import type { CascadeStepMeta } from '../pendings/etape';
import type { Suite } from '../pendings/cloture';
import type { ScheduledEffect } from '../pendings/echeances';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { ouvrirDialogue } from '../dialogue';
import { haisDeLInterlocuteur, refusDInteragir } from '../accueil';
import type { Combatant } from '../../engine/types';
import { DE_CENT } from '../../engine/dice';
import { applyOps } from '../../engine/ops';
import { estOpDAttaquesSubies, type OpDesAmbitions } from '../../engine/famillesDOps';
import { entreeDeFait, faitDAcquis, faitDeChargement, faitDeJauge, faitDEquipage, faitDePossession, sourceDuLot } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { corruptionTarget } from '../corruptionFlow';
import { retenirLeSort } from '../../engine/grimoire';
import { refusDesSortsChoisis, sortsImprimes } from '../../engine/sortsDuPnj';
import { dialoguesDeLaScene, setDoorOpen, setDoorRevealed, setDoorTentee } from '../monde/scene';
import { possesses } from '../../engine/skills';
import { ECHEC_SANS_JET } from '../../engine/tests';
import { issueDeTest } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { restoreFortune } from '../../engine/fortune';
import { acquisitionPsychoActive } from '../../engine/psychology';
import { testerLeTrauma } from '../cibleAcquise';
import type { IdDeCompagnie } from '../designations';
import { ambitionsDeLaPartie, documentDuNarratif, indiceDuNarratif, objetDuNarratif, presetDuNarratif } from '../monde/resolveursDuNarratif';
import { revealClue, discreditClue } from '../monde/clues';
import { jaugeDuMoral, scoreDuMoral } from '../../engine/crewMorale';
import { jaugesNeuves } from '../../engine/jauges';
import { varierLaJaugeDuNavire, clampSaboteurDR, effectifNominal } from '../shipCrew';
import { harvestSizeOf, harvestYield, testsDeConservation, testsDeRecolte } from '../../engine/harvest';
import { harvestProfileFor } from '../recolteDeLaCreature';
import { applySummon, attendLeGroupe } from '../summonFlow';
import { avecLesDus } from '../maladiesALaPorte';
import { applyContraction } from '../../engine/disease';
import { HEAL_SKILL } from '../../engine/healing';
import { refusDeSoins } from '../medicFlow';
import { pratiqueLActe } from '../acteDeSoin';
import { refusDuLancer } from '../combat/incantation';
import { openPortAt } from '../voyageEnMer/journee';
import { setVesselHull } from '../voyageEnMer/coque';
import { placeById, ecrireLaCarte } from '../worldMap';
import { prendreLaMer } from '../navireDeCampagne';
import { LIEU_NEUF, refDeLieuDe } from '../../data/schemas/grammaire/lieu';
import { batir, developper, refusDeBatir, refusDeDevelopper } from '../developpement';
import { mettreEnAttente } from '../opsDIntermede';
import { leverAuLieu } from '../etatsDesLieux';
import { CHASSE, choixDeChasse, herbesARecolter, sitesAUneJournee } from '../recolte';
import { activityById, refusCandidatActivite } from '../../engine/activities';
import { AVAILABILITIES, DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { exposesALaPsychologie, openScriptedPsych } from '../encounterPsychFlow';
import { ouvrirLesJeux, refusDOuvrirLaTaverne, tavernNpcOffers } from '../tavernFlow';
import { ouvrirLeRepos, placesOfKind, refusDuReposClos, sceneLieu } from '../restFlow';
import { offrirDesRecrues, refusDOffrirDesRecrues } from '../piloteDesCompagnies';
import { ouvrirLeTravailPaye, refusDeConfier } from '../interlude/activiteConfiee';
import { refusDeLInterlude } from '../interlude/ouverture';
import { fautesDeLActiviteConfiee } from '../verdictsDInterlude/ouverture';
import { refusDeQuitterLaScene } from '../entreeEnScene';
import { refusDOuvrirLaCarte } from '../travelFlow';
import { refusDAmorcerLaBataille } from '../massBattleFlow';
import { refusDuMarchand } from '../merchantFlow';
import { refusDeLaDesignation } from '../campagne';
import { MINUTES_PER_DAY, ancreDePhase, dayIndex, minutesUntilNext, scheduleAt } from '../../engine/clock';
import { TIME_COST } from '../../engine/timeCost';
import { embarquerDesVivres, rationsDuVivre, retirerDuVivre } from '../../engine/provisions';
import { bourseOf } from '../../engine/bourse';
import { toBrass, fromBrass } from '../../engine/money';
import {
  totalDesBourses,
  membresDeLaCotisation,
  cotisationDeLaCompagnie,
  cotisationQuiPaieLeHeros,
  creditBourse,
  faitsDuMouvement,
  partagerLeGain,
  payerUnHerosDeLaCompagnie,
  bourseDeLaCotisation,
} from '../bourseFlow';
import { placerLeCouple } from '../monde/spawn';
import { refuserGeste } from '../refusVisible';
import { flowFromEffects } from '../monde/flow';
import type { FlowTest, ConditionCtx, ArretDeFlow, ResteDuFlow } from '../../engine/flowCore';
import { evalCondition, executerFlow, repartitionHorsDuLancer, EMPTY_FLOW, optionDOffice, testFlow } from '../../engine/flowCore';
import { hebergerLePnjGarde, removeEntity } from '../combatPlacement';
import { engendrer, refusDEngendrer } from '../engendrer';
import { denouerLesReponsesEchues, intriguer, refusDIntriguer } from '../intrigueFlow';
import { ouvrirLIntrigue } from '../../engine/intrigues';
import { estEntiteDeNavire } from '../planDeNavire';
import { porterLeNavire } from '../shipManeuver';
import { bus, EVT } from '../bus';
import { libererLesPnjsHeberges } from '../cascade';
import { exposureWaveBand } from '../nightBands';
import { idDansLaSequence, openChoice, openSequence, stepDetail } from '../rollSeam';
import { refusDeLaPoursuite, startGroundPursuit } from '../pursuitFlow';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { combatStakeRef, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { premierOffert, sorteSemee } from '../../data/schemas/catalogue/semences';
import { designeGaranti } from '../ligneDeJet';
import { campOf } from '../../engine/relations';
import { touchActors } from '../combatOrParty';
import { batailleEnCours } from '../objectifDeBataille';
import { actorIn, apresLeReport, ecrireActeur, meneurDuMonde, rencontreEngagee } from '../monde/combatants';
import { appliquerAuNavire, faitsDesVivres, navireVise, ouvrirLeTestDEquipage } from '../navireOps';
import { espacesDEquipageOccupes } from '../carriers';
import { garanti } from '../../lib/garanti';
import { chasseEncore } from '../mandats';
import { humanizeRefus } from '../codex/refus';
import { naissanceAuTerme } from '../enfants';
import { ajouterLaPossession } from '../possessionsFlow';
import { possessionNeuve } from '../../engine/possessionGrants';
import { possessionLabel } from '../../engine/possession';
import type { Possession, PossessionInput, PossessionLocation } from '../../engine/possession';
import { journaliser } from '../combatLog';
import { bandesDesJoueurs, drapeauxDeLaBande } from '../sieges';
import { t } from '../../i18n';
import { ouiOuNon } from '../noeudDeChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import { poserLeGroupe } from '../marcheDuGroupe';
import { deplacerLEntite, montrerLEntite } from '../monde/decorVise';
import { nomDe } from '../../engine/nom';
import { nouvellesDuMonde } from '../nouvelles';
import { compagnieParId, membreParId, membresDeLaCompagnieDuGroupe, porteurDuFlow, positionDuGroupe } from '../compagnies';
import { avecLaMinuterie, bandeDeLaMinuterie, porteurDeLaBande } from '../bandesDeJoueurs';
import { entreeDeConsequencePerdue, entreeDeNarration, entreeDeRefus, entreeDeGeste, entreeDePiste, entreeDuJetCache } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/journal';
import type { SignalDeSuite } from './marche';
import { gearFromEffects, donnerLObjet } from './butin';
import { confierLaSuite, jouerLesClotures, comptePorteursDeSuite } from './suites';
import { jouerFlowEntier, MAIN_RENDUE } from './marche';
import { eteindreLeFoyer } from './echeances';
import { direLeSoinPerdu, soinRompu } from './soins';
import { lierLaSuite, tirageDuDon, pousserUnDeDuMonde, ouvrirChute, ouvrirLesEcheances, jouerDesOps } from './ops';
import type { EffectEnv } from './environnement';
import { priantDeLaPetitePriere, soigneurDuSoinPayant } from './soinPayant';
import { seuilDeLaPetitePriere, ouvrirLeDeDeLEffet, messageOpHorsDeSaCible, jouerLaFeuille, jouerSurLesCibles, infligerLaPrivation } from './feuille';
import { ouvrirEtConfier, voiesDuTestDeFlux, jouerLeTestSecret } from './testDuFlux';
import { ccDuPorteurDuFlow, demanderLesVolontaires, dispenseDuFlow } from './flux';
import { makeEffectEnv, ecrireLeDrapeau, choisirHeros } from './environnement';
import {
  metaDeBranche,
  ouvrirLeTestDeLInterlocuteur,
  ouvrirLeTestDeChacun,
  ouvrirLeTestOppose,
  testeursAdmis,
  ouvrirLeTestDuFlow,
  ouvrirLeChoixDuFlow,
  premierPriant,
} from './branches';
import type { EffectHandler, EffectRefIssue } from './contratDesEffets';
import type { EffectHandlerMap } from './semis';
import { changerDeBloc } from '../combat/alliances';
import {
  sansRefus,
  refusSansHeros,
  refusSansCible,
  refusDesOps,
  refusDeLaChute,
  refusDeDifferer,
  refusDEngagerLaRencontre,
  ECRANS_D_ETABLISSEMENT,
  lieuDuPort,
  refusDuMissileHorsCombat,
} from './refus';
import {
  refusDuPoseur,
  poseurDeLObjectif,
  montantAuSoldeDeLObjectif,
  poserLObjectif,
  porteurDeLaSorte,
  quitterLesEtapes,
  poserLesEtapes,
  revelerLesObjectifs,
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
import {
  personneSemee,
  auxConditionsDe,
  A_GAGES,
  engagerLExpert,
  creatureSemee,
  apprentiDuSort,
  gardeSemee,
  ciblesDuSouffle,
  porteLaMaladie,
  sequelleSemee,
  chasseSemee,
  lancerDeLEffet,
  enjeuDuTestEtendu,
} from './semis';
import { porteurDeLEnv, cibleJouable, messageCibleHorsScene } from './equipage';
import { effectTargets, estCibleDeScene } from './cibles';
import { resoudreLesOpsDuMonde } from './opsDuMonde';
import { changerLeCoffre, direLeCoffre, refusDePuiserAuCoffre } from '../coffre';
import { infligerLeTrauma } from './chute';
import { openWaterExposure } from './exposition';
import { ouvrirLaRecolte, openMedicalAidEffect } from './appliquer';
import { candidatsDuTestEtendu, ouvrirLeTestEtenduDuGroupe, enfonceursDeLaPorte } from './testEtendu';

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

/** Joue `flow` sous le héros `referent`, pour toute sa compagnie, dans la séquence en cours ; le refus d'ouvrir s'écrit à
 *  l'étape. Sans `referent`, rien ne se joue. EDOC 050 l.9, EDOC 052 l.39 ; ADE II 29 l.206-207 */
export function jouerLeFlowDeLaCompagnie(get: Get, set: SetFn, referent: Combatant | undefined, flow: Flow, label: string): { applique: Applique } {
  if (!referent) return { applique: [] };
  const refus = refusDOuvrirLeFlow(get(), flow, referent.id);
  if (!refus) jouerFlowEntier(runFlow(get, set, flow, label, { heroId: referent.id, pourSaCompagnie: true }));
  return { applique: refus ? [entreeDeRefus(refus)] : [] };
}

/** La compagnie où entre qui l'Effet `e` engage : la sienne, sinon celle du porteur `porteurId` du Flow ; `undefined` : celle du groupe. */
const compagnieDeLEngage = (s: Jeu, e: Extract<Effect, { type: 'engagerAGages' }>, porteurId: string | undefined): IdDeCompagnie | undefined =>
  e.compagnie?.id ?? porteurDuFlow(s, porteurId)?.compagnie;

/** La compagnie du porteur `porteurId` du Flow, sinon celle du groupe. */
const compagnieDuPorteur = (s: Jeu, porteurId: string | undefined): IdDeCompagnie => porteurDuFlow(s, porteurId)?.compagnie ?? s.compagnieDuGroupe;

/**
 * REGISTRE des effets — source unique des fabriques, de leur application et de la validation des références.
 */
export const EFFECT_HANDLERS: EffectHandlerMap = {
  // ── Narration ──────────────────────────────────────────────────────────
  journal: {
    group: 'Narration', label: libelleEffet('journal'), icon: 'journal/detail',
    make: () => ({ type: 'journal', desc: undefined, descRef: undefined, adapteDe: undefined }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      const s = env.get(), qui = env.porteurId === undefined ? undefined : membreParId(s, env.porteurId);
      if (e.nouvelles && qui && s.tourDeCampagne) {
        const faits = nouvellesDuMonde(s, e.nouvelles, 1 + (e.uneParDR ? Math.max(0, env.issue?.sl ?? 0) : 0), true);
        s.ecrireAuJournal({ sorte: 'nouvelles', acteur: { id: qui.id, nom: nomDe(qui) }, faits }, qui.id);
      } else if (e.desc) s.ecrireAuJournal({ ...entreeDeNarration(dataLabel(e.desc)), ...(env.activite && qui ? { acteur: { id: qui.id, nom: nomDe(qui) } } : {}) }, env.porteurId);
    },
  },
  document: {
    group: 'Narration', label: libelleEffet('document'), icon: 'fichier/document',
    make: () => ({ type: 'document', documentId: '' }),
    refusDOuverture: (e, s) => (documentDuNarratif(s.campaignNarratif)(e.documentId) ? null : { motif: 'documentInconnu', id: e.documentId }),
    // EDO 16 l.15-21 : chaque document remis se lit avant la suite, refermé par sa sortie (`fenetreFermer('document')`) qui la rejoue.
    apply: (e, env) => {
      const doc = documentDuNarratif(env.get().campaignNarratif)(e.documentId);
      if (!doc) { console.warn(`document : document inconnu « ${e.documentId} ».`); return; }
      env.get().remettreLeDocument({ genre: 'auteur', title: doc.titre, text: doc.prose, documentId: doc.id, ...(doc.source ? { source: structuredClone(doc.source) } : {}) }); // #2097
    },
  },
  revealClue: {
    group: 'Narration', label: libelleEffet('revealClue'), icon: 'interface/rechercher',
    make: () => ({ type: 'revealClue', indiceId: '' }),
    refusDOuverture: (e, s) => {
      const ind = indiceDuNarratif(s.campaignNarratif)(e.indiceId);
      return ind && revealClue(s.clues, ind, s.gameTime, e.stade) === s.clues ? { motif: 'indiceSansNouveau', qui: dataLabel(ind.titre) } : null;
    },
    apply: (e, env) => {
      const ind = indiceDuNarratif(env.get().campaignNarratif)(e.indiceId);
      if (!ind) { console.warn(`revealClue : indice inconnu « ${e.indiceId} ».`); return; }
      const before = env.get().clues[e.indiceId];
      const clues = revealClue(env.get().clues, ind, env.get().gameTime, e.stade);
      if (clues === env.get().clues) return;
      env.set({ clues });
      env.get().ecrireAuJournal(entreeDePiste({ genre: 'indice', issue: before?.statut === 'refute' ? 'reactive' : before ? 'precise' : 'revele', indice: { id: e.indiceId, nom: dataLabel(ind.titre) } }), env.porteurId);
    },
  },
  discreditClue: {
    group: 'Narration', label: libelleEffet('discreditClue'), icon: 'interface/interdit',
    make: () => ({ type: 'discreditClue', indiceId: '' }),
    refusDOuverture: (e, s) => {
      const ind = indiceDuNarratif(s.campaignNarratif)(e.indiceId);
      return ind && discreditClue(s.clues, ind, s.gameTime) === s.clues ? { motif: 'indiceSansNouveau', qui: dataLabel(ind.titre) } : null;
    },
    apply: (e, env) => {
      const ind = indiceDuNarratif(env.get().campaignNarratif)(e.indiceId);
      if (!ind) { console.warn(`discreditClue : indice inconnu « ${e.indiceId} ».`); return; }
      const clues = discreditClue(env.get().clues, ind, env.get().gameTime);
      if (clues === env.get().clues) return;
      env.set({ clues });
      env.get().ecrireAuJournal(entreeDePiste({ genre: 'indice', issue: 'ecarte', indice: { id: e.indiceId, nom: dataLabel(ind.titre) } }), env.porteurId);
    },
  },
  startDialogue: {
    group: 'Narration', label: libelleEffet('startDialogue'), icon: 'journal/dialogue',
    make: () => ({ type: 'startDialogue', dialogue: { id: '' } }),
    moment: 'horsDuCombat',
    refusDOuverture: (e, s) => (s.battle ? { motif: 'enCombat', effet: e.type } : e.speakerId ? refusDInteragir(s, e.speakerId.id) : null),
    apply: (e, env) => {
      const { scene, battle } = env.get();
      if (battle) return;
      const dlg = scene && dialoguesDeLaScene(scene).get(e.dialogue.id);
      if (dlg) env.set({ dialogue: ouvrirDialogue(env.get(), dlg, e.speakerId?.id) });
    },
    ouvreDialogue: (e) => e.dialogue.id,
  },
  endDialogue: {
    group: 'Narration', label: libelleEffet('endDialogue'), icon: 'interface/fermer',
    make: () => ({ type: 'endDialogue' }),
    refusDOuverture: (_e, s) => (s.dialogue ? null : { motif: 'aucunDialogue' }),
    apply: (_e, env) => {
      if (env.get().dialogue) env.get().avancerLeTemps(TIME_COST.dialogue); // clôture d'une conversation ≈ dialogue min
      env.set({ dialogue: null });
    },
  },
  setFlag: {
    group: 'Narration', label: libelleEffet('setFlag'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'setFlag', flag: '', value: true }),
    refusDOuverture: sansRefus,
    apply: (e, env) => ecrireLeDrapeau(env.get, env.set, env.porteurId, e.target ? `${e.flag}:${cleDeLaCible(e.target.designee)}` : e.flag, e.value ?? true),
  },
  // États de campagne (#2539, registre `narratif.etats`) : forme et valeur contrôlées au chargement.
  poserEtat: {
    group: 'Narration', label: libelleEffet('poserEtat'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'poserEtat', etat: '', value: '' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => env.set((s: Jeu) => ({ etats: { ...s.etats, [e.etat]: e.value } })),
  },
  designerHeros: {
    group: 'Narration', label: libelleEffet('designerHeros'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'designerHeros', etat: '' }),
    // EDO 16 l.17 : décision de GROUPE (`pendingDesignationHeros`, modale `designationHeros`) refermée
    // par son choix (`designationHeros.heros`) ou, sans héros vivant, par sa sortie, qui rejouent la suite.
    refusDOuverture: (_e, s) => refusDeLaDesignation(s),
    apply: (e, env) => { env.get().ouvrirLaDesignation({ etat: e.etat, ...(e.invite ? { invite: e.invite } : {}) }); },
  },
  setObjective: {
    group: 'Narration', label: libelleEffet('setObjective'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'setObjective', id: '', titre: '', desc: '' }),
    refusDOuverture: (e, s, porteurId) => refusDuPoseur(s, e.poseur, porteurId),
    apply: (e, env) => {
      // Le patron de `document` : la même résolution que le refus, rien de posé sans elle. MyEdO/game#7115
      const poseur = e.poseur && poseurDeLObjectif(env.get(), e.poseur, env.porteurId);
      if (e.poseur && poseur === undefined) { console.warn(`setObjective : aucun poseur de la faction « ${e.poseur.faction.id} » au lieu du porteur.`); return; }
      const texte = garanti(e.desc, e.id, 'texte de l’objectif matérialisé');
      // Re-poser la même clé remplace l'objectif et le remonte en fin de pile. #238 ; MyEdO/game#7017
      const hasSched = e.afterMinutes != null || e.afterDays != null || e.atDate != null || e.atHour != null || e.atMinute != null;
      const { gameTime, catalogue } = env.get();
      const deadline = hasSched ? scheduleAt(gameTime, e, catalogue) : undefined;
      const porteur = e.secret && env.porteurId !== undefined ? { heros: env.porteurId } : porteurDuFlow(env.get(), env.porteurId);
      const montantAuSolde = montantAuSoldeDeLObjectif(env.get(), e, env.porteurId);
      const paie = {
        ...(poseur ? { poseur } : {}),
        ...(montantAuSolde === undefined ? {} : { montantAuSolde }),
      };
      const tenue = e.pendantJours === undefined ? {} : { tenue: { minutes: e.pendantJours * MINUTES_PER_DAY } };
      poserLObjectif(env.get, env.set, { id: e.id, titre: e.titre, texte, deadline, ...(e.when ? { when: e.when } : {}), ...(porteur ? { porteur } : {}), ...paie, ...(e.auSolde ? { auSolde: e.auSolde } : {}), ...tenue, ...(e.intrigue ? { intrigue: ouvrirLIntrigue(e.intrigue) } : {}), ...(e.mandat ? { mandat: e.mandat } : {}), ...(e.secret ? { secret: true } : {}), ...(e.vers ? { vers: e.vers } : {}), ...(e.enRetrait ? { enRetrait: true } : {}) });
    },
  },
  poserAmbition: {
    group: 'Narration', label: libelleEffet('poserAmbition'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'poserAmbition', ambitionId: '' }),
    // Une Ambition de groupe va au porteur du Flow, la partie sans héros. LDB 06 l.498 ; MyEdO/game#7020
    refusDOuverture: (e, s, porteurId) => {
      const ambition = ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).get(e.ambitionId);
      return ambition && sorteDe(ambition, s).portee === 'groupe' ? null : refusSansHeros(s, porteurId, e.heroId);
    },
    apply: (e, env) => {
      const ambition = garanti(ambitionsDeLaPartie(env.get().campaignNarratif, env.get().catalogue).get(e.ambitionId), e.ambitionId, 'Ambition de la partie');
      const designe = e.heroId ?? env.porteurId;
      const personnelle = sorteDe(ambition, env.get()).portee === 'heros';
      const heros = personnelle ? env.hero(designe) : undefined;
      if (personnelle && !heros) return;
      const porteur = porteurDeLaSorte(env.get(), sorteDe(ambition, env.get()), heros?.id ?? designe);
      if (e.ambitionQuittee) quitterLesEtapes(env.set, garanti(ambitionsDeLaPartie(env.get().campaignNarratif, env.get().catalogue).get(e.ambitionQuittee), e.ambitionQuittee, 'Ambition de la partie').etapes, porteur);
      poserLesEtapes(env.get, env.set, ambition, porteur);
    },
  },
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
  revelerLesObjectifs: {
    group: 'Narration', label: libelleEffet('revelerLesObjectifs'), icon: 'interface/oeil',
    make: () => ({ type: 'revelerLesObjectifs' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => revelerLesObjectifs(env.get, env.set, (o) => e.id === undefined || o.id === e.id),
  },
  setLight: {
    group: 'Narration', label: libelleEffet('setLight'), icon: 'scene/lumiere',
    make: () => ({ type: 'setLight', niveau: 0.3 }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.set({ lightLevel: Math.max(0, Math.min(1, e.niveau)) }); }, // mise en scène (Lot L) : niveau borné [0,1]
  },
  setDoor: {
    group: 'Narration', label: libelleEffet('setDoor'), icon: 'outil-de-carte/porte',
    make: () => ({ type: 'setDoor', x: 0, y: 0, side: 'N', open: true }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      env.set((s: Jeu) => {
        if (!s.scene) return {};
        const z = e.z ?? 0;
        const tentee = e.attempted === undefined ? s.scene : setDoorTentee(s.scene, e.x, e.y, e.side, z, e.attempted);
        const revelee = e.revealed === undefined ? tentee : setDoorRevealed(tentee, e.x, e.y, e.side, z, e.revealed);
        return { scene: e.open === undefined ? revelee : setDoorOpen(revelee, e.x, e.y, e.side, z, e.open) };
      });
    },
  },
  moveEntity: {
    group: 'Narration', label: libelleEffet('moveEntity'), icon: 'voyage/a-pied',
    make: () => ({ type: 'moveEntity', id: { id: '' } }),
    refusDOuverture: (e, s) => (s.scene?.entities.some((x) => x.id === e.id.id) ? null : { motif: 'entiteAbsente', id: e.id.id }),
    apply: (e, env) => {
      const sc = env.get().scene;
      if (!sc) return;
      const ent = sc.entities.find((x) => x.id === e.id.id);
      if (!ent) return; // entité introuvable → no-op
      // Un navire posé emporte ce qui est à son bord (`porterLeNavire`) ; ce qu'une autre entité porte la suit, et ce
      // qui ne tient plus sur elle (une autre couche) retombe au sol.
      if (e.to && estEntiteDeNavire(ent, env.get().catalogue)) porterLeNavire(env.get, env.set, ent.id, { pos: { x: e.to.x, y: e.to.y }, facing: ent.facing });
      else if (e.to) {
        env.set({ scene: montrerLEntite(deplacerLEntite(sc, e.id.id, e.to, env.get().catalogue), e.id.id) });
      }
      if (e.remove) removeEntity(env.get, env.set, e.id.id); // APRÈS le repositionnement (fuite-puis-disparition)
    },
  },
  engagerAGages: {
    group: 'Récompenses', label: libelleEffet('engagerAGages'), icon: 'interface/ajouter',
    make: (cat) => ({ type: 'engagerAGages', personne: personneSemee(cat) }),
    tientLeFlow: true,
    refusDOuverture: (e, s, porteurId) => {
      const cat = catalogueDu(s);
      const { personne } = e, compagnie = compagnieDeLEngage(s, e, porteurId);
      if (personne !== 'expert' && 'entite' in personne) {
        const ent = s.scene?.entities.find((x) => x.id === personne.entite.id);
        const engagement = ent && engagementDuPersonnage(ent, cat);
        return engagement ? refusDeRecruter(s, engagement, compagnie, auxConditionsDe(personne)) : { motif: 'entiteAbsente', id: personne.entite.id };
      }
      if (personne !== 'expert') return refusDeRecruter(s, engagementDeLaPersonne(personne, cat), compagnie, auxConditionsDe(personne));
      const preneur = porteurId === undefined ? undefined : membreParId(s, porteurId);
      if (!preneur) return { motif: 'aucuneCible' };
      return preneur.expertConnu ? refusDeRecruter(s, engagementDeLExpert(preneur.expertConnu, cat), compagnie, A_GAGES) : { motif: 'sansExpert', qui: nomDe(preneur) };
    },
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.engagerAGages.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const { catalogue } = env.get(), compagnie = compagnieDeLEngage(env.get(), e, env.porteurId);
      if (e.personne === 'expert') return engagerLExpert(env.get, env.set, garanti(env.porteurId, e.type, 'preneur'), compagnie);
      const { personne } = e;
      if ('entite' in personne) {
        const { id } = personne.entite;
        const engagement = engagementDuPersonnage(garanti(env.get().scene?.entities.find((x) => x.id === id), id, e.type), catalogue, personne.nom);
        const connus = new Set(env.get().party.map((h) => h.id));
        if (!engagement || !recruterLeHeros(env.get, env.set, engagement, compagnie, auxConditionsDe(personne))) return;
        removeEntity(env.get, env.set, id);
        // La personne engagée finit sa conversation sous l'identité du héros qu'elle est devenue.
        const [heros] = env.get().party.filter((h) => !connus.has(h.id));
        const { dialogue } = env.get();
        if (heros && dialogue?.speakerId === id) env.set({ dialogue: { ...dialogue, speakerId: heros.id } });
        return;
      }
      if (!recruterLeHeros(env.get, env.set, engagementDeLaPersonne(personne, catalogue), compagnie, auxConditionsDe(personne)) || !e.lieu) return;
      const { lieu, etablissement } = refDeLieuDe(e.lieu);
      ecrireLaCarte(env.get, env.set, (carte) => {
        const place = placeById(carte, lieu);
        const quitte = place?.services?.find((sv) => sv.id === etablissement);
        return place && quitte ? majLieu(carte, lieu, etablissementEcrit(place, avecLeDepart(quitte, personne, catalogue))) : carte;
      });
    },
    refs: (e, { catalogue = catalogueDuProcessus() }) => {
      if (e.personne === 'expert' || 'entite' in e.personne) return [];
      const refus = refusDeLaFiche(engagementDeLaPersonne(e.personne, catalogue).fiche, catalogue);
      return refus ? [{ level: 'error', message: `Engager à gages « ${e.personne.profil.id} » : ${humanizeRefus(refus, catalogue)}` }] : [];
    },
  },
  engendrer: {
    group: 'Narration', label: libelleEffet('engendrer'), icon: 'navigation/des',
    make: (cat) => {
      const id = premierOffert(collectionDuCatalogue('generateurs', cat), 'Générateur semé par un effet neuf');
      return { type: 'engendrer', generateur: { id }, ...(entreeDe('generateurs', id, cat)?.sortie.genre === 'pnj' ? { entityId: { id: '' } } : {}) };
    },
    refusDOuverture: (e, s) => refusDEngendrer(s, e),
    apply: (e, env) => {
      const refus = refusDEngendrer(env.get(), e);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      engendrer(env.get, env.set, e, env.porteurId);
    },
  },
  intriguer: {
    group: 'Narration', label: libelleEffet('intriguer'), icon: 'journal/dialogue',
    make: (cat) => ({ type: 'intriguer', acte: { id: premierOffert(collectionDuCatalogue('methodesDIntrigue', cat).flatMap((m) => m.actes), 'Acte d’intrigue semé par un effet neuf') } }),
    refusDOuverture: (e, s, porteurId) => refusDIntriguer(s, e, porteurId),
    apply: (e, env) => intriguer(env.get, env.set, e, env.porteurId),
  },
  playSfx: {
    group: 'Narration', label: libelleEffet('playSfx'), icon: 'son/volume',
    make: () => ({ type: 'playSfx', id: '' }),
    refusDOuverture: sansRefus,
    // Le son est un ÉVÉNEMENT (`EVT.SFX`) que l'hôte joue (`state/audioWiring`). Coop : `applyEffects`
    // tourne côté HÔTE, le son ponctuel scripté ne sonne donc que chez lui.
    apply: (e) => { bus.emit(EVT.SFX, { id: e.id }); },
  },

  // ── Récompenses ────────────────────────────────────────────────────────
  giveTrapping: {
    group: 'Récompenses', label: libelleEffet('giveTrapping'), icon: 'objet/divers',
    make: () => ({ type: 'giveTrapping', custom: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => donnerLObjet(e, env, e.heroId),
  },
  givePossession: {
    group: 'Récompenses', label: libelleEffet('givePossession'), icon: 'objet/divers',
    make: (cat) => ({ type: 'givePossession', nature: 'bete', possession: { id: creatureSemee(cat), type: 'creature' } }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId) ?? (e.auLieu && positionDuGroupe(s) === null ? { motif: 'horsDesLieux' } : null),
    apply: (e, env) => {
      const owner = env.hero(e.heroId ?? env.porteurId);
      if (!owner) return;
      const tirage = tirageDuDon(e);
      if (tirage) {
        return pousserUnDeDuMonde(env.get, env.set, 'possessionDe', tirage, env.porteurId ?? owner.id, {
          possessionATirer: flowFromEffects([e]), flowPorteur: porteurDeLEnv(env) ?? { heroId: owner.id },
          ...(env.label !== undefined ? { flowLabel: env.label } : {}),
        });
      }
      // La possession au choix se résout à la composition de l'Activité (`flowDeLActivite`).
      const r = garanti(e.possession, 'givePossession', 'possession résolue avant la pose (`flowDeLActivite`)');
      // Le `type` de la référence choisit la variante : un véhicule ou un navire, ou le vivant (`LivingRef`) de sa nature.
      const ici = positionDuGroupe(env.get());
      const location: PossessionLocation = e.auLieu && ici ? { kind: 'au-lieu', ref: { lieu: ici.lieu } } : { kind: 'avec-son-proprietaire' };
      const commun = { ownerId: owner.id, location, items: [] };
      const nature = e.nature === 'serviteur' ? 'serviteur' : 'bete';
      const input = ((): PossessionInput => {
        if ('custom' in r) return { nature, ref: r, ...commun };
        switch (r.type) {
          case 'vehicle': return possessionNeuve(r, commun, env.get().gameTime, env.get().catalogue);
          case 'creature':
            return { nature, ref: { id: r.id }, ...(e.jeune && nature === 'bete' ? { jeune: true as const } : {}), ...commun };
        }
      })();
      const uid = ajouterLaPossession(env.get, env.set, input);
      const nom = possessionLabel({ ...input, uid } as Possession, env.get().catalogue);
      env.get().ecrireAuJournal(entreeDeFait(owner, faitDePossession(owner, { possession: { id: uid, nom } }, 1)), env.porteurId);
    },
    // La bête ou le serviteur donné est une RÉFÉRENCE : sa fiche (monture de combat, `spawnEnemy`) s'y lit (#1882).
    refs: (e, ctx) => (e.parmi ?? [e.possession]).flatMap((r): ReturnType<NonNullable<EffectHandler['refs']>> => {
      if (!r || 'custom' in r) return [];
      switch (r.type) {
        case 'creature':
          return entreeDe('creatures', r.id, catalogueDu(ctx)) ? [] : [{ level: 'error', message: `Possession → créature inexistante « ${r.id || '(aucune)'} »` }];
        case 'vehicle':
          return entreeDe('vehicles', r.id, catalogueDu(ctx)) ? [] : [{ level: 'error', message: `Possession → véhicule inexistant « ${r.id || '(aucun)'} »` }];
      }
    }),
  },
  learnSpell: {
    group: 'Récompenses', label: libelleEffet('learnSpell'), icon: 'magie/puissance',
    make: () => ({ type: 'learnSpell', spell: { id: '' }, heroId: '' }),
    refusDOuverture: (e, s, porteurId) => { const a = apprentiDuSort(s, porteurId, e); return a && 'refus' in a ? a.refus : null; },
    apply: (e, env) => {
      // LDB 46 l.14-20, #1702, #2312.
      const a = apprentiDuSort(env.get(), env.porteurId, e);
      if (!a) return;
      if ('refus' in a) return void env.get().ecrireAuJournal(entreeDeRefus(a.refus), env.porteurId);
      const { sp, who } = a;
      env.mutateHero(who.id, (h) => { const apprenti = { ...h }; retenirLeSort(apprenti, sp, undefined, env.get().catalogue); return apprenti; });
      env.get().ecrireAuJournal(entreeDeFait(who, faitDAcquis(who, { quoi: 'sort', sort: { id: sp.id } }, false)), env.porteurId);
    },
  },
  petitePriere: {
    group: 'Récompenses', label: libelleEffet('petitePriere'), icon: 'foi/priere',
    make: () => ({ type: 'petitePriere', reward: EMPTY_FLOW }),
    refusDOuverture: (e, s) => { const p = priantDeLaPetitePriere(s, e); return 'refus' in p ? p.refus : null; },
    apply: (e, env) => jouerLaPetitePriere(env, e),
  },
  sessionEnd: {
    group: 'Récompenses', label: libelleEffet('sessionEnd'), icon: 'journal/detail',
    make: () => ({ type: 'sessionEnd' }),
    refusDOuverture: sansRefus,
    // La fin de séance est celle du porteur du Flow (`porteurDuFlow`) : seule la partie en a une. MyEdO/game#7093
    apply: (_e, env) => { if (porteurDuFlow(env.get(), env.porteurId) === undefined) terminerLaSeance(env.get, env.set); },
  },
  openCharacterCreator: {
    group: 'Récompenses', label: libelleEffet('openCharacterCreator'), icon: 'interface/ajouter',
    make: () => ({ type: 'openCharacterCreator' }),
    refusDOuverture: sansRefus,
    apply: () => { bus.emit(EVT.HEROS_A_CREER); }, // l'hôte ouvre son assistant de création, nouveau héros
  },
  restoreFortune: {
    group: 'Récompenses', label: libelleEffet('restoreFortune'), icon: 'ressource/chance',
    make: () => ({ type: 'restoreFortune' }),
    refusDOuverture: sansRefus,
    apply: (_e, env) => {
      // LDB 17 l.41 ; CRB 076 l.73
      const { catalogue } = env.get();
      const source = { libelle: libelleEffet('restoreFortune') };
      const membres = membresDeLaCompagnieDuGroupe(env.get());
      const faits = membres.flatMap((h) => {
        const { fait } = restoreFortune(h, catalogue);
        return fait ? [entreeDeFait(h, fait, source)] : [];
      });
      env.set((s: Jeu) => ecrireActeur(s, membres.map((h) => h.id), (h) => restoreFortune(h, catalogue).heros));
      env.get().ecrireAuJournal(faits, env.porteurId);
    },
  },
  grantFavor: {
    group: 'Récompenses', label: libelleEffet('grantFavor'), icon: 'interface/balance',
    make: () => ({ type: 'grantFavor', niveau: 'mineure', owedTo: '', desc: '' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, 'heros', e.heroId)),
    apply: (e, env) => {
      // Faveur de départ de campagne ou octroi narratif (#509) — cible : héros désigné, sinon le
      // premier héros vivant (`env.targets` : même défaut que les autres Effets `heros`).
      const hero = env.targets('heros', e.heroId)[0];
      if (hero) env.get().accorderLaFaveur(hero.id, e.niveau, e.owedTo, garanti(e.desc, e.owedTo, 'texte de la Faveur matérialisé'), 'due');
    },
  },

  leverLaRuine: {
    group: 'Navigation', label: libelleEffet('leverLaRuine'), icon: 'scenario/siege',
    make: () => ({ type: 'leverLaRuine', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().ecrireAuJournal(leverAuLieu(env.get, env.set, 'ruinesAnnoncees', e.lieu.id), env.porteurId); },
  },

  leverLeBlocus: {
    group: 'Navigation', label: libelleEffet('leverLeBlocus'), icon: 'voyage/ancre',
    make: () => ({ type: 'leverLeBlocus', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().ecrireAuJournal(leverAuLieu(env.get, env.set, 'blocus', e.lieu.id), env.porteurId); },
  },

  changerLeCoffre: {
    group: 'Récompenses', label: libelleEffet('changerLeCoffre'), icon: 'ressource/bourse',
    make: (cat) => ({ type: 'changerLeCoffre', objet: { id: premierOffert(collectionDuCatalogue('trappings', cat), 'Objet semé par un effet neuf') }, count: 1 }),
    refusDOuverture: (e, s, porteurId) => (e.count < 0 ? refusDePuiserAuCoffre(s, compagnieDuPorteur(s, porteurId), e.objet.id, -e.count) : null),
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.changerLeCoffre.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const compagnie = compagnieDuPorteur(env.get(), env.porteurId);
      changerLeCoffre(env.set, compagnie, e.objet.id, e.count);
      direLeCoffre(env.get, compagnie, e.objet.id, e.count);
    },
  },

  franchirLaGarde: {
    group: 'Navigation', label: libelleEffet('franchirLaGarde'), icon: 'action/attaquer',
    make: (cat) => ({ type: 'franchirLaGarde', activite: { id: gardeSemee(cat) } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().franchirLaGarde(e.activite.id); },
  },

  // ── Afflictions ────────────────────────────────────────────────────────
  ops: {
    group: 'Afflictions', label: libelleEffet('ops'), icon: 'mecanique/modificateur',
    make: () => ({ type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: 5 }] }),
    refusDOuverture: (e, s, porteurId) => refusDesOps(s, e, porteurId),
    apply: (feuilleAuthoree, env) => {
      // EffectOp : applique les GameOps (vocabulaire mécanique des sorts) à la cible de SCÈNE
      // (`groupe`/`heros`, défaut `groupe`). `applyLeafOps` = SOURCE UNIQUE : contexte de FEUILLE
      // (untilTime/label bakés par un consommable — la branche d'un `test` suspendu garde sa durée)
      // + programmation des ops `delayed`.
      const horsCible = messageOpHorsDeSaCible(feuilleAuthoree);
      if (horsCible) throw new Error(horsCible);
      cibleJouable(feuilleAuthoree);
      // Refusée AVANT tout `set` (aucune op de la feuille, aucun dé posé) : la série s'ouvre hors bataille, une à la fois.
      if (feuilleAuthoree.ops.some(estOpDAttaquesSubies) && rencontreEngagee(env.get())) throw new Error(t('eff.attaquesSubiesSerieEngagee'));
      const e = resoudreLesOpsDuMonde(env, feuilleAuthoree);
      if (!e) return;
      jouerLaFeuille(env, e);
    },
    // Un contenu de scène fautif se refuse dans l'ÉDITEUR (`validateScene`), avec le MÊME message
    // que la levée du marcheur.
    refs: (e) => {
      const on = e.on ?? 'groupe';
      if (!estCibleDeScene(on)) return [{ level: 'error', message: messageCibleHorsScene(e, on) }];
      const horsCible = messageOpHorsDeSaCible(e);
      return horsCible ? [{ level: 'error', message: horsCible }] : [];
    },
  },
  zoneBlast: {
    group: 'Afflictions', label: libelleEffet('zoneBlast'), icon: 'magie/zone',
    make: () => ({ type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 2, ops: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 15 } } }] }),
    refusDOuverture: (e, s) => refusSansCible(ciblesDuSouffle(s, e)),
    apply: (e, env) => {
      const etat = env.get();
      const targets = ciblesDuSouffle(etat, e);
      if (!targets.length) return;
      // La géométrie se lit sur le pool ci-dessus ; les Effets s'appliquent à l'acteur en jeu par id (`actorIn`, #4860).
      jouerSurLesCibles(env, targets.map((c) => actorIn(env.get(), c.id) ?? c), { type: 'ops', ops: e.ops });
    },
    refs: (e, ctx) => {
      const out: EffectRefIssue[] = [];
      if (!ctx.within(e.center.x, e.center.y)) out.push({ level: 'warn', message: `Souffle de zone : centre (${e.center.x},${e.center.y}) hors de la carte` });
      if (!e.ops?.length) out.push({ level: 'error', message: `Souffle de zone : aucun effet mécanique` });
      if (e.radius < 0) out.push({ level: 'error', message: `Souffle de zone : rayon négatif` });
      return out;
    },
  },
  fall: {
    group: 'Afflictions', label: libelleEffet('fall'), icon: 'journal/chute',
    make: () => ({ type: 'fall', target: 'groupe', metres: 4 }),
    refusDOuverture: (e, s) => refusDeLaChute(s, e),
    apply: (e, env) => {
      // LDB 15 l.80-84 ; CRB 037 l.45. Le dé de chaque tombant passe par la PORTE (#1508, `ouvrirChute`).
      const targets = env.targets(e.target, e.heroId);
      const m = Math.max(0, e.metres);
      // `to` pose le groupe hors combat ou les combattants ciblés en combat.
      // Hors combat, l'atterrissage du groupe est une POSE : `poserLeGroupe` (déclencheurs, cap du groupe).
      // Un `to` où le groupe ne se pose pas (faute d'authoring, levée par `refs`) REFUSE l'Effet entier.
      const refus = refusDeLaChute(env.get(), e);
      if (refus) return void refuserGeste(env.get, env.set, refus);
      const sc = env.get().scene;
      const surLaFile = !!env.get().battle && !apresLeReport(env.get());
      if (e.to && surLaFile && sc) for (const c of targets) {
        const { battle, forgerUnId, catalogue } = env.get();
        journaliser(env.get, env.set, emporterHorsDuBord(battle!, c, { idNeuf: forgerUnId, catalogue }), 'etat', { actorId: c.id });
        placerLeCouple(battle, sc, c, e.to, catalogue);
      }
      if (e.to && !surLaFile) poserLeGroupe(env.get, env.set, e.to);
      if (targets.length) {
        env.set(touchActors(env.get()));
        if (m > 0) for (const c of targets) ouvrirChute(env.get, env.set, c, m);
      }
    },
    refs: (e, ctx) => {
      if (!e.to) return [];
      if (!ctx.within(e.to.x, e.to.y)) return [{ level: 'error', message: `Chute : atterrissage (${e.to.x},${e.to.y}) hors de la carte` }];
      const z = e.to.z ?? 0;
      return ctx.walkable(e.to.x, e.to.y, z) ? [] : [{ level: 'error', message: `Chute : atterrissage (${e.to.x},${e.to.y}, étage ${z}) sur une case non marchable` }];
    },
  },
  inflictDisease: {
    group: 'Afflictions', label: libelleEffet('inflictDisease'), icon: 'medical/infection',
    make: (cat) => ({ type: 'inflictDisease', disease: collectionDuCatalogue('maladies', cat)[0]?.id ?? '', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) => {
      const cible = choisirHeros(s, porteurId, e.heroId);
      if (!cible) return { motif: 'aucuneCible' };
      return porteLaMaladie(cible, e.disease) ? { motif: 'maladieDejaPortee', qui: nomDe(cible), maladie: { id: e.disease } } : null;
    },
    apply: (e, env) => {
      // LDB 20 l.10-14, l.123
      const cible = env.hero(e.heroId);
      if (!cible) return;
      const { catalogue } = env.get();
      const contractee = { ...cible };
      avecLesDus(env.get, env.set, (ouvrir) => {
        const applique = applyContraction(contractee, e.disease, false, ouvrir, dayIndex(env.get().gameTime), undefined, catalogue);
        if (!applique.length) return;
        const dz = garanti(contractee.diseases?.find((d) => d.id === e.disease), e.disease, 'maladie contractée');
        env.mutateHero(cible.id, (h) => ({ ...h, diseases: [...(h.diseases ?? []), structuredClone(dz)] }));
        for (const l of applique) env.get().ecrireAuJournal(l, env.porteurId);
        // VISIBLE (le journal seul ne suffit pas) : effet d'AUTEUR → révélation témoin.
        const disease = refLabel('maladies', { id: e.disease }, undefined, catalogue);
        env.pushReveal({ kind: 'effet', title: t('eff.titreDeMaladie', { disease }), lines: applique, subjectId: cible.id });
      });
    },
  },
  inflictHunger: {
    group: 'Afflictions', label: libelleEffet('inflictHunger'), icon: 'drapeau/affame',
    make: () => ({ type: 'inflictHunger', jours: 1, target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'groupe', e.heroId)),
    apply: infligerLaPrivation('faim'),
  },
  inflictThirst: {
    group: 'Afflictions', label: libelleEffet('inflictThirst'), icon: 'drapeau/affame',
    make: () => ({ type: 'inflictThirst', jours: 1, target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'groupe', e.heroId)),
    apply: infligerLaPrivation('soif'),
  },
  exposureNight: {
    group: 'Afflictions', label: libelleEffet('exposureNight'), icon: 'repos/froid',
    make: () => ({ type: 'exposureNight', kind: 'froid', count: 2, target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'groupe', e.heroId)),
    apply: (e, env) => {
      // LDB 18 l.324-332
      const kind = e.kind;
      const cat = env.get().catalogue;
      const { bande, applique } = exposureWaveBand(env.targets(e.target ?? 'groupe', e.heroId), {
        route: 'exposition-nocturne', volet: kind, difficulte: DIFFICULTE_PAR_DEFAUT, vagues: Math.max(1, e.count ?? 2), etape: null,
        stake: stakeRef('nuit', 'exposition-nocturne', undefined, cat),
      }, cat);
      if (applique.length) { env.set(touchActors(env.get())); applique.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId)); }
      if (bande.length) openSequence(env.get, env.set, { title: t(kind === 'froid' ? 'eff.expoFroidTitre' : 'eff.expoChaleurTitre'), icon: 'repos/froid', purpose: 'test', steps: bande });
    },
  },
  inflictTrauma: {
    group: 'Afflictions', label: libelleEffet('inflictTrauma'), icon: 'journal/critique',
    make: (cat) => ({ type: 'inflictTrauma', trauma: { id: sequelleSemee(cat) }, localisation: 'jambeD', heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      const cible = env.hero(e.heroId);
      if (!cible) return;
      const depuis = cible.traumas?.length ?? 0;
      const faits = infligerLeTrauma(env.get, env.set, cible, e);
      faits.forEach((f) => env.get().ecrireAuJournal(f, env.porteurId));
      env.pushReveal({ kind: 'effet', title: t('eff.titreDeCritique'), lines: faits, subjectId: cible.id });
      ouvrirLesEcheances(env.get, env.set, garanti(actorIn(env.get(), cible.id), cible.id, 'blessé'), depuis);
    },
  },
  inflictNightmares: {
    group: 'Afflictions', label: libelleEffet('inflictNightmares'), icon: 'drapeau/peur',
    make: () => ({ type: 'inflictNightmares', heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      // Trauma « Cauchemars » (LDB 21 l.95) posé sur un héros (défaut : le premier).
      const who = env.mutateHero(e.heroId, (h) => ({ ...h, nightmares: true }));
      if (who) env.get().ecrireAuJournal(entreeDeFait(who, { genre: 'psychologie', cible: who.id, camp: campOf(who), trauma: 'cauchemars', valeur: 1 }, { libelle: libelleEffet('inflictNightmares') }), env.porteurId);
    },
  },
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
  inflictPsychology: {
    group: 'Afflictions', label: libelleEffet('inflictPsychology'), icon: 'drapeau/peur',
    make: () => ({ type: 'inflictPsychology', kind: 'peur', indice: 1, label: t('eff.defaut.vision'), target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(exposesALaPsychologie(effectTargets(s, e.target ?? 'groupe', e.heroId), catalogueDu(s))),
    apply: (e, env) => {
      // Source de Peur/Terreur SCÉNIQUE (apparition, présage) : MÊME cascade de Tests de Calme que la
      // Psychologie de rencontre (`openScriptedPsych`, applier 'psychologieDeRencontre' partagé) — jamais un jet
      // silencieux. Frénésie s'octroie déjà via `ops`/`grantPsychTrait` (capacité, pas une affliction testée).
      const heroes = env.targets(e.target ?? 'groupe', e.heroId);
      openScriptedPsych(env.get, env.set, e.kind, Math.max(1, e.indice ?? 1), e.label || t('eff.sceneDePsychologie'), heroes);
    },
  },
  corruptionExposure: {
    group: 'Afflictions', label: libelleEffet('corruptionExposure'), icon: 'navigation/mutation',
    make: () => ({ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) => {
      const cat = catalogueDu(s);
      return corruptionTarget(s, e.heroId || porteurId, cat) ? null : { motif: 'aucuneCible' };
    },
    apply: (e, env) => {
      // LDB 19 l.29 ; VDM 33 l.39
      const hero = corruptionTarget(env.get(), e.heroId || env.porteurId, env.get().catalogue);
      if (!hero) return;
      const lignes = jouerDesOps(env.get, env.set, hero, [{ op: 'corruptionExposure', niveau: e.niveau, nature: e.nature }],
        { idNeuf: env.get().forgerUnId, auteurId: null, ...(env.label !== undefined && { label: env.label }) });
      if (lignes.length) {
        env.set(touchActors(env.get()));
        lignes.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
      }
    },
  },
  giveSin: {
    group: 'Afflictions', label: libelleEffet('giveSin'), icon: 'interface/balance',
    make: () => ({ type: 'giveSin', amount: 1, heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      // Points de Péché (LDB 40 l.25) : sanction d'auteur, 1 à 3 selon la gravité — appliquée par
      // l'op `sinMod` (COUTURE UNIQUE du Péché, partagée avec les issues d'Activité ACE).
      // Cible : héros désigné, sinon le premier sachant Prier (le Péché vise un Bienheureux).
      const amount = Math.max(1, e.amount ?? 1);
      const cible = env.hero(e.heroId, premierPriant);
      if (!cible) return;
      const apres = { ...cible };
      const lines = applyOps(apres, [{ op: 'sinMod', amount }], { idNeuf: env.get().forgerUnId, auteurId: null, now: env.get().gameTime });
      env.mutateHero(cible.id, (h) => ({ ...h, sinPoints: apres.sinPoints, dernierPeche: apres.dernierPeche }));
      for (const l of lines) env.get().ecrireAuJournal(l, env.porteurId);
    },
  },
  waterExposure: {
    group: 'Afflictions', label: libelleEffet('waterExposure'), icon: 'voyage/vague',
    make: () => ({ type: 'waterExposure', mode: 'ingestion', target: 'heros' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'heros', e.heroId)),
    apply: (e, env) => openWaterExposure(env.get, env.set, env.targets(e.target ?? 'heros', e.heroId), e),
  },

  // ── Temps & repos ──────────────────────────────────────────────────────
  rest: {
    group: 'Temps & repos', label: libelleEffet('rest'), icon: 'repos/lit',
    make: () => ({ type: 'rest', jours: 1 }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDuReposClos(s),
    apply: (e, env) => {
      // Repos déclenché par l'éditeur (trigger/dialogue) : ouvre la MODALE DE NUIT (couchage +
      // pitance par héros, prix RAW, bilan globalisé). `lodging` non renseigné dans l'effet ⇒
      // défaut maison (arbitrage de contexte, cf. `placesOfKind`).
      ouvrirLeRepos(env.get, env.set, { places: placesOfKind(e.lodging ?? 'maison'), lieu: sceneLieu(env.get), quality: e.qualiteDuRepos, jours: e.jours ?? 1 });
    },
  },
  interlude: {
    group: 'Temps & repos', label: libelleEffet('interlude'), icon: 'temps/calendrier',
    make: () => ({ type: 'interlude', semaines: 1 }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDeLInterlude(s),
    apply: (e, env) => {
      // « Entre deux aventures » (LDB 22-23) — via l'action store (pas d'import direct : cycle).
      env.get().ouvrirLInterlude(e.semaines ?? 1);
    },
  },
  confierUneActivite: {
    group: 'Temps & repos', label: libelleEffet('confierUneActivite'), icon: 'temps/calendrier',
    make: (cat) => ({
      type: 'confierUneActivite', activite: { id: '' },
      executant: personneSemee(cat),
    }),
    refusDOuverture: (e, s, porteurId) => (s.interlude ? refusDeConfier(s, porteurId ?? meneurDuMonde(s)?.id, e) : { motif: 'horsDInterlude' }),
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.confierUneActivite.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const employeur = env.porteurId ?? garanti(meneurDuMonde(env.get()), e.type, 'meneur du groupe').id;
      ouvrirLeTravailPaye(env.get, env.set, e, employeur, dataLabel(env.label, t('eff.titreDeFlux')));
    },
    refs: (e, { catalogue = catalogueDuProcessus() }) =>
      fautesDeLActiviteConfiee(e, catalogue).map((faute) => ({ level: 'error', message: `Activité confiée « ${e.activite.id} » : ${faute}` })),
  },
  seFaireAider: {
    group: 'Temps & repos', label: libelleEffet('seFaireAider'), icon: 'temps/calendrier',
    make: (cat) => ({ type: 'seFaireAider', carriere: { id: premierOffert(collectionDuCatalogue('careers', cat), 'Carrière semée par un effet neuf') }, aide: { kind: 'sequence', etapes: [] } }),
    refusDOuverture: (_e, s) => (s.interlude ? null : { motif: 'horsDInterlude' }),
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.seFaireAider.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const employeur = env.porteurId ?? garanti(meneurDuMonde(env.get()), e.type, 'meneur du groupe').id;
      ouvrirLeTravailPaye(env.get, env.set, e, employeur, dataLabel(env.label, t('eff.titreDeFlux')));
    },
  },
  setTime: {
    group: 'Temps & repos', label: libelleEffet('setTime'), icon: 'temps/heure',
    make: () => ({ type: 'setTime', phase: 'nuit' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Saut EN AVANT jusqu'à la prochaine occurrence de la phase/heure visée (le temps ne recule jamais).
      // `phase` ⊕ `heure` (XOR porté par `setTimeSchema`, defs-scenes/effets.ts).
      const s = env.get();
      const target = e.phase !== undefined
        ? ancreDePhase(collectionDuCatalogue('calendarPhases', s.catalogue), e.phase)
        : (e.heure ?? 0) * 60 + (e.minute ?? 0);
      s.avancerLeTemps(minutesUntilNext(s.gameTime, target));
    },
  },
  delayedEffect: {
    group: 'Temps & repos', label: libelleEffet('delayedEffect'), icon: 'interface/attendre',
    make: () => ({ type: 'delayedEffect', afterMinutes: 60, flow: EMPTY_FLOW, cancelFlag: '' }),
    refusDOuverture: (e, s, porteurId) => (e.auProchainInterlude ? refusDeDifferer(s, porteurId ?? meneurDuMonde(s)?.id, e.flow) : null),
    apply: (e, env) => {
      if (e.auProchainInterlude) {
        const heroId = env.porteurId ?? garanti(meneurDuMonde(env.get()), e.type, 'meneur du groupe').id;
        mettreEnAttente(env.set, { genre: 'differe', heroId, flow: e.flow, label: dataLabel(env.label, t('eff.titreDeFlux')), ...(e.cancelFlag ? { cancelFlag: e.cancelFlag } : {}) });
        return;
      }
      // Échéance absolue (minute `gameTime`), résolue par `scheduleAt` (engine/clock — source unique).
      const { gameTime, catalogue } = env.get();
      const executeAt = scheduleAt(gameTime, e, catalogue);
      env.set((s: Jeu) => avecLaMinuterie(s, { executeAt, flow: e.flow, cancelFlag: e.cancelFlag }, porteurDuFlow(s, env.porteurId)?.compagnie));
    },
  },

  // ── Navigation ─────────────────────────────────────────────────────────
  transition: {
    group: 'Navigation', label: libelleEffet('transition'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'transition', scene: { id: '' }, entry: '' }),
    moment: 'horsDuCombat',
    refusDOuverture: (e) => refusDeQuitterLaScene(e.scene.id),
    apply: (e, env) => {
      const cur = env.get();
      if (cur.scene && !refusDeQuitterLaScene(e.scene.id)) env.set({ previousScene: { id: cur.scene.id, pos: { ...cur.partyPos } } });
      env.get().quitterLaScene(e.scene.id, e.entry);
    },
    refs: (e, ctx) => ctx.sceneIds.has(e.scene.id) ? [] : [{ level: 'error', message: `Effet → scène inexistante « ${e.scene.id} »` }],
  },
  transitionBack: {
    group: 'Navigation', label: libelleEffet('transitionBack'), icon: 'interface/revenir',
    make: () => ({ type: 'transitionBack' }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => (s.previousScene ? null : { motif: 'aucuneSceneDOrigine' }),
    apply: (_e, env) => {
      const prev = env.get().previousScene;
      if (prev) {
        env.set({ previousScene: null });
        env.get().quitterLaScene(prev.id, undefined, prev.pos);
      }
    },
  },
  openWorldMap: {
    group: 'Navigation', label: libelleEffet('openWorldMap'), icon: 'voyage/cosmopolite',
    make: () => ({ type: 'openWorldMap' }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDOuvrirLaCarte(s),
    apply: (_e, env) => { env.get().ouvrirLaCarte(); }, // « Partir en voyage » depuis une porte/route de la scène (#T2)
  },
  setVessel: {
    group: 'Navigation', label: libelleEffet('setVessel'), icon: 'voyage/ancre',
    make: (cat) => ({
      type: 'setVessel',
      navire: { id: premierOffert(collectionDuCatalogue('vehicles', cat).filter((v) => v.ship), 'Navire semé par un effet neuf') },
      morale: jaugeDuMoral(cat).base,
    }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Pose le NAVIRE DE CAMPAGNE (`state.vessel`) — comme le champ de scénario `ContenuDeScenario.vessel`,
      // mais authorable. Jauges neuves (`jaugesNeuves`), le Moral au score authoré ; coque intacte sauf `hull*` authoré.
      const cat = env.get().catalogue;
      const v = entreeDe('vehicles', e.navire.id, cat);
      if (!v?.ship) return;
      const jauges = jaugesNeuves('navire', env.get().gameTime, cat);
      const moral = jaugeDuMoral(cat);
      const uid = env.get().forgerUnId('navire');
      prendreLaMer(env.get, env.set, {
        uid,
        vehicleId: e.navire.id,
        ...(e.label?.trim() ? { label: e.label.trim() } : {}), // #230 — nom d'instance (affichage)
        jauges: e.morale == null ? jauges : { ...jauges, [moral.id]: { ...jauges[moral.id], score: e.morale } },
        ...(e.hullMax != null ? { wounds: { current: e.hullCurrent ?? e.hullMax, max: e.hullMax } } : {}),
        ...(e.saboteurDR != null ? { saboteurDR: e.saboteurDR } : {}),
        ...(e.waterLitres != null ? { waterLitres: Math.max(0, e.waterLitres) } : {}),
        ...(e.vivre && e.provisions != null ? { provisions: embarquerDesVivres([], e.vivre.id, e.provisions, env.get().gameTime) } : {}),
        ...(e.crew && e.crew.length ? { crew: e.crew.filter((h) => h.role && h.count > 0) } : {}),
      });
      env.get().ecrireAuJournal(entreeDeGeste(null, { verbe: 'prendreLeNavire', navire: { id: uid, nom: dataLabel(e.label?.trim() || v.label) } }), env.porteurId);
    },
  },
  adjustVessel: {
    group: 'Navigation', label: libelleEffet('adjustVessel'), icon: 'voyage/ancre',
    make: (cat) => ({ type: 'adjustVessel', morale: jaugeDuMoral(cat).base }),
    refusDOuverture: (_e, s) => (s.vessel ? null : { motif: 'sansNavire' }),
    apply: (e, env) => {
      const vessel = env.get().vessel;
      if (!vessel) { env.get().ecrireAuJournal(entreeDeConsequencePerdue({ libelle: libelleEffet('adjustVessel') }, 'navire'), env.porteurId); return; }
      const source = sourceDuLot({ label: libelleEffet('adjustVessel') });
      const avant = navireVise(env.get())?.coque;
      const next: typeof vessel = { ...vessel };
      const nom = e.label?.trim();
      if (nom && nom !== vessel.label) {
        next.label = nom;
        if (avant) env.get().ecrireAuJournal(entreeDeFait(avant, { genre: 'designation', cible: avant.id, camp: campOf(avant), valeur: 0, designe: { quoi: 'nom', nom: dataLabel(nom) } }, source), env.porteurId);
      }
      if (e.saboteurDR != null) next.saboteurDR = clampSaboteurDR(e.saboteurDR);
      if (e.waterLitres != null) next.waterLitres = Math.max(0, e.waterLitres);
      if (e.vivre && e.provisions != null) {
        // Valeur absolue d'auteur : l'écart s'embarque daté de maintenant, ou se retire du lot le plus vieux au plus jeune.
        const lots = vessel.provisions ?? [];
        const ecart = e.provisions - rationsDuVivre(lots, e.vivre.id);
        next.provisions = ecart >= 0 ? embarquerDesVivres(lots, e.vivre.id, ecart, env.get().gameTime) : retirerDuVivre(lots, e.vivre.id, -ecart);
      }
      if (e.crew && e.crew.length) next.crew = e.crew.filter((h) => h.role && h.count > 0);
      // Blessures de coque, valeurs ABSOLUES d'auteur (#308) : l'écart des Blessures courantes passe par la porte du navire
      // (`appliquerAuNavire`), qui en dit le fait, puis le maximum s'écrit en muet (`setVesselHull`).
      const hullMax = e.hullMax ?? vessel.wounds?.max ?? env.get().travelPlan?.vehicle?.wounds.max;
      const hasHullWrite = hullMax != null && (e.hullMax != null || e.hullCurrent != null);
      env.set({ vessel: next });
      const coque = navireVise(env.get())?.coque;
      const sabotage = (next.saboteurDR ?? 0) - clampSaboteurDR(vessel.saboteurDR ?? 0);
      if (coque && sabotage) env.get().ecrireAuJournal(entreeDeFait(coque, faitDeJauge(coque, 'sabotage', sabotage, next.saboteurDR ?? 0), source), env.porteurId);
      const eau = (next.waterLitres ?? 0) - (vessel.waterLitres ?? 0);
      if (coque && eau) env.get().ecrireAuJournal(entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', eau, next.waterLitres ?? 0), source), env.porteurId);
      if (coque) env.get().ecrireAuJournal(faitsDesVivres(coque, vessel.provisions ?? [], next.provisions ?? [], source, env.get().catalogue), env.porteurId);
      if (coque && e.morale != null) env.get().ecrireAuJournal(varierLaJaugeDuNavire(env.get, env.set, coque, jaugeDuMoral(env.get().catalogue), e.morale - scoreDuMoral(vessel.jauges, env.get().catalogue), source), env.porteurId);
      const ajustement = (next.crew ?? []).reduce((n, h) => n + h.count, 0) - (vessel.crew ?? []).reduce((n, h) => n + h.count, 0);
      if (coque && ajustement) {
        env.get().ecrireAuJournal(entreeDeFait(coque, faitDEquipage(coque, 'ajustement', ajustement, espacesDEquipageOccupes(env.get(), next, env.get().catalogue), effectifNominal(next, env.get().catalogue)), source), env.porteurId);
      }
      if (hasHullWrite) {
        const cible = Math.max(0, Math.min(e.hullCurrent ?? hullMax, hullMax));
        const ecart = cible - (vessel.wounds?.current ?? hullMax);
        if (ecart) {
          appliquerAuNavire(env.get, env.set, {
            type: 'ops', on: 'navire',
            ops: [ecart < 0 ? { op: 'wounds', amount: -ecart, ignoreTB: true, ignoreAP: true } : { op: 'heal', amount: ecart }],
          }, { idNeuf: env.get().forgerUnId, auteurId: null, label: libelleEffet('adjustVessel') }).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
        }
        setVesselHull(env.get, env.set, cible, hullMax);
      }
    },
  },

  // ── Combat & social ────────────────────────────────────────────────────
  startCombat: {
    group: 'Combat & social', label: libelleEffet('startCombat'), icon: 'action/attaquer',
    make: () => ({ type: 'startCombat', encounter: { id: '' } }),
    refusDOuverture: (e, s) => refusDEngagerLaRencontre(s, e.encounter.id),
    apply: (e, env) => { env.get()[batailleEnCours(env.get()) ? 'faireEntrerLaRencontre' : 'lancerLeCombat'](e.encounter.id); },
  },
  changerDeBloc: {
    group: 'Combat & social', label: libelleEffet('changerDeBloc'), icon: 'drapeau/hostilite',
    make: () => ({ type: 'changerDeBloc', camp: 'ennemis' }),
    moment: 'enCombat',
    refusDOuverture: (e, s) => (batailleEnCours(s) ? null : { motif: 'horsCombat', effet: e.type }),
    apply: (e, env) => changerDeBloc(env.get, env.set, e.camp, e.avec),
  },
  startPursuit: {
    group: 'Combat & social', label: libelleEffet('startPursuit'), icon: 'voyage/a-pied',
    make: (cat) => ({ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: creatureSemee(cat) }] }),
    refusDOuverture: (e, s) => refusDeLaPoursuite(s.party, e.foes),
    apply: (e, env) => { startGroundPursuit(env.get, env.set, { partyRole: e.partyRole, distance: e.distance, escapeAt: e.escapeAt, skill: e.skill.id, foes: e.foes, encounter: e.encounter?.id, rattrapes: e.rattrapes, policy: e.policy }); },
    refs: (e, ctx) => {
      const cat = catalogueDu(ctx);
      const issues: EffectRefIssue[] = [];
      if (!e.foes?.length) issues.push({ level: 'error', message: 'Poursuite : aucun adversaire' });
      // Chaque adversaire est une RÉFÉRENCE : c'est sur la fiche que se lisent son Mouvement et sa
      // valeur de Test — une référence cassée n'a aucune stat à offrir.
      for (const f of e.foes ?? []) {
        if ('id' in f && !entreeDe('creatures', f.id, cat)) {
          issues.push({ level: 'error', message: `Poursuite → créature inexistante « ${f.id || '(aucune)'} »` });
        }
      }
      return issues;
    },
  },
  startMassBattle: {
    group: 'Combat & social', label: libelleEffet('startMassBattle'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'startMassBattle', battle: { puissanceAlliee: 50, puissanceEnnemie: 50, plannedRounds: 3 } }),
    moment: 'horsDuCombat',
    refusDOuverture: (_e, s) => refusDAmorcerLaBataille(s),
    apply: (e, env) => { env.get().amorcerLaBataille(e.battle); }, // ouvre l'écran de bataille sur le spec authoré (ADE II 26-29)
  },
  openMerchant: {
    group: 'Combat & social', label: libelleEffet('openMerchant'), icon: 'marchand/panier',
    make: () => ({ type: 'openMerchant', entityId: { id: '' } }),
    refusDOuverture: (e, s) => refusDuMarchand(s, e.entityId.id),
    apply: (e, env) => { env.get().ouvrirLeMarchand(e.entityId.id); }, // ouvre la boutique de l'entité (Marchand inclus dans un dialogue, #2)
  },
  ouvrirLEtablissement: {
    group: 'Combat & social', label: libelleEffet('ouvrirLEtablissement'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'ouvrirLEtablissement', ecran: 'repos' }),
    refs: (e) => (e.etablissement ? [] : [{ level: 'error', message: 'Effet → aucun établissement du lieu désigné' }]),
    refusDOuverture: (e, s) => (e.etablissement ? ECRANS_D_ETABLISSEMENT[e.ecran].refus(s, e.etablissement.id, e.compagnie?.id) : { motif: 'etablissementNonDesigne' }),
    apply: (e, env) => { if (e.etablissement) ECRANS_D_ETABLISSEMENT[e.ecran].ouvrir(env.get, env.set, e.etablissement.id, e); },
  },
  offrirDesRecrues: {
    group: 'Combat & social', label: libelleEffet('offrirDesRecrues'), icon: 'interface/ajouter',
    make: () => ({ type: 'offrirDesRecrues', profil: '', label: t('eff.defaut.recrues') }),
    refusDOuverture: (e, s) => refusDOffrirDesRecrues(s, e.profil),
    apply: (e, env) => { offrirDesRecrues(env.get, env.set, e.profil, e.label); },
  },
  developper: {
    group: 'Narration', label: libelleEffet('developper'), icon: 'navigation/atelier',
    make: () => ({ type: 'developper', target: { lieu: { id: LIEU_NEUF } } }),
    refs: (e) => (e.target ? [] : [{ level: 'error', message: 'Effet → aucun établissement à développer désigné' }]),
    // Sans `cible` : la composition de l'interlude la remplit et juge son refus (`refusDeLaComposition`).
    refusDOuverture: (e, s) => (e.target ? refusDeDevelopper(s, refDeLieuDe(e.target)) : null),
    apply: (e, env) => { if (e.target) developper(env.get, env.set, refDeLieuDe(e.target), e.entreprise, e.releve?.source); },
  },
  batir: {
    group: 'Narration', label: libelleEffet('batir'), icon: 'navigation/atelier',
    make: (cat) => ({ type: 'batir', sortes: [sorteSemee(cat) ?? ''] }),
    // `sortes` : la composition de l'interlude choisit la sorte et juge son refus (`refusDeLaComposition`).
    refusDOuverture: (e, s) => (e.sorte ? refusDeBatir(s, e.sorte.id) : null),
    apply: (e, env) => { if (e.sorte) for (const entree of batir(env.get, env.set, e.sorte.id, e.niveau ?? 1, env.porteurId, { ...(e.benediction ? { benediction: e.benediction } : {}), ...(e.dieu ? { dieu: e.dieu } : {}) }, e.entreprise)) env.get().ecrireAuJournal(entree, env.porteurId); },
  },
  recolter: {
    group: 'Récompenses', label: libelleEffet('recolter'), icon: 'magie/composante',
    make: () => ({ type: 'recolter', coutEnDR: tableTotale(AVAILABILITIES, () => 1) }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      const preneur = env.hero(env.porteurId);
      if (!preneur) return;
      const herbes = herbesARecolter(env.get(), sitesAUneJournee(env.get()));
      if (!ouvrirLaRecolte(env.get, env.set, preneur.id, { dr: env.issue?.sl ?? 0, herbes, coutEnDR: e.coutEnDR })) {
        env.get().ecrireAuJournal({ sorte: 'recolteVide', preneur: nomDe(preneur) }, env.porteurId);
      }
    },
  },
  chasser: {
    group: 'Récompenses', label: libelleEffet('chasser'), icon: 'action/tirer',
    make: (cat) => ({ type: 'chasser', activite: { id: chasseSemee(cat) }, tests: 1 }),
    refusDOuverture: (e, s, porteurId) => {
      const cat = catalogueDu(s);
      const chasseur = choisirHeros(s, porteurId, porteurId);
      const def = activityById(e.activite.id, cat);
      if (!chasseur || !def) return { motif: 'aucuneCible' };
      if (e.terresGardees && chasseur.casier?.gravite) return { motif: 'repondDUnDelit', qui: nomDe(chasseur) };
      return refusCandidatActivite(chasseur, def, cat) ?? null;
    },
    apply: (e, env) => {
      const chasseur = env.hero(env.porteurId);
      if (!chasseur) return;
      const porteur: PorteurDuFlow = { heroId: chasseur.id, ...(env.source === undefined ? {} : { source: env.source }), ...(env.activite === undefined ? {} : { activite: env.activite }) };
      openChoice(env.get, env.set, { ...choixDeChasse(env.get(), idDansLaSequence(env.get, CHASSE, 'test'), chasseur, porteur, e), title: dataLabel(env.label, libelleEffet('chasser')), purpose: 'test' });
    },
  },
  openPort: {
    group: 'Navigation', label: libelleEffet('openPort'), icon: 'voyage/ancre',
    make: () => ({ type: 'openPort', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: (e, s) => (lieuDuPort(s, e.lieu.id) ? null : { motif: 'lieuInconnu', id: e.lieu.id }),
    apply: (e, env) => {
      // SOURCE UNIQUE avec l'accostage en mer (`finishSeaDay`) : `openPortAt` (noyau/voyageEnMer/journee).
      const place = lieuDuPort(env.get(), e.lieu.id);
      if (!place) return;
      openPortAt(env.get, env.set, place);
    },
  },
  openTavernGames: {
    group: 'Combat & social', label: libelleEffet('openTavernGames'), icon: 'navigation/des',
    make: () => ({ type: 'openTavernGames' }),
    refusDOuverture: (_e, s: Jeu & Partial<CatalogueDeLaPartie>) => refusDOuvrirLaTaverne(catalogueDu(s)),
    // Option facultative : sans effet si éteinte (comme interlude). Le PROPOSEUR est celui qui PARLE
    // (`state.dialogue.speakerId`, posé par l'interaction ou `startDialogue`) quand son entité offre
    // une partie (`SceneEntity.tavernGame`) : la table s'ouvre alors sur SON offre. Aucun PNJ n'est
    // nommé ici — tout proposeur en hérite, et une ouverture hors dialogue reste générique.
    apply: (e, env) => {
      const { catalogue: cat, dialogue, scene, campaignNarratif } = env.get();
      if (refusDOuvrirLaTaverne(cat)) return;
      const parle = dialogue?.speakerId;
      const propose = parle && tavernNpcOffers(scene, presetDuNarratif(campaignNarratif), objetDuNarratif(campaignNarratif, cat), cat).some((o) => o.id === parle);
      ouvrirLesJeux(env.get, env.set, propose ? parle : undefined, e.jeu);
    },
  },
  medicalAid: {
    group: 'Combat & social', label: libelleEffet('medicalAid'), icon: 'medical/soins-payants',
    // tarif par défaut : « aide médicale 4-6 pistoles » (LDB 75) → 5 pa
    make: () => ({ type: 'medicalAid', acts: [{ act: 'blessures', montant: { brass: 60 } }], entityId: { id: '' } }),
    refusDOuverture: (e, s) => { const soigneur = soigneurDuSoinPayant(s, e); return 'refus' in soigneur ? soigneur.refus : refusDeSoins(s, undefined, soigneur); },
    apply: (e, env) => { openMedicalAidEffect(env.get, env.set, e); }, // soins payants d'un PNJ : ouvre son infirmerie (actes tarifés)
    // Le soigneur PORTE ses stats (LDB 09 l.30) ; un soigneur absent de la scène, le parse le refuse
    // (`PERSONNAGES_DE_LA_SCENE`).
    refs: (e, ctx) => {
      if (!ctx.entityIds.has(e.entityId.id)) return [];
      const npc = ctx.npcSheet(e.entityId.id);
      const cat = catalogueDu(ctx);
      if (!npc) return [{ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » n'a aucune fiche (ni réf de bestiaire, ni profil, ni preset)` }];
      if (!possesses(npc, { id: HEAL_SKILL }, cat)) return [{ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » ne possède pas la Compétence Guérison` }];
      return (e.acts ?? []).filter((a) => !pratiqueLActe(npc, a.act, cat)).map((a) => ({ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » ne pratique pas l'acte « ${a.act} » (Talent Chirurgie)` }));
    },
  },
  castSpell: {
    group: 'Combat & social', label: libelleEffet('castSpell'), icon: 'magie/puissance',
    make: () => ({ type: 'castSpell', casterId: '', spell: { id: '' }, mode: 'jet' }),
    // Le lancer garanti ne passe pas par `refusDuLancer` (`lancerLeSortGaranti`). #98
    refusDOuverture: (e, s) => {
      const lancer = lancerDeLEffet(s, e);
      if ('refus' in lancer) return lancer.refus;
      if (e.mode === 'forcerLaReussite') return null;
      return refusDuMissileHorsCombat(s, lancer.spell) ?? refusDuLancer(s, lancer.caster, lancer.target, lancer.spell);
    },
    apply: (e, env) => {
      const { get, set } = env;
      const lancer = lancerDeLEffet(get(), e);
      if ('refus' in lancer) return void env.get().ecrireAuJournal(entreeDeRefus(lancer.refus), env.porteurId);
      const { spell, target } = lancer;
      const forcer = e.mode === 'forcerLaReussite';
      const missile = forcer ? null : refusDuMissileHorsCombat(get(), spell);
      if (missile) return void refuserGeste(get, set, missile);
      // Le PNJ de scène incante hébergé : ses écritures et ses étapes le trouvent parmi les acteurs en jeu.
      const caster = hebergerLePnjGarde(get, set, get().scene?.id, lancer.caster);
      if (forcer) {
        // Exécuteur déclaré par `combat/lancement` (table `lancerLeSortGaranti`). #98
        for (const line of tablesPosees().lancerLeSortGaranti(get, set, caster, target, spell.id)) env.get().ecrireAuJournal(line, env.porteurId);
      } else tablesPosees().lancerLeSort(get, set, caster, target, spell.id);
      libererLesPnjsHeberges(get, set);
    },
    // Un PNJ de la scène incante de sa fiche : un sort que son profil imprime (`sortsImprimes`), sinon un sort des listes
    // qu'elle ouvre (`refusDesSortsChoisis`) ; son Talent se juge à l'incantation (`refusDuLancer`).
    refs: (e, ctx) => {
      if (!e.casterId) return [{ level: 'error', message: 'Effet Incanter : lanceur manquant' }];
      if (!ctx.entityIds.has(e.casterId)) return [];
      const npc = ctx.npcSheet(e.casterId);
      if (!npc) return [{ level: 'error', message: `Incanter → le PNJ « ${e.casterId} » n'a aucune fiche (ni réf de bestiaire, ni profil, ni preset)` }];
      const cat = catalogueDu(ctx);
      const imprimes = sortsImprimes(npc.porteurDeFiche, cat);
      const refus = !imprimes
        ? refusDesSortsChoisis(npc, [e.spell.id], cat) ?? null
        : imprimes.includes(e.spell.id)
          ? undefined
          : { motif: 'horsImprimes', sort: { id: e.spell.id } } as const;
      return refus ? [{ level: 'error', message: `Incanter → le PNJ « ${e.casterId} » : ${humanizeRefus(refus, cat)}` }] : [];
    },
  },

  // ── Tests ──────────────────────────────────────────────────────────────
  extendedTest: {
    group: 'Tests', label: libelleEffet('extendedTest'), icon: 'interface/cle',
    make: (cat) => ({ type: 'extendedTest', skill: { id: 'crochetage' }, difficulty: 'intermediaire', label: 'Crocheter la serrure', drCible: 5, flag: '', stake: enjeuDuTestEtendu(cat) }),
    refusDOuverture: (e, s, porteurId) => { const groupe = candidatsDuTestEtendu(s, e, { porteurId }); return 'refus' in groupe ? groupe.refus : null; },
    apply: (e, env) => ouvrirLeTestEtenduDuGroupe(env.get, e, {}, env.porteurId),
  },
  forceDoor: {
    group: 'Tests', label: libelleEffet('forceDoor'), icon: 'action/enfoncer',
    make: () => ({ type: 'forceDoor', label: t('eff.defaut.porte'), doorBE: 3, doorB: 10, flag: '' }),
    refusDOuverture: (_e, s) => (enfonceursDeLaPorte(s).length ? null : { motif: 'sansHerosVivant' }),
    apply: (e, env) => {
      // Enfoncer une PORTE/objet à plusieurs (EDO Append. 2) : tout le groupe vivant frappe.
      const heroes = enfonceursDeLaPorte(env.get());
      if (!heroes.length) return;
      env.get().enfoncerLaPorte({ label: e.label, doorBE: e.doorBE, doorB: e.doorB, rounds: e.rounds, heroIds: heroes, flag: e.flag });
    },
  },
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
      const debits = o.poseur === undefined ? {} : payerUnHerosDeLaCompagnie(get, set, o.poseur, beneficiaire.id, fromBrass(paye), 'gages') ?? {};
      if (o.poseur === undefined) creditBourse(get, set, beneficiaire.id, fromBrass(paye));
      const source = { libelle: titrePublic(o) };
      get().ecrireAuJournal([...faitsDuMouvement(get(), debits, -1, source), ...faitsDuMouvement(get(), { [beneficiaire.id]: fromBrass(paye) }, 1, source)], porteuse);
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
