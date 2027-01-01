/**
 * Le clic d'EXPLORATION joué (`cliquerLaCase`, `interactionsDExploration.ts`) : contrat déclaré d'
 * `IntentionDExploration`. `rejoindre` pose le pending puis marche ; `refus` refuse le geste (`refuserGeste`), hors du
 * journal ; `annuler` (la case du
 * groupe) abandonne le pending ; toute variante hors `rejoindre` pose d'abord `poserLInteraction(null)`.
 * Scènes FABRIQUÉES.
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { type SceneEntity } from './monde/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cleActionJouee } from './monde/usable';
import { ficheDEntite } from './monde/sceneNpc';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { nomDe } from '../engine/nom';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const coffre: SceneEntity = {
  id: 'coffre', kind: 'prop', pos: { x: 9, y: 6 }, label: 'Coffre bardé de fer',
  usable: { actions: [{ id: 'fouiller', flow: { kind: 'sequence', etapes: [] }, unique: true }] },
} as SceneEntity;
const figurant: SceneEntity = { id: 'fig', kind: 'personnage', pos: { x: 5, y: 5 }, label: 'Badaud', creature: { id: 'humain' } } as SceneEntity;

function poser(entities: SceneEntity[], partyPos = { x: 5, y: 6 }) {
  const sc = emptyScene('scene-clic', 12, 12);
  sc.entities = entities;
  const heros = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', movement: 4 });
  banc.setState({ scene: sc, mode: 'exploration', partyPos, party: [heros], dialogue: null, flags: {}, pendingInteract: null } as never);
}

describe('cliquerLaCase — intentions d’exploration jouées', () => {
  it('rejoindre : une entité utilisable hors de portée arme son offre unique ; le groupe marche, et l’offre se joue à l’arrivée', () => {
    poser([coffre]);
    let arme: unknown = null;
    const off = banc.subscribe((e, prev) => { if (e.pendingInteract && !prev.pendingInteract) arme = e.pendingInteract; });
    try {
      banc.getState().cliquerLaCase(coffre.pos, coffre.id);
    } finally {
      off();
    }
    expect(arme).toMatchObject({ id: 'coffre', actionId: 'fouiller' });
    expect(banc.getState().partyPos).toMatchObject((arme as { at: object }).at);
    expect(banc.getState().pendingInteract).toBeNull();
    expect(banc.getState().flags[cleActionJouee('coffre', 'fouiller')]).toBe(true);
  });

  it('rejoindre : un déclencheur qui ouvre un dialogue à l’arrivée fait tomber l’offre, sans refus', () => {
    poser([coffre]);
    banc.getState().cliquerLaCase(coffre.pos, coffre.id);
    const { x, y } = banc.getState().partyPos;
    poser([coffre]);
    const scene = structuredClone(banc.getState().scene!);
    scene.dialogues = [{ id: 'accueil', start: { id: 'n' }, nodes: [{ id: 'n', desc: '« Bonsoir ! »', choix: [] }] }];
    scene.triggers = [{ id: 'seuil', rect: { x, y, w: 1, h: 1 }, once: true, flow: { kind: 'effet', effet: { type: 'startDialogue', dialogue: { id: 'accueil' } } } }];
    banc.setState({ scene, refus: null });
    banc.getState().cliquerLaCase(coffre.pos, coffre.id);
    expect(banc.getState().partyPos).toMatchObject({ x, y });
    expect(banc.getState().dialogue).not.toBeNull();
    expect(banc.getState().refus).toBeNull();
    expect(banc.getState().pendingInteract).toBeNull();
    expect(banc.getState().flags[cleActionJouee('coffre', 'fouiller')]).toBeUndefined();
  });

  it('refus : un figurant à portée ne parle pas, le refus le dit hors du journal, le pending tombe', () => {
    poser([figurant]);
    banc.setState({ pendingInteract: { id: 'autre', at: { x: 0, y: 0 } } } as never);
    const avant = banc.getState().journal;
    banc.getState().cliquerLaCase(figurant.pos, figurant.id);
    const who = nomDe(ficheDEntite(figurant, presetDuNarratif(banc.getState().campaignNarratif), sourceDeLaGraine));
    expect(banc.getState().refus?.raison).toEqual({ motif: 'figurantMuet', qui: who });
    expect(banc.getState().journal).toEqual(avant);
    expect(banc.getState().pendingInteract).toBeNull();
  });

  it('annuler : la case du groupe abandonne le pending, sans pas ni ligne au journal', () => {
    poser([]);
    banc.setState({ pendingInteract: { id: 'autre', at: { x: 0, y: 0 } } } as never);
    const journal = banc.getState().journal;
    banc.getState().cliquerLaCase({ x: 5, y: 6 });
    expect(banc.getState().pendingInteract).toBeNull();
    expect(banc.getState().partyPos).toMatchObject({ x: 5, y: 6 });
    expect(banc.getState().journal).toBe(journal);
  });
});
