/**
 * INFIRMERIE : son ouverture, ses choix (patient, acte, plaie), sa validation, qui ouvre l'étape du soin
 * (`etapeDuSoin.ts`), et sa sortie ; les conséquences du soin joué, en combat comme hors de lui, et l'opération étendue que
 * ses passes mènent (`medic.surgery`) ; les soins joués d'office. Les règles vivent dans `engine/healing` et `engine/trauma`.
 * Un acte payant (PNJ `medicalAid`, LDB 75) se débite quand il se joue.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal } from '../engine/journal';
import { entreeDeGeste } from '../engine/journal';
import { testDeRegle } from '../engine/reglesChiffrees';
import { locationLabel, type Combatant } from '../engine/types';
import { dataLabel } from '../data/schemas/dataLabel';
import type { IdDePlaieDeLOperation, IdDePatient } from './designations';
import { garanti } from '../lib/garanti';
import { valeurLiee } from '../engine/formule';
import { applyOps } from '../engine/ops';
import type { PlayerText } from '../i18n/playerText';
import type { CascadeApplier } from './cascade';
import type { Cloture } from './pendings/cloture';
import { estJete, isDoubleRoll, ISSUE_AVANT_LE_JET, jetPose, type JetPose } from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import { hasCondition } from '../engine/conditions';
import { poserLEtat, releaseConditionLocks } from '../engine/poseDesEtats';
import { enPlusParNiveau } from '../engine/combatFeatures/talents';
import { panserLaPlaie, traiterUneInfectionDePlaie } from '../engine/plaiesOuvertes';
import { avecLesDus } from './maladiesALaPorte';
import { inciserLeSymptome } from '../engine/cycleDesMaladies';
import { traiterLaMaladie } from '../engine/disease';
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
  retraitParSoins,
  type HealMode,
  type ActeDEtat,
  libelleDeLActe,
} from '../engine/healing';
import { solderLesCritiques } from '../engine/suiviDesCritiques';
import { extractionDe, removeSurgicalTrauma, recoverDisabledLimb, treatTrauma, MARQUE_DE_CONVALESCENCE } from '../engine/trauma';
import { receiveMedicalAid } from '../engine/evolutionDesTraumas';
import { t } from '../i18n';
import { payFromGroup } from './bourseFlow';
import { montrerLEchec, touchActors } from './combatOrParty';
import { passerLeTestSansObjet, passerLEtapeCourante, reprendreLaPile, runCascadeImmediate } from './piloteDeCascade';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { suspendActiveCascade } from './cascade';
import { avecLesSoigneursDuRound, infirmerieDuRound, roundOuvertAuxSoins, testDeSortie } from './sortieDeLEtat';
import type { ChoixNomme } from './reglages';
import { libelleDuParametre } from './libelles';
import { bus, EVT } from './bus';
import { entiteDAction, prolonger } from './combatLog';
import { bandesDesJoueurs, tenantPresent, tenuParUnHumain, seatOwns, worldSeat } from './sieges';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { finishPlayerAction, openContractionCascade } from './combat/finDeCombat';
import { instantaneAvantLeCoup } from './combat/critique';
import { perdreDesBlessures } from './combat/critiquesDuCoup';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { idDansLaSequence, openChoice } from './rollSeam';
import { pushDie } from './etapesSansTest';
import { surfaceDuChoix } from './surfaceDesJets';
import { cloturer, comptePorteursDeSuite, confierAuGeste } from './effets/suites';
import { gesteOuvert } from './effets/gesteHorsCascade';
import { drainPendingLog } from './effets/journal';
import { lierLaSuite } from './effets/ops';
import { MAIN_RENDUE } from './effets/marche';
import { TIME_COST } from '../engine/timeCost';
import {
  cibleDeLOperation,
  estOperation,
  patientDe,
  patientDuSoin,
  plaiesDeLOperation,
  remedeDuSoin,
  refusDeLActeALInfirmerie,
  refusDuPatient,
  soinDeLActe,
  soinDeLInfirmerie,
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
import { etapeDuSoin, ouvrirLeSoin, SOIN_KIND } from './etapeDuSoin';
import type { SoinDeclare, SoinJoue } from './pendings/soin';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { ActionsDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import { nomDe } from '../engine/nom';
import { COND } from '../engine/etatsNommes';
import { entrepris } from './gardesDuTest';
import { refermer } from './stateFields';
import { extendedTestStep } from '../engine/testEtendu';
import type { GestesDe } from './classesDesActions';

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
 *  (`infirmerieDuRound`), et l'acte de l'État du Test de sortie, sinon d'un État du patient, y est choisi d'avance. */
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
  set({ medic: { ...medic, ...(acte ? { acte } : {}) } });
}

