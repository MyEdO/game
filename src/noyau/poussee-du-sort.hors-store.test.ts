import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { fenetreADessiner } from '../hote/gestes';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { bus, EVT } from './bus';
import { draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import { parseAsciiRows } from './monde/asciiMap';
import { type Scene } from './monde/scene';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

type Sort = NonNullable<LivreDeTest['spells.json']>[number];
type Effet = Extract<NonNullable<Sort['effects']>, { kind: 'effet' }>['effet'];

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const BFM = { bonusOf: 'force-mentale' } as const;
const CAP = 'jetRegler@cascade#directionDePoussee';

/** Un Sort de fixture : sa Zone d'Effet de rayon BFM autour du lanceur, qui l'exclut, pousse chacune de ses cibles. */
const sortQuiPousse = (id: string, push: Record<string, unknown>, missile = false): Sort => ({
  id, type: 'spells', label: id, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 4,
  range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: BFM, excludesCaster: true }, duration: { kind: 'instant' },
  desc: 'Sort de test.', source: SOURCE, ...(missile ? { missile: true, damage: 0 } : {}),
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'push', metres: BFM, ...push }] } as Effet },
});

const REPOUSSE = sortQuiPousse('repousse-de-test', { parDR: { every: 2, formule: BFM, de: 'option' }, impact: { damage: 'distance' } });
const PROJETTE = sortQuiPousse('projette-de-test', { direction: 'auChoix' }, true);
const BOUSCULE = sortQuiPousse('bouscule-de-test', { impact: { damage: 7, personnages: true } });

type Table = NonNullable<LivreDeTest['tables.json']>[number];
const ENJEU_DE_PROJECTION = { id: 'projection-de-test', type: 'stakes', label: 'Projection de test', cascade: 'combat', template: 'Un d10 : la direction de la projection.', form: 'descripteur', entryFromSource: true, source: SOURCE } as const;
const rangee = (id: string, min: number, max: number, direction: 'N' | 'S'): Table['entries'][number] =>
  ({ id, min, max, label: id, ops: [{ op: 'push', metres: 2, direction }] }) as Table['entries'][number];
/** Une table de projection : 1-5 au Nord, 6-10 au Sud, tirée à la porte des jets (enjeu, rangées à id). */
const PROJECTION: Table = {
  id: 'table-de-projection-de-test', type: 'tables', kind: 'tiree', label: 'Projection de test', die: { n: 1, sides: 10 }, source: SOURCE,
  stake: { key: { dataset: 'combat', kind: ENJEU_DE_PROJECTION.id } },
  entries: [rangee('nord', 1, 5, 'N'), rangee('sud', 6, 10, 'S')],
} as Table;
const PROJETTE_SUR_TABLE: Sort = { ...REPOUSSE, id: 'projette-sur-table-de-test', effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'rollTable', table: { id: PROJECTION.id } }] } as Effet } };

/** Lanceur en (2,4), cible en (4,4) dans la zone (rayon 2 cases à 2 m), mur en (8,4). */
const PLAN = [
  '..........',
  '..........',
  '..........',
  '..........',
  '........#.',
  '..........',
  '..........',
  '..........',
  '..........',
];

function ouvrirLeCombat(...autres: Combatant[]) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 },
    characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }],
    spells: [REPOUSSE.id, PROJETTE.id, BOUSCULE.id, PROJETTE_SUR_TABLE.id],
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 4, y: 4 }, characteristics: { endurance: 20 } });
  const participants = [lanceur, cible, ...autres];
  const order = participants.map((c) => c.id);
  const battle: BattleState = {
    combatants: participants, order, baseOrder: order, turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
    acted: false, log: [], over: null,
  };
  const { w, h, tiles } = parseAsciiRows(PLAN, 'herbe' as never, { '#': 'mur' as never });
  const scene = { ...emptyScene('poussee', w, h), metresPerTile: 2, layers: [{ z: 0, tiles }] } as unknown as Scene;
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, lanceur, cible: () => banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
}

/** Lance `sortId` à 7 DR (13 sous 85) pour un NI 4, après `regler`, `drDOption` DR du surplus alloués à son option. */
function lancer(banc: Banc, lanceurId: string, sortId: string, regler: () => void = () => {}, drDOption = 0): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort(lanceurId, sortId);
  regler();
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: 7 });
  if (drDOption) jeu().jetRegler('cascade', 'surincantationOption', drDOption, idDeLIncantation(jeu()));
  jeu().jetValider('cascade');
  expect(incantationEnCours(jeu())).toBeNull();
}

