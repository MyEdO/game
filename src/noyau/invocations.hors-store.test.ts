/** Les créatures qu'un Sort invoque : profil tiré du lanceur, nombre et Indice par DR plafonnés, arrivée dans la zone visée ou
 *  sur la cible qu'elles empoignent, issues de leur prise, capacités qui les mettent hors d'atteinte. LDB 50 l.94, l.106 ;
 *  LDB 85 l.134 ; VDM 27 l.228-230 ; VDM 51 l.136, l.209 ; VDM 57 l.199 ; VDM 63 l.65, l.149 ; VDM 69 l.266-274 */
import { tirerEnPremier } from './tirRapide.testkit';
import { chebyshev } from '../engine/grid';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { findSpellById } from '../data';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Flow } from '../engine/flowCore';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bonus, effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { coupSansJet } from '../engine/toucheResolue';
import { stacks } from '../engine/pionsDEtat';
import { drDesEffets } from '../engine/porteeDUnTest';
import { hasCondition, inattaquable, loseWounds, peutPrendrePourCible } from '../engine/conditions';
import { elanDe, poserLElan } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { effectiveMovement } from '../engine/encumbrance';
import { areGrappling } from '../engine/grapple';
import { drFixe } from '../engine/tests.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { clausesDOption, cransDOption } from '../engine/overcast';
import { nomDe } from '../engine/nom';
import type { Combatant, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import type { Applique } from '../engine/faits';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { buildAiInput } from './combat/vueIA';
import { previewAttack } from './combat/apercu';
import { refusDeLApercu } from './combat/resolution';
import { castTargetBlock, sortsDissipables } from './combat/incantation';
import { checkBattleOver } from './combat/finDeCombat';
import { ciblesDuBalayage, cleaveTargets } from './combat/attaque';
import { leverLeSort } from './combat/etapes';
import { ATTACK_MODE } from './targetingModes';
import { runCombatHooks } from './combatHooks';
import { touchActors } from './combatOrParty';
import { hoverTargeting } from './targeting';
import { humanizeOp } from './codex/humanize';
import type { BattleState } from './etatDeBataille';
import { adversairesDe } from './monde/ai/frappe';
import { chooseEnemyAction } from './monde/ai';
import { opValue } from './monde/aiSpellValue';
import { discTiles } from './monde/zones';
import { applySummon, jouerLesAppelsEnAttente, purgeExpiredSummons, type SummonOpts } from './summonFlow';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

type OpDInvocation = Extract<GameOp, { op: 'summon' }>;
const source = sourceDuCoeur('4e');
const CREATURE = 'invoque-du-banc' as OpDInvocation['creature']['id'];
const VER = 'preneur-du-banc' as OpDInvocation['creature']['id'];
const trait = (id: string, champs: object) => ({ id, type: 'traits', label: id, desc: 'Trait de fixture.', source, rendu: null, ...champs });
const creature = (id: string, champs: object = {}) => ({
  id, type: 'creatures', label: id, folder: 'Fixture', source,
  char: { M: 4, 'capacite-de-combat': 25, 'capacite-de-tir': 25, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 12 },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], ...champs,
});
const EPEE: Weapon = { type: 'melee', uid: 'epee', label: 'Épée', damage: { plusBF: true, flat: 4 }, qualities: [], reach: 'Moyenne' };
const { cibleObjet: _, ...modele } = findSpellById('alerte')!;
const sort = (id: string, on: 'caster' | 'target', op: GameOp, champs: object = {}): SpellData =>
  ({ ...modele, id, label: id, duration: { kind: 'rounds', value: 5 }, effects: { kind: 'effet', effet: { type: 'ops', on, ops: [op] } } as Flow, ...champs }) as never;
const SORT_DE_ZONE = sort('zone-du-banc', 'caster', { op: 'summon', creature: { id: CREATURE }, count: 3 }, {
  target: { kind: 'area', span: 'diameter', metres: 6 }, range: { kind: 'distance', value: 60, unite: 'm' },
});
const SORT_DE_PRISE = sort('prise-du-banc', 'target', { op: 'summon', creature: { id: VER }, count: 1, empoigne: true, characteristics: { force: 50 } }, {
  target: { kind: 'count', n: 1 }, range: { kind: 'distance', value: 60, unite: 'm' },
});
/** Un Sort qui pose à la fois un effet sur sa cible, une zone et une invocation. */
const SORT_COMPLET = sort('complet-du-banc', 'caster', { op: 'summon', creature: { id: CREATURE }, count: 1 }, {
  target: { kind: 'area', span: 'radius', metres: 2 }, range: { kind: 'distance', value: 60, unite: 'm' },
  effects: { kind: 'sequence', etapes: [
    { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: CREATURE }, count: 1 }, { op: 'zone', shape: 'disc' }] } },
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'testMod', amount: -10 }] } },
  ] },
});
const CAT = catalogueAvec({
  'spells.json': [SORT_DE_ZONE, SORT_DE_PRISE, SORT_COMPLET, { ...SORT_DE_ZONE, id: 'heure-du-banc', target: { kind: 'self' }, duration: { kind: 'clock', value: 1, unite: 'hours' } }],
  'traits.json': [
    trait('indestructible-du-banc', { passive: [{ op: 'mitigateIncoming', mode: 'nullify' }] }),
    trait('hors-d-atteinte-du-banc', { passive: [{ op: 'inattaquable' }] }),
    trait('sans-elan-du-banc', { capabilities: { pasDeGainDElan: true } }),
    trait('prise-du-banc', { capabilities: { issuesDEmpoignade: ['empetrer', 'etrangler', 'dissoudre'] } }),
    trait('crainte-du-banc', { indice: { label: 'Indice' }, passive: [{ op: 'testMod', amount: 0 }] }),
  ],
  'creatures.json': [creature(CREATURE), creature(VER, { traits: [{ id: 'prise-du-banc' }, { id: 'indestructible-du-banc' }] })],
} as never);

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const invoques = (): Combatant[] => g().battle!.combatants.filter((c) => c.summon);
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  const combatants = [
    combattantDeTest({ id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 1, y: 1 }, movement: 6, weapons: [EPEE], characteristics: { 'force-mentale': 47 } }),
    combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 12, y: 8 }, wounds: blessuresDeBase(20) }),
  ];
  const order = combatants.map((c) => c.id);
  banc.setState({
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
    mode: 'battle', scene: emptyScene('scene-des-invocations', 24, 16), gameTime: 720, party: [], journal: [], pendingCascade: null,
  });
});
const invoquer = (op: Partial<OpDInvocation>, opts: SummonOpts = {}): Combatant[] => {
  applySummon(g, banc.setState, lu('lanceur'), { creature: { id: CREATURE }, count: 1, ...op }, opts);
  return invoques();
};
const incantation = (sl = 0): CastResult => ({ cast: true, roll: 44, target: 60, sl: drFixe(sl), isCritical: false, isFumble: false });

