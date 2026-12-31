/**
 * Une manœuvre dont l'auteur jette le Test : son DR exigé et ses suites écrites en donnée, ce que lit le visé, la reprise de
 * l'étape, et l'usage qu'en fait l'IA. Fixtures déclarées au seam des datasets. #7491
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema } from '../../data/schemas/defs/creatures/maneuvers';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLEtat } from '../../engine/poseDesEtats';
import { elanDe, poserLElan } from '../../engine/elan';
import { cibleDuTest } from '../../engine/tests';
import { probabiliteDeReussite } from '../../engine/probabilitesDeTest';
import type { Combatant } from '../../engine/types';
import { projeter } from '../../hote/projection';
import { testScene } from '../../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { imposerLesD100, lesDesA } from '../battleRng.testkit';
import { donnerUnTourNeuf, heroFaceAUnEnnemi, reluDans } from '../combatDeTest.testkit';
import { jouerLaManoeuvreSansTest, jouerLaManoeuvre } from './passive';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { humanizeRefus } from '../codex/refus';
import { issuesDeLaManoeuvre } from '../monde/aiSpellValue';
import { jouerLeTourDeLIA } from '../ouvertureDuTour.testkit';
import { hoverTargeting } from '../targeting';
import { PASSE } from '../laissezPasser.testkit';
import { lancerLAttaque } from '../attaque.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

const SOURCE = { book: 'livre-de-base', page: 0 };
const ops = (liste: object[], on = 'target') => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const etat = (id: string) => ({ op: 'condition', id: { id } });
const blessures = (amount: unknown, plus: object = {}) => ops([{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true, ...plus }]);
const DIX_PLUS_DR = { sum: [10, { dr: 'auteur' }] };
const test = (jet: object, reussite: object, echec: object = ops([])) => ({ kind: 'test', test: jet, reussite, echec });
const effets = (flow: object, on: unknown = 'victime') => [{ trigger: 'onHit', on, flow }];
const technique = (id: string, plus: object) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi', effects: [], rendu: null, source: SOURCE, ...plus,
});
const figure = (id: string, flow: object, plus: object = {}) => technique(id, { activation: 'action', ciblage: 'melee', effects: effets(flow), ...plus });
const trait = (id: string, manoeuvres: string[], plus: object = {}) => ({ id, type: 'traits', label: id, grantsManeuvers: manoeuvres.map((m) => ({ id: m })), source: SOURCE, ...plus });
const AUTEUR = { characteristic: 'capacite-de-combat', jeteur: 'auteur' };
const MARQUE = 'blessure-du-round-de-test';
const marquee = { ouverte: { kind: 'has', who: 'caster', what: 'trait', ref: { id: MARQUE } } };

const MANOEUVRES = {
  exigee: technique('exigee-de-test', { effects: effets(test({ characteristic: 'agilite', drRequis: 2 }, ops([etat('empoisonne')]), {
    kind: 'sequence', etapes: [ops([etat('assourdi')]), { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -6 }, alors: ops([etat('aveugle')]) }],
  }), 'soi') }),
  penalisee: technique('penalisee-de-test', { effects: effets(test({ characteristic: 'agilite', drAjoutes: [{ dr: -1 }] },
    { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 0 }, alors: ops([etat('empoisonne')]), sinon: ops([etat('assourdi')]) }), 'soi') }),
  don: technique('don-de-test', { ...marquee, effects: effets(test({ characteristic: 'agilite' }, ops([{ op: 'grantTrait', trait: { id: 'moisson-de-test' }, durationRounds: 1 }])), 'soi') }),
  touche: figure('touche-de-test', test(AUTEUR, blessures(DIX_PLUS_DR), ops([etat('assourdi')])), { coutEnAvantage: 1 }),
  resistee: figure('resistee-de-test', test(AUTEUR, test({ characteristic: 'endurance' }, ops([etat('assourdi')]), blessures(DIX_PLUS_DR)))),
  opposee: figure('opposee-de-test', test(AUTEUR, test({ characteristic: 'endurance', opposed: { attacker: 'capacite-de-combat' } }, ops([etat('assourdi')]), blessures(0, { parDR: { every: 1, amount: 1, enCasDEchec: true } })))),
  suivie: figure('suivie-de-test', { kind: 'sequence', etapes: [test(AUTEUR, ops([etat('empoisonne')])), ops([etat('assourdi')])] }),
  garde: technique('garde-de-test', { effects: effets(ops([{ op: 'ap', amount: 1, durationRounds: 1 }]), 'soi') }),
  gardeApres: technique('garde-apres-de-test', { ...marquee, effects: effets(ops([{ op: 'ap', amount: 1, durationRounds: 1 }]), 'soi') }),
  hasardeuse: technique('hasardeuse-de-test', { effects: effets(test({ characteristic: 'agilite', drRequis: 2 }, ops([{ op: 'ap', amount: 1, durationRounds: 1 }]), blessures(10)), 'soi') }),
  forte: figure('forte-de-test', test(AUTEUR, blessures(40), ops([etat('assourdi')], 'caster'))),
  faible: figure('faible-de-test', test({ ...AUTEUR, drRequis: 6 }, ops([etat('assourdi')]))),
  sansTest: figure('sans-test-de-test', ops([etat('assourdi')])),
  tiree: figure('tiree-de-test', ops([etat('assourdi')]), { stat: 'capacite-de-tir', defense: 'esquive' }),
  auChoix: technique('au-choix-de-test', { effects: effets({ kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', cout: { en: 'avantage', points: 1 }, flow: ops([{ op: 'heal', amount: 5 }]) }, { id: 'non', label: 'Non', flow: ops([{ op: 'removeCondition', id: { id: 'sonne' } }]) }] }, 'soi') }),
};
poserLeDataset('maneuvers', (livre) => [...livre, ...Object.values(MANOEUVRES)] as never);
poserLeDataset('traits', (livre) => [...livre, ...[
  ...Object.values(MANOEUVRES).map((m) => trait(`trait-${m.id}`, [m.id])),
  trait(MARQUE, []),
  trait('moisson-de-test', [], { effects: [{ trigger: 'onKill', on: 'soi', flow: ops([etat('aveugle')]) }] }),
  trait('depit-de-test', [], { effects: [{ trigger: 'onOwnTestFailed', on: 'soi', flow: ops([etat('aveugle')]) }] }),
]] as never);
poserLeDataset('talents', (livre) => [...livre, {
  id: 'sang-de-test', type: 'talents', label: 'Sang', max: 1, test: null, source: SOURCE,
  effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'si', condition: { kind: 'woundsDealt', op: '>', value: 0 }, alors: ops([{ op: 'grantTrait', trait: { id: MARQUE }, durationRounds: 1 }]) } }],
}] as never);

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
  for (const c of [H, E]) {
    c.traits = []; c.talents = []; c.skills = [];
    c.characteristics = { ...c.characteristics, 'capacite-de-combat': 50, agilite: 30, endurance: 30 };
    poserLesBlessures(c, blessuresDeBase(100, 100, c));
    poserLElan(c, 0);
  }
});

const donner = (c: Combatant, ...ms: { id: string }[]): void => {
  c.traits = [...c.traits!, ...ms.map((m) => ({ id: `trait-${m.id}` }))];
  banc.setState({ battle: { ...g().battle! } });
};
const etats = (c: Combatant): string[] => reluDans(g, c).conditions.map((x) => x.id);
const perdues = (c: Combatant): number => reluDans(g, c).wounds.max - reluDans(g, c).wounds.current;
const etapes = () => g().pendingCascade?.participants ?? [];
const etapeEnCours = () => etapes()[g().pendingCascade!.cursor];
/** Joue l'étape en cours, son d100 tombé à `d100`. */
function jouerLEtape(d100: number): void {
  const { id } = etapeEnCours();
  lesDesA(5, d100, () => { g().jetLancer('cascade', id); g().jetValider('cascade'); });
}
/** Le héros joue la figure `m` sur l'ennemi, par le clic. */
function figurer(m: { id: string }): void {
  donner(H, m);
  g().armerLAttaque(m.id);
  cliquerSurLeCombattant(g, E.id, { confirm: true });
}
const surSoi = (): [string, string | null][] =>
  (projeter(g(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste.find((o) => o.id === 'manoeuvre-sur-soi-gratuite')?.candidats ?? [])
    .map((k) => [k.nom, humanizeRefus(k.refus, g().catalogue)]);

it('le réticule nomme le Test que la manœuvre jette : celui de l’auteur, celui de sa caractéristique d’attaque, ou aucun', () => {
  const vise = (m: { id: string }) => {
    donner(H, m);
    g().armerLAttaque(m.id);
    const survol = hoverTargeting(g, reluDans(g, H), reluDans(g, E));
    return survol.kind === 'ok' ? [survol.title, survol.skill] : survol;
  };
  expect([MANOEUVRES.resistee, MANOEUVRES.tiree, MANOEUVRES.sansTest].map(vise))
    .toEqual([['resistee-de-test', 'Capacité de Combat'], ['tiree-de-test', 'Projectiles'], ['sans-test-de-test', undefined]]);
});

describe('un Test sur soi sous un malus de DR : sa branche lit le DR compté', () => {
  it.each([['réussi à +0, il est sous 0', 30, ['assourdi']], ['réussi de 1, il tient', 28, ['empoisonne']]] as [string, number, string[]][])('%s', (_nom, d100, attendus) => {
    donner(H, MANOEUVRES.penalisee);
    g().manoeuvrerSurSoi(MANOEUVRES.penalisee.id);
    jouerLEtape(d100);
    expect(etats(H)).toEqual(attendus);
  });
});

describe('un Test à DR exigé et ses trois suites', () => {
  const SUITES: [string, number, string[]][] = [
    ['au DR exigé, la réussite', 5, ['empoisonne']],
    ['réussi sous le DR exigé, l’échec', 28, ['assourdi']],
    ['échoué de six DR, l’échec large', 94, ['assourdi', 'aveugle']],
  ];
  it.each(SUITES)('héros en fenêtre — %s', (_nom, d100, attendus) => {
    donner(H, MANOEUVRES.exigee);
    g().manoeuvrerSurSoi(MANOEUVRES.exigee.id);
    expect([etapeEnCours().kind, etapeEnCours().actorId, etats(H)]).toEqual(['testDeclenche', H.id, []]);
    jouerLEtape(d100);
    expect(etats(H)).toEqual(attendus);
  });

  it.each(SUITES)('ennemi en ligne — %s', (_nom, d100, attendus) => {
    donner(E, MANOEUVRES.exigee);
    lesDesA(5, d100, () => jouerLaManoeuvre(g, banc.setState, PASSE, E, { def: MANOEUVRES.exigee as never, indice: 0 }, null, 0, E));
    expect(g().pendingCascade ?? null).toBeNull();
    expect(etats(E)).toEqual(attendus);
  });

  it('la probabilité compte les jets qui atteignent le DR exigé', () => {
    const p = (requis: number) => probabiliteDeReussite(cibleDuTest(30), undefined, undefined, undefined, requis);
    expect([p(0), p(2), p(9)]).toEqual([0.3, 0.19, 0]);
  });
});

describe('un Don ouvert par une blessure du Round', () => {
  /** Le héros frappe l'ennemi de son arme, d100 à `d100`, et l'ennemi rate sa défense. */
  function frapper(): void {
    donnerUnTourNeuf(banc, H.id);
    g().armerLAttaque('arme');
    lesDesA(5, 10, () => {
      cliquerSurLeCombattant(g, E.id, { confirm: true });
      lancerLAttaque(g());
      g().jetValider('cascade');
    });
  }
  it('se ferme sans blessure, s’ouvre après elle, ne s’essaie qu’une fois, et paie au meurtre', () => {
    H.talents = [{ talentId: 'sang-de-test', times: 1 }];
    E.characteristics = { ...E.characteristics, 'capacite-de-combat': 1, agilite: 1 };
    donner(H, MANOEUVRES.don);
    const nom = MANOEUVRES.don.label;
    expect(surSoi()).toEqual([[nom, expect.stringContaining('le porteur')]]);
    frapper();
    expect(perdues(E)).toBeGreaterThan(0);
    expect(surSoi()).toEqual([[nom, null]]);
    g().manoeuvrerSurSoi(MANOEUVRES.don.id);
    jouerLEtape(5);
    expect(surSoi()).toEqual([]);
    expect(etats(H)).toEqual([]);
    const e = reluDans(g, E);
    poserLesBlessures(e, { ...e.wounds, current: 1 });
    frapper();
    expect(etats(H)).toContain('aveugle');
  });
});

describe('une figure sur autrui que son auteur jette', () => {
  it('sans Test d’attaque, elle ouvre un seul Test, celui de l’auteur, et paie Avantage et Action', () => {
    poserLElan(H, 3);
    figurer(MANOEUVRES.touche);
    expect(etapes().map((s) => [s.kind, s.actorId])).toEqual([['testDeclenche', H.id]]);
    expect([elanDe(reluDans(g, H)), g().battle!.acted]).toEqual([2, true]);
    // Les 2 Avantages gardés valent +20 au Test de combat de l'auteur. LDB 14 l.213
    jouerLEtape(4);
    expect([perdues(E), perdues(H)]).toEqual([17, 0]);
  });

  it('ratée, son suivi touche la cible et le Test raté est celui de l’auteur', () => {
    H.traits = [{ id: 'depit-de-test' }];
    E.traits = [{ id: 'depit-de-test' }];
    poserLElan(H, 1);
    figurer(MANOEUVRES.touche);
    jouerLEtape(90);
    expect([etats(E), etats(H)]).toEqual([['assourdi'], ['aveugle']]);
  });

  it('ratée par un ennemi en ligne, de même', () => {
    H.traits = [{ id: 'depit-de-test' }];
    E.traits = [{ id: 'depit-de-test' }];
    poserLElan(E, 1);
    donner(E, MANOEUVRES.touche);
    lesDesA(5, 90, () => jouerLaManoeuvreSansTest(g, banc.setState, PASSE, E, MANOEUVRES.touche.id, H));
    expect([etats(H), etats(E), elanDe(reluDans(g, E))]).toEqual([['assourdi'], ['aveugle'], 0]);
  });

  it('auteur à +5 et visé qui rate : « 10 + DR de l’auteur » vaut 15', () => {
    donner(E, MANOEUVRES.resistee);
    lesDesA(5, 4, () => jouerLaManoeuvreSansTest(g, banc.setState, PASSE, E, MANOEUVRES.resistee.id, H));
    expect(etapes().map((s) => [s.kind, s.actorId])).toEqual([['testDeclenche', H.id]]);
    jouerLEtape(90);
    expect(perdues(H)).toBe(15);
  });

  it('le Test opposé du visé s’oppose au jet de l’auteur, sans le rejeter, et ses effets lisent la marge nette', () => {
    donner(E, MANOEUVRES.opposee);
    imposerLesD100(4);
    jouerLaManoeuvreSansTest(g, banc.setState, PASSE, E, MANOEUVRES.opposee.id, H);
    vi.restoreAllMocks();
    expect(etapeEnCours().meta?.opposed?.aT).toMatchObject({ roll: 4, sl: 5, base: 50 });
    jouerLEtape(50);
    expect(perdues(H), '+5 contre −2').toBe(7);
  });

  it('la même opposition contre un visé sans fenêtre', () => {
    figurer(MANOEUVRES.opposee);
    jouerLEtape(4);
    expect([perdues(E), etats(E)], '+5 contre +3, au même dé').toEqual([2, []]);
  });

  it('reprise d’une sauvegarde, l’étape garde la pénalité de l’auteur et joue branche et suite sur la cible', () => {
    poserLEtat(H, 'empoisonne', 1, g().catalogue, { auteur: null });
    figurer(MANOEUVRES.suivie);
    expect(etapeEnCours()).toMatchObject({ base: 50, target: 40, meta: { choiceTargetId: E.id } });
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(g().pendingCascade)) });
    jouerLEtape(4);
    expect([etats(E), etats(H)]).toEqual([['empoisonne', 'assourdi'], ['empoisonne']]);
  });

  it('la cible disparue avant la résolution, la conséquence se perd', () => {
    figurer(MANOEUVRES.suivie);
    reluDans(g, E).dead = true;
    jouerLEtape(4);
    expect([etats(E), etats(H)]).toEqual([[], []]);
  });
});

