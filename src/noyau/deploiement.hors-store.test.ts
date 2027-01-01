/** Le placement des siens avant le premier tour d'une bataille à scénario. MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import { applyOps } from '../engine/ops';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { engage } from './creation/engagement.testkit';
import { casesDuDeploiement, combattantsAPlacer, refusDePlacer } from './deploiement';
import type { IdDeCombattantAPlacer } from './designations';
import { buildScene } from './mapSpec';
import { COND } from '../engine/etatsNommes';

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
