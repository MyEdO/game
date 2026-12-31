/** Réparer une Structure, dans le feu du combat et au calme : le geste offert, ses Tests, son temps et ce qui en reste. AA 77 l.38-41 */
import { finalizeBattle } from './combat/victoire';
import { offresDeLActif } from './verbesDeLaBarre';
import { describe, expect, it } from 'vitest';
import { poserLesBlessures } from '../engine/characteristics';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idDeLaStructure } from '../engine/structures';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { etapeCourante } from './cargaison.testkit';
import { draineEtapes } from './cascade.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { collapseStructure } from './combat/critiqueDeStructure';
import { ouvrirLeCombat } from './combatDeTest.testkit';
import { DESIGNATIONS } from './designations';
import { buildScene } from './mapSpec';
import { setStructureDown, usurerLesStructures, type Scene, type WallSeg } from './monde/scene';

const ARETE = { x: 2, y: 2, side: 'E' } as const;
const PORTE = idDeLaStructure(ARETE);
const REPARER = 'regles/reparer-une-structure/';
const GESTE = `${REPARER}${PORTE}`;
const scene = (reste: Partial<WallSeg> = {}): Scene => ({ ...structuredClone(testScene()), walls: [{ ...ARETE, structure: 'porte-de-ville', ...reste }] });
const artisan = (spec: string | null = 'charpentier', valeur = 90): Combatant => combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', characteristics: { dexterite: 40 }, skills: spec === null ? [] : [{ id: 'metier', spec, characteristic: 'dexterite', advances: valeur - 40 }],
});
const h = (banc: Banc) => banc.getState();
const usure = (banc: Banc): number | undefined => h(banc).scene?.walls?.[0].blessuresPerdues;
const offres = (banc: Banc) => offresDesGestesOfferts(h(banc), 'h').filter((o) => o.id.startsWith(REPARER));

/** Joue le geste jusqu'au bout, son Test à `roll`, ses dés d'heures et de Blessures posés ; rend le genre de chaque étape. */
function reparer(banc: Banc, roll: number, { heures, blessures }: { heures?: number; blessures: number }): string[] {
  expect(DESIGNATIONS.IdDeGesteOffert.lire(h(banc))).toContain(GESTE);
  expect(DESIGNATIONS.IdDeGesteOffert.nom(h(banc))(GESTE)).toBe('Réparer une Structure');
  banc.actions.jouerLeGesteOffert('h', GESTE);
  return draineEtapes(banc.getState, 20, (e) => (!e.de ? roll : e.kind === 'heuresDeReparation' ? heures : blessures)).map((e) => e.kind);
}

describe('au calme (AA 77 l.39)', () => {
  const auCalme = (reste: Partial<WallSeg>, spec?: string | null, ou: { x: number; y: number; z?: number } = { x: 2, y: 2 }): Banc => {
    const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, etat: { party: [artisan(spec)] } });
    h(banc).lancerLaScene({ ...scene(reste), encounters: [], triggers: [], entities: [] });
    banc.setState({ partyPos: ou });
    return banc;
  };
  /** Joue `f` et rend les minutes qu'il a prises. */
  const minutesDe = (banc: Banc, f: () => void): number => { const avant = h(banc).gameTime; f(); return h(banc).gameTime - avant; };

  it('le Charpentier relève 1d10 Blessures d’une porte de ville en 1d10 heures, et recommence jusqu’à la rendre intacte', () => {
    const banc = auCalme({ blessuresPerdues: 12 });
    expect(offres(banc)).toMatchObject([{ refus: null }]);
    expect(minutesDe(banc, () => expect(reparer(banc, 20, { heures: 3, blessures: 7 })).toEqual(['reparationDeStructure', 'heuresDeReparation', 'blessuresDeStructure']))).toBe(180);
    expect(usure(banc)).toBe(5);
    reparer(banc, 20, { heures: 1, blessures: 9 });
    expect([usure(banc), offres(banc)]).toEqual([undefined, []]);
  });

  it('le Test est Accessible (+20)', () => {
    const banc = auCalme({ blessuresPerdues: 12 });
    banc.actions.jouerLeGesteOffert('h', GESTE);
    expect(etapeCourante(banc.getState)).toMatchObject({ kind: 'reparationDeStructure', difficulty: 'accessible' });
  });

  it('un échec prend ses heures sans rien rendre', () => {
    const banc = auCalme({ blessuresPerdues: 12 });
    expect(minutesDe(banc, () => expect(reparer(banc, 98, { heures: 4, blessures: 7 })).toEqual(['reparationDeStructure', 'heuresDeReparation']))).toBe(240);
    expect(usure(banc)).toBe(12);
  });

  it('une scène d’auteur (`buildScene`) garde l’usure de ses murs', () => {
    const walls = [{ ...ARETE, structure: 'porte-de-ville', blessuresPerdues: 12 }];
    expect(buildScene({ id: 'murs-uses', label: 'Murs usés', size: [5, 5], terrain: 'pave', walls }).walls).toEqual(walls);
  });

  it.each([
    ['le Maçon sur du bois', { blessuresPerdues: 12 }, 'macon', { x: 2, y: 2 }, 0],
    ['le Maçon sur de la pierre', { structure: 'mur-en-pierre', blessuresPerdues: 12 }, 'macon', { x: 2, y: 2 }, 1],
    ['un groupe sans ce Métier', { blessuresPerdues: 12 }, null, { x: 2, y: 2 }, 0],
    ['une porte intacte', {}, 'charpentier', { x: 2, y: 2 }, 0],
    ['l’autre face de la porte', { blessuresPerdues: 12 }, 'charpentier', { x: 3, y: 2 }, 1],
    ['un groupe à distance', { blessuresPerdues: 12 }, 'charpentier', { x: 5, y: 2 }, 0],
    ['un groupe sous un mur de l’étage', { z: 1, blessuresPerdues: 12 }, 'charpentier', { x: 2, y: 2 }, 0],
    ['un groupe à l’étage du mur', { z: 1, blessuresPerdues: 12 }, 'charpentier', { x: 2, y: 2, z: 1 }, 1],
  ] as const)('%s', (_cas, reste, spec, ou, n) => {
    expect(offres(auCalme(reste, spec, ou))).toHaveLength(n);
  });

  it('une porte abattue ne se répare plus', () => {
    const banc = auCalme({ blessuresPerdues: 12 });
    banc.setState({ scene: setStructureDown(h(banc).scene!, ARETE.x, ARETE.y, ARETE.side, 0, true) });
    expect(offres(banc)).toEqual([]);
  });
});