/** Les Blessures Critiques que le choix `infirmerie.plaie` ouvre (`plaiesDeLOperation`), chacune nommée avec sa
 *  Localisation. PUR. */
export function plaiesNommees(s: Jeu): { uid: IdDePlaieDeLOperation; libelle: string }[] {
  const patientId = s.medic?.patientId;
  const patient = patientDe(s, patientId ?? null);
  return patient ? plaiesDeLOperation(s).map((p) => ({ uid: p.uid, libelle: t('medic.plaie', { plaie: p.label, localisation: locationLabel(p.location, patient.bodyShape) }) })) : [];
}

/** Applique la passe jetée `ps` de l'opération étendue en cours, ou l'opération que son seul Test juge
 *  (`opererEnUnTest`). Le DR se cumule (LDB 12 l.170-185) dans `medic.surgery` avant toute conséquence, puis le Round de la
 *  passe et sa suite se jouent (`poursuivreLOperation`, LDB 12 l.172).
 *  - `chirurgie` : chaque passe inflige 1 Hémorragie et 1d10 PB par `perdreDesBlessures`, à la Localisation de la
 *    plaie opérée, le Corps pour une opération interne (LDB 10 l.182 ; #5173 c.7261759180 Q2, valeur maison).
 *  - `reeducation` (LDB 18 l.120/179), ou une extraction (`extractionDe`, RM 31 l.33) : la seule suite d'un échec
 *    (`resolveSoinDEtat`, LDB 09 l.263).
 *  Une Blessure critique létale ouvre le Destin du patient (`finalizeHeroDeath`) : la passe s'arrête là, et sa suite se
 *  joue à sa résolution (`suivreLaPasse`, `fermerLOperationDuMourant`).
 *  `de` : le d10 tombé, de la Maladresse ou des Blessures de la passe (`ouvrirLeDeDuSoin`). */
function appliquerLaPasse(get: Get, set: Set, ps: SoinJoue, de?: number): void {
  const m = garanti(get().medic, ps.targetId, 'infirmerie de la passe');
  const sg = m.surgery;
  if (!sg) return opererEnUnTest(get, set, ps, de);
  const { sl } = ps;
  const roll = garanti(ps.roll, ps.healerId, 'jet de la passe');
  // LDB 12 l.170-185 ; CRB 076 l.111
  const { total: cum, echoue } = extendedTestStep(sg.cumDR, { success: ps.success, sl, isDouble: isDoubleRoll(roll) }, sg.drCible, getTestPolicy(get().catalogue));
  set({ medic: { ...m, surgery: { ...sg, cumDR: cum, ...(echoue && !cum ? { rompue: true } : {}), last: { roll, sl } } } });
  const patient = patientDe(get(), m.patientId);
  if (!patient) return fermerLOperation(get, set);
  const extraction = extractionDe(patient, sg.traumaUid, get().catalogue);
  const passe = { sorte: 'etendu', test: sg.kind, porteur: sg.healerName, objet: nomDe(patient), cumul: cum, cible: sg.drCible } as const;
  const log: EntreeDuJournal[] = [echoue && passe.test === 'reeducation' ? { ...passe, test: passe.test, echoue: true } : passe]; // CRB 076 l.113 ; CRB 038 l.88
  const avant = comptePorteursDeSuite(get());
  if (!passeQuiBlesse(patient, sg, get().catalogue)) {
    // CRB 038 l.19+142+192
    if (!ps.success) {
      const { catalogue, gameTime } = get();
      log.push(...avecLesDus(get, set, (ouvrir) => resolveSoinDEtat(patient, 'reeducation', sl, false, { test: ps.test, bandages: false, roll }, catalogue, ps.intBonus, ouvrir, dayIndex(gameTime), de, crochetsDeBlessure(get, set).onPerteHorsCoup))); // LDB 09 l.263
    }
  } else { // LDB 10 l.182
    const avantLaPasse = instantaneAvantLeCoup(patient);
    const { catalogue } = get();
    log.push(...poserLEtat(patient, COND.hemorragique, 1, catalogue, { auteur: null }));
    const plaie = patient.traumas?.find((x) => x.uid === sg.traumaUid);
    perdreDesBlessures(get, set, patient, { blessures: garanti(de, patient.id, 'dé de Blessures de la passe'), lieu: plaie?.location ?? 'corps', auteur: null, mitigation: 'sans' }, log, avantLaPasse); // #5173 c.7261759180 Q2
  }
  finishPlayerAction(get, set, { auteur: sg.healerId }, log, 'soin');
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'suivreLaPasse', minutes: extraction?.minutes ?? TIME_COST.combatRound }]);
}

