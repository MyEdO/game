/**
 * La Peur qu'un effet provoque : sa source, celui qui l'éprouve, son Indice qui monte, son Test à la fin du Round, sa fin avec
 * le combat. Les Sorts et la manœuvre sont des fixtures à la forme de leur donnée.
 * LDB 21 l.25, l.41, l.54-56 ; LDB 10 l.1047 ; CRB 041 l.23, l.41-45 ; VDM 51 l.136 ; VDM 57 l.66 ; #6289
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { changerLesZones } from './effets/echeances';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { checkBattleOver } from './combat/finDeCombat';
import { collectRoundEndPsych } from './combat/psychologie';
import { crochetDeLaFrayeur } from './combat/crochets';
import { effectiveSpellOf } from './combat/surincantation';
import { fearedSourcesTowards } from './combat/deplacement';
import { PASSE } from './laissezPasser.testkit';
import { sourcePsyAuCombat } from './monde/porteurs';
import { discTiles } from './monde/zones';
import { sortDeTest } from './sortDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { blessuresDeBase, combattantDeTest, profilDeTest } from '../engine/combattantDeTest.testkit';
import { dissipateSpell } from '../engine/dispel';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import type { OpsCtx } from '../engine/ops/contexte';
import { opIsHostileControl } from '../engine/polariteDesOps';
import { opPsy } from '../engine/psych/opsPsy';
import { drFixe } from '../engine/tests.testkit';
import { redigerLEntree } from '../hote/journal';
import { garanti } from '../lib/garanti';
import { idDEtiquetteDeSort } from '../lib/entityId';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, EffectSource } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const peur = (indice: number) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [opPsy.pose('peur', { indice })] } });
/** VDM 51 l.136 */
const OMBRE = sortDeTest('ombre-de-test', {
  label: 'Ombre', effects: { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 4, de: 'option' }, alors: peur(3), sinon: peur(1) }, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'area', span: 'diameter', metres: 6 },
  duration: { kind: 'rounds', value: 2 },
} as never);
/** VDM 57 l.62-66 */
const CENDRE = sortDeTest('cendre-de-test', {
  ...OMBRE, id: 'cendre-de-test', label: 'Cendre', effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }, opPsy.pose('peur', { indice: 1 })] } },
} as never);

/** VDM 51 l.136 */
const HANTISE = sortDeTest('hantise-de-test', {
  ...OMBRE, id: 'hantise-de-test', label: 'Hantise', effects: { kind: 'sequence', etapes: [peur(1), { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc' }] } }] },
} as never);

const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const catalogue = (coeur: Coeur) => catalogueDeTest({ ...livre, coeur, 'spells.json': [...(livre['spells.json'] ?? []), OMBRE, CENDRE, HANTISE] as never });

const COEURS: readonly Coeur[] = ['4e', '5e'];
const ETIQUETTE = idDEtiquetteDeSort('auteur', OMBRE.id);
let banc: Banc;
const g = () => banc.getState();
const relu = (id: string): Combatant => garanti(g().battle?.combatants.find((c) => c.id === id), id, 'combattant');
const peurs = (id = 'cible') => (relu(id).psychState ?? []).map((p) => [p.type, p.sourceId, p.indice, p.calmeDR]);
const dues = (id = 'cible') => collectRoundEndPsych(banc.getState, relu(id), g().battle!.round).map((d) => [d.kind, d.sourceId, d.sourceName, d.indice, d.prevDR]);

function combat(coeur: Coeur, cible: Partial<Combatant> = {}, auteur: Partial<Combatant> = {}): void {
  banc = ouvrirLeBanc({ catalogue: catalogue(coeur), desFixes: true });
  const a = combattantDeTest({ id: 'auteur', label: 'Auteur', camp: 'ennemis', pos: { x: 1, y: 1 }, wounds: blessuresDeBase(30), ...auteur });
  const c = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'groupe', pos: { x: 4, y: 1 }, wounds: blessuresDeBase(30), characteristics: { 'force-mentale': 30 }, ...cible });
  const order = [a.id, c.id];
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 12, 3), metresPerTile: 1 }, party: [structuredClone(c)], pendingCascade: null,
    battle: { combatants: [a, c], order, baseOrder: order, turn: 1, round: 1, log: [], zones: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never,
  });
}

