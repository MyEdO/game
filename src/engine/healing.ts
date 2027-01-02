/**
 * Guérison — Compétence Avancée (Int). Soin de Blessures et retrait d'un État par un Test de soin.
 * Source : LDB 09 l.254-269 (skills.json), LDB 16 l.103-109, LDB 18 l.296.
 * Pur + testé ; ne dépend que de types/conditions (déjà purs).
 */
import { Combatant, DIFFICULTE_PAR_DEFAUT, type Difficulty, type TestIds } from './types';
import type { Flow, FlowTest, FlowTestNode } from './flowCore';
import { infectionsDePlaie, panserLaPlaie, plaiesOuvertesActives } from './plaiesOuvertes';
import { hasSurgery } from './combatFeatures/dispatch';
import { recoveredStacks, stacks, difficulteDeLEtat } from './pionsDEtat';
import { loseWounds, perteSansCritique, syncDerivedConditions } from './conditions';
import { reprendreConnaissance, hasSurgeryLockedCondition, pionsRetirables, retirerLEtat, raisonVerrouDe } from './poseDesEtats';
import type { OpsCtx } from './ops/contexte';
import { opsDuPorteur, traumaATraiter, hasTreatableTrauma, hasRecoverableTrauma, hasLimbAwaitingAid } from './trauma';
import { hasSurgeryTrauma, difficulteDeLaFracture } from './evolutionDesTraumas';
import { applyContraction, type OuvreurDeTemps, maladieATraiter, symptomeAInciser } from './disease';
import { infectionsActives } from './cycleDesMaladies';
import { isAstoundingFailure } from './paliersDeTest';
import { isDoubleRoll, DIFFICULTY_LADDER } from './tests';
import { getTestPolicy } from './testPolicy';
import { t } from '../i18n';
import { isStructure } from './structures';
import { possesses } from './skills';
import { traitALaCapacite, traitCapability } from './traits/dispatch';
import { blessuresDeFeu, bornerLesBlessuresDeFeu, poserLesBlessures } from './characteristics';
import { objetDuTrapping } from './items/gabarit';
import { unitesDeLObjet } from './items/inventaire';
import { nomDe } from './nom';
import { groupMatch, groupesDe } from './groups';
import { entreeDeFait, type Applique } from './faits';
import { campOf } from './relations';
import { entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait } from './journal';
import { type RaisonDuRefus } from './raisonsDuRefus';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, entreeOfferteDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { EtatData } from '../data';
import { bornerLeReleveDExposition } from './passifsDePrivation';
import { regimeDesBlessures } from './regimeDesBlessures';
import { testDeRegle } from './reglesChiffrees';
import { garanti } from '../lib/garanti';
import { COND } from './etatsNommes';
import { aUnVerrouLevePar, difficultesDesVerrous } from './verrousDEtat';

/** Id STABLE de la Compétence des actes de soin — source unique des sites qui la testent ou la lisent. */
export const HEAL_SKILL = 'guerison';

/** Id STABLE de la Compétence Soin aux animaux (LDB 09 l.519). */
export const SOIN_AUX_ANIMAUX = 'soin-aux-animaux';

/** `patient` est-il un animal, que soigne Soin aux animaux ? Le Groupe `animaux-a-soigner` (`groups.json`, maison #6147).
 *  LDB 09 l.533 */
export function estUnAnimal(patient: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return groupMatch('animaux-a-soigner', groupesDe(patient, cat), cat);
}

/** Id STABLE du trapping Bandages (LDB 74 l.41). */
export const BANDAGES = 'bandages';

/** Le Test d'un soin : Guérison (LDB 09 l.255-261), Soin aux animaux (LDB 09 l.519-526), Métier (Empoisonneur)
 *  (CRB 040 l.5) ou Dextérité sous Bandages (LDB 74 l.41). */
export type TestDeSoin = 'guerison' | 'soin-aux-animaux' | 'metier-empoisonneur' | 'dexterite';
/** Les Tests de soin offerts au choix du soigneur, dans l'ordre de la fenêtre. */
export const TESTS_DE_SOIN: readonly TestDeSoin[] = ['guerison', 'soin-aux-animaux', 'metier-empoisonneur', 'dexterite'];

/** Les ids testés par chaque Test de soin. */
export const IDS_DU_TEST_DE_SOIN: Record<TestDeSoin, TestIds> = {
  guerison: { skill: { id: HEAL_SKILL } }, 'soin-aux-animaux': { skill: { id: SOIN_AUX_ANIMAUX } },
  'metier-empoisonneur': { skill: { id: 'metier', spec: 'empoisonneur' } }, dexterite: { characteristic: 'dexterite' },
};

/** Les voies du Test `test` d'un objet, chacune en Test de soin avec la Difficulté que l'objet lui écrit ; `null` dès qu'une
 *  voie n'est pas un Test de soin. */
function voiesDeSoin(test: FlowTest): { test: TestDeSoin; difficulty?: Difficulty }[] | null {
  const voies = [test, ...(test.ou ?? [])].map((voie) => {
    const connu = voie.skill && TESTS_DE_SOIN.find((x) => {
      const visee = IDS_DU_TEST_DE_SOIN[x].skill;
      return visee?.id === voie.skill!.id && visee.spec === voie.skill!.spec;
    });
    return connu ? { test: connu, ...(voie.difficulty ? { difficulty: voie.difficulty } : {}) } : null;
  });
  return voies.includes(null) ? null : voies.filter((v) => v !== null);
}

/** Le nœud du Test de soin qu'ouvre le Flow `usage` d'un objet, sous la Compétence de sa préparation (`si`) ; `null` : aucun,
 *  ou un Test que passe celui qui prend l'objet. LDB 67 l.13 ; CRB 040 l.5 ; MSRC 09 l.9-11, MSRC 10 l.65-67 */
export function testDeSoinDe(usage: Flow): FlowTestNode | null {
  const noeud = usage.kind === 'si' && !usage.sinon ? usage.alors : usage;
  return noeud.kind === 'test' && voiesDeSoin(noeud.test) ? noeud : null;
}

