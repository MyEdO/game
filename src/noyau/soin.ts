/**
 * LE SOIN DÉCLARÉ (`pendingHeal`) : le soigneur, le Test qu'il jette et l'objet qu'il engage, Bandages ou remède
 * (LDB 09 l.255-261 ; LDB 74 l.41 ; LDB 67 l.13 ; LDB 12), lus à l'identique par l'ouverture, les réglages
 * `soins.soigneur`/`soins.test`/`soins.fourniture`, le résolveur (`FLOWS.soins`, `jetValider('soins')`) et la fenêtre
 * (`fenetreDuSoin`). PUR.
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Combatant, Trauma } from '../engine/types';
import type { SupportDetail } from '../engine/skills';
import { peutTenter, testValue } from '../engine/skills';
import {
  actePanse,
  actesDeSoinOfferts,
  libelleDeLActe,
  difficulteDuSoin,
  IDS_DU_TEST_DE_SOIN,
  raisonDeModeDeSoinEnCombat,
  refusDuTestDeSoin,
  soinDOuverture,
  TESTS_DE_SOIN,
  type HealMode,
  type TestDeSoin,
  BANDAGES,
  soinSansTest,
  isHealable,
  testDeSoinDe,
} from '../engine/healing';
import { t } from '../i18n';
import { bonusDe } from '../engine/characteristics';
import { cibleDe, cibleMesuree, ISSUE_AVANT_LE_JET, probabiliteDeReussite } from '../engine/tests';
import { maxBy } from '../engine/pick';
import { itemLabel } from '../engine/items/don';
import { objetDuTrapping } from '../engine/items/gabarit';
import type { Flow } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { PendingHeal } from './pendings/soin';
import type { IdDeHerosPlace } from './designations';
import { gesteDuReglage, type ChoixNomme } from './reglages';
import { rollLine, type RollLineParts, type RollLineSpec } from './ligneDeJet';
import { actorIn, porteurParId } from './monde/combatants';
import { libelleDuSoin } from './jetsEnVue';
import { libelleDuReglage } from './libelles';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  exigeUnChirurgien,
  bandagesRepris,
  parametresDuSoin,
  patientDe,
  patientDuSoin,
  poseurDeBandage,
  refusDeLActeALInfirmerie,
  remedeDuSoin,
  soinDeLActe,
  testDuPraticien,
  TESTS_DE_L_INFIRMERIE,
  traitementEnCours,
  type ActeOperatoire,
  type EtatDesPatients,
  type MedicNpc,
} from './acteDeSoin';
import { auChevetDe, estUnRemede, porteursDuSoin, refusDAdministrer, remedeDe, remedesPour, type Remede } from './remede';
import { porteurDeLObjet } from './monde/carrier';
import { conditionsTenues } from './soldeDuJet';
import { bourseDeLaCotisation } from './bourseFlow';
import { surgeryTraumas, recoverableTraumas } from '../engine/trauma';
import { type Money } from '../engine/money';
import { nomDe } from '../engine/nom';

/** Valeur, Difficulté et ligne du Test de soin `test` d'un soigneur combattant ; Guérison : Soutien `support` fondu
 *  (LDB 12). Lu par l'ouverture en combat et par les réglages `soins.test`/`soins.mode`. */
export function jetDuSoigneur(soigneur: Combatant, test: TestDeSoin, mode: HealMode, patient: Combatant, whenHolds: RollLineSpec['whenHolds'], cat: CatalogueDeLaPartie['catalogue'], support?: SupportDetail, remede?: Flow): { skillValue: number; difficulty: PendingHeal['difficulty']; ligne: RollLineParts } {
  const ids = IDS_DU_TEST_DE_SOIN[test];
  const soutien = test === 'guerison' ? support : undefined;
  const skillValue = testValue(soigneur, ids, undefined, cat) + (soutien?.bonus ?? 0);
  const difficulty = difficulteDuSoin(test, mode, cat, patient, remede);
  return { skillValue, difficulty, ligne: rollLine({ actor: soigneur, test: ids, difficulty, valeur: skillValue, soutien, whenHolds }, cat) };
}

/** La voie d'un Test de soin que `soigneur` prend pour administrer `remede` à `patient` : la plus sûre (`probabiliteDeReussite`) ; `null` :
 *  aucune. */
