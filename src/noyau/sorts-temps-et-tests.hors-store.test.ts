/**
 * TEMPS D'ACTION, PORTÉE DES TESTS ET ÉCHÉANCE DES GESTES, joués : chaque Sort fait ce que son livre annonce. ADE3 34 ; LDB 48 ; LDB 49 ; VDM 04 ; VDM 11 ; DSLF 024 ; LDB 41 ; CRB 066 ; CRB 070
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST_5E, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { rollBatchParticipant, sortirDeLHote } from './cascade';
import { draineCascade } from './cascade.testkit';
import { runFlow } from './combatEffects';
import { startIntimider } from './combatManeuvers';
import { runCombatFlow } from './combat/triggeredTest';
import {
  advanceTurn,
  applyCast,
  constaterLesMisesHorsDeCombat,
  effectiveSpellOf,
  castSpell,
  etapeDeDissipation,
  etatDeTourNeuf,
  openCastCascade,
  pousserLeContreSort,
} from './combatFlow';
import { actionDePlusOfferte } from './endTurnGuard';
import { testFlow } from './monde/flow';
import { emptyScene, type Scene } from './monde/scene';
import { echelleDe } from '../geometry/grid';
import { discTiles } from './monde/zones';
import { movementRemaining } from './mount';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { auStatut } from '../engine/auStatut.testkit';
import { conditionGating, stacks } from '../engine/conditions';
import { EMPTY_FLOW } from '../engine/flowCore';
import { constaterDeces } from '../engine/fortune';
import { gestesDesEffets } from '../engine/gesteOffert';
import { peutTenter, testValue } from '../engine/skills';
import type { CastResult } from '../engine/magic';
import { contractionDue } from '../engine/disease';
import { applyOps, type GameOp } from '../engine/ops';
import { deFixe } from '../engine/dice.testkit';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';

type Coeur = '4e' | '5e';
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, kind: Combatant['kind'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, kind, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'heros', 5, plus);
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemi', 29);

function ouvrir(coeur: Coeur, tous: Combatant[], enCombat = true, scene: Partial<Scene> = {}): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.kind === 'heros'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Des { de?: number; choix?: string }
const jouer = (b: Banc, { de, choix }: Des = {}): void => { draineCascade(b.getState, 200, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined)); };
interface Lancer extends Des { sur?: string[]; centre?: { x: number; y: number }; rayon?: number; dr?: number; auteur?: string }
/** `auteur` lance `id`, réussi à `dr` DR, et joue ses étapes. */
function lancer(b: Banc, id: string, { sur = ['mage'], centre, rayon = 2, dr = 0, auteur = 'mage', ...des }: Lancer = {}): void {
  const qui = lu(b, auteur);
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: des.choix } as Parameters<typeof effectiveSpellOf>[0], qui, cat(b))!;
  applyCast(b.getState, b.setState, qui, sur.map((x) => lu(b, x)), spell, jet(dr), false, undefined, centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {});
  jouer(b, des);
}
/** Le Round finit et le suivant s'ouvre. */
const finDuRound = (b: Banc, des?: Des): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  jouer(b, des);
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const tourDe = (b: Banc, id: string): void => b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: s.battle!.order.indexOf(id) } }));

describe('un geste offert finit avec son Sort', () => {
  it('Flamme magique : le geste d’allumer s’éteint avec la flamme (LDB 47)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, 'flamme-magique');
    const offerts = () => gestesDesEffets(lu(b, 'mage')).length;
    expect(offerts()).toBe(1);
    for (let i = 0; i < 6; i++) finDuRound(b);
    expect(offerts()).toBe(0);
  });
});

