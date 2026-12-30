/** La psychologie qu'un Sort éteint, inspire ou fait naître (ops `immunitePsy`, `peurInspiree`, `psychDevient`,
 *  `beginPsych`). LDB 48 l.808 ; LDB 43 l.129 ; VDM 08 l.315 ; VDM 09 l.351 ; VDM 10 l.549 */
import { describe, expect, it } from 'vitest';
import { careers, creatures, gods, groups } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { endOfRound } from './conditions';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { afflictionsDe, effectivePsychTraits, fearSourceFor, psychImmuneToFrom, sourceCombattant } from './psychology';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();
const SORT = { kind: 'sort', id: 'alerte' } as const;
/** `ops` posées sur `c` par un Sort de `rounds` Rounds que lance `caster`. */
const lancer = (c: Combatant, ops: GameOp[], rounds = 2, caster?: Combatant) =>
  applyOps(c, ops, { idNeuf: idsDeTest, auteurId: caster?.id ?? null, catalogue: cat, label: 'effet de fixture', source: SORT, defaultDurationRounds: rounds, ...(caster ? { caster } : {}) });
const heros = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'h', camp: 'groupe', ...over });
const horreur = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'e', camp: 'ennemis', ...over });
const inspire = (h: Combatant, e: Combatant) => fearSourceFor(h, sourceCombattant(e), undefined, cat);
const PEUR: GameOp = { op: 'immunitePsy', psychTypes: ['peur'] };
const TERREUR: GameOp = { op: 'immunitePsy', psychTypes: ['terreur'] };

describe('`immunitePsy` posée par un Sort', () => {
  it('éteint Peur 2 le temps du Sort, qui revient à l’échéance', () => {
    const h = heros(), e = horreur({ causesPeur: 2 });
    expect(inspire(h, e)).toEqual({ kind: 'peur', indice: 2 });
    lancer(h, [PEUR]);
    expect(inspire(h, e)).toBeNull();
    endOfRound(h, idsDeTest);
    expect(inspire(h, e)).toBeNull();
    endOfRound(h, idsDeTest);
    expect(inspire(h, e)).toEqual({ kind: 'peur', indice: 2 });
  });
  it('la seule Terreur immunisée laisse la Peur de même Indice : LDB 21 l.75', () => {
    const h = heros(), e = horreur({ causesTerreur: 3 });
    expect(inspire(h, e)).toEqual({ kind: 'terreur', indice: 3 });
    lancer(h, [TERREUR]);
    expect(inspire(h, e)).toEqual({ kind: 'peur', indice: 3 });
    lancer(h, [PEUR]);
    expect(inspire(h, e)).toBeNull();
  });
  it('la Peur née d’une Terreur survit à l’immunité à la Peur : VDM 09 l.351', () => {
    const h = heros();
    lancer(h, [PEUR, { op: 'psychDevient', de: { id: 'terreur' }, vers: { id: 'peur' } }]);
    expect(inspire(h, horreur({ causesTerreur: 3 }))).toEqual({ kind: 'peur', indice: 3 });
    expect(inspire(h, horreur({ causesPeur: 3 }))).toBeNull();
    const [de, peur] = [sourceCombattant(horreur({ causesTerreur: 3 })), sourceCombattant(horreur({ causesPeur: 3 }))];
    expect([de, peur].map((s) => psychImmuneToFrom(h, s, 'peur', cat))).toEqual([false, true]);
  });
  it('tait une Animosité active le temps du Sort, et ne la guérit pas : LDB 48 l.808', () => {
    const cible = { nom: 'elfe' } as never;
    const h = heros({ psychTraits: [{ type: 'animosite', cible }] as never, psychState: [{ type: 'animosite', cible, active: true }] as never });
    const types = () => [effectivePsychTraits(h, cat).map((p) => p.type), afflictionsDe(h, cat).map((p) => p.type)];
    expect(types()).toEqual([['animosite'], ['animosite']]);
    lancer(h, [{ op: 'immunitePsy', psychTypes: ['animosite'] }], 1);
    expect(types()).toEqual([[], []]);
    endOfRound(h, idsDeTest);
    expect(types()).toEqual([['animosite'], ['animosite']]);
  });
});

describe('`peurInspiree` posée par un Sort', () => {
  it('Peur 1 aux seuls membres du Groupe : LDB 43 l.129', () => {
    const lanceur = heros();
    lancer(lanceur, [{ op: 'peurInspiree', indice: 1, groupes: ['peau-verte'] }]);
    expect(inspire(horreur({ groups: ['peau-verte'] as never }), lanceur)).toEqual({ kind: 'peur', indice: 1 });
    expect(inspire(horreur({ groups: ['humains'] as never }), lanceur)).toBeNull();
  });
});

describe('`beginPsych` causé par le lanceur', () => {
  const POSE: GameOp = { op: 'beginPsych', psychType: { id: 'peur' }, indice: 2, source: 'caster' };
  it('part au crochet avec sa source, le lanceur : VDM 10 l.549', () => {
    const c = horreur(), recues: unknown[] = [];
    applyOps(c, [POSE], { idNeuf: idsDeTest, auteurId: 'mage', catalogue: cat, source: SORT, onFrayeur: (_cible, frayeur, auteurId) => { recues.push([frayeur, auteurId]); return []; } });
    expect(recues).toEqual([[{ kind: 'peur', indice: 2, source: 'caster' }, 'mage']]);
    expect(c.psychState ?? []).toEqual([]);
  });
});

describe('les Groupes `myrmidien` et `vegetal`', () => {
  const porteurs = (dataset: readonly { id: string; grantGroups?: readonly string[] }[], g: string) => dataset.filter((e) => e.grantGroups?.includes(g)).map((e) => e.id).sort();
  it('Myrmidien : la déesse, son prêtre, le chevalier du Soleil flamboyant : LDB 42 l.163', () => {
    expect(groups.some((g) => g.id === 'myrmidien')).toBe(true);
    expect([porteurs(gods as never, 'myrmidien'), porteurs(careers as never, 'myrmidien')]).toEqual([['myrmidia'], ['chevalier-du-soleil-flamboyant', 'pretre-de-myrmidia']]);
  });
  it('Végétal : les plantes du bestiaire, jamais un champignon ni un mort-vivant : VDM 09 l.450', () => {
    expect(porteurs(creatures as never, 'vegetal')).toEqual(['chene', 'dryades', 'homme-arbre', 'liane-etrangleuse', 'liane-vipere', 'ronce-de-sang']);
  });
});
