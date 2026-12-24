/**
 * Les mécanismes que la Haute Magie apporte aux Sorts : option sous un Test, dissipation, aura qui se renforce, zone errante,
 * quantité tirée une fois, errance, relance gardée d'un Domaine. HEPG 40 ; HEPG 42 ; VDM 02 l.70-97 ; #7492
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { consommerLaRelance } from '../engine/activeFlags';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { applyOps, type GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { castCommitZone } from './combatFlow';
import { cliquerSurLeCombattant } from './combatOrParty';
import { risquerLeSurmenage } from './surmenage';
import type { BattleState } from './etat';
import { emptyScene } from './monde/scene';
import { placeCombatant } from './monde/spawn';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';

const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const sequence = (...etapes: object[]) => ({ kind: 'sequence', etapes });
const AVEUGLE = { op: 'condition', id: { id: 'aveugle' }, value: 1 };
const HAUTE = 'haute-magie';
const sort = (nom: string, effects: object, champs: object = {}): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn: 2, range: { kind: 'distance', value: 40, unit: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 }, effects, ...champs,
} as Partial<SpellData>);
const affaiblir = { op: 'charMod', characteristic: 'force', mod: -10 };
const FM_INTERMEDIAIRE = { characteristic: 'force-mentale', difficulty: 'intermediaire' };

const EPROUVE = sort('eprouve', ops('target', affaiblir), { surincantation: [{ options: [
  { id: 'durer', label: 'Durer', dr: 2, epreuve: { test: FM_INTERMEDIAIRE, sort: { duration: { kind: 'rounds', value: 9 } } } }] }] });
const MALEFICE = sort('malefice', ops('target', affaiblir));
const FAVEUR = sort('faveur', ops('target', { ...affaiblir, mod: 10 }));
const PRIERE = sort('priere', ops('target', { ...affaiblir, characteristic: 'agilite', mod: 10 }), { family: 'invocation', cn: null });
const DISSIPE_LES_SORTS = sort('dissipe-les-sorts', ops('target', { op: 'dissiper', sorts: 'tous' }), { duration: { kind: 'instant' } });
const DISSIPE_LES_PRIERES = sort('dissipe-les-prieres', ops('target', { op: 'dissiper', prieres: true }), { duration: { kind: 'instant' } });
const DISSIPE_LA_RESERVE = sort('dissipe-la-reserve', ops('target', { op: 'dissiper', focalisation: true }), { duration: { kind: 'instant' } });
const AURA = sort('aura', sequence(ops('target', { op: 'grantTrait', trait: { id: 'protection', value: 9 } }),
  ops('caster', { op: 'effetsDeclenches', effects: [{ trigger: 'onCastResolved', on: 'porteurs', domaines: [HAUTE], flow: ops('target', { op: 'indiceMod', trait: { id: 'protection' }, amount: -1 }) }] })), { domainId: { id: HAUTE } });
const HAUT = sort('haut', ops('target', AVEUGLE), { domainId: { id: HAUTE } });
const ERRANT = (nom: string, mouvement: object) => sort(nom, sequence(ops('target', AVEUGLE), ops('caster', { op: 'zone', shape: 'disc', mouvement })),
  { target: { kind: 'area', span: 'radius', meters: 2 } });
const TABLE = { id: 'vdm-mouvements-du-vortex' };
const VORTEX = ERRANT('vortex', { table: TABLE, trajectoire: { characteristic: 'force-mentale', difficulty: 'accessible' } });
const TEMPETE = ERRANT('tempete', { table: TABLE });
const PARTAGE = sort('partage', ops('target', { ...affaiblir, mod: 0, tirage: { tire: 'gain', de: { dice: { n: 3, sides: 10 } } } }, { ...affaiblir, characteristic: 'agilite', mod: 0, tirage: { tire: 'gain' } }));
const pousser = (direction: string) => ({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'push', meters: 4, direction }] }] });
const errer = (nom: string, direction: string) => sort(nom, ops('target', { op: 'effetsDeclenches', effects: [{ trigger: 'onTurnStart', on: 'soi', flow: ops('target', pousser(direction), { op: 'loseTurn', what: 'movement' }) }] }));
const ERRE_A_L_EST = errer('erre-a-l-est', 'E');
const SORTS = [EPROUVE, MALEFICE, FAVEUR, PRIERE, DISSIPE_LES_SORTS, DISSIPE_LES_PRIERES, DISSIPE_LA_RESERVE, AURA, HAUT, VORTEX, TEMPETE, PARTAGE, ERRE_A_L_EST];

/** Un lanceur (Langue 85, Bonus de Force Mentale 4) et une cible à 6 m, en combat. */
function ouvrirLeCombat(cible: SurchargeDeCombattant = {}, autres: Combatant[] = []) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', kind: 'heros', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(60), characteristics: { intelligence: 50, sociabilite: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'priere', characteristic: 'sociabilite', advances: 35 }],
    talents: [{ talentId: 'invocation', spec: 'sigmar', times: 1 }, { talentId: 'beni', spec: 'sigmar', times: 1 }], spells: SORTS.map((s) => s.id),
  });
  const visee = combattantDeTest({ id: 'cible', label: 'Cible', kind: 'ennemi', pos: { x: 9, y: 6 }, wounds: blessuresDeBase(60), ...cible });
  const combatants = [lanceur, visee, ...autres];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('haute-magie'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.kind === 'heros'), net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, acteur: (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}