/** Les voies offertes sur `patient` par le Test de soin de l'objet engagé `remede`, à la Difficulté que l'objet leur écrit,
 *  sinon à celle de l'État qu'il retire ; vide sans Test de soin. Sur un animal, la Guérison devient Soin aux animaux.
 *  CRB 038 l.27 ; CRB 040 l.5 ; LDB 16 l.70 ; CRB 042 l.105 */
export function voiesDuRemede(remede: Flow, patient: Combatant, cat: Catalogue): { test: TestDeSoin; difficulty: Difficulty }[] {
  const noeud = testDeSoinDe(remede);
  const etat = etatDuRemede(remede, cat)?.id;
  const animal = soinDesAnimauxParSoinAuxAnimaux(cat) && estUnAnimal(patient, cat);
  return ((noeud && voiesDeSoin(noeud.test)) ?? []).map((v) => ({
    test: animal && v.test === 'guerison' ? 'soin-aux-animaux' : v.test,
    difficulty: v.difficulty ?? (etat ? healDifficulty(etat, cat, patient) : DIFFICULTE_PAR_DEFAUT),
  }));
}

/** L'État que retire la réussite du Test de soin de `remede` et qu'un Test de soin retire aussi sans l'objet
 *  (`retireParSoins`), et si l'objet le retire en entier (`tout`) ; `undefined` : aucun. LDB 67 l.13 ; MSRC 10 l.65 */
export function etatDuRemede(remede: Flow, cat: Catalogue): { id: ActeDEtat; tout: boolean } | undefined {
  const reussite = testDeSoinDe(remede)?.reussite;
  const ops = reussite?.kind === 'effet' ? reussite.effet.ops : [];
  const etats = actesDeSoin(cat).filter((acte): acte is ActeDEtat => !estActeDuCorps(acte));
  return ops.flatMap((o) => (o.op === 'removeCondition' ? etats.filter((id) => id === o.id?.id).map((id) => ({ id, tout: o.all === true })) : []))[0];
}

/** CRB 038 l.27, l.88 */
const soinDesAnimauxParSoinAuxAnimaux = (cat: Catalogue): boolean => entreeDe('regles', 'guerison-des-blessures', cat)?.soinDesAnimauxParSoinAuxAnimaux === true;

/** Ce que le soigneur déclare avant le jet, lu à l'identique par l'annonce et par le résolveur. CRB 021 l.534 */
export interface ParametresDeSoin {
  test: TestDeSoin;
  bandages: boolean;
  roll?: number | null;
  /** Le Flow de l'objet engagé dans l'acte `remede`. */
  remede?: Flow;
  /** Les Blessures de plus de qui se soigne lui-même (`guerisonEnPlus`). */
  enPlus?: number;
}

/** `c` porte-t-il au moins une unité de Bandages ? */
export function porteDesBandages(c: Combatant): boolean {
  return objetDuTrapping(c, BANDAGES) !== undefined;
}

/** Les actes où les Bandages agissent : LDB 09 l.260 (Blessures) ; l'État dont `retireParSoins.bandage` le déclare. */
export const actePanse = (mode: HealMode, cat: Catalogue): boolean => mode === 'blessures' || acteDuBandage(mode, cat);
/** Les actes qu'un Bandage seul accomplit, sans Test : la pose sur une plaie ouverte, et l'État dont `retireParSoins.bandage`
 *  le déclare. CRB 038 l.31 ; CRB 042 l.57 */
export const acteDuBandage = (mode: HealMode, cat: Catalogue): boolean => mode === 'bandage' || retraitParSoins(mode, cat)?.bandage === true;

/** CRB 038 l.17+23+27. L'accès aux fournitures suffit. Seule la pose d'un
 *  Bandage en consomme une unité. #6164, autres fournitures du médecin. */
const FOURNITURES_DE_SOIN = new Set([BANDAGES, 'cataplasme-de-guerison', 'outils-professionnels-medecin', 'atelier-medecin']);

function porteDesFournitures(c: Combatant): boolean {
  return !!c.items?.some((i) => i.trappingId && FOURNITURES_DE_SOIN.has(i.trappingId) && unitesDeLObjet(i) > 0);
}

/** À l'infirmerie, le groupe partage ses fournitures et le praticien professionnel
 *  dispose des siennes. Au combat, le soigneur et le patient sont seuls au contact. */
export function refusDesFournitures(mode: HealMode, patient: Combatant, groupe: readonly Combatant[], cat: Catalogue): RaisonDuRefus | null {
  if (!actePanse(mode, cat) || regimeDesBlessures(cat).regime !== 'crb') return null;
  return porteDesFournitures(patient) || groupe.some(porteDesFournitures) ? null : { motif: 'sansFournitures' };
}

/** Le refus d'un soigneur sans la Compétence de chaque Test de soin. */
const SANS_LA_COMPETENCE = {
  guerison: 'sansGuerison', 'soin-aux-animaux': 'sansSoinAuxAnimaux', 'metier-empoisonneur': 'sansMetierDEmpoisonneur', dexterite: 'dexteriteSansFiche',
} as const satisfies Record<TestDeSoin, RaisonDuRefus['motif']>;

/** Pourquoi le Test déclaré `p.test` est refusé au soigneur pour l'acte `mode` sur `patient`, `null` s'il s'offre. `soigneur` `null` :
 *  un PNJ soigneur, sans fiche, qui ne jette que sa Guérison imprimée. Soin aux animaux : LDB 09 l.525-526, l.533. Dextérité : LDB 74 l.41 ;
 *  décision de l'orchestrateur (2026-11-03, #3059) : ouverte à tout soigneur, Bandages exigés. VERDICT UNIQUE de
 *  l'ouverture (`soinDOuverture`), du choix du Test (réglage `cascade.test`), du choix d'acte (réglage `cascade.acte`) et de la fenêtre. */
