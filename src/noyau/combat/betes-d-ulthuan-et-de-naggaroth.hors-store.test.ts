/**
 * L'aura de gel, le sillage de feu, les vents sur le Phénix et les têtes multiples, joués en combat sur les fiches du
 * catalogue. SWC 06 l.69-109 ; TOS 15 l.251 ; CRB 115 l.154
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { composer, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLElan } from '../../engine/elan';
import { setEngaged } from '../../engine/engagement';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { skillDRBonus } from '../../engine/ops';
import type { CriticalResolved } from '../../engine/critical';
import { freeAttackWeapon } from '../../engine/combat';
import { attaqueNaturelle } from '../../engine/creatureAttacks';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import type { TraitInstance } from '../../engine/statEntry';
import { testScene } from '../../scenes/test-fixture';
import { groupeDeScenario } from '../../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { combatReduit, reluDans } from '../combatDeTest.testkit';
import { availableAttacks, gratuitesRestantes } from '../combatManeuvers';
import { applyCriticalToTarget } from '../combatFlow';
import { runCombatHooks } from '../combatHooks';
import { faitsDeLArmeAdverse, fireTriggers } from '../triggeredEffects';
import { battleRng } from '../battleRng';
import { tirerLesVents } from './roundHooks';

let banc: Banc;
let H: Combatant[];
let E: Combatant[];
const g = () => banc.getState();
const pions = (c: Combatant, id: string): number => reluDans(g, c).conditions.find((x) => x.id === id)?.value ?? 0;

function ouvrir(ennemis: number, coeur?: '5e'): void {
  banc = ouvrirLeBanc({ catalogue: coeur ? composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur }) : catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = combatReduit(banc, testScene(), groupeDeScenario(idsDeTest, 'soldat', 'chasseur'), ennemis));
  for (const c of [...H, ...E]) {
    c.traits = []; c.talents = []; c.skills = [];
    c.characteristics = { ...c.characteristics, 'capacite-de-combat': 50, agilite: 30, endurance: 30 };
    c.wounds = blessuresDeBase(100, 100, c);
    c.fate = 0;
    poserLElan(c, 1);
  }
}
/** Donne à `c` les Traits du profil `id`, tel que le catalogue du banc le compose. */
const devenir = (c: Combatant, id: string): void => {
  c.traits = structuredClone(entreeDe('creatures', id, g().catalogue)!.traits) as TraitInstance[];
  banc.setState({ battle: { ...g().battle! } });
};

describe('l’aura de gel', () => {
  beforeEach(() => ouvrir(2));
  const finDuRound = (dits: EntreeDuJournal[] = []) => runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: g().battle!, sink: (l: EntreeDuJournal) => { dits.push(l); } } as never);
  const expose = (c: Combatant) => (reluDans(g, c).activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;

  it('expose au froid le seul adversaire Engagé qui rate, l’escalade montant à chaque Round', () => {
    devenir(H[0], 'phenix-de-givre');
    setEngaged(H[0], E[0]);
    lesDesA(5, 99, () => finDuRound());
    expect([expose(E[0]), expose(E[1])]).toEqual([3, 0]);
    lesDesA(5, 99, () => finDuRound());
    expect(expose(E[0]), 'le deuxième échec frappe toutes les autres Caractéristiques').toBe(10);
    const avant = reluDans(g, E[0]).wounds.current;
    lesDesA(9, 99, () => {
      finDuRound();
      expect(g().pendingCascade?.participants.map((s) => [s.kind, s.actorId]), 'le dé passe par la porte').toEqual([['operationsDe', E[0].id]]);
      g().jetValider('cascade');
    });
    expect(reluDans(g, E[0]).wounds.current, 'le troisième échec inflige 1d10 - BE').toBe(avant - 7);
  });

  it('épargne qui réussit, et −4 DR pèsent sur l’adversaire vulnérable au froid', () => {
    devenir(H[0], 'phenix-de-givre');
    setEngaged(H[0], E[0]);
    const dits: EntreeDuJournal[] = [];
    const dr = () => {
      dits.length = 0;
      lesDesA(5, 25, () => finDuRound(dits));
      const jet = dits.find((l) => l.sorte === 'jet');
      return [expose(E[0]), jet?.sorte === 'jet' ? jet.camp.dr : undefined];
    };
    const [sans, drSans] = dr();
    expect(sans).toBe(0);
    reluDans(g, E[0]).traits = [{ id: 'vulnerable-au-froid' }];
    expect(dr()[1]).toEqual(Number(drSans) - 4);
  });
});

