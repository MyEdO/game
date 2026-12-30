/**
 * QUITTER LE CONTACT EN COMBAT : la voie que prend l'Engagé (l'Avantage, l'Esquive, la Fuite), son Test opposé, le coup dans
 * le dos qu'il subit en fuyant et le Test qu'il en doit, chacun une étape de la cascade.
 * LDB 15 l.43-68 ; CRB 035 l.45-57 ; AA 83 l.123 ; AA 40 l.45
 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { LaissezPasser } from '../engine/actesReconnus';
import { attackTestOf, defenseTestOf, type RollBreakdown } from '../engine/modeDeCombat';
import { backstabWeapon, compositionDuCoupDansLeDos } from '../engine/combat';
import { composeAttack } from '../engine/modificateursDAttaque';
import { isOutOfAction } from '../engine/poseDesEtats';
import { DR_DU_COUP_RECU } from '../engine/courseComplexe';
import { libelleDElan, regleDElanJoue, testDeCorpsACorpsRate } from '../engine/elan';
import { entreeDeFait } from '../engine/faits';
import { esquiveInterdite } from '../engine/jambes';
import { nomDe } from '../engine/nom';
import { avanceDeRupture } from '../engine/pursuit';
import { ligneDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import { estJete, type TestResult } from '../engine/tests';
import { jetDuCoup } from './combat/oppositionDuCoup';
import type { Combatant, LigneDeSource } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { pushStep } from './cascade';
import { campGain } from './combat/advantagePool';
import { ligneDeDefense } from './combat/apercu';
import { confierLaSuiteDeLEtape } from './combat/attaque';
import { coupEnCours } from './combat/defense';
import { corpsACorpsFige, fuitSansRiposte, rouvrirLeMouvement, sacrifierLAvantagePourPartir, seDesengagerDe } from './combat/deplacement';
import {
  ACROBATIES,
  acrobatiesOffertes,
  adversaireDeReference,
  adversairesCouverts,
  peutSacrifierLAvantage,
  refusDeFuir,
  refusDEsquiveDeDesengagement,
  voieDeDepartLibre,
  voieDuDesengagement,
  type VoieDuDesengagement,
} from './combat/desengagement';
import { applyAttackResult } from './combat/toucheDuCoup';
import { defenseEnv } from './combat/environnement';
import { completeFlee } from './combat/finDeCombat';
import { fuirDevant } from './combat/gratuites';
import { adversairesEngages, surnombreSubi } from './combat/surnombre';
import { markActed, perdreToutLElan } from './combat/tourPilote';
import { entiteDAction, ev, evDAction, evDuGeste, journaliser, prolonger, type CombatEvent } from './combatLog';
import { MAIN_RENDUE } from './effets/marche';
import { confierLaSuite } from './effets/suites';
import type { Get, Set } from './flowTypes';
import { agressionDe, choixAverti, consentir, franchirLaConscience, refuseParSonDieu } from './infraction';
import { designeGaranti } from './ligneDeJet';
import { inBattleId } from './monde/combatants';
import { desengagerLeCouple } from './mount';
import type { Cloture } from './pendings/cloture';
import type { CascadeStep } from './pendings/cascade';
import { regleDeLaCourse } from './etapesDeLaPoursuite';
import { peutQuitterLePlateau, titreDeLaRegle } from './poursuiteDuCombat';
import { refuserGesteDuSiege } from './refusVisible';
import { choiceStep, idDansLaSequence, monoStep, openSequence, pushDisplay } from './rollSeam';
import { jetSurfaced } from './sieges';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';

/** Les genres d'étape que ce module applique. */
export const GENRES_D_ETAPE = ['desengagement', 'esquiveDuDesengagement', 'frapperLesFuyards', 'coupDansLeDos', 'toucheEnFuyant'] as const;

const ICONE = 'action/se-desengager';

/** Celui qui rompt le contact et l'adversaire qu'il quitte, dans le combat en cours. */
function lesDeux(get: Get, moverId: string | undefined, foeId: string | undefined, ou: string): { mover: Combatant; foe: Combatant } {
  const { battle } = get();
  return { mover: garanti(inBattleId(battle, moverId), ou, 'celui qui rompt le contact'), foe: garanti(inBattleId(battle, foeId), ou, 'adversaire quitté') };
}

