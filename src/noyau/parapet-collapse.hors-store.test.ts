import { poserLesBlessures } from '../engine/characteristics';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { collapseStructure } from './combat/critiqueDeStructure';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { hasCondition } from '../engine/conditions';
import { faitsDe } from '../engine/faits';
import { isWalkable, tileCollapsed, structureIsDown, type Scene } from './monde/scene';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { testScene } from '../scenes/scene.testkit';
import { draineCascade } from './cascade.testkit';
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import { METRES_PER_LEVEL } from './monde/relief';

/** `c` rate son Athlétisme, et sa Structure sans Blessures restantes ne lui fait aucun Dégât. AA 77 l.35 */
const ilTombera = (c: Combatant, S: Combatant): void => {
  Object.assign(c, { skills: [], characteristics: { ...c.characteristics, agilite: 1 } });
  poserLesBlessures(S, { ...S.wounds, current: 0 });
};

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Effondrement de PASSERELLE (Lot B) : abattre une STRUCTURE de sol (herse) fait s'effondrer la passerelle
 * (tuiles z=1) qui la surplombe — ses occupants CHUTENT au sol (dégâts de chute LDB 15) et les tuiles
 * deviennent infranchissables. Déterministe (RNG seedé). On pose une herse sur l'arête E de (2,2) + un
 * 1ᵉʳ étage marchable AU-DESSUS, puis on `collapseStructure`.
 */
const EDGE = { x: 2, y: 2, side: 'E' as const };

function sceneWithParapet(): Scene {
  const s = structuredClone(testScene());
  s.walls = [{ x: EDGE.x, y: EDGE.y, side: EDGE.side, structure: 'porte-de-ville' }];
  // Chemin de ronde au 1ᵉʳ étage : grille marchable surplombant le sol et la herse.
  const n = s.dimensions.w * s.dimensions.h;
  s.layers = [...s.layers, { z: 1, tiles: new Array(n).fill('herbe') as Terrain[], height: new Array(n).fill(METRES_PER_LEVEL) as number[] }];
  return s;
}

/** Tablier à 2 m (couche 1) sous une passerelle à 4 m (couche 2) ; la herse tient l'arête à la couche 1. */
function sceneAvecTablier(): Scene {
  const s = structuredClone(testScene());
  const n = s.dimensions.w * s.dimensions.h;
  s.walls = [{ x: EDGE.x, y: EDGE.y, side: EDGE.side, z: 1, structure: 'porte-de-ville' }];
  s.layers = [...s.layers,
    { z: 1, tiles: new Array(n).fill('herbe') as Terrain[], height: new Array(n).fill(2) as number[] },
    { z: 2, tiles: new Array(n).fill('herbe') as Terrain[], height: new Array(n).fill(4) as number[] }];
  return s;
}

/** La passerelle au-dessus d'un gouffre : la case (2,2) n'a rien de marchable au rez. */
function sceneSurGouffre(): Scene {
  const s = sceneWithParapet();
  s.layers[0].tiles[EDGE.y * s.dimensions.w + EDGE.x] = 'vide';
  return s;
}

/** Lance un combat sur la scène à herse + passerelle, RNG seedé ; renvoie la structure enrôlée et les ennemis. */
function start(scene: Scene = sceneWithParapet()) {
  banc.getState().ensemencerLeTirage(1);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const S = b.combatants.find((c) => c.bodyShape === 'structure')!;
  const foes = b.combatants.filter((c) => c.camp !== 'groupe' && c.bodyShape !== 'structure');
  return { S, foes };
}