/** `par` lance `id` sur `cibles`, `drDOption` DR à son option, pour `rounds` Rounds, sa zone centrée en `en` ; rend les sortes des étapes jouées, chaque dé à `de`. */
const lancer = (cibles: string[], drDOption = 0, { id = OMBRE.id, rounds = 2, de = 1, en = undefined as number | undefined, par = 'auteur' } = {}): string[] => {
  const sort = garanti(effectiveSpellOf({ spellId: id }, relu(par), g().catalogue), id, 'sort');
  const pose = en === undefined ? undefined : { centre: { x: en, y: 1 }, cases: discTiles({ x: en, y: 1 }, 1) };
  applyCast(banc.getState, banc.setState, PASSE, relu(par), cibles.map(relu), { ...sort, duration: { kind: 'rounds', value: rounds } } as never,
    { cast: true, roll: 10, target: 90, sl: drFixe(4), isCritical: false, isFumble: false }, false, undefined, { drDOption, ...(pose ? { pose } : {}) });
  return draineCascade(banc.getState, 60, () => de);
};
/** Joue jusqu'au Round `round`, chaque dé à 99 ; `aChaqueRound` à l'ouverture de chacun. */
const jouerJusquAu = (round: number, aChaqueRound: (round: number) => void): void => {
  while (g().battle!.round < round) {
    const avant = g().battle!.round;
    advanceTurn(banc.getState, banc.setState);
    if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
    draineCascade(banc.getState, 60, () => 99);
    if (g().battle!.round !== avant) aChaqueRound(g().battle!.round);
  }
};
/** Un effet de `source` pose la Peur, ou `type`, `indice` à `cible`, du lot de `auteurId` à la Durée `duree`. */
const poser = (indice: number, source: EffectSource, auteurId: string | null = 'auteur', cible = 'cible', type: 'peur' | 'terreur' = 'peur', duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> = {}): void => {
  applyOps(relu(cible), [opPsy.pose(type, { indice })], { ...duree, ...crochetDeLaFrayeur(banc.getState, banc.setState), idNeuf: g().forgerUnId, catalogue: g().catalogue, auteurId, source });
};
const MANOEUVRE: EffectSource = { kind: 'manoeuvre', id: 'souffle' };
const SORT: EffectSource = { kind: 'sort', id: OMBRE.id };