/** L'entrée de `mover` qui quitte `foe` par `voie`, au journal. */
const evDeRupture = (mover: Combatant, foe: Combatant, issue: { voie: 'esquive'; reussi: boolean } | { voie: 'fuite' }): CombatEvent =>
  evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', cible: { id: foe.id, nom: nomDe(foe) }, ...issue }, entiteDAction('desengagement'));

/** Lance le Désengagement d'un combattant Engagé (LDB 15 l.43-49) : départ libre (LDB 85 l.253,
 *  l.373-374) résolu direct ; sinon il quitte d'abord les adversaires dont un allié couvre la retraite (CRB 021 l.228),
 *  puis choisit sa voie contre les restants (`choixDeLaVoie`), contre l'adversaire de référence (`adversaireDeReference`).
 *  Rouvre le mouvement si plus aucun foe vivant. Options : `noyau/combat/desengagement.ts`. */
export function startDisengage(get: Get, set: Set, mover: Combatant): void {
  const { scene, catalogue: cat } = get();
  const battle = garanti(get().battle, mover.id, 'combat du Désengagement');
  const ctx = { active: mover, battle, scene };
  const libre = voieDeDepartLibre(ctx, cat);
  const quitte = libre === 'sans-desengagement' ? undefined : adversaireDeReference(ctx, cat);
  const couverts = libre === 'sans-desengagement' ? [] : adversairesCouverts(ctx, cat);
  seDesengagerDe(battle, mover, couverts);
  if (libre || couverts.length) battle.log = prolonger(get(), battle.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: libre === 'sans-desengagement' ? 'plusPetits' : 'couvert' })]);
  const foes = adversairesEngages(ctx);
  if (!foes.length || libre) {
    if (libre) for (const f of foes) desengagerLeCouple(battle, mover, f);
    // Lien d'Engagement périmé (foe mort/parti) OU départ libre : rouvrir le déplacement normal.
    set({ battle: { ...battle, ...rouvrirLeMouvement(get, battle, mover, quitte) } });
    return;
  }
  const voie = voieDuDesengagement(ctx, cat);
  if (!voie) return void refuserGesteDuSiege(get, set, garanti(refusDEsquiveDeDesengagement(ctx, cat), mover.id, 'refus du Désengagement'));
  const foe = garanti(adversaireDeReference(ctx, cat), mover.id, 'adversaire du Désengagement');
  openSequence(get, set, { title: t('step.seDesengager'), icon: ICONE, purpose: 'combat', steps: [choixDeLaVoie(get, mover, foe, voie)] });
}

/** Le choix de la voie de `mover` hors du contact de `foe`, `voie` d'office : l'Avantage, l'Esquive ou Représentation
 *  (Acrobaties), la Fuite. LDB 15 l.47, l.49, l.61 ; CRB 035 l.45-57 */
function choixDeLaVoie(get: Get, mover: Combatant, foe: Combatant, voie: VoieDuDesengagement): BuiltCascadeStep {
  const { scene, catalogue: cat } = get();
  const ctx = { active: mover, battle: garanti(get().battle, mover.id, 'combat du Désengagement'), scene };
  const ferme = refusDEsquiveDeDesengagement(ctx, cat);
  const sansFuite = refusDeFuir(ctx, cat);
  const sansEsquive = ferme ?? (esquiveInterdite(mover) ? { motif: 'esquiveInterdite' as const } : null);
  return garanti(choiceStep({
    id: idDansLaSequence(get, 'desengagement', 'combat'), kind: 'desengagement', icon: ICONE, label: t('step.seDesengager'), actorId: mover.id,
    options: [
      ...(peutSacrifierLAvantage(ctx, cat) ? [{ key: 'sacrifier', label: libelleDElan('sacrifice', undefined, cat) }] : []),
      { key: 'esquive', label: t('opt.desengagement.esquive'), ...(sansEsquive ? { refus: sansEsquive } : {}) },
      ...(acrobatiesOffertes(mover, cat) ? [{ key: 'acrobaties', label: t('opt.desengagement.acrobaties'), ...(ferme ? { refus: ferme } : {}) }] : []),
      { key: 'fuir', label: t('opt.desengagement.fuir'), detail: t('opt.desengagement.fuirDetail'), ...(sansFuite ? { refus: sansFuite } : {}) },
    ],
    defaultChoice: voie, annulable: {}, stake: stakeRef('flux', 'desengagement-choix', undefined, cat), meta: { choiceTargetId: foe.id },
  }), mover.id, 'choix du Désengagement');
}

