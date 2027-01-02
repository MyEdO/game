/**
 * #5876 — chaque geste du combat se lit sur sa ligne : elle nomme son entité (`entiteDeLaLigne`) et porte son auteur
 * (`actorId`), d'où la partie tire sa vignette (`capter`). Une famille de sites par cas : la sortie d'une action du joueur
 * (`finishPlayerAction`), une action du joueur écrite au journal (`evDAction`), le tour de l'IA (libération d'un État,
 * mise en selle, Frénésie, recharge, dissipation, Distraire : le jet et la conséquence de l'étape), la ligne d'une Psychologie, l'effet déclenché d'un trait, la Fuite, la Charge, l’attaque gratuite d’un
 * talent et le choix d'une munition. Les entités que le
 * test nomme sont des fixtures posées au catalogue de la partie, ou les ids d'actions que le code joue.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { approachFearTrigger } from './combat/tourPilote';
import { declarerLaCharge, resolveFreeAttacks } from './combat/gratuites';
import { ouvertureDeLaDissipation } from './combat/contreSort';
import { etapeDeFrenesie } from './combat/etapes';
import { finishPlayerAction } from './combat/finDeCombat';
import { runEnemyAI } from './combat/tourDeLIA';
import { ouvrirLEtape } from './rollSeam';
import { entiteDeLaLigne } from './combatLog';
import { heroDuDuel, ouvrirLeCombat, poser } from './combatDeTest.testkit';
import { deDeCombat, franchirLeRound } from './ouvertureDuTour.testkit';
import { draineCascade } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { entreeDeNarration } from '../engine/journal';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, EffectSource, ItemInstance } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { startDisengage } from './rompreLeContact';
import { prendreLaVoie } from './rompreLeContact.testkit';
import { poserLesBlessures } from '../engine/characteristics';

/** Les fixtures du catalogue : une action de libération, un trait qui fait perdre son tour à l'échec d'un Test
 *  d'Intelligence au début du Round, un talent qui accorde une attaque gratuite quand son porteur touche, un trait qui
 *  fait de son porteur une monture. */
const LIBERATION = 'liberation';
const TRAIT = 'trait-de-la-fixture-5876';
const TALENT = 'talent-de-la-fixture-5876';
const MONTURE = 'monture-de-la-fixture-5876';
const DISTRAIRE = 'distraire-de-la-fixture-5876';
const SOURCE = { book: 'livre-de-base', page: 1 };
/** Les actions dont le test du coût joue l'étape, à leur `coutAction` déclaré : les étapes les nomment par leur id. */
const ACTIONS_JOUEES = [
  { id: 'frenesie', type: 'actions', label: 'Frénésie', surface: 'situation', gate: ['frenesie-possible', 'action-libre'], run: 'entrerEnFrenesie', coutAction: 'action', rule: { id: 'frenesie', type: 'talent' }, rendu: null },
  { id: 'dissipation-sort', type: 'actions', label: 'Dissiper ce sort', surface: 'gestes', gate: 'action-libre-hors-frenesie', run: 'dissiperLeSort', candidates: 'sorts-a-dissiper', coutAction: 'action', rule: { id: 'dissipation', type: 'regle' }, rendu: null },
  { id: 'rechargement', type: 'actions', label: 'Recharger', surface: 'situation', gate: ['action-libre-hors-frenesie', 'arme-a-recharger'], run: 'rechargerLArme', candidates: 'armes-a-recharge', coutAction: 'action', rule: { id: 'recharge', type: 'quality' }, rendu: null },
  { id: LIBERATION, type: 'actions', label: 'Libération de la fixture', surface: 'situation', gate: ['action-libre', 'etat-porte', 'etat-recuperable-par-test', 'remede-atteignable'], run: 'seRemettre', coutAction: 'action', rule: { id: 'empetre', type: 'etat' }, rendu: null },
  { id: 'distraire', type: 'actions', label: 'Distraire', surface: 'situation', gate: ['ruse-connue', 'mouvement-intact', 'hors-verrou-d-etat', 'ruse-cible-eligible'], run: 'tenterUneRuse', coutAction: 'mouvement', rule: { id: DISTRAIRE, type: 'talent' }, rendu: null },
] as const;

