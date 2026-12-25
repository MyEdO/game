/**
 * LA SORTIE D'UN ÉTAT À SON TEST (`sortieDeLEtat.ts`, MyEdO/game#7415) : hors combat, entre deux Rounds, le porteur d'un
 * Empoisonné le quitte par la Détermination (LDB 17 l.61), par le soin d'un compagnon (LDB 16 l.76) ou par son Test de
 * Résistance (LDB 16 l.74) ; un compagnon n'agit qu'une fois par Round ; un porteur que personne ne tient se soigne
 * d'office.
 */
import { describe, it, expect, vi } from 'vitest';
import { imposerLesD100 } from './battleRng.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { hasCondition, stacks } from '../engine/conditions';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { fenetreADessiner } from '../hote/gestes';
import { fenetreDeDetermination } from './determinationDuJet';
import { fenetreDesSoinsDuRound, soignerDOffice } from './medicFlow';
import { refusDeLActeALInfirmerie } from './acteDeSoin';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';

const heros = (id: string, p: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, kind: 'heros', wounds: blessuresDeBase(20), ...p });
const empoisonne = (id: string, pions = 1, p: Partial<Combatant> = {}): Combatant => heros(id, { conditions: [{ id: 'empoisonne', value: pions }], ...p });
const soigneur = (id: string): Combatant => heros(id, { skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });

const decor = (...party: Combatant[]): Banc => ouvrirLeBanc({ graine: 1, desFixes: true, etat: { party } });
const passerDesRounds = (banc: Banc, rounds: number) => banc.getState().avancerLeTemps(rounds * TIME_COST.combatRound);
const lu = (banc: Banc, id: string) => banc.getState().party.find((c) => c.id === id)!;
const etape = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
const testDe = (banc: Banc, id: string) => expect(etape(banc)).toMatchObject({ kind: 'testDeclenche', actorId: id, result: null });

/** Le soin de l'infirmerie ouverte, son dé posé sur `de`. */
function soigner(banc: Banc, de: number): void {
  const g = banc.getState();
  g.jetLancer('soins');
  g.jetImposerLeResultat('soins', de);
  g.jetValider('soins');
}

describe('la Détermination au Test de sortie', () => {
  it('le porteur la dépense dans la fenêtre : l’État part, le Test se passe sans jet et les Rounds finissent', () => {
    const banc = decor(empoisonne('h', 1, { resolve: 1 }));
    passerDesRounds(banc, 3);
    testDe(banc, 'h');
    expect(fenetreDeDetermination(banc.getState())).toMatchObject({
      porteur: { options: [{ valeur: 'h', refus: null }] }, option: { choisie: 'retirerUnEtat' }, etat: { choisie: 'empoisonne' },
    });
    const minute = banc.getState().gameTime;
    banc.getState().depenserLaDetermination('h', 'retirerUnEtat', 'empoisonne');
    expect(hasCondition(lu(banc, 'h'), 'empoisonne')).toBe(false);
    expect(lu(banc, 'h').resolve).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(lu(banc, 'h').wounds.current, 'le premier Round seul a blessé').toBe(19);
    expect(banc.getState().gameTime, 'l’horloge suit les Rounds').toBe(minute + 3 * TIME_COST.combatRound);
  });

  it('sans point, l’offre dit son refus et le Test reste dû', () => {
    const banc = decor(empoisonne('h', 1, { resolve: 0 }));
    passerDesRounds(banc, 1);
    expect(fenetreDeDetermination(banc.getState())!.porteur.options[0].refus).not.toBeNull();
    banc.getState().depenserLaDetermination('h', 'retirerUnEtat', 'empoisonne');
    testDe(banc, 'h');
  });
});