describe('un Sort qui provoque la Peur en est la source, pas son lanceur (VDM 51 l.136 ; VDM 57 l.66)', () => {
  it.each(COEURS)('%s : la Peur nomme le Sort et se teste à la fin du Round', (coeur) => {
    combat(coeur);
    lancer(['cible']);
    expect(peurs()).toEqual([['peur', ETIQUETTE, 1, 0]]);
    expect(dues()).toEqual([['peur', ETIQUETTE, OMBRE.label, 1, 0]]);
    expect(sourcePsyAuCombat(g().battle!, ETIQUETTE, g().catalogue)).toEqual({ id: ETIQUETTE, genre: 'sort', nom: OMBRE.label, pos: [] });
    expect(fearedSourcesTowards(banc.getState, g().battle!, relu('cible'), { x: 2, y: 1 }), 'un Sort sans zone n’a aucun lieu').toEqual([]);
  });

  it('l’option prise au même lancer porte la même Peur à son Indice', () => {
    combat('4e');
    lancer(['cible'], 4);
    expect(peurs()).toEqual([['peur', ETIQUETTE, 3, 0]]);
  });

  it.each([[0, 1], [4, 3]])('Sans Peur, %i DR à l’option : un seul Test, à l’Indice %i (LDB 10 l.1047)', (drDOption, indice) => {
    combat('4e', { talents: [{ talentId: 'sans-peur', times: 1 }] });
    expect(lancer(['cible'], drDOption)).toEqual(['psychologieDeCombat']);
    expect(peurs().map(([, source, i]) => [source, i])).toEqual([[ETIQUETTE, indice]]);
  });

  it('la Peur finit avec le Sort, au terme de sa Durée ou dissipé ; la Peur du lanceur demeure (VDM 51 l.134-136 ; LDB 46 l.163)', () => {
    const duLanceur = { type: 'peur' as const, sourceId: 'auteur', indice: 9, calmeDR: 0 };
    const autres = () => peurs().filter(([, source]) => source !== 'auteur').length;
    combat('4e', { psychState: [duLanceur] });
    lancer(['cible']);
    const parRound: [number, number][] = [[g().battle!.round, autres()]];
    jouerJusquAu(4, (round) => parRound.push([round, autres()]));
    expect(parRound).toEqual([[1, 1], [2, 1], [3, 0], [4, 0]]);
    expect(peurs().map(([, source]) => source)).toEqual(['auteur']);
    combat('4e', { psychState: [duLanceur] });
    lancer(['cible']);
    const retraits = dissipateSpell(g().battle!.combatants, OMBRE.id, 'auteur', [], g().catalogue);
    for (const { porteur, echus } of retraits) jouerLesFinsDEffet(banc.getState, banc.setState, porteur, echus);
    expect(retraits).toHaveLength(1);
    expect(peurs().map(([, source]) => source)).toEqual(['auteur']);
  });

  it.each([
    ['au Round 3, pour 4 Rounds', 3, 4, 7], ['au Round 2, pour 1 Round', 2, 1, 5],
  ] as const)('posé pour 4 Rounds et relancé %s : la Peur finit avec la plus tardive des deux ombres (VDM 57 l.62-66)', (_nom, relance, rounds, fin) => {
    combat('4e');
    lancer(['cible'], 0, { rounds: 4 });
    const sousLaPeur: number[] = [];
    jouerJusquAu(8, (round) => {
      if (round === relance) lancer(['cible'], 0, { rounds });
      if (peurs().length) sousLaPeur.push(round);
    });
    expect(sousLaPeur).toEqual([2, 3, 4, 5, 6, 7].filter((round) => round < fin));
  });

  it.each([
    ['à l’horloge, plus tardif', { defaultUntilTime: 100 }, { defaultUntilTime: 200 }, [{ scale: 'clock', until: 200 }]],
    ['à l’horloge, plus tôt', { defaultUntilTime: 200 }, { defaultUntilTime: 100 }, [{ scale: 'clock', until: 200 }]],
    ['sans terme', { defaultUntilTime: 200 }, {}, []],
  ] as const)('relancé %s : une seule fin, la plus tardive', (_nom, premier, second, fins) => {
    combat('4e');
    poser(1, SORT, 'auteur', 'cible', 'peur', premier);
    poser(1, SORT, 'auteur', 'cible', 'peur', second);
    expect((relu('cible').activeEffects ?? []).map((e) => e.duration)).toEqual(fins);
  });

  it('au journal, la Peur suit la ligne du Sort et ses Blessures', () => {
    combat('4e');
    lancer(['cible'], 0, { id: CENDRE.id });
    const lignes = g().battle!.log.map((l) => redigerLEntree(l.entree) ?? '');
    const rangs = [/lance Cendre/, /subit 5 Blessures/, /Cible subit Peur/].map((motif) => lignes.findIndex((l) => motif.test(l)));
    expect(rangs, lignes.join('\n')).toEqual([...rangs].sort((a, b) => a - b));
    expect(rangs).not.toContain(-1);
  });

  it('le lanceur pris dans sa zone l’éprouve ; la Peur naturelle de la cible envers lui reste entière', () => {
    combat('4e', { psychState: [{ type: 'peur', sourceId: 'auteur', indice: 3, calmeDR: 2 }] });
    lancer(['auteur', 'cible']);
    expect(peurs('auteur')).toEqual([['peur', ETIQUETTE, 1, 0]]);
    expect(peurs()).toEqual([['peur', 'auteur', 3, 2], ['peur', ETIQUETTE, 1, 0]]);
  });

  it('la Peur d’un Sort s’éteint avec le combat', () => {
    combat('4e');
    lancer(['cible']);
    expect(peurs(), 'prémisse : sous la Peur').toHaveLength(1);
    relu('auteur').dead = true;
    checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState, 60, () => 1);
    expect([g().battle!.over?.groupe, g().party[0].psychState ?? []]).toEqual(['victoire', []]);
  });

  it('aucune entité de scène ne prend l’id d’une étiquette de Sort', () => {
    const entite = { id: 'e', kind: 'heroStart', pos: { x: 0, y: 0 } };
    expect([entite, { ...entite, id: ETIQUETTE }].map((e) => sceneEntitySchema.safeParse(e).success)).toEqual([true, false]);
  });
});

