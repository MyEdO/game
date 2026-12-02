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
import { rollTest } from './tests';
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
  basculerHorsDeCombat,
  COND,
  TEST_DES_CAUCHEMARS,
} from './conditions';
import { type Applique, entreeDeFait } from './faits';
import { tickDisease, diseaseBlesseCount, applyDiseasePersist, maladieDeclaree, type CycleDeFiche, type Disease } from './disease';
import { MINUTES_PER_DAY } from './clock';
import { isStarving, isThirsty, isDeprived } from './provisions';
import { applyHealWounds } from './healing';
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
function unstable(c: Combatant): boolean {
  return hasCondition(c, 'hemorragique');
}

/** Empoisonné à 0 Blessure : aucune Blessure soignée. LDB 16 l.74 */
function soinEmpoisonne(c: Combatant): boolean {
  return hasCondition(c, 'empoisonne') && c.wounds.current === 0;
}

/** Le motif d'un repos qui ne rend aucune Blessure (`rest.refus.<motif>`). */
export type MotifDeRefusDeRecuperation = 'instable' | 'empoisonne' | 'prive';

/** Pourquoi le repos ne rend à `c` aucune Blessure : États à stabiliser (`unstable`), Empoisonné à 0
 *  Blessure (`soinEmpoisonne`), privation (`isDeprived`) ; `null` sinon. Verdict de `needsRecoveryRoll`,
 *  du soin d'`applyRecoveryDay` et des alertes du repos en vue. LDB 16 l.74, l.105 ; LDB 18 l.338 */
export function refusDeRecuperation(c: Combatant): MotifDeRefusDeRecuperation | null {
  if (unstable(c)) return 'instable';
  if (soinEmpoisonne(c)) return 'empoisonne';
  return isDeprived(c) ? 'prive' : null;
}

/** Le constat qu'une nuit écrit pour un dormeur que le repos ne soigne pas (`refusDeRecuperation`), sans son nom :
 *  le message et ses paramètres ; `null` s'il récupère. Partagé par la nuit d'un bloc (`restRecovery`) et la
 *  nuit en cascade (`buildNightCascade`). */
