/**
 * LE CONTRE-SORT EN ÉTAPES DE LA SÉQUENCE (#6586 L6) : chaque candidat tenu par un humain déclare à son tour (contrer
 * seul, s'unir, passer), les autres sont déclarés d'office, puis la bande des jeteurs se lance contre le Test
 * d'Incantation figé et son applier écrit l'issue sur l'incantation. LDB 46 l.156, l.162 ; LDB 12 l.153-166, l.189,
 * l.198 ; fiche `user-doctrine-declaration-avant-jets`.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { BattleState } from './etat';
import type { BatchParticipant, CascadeStep } from './pendings';
import type { Combatant } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { openCastCascade, pousserLeContreSort } from './combatFlow';
import { sortirDeLHote, rollBatchParticipant, stepOpposedFreeze } from './cascade';
import { pushBand } from './rollSeam';
import { battleRng, seedBattleRng } from './battleRng';
import { sortDeTest, poserLesSorts } from './sortDeTest.testkit';
import { castTestDRMods, castTestOf } from '../engine/magic';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { TESTE_DE_TEST } from './cascade.testkit';
import { drFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { cleDeFixture } from './noyau.testkit';
import { tickCombatAuto } from './combatAuto';
import { resetCadence, setCadence } from '../engine/cadence';
import { libelleDuGeste } from './libelles';
import { t } from '../i18n';

const SORT = sortDeTest('sort-contre-sort-en-etapes', { label: 'Fléchette de test', cn: 2 });
poserLesSorts(SORT);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = (): JeuDuNoyau => banc.getState();

/** Un lanceur de Langue (Magick) : `intelligence` + `avances`, du Domaine `domaine` s'il en a un. */
function lanceur(id: string, kind: 'heros' | 'ennemi', intelligence: number, avances: number, domaine?: string, talents: Combatant['talents'] = []): Combatant {
  return combattantDeTest({
    id, label: id, kind, characteristics: { intelligence, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: avances }],
    talents: [...(domaine ? [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }] : []), ...talents],
  });
}

/** Le combat de `combattants` où `lanceurId` a incanté le Sort de fixture sur `cibleId`, son Test d'Incantation figé
 *  (`roll` sur `target`, DR `sl`), l'étape-hôte de l'incantation au curseur. */
function incantationFigee(combattants: Combatant[], lanceurId: string, cibleId: string, jet: { roll: number; target: number; sl: number }): void {
  const ids = combattants.map((c) => c.id);
  const battle = { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
  banc.setState({ party: combattants.filter((c) => c.kind === 'heros'), battle, mode: 'battle', scene: testScene(), pendingCascade: null,
    pendingCast: { casterId: lanceurId, targetId: cibleId, spellId: SORT.id, missile: false, result: null } });
  openCastCascade(g, banc.setState, combattants.find((c) => c.id === lanceurId)!);
  banc.setState({ pendingCast: { ...g().pendingCast!, result: { cast: true, roll: jet.roll, target: jet.target, sl: drFixe(jet.sl), isCritical: false, isFumble: false } } });
}

/** Le Contre-sort des `candidats`, poussé par la suite de l'hôte d'incantation qui cède la main (fenêtre d'insertion). */
function contrer(candidats: string[]): void {
  const porteurs = candidats.map((id) => g().battle!.combatants.find((c) => c.id === id)!);
  sortirDeLHote(g, banc.setState, { pendingCast: { ...g().pendingCast! } }, () => pousserLeContreSort(g, banc.setState, porteurs));
}

const courante = (): CascadeStep => { const p = g().pendingCascade!; return p.participants[p.cursor]; };
const combattant = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const genres = (): string[] => g().pendingCascade!.participants.map((st) => st.kind);

function declarer(choix: string): void {
  g().jetRegler('cascade', 'choix', choix, courante().id);
  g().jetValider('cascade');
}

const derniereEntree = () => { const log = g().battle!.log; return log[log.length - 1]; };
const bandeDuContreSort = (): CascadeStep => g().pendingCascade!.participants.find((st) => st.kind === 'contre-sort')!;

describe('#6586 — Contre-sort en étapes : le cas canonique', () => {
  const ouvrir = (ilyanwe: Combatant, jet: { roll: number; target: number; sl: number }) => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), ilyanwe, lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', jet);
    contrer(['ilyanwe']);
  };

  it('Ilyanwe déclare d’abord, seule et sans partenaire pour s’unir, avant tout jet', () => {
    ouvrir(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    const decl = courante();
    expect(decl).toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'ilyanwe', defaultChoice: 'solo', annulable: {}, meta: { contreSort: [{ id: 'ilyanwe' }] } });
    expect(decl.options!.map((o) => [o.key, o.label, o.refus ?? null])).toEqual([
      ['solo', t('valeur.declaration.solo'), null],
      ['soutenu', t('valeur.declaration.soutenu'), t('cs.refus.sansPartenaire')],
      ['passer', t('valeur.declaration.passer'), null],
    ]);
    expect(libelleDuGeste({ verbe: 'jetValider', flux: 'cascade' }, g()), 'le geste de validation dit « Déclarer »').toBe('Déclarer');
    expect(genres(), 'aucune bande avant la déclaration').toEqual(['incantation', 'declaration-de-contre-sort']);
  });

  it('« Contrer seul » qui l’emporte : la bande d’une rangée contre le Test figé, puis le Sort est dissipé', () => {
    ouvrir(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    declarer('solo');
    const bande = courante();
    expect(bande).toMatchObject({ kind: 'contre-sort', actorId: 'ilyanwe', aggregate: 'none', meta: { opposed: { aT: castTestOf(g().pendingCast!.result!), attackerId: 'chamane' } } });
    expect(bande.participants!.map((p) => [p.id, p.interactive, p.result])).toEqual([['ilyanwe', true, null]]);
    expect(combattant('ilyanwe').dispelledThisRound, 'l’essai du Round est engagé').toBe(true);
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'ilyanwe');
    const rangee = bandeDuContreSort().participants![0];
    expect(rangee.result && 'success' in rangee.result && rangee.result.success, 'prémisse : la rangée l’emporte').toBe(true);
    g().jetValider('cascade');
    expect(g().pendingCast!.result).toMatchObject({ dispelled: true, cast: false });
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'ilyanwe', targetId: 'chamane' });
  });

  it('« Contrer seul » qui échoue : l’incantation prend le DR du Test opposé', () => {
    ouvrir(lanceur('ilyanwe', 'heros', 10, 1), { roll: 10, target: 60, sl: 5 });
    declarer('solo');
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'ilyanwe');
    const r = bandeDuContreSort().participants![0].result!;
    expect('success' in r && r.success, 'prémisse : la rangée perd').toBe(false);
    g().jetValider('cascade');
    expect(g().pendingCast!.result!.dispelled).toBeFalsy();
    expect(g().pendingCast!.result!.sl, 'DR net du Test opposé').toBe(5 - ('sl' in r ? r.sl : 0));
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'ilyanwe' });
  });
});