describe('l’Indice d’une Peur portée monte, ne baisse jamais, et garde le cumul du Test étendu (LDB 21 l.25)', () => {
  it.each([
    ['plus haut', { indice: 2, calmeDR: 1 }, 4, [['peur', ETIQUETTE, 4, 1]], true],
    ['égal', { indice: 2, calmeDR: 1 }, 2, [['peur', ETIQUETTE, 2, 1]], true],
    ['plus bas', { indice: 3, calmeDR: 1 }, 2, [['peur', ETIQUETTE, 3, 1]], true],
    ['surmontée, au-dessus du cumul', { indice: 2, calmeDR: 3, surmontee: true }, 4, [['peur', ETIQUETTE, 4, 3]], true],
    ['surmontée, sous le cumul', { indice: 2, calmeDR: 3, surmontee: true }, 3, [['peur', ETIQUETTE, 2, 3]], false],
  ] as const)('%s', (_nom, portee, indice, attendue, due) => {
    combat('4e', { psychState: [{ type: 'peur', sourceId: ETIQUETTE, ...portee }] });
    poser(indice, SORT);
    expect(peurs()).toEqual(attendue);
    expect(dues()).toHaveLength(due ? 1 : 0);
  });
});

describe('la source surmontée en un seul Test par Sans Peur (LDB 10 l.1047)', () => {
  it.each([['réussi, la Peur reste surmontée', 41, 1, true], ['manqué, la Peur monte', 99, 3, false]] as const)('%s à une relance plus forte', (_nom, de, indice, surmontee) => {
    combat('4e', { talents: [{ talentId: 'sans-peur', times: 1 }] });
    expect(lancer(['cible'], 0, { de })).toEqual(['psychologieDeCombat']);
    expect(relu('cible').psychState?.[0].calmeDR ?? 0, 'prémisse : un cumul sous l’Indice de la relance').toBeLessThan(3);
    expect(lancer(['cible'], 4)).toEqual([]);
    expect(relu('cible').psychState?.map((p) => [p.indice, !!p.surmontee])).toEqual([[indice, surmontee]]);
  });
});

