/**
 * LA SORTIE D'UN ÉTAT À SON TEST (`sortieDeLEtat.ts`, MyEdO/game#7415) : hors combat, entre deux Rounds, le porteur d'un
 * Empoisonné le quitte par la Détermination (LDB 17 l.61), par le soin d'un compagnon (LDB 16 l.76) ou par son Test de
 * Résistance (LDB 16 l.74) ; un compagnon n'agit qu'une fois par Round ; un porteur que personne ne tient se soigne
 * d'office. Hors de ce Test, le Round offre le soin au joueur du porteur, sinon à celui d'un soigneur (`soinDuRound`, MyEdO/game#7854).
 */
import { etapeDuSoinDe, imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { describe, it, expect } from 'vitest';
import { lesDesA } from './battleRng.testkit';
import type { Cadence } from '../engine/cadence';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { willAutoResolve } from './combatAuto';
import { fenetreADessiner } from '../hote/gestes';
import { fenetreDeDetermination } from './determinationDuJet';
import { fenetreDesSoinsDuRound, soignerDOffice } from './medicFlow';
import { refusDeLActeALInfirmerie } from './acteDeSoin';
import { fenetreDuSoin, refusDuSoigneur } from './soin';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE, placeDuHeros } from './compagnies';
import { DESIGNATIONS } from './designations';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { initialNet, type Jeu } from './etat';
import { intentAllowedFor } from './netOwnership';

const heros = (id: string, p: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, camp: 'groupe', wounds: blessuresDeBase(20), ...p });
const empoisonne = (id: string, pions = 1, p: Partial<Combatant> = {}): Combatant => heros(id, { conditions: [{ id: 'empoisonne', value: pions }], ...p });
const soigneur = (id: string): Combatant => heros(id, { skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] });

const decor = (...party: Combatant[]): Banc => ouvrirLeBanc({ graine: 1, desFixes: true, etat: { party } });
const passerDesRounds = (banc: Banc, rounds: number) => banc.getState().avancerLeTemps(rounds * TIME_COST.combatRound);
const lu = (banc: Banc, id: string) => banc.getState().party.find((c) => c.id === id)!;
const etape = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
const testDe = (banc: Banc, id: string) => expect(etape(banc)).toMatchObject({ kind: 'testDeclenche', actorId: id, result: null });