describe('#6586 — Contre-sort en étapes : s’unir', () => {
  it('deux lanceurs du même Domaine s’unissent : une rangée, celle du meneur, avec le Soutien de l’autre', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w2']);
    expect(courante().options!.find((o) => o.key === 'soutenu')!.refus, 'un partenaire du même Domaine').toBeUndefined();
    declarer('soutenu');
    expect(courante()).toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'w2', meta: { contreSort: [{ id: 'w1', choix: 'soutenu' }, { id: 'w2' }] } });
    declarer('soutenu');
    const rangees = courante().participants!;
    expect(rangees.map((p) => p.id), 'le Test Soutenu n’a qu’un jet, celui du plus fort').toEqual(['w1']);
    expect(rangees[0].mods?.some((m) => m.by?.some((b) => b.id === 'w2')), 'la ligne de Soutien nomme l’aidant').toBe(true);
    expect([combattant('w1').dispelledThisRound, combattant('w2').dispelledThisRound], 'chaque uni engage son essai').toEqual([true, true]);
  });

  it('sans lanceur du même Domaine, « S’unir » naît refusé', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w3']);
    expect(courante().options!.find((o) => o.key === 'soutenu')!.refus).toBe(t('cs.refus.sansPartenaire'));
  });
});

describe('#6586 — Contre-sort en étapes : les témoins', () => {
  it('ennemis sans siège : déclarés d’office (le plus fort contre seul), aucune déclaration, sa rangée née roulée contre le jet figé', () => {
    incantationFigee([lanceur('h', 'heros', 40, 10), lanceur('e1', 'ennemi', 50, 30), lanceur('e2', 'ennemi', 20, 1)], 'h', 'e1', { roll: 1, target: 99, sl: 9 });
    seedBattleRng(5);
    contrer(['e1', 'e2']);
    const bande = courante();
    expect(genres(), 'la bande suit l’incantation, sans déclaration').toEqual(['incantation', 'contre-sort']);
    const [rangee] = bande.participants!;
    expect(bande.participants!.map((p) => [p.id, p.interactive])).toEqual([['e1', false]]);
    seedBattleRng(5);
    expect(rangee.result).toEqual(rollBatchParticipant({ ...rangee, interactive: true, result: null }, battleRng(), stepOpposedFreeze(bande)));
    seedBattleRng(5);
    expect(rangee.result, 'le jet figé décide de l’issue').not.toEqual(rollBatchParticipant({ ...rangee, interactive: true, result: null }, battleRng()));
    expect([combattant('e1').dispelledThisRound, combattant('e2').dispelledThisRound ?? null]).toEqual([true, null]);
    g().jetValider('cascade');
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'e1' });
  });

  it('le témoin d’une bande opposée poussée par `pushBand` se roule contre le jet figé de la bande', () => {
    incantationFigee([lanceur('h', 'heros', 40, 10), lanceur('e1', 'ennemi', 50, 30)], 'h', 'e1', { roll: 40, target: 50, sl: 1 });
    const meta = { opposed: { aT: evaluateTest(1, cibleDuTest(100), 100), attackerName: fixtureText('Adversaire') } };
    const rangee: Omit<BatchParticipant, 'interactive'> = { id: 'e1', teste: TESTE_DE_TEST, difficulty: 'intermediaire', base: 50, target: 50, result: null };
    seedBattleRng(9);
    sortirDeLHote(g, banc.setState, { pendingCast: { ...g().pendingCast! } }, () => pushBand(g, banc.setState, { id: 'bande', kind: cleDeFixture('sonde-6586-bande'), meta, rows: [rangee] }));
    const roulee = courante().participants![0];
    seedBattleRng(9);
    expect(roulee.result).toEqual(rollBatchParticipant({ ...rangee, interactive: true }, battleRng(), stepOpposedFreeze({ meta })));
    seedBattleRng(9);
    expect(roulee.result, 'le jet figé décide de l’issue').not.toEqual(rollBatchParticipant({ ...rangee, interactive: true }, battleRng()));
  });
});

