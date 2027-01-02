import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { hoverTargeting } from './targeting';
import { nomDe } from '../engine/nom';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { Scene } from './monde/scene';
import { testScene } from '../scenes/scene.testkit';
import type { Weapon } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * AFFORDANCE de ciblage joueur — une STRUCTURE de siège (mur Impénétrable, ADE II 29) n'est PAS une
 * cible d'attaque pour une arme SANS l'Atout Siège (même gate que l'IA) : le survol la refuse, et le clic
 * dit qu'aucune arme du porteur ne l'entame (#3007). Une arme à Atout Siège, elle, la rend ciblable.
 *
 * On dépose un `WallSeg.structure` (Mur en pierre = Impénétrable) sur la scène de fixture puis `lancerLeCombat` —
 * la structure devient un Combattant inerte ; le mode neutre (action null) = mode d'attaque.
 */
const EDGE = { x: 2, y: 2, side: 'E' as const };
function sceneWithStructure(structId: string): Scene {
  const s = structuredClone(testScene());
  s.walls = [{ x: EDGE.x, y: EDGE.y, side: EDGE.side, structure: structId }];
  return s;
}

function start(structId: string, seed = 1) {
  banc.getState().ensemencerLeTirage(seed);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(sceneWithStructure(structId));
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const S = b.combatants.find((c) => c.bodyShape === 'structure')!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  // Mode neutre garanti + héros actif : l'affordance d'attaque ne vit qu'en mode neutre (action null).
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), action: null, acted: false } });
  return { S, H };
}

describe('Affordance — structures réservées aux armes de siège', () => {
  it('arme de mêlée ordinaire sur un Mur Impénétrable : le survol refuse, le clic dit que nulle arme ne l’entame, sans ouvrir d’attaque (ADE II 29 l.191)', () => {
    const { S, H } = start('mur-en-pierre');
    const sword = itemFromTrappingById('arme-simple', idsDeTest)!; sword.equipped = true;
    poserLInventaire(H, [sword]); H.loadouts = undefined; H.activeLoadoutId = undefined; recomputeLoadout(H);
    H.pos = { x: 1, y: 2 }; // adjacent à la face (2,2) de l'arête E
    expect(H.weapons.length).toBeGreaterThan(0); // sanity : une option d'arme existe
    expect(hoverTargeting(banc.getState, H, S)).toEqual({ kind: 'invalid', reason: 'structureInentamable' });
    expect(cliquerSurLeCombattant(banc.getState, S.id, { confirm: true }), 'le clic est joué').toBe(true);
    expect([banc.getState().refus?.raison, banc.getState().pendingCascade]).toEqual([{ motif: 'structureInentamable', qui: nomDe(H), cible: nomDe(S) }, null]);
  });

  it('arme à Atout Siège sur le même Mur → ciblable (PAS none)', () => {
    const { S, H } = start('mur-en-pierre');
    // Bélier de siège synthétique (mêlée + Atout Siège) directement posé sur les armes résolues.
    const ram: Weapon = { label: 'Bélier', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [{ id: 'siege' }] } as Weapon;
    H.weapons = [ram];
    H.pos = { x: 1, y: 2 }; // au contact de la face exposée
    expect(hoverTargeting(banc.getState, H, S)).not.toMatchObject({ reason: 'structureInentamable' });
    expect(hoverTargeting(banc.getState, H, S).kind).not.toBe('none');
  });
});
