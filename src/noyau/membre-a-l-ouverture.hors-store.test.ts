import { describe, expect, it, vi } from 'vitest';
import { hasCondition } from '../engine/conditions';
import type { Combatant, Weapon } from '../engine/types';
import { encounterMemberSchema } from '../data/schemas/defs-scenes/scene';
import { entreeDeRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/test-fixture';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { finishCombatEnd } from './combat/finDeCombat';
import { heroDuDuel, MELEE } from './combatDeTest.testkit';
import { frapper } from './coupHorsBataille.testkit';
import { avecRencontres } from './monde/encounterAuthoring';
import type { EncounterMember } from './monde/scene';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';

type Ops = NonNullable<EncounterMember['ops']>;

const ENC = 'enc-ouverture';
const BLESSE: Ops = [{ op: 'wounds', amount: 3 }];
const SURPRIS: Ops = [{ op: 'condition', id: { id: 'surpris' }, value: 1 }];

/** Deux Rounds de Surprise, qu'un corps à corps abrège pour tout le camp. EDO 16 l.9 */
const DISTRAIT: Ops = [{
  op: 'effetsDeclenches', effet: 'tout-a-son-affaire', durationRounds: 2,
  effects: [
    { trigger: 'onRoundStart', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: SURPRIS } } },
    {
      trigger: 'onAttacked', on: 'soi', attackType: 'melee',
      flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'leverLEffetDurable', effet: 'tout-a-son-affaire' }] } },
    },
  ],
}] as Ops;

/** Un coup qui ne met personne hors de combat. */
const CHIQUENAUDE: Weapon = { ...MELEE, damage: { plusBF: false, flat: 0 } };
const ASSOMMOIR: Weapon = { ...MELEE, damage: { plusBF: false, flat: 60 } };

/** Un combat ouvert contre deux mutants et un troisième, le premier et le deuxième subissant `ops`. */
function ouvrir(ops: Ops): { banc: Banc; H: Combatant; mutant: (i: number) => Combatant } {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const decor = testScene();
  banc.setState({ party: [heroDuDuel()], battle: null });
  banc.getState().lancerLaScene(avecRencontres({ ...decor, id: 'scene-ouverture', entities: decor.entities.filter((e) => e.kind === 'heroStart') }, [{
    id: ENC,
    enemies: [17, 18, 19].map((x, i) => ({ creature: { id: 'mutant' }, pos: { x, y: 11 }, ...(i < 2 ? { ops } : {}) })),
  }]));
  banc.getState().lancerLeCombat(ENC);
  lancerLeRoundDu(banc);
  const membres = garanti(banc.getState().scene!.encounters[0].members, ENC, 'membres');
  const combattant = (id: string) => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
  return { banc, H: combattant(banc.getState().party[0].id), mutant: (i) => combattant(membres[i].entityId.id) };
}

const surpris = (c: Combatant) => hasCondition(c, 'surpris');
const roundSuivant = (banc: Banc) => { franchirLeRound(banc, []); lancerLeRoundDu(banc); };

