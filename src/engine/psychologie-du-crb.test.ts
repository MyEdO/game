/**
 * La Psychologie du CRB au cœur 5e, jouée par le moteur sur des entrées de fixture : chaque Psychologie déclare sa forme
 * de base sourcée au LDB, que le cœur 4e joue, et sa variante `{ when: { coeur: '5e' } }` sourcée au CRB, que le cœur 5e
 * joue ; une Psychologie du seul LDB n'est ni posée ni lue au cœur 5e.
 * CRB 041 l.15-45 ; CRB 115 l.234 ; LDB 21 l.19-87 ; LDB 85 l.381-383 ; #1816
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { schema as psychologiesDef } from '../data/schemas/defs/sante/psychology';
import { champsDeVariante } from '../data/schemas/grammaire/variantes.testkit';
import { sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { tableTotale } from '../lib/tableTotale';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import {
  ciblesAPulsion,
  effectivePsychTraits,
  parsePsychTraits,
  peurTerreurFromSize,
  psychBranchOps,
  psychImmuneToFrom,
  sourceCombattant,
  sourceInterlocuteur,
} from './psychology';
import { modificateursSociauxPsy, testSocialInterdit } from './skills';
import { applyOps } from './ops';
import { incomingAttackLines } from './ops/passifs';
import { elanApresGain, elanDe } from './elan';
import { elanFixe } from './elan.testkit';
import { talentDamageBonus } from './combatFeatures/dispatch';
import { bonusPassif } from './characteristics';
import { ciblePsy } from './psych/ciblage';
import { opPsy } from './psych/opsPsy';
import { idsDeTest } from './idsDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import type { Combatant, Weapon } from './types';
import type { PsychAffliction } from './psychology';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import { sommeDesModificateursDR } from './types';
import { psychDRAdjust } from './psych/drDuCoup';

const ENVELOPPE = ['desc', 'descRef', 'source', 'alsoIn', 'maison'];
const VARIANTE_VIDE = tableTotale(champsDeVariante(psychologiesDef).filter((k) => !ENVELOPPE.includes(k)), () => null);
const CIBLEE = { targets: ['groupe', 'individu'] };

/** Une Psychologie de fixture : sa forme de base sourcée au LDB, et, s'il y en a une, sa variante du cœur 5e sourcée au CRB. */
function psy(id: string, base: object, v5e?: object) {
  return {
    id, type: 'psychology', label: id, marqueCouleur: '#606060', rendu: null, source: sourceDuCoeur('4e'), ...base,
    ...(v5e && { variants: [{ ...VARIANTE_VIDE, when: { coeur: '5e' }, source: sourceDuCoeur('5e'), ...v5e }] }),
  };
}

const PSYS = [
  psy('peur', { resolution: 'etendu', attackDR: { amount: -1, vs: 'source' } },
    { resolution: 'etendu', pasDeGainDElan: true, passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'avantage', vs: 'source' }] }),
  psy('terreur', { resolution: 'terreur', failCondition: { id: 'brise' }, failAmount: { base: 'indice', perDegreeOfFailure: 1 }, becomes: { id: 'peur' } },
    { resolution: 'terreur', failCondition: { id: 'brise' }, failAmount: { base: 'indice', perDegreeOfFailure: 1, apresLePremier: true }, becomes: { id: 'peur' } }),
  psy('frenesie', { psychImmune: true, passive: [{ op: 'bonusMod', characteristic: 'force', amount: 1 }] }, { psychImmune: true, combat: { degatsEnPlus: [{ canal: 'melee', damage: 1 }] } }),
  psy('haine', { ...CIBLEE, immuneToFromTarget: ['peur'], attackDR: { amount: 1, vs: 'group' }, attaqueSaCible: true, aucunTestSocialEnvers: true },
    { ...CIBLEE, immuneToFromTarget: ['peur'], enversLaCibleToujours: true, attackDR: { amount: 1, vs: 'group' }, attaqueSaCible: true, aucunTestSocialEnvers: true }),
  psy('animosite', { ...CIBLEE, endedByOtherPsych: true, attackDR: { amount: 1, vs: 'group' }, attaqueSaCible: true, containedSocialMod: -20 },
    { ...CIBLEE, endedByOtherPsych: true, attaqueSaCible: true, socialEnversLaCible: { desavantage: true, drSiActive: 1 } }),
  psy('phobie', { ...CIBLEE, targetCauses: { kind: 'peur', indice: 1 } }),
];