/** Le soin de l'infirmerie ouverte, son dé posé sur `de`. */
function soigner(banc: Banc, de: number): void {
  lancerLeSoin(banc);
  imposerAuSoin(banc, de);
  validerLeSoin(banc);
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
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'empoisonne', healerId: 's', targetId: 'h' });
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
    reglerLeSoin(banc, 'soigneur', 's2');
    soigner(banc, 98);
    expect(banc.getState().medic).toMatchObject({ soigneursDuRound: ['s2'] });
    expect(soinTenu(banc.getState())).toMatchObject({ healerId: 's1' });
    soigner(banc, 98);
    expect(banc.getState()).toMatchObject({ medic: { soigneursDuRound: ['s2', 's1'] } });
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
    expect(banc.getState()).toMatchObject({ medic: null, pendingCascade: null });
  });

  it('au double raté, la Maladresse tombe d’office ; le soin ne se rejoue pas, et les Rounds finissent (CRB 038 l.19)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), graine: 1, desFixes: true, etat: { party: [empoisonne('a', 1, automate), soigneurLibre('s'), soigneurLibre('t')] } });
    const soins = () => banc.getState().journal.filter((l) => l.sorte === 'jet' && 'teste' in l.camp.sujet && l.camp.sujet.teste.skill?.id === 'guerison').length;
    lesDesA(6, 99, () => passerDesRounds(banc, 1));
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

describe.each([['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]] as const)('le soin d’un Round écoulé offert au joueur (%s, MyEdO/game#7854)', (_coeur, catalogue) => {
  const ouvrir = (cadence: Cadence, ...party: Combatant[]): Banc => ouvrirLeBanc({ graine: 1, desFixes: true, cadence, catalogue: catalogue(), etat: { party } });
  const saignant = (id: string, p: Partial<Combatant> = {}): Combatant => heros(id, { conditions: [{ id: 'hemorragique', value: 1 }], ...p });
  const bandage = (id: string) => ({ uid: `b-${id}`, trappingId: 'bandages', label: 'Bandage', kind: 'misc', enc: 0, equipped: false, qualities: [] }) as never;
  /** Un soigneur, un Bandage sur lui : la 5e l'exige à l'Hémorragique (CRB 042 l.57). */
  const soignant = (id: string): Combatant => ({ ...soigneur(id), items: [bandage(id)] });
  const pansements = (banc: Banc) => (lu(banc, 's').items ?? []).length;
  const soins = (banc: Banc) => banc.getState().journal.filter((l) => l.sorte === 'jet' && 'teste' in l.camp.sujet && l.camp.sujet.teste.skill?.id === 'guerison').length;
  const offre = (banc: Banc, id: string) => expect([etape(banc)?.kind, etape(banc)?.actorId, willAutoResolve(banc.getState()), soins(banc)]).toEqual(['soinDuRound', id, false, 0]);
  /** Les genres d'étape que la partie a montrés. */
  const ecouter = (banc: Banc): Set<string> => {
    const vus = new Set<string>();
    banc.subscribe((s) => s.pendingCascade?.participants.forEach((e) => vus.add(e.kind)));
    return vus;
  };

  /** MUTATION : `surfaceDuChoix` égal à `surfaceOf` (`noyau/rollSeam.ts`) — rouge. */
  it.each([['rapide', empoisonne('h')], ['rapide', saignant('h')], ['manuel', saignant('h')]] as const)('en cadence %s, l’offre attend, aucun dé lancé ni Bandage usé', (cadence, porteur) => {
    const banc = ouvrir(cadence, porteur, soignant('s'));
    passerDesRounds(banc, 1);
    offre(banc, 'h');
    banc.jusquA(() => false);
    offre(banc, 'h');
    expect(pansements(banc)).toBe(1);
    expect(fenetreDesSoinsDuRound(banc.getState())).toMatchObject({ patient: { choisie: 'h', options: [{ valeur: 'h', refus: null }] } });
    expect(fenetreADessiner(banc.getState())!.gestes.filter((g) => g.ouvert).map((g) => g.cle)).toEqual(expect.arrayContaining(['ouvrirLeMedecin']));
    expect(fenetreDeDetermination(banc.getState())).toBeNull();
  });

  it('le joueur laisse faire : aucun soin, le Round finit, et le suivant offre de nouveau', () => {
    const banc = ouvrir('rapide', saignant('h'), soignant('s'));
    passerDesRounds(banc, 2);
    for (const pv of [20, 19]) {
      offre(banc, 'h');
      expect(lu(banc, 'h').wounds.current).toBe(pv);
      avanceEtapeCascade(banc.getState);
    }
    expect([banc.getState().pendingCascade, lu(banc, 'h').wounds.current, soins(banc)]).toEqual([null, 18, 0]);
  });

  it('le joueur soigne : l’État part, le Round finit sans rien reproposer', () => {
    const banc = ouvrir('rapide', empoisonne('h'), soignant('s'));
    passerDesRounds(banc, 1);
    banc.getState().ouvrirLeMedecin('h');
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'empoisonne', healerId: 's', targetId: 'h' });
    soigner(banc, 1);
    expect(hasCondition(lu(banc, 'h'), 'empoisonne')).toBe(false);
    banc.getState().fenetreFermer('infirmerie');
    expect(banc.getState()).toMatchObject({ medic: null, pendingCascade: null, suspendedCascades: [] });
    expect(lu(banc, 'h').wounds.current).toBe(20);
  });

  it('raté, le soigneur est pris pour le Round : ni son patient ni un autre ne se le voient reproposer avant le suivant', () => {
    const banc = ouvrir('rapide', empoisonne('a', 3), empoisonne('b', 1), soignant('s'));
    passerDesRounds(banc, 2);
    offre(banc, 'a');
    banc.getState().ouvrirLeMedecin('a');
    soigner(banc, 98);
    lesDesA(6, 98, () => banc.getState().fenetreFermer('infirmerie'));
    expect([etape(banc)?.kind, etape(banc)?.actorId]).toEqual(['soinDuRound', 'a']);
    expect(lu(banc, 'b').wounds.current, '`b` a fini son Round sans offre').toBe(19);
  });

  it('en Manuel, le Test de sortie offre le soin, une seule fois dans le Round', () => {
    const banc = ouvrir('manuel', empoisonne('h'), soignant('s'));
    const vus = ecouter(banc);
    passerDesRounds(banc, 1);
    testDe(banc, 'h');
    expect([...vus]).not.toContain('soinDuRound');
  });

  it.each(['manuel', 'rapide'] as const)('en cadence %s, sans soigneur, rien ne se propose', (cadence) => {
    const banc = ouvrir(cadence, saignant('h'));
    const vus = ecouter(banc);
    passerDesRounds(banc, 1);
    expect([...vus]).not.toContain('soinDuRound');
  });

  it('en Auto, le compagnon soigne d’office, sans offre', () => {
    const banc = ouvrir('auto', saignant('h'), soignant('s'));
    const vus = ecouter(banc);
    lesDesA(6, 10, () => passerDesRounds(banc, 1));
    expect([[...vus].includes('soinDuRound'), hasCondition(lu(banc, 'h'), 'hemorragique')]).toEqual([false, false]);
  });

  /** L'infirmerie du Round ouverte sur `patient`, son soin réussi, puis fermée. */
  const seSoigne = (banc: Banc, patient: string) => {
    banc.getState().ouvrirLeMedecin(patient);
    soigner(banc, 1);
    lesDesA(6, 10, () => banc.getState().fenetreFermer('infirmerie'));
  };
  const sansJoueur = { aiControlled: true };
  const saigne = (banc: Banc, id: string) => hasCondition(placeDuHeros(banc.getState(), id)!.heros, 'hemorragique');

  /** MUTATION : `infirmerieDOffice` sur `surfaceOf` (`noyau/medicFlow.ts`), ou l'offre réservée au patient tenu — rouge. */
  it.each(['manuel', 'rapide'] as const)('en cadence %s, le porteur sans joueur s’offre au soigneur tenu, qui le soigne et est pris pour le Round', (cadence) => {
    const banc = ouvrir(cadence, saignant('a', sansJoueur), saignant('b', sansJoueur), soignant('s'));
    passerDesRounds(banc, 1);
    offre(banc, 's');
    expect([saigne(banc, 'a'), pansements(banc)]).toEqual([true, 1]);
    expect(fenetreDesSoinsDuRound(banc.getState())).toMatchObject({ patient: { options: [{ valeur: 'a', refus: null }] } });
    banc.getState().ouvrirLeMedecin('a');
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'hemorragique', healerId: 's', targetId: 'a' });
    banc.getState().fenetreFermer('infirmerie');
    expect(fenetreDesSoinsDuRound(banc.getState())!.patient.choisie, 'fermée sans soin, l’étape de `a` se passe et `b` s’offre').toBe('b');
    seSoigne(banc, 'b');
    expect([banc.getState().pendingCascade, saigne(banc, 'a'), saigne(banc, 'b')]).toEqual([null, true, false]);
  });

  it('le soigneur tenu qui a soigné un porteur sans joueur ne s’offre plus à un autre ce Round', () => {
    const banc = ouvrir('rapide', saignant('a', sansJoueur), saignant('b', sansJoueur), soignant('s'));
    passerDesRounds(banc, 1);
    seSoigne(banc, 'a');
    expect([banc.getState().pendingCascade, saigne(banc, 'a'), saigne(banc, 'b')]).toEqual([null, false, true]);
  });

  it('en Auto, le soigneur tenu soigne d’office le porteur sans joueur', () => {
    const banc = ouvrir('auto', saignant('a', sansJoueur), soignant('s'));
    const vus = ecouter(banc);
    lesDesA(6, 10, () => passerDesRounds(banc, 1));
    expect([saigne(banc, 'a'), [...vus].includes('soinDuRound'), banc.getState().pendingCascade]).toEqual([false, false, null]);
  });

  /** MUTATION : l'offre avant le soin d'office (`noyau/outOfCombatUpkeep.ts`) — rouge. */
  it('un soigneur libre sans joueur soigne d’office avant que le tenu ne se voie rien offrir', () => {
    const banc = ouvrir('rapide', saignant('a', sansJoueur), soignant('s'), { ...soignant('t'), ...sansJoueur });
    const vus = ecouter(banc);
    lesDesA(6, 10, () => passerDesRounds(banc, 1));
    expect([saigne(banc, 'a'), [...vus].includes('soinDuRound'), pansements(banc)]).toEqual([false, false, 1]);
  });

  /** MUTATION : l'offre sans `occupes`, ou `leRoundOuvert` sans `retenus` — rouge. */
  it('un soigneur que son propre État retient ne s’offre pas, ni à l’étape ni à l’infirmerie', () => {
    const enFeu = (id: string): Combatant => ({ ...soignant(id), conditions: [{ id: 'en-flammes', value: 1 }] });
    const seul = ouvrir('rapide', saignant('a', sansJoueur), enFeu('s'));
    const vus = ecouter(seul);
    lesDesA(6, 10, () => passerDesRounds(seul, 1));
    expect([...vus]).not.toContain('soinDuRound');
    const banc = ouvrir('manuel', saignant('a', sansJoueur), enFeu('s'), soignant('t'));
    passerDesRounds(banc, 1);
    offre(banc, 't');
    banc.getState().ouvrirLeMedecin('a');
    expect(soinTenu(banc.getState())).toMatchObject({ healerId: 't' });
    expect(refusDuSoigneur(banc.getState(), soinTenu(banc.getState())!, 's')).toEqual({ motif: 'soigneursDuRoundPris' });
    banc.getState().fenetreFermer('infirmerie');
    expect(etape(banc), 'son Action va à son État').toMatchObject({ kind: 'liberation', actorId: 's' });
  });

  describe('dans la réserve d’une autre compagnie', () => {
    const auberge = { noeud: { lieu: lieuDeTest('pa'), etablissement: etablissementDeTest('auberge') }, depuis: 0 };
    type Membre = Jeu['compagnies'][number]['reserve'][number];
    const enReserve = (...reserve: Membre[]): Banc => {
      const banc = ouvrir('rapide', heros('g'), soignant('m'));
      const [duGroupe] = banc.getState().compagnies;
      banc.setState({ compagnies: [duGroupe, { ...duGroupe, id: 'autre', label: 'Les Ombres', position: { lieu: lieuDeTest('pa') }, reserve }] });
      return banc;
    };
    const membre = (h: Combatant, lieu: Membre['lieu'] = null): Membre => ({ heros: h, lieu });
    const detache = (h: Combatant): Combatant => ({ ...h, gages: { payeeJusqua: 0, detacheDe: ID_DE_LA_COMPAGNIE_DU_GROUPE } });

    /** MUTATION : `auChevetDe` toujours sur `s.party` (`noyau/remede.ts`) — rouge. */
    it('le détaché que son joueur tient s’y fait soigner par un compagnon logé avec lui, choisi, jamais par un autre logement ni par le groupe', () => {
      const banc = enReserve(membre(detache(saignant('h'))), membre(soignant('s')), membre(soignant('t')), membre(soignant('u'), auberge));
      passerDesRounds(banc, 1);
      expect([etape(banc)?.kind, etape(banc)?.actorId]).toEqual(['soinDuRound', 'h']);
      banc.getState().ouvrirLeMedecin('h');
      etapeDuSoinDe(banc);
      expect(fenetreDuSoin(banc.getState())!.soigneur!.options.map((o) => o.valeur).filter((id) => id !== 'h')).toEqual(['s', 't']);
      reglerLeSoin(banc, 'soigneur', 't');
      expect([soinTenu(banc.getState()), banc.getState().refus]).toMatchObject([{ healerId: 't', targetId: 'h' }, null]);
      soigner(banc, 1);
      expect(banc.getState().medic?.soigneursDuRound).toEqual(['t']);
      banc.getState().fenetreFermer('infirmerie');
      expect([saigne(banc, 'h'), etape(banc)?.kind === 'soinDuRound']).toEqual([false, false]);
    });

    it('sans compagnon à son logement, rien ne s’offre au détaché', () => {
      const banc = enReserve(membre(detache(saignant('h'))), membre(soignant('u'), auberge));
      const vus = ecouter(banc);
      passerDesRounds(banc, 1);
      expect([...vus]).not.toContain('soinDuRound');
    });

    it('le détaché que son joueur tient se voit offrir un membre de cette réserve, que désigne `IdDePatient`', () => {
      const banc = enReserve(membre(saignant('a')), membre(detache(soignant('s'))));
      passerDesRounds(banc, 1);
      expect([etape(banc)?.kind, etape(banc)?.actorId]).toEqual(['soinDuRound', 's']);
      expect(DESIGNATIONS.IdDePatient.lire(banc.getState())).toContain('a');
      seSoigne(banc, 'a');
      expect([saigne(banc, 'a'), banc.getState().pendingCascade]).toEqual([false, null]);
    });
  });

  it('le siège du soigneur à qui l’étape s’offre ouvre l’infirmerie sur son patient, et nul autre', () => {
    const banc = ouvrir('rapide', saignant('a', sansJoueur), soignant('s'), heros('g'));
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invité', 2: 'Tiers' }, slots: [0, 1, 2], ownership: { a: 2, s: 1, g: 2 } } });
    passerDesRounds(banc, 1);
    offre(banc, 's');
    expect([[1, 'a'], [2, 'a'], [1, 's']].map(([siege, id]) => intentAllowedFor(banc.getState(), siege as number, 'ouvrirLeMedecin', [id]))).toEqual([true, false, false]);
  });

  it('en Rapide, un porteur et un soigneur sans joueur : le soin se joue d’office, sans fenêtre', () => {
    const banc = ouvrir('rapide', saignant('a', { aiControlled: true }), { ...soignant('s'), aiControlled: true });
    lesDesA(6, 10, () => passerDesRounds(banc, 1));
    expect([hasCondition(lu(banc, 'a'), 'hemorragique'), banc.getState().pendingCascade]).toEqual([false, null]);
  });

  it('le siège du porteur ouvre l’infirmerie à l’offre, et nul autre héros', () => {
    const banc = ouvrir('rapide', saignant('h'), soignant('s'));
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 1], ownership: { h: 1, s: 0 } } });
    passerDesRounds(banc, 1);
    expect([intentAllowedFor(banc.getState(), 1, 'ouvrirLeMedecin', ['h']), intentAllowedFor(banc.getState(), 1, 'ouvrirLeMedecin', ['s'])]).toEqual([true, false]);
  });
});