/** Incante `s` sur `vise` au dé `de` (13 sous 85 : 7 DR), une Action rendue, avec `options`, et joue les étapes qui suivent. */
function incanter(banc: Banc, s: EntreeVivante<SpellData>, { vise = 'cible', de = 13, options = [], poser }: { vise?: string; de?: number; options?: string[]; poser?: PoseDe } = {}) {
  const jeu = banc.getState;
  banc.setState((e) => ({ battle: { ...e.battle!, acted: false } }));
  jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(jeu, vise, { confirm: true });
  jeu().jetLancer('incantation');
  jeu().jetImposerLeResultat('incantation', de);
  if (options.length) jeu().jetRegler('incantation', 'optionsDeSurincantation', options.map((o) => `spells:${s.id}:${o}`));
  const pose = jeu().battle!.combatants.find((c) => c.id === vise)!.pos!;
  if (s.target?.kind === 'area') castCommitZone(jeu, banc.setState, pose);
  jeu().jetValider('incantation');
  const vues = draineEtapes(jeu, 40, poser);
  if (jeu().pendingCast) jeu().jetValider('incantation');
  return [...vues, ...draineEtapes(jeu, 40, poser)];
}
const portes = (c: Combatant) => (c.activeEffects ?? []).map((e) => e.sourceSpellId);

describe('Mécanismes de la Haute Magie', () => {
  poserLesSorts(...SORTS);

  it.each([[1, 9], [99, 3]])('l’option sous un Test : au dé %i, le Sort dure %i Rounds, ses DR dépensés (HEPG 42 l.247)', (de, rounds) => {
    const { banc, acteur } = ouvrirLeCombat();
    const vues = incanter(banc, EPROUVE, { options: ['durer'], poser: (e) => (e.kind === 'epreuveDOption' ? de : undefined) });
    expect(vues.filter((v) => v.kind === 'epreuveDOption').map((v) => v.actorId ?? v.participants?.[0]?.id)).toHaveLength(1);
    expect(acteur('cible').activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: rounds }]);
  });

  it('dissiper : les Sorts sans les Prières, les Prières sans les Sorts, la réserve de Focalisation (HEPG 42 l.93-95)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    for (const s of [MALEFICE, FAVEUR, PRIERE]) incanter(banc, s);
    expect(portes(acteur('cible'))).toEqual([MALEFICE.id, FAVEUR.id, PRIERE.id]);
    incanter(banc, DISSIPE_LES_SORTS);
    expect(portes(acteur('cible'))).toEqual([PRIERE.id]);
    incanter(banc, MALEFICE);
    incanter(banc, DISSIPE_LES_PRIERES);
    expect(portes(acteur('cible'))).toEqual([MALEFICE.id]);
    acteur('cible').focus = { spell: MALEFICE.id, dr: 5 };
    incanter(banc, DISSIPE_LA_RESERVE);
    expect(acteur('cible').focus).toBeUndefined();
  });

  it('l’aura se renforce à chaque autre Sort du Domaine, jamais à elle-même ni à un Sort d’ailleurs (HEPG 42 l.197)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    const indice = () => acteur('cible').traits?.find((t) => t.id === 'protection')?.value;
    incanter(banc, AURA);
    expect(indice()).toBe(9);
    incanter(banc, MALEFICE);
    expect(indice()).toBe(9);
    incanter(banc, HAUT);
    expect(indice()).toBe(8);
    incanter(banc, HAUT);
    expect(indice()).toBe(7);
  });

  it('une quantité tirée une fois vaut pour chaque Caractéristique qui la lit (HEPG 42 l.165)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    incanter(banc, PARTAGE, { poser: (e) => (e.de ? 17 : undefined) });
    expect(acteur('cible').activeEffects?.map((e) => [e.characteristic, e.bonus])).toEqual([['force', 17], ['agilite', 17]]);
  });
});

