/**
 * INFIRMERIE — flux de soins HORS COMBAT unifié (Guérison / Hémorragie / Déchirure / Chirurgie) :
 * une modale PERSISTANTE (MedicModal) — bandeau patients → dossier (actes) → zone de jet — qui ne
 * se ferme pas entre deux actes. Le RAW vit dans engine/healing + engine/trauma (sources uniques),
 * ici : orchestration seulement. En combat, le flux de la console reste (un acte = une Action).
 *
 * Le jet d’opération est influençable dans pendingSurgery. CRB 038 l.88 ; LDB 10 l.184.
 *
 * L'acte se choisit par le réglage `soins.mode` du brouillon que la transition du jeu tient (`acteDeSoin.ts`), et se
 * joue par `jetLancer('soins')`. Acte PAYANT (PNJ `medicalAid`, LDB 75 : l'aide médicale se paie à l'acte, 4-6
 * pistoles) : débit au lancer ; arrêter une opération jamais commencée rembourse.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal } from '../engine/journal';
import {
  campDuJet,
  entreeDeGeste,
  type SujetDuCamp,
} from '../engine/journal';
import { locationLabel, type Combatant } from '../engine/types';
import type { IdDePlaieDeLOperation } from './designations';
import { garanti } from '../lib/garanti';
import { jetDuSoin, type CloturesDuJet } from './rollFlowSpecs';
import { valeurLiee } from '../engine/formule';
import { applyOps } from '../engine/ops';
import type { PlayerText } from '../i18n/playerText';
import type { CascadeApplier } from './cascade';
import type { Cloture } from './pendings/cloture';
import { extendedTestStep, isDoubleRoll } from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import { COND, hasCondition, poserLEtat, releaseConditionLocks } from '../engine/conditions';
import { guerisonEnPlus } from '../engine/combatFeatures/dispatch';
import { panserLaPlaie, traiterUneInfectionDePlaie } from '../engine/plaiesOuvertes';
import { avecLesDus } from './maladiesALaPorte';
import { inciserLeSymptome, traiterLaMaladie } from '../engine/disease';
import { dayIndex } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import {
  actesDeSoin,
  soinSansTest,
  exigeLeDeDeMaladresse,
  etatDuRemede,
  maladresseDeSoin,
  resolveSoinDEtat,
  resolveWoundsHeal,
  testDeSoinDe,
  BANDAGES,
  estActeDuCorps,
  IDS_DU_TEST_DE_SOIN,
  retraitParSoins,
  type HealMode,
  type ActeDEtat,
} from '../engine/healing';
import { solderLesCritiques } from '../engine/suiviDesCritiques';
import {
  extractionDe,
  removeSurgicalTrauma,
  recoverDisabledLimb,
  receiveMedicalAid,
  treatTrauma,
  MARQUE_DE_CONVALESCENCE,
} from '../engine/trauma';
import { fromBrass, toBrass } from '../engine/money';
import { t } from '../i18n';
import { distributeCredit, payFromGroup } from './bourseFlow';
import { touchActors } from './combatOrParty';
import {
  passerLeTestSansObjet,
  passerLEtapeCourante,
  reprendreLaPile,
  suspendActiveCascade,
  runCascadeImmediate,
} from './cascade';
import { avecLesSoigneursDuRound, infirmerieDuRound, roundOuvertAuxSoins, testDeSortie } from './sortieDeLEtat';
import type { ChoixNomme } from './reglages';
import { libelleDuParametre } from './libelles';
import { bus, EVT } from './bus';
import { entiteDAction, journaliser, prolonger } from './combatLog';
import { designeGaranti } from './ligneDeJet';
import { bandesDesJoueurs, tenantPresent, tenuParUnHumain } from './sieges';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import type { RaisonDuRefus } from '../engine/journal';
import { finishPlayerAction, openContractionCascade } from './combat/finDeCombat';
import { instantaneAvantLeCoup } from './combat/critique';
import { perdreDesBlessures } from './combat/enchainement';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { destinEnAttente } from './combat/hitModifiers';
import {
  dieStep,
  idDansLaSequence,
  openChoice,
  pushDie,
  surfaceDesEtapes,
  surfaceDuChoix,
} from './rollSeam';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { drainPendingLog, revealPurpose } from './effets/journal';
import { lierLaSuite } from './effets/ops';
import { MAIN_RENDUE } from './effets/marche';
import { TIME_COST } from '../engine/timeCost';
import {
  cibleDeLOperation,
  estOperation,
  HEAL_STAKE,
  passeDeLOperation,
  patientDe,
  patientDuSoin,
  plaiesDeLOperation,
  remedeDuSoin,
  refusDeLActeALInfirmerie,
  refusDuPatient,
  soinDeLActe,
  traitementEnCours,
  type ActeOperatoire,
  type EtatDesPatients,
  type MedicNpc,
  type MedicState,
} from './acteDeSoin';
import { estMembreHorsGroupe, porteurParId, porteursDuGroupe } from './monde/combatants';
import { ecrireLesPorteurs, porteurDeLObjet } from './monde/carrier';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { consignerLaDose, runConsumable } from './consumableFlow';
import { prendreDesDoses, usageConsommeLObjet } from '../engine/consumables';
import { objetTenu } from '../engine/items/gabarit';
import { retirerLesUnites, unitesDeLObjet } from '../engine/items/inventaire';
import { aupresDe, effectifDesVoyageurs, reserveSoumiseALEntretien } from './compagnies';
import { porteursDuSoin } from './remede';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { PendingHeal, PendingSurgery } from './pendings/soin';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { ActionsDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ChoixDesFenetres, CorpsDesChoix } from './choixDesFenetres';
import { nomDe } from '../engine/nom';

/** Refus d'ouvrir l'infirmerie, tenue par le PNJ `npc` s'il y en a un : la raison affichée, ou `null`. En combat, les
 *  soins passent par la console. Sur un patient DEMANDÉ (`heroId`), son refus (`refusDuPatient`) ; sinon, il faut un
 *  patient qui s'offre, et le refus dit pourquoi le premier blessé ne s'offre pas. Verdict UNIQUE du geste
 *  `ouvrirLeMedecin` et de son offre (`gesteDeSoins`). */
