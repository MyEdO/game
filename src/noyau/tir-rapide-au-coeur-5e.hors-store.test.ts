/**
 * Le Tir rapide au cœur 5e : une attaque unique avant le premier tour, d'une arme chargée à l'Atout que nomme le Talent,
 * hors d'un Engagement, dans l'ordre d'Initiative ; elle prend l'Action et toute autre attaque du Round, pas le Mouvement.
 * CRB 021 l.250-254
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { ditParLeGeste, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque } from './attaque.testkit';
import { fenetreDAttaque } from './fenetreDAttaque';
import { refusSansFrappeDArme, TIR_RAPIDE } from './refusDuTour';
import { preemptShooterIds } from './targeting';
import { frappesDArmeDuTour } from './effetsDeManoeuvre';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'core-rulebook-5e', page: 119 } as const;
const DE_POING = 'de-poing-de-fixture';
const TALENT = 'tir-rapide-de-fixture';
const CAT = catalogueAvec({
  'qualities.json': [{ id: DE_POING, type: 'qualities', label: 'De poing', polarite: 'atout', subType: 'arme', desc: '', source: SOURCE }],
  'talents.json': [{ id: TALENT, type: 'talents', label: 'Tir rapide de fixture', max: 1, desc: '', specs: [], source: SOURCE,
    combat: { strikeFirstRanged: true, attaqueAvantLeRound: { quality: { id: DE_POING } } } }],
} as unknown as Parameters<typeof catalogueAvec>[0], JEU_DE_TEST_5E.composition);

const pistolet = (over: Partial<Weapon> = {}): Weapon =>
  ({ uid: 'pistolet', label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [{ id: DE_POING }], reload: 1, loaded: true, ...over }) as unknown as Weapon;
const arc = (): Weapon => pistolet({ uid: 'arc', label: 'Arc', qualities: [], reload: 0 });

let banc: Banc;
const g = () => banc.getState();
const de = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const tireur = (id: string, camp: Combatant['camp'], y: number, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, camp, label: id, pos: { x: camp === 'groupe' ? 1 : 7, y }, wounds: blessuresDeBase(90), ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }),
  characteristics: { 'capacite-de-tir': 60, endurance: 40, agilite: 30, initiative: 30 }, weapons: [pistolet()], talents: [{ talentId: TALENT, times: 1 }], ...over,
});

/** La pause du début du Round 2 des `combatants`, dans leur ordre d'Initiative. */
function pause(...combatants: Combatant[]): void {
  banc = ouvrirLeBanc({ catalogue: CAT });
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('tir-rapide', 10, 8), party: combatants.filter((c) => c.camp === 'groupe'),
    battle: { combatants, order, baseOrder: order, turn: order.length - 1, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false, reachable: new Map(), action: null, selectedSpellId: null } as never,
  });
  advanceTurn(g, banc.setState);
  draineCascade(g);
  expect(g().pendingRoundStart, 'témoin : la pause est due').not.toBeNull();
}
/** Déclare `ids` à la pause, et lance le Round. */
function declarer(...ids: string[]): void {
  for (const id of ids) g().fenetreChoisir('debutDuRound', 'viser', id);
  g().fenetreValider('debutDuRound');
}
/** `id`, appelé à viser, prend `cible`, et son tir se joue. */
function tirer(id: string, cible: string): void {
  expect(g().preemptAiming).toBe(id);
  g().declencherLeTirPreventif(id, cible);
  expect(attaqueEnCours(g())).toMatchObject({ attackerId: id, interrupt: true });
  draineCascade(g, 50, (st) => (st.id === idDeLAttaque(g()) ? 62 : undefined));
}
beforeEach(() => seedBattleRng(3));
afterEach(() => seedBattleRng(1));

describe('Tir rapide au cœur 5e', () => {
  const inerte = (id: string, y: number) => tireur(id, 'ennemis', y, { talents: [], weapons: [] });

  it('offert à qui tient l’arme chargée, et l’arme seule qui le permet', () => {
    pause(tireur('h', 'groupe', 1, { weapons: [arc(), pistolet()] }), inerte('e', 1));
    expect(preemptShooterIds(g)).toEqual(['h']);
    declarer('h');
    g().declencherLeTirPreventif('h', 'e');
    expect(attaqueEnCours(g())?.weaponUid).toBe('pistolet');
    g().jetRegler('cascade', 'arme', 'arc', idDeLAttaque(g()));
    expect(attaqueEnCours(g())?.weaponUid, 'l’arc ne se choisit pas').toBe('pistolet');
    expect(fenetreDAttaque(g())!.choixDArme, 'la fenêtre n’offre pas l’arc').toBeNull();
  });

  it.each([
    ['Engagé', {}, true, 'alreadyEngaged'],
    ['l’arme vide', { weapons: [pistolet({ loaded: false })] }, false, 'tirRapideSansArme'],
    ['sans l’Atout', { weapons: [arc()] }, false, 'tirRapideSansArme'],
  ] as const)('refusé %s : ni offert, ni joué, la raison dite', (_nom, over, engage, motif) => {
    pause(tireur('h', 'groupe', 1, over as Partial<Combatant>), inerte('e', 1));
    if (engage) { de('h').engagedWith = ['e']; de('e').engagedWith = ['h']; }
    expect(preemptShooterIds(g)).toEqual([]);
    expect(ditParLeGeste(banc, () => g().declencherLeTirPreventif('h', 'e')).refus).toMatchObject({ motif });
    expect(attaqueEnCours(g())).toBeNull();
  });

  it('prend l’Action et toute autre attaque du Round, pas le Mouvement ; le Round suivant les rend', () => {
    pause(tireur('h', 'groupe', 1), inerte('e', 1));
    declarer('h');
    tirer('h', 'e');
    const { order, turn, acted, movementUsed } = g().battle!;
    expect([order[turn], acted, movementUsed]).toEqual(['h', true, 0]);
    expect(refusSansFrappeDArme({ acted: false }, de('h'), CAT)).toMatchObject({ motif: 'attaqueDuRoundPrise' });
    expect(frappesDArmeDuTour({ ...g().battle!, acted: false }, de('h'), CAT)).toEqual([]);
    banc.setState({ battle: { ...g().battle!, turn: 1 } });
    advanceTurn(g, banc.setState);
    draineCascade(g);
    expect(refusSansFrappeDArme({ acted: false }, de('h'), CAT)).not.toMatchObject({ motif: 'attaqueDuRoundPrise' });
  });

  it('l’ennemi plus rapide tire avant le héros qui se déclare ; le héros plus rapide passe devant', () => {
    pause(tireur('e', 'ennemis', 1, { aiControlled: true }), tireur('h', 'groupe', 1));
    declarer('h');
    for (let i = 0; i < 20 && !g().preemptAiming; i++) avanceEtapeCascade(g);
    expect(de('e').freeAttacksThisRound, 'l’ennemi a tiré').toEqual({ [TIR_RAPIDE]: 1 });
    tirer('h', 'e');

    pause(tireur('h', 'groupe', 1), tireur('e', 'ennemis', 1, { aiControlled: true }));
    declarer('h');
    expect([g().preemptAiming, de('e').freeAttacksThisRound]).toEqual(['h', undefined]);
  });

  it('de deux héros déclarés, le plus haut à l’ordre d’Initiative vise et tire d’abord', () => {
    pause(tireur('h1', 'groupe', 1), tireur('h2', 'groupe', 3), inerte('e', 1));
    declarer('h2', 'h1');
    tirer('h1', 'e');
    tirer('h2', 'e');
    expect(g().battle!.turn, 'le Round s’ouvre').toBe(0);
  });
});