/** `mover` sacrifie son Avantage pour quitter `foe`. LDB 15 l.47 ; CRB 035 l.47 */
function partirParLAvantage(get: Get, set: Set, mover: Combatant, foe: Combatant): void {
  const sacrifice = sacrifierLAvantagePourPartir(get, mover);
  const battle = garanti(get().battle, mover.id, 'combat du Désengagement');
  const entite = { kind: 'action', id: 'desengagement' } as const;
  set({
    battle: {
      ...battle,
      ...rouvrirLeMouvement(get, battle, mover, foe),
      rupture: { voie: 'avantage', depense: sacrifice ? -sacrifice.valeur : 0 },
      log: prolonger(get(), battle.log, [sacrifice
        ? evDAction('fuite', 'desengagement', entreeDeFait(mover, sacrifice, { entite }), mover.id)
        : evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'joue', entite })]),
    },
  });
  bus.emit(EVT.SCENE_DIRTY);
}

/** La source de Désavantage de `mover` en Surnombre à son Test. CRB 035 l.49 */
function sourcesEnSurnombre(get: Get, mover: Combatant): LigneDeSource[] {
  const { battle, catalogue: cat } = get();
  const enSurnombre = ligneDeRegle('desengagement', 'en-surnombre', undefined, cat);
  if (enSurnombre && !('sens' in enSurnombre)) throw new Error('Règle « desengagement » : la rangée « en-surnombre » en vigueur n’est pas une source de Désavantage.');
  return enSurnombre && battle && surnombreSubi(battle.combatants, mover, cat) ? [enSurnombre] : [];
}

/** Le Test opposé de `mover`, d'Esquive ou de Représentation (Acrobaties), au Corps à corps figé de `foe`
 *  (`corpsACorpsFige`), qu'il doit remporter. LDB 15 l.49 ; LDB 12 l.160 ; CRB 035 l.49 */
function etapeDeLEsquive(get: Get, mover: Combatant, foe: Combatant, parAcrobaties: boolean): BuiltCascadeStep | undefined {
  const s = get();
  const { catalogue: cat } = s;
  const sources = sourcesEnSurnombre(get, mover);
  const { parade, esquive } = defenseEnv(s, mover, undefined, undefined);
  return monoStep({
    id: idDansLaSequence(get, 'esquive-du-desengagement', 'combat'), kind: 'esquiveDuDesengagement', icon: ICONE, label: t('step.seDesengager'), actor: mover, difficulty: 'intermediaire',
    ...(parAcrobaties
      ? { ligne: { test: { skill: ACROBATIES }, sources } }
      : { montee: ligneDeDefense(mover, { mode: 'esquive', defenseEnv: { parade, esquive: [...esquive, ...sources] } }, cat), teste: designeGaranti(defenseTestOf(mover, 'esquive', undefined, undefined, cat), mover.id), enDefense: true as const }),
    stake: stakeRef('flux', 'desengagement-esquive', undefined, cat),
    meta: { opposed: { ...corpsACorpsFige(s, foe), attackerId: foe.id, attackerName: nomDe(foe), difficulty: 'intermediaire', defenderMustWin: true, issueDuFige: true } },
  }, cat);
}

/** Dénoue le Test opposé de `mover` contre `foe` : l'Action, l'élan des camps, puis le mouvement rouvert ou perdu.
 *  LDB 15 l.49 ; LDB 12 l.160 ; CRB 035 l.51 ; CRB 037 l.17 */