function catalogueDesGestes() {
  const base = livreDe(catalogueDuBanc(SANS_DEROUTE));
  const jouees: readonly string[] = ACTIONS_JOUEES.map((a) => a.id);
  const actions = (base['actions.json'] ?? []).filter((action) =>
    !jouees.includes(action.id) && !(action.run === 'seRemettre' && action.rule?.id === 'empetre'));
  return catalogueDeTest({
    ...base,
    'actions.json': [...actions, ...ACTIONS_JOUEES] as never,
    'traits.json': [...(base['traits.json'] ?? []), {
      id: TRAIT, type: 'traits', label: 'Trait de la fixture', desc: 'Texte.', source: SOURCE, rendu: null,
      effects: [{ trigger: 'onRoundStart', on: 'soi', flow: {
        kind: 'test', test: { characteristic: 'intelligence', difficulty: 'facile', label: 'Trait de la fixture' },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } },
      } }],
    }, { id: MONTURE, type: 'traits', label: 'Monture de la fixture', desc: 'Texte.', source: SOURCE, capabilities: { monture: true } }] as never,
    'talents.json': [...(base['talents.json'] ?? []), {
      id: TALENT, type: 'talents', label: 'Talent de la fixture', desc: 'Texte.', source: SOURCE, max: null, specs: [], rendu: null,
      effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } }],
    }, {
      id: DISTRAIRE, type: 'talents', label: 'Distraire de la fixture', desc: 'Texte.', source: SOURCE, max: 1, specs: [], rendu: null,
      combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'calme' } } },
      effects: [{ trigger: 'onRuse', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetDurable', effet: 'distrait', durationRounds: 2 }] } } }],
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
  camp: 'groupe', label: over.id, conditions: [], skills: [], wounds: blessuresDeBase(12), psychState: [], engagedWith: [], ...over,
});

/** Le duel de fixture ouvert au banc, le héros et l'ennemi au contact. */
function duel(): { H: Combatant; E: Combatant } {
  ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  for (const m of autres) m.dead = true;
  H.pos = { x: 4, y: 4 };
  E.pos = { x: 5, y: 4 };
  H.engagedWith = [E.id];
  E.engagedWith = [H.id];
  banc.setState({ battle: { ...b } });
  return { H, E };
}

/** De quoi charger l'arbalète. */
const CARREAUX: ItemInstance[] = [{ uid: 'carreaux', kind: 'ammo', label: 'Carreaux', subType: 'arbalete', qty: 5, qualities: [], enc: 0, equipped: false }];