export function refusDeSoins(s: EtatDesPatients & Partial<Pick<Jeu, 'pendingCascade'>>, patientId?: string, npc?: MedicNpc): RaisonDuRefus | null {
  if (s.battle) return { motif: 'soinsParLaBarre' };
  const tenue = { npc, ...leRoundOuvert(s) };
  if (patientId != null) return refusDuPatient(s, patientId, tenue);
  if (patientParDefaut(s, tenue)) return null;
  const refus = porteursDuGroupe(s).map((c) => refusDuPatient(s, c.id, tenue));
  return refus.find((r) => r && r.motif !== 'rienASoigner') ?? { motif: 'personneASoigner' };
}

/** Les actes qui retirent un État que porte `patient`. MyEdO/game#7415 */
const actesDeSesEtats = (patient: Combatant, cat: Catalogue): HealMode[] =>
  actesDeSoin(cat).filter((a) => retraitParSoins(a, cat) && hasCondition(patient, a, cat));

/** Ce que l'infirmerie tient du Round qui tient la main (`roundOuvertAuxSoins`) : les soigneurs qui y ont déjà agi, et ceux
 *  que leur propre État y retient ; rien sinon. */
function leRoundOuvert(s: Partial<Pick<Jeu, 'pendingCascade'>>): Pick<MedicState, 'soigneursDuRound' | 'retenus'> {
  const round = roundOuvertAuxSoins(s.pendingCascade);
  return round ? { soigneursDuRound: round.reprise.soigneurs ?? [], retenus: round.reprise.retenus } : {};
}

/** Le geste que règle la fenêtre des soins du Round. */
export const REGLAGES_DES_SOINS_DU_ROUND = ['ouvrirLeMedecin'] as const satisfies readonly (keyof ActionsDuNoyau)[];
const [SOIGNER] = REGLAGES_DES_SOINS_DU_ROUND;

/** L'offre de soigner un patient à la fenêtre du Round hors combat (`roundOuvertAuxSoins`), au Test de sortie d'un État
 *  qu'un soin retire ou à l'étape `soinDuRound` : son geste (`ouvrirLeMedecin`), fermé par `refusDeSoins` ; `null` hors
 *  d'elle. PUR. MyEdO/game#7415 */
export function fenetreDesSoinsDuRound(s: Jeu & Partial<CatalogueDeLaPartie>): { patient: ChoixNomme<string> } | null {
  const round = s.battle ? null : roundOuvertAuxSoins(s.pendingCascade);
  const porteur = round ? porteurParId(s, round.patientId) : undefined;
  const sortie = testDeSortie(s);
  if (!porteur || (sortie && !actesDeSesEtats(porteur, catalogueDu(s)).some((a) => a === sortie.etat))) return null;
  return { patient: {
    geste: { verbe: SOIGNER }, parametre: 'patientId', libelle: garanti(libelleDuParametre(SOIGNER, 'patientId'), 'patientId', 'libellé du patient'),
    choisie: porteur.id, options: [{ valeur: porteur.id, libelle: nomDe(porteur), refus: refusDeSoins(s, porteur.id) }],
  } };
}

/** L'offre de soigner le patient `patientId` (`ouvrirLeMedecin`) : son refus, `refusDeSoins`. PUR. */
export function gesteDeSoins(s: EtatDesPatients, patientId: string): GesteFermable {
  return { geste: { verbe: SOIGNER, args: [patientId] }, refus: refusDeSoins(s, patientId) };
}

/** Le premier patient que l'infirmerie soigne (`porteursDuGroupe`, `refusDuPatient`, MyEdO/game#5251). */
const patientParDefaut = (s: EtatDesPatients, tenue: Pick<MedicState, 'npc' | 'soigneursDuRound' | 'retenus'>): string | undefined =>
  porteursDuGroupe(s).find((h) => refusDuPatient(s, h.id, tenue) === null)?.id;

/** Ouvre l'infirmerie (hors combat), tenue par le PNJ soigneur `npc` s'il y en a un (effet `medicalAid`), ou dit son
 *  refus (`refusDeSoins`). Patient : celui demandé, sinon le premier qui s'offre. Au Round qui l'ouvre aux soins
 *  (`roundOuvertAuxSoins`), elle tient ce Round (`leRoundOuvert`), met sa séquence de côté jusqu'à sa fermeture
 *  (`infirmerieDuRound`), et le soin de l'État du Test de sortie, sinon d'un État du patient, vient le premier. */
export function ouvrirLeMedecin(get: Get, set: Set, patientId?: string, npc?: MedicNpc): void {
  const refus = refusDeSoins(get(), patientId, npc);
  if (refus) return void refuserGeste(get, set, refus);
  const tenue = { npc, ...leRoundOuvert(get()) };
  const patient = patientId ?? garanti(patientParDefaut(get(), tenue), undefined, 'patient de l’infirmerie');
  const medic = { ...tenue, patientId: patient };
  const round = roundOuvertAuxSoins(get().pendingCascade);
  const sortie = testDeSortie(get());
  if (round) suspendActiveCascade(get, set);
  const actes = round?.patientId === patient ? actesDeSesEtats(garanti(patientDe(get(), patient), patient, 'patient du Round'), get().catalogue).filter((a) => !sortie || a === sortie.etat) : [];
  const acte = actes.find((a) => refusDeLActeALInfirmerie({ ...get(), medic }, a) === null);
  set({ medic, ...(acte ? { pendingHeal: soinDeLActe({ ...get(), medic }, acte) } : {}) });
}

/** Les Blessures Critiques que le choix `infirmerie.plaie` ouvre (`plaiesDeLOperation`), chacune nommée avec sa
 *  Localisation. PUR. */
export function plaiesNommees(s: Jeu): { uid: IdDePlaieDeLOperation; libelle: string }[] {
  const patientId = s.medic?.patientId;
  const patient = patientDe(s, patientId ?? null);
  return patient ? plaiesDeLOperation(s).map((p) => ({ uid: p.uid, libelle: t('medic.plaie', { plaie: p.label, localisation: locationLabel(p.location, patient.bodyShape) }) })) : [];
}

