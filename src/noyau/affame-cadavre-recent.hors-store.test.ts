/**
 * #5576 — « ou qu'elle tombe sur un cadavre récent » (LDB 85 l.17) : le combattant qui finit son tour au contact d'un
 * cadavre récent qu'il n'a ni déjà rencontré ni mis lui-même hors de combat reçoit `onCorpseFound`, une fois par tour
 * (`fireTurnEndTriggers`) ; récent = mort dans la rencontre, règle maison `combat-cadavre-recent`. Le trait est une
 * fixture qui joue le Test de Force Mentale Accessible, échec → `loseTurn`, et dont le geste nomme un rendu de fixture.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entiteDeLaLigne } from './combatLog';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { seedBattleRng } from './battleRng';
import { effetsDeLAppel } from './effetsDeLAppel';
import { marquesDuCombattant } from './marquesDesEtats';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Combatant, ConditionInstance } from '../engine/types';

const AFFAME = 'affame-de-la-fixture-5576';
const FESTIN = 'festin-de-la-fixture-5576';
type TraitDeTest = NonNullable<LivreDeTest['traits.json']>[number];
type EffetDuTrait = NonNullable<TraitDeTest['effects']>[number];
const festin = (trigger: EffetDuTrait['trigger']): EffetDuTrait => ({
  trigger, on: 'soi', flow: {
    kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'accessible' },
    reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } },
  },
});

function catalogueAffame(regles: LivreDeTest['regles'] = {}) {
  const base = livreDe(catalogueDuBanc(SANS_DEROUTE));
  return catalogueDeTest({
    ...base,
    regles: { ...base.regles, ...regles },
    'rendus.json': [...(base['rendus.json'] ?? []), { id: FESTIN, type: 'rendus', label: 'Festin de la fixture', couleur: '#7a1f1f', impactVisuel: 'machoires' }],
    'traits.json': [...(base['traits.json'] ?? []), {
      id: AFFAME, type: 'traits', label: 'Affamé de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 338 },
      effects: [festin('onKill'), festin('onCorpseFound')], rendu: { id: FESTIN } as never,
    }],
  });
}

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueAffame() });
  seedBattleRng(5576);
  deDeCombat(100);
});

const combattant = (over: Partial<Combatant> & { id: string }): Combatant => combattantDeTest({
  kind: 'heros', label: over.id, conditions: [], skills: [], wounds: blessuresDeBase(12), psychState: [], engagedWith: [], ...over,
});
const cadavre = (id: string, x: number): Combatant => combattant({ id, pos: { x, y: 5 }, dead: true, mortNotifiee: true, slainNotified: true });
const vivant = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;

/** Le combat posé : l'Affamé `e` joue, `h` debout loin de lui, et `autres` posés. */
function poser(autres: Combatant[], affame: Partial<Combatant> = {}): void {
  const combatants = [
    combattant({ id: 'e', kind: 'ennemi', pos: { x: 5, y: 5 }, traits: [{ id: AFFAME }], ...affame }),
    combattant({ id: 'h', pos: { x: 11, y: 11 } }),
    ...autres,
  ];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: [], pendingCascade: null, pendingLogQueue: [], pendingStateRecovery: null,
    scene: { id: 's', label: '', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never,
    battle: {
      combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
}

/** L'Affamé finit son tour ; rend les lignes du journal qui nomment son trait. */
function finirLeTour(): number {
  const avant = g().battle!.log.length;
  ouvrirLeTourSuivant(banc, 'e', 'h');
  return g().battle!.log.slice(avant).filter((l) => entiteDeLaLigne(l)?.id === AFFAME).length;
}
/** Le festin raté : l'Affamé perd sa prochaine Action et son prochain Mouvement, au nom de son trait. */
const aFestoye = () => {
  const e = vivant('e');
  return { action: e.loseNextAction, mouvement: e.loseNextMovement };
};
const FESTOIE = { action: { kind: 'trait', id: AFFAME, cause: 'perdue' }, mouvement: { kind: 'trait', id: AFFAME } };
const RIEN = { action: undefined, mouvement: undefined };
const repu = () => { const e = vivant('e'); delete e.loseNextAction; delete e.loseNextMovement; };

describe('#5576 — Affamé tombe sur un cadavre récent (LDB 85 l.17)', () => {
  it('finir son tour au contact d’un mort de la rencontre : Test de Force Mentale Accessible, échec → tour perdu, le cadavre noté rencontré', () => {
    poser([cadavre('v', 6)]);
    expect(finirLeTour(), 'le jet et sa conséquence nomment le trait').toBeGreaterThan(0);
    expect(aFestoye()).toEqual(FESTOIE);
    expect(vivant('e').cadavresRencontres).toEqual(['v']);
  });

  it('le même cadavre au tour suivant : aucun second Test ; un cadavre neuf plus tard redéclenche', () => {
    poser([cadavre('v', 6)]);
    finirLeTour();
    repu();
    expect(finirLeTour()).toBe(0);
    expect(aFestoye()).toEqual(RIEN);
    g().battle!.combatants.push(cadavre('w', 4));
    expect(finirLeTour()).toBeGreaterThan(0);
    expect(aFestoye()).toEqual(FESTOIE);
    expect(vivant('e').cadavresRencontres).toEqual(['v', 'w']);
  });

  it('deux cadavres neufs au même tour : un seul festin, les deux notés rencontrés', () => {
    poser([cadavre('v', 6)]);
    const seul = finirLeTour();
    expect(seul, 'un festin pour un cadavre').toBeGreaterThan(0);
    poser([cadavre('v', 6), cadavre('w', 4)]);
    expect(finirLeTour()).toBe(seul);
    expect(vivant('e').cadavresRencontres).toEqual(['v', 'w']);
  });

  it('un Inconscient non mort au contact : aucun Test', () => {
    const inconscient = combattant({ id: 'v', pos: { x: 6, y: 5 }, wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 } as ConditionInstance] });
    poser([inconscient]);
    expect(finirLeTour()).toBe(0);
    expect(aFestoye()).toEqual(RIEN);
  });

  it('un cadavre hors de contact : aucun Test', () => {
    poser([cadavre('v', 7)]);
    expect(finirLeTour()).toBe(0);
    expect(aFestoye()).toEqual(RIEN);
  });

  it('sa propre victime (`misHorsDeCombat`, déjà servie par `onKill`) : aucun second Test', () => {
    poser([cadavre('v', 6)], { misHorsDeCombat: ['v'] });
    expect(finirLeTour()).toBe(0);
    expect(aFestoye()).toEqual(RIEN);
  });

  it('la règle maison `combat-cadavre-recent` éteinte : aucun cadavre n’est récent', () => {
    banc.recomposer(catalogueAffame({ 'combat-cadavre-recent': false }));
    poser([cadavre('v', 6)]);
    expect(finirLeTour()).toBe(0);
    expect(aFestoye()).toEqual(RIEN);
  });

  it('au rejeu : le geste du trait peint sa vignette et l’impact de son rendu, la marque dit le tour perdu', () => {
    poser([cadavre('v', 6)]);
    finirLeTour();
    // Le geste de chaque ligne qui nomme le trait, joué par son acteur, comme la partie le capte (`gesteDeLaLigne`).
    const lignes = g().battle!.log.flatMap((l) => { const entite = entiteDeLaLigne(l); return entite?.id === AFFAME ? [{ type: 'geste' as const, de: l.actorId!, entite }] : []; });
    const geste = effetsDeLAppel(g(), lignes);
    expect(geste).toEqual([expect.objectContaining({ quoi: 'geste', de: 'e', couleur: '#7a1f1f', rendu: expect.objectContaining({ visuel: 'machoires' }) })]);
    expect(marquesDuCombattant(vivant('e'), g().battle, g().catalogue).filter((m) => m.id.id === AFFAME).map((m) => m.perte)).toEqual(['tour']);
  });
});
