/**
 * L'espace clos d'un entrepont, jusqu'aux lignes que la fenêtre de jet reçoit de la projection de l'hôte, sur la caraque
 * livrée (`a-bord-de-la-caraque`). LDB 14 l.74 ; CRB 036 l.168 ; LDB 10 « Combattant en espace clos » ; #5848
 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import type { Combatant, LigneDeModificateur } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from '../noyau/banc.testkit';
import { seedBattleRng } from '../noyau/battleRng';
import { openAttackCascade } from '../noyau/combat/attaque';
import { ouvrirLaDefense, idDeLaDefense } from '../noyau/defenseReactive.testkit';
import type { BattleState } from '../noyau/etatDeBataille';
import type { Jeu } from '../noyau/etat';
import { PASSE } from '../noyau/laissezPasser.testkit';
import { estUnEspaceClos } from '../noyau/monde/path';
import { poserLesNavires } from '../noyau/planDeNavire';
import { scenario } from '../scenes/test-scenarios/a-bord-de-la-caraque';
import { PROJECTION_SANS_BORNE } from './formesDeLaProjection';
import { projeter } from './projection';
import { fixtureText } from '../i18n/fixtureText';

const ENTREPONT = { x: 7, y: 2, z: 1 };
const TALENT = [{ talentId: 'combattant-en-espace-clos', times: 1 }];

/** Le héros à la hallebarde dans l'entrepont, un adversaire au contact. */
function abord(cat: Catalogue, talents: Combatant['talents']) {
  const banc = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
  const scene = poserLesNavires(scenario.construire(idsDeTest, cat).scene, cat);
  expect(estUnEspaceClos(scene, ENTREPONT, cat), 'la case est close').toBe(true);
  const corps = { characteristics: { 'capacite-de-combat': 50, agilite: 20 } };
  const heros = combattantDeTest({ id: 'h', label: 'Héros', camp: 'groupe', pos: ENTREPONT, weapons: [armeDeTest('hallebarde')], talents, ...corps });
  const adverse = combattantDeTest({ id: 'e', label: 'Adverse', camp: 'ennemis', pos: { ...ENTREPONT, x: 8 }, weapons: [armeDeTest('epee')], ...corps });
  const battle = {
    combatants: [heros, adverse], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as BattleState;
  banc.setState({ mode: 'battle', scene, battle, party: [heros], gameTime: 12 * 60 });
  seedBattleRng(4);
  return { banc, heros, adverse };
}

/** Les montants de la ligne « espace clos » du Test de `qui`, dans la fenêtre de jet telle que l'hôte la projette. */
function closEnVue(etat: Jeu, qui: string): (number | undefined)[] {
  const ligne = projeter(etat, 0, etat.journal.length, PROJECTION_SANS_BORNE).jets.find((j) => j.flux === 'cascade')!.lignes.find((l) => l.qui === qui)!;
  expect(ligne, 'chemin : un Test à lancer').toMatchObject({ genre: 'test' });
  if (ligne.genre !== 'test') return [];
  const lignes: LigneDeModificateur[] = [...(ligne.mods ?? []), ...(ligne.composition?.difficultyParts ?? []), ...(ligne.modsDR ?? [])];
  return lignes.filter((l) => l.ref?.id === 'espace-clos').map((l) => ('value' in l ? l.value : 'dr' in l ? l.dr : undefined));
}

describe.each([['4e', catalogueDuBanc(), -20, [-20]], ['5e', catalogueDuJeu5e(), -2, []]] as const)('à la hallebarde dans l’entrepont de la caraque, au cœur %s', (_coeur, cat, attaque, parade) => {
  const attaquer = (talents: Combatant['talents']) => {
    const { banc, heros } = abord(cat, talents);
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: null, result: null, weaponUid: heros.weapons[0].uid }, fixtureText('Attaque'), 'action/attaquer');
    return closEnVue(banc.getState(), 'h');
  };
  const parer = (talents: Combatant['talents']) => {
    const { banc, heros, adverse } = abord(cat, talents);
    expect(ouvrirLaDefense(banc.getState, banc.setState, adverse, heros, adverse.weapons[0], { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
    banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
    return closEnVue(banc.getState(), 'h');
  };

  it('la fenêtre de l’attaque reçoit la ligne d’espace clos, sauf avec le Talent', () => {
    expect([attaquer([]), attaquer([...TALENT])]).toEqual([[attaque], []]);
  });

  it('la fenêtre de la Parade la reçoit au 4e seul, sauf avec le Talent', () => {
    expect([parer([]), parer([...TALENT])]).toEqual([parade, []]);
  });
});
