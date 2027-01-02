/** Les fenêtres du combat : leurs choix, leurs réglages, leurs sorties, leurs validations et leurs clôtures. */
import type { Get, Set } from '../flowTypes';
import { voileDuLieu } from '../meteoDuLieu';
import type { Combatant } from '../../engine/types';
import { actorIn, apresLeReport, inBattleId, porteurParId } from '../monde/combatants';
import { testerLAnimosite } from '../cibleAcquise';
import { ciblesDAnimositeAcquise } from '../../engine/psych/ciblesAcquises';
import type { ChoixDesFenetres, CorpsDesChoix } from '../choixDesFenetres';
import { touchActors } from '../combatOrParty';
import { confierAuGeste, jouerLesClotures } from '../effets/suites';
import { fermerLOperationDuMourant } from '../medicFlow';
import { checkPartyWiped } from '../partyWipe';
import { lancerLeRound, reprendreLaLimiteDuRound, resumeEnemyTurn } from './passageDuTour';
import { checkBattleOver, cloreLaReprise } from './finDeCombat';
import type { Jeu } from '../etat';
import type { DefenseDue } from '../pendings/defense';
import type { Suite } from '../pendings/cloture';
import { jouerLesEffetsEnAttente, reprendreApresSauvegarde } from './critiquesDuCoup';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { auteurDeLaCause, constaterDeces, survivreParLeDestin } from '../../engine/fortune';
import { evDuGeste, journaliser, prolonger } from '../combatLog';
import { destinDeLaTrahison } from './coup';
import { avancerLaFileDuDestin, laisserTomberLeCoup, relierDAvantLeCoup } from './critique';
import { mirrorPools } from '../../engine/advantagePool';
import { varierLIndice } from '../../engine/talentEffects';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { canStrikeFirst } from '../../engine/qualities/dispatch';
import { freeActFirst } from '../turnEconomy';
import { nomDe } from '../../engine/nom';
import { depenserLaChance } from '../corruptionFlow';
import { EVT, bus } from '../bus';
import type { AttaqueEnCours } from '../pendings/attaque';
import { attaqueEnCours, reglerLAttaque } from './attaqueEnCours';
import { lieuxVisables } from '../fenetreDAttaque';
import { refuserGeste, refuserGesteDuSiege } from '../refusVisible';
import { declarerLeTirRapide, viserAuRang } from './tirsPreventifs';
import { armesDuCoup, attackWeaponOf, manoeuvreOfferte, paireDeLaDoubleFrappe } from './arme';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { atoutsAChoisir } from '../../engine/atoutsOptionnels';
import { attackModesFor } from '../../engine/combatFeatures/dispatch';
import { defenseEnv, tirImposeEnAttente } from './environnement';
import { rederiveAttack } from './jetDAttaque';
import { hydrateAttackTR } from '../../engine/modificateursDAttaque';
import { localisationsAChoisir, localiserLeCritique } from './resolution';
import type { CorpsDesReglages } from '../reglagesDuJet';
import { fenetreDeDefense } from '../fenetreDeDefense';
import { reglerLaDefense } from './defense';
import { parryWeaponOf } from './oppositionDuCoup';
import { catalogueDu } from '../../engine/catalogueDu';
import { reactionsDuBouclier } from './porteBouclier';
import type { JeuDuNoyau } from '../machinerieDuNoyau';
import type { SoinDeclare, SoinPret } from '../pendings/soin';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { parametresDuSoin, patientDuSoin, soinDeLActe, soinDeLEtape } from '../acteDeSoin';
import { poserLeSoin } from '../etapeDuSoin';
import { refusDeLaFourniture, refusDuModeDuSoin, refusDuSoigneur, refusDuTestDuSoin, soinDuTest, soinSousLActe, soinSousLaFourniture } from '../soin';
import { type OvercastAxis, SANS_SURINCANTATION } from '../../engine/overcast';
import { refuseSi } from '../verrousDeFiche';
import {
  refusDeLOptionDuSort,
  refusDeLaForme,
  refusDeLaPose,
  refusDesBlessuresContreDR,
  refusDesOptionsDeSurincantation,
  refusDuCapDePoussee,
  refusDuChoixCritique,
  refusDuChoixDeCibles,
  refusDuDomaine,
  refusDuPasDeSurincantation,
} from '../fenetreDIncantation';
import { etapeDIncantationCourante, incantationCourante, incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import { centreDeLIA } from './poseDuSort';
import { choixDuSortPermis, ciblesDeLIncantation, surincantationRejugee } from './incantation';
import { poserLeDomaineDeFocalisation } from './etapesDuMage';
import { capaciteDeCibles, candidatesDeLIncantation, spellSightOf } from './ciblesDeSurincantation';
import { effectiveSpellOf, epreuveDue, overcastReset } from './surincantation';
import { domainesEnAttente, estCapDePoussee, formesEnAttente, optionsDeSurincantationEnAttente } from '../reglagesDIncantation';
import { etapeDeGarde, gardesDe } from '../gardesDuTest';
import { desDuTestDus, finirLIncantation, perdreDesBlessuresContreDR } from './jetDIncantation';
import { optionsPrises } from '../../engine/optionsDuLancement';
import { abandonSequence, pasVersLAbandon } from '../sequenceCore';
import { terminerLaCascade, validerLEtape } from './clotureDeLaCascade';
import { passerDevant } from '../piloteDeCascade';
import { poserLaCourante, setCascadeAmount, setCascadeChoice } from '../jetDeLEtape';
import {
  poserLaVoie,
  poserLesParticipants,
  pushStep,
} from '../cascade';
import { chansonsDuChanteur, etapeDeLaChanson } from '../conseilDeBord';
import { poserLaChanson } from './chansonDeMarin';
import { reglerLaDistance, reglerLeVirage } from './manoeuvreDuNavire';
import { spendableAdvantage } from './advantagePool';
import { effortRegle } from './effort';
import { etapeDeManoeuvre } from '../combatManeuvers';
import { fermerLEnchainement } from './attaque';
import { rendreLAction } from '../endTurnGuard';
import type { SortiesDeFenetre } from '../sortieDeFenetre';
import type { ValidationsDeFenetre } from '../validationDeFenetre';
import { castAfterCrit } from '../../engine/testDeMagie';
import { contreSortAttendu, pousserLeContreSort } from './contreSort';
import { adversaireDuSortAcquis, eprouverLeSortAcquis } from './sortDetourne';
import { pousserLaTempete, surincantationDueALaTempete } from './tempeteDuSort';
import { ancreDuLanceur, deDuSortDu, pousserLEpreuve, pousserLeDeDuSort } from './lancer';
import { zoneNonPosee } from '../targetingHolder';
import { aiDriven } from '../netOwnership';
import { ancreDeLaZdE } from '../../engine/spellRange';
import { faitsDuSort, franchirLaPorte } from '../infraction';
import { castCommitZone, renoncerAuLancement, resoudreLeSortDeZone } from './lancement';
import { jouerLeLancer } from '../contactDuSort';
import { jouerLeSortDeLOccupant } from './occupant';
import type { CloturesDuJet } from '../rollFlowSpecs';
import { refermer } from '../stateFields';

/** L'Animosité que le héros qui vient de sacrifier son Destin peut acquérir envers le tueur `foeId`. ADE II 32 l.5 */
function animositeDuDestin(get: Get, set: Set, hero: Combatant, foeId: string | undefined): void {
  const tueur = foeId === undefined || foeId === hero.id ? undefined : porteurParId(get(), foeId);
  if (tueur) testerLAnimosite(get, set, hero, ciblesDAnimositeAcquise(hero, tueur, get().catalogue));
}

/** La bataille reprend après le Destin : la limite de Round qu'il tenait ; sinon l'issue, que le Destin différait
 *  (`checkBattleOver`, #4860), puis le tour adverse (`resumeEnemyTurn`). Avant les Dégâts, la touche suspendue a d'abord
 *  rejoué son coup entier, après-coup compris (`reprendreApresSauvegarde`). */
function reprendreApresLeDestin(get: Get, set: Set): void {
  if (!reprendreLaLimiteDuRound(get, set) && !checkBattleOver(get, set)) resumeEnemyTurn(get, set);
}

/** La défense due de l'étape courante `pid`, à régler ; `null` hors d'elle. */
function defenseCourante({ pendingCascade: pc }: Pick<Jeu, 'pendingCascade'>, pid: string | undefined): DefenseDue | null {
  const etape = pc?.participants[pc.cursor];
  return (etape?.id === pid && etape?.meta?.defense) || null;
}

/** Les choix des fenêtres du combat (`CorpsDesChoix`) : `fenetreChoisir` les joue, parmi les valeurs que l'état ouvre
 *  (`OUVERTS_DU_CHOIX`). */
export function choixDuCombat(get: Get, set: Set): Pick<CorpsDesChoix, 'destin' | 'cibleDeMonture' | 'debutDuRound'> {
  /** Le Point de Destin sacrifié (LDB 17 l.29-32) résout la tête de la file `pendingFateSave`, que la fenêtre suivante
   *  remplace (`avancerLaFileDuDestin`). Avant les Dégâts, la touche suspendue reprend avec le choix (CRB 025 l.25), ses
   *  lignes closes par `cloreLaReprise` ; acceptée, la mort se constate. Les fenêtres d'un coup dans la file, au
   *  porteur sans Point, se tranchent ainsi sans s'ouvrir, sauf la mort de qui a survécu ; la dernière fenêtre tranchée
   *  rend la main à ce qui l'attendait, hors bataille comme en bataille, où le tour adverse reprend ensuite. */
  const reprendreApresLeChoix = (p: NonNullable<Jeu['pendingFateSave']>, issue: ChoixDesFenetres['destin']['issue'], suite: Suite, defaite = false): void => {
    let mourant = p.source === 'avantLesDegats' ? null : p;
    for (let tranchee: typeof p | null = p; tranchee;) {
      const hero = porteurParId(get(), tranchee.heroId);
      if (tranchee.source === 'avantLesDegats') {
        const lignes = reprendreApresSauvegarde(get, set, tranchee.touche, { destin: { nie: tranchee === p && issue === 'eviter' } });
        const cible = porteurParId(get(), tranchee.heroId);
        if (lignes.length && cible) cloreLaReprise(get, set, cible, lignes, tranchee.cause.assaillantId);
      } else if (hero && (tranchee === p ? issue === 'accepter' : hero.exitReason !== 'destin' && !(issue === 'survivre' && hero.id === p.heroId))) {
        mourant ??= tranchee;
        defaite ||= !!hero.mortEnSuspens?.defaite || !get().pendingCascade; // sous une cascade, sa clôture la constate
        const mort: Applique = [];
        constaterDeces(hero, tranchee.cause, hero.mortEnSuspens?.auteur ?? auteurDeLaCause(tranchee.cause), mort, get().catalogue);
        journaliser(get, set, mort, 'mort', { actorId: hero.id });
      }
      const tete = get().pendingFateSave;
      tranchee = (tete?.source === 'avantLesDegats' || tete?.source === 'hit') && !porteurParId(get(), tete.heroId)?.fate ? tete : null;
      if (tranchee?.source === 'hit') jouerLesEffetsEnAttente(get, set, tranchee, false);
      if (tranchee) suite = [...suite, ...avancerLaFileDuDestin(get, set)];
    }
    if (!get().battle && mourant && !(mourant === p && issue === 'eviter')) fermerLOperationDuMourant(get, set, mourant.heroId);
    if (get().pendingFateSave) confierAuGeste(set, suite);
    else jouerLesClotures(get, set, suite);
    if (get().pendingFateSave) {
      if (defaite) checkPartyWiped(get, set); // le héros suivant de la file la porte à son tour
      set(touchActors(get()));
      return;
    }
    if (get().battle) reprendreApresLeDestin(get, set);
    else {
      set(touchActors(get()));
      if (defaite) checkPartyWiped(get, set);
    }
  };
  const issues = {
    eviter: () => {
      const p = get().pendingFateSave;
      if (p?.source !== 'hit' && p?.source !== 'avantLesDegats') return; // `fateSaveOptions` : seul un coup s'évite
      if (p.source === 'hit') laisserTomberLeCoup(get, set, p); // LDB 17 l.32
      const hero = porteurParId(get(), p.heroId);
      if (!hero) return jouerLesClotures(get, set, avancerLaFileDuDestin(get, set));
      // LDB 17 l.32 : le porteur rendu à son état d'avant le coup, puis le Point de Destin dépensé ; CRB 025 l.25 : avant
      // les Dégâts, le coup n'a encore rien écrit sur lui.
      if (p.source === 'hit') {
        for (const cle of Object.keys(hero)) if (!(cle in p.avantLeCoup)) delete (hero as unknown as Record<string, unknown>)[cle];
        Object.assign(hero, p.avantLeCoup);
        relierDAvantLeCoup(get, hero, p.avantLeCoup);
        const reserves = get().battle?.advantagePools;
        if (reserves) mirrorPools(reserves, [hero]); // AA 84 l.11-13
      }
      const sacrifice = varierLIndice(hero, 'fate', -1, get().catalogue);
      journaliser(get, set, [...sacrifice.map((fait) => entreeDeFait(hero, fait, { libelle: t('journal.destin.eviter') })), ...(sacrifice.length ? destinDeLaTrahison(get, auteurDeLaCause(p.cause), hero) : [])], 'information', { actorId: hero.id });
      animositeDuDestin(get, set, hero, p.cause.assaillantId);
      if (p.source === 'hit') jouerLesEffetsEnAttente(get, set, p, true);
      reprendreApresLeChoix(p, 'eviter', avancerLaFileDuDestin(get, set));
    },
    survivre: () => {
      const p = get().pendingFateSave;
      if (!p || p.source === 'avantLesDegats') return; // `fateSaveOptions` : survivre ne s'offre qu'à la mort
      const hero = porteurParId(get(), p.heroId);
      if (p.source === 'hit') jouerLesEffetsEnAttente(get, set, p, false);
      const suite = avancerLaFileDuDestin(get, set);
      if (!hero) return jouerLesClotures(get, set, suite);
      const defaite = hero.mortEnSuspens?.defaite;
      const sortie: Applique = [], auteur = hero.mortEnSuspens?.auteur ?? auteurDeLaCause(p.cause);
      if (!survivreParLeDestin(hero, p.cause, auteur, !apresLeReport(get()) && !!inBattleId(get().battle, hero.id), sortie, get().catalogue, hero.mortEnSuspens?.survie)) return; // #237
      journaliser(get, set, [...sortie, ...destinDeLaTrahison(get, auteur, hero)], 'information', { actorId: hero.id });
      if (p.source === 'hit') animositeDuDestin(get, set, hero, p.cause.assaillantId);
      reprendreApresLeChoix(p, 'survivre', suite, defaite);
    },
    accepter: () => {
      const p = get().pendingFateSave;
      if (!p) return;
      if (p.source === 'hit') jouerLesEffetsEnAttente(get, set, p, false);
      reprendreApresLeChoix(p, 'accepter', avancerLaFileDuDestin(get, set));
    },
  } satisfies Record<ChoixDesFenetres['destin']['issue'], () => void>;
  return {
    destin: { issue: (issue) => issues[issue]() },
    // LDB 14 l.179 : l'attaque ou la charge se relance sur l'id choisi, la modale court-circuitée (`skipMountChoice`).
    cibleDeMonture: {
      cible: (id) => {
        const pm = garanti(get().pendingMountTarget, id, 'cible de la case partagée');
        set(refermer('pendingMountTarget'));
        // L'intention du clic d'origine revient avec la relance (même raison que le gate de Peur).
        get().cliquerLeCombattant(id, { skipMountChoice: true, intentionId: pm.intentionId });
      },
    },
    debutDuRound: {
      // LDB 17 l.25 ; LDB 62 l.296-298
      promouvoir: (heroId) => {
        const battle = garanti(get().battle, heroId, 'bataille de la pause');
        const hero = garanti(inBattleId(battle, heroId), heroId, 'héros promu');
        const pause = garanti(get().pendingRoundStart, heroId, 'pause de début de Round');
        const free = freeActFirst(hero, pause);
        const places = [...(pause.places ?? []).filter((id) => id !== heroId), heroId];
        const order = [heroId, ...battle.order.filter((id) => id !== heroId)];
        const ordre = evDuGeste('information', { id: hero.id, nom: nomDe(hero) }, { verbe: 'agirEnPremier', ...(canStrikeFirst(hero.weapons) ? { rapide: true as const } : {}) });
        const promouvoir = () => set({ battle: { ...battle, order, log: prolonger(get(), battle.log, [ordre]) }, pendingRoundStart: { ...pause, places } });
        if (free) promouvoir();
        else depenserLaChance(hero, get, set, (depense) => { promouvoir(); depense(); });
        bus.emit(EVT.SCENE_DIRTY);
      },
      // LDB 17 l.25 ; LDB 62 l.298
      agirApres: (avantLui) => {
        const battle = garanti(get().battle, avantLui, 'bataille de la pause');
        const hero = garanti(inBattleId(battle, garanti(get().pendingRoundStart?.places?.slice(-1)[0], avantLui, 'héros placé')), avantLui, 'héros placé');
        const order = battle.order.flatMap((id) => (id === hero.id ? [] : id === avantLui ? [id, hero.id] : [id]));
        const apres = nomDe(garanti(inBattleId(battle, avantLui), avantLui, 'combattant qui joue avant'));
        set({ battle: { ...battle, order, log: prolonger(get(), battle.log, [evDuGeste('information', { id: hero.id, nom: nomDe(hero) }, { verbe: 'agirApres', apres })]) } });
        bus.emit(EVT.SCENE_DIRTY);
      },
      // LDB 11 l.97-103 : à la pause, le tireur se déclare ou se rétracte ; son rang venu, il renonce (`null`).
      viser: (heroId) => (heroId === null ? viserAuRang(get, set, null) : declarerLeTirRapide(get, set, heroId)),
    },
  };
}

/** Les réglages de l'attaque que l'étape courante joue. */
function reglagesDeLAttaque(get: Get, set: Set) {
  /** L'attaque que l'étape courante joue : l'offre de ses réglages l'atteste (`reglagesDuJet.offreDeLAttaque`). */
  const attaque = (): AttaqueEnCours => garanti(attaqueEnCours(get()), 'cascade', 'attaque à régler');
  /** Une option de l'attaque, qui en retire le tourbillon et la manœuvre ; `duGeste` : option fermée au coup dont la suite est
   *  déclarée (`AttaqueDue.suite`). DPG 21 l.205 */
  const option = (champ: 'harpoonRopeCut' | 'withhold' | 'feinte' | 'grapple', duGeste = false) => (on: boolean) => {
    if (!(duGeste && attaque().suite)) reglerLAttaque(get, set, { [champ]: on, ...(on && champ !== 'harpoonRopeCut' ? { tourbillon: false, manoeuvre: undefined } : {}) });
  };
  /** L'arme `weaponUid` retenue pour l'attaque `pa` : une autre arme en retire ce qui se déclarait pour la première. */
  const armeRetenue = (pa: AttaqueEnCours, weaponUid: string | undefined): Partial<AttaqueEnCours> =>
    ({ weaponUid, ...(weaponUid === pa.weaponUid ? {} : { atoutChoisi: undefined, deImpose: undefined, tourbillon: false, manoeuvre: undefined }) });
  /** Les options qu'une option exclusive (tourbillon, manœuvre) retire. DPG 21 l.205 */
  const SEULE_OPTION = { dualMode: false, withhold: false, feinte: false, grapple: false };
  return {
    localisation: (valeur) => {
      const cible = inBattleId(get().battle, attaque().targetId);
      if (!cible) return;
      const lieux = lieuxVisables(cible, get().catalogue);
      const vise = lieux.find((l) => (l.location ?? l.piece?.uid ?? l.emplacement) === valeur);
      if (valeur !== null && !vise) {
        refuserGeste(get, set, { motif: 'choixInconnu', cle: valeur, etape: t('step.localisation'), voies: lieux.map((l) => l.location ?? l.piece?.uid ?? l.emplacement) });
        return;
      }
      reglerLAttaque(get, set, { location: vise?.location ?? null, emplacement: vise?.emplacement && { id: vise.emplacement, ...(vise.piece ? { piece: vise.piece.uid } : {}) } });
    },
    arme: (uid) => {
      const [pa, { battle, catalogue: cat }] = [attaque(), get()];
      const attaquant = inBattleId(battle, pa.attackerId);
      if (pa.suite || (uid && attaquant && !armesDuCoup(attaquant, pa, cat).some((w) => w.uid === uid))) return;
      reglerLAttaque(get, set, armeRetenue(pa, uid ?? undefined));
    },
    atoutOptionnel: (id) => {
      const [pa, { battle, scene, catalogue: cat, campaignNarratif }] = [attaque(), get()];
      const attaquant = inBattleId(battle, pa.attackerId);
      const cible = inBattleId(battle, pa.targetId);
      if (!battle || pa.weapon || !attaquant || !cible) return;
      const arme = attackWeaponOf(objetDuNarratif(campaignNarratif, cat), scene, battle, attaquant, cible, pa, cat, voileDuLieu(get(), attaquant));
      if (!arme.uid || !atoutsAChoisir(attaquant, arme, cat).some((q) => q.id === id)) return;
      reglerLAttaque(get, set, { atoutChoisi: { weaponUid: arme.uid, id } });
    },
    deuxArmes: (on) => {
      const pa = attaque();
      if (pa.suite || pa.interrupt) return;
      // LDB 10 l.763-769 : l'Action frappe de la main principale, la 2ᵉ frappe suit.
      const a = inBattleId(get().battle, pa.attackerId);
      const paire = a && attackModesFor(a, get().catalogue).includes('dual-wield') ? paireDeLaDoubleFrappe(get, a) : undefined;
      if (on && !paire) return;
      reglerLAttaque(get, set, { ...armeRetenue(pa, paire && on ? paire.principale.uid : pa.weaponUid), dualMode: on, ...(on ? { tourbillon: false, manoeuvre: undefined } : {}) });
    },
    sansLaCorde: option('harpoonRopeCut', true),
    retenirSesCoups: option('withhold'),
    feinte: option('feinte'),
    imposerLeDe: (on) => reglerLAttaque(get, set, { deImpose: on ? tirImposeEnAttente(get())?.op.de : undefined }),
    empoigner: option('grapple', true),
    tourbillon: (on) => reglerLAttaque(get, set, { tourbillon: on, ...(on ? { ...SEULE_OPTION, manoeuvre: undefined } : {}) }),
    manoeuvre: (on) => reglerLAttaque(get, set, { ...(on ? { ...SEULE_OPTION, tourbillon: false } : {}), manoeuvre: on ? manoeuvreOfferte(get())?.def.id : undefined }),
    localisationChoisie: (lieu) => {
      const [s, pa] = [get(), attaque()];
      const { battle, catalogue: cat } = s;
      const attaquant = inBattleId(battle, pa.attackerId);
      const cible = inBattleId(battle, pa.targetId);
      const pose = pa.result?.attackerDetail;
      if (!pa.result || !pose || !attaquant || !cible || !localisationsAChoisir(s, pa, attaquant, cible).has(lieu)) return;
      // Le Critique qui porte à la Localisation du coup la suit. AA 85 l.13 ; DPG 34 l.437
      const suitLeCoup = !!pa.weapon?.critiqueChoisi && pa.result.critLocation === pa.result.location;
      const declaree = { ...pa, localisationChoisie: lieu, ...(suitLeCoup ? { result: { ...pa.result, critLocation: undefined } } : {}) };
      reglerLAttaque(get, set, { localisationChoisie: lieu, result: rederiveAttack(objetDuNarratif(s.campaignNarratif, cat), s, attaquant, cible, declaree, hydrateAttackTR(pose, cat), cat) });
    },
    localisationDuCritique: (loc) => {
      const [s, pa] = [get(), attaque()];
      const { battle, catalogue: cat } = s;
      const cible = inBattleId(battle, pa.targetId);
      const attaquant = inBattleId(battle, pa.attackerId);
      if (!battle || !cible || !attaquant) return;
      const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, battle, attaquant, cible, pa, cat, voileDuLieu(get(), attaquant));
      const localisee = localiserLeCritique(s, pa, attaquant, cible, arme, loc);
      if (localisee) reglerLAttaque(get, set, localisee);
    },
  } satisfies Partial<CorpsDesReglages['cascade']>;
}