/** APPLIQUE une passe de l'opération étendue (calque `jetValider('testEtendu')`) : prend le jet FIGÉ de `pendingSurgery`
 *  (déjà roulé + influencé en modale), cumule le DR (repart à 0 sous 0, LDB 12 l.174) dans `medic.surgery` avant toute
 *  conséquence, puis joue le Round de la passe et sa suite (`poursuivreLOperation`, LDB 12 l.172).
 *  - `kind:'chirurgie'` : chaque passe inflige 1 Hémorragie et 1d10 PB par `perdreDesBlessures`, à la Localisation de la
 *    plaie opérée, le Corps pour une opération interne (LDB 10 l.184 ; #5173 c.7261759180 Q2, valeur maison).
 *  - `kind:'reeducation'` (« Épaule luxée »/« Genou démis », LDB 18 l.120/179), ou une extraction (`extractionDe`,
 *    RM 31 l.33) : la seule suite d'un échec
 *    (`resolveSoinDEtat`, LDB 09 l.263).
 *  Une Blessure critique létale ouvre le Destin du patient (`finalizeHeroDeath`) : la passe s'arrête là, et sa suite se
 *  joue à sa résolution (`reprendreLOperationApresLeDestin`).
 *  `de` : le d10 tombé, de la Maladresse ou des Blessures de la passe (`ouvrirLeDeDuSoin`). */
export function appliquerLaPasse(get: Get, set: Set, ps: PendingSurgery, de?: number): void {
  const m = garanti(get().medic, ps.targetId, 'infirmerie de la passe');
  const sg = garanti(m.surgery, ps.targetId, 'opération de la passe');
  // CRB 038 l.19+27+80-84+88. Le verdict final suffit, y compris à 0 DR.
  if (sg.drCible == null) {
    const { catalogue } = get();
    const patient = patientDe(get(), m.patientId);
    if (!patient || patient.dead) return fermerLOperation(get, set);
    const log: EntreeDuJournal[] = [{
      sorte: 'chirurgie', phase: 'operation', soignant: sg.healerName, patient: nomDe(patient), reussie: ps.success,
    }];
    if (ps.success) {
      reparerLaPlaie(get, patient, sg, log);
      log.push(...panserLaPlaie(patient)); // CRB 038 l.31
      log.push(...receiveMedicalAid(patient), ...releaseConditionLocks(patient, 'medicalAid', catalogue));
    } else if (de !== undefined) {
      maladresseDeSoin(patient, de, log, catalogue);
    }
    set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
    return finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
  }
  const { sl } = ps;
  const roll = garanti(ps.roll, ps.healerId, 'jet de la passe');
  // LDB 12 l.170-185 ; CRB 076 l.111
  const { total: cum, echoue } = extendedTestStep(sg.cumDR, { success: ps.success, sl, isDouble: isDoubleRoll(roll) }, sg.drCible, getTestPolicy(get().catalogue));
  set({ pendingSurgery: null, medic: { ...m, surgery: { ...sg, cumDR: cum, last: { roll, sl } } } });
  const patient = patientDe(get(), m.patientId);
  if (!patient) return fermerLOperation(get, set);
  const extraction = extractionDe(patient, sg.traumaUid, get().catalogue);
  const passe = { sorte: 'etendu', test: sg.kind, porteur: sg.healerName, objet: nomDe(patient), cumul: cum, cible: sg.drCible } as const;
  const log: EntreeDuJournal[] = [echoue && passe.test === 'reeducation' ? { ...passe, test: passe.test, cumul: 0, echoue: true } : passe]; // CRB 076 l.113 ; CRB 038 l.88
  const avant = comptePorteursDeSuite(get());
  if (!passeQuiBlesse(patient, sg, get().catalogue)) {
    // CRB 038 l.19+142+192
    if (!ps.success) {
      const { catalogue, gameTime } = get();
      log.push(...avecLesDus(get, set, (ouvrir) => resolveSoinDEtat(patient, 'reeducation', sl, false, { test: ps.test ?? 'guerison', bandages: false, roll }, catalogue, ps.intBonus, ouvrir, dayIndex(gameTime), de, crochetsDeBlessure(get, set).onPerteHorsCoup))); // LDB 09 l.263
    }
  } else { // LDB 10 l.184
    const avantLaPasse = instantaneAvantLeCoup(patient);
    const { catalogue } = get();
    log.push(...poserLEtat(patient, COND.hemorragique, 1, catalogue, { auteur: null }));
    const plaie = patient.traumas?.find((x) => x.uid === sg.traumaUid);
    perdreDesBlessures(get, set, patient, { blessures: garanti(de, patient.id, 'dé de Blessures de la passe'), lieu: plaie?.location ?? 'corps', auteur: null, mitigation: 'sans' }, log, avantLaPasse); // #5173 c.7261759180 Q2
  }
  finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'suivreLaPasse', heroId: patient.id, minutes: extraction?.minutes ?? TIME_COST.combatRound }]);
}

/** La passe de l'opération `sg` sur `patient` lui inflige-t-elle Hémorragie et Blessures ? Ni la rééducation, ni l'extraction, ni la
 *  Chirurgie au seul verdict du Test. LDB 10 l.184 ; LDB 18 l.120, l.179 ; CRB 038 l.19 ; RM 31 l.33 */
const passeQuiBlesse = (patient: Combatant, sg: NonNullable<MedicState['surgery']>, cat: Catalogue): boolean =>
  sg.drCible != null && sg.kind !== 'reeducation' && !extractionDe(patient, sg.traumaUid, cat);

/** Le Round de la passe écoulé (LDB 12 l.172), ou ses `minutes` (RM 31 l.33), puis l'opération poursuivie (`poursuivreLOperation`) ; rien tant
 *  que le Destin du patient `heroId` attend (`reprendreLOperationApresLeDestin`). */
function suivreLaPasse(get: Get, set: Set, { heroId, minutes }: Pick<Extract<Cloture, { verbe: 'suivreLaPasse' }>, 'heroId' | 'minutes'>): void {
  if (destinEnAttente(get(), heroId)) return;
  cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes }, { verbe: 'poursuivreLOperation' }]);
}

/** Ferme l'opération armée et sa passe (`retirerLOperation`) : le cumul du Test étendu est perdu (LDB 12 l.170-174),
 *  dit au journal dès qu'une passe a été appliquée. */
function fermerLOperation(get: Get, set: Set): void {
  const sg = retirerLOperation(get, set);
  if (sg.last) get().ecrireAuJournal({ sorte: 'chirurgie', phase: 'interruption', soignant: sg.healerName });
}

/** Retire l'opération armée et sa passe, sans rien dire au journal ; rend l'opération retirée. */
function retirerLOperation(get: Get, set: Set): NonNullable<MedicState['surgery']> {
  const m = garanti(get().medic, 'medic', 'infirmerie de l’opération fermée');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération fermée');
  set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
  return sg;
}

