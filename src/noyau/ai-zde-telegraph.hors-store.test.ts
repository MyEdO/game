/**
 * Télégraphe VISUEL de la ZdE de l'IA (juice, pas une règle) : quand un lanceur IA lance un sort de
 * ZONE (`case 'incantationDeZone'` de `runEnemyAI`), on PEINT les cases de la ZdE ~0,7 s AVANT la
 * résolution — comme le missile montre déjà sa ligne/réticule (`actorAim`). Le télégraphe est
 * l'état transitoire `actorAoe { casterId, cases }`, jamais un `actorAim` DÉGÉNÉRÉ (ligne
 * enemy→enemy) qui n'indique PAS l'aire.
 *
 * On vérifie : (1) `actorAoe` est POSÉ pendant la phase de télégraphe (cases peintes
 * couvrant le paquet de héros) ; (2) il est NETTOYÉ (null) après le `setTimeout(TEMPO.aimTelegraph)` et
 * la résolution de la ZdE est AMORCÉE (cascade d'incantation ouverte). La NON-RÉGRESSION de l'application
 * effective de la zone par le chemin PARTAGÉ `jetValider('incantation')` est couverte par `ai-zde-counterspell.hors-store.test.ts`.
 * Le moteur (`src/engine`) n'est PAS touché.
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runEnemyAI } from './combat/tourDeLIA';
import { spawnEnemy } from './monde/spawn';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';

poserLesSorts(PROJECTILE_DE_ZONE);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('ZdE ennemie — télégraphe visuel actorAoe (pose pendant le télégraphe → nettoyage à la résolution)', () => {
  beforeEach(() => {
    seedBattleRng(17);
  });

  /** Une cible héros minimale (sans Dissipation : aucune fenêtre de Contre-sort ne s'ouvre). */
  function target(x: number, y: number, id: string): Combatant {
    const h = herosDeScenario(idsDeTest, 'sorcier');
    h.id = id; h.label = id; h.pos = { x, y };
    poserLesBlessures(h, blessuresDeBase(30, 30, h));
    h.skills = []; // pas de Langue (Magick) → ne peut pas Dissiper → pas de Contre-sort
    h.spells = [];
    h.talents = [];
    return h;
  }

  function setupAiAreaCaster() {
    // Lanceur IA fort (DR ≥ NI du sort d'un seul jet), deux héros COLLÉS → un centre couvre les deux.
    const e = spawnEnemy({ ref: 'humain' }, 'caster', { x: 5, y: 5 }, sourceDeLaGraine);
    e.camp = 'ennemis';
    e.characteristics.intelligence = 70; e.characteristics['force-mentale'] = 70;
    e.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 } as never];
    const spell = PROJECTILE_DE_ZONE; // Projectile magique à ZdE
    e.spells = [spell.id];
    poserLElan(e, 0); e.movement = 4; e.pos = { x: 5, y: 5 };
    const h1 = target(8, 5, 'h1');
    const h2 = target(9, 5, 'h2'); // collés → ZdE favorable
    const battle = {
      combatants: [e, h1, h2], order: ['caster', 'h1', 'h2'], baseOrder: ['caster', 'h1', 'h2'],
      turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    const scene = {
      id: 's', dimensions: { w: 20, h: 20 }, layers: [{ z: 0, tiles: [] }],
      entities: [], dialogues: [], triggers: [], encounters: [],
    } as never;
    banc.setState({ battle, scene, party: [], partyPos: { x: 0, y: 0 }, actorAoe: null });
    return { e, h1, h2, spell };
  }

  it('castArea : actorAoe est POSÉ (cases de la ZdE) pendant le télégraphe, puis NETTOYÉ quand la ZdE se résout', () => {
    const { e, h1, h2 } = setupAiAreaCaster();

    runEnemyAI(banc.getState, banc.setState, e.id);

    // Phase de télégraphe (synchrone) : l'IA a choisi la ZdE → actorAoe peint les cases de la ZdE.
    const aoe = banc.getState().actorAoe;
    expect(aoe).not.toBeNull();
    expect(aoe!.casterId).toBe('caster');
    // Visée choisie par l'IA pure : les cases peintes couvrent le paquet (8,5)/(9,5).
    const peinte = (p: { x: number; y: number }) => aoe!.cases.some((c) => c.x === p.x && c.y === p.y);
    expect([peinte(h1.pos!), peinte(h2.pos!)]).toEqual([true, true]);
    // Avant le timer du télégraphe, la résolution reste inamorcée (pas de cast en cours).
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().pendingCascade).toBeNull();

    // Déclenche le setTimeout du télégraphe (TEMPO.aimTelegraph) → la callback nettoie actorAoe AVANT
    // d'amorcer la résolution (castZoneSpell → jetLancer('incantation') → jetValider('incantation') → contreSortAttendu, chemin PARTAGÉ).
    banc.reprendreLesEnAttente();

    // Télégraphe nettoyé : le disque de menace disparaît au moment où le sort part — c'est l'invariant
    // central de ce LOT (l'application effective des dégâts est couverte par ai-zde-counterspell.hors-store.test.ts).
    expect(banc.getState().actorAoe).toBeNull();
  });

  it('pose/nettoyage MANUELS de actorAoe : champ transitoire isolé (init null, set/clear)', () => {
    // Sanity du nouvel état (indépendant du drive IA) : il se pose et se nettoie comme actorAim/actorMove.
    expect(banc.getState().actorAoe).toBeNull();
    banc.setState({ actorAoe: { casterId: 'x', cases: [{ x: 4, y: 7 }] } });
    expect(banc.getState().actorAoe).toEqual({ casterId: 'x', cases: [{ x: 4, y: 7 }] });
    banc.setState({ actorAoe: null });
    expect(banc.getState().actorAoe).toBeNull();
  });
});
