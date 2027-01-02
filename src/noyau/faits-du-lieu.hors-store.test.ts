/**
 * Les Conditions du lieu dans un sort, et les passifs que le lieu tient ou retire (op `tantQue`, Trait prêté).
 * LRCC 23 l.427 ; LDB 48 l.593-601 ; VDM 97 l.101-105 ; LDB 48 l.776-783
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { conditionSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { effectiveChar } from '../engine/characteristics';
import { effectiveTalents } from '../engine/talentsPossedes';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { type Condition } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { testValue } from '../engine/skills';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combatConditionCtx } from './combat/flowEval';
import { applyCast } from './combat/resolutionDuSort';
import { avecLaPosition } from './compagnies';
import type { EtatDeJeu } from './etat';
import { faitsDuLieu } from './faitsDuLieu';
import { actorIn } from './monde/combatants';
import { type Scene } from './monde/scene';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { carteEcrite } from './worldMap';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { evalCondition } from '../engine/conditionsDuFlux';

const SORT = 'sort-du-lieu-de-fixture';
const FORCE: GameOp = { op: 'charMod', characteristic: 'force', mod: 30 };
/** La base vivante et un sort qui donne +30 Force à sa cible sous `condition`. */
const sousLe = (condition: Condition) => catalogueAvec({
  'spells.json': [{
    id: SORT, type: 'spells', label: 'Sort du lieu', famille: 'arcane', cn: 0,
    range: { kind: 'distance', value: 20, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, desc: 'Sort de fixture.', source: { book: 'livre-de-base', page: 1 },
    effects: { kind: 'si', condition, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [FORCE] } } },
  }],
} as never);

const bataille = (...combatants: Combatant[]): EtatDeJeu['battle'] => {
  const order = combatants.map((c) => c.id);
  return { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as EtatDeJeu['battle'];
};
const corps = (id: string, x: number, champs: Partial<Combatant> = {}, camp: Combatant['camp'] = 'groupe'): Combatant => combattantDeTest({ id, label: id, camp, pos: { x, y: 0 }, ...champs } as never);
const dehors = (champs: Partial<Scene> = {}): Scene => ({ ...emptyScene('scene-du-lieu'), ambiance: 'exterieur', ...champs });
const MIDI = 12 * 60;
const lu = (banc: Banc, id: string): Combatant => actorIn(banc.getState(), id)!;

/** La cible du sort gagne-t-elle la Force que `condition` garde, là où l'état la met ? */
function lance(condition: Condition, etat: Partial<EtatDeJeu> = {}, cible: Partial<Combatant> = {}): boolean {
  const banc = ouvrirLeBanc({ catalogue: sousLe(condition) });
  banc.setState({ mode: 'battle', scene: dehors(), gameTime: MIDI, lightLevel: 0, party: [], journal: [], battle: bataille(corps('mage', 0), corps('cible', 1, cible, 'ennemis')), ...etat });
  const avant = effectiveChar(lu(banc, 'cible'), 'force', banc.getState().catalogue);
  applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'cible')], entreeDe('spells', SORT, banc.getState().catalogue)!, { cast: true, roll: 30, target: 70, sl: drFixe(0), base: 40, isCritical: false, isFumble: false } as never, false);
  return effectiveChar(lu(banc, 'cible'), 'force', banc.getState().catalogue) === avant + 30;
}