/** Les réglages de la défense que l'étape courante doit. */
function reglagesDeLaDefense(get: Get, set: Set) {
  return {
    // Jugée par les options que la fenêtre offre.
    reaction: (reaction, pid) => {
      const due = defenseCourante(get(), pid);
      const fenetre = fenetreDeDefense(get());
      if (!due || !fenetre?.reaction?.options.some((o) => o.valeur === reaction)) return;
      if (reaction === 'renoncement') return reglerLaDefense(get, set, { ...due, renonce: true });
      const mode = reaction === 'parade' || reaction === 'esquive' ? reaction : 'substituee';
      reglerLaDefense(get, set, { ...due, mode, competenceSubstituee: fenetre.substituees.find((o) => o.valeur === reaction)?.competence, renonce: undefined });
    },
    // L'arme déclarée est une entrée des lignes de contexte de la Parade (`defenseEnv`) : elles se recalculent pour elle.
    armeDeParade: (uid, pid) => {
      const s = get();
      const due = defenseCourante(s, pid);
      if (!due) return;
      const declaree = { ...due, parryWeaponUid: uid ?? undefined };
      const defenseur = s.battle && inBattleId(s.battle, due.defenderId);
      const attaquant = s.battle && inBattleId(s.battle, due.attackerId);
      reglerLaDefense(get, set, defenseur ? { ...declaree, defenseEnv: defenseEnv(s, defenseur, attaquant ?? undefined, parryWeaponOf(defenseur, declaree, catalogueDu(s))) } : declaree);
    },
    porteBouclier: (kind, pid) => {
      const due = defenseCourante(get(), pid);
      if (due && (!kind || reactionsDuBouclier(get().catalogue).includes(kind))) reglerLaDefense(get, set, { ...due, shieldReaction: kind ?? undefined });
    },
    riposte: (riposte, pid) => {
      const due = defenseCourante(get(), pid);
      if (due) reglerLaDefense(get, set, { ...due, riposte });
    },
  } satisfies Partial<CorpsDesReglages['cascade']>;
}

