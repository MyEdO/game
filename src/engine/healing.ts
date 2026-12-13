/**
 * Guérison — Compétence Avancée (Int). Soin de Blessures et retrait d'un État par un Test de soin.
 * Source : LDB 09 l.254-269 (skills.json), LDB 16 l.103-109, LDB 18 l.298.
 * Pur + testé ; ne dépend que de types/conditions (déjà purs).
 */
import { Combatant, type Difficulty, type TestIds } from './types';
import { infectionsDePlaie, panserLaPlaie, plaiesOuvertesActives } from './plaiesOuvertes';
import { hasSurgery } from './combatFeatures/dispatch';
import {
  COND,
  loseWounds,
  removeCondition,
  reprendreConnaissance,
  recoveredStacks,
  hasSurgeryLockedCondition,
  syncDerivedConditions,
  stacks,
  faitsDesPoses,
  pionsRetirables,
  raisonVerrouDe,
} from './conditions';
import { fractureEndDifficulty, traumaATraiter, hasTreatableTrauma, hasSurgeryTrauma, hasRecoverableTrauma, hasLimbAwaitingAid } from './trauma';
import { applyContraction, infectionsActives } from './disease';
import { isAstoundingFailure, isDoubleRoll } from './tests';
import { getTestPolicy } from './testPolicy';
import { t, type MsgKey } from '../i18n';
import type { RNG } from './dice';
import { isStructure } from './structures';
import { possesses } from './skills';
import { objetDuTrapping, retirerLesUnites, unitesDeLObjet } from './items';
import { nomDe } from './nom';
import { groupMatch, groupesDe } from './groups';
import { entreeDeFait, type Applique } from './faits';
import { campOf } from './relations';
import { ligneDeTexte, type EntreeDuJournal, type SourceDuFait } from './journal';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { EtatData } from '../data';
import { regimeDesBlessures } from './regimeDesBlessures';
import { garanti } from '../lib/garanti';

/** Id STABLE de la Compétence des actes de soin — source unique des sites qui la testent ou la lisent. */
export const HEAL_SKILL = 'guerison';

/** Id STABLE de la Compétence Soin aux animaux (LDB 09 l.521). */
export const SOIN_AUX_ANIMAUX = 'soin-aux-animaux';

/** `patient` est-il un animal, que soigne Soin aux animaux ? Le Groupe `animaux-a-soigner` (`groups.json`, maison #6147).
 *  LDB 09 l.535 */
export function estUnAnimal(patient: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return groupMatch('animaux-a-soigner', groupesDe(patient, cat), cat);
}

/** Id STABLE du trapping Bandages (LDB 74 l.41). */
export const BANDAGES = 'bandages';

/** Le Test d'un soin : Guérison (LDB 09 l.255-261), Soin aux animaux (LDB 09 l.521-528) ou Dextérité sous Bandages
 *  (LDB 74 l.41). */
export type TestDeSoin = 'guerison' | 'soin-aux-animaux' | 'dexterite';
/** Les Tests de soin offerts au choix du soigneur, dans l'ordre de la fenêtre. */
export const TESTS_DE_SOIN: readonly TestDeSoin[] = ['guerison', 'soin-aux-animaux', 'dexterite'];

/** Les ids testés par chaque Test de soin. */
export const IDS_DU_TEST_DE_SOIN: Record<TestDeSoin, TestIds> = {
  guerison: { skill: { id: HEAL_SKILL } }, 'soin-aux-animaux': { skill: { id: SOIN_AUX_ANIMAUX } }, dexterite: { characteristic: 'dexterite' },
};

/** Ce que le soigneur déclare avant le jet, lu à l'identique par l'annonce et par le résolveur. */
export interface ParametresDeSoin { test: TestDeSoin; bandages: boolean; roll?: number | null }

/** `c` porte-t-il au moins une unité de Bandages ? */
export function porteDesBandages(c: Combatant): boolean {
  return objetDuTrapping(c, BANDAGES) !== undefined;
}