describe('#5876 — la ligne d’un geste nomme son entité et porte son auteur', () => {
  it('la sortie d’une action du joueur (`finishPlayerAction`) nomme son action', () => {
    poser(banc, [combattant({ id: 'h' })], 'h');
    finishPlayerAction(g, banc.setState, { auteur: 'h', action: 'aspersion' }, [entreeDeNarration(fixtureText('Geste.'))], 'detail');
    expect(gestes()).toEqual([['h', action('aspersion')]]);
  });

  it('une action du joueur écrite au journal (`evDAction`) nomme son action', () => {
    poser(banc, [combattant({ id: 'h' })], 'h');
    g().prendreLaDefensive();
    expect(gestes()).toEqual([['h', action('defensive')]]);
  });

  it('au tour de l’IA, la libération d’un État nomme l’action que le catalogue lui donne', () => {
    seedBattleRng(1);
    const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never;
    const src = combattant({ id: 'h', pos: { x: 9, y: 9 }, weapons: arme });
    const foe = combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, weapons: arme, conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'h' } }] }] as never });
    poser(banc, [foe, src], 'e');
    runEnemyAI(g, banc.setState, 'e');
    const [adverse] = g().pendingCascade!.participants;
    expect([adverse.kind, adverse.actorId, adverse.result]).toEqual(['adverseDuTestOppose', 'h', null]);
    g().jetLancer('cascade', adverse.id);
    g().jetValider('cascade');
    banc.abandonner();
    expect(gestes(), 'le jet, l’élan du Test opposé et la libération').toEqual([['e', action(LIBERATION)], ['e', action(LIBERATION)], ['e', action(LIBERATION)]]);
  });

  it('au tour de l’IA, la mise en selle nomme son action', () => {
    seedBattleRng(1);
    const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never;
    const h = combattant({ id: 'h', pos: { x: 10, y: 10 }, weapons: arme });
    const e = combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, weapons: arme });
    const m = combattant({ id: 'm', camp: 'ennemis', pos: { x: 6, y: 5 }, traits: [{ id: MONTURE }], mountable: true });
    poser(banc, [e, m, h], 'e');
    runEnemyAI(g, banc.setState, 'e');
    banc.abandonner();
    expect(gestes().slice(0, 1)).toEqual([['e', action('mise-en-selle')]]);
  });

  it('un Test de Psychologie joué sans fenêtre nomme sa Psychologie', () => {
    setCadence('auto');
    seedBattleRng(1);
    const h = combattant({ id: 'h', pos: { x: 5, y: 5 }, characteristics: { 'force-mentale': 1 } as never, psychState: [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 0 }] });
    const e = combattant({ id: 'e', camp: 'ennemis', pos: { x: 6, y: 5 } });
    poser(banc, [h, e], 'e');
    approachFearTrigger(g, banc.setState, e, { x: 9, y: 5 });
    // Le jet et sa conséquence nomment chacun la Peur.
    expect([...new Set(gestes().map((x) => JSON.stringify(x)))]).toEqual([JSON.stringify(['h', { kind: 'psychologie', id: 'peur' }])]);
  });

  it('en cadence manuelle, la Peur d’approche d’un héros, jouée dans sa fenêtre, nomme sa Psychologie', () => {
    seedBattleRng(1);
    const h = combattant({ id: 'h', pos: { x: 5, y: 5 }, characteristics: { 'force-mentale': 1 } as never, psychState: [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 0 }] });
    const e = combattant({ id: 'e', camp: 'ennemis', pos: { x: 6, y: 5 } });
    poser(banc, [h, e], 'e');
    approachFearTrigger(g, banc.setState, e, { x: 9, y: 5 });
    expect(g().battle!.log, 'aucune ligne avant la fenêtre').toEqual([]);
    g().jetLancer('cascadeEnBande', 'h');
    g().jetImposerLeResultat('cascadeEnBande', 99, 'h');
    g().jetValider('cascade');
    expect([...new Set(gestes().map((x) => JSON.stringify(x)))]).toEqual([JSON.stringify(['h', { kind: 'psychologie', id: 'peur' }])]);
  });

  it('l’entrée en Frénésie de l’IA nomme la Frénésie sur son jet et sur sa pose', () => {
    poser(banc, [combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 } }), combattant({ id: 'h', pos: { x: 6, y: 5 } })], 'e');
    deDeCombat(5);
    ouvrirLEtape(g, banc.setState, etapeDeFrenesie(g, g().battle!.combatants.find((c) => c.id === 'e')!)!, fixtureText('Frénésie'));
    expect(gestes(), 'le jet et la pose de la Frénésie').toEqual([['e', action('frenesie')], ['e', action('frenesie')]]);
  });

  it('au tour de l’IA, la recharge nomme le rechargement sur son jet et sur son cumul', () => {
    const arbalete = [{ uid: 'arb', label: 'Arbalète', type: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 9 }, range: 100, qualities: [{ id: 'recharge', value: 3 }], reload: 3, loaded: false, reloadProgress: 0 }] as never;
    poser(banc, [combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, weapons: arbalete, items: CARREAUX }), combattant({ id: 'h', pos: { x: 9, y: 9 } })], 'e');
    deDeCombat(5);
    runEnemyAI(g, banc.setState, 'e');
    banc.abandonner();
    expect(gestes(), 'le jet et la recharge').toEqual([['e', action('rechargement')], ['e', action('rechargement')]]);
  });

  it('au tour de l’IA, Distraire nomme l’action `distraire` sur son jet (LDB 10 l.362)', () => {
    const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never;
    const e = combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, weapons: arme, talents: [{ talentId: DISTRAIRE, times: 1 }] as never, skills: [{ id: 'athletisme', advances: 0 }] as never });
    const h = combattant({ id: 'h', pos: { x: 6, y: 5 }, weapons: arme, advantage: elanFixe(2) });
    poser(banc, [e, h], 'e');
    deDeCombat(5);
    runEnemyAI(g, banc.setState, 'e');
    const [adverse] = g().pendingCascade!.participants;
    expect([adverse.kind, adverse.actorId, adverse.result]).toEqual(['adverseDuTestOppose', 'h', null]);
    g().jetLancer('cascade', adverse.id);
    g().jetValider('cascade');
    banc.jusquA((st) => st.battle!.log.length > 0);
    banc.abandonner();
    expect(gestes(), 'le jet du Distraire, à égalité : aucune conséquence à nommer').toEqual([['e', action('distraire')]]);
  });

  it('la dissipation de l’IA nomme la dissipation sur son jet et sur son cumul', () => {
    const langue = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }] as never;
    const maudit = combattant({ id: 'h', pos: { x: 9, y: 9 }, activeEffects: [{ label: 'Malédiction', characteristic: 'agilite', bonus: -10, duration: { scale: 'rounds', left: 9 }, spell: { spellId: 'malefice', ni: 9, casterId: 'x', label: 'Maléfice' } }] as never });
    poser(banc, [combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, skills: langue, talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }] as never }), maudit], 'e');
    deDeCombat(5);
    const e = g().battle!.combatants.find((c) => c.id === 'e')!;
    ouvrirLEtape(g, banc.setState, ouvertureDeLaDissipation(g, e, { spellId: 'malefice', casterId: 'x', ni: 9, label: 'Maléfice' } as never)!, fixtureText('Dissipation'));
    expect(gestes(), 'le jet et la dissipation').toEqual([['e', action('dissipation-sort')], ['e', action('dissipation-sort')]]);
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
    poserLesBlessures(H, blessuresDeBase(40, 40, H));
    for (const [a, b] of [[H, E], [E, H]]) a.engagedWith = [b.id];
    const avant = g().battle!.log.length;
    startDisengage(g, banc.setState, H);
    prendreLaVoie(g, 'fuir');
    draineCascade(g);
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
    poser(banc, [combattant({ id: 'h', weapons: arc, items: fleches })], 'h');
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