/** Les réglages du soin de l'étape courante. */
function reglagesDuSoinDeLEtape(get: Get, set: Set) {
  /** Refait le soin de l'étape courante `pid`, ou dit le refus que `regler` rend ; `null` : rien ne change. */
  const reglerLeSoin = (pid: string | undefined, regler: (s: JeuDuNoyau, soin: SoinDeclare) => SoinPret | RaisonDuRefus | null): void => {
    const tenu = soinDeLEtape(get());
    if (tenu?.etape.id !== garanti(pid, 'cascade', 'étape du soin')) return;
    const regle = regler(get(), tenu.soin);
    if (regle && 'motif' in regle) refuserGesteDuSiege(get, set, regle);
    else if (regle) poserLeSoin(get, set, regle);
  };
  return {
    /** Jugé par `refusDuModeDuSoin` ; la Difficulté dépend de l'acte (`difficulteDuSoin`). */
    acte: (acte, pid) => reglerLeSoin(pid, (s, soin) => refusDuModeDuSoin(s, soin, acte) ?? soinSousLActe(s, soin, acte)),
    /** Jugé par `refusDuTestDuSoin` ; valeur, Difficulté et ligne re-dérivées du soigneur combattant (un PNJ soigneur ne
     *  jette que sa Guérison). */
    test: (test, pid) => reglerLeSoin(pid, (s, soin) => (test === soin.test ? null : refusDuTestDuSoin(s, soin, test)
      ?? { ...soin, ...soinDuTest(s, garanti(porteurParId(s, soin.healerId), soin.healerId, 'soigneur du Test'), test, soin.mode, garanti(patientDuSoin(s, soin.targetId), soin.targetId, 'patient du soin'), soin.support, parametresDuSoin(s, soin).remede) })),
    /** Jugé par `refusDeLaFourniture` ; la route coop n'admet que le siège du porteur (`porteurDeLaValeur`). */
    fourniture: (uid, pid) => reglerLeSoin(pid, (s, soin) => refusDeLaFourniture(s, soin, uid) ?? soinSousLaFourniture(s, soin, uid)),
    /** Jugé par `refusDuSoigneur` ; l'acte recalcule son soin entier autour du soigneur choisi (`soinDeLActe`). */
    soigneur: (soigneurId, pid) => reglerLeSoin(pid, (s, soin) => {
      const refus = refusDuSoigneur(s, soin, soigneurId);
      if (refus) return refus;
      set({ medic: { ...garanti(s.medic, soigneurId, 'infirmerie du soigneur'), soigneurId } });
      return soinDeLActe(get(), soin.mode, soin.fourniture);
    }),
  } satisfies Partial<CorpsDesReglages['cascade']>;
}