/** Retire UNE unité de Bandages à `c` (`retirerLesUnites`), dite dans `a` sous `source`. Rend `false` s'il n'en porte
 *  aucune. Mute `c`. */
export function retirerUnBandage(c: Combatant, a: Applique, source: SourceDuFait, cat: Catalogue): boolean {
  const unite = objetDuTrapping(c, BANDAGES);
  if (!unite) return false;
  retirerLesUnites(c, { [unite.uid]: 1 }, a, source, cat);
  return true;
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
export function refusDesFournitures(mode: HealMode, patient: Combatant, groupe: readonly Combatant[], cat: Catalogue): string | null {
  if (!actePanse(mode, cat) || regimeDesBlessures(cat).regime !== 'crb') return null;
  return porteDesFournitures(patient) || groupe.some(porteDesFournitures) ? null : t('heal.sansFournitures');
}

/** Pourquoi le Test déclaré `p.test` est refusé au soigneur pour l'acte `mode` sur `patient`, `null` s'il s'offre. `soigneur` `null` :
 *  un PNJ soigneur, sans fiche, qui ne jette que sa Guérison imprimée. Soin aux animaux : LDB 09 l.527-528, l.535. Dextérité : LDB 74 l.41 ;
 *  décision de l'orchestrateur (2026-11-03, #3059) : ouverte à tout soigneur, Bandages exigés. VERDICT UNIQUE de
 *  l'ouverture (`soinDOuverture`), du choix du Test (réglage `soins.test`), du choix d'acte (réglage `soins.mode`) et de la fenêtre. */
export function refusDuTestDeSoin(
  soigneur: Combatant | null, mode: HealMode, p: ParametresDeSoin, patient: Combatant, cat: Catalogue = catalogueDuProcessus(),
  groupe?: readonly Combatant[],
): string | null {
  // CRB 038 l.31. Seule la pose d’un Bandage est proposée, sans jet et sans gain de PB.
  if (mode === 'bandage') {
    if (!soigneur || p.test !== 'dexterite' || !plaiesOuvertesActives(cat)) return t('heal.poseSansTest');
    return p.bandages ? null : t('heal.bandageAEngager');
  }
  // CRB 038 l.27+88. Le Talent reste exigé pour les deux Compétences.
  const coeurCRB = regimeDesBlessures(cat).coeur === 'crb';
  if (coeurCRB && p.test === 'guerison' && estUnAnimal(patient, cat)) return t('heal.exigeSoinAuxAnimaux');
  if (p.test !== 'dexterite' && actePanse(mode, cat) && regimeDesBlessures(cat).regime === 'crb') {
    if (soigneur) {
      const refus = refusDesFournitures(mode, patient, groupe ?? [soigneur], cat);
      if (refus) return refus;
    }
  }
  if (p.test === 'guerison') return soigneur && !possesses(soigneur, { id: HEAL_SKILL }, cat) ? t('heal.raisonSansGuerison') : null;
  if (p.test === 'soin-aux-animaux') {
    if (!estUnAnimal(patient, cat)) return t('heal.raisonPasUnAnimal');
    if (!coeurCRB && mode !== 'blessures' && !retraitParSoins(mode, cat)?.soinAuxAnimaux) return t('heal.raisonSoinAuxAnimauxHorsActe');
    return soigneur && possesses(soigneur, { id: SOIN_AUX_ANIMAUX }, cat) ? null : t('heal.raisonSansSoinAuxAnimaux');
  }
  if (!soigneur) return t('heal.raisonDexteriteSansFiche');
  const panse = retraitParSoins(mode, cat)?.bandage === true;
  if (bandageSeul(p.test, cat, p.roll)) {
    if (!panse) return t('heal.bandageHorsEtatPanse');
    return p.bandages ? null : t('heal.bandageAEngager');
  }
  if (!panse) return t('heal.raisonDexteriteHorsEtatPanse');
  return p.bandages ? null : t('heal.raisonDexteriteSansBandages');
}

/** Le choix de la pose simple sous Bandages, historiquement nommé dexterite dans le geste soins.test,
 *  ne demande aucun Test en régime CRB. Un jet déjà posé dans une sauvegarde reste un Test de Dextérité.
 *  CRB 042 l.57 et 100 l.44, LDB 74 l.41 */
export function bandageSeul(test: TestDeSoin, cat: Catalogue, roll: number | null = null, mode?: HealMode): boolean {
  return roll == null && test === 'dexterite' && (mode === 'bandage' || regimeDesBlessures(cat).regime === 'crb');
}

/** Le soin qu'un soigneur combattant ouvre pour l'acte `mode` sur `patient` : la Guérison s'il la possède, sinon Soin aux
 *  animaux (LDB 09 l.527-528), sinon la Dextérité sous SES Bandages ; `null` : aucun. */
export function soinDOuverture(soigneur: Combatant, mode: HealMode, patient: Combatant, cat: Catalogue = catalogueDuProcessus()): ParametresDeSoin | null {
  const options: ParametresDeSoin[] = [{ test: 'guerison', bandages: false }, { test: 'soin-aux-animaux', bandages: false }, { test: 'dexterite', bandages: porteDesBandages(soigneur) }];
  return options.find((p) => refusDuTestDeSoin(soigneur, mode, p, patient, cat) === null) ?? null;
}

/** MyEdO/game#4804 ; MyEdO/game#3059 */
export function difficulteDuSoin(test: TestDeSoin, mode: HealMode, cat: Catalogue = catalogueDuProcessus(), patient?: Combatant): Difficulty {
  if (test !== 'dexterite' && mode === 'traumatisme' && patient) {
    const t = traumaATraiter(patient, cat);
    if (t?.crb && t.kind === 'fracture') return fractureEndDifficulty(t.severity ?? 'mineur');
  }
  return test === 'dexterite' ? 'intermediaire' : healDifficulty(mode, cat, patient);
}

/** Le personnage possède-t-il le Talent Chirurgie (LDB 10) ? Prérequis pour opérer une blessure
 *  chirurgicale (amputation, fracture majeure). */
export function hasSurgerySkill(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return hasSurgery(c, cat);
}

/** Cible soignable par la Guérison : un des actes de soin (`HEAL_MODES`) y trouve ce qu'il traite (`besoinDuMode`) ;
 *  ni morte ni éjectée, ni Structure (AA 10 l.134). Les cibles Inconscientes/À Terre sont valides (1 PB lève
 *  l'inconscience, LDB 18 l.15). */
export function isHealable(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (c.dead || c.outOfRencontre || isStructure(c)) return false;
  return actesDeSoin(cat).some((mode) => besoinDuMode(c, mode, cat));
}

/** Un soin MAGIQUE (Sort, Miracle) rend-il des Blessures à `c` ? Toujours, hors Structure : règle maison
 *  `structure-soin-magique` (AA 10 l.134). */
export function soinMagiqueOperant(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !isStructure(c) || regle('structure-soin-magique', cat) === true;
}

/** `reeducation` = Test ÉTENDU de Guérison qui rend l'usage d'un membre désactivé (« Épaule luxée »/« Genou
 *  démis », LDB 18 l.120/179), après Aide Médicale — hors combat, cf. `medicFlow`. */
export type ActeDuCorps = 'blessures' | 'traumatisme' | 'chirurgie' | 'reeducation' | 'munition' | 'infection' | 'bandage';
/** L'acte qui retire l'État qu'il nomme, que la donnée de l'État déclare (`EtatData.retireParSoins`). */
export type ActeDEtat = Id<'etat'>;
/** Un acte de soin : un acte du corps, ou l'id de l'État que l'acte retire. */
export type HealMode = ActeDuCorps | ActeDEtat;

/** Les actes du corps, dans l'ordre où l'infirmerie les présente ; les actes d'État suivent les Blessures (`actesDeSoin`). */
export const HEAL_MODES: readonly ActeDuCorps[] = ['blessures', 'munition', 'traumatisme', 'chirurgie', 'reeducation', 'infection', 'bandage'];

const estActeDuCorps = (mode: HealMode): mode is ActeDuCorps => (HEAL_MODES as readonly string[]).includes(mode);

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

/** Le nom de l'acte `mode` : celui d'un acte du corps, ou celui que l'État déclare (`retireParSoins.libelle`). */
export function libelleDeLActe(mode: HealMode, cat: Catalogue): string {
  return estActeDuCorps(mode) ? t(`valeur.${mode}`) : garanti(retraitParSoins(mode, cat), mode, 'acte de soin d’un État').libelle;
}

export function actesDeSoinOfferts(cat: Catalogue): readonly HealMode[] {
  const actes = actesDeSoin(cat);
  return plaiesOuvertesActives(cat) ? actes : actes.filter((mode) => mode !== 'infection' && mode !== 'bandage');
}

/** `target` porte-t-il ce que l'acte de soin `mode` traite ? */
export function besoinDuMode(target: Combatant, mode: HealMode, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!estActeDuCorps(mode)) return !!retraitParSoins(mode, cat) && pionsRetirables(target, mode, false, cat) > 0;
  switch (mode) {
    case 'blessures': return target.wounds.current < target.wounds.max;
    case 'traumatisme': return hasTreatableTrauma(target, cat);
    case 'chirurgie': return hasSurgeryTrauma(target) || hasSurgeryLockedCondition(target); // LDB 10 l.184, LDB 18
    case 'reeducation': return hasRecoverableTrauma(target) || hasLimbAwaitingAid(target); // LDB 18 l.120/179
    // CRB 038 l.31, CRB 042 l.57
    case 'bandage': return plaiesOuvertesActives(cat) && !!target.plaieOuverte && !actesDeSoin(cat).some((acte) => retraitParSoins(acte, cat)?.bandage && besoinDuMode(target, acte, cat));
    case 'infection': return plaiesOuvertesActives(cat) && infectionsDePlaie(target) > 0; // CRB 038 l.31
    case 'munition': return lodgedAmmoCount(target, cat) > 0; // LDB 62 l.250
  }
}