describe('Malédiction de douleur paralysante (LDB 49 l.36-50)', () => {
  const planter = (deFocalisation: number, deResistance: number) => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'focalisation', advances: 20 }] } as never), pion('e', 'heros', 8), loin()]);
    lancer(b, 'malediction-de-douleur-paralysante', { sur: ['e'], choix: 'bras-gauche' });
    tourDe(b, 'mage');
    const [geste] = gestesDesEffets(lu(b, 'mage'));
    const jets: (string | undefined)[] = [];
    b.actions.jouerLeGesteOffert('mage', geste.id as never, 'e');
    draineCascade(b.getState, 200, (e) => {
      if (e.target == null) return undefined;
      jets.push(e.actorId);
      return jets.length === 1 ? deFocalisation : deResistance;
    }, (e) => (e.options?.some((o) => o.key === 'tete') ? 'tete' : undefined));
    return { jets, etats: [stacks(lu(b, 'e'), 'sonne') > 0, stacks(lu(b, 'e'), 'inconscient') > 0], surLui: stacks(lu(b, 'mage'), 'sonne') };
  };
  it('le lanceur teste sa Focalisation, puis la cible subit la nouvelle Localisation, Test de Résistance compris', () => {
    expect(planter(5, 96)).toEqual({ jets: ['mage', 'e'], etats: [true, true], surLui: 0 });
    expect(planter(5, 2)).toEqual({ jets: ['mage', 'e'], etats: [true, false], surLui: 0 });
    expect(planter(96, 96)).toEqual({ jets: ['mage'], etats: [false, false], surLui: 0 });
  });
});

describe('le malus que la zone laisse en la quittant', () => {
  it('`moveMod.sansCumul` : plusieurs sorties ne pèsent qu’une fois (VDM 11 l.376)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'heros', 8), loin()]);
    const poser = (sansCumul: boolean) => {
      const c = pion('x', 'ennemi', 1);
      const op = { op: 'moveMod', mod: -1, ...(sansCumul ? { sansCumul: true } : {}) } as GameOp;
      for (let i = 0; i < 3; i++) applyOps(c, [op], { source: { kind: 'sort', id: 'malediction-d-anraheir' }, now: 0, catalogue: cat(b) } as never);
      return (c.activeEffects ?? []).length;
    };
    expect([poser(false), poser(true)]).toEqual([3, 1]);
  });
});

const actif = (b: Banc) => b.getState().battle!.order[b.getState().battle!.turn];
/** La partie enregistrée puis relue. */
const relire = (b: Banc): void => { const { battle } = b.getState(); b.setState({ battle: { ...structuredClone(battle!), reachable: new Map() } }); };

describe('Distorsion temporelle (VDM 04 l.349)', () => {
  const lancee = () => {
    const b = ouvrir('4e', [pion('ami1', 'heros', 4), pion('e1', 'ennemi', 9), mage(), pion('e2', 'ennemi', 10), pion('ami2', 'heros', 6, { conditions: [{ id: 'hemorragique', value: 1 }] as never }), loin()]);
    b.setState((s) => ({ battle: { ...s.battle!, turn: 2 } }));
    lancer(b, 'distorsion-temporelle', { sur: ['ami1', 'ami2'], centre: { x: 5, y: 5 }, rayon: 20 });
    return b;
  };
  it('chaque allié joue une Action par ordre d’Initiative, sans Mouvement, puis le tour passe à qui suit le lanceur', () => {
    const b = lancee();
    const ordre: string[] = [], mouvements: number[] = [], actions: boolean[] = [];
    advanceTurn(b.getState, b.setState);
    for (let i = 0; i < 2; i++) {
      const { battle, scene, catalogue } = b.getState();
      ordre.push(actif(b)); mouvements.push(movementRemaining(battle!, lu(b, actif(b)), echelleDe(scene), catalogue)); actions.push(battle!.acted);
      relire(b);
      advanceTurn(b.getState, b.setState);
    }
    expect([ordre, mouvements, actions]).toEqual([['ami1', 'ami2'], [0, 0], [false, false]]);
    expect([actif(b), b.getState().battle!.round, b.getState().battle!.actionsImmediates]).toEqual(['e2', 1, undefined]);
  });
  it('l’Action prise, nulle autre ne s’offre, et les effets comptés au tour ne passent pas', () => {
    const b = lancee();
    applyOps(lu(b, 'ami1'), [{ op: 'actionSupplementaire', round: 1 }], { defaultDurationRounds: 3, now: 720, catalogue: cat(b) } as never);
    applyOps(lu(b, 'ami1'), [{ op: 'testMod', amount: -10, jusquALaFinDuProchainTour: true }], { auteurId: 'ami1', now: 720, catalogue: cat(b) } as never);
    const comptes = () => (lu(b, 'ami1').activeEffects ?? []).filter((e) => e.testMod === -10).length;
    const avant = comptes();
    advanceTurn(b.getState, b.setState);
    b.setState((s) => ({ battle: { ...s.battle!, acted: true } }));
    const { battle, catalogue } = b.getState();
    expect([actif(b), actionDePlusOfferte(lu(b, 'ami1'), battle!, catalogue)]).toEqual(['ami1', false]);
    advanceTurn(b.getState, b.setState);
    expect([avant, comptes()]).toEqual([1, 1]);
  });
  it('hors combat, rien ne se garde pour le combat suivant', () => {
    const b = ouvrir('4e', [mage()], false);
    lancer(b, 'distorsion-temporelle');
    expect(lu(b, 'mage').activeEffects ?? []).toEqual([]);
  });
});