function voieDuRemede(soigneur: Combatant, remede: Remede, patient: Combatant, whenHolds: RollLineSpec['whenHolds'], cat: CatalogueDeLaPartie['catalogue']): TestDeSoin | null {
  const voies = TESTS_DE_SOIN.filter((test) => refusDuTestDeSoin(soigneur, 'remede', { test, bandages: false, remede: remede.flow }, patient, cat) === null);
  return maxBy(voies, (test) => probabiliteDeReussite(cibleDe(jetDuSoigneur(soigneur, test, 'remede', patient, whenHolds, cat, undefined, remede.flow).ligne), undefined, cat))?.item ?? null;
}

/** Ce qu'un soigneur combattant déclare à l'ouverture d'un soin : l'acte, son Test et l'objet engagé. Son siège n'engage que
 *  l'objet de son combattant, et seulement sous un Test ; `null` : l'acte attend qu'on l'engage (`refusDeLaFourniture`). */
export interface OuvertureDuSoin { mode: HealMode; test: TestDeSoin; fourniture: string | null; remede?: Flow }
export const estUneOuverture = (o: OuvertureDuSoin | RaisonDuRefus): o is OuvertureDuSoin => 'mode' in o && 'fourniture' in o;

type EtatDuCombat = EtatDesPatients & Partial<Pick<Jeu, 'medic' | 'suspendedCascades'>>;

/** Ce que `soigneur` ouvre par l'acte `mode` sur `patient` en combat, ou pourquoi il ne l'ouvre pas. */
export function ouvertureDeLActe(s: EtatDuCombat, soigneur: Combatant, mode: HealMode, patient: Combatant): OuvertureDuSoin | RaisonDuRefus {
  const cat = catalogueDu(s);
  const remedes = mode === 'remede' ? remedesPour(s, porteursDuSoin(s, soigneur, patient), patient) : [];
  const duPatient = raisonDeModeDeSoinEnCombat(patient, mode, cat, remedes.length > 0);
  if (duPatient) return duPatient;
  if (mode === 'remede') {
    const refus = remedes.map((r) => refusDAdministrer(s, soigneur, r, patient));
    if (!refus.includes(null)) return refus[0]!;
    const sien = remedes.find((r, i) => refus[i] === null && r.porteur.id === soigneur.id && testDeSoinDe(r.flow));
    const test = sien && voieDuRemede(soigneur, sien, patient, conditionsTenues(s), cat);
    return sien && test ? { mode, test, fourniture: sien.item.uid, remede: sien.flow } : { mode, test: 'dexterite', fourniture: null };
  }
  const soin = soinDOuverture(soigneur, mode, patient, cat);
  if (!soin) return garanti(refusDuTestDeSoin(soigneur, mode, { test: 'guerison', bandages: false }, patient, cat), mode, 'refus du soin');
  const engage = soin.bandages && !soinSansTest(soin.test, cat, null, mode);
  return { mode, test: soin.test, fourniture: (engage && objetDuTrapping(soigneur, BANDAGES)?.uid) || null };
}

/** Le premier acte que `soigneur` ouvre sur `patient` en combat (`ouvertureDeLActe`), à défaut ce qui le ferme : le refus du
 *  premier acte qui traite ce que le patient porte, sinon celui des Blessures. Verdict UNIQUE du geste `ouvrirLaGuerison`,
 *  du ciblage et de l'offre de la barre. */
export function ouvertureDuSoin(s: EtatDuCombat, soigneur: Combatant, patient: Combatant): OuvertureDuSoin | RaisonDuRefus {
  const refus: RaisonDuRefus[] = [];
  for (const mode of actesDeSoinOfferts(catalogueDu(s))) {
    const o = ouvertureDeLActe(s, soigneur, mode, patient);
    if (estUneOuverture(o)) return o;
    refus.push(o);
  }
  return refus.find((r) => r.motif !== 'rienATraiter' && r.motif !== 'soinHorsCombat') ?? refus[0];
}

/** `patient` porte-t-il ce qu'un acte de soin traite, un remède de `soigneur` ou le sien compris (`isHealable`) ? */
export const estSoignable = (s: EtatDuCombat, soigneur: Combatant, patient: Combatant): boolean =>
  isHealable(patient, catalogueDu(s), remedesPour(s, porteursDuSoin(s, soigneur, patient), patient).length > 0);