/** L'opération après le Round de sa passe : fermée quand le patient est mort ou absent, ou le chirurgien d'une fiche
 *  mort, Inconscient ou absent ; réussie à la cible atteinte ; sinon, armée sans passe posée, sa reprise offerte par le
 *  brouillon (`brouillonTenu`) parmi les actes immédiats. Un patient Inconscient
 *  ne ferme rien (LDB 10 l.184).
 *  - Chirurgie réussie : Blessure Critique réparée, verrous d'État « par Chirurgie » levés, Test d'infection du PATIENT
 *    (LDB 10 l.184) en ÉTAPE de cascade INFLUENÇABLE (`openContractionCascade`).
 *  - Rééducation réussie (cible DR 6) : usage du membre rendu + `recoveryPenalty` d'une durée d'horloge PARTAGÉE de
 *    1d10 jours (LDB 18 l.120/179). */
function poursuivreLOperation(get: Get, set: Set): void {
  const m = garanti(get().medic, 'medic', 'infirmerie de l’opération poursuivie');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération poursuivie');
  const patient = patientDe(get(), m.patientId);
  const chirurgien = m.npc ? undefined : patientDe(get(), sg.healerId ?? null);
  const chirurgienHorsDEtat = !m.npc && (!chirurgien || chirurgien.dead || hasCondition(chirurgien, COND.inconscient, catalogueDu(get())));
  if (!patient || patient.dead || chirurgienHorsDEtat) return fermerLOperation(get, set);
  if (sg.cumDR < 0) return void retirerLOperation(get, set); // CRB 076 l.113
  if (sg.drCible == null) return fermerLOperation(get, set);
  if (sg.cumDR < sg.drCible) return void set(touchActors(get()));
  const log: EntreeDuJournal[] = [];
  set({ medic: { ...m, surgery: undefined } });
  if (sg.kind === 'reeducation') {
    const { critiqueId, regenerable, penalty, log: recLog } = recoverDisabledLimb(patient, garanti(sg.traumaUid, patient.id, 'membre de la rééducation'));
    log.push(...recLog);
    if (!penalty.length) log.push(...solderLesCritiques(patient, get().catalogue));
    finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
    if (!penalty.length) return;
    const peine = lierLaSuite(get, set, {
      verbe: 'poserLaPeineDeReeducation', heroId: patient.id, ops: penalty, ...(critiqueId ? { critiqueId } : {}), ...(regenerable ? { regenerable } : {}), label: t('medic.peineDeReeducation'),
      duree: { tire: 'duree-de-la-peine', de: { times: { of: { dice: { n: 1, sides: 10 } }, factor: 24 * 60 } } },
    });
    if (peine !== MAIN_RENDUE) poserLaPeineDeReeducation(get, set, peine);
    return;
  }
  const extraction = extractionDe(patient, sg.traumaUid, get().catalogue);
  reparerLaPlaie(get, patient, sg, log);
  finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
  if (!extraction) openContractionCascade(get, set, patient, 'infection-mineure', 'accessible', t('medic.afterSurgery'));
}

/** Pose la peine `c` du membre rééduqué, la même échéance à toutes ses ops, puis solde la Blessure critique qui la laisse.
 *  LDB 18 l.120, l.179 ; CRB 038 l.76 */
function poserLaPeineDeReeducation(get: Get, set: Set, { heroId, ops, critiqueId, regenerable, duree }: Extract<Cloture, { verbe: 'poserLaPeineDeReeducation' }>): void {
  const patient = garanti(porteurParId(get(), heroId), heroId, 'membre rééduqué');
  const { gameTime: now, forgerUnId: idNeuf, catalogue } = get();
  const log = applyOps(patient, ops, {
    idNeuf, auteurId: null, critiqueId, regenerable, now, defaultUntilTime: now + valeurLiee(duree, patient), catalogue,
    effectId: MARQUE_DE_CONVALESCENCE.luxation, source: { kind: 'regle', id: 'blessures-critiques' }, ...crochetsDeBlessure(get, set),
  });
  log.push(...solderLesCritiques(patient, catalogue));
  finishPlayerAction(get, set, { auteur: null }, log, 'soin');
}

function reparerLaPlaie(get: Get, patient: Combatant, sg: NonNullable<MedicState['surgery']>, log: EntreeDuJournal[]): void {
  // Sans plaie, l'opération vise le premier verrou chirurgical. Une plaie
  // sans attribution ne libère aucun pion attribué.
  const critiqueId = sg.traumaUid
    ? patient.traumas?.find((t) => t.uid === sg.traumaUid)?.critiqueId ?? null
    : undefined;
  if (sg.traumaUid) log.push(...removeSurgicalTrauma(patient, sg.traumaUid, get().catalogue));
  log.push(...releaseConditionLocks(patient, 'surgery', get().catalogue, critiqueId)); // LDB 18
}

/** Le Destin du patient `heroId` qu'une passe a ouvert (LDB 17 l.29-32) : « Comment ça a pu rater ? » rejoue la suite
 *  de la passe ; « Meurs un autre jour » et la mort ferment l'opération. Sans opération dont la passe attend sur ce
 *  patient, rien. */
export function reprendreLOperationApresLeDestin(get: Get, set: Set, heroId: string, issue: ChoixDesFenetres['destin']['issue']): void {
  const m = get().medic;
  if (!m?.surgery || get().pendingSurgery || m.patientId !== heroId) return;
  if (issue === 'eviter') suivreLaPasse(get, set, { heroId, minutes: TIME_COST.combatRound });
  else fermerLOperation(get, set);
}

/** Annule la Chirurgie : le cumul du Test étendu (LDB 12 l.170-174) est perdu. Jamais commencée
 *  (aucune passe appliquée) → l'acte PNJ, débité au lancer, est remboursé. Ferme la passe en cours
 *  (`pendingSurgery`) ET l'opération armée (`medic.surgery`). */
function abandonnerLOperation(get: Get, set: Set): void {
  const m = get().medic;
  const sg = m?.surgery;
  if (!m || !sg) { set({ pendingSurgery: null }); return; }
  if (!sg.last && sg.debits && m.patientId) {
    const tarif = fromBrass(Object.values(sg.debits).reduce((n, d) => n + toBrass(d), 0));
    distributeCredit(get, set, tarif, sg.debits, { motif: 'soins', beneficiaires: { [m.patientId]: tarif } });
  }
  fermerLOperation(get, set);
}