describe('Vitesse de Lykos (VDM 09 l.501)', () => {
  const tue = (enCombat = true, cause: object = { genre: 'effet' }) => {
    const b = ouvrir('4e', [pion('e1', 'ennemi', 9), mage(), pion('ami', 'heros', 1), loin()], enCombat);
    lancer(b, 'vitesse-de-lykos');
    const c = lu(b, 'mage');
    c.wounds = { ...c.wounds, current: 0 };
    constaterDeces(c, cause as never, 'e1', [], cat(b));
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    return b;
  };
  it.each([[{ genre: 'effet' }], [{ genre: 'bannissement' }]])('tué par %o, il joue une Action et une seule, que nul soin ne change, puis meurt', (cause) => {
    const b = tue(true, cause);
    expect([!!lu(b, 'mage').dead, b.getState().battle!.over]).toEqual([false, null]);
    advanceTurn(b.getState, b.setState);
    expect([actif(b), b.getState().battle!.acted, lu(b, 'mage').wounds.current]).toEqual(['mage', false, 0]);
    lu(b, 'mage').wounds = blessuresDeBase(60);
    advanceTurn(b.getState, b.setState);
    expect([lu(b, 'mage').dead, lu(b, 'mage').deces?.genre, b.getState().battle?.actionsImmediates]).toEqual([true, cause.genre, undefined]);
  });
  it('hors combat, la mort est directe', () => {
    expect(lu(tue(false), 'mage').dead).toBe(true);
  });
});

type TestDeDonnee = Parameters<typeof testFlow>[0];
/** `mage` jette `test` hors combat au dé `de`, et rend son issue. */
const tester = (b: Banc, test: Partial<TestDeDonnee>, de: number) => {
  runFlow(b.getState, b.setState, testFlow({ difficulty: 'intermediaire', noSupport: true, ...test } as TestDeDonnee, EMPTY_FLOW as never, EMPTY_FLOW as never), 'Test', { heroId: 'mage' });
  imposerLesD100(de);
  b.getState().jetLancer('test');
  const { success, sl, drDeReussite } = garanti(b.getState().pendingTest, 'test', 'Test ouvert');
  b.getState().jetValider('test');
  return { success, sl, drDeReussite };
};

describe('Ruissellement (ADE3 34 l.49-55)', () => {
  it.each([[10, 'bronze', { success: true, drDeReussite: 3 }], [90, 'bronze', { success: false, sl: -4 }], [10, 'or', { success: true, drDeReussite: undefined }]] as const)(
    'Charme au dé %i envers un Statut %s', (de, tier, attendu) => {
      const b = ouvrir('4e', [mage({ career: 'agitateur', careerLevel: 4, skills: [{ id: 'charme', advances: 10 }] } as never)], false);
      lancer(b, 'ruissellement', { dr: 3 });
      expect(tester(b, { skill: { id: 'charme' }, vsStatus: { tier, standing: 1 } } as never, de)).toMatchObject(attendu);
    });
});