function denouerLEsquive(get: Get, set: Set, mover: Combatant, foe: Combatant, issue: 'gagne' | 'perdu' | 'egalite', adverseReussi: boolean): void {
  const battle = markActed(get, set);
  const issueAdverse = issue === 'gagne' ? 'perdu' : issue === 'perdu' ? 'gagne' : 'egalite';
  const dits: CombatEvent[] = testDeCorpsACorpsRate(adverseReussi, issueAdverse) ? perdreToutLElan(foe, 'meleeRate', get().catalogue) : [];
  const engages = adversairesEngages({ active: mover, battle });
  const gains = issue === 'egalite' ? [] : issue === 'gagne' ? [{ c: mover, gain: campGain(get, mover, 1, 'desengagementReussi') }]
    : [{ c: foe, gain: campGain(get, foe, 1, 'desengagementAdverseRate') }, ...engages.map((c) => ({ c, gain: campGain(get, c, 1, 'desengagementAdversesRate') }))];
  if (gains.length) gains[0].c.gainedAdvThisRound = true;
  dits.push(evDeRupture(mover, foe, { voie: 'esquive', reussi: issue === 'gagne' }));
  for (const { c, gain } of gains) if (gain) dits.push(ev('detail', entreeDeFait(c, gain), c.id));
  if (issue === 'gagne') seDesengagerDe(battle, mover, engages);
  set({
    battle: {
      ...battle,
      ...(issue === 'gagne' ? { ...rouvrirLeMouvement(get, battle, mover, foe), rupture: { voie: 'esquive' as const } } : { action: null, reachable: new Map() }),
      log: prolonger(get(), battle.log, dits),
    },
  });
  bus.emit(EVT.SCENE_DIRTY);
}

/** `mover` fuit `foe` : sans riposte, il part, l'avance moindre ; sinon `foe` tranche le coup qu'il porterait
 *  (`offrirLeCoup`), son siège ou la machine, que son dieu retient. LDB 15 l.61-68 ; LDB 40 l.25-31 ; CRB 035 l.57 */
function fuir(get: Get, set: Set, mover: Combatant, foe: Combatant): void {
  const { catalogue: cat } = get();
  if (fuitSansRiposte(mover, cat)) {
    if (!fuirDevant(get, set, mover, foe) && regleDElanJoue('fuiteDuLDB', cat)) partirSansCoup(get, set, mover, foe, true);
    return;
  }
  if (offrirLeCoup(get, set, mover, foe)) return;
  if (!regleDElanJoue('fuiteDuLDB', cat)) return void fuirDevant(get, set, mover, foe);
  jouerLaFuite(get, set, { verbe: 'jouerLaFuite', moverId: mover.id, foeId: foe.id, issue: refuseParSonDieu(get, set, foe, [agressionDe(mover)]) ? 'laisser' : 'frapper' });
}

/** Offre au siège de `foe` de frapper `mover` qui le fuit, de le laisser filer, ou de le poursuivre de plus près
 *  (`peutQuitterLePlateau`) ; `false` sans siège, ou sans rien à choisir. LDB 15 l.63 ; AA 83 l.123 */
function offrirLeCoup(get: Get, set: Set, mover: Combatant, foe: Combatant): boolean {
  const s = get();
  const { catalogue: cat } = s;
  const poursuivable = peutQuitterLePlateau(s, mover, foe);
  const gratuite = regleDElanJoue('fuiteDuLDB', cat);
  if (!jetSurfaced(s, foe) || !(gratuite || poursuivable)) return false;
  const regle = poursuivable ? 'poursuite' : 'fuite';
  const avance = (sansCoup: boolean) => (regleDeLaCourse(cat)
    ? t(sansCoup ? 'opt.poursuite.avanceTestee' : 'opt.poursuite.avanceDuCoup', { dr: DR_DU_COUP_RECU })
    : t('opt.poursuite.avance', { distance: avanceDeRupture({ voie: 'fuite', sansCoup }) }));
  const { options, defaultChoice } = choixAverti(s, foe, {
    options: [
      { key: 'frapper', label: t('opt.poursuite.frapper'), ...(poursuivable ? { detail: avance(false) } : {}) },
      ...(gratuite ? [{ key: 'laisser', label: t('opt.poursuite.laisserFiler') }] : []),
      ...(poursuivable ? [{ key: 'poursuivre', label: t('opt.poursuite.renoncerAuCoup'), detail: avance(true) }] : []),
    ],
    defaultChoice: 'frapper',
  }, ['frapper'], [agressionDe(mover)], gratuite ? 'laisser' : 'poursuivre', cat);
  openSequence(get, set, {
    title: titreDeLaRegle(regle, cat), icon: 'voyage/a-pied', purpose: 'combat',
    steps: [garanti(choiceStep({
      id: idDansLaSequence(get, 'frapper-le-fuyard', 'combat'), kind: 'frapperLesFuyards', icon: 'voyage/a-pied', label: t(poursuivable ? 'step.poursuite.coup' : 'step.fuite.coup', { nom: nomDe(mover) }), actorId: foe.id,
      options, defaultChoice, stakeRule: { category: 'regles', id: regle }, meta: { choiceTargetId: mover.id },
    }), 'frapper-le-fuyard', 'choix du coup')],
  });
  return true;
}

