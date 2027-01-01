/**
 * Ivresse portée par UN effet actif (`ActiveEffect.ivre`) : au cœur 4e, l'échec compté jusqu'au Bonus d'Endurance et le
 * dessoûlage (LDB 09 l.473-483, #6849) ; au cœur 5e, le Carousing (CRB 028 l.212-214) ; d'emblée et à durée
 * (CRB 031 l.89, l.98). La rangée tirée passe par la porte des dés et vit sous l'effet, qui l'emporte à son échéance.
 */
import { describe, it, expect } from 'vitest';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import type { Combatant } from './types';
import type { RNG } from './dice';
import {
  aDessouler, alcoholFailures, dessouler, modificateursDuDessoulage, drunkCharPenalties, EFFET_D_IVRESSE, isDrunk, porteurDIvresse,
} from './drunkenness';
import { SOURCE_DE_L_IVRESSE } from './passifsDIvresse';
import { suspendSource } from './suspension';
import { effectiveChar } from './characteristics';
import { echoirLesEffets, echuAHorloge, stacks } from './conditions';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { cleDeDe, demandesDeDes, desDeclaresDe } from './faitsDOp';
import { deFixe } from './dice.testkit';
import { ciblePsy } from './psych/ciblage';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { issueDeMarge } from './issueDeTest';
import { opsAuxDes } from './opsAuxDes.testkit';

/** LDB 09 l.473 */
const CARACTERISTIQUES_TOUCHEES = ['capacite-de-combat', 'capacite-de-tir', 'agilite', 'dexterite', 'intelligence'] as const;
/** Le même malus à chaque Caractéristique de l'ivresse. */
const malusDIvresseEgal = (n: number) => tableTotale(CARACTERISTIQUES_TOUCHEES, () => n);
/** Le malus d'ivresse à l'Intelligence, 0 sans lui. */
const malusDIntelligence = (c: Combatant): number => drunkCharPenalties(c, 'intelligence', CAT_4E)[0] ?? 0;

const source = { book: 'livre-de-base' };
/** Une gueule de bois telle que le document la déclare. */
type GueuleDeBois = NonNullable<LivreDeTest['drunkenness.json']>['gueuleDeBois'];
const GUEULE_4E: GueuleDeBois = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } };
const GUEULE_5E: GueuleDeBois = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 2 }] } };
/** Une rangée telle que le document la déclare. */
type Rangee = NonNullable<LivreDeTest['drunkenness.json']>['entries'][number];
const VERTIGE: Rangee = { id: 'vertige', label: 'Vertige', issue: 'staggering', min: 5, max: 6, ops: [{ op: 'mouvementOuAction' }] };
const HARGNE: Rangee = { id: 'hargne', label: 'Hargne', issue: 'belligerent', min: 7, max: 10, ops: [{ op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { id: 'tout' } }] };
const hardiesse = (mod: number): Rangee => ({ id: 'hardiesse', label: 'Hardiesse', issue: 'bravoure', min: 1, max: 4, ops: [{ op: 'skillMod', skill: { id: 'calme' }, mod }] });

/** Une Qualité de boisson du témoin. */
type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
const boisson = (id: string, particularite: Qualite['boisson']): Qualite => ({ id, type: 'qualities', label: `Bière ${id}`, polarite: 'atout', subType: 'boisson', source, boisson: particularite });

/** Le Tableau d'Ivresse du témoin sur 1d10, sa gueule de bois, et sa variante du cœur 5e qui republie rangées et gueule. */
const LIVRE: LivreDeTest = {
  'drunkenness.json': {
    id: 'ivresse', type: 'drunkenness', label: 'Ivresse du témoin', die: { n: 1, sides: 10 }, source, gueuleDeBois: GUEULE_4E,
    characteristics: [...CARACTERISTIQUES_TOUCHEES], malusParEchec: -10, echecsComptes: 3,
    entries: [hardiesse(15), VERTIGE, HARGNE],
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e' }, gueuleDeBois: GUEULE_5E, echecQuiEnivre: -5, heuresApresBoire: 2, entries: [hardiesse(25), VERTIGE, HARGNE] }],
  },
  'qualities.json': [
    boisson('leste', { epargne: ['capacite-de-combat', 'agilite'], issuesIgnorees: ['bravoure'] }),
    boisson('clemente', { auDessoulage: 20 }),
    boisson('punitive', { malusDoubles: true, demiEndurance: true }),
    boisson('ruineuse', { gueuleDeBoisEnJours: true }),
  ],
  'etats.json': [{ id: 'extenue', type: 'etats', label: 'Exténué', marqueCouleur: '#6a6a90', source }],
};
const CAT_4E = catalogueDeTest(LIVRE);
const CAT_5E = catalogueDeTest({ ...LIVRE, coeur: '5e' });