/** Ce que dit l'acte `mode` d'un patient qui ne porte rien qu'il traite (`besoinDuMode`). */
const SANS_BESOIN = {
  blessures: 'heal.raisonPleinesBlessures', traumatisme: 'heal.raisonSansDechirure',
  chirurgie: 'heal.raisonSansChirurgie', reeducation: 'heal.raisonSansMembre', munition: 'heal.raisonSansMunition',
  infection: 'heal.raisonSansInfection',
  bandage: 'heal.raisonSansPlaieOuverte',
} as const satisfies Record<ActeDuCorps, MsgKey>;

/** Pourquoi `target` n'offre pas le mode de soin `mode` : la raison affichée, ou `null` (le mode s'offre).
 *  Verdict du PATIENT seul — le soigneur, l'offre et la bourse relèvent de `refusDeLActeALInfirmerie` (noyau). */
export function raisonDeModeDeSoin(target: Combatant, mode: HealMode, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (!besoinDuMode(target, mode, cat)) {
    if (estActeDuCorps(mode)) return t(SANS_BESOIN[mode]);
    return (retraitParSoins(mode, cat) && raisonVerrouDe(target, mode, cat)) || t('heal.raisonSansEtat', { etat: entreeDe('etats', mode, cat)?.label ?? mode });
  }
  if (mode !== 'blessures' || !target.soinRencontreUtilise) return null;
  return regimeDesBlessures(cat).regime === 'crb' ? t('heal.soinIncidentUtilise') : t('heal.raisonSoinDejaRecu'); // CRB 038 l.17, LDB 09 l.260
}