describe('ce que le schéma refuse', () => {
  const juger = (m: object): string[] => {
    const r = parserSousCatalogue(schema, [m], catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.slice(1).join('.'));
  };
  const jete = test(AUTEUR, ops([etat('assourdi')]));
  it.each([
    ['une cible unique', figure('x', jete), []],
    ['un Test de l’auteur opposé', figure('x', test({ ...AUTEUR, opposed: { attacker: 'force' } }, ops([]))), ['effects.0.flow.test.jeteur']],
    ['une zone', figure('x', jete, { ciblage: 'zone' }), ['effects']],
    ['les ennemis alentour', figure('x', jete, { ciblage: 'adversairesAutour' }), ['effects']],
    ['tout le monde alentour', figure('x', jete, { ciblage: 'toutAutour' }), ['effects']],
    ['une variante sous une zone', figure('x', ops([]), { ciblage: 'zone', variants: [{ when: { coeur: '5e' }, effects: effets(jete) }] }), ['variants.0.effects']],
    ['les adversaires engagés', figure('x', jete, { effects: effets(jete, 'engages') }), ['effects.0.on']],
    ['un rayon', figure('x', jete, { effects: effets(jete, { near: 'soi', radiusM: 2 }) }), ['effects.0.on']],
    ['deux engagés', figure('x', jete, { effects: effets(jete, { pick: 'engages', max: 2 }) }), ['effects.0.on']],
    ['un seul engagé', figure('x', jete, { effects: effets(jete, { pick: 'engages', max: 1 }) }), []],
  ])('%s', (_nom, m, refus) => {
    expect(juger(m)).toEqual(refus);
  });
});