describe('le profil que la créature tient du lanceur (VDM 27 l.230 ; VDM 51 l.209 ; VDM 63 l.65)', () => {
  it('sa Capacité de Combat est la Force Mentale du lanceur, sa Force celle que l’op chiffre, le reste celui du bestiaire', () => {
    const [c] = invoquer({ characteristics: { 'capacite-de-combat': { charOf: 'force-mentale' }, force: 50 } });
    expect([effectiveChar(c, 'capacite-de-combat', CAT), effectiveChar(c, 'force', CAT), effectiveChar(c, 'agilite', CAT)]).toEqual([47, 50, 30]);
  });

  it('son Mouvement est celui du lanceur', () => {
    expect(effectiveMovement(invoquer({ movement: true })[0], CAT)).toBe(effectiveMovement(lu('lanceur'), CAT));
    expect(effectiveMovement(lu('lanceur'), CAT)).toBe(6);
  });

  it('ses acquis sont ceux du lanceur : Caractéristiques, Blessures, Compétences, Talents et Sorts, à elle seule (ADE3 56 l.65-79)', () => {
    Object.assign(lu('lanceur'), { skills: [{ id: 'focalisation', characteristic: 'force-mentale', advances: 15 }], talents: [{ talentId: 'imperturbable', times: 1 }, { talentId: 'veloce', times: 1 }], spells: ['alerte'] });
    const [c] = invoquer({ acquis: true });
    const { skills, talents, spells } = lu('lanceur');
    expect({ skills: c.skills, talents: c.talents, spells: c.spells }).toEqual({ skills, talents, spells });
    expect(c.skills).not.toBe(skills);
    const profil = (x: Combatant) => [effectiveChar(x, 'force-mentale', CAT), effectiveMovement(x, CAT), x.wounds.current];
    expect(profil(c)).toEqual(profil(lu('lanceur')));
  });
});

describe('le nombre et l’Indice par DR', () => {
  const OP: OpDInvocation = {
    op: 'summon', creature: { id: CREATURE }, count: { sum: [{ bonusOf: 'force-mentale' }, { dr: true }] },
    countParDR: { every: 2, amount: { sum: [{ bonusOf: 'force-mentale' }, { dr: true }] }, de: 'option' },
  };

  it('BFM + DR, et BFM + DR de plus par palier payé à l’option (LDB 50 l.94)', () => {
    const drs = { issue: issueDeMarge(1), drDIncantation: 1 };
    expect(invoquer(OP, { ...drs, drDOption: 0 })).toHaveLength(5);
    expect(invoquer(OP, { ...drs, drDOption: 3 })).toHaveLength(5 + 10);
  });

  it('l’option s’offre à qui a le surplus de DR, et l’IA la compte', () => {
    const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [OP] } } as never as SpellData['effects'];
    expect(clausesDOption({ effects }, CAT)).toHaveLength(1);
    expect(cransDOption({ ...SORT_DE_ZONE, effects }, 5, CAT)).toEqual([2, 4]);
    const valeur = (op: OpDInvocation) => opValue(op, lu('lanceur'), lu('lanceur'), { refEnemy: lu('cible'), horizon: 3, catalogue: CAT });
    const doublee = { every: 1, amount: { bonusOf: 'force-mentale' } } as const;
    expect(valeur({ ...OP, count: 1, countParDR: doublee })).toBeGreaterThan(valeur({ ...OP, count: 1, countParDR: { every: 1, amount: 1 } }));
  });

  it('l’ajout s’arrête à son plafond (VDM 63 l.149)', () => {
    expect(invoquer({ countParDR: { every: 1, amount: 1, max: 5 } }, { issue: issueDeMarge(9) })).toHaveLength(6);
  });

  it('l’Indice d’un Trait ajouté monte au DR, jusqu’au plafond (VDM 51 l.136)', () => {
    const indice = (sl: number) => {
      const avant = invoques().length;
      return invoquer({ addTraits: [{ id: 'crainte-du-banc' as never, value: 1, indiceParDR: { every: 2, amount: 1, max: 3 } }] }, { issue: issueDeMarge(sl) })[avant].traits?.find((t) => t.id === 'crainte-du-banc')?.value;
    };
    expect([0, 4, 12].map(indice)).toEqual([1, 3, 4]);
  });

  it('la phrase de l’op dit l’échelle, son plafond, le profil et la prise', () => {
    const dite = humanizeOp({ ...OP, countParDR: { every: 1, amount: 1, max: 5 }, characteristics: { force: 50 }, movement: true, empoigne: true }, CAT);
    expect(dite).toContain('(+1 par DR, 5 au plus)');
    expect(dite).toContain('Force : 50');
    expect(dite).toContain('Mouvement du lanceur');
    expect(dite).toContain('empoigne sa cible');
  });
});