export function constatSansRecuperation(c: Combatant): { cle: MsgKey; params?: Record<string, string> } | null {
  if (c.dead || c.outOfRencontre) return null;
  switch (refusDeRecuperation(c)) {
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

/**
 * PURGE de maladies par miracle (Jalon 2.6 — Amère catharsis, LDB 42 : « aspire un poison, ou
 * une maladie, de la cible, le retirant complètement de son organisme ») : retire jusqu'à `n`
 * maladies (actives d'abord), avec immunité post-guérison (Vérole Urticante) et réconciliation
 * des États PORTÉS par les passifs de leurs symptômes. Mute `c`, renvoie le journal.
 */
export function cureDiseases(c: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  if (!c.diseases?.length || n <= 0) return [];
  const log: EntreeDuJournal[] = [];
  const order = [...c.diseases].sort((a, b) => (maladieDeclaree(a) ? 0 : 1) - (maladieDeclaree(b) ? 0 : 1));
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

/** La maladie ACTIVE que raccourcirait `blessDiseaseDuration`, ou `undefined`. */
export function maladieABenir(c: Combatant, opts: OptionsDeBenediction = {}): Disease | undefined {
  return (c.diseases ?? []).find((d) => maladieDeclaree(d)
    && (!opts.disease || d.id === opts.disease)
    && (!opts.once || !d.convalescenceBlessed));
}

/** La raison dite quand aucune maladie n'est à raccourcir. */
export const aucuneMaladieABenir = (c: Combatant, opts: OptionsDeBenediction): string =>
  t('rest.noDiseaseToBless', { name: nomDe(c), ciblee: opts.disease ? t('rest.fragTargeted') : '', benie: opts.once ? t('rest.fragAlreadyBlessed') : '' });

/**
 * Raccourcit la maladie ACTIVE `dz` de `c` (`maladieABenir`) de `days` jour(s), jamais sous 1 jour restant ni
 * au-delà de sa durée : un raccourcissement n'allonge jamais une maladie. `once` marque le verrou « une fois
 * par maladie » (Bénédiction de Convalescence, LDB 41). Mute `c`. MSRC 4 l.186, l.241
 */
export function blessDiseaseDuration(
  c: Combatant, dz: Disease, days: number, once: boolean | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): string[] {
  if (once) dz.convalescenceBlessed = true;
  const avant = dz.minutesLeft;
  dz.minutesLeft = Math.min(avant, Math.max(MINUTES_PER_DAY, avant - Math.max(0, days) * MINUTES_PER_DAY));
  const disease = refLabel('maladies', { id: dz.id }, undefined, cat);
  if (dz.minutesLeft === avant) return [t('rest.diseaseUnchanged', { name: nomDe(c), disease })];
  const jours = Math.max(1, Math.round((avant - dz.minutesLeft) / MINUTES_PER_DAY));
  const resteJ = Math.round(dz.minutesLeft / MINUTES_PER_DAY);
  return [t('rest.diseaseShortened', { name: nomDe(c), disease, days: jours, s: jours > 1 ? 's' : '', left: resteJ })];
}

/** Jet d'une nuit (bilan structuré de la modale de Repos) : récupération ou cauchemars. */
export interface RestRoll {
  kind: 'recuperation' | 'cauchemar';
  base: number;
  target: number;
  roll: number;
  sl: number;
  success: boolean;
}

/**
 * Repos de `days` journée(s) pour UN personnage (défaut 1 = « Dormir jusqu'à l'aube »). Par journée :
 * dissipe l'Exténué (sommeil, LDB 16 l.92/101), soigne les PB (LDB 18 l.296 volet a Résistance +20 → DR+BE,
 * ET volet b +BE inconditionnel), puis les cauchemars (LDB 21 l.95) peuvent en regagner un. Réveille un
 * Inconscient et relève un héros À Terre dès qu'il repasse > 0 PB (LDB 18 l.15). Mute `c`, renvoie un résumé.
 * Le bilan reçoit les jets structurés et les notes de la nuit sans le nom du porteur.
 * (Maladies/convalescence : décomptées par l'entretien quotidien — cf. en-tête #T3.)
 */
/** Un héros doit-il LANCER le Test de récupération cette nuit ? (Non si mort/éjecté, refusé par
 *  `refusDeRecuperation`, ou PB plein.) Sépare la DÉCISION du jet (pour différer en cascade) de son application. */
export function needsRecoveryRoll(c: Combatant): boolean {
  return !c.dead && !c.outOfRencontre && refusDeRecuperation(c) === null && c.wounds.current < c.wounds.max;
}

/**
 * Applique UNE journée de récupération à `c` étant donné le JET de Résistance (volet a) — ou `null`
 * si aucun jet n'était requis (PB plein, affamé). Sépare le jet (différable/influençable en cascade)
 * de sa CONSÉQUENCE : dissipation d'Exténué (sommeil, 16 l.91), soin volet a (DR+BE sur réussite) +
 * volet b (+BE inconditionnel, LDB 18 l.296), plafond « blessé » (LDB 20 l.145), réveil (l.28). Mute `c` ; renvoie
 * `{ wokeUp }` (l'appelant journalise — `restRecovery` agrège, la cascade journalise par étape) ; les sorties
 * d'États du jour sont émises dans `a`.
 * Partagé par `restRecovery` (eager) et l'applicateur de cascade « recuperation » — zéro duplication.
 */
export function applyRecoveryDay(
  c: Combatant, recoveryRoll: { sl: number; success: boolean } | null, a: Applique, cat: Catalogue = catalogueDuProcessus(),
): { wokeUp: boolean } {
  if (c.dead || c.outOfRencontre || unstable(c)) return { wokeUp: false };
  const be = bonus(effectiveChar(c, 'endurance', cat));
  // Faim & Soif (LDB 18 l.338) : un héros PRIVÉ (affamé OU assoiffé) ne récupère ni PB ni Exténué naturellement.
  const starving = isDeprived(c);
  // LDB 20 l.145, l.188
  const derives = derivedStacks(c, 'extenue');
  const blesse = diseaseBlesseCount(c, cat);
  const fat = stacks(c, 'extenue');
  const removable = starving ? 0 : Math.max(0, fat - derives);
  if (removable > 0) removeCondition(c, 'extenue', removable, a, cat);
  const dayStartPB = c.wounds.current;
  const soin = refusDeRecuperation(c) === null;
  // volet a : DR + BE sur réussite (une fois par jour). SOURCE UNIQUE `applyHealWounds` — plafonné
  // par munition Empaleuse logée (LDB 62 l.250) comme les autres chemins ; ni verrou « soin de
  // rencontre » (Guérison seulement) ni réveil ici — le réveil du repos (+ À Terre) reste géré
  // ci-dessous (`applyHealWounds` ne couvre pas À Terre).
  if (soin && recoveryRoll?.success && c.wounds.current < c.wounds.max)
    applyHealWounds(c, Math.max(0, recoveryRoll.sl) + be, { wake: false, log: () => [] }, cat);
  // volet b : +BE INCONDITIONNEL.
  if (soin && c.wounds.current < c.wounds.max) applyHealWounds(c, be, { wake: false, log: () => [] }, cat);
  // Symptôme « blessé » : la plaie reste ouverte.
  if (blesse > 0) basculerHorsDeCombat(c, null, () => { c.wounds.current = Math.max(dayStartPB, c.wounds.current - blesse); });
  // Réveil : > 0 PB lève l'Inconscient et relève l'À Terre (l.28). PAS applyHealWounds (soin de rencontre).
  let wokeUp = false;
  if (c.wounds.current > 0) {
    c.roundsAtZero = 0;
    wokeUp = reprendreConnaissance(c, a, cat);
    const aTerre = stacks(c, COND.aTerre);
    if (aTerre > 0) {
      for (const f of faitsDesPoses(c, [COND.aTerre], () => removeCondition(c, COND.aTerre, aTerre, a, cat))) a.push(entreeDeFait(c, f));
    }
  }
  // Le réveil ci-dessus retire TOUT l'Inconscient : celui qu'un fait toujours vivant PORTE (Fièvre
  // (Grave), LDB 20 l.170 — « vous obligeant à rester alité ») revient par la réconciliation.
  a.push(...syncDerivedConditions(c, cat));
  return { wokeUp };
}

/** La nuit d'un dormeur vivant dont les Tests sont des étapes : la récupération (Résistance Accessible, LDB 18 l.296)
 *  et les cauchemars (Calme Facile, LDB 21 l.95) partent par `jet` ; sans Test utile, la récupération s'applique ici, et
 *  la nuit dit pourquoi le dormeur ne récupère pas (`constatSansRecuperation`). Rend les lignes de ce qu'elle applique.
 *  Partagé par la nuit du groupe (`buildNightCascade`) et celle d'un membre de la réserve (`runDailyUpkeep`). */
export function nuitDuDormeur(c: Combatant, jet: UpkeepDeferTest, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  if (needsRecoveryRoll(c)) {
    jet(testDeRecuperation());
  } else {
    const avant = c.wounds.current;
    const sans = constatSansRecuperation(c);
    const sortie: Applique = [];
    const { wokeUp } = applyRecoveryDay(c, null, sortie, cat);
    if (c.wounds.current > avant) lignes.push(ligneDeTexte(t('rf.recovered', { name: nomDe(c), n: c.wounds.current - avant })));
    if (wokeUp) lignes.push(ligneDeTexte(t('heal.awake', { name: nomDe(c) })));
    lignes.push(...sortie);
    if (sans) lignes.push(ligneDeTexte(t(sans.cle, { ...sans.params, name: nomDe(c) })));
  }
  if (c.nightmares) jet({ kind: 'cauchemar', label: t('step.cauchemars'), test: TEST_DES_CAUCHEMARS, difficulty: 'facile' });
  return lignes;
}

export function restRecovery(
  c: Combatant, rng: RNG, days = 1, bilan: { jets: RestRoll[]; notes: string[] } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal[] {
  if (c.dead || c.outOfRencontre) return []; // un mort / éjecté ne se repose pas
  const journal: EntreeDuJournal[] = [];
  const ajouter = (cle: MsgKey, params?: Parameters<typeof t>[1]) => {
    journal.push(ligneDeTexte(t(cle, { ...params, name: nomDe(c) })));
    if (bilan) bilan.notes.push(t(cle, { ...params, name: '' }).trimStart());
  };
  // LDB 16 l.105 : un dormeur à stabiliser ne se repose pas du tout (ni Exténué, ni cauchemars).
  if (unstable(c)) {
    const sans = garanti(constatSansRecuperation(c), c.id, 'dormeur à stabiliser');
    ajouter(sans.cle, sans.params);
    return journal;
  }

  const startPB = c.wounds.current;
  const hadFatigue = stacks(c, 'extenue') > 0;
  let nightmareNights = 0;
  let wokeUp = false;

  for (let d = 0; d < Math.max(1, days); d++) {
    // volet a (LDB 18 l.296) : Test de Résistance Accessible (+20) — lancé seulement si utile (PB < max, non affamé).
    let roll: { sl: number; success: boolean } | null = null;
    if (needsRecoveryRoll(c)) {
      const recuperation = testDeRecuperation();
      const base = testValue(c, recuperation.test, undefined, cat);
      const res = rollTest({ porteur: c.id, teste: recuperation.test }, base, recuperation.difficulty, rng);
      bilan?.jets.push({ kind: 'recuperation', base, target: res.target, roll: res.roll, sl: res.sl, success: res.success });
      roll = { sl: res.sl, success: res.success };
    }
    // Conséquence du jour (dissipation + soin volets a/b + plafond blessé + réveil) — logique PARTAGÉE.
    const sortie: Applique = [];
    if (applyRecoveryDay(c, roll, sortie, cat).wokeUp) wokeUp = true;
    journal.push(...sortie);
    // Cauchemars (LDB 21 l.95) : une nuit marquée peut regagner un Exténué.
    if (c.nightmares) {
      const before = stacks(c, 'extenue');
      const out: { base: number; result: import('./tests').TestResult }[] = [];
      nightmareCheck(c, testValue(c, TEST_DES_CAUCHEMARS, undefined, cat), rng, out, cat); // LDB 21 l.95
      for (const o of out) bilan?.jets.push({ kind: 'cauchemar', base: o.base, target: o.result.target, roll: o.result.roll, sl: o.result.sl, success: o.result.success });
      if (stacks(c, 'extenue') > before) nightmareNights++;
    }
  }

  const healed = c.wounds.current - startPB;
  const span = days > 1 ? t('rest.spanDays', { n: days }) : t('rest.spanNight');
  if (healed > 0) ajouter('rest.healed', { n: healed, span });
  if (wokeUp) ajouter('heal.awake');
  const sans = constatSansRecuperation(c);
  if (sans) ajouter(sans.cle, sans.params);
  if (hadFatigue && stacks(c, 'extenue') === 0) ajouter('rest.fatigueGone');
  if (nightmareNights > 0) ajouter('rest.nightmares', { n: nightmareNights, total: days, s: days > 1 ? 's' : '' });
  return journal;
}