/** L'opération que juge son seul Test, sans cumul : le verdict suffit, y compris à 0 DR. CRB 038 l.19+27+80-84+88 */
function opererEnUnTest(get: Get, set: Set, ps: SoinJoue, de?: number): void {
  const { catalogue } = get();
  const patient = patientDe(get(), ps.targetId);
  if (!patient || patient.dead) return;
  const log: EntreeDuJournal[] = [{ sorte: 'chirurgie', phase: 'operation', soignant: ps.healerName, patient: nomDe(patient), reussie: ps.success }];
  if (ps.success) {
    reparerLaPlaie(get, patient, ps.plaie, log);
    log.push(...panserLaPlaie(patient)); // CRB 038 l.31
    log.push(...receiveMedicalAid(patient), ...releaseConditionLocks(patient, 'medicalAid', catalogue));
  } else if (de !== undefined) {
    maladresseDeSoin(patient, de, log, catalogue);
  }
  finishPlayerAction(get, set, { auteur: ps.healerId }, log, 'soin');
}

/** La passe de l'opération étendue `sg` sur `patient` lui inflige-t-elle Hémorragie et Blessures ? Ni la rééducation, ni
 *  l'extraction. LDB 10 l.182 ; LDB 18 l.120, l.179 ; RM 31 l.33 */
const passeQuiBlesse = (patient: Combatant, sg: NonNullable<MedicState['surgery']>, cat: Catalogue): boolean =>
  sg.kind !== 'reeducation' && !extractionDe(patient, sg.traumaUid, cat);

/** Le Round de la passe écoulé (LDB 12 l.172), ou ses `minutes` (RM 31 l.33), puis l'opération poursuivie (`poursuivreLOperation`) ; rien quand
 *  le Destin du patient l'a fermée (`fermerLOperationDuMourant`), et après lui tant qu'il attend. */
function suivreLaPasse(get: Get, set: Set, { minutes }: Pick<Extract<Cloture, { verbe: 'suivreLaPasse' }>, 'minutes'>): void {
  if (!get().medic?.surgery) return;
  if (gesteOuvert(get())) return confierAuGeste(set, [{ verbe: 'suivreLaPasse', minutes }]);
  cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes }, { verbe: 'poursuivreLOperation' }]);
}

/** Ferme l'opération en cours (`retirerLOperation`) : le cumul du Test étendu est perdu (LDB 12 l.170-174), dit au journal. */
function fermerLOperation(get: Get, set: Set): void {
  get().ecrireAuJournal({ sorte: 'chirurgie', phase: 'interruption', soignant: retirerLOperation(get, set).healerName });
}

/** Retire l'opération en cours, sans rien dire au journal, et la rend. */
function retirerLOperation(get: Get, set: Set): NonNullable<MedicState['surgery']> {
  const m = garanti(get().medic, 'medic', 'infirmerie de l’opération fermée');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération fermée');
  set({ medic: { ...m, surgery: undefined } });
  return sg;
}

/** L'opération après le Round de sa passe : fermée quand le patient est mort ou absent, ou le chirurgien d'une fiche
 *  mort, Inconscient ou absent ; réussie à la cible atteinte ; sinon, sa reprise s'offre parmi les actes immédiats
 *  (`acteDeLInfirmerie`). Un patient Inconscient
 *  ne ferme rien (LDB 10 l.182).
 *  - Chirurgie réussie : Blessure Critique réparée, verrous d'État « par Chirurgie » levés, Test d'infection du PATIENT
 *    (LDB 10 l.182) en ÉTAPE de cascade INFLUENÇABLE (`openContractionCascade`).
 *  - Rééducation réussie (cible DR 6) : usage du membre rendu + `recoveryPenalty` d'une durée d'horloge PARTAGÉE de
 *    1d10 jours (LDB 18 l.120/179). */