/** Pourquoi l'objet d'uid `uid` ne peut être engagé dans le soin en cours (`null` : retirer celui qui l'est), `null` s'il le
 *  peut : des Bandages là où l'acte panse, un remède que son soigneur peut administrer au patient. En combat, seuls ceux du
 *  soigneur et du patient sont au contact. La propriété (seul le siège du porteur déclare) est jugée par la route du réglage
 *  `soins.fourniture` (`netOwnership`). VERDICT UNIQUE du geste, de la fenêtre et de la clôture. LDB 74 l.41 ; LDB 67 l.13 */
export function refusDeLaFourniture(s: EtatDesPatients & Pick<Jeu, 'pendingHeal'>, uid: string | null): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const ph = garanti(s.pendingHeal, uid ?? undefined, 'soin de la fourniture');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (uid == null) {
    if (ph.mode === 'remede') return { motif: 'remedeAEngager' };
    if (soinSansTest(ph.test, cat, ph.roll, ph.mode)) return { motif: 'bandageAEngager' };
    return ph.test === 'dexterite' ? { motif: 'bandagesConditionDeLaDexterite' } : null;
  }
  const patient = patientDuSoinEnCours(s, ph);
  const porteurId = porteurDeLObjet(s, uid) ?? '';
  const porteur = s.battle ? actorIn(s as Jeu, porteurId) : porteursDuSoin(s, null, patient).find((c) => c.id === porteurId);
  const item = porteur?.items?.find((i) => i.uid === uid);
  if (!porteur || !item) return { motif: 'objetSansPorteur' };
  if (s.battle && porteur.id !== ph.healerId && porteur.id !== ph.targetId) return { motif: 'fournitureHorsContact' };
  if (ph.mode !== 'remede') return actePanse(ph.mode, cat) && item.trappingId === BANDAGES ? null : { motif: 'fournitureSansEffet' };
  const remede = remedeDe(s, porteur, item, patient);
  if (!estUnRemede(remede)) return remede;
  const soigneurs = s.battle ? [actorIn(s as Jeu, ph.healerId)] : auChevetDe(s, patient.id);
  const refus = soigneurs.flatMap((c) => (c ? [refusDAdministrer(s, c, remede, patient)] : []));
  return refus.includes(null) ? null : refus[0] ?? { motif: 'patientIntrouvable' };
}

/** Le soin en cours une fois l'objet d'uid `uid` engagé (`refusDeLaFourniture` l'admet). Sous un remède, le Test, sa valeur, sa
 *  Difficulté et sa ligne sont les siens ; à l'infirmerie, son soigneur aussi. */
export function soinSousLaFourniture(s: EtatDesPatients & Pick<Jeu, 'pendingHeal' | 'medic'>, uid: string | null): PendingHeal {
  const ph = garanti(s.pendingHeal, uid ?? undefined, 'soin de la fourniture');
  if (ph.mode !== 'remede') return { ...ph, fourniture: uid };
  if (!s.battle) return soinDeLActe(s, 'remede', uid);
  const soigneur = garanti(actorIn(s as Jeu, ph.healerId), ph.healerId, 'soigneur combattant');
  const patient = patientDuSoinEnCours(s, ph);
  const remede = garanti(remedeDuSoin(s as Jeu, { ...ph, fourniture: uid }), uid ?? undefined, 'remède engagé');
  const test = garanti(voieDuRemede(soigneur, remede, patient, conditionsTenues(s), catalogueDu(s)), uid ?? undefined, 'Test du remède');
  return { ...ph, fourniture: uid, ...soinDuTest(s, soigneur, test, 'remede', patient, ph.support, remede.flow) };
}

/** Les champs du soin en attente que fixe le Test `test` d'un soigneur combattant (`jetDuSoigneur`). */
export function soinDuTest(s: EtatDesPatients, soigneur: Combatant, test: TestDeSoin, mode: HealMode, patient: Combatant, support?: SupportDetail, remede?: Flow): Pick<PendingHeal, 'test' | 'skillValue' | 'difficulty' | 'ligne' | 'target' | 'clamped'> {
  const jet = jetDuSoigneur(soigneur, test, mode, patient, conditionsTenues(s), catalogueDu(s), support, remede);
  return { test, ...jet, clamped: undefined, ...cibleMesuree(jet.ligne) };
}

