import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { applyCast } from './resolutionDuSort';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { testScene } from '../../scenes/scene.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLesSorts, sortDeTest } from '../sortDeTest.testkit';
import type { CastResult } from '../../engine/magic';
import type { Combatant } from '../../engine/types';
import { drFixe } from '../../engine/tests.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

/**
 * Un sort de fixture à la forme de Flétrissement (LRCC 23 l.299) : en échec au Test de Résistance Intermédiaire de la
 * cible, `charDamage` lui retire 1 point d'Endurance par DR du Test d'Incantation (`{ dr: 'incantation' }`), lu dans la
 * branche du Test de cible, inline (cible ennemie) comme en cascade (cible héros). #5924
 */
const FLETRISSEMENT = sortDeTest('fletrissement-de-fixture', {
  range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 },
  effects: {
    kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charDamage', characteristic: 'endurance', amount: { dr: 'incantation' } }] } },
  },
});
poserLesSorts(FLETRISSEMENT);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** DR d'Incantation `k`. */
const lancer = (k: number): CastResult => ({ cast: true, roll: 10, target: 90, sl: drFixe(k), isCritical: false, isFumble: false });

function setup(endurance: number) {
  const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'W', seed: 3 });
  const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 4 });
  banc.setState({ party: [W, H] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const lanceur = b.combatants.find((c) => c.label === 'W')!;
  const heros = b.combatants.find((c) => c.label === 'H')!;
  const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
  ennemis.slice(1).forEach((e) => (e.dead = true));
  const ennemi = ennemis[0];
  lanceur.pos = { x: 10, y: 10 }; heros.pos = { x: 11, y: 10 }; ennemi.pos = { x: 12, y: 10 };
  for (const c of [heros, ennemi]) {
    c.characteristics.endurance = endurance;
    poserLesBlessures(c, blessuresDeBase(200, 200, c));
  }
  banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
  return { lanceur, heros, ennemi };
}

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((x) => x.id === id)!;

/** Lance le sort au DR d'Incantation `k` sur `cible` ; en cascade, lance et valide le Test de la cible. Rend son DR. */
function jouer(lanceur: Combatant, cible: Combatant, k: number): number | undefined {
  applyCast(banc.getState, banc.setState, PASSE, lanceur, [cible], entreeDe('spells', FLETRISSEMENT.id, banc.getState().catalogue)!, lancer(k), false);
  const etape = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeclenche' && s.actorId === cible.id);
  if (!etape) return undefined;
  banc.getState().jetLancer('cascade', etape.id);
  const m = banc.getState().pendingCascade!.participants.find((s) => s.id === etape.id)!.result!.sl;
  banc.getState().jetValider('cascade');
  return m;
}

describe('Flétrissement : 1 point d’Endurance par DR d’Incantation en échec au Test de Résistance (LRCC 23 l.299)', () => {
  it.each(['ennemi', 'heros'] as const)('échec (cible %s) : l’Endurance perd le DR d’Incantation', (qui) => {
    seedBattleRng(2);
    const cibles = setup(5);
    const cible = cibles[qui];
    const m = jouer(cibles.lanceur, cible, 3);
    expect(qui === 'heros' ? m! < 0 : m === undefined, 'prémisse : Test raté, en cascade pour le héros, inline pour l’ennemi').toBe(true);
    expect(vivant(cible.id).characteristics.endurance).toBe(2);
  });

  it('réussite : l’Endurance reste entière', () => {
    seedBattleRng(2);
    const { lanceur, heros } = setup(99);
    const m = jouer(lanceur, heros, 4);
    expect(m, 'prémisse : le Test de la cible est réussi').toBeGreaterThanOrEqual(0);
    expect(vivant(heros.id).characteristics.endurance).toBe(99);
  });
});
