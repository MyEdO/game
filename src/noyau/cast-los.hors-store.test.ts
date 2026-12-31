/**
 * Ciblage homogène — Ligne de Vue des SORTS (LDB 46 l.124 : « sauf indication contraire, vous
 * devez toujours être capable de voir – par exemple, avoir en Ligne de vue – votre cible ») :
 *  • castSpell refuse AVANT la modale (aucune étape d’incantation) — Projectile comme buff sur allié ;
 *  • ZdE : LdV vers la case CENTRE de la zone (clic-case) ;
 *  • Surincantation : candidats filtrés par LdV quand `sight` est fourni ;
 *  • castOutOfSightTargetIds : grisage hors-LdV du mode incantation ;
 *  • ciblesHorsDeVue : le grisage que lit le survol, tir ou sort selon le mode armé.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { castSpell, castTargetBlock } from './combat/incantation';
import { overcastTargetCandidates, spellSightOf } from './combat/ciblesDeSurincantation';
import { castOutOfSightTargetIds } from './combat/deplacement';
import { ciblesHorsDeVue } from './targetingModes';
import { herosDeScenario, tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { spawnEnemy } from './monde/spawn';
import { bibliothequeDe, collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesSorts } from '../data/schemas/defs/magie/spells';
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant } from '../engine/types';
import { sourceDeLaGraine } from './rollSeam';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function wiz() {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  const sk = w.skills.find((s) => s.id === 'langue');
  if (sk) sk.advances = Math.max(sk.advances, 10);
  w.spells = ['explosion', 'carreau', ...(w.spells ?? [])];
  return w;
}

/** Arène 20×8, MUR vertical en x=10 percé d'une brèche en y=0 (la ligne y=0 reste dégagée). */
function wallScene() {
  const w = 20, h = 8;
  const tiles: string[] = new Array(w * h).fill('herbe');
  for (let y = 1; y < h; y++) tiles[y * w + 10] = 'mur';
  return { id: 's', dimensions: { w, h }, layers: [{ z: 0, tiles }], entities: [], dialogues: [], triggers: [], encounters: [] } as never;
}

/** Lanceuse en (2,0) ; e-vu en (16,0) — brèche — ; e-cache en (16,4) — derrière le mur. */
function setup() {
  const w = wiz();
  w.pos = { x: 2, y: 0 };
  w.characteristics['force-mentale'] = 40; // Carreau (FM mètres) → 20 cases : tout le plateau est À PORTÉE
  const cat = banc.getState().catalogue;
  const seen = spawnEnemy({ ref: 'humain' }, 'e-vu', { x: 16, y: 0 }, sourceDeLaGraine, undefined, cat);
  const hidden = spawnEnemy({ ref: 'humain' }, 'e-cache', { x: 16, y: 4 }, sourceDeLaGraine, undefined, cat);
  const battle = {
    combatants: [w, seen, hidden], order: [w.id, 'e-vu', 'e-cache'], baseOrder: [w.id, 'e-vu', 'e-cache'],
    turn: 0, round: 1, action: 'incantation', selectedSpellId: 'carreau', reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as never;
  banc.setState({ battle, scene: wallScene(), party: [] });
  return { w, seen, hidden };
}

beforeEach(() => {
  banc.getState().ensemencerLeTirage(23);
});

describe('castSpell — Ligne de Vue (LDB 46 l.124)', () => {
  it('cible derrière un mur → refus dit à l’écran (ni au feed ni au journal), pas de modale', () => {
    const { w, hidden } = setup();
    castSpell(banc.getState, banc.setState, w, hidden, 'carreau', null);
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'sansLigneDeVue', sort: { id: 'carreau' } });
    expect(castTargetBlock(banc.getState, w, entreeDe('spells', 'carreau', banc.getState().catalogue)!, hidden))
      .toEqual({ reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: 'carreau' } } });
  });

  it('ligne dégagée (brèche) → la modale s’ouvre', () => {
    const { w, seen } = setup();
    castSpell(banc.getState, banc.setState, w, seen, 'carreau', null);
    expect(incantationEnCours(banc.getState())?.targetId).toBe('e-vu');
  });

  it('ouvre la fenêtre pour un sort propre au catalogue de la partie', () => {
    const base = catalogueDuBanc();
    const id = 'carreau-du-temoin-prive';
    const carreau = entreeDe('spells', 'carreau', base)!;
    const prive = catalogueDeTest({
      ...bibliothequeDe(base),
      [fichierDesSorts]: [...collectionDuCatalogue('spells', base), { ...carreau, id, label: 'Carreau du témoin' }],
    });
    const lireLeSortJoue = (catalogue: Catalogue) => {
      banc.abandonner();
      banc.setState({ pendingCascade: null });
      const { w, seen } = setup();
      w.spells = [...(w.spells ?? []), id];
      castSpell(() => ({ ...banc.getState(), catalogue }), banc.setState, w, seen, id, null);
      return incantationEnCours(banc.getState())?.spellId ?? null;
    };

    expect(entreeDe('spells', id, catalogueDu({}))).toBeUndefined();
    expect([lireLeSortJoue(prive), lireLeSortJoue(base), lireLeSortJoue(prive)]).toEqual([id, null, id]);
    expect(entreeDe('spells', id, catalogueDu({}))).toBeUndefined();
  });

  it('cibler un ALLIÉ derrière un mur → refusé aussi (le gate ignore l’équipe — buffs compris)', () => {
    const { w } = setup();
    const ally = tousLesHerosDeScenario(idsDeTest).find((h) => h.id !== w.id)!;
    ally.pos = { x: 16, y: 4 }; // derrière le mur
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, ally] } });
    castSpell(banc.getState, banc.setState, w, ally, 'carreau', null);
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'sansLigneDeVue', sort: { id: 'carreau' } });
  });

  it('sur SOI-MÊME : jamais bloqué par la LdV', () => {
    const { w } = setup();
    castSpell(banc.getState, banc.setState, w, w, 'carreau', null);
    expect(incantationEnCours(banc.getState())?.targetId).toBe(w.id);
  });
});

