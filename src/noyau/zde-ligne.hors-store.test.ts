/**
 * Le câblage d'une Zone d'Effet en LIGNE, du lancer à la pose (`castZoneSpell` → `castCommitZone`) : la ligne s'ancre
 * toujours sur un point, Portée « Vous » comprise, et la visée en donne la direction ; la pose touche les cases de la
 * ligne (`casesDeLaZdE`), et une visée au-delà de sa longueur est refusée. LRCC 23 l.191, l.379 ; LDB 47 l.28
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import type { Combatant } from '../engine/types';
import type { EntreeVivante } from '../data/schemas/datasets';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { composerLeJeu } from '../hote/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { type Scene } from './monde/scene';
import { spawnEnemy } from './monde/spawn';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

/** Un sort de ligne de fixture, à Portée et Cible données, qui inflige 5 Blessures à chaque cible. */
const sortDeLigne = (nom: string, range: SpellData['range'], target: SpellData['target']): EntreeVivante<SpellData> => sortDeTest(nom, {
  range, target, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }] } },
});

/** Longueur de 8 m, sous Portée « Vous ». */
const VOUS = sortDeLigne('ligne-vous', { kind: 'self' }, { kind: 'area', span: 'ligne-longueur', metres: 8, largeurM: 1 });
/** Largeur de 2 m, longueur = Portée de 8 m. */
const PORTEE = sortDeLigne('ligne-portee', { kind: 'distance', value: 8, unite: 'm' }, { kind: 'area', span: 'ligne-largeur', metres: 2 });

poserLesSorts(VOUS, PORTEE);

/** Lanceur en (3,5) ; à 2 m par case, la ligne vers l'est couvre (4,5) à (7,5). */
function ouvrir(sort: EntreeVivante<SpellData>, size?: Combatant['size'], deplacement?: Scene['deplacement']) {
  const lanceur = herosDeScenario(idsDeTest, 'sorcier');
  lanceur.characteristics.intelligence = 50;
  lanceur.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }];
  lanceur.spells = [sort.id];
  lanceur.pos = { x: 3, y: 5 };
  if (size) lanceur.size = size;
  const ennemi = (id: string, x: number, y: number) => {
    const e = spawnEnemy({ ref: 'humain' }, id, { x, y }, sourceDeLaGraine);
    poserLesBlessures(e, blessuresDeBase(20, 20, e));
    e.skills = [];
    return e;
  };
  const combatants = [lanceur, ennemi('proche', 5, 5), ennemi('bout', 7, 5), ennemi('au-dela', 8, 5), ennemi('cote', 5, 7)];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  };
  const banc = ouvrirLeBanc({ desFixes: true, catalogue: composerLeJeu({ regles: { 'magie-vdm-incantation': false } }) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('banc-ligne', 20, 20), ...(deplacement && { deplacement }) }, battle, party: [lanceur] });
  banc.getState().incanterLeSort(lanceur.id, sort.id);
  jeterLIncantation(banc.getState());
  banc.getState().jetImposerLeResultat('cascade', 7, idDeLIncantation(banc.getState()));
  banc.getState().jetRegler('cascade', 'carte', 'zone', idDeLIncantation(banc.getState()));
  return banc;
}

const blesses = (banc: Banc): string[] =>
  banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis' && c.wounds.current < c.wounds.max).map((c) => c.id);

describe('ZdE en ligne : la visée donne la direction, la pose touche la ligne', () => {
  it.each([['Portée « Vous »', VOUS], ['Portée en mètres', PORTEE]])('%s : la ligne part du lanceur vers la visée', (_nom, sort) => {
    const banc = ouvrir(sort);
    expect(incantationEnCours(banc.getState())?.zone?.placing).toBe(true);
    banc.getState().cliquerLaCaseDuCombat({ x: 4, y: 5 });
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(blesses(banc)).toEqual(['proche', 'bout']);
  });

  it.each([undefined, 'libre' as const])('un lanceur Grand n’est jamais au départ de sa propre ligne (déplacement : %s)', (deplacement) => {
    const banc = ouvrir(VOUS, 'grande', deplacement);
    banc.getState().cliquerLaCaseDuCombat({ x: 4, y: 5 });
    const { wounds } = banc.getState().battle!.combatants[0];
    expect([wounds.max - wounds.current, blesses(banc)]).toEqual([0, ['proche', 'bout']]);
  });

  it('une visée au-delà de la longueur est refusée, la pose reste ouverte', () => {
    const banc = ouvrir(VOUS);
    banc.getState().cliquerLaCaseDuCombat({ x: 8, y: 5 });
    expect([incantationEnCours(banc.getState())?.zone?.placing, blesses(banc)]).toEqual([true, []]);
  });
});