/** Modes disponibles pour soigner `target` : ceux dont `raisonDeModeDeSoin` est `null`. Le mode `traumatisme`
 *  (LDB 18 l.222) est hors-combat — les consommateurs en combat le filtrent (`raisonDeModeDeSoinEnCombat`). */
export function availableHealModes(target: Combatant, cat: Catalogue = catalogueDuProcessus()): HealMode[] {
  return actesDeSoin(cat).filter((m) => raisonDeModeDeSoin(target, m, cat) === null);
}

/** CRB 038 l.17. À défaut de circonstance aggravante, Intermédiaire (+0 DR)
 *  respecte aussi la limite en combat. LDB 09 l.269, LDB 62 l.250. L'acte d'un État : la Difficulté que sa source lui a
 *  posée (`ConditionInstance.difficulte`), sinon celle de `retireParSoins`. LDB 16 l.70 ; CRB 042 l.105 */
export function healDifficulty(mode: HealMode, cat: Catalogue = catalogueDuProcessus(), patient?: Combatant): Difficulty {
  if (mode === 'infection') return 'complexe'; // CRB 038 l.31
  const retrait = retraitParSoins(mode, cat);
  if (!retrait) return 'intermediaire';
  return patient?.conditions.find((c) => c.id === mode)?.difficulte ?? retrait.difficulty;
}

