/**
 * L'HÔTE HORS DU CURSEUR N'A PAS LA MAIN (#6586, #1765) : la séquence se joue au curseur ; un flux dont l'étape-hôte
 * attend ailleurs qu'au curseur ferme tous ses verbes et ses réglages, quel que soit son porteur. Une
 * étape-hôte au curseur reste jouable, même quand une autre étape du même slot attend derrière elle (offre de frappe
 * suivante, #5636). Socle de la même séquence : la rangée opposée d'une bande et l'étape de choix annulable.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { BattleState } from './etatDeBataille';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { deFixe } from '../engine/dice.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { testScene } from '../scenes/scene.testkit';
import { openAttackCascade } from './combat/attaque';
import { ouvrirLIncantation } from './combat/incantation';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { pushStep, startCascade } from './cascade';
import { rollBatchParticipant, stepOpposedFreeze } from './jetDeLEtape';
import { passerDevant } from './piloteDeCascade';
import { choiceStep } from './rollSeam';
import { displayStep } from './etapesSansTest';
import { surfaceRow } from './surfaceDesJets';
import { FLOWS, fermetureDuReglage } from './rollFlowSpecs';
import { VERBES_DE_JET } from './flowVerbs';
import { tableTotale } from '../lib/tableTotale';
import { cleDeFixture } from './noyau.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { sortDeTest, poserLesSorts } from './sortDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { BatchParticipant } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { Weapon } from '../engine/types';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours, reglerLAttaque } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { naitreLaTouche } from '../engine/modeDeCombat';

const SORT = sortDeTest('sort-hors-du-curseur', { label: 'Sort hors du curseur' });
poserLesSorts(SORT);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = (): JeuDuNoyau => banc.getState();
const KIND_CHOIX = cleDeFixture('sonde-6586-choix');
const toutFerme = tableTotale(VERBES_DE_JET, () => 'sansJet' as const);

/** Une incantation ratée qu'une étape de choix devance au curseur (`passerDevant`). */
function incantationHorsDuCurseur(): void {
  const w = combattantDeTest({ id: 'w', label: 'Sorcier', camp: 'groupe', fortune: 2, spells: [SORT.id] });
  banc.setState({ party: [w], battle: null, pendingCascade: null });
  ouvrirLIncantation(g, banc.setState, g().party[0], { casterId: w.id, targetId: w.id, spellId: SORT.id, missile: false, result: null });
  reglerLIncantation(banc.setState, { result: { cast: false, roll: 95, target: 40, sl: drFixe(-5), isCritical: false, isFumble: false } });
  passerDevant(g, banc.setState, () => {
    pushStep(banc.setState, choiceStep({ id: 'choix', kind: KIND_CHOIX, label: fixtureText('Choix'), actorId: w.id, options: [{ key: 'a', label: fixtureText('A') }] })!, 'combat');
  });
}

describe('#6586 — un hôte hors du curseur ferme tous les verbes de son flux', () => {
  it('incantation ratée, hôte hors du curseur : relancer, +1 DR et valider sont refusés, le jet reste', () => {
    incantationHorsDuCurseur();
    const seq = g().pendingCascade!;
    expect(seq.participants[seq.cursor].id, 'prémisse : le choix tient le curseur').toBe('choix');
    const avant = incantationEnCours(g())!.result;
    expect(FLOWS.cascade.fermetures(g, idDeLIncantation(g()))).toEqual(toutFerme);
    expect(fermetureDuReglage(g, 'cascade', 'carte', idDeLIncantation(g())), 'réglage hors du jet').toBe('nonOffert');
    expect(fermetureDuReglage(g, 'cascade', 'surincantationPortee', idDeLIncantation(g())), 'réglage après le jet').toBe('sansJet');
    g().jetRelancer('cascade', idDeLIncantation(g()));
    g().jetAjouterUnDR('cascade', idDeLIncantation(g()));
    g().jetValider('cascade');
    expect(incantationEnCours(g())?.result, 'le jet de l’incantation est inchangé').toEqual(avant);
    expect(g().party[0].fortune, 'aucun point de Chance dépensé').toBe(2);
    expect(g().pendingCascade, 'la séquence est intacte').toEqual(seq);
  });

  it('l’hôte rejoint le curseur : ses verbes se rouvrent', () => {
    incantationHorsDuCurseur();
    g().jetRegler('cascade', 'choix', 'a', 'choix');
    g().jetValider('cascade');
    const seq = g().pendingCascade!;
    expect(seq.participants[seq.cursor].kind, 'prémisse : l’incantation est au curseur').toBe('incantation');
    expect(FLOWS.cascade.fermetures(g, idDeLIncantation(g())).relancer).toBeNull();
  });
});