/** Le soin que `soigneur` ouvre sur `patient` en combat (`ouvertureDuSoin`), avant son jet. */
export function soinOuvert(s: EtatDesPatients, soigneur: Combatant, patient: Combatant, { mode, test, fourniture, remede }: OuvertureDuSoin): PendingHeal {
  return {
    healerId: soigneur.id, healerName: nomDe(soigneur), targetId: patient.id, mode, intBonus: bonusDe(soigneur, 'intelligence', undefined, catalogueDu(s)),
    fourniture, roll: null, ...ISSUE_AVANT_LE_JET, ...soinDuTest(s, soigneur, test, mode, patient, undefined, remede),
  };
}

/** Le soin de combat en cours passé à l'acte `mode` (`refusDuModeDuSoin` l'admet). CRB 038 l.31 */
export function soinSousLActe(s: EtatDuCombat & Pick<Jeu, 'pendingHeal'>, mode: HealMode): PendingHeal {
  const ph = garanti(s.pendingHeal, mode, 'soin de l’acte');
  const soigneur = garanti(actorIn(s as Jeu, ph.healerId), ph.healerId, 'soigneur combattant');
  const patient = patientDuSoinEnCours(s, ph);
  const ouverture = rouvreLeSoin(ph.mode, mode) ? ouvertureDeLActe(s, soigneur, mode, patient) : null;
  const { test, fourniture, remede } = ouverture && estUneOuverture(ouverture) ? ouverture
    : { test: ph.test, fourniture: bandagesRepris(s, mode, ph.fourniture, catalogueDu(s)), remede: parametresDuSoin(s as Jeu, ph).remede };
  return { ...ph, mode, fourniture, ...soinDuTest(s, soigneur, test, mode, patient, ph.support, remede) };
}

/** Le patient du soin en cours (`patientDuSoin`). */
const patientDuSoinEnCours = (s: EtatDesPatients, ph: PendingHeal): Combatant => garanti(patientDuSoin(s as Jeu, ph.targetId), ph.targetId, 'patient du soin');

/** Pourquoi le Test `test` est refusé au soin en cours, `null` s'il s'offre. VERDICT UNIQUE du réglage `soins.test` et de la fenêtre. */
export function refusDuTestDuSoin(s: EtatDesPatients & Pick<Jeu, 'pendingHeal'>, test: TestDeSoin): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, test, 'soin du Test');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  const patient = patientDuSoinEnCours(s, ph);
  return refusDuTestDeSoin(porteurParId(s as Jeu, ph.healerId) ?? null, ph.mode, { ...parametresDuSoin(s as Jeu, ph), test }, patient, catalogueDu(s), s.battle ? undefined : auChevetDe(s, patient.id));
}

/** Pourquoi le héros `soigneurId` ne peut pas prendre le soin en cours, `null` s'il le peut : seuls les héros soignent
 *  à l'infirmerie, avant le jet, hors d'une opération armée (son chirurgien est figé) ; et il doit pouvoir tenter l'acte
 *  (`refusDeLActeALInfirmerie`). VERDICT UNIQUE du réglage `soins.soigneur` et de la fenêtre. */
export function refusDuSoigneur(s: EtatDesPatients & Pick<Jeu, 'pendingHeal' | 'pendingSurgery' | 'medic'>, soigneurId: IdDeHerosPlace): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, soigneurId, 'soin du soigneur');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (s.battle || !s.medic) return { motif: 'soigneurEnCombat' };
  if (s.medic.npc) return { motif: 'soigneurPnj', qui: dataLabel(s.medic.npc.label) };
  if (s.medic.surgery) return { motif: 'operationEnCours' };
  return refusDeLActeALInfirmerie({ ...s, medic: { ...s.medic, soigneurId } }, ph.mode);
}

/** Pourquoi l'acte `mode` est refusé au soin en cours, `null` s'il s'offre : en combat, le patient
 *  (`raisonDeModeDeSoinEnCombat`) puis le Test déclaré (`refusDuTestDeSoin`) ; hors combat, l'infirmerie
 *  (`refusDeLActeALInfirmerie`). VERDICT UNIQUE du réglage `soins.mode`, de son lancer et de la fenêtre. */