/** Actes IMMÉDIATS (un jet, une Action) : seuls offerts en combat et pendant une opération armée ; `traumatisme`,
 *  `chirurgie` et `reeducation` sont des actes au long cours. SOURCE UNIQUE du partage. */
const ACTES_IMMEDIATS: readonly ActeDuCorps[] = ['infection', 'blessures', 'munition', 'bandage'];
export const estActeImmediat = (mode: HealMode): boolean => !estActeDuCorps(mode) || ACTES_IMMEDIATS.includes(mode);

/** `raisonDeModeDeSoin` en combat : un mode hors-combat y est fermé. Verdict UNIQUE des gestes de soin en
 *  combat (`ouvrirLaGuerison`, réglage `soins.mode` et fenêtre du soin, `refusDuModeDuSoin`). */
export function raisonDeModeDeSoinEnCombat(target: Combatant, mode: HealMode, cat: Catalogue = catalogueDuProcessus()): string | null {
  return estActeImmediat(mode) ? raisonDeModeDeSoin(target, mode, cat) : t('heal.raisonHorsCombat');
}

/** Modes de soin qu'un soigneur combattant OUVRE sur `target` en combat (`soinDOuverture`) : lus par le ciblage-carte
 *  (mode par défaut) et par l'offre de la barre d'actions. */
export function modesDOuverture(target: Combatant, soigneur: Combatant, cat: Catalogue = catalogueDuProcessus()): HealMode[] {
  return actesDeSoin(cat).filter((m) => raisonDeModeDeSoinEnCombat(target, m, cat) === null && soinDOuverture(soigneur, m, target, cat) !== null);
}

/** Les cibles soignables de `pool` (`isHealable`) ; l'appelant borne `pool` à ce que `healer` atteint. */
export function healableTargets(pool: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return pool.filter((c) => isHealable(c, cat));
}

/** Soin de Blessures du Test `test` (LDB 09 l.260, l.527) : succès ⇒ BI+DR (plancher 0) ; échec de Guérison (l.262) ⇒ si
 *  BI+DR<0, perte de |BI+DR| PB (sinon 0). Renvoie le delta de PB (positif = soin, négatif = dégât). */
export function healWoundsDelta(intBonus: number, dr: number, success: boolean, test: TestDeSoin): number {
  const total = intBonus + dr;
  if (success) return Math.max(0, total);
  return test === 'guerison' && total < 0 ? total : 0;
}