describe('Crise de confiance (DSLF 019 l.19)', () => {
  it('la victime n’entreprend plus aucun Test de Sociabilité, mais subit à −20 celui qu’on lui impose, puis se reprend', () => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'marchandage', advances: 10 }] } as never), pion('ami', 'heros', 6), loin()]);
    const peut = (id: string) => peutTenter(lu(b, 'mage'), { skill: { id } }, cat(b));
    lancer(b, 'crise-de-confiance', { auteur: 'ami' });
    expect(['marchandage', 'charme', 'ragot', 'intimidation', 'resistance'].map(peut)).toEqual([false, false, false, true, true]);
    expect(testValue(lu(b, 'mage'), { skill: { id: 'charme' } }, undefined, cat(b))).toBe(20);
    for (let i = 0; i < 2 * b.getState().battle!.order.length; i++) { advanceTurn(b.getState, b.setState); jouer(b); if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound'); }
    expect(peut('marchandage')).toBe(true);
  });
  it('le Test social imposé se jette malgré l’interdit, à −20', () => {
    const b = ouvrir('4e', [mage(), pion('ami', 'heros', 6)], false);
    applyOps(lu(b, 'mage'), [{ op: 'testInterdit', skill: { id: 'charme' } }], { defaultUntilTime: 9000, now: 720, catalogue: cat(b) } as never);
    expect(tester(b, { skill: { id: 'charme' } }, 10)).toMatchObject({ success: true });
  });
});

describe('Trankraft (RM 48 l.167)', () => {
  it('l’Exténué que la magie n’a pas infligé ne pèse plus, celui d’un Sort pèse encore', () => {
    const b = ouvrir('4e', [mage(), pion('sorcier', 'heros', 6), loin()]);
    const valeur = () => testValue(lu(b, 'mage'), { characteristic: 'force' }, undefined, cat(b));
    const nue = valeur();
    applyOps(lu(b, 'mage'), [{ op: 'condition', id: { id: 'extenue' } }], { now: 720, catalogue: cat(b) } as never);
    lancer(b, 'ombres-etrangleuses', { auteur: 'sorcier' });
    const avant = valeur() - nue;
    lancer(b, 'trankraft', { auteur: 'sorcier' });
    expect([stacks(lu(b, 'mage'), 'extenue'), avant, valeur() - nue]).toEqual([2, -20, -10]);
  });
});

describe('Clarté d’esprit (LDB 48 l.329)', () => {
  const PENSEES = ['intelligence', 'force-mentale', 'sociabilite', 'agilite'] as const;
  const sous = (coeur: Coeur, entrave: (b: Banc) => void) => {
    const b = ouvrir(coeur, [mage(), loin()]);
    const valeurs = () => PENSEES.map((characteristic) => testValue(lu(b, 'mage'), { characteristic }, undefined, cat(b)));
    const nues = valeurs();
    entrave(b);
    const ecarts = () => valeurs().map((v, i) => v - nues[i]!);
    const avant = ecarts();
    lancer(b, 'clarte-d-esprit');
    return { avant, apres: ecarts() };
  };
  const poser = (...ops: GameOp[]) => (b: Banc) => void applyOps(lu(b, 'mage'), ops, { defaultDurationRounds: 9, now: 720, catalogue: cat(b) } as never);
  const muter = (id: string) => (b: Banc) => { lu(b, 'mage').mutations = [structuredClone(garanti(entreeDe('mutations', id, cat(b)), id, 'mutation')) as never]; };
  it.each([
    ['un État', poser({ op: 'condition', id: { id: 'empoisonne' } } as GameOp), [-10, -10, -10, -10], [0, 0, 0, -10]],
    ['un malus à tout Test', poser({ op: 'testMod', amount: -20 } as GameOp), [-20, -20, -20, -20], [0, 0, 0, -20]],
    ['une Caractéristique baissée', poser({ op: 'charMod', characteristic: 'intelligence', mod: -10 } as GameOp), [-10, 0, 0, 0], [0, 0, 0, 0]],
    ['un bonus, qui reste', poser({ op: 'testMod', amount: 10 } as GameOp), [10, 10, 10, 10], [10, 10, 10, 10]],
    ['une mutation mentale', muter('terrible-inquietude'), [0, -10, 0, 0], [0, 0, 0, 0]],
    ['une mutation physique, qui reste', muter('tete-pointue'), [-5, 0, -10, 0], [-5, 0, -10, 0]],
  ] as const)('tait %s sur les pensées', (_quoi, entrave, avant, apres) => {
    expect(sous('4e', entrave)).toEqual({ avant, apres });
  });
});