/** `mover` part devant `foe` qui ne le frappe pas : le journal le dit, puis la Fuite s'accomplit, l'avance moindre si `moindre`.
 *  AA 83 l.123 ; AA 40 l.45 */
function partirSansCoup(get: Get, set: Set, mover: Combatant, foe: Combatant, moindre: boolean): void {
  journaliser(get, set, [], 'fuite', { extra: [evDeRupture(mover, foe, { voie: 'fuite' })] });
  completeFlee(get, set, mover.id, foe.id, 0, moindre);
}

/** Joue la Fuite de `moverId` devant `foeId` selon ce que celui-ci fait de son coup : porté dans le dos
 *  (`frapperDansLeDos`), sa Conscience franchie, ou non, l'avance moindre s'il poursuit. LDB 15 l.63 ; LDB 41 l.76 ; AA 83 l.123 */
function jouerLaFuite(get: Get, set: Set, { moverId, foeId, issue }: Extract<Cloture, { verbe: 'jouerLaFuite' }>): void {
  const { gameTime, catalogue: cat } = get();
  const { mover, foe } = lesDeux(get, moverId, foeId, 'jouerLaFuite');
  if (issue !== 'frapper') {
    fuirDevant(get, set, mover, foe);
    return partirSansCoup(get, set, mover, foe, issue === 'poursuivre');
  }
  const faits = [agressionDe(mover)];
  consentir(foe, faits, gameTime, cat);
  const passe = franchirLaConscience(get, set, foe, faits, { reprise: { mode: 'fuite', fuyardId: moverId } });
  if (passe === 'attend') return;
  if (passe === 'perdu') return jouerLaFuite(get, set, { verbe: 'jouerLaFuite', moverId, foeId, issue: 'laisser' });
  if (!fuirDevant(get, set, mover, foe)) frapperDansLeDos(get, set, passe, mover, foe);
}

/** Ouvre le Test de Corps à corps non opposé de `foe`, qui frappe dans le dos `mover` en Fuite. LDB 15 l.63 */
function frapperDansLeDos(get: Get, set: Set, passe: LaissezPasser, mover: Combatant, foe: Combatant): void {
  const { catalogue: cat } = get();
  const weapon = backstabWeapon(foe, cat);
  const composition = compositionDuCoupDansLeDos(foe, mover, weapon, cat);
  const { mods, modsDR, sources } = composition;
  const etape = monoStep({
    id: idDansLaSequence(get, 'coup-dans-le-dos', 'combat'), kind: 'coupDansLeDos', icon: 'melee/fuir', label: t('step.fuite'), actor: foe, difficulty: 'intermediaire',
    teste: designeGaranti(attackTestOf(foe, weapon, 'melee', { cat }), foe.id),
    ligne: { combat: { kind: 'melee', weapon }, surLaCible: mods, surLeDR: modsDR, sources, plafond: 'difficultes' },
    stake: stakeRef('flux', 'desengagement-fuir', undefined, cat), meta: { passe, choiceTargetId: mover.id, jetAuCoup: true, compoDuCoup: composeAttack(composition, cat) },
  }, cat);
  if (etape) openSequence(get, set, { title: t('step.seDesengager'), icon: ICONE, purpose: 'combat', steps: [etape] });
}

/** Porte le coup dans le dos que l'étape `step` a jeté, attaque gratuite qui rend son Action au tour, puis ce que la
 *  touche doit au fuyard : son Test (`toucheEnFuyant`), ou son départ, après ce que le coup suspend. LDB 15 l.63-68 */