describe('#6586 — un hôte dans une séquence suspendue n’a pas la main', () => {
  it('défense lancée, séquence de combat suspendue par un Test : ses verbes se ferment, la défense attend la reprise', () => {
    const e = combattantDeTest({ id: 'e', label: 'e', camp: 'ennemis', characteristics: chars, weapons: [epee], pos: { x: 1, y: 0 } });
    const h = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', characteristics: chars, weapons: [epee], pos: { x: 0, y: 0 } });
    const battle = { combatants: [e, h], order: ['e', 'h'], baseOrder: ['e', 'h'], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: testScene(), party: [h], pendingCascade: null, suspendedCascades: [] });
    expect(ouvrirLaDefense(g, banc.setState, e, h, epee, { passe: PASSE }), 'prémisse : la défense du héros s’ouvre').toBe(true);
    g().jetLancer('cascade', idDeLaDefense(g()));
    const jet = defenseEnCours(g())!.result;
    expect(jet, 'prémisse : la défense est lancée').toBeTruthy();
    expect(FLOWS.cascade.fermetures(g, idDeLaDefense(g())).valider, 'prémisse : au curseur, « Valider » est ouvert').toBeNull();
    startCascade(g, banc.setState, { title: fixtureText('Autre'), purpose: 'test', steps: [displayStep({ id: 'note', kind: KIND_CHOIX, actorId: h.id, label: fixtureText('Note') })!] });
    expect(g().suspendedCascades.map((c) => c.purpose), 'prémisse : la séquence de combat est suspendue').toEqual(['combat']);
    expect(FLOWS.cascade.fermetures(g, idDeLaDefense(g()))).toEqual(tableTotale(VERBES_DE_JET, () => 'sansJet'));
    g().jetValider('cascade');
    expect(defenseEnCours(g())?.result, 'la défense ne se résout pas pendant la suspension').toEqual(jet);
    const hote = g().suspendedCascades[0].participants.find((st) => st.kind === 'jetDeDefense');
    expect(hote?.committed, 'son étape-hôte attend la reprise').toBeFalsy();
  });
});

const chars = { 'capacite-de-combat': 95, agilite: 5 };
const epee = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'ep', qualities: [] } as unknown as Weapon;
const touche = (): AttackResult => (naitreLaTouche({ cleave: true, attackerRoll: 10, netSL: 5, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, damage: 1, woundsLost: 1 }, 'gardee'));