export function refusDuTestDeSoin(
  soigneur: Combatant | null, mode: HealMode, p: ParametresDeSoin, patient: Combatant, cat: Catalogue = catalogueDuProcessus(),
  groupe?: readonly Combatant[],
): RaisonDuRefus | null {
  // CRB 038 l.31
  if (mode === 'bandage') {
    if (!soigneur || p.test !== 'dexterite') return { motif: 'poseSansTest' };
    return p.bandages ? null : { motif: 'bandageAEngager' };
  }
  if (mode === 'remede') {
    if (!p.remede) return { motif: 'remedeAEngager' };
    const voies = voiesDuRemede(p.remede, patient, cat);
    if (!voies.length) return p.test !== 'dexterite' ? { motif: 'remedeSansTest' } : soigneur?.id === patient.id ? { motif: 'remedeASoi' } : null;
    if (!voies.some((v) => v.test === p.test)) return { motif: 'testHorsDuRemede' };
    const { skill } = IDS_DU_TEST_DE_SOIN[p.test];
    return !soigneur || !skill || possesses(soigneur, skill, cat) ? null : { motif: SANS_LA_COMPETENCE[p.test] };
  }
  const parSoinAuxAnimaux = soinDesAnimauxParSoinAuxAnimaux(cat);
  if (parSoinAuxAnimaux && p.test === 'guerison' && estUnAnimal(patient, cat)) return { motif: 'exigeSoinAuxAnimaux' };
  if (p.test !== 'dexterite' && actePanse(mode, cat) && regimeDesBlessures(cat).regime === 'crb') {
    if (soigneur) {
      const refus = refusDesFournitures(mode, patient, groupe ?? [soigneur], cat);
      if (refus) return refus;
    }
  }
  if (p.test === 'guerison') return soigneur && !possesses(soigneur, { id: HEAL_SKILL }, cat) ? { motif: 'sansGuerison' } : null;
  if (p.test === 'soin-aux-animaux') {
    if (!estUnAnimal(patient, cat)) return { motif: 'pasUnAnimal' };
    if (!parSoinAuxAnimaux && mode !== 'blessures' && !retraitParSoins(mode, cat)?.soinAuxAnimaux) return { motif: 'soinAuxAnimauxHorsActe' };
    return soigneur && possesses(soigneur, { id: SOIN_AUX_ANIMAUX }, cat) ? null : { motif: 'sansSoinAuxAnimaux' };
  }
  if (p.test === 'metier-empoisonneur') return { motif: 'testHorsDuRemede' };
  if (!soigneur) return { motif: 'dexteriteSansFiche' };
  const panse = retraitParSoins(mode, cat)?.bandage === true;
  if (soinSansTest(p.test, cat, p.roll)) {
    if (!panse) return { motif: 'bandageHorsEtatPanse' };
    return p.bandages ? null : { motif: 'bandageAEngager' };
  }
  if (!panse) return { motif: 'dexteriteHorsEtatPanse' };
  return p.bandages ? null : { motif: 'dexteriteSansBandages' };
}

/** Le soin se fait-il sans Test, sous le Test déclaré `dexterite` : la pose seule d'un Bandage (acte `bandage`, et tout acte en
 *  régime CRB), et l'administration d'un remède sans Test de soin. Un jet déjà posé reste un Test de Dextérité.
 *  CRB 042 l.57 ; CRB 100 l.44 ; LDB 74 l.41 ; LDB 18 l.309 */
export function soinSansTest(test: TestDeSoin, cat: Catalogue, roll: number | null = null, mode?: HealMode): boolean {
  return roll == null && test === 'dexterite' && (mode === 'bandage' || mode === 'remede' || regimeDesBlessures(cat).regime === 'crb');
}

/** Le soin qu'un soigneur combattant ouvre pour l'acte `mode` sur `patient` : la Guérison s'il la possède, sinon Soin aux
 *  animaux (LDB 09 l.525-526), sinon la Dextérité sous ses Bandages ou ceux du patient ; `null` : aucun. */
export function soinDOuverture(soigneur: Combatant, mode: HealMode, patient: Combatant, cat: Catalogue = catalogueDuProcessus()): ParametresDeSoin | null {
  const options: ParametresDeSoin[] = [{ test: 'guerison', bandages: false }, { test: 'soin-aux-animaux', bandages: false }, { test: 'dexterite', bandages: porteDesBandages(soigneur) || porteDesBandages(patient) }];
  return options.find((p) => refusDuTestDeSoin(soigneur, mode, p, patient, cat) === null) ?? null;
}

/** La Difficulté d'un remède : celle que l'objet écrit à sa voie, sinon celle de l'État qu'il retire. MyEdO/game#4804 ;
 *  MyEdO/game#3059 ; CRB 040 l.5 ; LDB 16 l.70 ; CRB 042 l.105 */
export function difficulteDuSoin(test: TestDeSoin, mode: HealMode, cat: Catalogue = catalogueDuProcessus(), patient?: Combatant, remede?: Flow): Difficulty {
  if (remede && patient) return voiesDuRemede(remede, patient, cat).find((v) => v.test === test)?.difficulty ?? DIFFICULTE_PAR_DEFAUT;
  if (test !== 'dexterite' && mode === 'traumatisme' && patient) {
    const t = traumaATraiter(patient, cat);
    if (t?.kind === 'fracture') return difficulteDeLaFracture(t, cat); // LDB 18 l.202, l.210 ; CRB 038 l.224, l.230
  }
  return test === 'dexterite' ? 'intermediaire' : healDifficulty(mode, cat, patient);
}

/** Le personnage possède-t-il le Talent Chirurgie (LDB 10) ? Prérequis pour opérer une blessure
 *  chirurgicale (amputation, fracture majeure). */
export function hasSurgerySkill(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return hasSurgery(c, cat);
}

/** Cible soignable par la Guérison : un des actes de soin (`HEAL_MODES`) y trouve ce qu'il traite (`besoinDuMode`) ;
 *  ni morte ni éjectée, ni Structure (AA 77 l.41). Les cibles Inconscientes/À Terre sont valides (1 PB lève
 *  l'inconscience, LDB 18 l.15). */