/** Le coût d'une étape de geste (`payerLesActions`) : l'Action, sauf l'action source qui coûte le Mouvement
 *  (`coutAction`). LDB 13 l.23 ; LDB 10 l.362 */
describe('le coût de l’étape d’un geste suit le `coutAction` de son action', () => {
  const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never;
  /** L'Action prise et le Mouvement dépensé de l'actif. */
  const cout = () => [g().battle!.acted, g().battle!.movementUsed];

  it('la Frénésie paie l’Action', () => {
    poser(banc, [combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 } }), combattant({ id: 'h', pos: { x: 6, y: 5 } })], 'e');
    deDeCombat(5);
    ouvrirLEtape(g, banc.setState, etapeDeFrenesie(g, g().battle!.combatants.find((c) => c.id === 'e')!)!, fixtureText('Frénésie'));
    draineCascade(g, 5);
    expect(cout()).toEqual([true, 0]);
  });

  it('la dissipation paie l’Action', () => {
    const langue = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }] as never;
    poser(banc, [combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 5 }, skills: langue, talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }] as never }), combattant({ id: 'h', pos: { x: 9, y: 9 } })], 'e');
    deDeCombat(5);
    const e = g().battle!.combatants.find((c) => c.id === 'e')!;
    ouvrirLEtape(g, banc.setState, ouvertureDeLaDissipation(g, e, { spellId: 'malefice', casterId: 'x', ni: 9, label: 'Maléfice' } as never)!, fixtureText('Dissipation'));
    draineCascade(g, 5);
    expect(cout()).toEqual([true, 0]);
  });

  it('la recharge paie l’Action', () => {
    const arbalete = [{ uid: 'arb', label: 'Arbalète', type: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 9 }, range: 100, qualities: [{ id: 'recharge', value: 3 }], reload: 3, loaded: false, reloadProgress: 0 }] as never;
    poser(banc, [combattant({ id: 'h', pos: { x: 5, y: 5 }, weapons: arbalete, items: CARREAUX }), combattant({ id: 'e', camp: 'ennemis', pos: { x: 9, y: 9 } })], 'h');
    deDeCombat(5);
    g().rechargerLArme('arb');
    draineCascade(g, 5);
    expect(cout()).toEqual([true, 0]);
  });

  it('la libération d’un État paie l’Action', () => {
    poser(banc, [combattant({ id: 'h', pos: { x: 5, y: 5 }, conditions: [{ id: 'empetre', value: 1 }] as never }), combattant({ id: 'e', camp: 'ennemis', pos: { x: 9, y: 9 } })], 'h');
    deDeCombat(5);
    g().seRemettre('h', 'empetre');
    draineCascade(g, 5);
    expect(cout()).toEqual([true, 0]);
  });

  it('Distraire paie le Mouvement, l’Action reste', () => {
    poser(banc, [combattant({ id: 'h', pos: { x: 5, y: 5 }, talents: [{ talentId: DISTRAIRE, times: 1 }] as never, skills: [{ id: 'athletisme', advances: 0 }] as never }), combattant({ id: 'e', camp: 'ennemis', pos: { x: 6, y: 5 }, weapons: arme })], 'h');
    deDeCombat(5);
    g().tenterUneRuse('distraire', 'e');
    draineCascade(g, 5);
    expect([g().battle!.acted, g().battle!.movementUsed > 0]).toEqual([false, true]);
  });
});