describe('la place d’arrivée (LDB 50 l.94, l.106)', () => {
  const lancer = (centre?: { x: number; y: number }) =>
    applyCast(g, banc.setState, PASSE, lu('lanceur'), [], SORT_DE_ZONE, incantation(), false, undefined, centre ? { pose: { centre, cases: [centre] } } as never : {});

  it('le Sort à zone fait sortir les créatures dans la zone visée, son centre compris', () => {
    lancer({ x: 15, y: 10 });
    expect(invoques()).toHaveLength(3);
    for (const c of invoques()) expect(chebyshev(c.pos!, { x: 15, y: 10 })).toBeLessThanOrEqual(1);
    expect(invoques()[0].pos).toMatchObject({ x: 15, y: 10 });
  });

  it('sans zone visée, elles arrivent près du lanceur', () => {
    lancer();
    for (const c of invoques()) expect(chebyshev(c.pos!, { x: 1, y: 1 })).toBeLessThanOrEqual(2);
  });
});

describe('les Blessures nullifiées', () => {
  const porteur = (...ids: string[]) => combattantDeTest({ id: 'porteur', camp: 'ennemis', wounds: blessuresDeBase(20), traits: ids.map((id) => ({ id })) as never });
  const perdues = (c: Combatant, ctx: Partial<OpsCtx>, op: GameOp = { op: 'wounds', amount: 6 }) => {
    const avant = c.wounds.current;
    applyOps(c, [op], { idNeuf: g().forgerUnId, auteurId: null, catalogue: CAT, ...ctx });
    return avant - c.wounds.current;
  };
  const MAGIE = { sourceSpellId: SORT_DE_ZONE.id };
  const CHUTE = { op: 'fall', hauteur: { metres: 12 } } as never;
  const AU_SOL = { des: new Map([['#0.degats', 6]]) };
  const jet = { roll: 11, critical: false, defautsIgnores: [] } as never;

  it('l’indestructible ne perd rien : coup d’arme, zone d’un Sort, Projectile magique, chute', () => {
    const c = porteur('indestructible-du-banc');
    expect(perdues(c, MAGIE)).toBe(0);
    expect(perdues(c, AU_SOL, CHUTE)).toBe(0);
    expect(coupSansJet(EPEE, lu('lanceur'), c, 'corps', 20, jet, CAT).blessures).toBe(0);
    expect(evaluateMissile(lu('lanceur'), c, { ...SORT_DE_ZONE, missile: true, damage: 8 }, incantation(3), undefined, 0, CAT).woundsLost).toBe(0);
    expect(coupSansJet(EPEE, lu('lanceur'), porteur(), 'corps', 20, jet, CAT).blessures).toBeGreaterThan(0);
  });

  it('le Projectile sur l’indestructible se dit sans prise, sans Blessure', () => {
    lu('cible').traits = [{ id: 'indestructible-du-banc' }] as never;
    const missile = { ...SORT_DE_ZONE, target: { kind: 'count', n: 1 }, missile: true, damage: 8, effects: undefined } as never as SpellData;
    applyCast(g, banc.setState, PASSE, lu('lanceur'), [lu('cible')], missile, evaluateMissile(lu('lanceur'), lu('cible'), missile, incantation(3), undefined, 0, CAT), true, undefined, {});
    expect(lu('cible').wounds.current).toBe(20);
    expect(g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'coup' && 'sansPrise' in entree ? [entree.sansPrise] : []))).toEqual(['ethere']);
  });

  it('l’Éthéré reste blessé par un Sort et par une Prière, plus par le Feu ni la chute (LDB 85 l.134 ; LDB 42 l.78)', () => {
    const fantome = () => porteur('ethere');
    expect(perdues(fantome(), MAGIE)).toBe(6);
    expect(perdues(fantome(), { source: { kind: 'priere', id: 'priere-du-banc' } })).toBe(6);
    expect(perdues(fantome(), { source: { kind: 'etat', id: 'en-flammes' } })).toBe(0);
    expect(perdues(fantome(), AU_SOL, CHUTE)).toBe(0);
    expect(perdues(porteur(), AU_SOL, CHUTE)).toBeGreaterThan(0);
  });

  it('ce que son propre Trait coûte à l’Éthéré lui reste dû (LDB 85 l.199)', () => {
    expect(perdues(porteur('ethere', 'instable'), { source: { kind: 'trait', id: 'instable' } })).toBe(6);
  });
});

describe('la perte de Blessures hors coup', () => {
  const porteur = (...ids: string[]) => combattantDeTest({ id: 'porteur', camp: 'ennemis', wounds: blessuresDeBase(20), traits: ids.map((id) => ({ id })) as never });

  it('l’indestructible n’en perd aucune, l’Éthéré, qu’un Sort blesse, la subit', () => {
    const perte = (...ids: string[]): number[] => { const c = porteur(...ids); return [loseWounds(c, 5, null, [], null, CAT), c.wounds.current]; };
    expect([perte('indestructible-du-banc'), perte('ethere'), perte()]).toEqual([[0, 20], [5, 15], [5, 15]]);
  });
});

describe('ce qu’un Sort garde cesse ensemble (LDB 46 l.163 ; LRCC 23 l.69)', () => {
  const lancerTout = (qui: string, sur: string): void => {
    const centre = lu(sur).pos!;
    applyCast(g, banc.setState, PASSE, lu(qui), [lu(sur)], SORT_COMPLET, incantation(), false, undefined, { pose: { centre, cases: discTiles(centre, 1), forme: { kind: 'disque', rayon: 1 } } });
  };
  const tenu = () => [lu('cible').activeEffects?.filter((e) => e.sourceSpellId === SORT_COMPLET.id).length ?? 0, g().battle!.zones?.length ?? 0, invoques().length];

  it('les maléfices dissipés de la cible emportent la zone et l’invocation du même lancer', () => {
    lancerTout('lanceur', 'cible');
    expect(tenu()).toEqual([1, 1, 1]);
    const lignes: Applique = [];
    crochetsDeBlessure(g, banc.setState).onDissiper(lu('cible'), { op: 'dissiper', spells: 'tous' }, lignes, undefined);
    expect(tenu()).toEqual([0, 0, 0]);
    expect(lignes.some((l) => l.sorte === 'zone' && l.issue === 'dissipee')).toBe(true);
  });

  it('le même Sort d’un autre lanceur garde les siens', () => {
    lancerTout('cible', 'lanceur');
    lancerTout('lanceur', 'cible');
    leverLeSort(g, banc.setState, g().battle!.combatants, { spellId: SORT_COMPLET.id, casterId: 'lanceur' }, true);
    expect([g().battle!.zones!.map((z) => z.casterId), invoques().map((c) => c.summon!.byId)]).toEqual([['cible'], ['cible']]);
  });
});