export function isHealable(c: Combatant, cat: Catalogue = catalogueDuProcessus(), remede = false): boolean {
  if (c.dead || c.outOfRencontre || isStructure(c)) return false;
  return actesDeSoin(cat).some((mode) => besoinDuMode(c, mode, cat, remede));
}

/** Un soin MAGIQUE (Sort, Miracle) rend-il des Blessures à `c` ? Toujours, hors Structure : règle maison
 *  `structure-soin-magique` (AA 77 l.41). */
export function soinMagiqueOperant(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !isStructure(c) || regle('structure-soin-magique', cat) === true;
}

/** `reeducation` = Test ÉTENDU de Guérison qui rend l'usage d'un membre désactivé (« Épaule luxée »/« Genou
 *  démis », LDB 18 l.120/179), après Aide Médicale — hors combat, cf. `medicFlow`. */
export type ActeDuCorps = 'blessures' | 'traumatisme' | 'chirurgie' | 'reeducation' | 'infection' | 'maladie' | 'incision' | 'aideMedicale' | 'bandage' | 'remede';
/** L'acte qui retire l'État qu'il nomme, que la donnée de l'État déclare (`EtatData.retireParSoins`). */
export type ActeDEtat = Id<'etat'>;
/** Un acte de soin : un acte du corps, ou l'id de l'État que l'acte retire. */
export type HealMode = ActeDuCorps | ActeDEtat;

/** Les actes du corps, dans l'ordre où l'infirmerie les présente ; les actes d'État suivent les Blessures (`actesDeSoin`). */
export const HEAL_MODES: readonly ActeDuCorps[] = ['blessures', 'traumatisme', 'chirurgie', 'reeducation', 'infection', 'maladie', 'incision', 'aideMedicale', 'bandage', 'remede'];

/** `mode` est-il un acte du corps (`HEAL_MODES`), et non l'acte d'un État ? */
export const estActeDuCorps = (mode: HealMode): mode is ActeDuCorps => (HEAL_MODES as readonly string[]).includes(mode);

/** La règle de retrait de l'État `mode` par un Test de soin, lue sur son entrée effective ; `undefined` : un acte du corps,
 *  ou un État qui ne se retire pas ainsi. */
export function retraitParSoins(mode: HealMode, cat: Catalogue): NonNullable<EtatData['retireParSoins']> | undefined {
  return estActeDuCorps(mode) ? undefined : entreeDe('etats', mode, cat)?.retireParSoins;
}

/** Tous les actes de soin du catalogue `cat` : les Blessures, l'acte de chaque État qui déclare `retireParSoins`, puis les
 *  autres actes du corps. */
export function actesDeSoin(cat: Catalogue): HealMode[] {
  const [blessures, ...suite] = HEAL_MODES;
  return [blessures, ...collectionDuCatalogue('etats', cat).filter((e) => e.retireParSoins).map((e) => e.id as ActeDEtat), ...suite];
}

/** Le nom de l'acte `mode` : celui d'un acte du corps, ou celui que l'État déclare (`retireParSoins.label`). */
export function libelleDeLActe(mode: HealMode, cat: Catalogue): string {
  return estActeDuCorps(mode) ? t(`valeur.${mode}`) : garanti(retraitParSoins(mode, cat), mode, 'acte de soin d’un État').label;
}

/** Les actes de soin offerts sous les règles optionnelles que porte `cat`. */
export function actesDeSoinOfferts(cat: Catalogue): readonly HealMode[] {
  const actes = actesDeSoin(cat);
  return plaiesOuvertesActives(cat) ? actes : actes.filter((mode) => mode !== 'infection');
}

/** L'acte de soin `act` lèverait-il quelque chose chez `c` : une séquelle qui attend l'Aide Médicale, un effet qui dure
 *  tant que ses séquelles (`tantQue`), un État qu'il déverrouille, par son Test (`parSonTest`) ou sans ? LDB 18 l.306-309 ; AA 55 l.19 */
export function aideOperante(c: Combatant, act: 'medicalAid' | 'magic', parSonTest = false): boolean {
  return attendLAideMedicale(c) || aUnVerrouLevePar(c, act, parSonTest);
}

/** Une séquelle ou un effet de `c` attend-il l'Aide Médicale (`receiveMedicalAid`) ? LDB 18 l.306 */
const attendLAideMedicale = (c: Combatant): boolean =>
  (c.traumas ?? []).some((tr) => tr.awaitingMedicalAid) || (c.activeEffects ?? []).some((e) => e.tantQue && 'sequelles' in e.tantQue);

/** La Difficulté de l'Aide Médicale à `patient` : la plus dure de ce qu'elle soigne, celle de sa règle valant pour ce qui n'en dicte
 *  aucune. LDB 18 l.306-309 ; VDM 10 l.225 */
function difficulteDeLAideMedicale(patient: Combatant | undefined, cat: Catalogue): Difficulty {
  const { difficulty: parDefaut } = testDeRegle('guerison-des-blessures', 'aide-medicale', cat);
  const dictees = patient ? difficultesDesVerrous(patient, 'medicalAid').map((d) => d ?? parDefaut) : [];
  const dues = !dictees.length || (patient && attendLAideMedicale(patient)) ? [parDefaut, ...dictees] : dictees;
  return dues.reduce((a, b) => (DIFFICULTY_LADDER.indexOf(b) > DIFFICULTY_LADDER.indexOf(a) ? b : a));
}

/** Un Bandage seul agirait-il sur `c` : sur sa plaie ouverte, ou comme Aide Médicale ? En régime CRB, l'État qui se panse a
 *  sa propre pose. CRB 038 l.31, l.83 ; CRB 042 l.57 ; LDB 18 l.304-309 */
