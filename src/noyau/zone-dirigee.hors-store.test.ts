/**
 * La zone que son lanceur dirige à la fin de son Tour : un cap, le hasard de sa table, ou un emplacement pour son Action ;
 * l'aire de ses effets la suit. HEPG 46 l.133, l.243 ; LRCC 23 l.269
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLEtat, stacks } from '../engine/conditions';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { jouerLeSortLance } from './combatFlow';
import { enSequence, feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { humanizeOp } from './codex/humanize';
import type { CascadeStep } from './pendings';
import { poserLesSorts } from './sortDeTest.testkit';

const TABLE = { id: 'vdm-mouvements-du-vortex' };
const zone = (mouvement: object, champs: object = {}) => feuilleDOps('caster', { op: 'zone', shape: 'disc', mouvement, ...champs });
const disque = (meters: number) => ({ target: { kind: 'area', span: 'radius', meters } });
const auxSiens = (op: object) => ({ kind: 'si', condition: { kind: 'not', of: { kind: 'relation', who: 'target', is: 'adversaire' } }, alors: feuilleDOps('target', op) });
const couvrir = auxSiens({ op: 'effetDurable', effet: 'brumes-tournoyantes', dansLAire: true, passive: [{ op: 'incomingAttackMod', mode: 'distance', amount: -20 }] });
const brume = (nom: string, metres: number, champs: object = {}) => sortEnCombat(nom, enSequence(couvrir, zone({ dirige: { metres } })), { ...disque(4), duration: { kind: 'clock', value: 10, unit: 'minutes' }, ...champs });

const ESPRIT = sortEnCombat('esprit', enSequence(feuilleDOps('target', { op: 'condition', id: { id: 'aveugle' }, value: 1 }), zone({ table: TABLE, dirige: { metres: { n: 2, sides: 10 } } })), disque(2));
const BRUME = brume('brume', 8, { surincantation: [{ options: [{ id: 'peur', label: 'Peur', dr: 3, effects: auxSiens({ op: 'effetDurable', effet: 'brume-effrayante', dansLAire: true, passive: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 } }] }) }] }] });
const BRUME_EN_ROUNDS = brume('brume-en-rounds', 8, { duration: { kind: 'rounds', value: 5 } });
const BRUME_SUR_SOI = brume('brume-sur-soi', 8, { range: { kind: 'self' } });
const BRUME_FIXE = brume('brume-fixe', 0);
const TEMPETE = sortEnCombat('tempete', zone({ dirige: { metres: { charOf: 'force-mentale' }, action: true } }, { perRound: [{ op: 'wounds', amount: 10 }] }), disque(2));
const SORTS = [ESPRIT, BRUME, BRUME_EN_ROUNDS, BRUME_SUR_SOI, BRUME_FIXE, TEMPETE];
const PROTEGE = 'brumes-tournoyantes';
const allie = (id: string, x: number) => combattantDeTest({ id, label: id, kind: 'heros', pos: { x, y: 6 } });

/** Le lanceur (6), un allié proche (7), la cible adverse (9) et un allié au loin (11) ; `s` lancé sur `vise`. */
function incanter(s: EntreeVivante<SpellData>, vise = 'lanceur', options: string[] = []) {
  const { banc, acteur } = ouvrirLeCombatDeSorts(SORTS, {}, [allie('proche', 7), allie('loin', 11)]);
  incanterEnCombat(banc, s, { vise, options });
  const posee = () => banc.getState().battle?.zones?.[0];
  /** Finit le Tour du lanceur : `choix` au mouvement de la zone, ses dés posés par `poser`. Rend les étapes du mouvement. */
  const finir = (choix?: string, poser?: PoseDe): CascadeStep[] => {
    banc.getState().terminerLeTour();
    return draineEtapes(banc.getState, 40, poser, (e) => (e.kind === 'mouvementDeZone' ? choix : undefined)).filter((e) => e.kind === 'mouvementDeZone');
  };
  const effet = (id: string, effectId = PROTEGE) => acteur(id).activeEffects?.find((e) => e.effectId === effectId);
  const proteges = (effectId = PROTEGE) => ['lanceur', 'proche', 'cible', 'loin'].filter((id) => effet(id, effectId));
  const empecher = (etat: string) => poserLEtat(acteur('lanceur'), etat, 1, catalogueDuProcessus(), { auteur: null });
  return { banc, acteur, posee, finir, effet, proteges, empecher };
}

