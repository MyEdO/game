/** Le placement des siens avant le premier tour d'une bataille à scénario. MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import { applyOps } from '../engine/ops';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sceneMetresPerTile } from '../geometry/grid';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { engage } from './creation/engagement.testkit';
import type { Combatant } from '../engine/types';
import { casesDuDeploiement, combattantsAPlacer, refusDePlacer } from './deploiement';
import type { IdDeCombattantAPlacer } from './designations';
import { buildScene } from './mapSpec';
import { COND } from '../engine/etatsNommes';
import { chebyshev } from '../engine/grid';

const GROUPE = ['b1', 'b2'];
const ADVERSES = ['c1', 'c2'];

function ouverte(scenario: boolean) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 2 } });
  const get = banc.getState;
  const { candidats } = deuxCompagnies(get);
  for (const id of GROUPE) get().recruterLeHeros(engage(id));
  for (const id of ADVERSES) get().recruterLeHeros(engage(id), candidats);
  const s = buildScene({ id: 'plateau', label: 'Plateau', size: [24, 12], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [21, 2] }, encounters: [{ id: 'duel' }] });
  get().lancerLaScene({ ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } })) });
  get().lancerLeCombat('duel', undefined, {
    camps: { groupe: [{ compagnie: get().compagnieDuGroupe, membres: GROUPE }], adverses: [[{ compagnie: candidats, membres: ADVERSES }]] },
    ...(scenario ? { scenario: { label: 'Escarmouche', annonce: { groupe: 'Tenez.', ennemis: 'Tenez.' }, objets: [], aFouiller: [], aguerris: [] } } : {}),
  });
  draineCascade(get);
  const de = (id: string) => get().battle!.combatants.find((c) => c.id === id)!;
  return { get, de, recomposer: banc.recomposer, poser: (id: string, x: number, y: number) => get().poserLeCombattant(id as IdDeCombattantAPlacer, { x, y }) };
}

/** Un Talent de banc : qui le porte se place hors de vue, à plus de dix mètres de tout adversaire. */
const INFILTRE = 'infiltre-de-banc', A_PLUS_DE_M = 10;
const AVEC_INFILTRATION = catalogueAvec({ 'talents.json': [
  { id: INFILTRE, type: 'talents', label: 'Infiltré', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, combat: { infiltration: { distanceM: A_PLUS_DE_M } } },
] });

/** Deux camps face à face, un mur sur toute la hauteur du plateau après la colonne `MUR` : les porteurs d'`infiltres` ont le Talent. */
const MUR = 12;
function muree(infiltres: readonly string[]) {
  const cat = AVEC_INFILTRATION, banc = ouvrirLeBanc({ catalogue: cat, etat: { tailleDuGroupe: 2 } });
  const get = banc.getState, { candidats } = deuxCompagnies(get);
  for (const id of GROUPE) get().recruterLeHeros(engage(id, id, cat));
  for (const id of ADVERSES) get().recruterLeHeros(engage(id, id, cat), candidats);
  const porter = (h: Combatant): Combatant => (infiltres.includes(h.id) ? { ...h, talents: [...h.talents, { talentId: idDeFixtureSousCatalogue('talent', INFILTRE, undefined, cat), times: 1 }] } : h);
  banc.setState((s) => ({ party: s.party.map(porter), compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: porter(m.heros) })) })) }));
  const s = buildScene({ id: 'plateau', label: 'Plateau', size: [24, 12], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [21, 2] }, encounters: [{ id: 'duel' }],
    walls: Array.from({ length: 12 }, (_, y) => ({ x: MUR, y, side: 'E' as const })) });
  get().lancerLaScene({ ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } })) });
  get().lancerLeCombat('duel', undefined, {
    camps: { groupe: [{ compagnie: get().compagnieDuGroupe, membres: GROUPE }], adverses: [[{ compagnie: candidats, membres: ADVERSES }]] },
    scenario: { label: 'Escarmouche', annonce: { groupe: 'Tenez.', ennemis: 'Tenez.' }, objets: [], aFouiller: [], aguerris: [] },
  });
  draineCascade(get);
  return { get, de: (id: string) => get().battle!.combatants.find((c) => c.id === id)! };
}