function bandageOperant(c: Combatant, cat: Catalogue): boolean {
  if (!(plaiesOuvertesActives(cat) && c.plaieOuverte) && !aideOperante(c, 'medicalAid')) return false;
  return regimeDesBlessures(cat).regime !== 'crb' || !actesDeSoin(cat).some((acte) => retraitParSoins(acte, cat)?.bandage && porteLeMalDuMode(c, acte, cat, false));
}

/** L'acte de soin `mode` traite-t-il ce que porte `target` ? Aucun acte ne traite un porteur de `soinMagiqueSeul`, hors le
 *  remède qui agirait sur lui : `remede`, un objet à portée (`remedesPour`, noyau), ni les Blessures d'un porteur dont la guérison
 *  est réservée (`guerisonReservee`). VDM 83 l.189 ; LDB 85 l.421 ; CRB 115 l.366 */
export const besoinDuMode = (target: Combatant, mode: HealMode, cat: Catalogue = catalogueDuProcessus(), remede = false): boolean =>
  soinExclu(target, mode, cat) === null && porteLeMalDuMode(target, mode, cat, remede);

/** Pourquoi le Trait de `target` l'exclut de l'acte de soin `mode`, ou `null`. VDM 83 l.189 ; LDB 85 l.421 ; CRB 115 l.366 */
const soinExclu = (target: Combatant, mode: HealMode, cat: Catalogue): 'soinMagiqueSeul' | 'guerisonReservee' | null => {
  if (mode !== 'remede' && traitCapability(target, 'soinMagiqueSeul', cat)) return 'soinMagiqueSeul';
  return mode === 'blessures' && guerisonReservee(target, undefined, cat) ? 'guerisonReservee' : null;
};

/** `target` porte-t-il ce que l'acte de soin `mode` traite, qu'un acte le soigne ou non ? `remede` : `besoinDuMode`. */
function porteLeMalDuMode(target: Combatant, mode: HealMode, cat: Catalogue, remede: boolean): boolean {
  if (!estActeDuCorps(mode)) return !!retraitParSoins(mode, cat) && pionsRetirables(target, mode, false, cat) > 0;
  switch (mode) {
    case 'blessures': return target.wounds.current < target.wounds.max;
    case 'traumatisme': return hasTreatableTrauma(target, cat);
    case 'chirurgie': return hasSurgeryTrauma(target) || hasSurgeryLockedCondition(target); // LDB 10 l.182, LDB 18
    case 'reeducation': return hasRecoverableTrauma(target) || hasLimbAwaitingAid(target); // LDB 18 l.120/179
    case 'aideMedicale': return aideOperante(target, 'medicalAid', true); // LDB 18 l.306 ; CRB 038 l.82
    case 'bandage': return bandageOperant(target, cat);
    case 'remede': return remede;
    case 'infection': return plaiesOuvertesActives(cat) && infectionsDePlaie(target) > 0; // CRB 038 l.31
    case 'maladie': return maladieATraiter(target, cat) !== undefined; // CRB 039 l.67
    case 'incision': return symptomeAInciser(target, cat) !== undefined; // CRB 039 l.153
  }
}

/** Pourquoi `target` n'offre pas le mode de soin `mode`, ou `null` (le mode s'offre) : un patient qui ne porte rien que
 *  l'acte traite (`besoinDuMode`) n'a `rienATraiter`, sauf l'État que son verrou retient (`raisonVerrouDe`) et le mal que la
 *  seule magie soigne (`soinMagiqueSeul`, VDM 83 l.189) ou que son Trait réserve (`guerisonReservee`, CRB 115 l.366).
 *  Verdict du PATIENT seul — le soigneur, l'offre et la bourse relèvent de `refusDeLActeALInfirmerie` (noyau). */
export function raisonDeModeDeSoin(target: Combatant, mode: HealMode, cat: Catalogue = catalogueDuProcessus(), remede = false): RaisonDuRefus | null {
  const exclu = soinExclu(target, mode, cat);
  if (!besoinDuMode(target, mode, cat, remede)) return exclu && porteLeMalDuMode(target, mode, cat, remede) ? { motif: exclu } : (retraitParSoins(mode, cat) && raisonVerrouDe(target, mode, cat)) || { motif: 'rienATraiter', acte: mode };
  if (mode !== 'blessures' || !target.soinRencontreUtilise) return null;
  return { motif: regimeDesBlessures(cat).regime === 'crb' ? 'soinIncidentUtilise' : 'soinDejaRecu' }; // CRB 038 l.17, LDB 09 l.260
}

/** CRB 038 l.17. À défaut de circonstance aggravante, Intermédiaire (+0 DR)
 *  respecte aussi la limite en combat. LDB 09 l.269. L'Aide Médicale : `difficulteDeLAideMedicale`. L'infection d'une plaie, la Chirurgie et la
 *  rééducation : celle de leur règle (`testDeRegle`).
 *  L'acte d'un État : la Difficulté que sa source lui a
 *  posée (`difficulteDeLEtat`), sinon celle de `retireParSoins`. LDB 16 l.70 ; CRB 042 l.105 */
export function healDifficulty(mode: HealMode, cat: Catalogue = catalogueDuProcessus(), patient?: Combatant): Difficulty {
  if (mode === 'infection') return testDeRegle('guerison-des-blessures', 'traiter-l-infection', cat).difficulty; // CRB 038 l.31
  if (mode === 'aideMedicale') return difficulteDeLAideMedicale(patient, cat);
  if (mode === 'chirurgie' || mode === 'reeducation') return testDeRegle('blessures-critiques', mode, cat).difficulty; // LDB 10 l.182 ; LDB 18 l.120, l.179 ; CRB 038 l.88, l.142, l.192
  const traitement = mode === 'maladie' && patient ? maladieATraiter(patient, cat) : undefined;
  if (traitement) return garanti(entreeDe('maladies', traitement.id, cat)?.traitement, traitement.id, 'Difficulté du traitement');
  const retrait = retraitParSoins(mode, cat);
  if (!retrait) return 'intermediaire';
  const etat = patient?.conditions.find((c) => c.id === mode);
  return (etat && difficulteDeLEtat(etat, cat)) ?? retrait.difficulty;
}