export function refusDuModeDuSoin(s: EtatDesPatients & Pick<Jeu, 'pendingHeal' | 'pendingSurgery' | 'medic'>, mode: HealMode): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, mode, 'soin de l’acte');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (!s.battle) return refusDeLActeALInfirmerie(s, mode);
  const patient = patientDuSoinEnCours(s, ph);
  const cat = catalogueDu(s);
  const soigneur = garanti(actorIn(s as Jeu, ph.healerId), ph.healerId, 'soigneur combattant');
  if (rouvreLeSoin(ph.mode, mode)) {
    const ouverture = ouvertureDeLActe(s, soigneur, mode, patient);
    return estUneOuverture(ouverture) ? null : ouverture;
  }
  return raisonDeModeDeSoinEnCombat(patient, mode, cat, remedesPour(s, porteursDuSoin(s, soigneur, patient), patient).length > 0)
    ?? refusDuTestDeSoin(soigneur, mode, parametresDuSoin(s as Jeu, { ...ph, mode }), patient, cat);
}

/** Les actes qui ne partagent pas leur Test avec les autres : y entrer ou en sortir rouvre le soin (`ouvertureDeLActe`). */
const ACTES_A_PART: readonly HealMode[] = ['bandage', 'remede'];
/** Passer de l'acte `de` à l'acte `vers` rouvre-t-il le soin ? CRB 038 l.31 ; LDB 67 l.13 */
const rouvreLeSoin = (de: HealMode, vers: HealMode): boolean => de !== vers && (ACTES_A_PART.includes(de) || ACTES_A_PART.includes(vers));

/** Les options de l'objet engagé dans le soin `ph` : aucun, puis chaque objet que l'acte emploie, d'un porteur en jeu (un héros, le soigneur, le patient) : ses
 *  Bandages là où l'acte panse, ses remèdes pour le patient (`remedesPour`) ; vide sans un seul objet. */
function fournituresOffertes(s: Jeu & Partial<CatalogueDeLaPartie>, ph: PendingHeal): ChoixNomme<string>['options'] {
  const cat = catalogueDu(s);
  const patient = patientDuSoinEnCours(s, ph);
  const porteurs = (s.battle?.combatants ?? auChevetDe(s, patient.id)).filter((c) => c.kind === 'heros' || c.id === ph.healerId || c.id === ph.targetId);
  const objets = ph.mode === 'remede'
    ? remedesPour(s, porteursDuSoin(s, actorIn(s, ph.healerId) ?? null, patient), patient).map((r) => ({ uid: r.item.uid, libelle: t('heal.fournitureDe', { objet: itemLabel(r.item, cat), name: nomDe(r.porteur) }) }))
    : actePanse(ph.mode, cat) ? porteurs.flatMap((c) => {
      const bandages = objetDuTrapping(c, BANDAGES);
      return bandages ? [{ uid: bandages.uid, libelle: t('heal.fournitureDe', { objet: itemLabel(bandages, cat), name: nomDe(c) }) }] : [];
    }) : [];
  if (!objets.length) return [];
  const refus = (uid: string | null) => (uid === ph.fourniture ? null : refusDeLaFourniture(s, uid));
  return [{ valeur: null, libelle: t('heal.sansFourniture'), refus: refus(null) }, ...objets.map(({ uid, libelle }) => ({ valeur: uid, libelle, refus: refus(uid) }))];
}

/** Les objets que le soin `ph` peut engager à la place du sien (`fournituresOffertes`). */
export const objetsAEngager = (s: Jeu & Partial<CatalogueDeLaPartie>, ph: PendingHeal): string[] =>
  fournituresOffertes({ ...s, pendingHeal: ph }, ph).flatMap(({ valeur, refus }) => (valeur !== null && !refus && valeur !== ph.fourniture ? [valeur] : []));

/** La fenêtre du soin en données : le patient, le soigneur, l'acte, le Test et l'objet engagé (réglages
 *  `soins.soigneur`, `soins.mode`, `soins.test`, `soins.fourniture`), chaque option avec sa raison de refus, un Test hors de
 *  l'acte ou de son objet n'en étant pas une, et le Round du
 *  traitement qui en dure plusieurs (`traitementEnCours`) ; `null` sans soin en attente. Les soigneurs offerts : à l’infirmerie sans PNJ, ceux qui soignent le patient (`auChevetDe`) et peuvent tenter un des `TESTS_DE_L_INFIRMERIE` ; les
 *  objets offerts : `fournituresOffertes`. PUR. */
