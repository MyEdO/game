/**
 * Repos / nuit de sommeil — récupération hors combat (Livre de base FR).
 * Sources :
 *  - Exténué retiré par le repos (LDB 16 l.92) ; cadence « une nuit = tout retiré » (choix figé, LDB 16 l.101
 *    laisse la vitesse au MJ ; on prend la nuit complète, cohérente avec « une bonne nuit de sommeil »).
 *  - Soin de Blessures (LDB 18 l.296, volet a) : Test de Résistance Accessible (+20) ⇒ DR + Bonus
 *    d'Endurance Points de Blessure regagnés.
 *  - Cauchemars (LDB 21 l.95, exemple Horst) : héros marqué `nightmares` (auteur-assigné, jamais
 *    systémique) ⇒ Test de Calme Facile (+40).
 * Pur : mute `c`, renvoie le journal. Ne dépend que d'autres modules purs du moteur.
 *
 * En 5e, les Blessures se récupèrent à la clôture du jour et le sommeil conserve ses effets propres (CRB 038 l.13).
 * Soin de Blessures (LDB 18 l.296), DEUX volets cumulés par journée de repos :
 *  - volet a : « une fois par jour… Test de Résistance Accessible (+20)… DR + Bonus d'Endurance » ;
 *  - volet b : « pour chaque journée de repos, vous guérissez ÉGALEMENT le Bonus d'Endurance » (inconditionnel).
 *
 * Faim & Soif (LDB 18 l.338) : « sans nourriture ni boisson… ne peuvent pas récupérer de PB
 * ni se débarrasser de l'Exténué » — un héros AFFAMÉ (`isStarving`, suivi des rations par
 * `engine/provisions.ts`) ne regagne ni PB ni Exténué par le repos (dette levée, #T2).
 *
 * #T3 (cascade d'horloge) : la PROGRESSION des maladies (LDB 20 — incubation/durée en jours
 * CALENDAIRES) et la CONVALESCENCE des traumas (LDB 18 l.222 — « un nombre de jours égal à 30 – votre Bonus d'Endurance »)
 * ne dépendent PAS du sommeil : elles sont décomptées par l'entretien quotidien (`noyau/upkeep.ts`,
 * sur franchissement de jour, quel que soit le chemin — avancerLeTemps, repos, voyage). `restRecovery`
 * ne garde que ce qui dépend du SOMMEIL. `dailyDiseaseUpkeep` (ci-dessous) reste dans ce module
 * (pur) car il réconcilie les États DÉRIVÉS des passifs de maladie (`syncDerivedConditions`), ce qui
 * importe `conditions` — interdit dans `disease.ts` (cycle d'import via characteristics).
 */
import { Combatant, UpkeepDeferTest, type Difficulty } from './types';
import { RNG } from './dice';
import { rollTest, type TestResult } from './tests';
import { effectiveChar, bonus } from './characteristics';
import { testValue, type TestDesigne } from './skills';
import {
  removeCondition,
  reprendreConnaissance,
  stacks,
  hasCondition,
  nightmareCheck,
  syncDerivedConditions,
  derivedStacks,
  faitsDesPoses,
  COND,
  TEST_DES_CAUCHEMARS,
} from './conditions';
import { type Applique, entreeDeFait } from './faits';
import {
  tickDisease,
  diseaseBlesseCount,
  applyDiseasePersist,
  entreeDeDureeDeMaladie,
  maladieDeclaree,
  sansEcheance,
  type CycleDeFiche,
  type Disease,
} from './disease';
import { MINUTES_PER_DAY } from './clock';
import { isStarving, isThirsty, isDeprived } from './provisions';
import { regimeDesBlessures } from './regimeDesBlessures';
import { applyHealWounds, cappedHealAmount } from './healing';
import { campOf } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { nomDe } from './nom';
import { garanti } from '../lib/garanti';
import { ligneDeTexte, type EntreeDuJournal } from './journal';

/** Le Test de récupération de la nuit, tel que le jet d'office, l'étape de cascade et le Test différé d'un PNJ gardé le
 *  lisent : son enjeu de nuit, son libellé, la compétence testée et sa Difficulté. LDB 18 l.296 */
export function testDeRecuperation(): { kind: 'recuperation'; label: PlayerText; test: TestDesigne; difficulty: Difficulty } {
  return { kind: 'recuperation', label: t('step.recuperation'), test: { skill: { id: 'resistance' } }, difficulty: 'accessible' };
}