describe('le sillage de feu', () => {
  beforeEach(() => ouvrir(2));

  it.each([
    ['sans protection', 'cavalier', [], 1], ['protégé par magie', 'cavalier', [{ op: 'conditionWard', etats: ['en-flammes'] }], 0], ['à côté', 'voisin', [], 0],
  ] as const)('en fin de Round, le contact enflamme qui le monte : %s, un %s', (_cas, role, passive, attendu) => {
    devenir(H[0], 'phenix-de-flamme');
    if (role === 'cavalier') { reluDans(g, H[0]).riderId = H[1].id; reluDans(g, H[1]).mountId = H[0].id; }
    if (passive.length) reluDans(g, H[1]).activeEffects = [{ label: 'Protection', bonus: 0, duration: { scale: 'permanent' }, passive: structuredClone(passive) as never }];
    runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: g().battle!, sink: () => undefined } as never);
    expect([H[1], H[0], E[0]].map((c) => pions(c, 'en-flammes'))).toEqual([attendu, 0, 0]);
  });

  it('enflamme qui passe sous le Mouvement et rate son Esquive, jamais qui n’y est pas', () => {
    devenir(H[0], 'phenix-de-flamme');
    H[1].pos = { x: 1, y: 1 };
    H[0].pos = { x: 10, y: 10 };
    E[0].pos = { x: 12, y: 10 };
    E[1].pos = { x: 18, y: 18 };
    const pluie = () => availableAttacks(g().scene, reluDans(g, H[0]), g().battle!, g().catalogue).find((o) => o.id === 'pluie-de-braises');
    expect(pluie()?.refus).toBeDefined();
    g().cliquerLaCase({ x: 14, y: 10 });
    g().cliquerLaCase({ x: 14, y: 10 });
    expect(g().battle!.trajetDuTour?.length).toBeGreaterThan(0);
    expect(pluie()?.refus).toBeUndefined();
    lesDesA(5, 95, () => g().lancerLAttaqueDeZone('pluie-de-braises'));
    expect([pions(E[0], 'en-flammes'), pions(E[1], 'en-flammes'), pions(H[1], 'en-flammes'), g().battle!.acted]).toEqual([1, 0, 0, true]);
  });

  it('enflamme qui le frappe de son corps, pas qui le frappe d’une arme', () => {
    devenir(H[0], 'phenix-de-flamme');
    const subir = (weapon: Combatant['weapons'][number]) => {
      fireTriggers(banc.getState, H[0], 'onHitTaken', { ...faitsDeLArmeAdverse(weapon, g().catalogue), victim: E[0], weapon, set: banc.setState, rng: battleRng() });
      return pions(E[0], 'en-flammes');
    };
    expect(subir({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], matiere: 'metal' })).toBe(0);
    expect(subir({ label: 'Griffes', type: 'melee', natural: true, damage: { plusBF: true, flat: 0 }, qualities: [] })).toBe(1);
  });
});

describe('les vents sur un harmonisé à la magie', () => {
  it('changent sa Protection et ses Tests, le tirage suivant levant le précédent, sans toucher les autres', () => {
    ouvrir(1);
    devenir(H[0], 'phenix-de-flamme');
    const vents = (d10: number) => {
      lesDesA(d10, 50, () => tirerLesVents(g().battle!, g().catalogue, g().forgerUnId));
      const c = reluDans(g, H[0]);
      return [c.traits!.find((x) => x.id === 'protection')!.value, (c.activeEffects ?? []).reduce((n, e) => n + (e.testModDR ?? 0), 0)];
    };
    expect([1, 3, 5, 8, 10].map(vents)).toEqual([[10, -2], [9, -1], [8, 0], [8, 1], [7, 2]]);
    expect(reluDans(g, E[0]).activeEffects ?? []).toEqual([]);
  });
});

describe('les têtes multiples', () => {
  beforeEach(() => { ouvrir(1, '5e'); devenir(H[0], 'hydre'); });
  const morsure = () => attaqueNaturelle(reluDans(g, H[0]).traits!, 'morsure', g().catalogue)!;
  const tetes = () => reluDans(g, H[0]).traits!.find((t) => t.id === 'tetes-multiples')!.value;
  const perception = () => skillDRBonus(reluDans(g, H[0]), { id: 'perception' }, undefined, g().catalogue);
  const critique = (over: Partial<CriticalResolved> = {}, mortelle = false, localisation: 'tete' | 'corps' = 'tete'): CriticalResolved => ({
    critique: { localisation, rangee: { category: 'critCrbHead', id: 'essai' } as never, mortelle }, label: 'Essai', ops: [], traumas: [], roll: 1, ...over,
  });
  const blesser = (c: CriticalResolved) => applyCriticalToTarget(reluDans(g, H[0]), c.critique.localisation, 0, [], banc.setState, { get: banc.getState, prerolled: c });

  it('mordent autant de fois que de têtes saines, la première morsure seule se payant', () => {
    expect(gratuitesRestantes(H[0], morsure(), g().catalogue)).toBe(5);
    const prix = () => availableAttacks(g().scene, reluDans(g, H[0]), g().battle!, g().catalogue).find((o) => o.id === 'morsure')?.cost.advantage;
    expect(prix()).toBe(1);
    H[0].freeAttacksThisTurn = { morsure: 1 };
    poserLElan(H[0], 0);
    expect([prix(), gratuitesRestantes(H[0], morsure(), g().catalogue)]).toEqual([0, 4]);
    H[0].freeAttacksThisTurn = { morsure: 5 };
    expect(prix()).toBeUndefined();
  });

  it('un Critique à la tête qui tue ou assomme coûte une tête, jusqu’à la dernière', () => {
    expect(perception()).toBe(2);
    blesser(critique({}, true));
    expect([tetes(), H[0].dead ?? false]).toEqual([4, false]);
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'sonne' }, value: 2 }] }));
    expect([tetes(), pions(H[0], 'sonne')]).toEqual([3, 0]);
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }] }));
    expect([tetes(), pions(H[0], 'hemorragique')]).toEqual([3, 1]);
    blesser(critique({}, true));
    blesser(critique({}, true));
    expect([tetes(), perception(), gratuitesRestantes(reluDans(g, H[0]), morsure(), g().catalogue)]).toEqual([1, 0, 1]);
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'sonne' }, value: 2 }] }));
    expect([tetes(), pions(H[0], 'sonne')]).toEqual([1, 2]);
  });

  it('un Critique au corps agit sur la créature entière', () => {
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] }, false, 'corps'));
    expect([tetes(), pions(H[0], 'sonne')]).toEqual([5, 1]);
  });
});

it('les Atouts que la fiche donne à la Morsure arment l’Attaque gratuite', () => {
  ouvrir(1);
  devenir(H[0], 'lion-de-guerre-de-chrace');
  expect(freeAttackWeapon(attaqueNaturelle(H[0].traits!, 'morsure', g().catalogue)!).qualities.map((q) => q.id)).toEqual(['rapide', 'perforante']);
});