describe('#6586 — Contre-sort en étapes : « Annuler » est « Passer »', () => {
  /** Deux héros de Domaines différents déclarent ; le premier passe par `geste`, le second passe. */
  function chaine(geste: () => void) {
    banc = ouvrirLeBanc();
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w3']);
    geste();
    const seconde = courante();
    const avant = genres();
    declarer('passer');
    return {
      seconde: { id: seconde.id, actorId: seconde.actorId, options: seconde.options, meta: seconde.meta },
      genres: avant,
      sequence: g().pendingCascade,
      cast: g().pendingCast!.result,
      essais: g().battle!.combatants.map((c) => c.dispelledThisRound ?? null),
    };
  }

  it('le même état final, et aucune bande quand tous passent', () => {
    const passer = chaine(() => declarer('passer'));
    const annuler = chaine(() => g().jetAnnuler('cascade'));
    expect(annuler).toEqual(passer);
    expect(passer.seconde.meta).toEqual({ contreSort: [{ id: 'w1', choix: 'passer' }, { id: 'w3' }] });
    expect(passer.genres).toEqual(['incantation', 'declaration-de-contre-sort', 'declaration-de-contre-sort']);
    expect(passer.sequence, 'la dernière déclaration close la séquence sans bande').toBeNull();
    expect(passer.essais).toEqual([null, null, null]);
  });
});

describe('#6586 — Contre-sort en étapes : DR de Dissipation', () => {
  it('la rangée porte les DR de Dissipation d’un jet réussi, qui ne jouent que sur une réussite', () => {
    const talents = [{ talentId: 'diction-instinctive', times: 1 }];
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('ilyanwe', 'heros', 60, 20, undefined, talents), lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', { roll: 50, target: 50, sl: 0 });
    contrer(['ilyanwe']);
    declarer('solo');
    const bonus = castTestDRMods(combattant('ilyanwe'), 'dissipation', { success: true });
    expect(bonus, 'prémisse : le Talent lié donne un DR sur réussite').toBeGreaterThan(0);
    expect(castTestDRMods(combattant('ilyanwe'), 'dissipation', { success: false }), 'prémisse : rien sur un échec').toBe(0);
    expect(courante().participants![0].bonusSlOnSuccess).toBe(bonus);
  });
});

describe('#6586 — Contre-sort en étapes : cadence et sauvegarde', () => {
  it('Auto-combat : la déclaration prend son défaut, « Contrer seul », et la bande suit', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('ilyanwe', 'heros', 60, 60), lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', { roll: 50, target: 50, sl: 0 });
    setCadence('auto');
    try {
      contrer(['ilyanwe']);
      expect(courante().kind, 'prémisse : la déclaration tient le curseur').toBe('declaration-de-contre-sort');
      tickCombatAuto(g, banc.setState);
      expect(g().pendingCascade!.participants.find((st) => st.kind === 'declaration-de-contre-sort')!.chosen).toBe('solo');
      expect(courante().participants!.map((p) => [p.id, p.interactive]), 'Auto-combat : la rangée est un témoin né roulé').toEqual([['ilyanwe', false]]);
    } finally {
      resetCadence();
    }
  });

  it('la séquence sérialisée en pleine chaîne garde les déclarations faites', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w2']);
    declarer('soutenu');
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(g().pendingCascade)) });
    expect(courante().meta).toEqual({ contreSort: [{ id: 'w1', choix: 'soutenu' }, { id: 'w2' }] });
    declarer('soutenu');
    expect(courante().participants!.map((p) => p.id), 'la déclaration restaurée compose le Test Soutenu').toEqual(['w1']);
  });
});