describe('qui s’infiltre se place hors de vue (MyEdO/game#5215)', () => {
  it('le joueur le pose derrière le mur, à plus de sa distance de tout adversaire, et son compagnon à son seul bord', () => {
    const { get, de } = muree(['b1']);
    const pas = sceneMetresPerTile(get().scene!), loin = (x: number) => (de('c1').pos!.x - x) * pas > A_PLUS_DE_M;
    const xDe = (id: string) => casesDuDeploiement(get(), id).map(({ x }) => x);
    expect(Math.max(...xDe('b1'))).toBe(MUR);
    expect(xDe('b1').every(loin)).toBe(true);
    expect(Math.max(...xDe('b2'))).toBeLessThan(4);
  });

  it('celui que le jeu mène prend de lui-même la case cachée la plus proche ; son compagnon reste à son bord', () => {
    const { de } = muree(['c1']);
    expect(de('c1').pos!.x).toBe(MUR + 1);
    expect(de('c2').pos!.x).toBeGreaterThanOrEqual(20);
  });

  it('ceux que le jeu mène s’infiltrent ensemble : le second se pose à côté du premier', () => {
    const { de } = muree(['c1', 'c2']);
    const [tete, suite] = ADVERSES.map((id) => de(id).pos!);
    expect(tete.x).toBe(MUR + 1);
    expect(chebyshev(suite, tete)).toBe(1);
  });
});

describe('le placement avant le premier tour (MyEdO/game#7875)', () => {
  it('ouvre à la pause du premier Round, pour les siens seuls, et se ferme quand le Round s’engage', () => {
    const { get } = ouverte(true);
    expect(combattantsAPlacer(get())).toEqual(GROUPE);
    get().fenetreValider('debutDuRound');
    expect(combattantsAPlacer(get())).toEqual([]);
    expect(refusDePlacer(get(), 'b1', { x: 1, y: 1 })).toEqual({ motif: 'deploiementClos' });
  });

  it('se ferme au premier Tir rapide : la bataille a commencé (LDB 11 l.103 ; CRB 021 l.254)', () => {
    const { get, de } = ouverte(true);
    applyOps(de('b1'), [{ op: 'loseTurn', cause: 'prise' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: catalogueDuProcessus(), source: { kind: 'talent', id: 'tir-rapide' } });
    expect(combattantsAPlacer(get())).toEqual([]);
  });

  it('ne s’offre pas à une bataille sans scénario, ni à un membre hors de combat', () => {
    expect(combattantsAPlacer(ouverte(false).get())).toEqual([]);
    const { get, de } = ouverte(true);
    poserLEtat(de('b2'), COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    expect(combattantsAPlacer(get())).toEqual(['b1']);
  });

  it('la profondeur du bord se règle', () => {
    const { get, recomposer } = ouverte(true);
    const colonnes = () => Math.max(...casesDuDeploiement(get(), 'b1').map(({ x }) => x));
    const avant = colonnes();
    recomposer(catalogueDuBanc({ 'deploiement-profondeur-cases': 2 }));
    expect([avant, colonnes()]).toEqual([3, 1]);
  });

  it('place à une case libre de son bord, et refuse hors de lui ou sur un des siens', () => {
    const { get, de, poser } = ouverte(true);
    const cases = casesDuDeploiement(get(), 'b1');
    const autre = de('b2').pos!;
    expect(cases.every(({ x }) => x < 4)).toBe(true);
    expect(cases.some(({ x, y }) => x === autre.x && y === autre.y)).toBe(false);
    const libre = cases.find(({ x, y }) => x !== de('b1').pos!.x && y !== de('b1').pos!.y)!;
    poser('b1', libre.x, libre.y);
    expect(de('b1').pos).toMatchObject({ x: libre.x, y: libre.y });
    poser('b1', 12, 5);
    poser('b1', autre.x, autre.y);
    expect(de('b1').pos, 'le refus ne bouge personne').toMatchObject({ x: libre.x, y: libre.y });
    expect(refusDePlacer(get(), 'b1', { x: 12, y: 5 })).toMatchObject({ motif: 'horsDuDeploiement' });
    poser('c1', 21, 5);
    expect(refusDePlacer(get(), 'c1', { x: 21, y: 5 }), 'l’adverse se place chez qui le tient').toEqual({ motif: 'deploiementClos' });
  });
});
