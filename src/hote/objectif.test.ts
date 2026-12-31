/** L'objectif de la bataille à l'écran (`src/hote/objectif.ts`, MyEdO/game#5215) : sa ligne pendant, son bilan après. */
import { describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { battle as batailleDeTest } from '../noyau/pionsEtages.testkit';
import { emptyScene, type VictoryCondition } from '../noyau/monde/scene';
import type { Jeu } from '../noyau';
import type { RaisonDeLIssue } from '../noyau/objectifDeBataille';
import { bilanDeLIssue, ligneDeLObjectif } from './objectif';

const lieu = (id: string, x: number) => ({ id, label: `Le ${id}`, area: { kind: 'rect' as const, x, y: 5, w: 2, h: 2 } });
const scene = { ...emptyScene('lieux', 20, 12), effectZones: [lieu('puits', 4), lieu('etal', 9), lieu('porche', 14)] };
const mk = (id: string, camp: 'groupe' | 'ennemis', x: number): Combatant => blessuresSurLeProfil({
  id, label: id, camp, pos: { x, y: 5 }, wounds: blessuresDeBase(10), weapons: [], characteristics: {}, advantage: elanFixe(0), conditions: [], armour: {}, skills: [], talents: [], movement: 4,
} as never) as Combatant;
const etat = (victoryCondition: VictoryCondition | undefined, combatants: Combatant[], over: 'victoire' | 'defaite' | null = null) =>
  ({ possessions: [], objetsAuSol: {}, scene, battle: { ...batailleDeTest(combatants), round: over ? 7 : 3, victoryCondition, over: over && { groupe: over } } } as unknown as Jeu);
const lieux = (zones: string[], egalite: 'groupe' | 'ennemis' = 'ennemis'): VictoryCondition => ({ type: 'tenirLesZones', zones, auRound: 6, egalite });
const BORDS: VictoryCondition = { type: 'reachZone', arrivees: [{ camp: 'groupe', rect: { x: 18, y: 0, w: 2, h: 12 }, count: 2 }, { camp: 'ennemis', rect: { x: 0, y: 0, w: 2, h: 12 }, count: 2 }] };
const QUATRE = [mk('h1', 'groupe', 4), mk('h2', 'groupe', 9), mk('h3', 'groupe', 18), mk('e1', 'ennemis', 14), mk('e2', 'ennemis', 1), mk('e3', 'ennemis', 12)];

describe('la ligne de l’objectif (MyEdO/game#5215)', () => {
  const texte = (...x: Parameters<typeof etat>) => ligneDeLObjectif(etat(...x)).map((l) => l.texte);

  it('les lieux tenus et le dernier Round ; un lieu seul par son nom et ses comptes', () => {
    expect(texte(lieux(['puits', 'etal', 'porche']), QUATRE)).toEqual(['Vous tenez 2 lieux, eux 1. Fin au Round 6.']);
    expect(texte(lieux(['puits']), QUATRE)).toEqual(['Le puits : 1 des vôtres, 0 des leurs. Fin au Round 6.']);
  });

  /** L'état d'une bataille au scénario `Fixture`, au Round `round`. */
  const sous = (victoryCondition: VictoryCondition | undefined, combatants: Combatant[], round: number, o: object = {}, objetsAuSol: object = {}) => {
    const s = etat(victoryCondition, combatants);
    return ligneDeLObjectif({ ...s, objetsAuSol, scene: { ...scene, entities: Object.keys(objetsAuSol).map((id) => ({ id, kind: 'prop', pos: { x: 1, y: 1 } })) }, battle: { ...s.battle!, round, scenario: { label: 'Fixture', annonce: { groupe: 'Tenez les lieux.', ennemis: 'Prenez les lieux.' }, objets: [], exposes: [], ...o } } } as unknown as Jeu)[0];
  };
  const lisible = (...x: Parameters<typeof sous>) => sous(...x).texte;
  const VIDES = [mk('h', 'groupe', 1), mk('e', 'ennemis', 18)];

  it('au Round 1, tant que personne n’est au but, le nom du scénario, sa phrase au survol ; puis l’état, toujours à son nom', () => {
    expect(sous(lieux(['puits', 'etal']), VIDES, 1)).toMatchObject({ texte: 'Fixture', detail: 'Tenez les lieux.' });
    expect(lisible(lieux(['puits', 'etal']), QUATRE, 1)).toBe('Fixture. Vous tenez 2 lieux, eux 0. Fin au Round 6.');
    expect(lisible(lieux(['puits', 'etal']), VIDES, 2)).toBe('Fixture. Vous tenez 0 lieu, eux 0. Fin au Round 6.');
    expect(lisible({ ...BORDS, arrivees: BORDS.arrivees.slice(0, 1) }, VIDES, 1), 'le défenseur à son propre bord n’y est pas au but').toBe('Fixture');
    expect(lisible(undefined, VIDES, 5), 'sans but au sol, le nom reste').toBe('Fixture');
  });

  it('les objets : les lieux à fouiller, l’objet seul au sol ou chez son porteur, plusieurs comptés', () => {
    const objet = (uid: string): ItemInstance => ({ uid, trappingId: 'coffre', label: 'Coffre', kind: 'misc', qualities: [], enc: 0, equipped: false });
    const porte = (id: string, camp: 'groupe' | 'ennemis', x: number, uid: string) => ({ ...mk(id, camp, x), items: [objet(uid)] });
    expect(lisible(undefined, VIDES, 2, { objets: ['u'], cache: { lots: [], aFouiller: ['puits', 'porche'] } })).toBe('Fixture. À fouiller : Le puits, Le porche.');
    expect(lisible(undefined, VIDES, 2, { objets: ['u'] }, { sac: [objet('u')] })).toBe('Fixture. Coffre : au sol.');
    expect(lisible(undefined, [porte('Hans', 'groupe', 3, 'u'), ...VIDES], 2, { objets: ['u'] })).toBe('Fixture. Coffre : à Hans.');
    expect(lisible(undefined, [porte('a', 'groupe', 3, 'u'), porte('b', 'ennemis', 9, 'v'), porte('c', 'ennemis', 9, 'w')], 2, { objets: ['u', 'v', 'w', 'x'] }, { sac: [objet('x')] })).toBe('Fixture. Au sol : 1. Vous en portez 1, eux 2.');
  });

  it('au camp adverse, « vous » est le camp de qui lit (MyEdO/game#6358)', () => {
    const adverse = (...x: Parameters<typeof etat>) => ({ ...etat(...x), party: [QUATRE[3]] }) as Jeu;
    const lu = (...x: Parameters<typeof etat>) => ligneDeLObjectif(adverse(...x)).map((l) => l.texte);
    expect(lu(lieux(['puits', 'etal', 'porche']), QUATRE)).toEqual(['Vous tenez 1 lieu, eux 2. Fin au Round 6.']);
    expect(lu(lieux(['puits']), QUATRE)).toEqual(['Le puits : 0 des vôtres, 1 des leurs. Fin au Round 6.']);
    expect(lu(BORDS, QUATRE)).toEqual(['Au but : 1 des leurs sur 2. Au but : 1 des vôtres sur 2.']);
    const duScenario = { ...etat(lieux(['puits']), VIDES), party: [VIDES[1]] } as Jeu;
    const scenario = { label: 'Fixture', annonce: { groupe: 'Tenez les lieux.', ennemis: 'Prenez les lieux.' }, objets: [], exposes: [] };
    expect(ligneDeLObjectif({ ...duScenario, battle: { ...duScenario.battle!, round: 1, scenario } } as Jeu).map((l) => l.detail), 'la phrase de son rôle').toEqual(['Prenez les lieux.']);
  });

  it('chaque arrivée et son compte ; rien sans but au sol', () => {
    expect(texte(BORDS, QUATRE)).toEqual(['Au but : 1 des vôtres sur 2. Au but : 1 des leurs sur 2.']);
    expect([texte(undefined, QUATRE), texte({ type: 'surviveRounds', rounds: 2 }, QUATRE)]).toEqual([[], []]);
  });
});

describe('le bilan de l’issue (MyEdO/game#5215)', () => {
  /** Le bilan d'une bataille finie `over` par `raison` : son texte ne lit que cette raison, jamais le plateau. */
  const bilan = (over: 'victoire' | 'defaite' | null, raison?: RaisonDeLIssue, combatants = QUATRE, o: object = {}) => {
    const s = etat(BORDS, combatants, over);
    return bilanDeLIssue({ ...s, battle: { ...s.battle!, raison, ...o } } as Jeu);
  };

  it('les lieux comptés, l’égalité, dans les deux issues', () => {
    const lieux = (groupe: number, ennemis: number): RaisonDeLIssue => ({ genre: 'lieux', round: 6, tenus: { groupe, ennemis } });
    expect(bilan('victoire', lieux(2, 1))).toEqual(['À la fin du Round 6, vous tenez 2 lieux, eux 1.']);
    expect(bilan('defaite', lieux(0, 1))).toEqual(['À la fin du Round 6, vous tenez 0 lieu, eux 1.']);
    expect(bilan('defaite', lieux(1, 1))).toEqual(['À égalité à la fin du Round 6, la bataille revient à l’adversaire.']);
    expect(bilan('victoire', lieux(1, 1))).toEqual(['À égalité à la fin du Round 6, la bataille vous revient.']);
  });

  it('l’arrivée au but, l’objet ramené, ou l’autre camp sorti du combat', () => {
    expect((['arrivee', 'objet', 'elimination'] as const).map((genre) => [bilan('victoire', { genre }), bilan('defaite', { genre })])).toEqual([
      [['Les vôtres ont atteint leur but.'], ['L’adversaire a atteint son but.']],
      [['Les vôtres ont ramené leur prise à leur bord.'], ['L’adversaire a ramené sa prise à son bord.']],
      [['L’adversaire n’a plus personne au combat.'], ['Vous n’avez plus personne au combat.']],
    ]);
  });

  it('ce que le groupe emporte du scénario, son contenu compris ; ni son équipement, ni ce que l’adversaire porte', () => {
    const objet = (uid: string, trappingId: string, label: string, o: Partial<ItemInstance> = {}): ItemInstance => ({ uid, trappingId, label, kind: 'misc', qualities: [], enc: 0, equipped: false, ...o });
    const h = { ...mk('h', 'groupe', 4), items: [objet('u', 'coffre', 'Coffre', { container: { capacity: 8 } }), objet('j1', 'joyau', 'Joyau', { inside: 'u' }), objet('j2', 'joyau', 'Joyau', { inside: 'u' }), objet('e', 'epee', 'Épée')] };
    const e = { ...mk('e', 'ennemis', 14), items: [objet('v', 'coffre', 'Coffre')] };
    const scenario = { label: '', annonce: { groupe: '', ennemis: '' }, objets: ['u', 'v'], exposes: [] };
    expect(bilan('victoire', { genre: 'elimination' }, [h, e], { scenario })).toEqual(['L’adversaire n’a plus personne au combat.', 'Vous emportez : Coffre, 2 × Joyau.']);
    expect(bilan('victoire', undefined, [mk('h', 'groupe', 4), e], { scenario })).toEqual([]);
  });

  it('rien avant la fin, rien sans but au sol', () => {
    expect([bilan(null), bilan('victoire')]).toEqual([[], []]);
  });
});