/** Les réglages de l'incantation de l'étape courante. */
function reglagesDeLIncantation(get: Get, set: Set) {
  /** Les pas de Surincantation de l'axe `axis` (`REGLAGE_DE_L_AXE`), refusés par `refusDuPasDeSurincantation`, que la
   *  fenêtre lit aussi. L'EFFET d'un pas est SOURCE-AWARE (`engine/overcast.ts`). */
  const surincantation = (axis: OvercastAxis) => (pas: number) => {
    if (refuseSi(get, set, (s) => refusDuPasDeSurincantation(s, axis, pas))) return;
    const pc = garanti(incantationEnCours(get()), 'incantation', 'Surincantation');
    const oc = pc.overcast ?? SANS_SURINCANTATION;
    reglerLIncantation(set, surincantationRejugee(get(), { ...pc, overcast: { ...oc, [axis]: pas } }));
  };
  return {
    /** Refusé par `refusDuChoixCritique`, que la fenêtre lit aussi. Le budget de Surincantation en dépend
     *  (`castOvercastBudget`) : l'allocation retombe (`overcastReset`). */
    effetCritique: (choice) => {
      if (refuseSi(get, set, (s) => refusDuChoixCritique(s, choice))) return;
      const pc = garanti(incantationEnCours(get()), 'incantation', 'Incantation Critique');
      const inchange = pc.critChoice === choice;
      reglerLIncantation(set, { critChoice: choice, ...(inchange ? {} : overcastReset()) });
    },
    /** Refusé par `refusDeLaForme`, que la fenêtre lit aussi. */
    formeConjuree: (forme, pid) => {
      if (refuseSi(get, set, (s) => refusDeLaForme(s, forme)) || !choixDuSortPermis(get, set, { formeChoisie: forme }, { verbe: 'jetRegler', args: ['cascade', 'formeConjuree', forme, garanti(pid, 'cascade', 'étape de l’incantation')] })) return;
      const pc = garanti(incantationEnCours(get()), 'incantation', 'forme au choix du lanceur');
      // Les options d'une forme (ses Traits facultatifs) tombent avec elle.
      reglerLIncantation(set, { formeChoisie: forme, ...((pc.formeChoisie ?? formesEnAttente(get())[0]?.id) === forme ? {} : { optionsDeSurincantation: undefined }) });
    },
    choixDeCibles: (id) => {
      if (refuseSi(get, set, (s) => refusDuChoixDeCibles(s, id))) return;
      reglerLIncantation(set, { choixDeCibles: id });
    },
    effetAuChoix: (id, pid) => {
      if (refuseSi(get, set, (s) => refusDeLOptionDuSort(s, id)) || !choixDuSortPermis(get, set, { effetAuChoix: id }, { verbe: 'jetRegler', args: ['cascade', 'effetAuChoix', id, garanti(pid, 'cascade', 'étape de l’incantation')] })) return;
      reglerLIncantation(set, { effetAuChoix: id });
    },
    directionDePoussee: (cap) => {
      if (refuseSi(get, set, (s) => refusDuCapDePoussee(s, cap)) || !estCapDePoussee(cap)) return;
      reglerLIncantation(set, { directionDePoussee: cap });
    },
    discret: (discreet) => reglerLIncantation(set, { discreet }),
    /** Refusé par `refusDesBlessuresContreDR`, que la fenêtre lit aussi. ADE II 21 l.450 */
    blessuresContreDR: (n) => {
      if (refuseSi(get, set, (s) => refusDesBlessuresContreDR(s, n))) return;
      perdreDesBlessuresContreDR(get, set, n);
    },
    jetsDeTable: (n) => {
      const pc = incantationEnCours(get());
      if (!pc || !pc.result?.cast) return;
      reglerLIncantation(set, surincantationRejugee(get(), { ...pc, chosenTableRolls: Math.max(0, n) }));
    },
    surincantationPortee: surincantation('range'),
    surincantationZone: surincantation('zone'),
    surincantationDuree: surincantation('duration'),
    surincantationCibles: surincantation('targets'),
    surincantationDegats: surincantation('damage'),
    surincantationOption: surincantation('option'),
    /** Refusé par `refusDesOptionsDeSurincantation`, que la fenêtre lit aussi ; les axes et les cibles déjà pris se
     *  rejugent (`surincantationRejugee`). */
    optionsDeSurincantation: (cles) => {
      if (refuseSi(get, set, (s) => refusDesOptionsDeSurincantation(s, cles))) return;
      const pc = garanti(incantationEnCours(get()), 'incantation', 'options de Surincantation');
      const prises = optionsPrises(optionsDeSurincantationEnAttente(get()), cles).map((o) => o.cle);
      reglerLIncantation(set, surincantationRejugee(get(), { ...pc, optionsDeSurincantation: prises.length ? prises : undefined }));
    },
    /** Les cibles ÉLIGIBLES (portée surincantée comprise, éveillées, LDB 47), dans la capacité (`capaciteDeCibles`). Une
     *  liste hors de ces bornes est refusée. */
    ciblesSupplementaires: (ids) => {
      const pc = incantationEnCours(get());
      if (!pc || !pc.result?.cast) return;
      const caster = actorIn(get(), pc.casterId);
      const spell = effectiveSpellOf(pc, caster, get().catalogue);
      if (!caster || !spell) return;
      const eligibles = new Set(candidatesDeLIncantation(get(), pc, caster, spell, spellSightOf(get)).map((c) => c.id));
      const cap = capaciteDeCibles(spell, pc.overcast?.targets ?? 0, caster, get().catalogue);
      const refus: RaisonDuRefus | null = ids.length > cap ? { motif: 'ciblesAuDela', cap }
        : new Set(ids).size < ids.length ? { motif: 'cibleRepetee' }
          : ids.some((id) => id === pc.targetId || !eligibles.has(id)) ? { motif: 'cibleIneligible' } : null;
      if (refus) return void refuserGeste(get, set, refus);
      reglerLIncantation(set, { extraTargetIds: [...ids] });
    },
    /** La carte prend la main : la désignation des cibles (en combat seulement, hors combat la fenêtre les nomme), la
     *  pose de la zone, refusée par `refusDeLaPose` ; `null` rend la main à la fenêtre. */
    carte: (tenue) => {
      const placant = !!incantationEnCours(get())?.zone?.placing;
      if (tenue === 'zone' || (tenue === null && placant)) {
        if (refuseSi(get, set, (s) => refusDeLaPose(s, tenue === 'zone'))) return;
        const pc = garanti(incantationEnCours(get()), 'incantation', 'pose de la zone');
        const zone = garanti(pc.zone, pc.spellId, 'pose de la zone');
        reglerLIncantation(set, { zone: { ...zone, placing: tenue === 'zone' } });
        return;
      }
      const pc = incantationEnCours(get());
      if (!pc || !pc.result?.cast || !get().battle) return;
      reglerLIncantation(set, { pickingTargets: tenue === 'cibles' });
    },
  } satisfies Partial<CorpsDesReglages['cascade']>;
}