function hero(E = 30): Combatant {
  return blessuresSurLeProfil({
    id: 'h', name: 'Gunnar', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: E, initiative: 30, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], activeEffects: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], skills: [], talents: [], traits: [], psychTraits: [], movement: 4,
  }) as unknown as Combatant;
}

const ctxDe = (catalogue: OpsCtx['catalogue'], q: Partial<OpsCtx> = {}): OpsCtx => ({ auteurId: null, idNeuf: idsDeTest, catalogue, ...q });
/** Un Test de Résistance à l'alcool raté, de DR `sl`, à la minute `now`. */
const boit = (c: Combatant, cat: OpsCtx['catalogue'], rng: RNG, q: Partial<OpsCtx> = {}) => opsAuxDes(c, [{ op: 'intoxicate' }], ctxDe(cat, q), rng);
/** Un verre bu à un Test de Résistance à l'alcool réussi, de DR `sl`, à la minute `now`. */
const boitSansRater = (c: Combatant, cat: OpsCtx['catalogue'], rng: RNG, q: Partial<OpsCtx> = {}) => opsAuxDes(c, [{ op: 'intoxicate', reussi: true }], ctxDe(cat, q), rng);
/** Les effets d'ivresse de `c` : l'effet `ivre` et ce qui vit sous lui. */
const effetsDIvresse = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.effectId === EFFET_D_IVRESSE);
const echeances = (c: Combatant) => effetsDIvresse(c).map((e) => e.duration);

describe('cœur 4e — l’échec compté jusqu’au Bonus d’Endurance (LDB 09 l.473)', () => {
  it('chaque Test raté se compte ; au BE, la rangée tirée tient sous l’effet ivre, sans échéance avant le dessoûlage', () => {
    const c = hero(20);
    expect(faitsDe(boit(c, CAT_4E, deFixe(1)))).toEqual([{ genre: 'ivresse', cible: 'h', camp: 'groupe', valeur: 1, total: 1, malus: malusDIvresseEgal(-10) }]);
    expect(isDrunk(c)).toBe(false);
    expect(faitsDe(boit(c, CAT_4E, deFixe(1)))[0]).toEqual({ genre: 'ivresse', cible: 'h', camp: 'groupe', valeur: 1, total: 2, malus: malusDIvresseEgal(-20), ivre: 'hardiesse' });
    expect(porteurDIvresse(c)?.ivre).toEqual({ echecs: 2, rangee: 'hardiesse' });
    expect(effetsDIvresse(c).flatMap((e) => e.passive ?? [])).toEqual([{ op: 'skillMod', skill: { id: 'calme' }, mod: 15 }]);
    expect(echeances(c)).toEqual([{ scale: 'permanent' }, { scale: 'permanent' }]);
    expect(aDessouler(c)).toBe(true);
    expect(stacks(c, 'extenue', CAT_4E)).toBe(0);
  });

  it('le dé de la rangée passe par la porte : déclaré au seul Test qui atteint le BE, sa valeur posée fait foi', () => {
    const c = hero(20);
    expect(desDeclaresDe({ op: 'intoxicate' }, c, ctxDe(CAT_4E))).toEqual([]);
    boit(c, CAT_4E, deFixe(1));
    expect(desDeclaresDe({ op: 'intoxicate' }, c, ctxDe(CAT_4E)).map((d) => [d.champ, d.spec])).toEqual([['ivresse', { n: 1, sides: 10 }]]);
    boit(c, CAT_4E, deFixe(8));
    expect(porteurDIvresse(c)?.ivre?.rangee).toBe('hargne');
    expect(c.psychTraits?.some((p) => p.type === 'animosite' && p.cible === ciblePsy.groupe('tout'))).toBe(true);
  });

  it('−10 par échec aux CC, CT, Ag, Dex et Int, plafond −30, dans effectiveChar', () => {
    const c = hero(50);
    boit(c, CAT_4E, deFixe(1));
    expect(malusDIntelligence(c)).toBe(-10);
    for (const k of CARACTERISTIQUES_TOUCHEES) expect(drunkCharPenalties(c, k, CAT_4E)).toEqual([-10]);
    expect(drunkCharPenalties(c, 'force', CAT_4E)).toEqual([]);
    expect(effectiveChar(c, 'capacite-de-combat', CAT_4E)).toBe(30);
    for (let i = 0; i < 3; i++) boit(c, CAT_4E, deFixe(1));
    expect(alcoholFailures(c)).toBe(4);
    expect(malusDIntelligence(c)).toBe(-30);
  });

  it('un verre au Test réussi ne compte pas, et n’annonce aucun dé', () => {
    const c = hero(20);
    boit(c, CAT_4E, deFixe(1));
    expect(desDeclaresDe({ op: 'intoxicate', reussi: true }, c, ctxDe(CAT_4E, { issue: issueDeMarge(1) }))).toEqual([]);
    boitSansRater(c, CAT_4E, deFixe(1), { issue: issueDeMarge(1) });
    expect(porteurDIvresse(c)?.ivre).toEqual({ echecs: 1 });
  });

  it('Détermination : les malus d’ivresse suspendus le temps de l’effet, l’ivresse demeure (LDB 09 l.485)', () => {
    const c = hero(50);
    boit(c, CAT_4E, deFixe(1));
    suspendSource(c, SOURCE_DE_L_IVRESSE, { scale: 'rounds', left: 2 }, 'Détermination', 'determination-ivresse');
    expect([effectiveChar(c, 'capacite-de-combat', CAT_4E), alcoholFailures(c)]).toEqual([40, 1]);
  });
});