describe('qui l’éprouve (LDB 21 l.41, l.56)', () => {
  it.each([['4e', 'peur', true], ['4e', 'terreur', true], ['5e', 'peur', false], ['5e', 'terreur', false]] as const)('%s, %s de l’auteur sur un allié connu : %s (CRB 041 l.23, l.41-43)', (coeur, type, eprouvee) => {
    for (const [camp, attendue] of [['ennemis', eprouvee], ['groupe', true]] as const) {
      combat(coeur, { camp });
      poser(2, MANOEUVRE, 'auteur', 'cible', type);
      expect(peurs().length + draineCascade(banc.getState, 60, () => 99).length > 0, camp).toBe(attendue);
    }
  });

  it.each(COEURS)('%s : hors d’un Sort, la source est l’auteur', (coeur) => {
    combat(coeur);
    poser(2, MANOEUVRE);
    expect(peurs()).toEqual([['peur', 'auteur', 2, 0]]);
    expect(dues()).toEqual([['peur', 'auteur', 'Auteur', 2, 0]]);
  });

  it.each([
    ['auteur absent', {}, MANOEUVRE, null], ['auteur absent, d’un Sort', {}, SORT, null], ['auteur hors du combat', {}, MANOEUVRE, 'parti'],
    ['l’auteur lui-même', {}, MANOEUVRE, 'cible'], ['cible immunisée', { psychImmune: true }, MANOEUVRE, 'auteur'], ['cible immunisée, d’un Sort', { psychImmune: true }, SORT, 'auteur'],
  ] as const)('%s : rien ne se pose', (_nom, cible, source, auteurId) => {
    combat('4e', cible);
    poser(2, source, auteurId);
    expect([peurs(), dues()]).toEqual([[], []]);
  });
});

describe('la pose est hostile, comme celle d’une Terreur (LDB 21 l.25-27)', () => {
  it.each([['peur', true], ['terreur', true], ['frenesie', false]] as const)('%s : %s', (type, hostile) => {
    expect(opIsHostileControl(opPsy.pose(type, { indice: 1 }), catalogue('4e'))).toBe(hostile);
  });
});

/** Ce qui retient l'approche de la cible vers la case `x`. */
const retenue = (x: number): string[] => fearedSourcesTowards(banc.getState, g().battle!, relu('cible'), { x, y: 1 }).map((s) => s.id);
const zones = () => g().battle!.zones ?? [];
const journal = () => g().battle!.log.map((l) => redigerLEntree(l.entree) ?? '');

describe('la Peur d’un Sort se tient au milieu de sa zone, et finit avec elle (LDB 21 l.25-27 ; VDM 51 l.136 ; VDM 57 l.62-66)', () => {
  const HANTEE = idDEtiquetteDeSort('auteur', HANTISE.id);
  const hanter = (en: number, rounds = 9, par = 'auteur') => lancer(['cible'], 0, { id: HANTISE.id, rounds, en, par });
  const retirer = (n: number) => changerLesZones(banc.getState, banc.setState, zones().filter((_z, i) => i !== n));

  it('on ne s’en rapproche pas, on s’en éloigne librement, dedans comme dehors', () => {
    combat('4e');
    hanter(8);
    expect(sourcePsyAuCombat(g().battle!, HANTEE, g().catalogue).pos).toEqual([{ x: 8, y: 1 }]);
    expect([retenue(5), retenue(3)]).toEqual([[HANTEE], []]);
    relu('cible').pos = { x: 7, y: 1 };
    expect([retenue(8), retenue(6), retenue(5)]).toEqual([[HANTEE], [], []]);
  });

  it('chaque zone du même Sort retient l’approche ; la Peur demeure tant qu’il en reste une', () => {
    combat('4e');
    hanter(8);
    hanter(1);
    expect([retenue(5), retenue(3)]).toEqual([[HANTEE], [HANTEE]]);
    expect(retirer(1)).toEqual([]);
    expect([retenue(5), retenue(3)]).toEqual([[HANTEE], []]);
    expect(peurs()).toHaveLength(1);
    expect(retirer(0).map((l) => redigerLEntree(l))).toEqual([expect.stringMatching(/Cible.*Peur.*Hantise/)]);
    expect([peurs(), relu('cible').activeEffects ?? []]).toEqual([[], []]);
  });

  it('la zone d’un autre lanceur porte sa propre Peur', () => {
    combat('4e');
    const autre = combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', pos: { x: 11, y: 1 }, wounds: blessuresDeBase(30) });
    g().battle!.combatants.push(autre);
    hanter(8);
    hanter(1, 9, 'autre');
    const deLAutre = idDEtiquetteDeSort('autre', HANTISE.id);
    expect([retenue(5), retenue(3)]).toEqual([[HANTEE], [deLAutre]]);
    retirer(0);
    expect(peurs().map(([, source]) => source)).toEqual([deLAutre]);
    expect([retenue(5), retenue(3)]).toEqual([[], [deLAutre]]);
  });

  it('la zone échue au décompte des Rounds emporte la Peur que sa Durée portait encore', () => {
    combat('4e');
    hanter(8);
    zones()[0].duration = { scale: 'rounds', left: 1 };
    const parRound: [number, number][] = [];
    jouerJusquAu(3, (round) => parRound.push([round, peurs().length]));
    expect(parRound).toEqual([[2, 0], [3, 0]]);
    expect(journal().filter((l) => /Peur.*Hantise/.test(l) && !/Cible subit Peur/.test(l))).toHaveLength(1);
  });
});