/** Pions de l'État que retire le Test de soin `p` au DR `dr`, selon sa règle `retrait` (`retireParSoins`), bornés aux
 *  `stacks` présents. LDB 09 l.261, l.528 ; LDB 16 l.76, l.107 ; LDB 74 l.41 ; CRB 042 l.57, l.105. Décision de
 *  l'orchestrateur (2026-11-03, #3059) : la Dextérité sous Bandages retire 1 État. */
export function pionsRetiresParSoins(retrait: NonNullable<EtatData['retireParSoins']>, dr: number, stacks: number, success: boolean, p: ParametresDeSoin, cat: Catalogue = catalogueDuProcessus(), intBonus = 0): number {
  if (p.test === 'dexterite' && !bandageSeul(p.test, cat, p.roll)) return recoveredStacks(0, stacks, success);
  const bandage = retrait.bandage && p.bandages ? 1 : 0;
  // CRB 038 l.23+27 et CRB 042 l.57. La pose simple ne jette pas de dé.
  if (retrait.intBonus) {
    const soin = success && p.test !== 'dexterite' ? healWoundsDelta(intBonus, dr, true, p.test) : 0;
    return Math.min(stacks, soin + bandage);
  }
  if (p.test !== 'guerison') return recoveredStacks(0, stacks, success, retrait.perSL);
  return success ? Math.min(stacks, recoveredStacks(dr, stacks, true, retrait.perSL) + bandage) : 0;
}

/** Munitions Empaleuses logées (LDB 62 l.250) : nombre de flèches/carreaux/balles non retirés — pions de
 *  l'État `munition-logee` (`etats.json`), posé par l'Atout Empaleuse à distance sur Critique. */
export function lodgedAmmoCount(target: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return stacks(target, 'munition-logee', cat);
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
}

/** `target`, à 0 Blessure, porte-t-il un État dont la donnée bloque le soin (`bloqueLeSoinAZero`) ? Verdict de
 *  `cappedHealAmount` et du repos (`refusDeRecuperation`). LDB 16 l.74 ; CRB 042 l.103 */
export function soinBloqueAZero(target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return target.wounds.current === 0 && target.conditions.some((c) => c.value > 0 && entreeDe('etats', c.id, cat)?.bloqueLeSoinAZero === true);
}

/** Montant de PB effectivement rendus par un `delta` positif, plafonné par les munitions logées (LDB 62 l.250) et nul sous
 *  un soin bloqué (`soinBloqueAZero`) — calcul PUR, SOURCE UNIQUE du plafond de tout soin de PB (`applyHealWounds`, #473). */
export function cappedHealAmount(target: Combatant, delta: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (delta <= 0) return delta;
  if (soinBloqueAZero(target, cat)) return 0;
  const before = target.wounds.current;
  const cap = Math.max(before, target.wounds.max - lodgedAmmoCount(target, cat) - infectionsActives(target, cat));
  return Math.min(cap, before + delta) - before;
}

/** SOURCE UNIQUE de gain de Blessures (mutation), plafonné par `cappedHealAmount`. LDB 18 l.15 ; LDB 62 l.250 ;
 *  LDB 16 l.107 ; AA 07 l.9 ; CRB 042 l.57. Émet dans `a`, dans l'ordre, le fait de Blessures des PB réellement regagnés (0 pour un soin qui
 *  n'apporte rien, rien d'un drain vain), ceux de l'Hémorragie retirée et de sa sortie, ceux du réveil et
 *  de ses suites, puis la réconciliation. Un `delta` négatif est une perte (`loseWounds`, LDB 09 l.263). Rend la
 *  variation réelle des PB. */