describe('Poussée d’un Sort (op push, crochet du walker de combat)', () => {
  poserLeDataset('spells', (livre) => [...livre, REPOUSSE, PROJETTE, BOUSCULE, PROJETTE_SUR_TABLE]);
  poserLeDataset('stakes', (livre) => [...livre, ENJEU_DE_PROJECTION]);
  poserLeDataset('effectTables', (livre) => [...livre, PROJECTION]);

  it('repousse à l’opposé du lanceur de BFM + BFM par +2 DR alloués à l’option, et le mur inflige la distance parcourue (LDB 47 l.477)', () => {
    const { banc, lanceur, cible } = ouvrirLeCombat();
    const avant = cible().wounds.current;
    lancer(banc, lanceur.id, REPOUSSE.id, undefined, 2);
    expect(cible().pos).toMatchObject({ x: 7, y: 4 });
    // 3 cases à 2 m = 6 Dégâts, moins le Bonus d'Endurance 2.
    expect(avant - cible().wounds.current).toBe(4);
  });

  it.each<[string, Partial<Combatant>]>([['une structure', { bodyShape: 'structure' }], ['une charrette', { bodyShape: 'vehicule', creatureId: 'charrette' }]])('%s au bord d’une falaise ne bouge ni ne tombe (LDB 47 l.477)', (_nom, corps) => {
    const { banc, lanceur, cible } = ouvrirLeCombat();
    const { scene } = banc.getState(), [sol] = scene!.layers;
    banc.setState({ scene: { ...scene!, layers: [{ ...sol, height: sol.tiles.map((_, i) => (i % scene!.dimensions.w <= 4 ? 4 : 0)) }] } });
    Object.assign(cible(), corps);
    const avant = cible().wounds.current, anims: string[] = [], cesser = bus.on(EVT.ANIM_MOVE, ({ id }) => anims.push(id));
    lancer(banc, lanceur.id, REPOUSSE.id);
    expect(banc.getState().pendingCascade).toBeNull();
    cesser();
    expect([cible().pos, cible().wounds.current, anims]).toMatchObject([{ x: 4, y: 4 }, avant, []]);
  });

  it.each<[string, Partial<Combatant>, boolean]>([
    ['une structure', { bodyShape: 'structure' }, false], ['une charrette', { bodyShape: 'vehicule', creatureId: 'charrette' }, false], ['un corps ordinaire', {}, true],
  ])('%s collé au mur ne bouge pas ; seul un corps que la poussée peut déplacer le heurte (VDM 45 l.230)', (_nom, corps, heurte) => {
    const { banc, lanceur, cible } = ouvrirLeCombat();
    const { scene } = banc.getState(), [sol] = scene!.layers;
    banc.setState({ scene: { ...scene!, layers: [{ ...sol, tiles: sol.tiles.map((t, i) => (i === 4 * scene!.dimensions.w + 5 ? 'mur' : t)) }] } });
    Object.assign(cible(), corps);
    const avant = cible().wounds.current;
    lancer(banc, lanceur.id, BOUSCULE.id);
    expect(cible().pos).toMatchObject({ x: 4, y: 4 });
    // 7 Dégâts, moins le Bonus d'Endurance 2.
    expect(avant - cible().wounds.current).toBe(heurte ? 5 : 0);
  });

  it('projette un Projectile au cap que le lanceur règle avant le jet (VDM 39 l.186)', () => {
    const { banc, lanceur, cible } = ouvrirLeCombat();
    lancer(banc, lanceur.id, PROJETTE.id, () => {
      expect(fenetreADessiner(banc.getState())?.gestes.find((g) => g.cle === CAP)).toMatchObject({ ouvert: true, rendu: 'liste' });
      banc.getState().jetRegler('cascade', 'directionDePoussee', 'N', idDeLIncantation(banc.getState()));
    });
    expect(cible().pos).toMatchObject({ x: 4, y: 2 });
  });

  it('un personnage sur le chemin arrête la poussée et inflige les Dégâts d’impact (VDM 45 l.230)', () => {
    const obstacle = combattantDeTest({ id: 'obstacle', label: 'Obstacle', camp: 'ennemis', pos: { x: 6, y: 4 } });
    const { banc, lanceur, cible } = ouvrirLeCombat(obstacle);
    const avant = cible().wounds.current;
    lancer(banc, lanceur.id, BOUSCULE.id);
    expect(cible().pos).toMatchObject({ x: 5, y: 4 });
    // 7 Dégâts, moins le Bonus d'Endurance 2.
    expect(avant - cible().wounds.current).toBe(5);
  });

  it.each([[3, { x: 4, y: 3 }], [8, { x: 4, y: 5 }]])('le d10 posé à %i sur la table du sort, tirée à la porte des jets, pousse la cible au cap de sa rangée (VDM 10 l.84)', (de, arrivee) => {
    const { banc, lanceur, cible } = ouvrirLeCombat();
    lancer(banc, lanceur.id, PROJETTE_SUR_TABLE.id);
    expect(cible().pos).toMatchObject({ x: 4, y: 4 });
    draineCascade(banc.getState, 20, poseSurDeNonTombe(de));
    expect(cible().pos).toMatchObject(arrivee);
  });
});