function poursuivreLOperation(get: Get, set: Set): void {
  const m = garanti(get().medic, 'medic', 'infirmerie de l’opération poursuivie');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération poursuivie');
  const patient = patientDe(get(), m.patientId);
  const chirurgien = m.npc ? undefined : patientDe(get(), sg.healerId);
  const chirurgienHorsDEtat = !m.npc && (!chirurgien || chirurgien.dead || hasCondition(chirurgien, COND.inconscient, catalogueDu(get())));
  if (!patient || patient.dead || chirurgienHorsDEtat) return fermerLOperation(get, set);
  if (sg.rompue) return void retirerLOperation(get, set); // CRB 076 l.113
  if (sg.cumDR < sg.drCible) return void set(touchActors(get()));
  const log: EntreeDuJournal[] = [];
  set({ medic: { ...m, surgery: undefined } });
  if (sg.kind === 'reeducation') {
    const { critiqueId, regenerable, penalty, log: recLog } = recoverDisabledLimb(patient, garanti(sg.traumaUid, patient.id, 'membre de la rééducation'));
    log.push(...recLog);
    if (!penalty.length) log.push(...solderLesCritiques(patient, get().catalogue));
    finishPlayerAction(get, set, { auteur: sg.healerId }, log, 'soin');
    if (!penalty.length) return;
    const peine = lierLaSuite(get, set, {
      verbe: 'poserLaPeineDeReeducation', heroId: patient.id, ops: penalty, ...(critiqueId ? { critiqueId } : {}), ...(regenerable ? { regenerable } : {}), label: t('medic.peineDeReeducation'),
      duree: { tire: 'duree-de-la-peine', de: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: 24 * 60 } } },
    });
    if (peine !== MAIN_RENDUE) poserLaPeineDeReeducation(get, set, peine);
    return;
  }
  const extraction = extractionDe(patient, sg.traumaUid, get().catalogue);
  reparerLaPlaie(get, patient, sg.traumaUid, log);
  finishPlayerAction(get, set, { auteur: sg.healerId }, log, 'soin');
  if (!extraction) openContractionCascade(get, set, patient, 'infection-mineure', testDeRegle('blessures-critiques', 'infection-apres-chirurgie', get().catalogue).difficulty, t('medic.afterSurgery'));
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

/** L'opération réussie de la plaie `traumaUid` ; sans elle, celle du premier verrou chirurgical. Une plaie sans attribution ne
 *  libère aucun pion attribué. */
function reparerLaPlaie(get: Get, patient: Combatant, traumaUid: string | undefined, log: EntreeDuJournal[]): void {
  const critiqueId = traumaUid ? patient.traumas?.find((x) => x.uid === traumaUid)?.critiqueId ?? null : undefined;
  if (traumaUid) log.push(...removeSurgicalTrauma(patient, traumaUid, get().catalogue));
  log.push(...releaseConditionLocks(patient, 'surgery', get().catalogue, { critiqueId })); // LDB 18
}

/** « Meurs un autre jour » et la mort du patient `heroId` ferment l'opération dont une passe a ouvert son Destin. LDB 17 l.29-32 */
export function fermerLOperationDuMourant(get: Get, set: Set, heroId: string): void {
  const m = get().medic;
  if (m?.surgery && m.patientId === heroId) fermerLOperation(get, set);
}

/** L'opération étendue que la passe jetée `p` commence, son cumul à zéro. LDB 10 l.182 */
const operationCommencee = (p: SoinDeclare & Pick<JetPose, 'roll' | 'sl'>, kind: ActeOperatoire, drCible: number): NonNullable<MedicState['surgery']> => ({
  kind, difficulty: p.difficulty, healerId: p.healerId, healerName: p.healerName, skillValue: p.skillValue, support: p.support, intBonus: p.intBonus,
  ...(p.plaie ? { traumaUid: p.plaie } : {}), drCible, test: p.test, cumDR: 0, last: { roll: p.roll, sl: p.sl },
});