describe('une Condition du lieu dans le Flow d’un sort', () => {
  it('`eclairage` lit la case de l’acteur désigné, sa négation comprise', () => {
    const noir: Condition = { kind: 'eclairage', who: 'target', est: ['noir'] };
    expect([0, 0.2, 1].map((lightLevel) => lance(noir, { lightLevel }))).toEqual([true, false, false]);
    expect([0, 0.2, 1].map((lightLevel) => lance({ kind: 'not', of: noir }, { lightLevel }))).toEqual([false, true, true]);
    expect([0, 0.2, 1].map((lightLevel) => lance({ kind: 'eclairage', who: 'caster', est: ['penombre'] }, { lightLevel }))).toEqual([false, true, false]);
  });
  it('un corps qui voit dans le noir n’y est pas éclairé pour autant', () => {
    expect(lance({ kind: 'eclairage', who: 'target', est: ['noir'] }, {}, { traits: [{ id: 'infravision' }] })).toBe(true);
  });
  it('`terrain` lit la case du corps, pas celle du voisin', () => {
    const eau = dehors();
    eau.layers = eau.layers.map((l, i) => (i ? l : { ...l, tiles: l.tiles.map((t, k) => (k === 1 ? 'eau' : t)) }));
    const dans: Condition = { kind: 'terrain', who: 'target', est: ['eau'] };
    expect([lance(dans, { scene: eau }), lance(dans), lance({ ...dans, who: 'caster' }, { scene: eau })]).toEqual([true, false, false]);
  });
  it('`pleinAir` et `astreVisible` lisent la scène, et l’heure pour l’astre', () => {
    const dedans = dehors({ ambiance: 'interieur' });
    expect([lance({ kind: 'pleinAir' }), lance({ kind: 'pleinAir' }, { scene: dedans })]).toEqual([true, false]);
    const soleil: Condition = { kind: 'astreVisible', astre: { id: 'soleil' } };
    expect([lance(soleil), lance(soleil, { gameTime: 0 }), lance(soleil, { scene: dedans })]).toEqual([true, false, false]);
  });
  it('l’heure du lieu vaut pour un contexte qui n’en dit pas (VDM 27 l.220)', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ mode: 'battle', scene: dehors(), gameTime: MIDI, party: [], journal: [], battle: bataille(corps('c', 0, { derniereCorruption: MIDI - 90 })) });
    const vaut = (condition: Condition, now?: number) => evalCondition(condition, combatConditionCtx(lu(banc, 'c'), { catalogue: banc.getState().catalogue, ...(now === undefined ? {} : { now }) }, faitsDuLieu(banc.getState)), banc.getState().catalogue);
    const dansLHeure: Condition = { kind: 'compare', subject: { who: 'target', field: 'minutesDepuisCorruption' }, op: '<=', value: 60 };
    expect([vaut(dansLHeure), vaut(dansLHeure, MIDI - 60), vaut({ kind: 'time', window: { afterHour: 11 } })]).toEqual([false, true, true]);
  });
  it('`milieu` lit le site de la compagnie, le milieu englobant admis', () => {
    const lieu = (id: string, x: number) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, region: { id } });
    const provenanceDesMilieux = { maison: 'fixture' };
    const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [
      { id: 'fagne', label: 'Fagne', milieux: ['marais-tempere'], provenanceDesMilieux }, { id: 'pre', label: 'Pré', milieux: ['prairie'], provenanceDesMilieux },
    ], places: [lieu('fagne', 0), lieu('pre', 10)], routes: [] } as never);
    const a = (ou: string) => ({ worldMap, ...avecLaPosition(ouvrirLeBanc().getState(), { lieu: lieuDeTest(ou) }) });
    expect(['fagne', 'pre'].map((ou) => lance({ kind: 'milieu', est: ['marais'] }, a(ou)))).toEqual([true, false]);
  });
});

