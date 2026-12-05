/**
 * #5876 — chaque geste du combat se lit sur sa ligne : elle nomme son entité (`entiteDeLaLigne`) et porte son auteur
 * (`actorId`), d'où la partie tire sa vignette (`capter`). Une famille de sites par cas : la sortie d'une action du joueur
 * (`finishPlayerAction`), une action du joueur écrite au journal (`evDAction`), le tour de l'IA (libération d'un État,
 * mise en selle), la ligne d'une Psychologie, l'effet déclenché d'un trait, la Fuite, la Charge, l’attaque gratuite d’un
 * talent et le choix d'une munition. Les entités que le
 * test nomme sont des fixtures posées au catalogue de la partie, ou les ids d'actions que le code joue.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { approachFearTrigger, declarerLaCharge, finishPlayerAction, resolveFreeAttacks, runEnemyAI } from './combatFlow';
import { entiteDeLaLigne } from './combatLog';
import { heroDuDuel, ouvrirLeCombat } from './combatDeTest.testkit';
import { deDeCombat, franchirLeRound } from './ouvertureDuTour.testkit';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { ligneDeTexte } from '../engine/journal';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import type { Combatant, EffectSource } from '../engine/types';

/** Les fixtures du catalogue : une action de libération, un trait qui fait perdre son tour à l'échec d'un Test
 *  d'Intelligence au début du Round, un talent qui accorde une attaque gratuite quand son porteur touche, un trait qui
 *  fait de son porteur une monture. */
const LIBERATION = 'liberation-de-la-fixture-5876';
const TRAIT = 'trait-de-la-fixture-5876';
const TALENT = 'talent-de-la-fixture-5876';
const MONTURE = 'monture-de-la-fixture-5876';
const SOURCE = { book: 'livre-de-base', page: 1 };

function catalogueDesGestes() {
  const base = livreDe(catalogueDuBanc(SANS_DEROUTE));
  return catalogueDeTest({
    ...base,
    // La libération de l'Empêtré est celle de la fixture : celle de la base se retire.
    'actions.json': [...(base['actions.json'] ?? []).filter((a) => !(a.run === 'seRemettreDeLEtat' && a.rule?.id === 'empetre')), { id: LIBERATION, type: 'actions', label: 'Libération de la fixture', run: 'seRemettreDeLEtat', rule: { id: 'empetre', type: 'etat' }, rendu: null }] as never,
    'traits.json': [...(base['traits.json'] ?? []), {
      id: TRAIT, type: 'traits', label: 'Trait de la fixture', desc: 'Texte.', source: SOURCE, rendu: null,
      effects: [{ trigger: 'onRoundStart', on: 'soi', flow: {
        kind: 'test', test: { characteristic: 'intelligence', difficulty: 'facile', label: 'Trait de la fixture' },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } },
      } }],
    }, { id: MONTURE, type: 'traits', label: 'Monture de la fixture', desc: 'Texte.', source: SOURCE, capabilities: { monture: true } }] as never,
    'talents.json': [...(base['talents.json'] ?? []), {
      id: TALENT, type: 'talents', label: 'Talent de la fixture', desc: 'Texte.', source: SOURCE, max: null, test: null, specs: [], rendu: null,
      effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } }],
    }] as never,
  });
}

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDesGestes() }); });
afterEach(() => setCadence('manuel'));

const g = () => banc.getState();
/** Les lignes du journal de combat qui nomment leur entité : leur auteur et cette entité. */
const gestes = (depuis = 0) => g().battle!.log.slice(depuis).flatMap((l) => {
  const entite = entiteDeLaLigne(l);
  return entite ? [[l.actorId, entite] as const] : [];
});
const action = (id: string): EffectSource => ({ kind: 'action', id });

const combattant = (over: Partial<Combatant> & { id: string }): Combatant => combattantDeTest({
  kind: 'heros', label: over.id, conditions: [], skills: [], wounds: blessuresDeBase(12), psychState: [], engagedWith: [], ...over,
});