describe('Zone dirigée à défaut d’une table (HEPG 46 l.133)', () => {
  poserLesSorts(...SORTS);

  it('le lanceur choisit son cap, le dé donne ses mètres, elle frappe ce qu’elle balaie', () => {
    const { posee, finir, acteur } = incanter(ESPRIT, 'cible');
    const depart = { ...posee()!.errance!.centre };
    const [choix, de, ...reste] = finir('E', () => 6);
    expect([choix.options?.length, choix.defaultChoice, choix.actorId, de.de?.spec, reste]).toEqual([9, 'E', 'lanceur', { n: 2, sides: 10 }, []]);
    expect([posee()!.errance!.centre, stacks(acteur('cible'), 'aveugle'), stacks(acteur('loin'), 'aveugle')]).toEqual([{ ...depart, x: depart.x + 3 }, 1, 1]);
  });

  it('« laisser faire » jette la table', () => {
    const { posee, finir } = incanter(ESPRIT, 'cible');
    const etapes = finir('laisser', (e) => (e.de ? 1 : undefined));
    expect([etapes.map((e) => e.de?.spec), posee()]).toEqual([[undefined, { n: 1, sides: 10 }], undefined]);
  });

  it('un lanceur qui ne peut pas agir ne choisit rien : la table joue', () => {
    const { finir, empecher } = incanter(ESPRIT, 'cible');
    empecher('sonne');
    expect(finir('E', (e) => (e.de ? 5 : undefined)).map((e) => !!e.options)).toEqual([false]);
  });
});

describe('Aire qui suit la zone (HEPG 46 l.243)', () => {
  poserLesSorts(...SORTS);

  it('qui n’y est plus perd la protection, l’allié rejoint la gagne avec la Peur, jamais l’adversaire, et l’échéance reste celle du lancer', () => {
    const { banc, finir, effet, proteges, posee } = incanter(BRUME, 'lanceur', ['peur']);
    const avant = effet('proche')!.duration;
    expect([proteges(), proteges('brume-effrayante')]).toEqual([['lanceur', 'proche'], ['lanceur', 'proche']]);
    banc.setState((s) => ({ gameTime: s.gameTime + 3 }));
    expect(finir('E')).toHaveLength(1);
    expect([posee()!.errance!.centre.x, proteges(), proteges('brume-effrayante')]).toEqual([10, ['loin'], ['loin']]);
    expect([effet('loin')!.duration, effet('loin')!.aire]).toEqual([avant, { x: 10, y: 6, rayon: 2 }]);
  });

  it('une durée en Rounds ne repart pas non plus : l’allié rejoint prend ce qui reste à la zone', () => {
    const { finir, effet, posee } = incanter(BRUME_EN_ROUNDS);
    posee()!.rounds = 2;
    finir('E');
    expect(effet('loin')!.duration).toEqual({ scale: 'rounds', left: 2 });
  });

  it('un lancer garanti pose la même aire, que son lanceur dirige aussi', () => {
    const { banc, acteur } = ouvrirLeCombatDeSorts(SORTS, {}, [allie('loin', 11)]);
    jouerLeSortLance(banc.getState, banc.setState, acteur('lanceur'), acteur('lanceur'), entreeDe('spells', BRUME_SUR_SOI.id, catalogueDuProcessus())!, 2);
    const porteurs = () => banc.getState().battle!.combatants.filter((c) => c.activeEffects?.some((e) => e.effectId === PROTEGE)).map((c) => c.id);
    expect(porteurs()).toEqual(['lanceur']);
    banc.setState((s) => ({ battle: { ...s.battle!, acted: true } }));
    banc.getState().terminerLeTour();
    draineEtapes(banc.getState, 40, undefined, (e) => (e.kind === 'mouvementDeZone' ? 'E' : undefined));
    expect(porteurs()).toEqual(['loin']);
  });

  it('laissée en place, son défaut, elle garde les siens', () => {
    const { finir, proteges, posee } = incanter(BRUME);
    const [choix] = finir('laisser');
    expect([choix.defaultChoice, posee()!.errance!.centre.x, proteges()]).toEqual(['laisser', 6, ['lanceur', 'proche']]);
  });

  it('son Sort dissipé, elle part avec lui', () => {
    const { banc, proteges, posee } = incanter(BRUME);
    banc.setState((s) => ({ battle: { ...s.battle!, acted: false } }));
    banc.getState().dissiperLeSort('lanceur', BRUME.id, 'lanceur');
    draineEtapes(banc.getState, 40, () => 1);
    expect([posee(), proteges()]).toEqual([undefined, []]);
  });

  it('qui reste couvert garde le même effet', () => {
    const { finir, effet, proteges, acteur } = incanter(BRUME);
    acteur('proche').pos = { x: 8, y: 6 };
    const garde = effet('proche');
    finir('E');
    expect([proteges(), effet('proche') === garde]).toEqual([['proche', 'loin'], true]);
  });

  it.each([['sonne', BRUME], ['inconscient', BRUME], ['sonne', BRUME_FIXE]])('son lanceur %s, elle tombe avec ses effets', (etat, s) => {
    const { finir, empecher, proteges, posee } = incanter(s);
    empecher(etat);
    expect(finir('E')).toEqual([]);
    expect([posee(), proteges()]).toEqual([undefined, []]);
  });

  it('à zéro mètre, elle ne demande rien et reste', () => {
    const { finir, proteges, posee } = incanter(BRUME_FIXE);
    expect([finir('E'), proteges(), posee()!.errance!.centre.x]).toEqual([[], ['lanceur', 'proche'], 6]);
  });
});