describe('l’invocation hors combat (LDB 46 l.96, l.163)', () => {
  const enScene = () => g().scene!.entities.filter((e) => e.creature?.id === CREATURE);
  const lancerHorsCombat = (): number => {
    const lanceur = structuredClone(lu('lanceur')) as Combatant;
    banc.setState({ battle: null, mode: 'exploration', party: [lanceur], partyPos: { x: 5, y: 5 }, enSceneDepuis: 0 } as never);
    applyCast(g, banc.setState, PASSE, g().party[0], [], { ...SORT_DE_ZONE, target: { kind: 'self' } } as never, incantation(), false, undefined, {});
    return g().gameTime;
  };

  it('se pose près du groupe, survit à une sauvegarde et s’en va à l’échéance du Sort', () => {
    lancerHorsCombat();
    expect(enScene().map((e) => chebyshev(e.pos, { x: 5, y: 5 }))).toEqual([1, 1, 1]);
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(banc, texte);
    g().avancerLeTemps(4);
    expect(enScene()).toHaveLength(3);
    g().avancerLeTemps(1);
    expect([enScene(), g().fichesDesPnj]).toEqual([[], []]);
  });

  it('le Sort levé l’emporte ; celui d’un autre lanceur la laisse', () => {
    lancerHorsCombat();
    const lever = (casterId: string) => { leverLeSort(g, banc.setState, g().party, { spellId: SORT_DE_ZONE.id, casterId }, true); return enScene().length; };
    expect([lever('un-autre'), lever('lanceur')]).toEqual([3, 0]);
  });

  it('dans une scène quittée, elle s’en va aussi', () => {
    lancerHorsCombat();
    const { scene } = g();
    banc.setState({ scene: emptyScene('scene-suivante', 12, 12) });
    g().avancerLeTemps(5);
    expect([g().fichesDesPnj, g().sceneInstances[scene!.id]?.removedEntityIds?.length]).toEqual([[], 3]);
  });
});