describe('Zone errante (VDM 02 l.70-97)', () => {
  poserLesSorts(...SORTS);
  const zone = (banc: Banc) => banc.getState().battle?.zones?.[0];
  const parGenre = (des: Record<string, number>): PoseDe => (e) => des[e.kind];

  it('le Test de trajectoire réussi, elle part au cap choisi et frappe ce qu’elle balaie', () => {
    const { banc, acteur } = ouvrirLeCombat();
    incanter(banc, VORTEX, { poser: parGenre({ trajectoireDeZone: 1, mouvementDeZone: 10 }) });
    expect([zone(banc)?.errance?.centre.y, zone(banc)!.errance!.centre.x > 9, stacks(acteur('cible'), 'aveugle'), stacks(acteur('lanceur'), 'aveugle')]).toEqual([6, true, 1, 0]);
  });

  it('le Test raté, la table donne son cap : 1 la défait, 5 la fait frapper sur place, 9 la ramène sur le lanceur', () => {
    const jouer = (direction: number) => {
      const { banc, acteur } = ouvrirLeCombat();
      let n = 0;
      incanter(banc, VORTEX, { poser: (e) => (e.kind === 'trajectoireDeZone' ? 99 : e.kind === 'mouvementDeZone' ? (n++ ? 10 : direction) : undefined) });
      return [!!zone(banc), stacks(acteur('cible'), 'aveugle'), stacks(acteur('lanceur'), 'aveugle')];
    };
    expect([jouer(1), jouer(5), jouer(9)]).toEqual([[false, 0, 0], [true, 1, 0], [true, 1, 1]]);
  });

  it('sans trajectoire, elle ne bouge qu’à la fin du Tour de son lanceur (HEPG 42 l.225)', () => {
    const { banc, acteur } = ouvrirLeCombat();
    incanter(banc, TEMPETE);
    expect(stacks(acteur('cible'), 'aveugle')).toBe(0);
    const depart = { ...zone(banc)!.errance!.centre };
    banc.getState().terminerLeTour();
    let n = 0;
    draineEtapes(banc.getState, 40, (e) => (e.kind === 'mouvementDeZone' ? (n++ ? 10 : 4) : undefined));
    expect([zone(banc)!.errance!.centre.x > depart.x, stacks(acteur('cible'), 'aveugle')]).toEqual([true, 1]);
  });
});

describe('Errance (HEPG 42 l.137 ; VDM 08 l.111)', () => {
  poserLesSorts(...SORTS);
  /** La cible erre à l'est au début de son Tour ; rend sa case. */
  function errance(cible: SurchargeDeCombattant, autre: SurchargeDeCombattant = { pos: { x: 1, y: 1 } }) {
    const { banc, acteur } = ouvrirLeCombat(cible, [combattantDeTest({ id: 'autre', label: 'Autre', kind: 'ennemi', ...autre })]);
    incanter(banc, ERRE_A_L_EST);
    banc.getState().terminerLeTour();
    draineEtapes(banc.getState, 40);
    const { x, y } = acteur('cible').pos!;
    return [x, y];
  }

  it.each([['un héros', { kind: 'heros' }], ['un PNJ', { kind: 'pnj' }], ['une créature', { kind: 'ennemi' }]] as [string, SurchargeDeCombattant][])('%s part de quatre mètres', (_nom, cible) => {
    expect(errance(cible)).toEqual([11, 6]);
  });

  it('sans case libre, elle ne bouge pas', () => {
    expect(errance({}, { pos: { x: 10, y: 6 } })).toEqual([9, 6]);
  });
});