describe('le soin d’un compagnon au Test de sortie', () => {
  it('réussi, il retire l’État : l’infirmerie fermée, le Test se passe sans jet et les Rounds finissent', () => {
    const banc = decor(empoisonne('h'), soigneur('s'));
    passerDesRounds(banc, 3);
    testDe(banc, 'h');
    expect(fenetreDesSoinsDuRound(banc.getState())).toMatchObject({ patient: { choisie: 'h', options: [{ valeur: 'h', refus: null }] } });
    banc.getState().ouvrirLeMedecin('h');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().pendingHeal).toMatchObject({ mode: 'empoisonne', healerId: 's', targetId: 'h' });
    soigner(banc, 1);
    expect(hasCondition(lu(banc, 'h'), 'empoisonne')).toBe(false);
    banc.getState().fenetreFermer('infirmerie');
    expect(banc.getState()).toMatchObject({ medic: null, pendingCascade: null, suspendedCascades: [] });
    expect(lu(banc, 'h').wounds.current).toBe(19);
  });

  it('raté, le Test revient ; le compagnon n’agit qu’une fois ce Round, et de nouveau au Round suivant', () => {
    const banc = decor(empoisonne('h'), soigneur('s'));
    passerDesRounds(banc, 2);
    banc.getState().ouvrirLeMedecin('h');
    soigner(banc, 98);
    expect(refusDeLActeALInfirmerie(banc.getState(), 'empoisonne')).toEqual({ motif: 'soigneursDuRoundPris' });
    banc.getState().fenetreFermer('infirmerie');
    testDe(banc, 'h');
    expect(fenetreDesSoinsDuRound(banc.getState())!.patient.options[0].refus).toEqual({ motif: 'soigneursDuRoundPris' });
    banc.getState().ouvrirLeMedecin('h');
    expect(banc.getState().medic).toBeNull();
    avanceEtapeCascade(banc.getState, () => 98);
    testDe(banc, 'h');
    expect(fenetreDesSoinsDuRound(banc.getState())!.patient.options[0].refus).toBeNull();
  });

  it('le compagnon qui a soigné l’un ne soigne plus l’autre dans le même Round', () => {
    const banc = decor(empoisonne('a'), empoisonne('b'), soigneur('s'));
    passerDesRounds(banc, 1);
    testDe(banc, 'a');
    banc.getState().ouvrirLeMedecin('a');
    soigner(banc, 1);
    banc.getState().fenetreFermer('infirmerie');
    testDe(banc, 'b');
    expect(fenetreDesSoinsDuRound(banc.getState())!.patient.options[0].refus).toEqual({ motif: 'soigneursDuRoundPris' });
  });

  it('raté par l’un, l’autre soigneur prend la suite, même choisi d’avance : aucun n’agit deux fois', () => {
    const banc = decor(empoisonne('h', 3), soigneur('s1'), soigneur('s2'));
    passerDesRounds(banc, 1);
    banc.getState().ouvrirLeMedecin('h');
    banc.getState().jetRegler('soins', 'soigneur', 's2');
    soigner(banc, 98);
    expect(banc.getState()).toMatchObject({ medic: { soigneursDuRound: ['s2'] }, pendingHeal: { healerId: 's1' } });
    soigner(banc, 98);
    expect(banc.getState()).toMatchObject({ medic: { soigneursDuRound: ['s2', 's1'] }, pendingHeal: null });
  });

  it('une opération ne tient pas dans un Round', () => {
    const banc = decor(empoisonne('h'), soigneur('s'));
    passerDesRounds(banc, 1);
    banc.getState().ouvrirLeMedecin('h');
    expect(refusDeLActeALInfirmerie(banc.getState(), 'chirurgie')).toEqual({ motif: 'acteAuDelaDuRound' });
  });
});

describe('la fenêtre du Test de sortie', () => {
  const verbes = (banc: Banc) => fenetreADessiner(banc.getState())!.gestes.filter((g) => g.ouvert).map((g) => g.cle);

  it('offre la Détermination et le soin, qu’aucun autre Test n’offre', () => {
    const banc = decor(empoisonne('h', 1, { resolve: 1 }), soigneur('s'));
    passerDesRounds(banc, 1);
    expect(verbes(banc)).toEqual(expect.arrayContaining(['depenserLaDetermination', 'ouvrirLeMedecin']));
    const p = banc.getState().pendingCascade!;
    banc.setState({ pendingCascade: { ...p, participants: p.participants.map((e) => ({ ...e, meta: { ...e.meta, opsDeCtx: undefined } })) } });
    expect(verbes(banc).filter((v) => v === 'depenserLaDetermination' || v === 'ouvrirLeMedecin')).toEqual([]);
  });
});