describe('l’invocation de la scène au combat et retour (LDB 46 l.96, l.163)', () => {
  const HEURE = { ...SORT_DE_ZONE, id: 'heure-du-banc', target: { kind: 'self' }, duration: { kind: 'clock', value: 1, unite: 'hours' } } as never as SpellData;
  const posees = () => g().scene!.entities.filter((e) => e.creature?.id === CREATURE);
  const finDe = () => g().journal.filter((e) => JSON.stringify(e).includes('"finDInvocation"')).length + (g().battle?.log.filter((l) => JSON.stringify(l).includes('"finDInvocation"')).length ?? 0);
  /** Le mage hors combat, une brute de scène, membre de la seule rencontre. */
  const enExploration = (): void => {
    const lanceur = structuredClone(lu('lanceur')) as Combatant;
    const scene = { ...emptyScene('scene-des-invocations', 24, 16), entities: [{ id: 'brute', kind: 'personnage', creature: { id: VER }, pos: { x: 14, y: 5 } }], encounters: [{ id: 'enc', members: [{ entityId: { id: 'brute' } }] }] };
    banc.setState({ battle: null, mode: 'exploration', party: [lanceur], partyPos: { x: 5, y: 5 }, scene, enSceneDepuis: 0 } as never);
  };
  const lancerEnScene = (sort: SpellData, op: Partial<OpDInvocation> = {}): void => {
    const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: CREATURE }, count: 1, ...op }] } };
    applyCast(g, banc.setState, PASSE, g().party[0], [], { ...sort, target: { kind: 'self' }, effects } as never, incantation(), false, undefined, {});
  };
  const finir = (): void => { draineCascade(g, 20); lu('brute').dead = true; checkBattleOver(g, banc.setState); draineCascade(g, 20); expect(g().battle!.over?.groupe).toBe('victoire'); };

  it.each([undefined, 'soi'] as const)('rejoint le combat de sa scène au camp du lanceur, conduite %s, sous son lien et sa seule échéance', (conduite) => {
    enExploration();
    lancerEnScene(HEURE, conduite ? { conduite } : {});
    const [{ id, pos }] = posees();
    const jusqua = g().gameTime + 60;
    g().lancerLeCombat('enc');
    const c = lu(id);
    expect([c.camp, !!c.aiControlled, c.pos?.x, c.pos?.y]).toEqual(['groupe', conduite === 'soi', pos.x, pos.y]);
    expect(c.summon).toEqual({ byId: 'lanceur', label: 'zone-du-banc', spellId: HEURE.id, expiresAtTime: jusqua });
    expect(g().battle!.combatants.filter((x) => x.id === id)).toHaveLength(1);
  });

  it.each(['en scène', 'au combat'])('%s, chacune joue une fois le déclencheur de son arrivée, et elle seule (VDM 12 l.295 ; LDB 50 l.94)', (ou) => {
    enExploration();
    if (ou === 'au combat') g().lancerLeCombat('enc');
    const arrivee = { op: 'effetsDeclenches', effects: [{ trigger: 'onInvocation', on: 'invocation', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' } }] } } }] };
    const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: CREATURE }, count: 1 }, arrivee] } };
    const lancer = () => { const c = g().battle ? lu('lanceur') : g().party[0]; applyCast(g, banc.setState, PASSE, c, [], { ...HEURE, target: { kind: 'self' }, effects } as never, incantation(), false, undefined, {}); g().avancerLeTemps(1); };
    const fatigues = () => (g().battle ? invoques() : g().fichesDesPnj.map((f) => f.fiche)).map((c) => stacks(c, COND.extenue));
    lancer();
    expect(fatigues()).toEqual([1]);
    lancer();
    expect(fatigues()).toEqual([1, 1]);
  });

  it('appelée hors de toute scène, elle attend la première et s’y pose sans combat ; née d’un Sort en Rounds, elle est perdue (VDM 13 l.9)', () => {
    enExploration();
    banc.setState({ enSceneDepuis: null });
    lancerEnScene(HEURE);
    lancerEnScene(SORT_DE_ZONE);
    expect([posees().length, g().party[0].appelsEnAttente?.length]).toEqual([0, 1]);
    banc.setState({ enSceneDepuis: g().gameTime });
    jouerLesAppelsEnAttente(g, banc.setState);
    expect([posees().length, g().battle, g().party[0].appelsEnAttente ?? []]).toEqual([1, null, []]);
  });

  it('bannie par l’horloge hors de tout combat, elle quitte aussitôt sa scène (ADE3 64 l.23)', () => {
    enExploration();
    const bannir = { trigger: 'onHorloge', tousLes: { minutes: 1 }, on: 'invocation', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'banish' }] } } };
    const effects = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: CREATURE }, count: 1 }, { op: 'effetsDeclenches', sansEcheance: true, effects: [bannir] }] } };
    applyCast(g, banc.setState, PASSE, g().party[0], [], { ...HEURE, effects } as never, incantation(), false, undefined, {});
    draineCascade(g);
    const debout = () => g().fichesDesPnj.filter(({ fiche }) => fiche.creatureId === CREATURE && !fiche.dead).length;
    expect(debout()).toBe(1);
    g().avancerLeTemps(2);
    expect([debout(), g().pnjsHeberges]).toEqual([0, []]);
  });

  it('« Domination de Rhya » dite hors de toute scène : passé le coucher du soleil, l’esprit ne vient plus (ADE3 64 l.17-23)', () => {
    enExploration();
    banc.setState({ enSceneDepuis: null });
    applyCast(g, banc.setState, PASSE, g().party[0], [], findSpellById('domination-de-rhya')!, incantation(), false, undefined, {});
    draineCascade(g);
    expect(g().party[0].appelsEnAttente).toHaveLength(1);
    g().avancerLeTemps(24 * 60);
    banc.setState({ enSceneDepuis: g().gameTime });
    jouerLesAppelsEnAttente(g, banc.setState);
    expect([g().fichesDesPnj, g().party[0].appelsEnAttente ?? []]).toEqual([[], []]);
  });

  it('celle d’une autre scène n’y vient pas', () => {
    enExploration();
    const { scene } = g();
    banc.setState({ scene: { ...emptyScene('ailleurs', 24, 16) } });
    lancerEnScene(HEURE);
    banc.setState({ scene });
    g().lancerLeCombat('enc');
    expect(invoques()).toEqual([]);
  });

  it('échoit pendant le combat une seule fois, et quitte aussi sa scène', () => {
    enExploration();
    lancerEnScene(SORT_DE_ZONE);
    g().lancerLeCombat('enc');
    g().avancerLeTemps(5);
    expect([invoques().length, posees().length, finDe()]).toEqual([1, 1, 0]);
    g().ecrireAuJournal(purgeExpiredSummons(g, banc.setState, g().battle!, 2));
    expect([invoques().length, posees().length, g().fichesDesPnj.length, finDe()]).toEqual([0, 0, 0, 1]);
    g().avancerLeTemps(5);
    expect(finDe()).toBe(1);
  });

  it('le combat fini, elle reste en scène sous son lien jusqu’à son terme, à travers une sauvegarde', () => {
    enExploration();
    lancerEnScene(HEURE);
    const jusqua = g().gameTime + 60;
    g().lancerLeCombat('enc');
    finir();
    expect(g().fichesDesPnj.map((f) => f.fiche.summon)).toMatchObject([{ byId: 'lanceur', spellId: HEURE.id, expiresAtTime: jusqua }]);
    banc.setState({ battle: null, mode: 'exploration' } as never);
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(banc, texte);
    g().avancerLeTemps(jusqua - g().gameTime - 1);
    expect(posees()).toHaveLength(1);
    g().avancerLeTemps(1);
    expect([posees(), g().fichesDesPnj]).toEqual([[], []]);
  });

  it('née au combat, elle reste en scène si sa durée court à l’horloge, s’en va avec lui si elle court en Rounds', () => {
    enExploration();
    g().lancerLeCombat('enc');
    const jusqua = g().gameTime + 60;
    applySummon(g, banc.setState, lu('lanceur'), { creature: { id: CREATURE }, count: 1 }, { jusqua, spellId: HEURE.id, label: 'heure' });
    applySummon(g, banc.setState, lu('lanceur'), { creature: { id: CREATURE }, count: 1 }, { rounds: 9, spellId: SORT_DE_ZONE.id, label: 'rounds' });
    const [horloge] = invoques();
    poserLesBlessures(horloge, { ...horloge.wounds, current: 7 });
    finir();
    expect(posees().map((e) => e.id)).toEqual([horloge.id]);
    expect(g().fichesDesPnj.filter((f) => f.fiche.summon).map((f) => [f.fiche.wounds.current, f.fiche.summon!.expiresAtTime])).toEqual([[7, jusqua]]);
  });

  it('sans durée, celle qu’un Sort a fait naître reste en scène ; celle que rien ne tient au-delà du combat s’en va (VDM 12 l.70 ; EDOC 104 l.52)', () => {
    enExploration();
    g().lancerLeCombat('enc');
    applySummon(g, banc.setState, lu('lanceur'), { creature: { id: CREATURE }, count: 1 }, { spellId: HEURE.id, label: 'sans durée' });
    applySummon(g, banc.setState, lu('lanceur'), { creature: { id: CREATURE }, count: 1 }, { label: 'sans Sort' });
    const [duSort] = invoques();
    finir();
    expect(posees().map((e) => e.id)).toEqual([duSort.id]);
    expect(g().fichesDesPnj.filter((f) => f.fiche.summon).map((f) => f.fiche.summon!.expiresAtTime)).toEqual([undefined]);
  });

  describe('le groupe change de scène', () => {
    const ailleurs = () => ({ ...emptyScene('ailleurs', 24, 16), entities: [{ id: 'arrivee', kind: 'heroStart', pos: { x: 9, y: 9 } }] });
    const partir = (id: string): void => { g().quitterLaScene(id); draineCascade(g, 20); };
    const ouvrirLaCampagne = (): void => {
      enExploration();
      const { party, scene } = g();
      g().chargerLeProjet({ scenes: [{ ...scene!, entities: [...scene!.entities, { id: 'depart', kind: 'heroStart', pos: { x: 5, y: 5 } }] } as never, ailleurs() as never], entryId: scene!.id, projet: null });
      banc.setState({ party });
    };

    it('celle du camp du lanceur le suit, à côté de lui, quitte l’ancienne scène et le suit au retour', () => {
      ouvrirLaCampagne();
      const depart = g().scene!.id;
      lancerEnScene(HEURE, { count: 2 });
      const ids = posees().map((e) => e.id);
      partir('ailleurs');
      expect([g().scene!.id, posees().map((e) => e.id)]).toEqual(['ailleurs', ids]);
      expect(posees().map((e) => chebyshev(e.pos, g().partyPos))).toEqual([1, 1]);
      expect(new Set(posees().map((e) => `${e.pos.x},${e.pos.y}`)).size).toBe(2);
      const texte = sauverLeBanc(banc);
      chargerSurLeBanc(banc, texte);
      banc.setState({ catalogue: CAT });
      partir(depart);
      expect([g().scene!.id, posees().map((e) => e.id)]).toEqual([depart, ids]);
      expect(g().fichesDesPnj.filter((f) => f.fiche.summon).map((f) => f.fiche.id)).toEqual(ids);
    });

    it('celle d’un cercle reste où elle est (RM 48 l.435)', () => {
      ouvrirLaCampagne();
      lancerEnScene(HEURE, { laisse: { metres: 2, autour: 'arrivee', sursis: 1 } });
      const depart = g().scene!.id;
      const restent = posees().map((e) => e.id);
      partir('ailleurs');
      expect(posees()).toEqual([]);
      partir(depart);
      expect(posees().map((e) => e.id)).toEqual(restent);
      expect(restent).toHaveLength(1);
    });
  });

  it('morte, hors de combat ou tenant sa proie, elle ne reste pas', () => {
    enExploration();
    g().lancerLeCombat('enc');
    const jusqua = g().gameTime + 60;
    applySummon(g, banc.setState, lu('lanceur'), { creature: { id: CREATURE }, count: 3 }, { jusqua, spellId: HEURE.id, label: 'heure' });
    const [morte, inconsciente, preneuse] = invoques();
    morte.dead = true;
    applyOps(inconsciente, [{ op: 'condition', id: { id: COND.inconscient }, value: 1 }] as never, { catalogue: CAT, auteurId: 'lanceur', idNeuf: idsDeTest });
    preneuse.summon!.empoigne = 'brute';
    finir();
    expect([posees(), g().fichesDesPnj.filter((f) => f.fiche.summon)]).toEqual([[], []]);
  });

  it('hors combat, son Sort se propose à la dissipation tant qu’elle est là', () => {
    enExploration();
    expect(sortsDissipables(g())).toEqual([]);
    lancerEnScene(HEURE);
    const [{ id }] = posees();
    expect(sortsDissipables(g())).toMatchObject([{ spellId: HEURE.id, casterId: 'lanceur', carriers: [id] }]);
    leverLeSort(g, banc.setState, g().party, { spellId: HEURE.id, casterId: 'lanceur' }, true);
    expect(sortsDissipables(g())).toEqual([]);
  });
});