/** Un supplément du registre : un livre sans cœur, offert aux deux. */
const SUPPLEMENT = collectionDuCatalogue('books', catalogueDuProcessus()).find((b) => b.coeur == null)!.id;

const TRAITS = [
  ...livre['traits.json'].filter((t) => t.id !== 'taille'),
  {
    id: 'taille', type: 'traits', label: 'Taille', source: sourceDuCoeur('4e'),
    capabilities: { psychParTaille: [{ psychType: { id: 'peur' }, ecartMin: 1, indice: 'ecart' }, { psychType: { id: 'terreur' }, ecartMin: 2, indice: 'ecart' }] },
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), capabilities: { psychParTaille: [{ psychType: { id: 'peur' }, ecartMin: 1, indice: 1 }] } }],
  },
];

/** Les États de la fixture, offerts aux deux cœurs (un supplément). */
const ETATS = livre['etats.json'].map((e) => ({ ...e, source: { book: SUPPLEMENT, page: 1 } }));
const CRANS = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 2, grande: 3, enorme: 4, monstrueuse: 5 };
const TAILLES = { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles de test', blessures: BLESSURES_DU_BANC, cranCRB: CRANS, compteAuSurnombre: CRANS, shipboardEnc: CRANS, vehicleEnc: CRANS, footprintSide: CRANS };

const sous = (coeur: '4e' | '5e'): Catalogue => composer(
  { ...livre, 'books.json': BIBLIOTHEQUE['books.json'], 'psychology.json': PSYS, 'traits.json': TRAITS, 'etats.json': ETATS, 'sizes.json': TAILLES },
  { regles: {}, coeur },
);
const CRB = sous('5e');
const LDB = sous('4e');

const porteur = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id: 'porteur', camp: 'groupe', wounds: blessuresDeBase(20), ...over });
const skaven = (): Combatant => combattantDeTest({ id: 'skaven', camp: 'ennemis', wounds: blessuresDeBase(10), groups: ['skaven'] });
const appliquer = (c: Combatant, ops: Parameters<typeof applyOps>[1], cat: Catalogue, sl?: number) =>
  applyOps(c, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, issue: sl === undefined ? undefined : issueDeMarge(sl) });
const peurDe = (source: string, over: Partial<PsychAffliction> = {}): PsychAffliction => ({ type: 'peur', sourceId: source, indice: 2, calmeDR: 0, ...over });
const lignes = (c: Combatant, mode: 'melee' | 'distance', par: Combatant, cat: Catalogue) =>
  incomingAttackLines(c, mode, { attaquant: par }, cat).map((l) => ('sens' in l ? l.sens : 'dr' in l ? `dr${l.dr}` : `v${l.value}`));

describe('une Psychologie du seul LDB n’est ni posée ni lue au cœur 5e (#1816 ; CRB 116 l.3-35)', () => {
  it('beginPsych, grantPsychTrait, parsePsychTraits et effectivePsychTraits la refusent au 5e et la jouent au 4e', () => {
    const lu = (cat: Catalogue) => {
      const c = porteur({ psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe('skaven') }] });
      appliquer(c, [opPsy.pose('phobie', { cible: ciblePsy.groupe('skaven') }), { op: 'grantPsychTrait', psychType: { id: 'phobie' }, target: { id: 'skaven' } }], cat);
      return [
        (c.psychState ?? []).map((p) => p.type),
        (c.psychTraits ?? []).length,
        parsePsychTraits([{ id: 'phobie', arg: 'skaven' }], cat).psychTraits?.length ?? 0,
        effectivePsychTraits(c, cat).length,
      ];
    };
    expect(lu(CRB)).toEqual([[], 1, 0, 0]);
    expect(lu(LDB)).toEqual([['phobie'], 2, 1, 2]);
  });
  it('une Psychologie republiée par le CRB se pose au 5e', () => {
    const c = porteur();
    appliquer(c, [opPsy.pose('peur', { sourceId: 'monstre', indice: 2 })], CRB);
    expect((c.psychState ?? []).map((p) => p.type)).toEqual(['peur']);
  });
});