/** Finit le Round en cours, chaque dé à 99, et ouvre le suivant. */
const finirLeRound = (): void => {
  jouerJusquAu(g().battle!.round + 1, () => {});
  if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
};

describe('qui voit la zone d’un Sort qui provoque la Peur l’éprouve à la fin du Round (LDB 21 l.25 ; VDM 51 l.136)', () => {
  const OMBRES = 'horreurs-noires';
  const OMBRE_DU_LIVRE = idDEtiquetteDeSort('auteur', OMBRES);
  const hanter = (drDOption = 0, rounds = 9) => lancer(['cible'], drDOption, { id: OMBRES, en: 8, rounds });
  const sources = (id = 'cible') => peurs(id).map(([, source, indice]) => [source, indice]);
  /** Mure, ou ouvre, la carte entre la cible et l'ombre. */
  const murer = (mure: boolean) => banc.setState({ scene: { ...g().scene!, walls: mure ? Array.from({ length: 3 }, (_, y) => ({ x: 5, y, side: 'E' as const })) : [] } });

  it.each([[0, 1], [2, 2], [4, 3], [6, 4]])('%i DR à l’option : Indice %i, au lanceur comme à la cible, hors de la zone', (drDOption, indice) => {
    combat('4e');
    hanter(drDOption);
    expect([sources(), sources('auteur')], 'rien au lancement').toEqual([[], []]);
    finirLeRound();
    expect([sources(), sources('auteur')]).toEqual([[[OMBRE_DU_LIVRE, indice]], [[OMBRE_DU_LIVRE, indice]]]);
    expect([retenue(5), retenue(3)]).toEqual([[OMBRE_DU_LIVRE], []]);
  });

  it('qui ne la voit pas ne l’éprouve pas ; qui la découvre plus tard l’éprouve au même Indice, une seule fois', () => {
    combat('4e');
    murer(true);
    hanter(4);
    finirLeRound();
    expect([sources(), sources('auteur')]).toEqual([[], []]);
    murer(false);
    const parRound: number[][] = [];
    jouerJusquAu(5, () => parRound.push(peurs().map(([, , indice]) => indice as number)));
    expect(parRound).toEqual([[3], [3], [3]]);
    expect(journal().filter((l) => /Cible subit Peur/.test(l))).toHaveLength(1);
  });

  it('la Peur surmontée ne revient pas à la vue suivante', () => {
    combat('4e', { talents: [{ talentId: 'sans-peur', times: 1 }] });
    hanter();
    advanceTurn(banc.getState, banc.setState);
    expect(draineCascade(banc.getState, 60, () => 1)).toContain('psychologieDeCombat');
    expect(relu('cible').psychState?.map((p) => !!p.surmontee)).toEqual([true]);
    const avant = journal().filter((l) => /Peur/.test(l) && /Cible/.test(l)).length;
    jouerJusquAu(4, () => {});
    expect(relu('cible').psychState?.map((p) => !!p.surmontee)).toEqual([true]);
    expect(journal().filter((l) => /Peur/.test(l) && /Cible/.test(l))).toHaveLength(avant);
  });

  it('la zone retirée emporte la Peur et n’en pose plus', () => {
    combat('4e');
    hanter();
    finirLeRound();
    changerLesZones(banc.getState, banc.setState, []);
    expect(peurs()).toEqual([]);
    finirLeRound();
    expect(peurs()).toEqual([]);
  });

  it('au dernier Round de la zone, le Test ouvert se joue avant qu’elle ne disparaisse : elle n’en laisse rien (LDB 10 l.1047)', () => {
    combat('4e', { talents: [{ talentId: 'sans-peur', times: 1 }] });
    hanter();
    zones()[0].duration = { scale: 'rounds', left: 1 };
    advanceTurn(banc.getState, banc.setState);
    const etape = g().pendingCascade?.participants[g().pendingCascade!.cursor];
    expect([etape?.kind, zones().length]).toEqual(['psychologieDeCombat', 1]);
    draineCascade(banc.getState, 60, () => 99);
    expect([zones(), peurs(), relu('cible').activeEffects?.filter((e) => e.flowAtExpiry) ?? []]).toEqual([[], [], []]);
  });
});