describe('les capacités de la créature (VDM 57 l.199)', () => {
  it('l’inattaquable l’est par son Trait, par le temps suspendu ou, devant ceux d’un Groupe, par un passif', () => {
    const c = combattantDeTest({ id: 'c', camp: 'ennemis' });
    const par = combattantDeTest({ id: 'par', camp: 'groupe' });
    expect(inattaquable(c, par, CAT)).toBe(false);
    expect(inattaquable({ ...c, traits: [{ id: 'hors-d-atteinte-du-banc' }] as never }, par, CAT)).toBe(true);
    expect(inattaquable({ ...c, traits: [{ id: 'sans-elan-du-banc' }] as never }, par, CAT)).toBe(false);
    const garde = { ...c, passifsProjetes: [{ op: { op: 'inattaquable', groupes: ['mort-vivant'] } }] } as never as typeof c;
    expect([inattaquable(garde, par, CAT), inattaquable(garde, { ...par, groups: ['mort-vivant'] }, CAT)]).toEqual([false, true]);
    applyOps(c, [{ op: 'tempsSuspendu' }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: CAT, defaultDurationRounds: 2 });
    expect(inattaquable(c, par, CAT)).toBe(true);
  });

  it('une Ombre insaisissable du livre l’est devant quiconque, mort-vivant ou non', () => {
    const ombre = combattantDeTest({ id: 'c', camp: 'ennemis', traits: [{ id: 'ombre-insaisissable' }] as never });
    const par = combattantDeTest({ id: 'par', camp: 'groupe' });
    expect([inattaquable(ombre, par), inattaquable(ombre, { ...par, groups: ['mort-vivant'] }), inattaquable({ ...ombre, traits: [] }, par)]).toEqual([true, true, false]);
  });


  it('sans gain d’Avantage, l’élan ne monte pas', () => {
    const gain = (ids: string[]) => {
      const c = combattantDeTest({ id: 'c', camp: 'ennemis', advantage: elanFixe(0), traits: ids.map((id) => ({ id })) as never });
      applyOps(c, [{ op: 'gainAdvantage', amount: 2 }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: CAT });
      return elanDe(c);
    };
    expect([gain([]), gain(['sans-elan-du-banc'])]).toEqual([2, 0]);
  });

  it('l’inattaquable n’est ni une cible du joueur ni une cible de l’IA', () => {
    const heros = lu('lanceur'), cible = lu('cible');
    cible.pos = { x: 2, y: 1 };
    const viseParLIA = () => adversairesDe({ enemy: heros, heroes: [cible], catalogue: CAT }).length;
    const balaye = () => cleaveTargets({ ...g(), battle: g().battle! }, heros, []).length;
    const offensif = { ...SORT_DE_ZONE, target: { kind: 'count', n: 1 }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } } } as never as SpellData;
    const survol = () => hoverTargeting(g, heros, cible).kind !== 'none';
    const vu = () => [viseParLIA(), balaye(), castTargetBlock(g, heros, offensif, cible)?.reason, survol()];
    expect(vu()).toEqual([1, 1, undefined, true]);
    cible.traits = [{ id: 'hors-d-atteinte-du-banc' }] as never;
    expect(vu()).toEqual([0, 0, 'cible-invalide', false]);
    expect(castTargetBlock(g, heros, offensif, cible)?.refus).toEqual({ motif: 'cibleInattaquable', qui: nomDe(cible), sort: { id: offensif.id } });
    cible.traits = [];
    applyOps(cible, [{ op: 'tempsSuspendu' }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: CAT, defaultDurationRounds: 2 });
    expect(survol(), 'la cible se survole, pour que le refus se dise').toBe(true);
    expect(ATTACK_MODE.affordance(g, heros, cible)).toEqual({ kind: 'invalid', reason: 'cibleInattaquable' });
    expect(refusDeLApercu(previewAttack(g, heros, cible), cible), 'le refus dit sa raison, non la Ligne de Vue').toEqual({ motif: 'cibleInattaquable', qui: nomDe(cible) });
    expect(ciblesDuBalayage({ ...g(), pendingCleave: { attackerId: 'lanceur', hitIds: [], count: 0 } } as never)).toEqual([]);
  });
});