describe('Filet d’Amyntok (LDB 48 l.353)', () => {
  it('l’Intelligence, même moindre, remplace la Résistance pour se remettre du Sonné, et pour lui seul', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'heros', 8, { characteristics: { intelligence: 20, endurance: 50, 'force-mentale': 40 } } as never), loin()]);
    const cibles = () => {
      const vues: Record<string, number | undefined> = {};
      b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
      advanceTurn(b.getState, b.setState);
      draineCascade(b.getState, 200, (e) => { if (e.actorId === 'e' && e.target != null) vues[String(e.label)] = e.target; return e.target != null ? 99 : undefined; });
      if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
      return vues;
    };
    lancer(b, 'filet-d-amyntok', { sur: ['e'] });
    applyOps(lu(b, 'e'), [{ op: 'condition', id: { id: 'empoisonne' } }], { now: 720, catalogue: cat(b) } as never);
    // Le Bonus d'Intelligence du porteur : deux Rounds tenus.
    const [, , ...remises] = [cibles(), cibles(), cibles()];
    expect(remises).toEqual([{ 'Résistance au Sonné': 10, 'Résistance à l’Empoisonné': 40 }]);
  });
});

describe('Halo purificateur (VDM 04 l.416)', () => {
  const MAGE = { skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }] } as never;
  const sous = (halo: boolean, x = 6) => {
    const b = ouvrir('4e', [mage(), pion('sorcier', 'heros', x, MAGE), pion('ennemi', 'ennemi', 25, MAGE)]);
    if (halo) lancer(b, 'halo-purificateur', { dr: 3, choix: 'bougie' });
    return b;
  };
  /** Le DR du Contre-sort du sorcier contre le Sort `spellId` de l'ennemi. */
  const contrer = (b: Banc, spellId: string): number => {
    b.setState({ pendingCascade: null, pendingCast: { casterId: 'ennemi', targetId: 'mage', spellId, missile: false, result: null } as never });
    openCastCascade(b.getState, b.setState, lu(b, 'ennemi'));
    b.setState({ pendingCast: { ...b.getState().pendingCast!, result: jet(2) } });
    sortirDeLHote(b.getState, b.setState, { pendingCast: { ...b.getState().pendingCast! } }, () => pousserLeContreSort(b.getState, b.setState, [lu(b, 'sorcier')]));
    const etape = () => { const p = b.getState().pendingCascade!; return p.participants[p.cursor]; };
    b.getState().jetRegler('cascade', 'choix', 'solo', etape().id);
    b.getState().jetValider('cascade');
    imposerLesD100(30);
    b.getState().jetLancer('cascadeEnBande', 'sorcier');
    return garanti((etape().participants![0].result as { sl: number } | null)?.sl, 'sorcier', 'DR du Contre-sort');
  };
  it.each([['sang-bouillant', 0], ['reanimation', 3], ['explosion-de-corruption', 3]] as const)('contre %s, le sorcier dans la lumière gagne %i DR', (sort, plus) => {
    expect(contrer(sous(true), sort) - contrer(sous(false), sort)).toBe(plus);
  });
  it('hors de la lumière, rien ; et la dissipation d’un Sort qui dure en profite aussi', () => {
    expect(contrer(sous(true, 18), 'reanimation')).toBe(contrer(sous(false, 18), 'reanimation'));
    const dissiper = (halo: boolean, spellId: string) => {
      const b = sous(halo);
      const etape = garanti(etapeDeDissipation(b.getState, lu(b, 'sorcier'), { spellId, casterId: 'ennemi', label: spellId, ni: 30 } as never), spellId, 'étape');
      return rollBatchParticipant({ ...etape, id: 'sorcier' } as never, deFixe(30), undefined, cat(b)).sl;
    };
    expect([dissiper(true, 'reanimation') - dissiper(false, 'reanimation'), dissiper(true, 'sang-bouillant') - dissiper(false, 'sang-bouillant')]).toEqual([3, 0]);
  });
});