describe('Effondrement de passerelle quand la structure portante est abattue', () => {
  it("le défenseur SUR la passerelle au-dessus de la herse chute au sol ; sa tuile z=1 devient infranchissable", () => {
    const { S, foes } = start();
    const onPara = foes[0];   // sur la passerelle, au-dessus de la herse
    const elsewhere = foes[1]; // sur la passerelle, AILLEURS (pas au-dessus)
    onPara.pos = { x: EDGE.x, y: EDGE.y, z: 1 };  // (2,2) z=1 = directement au-dessus de l'arête E
    onPara.characteristics = { ...onPara.characteristics, endurance: 30 }; // BE 3 → chute de 4 m garantit l'À Terre
    elsewhere.pos = { x: 10, y: 5, z: 1 };
    ilTombera(onPara, S);
    // Re-fige le battle (objets combattants mutés) et le RNG (d10 de chute déterministe).
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants] } });
    const beforeWounds = onPara.wounds.current;
    seedBattleRng(123);

    collapseStructure(banc.getState, banc.setState, S);
    // Le 1d10 des Dégâts de chute de chaque occupant tombe à la PORTE (#1508) : une étape à dé nu
    // appendue par tombant, que le pilote de fenêtre joue ici.
    draineCascade(banc.getState);

    const after = banc.getState();
    // Brèche : structure abattue + retirée du combat.
    expect(structureIsDown(after.scene!, { x: EDGE.x, y: EDGE.y, side: EDGE.side, structure: 'porte-de-ville' })).toBe(true);
    expect(after.battle!.combatants.some((c) => c.id === S.id)).toBe(false);

    // Le défenseur au-dessus a CHUTÉ : au sol (z absent), Blessures subies, À Terre.
    const fell = after.battle!.combatants.find((c) => c.id === onPara.id)!;
    expect(fell.pos).toEqual({ x: EDGE.x, y: EDGE.y }); // z=0 (omis)
    expect(fell.pos?.z ?? 0).toBe(0);
    expect(fell.wounds.current).toBeLessThan(beforeWounds);
    expect(hasCondition(fell, 'a-terre')).toBe(true);

    // Sa tuile de passerelle est effondrée → plus marchable.
    expect(tileCollapsed(after.scene!, EDGE.x, EDGE.y, 1)).toBe(true);
    expect(isWalkable(after.scene!, EDGE.x, EDGE.y, 1)).toBe(false);

    // Le défenseur AILLEURS n'a pas bougé (toujours z=1) et sa tuile reste marchable.
    const up = after.battle!.combatants.find((c) => c.id === elsewhere.id)!;
    expect(up.pos).toEqual({ x: 10, y: 5, z: 1 });
    expect(tileCollapsed(after.scene!, 10, 5, 1)).toBe(false);
    expect(isWalkable(after.scene!, 10, 5, 1)).toBe(true);
  });

  it.each([['se pose sans Dégâts', [], false], ['tombe, Empêtré', [{ id: 'empetre', value: 1 }], true]] as const)('qui vole %s quand sa passerelle cède (LDB 85 l.433-435)', (_nom, etats, tombe) => {
    const { S, foes } = start();
    foes[0].pos = { x: EDGE.x, y: EDGE.y, z: 1 };
    Object.assign(foes[0], { traits: [{ id: 'vol', value: 80 }], conditions: structuredClone(etats) });
    ilTombera(foes[0], S);
    const avant = foes[0].wounds.current;
    seedBattleRng(123);
    collapseStructure(banc.getState, banc.setState, S);
    draineCascade(banc.getState);
    const apres = banc.getState().battle!.combatants.find((c) => c.id === foes[0].id)!;
    expect([apres.pos, apres.wounds.current < avant]).toEqual([{ x: EDGE.x, y: EDGE.y }, tombe]);
    expect(banc.getState().battle!.log.filter((l) => l.entree.sorte === 'chuteDeLaPasserelle').map((l) => [l.kind, l.entree]))
      .toEqual([['detail', expect.objectContaining({ sansSurface: false, enVol: !tombe })]]);
  });

  it("le sol (z=0) reste marchable inchangé après l'effondrement de la passerelle", () => {
    const { S, foes } = start();
    foes[0].pos = { x: EDGE.x, y: EDGE.y, z: 1 };
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants] } });
    seedBattleRng(123);
    collapseStructure(banc.getState, banc.setState, S);
    const after = banc.getState();
    expect(isWalkable(after.scene!, EDGE.x, EDGE.y, 0)).toBe(true); // case d'ancrage au SOL : libre
    expect(tileCollapsed(after.scene!, EDGE.x, EDGE.y, 0)).toBe(false);
  });

  it('atterrit sur le tablier inférieur de la scène APRÈS l’effondrement (la scène d’avant rendrait 0 m sur la passerelle)', () => {
    const { S, foes } = start(sceneAvecTablier());
    foes[0].pos = { x: EDGE.x, y: EDGE.y, z: 2 };
    ilTombera(foes[0], S);
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants] } });
    seedBattleRng(123);
    collapseStructure(banc.getState, banc.setState, S);
    draineCascade(banc.getState);
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === foes[0].id)!.pos).toMatchObject({ x: EDGE.x, y: EDGE.y, z: 1 });
    expect(faitsDe(b.log.map((l) => l.entree)).filter((f) => f.genre === 'chute'), 'LDB 15 l.80').toEqual([{ genre: 'chute', cible: foes[0].id, camp: 'ennemis', valeur: 2 }]);
  });

  it('aucune surface sous la passerelle : cas NOMMÉ au journal, le corps gît à la couche de base', () => {
    const { S, foes } = start(sceneSurGouffre());
    foes[0].pos = { x: EDGE.x, y: EDGE.y, z: 1 };
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants] } });
    seedBattleRng(123);
    collapseStructure(banc.getState, banc.setState, S);
    draineCascade(banc.getState);
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === foes[0].id)!.pos?.z ?? 0).toBe(0);
    expect(b.log.map((e) => e.entree)).toContainEqual({ sorte: 'chuteDeLaPasserelle', nom: expect.anything(), sansSurface: true, enVol: false });
  });

  it('la chute dit le nom que le groupe connaît du tombant quand la passerelle cède, gelé dans l’entrée (#4574)', () => {
    const { S, foes } = start();
    const tombant = foes[0];
    tombant.pos = { x: EDGE.x, y: EDGE.y, z: 1 };
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants] } });
    const vu = nomDe(tombant);
    expect(vu, 'sur la passerelle, le groupe ne le connaît pas sous son label').not.toBe(tombant.label);
    seedBattleRng(123);
    collapseStructure(banc.getState, banc.setState, S);
    draineCascade(banc.getState);
    const b = banc.getState().battle!;
    expect(nomDe(b.combatants.find((c) => c.id === tombant.id)!), 'au sol, le groupe le connaît autrement').not.toBe(vu);
    expect(b.log.filter((e) => e.entree.sorte === 'chuteDeLaPasserelle').map((e) => [e.kind, e.targetId ?? e.actorId, e.entree]))
      .toEqual([['detail', tombant.id, { sorte: 'chuteDeLaPasserelle', nom: vu, sansSurface: false, enVol: false }]]);
  });

  it('l’Effondrement dit le nom que le groupe connaît de la Structure, hors de vue comprise, gelé dans l’entrée (#4574)', () => {
    const loin = structuredClone(testScene());
    loin.walls = [{ x: 18, y: 18, side: 'E', structure: 'porte-de-ville' }];
    const { S } = start(loin);
    const vu = nomDe(S);
    expect(vu, 'hors de vue, le groupe ne la connaît pas sous son label').not.toBe(S.label);
    collapseStructure(banc.getState, banc.setState, S);
    const b = banc.getState().battle!;
    expect(b.log.filter((e) => e.entree.sorte === 'effondrementDeStructure').map((e) => [e.kind, e.targetId ?? e.actorId, e.entree]))
      .toEqual([['mort', S.id, { sorte: 'effondrementDeStructure', structure: vu }]]);
  });
});
