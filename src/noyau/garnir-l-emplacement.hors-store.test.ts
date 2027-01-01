/** L'emplacement rapide que le joueur garnit, échange et vide (`garnirLEmplacement`), et ce qu'il peut y ranger
 *  (`garnituresDe`). MyEdO/game#7778 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { DESIGNATIONS } from './designations';
import { cleEntree } from './dispositionConsole';
import { emplacementsRapides, garnituresDe } from './emplacementsRapides';
import type { BattleState } from './etatDeBataille';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';

const DEFENSIVE = cleEntree({ actionId: 'defensive', cle: 'defense-esquive' });
/** « Sur la défensive » sur la Compétence dont le héros du banc se défend le mieux. */
const MEILLEURE_DEFENSE = cleEntree({ actionId: 'defensive', cle: 'defense-corps-a-corps|bagarre' });
const COURSE = cleEntree({ actionId: 'course', cle: 'course' });
const FLECHETTE = cleEntree({ actionId: 'incantation', cle: 'sort-flechette' });
const FOCALISER = cleEntree({ actionId: 'focalisation', cle: 'sort-flechette' });

let banc: Banc;
const porteur = (id = 'h'): Combatant => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;
const rangs = () => porteur().barre?.rangs ?? {};

beforeEach(() => {
  banc = ouvrirLeBanc();
  const h = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', pos: { x: 1, y: 1 }, spells: ['flechette'] });
  const e = spawnEnemy({ ref: 'humain' }, 'e', { x: 6, y: 6 }, sourceDeLaGraine);
  const order = [h.id, e.id];
  const battle: BattleState = {
    combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  };
  banc.setState({ mode: 'battle', scene: emptyScene('s', 20, 20), battle, party: [h] });
});

describe('garnir un emplacement rapide', () => {
  it('offre les sorts, leur focalisation et les actions de l’actif, chacun une fois, la fin du tour exceptée', () => {
    const ids = garnituresDe(banc.getState(), porteur()).map((g) => g.id);
    expect(ids).toEqual(expect.arrayContaining([DEFENSIVE, COURSE, FLECHETTE, FOCALISER]));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => id.startsWith('fin-de-tour'))).toEqual([]);
  });

  it('range, échange, puis vide ; le héros du groupe garde sa barre après le combat', () => {
    const { garnirLEmplacement } = banc.getState();
    garnirLEmplacement('h', 0, DEFENSIVE);
    garnirLEmplacement('h', 3, FLECHETTE);
    expect(rangs()).toEqual({ 0: { actionId: 'defensive', cle: 'defense-esquive' }, 3: { actionId: 'incantation', cle: 'sort-flechette' } });
    expect(emplacementsRapides(banc.getState(), porteur())[0]).toMatchObject({ refus: null, geste: expect.anything() });
    garnirLEmplacement('h', 3, DEFENSIVE);
    expect(rangs()).toEqual({ 0: { actionId: 'incantation', cle: 'sort-flechette' }, 3: { actionId: 'defensive', cle: 'defense-esquive' } });
    garnirLEmplacement('h', 0, null);
    expect(rangs()[0]).toBeNull();
    expect(banc.getState().party[0].barre).toEqual(porteur().barre);
    expect(banc.getState().refus).toBeNull();
  });

  it('refuse ce que la barre n’offre pas et qui n’a pas la main', () => {
    const { garnirLEmplacement } = banc.getState();
    garnirLEmplacement('h', 0, cleEntree({ actionId: 'incantation', cle: 'sort-choc' }));
    expect([rangs(), banc.getState().refus?.raison]).toEqual([{}, { motif: 'offreAbsente', action: null }]);
    garnirLEmplacement('e', 0, null);
    expect(banc.getState().refus?.raison).toMatchObject({ motif: 'horsDuTour' });
    expect(porteur('e').barre).toBeUndefined();
  });
});