describe('Serrez les rangs (DSLF 024 l.43)', () => {
  it.each([[8, 2], [9, 2], [10, 3], [23, 4]] as const)('%i présents donnent +%i DR, les adversaires hors du compte', (n, dr) => {
    const foule = Array.from({ length: n }, (_, i) => pion(`p${i}`, 'pnj' as never, 6 + (i % 20), { pos: { x: 6 + (i % 20), y: 3 + Math.floor(i / 20) } } as never));
    const b = ouvrir('4e', [mage(), ...foule, loin()]);
    lancer(b, 'serrez-les-rangs');
    expect(['resistance', 'calme'].map((id) => lu(b, 'mage').activeEffects?.flatMap((e) => e.drBonus ?? []).find((d) => 'skill' in d && d.skill?.id === id)?.bonus)).toEqual([dr, dr]);
  });
});

describe('Sang corrosif (CRB 070 l.475)', () => {
  it('purgé, le sang tue poux et puces avant qu’ils transmettent leur maladie, un Bonus d’Endurance d’heures', () => {
    const b = ouvrir('5e', [mage()], false);
    const exposer = () => ['poux', 'peste-noire', 'courante-galopante'].map((id) => contractionDue(lu(b, 'mage'), id, cat(b)));
    expect(exposer()).toEqual([true, true, true]);
    lancer(b, 'sang-corrosif', { choix: 'non' });
    expect(exposer()).toEqual([false, false, true]);
    expect(lu(b, 'mage').activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'clock', until: 720 + 3 * 60 }]);
  });
});