function porterLeCoupDansLeDos(get: Get, set: Set, step: CascadeStep, jet: TestResult): ReturnType<typeof confierLaSuiteDeLEtape> {
  const { catalogue: cat } = get();
  const { mover, foe } = lesDeux(get, step.meta?.choiceTargetId, step.actorId, step.id);
  const acted = garanti(get().battle, step.id, 'combat de la Fuite').acted;
  journaliser(get, set, [], 'information', { extra: [evDeRupture(mover, foe, { voie: 'fuite' })] });
  const weapon = backstabWeapon(foe, cat);
  const coup = rederivePassiveAttack(foe, mover, weapon, jet, 'melee', { catalogue: cat }, undefined, false, garanti(step.meta?.compoDuCoup, step.id, 'composition du coup dans le dos'), { gratuite: true });
  const suspendu = applyAttackResult(get, set, foe, mover, weapon, coup, {
    suite: { passe: garanti(step.meta?.passe, step.id, 'laissez-passer du coup dans le dos'), restitution: { prevActed: acted }, manoeuvre: { id: 'dos' }, enchainement: { mode: 'balayage', wasChain: false } },
  });
  const touche = coup.hit && (coup.woundsLost ?? 0) > 0 && (suspendu || !isOutOfAction(mover, cat));
  if (touche) pushStep(set, () => etapeDeLaTouche(get, mover, foe, coup.attackerDetail), 'combat');
  else if (suspendu) {
    pushDisplay(set, { id: `flee-move-${mover.id}`, kind: 'mouvementDeFuite', actorId: mover.id, icon: 'melee/fuir', label: t('step.fuite'), fuite: { moverId: mover.id, foeId: foe.id, broken: 0 } });
  } else completeFlee(get, set, mover.id, foe.id, 0);
  return confierLaSuiteDeLEtape(set, step, touche || coupEnCours(get()) ? MAIN_RENDUE : undefined);
}

/** Le Test que `mover`, touché dans le dos par `foe`, doit avant de partir, en face du coup `subi`. LDB 15 l.66 */
function etapeDeLaTouche(get: Get, mover: Combatant, foe: Combatant, subi: RollBreakdown | undefined): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const { difficulty, label: _nom, ...test } = testDeRegle('fuite', 'touche-en-fuyant', cat);
  return monoStep({
    id: idDansLaSequence(get, 'touche-en-fuyant', 'combat'), kind: 'toucheEnFuyant', icon: 'melee/fuir', label: t('step.fuite'), actor: mover, difficulty,
    ligne: { test }, stake: stakeRef('flux', 'desengagement-fuir', undefined, cat),
    meta: { choiceTargetId: foe.id, ...(subi ? { jetSubi: { qui: foe.id, detail: subi } } : {}) },
  }, cat);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    desengagement: (get, set, step) => {
      if (!step.chosen) return {};
      const { mover, foe } = lesDeux(get, step.actorId, step.meta?.choiceTargetId, step.id);
      if (step.chosen === 'sacrifier') partirParLAvantage(get, set, mover, foe);
      else if (step.chosen === 'fuir') fuir(get, set, mover, foe);
      else {
        const etape = etapeDeLEsquive(get, mover, foe, step.chosen === 'acrobaties');
        return etape ? { insert: [etape] } : {};
      }
      return {};
    },
    esquiveDuDesengagement: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const fige = garanti(step.meta?.opposed, step.id, 'jet figé du Désengagement');
      const { mover, foe } = lesDeux(get, step.actorId, fige.attackerId, step.id);
      denouerLEsquive(get, set, mover, foe, step.result.statuQuo ? 'egalite' : step.result.success ? 'gagne' : 'perdu', fige.aT.success);
      return {};
    },
    frapperLesFuyards: (_get, set, step) => {
      const moverId = garanti(step.meta?.choiceTargetId, step.id, 'fuyard du choix');
      confierLaSuite(set, [{ verbe: 'jouerLaFuite', moverId, foeId: garanti(step.actorId, step.id, 'adversaire du choix'), issue: step.chosen === 'poursuivre' || step.chosen === 'laisser' ? step.chosen : 'frapper' }]);
    },
    coupDansLeDos: (get, set, step) => {
      const jet = jetDuCoup(step, get().catalogue);
      return jet ? porterLeCoupDansLeDos(get, set, step, jet) : {};
    },
    // LDB 15 l.66
    toucheEnFuyant: (get, set, step) => {
      const { result } = step;
      if (!estJete(result)) return {};
      const { mover, foe } = lesDeux(get, step.actorId, step.meta?.choiceTargetId, step.id);
      const applique = completeFlee(get, set, mover.id, foe.id, result.success ? 0 : 1 + Math.max(0, -(result.sl ?? 0)));
      return applique.length ? { applique, dejaDites: true } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { jouerLaFuite },
} satisfies FragmentDeTables;