/** Actes IMMÉDIATS (un jet, une Action) : seuls offerts en combat et pendant une opération armée ; `traumatisme`,
 *  `chirurgie`, `reeducation`, `maladie` et `incision` sont des actes au long cours. SOURCE UNIQUE du partage. */
const ACTES_IMMEDIATS: readonly ActeDuCorps[] = ['infection', 'blessures', 'aideMedicale', 'bandage', 'remede'];
/** L'acte `mode` est-il immédiat : un de `ACTES_IMMEDIATS`, ou celui que déclare un État ? */
export const estActeImmediat = (mode: HealMode): boolean => !estActeDuCorps(mode) || ACTES_IMMEDIATS.includes(mode);

/** `raisonDeModeDeSoin` en combat : un mode hors-combat y est fermé. Verdict UNIQUE des gestes de soin en
 *  combat (`ouvrirLaGuerison`, réglage `cascade.acte` et fenêtre du soin, `refusDuModeDuSoin`). */
export function raisonDeModeDeSoinEnCombat(target: Combatant, mode: HealMode, cat: Catalogue = catalogueDuProcessus(), remede = false): RaisonDuRefus | null {
  return estActeImmediat(mode) ? raisonDeModeDeSoin(target, mode, cat, remede) : { motif: 'soinHorsCombat' };
}

/** Soin de Blessures du Test `test` (LDB 09 l.260, l.525) : succès ⇒ BI+DR (plancher 0) ; échec de Guérison (l.263) ⇒ si
 *  BI+DR<0, perte de |BI+DR| PB (sinon 0). Renvoie le delta de PB (positif = soin, négatif = dégât). */
export function healWoundsDelta(intBonus: number, dr: number, success: boolean, test: TestDeSoin): number {
  const total = intBonus + dr;
  if (success) return Math.max(0, total);
  return test === 'guerison' && total < 0 ? total : 0;
}

/** Pions de l'État que retire le Test de soin `p` au DR `dr`, selon sa règle `retrait` (`retireParSoins`), bornés aux
 *  `stacks` présents. LDB 09 l.261, l.526 ; LDB 16 l.76, l.107 ; LDB 62 l.248 ; LDB 74 l.41 ; CRB 042 l.57, l.105. Décision de
 *  l'orchestrateur (2026-11-03, #3059) : la Dextérité sous Bandages retire 1 État. */
export function pionsRetiresParSoins(retrait: NonNullable<EtatData['retireParSoins']>, dr: number, stacks: number, success: boolean, p: ParametresDeSoin, cat: Catalogue = catalogueDuProcessus(), intBonus = 0): number {
  if (p.test === 'dexterite' && !soinSansTest(p.test, cat, p.roll)) return recoveredStacks(0, stacks, success);
  const bandage = retrait.bandage && p.bandages ? 1 : 0;
  // CRB 038 l.23+27 et CRB 042 l.57. La pose simple ne jette pas de dé.
  if (retrait.intBonus) {
    const soin = success && p.test !== 'dexterite' ? healWoundsDelta(intBonus, dr, true, p.test) : 0;
    return Math.min(stacks, soin + bandage);
  }
  if (p.test !== 'guerison') return recoveredStacks(0, stacks, success, retrait.parDR);
  return success ? Math.min(stacks, recoveredStacks(dr, stacks, true, retrait.parDR) + bandage) : 0;
}

/** Les Blessures que les États portés par `target` retiennent, un par pion d'un État `blessureRetenueParPion`. LDB 62 l.248 ;
 *  CRB 086 l.234 */
export function blessuresRetenues(target: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return target.conditions.reduce((n, c) => n + (entreeDe('etats', c.id, cat)?.blessureRetenueParPion === true ? stacks(target, c.id, cat) : 0), 0);
}

/** Options d'`applyHealWounds`. */
export interface HealWoundsOptions {
  /** Réveil par les PB (LDB 18 l.15), défaut `true`. Le repos fait le sien, À Terre compris (`applyRecoveryDay`). */
  wake?: boolean;
  /** Regagnées par drain : un drain vain ne dit rien. */
  vol?: true;
  /** Soin d'un Sort ou d'une Prière. LDB 16 l.107 */
  magique?: true;
  /** La source du lot qui soigne, portée par ses faits. */
  source?: SourceDuFait;
  /** Par où vient le soin (`guerisonReservee`) et ce qu'il ne rend pas (`cappedHealAmount`). */
  limites?: LimitesDuSoin;
  /** Retire les Blessures d'un `delta` négatif ; absent, `perteSansCritique`. LDB 09 l.263 ; LDB 18 l.17 */
  perdre?: NonNullable<OpsCtx['onPerteHorsCoup']>;
}

/** Par où un soin de Blessures vient au porteur : le genre de l'attaque et l'entité qui le lui rendent. */
export type VoieDuSoin = Pick<OpsCtx, 'attackKind' | 'source'>;

/** Ce qui borne un soin de Blessures : sa `voie`, et les Blessures de feu qu'il ne rend pas (`saufLeFeu`). */
export interface LimitesDuSoin {
  voie?: VoieDuSoin;
  /** LDB 85 l.298 ; CRB 115 l.202 */
  saufLeFeu?: true;
}

/** `target` ne regagne-t-il ses Blessures que par d'autres voies que `voie` (Trait `seuleGuerison`) : ni l'attaque que la
 *  donnée nomme, ni l'un des Traits qu'elle excepte ? LDB 85 l.421 ; CRB 115 l.366 */
export function guerisonReservee(target: Combatant, voie: VoieDuSoin | undefined, cat: Catalogue): boolean {
  const porteur = traitALaCapacite(target, 'seuleGuerison', cat);
  const seule = porteur && entreeDe('traits', porteur.id, cat)?.capabilities?.seuleGuerison;
  if (!seule) return false;
  if (voie?.attackKind !== undefined && voie.attackKind === entreeDe('maneuvers', seule.manoeuvre.id, cat)?.kind) return false;
  const source = voie?.source;
  return !(source?.kind === 'trait' && seule.saufDe?.some((t) => t === source.id));
}