/** États qui empêchent un repos réparateur. LDB 16 l.105 */
function unstable(c: Combatant, cat: Catalogue): boolean {
  return regimeDesBlessures(cat).regime !== 'crb' && hasCondition(c, 'hemorragique', cat);
}

/** Empoisonné à 0 Blessure : aucune Blessure soignée. LDB 16 l.74 */
function soinEmpoisonne(c: Combatant, cat: Catalogue): boolean {
  return hasCondition(c, 'empoisonne', cat) && c.wounds.current === 0;
}

/** Le motif d'un repos qui ne rend aucune Blessure (`rest.refus.<motif>`). */
export type MotifDeRefusDeRecuperation = 'instable' | 'empoisonne' | 'prive';

/** Pourquoi le repos ne rend à `c` aucune Blessure : États à stabiliser (`unstable`), Empoisonné à 0
 *  Blessure (`soinEmpoisonne`), privation (`isDeprived`) ; `null` sinon. Verdict de `needsRecoveryRoll`,
 *  du soin d'`applyRecoveryDay` et des alertes du repos en vue. LDB 16 l.74, l.105 ; LDB 18 l.338 */
export function refusDeRecuperation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): MotifDeRefusDeRecuperation | null {
  if (unstable(c, cat)) return 'instable';
  if (soinEmpoisonne(c, cat)) return 'empoisonne';
  return isDeprived(c) ? 'prive' : null;
}

/** Le constat qu'une nuit écrit pour un dormeur que le repos ne soigne pas (`refusDeRecuperation`), sans son nom :
 *  le message et ses paramètres ; `null` s'il récupère. Partagé par la nuit d'un bloc (`restRecovery`) et la
 *  nuit en cascade (`buildNightCascade`). */
export function constatSansRecuperation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { cle: MsgKey; params?: Record<string, string> } | null {
  if (c.dead || c.outOfRencontre) return null;
  switch (refusDeRecuperation(c, cat)) {
    case 'instable': return { cle: 'rest.noRest' };
    case 'empoisonne': return { cle: 'rest.empoisonneSansRepos' };
    case 'prive': return { cle: 'rest.deprived', params: { etat: isStarving(c) && isThirsty(c) ? t('rest.deprivedBoth') : isThirsty(c) ? t('rest.deprivedThirst') : t('rest.deprivedHunger') } };
    case null: return null;
  }
}

/**
 * UNE journée de maladie (LDB 20) pour `c` — appelée par l'entretien quotidien (#T3) à CHAQUE
 * franchissement de jour (repos OU PAS) : fait avancer incubation/durée (`tickDisease`), applique les
 * soins d'un soignant (LDB 09 l.265) sur une Durée qui court ce jour-là (MDG 14 l.232), puis réconcilie
 * les États PORTÉS par les passifs des symptômes (Malaise → Exténué l.188, Fièvre (Grave) → Inconscient
 * l.170) — SOCLE `syncDerivedConditions`, jamais un delta de compte par symptôme.
 * Mute `c`, renvoie le journal.
 */