export function applyHealWounds(
  target: Combatant, delta: number, a: Applique, opts: HealWoundsOptions = {},
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const { wake = true, vol, magique, source } = opts;
  if (delta < 0) return -loseWounds(target, -delta, null, a, 'sans', cat);
  const healed = cappedHealAmount(target, delta, cat);
  target.wounds.current += healed;
  // CRB 038 l.13, #253. Chaque PB rendu réduit le manque de toutes les journées en attente.
  // Une perte ultérieure ne reconstitue aucun de ces soldes.
  if (healed > 0) for (const r of target.recuperationsEnAttente ?? []) r.manque = Math.max(0, r.manque - healed);
  if (magique && healed > 0) a.push(...panserLaPlaie(target)); // CRB 038 l.31+35
  if (healed > 0 || !vol) a.push(entreeDeFait(target, { genre: 'blessures', cible: target.id, camp: campOf(target), valeur: healed, ...(vol ? { vol } : {}) }, source));
  if (delta === 0) return 0;
  // CRB 042 l.57 : tout PB regagné compte, quelle qu’en soit la source. Un Sort ou une Prière ne compte qu’une fois.
  if (healed > 0 && (magique || regimeDesBlessures(cat).regime === 'crb') && target.conditions.some((c) => c.id === COND.hemorragique)) {
    const sortieDuSaignement: Applique = [];
    for (const f of faitsDesPoses(target, [COND.hemorragique], () => removeCondition(target, COND.hemorragique, healed, sortieDuSaignement, cat))) a.push(entreeDeFait(target, f, source));
    a.push(...sortieDuSaignement);
  }
  if (wake && target.wounds.current > 0) {
    target.roundsAtZero = 0;
    reprendreConnaissance(target, a, source, cat);
  }
  // Le réveil ci-dessus retire TOUT l'Inconscient : celui qu'un fait toujours vivant PORTE (Fièvre
  // (Grave), LDB 20 l.170) revient par la réconciliation — un soin ne guérit pas la fièvre.
  a.push(...syncDerivedConditions(target, cat));
  return healed;
}

/** CRB 038 l.23+27 et CRB 042 l.57. Le Bandage engagé agit même sur échec. LDB 09 l.261+528 et AA 07 l.9. */
export function resolveSoinDEtat(target: Combatant, etat: HealMode, sl: number, success: boolean, p: ParametresDeSoin, cat: Catalogue, intBonus: number, deMaladresse?: number): EntreeDuJournal[] {
  const retrait = garanti(retraitParSoins(etat, cat), etat, 'retrait par un Test de soin');
  const log = retirerParSoins(target, etat, pionsRetiresParSoins(retrait, sl, stacks(target, etat, cat), success, p, cat, intBonus), cat);
  if (p.bandages || success) log.push(...panserLaPlaie(target));
  if (!success && deMaladresse !== undefined) maladresseDeSoin(target, deMaladresse, log, cat);
  return log;
}

/** CRB 038 l.19+27. Le double se lit sur le d100 validé, après les influences. */
export function exigeLeDeDeMaladresse(soin: { test?: TestDeSoin; roll: number | null; success: boolean }, acte: HealMode, cat: Catalogue): boolean {
  const regles = regimeDesBlessures(cat);
  return !soin.success && soin.test !== 'dexterite' && soin.roll != null && isDoubleRoll(soin.roll)
    && (acte === 'chirurgie' || acte === 'infection' ? regles.coeur : regles.regime) === 'crb';
}

/** CRB 038 l.17+19+23+27. Le d10 de la cascade ne réarme pas le soin de l'incident.
 *  Un patient à zéro reste à zéro. */
export function maladresseDeSoin(target: Combatant, de: number, log: Applique, cat: Catalogue): number {
  const perte = Math.min(de, Math.max(0, target.wounds.current - 1));
  return loseWounds(target, perte, null, log, 'sans', cat, 'maladresseDeSoin');
}

function retirerParSoins(target: Combatant, etat: HealMode, retrait: number, cat: Catalogue): Applique {
  const sortie: Applique = [];
  const [fait] = faitsDesPoses(target, [etat], () => removeCondition(target, etat, retrait, sortie, cat));
  const retires = -(fait?.valeur ?? 0);
  const nomDeLEtat = entreeDe('etats', etat, cat)?.label ?? etat;
  if (retires <= 0) return [ligneDeTexte(t('heal.etatResiste', { name: nomDe(target), etat: nomDeLEtat }))];
  return [ligneDeTexte(t('heal.etatRetire', { name: nomDe(target), n: retires, etat: nomDeLEtat })), ...sortie];
}