describe('la cible ne se garde que d’un Sort qui joue quelque chose sur elle au lancer (CRB 025 l.25 ; ADE II 21 l.477)', () => {
  /** L'auteur couvre la cible du Sort `id`, 2 DR à l'option ; ce qui s'ouvre à elle. */
  const couvrir = (coeur: Coeur, id: string, porte: Partial<Combatant>): [string | undefined, string[]] => {
    combat(coeur, { important: true, ...porte });
    const obsidienne = porte.fate ? [] : [{ ...itemFromTrappingById('pierre-d-obsidienne', idsDeTest, undefined, undefined, g().catalogue)!, equipped: true }];
    poserLInventaire(relu('cible'), obsidienne);
    recomputeLoadout(relu('cible'), g().catalogue);
    const sort = garanti(effectiveSpellOf({ spellId: id }, relu('auteur'), g().catalogue), id, 'sort');
    applyCast(banc.getState, banc.setState, PASSE, relu('auteur'), [relu('cible')], sort, { cast: true, roll: 10, target: 90, sl: drFixe(4), isCritical: false, isFumble: false }, false, undefined,
      { drDOption: 2, pose: { centre: { x: 4, y: 1 }, cases: discTiles({ x: 4, y: 1 }, 1) } });
    return [g().pendingFateSave?.source, (g().pendingCascade?.participants ?? []).map((e) => e.kind)];
  };

  it('Horreurs noires n’ouvre ni le Destin, qui reste entier, ni la Pierre d’obsidienne ; sa Peur vient à la fin du Round', () => {
    expect(couvrir('5e', 'horreurs-noires', { fate: 1 })).toEqual([undefined, []]);
    finirLeRound();
    expect([relu('cible').fate, peurs().length]).toEqual([1, 1]);
    expect(couvrir('4e', 'horreurs-noires', {})).toEqual([undefined, []]);
  });

  it('un Sort qui blesse la cible ouvre les deux', () => {
    expect(couvrir('5e', CENDRE.id, { fate: 1 })).toEqual(['avantLesDegats', []]);
    expect(couvrir('4e', CENDRE.id, {})).toEqual([undefined, ['sauvegarde']]);
  });
});