describe('une même lecture de l’adversaire qu’on peut prendre pour cible (VDM 57 l.199)', () => {
  it('le tir préventif refuse l’inattaquable comme les autres gestes', () => {
    const arc: Weapon = { type: 'distance', uid: 'arc', label: 'Arc', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [], loaded: true };
    Object.assign(lu('lanceur'), { weapons: [arc], talents: [{ talentId: 'tir-rapide', times: 1 }] });
    lu('cible').pos = { x: 4, y: 1 };
    banc.setState({ pendingRoundStart: { round: 1 } } as never);
    const ouvre = (): boolean => { g().declencherLeTirPreventif('lanceur', 'cible'); return !!attaqueEnCours(g()); };
    lu('cible').traits = [{ id: 'hors-d-atteinte-du-banc' }] as never;
    tirerEnPremier(g, 'lanceur', 'cible');
    const inattaquable = !!attaqueEnCours(g());
    lu('cible').traits = [];
    expect([inattaquable, ouvre()]).toEqual([false, true]);
  });

  it('l’attaquant est un paramètre : son propre camp n’est pas un adversaire, sauf sous sa pulsion', () => {
    const [a, b] = [lu('lanceur'), lu('cible')];
    const allie = combattantDeTest({ id: 'allie', camp: 'groupe' });
    expect([peutPrendrePourCible(a, b, CAT), peutPrendrePourCible(b, a, CAT), peutPrendrePourCible(a, allie, CAT), peutPrendrePourCible(a, allie, CAT, [allie])]).toEqual([true, true, false, true]);
  });
});

describe('l’IA lit les Conditions du lieu d’un Sort qui tue (CRB 071 l.139)', () => {
  const tueSous = (est: string): SpellData => ({
    ...sort(`mort-sous-${est}`, 'target', { op: 'kill' }), target: { kind: 'count', n: 1 }, range: { kind: 'distance', value: 60, unite: 'm' },
    effects: { kind: 'si', condition: { kind: 'eclairage', who: 'target', est: [est] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'kill' }] } } } as never,
  });
  it('la décision évalue le Sort au lieu de la partie : il ne vaut que sous l’éclairage qu’il nomme', () => {
    const decide = (data: SpellData) => chooseEnemyAction({
      ...buildAiInput(lu('cible'), g), spells: [{ id: data.id, data, cn: 0, range: 20, shape: 'single', landProb: () => 1, focusState: 'none', active: false }] as never,
    }).kind;
    expect(['plein', 'penombre', 'noir'].map((est) => decide(tueSous(est))).filter((k) => k === 'incantation')).toHaveLength(1);
  });
});

describe('deux Sorts qui modifient en DR un même Test ne se cumulent pas (LDB 46 l.122)', () => {
  it('le meilleur bonus et la pire pénalité portent seuls', () => {
    for (const [id, amount] of [['zone-du-banc', 1], ['prise-du-banc', 2], ['zone-du-banc', -1], ['prise-du-banc', -3]] as const)
      applyOps(lu('lanceur'), [{ op: 'tantQue', when: { kind: 'eclairage', who: 'target', est: ['plein', 'penombre', 'noir'] }, passive: [{ op: 'testMod', amount, unite: 'dr' }] }] as GameOp[], {
        idNeuf: g().forgerUnId, auteurId: null, label: id, source: { kind: 'sort', id }, sourceSpellId: id, defaultDurationRounds: 3, catalogue: CAT,
      });
    banc.setState(touchActors(g()));
    expect(drDesEffets(lu('lanceur'), { skill: { id: 'calme' } }, CAT).map((l) => l.dr).sort((x, y) => x - y)).toEqual([-3, 2]);
  });
});