export function fenetreDuSoin(s: Jeu & Partial<CatalogueDeLaPartie>): { patientId: string; soigneur: ChoixNomme<IdDeHerosPlace> | null; mode: ChoixNomme<HealMode>; test: ChoixNomme<TestDeSoin>; fourniture: ChoixNomme<string> | null; traitement: { n: number; sur: number } | null } | null {
  const ph = s.pendingHeal;
  if (!ph) return null;
  const fournitures = fournituresOffertes(s, ph);
  const traitement = traitementEnCours(s, ph);
  const chevet = s.battle || !s.medic || s.medic.npc ? [] : auChevetDe(s, ph.targetId);
  const soigneurs = chevet.filter((h) => poseurDeBandage(h, chevet, ph.mode, catalogueDu(s)) || (ph.mode === 'remede' && peutTenter(h, {}, catalogueDu(s))) || TESTS_DE_L_INFIRMERIE.some((test) => peutTenter(h, IDS_DU_TEST_DE_SOIN[test], catalogueDu(s))));
  return {
    patientId: ph.targetId,
    soigneur: soigneurs.length ? {
      geste: gesteDuReglage('soins', 'soigneur'), libelle: libelleDuReglage('soins', 'soigneur', catalogueDu(s)), choisie: ph.healerId,
      options: soigneurs.map((h) => ({ valeur: h.id, libelle: nomDe(h), refus: h.id === ph.healerId ? null : refusDuSoigneur(s, h.id) })),
    } : null,
    mode: {
      geste: gesteDuReglage('soins', 'mode'), libelle: libelleDuReglage('soins', 'mode', catalogueDu(s)), choisie: ph.mode,
      options: actesDeSoinOfferts(catalogueDu(s)).map((mode) => ({ valeur: mode, libelle: libelleDeLActe(mode, catalogueDu(s)), refus: refusDuModeDuSoin(s, mode) })),
    },
    test: {
      geste: gesteDuReglage('soins', 'test'), libelle: libelleDuReglage('soins', 'test', catalogueDu(s)), choisie: ph.test,
      options: TESTS_DE_SOIN.map((test) => ({ valeur: test, libelle: libelleDuSoin(test, catalogueDu(s), ph.roll, ph.mode), refus: test === ph.test ? null : refusDuTestDuSoin(s, test) }))
        .filter((o) => o.refus?.motif !== 'testHorsDuRemede'),
    },
    fourniture: fournitures.length ? {
      geste: gesteDuReglage('soins', 'fourniture'), libelle: libelleDuReglage('soins', 'fourniture', catalogueDu(s)), choisie: ph.fourniture, options: fournitures,
    } : null,
    traitement: traitement && traitement.sur > 1 ? { n: traitement.n, sur: traitement.sur } : null,
  };
}

/** L'infirmerie ouverte hors combat : son `patient`, chaque plaie qui y attend une opération et l'acte qui la traite ; le
 *  praticien qui la tient (`null` : les héros se soignent entre eux), le Test qu'il jette et sa valeur ; pour chaque acte
 *  offert, ce qu'il exige (son Test, ou le Talent d'un chirurgien ; `null` d'un objet, qui dit son propre Test) et son tarif ; ce que les bourses qui paient tiennent.
 *  `null` sans infirmerie ouverte. PUR. */
export function infirmerieEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): {
  patient: Combatant;
  plaies: { plaie: Trauma; acte: ActeOperatoire }[];
  praticien: { nom: MedicNpc['label']; test: string; valeur: number | null } | null;
  actes: ReadonlyMap<HealMode, { exige: string | null; prix: Money | null }>;
  bourse: Money;
} | null {
  const m = s.medic, cat = catalogueDu(s);
  const patient = m && !s.battle ? patientDe(s, m.patientId) : undefined;
  if (!m || !patient) return null;
  const test = testDuPraticien(patient, cat);
  return {
    patient,
    plaies: [...surgeryTraumas(patient).map((plaie) => ({ plaie, acte: 'chirurgie' as const })), ...recoverableTraumas(patient).map((plaie) => ({ plaie, acte: 'reeducation' as const }))],
    praticien: m.npc ? { nom: m.npc.label, test: libelleDuSoin(test, cat), valeur: (test === 'guerison' ? m.npc.skill.value : m.npc.soinAnimal) ?? null } : null,
    actes: new Map(actesDeSoinOfferts(cat).map((acte) => [acte, { exige: acte === 'remede' ? null : exigeUnChirurgien(acte) ? t('medic.chirurgie') : libelleDuSoin(test, cat), prix: m.npc?.acts.find((a) => a.act === acte)?.montant ?? null }])),
    bourse: bourseDeLaCotisation(s, m.npc?.portee),
  };
}