describe('sur le Soleil violet du livre (VDM 57 l.62-66 ; VDM 10 l.78-97)', () => {
  const CENDRE_DU_LIVRE = 'cendre-et-poussiere';
  const SOLEIL = idDEtiquetteDeSort('auteur', CENDRE_DU_LIVRE);
  /** Le Soleil violet part de l'auteur vers l'est ; ses dés : direction, mètres ; chaque autre à 1. */
  const des = (direction: number, metres: number): PoseDe => (e) => (e.kind === 'vortexDirection' ? direction : e.kind === 'vortexDistance' ? metres : 1);
  const soleil = (direction: number, metres: number, largeur = 30, cible: Partial<Combatant> = {}, drDOption = 4, coeur: Coeur = '4e') => {
    combat(coeur, { camp: 'ennemis', wounds: blessuresDeBase(90), pos: { x: 6, y: 5 }, characteristics: profilDeTest({ 'force-mentale': 1 }), ...cible }, { camp: 'groupe', pos: { x: 2, y: 5 }, characteristics: profilDeTest({ 'force-mentale': 20 }) });
    banc.setState({ scene: { ...emptyScene('scene-test', largeur, 11), metresPerTile: 1 } });
    const sort = garanti(effectiveSpellOf({ spellId: CENDRE_DU_LIVRE }, relu('auteur'), g().catalogue), CENDRE_DU_LIVRE, 'sort');
    applyCast(banc.getState, banc.setState, PASSE, relu('auteur'), [], sort, { cast: true, roll: 10, target: 90, sl: drFixe(4), isCritical: false, isFumble: false }, false, undefined, { drDOption });
    draineEtapes(banc.getState, 60, des(direction, metres), (e) => (e.kind === 'vortexCap' ? 'E' : undefined));
  };
  /** Déplace le Soleil à la fin du tour de son lanceur. */
  const deplacer = (direction: number, metres: number): void => {
    banc.setState({ battle: { ...g().battle!, round: g().battle!.round + 1, turn: 0 } });
    advanceTurn(banc.getState, banc.setState);
    draineEtapes(banc.getState, 60, des(direction, metres));
  };

  it('le Soleil violet retient l’approche, éprouve qui il approche et pas qui il fuit, puis emporte sa Peur en disparaissant', () => {
    soleil(4, 8);
    expect(peurs(), 'rien au passage').toEqual([]);
    finirLeRound();
    expect([zones().length, peurs().map(([, source, i]) => [source, i])]).toEqual([1, [[SOLEIL, 2]]]);
    const x = zones()[0].vortex!.centre.x;
    expect(x, 'prémisse : le Soleil a dépassé la cible').toBeGreaterThan(7);
    expect(fearedSourcesTowards(banc.getState, g().battle!, relu('cible'), { x: 7, y: 5 }).map((s) => s.id)).toEqual([SOLEIL]);
    expect(fearedSourcesTowards(banc.getState, g().battle!, relu('cible'), { x: 5, y: 5 })).toEqual([]);
    const approches = () => journal().flatMap((l, i) => (/source de Peur se rapproche/.test(l) ? [i] : []));
    deplacer(4, 2);
    expect(approches()).toEqual([]);
    deplacer(9, 3);
    const deplacee = journal().findIndex((l) => /se déplace de 3 m/.test(l));
    expect([deplacee > 0, approches().map((i) => i > deplacee), relu('cible').conditions.find((e) => e.id === 'brise')?.value], journal().join('\n')).toEqual([true, [true], 1]);
    deplacer(1, 0);
    expect([zones(), peurs(), relu('cible').activeEffects?.filter((e) => e.flowAtExpiry) ?? []]).toEqual([[], [], []]);
  });

  it('le nuage qui blesse la cible lui offre son Destin (CRB 025 l.25)', () => {
    soleil(4, 8, 30, { camp: 'groupe', important: true, fate: 1 }, 4, '5e');
    expect([g().pendingFateSave?.source, relu('cible').wounds.current]).toEqual(['avantLesDegats', 90]);
  });

  it('sans son option, le nuage ne provoque aucune Peur (VDM 57 l.66)', () => {
    soleil(4, 8, 30, {}, 0);
    finirLeRound();
    expect([zones().length, peurs()]).toEqual([1, []]);
  });

  it('sorti de la carte, le Soleil n’éprouve pas qui il a touché en passant, pas même par un Test ouvert après lui', () => {
    soleil(4, 20, 12, { talents: [{ talentId: 'sans-peur', times: 1 }] });
    expect(zones()).toEqual([]);
    finirLeRound();
    expect([peurs(), relu('cible').wounds.current < 90, journal().filter((l) => /Peur/.test(l))]).toEqual([[], true, []]);
  });
});
