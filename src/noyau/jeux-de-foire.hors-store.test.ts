/** Les jeux de la Schaffenfest : course, ancre, poteau, marteau, corde. EDO 43 l.151-159 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { bonusDe } from '../engine/characteristics';
import { effectiveMovement } from '../engine/encumbrance';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import type { BatchParticipant } from './pendings/cascade';
import { stacks } from '../engine/pionsDEtat';

let banc: Banc;
let a: Combatant, b: Combatant;
const get = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc();
  seedBattleRng(5);
  banc.setState({ battle: null, party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  [a, b] = get().party;
});

/** Joue la manche ouverte, le DR de chaque rangée posé par `dr`. */
function manche(dr: (r: BatchParticipant) => number): void {
  const pc = get().pendingCascade!, idx = pc.participants.findIndex((s) => s.kind === 'taverneRound' || s.kind === 'taverneLancer');
  const participants = pc.participants.map((s, i) => (i !== idx ? s : { ...s, participants: s.participants!.map((r) => { const sl = dr(r); return { ...r, result: { roll: sl >= 0 ? 1 : 98, target: r.target!, sl: drFixe(sl), success: verdictFixe(sl >= 0) } }; }) }));
  banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
  avanceEtapeCascade(get);
}
const defier = (gameId: 'course-a-pied' | 'retournement-d-ancre' | 'poteau-graisse' | 'lancer-de-marteau' | 'tir-a-la-corde', compagnon = true) =>
  get().jouerALaTaverne(a.id, { gameId, opponent: compagnon ? { nature: 'heros', id: b.id } : { nature: 'profil', id: 'humain' }, ...(compagnon ? {} : { allyProfil: 'humain' }) } as Parameters<ReturnType<typeof get>['jouerALaTaverne']>[1]);
const issue = () => get().tavernGames?.result?.resultat;

describe('la course à pied', () => {
  it('le Mouvement de chacun s’ajoute au DR de chaque Round, quinze DR l’emportent', () => {
    defier('course-a-pied');
    const m = [a, b].map((h) => effectiveMovement(h));
    manche((r) => (r.id === a.id ? 2 : 0));
    expect(get().sequence!.cumuls).toMatchObject({ joueur: 2 + m[0], adversaire: m[1] });
    for (let i = 0; i < 8 && get().sequence; i++) manche((r) => (r.id === a.id ? 2 : 0));
    expect(issue()).toMatchObject({ winner: 'joueur' });
    expect(issue()!.dr.joueur).toBeGreaterThanOrEqual(15);
  });
});

describe('le retournement d’ancre', () => {
  it('chaque réussite, quel que soit son DR, retourne l’ancre une fois ; la troisième gagne', () => {
    defier('retournement-d-ancre');
    manche((r) => (r.id === a.id ? 3 : -1));
    expect(get().sequence!.cumuls).toMatchObject({ joueur: 1, adversaire: 0 });
    manche((r) => (r.id === a.id ? 0 : -1));
    manche((r) => (r.id === a.id ? 0 : -3));
    expect(issue()).toMatchObject({ winner: 'joueur', dr: { joueur: 3, adversaire: 0 } });
    expect(stacks(get().party[1], 'extenue')).toBe(0);
  });

  it('−4 DR ou pire exténue ; plus d’États que son Bonus d’Endurance, et l’on s’effondre', () => {
    defier('retournement-d-ancre');
    const be = bonusDe(a, 'endurance');
    for (let i = 1; i <= be; i++) { manche((r) => (r.id === a.id ? -4 : -1)); expect(stacks(get().party[0], 'extenue')).toBe(i); }
    expect(issue()).toBeUndefined();
    manche((r) => (r.id === a.id ? -5 : -1));
    expect(issue()).toMatchObject({ winner: 'adversaire' });
  });
});

it('le poteau graissé : huit DR cumulés d’Escalade', () => {
  defier('poteau-graisse');
  expect(get().pendingCascade!.participants[0].participants![0]).toMatchObject({ difficulty: 'presqueImpossible', teste: { skill: { id: 'escalade' } } });
  manche((r) => (r.id === a.id ? 5 : 1));
  manche((r) => (r.id === a.id ? 3 : 1));
  expect(issue()).toMatchObject({ winner: 'joueur', dr: { joueur: 8, adversaire: 2 } });
});

it('le lancer de marteau : le Bonus de Force s’ajoute au DR, le plus long des trois jets compte', () => {
  defier('lancer-de-marteau');
  if (get().pendingCascade!.participants[0].kind === 'tavernePiece') avanceEtapeCascade(get, () => 1);
  const bf = [a, b].map((h) => bonusDe(h, 'force'));
  const jets = { [a.id]: [1, 4, 2], [b.id]: [0, 0, 1] };
  for (let i = 0; i < 6 && get().sequence; i++) manche((r) => jets[r.id].shift()!);
  expect(issue()!.dr).toEqual({ joueur: 4 + bf[0], adversaire: 1 + bf[1] });
});

it('le tir à la corde : une manche, la somme des DR et des Bonus de Force de chaque équipe de quatre', () => {
  defier('tir-a-la-corde', false);
  const rangees = get().pendingCascade!.participants[0].participants!;
  expect(rangees).toHaveLength(8);
  const force = (r: BatchParticipant): number => { const h = get().party.find((x) => x.id === r.id); return h ? bonusDe(h, 'force') : Math.floor(r.base! / 10); };
  const attendu = (sien: boolean) => rangees.filter((r) => r.id.startsWith('figurant-o-') === sien).reduce((n, r) => n + force(r), 0);
  manche((r) => (r.id.startsWith('figurant-o-') ? 0 : 1));
  expect(issue()).toMatchObject({ winner: 'joueur', dr: { joueur: 4 + attendu(false), adversaire: attendu(true) } });
});

it('le lot de la salle : au héros vainqueur seul, une fois ; un perdant n’en a rien', () => {
  const vins = () => get().party.map((h) => (h.items ?? []).filter((o) => o.trappingId === 'vin-bouteille').length);
  for (const gagne of [false, true]) {
    get().ouvrirLesJeux();
    banc.setState({ tavernGames: { result: null, jeu: { id: 'poteau-graisse', lot: { id: 'vin-bouteille' } } } });
    defier('poteau-graisse');
    manche((r) => ((r.id === a.id) === gagne ? 9 : 0));
    expect([issue()?.winner, vins(), get().tavernGames?.jeu?.lot]).toEqual(gagne ? ['joueur', [1, 0], undefined] : ['adversaire', [0, 0], { id: 'vin-bouteille' }]);
  }
});