export function dailyDiseaseUpkeep(
  c: Combatant, rng: RNG, defer: UpkeepDeferTest, caredFor = false,
  peutDeclarer: CycleDeFiche['peutDeclarer'] = undefined, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (c.dead || !c.diseases?.length) return [];
  const duree = new Map(c.diseases.filter(maladieDeclaree).map((dz) => [dz, dz.minutesLeft]));
  const log = tickDisease(c, MINUTES_PER_DAY, rng, defer, bonus(effectiveChar(c, 'endurance', cat)), peutDeclarer, cat);
  if (caredFor) {
    for (const dz of c.diseases ?? []) {
      // LDB 09 l.265 ; MDG 14 l.232
      if (dz.minutesLeft < (duree.get(dz) ?? 0) && dz.minutesLeft > MINUTES_PER_DAY) dz.minutesLeft -= MINUTES_PER_DAY;
    }
  }
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/**
 * FIN d'une infection persistante (`LDB 20 l.200`) : la résolution du Test de fin (`applyDiseasePersist`)
 * ET la réconciliation des États PORTÉS par les passifs de ses symptômes qu'elle entraîne (l.188 :
 * maladie guérie → l'Exténué du Malaise part). SOURCE UNIQUE des deux gestes — l'applier de nuit
 * (`noyau/restFlow.ts`) comme tout autre appelant passent par ici, jamais par la moitié.
 *
 * Le foyer est CE module et non `disease.ts` : la réconciliation lit `conditions`, que `disease.ts` ne
 * peut pas importer (cycle mesuré `conditions` → `trauma` → `disease`).
 */
export function applyDiseaseEnd(
  c: Combatant, diseaseName: string, success: boolean, sl: number, rng: RNG, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  const log = applyDiseasePersist(c, diseaseName, success, sl, rng, cat);
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/** Les maladies portées que guérirait `cureDiseases`, la seule `disease` quand elle est nommée. */
export const maladiesAGuerir = (c: Combatant, disease: string | undefined): Disease[] =>
  (c.diseases ?? []).filter((d) => !disease || d.id === disease);

/** Retire jusqu'à `n` maladies de `c`, la seule `disease` quand elle est nommée, actives d'abord, l'immunité après
 *  guérison et les États que portaient leurs symptômes compris. Mute `c`, renvoie le journal. LDB 43 l.54-60 ;
 *  LDB 20 l.127-129 ; MSR 08 l.70 */
export function cureDiseases(c: Combatant, n: number, disease: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  if (!c.diseases?.length || n <= 0) return [];
  const log: EntreeDuJournal[] = [];
  const order = maladiesAGuerir(c, disease).sort((a, b) => (maladieDeclaree(a) ? 0 : 1) - (maladieDeclaree(b) ? 0 : 1));
  const removed = new Set(order.slice(0, n));
  c.diseases = c.diseases.filter((d) => !removed.has(d));
  for (const d of removed) {
    log.push(ligneDeTexte(t('rest.cured', { name: nomDe(c), disease: refLabel('maladies', { id: d.id }, undefined, cat) })));
    if (entreeDe('maladies', d.id, cat)?.immuneAfterCure) c.diseaseImmunities = [...(c.diseaseImmunities ?? []), d.id];
  }
  log.push(...syncDerivedConditions(c, cat));
  return log;
}

/** Le filtre d'un raccourcissement de maladie : `disease` en scope l'id, `once` exclut une maladie déjà bénie. */
export interface OptionsDeBenediction { disease?: string; once?: boolean }

/** La maladie ACTIVE à Durée décomptée que raccourcirait `blessDiseaseDuration`, ou `undefined`. LDB 41 l.84 ; MSR 08 l.74 */
export function maladieABenir(c: Combatant, opts: OptionsDeBenediction = {}, cat: Catalogue = catalogueDuProcessus()): Disease | undefined {
  return (c.diseases ?? []).find((d) => maladieDeclaree(d) && !sansEcheance(d.id, cat)
    && (!opts.disease || d.id === opts.disease)
    && (!opts.once || !d.convalescenceBlessed));
}

/** Raccourcit la maladie active `dz` de `c` (`maladieABenir`) de `days` jour(s), jamais sous 1 jour restant ni au-delà de
 *  sa durée ; `once` pose son verrou. Mute `c`, rend la Durée raccourcie (0 : inchangée). LDB 41 l.84 ; MSRC 04 l.186, l.241 */
export function blessDiseaseDuration(c: Combatant, dz: Disease, days: number, once: boolean | undefined = undefined): Applique {
  if (once) dz.convalescenceBlessed = true;
  const avant = dz.minutesLeft;
  dz.minutesLeft = Math.min(avant, Math.max(MINUTES_PER_DAY, avant - Math.max(0, days) * MINUTES_PER_DAY));
  const jours = dz.minutesLeft === avant ? 0 : Math.max(1, Math.round((avant - dz.minutesLeft) / MINUTES_PER_DAY));
  return [entreeDeDureeDeMaladie(c, dz.id, jours ? -jours : 0)];
}

/** Jet d'une nuit (bilan structuré de la modale de Repos) : récupération ou cauchemars. */
export interface RestRoll extends Pick<TestResult, 'target' | 'roll' | 'sl' | 'success'> {
  kind: 'recuperation' | 'cauchemar';
  base: number;
}

/** Un héros doit-il lancer le Test de récupération à son échéance (CRB 038 l.13, LDB 18 l.296) ? (Non si mort/éjecté, refusé par
 *  `refusDeRecuperation`, ou PB plein.) Sépare la DÉCISION du jet (pour différer en cascade) de son application. */
export function needsRecoveryRoll(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !c.dead && !c.outOfRencontre && refusDeRecuperation(c, cat) === null && c.wounds.current < c.wounds.max;
}

/** CRB 038 l.13. Pendant le report, les soins réduisent le manque sur la fiche du patient
 *  (applyHealWounds). Le Test, même raté, ne peut consommer sa journée qu’une fois. */
export function solderLaRecuperation(c: Combatant, jour: number): number {
  const attentes = c.recuperationsEnAttente;
  const i = attentes?.findIndex((r) => r.jour === jour) ?? -1;
  if (!attentes || i < 0) return 0;
  const [solde] = attentes.splice(i, 1);
  if (!attentes.length) delete c.recuperationsEnAttente;
  return solde.manque;
}

/** CRB 038 l.13, #6164 c.7655114408. La journée écoulée fixe le repos et les Blessures à récupérer.
 *  Le plafond de soin et les verrous demeurent ceux du patient à la validation. */
interface JourDeRecuperation {
  blessuresARecuperer: number;
  journeeDeRepos: boolean;
}

/** CRB 038 l.13 et LDB 18 l.296. Le BE de repos est indépendant du succès. */
function rendreLesBlessures(c: Combatant, roll: { sl: number; success: boolean } | null, be: number, a: Applique, cat: Catalogue, jour?: JourDeRecuperation): void {
  if (refusDeRecuperation(c, cat) !== null || c.wounds.current >= c.wounds.max) return;
  const gain = (roll?.success ? Math.max(0, roll.sl) + be : 0) + (jour && !jour.journeeDeRepos ? 0 : be);
  const montant = cappedHealAmount(c, jour ? Math.min(gain, jour.blessuresARecuperer) : gain, cat) - diseaseBlesseCount(c, cat);
  if (montant > 0) applyHealWounds(c, montant, a, { wake: !!jour }, cat);
}

/**
 * En 5e, `jour` applique les PB à la validation du Test de fin de journée (CRB 038 l.13). Sans `jour`, seule
 * la nuit fait son œuvre (CRB 042 l.93-95). En 4e, le sommeil comprend le Test de récupération — ou `null` si aucun
 * jet n'était requis (LDB 16 l.92 ; LDB 18 l.296, l.28 ; LDB 20 l.145). Mute `c` et émet les faits dans `a`.
 * Partagé par `restRecovery` (eager) et l'applicateur de cascade « recuperation » — zéro duplication.
 */
export function applyRecoveryDay(
  c: Combatant, recoveryRoll: { sl: number; success: boolean } | null, a: Applique, cat: Catalogue = catalogueDuProcessus(),
  jour?: JourDeRecuperation,
): void {
  if (c.dead || c.outOfRencontre || unstable(c, cat)) return;
  const be = bonus(effectiveChar(c, 'endurance', cat));
  // CRB 038 l.13. La clôture ne joue aucun des effets du sommeil (CRB 042 l.93-95).
  if (jour) return rendreLesBlessures(c, recoveryRoll, be, a, cat, jour);
  // Faim & Soif (LDB 18 l.338) : un héros PRIVÉ (affamé OU assoiffé) ne récupère ni PB ni Exténué naturellement.
  const starving = isDeprived(c);
  // LDB 20 l.145, l.188
  const derives = derivedStacks(c, 'extenue', cat);
  const fat = stacks(c, 'extenue', cat);
  const removable = starving ? 0 : Math.max(0, fat - derives);
  if (removable > 0) removeCondition(c, 'extenue', removable, a, cat);
  // LDB 18 l.296 ; LDB 62 l.250 ; LDB 20 l.145 ; LDB 18 l.28
  if (regimeDesBlessures(cat).coeur === 'crb') {
    a.push(...syncDerivedConditions(c, cat));
    return;
  }
  rendreLesBlessures(c, recoveryRoll, be, a, cat);
  if (c.wounds.current > 0) {
    c.roundsAtZero = 0;
    reprendreConnaissance(c, a, undefined, cat);
    const aTerre = stacks(c, COND.aTerre, cat);
    if (aTerre > 0) {
      for (const f of faitsDesPoses(c, [COND.aTerre], () => removeCondition(c, COND.aTerre, aTerre, a, cat))) a.push(entreeDeFait(c, f));
    }
  }
  // Le réveil ci-dessus retire TOUT l'Inconscient : celui qu'un fait toujours vivant PORTE (Fièvre
  // (Grave), LDB 20 l.170 — « vous obligeant à rester alité ») revient par la réconciliation.
  a.push(...syncDerivedConditions(c, cat));
}

/** La nuit d'un dormeur vivant dont les Tests sont des étapes : la récupération (Résistance Accessible, LDB 18 l.296)
 *  et les cauchemars (Calme Facile, LDB 21 l.95) partent par `jet` ; sans Test utile, la récupération s'applique ici, et
 *  la nuit dit pourquoi le dormeur ne récupère pas (`constatSansRecuperation`). Rend les lignes de ce qu'elle applique.
 *  Partagé par la nuit du groupe (`buildNightCascade`) et celle d'un membre de la réserve (`runDailyUpkeep`). */
export function nuitDuDormeur(c: Combatant, jet: UpkeepDeferTest, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  if (regimeDesBlessures(cat).coeur === 'ldb' && needsRecoveryRoll(c, cat)) {
    jet(testDeRecuperation());
  } else {
    const sans = constatSansRecuperation(c, cat);
    applyRecoveryDay(c, null, lignes, cat);
    if (sans) lignes.push(ligneDeTexte(t(sans.cle, { ...sans.params, name: nomDe(c) })));
  }
  if (c.nightmares) jet({ kind: 'cauchemar', label: t('step.cauchemars'), test: TEST_DES_CAUCHEMARS, difficulty: 'facile' });
  return lignes;
}

/** Le repos de `c` sur `days` jours : chaque jour, le Test de récupération et sa conséquence (`applyRecoveryDay`), puis
 *  les cauchemars. Rend le journal, jour par jour ; `bilan` reçoit les jets et les constats du séjour, dont un seul fait
 *  de Blessures pour tout le gain et le réveil. */
export function restRecovery(
  c: Combatant, rng: RNG, days = 1, bilan: { jets: RestRoll[]; constats: EntreeDuJournal[] } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (c.dead || c.outOfRencontre) return []; // un mort / éjecté ne se repose pas
  const journal: EntreeDuJournal[] = [];
  const ajouter = (cle: MsgKey, params?: Parameters<typeof t>[1]) => {
    journal.push(ligneDeTexte(t(cle, { ...params, name: nomDe(c) })));
    bilan?.constats.push(ligneDeTexte(t(cle, { ...params, name: '' }).trimStart()));
  };
  // LDB 16 l.105 : un dormeur à stabiliser ne se repose pas du tout (ni Exténué, ni cauchemars).
  if (unstable(c, cat)) {
    const sans = garanti(constatSansRecuperation(c, cat), c.id, 'dormeur à stabiliser');
    ajouter(sans.cle, sans.params);
    return journal;
  }

  const startPB = c.wounds.current;
  const hadFatigue = stacks(c, 'extenue', cat) > 0;
  let nightmareNights = 0;
  const reveils: EntreeDuJournal[] = [];

  for (let d = 0; d < Math.max(1, days); d++) {
    // volet a (LDB 18 l.296) : Test de Résistance Accessible (+20) — lancé seulement si utile (PB < max, non affamé).
    let roll: { sl: number; success: boolean } | null = null;
    if (regimeDesBlessures(cat).coeur === 'ldb' && needsRecoveryRoll(c, cat)) {
      const recuperation = testDeRecuperation();
      const base = testValue(c, recuperation.test, undefined, cat);
      const res = rollTest({ porteur: c.id, teste: recuperation.test }, base, recuperation.difficulty, rng, 0, undefined, cat);
      bilan?.jets.push({ kind: 'recuperation', base, target: res.target, roll: res.roll, sl: res.sl, success: res.success });
      roll = { sl: res.sl, success: res.success };
    }
    const sortie: Applique = [];
    applyRecoveryDay(c, roll, sortie, cat);
    reveils.push(...sortie.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === COND.inconscient && e.fait.valeur < 0));
    journal.push(...sortie);
    // Cauchemars (LDB 21 l.95) : une nuit marquée peut regagner un Exténué.
    if (c.nightmares) {
      const before = stacks(c, 'extenue', cat);
      const out: { base: number; result: import('./tests').TestResult }[] = [];
      nightmareCheck(c, testValue(c, TEST_DES_CAUCHEMARS, undefined, cat), rng, out, cat); // LDB 21 l.95
      for (const o of out) bilan?.jets.push({ kind: 'cauchemar', base: o.base, target: o.result.target, roll: o.result.roll, sl: o.result.sl, success: o.result.success });
      if (stacks(c, 'extenue', cat) > before) nightmareNights++;
    }
  }

  const healed = c.wounds.current - startPB;
  if (healed > 0) bilan?.constats.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: healed }));
  bilan?.constats.push(...reveils);
  const sans = constatSansRecuperation(c, cat);
  if (sans) ajouter(sans.cle, sans.params);
  if (hadFatigue && stacks(c, 'extenue', cat) === 0) ajouter('rest.fatigueGone');
  if (nightmareNights > 0) ajouter('rest.nightmares', { n: nightmareNights, total: days, s: days > 1 ? 's' : '' });
  return journal;
}