describe('garnir un emplacement rapide hors combat (#7779)', () => {
  beforeEach(() => banc.setState({ mode: 'exploration', battle: null }));
  const hero = () => banc.getState().party[0], geste = (id: string) => ({ actionId: id, cle: id });

  it('montre la barre du combat à venir, offre ce que le héros possède et les actions de tous', () => {
    expect(emplacementsRapides(banc.getState(), hero()).map((r) => r && [cleEntree(r.entree), r.refus, r.geste])).toEqual([...[FLECHETTE, 'charge charge', MEILLEURE_DEFENSE, 'course course', 'desengagement desengagement'].map((id) => [id, null, null]), null]);
    const offertes = garnituresDe(banc.getState(), hero());
    expect(offertes.map((g) => g.id)).toEqual(expect.arrayContaining([FLECHETTE, DEFENSIVE, COURSE]));
    expect(offertes.filter((g) => g.refus !== null || g.def.candidates && !['incantation', 'defensive'].includes(g.def.id))).toEqual([]);
  });

  it('range d’avance la visée de qui tient une arme à distance, et ne remet pas un geste retiré', () => {
    const arc = { ...hero(), spells: [], weapons: [{ ...hero().weapons[0], type: 'distance' as const }] };
    expect(emplacementsRapides(banc.getState(), arc).map((r) => r?.entree.actionId)).toEqual(['visee', 'defensive', 'course', 'desengagement', undefined, undefined]);
    banc.getState().garnirLEmplacement('h', 2, null);
    expect(emplacementsRapides(banc.getState(), hero()).map((r) => r?.entree.actionId)).toEqual(['incantation', 'charge', undefined, 'course', 'desengagement', undefined]);
  });

  it('range d’avance le geste d’un talent, puis la charge, puis celui de chaque Compétence augmentée, devant ceux de tous', () => {
    const rangsDe = (h: Combatant) => emplacementsRapides(banc.getState(), h).map((r) => r?.entree.actionId);
    const talents = [{ talentId: 'frenesie', times: 1 }], soin = { id: 'guerison', characteristic: 'intelligence' as const };
    expect(rangsDe({ ...hero(), spells: [], talents, skills: [{ ...soin, advances: 5 }] })).toEqual(['frenesie', 'charge', 'soins', 'defensive', 'course', 'desengagement']);
    expect(rangsDe({ ...hero(), spells: [], skills: [{ ...soin, advances: 0 }] })).toEqual(['charge', 'defensive', 'course', 'desengagement', undefined, undefined]);
  });

  it('range une fois la recharge d’une arme et les ordres du Commandement', () => {
    banc.setState({ party: [{ ...hero(), spells: [], weapons: [{ ...hero().weapons[0]!, type: 'distance' as const, reload: 1 }], skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 5 }] }] });
    expect(emplacementsRapides(banc.getState(), hero()).map((r) => r?.label)).toEqual(['Viser', 'Recharger', 'Encourager', 'Transférer l’Avantage', 'Défensive (Corps à corps (Bagarre))', 'Course']);
  });

  it('désigne à tout hôte les garnitures du groupe, chacune une fois', () => {
    banc.setState({ party: [hero(), { ...hero(), id: 'h2', spells: ['flechette', 'choc'] }] });
    const ids = DESIGNATIONS.IdDeGarniture.lire(banc.getState());
    expect(ids).toEqual(expect.arrayContaining([FLECHETTE, DEFENSIVE, cleEntree({ actionId: 'incantation', cle: 'sort-choc' })]));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('range, échange et vide ; la case vidée le reste au combat ; le sort oublié se dit perdu', () => {
    const { garnirLEmplacement } = banc.getState();
    garnirLEmplacement('h', 2, FLECHETTE);
    garnirLEmplacement('h', 5, DEFENSIVE);
    garnirLEmplacement('h', 0, null);
    expect(hero().barre!.rangs).toEqual({ 0: null, 1: geste('charge'), 2: { actionId: 'incantation', cle: 'sort-flechette' }, 3: geste('course'), 4: geste('desengagement'), 5: { actionId: 'defensive', cle: 'defense-esquive' } });
    expect(banc.getState().refus).toBeNull();
    expect(emplacementsRapides(banc.getState(), { ...hero(), spells: [] })[2]?.refus).toEqual({ motif: 'plusEnMain' });
    garnirLEmplacement('h', 1, FOCALISER);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'offreAbsente', action: null });
  });
});