describe('castSpell — Portée (LDB 47) : refus VISIBLE en combat (B4)', () => {
  it('cible hors de portée → refus dit à l’écran, pas de modale', () => {
    const { w, seen } = setup();
    w.characteristics['force-mentale'] = 2; // Carreau = FM/2 → 1 case ; e-vu est à 14 cases (LdV dégagée en y=0)
    castSpell(banc.getState, banc.setState, w, seen, 'carreau', null);
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'sortHorsDePortee', sort: { id: 'carreau' }, portee: 1 });
  });
});

describe('ZdE « jet puis pose » — LdV vers la case centre À LA POSE', () => {
  it('centre derrière le mur → refus (pose toujours en cours), brèche → zone posée', () => {
    const { w } = setup();
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, selectedSpellId: 'explosion' } });
    banc.getState().cliquerLaCase({ x: 3, y: 0 }); // tout clic ouvre la modale (centre null)
    const pc = incantationEnCours(banc.getState())!;
    expect(pc.zone).toMatchObject({ center: null });
    reglerLIncantation(banc.setState, { result: { cast: true, roll: 11, target: 70, sl: 4, isCritical: false, isFumble: false } as never });
    banc.getState().jetRegler('cascade', 'carte', 'zone', idDeLIncantation(banc.getState()));
    banc.getState().cliquerLaCase({ x: 16, y: 4 }); // centre masqué par le mur
    expect(banc.getState().refus?.raison).toEqual({ motif: 'sansLigneDeVue', sort: { id: 'explosion' } });
    expect(incantationEnCours(banc.getState())?.zone?.placing).toBe(true); // la pose continue
    banc.getState().cliquerLaCase({ x: 16, y: 0 }); // brèche : e-vu dans le rayon → appliqué
    expect(incantationEnCours(banc.getState())).toBeNull();
    void w;
  });
});

describe('Surincantation « +Cible » — candidats filtrés par LdV (sight fourni)', () => {
  it('candidat derrière un mur exclu AVEC sight, inclus SANS (compat hors combat)', () => {
    const { w, seen, hidden } = setup();
    const pool: Combatant[] = [w, seen, hidden];
    const spell = entreeDe('spells', 'carreau', banc.getState().catalogue)!;
    const sansSight = overcastTargetCandidates(banc.getState().scene, pool, w, 'e-vu', spell, 0, undefined, banc.getState().catalogue).map((c) => c.id);
    expect(sansSight).toContain('e-cache');
    const avecSight = overcastTargetCandidates(banc.getState().scene, pool, w, 'e-vu', spell, 0, spellSightOf(banc.getState), banc.getState().catalogue).map((c) => c.id);
    expect(avecSight).not.toContain('e-cache');
  });
});

describe('castOutOfSightTargetIds — grisage du mode incantation', () => {
  it('ennemi derrière le mur grisé, ennemi en ligne dégagée non', () => {
    setup();
    const ids = castOutOfSightTargetIds(banc.getState);
    expect(ids.has('e-cache')).toBe(true);
    expect(ids.has('e-vu')).toBe(false);
  });
});

describe('ciblesHorsDeVue — le grisage que lit le survol', () => {
  const ARC = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] } as never;
  /** Le combat de `setup`, en mode combat, avec `battle` et les armes de la lanceuse surchargées. */
  function poser(battle: Record<string, unknown>, armes?: 'arc') {
    const { w } = setup();
    const avant = banc.getState().battle!;
    const combatants = armes === 'arc' ? avant.combatants.map((c) => (c.id === w.id ? { ...c, weapons: [ARC] } : c)) : avant.combatants;
    banc.setState({ mode: 'battle', battle: { ...avant, combatants, ...battle } as never });
  }
  const ids = () => [...ciblesHorsDeVue(banc.getState)].sort();

  it('garde de tête : hors mode combat, ou combat fini → vide', () => {
    poser({});
    banc.setState({ mode: 'exploration' });
    expect(ids()).toEqual([]);
    poser({ over: { groupe: 'victoire' } });
    expect(ids()).toEqual([]);
  });

  it('Incantation armée avec un sort → grisage du SORT, sans arme à distance', () => {
    poser({ action: 'incantation', selectedSpellId: 'carreau' });
    expect(ids()).toEqual(['e-cache']);
  });

  it('Incantation armée sans sort → verrou → vide', () => {
    poser({ action: 'incantation', selectedSpellId: null }, 'arc');
    expect(ids()).toEqual([]);
  });

  it('verrou : Action engagée → vide', () => {
    poser({ action: null, selectedSpellId: null, acted: true }, 'arc');
    expect(ids()).toEqual([]);
  });

  it('défaut : grisage du TIR de l’arme portée', () => {
    poser({ action: null, selectedSpellId: null }, 'arc');
    expect(ids()).toEqual(['e-cache']);
  });
});