describe('dessoûlage — le DR du 1ᵉʳ Test fixe l’échéance, la gueule de bois la suit (LDB 09 l.483, #6849)', () => {
  it('au DR 3 : tout l’effet d’ivresse échoit dans 7 h, la gueule de bois du tableau jouée à cette échéance', () => {
    const c = hero(20);
    boit(c, CAT_4E, deFixe(1));
    boit(c, CAT_4E, deFixe(1));
    expect(faitsDe(dessouler(c, 1000, 3, CAT_4E))).toEqual([{ genre: 'ivresse', cible: 'h', camp: 'groupe', valeur: -1, duree: { minutes: 420 } }]);
    expect(echeances(c)).toEqual([{ scale: 'clock', until: 1420 }, { scale: 'clock', until: 1420 }]);
    expect(porteurDIvresse(c)?.flowAtExpiry).toEqual(GUEULE_4E);
    echoirLesEffets(c, echuAHorloge(1419), [], CAT_4E);
    expect([isDrunk(c), malusDIntelligence(c)]).toEqual([true, -20]);
    echoirLesEffets(c, echuAHorloge(1420), [], CAT_4E);
    expect([isDrunk(c), malusDIntelligence(c), c.activeEffects]).toEqual([false, 0, []]);
  });

  it('un sobre n’a rien à dessoûler', () => {
    expect(dessouler(hero(), 1000, 3, CAT_4E)).toEqual([]);
  });
});

describe('Ivre d’emblée, à durée (CRB 031 l.89, l.98)', () => {
  it('`intoxicate {ivre, durationHours}` : la rangée et ses ops sous l’échéance, aucun échec compté ; tout part à l’échéance', () => {
    const c = hero();
    opsAuxDes(c, [{ op: 'intoxicate', ivre: true, durationHours: 2 }], ctxDe(CAT_4E, { now: 600 }), deFixe(5));
    expect(porteurDIvresse(c)?.ivre).toEqual({ echecs: 0, rangee: 'vertige' });
    expect(effetsDIvresse(c).some((e) => e.mouvementOuAction)).toBe(true);
    expect(echeances(c)).toEqual([{ scale: 'clock', until: 720 }, { scale: 'clock', until: 720 }]);
    expect(malusDIntelligence(c)).toBe(0);
    echoirLesEffets(c, echuAHorloge(720), [], CAT_4E);
    expect([isDrunk(c), c.activeEffects]).toEqual([false, []]);
  });

  it('sans durée, ni de l’op ni de son contexte : erreur nommée, rien posé (#6723)', () => {
    const c = hero();
    expect(() => applyOps(c, [{ op: 'intoxicate', ivre: true }], ctxDe(CAT_4E))).toThrow(/durée de l’op.*intoxicate/);
    expect(c.activeEffects).toEqual([]);
  });

  it('la rangée lue est celle du tableau effectif : la variante du cœur 5e', () => {
    const rangeeSous = (cat: OpsCtx['catalogue']) => {
      const c = hero();
      opsAuxDes(c, [{ op: 'intoxicate', ivre: true, durationHours: 1 }], ctxDe(cat, { now: 0 }), deFixe(1));
      return effetsDIvresse(c).flatMap((e) => e.passive ?? []);
    };
    expect(rangeeSous(CAT_4E)).toEqual([{ op: 'skillMod', skill: { id: 'calme' }, mod: 15 }]);
    expect(rangeeSous(CAT_5E)).toEqual([{ op: 'skillMod', skill: { id: 'calme' }, mod: 25 }]);
  });
});