describe('ce qu’un membre subit à l’ouverture de la rencontre (EDO 14 l.17 ; EDO 16 l.9)', () => {
  it('ses Blessures déjà perdues, lui seul', () => {
    const { mutant } = ouvrir(BLESSE);
    expect([0, 2].map((i) => mutant(i).wounds.max - mutant(i).wounds.current)).toEqual([3, 0]);
  });

  it('un État, qui finit à sa règle : Surpris jusqu’à la fin du Round (LDB 16)', () => {
    const { banc, mutant } = ouvrir(SURPRIS);
    expect([0, 1, 2].map((i) => surpris(mutant(i)))).toEqual([true, true, false]);
    roundSuivant(banc);
    expect([0, 1].map((i) => surpris(mutant(i)))).toEqual([false, false]);
  });

  it('un effet déclenché, posé avant le premier Round : Surpris deux Rounds, pas trois', () => {
    const { banc, mutant } = ouvrir(DISTRAIT);
    const releves = [surpris(mutant(0))];
    for (let round = 2; round <= 3; round++) { roundSuivant(banc); releves.push(surpris(mutant(0))); }
    expect(releves).toEqual([true, true, false]);
  });

  it.each([
    ['un corps à corps le rend entier à lui', CHIQUENAUDE, false],
    ['un corps à corps qui met sa cible hors de combat aussi', ASSOMMOIR, false],
    ['un tir le laisse Surpris un second Round', { ...CHIQUENAUDE, type: 'distance', range: 50 } satisfies Weapon, true],
  ] as const)('le camp dont un membre reçoit un coup : %s', (_nom, arme, encore) => {
    const { banc, H, mutant } = ouvrir(DISTRAIT);
    if (arme.type === 'melee') { mutant(0).pos = { x: H.pos!.x + 1, y: H.pos!.y }; }
    frapper(banc, H, mutant(0), [1, 99], arme);
    vi.restoreAllMocks();
    roundSuivant(banc);
    expect(surpris(mutant(1))).toBe(encore);
  });

  it('rouverte après la fuite du groupe, elle ne lui rejoue rien', () => {
    const { banc, mutant } = ouvrir([...BLESSE, ...SURPRIS]);
    finishCombatEnd(banc.getState, banc.setState, { groupe: 'fuite' });
    banc.getState().lancerLeCombat(ENC);
    lancerLeRoundDu(banc);
    expect([0, 1].map((i) => [mutant(i).wounds.max - mutant(i).wounds.current, surpris(mutant(i))])).toEqual([[3, false], [3, false]]);
  });

  it('le journal du combat ne raconte pas ces Blessures comme un coup', () => {
    const { banc } = ouvrir(BLESSE);
    expect(JSON.stringify(banc.getState().battle!.log)).not.toContain('blessures');
  });

  it('un dé ou un DR s’y refusent : aucun jet ne précède l’ouverture', () => {
    const fautes = (ops: unknown) => encounterMemberSchema.safeParse({ entityId: { id: 'x' }, ops }).error?.issues.map((i) => i.path[0]) ?? [];
    expect(fautes([{ op: 'wounds', amount: { dice: { n: 1, sides: 10 } } }])).toContain('ops');
    expect(fautes([{ op: 'wounds', amount: { sl: true } }])).toContain('ops');
  });
});

describe('un plateau trop petit pour le groupe (MyEdO/game#6102)', () => {
  it('chacun sa case ; qui n’en a pas reste hors du combat, le journal le dit, et il est toujours du groupe', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    const decor = testScene(), depart = garanti(decor.entities.find((e) => e.kind === 'heroStart')?.pos, 'heroStart', 'départ');
    const libres = [depart, { x: depart.x - 1, y: depart.y }];
    const tiles = decor.layers[0].tiles.map((t, i) => (libres.some((p) => i === p.x + p.y * decor.dimensions.w) ? t : 'mur' as const));
    const ids = ['a', 'b', 'c'];
    banc.setState({ party: ids.map((id) => ({ ...heroDuDuel(), id })), battle: null });
    banc.getState().lancerLaScene(avecRencontres({ ...decor, id: 'scene-pleine', layers: [{ ...decor.layers[0], tiles }], entities: decor.entities.filter((e) => e.kind === 'heroStart') }, [{
      id: ENC, enemies: [{ creature: { id: 'mutant' }, pos: { x: depart.x + 4, y: depart.y } }],
    }]));
    banc.getState().lancerLeCombat(ENC);
    const { battle, party } = banc.getState();
    const heros = battle!.combatants.filter((c) => c.camp === 'groupe');
    expect(new Set(heros.map((c) => `${c.pos!.x},${c.pos!.y}`))).toEqual(new Set(libres.map((p) => `${p.x},${p.y}`)));
    expect(heros.map((c) => c.id)).toEqual(['a', 'b']);
    expect(battle!.log).toContainEqual(expect.objectContaining({ entree: entreeDeRefus({ motif: 'combattantsSansPlace', qui: [nomDe(party[2])] }) }));
    expect(party.map((h) => h.id)).toEqual(ids);
  });
});