/** L'opération que le brouillon `p` arme. */
function operationArmee(s: EtatDesPatients & Pick<JeuDuNoyau, 'catalogue'>, p: PendingHeal, kind: ActeOperatoire): NonNullable<MedicState['surgery']> {
  const drCible = cibleDeLOperation(s, p, kind, s.catalogue);
  const enjeu = extractionDe(garanti(patientDe(s, p.targetId), p.targetId, 'patient de l’opération'), p.plaie, s.catalogue) ? 'chirurgie-extraction' : HEAL_STAKE[kind];
  return {
    kind, difficulty: p.difficulty, healerId: p.healerId, healerName: p.healerName, skill: p.skillValue, support: p.support,
    intBonus: p.intBonus, ...(p.plaie ? { traumaUid: p.plaie } : {}), cumDR: 0,
    ...(drCible == null
      ? { test: p.test, stake: stakeRef('flux', 'chirurgie-simple', undefined, s.catalogue) }
      : { drCible, ...(p.test === 'soin-aux-animaux' && { test: p.test }), stake: stakeRef('flux', enjeu, { values: { drCible } }, s.catalogue) }),
  };
}

/**
 * Le LANCER de l'acte hors combat (`jetLancer('soins')`) : jugé par `refusDeLActeALInfirmerie` ; le tarif d'un PNJ se
 * débite ici, jamais au brouillon — DÉPENSE DE GROUPE (arbitrage user 2026-07-20 : « le groupe peut se cotiser pour
 * payer […] les soins »). Un acte d'opération arme l'opération (ou reprend l'opération armée, sans nouveau débit) et pose
 * sa passe à la place du brouillon. Rend `true` quand le jet du soin reste à tirer.
 */
export function lancerLActeDeSoin(get: Get, set: Set, p: PendingHeal): boolean {
  const etat = get();
  const refus = refusDeLActeALInfirmerie(etat, p.mode);
  if (refus) {
    refuserGesteDuSiege(get, set, refus);
    return false;
  }
  const m = garanti(etat.medic, p.mode, 'infirmerie du lancer');
  const reprise = m.surgery?.kind === p.mode ? m.surgery : undefined;
  const nouvelle = !reprise && estOperation(p.mode) ? operationArmee(etat, p, p.mode) : undefined;
  const montant = reprise ? undefined : m.npc?.acts.find((a) => a.act === p.mode)?.montant;
  const debits = montant ? payFromGroup(get, set, montant, { motif: 'soins', ...(m.patientId ? { beneficiaires: { [m.patientId]: montant } } : {}) }, m.npc?.portee) : null;
  const surgery = reprise ?? (nouvelle && (debits ? { ...nouvelle, debits } : nouvelle));
  if (!surgery) return true;
  const medic = { ...garanti(get().medic, p.mode, 'infirmerie du lancer'), surgery };
  set({ medic, pendingHeal: null, pendingSurgery: passeDeLOperation({ ...get(), medic }) });
  return false;
}

export function creerActionsDuMedecin(get: Get, set: Set) {
  return {
    ouvrirLeMedecin: (patientId) => ouvrirLeMedecin(get, set, patientId),
  } satisfies FabriqueDuNoyau;
}

/** Les choix de l'infirmerie (`CorpsDesChoix`) : le patient, verrouillé pendant un soin (`OUVERTS_DU_CHOIX`), le
 *  brouillon du soin suivant le patient (`brouillonTenu`) ; l'abandon de l'opération ; la Blessure Critique visée,
 *  celle de l'opération armée, sinon celle du brouillon d'une opération (`plaiesDeLOperation`). */
