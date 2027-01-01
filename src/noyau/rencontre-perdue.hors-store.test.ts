/** La suite d'une rencontre que le groupe n'a pas gagnée (`EncounterDef.onDefeat`), et la rixe de scène (`EncounterDef.rixe`). MyEdO/game#687 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import type { EncounterDef } from './monde/scene';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import { finishCombatEnd } from './combat/victoire';
import { racinesDeFlow } from '../engine/marcheDuFlux';

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); seedBattleRng(4); });

/** La scène de test, sa rencontre portée à `champs`, le combat ouvert. */
function engager(champs: Partial<EncounterDef>): void {
  const scene = testScene();
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
  g().lancerLaScene({ ...scene, encounters: scene.encounters.map((e) => (e.id === 'enc-mutants' ? { ...e, ...champs } : e)) });
  g().lancerLeCombat('enc-mutants');
}

/** Finit la bataille sur l'issue `groupe`, puis ferme l'écran de cette issue. */
function finir(groupe: 'victoire' | 'defaite' | 'fuite'): void {
  finishCombatEnd(banc.getState, banc.setState, { groupe, ennemis: groupe === 'victoire' ? 'defaite' : 'victoire' });
  g().fenetreFermer(groupe);
}

const pose = (flag: string): EncounterDef['onDefeat'] => ({ kind: 'effet', effet: { type: 'setFlag', flag } });

describe('la suite d’une rencontre que le groupe n’a pas gagnée', () => {
  it.each(['defaite', 'fuite'] as const)('joue `onDefeat` à la sortie de l’écran (%s), l’exploration rendue', (issue) => {
    engager({ onVictory: pose('gagne'), onDefeat: { kind: 'sequence', etapes: [pose('perdu')!, { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 5 }] } }] } });
    const px = g().party[0].xp ?? 0;
    finir(issue);
    expect(g().battle).toBeNull();
    expect(g().mode).toBe('exploration');
    expect([g().flags.perdu, g().flags.gagne]).toEqual([true, undefined]);
    expect(g().party[0].xp).toBe(px + 5);
  });

  it('ne se joue pas à la victoire', () => {
    engager({ onVictory: pose('gagne'), onDefeat: pose('perdu') });
    finir('victoire');
    expect([g().flags.gagne, g().flags.perdu]).toEqual([true, undefined]);
  });

  it('porte un Test : sa branche suit la porte des jets', () => {
    engager({ onDefeat: { kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'intermediaire' }, reussite: pose('vu')!, echec: pose('rate')! } as never });
    finir('defaite');
    expect(g().pendingCascade, 'le Test attend le joueur').not.toBeNull();
    draineCascade(banc.getState);
    expect([g().flags.vu, g().flags.rate].filter(Boolean)).toEqual([true]);
  });

  it('est une racine de Flow de la scène', () => {
    expect(racinesDeFlow({ encounters: [{ id: 'e', onDefeat: pose('perdu') }] })).toMatchObject([{ chemin: ['encounters', 0, 'onDefeat'], porteur: { genre: 'encounter', id: 'e' } }]);
  });
});

describe('la rixe de scène (LDB 18 l.30)', () => {
  it('chacun y retient ses coups et nul ne tire', () => {
    engager({ rixe: true });
    expect(g().battle).toMatchObject({ coupsRetenus: true, banRanged: true });
  });
});

describe('le meneur seul (EDO 44 l.21)', () => {
  it('ses compagnons ne se battent pas, et le combat gagné les retrouve', () => {
    const scene = testScene();
    const [h, ami] = [1, 2].map((seed) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${seed}`, seed }));
    banc.setState({ party: [h, ami] });
    g().lancerLaScene({ ...scene, encounters: scene.encounters.map((e) => (e.id === 'enc-mutants' ? { ...e, seulMeneur: true as const } : e)) });
    banc.setState({ meneurChoisi: ami.id });
    g().lancerLeCombat('enc-mutants');
    expect(g().battle!.combatants.filter((c) => [h.id, ami.id].includes(c.id)).map((c) => c.id)).toEqual([ami.id]);
    expect(g().party.map((c) => c.id)).toEqual([h.id, ami.id]);
  });
});