describe('le siège qui soigne', () => {
  it('le siège du porteur ouvre l’infirmerie à son Test de sortie, et nul autre moment ni nul autre héros', () => {
    const banc = decor(empoisonne('h'), soigneur('s'));
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 1], ownership: { h: 1, s: 0 } } });
    const ouvre = (siege: number, id: string) => intentAllowedFor(banc.getState(), siege, 'ouvrirLeMedecin', [id]);
    expect([ouvre(0, 'h'), ouvre(1, 'h')]).toEqual([true, false]);
    passerDesRounds(banc, 1);
    testDe(banc, 'h');
    expect([ouvre(0, 'h'), ouvre(1, 'h'), ouvre(1, 's')]).toEqual([true, true, false]);
  });
});

describe('un porteur que personne ne tient', () => {
  const automate = { aiControlled: true };

  const soigneurLibre = (id: string): Combatant => ({ ...soigneur(id), ...automate });

  it('se soigne d’office par le compagnon libre, son jet au journal, sans fenêtre', () => {
    const banc = decor(empoisonne('a', 1, automate), soigneurLibre('s'));
    passerDesRounds(banc, 1);
    const jets = banc.getState().journal.flatMap((l) => (l.sorte === 'jet' && 'teste' in l.camp.sujet ? [[l.camp.nom, l.camp.sujet.teste]] : []));
    expect(jets[0]).toEqual(['s', { skill: { id: 'guerison' } }]);
    expect(banc.getState()).toMatchObject({ medic: null, pendingHeal: null, pendingCascade: null });
  });

  it('au double raté, la Maladresse attend son d10 ; le soin ne se rejoue pas, et les Rounds finissent (CRB 038 l.19)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), graine: 1, desFixes: true, etat: { party: [empoisonne('a', 1, automate), soigneurLibre('s'), soigneurLibre('t')] } });
    const soins = () => banc.getState().journal.filter((l) => l.sorte === 'jet' && 'teste' in l.camp.sujet && l.camp.sujet.teste.skill?.id === 'guerison').length;
    imposerLesD100(99);
    passerDesRounds(banc, 1);
    vi.restoreAllMocks();
    expect(etape(banc)).toMatchObject({ kind: 'maladresseDeSoin', actorId: 'a', de: { spec: { n: 1, sides: 10 } } });
    expect([soins(), lu(banc, 'a').wounds.current]).toEqual([1, 20]);
    avanceEtapeCascade(banc.getState, () => 6);
    expect(soins(), 'un seul soin ce Round, un second soigneur libre au groupe').toBe(1);
    expect(lu(banc, 'a').wounds.current, '6 de la Maladresse, au moins').toBeLessThanOrEqual(14);
    expect(banc.getState()).toMatchObject({ pendingCascade: null, suspendedCascades: [] });
  });

  it('un compagnon ne soigne qu’un porteur par Round', () => {
    const banc = decor(empoisonne('a', 9, automate), empoisonne('b', 9, automate), soigneurLibre('s'));
    const { getState, setState } = banc;
    expect(soignerDOffice(getState, setState, lu(banc, 'a'), () => [])).toBe('s');
    expect(soignerDOffice(getState, setState, lu(banc, 'b'), () => ['s'])).toBeUndefined();
    expect(stacks(lu(banc, 'b'), 'empoisonne')).toBe(9);
  });

  it('un compagnon que son joueur tient ne soigne jamais d’office', () => {
    const { getState, setState } = decor(empoisonne('a', 9, automate), soigneur('s'));
    expect(soignerDOffice(getState, setState, getState().party[0], () => [])).toBeUndefined();
  });
});
