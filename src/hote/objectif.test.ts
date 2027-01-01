/** L'objectif de la bataille à l'écran (`src/hote/objectif.ts`, MyEdO/game#5215) : ses comptes pendant, son bilan après. */
import { describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { factions } from '../data';
import { battle as batailleDeTest } from '../noyau/pionsEtages.testkit';
import { type VictoryCondition } from '../noyau/monde/scene';
import type { CampDeLaRencontre, Jeu } from '../noyau';
import type { RaisonDeLIssue } from '../noyau/objectifDeBataille';
import type { Jeton, Ligne } from './elements';
import { bilanDeLIssue, lignesDeLObjectif } from './objectif';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const lieu = (id: string, x: number) => ({ id, label: `Le ${id}`, area: { kind: 'rect' as const, x, y: 5, w: 2, h: 2 } });
const scene = { ...emptyScene('lieux', 20, 12), effectZones: [lieu('puits', 4), lieu('etal', 9), lieu('porche', 14)] };
const mk = (id: string, camp: CampDeLaRencontre, x: number): Combatant => blessuresSurLeProfil({
  id, label: id, camp, pos: { x, y: 5 }, wounds: blessuresDeBase(10), weapons: [], characteristics: {}, advantage: elanFixe(0), conditions: [], armour: {}, skills: [], talents: [], movement: 4,
} as never) as Combatant;
const etat = (victoryCondition: VictoryCondition | undefined, combatants: Combatant[], over: 'victoire' | 'defaite' | null = null) =>
  ({ possessions: [], objetsAuSol: {}, scene, battle: { ...batailleDeTest(combatants), round: over ? 7 : 3, victoryCondition, over: over && { groupe: over } } } as unknown as Jeu);
const lieux = (zones: string[], egalite: 'groupe' | 'ennemis' = 'ennemis'): VictoryCondition => ({ type: 'tenirLesZones', zones, auRound: 6, egalite });
const BORDS: VictoryCondition = { type: 'reachZone', arrivees: [{ camp: 'groupe', rect: { x: 18, y: 0, w: 2, h: 12 }, count: 2 }, { camp: 'ennemis', rect: { x: 0, y: 0, w: 2, h: 12 }, count: 2 }] };
const QUATRE = [mk('h1', 'groupe', 4), mk('h2', 'groupe', 9), mk('h3', 'groupe', 18), mk('e1', 'ennemis', 14), mk('e2', 'ennemis', 1), mk('e3', 'ennemis', 12)];

/** Un jeton : `+` à nous, `-` à eux, `.` à prendre ; à plus de deux camps, l'emblème de la faction, sinon le rang du camp. */
const signe = ({ ton, sien, blason }: Jeton): string => blason?.embleme ?? sien?.replace('camp-', '') ?? ({ reussite: '+', echec: '-', neutre: '.' } as Record<string, string>)[ton];
/** Un compte en une ligne : son id, le camp qu'il concerne seul, ses jetons ou ce qui reste, ce qu'il dit. */
const enUneLigne = (lignes: Ligne[]): string[] => lignes.filter((l) => l.jetons || l.reste)
  .map((l) => `${l.id.slice('objectif/'.length)}${l.de ? `[${signe(l.de)}]` : ''} ${l.reste ?? l.jetons!.map(signe).join('')} ${l.texte}`);

describe('les comptes de l’objectif (MyEdO/game#5215)', () => {
  const comptes = (...x: Parameters<typeof etat>) => enUneLigne(lignesDeLObjectif(etat(...x)));

  it('un jeton par lieu, les nôtres à gauche et les leurs à droite, et les Rounds qui restent ; un lieu seul par ceux qui y sont', () => {
    expect(comptes(lieux(['puits', 'etal', 'porche']), QUATRE)).toEqual(['lieux ++- Vous tenez 2 lieux, eux 1.', 'rounds 4 Fin au Round 6.']);
    expect(comptes(lieux(['puits']), [...QUATRE, mk('e4', 'ennemis', 5)])).toEqual(['lieux +- Le puits : 1 des vôtres, 1 des leurs.', 'rounds 4 Fin au Round 6.']);
  });

  /** Les lignes d'une bataille au scénario `Fixture`, au Round `round`. */
  const sous = (victoryCondition: VictoryCondition | undefined, combatants: Combatant[], round: number, o: object = {}, objetsAuSol: object = {}) => {
    const s = etat(victoryCondition, combatants);
    return lignesDeLObjectif({ ...s, objetsAuSol, scene: { ...scene, entities: Object.keys(objetsAuSol).map((id) => ({ id, kind: 'prop', pos: { x: 1, y: 1 } })) }, battle: { ...s.battle!, round, scenario: { label: 'Fixture', annonce: { groupe: 'Tenez les lieux.', ennemis: 'Prenez les lieux.' }, objets: [], exposes: [], ...o } } } as unknown as Jeu);
  };
  const VIDES = [mk('h', 'groupe', 1), mk('e', 'ennemis', 18)];

  it('le nom du scénario et la phrase de son camp, à chaque Round', () => {
    for (const round of [1, 4]) expect(sous(lieux(['puits', 'etal']), VIDES, round)[0]).toMatchObject({ id: 'objectif', texte: 'Fixture', detail: 'Tenez les lieux.' });
    expect(sous(undefined, VIDES, 2, { renforce: 'ennemis' })[0].detail).toBe('La bande adverse est au complet : mettez-la en fuite.');
  });

  it('sans but au sol, un jeton par adversaire, plein une fois hors de combat ; et la réserve à son Round', () => {
    const tombe = { ...mk('e2', 'ennemis', 3), dead: true } as Combatant;
    expect(enUneLigne(sous(undefined, [...VIDES, tombe], 1, { reserve: { camp: 'ennemis', auRound: 2 } }))).toEqual(['adversaires +. Adversaires hors de combat : 1 sur 2.', 'reserve 1 La réserve arrive au Round 2.']);
  });

  it('les objets : les lieux à fouiller, l’objet seul au sol ou chez son porteur, plusieurs comptés', () => {
    const objet = (uid: string): ItemInstance => ({ uid, trappingId: 'coffre', label: 'Coffre', kind: 'misc', qualities: [], enc: 0, equipped: false });
    const porte = (id: string, camp: 'groupe' | 'ennemis', x: number, uid: string) => ({ ...mk(id, camp, x), items: [objet(uid)] });
    const lus = (...x: Parameters<typeof sous>) => enUneLigne(sous(...x)).filter((l) => !l.startsWith('adversaires'));
    expect(lus(undefined, VIDES, 2, { objets: ['u'], cache: { lots: [], aFouiller: ['puits', 'porche'] } })).toEqual(['fouille .. À fouiller : Le puits, Le porche.']);
    expect(lus(undefined, VIDES, 2, { objets: ['u'] }, { sac: [objet('u')] })).toEqual(['objets . Coffre : au sol.']);
    expect(lus(undefined, [porte('Hans', 'groupe', 3, 'u'), ...VIDES], 2, { objets: ['u'] })).toEqual(['objets + Coffre : à Hans.']);
    expect(lus(undefined, [porte('b', 'ennemis', 9, 'v'), porte('a', 'groupe', 3, 'u'), porte('c', 'ennemis', 9, 'w')], 2, { objets: ['u', 'v', 'w', 'x'] }, { sac: [objet('x')] })).toEqual(['objets +.-- Au sol : 1. Vous en portez 1, eux 2.']);
  });

  it('les objets au fond de l’eau comptent sans tenant, ceux qu’on porte jusqu’au dernier Round avec les Rounds qui restent', () => {
    const objet = (uid: string): ItemInstance => ({ uid, trappingId: 'coffre', label: 'Coffre', kind: 'misc', qualities: [], enc: 0, equipped: false });
    const porteur = { ...mk('a', 'groupe', 3), items: [objet('u')] };
    expect(enUneLigne(sous({ type: 'tenirLesObjets', auRound: 6, egalite: 'ennemis' }, [porteur, ...VIDES], 6, { objets: ['u', 'v', 'w'], fond: { lieu: 'puits', lots: [[objet('v')], [objet('w')]] } })))
      .toEqual(['objets +.. Dans l’eau : 2. Au sol : 0. Vous en portez 1, eux 0.', 'rounds 1 Fin au Round 6.']);
  });

  it('la personne du scénario : à qui la mène, à personne, ou à qui la tient attachée jusqu’à son dernier Round', () => {
    const elle = { ...mk('p', 'groupe', 10), camp: 'neutre', label: 'Leopold' } as Combatant;
    const lus = (o: object) => enUneLigne(sous(undefined, [...VIDES, elle], 4, { personne: { id: 'p', itineraire: [], prime: [], ...o } })).filter((l) => !l.startsWith('adversaires'));
    expect(lus({})).toEqual(['personne . Leopold : sans escorte.']);
    expect(lus({ escorte: 'h' })).toEqual(['personne + Leopold suit h.']);
    expect(lus({ escorte: 'e' })).toEqual(['personne - Leopold suit e, un adversaire.']);
    expect(lus({ lien: { camp: 'ennemis', autel: { x: 10, y: 5 }, auRound: 6, tient: true } })).toEqual(['personne - Leopold : à l’autel, jusqu’à la fin du Round 6.', 'rounds 3 Fin au Round 6.']);
  });

  it('à plus de deux camps, chacun à son écu ou à sa teinte, rangés par camp ; ce qui n’en concerne qu’un le montre (MyEdO/game#5215)', () => {
    const TROIS = [mk('h1', 'groupe', 4), mk('t1', 'camp-3', 9), mk('e1', 'ennemis', 14)];
    const aTrois = (vc: VictoryCondition | undefined, o: object = {}) => {
      const s = etat(vc, TROIS);
      return enUneLigne(lignesDeLObjectif({ ...s, party: [], compagnies: [], detenus: [], ...o, battle: { ...s.battle!, bandes: { 'camp-3': { effectif: ['t1'], pertes: [] } }, scenario: { label: 'Fixture', annonce: { groupe: 'Tenez.' }, objets: [], exposes: [] } } } as unknown as Jeu));
    };
    expect(aTrois(lieux(['puits', 'etal', 'porche']))[0]).toMatch(/^lieux \+ennemis3 /);
    expect(aTrois(undefined).map((l) => l.split(' ').slice(0, 2).join(' '))).toEqual(['adversaires/ennemis[ennemis] .', 'adversaires/camp-3[3] .']);
    const faction = factions.find((f) => f.embleme)!;
    const compagnies = [{ id: 'la-tierce', faction: faction.id, reserve: [{ heros: TROIS[1] }] }];
    expect(aTrois(undefined, { compagnies })[1]).toContain(`[${faction.embleme!.id}] .`);
  });

  it('au camp adverse, « vous » est le camp de qui lit (MyEdO/game#6358)', () => {
    const adverse = (...x: Parameters<typeof etat>) => ({ ...etat(...x), party: [QUATRE[3]] }) as Jeu;
    const lu = (...x: Parameters<typeof etat>) => enUneLigne(lignesDeLObjectif(adverse(...x)));
    expect(lu(lieux(['puits', 'etal', 'porche']), QUATRE)[0]).toBe('lieux +-- Vous tenez 1 lieu, eux 2.');
    expect(lu(BORDS, QUATRE)).toEqual(['arrivee/groupe -. Au but : 1 des leurs sur 2.', 'arrivee/ennemis +. Au but : 1 des vôtres sur 2.']);
    const duScenario = { ...etat(lieux(['puits']), VIDES), party: [VIDES[1]] } as Jeu;
    const scenario = { label: 'Fixture', annonce: { groupe: 'Tenez les lieux.', ennemis: 'Prenez les lieux.' }, objets: [], exposes: [] };
    expect(lignesDeLObjectif({ ...duScenario, battle: { ...duScenario.battle!, scenario } } as Jeu)[0].detail, 'la phrase de son rôle').toBe('Prenez les lieux.');
  });

  it('chaque arrivée et son compte ; rien sans but au sol ni scénario', () => {
    expect(comptes(BORDS, QUATRE)).toEqual(['arrivee/groupe +. Au but : 1 des vôtres sur 2.', 'arrivee/ennemis -. Au but : 1 des leurs sur 2.']);
    expect([comptes(undefined, QUATRE), comptes({ type: 'surviveRounds', rounds: 2 }, QUATRE)]).toEqual([[], []]);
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