/** `c` porte-t-il une Blessure Critique de la rencontre qu'aucun pansement ne couvre encore ? LDB 09 l.260, LDB 72 l.20 */
export function plaieAPanser(c: Pick<Combatant, 'tookCriticalThisFight' | 'woundDressed'>): boolean {
  return !!c.tookCriticalThisFight && !c.woundDressed;
}

/** SOURCE UNIQUE de l'application d'un soin de Blessures (mode `blessures`) : delta BI+DR appliqué (mutation).
 *  Guérison (LDB 09 l.260-262) : l'échec peut blesser, Infection Mineure sur Échec Stupéfiant, réussi sous Bandages la
 *  Blessure Critique de la rencontre est pansée (`plaieAPanser`). Soin aux animaux (LDB 09 l.527) : le succès seul.
 *  Renvoie le journal et la variation réelle de PB, y compris au plafond (CRB 038 l.17+19). */
export function resolveWoundsHeal(
  target: Combatant, intBonus: number, sl: number, success: boolean, rng: RNG, p: ParametresDeSoin, cat: Catalogue = catalogueDuProcessus(), deMaladresse?: number,
): { log: EntreeDuJournal[]; healed: number } {
  // « Un patient ne peut bénéficier que d'UN JET de Guérison après chaque rencontre »
  // (LDB 09 l.260) : le jet est consommé même raté — sans MJ, on relancerait gratuitement jusqu'au succès.
  target.soinRencontreUtilise = true;
  const guerison = p.test === 'guerison';
  const crb = regimeDesBlessures(cat).regime === 'crb';
  const log: Applique = [];
  if (p.bandages || success) log.push(...panserLaPlaie(target));
  // CRB 042 l.57 et 100 l.44. Le Bandage s’ajoute aux seuls PB effectifs, avant le contrôle du réveil.
  if (p.bandages && crb) {
    for (const etat of actesDeSoin(cat)) {
      if (!estActeDuCorps(etat) && retraitParSoins(etat, cat)?.bandage && pionsRetirables(target, etat, false, cat) > 0) log.push(...retirerParSoins(target, etat, 1, cat));
    }
  }
  if (crb && !success) {
    const perte = deMaladresse === undefined ? 0 : maladresseDeSoin(target, deMaladresse, log, cat);
    return { log, healed: perte ? -perte : 0 };
  }
  const healed = applyHealWounds(target, healWoundsDelta(intBonus, sl, success, p.test), log, {}, cat);
  if (guerison && success && p.bandages && plaieAPanser(target)) target.woundDressed = true;
  // LDB 09 l.263
  if (!crb && coeurDeLaPartie(cat) !== '5e' && guerison && isAstoundingFailure(success, sl, getTestPolicy(cat).coeur)) log.push(...applyContraction(target, 'infection-mineure', false, rng, undefined, cat));
  return { log, healed };
}

/** Retrait d'une munition Empaleuse logée (LDB 62 l.250 : « Les flèches et les carreaux nécessitent
 *  un Test de Guérison Intermédiaire pour être retirés »). Un succès retire 1 munition (`munition-logee`,
 *  la plus ancienne pion) ; un échec ne retire rien. */
export function resolveExtractLodgedAmmo(target: Combatant, success: boolean, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const before = lodgedAmmoCount(target, cat);
  if (before <= 0) return [ligneDeTexte(t('heal.noLodged', { name: nomDe(target) }))];
  if (!success) return [ligneDeTexte(t('heal.lodgedResists', { name: nomDe(target) }))];
  const sortie: Applique = [ligneDeTexte(t('heal.lodgedRemoved', { name: nomDe(target), left: before - 1 }))];
  removeCondition(target, 'munition-logee', 1, sortie, cat);
  return sortie;
}