describe('Zone déplacée pour une Action (LRCC 23 l.269)', () => {
  poserLesSorts(...SORTS);
  /** `nombre` tempêtes sur l'allié au loin, l'Action du lanceur rendue ou non : chacune mise sur la cible. */
  const jouer = (acted: boolean, nombre = 1) => {
    const jeu = incanter(TEMPETE, 'loin');
    for (let n = 1; n < nombre; n++) incanterEnCombat(jeu.banc, TEMPETE, { vise: 'loin' });
    jeu.banc.setState((s) => ({ battle: { ...s.battle!, acted } }));
    for (let clic = 0; clic < (acted ? 1 : 2); clic++) jeu.banc.getState().terminerLeTour(); // le garde-fou du tour gâché
    const etapes = draineEtapes(jeu.banc.getState, 40, undefined, (e) => (e.kind === 'mouvementDeZone' ? e.options!.find((o) => o.label === 'Frapper Cible')!.key : undefined)).filter((e) => e.kind === 'mouvementDeZone');
    return { ...jeu, etapes, centres: jeu.banc.getState().battle!.zones!.map((z) => Math.abs(z.errance!.centre.x - 9) <= 1) };
  };

  it('elle va où il veut à (Force Mentale) mètres de lui, son défaut sur l’adversaire', () => {
    const { etapes: [choix], centres } = jouer(false);
    expect([choix.options!.find((o) => o.key === choix.defaultChoice)!.label, centres]).toEqual(['Frapper Cible', [true]]);
  });

  it('elle coûte l’Action : déjà prise, rien ne s’offre ; deux tempêtes, une seule bouge', () => {
    expect(jouer(true)).toMatchObject({ etapes: [], centres: [false] });
    expect(jouer(false, 2).centres).toEqual([true, false]);
  });

  it('un lanceur qui ne peut pas agir la laisse où elle est, sans la perdre', () => {
    const { finir, empecher, posee, banc } = incanter(TEMPETE, 'loin');
    banc.setState((s) => ({ battle: { ...s.battle!, acted: false } }));
    empecher('sonne');
    expect([finir('laisser'), posee()!.errance!.centre.x]).toEqual([[], 11]);
  });
});

it('un mouvement nomme sa table ou ce dont le lanceur la dirige, la trajectoire et le nombre avec la table', () => {
  const juger = (mouvement: object) => parserSousCatalogue(effetsDeSortSchema, zone(mouvement), catalogueDuProcessus()).success;
  expect([{ table: TABLE, nombre: 2 }, { dirige: { metres: 4 } }, {}, { dirige: { metres: 4 }, nombre: 2 }].map(juger)).toEqual([true, true, false, false]);
});

it('le Codex dit comment le lanceur dirige la zone, et le hasard qui la mène sinon', () => {
  const dire = (mouvement: object) => humanizeOp({ op: 'zone', shape: 'disc', mouvement } as never);
  const hasard = dire({ table: TABLE });
  expect(dire({ table: TABLE, dirige: { metres: { n: 2, sides: 10 } } })).toBe(`${hasard}, ou de 2d10 m au cap que son lanceur choisit`);
  expect([8, 0].map((metres) => dire({ dirige: { metres } }))).toEqual([expect.stringMatching(/déplace de 8 m par Round/), expect.stringMatching(/ qui tient tant que son lanceur peut agir$/)]);
  expect(dire({ dirige: { metres: 40, action: true } })).toMatch(/pour une Action, où il veut à 40 m de lui$/);
});