export function choixDuMedecin(get: Get, set: Set) {
  return {
    infirmerie: {
      patient: (id) => set({ medic: { ...garanti(get().medic, id, 'infirmerie du patient'), patientId: id } }),
      abandon: () => abandonnerLOperation(get, set),
      plaie: (uid) => {
        const m = garanti(get().medic, uid, 'infirmerie de la plaie');
        if (m.surgery) return void set({ medic: { ...m, surgery: { ...m.surgery, traumaUid: uid } } });
        set({ pendingHeal: { ...garanti(get().pendingHeal, uid, 'brouillon de l’opération'), plaie: uid } });
      },
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** L'infirmerie se ferme hors soin en cours (`MODAL_DEFS.infirmerie.sortieFermee`) ; son brouillon part avec elle
 *  (`brouillonTenu`). Celle d'un Round rend la main à l'étape qu'elle avait mise de côté : le Test de sortie, passé s'il
 *  est devenu sans objet (`passerLeTestSansObjet`), ou l'offre `soinDuRound`, qui se passe. */
export function sortiesDuMedecin(get: Get, set: Set) {
  return {
    infirmerie: () => {
      const { medic, suspendedCascades } = get();
      if (!infirmerieDuRound(get())) return void set({ medic: null });
      const parquee = garanti(suspendedCascades[suspendedCascades.length - 1], 'suspendedCascades', 'séquence du Round');
      set({ medic: null, suspendedCascades: [...suspendedCascades.slice(0, -1), avecLesSoigneursDuRound(parquee, medic?.soigneursDuRound ?? [])] });
      reprendreLaPile(get, set);
      if (roundOuvertAuxSoins(get().pendingCascade) && !testDeSortie(get())) passerLEtapeCourante(get, set);
      else passerLeTestSansObjet(get, set);
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Ouvre le d10 de Maladresse que le soin raté `soin` doit à son patient, qui le porte ; `false` : aucun. CRB 038 l.19, l.27 */
export function ouvrirLaMaladresseDeSoin(get: Get, set: Set, soin: PendingHeal | PendingSurgery, acte: HealMode, dOffice = false): boolean {
  if (!exigeLeDeDeMaladresse(soin, acte, get().catalogue)) return false;
  ouvrirLeDeDuSoin(get, set, 'maladresseDeSoin', t('medic.blessuresDeMaladresse'), soin, dOffice);
  return true;
}

/** Ouvre le d10 `kind` que le soin ou la passe `soin` inflige à son patient, qui le porte : l'acte validé attend sa chute,
 *  et la suite de l'appelant avec lui. Hors combat, celui d'un soin joué d'office (`dOffice`), son patient tenu
 *  compris, ou qu'aucun siège ne tient (`surfaceDesEtapes`) tombe à l'instant (`runCascadeImmediate`) : l'acte s'applique
 *  avant la suite de l'appelant. CRB 038 l.19, l.27 ; LDB 10 l.184 ; MyEdO/game#7770 */
function ouvrirLeDeDuSoin(get: Get, set: Set, kind: 'maladresseDeSoin' | 'blessuresDeChirurgie', label: PlayerText, soin: PendingHeal | PendingSurgery, dOffice = false): void {
  const id = `${kind}-${soin.targetId}`;
  const de = { kind, actorId: soin.targetId, label, spec: { n: 1, sides: 10 }, meta: { soinEnAttente: soin, differeLaSuite: true } } as const;
  const etape = dieStep({ ...de, id: idDansLaSequence(get, id) });
  if (etape && !get().battle && (dOffice || surfaceDesEtapes(get, [etape]) === 'I')) runCascadeImmediate(get, set, [etape], { title: label, purpose: 'sequence' });
  else pushDie(set, { ...de, id }, revealPurpose('sequence', false));
}

/** CRB 038 l.19. Le patient ne subit la conséquence du soin qu'une fois, après le d10 éventuel. */
export function appliquerLeSoin(get: Get, set: Set, ph: PendingHeal, deMaladresse?: number): void {
  const st = get();
  const target = patientDuSoin(st, ph.targetId);
  if (!target) return;
  const log: EntreeDuJournal[] = [];
  if (ph.mode === 'remede') return administrerLeRemede(get, set, ph, target, deMaladresse);
  // Bandages engagés : une unité s'use réussite ou échec (décision de l'orchestrateur, 2026-11-03, #3059, maison).
  const usee = userLaFourniture(st, ph.fourniture, log);
  const panse = usee !== null;
  const params = { test: ph.test, bandages: panse, roll: ph.roll };
  const dr = ph.sl;
  const perdre = crochetsDeBlessure(get, set).onPerteHorsCoup;
  const suitesDuTest = (acte: HealMode) => avecLesDus(get, set, (ouvrir) =>
    resolveSoinDEtat(target, acte, dr, ph.success, params, st.catalogue, ph.intBonus, ouvrir, dayIndex(st.gameTime), deMaladresse, perdre));
  switch (ph.mode) {
    case 'blessures': {
      const enPlus = ph.healerId === ph.targetId ? guerisonEnPlus(target, st.catalogue) : 0;
      const r = avecLesDus(get, set, (ouvrir) => resolveWoundsHeal(target, ph.intBonus, dr, ph.success, ouvrir, dayIndex(st.gameTime), { ...params, enPlus }, st.catalogue, deMaladresse, perdre));
      log.push(...r.log);
      if (r.healed > 0) bus.emit(EVT.ANIM_FLOAT, { to: target.id, text: t('fx.soin', { n: r.healed }), kind: 'soin' });
      break;
    }
    case 'bandage':
      if (panse) log.push(...panserLaPlaie(target));
      break;
    // CRB 038 l.19+31 ; CRB 039 l.67, l.153
    case 'infection':
    case 'maladie':
    case 'incision':
      if (ph.mode === 'maladie') log.push(...traiterLaMaladie(target, ph.success, st.catalogue));
      else if (ph.mode === 'incision') log.push(...avecLesDus(get, set, (ouvrir) => inciserLeSymptome(target, ph.success, ouvrir, st.catalogue)));
      else if (ph.success) log.push(...traiterUneInfectionDePlaie(target));
      else log.push({ sorte: 'plaie', issue: 'persiste', nom: nomDe(target) });
      if (deMaladresse !== undefined) maladresseDeSoin(target, deMaladresse, log, st.catalogue);
      break;
    // LDB 18 l.222 ; CRB 038 l.224+230+240
    case 'traumatisme':
      log.push(...treatTrauma(target, dr, ph.success, st.catalogue), ...suitesDuTest(ph.mode));
      break;
    default:
      ph.mode satisfies 'aideMedicale' | ActeDEtat | ActeOperatoire;
      log.push(...suitesDuTest(ph.mode));
  }
  // LDB 18 l.308-311
  if (ph.success || panse) log.push(...receiveMedicalAid(target), ...releaseConditionLocks(target, 'medicalAid', get().catalogue));
  if (usee) set(ecrireLesPorteurs(get(), usee, st.catalogue));
  finirLeSoin(get, set, ph, log);
}

/** Une dose de l'objet d'uid `uid` se prend, et l'unité épuisée (`prendreDesDoses`) sort de l'inventaire de son porteur, dite dans `log` : l'inventaire qui lui reste, à écrire
 *  par `ecrireLesPorteurs` ; `null` sans cet objet. */
function userLaFourniture(s: JeuDuNoyau, uid: string | null, log: EntreeDuJournal[]): Parameters<typeof ecrireLesPorteurs>[1] | null {
  const porteur = uid === null ? undefined : structuredClone(porteurParId(s, porteurDeLObjet(s, uid) ?? ''));
  if (!porteur || uid === null) return null;
  const item = porteur.items?.find((i) => i.uid === uid);
  if (item && prendreDesDoses(item, objetDuNarratif(s.campaignNarratif, s.catalogue))) retirerLesUnites(porteur, { [uid]: 1 }, log, { entite: entiteDAction('soins')! }, s.catalogue);
  return { [porteur.id]: () => porteur.items ?? [] };
}

/** La sortie d'un soin, en combat comme hors de lui : l'Action du soigneur, et son tour dans le Round de l'infirmerie. */
function finirLeSoin(get: Get, set: Set, ph: PendingHeal, log: EntreeDuJournal[]): void {
  finishPlayerAction(get, set, { auteur: ph.healerId, action: 'soins' }, log, 'soin');
  const { medic } = get();
  if (medic?.soigneursDuRound) set({ medic: { ...medic, soigneurId: undefined, soigneursDuRound: [...medic.soigneursDuRound, ph.healerId] } });
}

/** Administre le remède engagé dans `ph` au patient `target`. Un Round de traitement avant celui du Test dépense l'Action et
 *  se consigne sur le soigneur (`Combatant.traitement`), comme un Test manqué d'un traitement de plusieurs Rounds. Sinon,
 *  l'objet s'use, sa dose se consigne au patient, et son usage se joue sur lui : la branche du Test de soin, en plus de ce
 *  que ce Test retire de lui-même (`etatDuRemede`), ou l'usage entier d'un objet sans Test de soin. Hors combat, chaque
 *  Round d'un traitement passe à l'horloge. LDB 67 l.13 ; CRB 091 l.9 ; CRB 040 l.5 ; MSRC 04 l.23, l.159 ; CRB 076 l.113 */
function administrerLeRemede(get: Get, set: Set, ph: PendingHeal, target: Combatant, deMaladresse?: number): void {
  const st = get();
  const remede = remedeDuSoin(st, ph);
  const traitement = traitementEnCours(st, ph);
  const soigneur = porteurParId(st, ph.healerId);
  if (!remede || !traitement || !soigneur || ph.fourniture === null) return;
  const { item, flow, preparation } = remede;
  const noeud = testDeSoinDe(flow);
  const attend = traitement.n < traitement.sur;
  const poursuivi = traitement.sur > 1 && !ph.success;
  soigneur.traitement = poursuivi ? { patientId: target.id, objet: ph.fourniture, faits: traitement.n, round: traitement.round } : undefined;
  const log: EntreeDuJournal[] = [entreeDeGeste({ id: soigneur.id, nom: ph.healerName }, {
    verbe: 'administrer', objet: objetTenu(item), a: { id: target.id, nom: nomDe(target) }, ...(traitement.sur > 1 ? { traitement: { n: traitement.n, sur: traitement.sur } } : {}),
  })];
  if (!attend) {
    if (usageConsommeLObjet(item, objetDuNarratif(st.campaignNarratif, st.catalogue), st.catalogue)) {
      const usee = userLaFourniture(st, ph.fourniture, log);
      if (usee) set(ecrireLesPorteurs(get(), usee, st.catalogue));
    }
    const etat = etatDuRemede(flow, st.catalogue);
    const recu = garanti(patientDuSoin(get(), ph.targetId), ph.targetId, 'patient du remède');
    const acte = etat && !etat.tout ? etat.id : ph.success ? null : ph.mode;
    if (acte) log.push(...avecLesDus(get, set, (ouvrir) => resolveSoinDEtat(recu, acte, ph.sl, ph.success, { test: ph.test, bandages: false, roll: ph.roll }, st.catalogue, ph.intBonus, ouvrir, dayIndex(st.gameTime), deMaladresse, crochetsDeBlessure(get, set).onPerteHorsCoup)));
    if (ph.success && ph.test !== 'metier-empoisonneur') log.push(...receiveMedicalAid(recu), ...releaseConditionLocks(recu, 'medicalAid', st.catalogue)); // LDB 18 l.308-311
    consignerLaDose(get(), recu, item, preparation);
  }
  finirLeSoin(get, set, ph, log);
  const avant = comptePorteursDeSuite(get());
  const recu = attend ? undefined : patientDuSoin(get(), ph.targetId);
  if (recu) {
    runConsumable(get, set, recu, item, { ...(preparation ? { preparation } : {}), ...(noeud ? { soin: issueDeTest({ ...ph, roll: garanti(ph.roll, ph.healerId, 'dé du remède') }, { requis: 0 }, st.catalogue) } : {}) });
    const { battle } = get();
    if (battle) set({ battle: { ...battle, log: prolonger(get(), battle.log, drainPendingLog(get, set)) } });
  }
  if (!get().battle && traitement.sur > 1 && !get().medic?.soigneursDuRound) {
    cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes: TIME_COST.combatRound }]);
  }
}

/** Le soin d'un Round écoulé hors combat à un porteur que personne ne tient, joué d'office : le premier acte qui
 *  retire un État qu'il porte, par le meilleur soigneur auprès de lui que le Round laisse libre et que personne ne tient non
 *  plus (`surfaceDuChoix`) ; `prisAuRound` : les soigneurs que le Round a pris, lus d'un patient à soigner. Rend ce soigneur ; `undefined` : aucun soin ne s'offre. MyEdO/game#7415 ; LDB 16 l.76 ; CRB 042 l.105 */
export function soignerDOffice(get: Get, set: Set, patient: Combatant, prisAuRound: () => readonly string[]): string | undefined {
  const aRetirer = actesDeSesEtats(patient, get().catalogue);
  if (!aRetirer.length) return undefined;
  const pris = prisAuRound();
  const acte = aRetirer.find((a) => acteDOfficeOuvert(get, patient, a, pris));
  return acte && jouerLActeDOffice(get, set, patient, acte, pris)?.soigneur;
}

/** Offre à un joueur (`surfaceDuChoix`) le soin d'un Round écoulé hors combat, quand un acte des États de `patient` s'offre à
 *  l'infirmerie : l'étape `soinDuRound`, d'où elle s'ouvre (`fenetreDesSoinsDuRound`), ou il laisse faire. Elle se porte au
 *  patient tenu, sinon au premier soigneur tenu auprès de lui (`aupresDe`) qui ouvre un de ces actes.
 *  Rien pendant une infirmerie déjà ouverte : ses actes s'y offrent.
 *  `prisAuRound` : comme `soignerDOffice`. MyEdO/game#7415 ; MyEdO/game#7854 ; LDB 16 l.76 ; CRB 042 l.57, l.105 */
export function offrirLeSoinDuRound(get: Get, set: Set, patient: Combatant, prisAuRound: () => readonly string[]): void {
  const s = get();
  const actes = actesDeSesEtats(patient, s.catalogue);
  if (s.medic || !actes.length) return;
  const soigneursDuRound = prisAuRound();
  const ouvert = (soigneurId?: string) => actes.some((a) => refusDeLActeALInfirmerie({ ...s, medic: { patientId: patient.id, soigneursDuRound, soigneurId } }, a) === null);
  const porteur = surfaceDuChoix(get, patient.id) ? (ouvert() ? patient : undefined) : aupresDe(s, patient.id).find((h) => surfaceDuChoix(get, h.id) && ouvert(h.id));
  if (!porteur) return;
  openChoice(get, set, {
    id: idDansLaSequence(get, `soinDuRound-${patient.id}`, 'upkeep'), kind: 'soinDuRound', actorId: porteur.id, icon: 'journal/soin',
    title: t('fenetre.soins'), purpose: 'upkeep', label: t('step.soinDuRound', { nom: nomDe(patient) }),
    options: [{ key: 'laisserFaire', label: t('step.soinDuRound.laisserFaire') }], defaultChoice: 'laisserFaire', meta: { differeLaSuite: true, choiceTargetId: patient.id },
  });
}

/** Les soins du soir du groupe, hors des héros que tient un joueur (`tenuParUnHumain`) à la compagnie du groupe et des
 *  voyageurs de la bande d'un autre joueur présent (`bandesDesJoueurs`), qui se soigne chez lui, et de la
 *  réserve à l'entretien, un détaché qu'il tient compris (`estMembreHorsGroupe`), sa troupe le soignant
 *  (`reserveSoumiseALEntretien`), joués d'office avant la clôture du jour, hors combat : chaque acte qui s'offre, hors
 *  remède, opération et incision, dans l'ordre des actes (`actesDeSoin`), une fois s'il demande un Test, tant qu'il
 *  s'offre sinon. CRB 038 l.17, l.31 ; CRB 039 l.67 ; CRB 042 l.57 ; MyEdO/game#7616 */
export function soignerLesCompagnies(get: Get, set: Set): void {
  if (get().battle) return;
  const actes = actesDeSoin(get().catalogue).filter((a) => a !== 'remede' && a !== 'incision' && !estOperation(a));
  const chezLeurJoueur = new Set(bandesDesJoueurs(get()).flatMap(({ compagnie }) =>
    (compagnie !== get().compagnieDuGroupe && tenantPresent(get(), compagnie) ? effectifDesVoyageurs(get(), { compagnie }).map((h) => h.id) : [])));
  for (const id of [...get().party, ...reserveSoumiseALEntretien(get()).map((m) => m.heros)].map((h) => h.id)) {
    if (chezLeurJoueur.has(id) || (tenuParUnHumain(get(), id) && !estMembreHorsGroupe(get(), id))) continue;
    for (const acte of actes) {
      let pose = true;
      while (pose) {
        const patient = patientDe(get(), id);
        if (!patient || patient.dead) break;
        pose = acteDOfficeOuvert(get, patient, acte) && !!jouerLActeDOffice(get, set, patient, acte)?.sansTest;
      }
    }
  }
}

/** L'infirmerie du `patient` soigné d'office : ni ceux que quelqu'un tient (`surfaceDuChoix`) ni les `pris` du Round n'y
 *  soignent. */
function infirmerieDOffice(get: Get, patient: Combatant, pris: readonly string[] | undefined) {
  const s = get();
  const retenus = aupresDe(s, patient.id).flatMap((h) => (surfaceDuChoix(get, h.id) ? [h.id] : []));
  return { ...s, medic: { patientId: patient.id, retenus, ...(pris ? { soigneursDuRound: pris } : {}) }, pendingSurgery: null };
}

const acteDOfficeOuvert = (get: Get, patient: Combatant, acte: HealMode, pris?: readonly string[]): boolean =>
  refusDeLActeALInfirmerie(infirmerieDOffice(get, patient, pris), acte) === null;

/** Joue d'office l'acte ouvert `acte` sur `patient`, un Bandage à lui ou de ceux qui sont auprès de lui, hors des héros que
 *  tient un joueur (`tenuParUnHumain`), engagé s'il panse (`bandagesRepris`), et rend son soigneur, `sansTest` si aucun
 *  Test ne l'a jugé ; `undefined` : une pose sans Bandage. CRB 042 l.57 */
function jouerLActeDOffice(get: Get, set: Set, patient: Combatant, acte: HealMode, pris?: readonly string[]): { soigneur: string; sansTest: boolean } | undefined {
  const { catalogue } = get();
  const s = infirmerieDOffice(get, patient, pris);
  const bandage = porteursDuSoin(s, null, patient).flatMap((h) => (h.id !== patient.id && tenuParUnHumain(get(), h.id) ? [] : h.items ?? [])).find((i) => i.trappingId === BANDAGES && unitesDeLObjet(i) > 0);
  const soin = soinDeLActe(s, acte, bandage?.uid ?? null);
  if (soinSansTest(soin.test, catalogue, null, acte)) {
    if (soin.fourniture === null) return undefined;
    appliquerLeSoin(get, set, soin);
    return { soigneur: soin.healerId, sansTest: true };
  }
  const jet = jetDuSoin(soin);
  const lance: PendingHeal = { ...soin, ...jet };
  const sujet: SujetDuCamp = { teste: designeGaranti(IDS_DU_TEST_DE_SOIN[soin.test], soin.test), difficulte: soin.difficulty, ...(estActeDuCorps(acte) ? {} : { precision: { entite: { kind: 'etat', id: acte } } }) };
  journaliser(get, set, [{ sorte: 'jet', camp: campDuJet(soin.healerName, sujet, { ...jet, target: soin.target }), reussi: jet.success }], 'soin', { actorId: soin.healerId });
  if (!ouvrirLaMaladresseDeSoin(get, set, lance, acte, true)) appliquerLeSoin(get, set, lance);
  return { soigneur: soin.healerId, sansTest: false };
}

export function cloturesDuMedecin(get: Get, set: Set) {
  return {
    chirurgie: () => {
      const ps = garanti(get().pendingSurgery, 'pendingSurgery', 'passe validée');
      const sg = garanti(get().medic?.surgery, ps.targetId, 'opération de la passe');
      const blesse = passeQuiBlesse(garanti(patientDe(get(), ps.targetId), ps.targetId, 'patient de l’opération'), sg, get().catalogue);
      if (blesse) ouvrirLeDeDuSoin(get, set, 'blessuresDeChirurgie', t('medic.blessuresDeChirurgie'), ps);
      if (blesse || ouvrirLaMaladresseDeSoin(get, set, ps, sg.kind)) set({ pendingSurgery: null });
      else appliquerLaPasse(get, set, ps);
    },
  } satisfies Partial<CloturesDuJet>;
}

/** APPLIER d'un d10 de soin (`ouvrirLeDeDuSoin`) : l'acte en attente s'applique avec le dé tombé. CRB 038 l.19 ; LDB 10 l.184 */
const reprendreLeSoin: CascadeApplier = (get, set, step) => {
  const soin = step.meta?.soinEnAttente;
  const de = step.de?.result?.total;
  if (!soin || de === undefined) return;
  if ('mode' in soin) appliquerLeSoin(get, set, soin, de);
  else appliquerLaPasse(get, set, soin, de);
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const GENRES_D_ETAPE = ['maladresseDeSoin', 'blessuresDeChirurgie', 'soinDuRound'] as const;
export const TABLES = {
  appliers: {
    maladresseDeSoin: reprendreLeSoin,
    blessuresDeChirurgie: reprendreLeSoin,
    soinDuRound: () => undefined,
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    poursuivreLOperation: (get, set) => poursuivreLOperation(get, set),
    poserLaPeineDeReeducation,
    suivreLaPasse,
  },
} satisfies FragmentDeTables;