describe('op `tantQue` : ce que le lieu tient, le lieu le retire', () => {
  const OMBRE: Condition = { kind: 'eclairage', who: 'target', est: ['penombre', 'noir'] };
  const discret: GameOp = { op: 'tantQue', when: OMBRE, passive: [{ op: 'skillMod', skill: { id: 'discretion', spec: 'urbaine' }, mod: 20 }] };
  const effrayant: GameOp = { op: 'tantQue', when: OMBRE, passive: [{ op: 'grantTrait', trait: { id: 'peur', value: 2 } }] };
  const discretion = (c: Combatant): number => testValue(c, { skill: { id: 'discretion', spec: 'urbaine' } });
  const traits = (c: Combatant): string[] => (c.traits ?? []).map((t) => `${t.id}${t.value ?? ''}`);
  const SOURCE = { kind: 'sort', id: 'armure-d-obscurite' } as const;
  /** `c` sous l'op `op` d'un sort, pour trois Rounds. */
  const ensorcele = (c: Combatant, op: GameOp): Combatant => { applyOps(c, [op], { idNeuf: idsDeTest, auteurId: null, label: 'sort', source: SOURCE, defaultDurationRounds: 3 }); return c; };
  function enCombat(lightLevel: number, ...combattants: Combatant[]): Banc {
    const banc = ouvrirLeBanc();
    banc.setState({ mode: 'battle', scene: dehors(), gameTime: MIDI, lightLevel, party: [], journal: [], battle: bataille(...combattants) });
    return banc;
  }

  it('+20 Discrétion en pénombre, perdu en pleine lumière, rendu à la pénombre, pour tout camp', () => {
    for (const camp of ['groupe', 'ennemis'] as const) {
      const nu = discretion(corps('c', 0, {}, camp));
      const banc = enCombat(0.2, ensorcele(corps('c', 0, {}, camp), discret));
      const parcours = [0.2, 1, 0.2].map((lightLevel) => { banc.setState({ lightLevel }); return discretion(lu(banc, 'c')) - nu; });
      expect(parcours, camp).toEqual([20, 0, 20]);
    }
  });
  it('un pas dans la lumière d’un allié suffit, en combat', () => {
    const lanterne = { activeEffects: [{ label: 'lanterne', bonus: 0, duration: { scale: 'permanent' }, light: { radiusM: 4 } }] } as unknown as Partial<Combatant>;
    const banc = enCombat(0, ensorcele(corps('c', 0), discret), corps('porteur', 8, lanterne));
    const nu = discretion(corps('c', 0));
    expect(discretion(lu(banc, 'c')) - nu).toBe(20);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'c' ? { ...c, pos: { x: 7, y: 0 } } : c)) } }));
    expect(discretion(lu(banc, 'c')) - nu).toBe(0);
  });
  it('hors combat, l’heure et la lumière d’un autre héros jugent le porteur', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ mode: 'exploration', scene: dehors(), partyPos: { x: 0, y: 0 }, gameTime: MIDI, lightLevel: null, battle: null, party: [ensorcele(corps('c', 0), discret), corps('b', 0)] } as never);
    const nu = discretion(corps('c', 0));
    const ecart = () => discretion(banc.getState().party[0]) - nu;
    expect(ecart()).toBe(0);
    banc.setState({ gameTime: 24 * 60 });
    expect(ecart()).toBe(20);
    banc.setState((s) => ({ party: [s.party[0], { ...s.party[1], activeEffects: [{ label: 'lanterne', bonus: 0, duration: { scale: 'permanent' }, light: { radiusM: 10 } }] } as never] }));
    expect(ecart()).toBe(0);
  });
  it('un héros en réserve n’est pas sur la scène du groupe', () => {
    const banc = ouvrirLeBanc();
    const { compagnies } = banc.getState();
    banc.setState({ mode: 'exploration', scene: dehors(), partyPos: { x: 0, y: 0 }, lightLevel: 0, battle: null, party: [ensorcele(corps('c', 0), effrayant)], compagnies: compagnies.map((x, i) => (i ? x : { ...x, reserve: [{ heros: ensorcele(corps('r', 0), effrayant), lieu: null }] })) } as never);
    expect([banc.getState().party[0], banc.getState().compagnies[0].reserve[0].heros].map(traits)).toEqual([['peur2'], []]);
  });
  it('une fiche de PNJ gardée hors rencontre se juge à sa case, dans sa scène', () => {
    const banc = ouvrirLeBanc();
    const feu = { id: 'feu', kind: 'prop', pos: { x: 12, y: 0 }, decor: { id: 'feu-camp' } };
    const pnj = (x: number) => ({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x, y: 0 } });
    const scene = (x: number) => dehors({ entities: [feu, pnj(x)] as never });
    banc.setState({ mode: 'exploration', scene: scene(0), partyPos: { x: 12, y: 0 }, gameTime: MIDI, lightLevel: 0, battle: null, party: [corps('h', 0)], fichesDesPnj: [{ sceneId: 'scene-du-lieu', fiche: ensorcele(corps('pnj', 0), effrayant) }] } as never);
    const traitsDuPnj = () => traits(banc.getState().fichesDesPnj[0].fiche);
    expect(traitsDuPnj()).toEqual(['peur2']);
    banc.setState({ scene: scene(11) });
    expect(traitsDuPnj()).toEqual([]);
  });
  it('le Trait est pris et rendu, sa psychologie avec lui, sans toucher au Trait que le porteur a en propre', () => {
    const banc = enCombat(1, ensorcele(corps('c', 0), effrayant), ensorcele(corps('natif', 2, { traits: [{ id: 'peur', value: 2 }] }), effrayant));
    const etat = () => ['c', 'natif'].map((id) => traits(lu(banc, id)));
    expect(etat()).toEqual([[], ['peur2']]);
    banc.setState({ lightLevel: 0 });
    expect(etat()).toEqual([['peur2'], ['peur2']]);
    expect(lu(banc, 'c').causesPeur).toBe(2);
    banc.setState({ lightLevel: 1 });
    expect(etat()).toEqual([[], ['peur2']]);
    expect(lu(banc, 'c').causesPeur).toBeFalsy();
  });
  it('le Trait s’en va avec l’effet qui le tient', () => {
    const banc = enCombat(0, ensorcele(corps('c', 0), effrayant));
    expect(traits(lu(banc, 'c'))).toEqual(['peur2']);
    banc.setState((s) => { s.battle!.combatants[0].activeEffects = []; return { battle: { ...s.battle! } }; });
    expect(traits(lu(banc, 'c'))).toEqual([]);
  });
  it('un Talent tenu sous Condition entre dans les Talents effectifs', () => {
    const banc = enCombat(0, ensorcele(corps('c', 0), { op: 'tantQue', when: OMBRE, passive: [{ op: 'grantTalent', talent: { id: 'vision-nocturne' } }] }));
    const possede = () => effectiveTalents(lu(banc, 'c')).some((t) => t.talentId === 'vision-nocturne');
    expect(possede()).toBe(true);
    banc.setState({ lightLevel: 1 });
    expect(possede()).toBe(false);
  });
  it('une aura prête son Trait à portée, et son `tantQue` se juge sur la case de qui la reçoit', () => {
    const aura = (passive: object[]) => ({ activeEffects: [{ label: 'aura', bonus: 0, duration: { scale: 'permanent' }, source: SOURCE, aura: { rangeM: 8, affects: 'tous', passive } }] }) as unknown as Partial<Combatant>;
    const banc = enCombat(0, corps('source', 0, aura([{ op: 'grantTrait', trait: { id: 'peur', value: 1 } }, discret])), corps('pres', 1), corps('loin', 15));
    const nu = discretion(corps('nu', 0));
    const etat = () => ['source', 'pres', 'loin'].map((id) => [traits(lu(banc, id)).join(), discretion(lu(banc, id)) - nu]);
    expect(etat()).toEqual([['', 0], ['peur1', 20], ['', 0]]);
    banc.setState({ lightLevel: 1 });
    expect(etat()).toEqual([['', 0], ['peur1', 0], ['', 0]]);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'pres' ? { ...c, pos: { x: 14, y: 0 } } : c)) } }));
    expect(etat()).toEqual([['', 0], ['', 0], ['', 0]]);
  });
  it('survit à la sauvegarde sans se doubler, et se rend après la reprise', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ mode: 'exploration', scene: dehors(), partyPos: { x: 0, y: 0 }, gameTime: MIDI, lightLevel: 0, battle: null, party: [ensorcele(corps('c', 0), effrayant)] } as never);
    expect(traits(banc.getState().party[0])).toEqual(['peur2']);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-12-24T00:00:00Z')), null, banc.getState().catalogue);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const repris = ouvrirLeBanc({ etat: chargerLaSave(lue, banc.getState().catalogue).etat });
    repris.setState((s) => ({ gameTime: s.gameTime + 1 }));
    expect(traits(repris.getState().party[0])).toEqual(['peur2']);
    repris.setState({ lightLevel: 1 });
    expect(traits(repris.getState().party[0])).toEqual([]);
  });
  it('chaque modificateur tenu se lit au jet : Caractéristique, Test qualifié, Test de tout genre, le meilleur Sort seul', () => {
    const force = (c: Combatant): number => testValue(c, { characteristic: 'force' });
    const nu = force(corps('c', 0));
    const sous = (...passive: GameOp[]): number[] => {
      const c = corps('c', 0);
      for (const op of passive) ensorcele(c, { op: 'tantQue', when: OMBRE, passive: [op] } as GameOp);
      const banc = enCombat(0, c);
      const dansLOmbre = force(lu(banc, 'c')) - nu;
      banc.setState({ lightLevel: 1 });
      return [dansLOmbre, force(lu(banc, 'c')) - nu];
    };
    expect(sous({ op: 'charMod', characteristic: 'force', mod: 10 })).toEqual([10, 0]);
    expect(sous({ op: 'testMod', characteristic: 'force', amount: 10 })).toEqual([10, 0]);
    expect(sous({ op: 'testMod', amount: -10 })).toEqual([-10, 0]);
    expect(sous({ op: 'charMod', characteristic: 'force', mod: 10 }, { op: 'charMod', characteristic: 'force', mod: 20 })).toEqual([20, 0]);
    const deux = ensorcele(ensorcele(corps('c', 0), discret), { ...discret, passive: [{ op: 'skillMod', skill: { id: 'discretion', spec: 'urbaine' }, mod: 10 }] } as GameOp);
    expect(discretion(lu(enCombat(0, deux), 'c')) - discretion(corps('nu', 0))).toBe(20);
  });
  it('l’authoring refuse une Condition étrangère au lieu et un `tantQue` dans un autre', () => {
    const admis = (op: object): string => parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus()).error?.issues.map((i) => i.message).join() ?? '';
    expect([discret, { ...discret, when: { kind: 'not', of: { kind: 'milieu', est: ['mer'] } } }].map(admis)).toEqual(['', '']);
    expect([{ ...discret, when: { kind: 'all', of: [OMBRE, { kind: 'engaged' }] } }, { op: 'tantQue', when: OMBRE, passive: [discret] }].map(admis)).toEqual([expect.stringContaining('« engaged »'), expect.stringContaining('se réunissent par `all`')]);
    expect(conditionSchema.safeParse({ kind: 'enPleineLumiere' }).success).toBe(false);
  });
});