describe('l’offre d’une manœuvre à branches', () => {
  it('s’ouvre dès qu’une branche a un objet, se ferme quand aucune n’en a', () => {
    donner(H, MANOEUVRES.auChoix);
    expect(surSoi()).toEqual([]);
    poserLEtat(reluDans(g, H), 'sonne', 1, g().catalogue);
    banc.setState({ battle: { ...g().battle! } });
    expect(surSoi().map(([nom]) => nom)).toEqual([MANOEUVRES.auChoix.label]);
  });
});

describe('l’IA', () => {
  /** Le tour de l'ennemi, le héros en Auto-combat ; rend les manœuvres sur soi qu'il joue, l'Action déjà prise ou non. */
  function tourDeLIA(d100 = 20): [string, boolean][] {
    const joues: [string, boolean][] = [];
    const verbe = g().manoeuvrerSurSoi;
    H.aiControlled = true;
    banc.setState({ battle: { ...g().battle! }, manoeuvrerSurSoi: (id) => { joues.push([id, g().battle!.acted]); verbe(id); } });
    lesDesA(5, d100, () => jouerLeTourDeLIA(banc, H.id, E.id));
    return joues;
  }

  it('joue avant l’Action la gratuite sur soi qui vaut plus que son prix', () => {
    donner(E, MANOEUVRES.garde);
    expect(tourDeLIA()).toEqual([[MANOEUVRES.garde.id, false]]);
  });

  it.each([['du Mouvement restant', 4], ['aucun Mouvement', 0]])('joue après l’Action celle que sa frappe vient d’ouvrir, %s', (_nom, mouvement) => {
    E.movement = mouvement;
    E.talents = [{ talentId: 'sang-de-test', times: 1 }];
    H.characteristics = { ...H.characteristics, 'capacite-de-combat': 1, agilite: 1 };
    donner(E, MANOEUVRES.gardeApres);
    expect(tourDeLIA()).toEqual([[MANOEUVRES.gardeApres.id, true]]);
  });

  it('s’abstient de celle dont l’échec, à sa chance, coûte plus que la réussite ne rapporte', () => {
    donner(E, MANOEUVRES.hasardeuse);
    expect(tourDeLIA()).toEqual([]);
  });

  it('devant un choix, compte la branche qu’elle peut payer', () => {
    const attendues = (elan: number) => issuesDeLaManoeuvre(MANOEUVRES.auChoix as never, E, E, elan, g().catalogue).map((i) => i.ops.map((o) => o.op.op));
    expect([attendues(1), attendues(0)]).toEqual([[['heal']], [['removeCondition']]]);
  });

  it('joue la figure qui vaut plus que sa frappe', () => {
    donner(E, MANOEUVRES.forte);
    tourDeLIA();
    expect(perdues(H)).toBe(40);
  });

  it('frappe quand la figure vaut moins', () => {
    H.characteristics = { ...H.characteristics, 'capacite-de-combat': 1, agilite: 1 };
    donner(E, MANOEUVRES.faible);
    tourDeLIA();
    expect(perdues(H)).toBeGreaterThan(0);
  });
});