/** Joue le soin `p`, jeté ou sans Test : l'acte d'un PNJ se paie, DÉPENSE DE GROUPE (arbitrage user 2026-07-20 : « le
 *  groupe peut se cotiser pour payer […] les soins »), une opération en cours l'étant déjà ; puis le d10 que son issue
 *  inflige (`ouvrirLeDeDuSoin`), ou sa conséquence. */
function jouerLeSoin(get: Get, set: Set, p: SoinJoue): void {
  const { medic, battle, catalogue } = get();
  const reprise = !battle && medic?.surgery?.kind === p.mode;
  const montant = battle || reprise ? undefined : medic?.npc?.acts.find((a) => a.act === p.mode)?.montant;
  const paye = montant && payFromGroup(get, set, montant, {
    motif: 'soins', beneficiaires: { [p.targetId]: montant }, source: { libelle: dataLabel(libelleDeLActe(p.mode, catalogue)) },
  }, medic?.npc?.portee);
  if (paye) get().ecrireAuJournal(paye.faits);
  if (estOperation(p.mode) && !reprise) {
    const drCible = cibleDeLOperation(get(), p, p.mode, catalogue);
    if (drCible != null) set({ medic: { ...garanti(get().medic, p.mode, 'infirmerie de l’opération'), surgery: operationCommencee({ ...p, roll: garanti(p.roll, p.healerId, 'jet de l’opération') }, p.mode, drCible) } });
  }
  const operation = estOperation(p.mode) ? get().medic?.surgery : undefined;
  if (operation && passeQuiBlesse(garanti(patientDe(get(), p.targetId), p.targetId, 'patient de l’opération'), operation, catalogue)) return ouvrirLeDeDuSoin(set, 'blessuresDeChirurgie', t('medic.blessuresDeChirurgie'), p);
  if (exigeLeDeDeMaladresse(p, p.mode, catalogue)) return ouvrirLeDeDuSoin(set, 'maladresseDeSoin', t('medic.blessuresDeMaladresse'), p); // CRB 038 l.19, l.27
  conclureLeSoin(get, set, p);
}

/** La conséquence du soin joué `p`, avec le d10 `de` qu'il attendait. */
const conclureLeSoin = (get: Get, set: Set, p: SoinJoue, de?: number): void =>
  (estOperation(p.mode) ? appliquerLaPasse : appliquerLeSoin)(get, set, p, de);

/** APPLIER de l'étape du soin (`etapeDuSoin.ts`) : jeté, ou sans Test. Annulée, ou l'objet à engager absent, elle n'applique
 *  rien ; l'objet engagé disparu entre-temps se refuse, sans dépenser l'Action. */
const appliquerLEtapeDuSoin: CascadeApplier = (get, set, step) => {
  const soin = step.meta?.soin;
  const attendait = step.teste ? !step.result : step.aEngager;
  if (!soin || step.committed || attendait) return;
  if (!step.teste && soin.fourniture !== null && !porteurDeLObjet(get(), soin.fourniture)) return void refuserGesteDuSiege(get, set, { motif: 'objetSansPorteur' });
  jouerLeSoin(get, set, { ...soin, ...(estJete(step.result) ? jetPose(step.result) : { roll: null, ...ISSUE_AVANT_LE_JET }) });
};

/** Les actions que `creerActionsDuMedecin` joue. */
export interface ActionsDuMedecin {
  /** INFIRMERIE (hors combat, noyau/medicFlow) : modale de soins persistante — patients (`fenetreChoisir('infirmerie', …)`),
   *  acte (`fenetreChoisir('infirmerie', 'acte', …)`), que `fenetreValider('infirmerie')` ouvre en étape ; le PNJ payant
   *  s'ouvre par l'effet `medicalAid`. */
  ouvrirLeMedecin: (patientId?: IdDePatient) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLeMedecin: {
    classe: 'invité', qui: (s, siege, [patient]) => {
      const round = roundOuvertAuxSoins(s.pendingCascade);
      return siege === worldSeat(s) || (!!round && round.patientId === patient && seatOwns(s, siege, round.porteurId));
    },
    sujets: [0],
  },
} as const satisfies GestesDe<ActionsDuMedecin>;