/** Un combat posé à la main : `actif` joue, dans une scène vide. */
function poser(combatants: Combatant[], actif: string): void {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: [], pendingCascade: null, pendingLogQueue: [], pendingStateRecovery: null,
    scene: { id: 's', label: '', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never,
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(actif), round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
}

/** Le duel de fixture ouvert au banc, le héros et l'ennemi au contact. */
function duel(): { H: Combatant; E: Combatant } {
  ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
  const b = g().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  const [E, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
  for (const m of autres) m.dead = true;
  H.pos = { x: 4, y: 4 };
  E.pos = { x: 5, y: 4 };
  H.engagedWith = [E.id];
  E.engagedWith = [H.id];
  banc.setState({ battle: { ...b } });
  return { H, E };
}

describe('#5876 — la ligne d’un geste nomme son entité et porte son auteur', () => {
  it('la sortie d’une action du joueur (`finishPlayerAction`) nomme son action', () => {
    poser([combattant({ id: 'h' })], 'h');
    finishPlayerAction(g, banc.setState, { auteur: 'h', action: 'aspersion' }, [ligneDeTexte('Geste.')], 'detail');
    expect(gestes()).toEqual([['h', action('aspersion')]]);
  });

  it('une action du joueur écrite au journal (`evDAction`) nomme son action', () => {
    poser([combattant({ id: 'h' })], 'h');
    g().prendreLaDefensive();
    expect(gestes()).toEqual([['h', action('defensive')]]);
  });

  it('au tour de l’IA, la libération d’un État nomme l’action que le catalogue lui donne', () => {
    seedBattleRng(1);
    const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never;
    const src = combattant({ id: 'h', pos: { x: 9, y: 9 }, weapons: arme });
    const foe = combattant({ id: 'e', kind: 'ennemi', pos: { x: 5, y: 5 }, movement: 0, weapons: arme, conditions: [{ id: 'empetre', value: 1, sourceId: 'h' }] as never });
    poser([foe, src], 'e');
    runEnemyAI(g, banc.setState, 'e');
    banc.abandonner();
    expect(gestes()).toEqual([['e', action(LIBERATION)]]);
  });

  it('au tour de l’IA, la mise en selle nomme son action', () => {
    seedBattleRng(1);
    const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never;
    const h = combattant({ id: 'h', pos: { x: 10, y: 10 }, weapons: arme });
    const e = combattant({ id: 'e', kind: 'ennemi', pos: { x: 5, y: 5 }, weapons: arme });
    const m = combattant({ id: 'm', kind: 'ennemi', pos: { x: 6, y: 5 }, traits: [{ id: MONTURE }], mountable: true });
    poser([e, m, h], 'e');
    runEnemyAI(g, banc.setState, 'e');
    banc.abandonner();
    expect(gestes().slice(0, 1)).toEqual([['e', action('mise-en-selle')]]);
  });

  it('un Test de Psychologie joué sans fenêtre nomme sa Psychologie', () => {
    setCadence('auto');
    seedBattleRng(1);
    const h = combattant({ id: 'h', pos: { x: 5, y: 5 }, characteristics: { 'force-mentale': 1 } as never, psychState: [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 0 }] });
    const e = combattant({ id: 'e', kind: 'ennemi', pos: { x: 6, y: 5 } });
    poser([h, e], 'e');
    approachFearTrigger(g, banc.setState, e, { x: 9, y: 5 });
    // Le jet et sa conséquence nomment chacun la Peur.
    expect([...new Set(gestes().map((x) => JSON.stringify(x)))]).toEqual([JSON.stringify(['h', { kind: 'psychologie', id: 'peur' }])]);
  });

  it('en cadence manuelle, la Peur d’approche d’un héros, jouée dans sa fenêtre, nomme sa Psychologie', () => {
    seedBattleRng(1);
    const h = combattant({ id: 'h', pos: { x: 5, y: 5 }, characteristics: { 'force-mentale': 1 } as never, psychState: [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 0 }] });
    const e = combattant({ id: 'e', kind: 'ennemi', pos: { x: 6, y: 5 } });
    poser([h, e], 'e');
    approachFearTrigger(g, banc.setState, e, { x: 9, y: 5 });
    expect(g().battle!.log, 'aucune ligne avant la fenêtre').toEqual([]);
    g().jetLancer('cascadeEnBande', 'h');
    g().jetImposerLeResultat('cascadeEnBande', 99, 'h');
    g().jetValider('cascade');
    expect([...new Set(gestes().map((x) => JSON.stringify(x)))]).toEqual([JSON.stringify(['h', { kind: 'psychologie', id: 'peur' }])]);
  });

  it('l’entrée en Frénésie de l’IA rend un seul geste, la Frénésie', () => {
    poser([combattant({ id: 'e', kind: 'ennemi', pos: { x: 5, y: 5 } }), combattant({ id: 'h', pos: { x: 6, y: 5 } })], 'e');
    banc.setState({ pendingFrenzy: { combatantId: 'e', result: { success: true, roll: 5, target: 50, sl: 4 } } as never });
    g().jetValider('frenesie');
    expect(gestes().length, 'le jet et la pose').toBe(2);
    expect([...new Set(gestes().map((x) => JSON.stringify(x)))]).toEqual([JSON.stringify(['e', action('frenesie')])]);
  });

  it('l’effet déclenché d’un trait joué sans fenêtre nomme son trait, à son porteur', () => {
    seedBattleRng(11);
    const { E } = duel();
    E.traits = [{ id: TRAIT }];
    const avant = g().battle!.log.length;
    deDeCombat(100);
    franchirLeRound(banc, [E.id]);
    expect(gestes(avant).filter(([, entite]) => entite.kind === 'trait')).toEqual([[E.id, { kind: 'trait', id: TRAIT }], [E.id, { kind: 'trait', id: TRAIT }]]);
  });

  it('la Fuite nomme le désengagement, au fuyard', () => {
    const { H, E } = duel();
    E.characteristics['capacite-de-combat'] = 90;
    H.wounds = blessuresDeBase(40, 40, H);
    banc.setState({ pendingDisengage: { moverId: H.id, foeId: E.id, canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } });
    const avant = g().battle!.log.length;
    g().jetRegler('desengagement', 'fuir', true);
    g().jetLancer('fuite', H.id);
    g().jetValider('fuite');
    expect(gestes(avant).filter(([, entite]) => entite.kind === 'action')).toEqual([[H.id, action('desengagement')]]);
  });

  it('l’attaque gratuite qu’accorde un talent nomme son talent, à son porteur, avant la frappe', () => {
    const { H, E } = duel();
    H.talents = [{ talentId: TALENT, times: 1 }] as never;
    const avant = g().battle!.log.length;
    resolveFreeAttacks(g, banc.setState, H, 'onHit', E);
    expect(gestes(avant).slice(0, 1)).toEqual([[H.id, { kind: 'talent', id: TALENT }]]);
  });

  it('le choix d’une munition nomme son action, au tireur', () => {
    const arc = [{ uid: 'arc', label: 'Arc', type: 'distance', subType: 'arc', damage: { plusBF: false, flat: 3 }, range: 50, qualities: [] }] as never;
    const fleches = [{ uid: 'fleches', label: 'Flèches', kind: 'ammo', subType: 'arc', qty: 10, qualities: [], enc: 0, equipped: false }] as never;
    poser([combattant({ id: 'h', weapons: arc, items: fleches })], 'h');
    g().approvisionnerLArme('fleches', 'arc');
    expect(gestes()).toEqual([['h', action('munition')]]);
  });

  it('l’attaque gratuite qu’un talent n’accorde pas (cible hors de combat) ne rend ni geste ni ligne', () => {
    const { H, E } = duel();
    H.talents = [{ talentId: TALENT, times: 1 }] as never;
    E.dead = true;
    const avant = g().battle!.log.length;
    resolveFreeAttacks(g, banc.setState, H, 'onHit', E);
    expect(g().battle!.log.slice(avant)).toEqual([]);
  });

  it('la Charge nomme la charge, au chargeur', () => {
    const { H, E } = duel();
    const avant = g().battle!.log.length;
    declarerLaCharge(g, banc.setState, H, E, 0);
    expect(gestes(avant).slice(0, 1)).toEqual([[H.id, action('charge')]]);
  });
});