/** Les réglages de toute étape : son choix, sa quantité, son issue, ses participants, sa manœuvre. */
function reglagesDeLEtape(get: Get, set: Set) {
  return {
    /** L'abandon est DEMANDÉ (`abandonSequence`), et la manche se clôt par les gestes du joueur (« Suivant »,
     *  « Terminer ») jusqu'à la clôture, qui le joue, ou jusqu'à une étape due, que le joueur joue avant. Une manche
     *  sans jet posé se ferme d'emblée. */
    abandon: () => {
      abandonSequence(get, set);
      for (let pas = pasVersLAbandon(get); pas; pas = pasVersLAbandon(get)) {
        if (pas === 'terminer') terminerLaCascade(get, set);
        else validerLEtape(get, set);
      }
    },
    choix: (cle, pid) => setCascadeChoice(get, set, garanti(pid, 'cascade', 'étape du choix'), cle),
    quantite: (n, pid) => setCascadeAmount(get, set, garanti(pid, 'cascade', 'étape de la quantité'), n),
    issue: (cle, pid) => {
      const id = garanti(pid, 'cascade', 'étape de l’issue');
      setCascadeChoice(get, set, id, cle);
      const pc = get().pendingCascade;
      const e = pc?.participants[pc.cursor];
      if (e?.id === id && e.chosen === cle) validerLEtape(get, set);
    },
    participants: (ids, pid) => poserLesParticipants(get, set, ids, garanti(pid, 'cascade', 'étape du Test de groupe')),
    domaine: (id, pid) => {
      const pc = get().pendingCascade;
      if (pc?.participants[pc.cursor]?.id !== pid) return;
      if (etapeDIncantationCourante(get())) {
        if (!refuseSi(get, set, (s) => refusDuDomaine(s, id))) reglerLIncantation(set, { domaine: id });
      } else if (domainesEnAttente(get()).some((d) => d.id === id)) poserLeDomaineDeFocalisation(get, set, id);
      else refuserGeste(get, set, { motif: 'domaineNonOffert' });
    },
    chanson: (id, pid) => {
      if (etapeDeLaChanson(get())?.id === pid && chansonsDuChanteur(get()).includes(id)) poserLaChanson(get, set, id);
    },
    voie: (voie, pid) => poserLaVoie(get, set, voie, garanti(pid, 'cascade', 'étape du Test de groupe')),
    virage: (crans) => reglerLeVirage(get, set, crans),
    distance: (metres) => reglerLaDistance(get, set, metres),
    // L'étape courante de la manœuvre reconstruite à l'Avantage dépensé, de 1 au dépensable : sa ligne lit le reste. LDB 85 l.290
    avantage: (n, pid) => {
      const pc = get().pendingCascade;
      const e = pc?.participants[pc.cursor];
      const attaquant = e?.id === garanti(pid, 'cascade', 'étape de la manœuvre') ? inBattleId(get().battle, e.actorId) : undefined;
      if (!pc || !e || !attaquant) return;
      const avantage = Math.max(1, Math.min(n, spendableAdvantage(get().battle, attaquant)));
      const { attaque, cible, passe } = e.meta ?? {};
      const etape = etapeDeManoeuvre(get, attaquant, { attaque: garanti(attaque, e.id, 'manœuvre'), ...(typeof cible === 'string' ? { cible } : {}), avantage, passe: garanti(passe, e.id, 'laissez-passer de la manœuvre') }, e.id);
      if (etape) poserLaCourante(get, set, etape);
    },
    effort: (n) => {
      const etape = effortRegle(get(), n);
      if (etape) poserLaCourante(get, set, etape);
    },
  } satisfies Partial<CorpsDesReglages['cascade']>;
}