export function creerActionsDuMedecin(get: Get, set: Set) {
  return {
    ouvrirLeMedecin: (patientId) => ouvrirLeMedecin(get, set, patientId),
  } satisfies FabriqueDuNoyau;
}

/** Les choix de l'infirmerie (`CorpsDesChoix`) : le patient ; l'acte, sinon le premier qui s'offre (`acteDeLInfirmerie`) ; la
 *  Blessure Critique que vise l'opération à venir (`plaiesDeLOperation`) ; l'abandon de l'opération en cours. */
export function choixDuMedecin(get: Get, set: Set) {
  return {
    infirmerie: {
      patient: (id) => set({ medic: { ...garanti(get().medic, id, 'infirmerie du patient'), patientId: id, acte: undefined, plaie: undefined } }),
      acte: (acte) => set({ medic: { ...garanti(get().medic, acte, 'infirmerie de l’acte'), acte, plaie: undefined } }),
      plaie: (uid) => set({ medic: { ...garanti(get().medic, uid, 'infirmerie de la plaie'), plaie: uid } }),
      abandon: () => fermerLOperation(get, set),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** « Soigner » ouvre l'étape du soin que l'infirmerie tient (`soinDeLInfirmerie`), et la rend une fois jouée. */
export const validationsDuMedecin = (get: Get, set: Set) => ({
  infirmerie: () => ouvrirLeSoin(get, set, garanti(soinDeLInfirmerie(get()) ?? undefined, 'infirmerie', 'acte ouvert de l’infirmerie')),
}) satisfies Partial<ValidationsDeFenetre>;

/** L'infirmerie se ferme hors opération en cours (`MODAL_DEFS.infirmerie.sortieFermee`). Celle d'un Round rend la main à l'étape qu'elle avait mise de côté : le Test de sortie, passé s'il
 *  est devenu sans objet (`passerLeTestSansObjet`), ou l'offre `soinDuRound`, qui se passe. */
export function sortiesDuMedecin(get: Get, set: Set) {
  return {
    infirmerie: () => {
      const { medic, suspendedCascades } = get();
      if (!infirmerieDuRound(get())) return void set(refermer('medic'));
      const parquee = garanti(suspendedCascades[suspendedCascades.length - 1], 'suspendedCascades', 'séquence du Round');
      set({ ...refermer('medic'), suspendedCascades: [...suspendedCascades.slice(0, -1), avecLesSoigneursDuRound(parquee, medic?.soigneursDuRound ?? [])] });
      reprendreLaPile(get, set);
      if (roundOuvertAuxSoins(get().pendingCascade) && !testDeSortie(get())) passerLEtapeCourante(get, set);
      else passerLeTestSansObjet(get, set);
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Ouvre le d10 `kind` que le soin ou la passe `soin` inflige à son patient, qui le porte, derrière l'étape qui l'a joué :
 *  l'acte validé attend sa chute, et la suite avec lui. CRB 038 l.19, l.27 ; LDB 10 l.182 ; MyEdO/game#7770 */
function ouvrirLeDeDuSoin(set: Set, kind: 'maladresseDeSoin' | 'blessuresDeChirurgie', label: PlayerText, soin: SoinJoue): void {
  pushDie(set, { id: `${kind}-${soin.targetId}`, kind, actorId: soin.targetId, label, spec: { n: 1, sides: 10 }, meta: { soinEnAttente: soin, differeLaSuite: true } }, purposeDeLaCascadeEnCours);
}

/** CRB 038 l.19. Le patient ne subit la conséquence du soin qu'une fois, après le d10 éventuel. */
function appliquerLeSoin(get: Get, set: Set, ph: SoinJoue, deMaladresse?: number): void {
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
      const enPlus = ph.healerId === ph.targetId ? enPlusParNiveau(target, 'guerisonEnPlus', st.catalogue) : 0;
      const r = avecLesDus(get, set, (ouvrir) => resolveWoundsHeal(target, ph.intBonus, dr, ph.success, ouvrir, dayIndex(st.gameTime), { ...params, enPlus }, st.catalogue, deMaladresse, perdre));
      log.push(...(r.log.length ? r.log : [{ sorte: 'plaie' as const, issue: 'nonSoignee' as const, nom: nomDe(target) }]));
      if (r.healed > 0 && !st.battle) bus.emit(EVT.ANIM_FLOAT, { to: target.id, text: t('fx.soin', { n: r.healed }), kind: 'soin' });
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
    // LDB 18 l.220 ; CRB 038 l.224+230+240
    case 'traumatisme':
      log.push(...treatTrauma(target, dr, ph.success, st.catalogue), ...suitesDuTest(ph.mode));
      break;
    default:
      ph.mode satisfies 'aideMedicale' | ActeDEtat | ActeOperatoire;
      log.push(...suitesDuTest(ph.mode));
  }
  // LDB 18 l.306-309 ; LDB 46 l.41 ; VDM 10 l.225
  if (ph.success || panse) log.push(...receiveMedicalAid(target), ...releaseConditionLocks(target, 'medicalAid', get().catalogue, { parSonTest: ph.success && ph.mode === 'aideMedicale' }));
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
function finirLeSoin(get: Get, set: Set, ph: SoinJoue, log: EntreeDuJournal[]): void {
  finishPlayerAction(get, set, { auteur: ph.healerId, action: 'soins', vers: ph.targetId }, log, 'soin', false, [ph.healerId, ph.targetId]);
  if (!ph.success) montrerLEchec(get(), ph.healerId);
  const { medic } = get();
  if (medic?.soigneursDuRound) set({ medic: { ...medic, soigneurId: undefined, soigneursDuRound: [...medic.soigneursDuRound, ph.healerId] } });
}

/** Administre le remède engagé dans `ph` au patient `target`. Un Round de traitement avant celui du Test dépense l'Action et
 *  se consigne sur le soigneur (`Combatant.traitement`), comme un Test manqué d'un traitement de plusieurs Rounds. Sinon,
 *  l'objet s'use, sa dose se consigne au patient, et son usage se joue sur lui : la branche du Test de soin, en plus de ce
 *  que ce Test retire de lui-même (`etatDuRemede`), ou l'usage entier d'un objet sans Test de soin. Hors combat, chaque
 *  Round d'un traitement passe à l'horloge. LDB 67 l.13 ; CRB 091 l.9 ; CRB 040 l.5 ; MSRC 07 l.11, MSRC 10 l.65 ; CRB 076 l.113 */
function administrerLeRemede(get: Get, set: Set, ph: SoinJoue, target: Combatant, deMaladresse?: number): void {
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
    if (ph.success && ph.test !== 'metier-empoisonneur') log.push(...receiveMedicalAid(recu), ...releaseConditionLocks(recu, 'medicalAid', st.catalogue)); // LDB 18 l.306-309
    consignerLaDose(get(), recu, item, preparation);
  }
  finirLeSoin(get, set, ph, log);
  const avant = comptePorteursDeSuite(get());
  const recu = attend ? undefined : patientDuSoin(get(), ph.targetId);
  if (recu) {
    runConsumable(get, set, recu, item, { ...(preparation ? { preparation } : {}), ...(noeud && ph.roll !== null ? { soin: issueDeTest(ph, { requis: 0 }, st.catalogue) } : {}) });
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
  return { ...s, medic: { patientId: patient.id, retenus, ...(pris ? { soigneursDuRound: pris } : {}) } };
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
  const sansTest = soinSansTest(soin.test, catalogue, null, acte);
  if (sansTest && soin.fourniture === null) return undefined;
  const etape = garanti(etapeDuSoin(get, soin), acte, 'étape du soin d’office');
  runCascadeImmediate(get, set, [etape], { title: t('fenetre.soins'), purpose: 'test' });
  return { soigneur: soin.healerId, sansTest };
}

/** APPLIER d'un d10 de soin (`ouvrirLeDeDuSoin`) : l'acte en attente s'applique avec le dé tombé. CRB 038 l.19 ; LDB 10 l.182 */
const reprendreLeSoin: CascadeApplier = (get, set, step) => {
  const soin = step.meta?.soinEnAttente;
  const de = step.de?.result?.total;
  if (!soin || de === undefined) return;
  conclureLeSoin(get, set, soin, de);
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const GENRES_D_ETAPE = [SOIN_KIND, 'maladresseDeSoin', 'blessuresDeChirurgie', 'soinDuRound'] as const;
export const TABLES = {
  appliers: {
    [SOIN_KIND]: entrepris(appliquerLEtapeDuSoin),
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