/** `target`, à 0 Blessure, porte-t-il un État dont la donnée bloque le soin (`bloqueLeSoinAZero`) ? Verdict de
 *  `cappedHealAmount` et du repos (`refusDeRecuperation`). LDB 16 l.74 ; CRB 042 l.103 */
export function soinBloqueAZero(target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return target.wounds.current === 0 && target.conditions.some((c) => c.value > 0 && entreeDe('etats', c.id, cat)?.bloqueLeSoinAZero === true);
}

/** Montant de PB effectivement rendus par un `delta` positif, plafonné par les Blessures retenues (`blessuresRetenues`) et nul sous
 *  un soin bloqué (`soinBloqueAZero`) ou réservé (`guerisonReservee`) — calcul PUR, SOURCE UNIQUE du plafond de tout soin de PB (`applyHealWounds`, #473). */
export function cappedHealAmount(target: Combatant, delta: number, cat: Catalogue = catalogueDuProcessus(), { voie, saufLeFeu }: LimitesDuSoin = {}): number {
  if (delta <= 0) return delta;
  if (soinBloqueAZero(target, cat) || guerisonReservee(target, voie, cat)) return 0;
  const before = target.wounds.current;
  const cap = Math.max(before, target.wounds.max - Math.max(blessuresRetenues(target, cat) + infectionsActives(target, cat), saufLeFeu ? blessuresDeFeu(target) : 0));
  return Math.min(cap, before + delta) - before;
}

/** Rend à `c` toutes ses Blessures, sans Test ni plafond, et le dit dans `a`. ADE II 26-29 ; MyEdO/game#6884 */
export function retablir(c: Combatant, a: Applique): void {
  const rendues = c.wounds.max - c.wounds.current;
  if (rendues <= 0) return;
  const { deFeu: _, perduesSousZero: _1, ...reste } = c.wounds;
  poserLesBlessures(c, { ...reste, current: c.wounds.max });
  a.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: rendues }));
}

/** SOURCE UNIQUE de gain de Blessures (mutation), plafonné par `cappedHealAmount`. LDB 18 l.15 ; LDB 62 l.248 ;
 *  LDB 16 l.107 ; AA 42 l.9 ; CRB 042 l.57. Émet dans `a`, dans l'ordre, le fait de Blessures des PB réellement regagnés (0 pour un soin qui
 *  n'apporte rien, rien d'un drain vain), ceux de l'Hémorragie retirée et de sa sortie, ceux du réveil et
 *  de ses suites, puis la réconciliation. Un `delta` négatif est une perte (`HealWoundsOptions.perdre`, LDB 09 l.263). Rend la
 *  variation réelle des PB. */
export function applyHealWounds(
  target: Combatant, delta: number, a: Applique, opts: HealWoundsOptions = {},
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const { wake = true, vol, magique, source, limites, perdre = perteSansCritique(cat) } = opts;
  if (delta < 0) return -perdre(target, { blessures: -delta, lieu: 'corps', auteur: null, mitigation: 'sans' }, a);
  const facteur = opsDuPorteur(target, 'gainMultiplie', cat).reduce((n, o) => (o.soin ? n * o.facteur : n), 1); // VDM 11 l.27
  const healed = cappedHealAmount(target, delta * facteur, cat, limites);
  poserLesBlessures(target, { ...target.wounds, current: target.wounds.current + healed });
  if (healed > 0) {
    bornerLeReleveDExposition(target); // MSRC 10 l.115
    bornerLesBlessuresDeFeu(target); // LDB 85 l.298
    if (target.activeEffects?.some((x) => x.effects?.some((e) => e.trigger === 'onBlessuresRegagnees'))) target.blessuresRegagnees = true;
  }
  // CRB 038 l.13, #253. Chaque PB rendu réduit le manque de toutes les journées en attente.
  // Une perte ultérieure ne reconstitue aucun de ces soldes.
  if (healed > 0) for (const r of target.recuperationsEnAttente ?? []) r.manque = Math.max(0, r.manque - healed);
  if (magique && healed > 0) a.push(...panserLaPlaie(target)); // CRB 038 l.31+35
  if (healed > 0 || !vol) a.push(entreeDeFait(target, { genre: 'blessures', cible: target.id, camp: campOf(target), valeur: healed, ...(vol ? { vol } : {}) }, source));
  if (delta === 0) return 0;
  // CRB 042 l.57 : tout PB regagné compte, quelle qu’en soit la source. Un Sort ou une Prière ne compte qu’une fois.
  if (healed > 0 && (magique || regimeDesBlessures(cat).regime === 'crb') && target.conditions.some((c) => c.id === COND.hemorragique)) {
    a.push(...retirerLEtat(target, COND.hemorragique, healed, cat, source));
  }
  if (wake && target.wounds.current > 0) {
    target.roundsAtZero = 0;
    reprendreConnaissance(target, a, source, cat);
  }
  // Le réveil ci-dessus retire TOUT l'Inconscient : celui qu'un fait toujours vivant PORTE (Fièvre
  // (Grave), LDB 20 l.164) revient par la réconciliation — un soin ne guérit pas la fièvre.
  a.push(...syncDerivedConditions(target, cat));
  return healed;
}

/** Ce que le Test de soin de l'acte `acte` fait hors du gain de Blessures : les pions retirés de l'État qu'il nomme, la plaie
 *  pansée, et la suite d'un échec, commune à tout acte. LDB 09 l.261-263, l.526 ; AA 42 l.9 ; CRB 038 l.19-27 ; CRB 042 l.57 ; TOS 19 l.60 */