describe('cœur 5e — Carousing (CRB 028 l.212-214)', () => {
  it('un Test raté : Exténué, aucun échec compté, l’effet de la boisson deux heures, sans rangée', () => {
    const c = hero();
    boit(c, CAT_5E, deFixe(1), { issue: issueDeMarge(-1), now: 600 });
    expect(stacks(c, 'extenue', CAT_5E)).toBe(1);
    expect([alcoholFailures(c), malusDIntelligence(c), isDrunk(c)]).toEqual([0, 0, false]);
    expect(echeances(c)).toEqual([{ scale: 'clock', until: 720 }]);
    expect(porteurDIvresse(c)?.flowAtExpiry).toBeUndefined();
  });

  it('continuer de boire : le Test raté suivant tire STINKING DRUNK, l’échéance repoussée à deux heures du dernier verre, la gueule de bois de la variante', () => {
    const c = hero();
    boit(c, CAT_5E, deFixe(1), { issue: issueDeMarge(-1), now: 600 });
    expect(faitsDe(boit(c, CAT_5E, deFixe(1), { issue: issueDeMarge(-1), now: 660 })).filter((f) => f.genre === 'ivresse')).toEqual([
      { genre: 'ivresse', cible: 'h', camp: 'groupe', valeur: 0, ivre: 'hardiesse' },
    ]);
    expect(stacks(c, 'extenue', CAT_5E)).toBe(2);
    expect(effetsDIvresse(c).flatMap((e) => e.passive ?? [])).toEqual([{ op: 'skillMod', skill: { id: 'calme' }, mod: 25 }]);
    expect(echeances(c)).toEqual([{ scale: 'clock', until: 780 }, { scale: 'clock', until: 780 }]);
    expect(porteurDIvresse(c)?.flowAtExpiry).toEqual(GUEULE_5E);
    boit(c, CAT_5E, deFixe(1), { issue: issueDeMarge(-1), now: 700 });
    expect(echeances(c)).toEqual([{ scale: 'clock', until: 820 }, { scale: 'clock', until: 820 }]);
  });

  it('continuer de boire : un verre au Test RÉUSSI dans l’effet d’un verre raté tire STINKING DRUNK et repousse l’échéance, sans Exténué de plus', () => {
    const c = hero();
    boit(c, CAT_5E, deFixe(1), { issue: issueDeMarge(-1), now: 600 });
    boitSansRater(c, CAT_5E, deFixe(1), { issue: issueDeMarge(2), now: 630 });
    expect(porteurDIvresse(c)?.ivre).toEqual({ echecs: 0, rangee: 'hardiesse' });
    expect(stacks(c, 'extenue', CAT_5E)).toBe(1);
    expect(echeances(c)).toEqual([{ scale: 'clock', until: 750 }, { scale: 'clock', until: 750 }]);
  });

  it('un verre au Test réussi, hors de l’effet d’un verre raté : rien', () => {
    const c = hero();
    boitSansRater(c, CAT_5E, deFixe(1), { issue: issueDeMarge(2), now: 600 });
    expect([c.activeEffects, stacks(c, 'extenue', CAT_5E)]).toEqual([[], 0]);
  });

  it('un verre raté n’abrège pas un STINKING DRUNK d’emblée plus long (CRB 031 l.98)', () => {
    const c = hero();
    opsAuxDes(c, [{ op: 'intoxicate', ivre: true, durationHours: 15 }], ctxDe(CAT_5E, { now: 0 }), deFixe(1));
    boit(c, CAT_5E, deFixe(1), { issue: issueDeMarge(-1), now: 60 });
    echoirLesEffets(c, echuAHorloge(180), [], CAT_5E);
    expect([isDrunk(c), echeances(c)]).toEqual([true, [{ scale: 'clock', until: 900 }, { scale: 'clock', until: 900 }]]);
  });

  it('une ivresse à durée propre emporte à son terme l’Exténué et les effets, sans gueule de bois (DSLF 113 l.55)', () => {
    const c = hero();
    for (const now of [600, 600]) opsAuxDes(c, [{ op: 'intoxicate', durationMinutes: 10 }], ctxDe(CAT_5E, { issue: issueDeMarge(-5), now }), deFixe(1));
    expect([stacks(c, 'extenue', CAT_5E) > 0, isDrunk(c), c.activeEffects?.some((e) => e.flowAtExpiry)]).toEqual([true, true, false]);
    echoirLesEffets(c, echuAHorloge(610), [], CAT_5E);
    expect([c.activeEffects, c.conditions.map((e) => e.pionsLies?.map((p) => p.jusquA))]).toEqual([[], [[610, 610]]]);
  });

  it('la porte annonce le dé que fait naître un verre plus tôt dans la même liste, et c’est lui qui tire la rangée', () => {
    const c = hero();
    const deuxVerres: GameOp[] = [{ op: 'intoxicate' }, { op: 'intoxicate' }];
    expect(demandesDeDes(deuxVerres, c, ctxDe(CAT_5E, { issue: issueDeMarge(-1) })).map((d) => d.cle)).toEqual([cleDeDe(1, 'ivresse')]);
    applyOps(c, deuxVerres, ctxDe(CAT_5E, { issue: issueDeMarge(-1), now: 600, des: new Map([[cleDeDe(1, 'ivresse'), 8]]) }));
    expect(porteurDIvresse(c)?.ivre?.rangee).toBe('hargne');
  });

  it('un Échec retentissant (−5 DR) : STINKING DRUNK dès le premier verre, pas à −4', () => {
    const a = hero();
    boit(a, CAT_5E, deFixe(1), { issue: issueDeMarge(-4), now: 600 });
    expect(isDrunk(a)).toBe(false);
    const b = hero();
    boit(b, CAT_5E, deFixe(1), { issue: issueDeMarge(-5), now: 600 });
    expect(porteurDIvresse(b)?.ivre).toEqual({ echecs: 0, rangee: 'hardiesse' });
  });
});