/** Les réglages des jets du combat (`CorpsDesReglages`) : `jetRegler` les joue, dans leur phase (`REGLAGES_DU_JET`). */
export function reglagesDuCombat(get: Get, set: Set): Pick<CorpsDesReglages, 'cascade'> {
  return { cascade: { ...reglagesDeLAttaque(get, set), ...reglagesDeLaDefense(get, set), ...reglagesDuSoinDeLEtape(get, set), ...reglagesDeLIncantation(get, set), ...reglagesDeLEtape(get, set) } };
}

/** Les sorties des fenêtres du combat : le bilan de la cascade, le choix de monture, le placeur du pilonnage. */
export function sortiesDuCombat(get: Get, set: Set) {
  return {
    cascade: () => terminerLaCascade(get, set),
    cibleDeMonture: () => set(refermer('pendingMountTarget')),
    /** REFERME le placeur de case du pilonnage SANS tirer : le pending tombe et l'option « Servir … »
     *  se désarme (l'attaque redevient celle de l'Arme) — l'état exact que laisse un re-clic sur la
     *  case d'attaque (`armerLAttaque`). Sortie de l'interlude `poseDeLaZone` quand la zone en cours
     *  vient du siège (`placingZoneOf` source `siege`), et point de fermeture unique de `poserLePointDImpact`.
     *  Aucun coût : rien n'a été jeté. */
    viseeDeSiege: () => set((s) => ({ ...refermer('pendingSiegeAim'), ...(s.battle && { battle: { ...s.battle, selectedAttack: undefined, preview: null } }) })),
    /** La zone du Sort reste où elle est ; le geste est joué. LDB 48 l.100 */
    zoneADeplacer: () => set(refermer('pendingZoneADeplacer')),
    /** Fin du balayage : la restitution que la chaîne portait, fermée avec l'offre de frappe suivante (`fermerLEnchainement`). */
    frappeMortelle: () => {
      const { battle, pendingCleave: pc } = get();
      if (attaqueEnCours(get())?.suite) return;
      fermerLEnchainement(get, set, { ...refermer('pendingCleave'), ...(battle && pc?.restitution ? { battle: rendreLAction(battle, pc.restitution.prevActed) } : {}) });
    },
    /** Renoncer à la 2ᵉ frappe : pas de 2ᵉ attaque, pas d'Avantage. LDB 10 l.763-769 */
    secondeFrappe: () => { if (!attaqueEnCours(get())?.suite) fermerLEnchainement(get, set, refermer('pendingDualStrike')); },
  } satisfies Partial<SortiesDeFenetre>;
}