describe('Fear (CRB 041 l.21-25 ; lectures A26, A28 de #6165)', () => {
  const monstre = () => combattantDeTest({ id: 'monstre', camp: 'ennemis', wounds: blessuresDeBase(10) });
  it('sujet à la Peur, le porteur ne gagne pas de Momentum ; surmontée, il en gagne', () => {
    const sujet = porteur({ psychState: [peurDe('monstre')] });
    const libre = porteur({ psychState: [peurDe('monstre', { surmontee: true })] });
    expect([elanApresGain(0, 1, 1, 'charge', sujet, CRB), elanApresGain(0, 1, 1, 'charge', libre, CRB)]).toEqual([0, 1]);
  });
  it('le Momentum détenu à l’arrivée de la Peur reste', () => {
    const c = porteur({ advantage: elanFixe(1) });
    appliquer(c, [opPsy.pose('peur', { sourceId: 'monstre', indice: 2 })], CRB);
    expect(elanDe(c)).toBe(1);
  });
  it('la seule source a l’Avantage contre le porteur, au corps à corps, tant qu’il y est sujet', () => {
    const c = porteur({ psychState: [peurDe('monstre')] });
    const autre = combattantDeTest({ id: 'autre', camp: 'ennemis', wounds: blessuresDeBase(10) });
    expect([lignes(c, 'melee', monstre(), CRB), lignes(c, 'melee', autre, CRB), lignes(c, 'distance', monstre(), CRB)]).toEqual([['avantage'], [], []]);
    expect(lignes(porteur({ psychState: [peurDe('monstre', { surmontee: true })] }), 'melee', monstre(), CRB)).toEqual([]);
  });
  it('témoin 4e : aucun Avantage à la source, −1 DR à l’attaque du porteur contre elle (LDB 21 l.27)', () => {
    const c = porteur({ psychState: [peurDe('monstre')] });
    expect([lignes(c, 'melee', monstre(), LDB), sommeDesModificateursDR(psychDRAdjust(c, monstre(), LDB))]).toEqual([[], -1]);
  });
});

describe('Terror (CRB 041 l.43 ; lectures A33, A34 de #6165)', () => {
  const brise = (cat: Catalogue, sl: number) => {
    const c = porteur();
    appliquer(c, psychBranchOps({ kind: 'terreur', sourceId: 'src', indice: 2 }, { success: false }, cat), cat, sl);
    return c.conditions.find((x) => x.id === 'brise')?.value;
  };
  it('l’Indice plus un Brisé par DR d’échec au-delà du premier ; −0 DR : l’Indice seul', () => {
    expect([brise(CRB, 0), brise(CRB, -1), brise(CRB, -3)]).toEqual([2, 2, 4]);
  });
  it('témoin 4e : l’Indice plus chaque DR d’échec (LDB 21 l.54)', () => {
    expect([brise(LDB, -1), brise(LDB, -3)]).toEqual([3, 5]);
  });
});

describe('Taille (CRB 115 l.234 ; lecture A45 de #6165)', () => {
  it('au 5e, Peur 1 envers les plus petits, sans Terreur ; au 4e, Peur ou Terreur de l’écart (LDB 85 l.381-383)', () => {
    expect([peurTerreurFromSize('enorme', 'moyenne', CRB), peurTerreurFromSize('grande', 'moyenne', CRB), peurTerreurFromSize('moyenne', 'moyenne', CRB)])
      .toEqual([{ kind: 'peur', indice: 1 }, { kind: 'peur', indice: 1 }, null]);
    expect(peurTerreurFromSize('enorme', 'moyenne', LDB)).toEqual({ kind: 'terreur', indice: 2 });
  });
});

describe('Frenzy (CRB 041 l.31)', () => {
  const arme = { type: 'melee', damage: { plusBF: true, flat: 4 } } as Weapon;
  const du = { charge: false, visee: false, avantage: false };
  it('+1 Dégât aux attaques de corps à corps, sans toucher au Bonus de Force ; au 4e, +1 Bonus de Force (LDB 21 l.33)', () => {
    const c = porteur({ psychState: [{ type: 'frenesie' }] });
    expect([talentDamageBonus(c, arme, du, CRB), bonusPassif(c, 'force', CRB)]).toEqual([1, 0]);
    expect([talentDamageBonus(c, arme, du, LDB), bonusPassif(c, 'force', LDB)]).toEqual([0, 1]);
  });
});