describe.each(['4e', '5e'] as const)('Bénédiction de Conscience (LDB 41 l.76 ; CRB 066 l.77) — %s', (coeur) => {
  const benie = (enCombat = false) => {
    const b = ouvrir(coeur, [mage({ skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 30 }], spells: ['benediction-de-charisme'], talents: [{ talentId: 'beni', spec: 'sigmar', times: 1 }] } as never), pion('ami', 'heros', 6), pion('autre', 'heros', 7), loin()], enCombat);
    lancer(b, 'benediction-de-conscience', { auteur: 'ami' });
    return b;
  };
  const etape = (b: Banc) => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
  const PECHER = { kind: 'choix', invite: 'Voler le tronc ?', options: [
    { id: 'oui', label: 'Oui', flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'sinMod', amount: 1 }, { op: 'condition', id: { id: 'extenue' } }] } }] } },
    { id: 'non', label: 'Non' },
  ] } as never;
  const pecher = (b: Banc, de: number) => {
    runFlow(b.getState, b.setState, PECHER, 'Tronc', { heroId: 'mage' });
    imposerLesD100(de);
    const etapes = draineCascade(b.getState, 200, undefined, (e) => (e.options?.length ? 'oui' : undefined));
    return { teste: etapes.some((genre) => genre !== 'choixDeFlux'), peche: lu(b, 'mage').sinPoints ?? 0, acte: stacks(lu(b, 'mage'), 'extenue') };
  };
  const sansAction = (b: Banc) => !!conditionGating(lu(b, 'mage'), cat(b)).noAction;
  it.each([[99, 0], [10, 1]] as const)('pécher au dé %i : l’acte et son Péché, %i fois', (de, n) => {
    expect(pecher(benie(), de)).toEqual({ teste: true, peche: n, acte: n });
  });
  it.each([
    ['un Péché posé tout droit', { kind: 'effet', effet: { type: 'giveSin', amount: 1 } }],
    ['un Test dont l’échec vaut un Péché', { kind: 'test', test: { characteristic: 'agilite', difficulty: 'intermediaire', noSupport: true }, reussite: { kind: 'effet', effet: { type: 'giveSin', amount: 1 } }, echec: { kind: 'effet', effet: { type: 'giveSin', amount: 1 } } }],
  ])('hors de tout choix, %s attend son Test, une fois pour l’acte', (_quoi, flow) => {
    const jouerA = (b: Banc, de: number) => {
      runFlow(b.getState, b.setState, flow as never, 'Tronc');
      let tests = 0;
      while (b.getState().pendingTest && tests < 5) { tests++; imposerLesD100(de); b.getState().jetLancer('test'); b.getState().jetValider('test'); }
      return [tests, lu(b, 'mage').sinPoints ?? 0];
    };
    const nus = flow.kind === 'test' ? 1 : 0;
    expect(jouerA(benie(), 10)).toEqual([nus + 1, 1]);
    expect(jouerA(benie(), 99)).toEqual([1, 0]);
    expect(jouerA(ouvrir(coeur, [mage({ skills: [{ id: 'priere', advances: 5 }] } as never), loin()], false), 99)).toEqual([nus, 1]);
  });
  it('sans la Bénédiction, aucun Test', () => {
    expect(pecher(ouvrir(coeur, [mage(), loin()], false), 99)).toEqual({ teste: false, peche: 1, acte: 1 });
  });
  const prier = (cible: string) => {
    const b = benie(true);
    lu(b, 'mage').prieresDeRencontre = { 'benediction-de-charisme': ['ami'] };
    castSpell(b.getState, b.setState, lu(b, 'mage'), lu(b, cible), 'benediction-de-charisme');
    return b;
  };
  it.each([[99, null], [10, 'incantation']] as const)('la Prière répétée au dé %i : %s', (de, suite) => {
    const b = prier('ami');
    expect(etape(b)?.kind).toBe('testAvantLePeche');
    imposerLesD100(de);
    b.getState().jetLancer('cascade');
    b.getState().jetValider('cascade');
    expect([b.getState().pendingCast?.spellId ?? null, etape(b)?.kind ?? null]).toEqual([suite && 'benediction-de-charisme', suite]);
    expect(lu(b, 'mage').sinPoints ?? 0).toBe(0);
    // LDB 41 l.76 ; CRB 066 l.77
    expect(sansAction(b)).toBe(de === 99 && coeur === '4e');
    jouer(b);
    finDuRound(b);
    expect(sansAction(b)).toBe(false);
  });
  it('hors combat, l’échec ne laisse que l’acte injoué', () => {
    const b = benie();
    pecher(b, 99);
    expect(sansAction(b)).toBe(false);
  });
  it('une cible neuve ne demande rien ; la cible déjà priée qu’ajoute la Surincantation, si', () => {
    const b = prier('autre');
    expect(etape(b)?.kind).toBe('incantation');
    b.setState({ pendingCast: { ...b.getState().pendingCast!, result: jet(4), extraTargetIds: ['ami'] } });
    b.getState().jetValider('incantation');
    expect(etape(b)?.kind).toBe('testAvantLePeche');
    imposerLesD100(99);
    b.getState().jetLancer('cascade');
    b.getState().jetValider('cascade');
    expect(b.getState().pendingCast).toMatchObject({ targetId: 'autre', extraTargetIds: [] });
  });
});