export function resolveSoinDEtat(target: Combatant, acte: HealMode, sl: number, success: boolean, p: ParametresDeSoin, cat: Catalogue, intBonus: number, ouvrir: OuvreurDeTemps, jour: number, deMaladresse?: number, perdre?: HealWoundsOptions['perdre']): EntreeDuJournal[] {
  const log: Applique = [];
  const retrait = retraitParSoins(acte, cat);
  if (retrait) {
    const pions = stacks(target, acte, cat);
    const retires = pions > 0 ? pionsRetiresParSoins(retrait, sl, pions, success, p, cat, intBonus) : 0;
    log.push(...(pions > 0
      ? retirerLEtat(target, acte, retires, cat)
      : [entreeDeSansObjet(nomDe(target), { op: 'removeCondition', etat: acte })]));
    if (retires > 0 && retrait.blessures) applyHealWounds(target, -retires * retrait.blessures, log, { perdre }, cat);
  }
  if (p.bandages || success) log.push(...panserLaPlaie(target));
  if (success) return log;
  if (deMaladresse !== undefined) maladresseDeSoin(target, deMaladresse, log, cat);
  if (p.test !== 'guerison' || regimeDesBlessures(cat).regime === 'crb') return log;
  // LDB 09 l.263
  const perte = healWoundsDelta(intBonus, sl, false, p.test);
  if (perte < 0) applyHealWounds(target, perte, log, { perdre }, cat);
  if (entreeOfferteDe('maladies', 'infection-mineure', cat) && isAstoundingFailure(false, sl, getTestPolicy(cat).paliers)) log.push(...applyContraction(target, 'infection-mineure', false, ouvrir, jour, undefined, cat));
  return log;
}

/** CRB 038 l.19+27. Le double se lit sur le d100 validé, après les influences. */
export function exigeLeDeDeMaladresse(soin: { test?: TestDeSoin; roll: number | null; success: boolean }, acte: HealMode, cat: Catalogue): boolean {
  return !soin.success && soin.test !== 'dexterite' && soin.test !== 'metier-empoisonneur' && soin.roll != null && isDoubleRoll(soin.roll)
    && (acte === 'chirurgie' || acte === 'infection' || acte === 'maladie' || acte === 'incision'
      ? entreeDe('regles', 'guerison-des-blessures', cat)?.maladresseDuSoin === true
      : regimeDesBlessures(cat).regime === 'crb');
}

/** CRB 038 l.17+19+23+27. Le d10 de la cascade ne réarme pas le soin de l'incident.
 *  Un patient à zéro reste à zéro. */
export function maladresseDeSoin(target: Combatant, de: number, log: Applique, cat: Catalogue): number {
  const perte = Math.min(de, Math.max(0, target.wounds.current - 1));
  return loseWounds(target, perte, null, log, 'sans', cat, 'maladresseDeSoin');
}

/** `c` porte-t-il une Blessure Critique de la rencontre qu'aucun pansement ne couvre encore ? LDB 09 l.260, LDB 72 l.20 */
export function plaieAPanser(c: Pick<Combatant, 'tookCriticalThisFight' | 'woundDressed'>): boolean {
  return !!c.tookCriticalThisFight && !c.woundDressed;
}

/** Ouvre le soin de Blessures de `target` : le jet de la rencontre est pris, la plaie pansée si le soin panse. */
function ouvrirLeSoin(target: Combatant, bandages: boolean, success: boolean, cat: Catalogue): Applique {
  // « Un patient ne peut bénéficier que d'UN JET de Guérison après chaque rencontre »
  // (LDB 09 l.260) : le jet est consommé même raté — sans MJ, on relancerait gratuitement jusqu'au succès.
  target.soinRencontreUtilise = true;
  const log: Applique = [];
  if (bandages || success) log.push(...panserLaPlaie(target));
  // CRB 042 l.57 et CRB 100 l.44. Le Bandage s’ajoute aux seuls PB effectifs, avant le contrôle du réveil.
  if (bandages && regimeDesBlessures(cat).regime === 'crb') {
    for (const etat of actesDeSoin(cat)) {
      if (!estActeDuCorps(etat) && retraitParSoins(etat, cat)?.bandage && pionsRetirables(target, etat, false, cat) > 0) log.push(...retirerLEtat(target, etat, 1, cat));
    }
  }
  return log;
}

/** Le soin de Blessures réussi, sans aucun dé : la part de `resolveWoundsHeal` qu'un succès joue. */
export function reussirLeSoin(target: Combatant, intBonus: number, sl: number, p: ParametresDeSoin, cat: Catalogue): { log: Applique; healed: number } {
  const log = ouvrirLeSoin(target, p.bandages, true, cat);
  const delta = healWoundsDelta(intBonus, sl, true, p.test);
  const healed = applyHealWounds(target, delta > 0 ? delta + (p.enPlus ?? 0) : delta, log, {}, cat);
  if (p.test === 'guerison' && p.bandages && plaieAPanser(target)) target.woundDressed = true;
  return { log, healed };
}

/** SOURCE UNIQUE de l'application d'un soin de Blessures (mode `blessures`) : delta BI+DR appliqué (mutation).
 *  Guérison (LDB 09 l.260) : réussie sous Bandages, la Blessure Critique de la rencontre est pansée (`plaieAPanser`).
 *  L'échec suit la règle de tout acte (`resolveSoinDEtat`).
 *  Renvoie le journal et la variation réelle de PB, y compris au plafond (CRB 038 l.17+19). */
export function resolveWoundsHeal(
  target: Combatant, intBonus: number, sl: number, success: boolean, ouvrir: OuvreurDeTemps, jour: number, p: ParametresDeSoin, cat: Catalogue = catalogueDuProcessus(), deMaladresse?: number,
  perdre?: HealWoundsOptions['perdre'],
): { log: EntreeDuJournal[]; healed: number } {
  if (success) return reussirLeSoin(target, intBonus, sl, p, cat);
  const log = ouvrirLeSoin(target, p.bandages, false, cat);
  const avant = target.wounds.current;
  log.push(...resolveSoinDEtat(target, 'blessures', sl, false, p, cat, intBonus, ouvrir, jour, deMaladresse, perdre));
  return { log, healed: target.wounds.current - avant };
}