describe('Hatred (CRB 041 l.39 ; lecture A38 de #6165)', () => {
  const haineux = () => porteur({
    psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('skaven') }],
    psychState: [{ type: 'haine', cible: ciblePsy.groupe('skaven'), active: false }],
  });
  it('Test réussi, +1 DR contre le groupe et immunité à sa Peur restent au 5e ; le témoin 4e les perd', () => {
    const c = haineux();
    expect([sommeDesModificateursDR(psychDRAdjust(c, skaven(), CRB)), psychImmuneToFrom(c, sourceCombattant(skaven()), 'peur', CRB)]).toEqual([1, true]);
    expect([sommeDesModificateursDR(psychDRAdjust(c, skaven(), LDB)), psychImmuneToFrom(c, sourceCombattant(skaven()), 'peur', LDB)]).toEqual([0, false]);
  });
});

describe('Animosity (CRB 041 l.17 ; CRB 115 l.15)', () => {
  it('active, aucun DR d’attaque au 5e ; +1 DR contre le groupe au 4e (LDB 21 l.21)', () => {
    const c = porteur({ psychState: [{ type: 'animosite', cible: ciblePsy.groupe('skaven'), active: true }] });
    expect([sommeDesModificateursDR(psychDRAdjust(c, skaven(), CRB)), sommeDesModificateursDR(psychDRAdjust(c, skaven(), LDB))]).toEqual([0, 1]);
  });
});

describe('Pulsion d’attaque de l’Animosité et de la Haine (CRB 041 l.17, l.37 ; LDB 21 l.21, l.41)', () => {
  it('l’affliction active pousse vers sa Cible, au 5e comme au 4e', () => {
    const c = porteur({ psychState: [{ type: 'animosite', cible: ciblePsy.groupe('skaven'), active: true }] });
    expect([ciblesAPulsion(c, CRB), ciblesAPulsion(c, LDB)]).toEqual([[ciblePsy.groupe('skaven')], [ciblePsy.groupe('skaven')]]);
  });
});

describe('Hatred : aucun Test social avec le groupe (CRB 041 l.37 ; LDB 21 l.39)', () => {
  const haineux = () => porteur({ psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('skaven') }] });
  it('le Trait possédé interdit le Test de Sociabilité avec un membre du groupe, et lui seul', () => {
    const animeux = porteur({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('skaven') }] });
    expect([testSocialInterdit(haineux(), sourceInterlocuteur(['skaven']), CRB), testSocialInterdit(haineux(), sourceInterlocuteur(['nain']), CRB), testSocialInterdit(animeux, sourceInterlocuteur(['skaven']), CRB)]).toEqual([true, false, false]);
  });
  it('témoin 4e : la même interdiction (LDB 21 l.39)', () => {
    expect(testSocialInterdit(haineux(), sourceInterlocuteur(['skaven']), LDB)).toBe(true);
  });
});

describe('Animosity : Tests de Sociabilité envers le groupe, par unité (CRB 041 l.17 ; CRB 115 l.15 ; lecture A49 de #6165)', () => {
  const unites = (active: boolean, cat: Catalogue, groupes = ['skaven']) => {
    const c = porteur({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('skaven') }], psychState: active ? [{ type: 'animosite', cible: ciblePsy.groupe('skaven'), active: true }] : [] });
    const m = modificateursSociauxPsy(c, sourceInterlocuteur(groupes), cat);
    return [...m.mods.map((l) => `v${l.value}`), ...m.modsDR.map((l) => `dr${l.dr}`), ...m.sources.map((l) => l.sens)];
  };
  it('possédé : un Désavantage ; affliction active : plus +1 DR ; hors du groupe, rien', () => {
    expect([unites(false, CRB), unites(true, CRB), unites(true, CRB, ['nain'])]).toEqual([['desavantage'], ['dr1', 'desavantage'], []]);
  });
  it('témoin 4e : −20 tant que l’Animosité est contenue, rien sous compulsion (LDB 21 l.19)', () => {
    expect([unites(false, LDB), unites(true, LDB)]).toEqual([['v-20'], []]);
  });
});