describe('#6586 — une étape-hôte au curseur reste jouable', () => {
  it('balayage : la frappe posée sur l’offre au curseur se lance, une offre suivante poussée derrière elle', () => {
    seedBattleRng(7);
    const h = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', size: 'enorme', characteristics: chars, weapons: [epee], pos: { x: 1, y: 1 }, engagedWith: [] });
    const ennemis = (['e1', 'e2', 'e3'] as const).map((id, i) => combattantDeTest({ id, label: id, camp: 'ennemis', characteristics: { 'capacite-de-combat': 5, agilite: 5 }, weapons: [epee], pos: [{ x: 2, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 1 }][i], engagedWith: [] }));
    const combatants = [h, ...ennemis];
    const battle = { combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: testScene(), pendingCascade: null, pendingCleave: null, pendingDualStrike: null });
    openAttackCascade(g, banc.setState, { attackerId: 'h', targetId: 'e1', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    reglerLAttaque(banc.getState, banc.setState, { passe: PASSE,  result: touche(), defenseEnv: { parade: [], esquive: [] } });
    g().jetValider('cascade');
    expect(g().pendingCleave?.attackerId, 'prémisse : le balayage est ouvert').toBe('h');
    const cible = g().battle!.combatants.find((c) => c.camp === 'ennemis' && !g().pendingCleave!.hitIds.includes(c.id))!;
    g().frapperEnBalayage(cible.id);
    // L'offre de frappe suivante, poussée derrière la frappe au curseur comme la pousse `reconcilierLOffre`.
    pushStep(banc.setState, (index) => displayStep({ id: `attack-jet-${index}`, kind: 'jetDAttaque', actorId: 'h', label: fixtureText('Frappe suivante') }), 'combat');
    const seq = g().pendingCascade!;
    expect(seq.participants[seq.cursor].kind, 'prémisse : la frappe suivante tient le curseur').toBe('jetDAttaque');
    expect(seq.participants.filter((st, i) => i !== seq.cursor && st.kind === 'jetDAttaque' && !st.committed), 'prémisse : une offre attend derrière').toHaveLength(1);
    expect(FLOWS.cascade.fermetures(g, idDeLAttaque(g())).lancer).toBeNull();
    lancerLAttaque(g());
    expect(attaqueEnCours(g())?.result, 'la frappe suivante est lancée').toBeTruthy();
  });
});

describe('#6586 — rangée de bande opposée : le DR de réussite du porteur', () => {
  const rangee = (): BatchParticipant => ({ id: 'r', teste: TESTE_DE_TEST, difficulty: 'intermediaire', base: 50, target: 50, result: null });
  /** L'issue du dé `de` de la rangée, dont le porteur ajoute `bonus` DR à ses réussites. */
  const issue = (bonus: number, de: number) => {
    banc.setState({ party: [combattantDeTest({ id: 'r', label: 'r', camp: 'groupe', activeEffects: [{ label: 'Œil vif', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ characteristic: 'capacite-de-combat', bonus, surReussite: true }] }] as never })] });
    return rollBatchParticipant(rangee(), deFixe(de), { aT });
  };
  const aT = evaluateTest(30, cibleDuTest(50), 50);

  it('une réussite prend le bonus avant l’opposition, qui change de camp', () => {
    const sans = issue(0, 40);
    expect(sans.success, 'sans bonus, le DR propre perd').toBe(false);
    const avec = issue(2, 40);
    expect(avec.sl).toBe(sans.sl + 2);
    expect(avec.success, 'avec le bonus, la rangée l’emporte').toBe(true);
  });

  it('un échec ne prend rien', () => {
    expect([issue(2, 70).sl, issue(2, 70).success]).toEqual([issue(0, 70).sl, issue(0, 70).success]);
  });

  it('le témoin d’une bande opposée se roule contre le jet figé de la bande', () => {
    banc.setState({ party: [] });
    const meta: CascadeStepMeta = { opposed: { aT: evaluateTest(100, cibleDuTest(1), 1), attackerName: fixtureText('Adversaire') } };
    seedBattleRng(11);
    const temoin = surfaceRow(g, 'r', rangee(), { meta });
    seedBattleRng(11);
    expect(temoin.result).toEqual(rollBatchParticipant(rangee(), battleRng(), stepOpposedFreeze({ meta })));
    seedBattleRng(11);
    expect(temoin.result, 'le jet figé décide de l’issue').not.toEqual(rollBatchParticipant(rangee(), battleRng()));
  });
});

describe('#6586 — étape de choix annulable', () => {
  it('« Annuler » valide le choix sans voie et pose son remplacement derrière lui', () => {
    const h = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe' });
    banc.setState({ party: [h], battle: null, pendingCascade: null });
    const suite = displayStep({ id: 'suite', kind: KIND_CHOIX, actorId: h.id, label: fixtureText('Suite') })!;
    const choix = choiceStep({ id: 'choix', kind: KIND_CHOIX, label: fixtureText('Choix'), actorId: h.id, options: [{ key: 'a', label: fixtureText('A') }], annulable: { remplacement: [suite] } })!;
    const dernier = displayStep({ id: 'dernier', kind: KIND_CHOIX, actorId: h.id, label: fixtureText('Dernier') })!;
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [choix, dernier] });
    g().jetAnnuler('cascade');
    const seq = g().pendingCascade!;
    expect(seq.participants.map((st) => [st.id, !!st.committed, st.chosen ?? null])).toEqual([['choix', true, null], ['suite', false, null], ['dernier', false, null]]);
    expect(seq.participants[seq.cursor].id).toBe('suite');
  });
});