describe('dans le feu du combat (AA 77 l.41)', () => {
  const auCombat = (reste: Partial<WallSeg> = {}): Banc => {
    const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
    ouvrirLeCombat(banc, scene(reste), [artisan('charpentier', 90)], 'enc-mutants');
    tourDe(banc);
    return banc;
  };
  const porte = (banc: Banc): Combatant => h(banc).battle!.combatants.find((c) => c.id === PORTE)!;
  /** `h` au pied de la porte, à un tour neuf. */
  function tourDe(banc: Banc): void {
    const b = h(banc).battle!;
    const combatants = b.combatants.map((c) => (c.id === 'h' ? { ...c, pos: { x: 2, y: 2 }, engagedWith: [] } : c));
    banc.setState({ battle: { ...b, combatants, turn: b.order.indexOf('h'), action: null, acted: false, movementUsed: 0, movedPreAction: false } });
  }
  const total = (banc: Banc) => porte(banc).activeEffects?.[0]?.gesteOffert?.cumul?.total;

  it('les Blessures d’avant et d’après le combat se suivent', () => {
    const banc = auCombat({ blessuresPerdues: 12 });
    expect(porte(banc).wounds).toMatchObject({ current: 18, max: 30 });
    poserLesBlessures(porte(banc), { ...porte(banc).wounds, current: 9 });
    finalizeBattle(banc.getState, banc.setState);
    expect(usure(banc)).toBe(21);
  });

  it('une Structure abattue au combat ne garde pas d’usure', () => {
    const banc = auCombat({ blessuresPerdues: 12 });
    collapseStructure(banc.getState, banc.setState, porte(banc));
    finalizeBattle(banc.getState, banc.setState);
    expect(usure(banc)).toBe(12);
    expect(offres(banc)).toEqual([]);
  });

  it('le geste prend l’Action, au registre comme à la fiche, et seulement sur une Structure abîmée', () => {
    const banc = auCombat({ blessuresPerdues: 12 });
    const duRegistre = offresDeLActif({ active: h(banc).battle!.combatants.find((c) => c.id === 'h')!, battle: h(banc).battle!, scene: h(banc).scene, gameTime: h(banc).gameTime, state: h(banc) }).filter((o) => o.args.gesteOffertId === GESTE);
    expect([duRegistre.map((o) => o.actionId), offres(banc).map((o) => o.refus)]).toEqual([['geste-offert'], [null]]);
    reparer(banc, 90, { blessures: 6 });
    expect(h(banc).battle!.acted).toBe(true);
    expect(offres(banc)[0].refus).not.toBeNull();
    poserLesBlessures(porte(banc), { ...porte(banc).wounds, current: 30 });
    expect(offres(banc)).toEqual([]);
  });

  it('le Test est Très Difficile (−30)', () => {
    const banc = auCombat({ blessuresPerdues: 12 });
    banc.actions.jouerLeGesteOffert('h', GESTE);
    expect(etapeCourante(banc.getState)).toMatchObject({ difficulty: 'tresDifficile' });
  });

  it('un Test étendu réunit 20 DR sur la porte, puis lui rend 1d10 Blessures et repart de rien', () => {
    const banc = auCombat({ blessuresPerdues: 25 });
    const rounds: (number | undefined)[] = [];
    for (let i = 0; i < 8 && porte(banc).wounds.current === 5; i += 1) {
      tourDe(banc);
      reparer(banc, 2, { blessures: 6 });
      rounds.push(total(banc));
    }
    expect(rounds).toEqual([6, 12, 18, undefined]);
    expect(h(banc).battle!.log.flatMap(({ entree: e }) => (e.sorte === 'etendu' ? [`${e.objet} ${e.cumul}/${e.cible}`] : [])))
      .toEqual(['6/20', '12/20', '18/20', '24/20'].map((pas) => `Réparer une Structure ${pas}`));
    const rendues = porte(banc).wounds.current - 5;
    expect(rendues >= 1 && rendues <= 10).toBe(true);
    tourDe(banc);
    expect(offres(banc)).toMatchObject([{ refus: null }]);
  });
});

describe('usurerLesStructures', () => {
  it('rend la même scène quand rien ne change, et n’écrit que sur une arête à Structure', () => {
    const s = scene({ blessuresPerdues: 3 });
    expect(usurerLesStructures(s, [{ arete: ARETE, perdues: 3 }])).toBe(s);
    expect(usurerLesStructures(s, [{ arete: { ...ARETE, x: 4 }, perdues: 3 }])).toBe(s);
  });
});