describe('particularités de la boisson (LSS 42 l.52-73)', () => {
  /** Le Test d'alcool raté d'une boisson aux Qualités `ids`. */
  const rate = (c: Combatant, ...ids: string[]) => opsAuxDes(c, [{ op: 'intoxicate', ...(ids.length ? { boissons: ids as never } : {}) }], ctxDe(CAT_4E), deFixe(1));
  const malus = (c: Combatant) => CARACTERISTIQUES_TOUCHEES.map((k) => drunkCharPenalties(c, k, CAT_4E)[0] ?? 0);

  it('des Caractéristiques épargnées ne perdent rien, une boisson sans Qualité leur compte ensuite son échec', () => {
    const c = hero(50);
    rate(c, 'leste');
    expect(malus(c)).toEqual([0, -10, 0, -10, -10]);
    rate(c);
    expect(malus(c)).toEqual([-10, -20, -10, -20, -20]);
    expect(alcoholFailures(c)).toBe(2);
  });

  it('les malus doublés tiennent au plafond de −30, et une Caractéristique épargnée le reste', () => {
    const c = hero(80);
    rate(c, 'punitive', 'leste');
    expect(malus(c)).toEqual([0, -20, 0, -20, -20]);
    rate(c, 'punitive', 'leste');
    expect(malus(c)).toEqual([0, -30, 0, -30, -30]);
  });

  it('la moitié du Bonus d’Endurance, au supérieur, rend Ivre au verre qui la porte', () => {
    const c = hero(50);
    rate(c, 'punitive');
    rate(c, 'punitive');
    expect(isDrunk(c)).toBe(false);
    rate(c, 'punitive');
    expect(isDrunk(c)).toBe(true);
  });

  it('une issue ignorée rend Ivre sans son effet', () => {
    const c = hero(10);
    rate(c, 'leste');
    expect(porteurDIvresse(c)?.ivre?.rangee).toBe('hardiesse');
    expect(effetsDIvresse(c).flatMap((e) => e.passive ?? [])).toEqual([]);
  });

  it('le bonus au dessoûlage vaut au Test du réveil et à celui de la gueule de bois, dont les heures se comptent en jours', () => {
    const c = hero(50);
    rate(c, 'clemente', 'ruineuse');
    rate(c, 'clemente');
    expect(modificateursDuDessoulage(c, CAT_4E)).toEqual([{ label: 'Bière clemente', value: 20, famille: 'jet', ref: { category: 'qualities', id: 'clemente' } }]);
    const gueule = (test?: object, heures: unknown = 3) => ({
      kind: 'test', test: { skill: { id: 'resistance-a-l-alcool' }, difficulty: 'intermediaire', ...test }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1, durationHours: heures }] } },
    });
    const cat = catalogueDeTest({ ...LIVRE, 'drunkenness.json': { ...LIVRE['drunkenness.json']!, gueuleDeBois: gueule() as GueuleDeBois } });
    dessouler(c, 1000, 3, cat);
    expect(porteurDIvresse(c)?.flowAtExpiry).toEqual(gueule({ modificateurs: [{ mod: 20, label: 'Bière clemente' }] }, { times: { of: 3, facteur: 24 } }));
  });
});