/** La validation de la pause de début de Round : le Round se lance (`lancerLeRound`). */
export function validationsDuCombat(get: Get, set: Set) {
  return { debutDuRound: () => lancerLeRound(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Valide l'incantation de l'étape courante. Les dés que son jet fait lancer passent devant elle, son jet encore ouvert
 *  (`desDuTestDus`, EDO 21 l.25). Ce qu'elle doit ensuite passe devant elle, son jet figé (`counterspellRouted`,
 *  `passerDevant`) : les gardes de son Test (VDM 75 l.211), le Contre-sort (LDB 46 l.159), puis le Test d'une option prise (HEPG 42 l.95, l.247), puis le dé d'un Sort qui
 *  aboutit (VDM 33 l.74 ; HEPG 42 l.163), puis ce dont une Tempête le gonfle (VDM 85 l.103), puis chaque adversaire que ce Sort acquis fait réagir (VDM 96 l.101). La zone à poser attend ensuite la carte, et le Sort part. */
function cloreLIncantation(get: Get, set: Set): void {
  const pc = garanti(incantationCourante(get()), 'incantation', 'incantation validée');
  const { catalogue: cat } = get();
  const lance = garanti(pc.result, pc.casterId, 'jet d’incantation');
  const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
  const joue = garanti(effectiveSpellOf(pc, lanceur, cat), pc.spellId, 'sort');
  const desDus = desDuTestDus(set, get(), pc, lanceur);
  if (desDus) {
    passerDevant(get, set, desDus);
    return;
  }
  const aboutit = castAfterCrit(lance, pc.critChoice);
  const enCours = () => garanti(etapeDIncantationCourante(get()), pc.spellId, 'étape de l’incantation');
  const gardes = gardesDe(get, enCours());
  const candidats = contreSortAttendu(get(), pc);
  const option = aboutit ? epreuveDue(pc, lanceur, cat) : undefined;
  const adversaire = aboutit ? adversaireDuSortAcquis(get(), pc, lanceur, joue) : undefined;
  const du = gardes.length ? () => pushStep(set, etapeDeGarde(get, { etape: enCours(), gardes }), 'combat')
    : candidats.length ? () => pousserLeContreSort(get, set, candidats)
      : option ? () => pousserLEpreuve(set, lanceur, option, { id: pc.spellId }, cat)
        : aboutit && !pc.occupant && deDuSortDu(joue, lanceur, cat, pc.garanti) ? () => pousserLeDeDuSort(set, lanceur, joue, cat, undefined, pc.garanti)
          : aboutit && surincantationDueALaTempete(get(), pc, lanceur, joue) ? () => pousserLaTempete(get, set, lanceur, joue)
            : adversaire ? () => eprouverLeSortAcquis(get, set, adversaire, lanceur, joue) : null;
  if (du) {
    reglerLIncantation(set, { counterspellRouted: true });
    if (!passerDevant(get, set, du)) cloreLIncantation(get, set);
    return;
  }
  if (pc.occupant) return finirLIncantation(get, set, () => jouerLeSortDeLOccupant(get, set, pc));
  // La zone non posée attend son centre, celui de la carte ou de l'IA : sans lui, le Sort se résout sans cible. LDB 47 l.28
  if (zoneNonPosee(pc)) {
    const ia = aiDriven(get(), lanceur);
    const centre = ancreDeLaZdE(joue) === 'caster' ? ancreDuLanceur(joue, lanceur) : (ia || pc.gardes) && pc.zone.autoCenter ? { ...pc.zone.autoCenter, altitude: pc.zone.autoCenter.altitude ?? 0 } : ia ? centreDeLIA(get, pc, lanceur, joue, lance) : undefined;
    if (!aboutit || (ia && !centre)) {
      const passe = franchirLaPorte(get, set, lanceur, [], { verbe: 'jetValider', args: ['cascade'] }, { enchaine: true });
      if (passe) resoudreLeSortDeZone(get, set, passe, pc, lanceur, joue, lance, []);
      return;
    }
    if (centre && get().battle) castCommitZone(get, set, centre);
    else get().jetRegler('cascade', 'carte', 'zone', etapeDIncantationCourante(get())?.id);
    return;
  }
  // La Surincantation a pu ajouter des cibles depuis le clic. LDB 47 l.28-31 ; LDB 40 l.29-31
  const cibles = ciblesDeLIncantation(get(), pc, joue);
  const passe = franchirLaPorte(get, set, lanceur, aboutit ? faitsDuSort(lanceur, cibles, joue, cat, pc.formeChoisie) : [], { mode: 'incantation' }, { enchaine: true });
  if (passe === 'attend') return;
  if (passe === 'perdu') return renoncerAuLancement(get, set);
  // Ce que ses cibles opposent, ses contacts puis `applyCast` (`jouerLeLancer`) sont la suite de l'étape : ce qu'ils poussent
  // (opposition, contact, Critique, Imparfaite, Colère) la suit dans sa séquence.
  finirLIncantation(get, set, () => jouerLeLancer(get, set, { ...pc, passe }));
}

/** Les clôtures des flux du combat (`CloturesDuJet`) : `jetValider` les joue, tant que le flux les ouvre. */
export function cloturesDuCombat(get: Get, set: Set) {
  return {
    // Valider l'étape courante de la cascade, quelle que soit son interaction.
    cascade: () => (etapeDIncantationCourante(get()) ? cloreLIncantation(get, set) : validerLEtape(get, set)),
  } satisfies Partial<CloturesDuJet>;
}