describe('Relances gardées pour un Domaine (HEPG 40)', () => {
  poserLesSorts(...SORTS);
  const RUNE = { op: 'freeReroll', domaines: [HAUTE], max: { bonusOf: 'force-mentale' }, aPorteeDeBras: true } as GameOp;
  const tracer = (c: Combatant, n: number) => { for (let k = 0; k < n; k++) applyOps(c, [RUNE], { auteurId: c.id, idNeuf: idsDeTest, source: { kind: 'domaine', id: HAUTE } }); };
  const runes = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.freeReroll).length;

  it('au plus le Bonus de Force Mentale, au seul jet d’un Sort du Domaine', () => {
    const { acteur } = ouvrirLeCombat();
    const lanceur = acteur('lanceur');
    tracer(lanceur, 6);
    expect(runes(lanceur)).toBe(4);
    expect([consommerLaRelance(lanceur, 'langue', true, 'feu'), consommerLaRelance(lanceur, 'langue', true), runes(lanceur)]).toEqual([null, null, 4]);
    expect([!!consommerLaRelance(lanceur, 'langue', true, HAUTE), runes(lanceur)]).toEqual([true, 3]);
  });

  it('perdues hors de portée de bras, gardées à un pas', () => {
    const { banc, acteur } = ouvrirLeCombat();
    const lanceur = acteur('lanceur');
    tracer(lanceur, 2);
    const { scene } = banc.getState();
    placeCombatant(lanceur, scene, { x: 7, y: 6 });
    expect(runes(lanceur)).toBe(2);
    placeCombatant(lanceur, scene, { x: 9, y: 6 });
    expect(runes(lanceur)).toBe(0);
  });

  it.each([['relancer', 0, 0], ['garder', 1, 1]])('un surmenage à %s', (choix, contrecoups, restantes) => {
    const { banc, acteur } = ouvrirLeCombat();
    Object.assign(acteur('lanceur'), { groups: ['elfe'] });
    tracer(acteur('lanceur'), 1);
    risquerLeSurmenage(banc.setState, acteur('lanceur'), HAUT as SpellData, 9, banc.getState().catalogue);
    let n = 0;
    draineEtapes(banc.getState, 20, (e) => (e.kind === 'surmenage' ? (n++ ? 99 : 2) : undefined), (e) => (e.kind === 'surmenageARelancer' ? choix : 'non'));
    expect([acteur('lanceur').castPenalties?.length ?? 0, runes(acteur('lanceur'))]).toEqual([contrecoups, restantes]);
  });

  it('la manœuvre se trace avec un nécessaire d’écriture et Lire/Écrire, sur un Test de Savoir (Magie) réussi', () => {
    const tenter = (champs: SurchargeDeCombattant, de: number) => {
      const { banc, acteur } = ouvrirLeCombat();
      Object.assign(acteur('lanceur'), { talents: [{ talentId: HAUTE, times: 1 }, { talentId: 'lire-ecrire', times: 1 }], items: [itemFromTrappingById('necessaire-d-ecriture', idsDeTest)!], ...champs });
      banc.getState().manoeuvrerSurSoi('runes-des-cadai');
      const etapes = draineEtapes(banc.getState, 20, (e) => (e.kind === 'testDeclenche' ? de : undefined));
      return [etapes.length > 0, runes(acteur('lanceur'))];
    };
    expect([tenter({}, 1), tenter({}, 99), tenter({ items: [] }, 1), tenter({ talents: [{ talentId: HAUTE, times: 1 }] }, 1)]).toEqual([[true, 1], [true, 0], [false, 0], [false, 0]]);
  });
});