describe('la prise à l’arrivée (VDM 69 l.266-274 ; VDM 27 l.228-230)', () => {
  const lancer = (): Combatant => {
    applyCast(g, banc.setState, PASSE, lu('lanceur'), [lu('cible')], SORT_DE_PRISE, incantation(), false, undefined, {});
    return garanti(invoques()[0], VER, 'créature invoquée');
  };
  /** Le tour de `actif`, qui gagne le Test opposé d'Empoignade contre `autre`. */
  const gagner = (actif: string, autre: string): string[] => {
    const battle = g().battle!;
    banc.setState({ battle: { ...battle, turn: battle.order.indexOf(actif), acted: false, action: null } });
    imposerLesD100(96);
    g().ouvrirLEmpoignade(autre);
    avanceEtapeCascade(g, (x) => (x.kind === 'empoignade' ? 2 : undefined));
    return g().pendingCascade?.participants.find((x) => x.kind === 'issueDEmpoignade')?.options?.map((o) => o.key) ?? [];
  };

  it('la créature, non le lanceur, tient la cible à son contact, Empêtrée', () => {
    const ver = lancer(), cible = lu('cible');
    expect([areGrappling(ver, cible), areGrappling(lu('lanceur'), cible), stacks(cible, COND.empetre, CAT)]).toEqual([true, false, 1]);
    expect(chebyshev(ver.pos!, cible.pos!)).toBe(1);
    expect(ver.camp).toBe('groupe');
    expect(bonus(effectiveChar(ver, 'force', CAT))).toBe(5);
  });

  it('sa prise n’ouvre que les issues que son Trait nomme, jamais les Dégâts ; la proie garde celles de toute Empoignade', () => {
    const ver = lancer();
    expect(gagner(ver.id, 'cible')).toEqual(['empetrer', 'etrangler', 'dissoudre']);
    banc.setState({ pendingCascade: null });
    lu('cible').camp = 'groupe'; ver.camp = 'ennemis';
    expect(gagner('cible', ver.id)).toEqual(['degats', 'empetrer', 'liberer']);
  });

  it('étrangler prive d’air le temps d’un Round', () => {
    const ver = lancer(), avant = lu('cible').wounds.current;
    gagner(ver.id, 'cible');
    draineCascade(g, 5, undefined, () => 'etrangler');
    expect(lu('cible').activeEffects?.filter((e) => e.suffocates)).toMatchObject([{ duration: { scale: 'rounds', left: 1 } }]);
    expect(lu('cible').wounds.current).toBe(avant);
    runCombatHooks('onRoundEnd', { get: g, set: banc.setState, battle: g().battle!, sink: () => {} });
    expect([avant - lu('cible').wounds.current, lu('cible').activeEffects?.some((e) => e.suffocates)]).toEqual([1, false]);
  });

  it('dissoudre : 1 PA de cuir à chaque Localisation, le métal intact ; bourse et sac dissous, leur contenu à terre (VDM 69 l.269)', () => {
    const ver = lancer(), cible = lu('cible');
    const objet = (id: string, over: object = {}) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id, ...over });
    poserLInventaire(cible, [
      objet('justaucorps-de-cuir', { equipped: true }), objet('jambieres-en-cuir', { equipped: true }), objet('heaume', { equipped: true }),
      objet('sac-a-dos'), objet('bourse'), objet('grand-sac'), objet('corde', { inside: 'sac-a-dos' }), objet('pelle', { inside: 'grand-sac' }),
    ]);
    recomputeLoadout(cible, CAT);
    const avant = { ...cible.armour };
    expect([avant.corps, avant.jambeG, avant.jambeD, avant.tete > 0]).toEqual([1, 1, 1, true]);
    gagner(ver.id, 'cible');
    draineCascade(g, 5, undefined, () => 'dissoudre');
    const apres = lu('cible');
    expect(apres.armour).toEqual({ ...avant, corps: 0, jambeG: 0, jambeD: 0 });
    const detruit = (uid: string) => apres.items!.find((i) => i.uid === uid)?.destroyed ?? false;
    expect(['sac-a-dos', 'bourse', 'grand-sac', 'heaume', 'justaucorps-de-cuir', 'jambieres-en-cuir'].map(detruit)).toEqual([true, true, false, false, false, false]);
    expect(apres.items!.filter((i) => i.inside || i.uid === 'corde').map((i) => [i.uid, i.inside])).toEqual([['pelle', 'grand-sac']]);
    expect(Object.values(g().objetsAuSol).map((lot) => lot.map((i) => [i.uid, i.inside]))).toEqual([[['corde', undefined]]]);
  });

  it('tant que la prise tient, elle reste ; la cible libérée, elle disparaît', () => {
    const ver = lancer();
    const passer = () => { purgeExpiredSummons(g, banc.setState, g().battle!, 2); return invoques().length; };
    expect(passer()).toBe(1);
    lu('cible').camp = 'groupe'; ver.camp = 'ennemis';
    poserLElan(lu('cible'), 2);
    lu('cible').prisesDepuisSonTour = undefined; // elle commence son tour Empoignée. LDB 14 l.159
    const battle = g().battle!;
    banc.setState({ battle: { ...battle, turn: battle.order.indexOf('cible'), acted: false, action: null } });
    g().ouvrirLEmpoignade(ver.id);
    draineCascade(g, 5, undefined, () => 'briser');
    expect([hasCondition(lu('cible'), COND.empetre), invoques().length]).toEqual([false, 0]);
  });
});