describe('Cœur du loup (PDTC 35 l.23)', () => {
  const intimide = (beni: boolean, camp: 'heros' | 'ennemi') => {
    const b = ouvrir('4e', [mage({ characteristics: { force: 90, endurance: 30, 'force-mentale': 40 } } as never), pion('ami', camp, 7), pion('brute', camp === 'heros' ? 'ennemi' : 'heros', 8, { characteristics: { force: 90, 'force-mentale': 5 } } as never), loin()]);
    if (beni) lancer(b, 'courage-du-loup', { sur: ['ami'] });
    return b;
  };
  it.each([[false, false], [true, true]] as const)('l’adversaire béni (%s) l’emporte d’office sur l’Intimidation, sans dé qui compte', (beni, dOffice) => {
    const b = intimide(beni, 'ennemi');
    imposerLesD100(98);
    startIntimider(b.getState, b.setState, lu(b, 'mage'), 'intimider', 'ami');
    const etape = garanti(b.getState().pendingCascade?.participants[0], 'intimider', 'étape');
    expect(!!etape.meta?.opposed?.aT.dOffice).toBe(dOffice);
    imposerLesD100(1);
    b.getState().jetLancer('cascade');
    expect((b.getState().pendingCascade!.participants[0].result as { success: boolean }).success).toBe(!dOffice);
  });
  it.each([[false, 'sansIssueOfferte'], [true, null]] as const)('le héros béni (%s) décide sa réussite contre l’Intimidation', (beni, ferme) => {
    const b = intimide(beni, 'heros');
    startIntimider(b.getState, b.setState, lu(b, 'brute'), 'intimider', 'ami');
    const { id, competenceAdverse } = garanti(b.getState().pendingCascade?.participants[0], 'defense', 'étape');
    expect(competenceAdverse).toBe('intimidation');
    imposerLesD100(99);
    b.getState().jetLancer('cascade', id);
    b.getState().jetDeciderLIssue('cascade', 'reussite', id);
    expect((b.getState().pendingCascade!.participants[0].result as { success: boolean }).success).toBe(ferme === null);
    imposerLesD100(1);
    b.getState().jetValider('cascade');
    b.jusquA((s) => !s.pendingCascade);
    expect((lu(b, 'ami').psychState ?? []).some((p) => p.type === 'peur')).toBe(!beni);
  });
});

describe('Libère ton esprit (DSLF 024 l.27)', () => {
  /** `auteur` use de `competence` sur la cible bénie, de Statut argent 2 ; subit-elle son effet, au pire dé de la cible ? */
  const subit = (competence: string, tier: 'or' | 'bronze' | 'argent', beni = true) => {
    const bati = catalogueDuBanc(SANS_DEROUTE);
    const { career, careerLevel, activeEffects } = auStatut({ tier: 'argent', standing: 2 }, bati);
    const haut = auStatut({ tier, standing: 2 }, bati);
    const b = ouvrir('4e', [mage(), pion('cible', 'ennemi', 7, { career, careerLevel, activeEffects } as never), pion('noble', 'ennemi', 8, { career: haut.career, careerLevel: haut.careerLevel, activeEffects: haut.activeEffects } as never), loin()]);
    if (beni) lancer(b, 'libere-ton-esprit', { sur: ['cible'] });
    imposerLesD100(1, 98);
    runCombatFlow({ get: b.getState, set: b.setState, target: lu(b, 'cible'), caster: lu(b, 'noble'), label: 'Ordre', opsCtx: { now: 720, auteurId: 'noble', catalogue: cat(b) } } as never,
      testFlow({ skill: { id: 'calme' }, difficulty: 'intermediaire', opposed: { attacker: 'sociabilite', attackerSkill: { id: competence } } } as never, EMPTY_FLOW as never,
        { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' } }] } } as never));
    return stacks(lu(b, 'cible'), 'extenue') > 0;
  };
  it.each([['charme', 'or', false], ['commandement', 'or', false], ['commandement', 'argent', true], ['charme', 'bronze', true], ['intimidation', 'or', true]] as const)('%s d’un Statut %s : subi, %s', (competence, tier, attendu) => {
    expect(subit(competence, tier)).toBe(attendu);
    expect(subit(competence, tier, false)).toBe(true);
  });
});
