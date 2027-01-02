/** Les effets que porte un exemplaire, et ceux qu'un usage laisse. TOS 20 l.9 ; TOS 21 l.7, l.23 ; HEPG 09 l.137-158, l.184 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dayIndex, MINUTES_PER_DAY, minutesParSemaine, semainesCompletes } from '../engine/clock';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { porteurDIvresse, rangeeDIvresse } from '../engine/drunkenness';
import { EMPTY_FLOW } from '../engine/flowCore';
import { perteSansCritique } from '../engine/conditions';
import { applyExposureFailure, exposureFailureRank, retirerUnEchecDExposition } from '../engine/exposure';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { prixListeDeLObjet } from '../engine/items/inventaire';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { isFrenzied } from '../engine/psychology';
import { qualityIndice } from '../engine/qualities/dispatch';
import { isRepairable, reparationParUnHeros } from '../engine/repair';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { hasTrait } from '../engine/traits/dispatch';
import { sommeDesModificateursDR, type Combatant, type ItemInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { rollLine } from './ligneDeJet';
import { draineCascade, TESTE_DE_TEST } from './cascade.testkit';
import { fermeturesDuFlux } from './verbesOuverts';
import { outiller, pratiquer, tirerSansEffet, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { corruptionsDues } from './corruptionDue.testkit';
import { cascadeDuTest, idDuTest, testAvec, testOuvert } from './testDeScene.testkit';

const CINQ = catalogueDuJeu5e();
const QUATRE = catalogueDuProcessus();
const SOURCE = { book: 'temple-of-spite', page: 1 };
const FICHE = { type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: { id: 'herbes-et-potions' }, enc: 0, availability: 'commune', reach: null, localisation: null, pa: null, damage: null, qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source: SOURCE };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', ops: liste } });
const avec = (ajouts: object): Catalogue => catalogueAvec(ajouts as never, CINQ.composition);

const banc5e = (items: ItemInstance[], over: SurchargeDeCombattant = {}, catalogue = CINQ, compagnon: ItemInstance[] = []): Banc => {
  const heros = (id: string, objets: ItemInstance[], o: SurchargeDeCombattant) => {
    const c = combattantDeTest({ id, label: id, camp: 'groupe', wounds: blessuresDeBase(40), items: objets, ...o });
    recomputeLoadout(c, catalogue);
    return c;
  };
  return ouvrirLeBanc({ catalogue, desFixes: true, etat: { party: [heros('a', items, over), heros('b', compagnon, {})] } });
};
const objet = (id: string, uid: string, over: Partial<ItemInstance> = {}, cat = CINQ): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid, ...over });
const de = (banc: Banc, id: string): Combatant => banc.getState().party.find((h) => h.id === id)!;
const piece = (banc: Banc, id: string, uid: string): ItemInstance | undefined => de(banc, id).items!.find((i) => i.uid === uid);
const user = (banc: Banc, uid: string, preparation?: 'enduit'): void => {
  expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet(uid, preparation)).refus).toBeNull();
  draineCascade(banc.getState);
};
const passer = (banc: Banc, minutes: number): void => {
  const { gameTime } = banc.getState();
  banc.setState({ lastUpkeepDay: dayIndex(gameTime), lastNightDay: dayIndex(gameTime) });
  banc.getState().avancerLHorloge(minutes);
};

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('l’effet durable d’un exemplaire (TOS 20 l.9)', () => {
  const CAPE = 'cape-de-dragon-des-mers';
  const MANTEAU = 'manteau-de-fixture';
  const cat = avec({ 'trappings.json': [{
    ...FICHE, id: MANTEAU, label: 'Manteau', categorie: 'armor', subType: { id: 'cuir-souple' }, localisation: 'Corps', pa: 2, enc: 1, capabilities: { irreparable: true },
    effects: [{ trigger: 'onHorloge', tousLes: { semaines: 1 }, on: 'soi', memeRange: true, flow: { ...ops({ op: 'damageArmour', objet: { id: MANTEAU }, epargne: 'souille' }), effet: { type: 'ops', on: 'target', ops: [{ op: 'damageArmour', objet: { id: MANTEAU }, epargne: 'souille' }] } } }],
  }, { ...FICHE, id: 'graisse-de-fixture', label: 'Graisse', consumable: ops({ op: 'effetDurable', effet: 'souille', objet: { id: MANTEAU } }) }] });
  const usures = (banc: Banc, ...ou: [string, string][]) => ou.map(([h, uid]) => piece(banc, h, uid)!.usure?.corps ?? 0);
  const semaine = (banc: Banc) => passer(banc, minutesParSemaine(banc.getState().catalogue));

  it.each([[CAPE, 'vrasha', 'enduit' as const], [MANTEAU, 'graisse-de-fixture', undefined]])('%s : l’enduit suit l’exemplaire prêté et rangé, qui s’use à son échéance ; l’autre exemplaire s’use sans lui', (id, enduit, preparation) => {
    const banc = banc5e([objet(id, 'c1', { equipped: true }, cat), objet(enduit, 'e', {}, cat)], {}, cat, [objet(id, 'c2', {}, cat)]);
    user(banc, 'e', preparation);
    expect([piece(banc, 'a', 'c1')!.effetsDurables?.length, de(banc, 'a').activeEffects ?? []]).toEqual([1, []]);
    banc.actions.transmettreLObjet('c1', 'b');
    expect([piece(banc, 'b', 'c1')!.equipped, piece(banc, 'b', 'c1')!.effetsDurables?.length]).toEqual([false, 1]);
    semaine(banc);
    expect(usures(banc, ['b', 'c1'], ['b', 'c2'])).toEqual([0, 1]);
    expect(piece(banc, 'b', 'c1')!.effetsDurables).toBeUndefined();
    semaine(banc);
    expect(usures(banc, ['b', 'c1'], ['b', 'c2'])).toEqual([1, 2]);
  });

  it.each([
    [CAPE, 'vrasha', 'enduit' as const, '4e', 0], [CAPE, 'vrasha', 'enduit' as const, '5e', 1],
    [MANTEAU, 'suif-de-fixture', undefined, '5e', 1], ['veste-de-cuir', 'suif-de-fixture-de-veste', undefined, '5e', 0],
  ])('%s, %s %s au cœur %s : l’enduit frais laisse %i PA perdu', (id, enduit, preparation, coeur, reste) => {
    const suif = (idDuSuif: string, vise: string) => ({ ...FICHE, id: idDuSuif, label: 'Suif', consumable: ops({ op: 'effetDurable', effet: 'souille', objet: { id: vise }, remetEnEtat: true }) });
    const c = coeur === '4e' ? QUATRE : avec({ 'trappings.json': [{ ...FICHE, id: MANTEAU, label: 'Manteau', categorie: 'armor', subType: { id: 'cuir-souple' }, localisation: 'Corps', pa: 2, enc: 1, capabilities: { irreparable: true } }, suif('suif-de-fixture', MANTEAU), suif('suif-de-fixture-de-veste', 'veste-de-cuir')] });
    const banc = banc5e([objet(id, 'c', { equipped: true, usure: { corps: 1 } }, c), objet(enduit, 'e', {}, c)], {}, c);
    user(banc, 'e', preparation);
    expect([piece(banc, 'a', 'c')!.effetsDurables?.length, piece(banc, 'a', 'c')!.usure?.corps ?? 0]).toEqual([1, reste]);
  });

  it.each([[CAPE, '4e', [2, 2]], [CAPE, '5e', [1, 2]], ['tunique-de-fixture', '5e', [3, 3]]])('%s au cœur %s : une semaine puis deux sans enduit ôtent %j PA', (id, coeur, perdus) => {
    const c = coeur === '4e' ? QUATRE : avec({ 'trappings.json': [{
      ...FICHE, id: 'tunique-de-fixture', label: 'Tunique', categorie: 'armor', subType: { id: 'cuir-souple' }, localisation: 'Corps', pa: 3, enc: 1,
      effects: [{ trigger: 'onHorloge', tousLes: { semaines: 1 }, on: 'soi', memeRange: true, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'damageArmour', objet: { id: 'tunique-de-fixture' }, entiere: true }] } } }],
    }] });
    const banc = banc5e([objet(id, 'c', { equipped: true }, c)], {}, c);
    expect([1, 2].map(() => { semaine(banc); return piece(banc, 'a', 'c')!.usure?.corps ?? 0; })).toEqual(perdus);
  });

  it('les PA perdus ne se réparent pas, ceux d’une armure ordinaire si', () => {
    const uses = [objet(CAPE, 'c', { usure: { corps: 1 } }, cat), objet(MANTEAU, 'm', { usure: { corps: 1 } }, cat), objet('veste-de-cuir', 'v', { usure: { corps: 1 } }, cat)];
    expect(uses.map((i) => isRepairable(i, cat))).toEqual([false, false, true]);
    expect(uses.slice(0, 2).map((i) => reparationParUnHeros(i, cat))).toEqual([undefined, undefined]);
  });
});

describe('la malepierre gardée une semaine depuis qu’on l’a prise (LDB 19 l.53, l.61 ; CRB 043 l.36, l.43)', () => {
  const [BRUTE, RAFFINEE] = ['malepierre-brute', 'malepierre-raffinee'];
  const semaine = minutesParSemaine(CINQ);
  const tests = (banc: Banc) => {
    return corruptionsDues(banc.getState()).map((p) => [p.heroId, p.niveau, p.nature]);
  };
  /** La minute du contact, son exposition réglée : la semaine se lit après elle. LDB 19 l.37 */
  const toucher = (banc: Banc) => { passer(banc, 1); banc.setState({ pendingCascade: null, suspendedCascades: [] }); };
  const garder = (ids: string[], over: SurchargeDeCombattant = {}) => { const banc = banc5e(ids.map((id, i) => objet(id, `m${i}`)), over); toucher(banc); return banc; };

  it.each([
    [[BRUTE], [['a', 'majeure', 'physique']]], [[BRUTE, BRUTE, BRUTE, RAFFINEE], [['a', 'majeure', 'physique']]], [[RAFFINEE, RAFFINEE], [['a', 'moderee', 'physique']]], [[], []],
  ])('%j : la semaine finie, un seul Test par porteur', (ids, attendus) => {
    const banc = garder(ids);
    passer(banc, semaine - 2);
    expect(tests(banc), 'avant la fin de la semaine').toEqual([]);
    passer(banc, 1);
    expect(tests(banc)).toEqual(attendus);
  });

  /** Donne au héros l'éclat `uid`, ou l'en défait. */
  const objets = (banc: Banc, changer: (items: readonly ItemInstance[]) => readonly ItemInstance[]) =>
    banc.setState({ party: banc.getState().party.map((h) => (h.id === 'a' ? { ...h, items: changer(h.items ?? []) } : h)) });

  it('prise la veille au soir d’une semaine neuve : rien à minuit, le Test une semaine après', () => {
    const banc = garder([]);
    let jour = dayIndex(banc.getState().gameTime);
    while (semainesCompletes(jour + 1, CINQ) === semainesCompletes(jour, CINQ)) jour++;
    banc.setState({ gameTime: jour * MINUTES_PER_DAY + 20 * 60 });
    objets(banc, () => [objet(BRUTE, 'm')]);
    toucher(banc);
    passer(banc, 4 * 60 - 1);
    expect(tests(banc), 'à minuit').toEqual([]);
    passer(banc, semaine - 4 * 60 - 1);
    expect(tests(banc), 'une minute avant la semaine').toEqual([]);
    passer(banc, 1);
    expect(tests(banc)).toEqual([['a', 'majeure', 'physique']]);
  });

  it('deux éclats pris à trois jours d’écart : un seul Test, au pire degré, compté depuis le premier ; le premier vendu, depuis le second', () => {
    const TROIS = 3 * MINUTES_PER_DAY;
    const deux = () => {
      const banc = garder([RAFFINEE]);
      passer(banc, TROIS - 1);
      objets(banc, (items) => [...items, objet(BRUTE, 'm1')]);
      toucher(banc);
      return banc;
    };
    const gardes = deux();
    passer(gardes, semaine - TROIS - 1);
    expect(tests(gardes)).toEqual([['a', 'majeure', 'physique']]);
    gardes.setState({ pendingCascade: null, suspendedCascades: [] });
    passer(gardes, TROIS);
    expect(tests(gardes), 'le second n’a pas le sien').toEqual([]);
    const vendu = deux();
    passer(vendu, MINUTES_PER_DAY - 1);
    objets(vendu, (items) => items.filter((i) => i.uid !== 'm0'));
    passer(vendu, semaine - TROIS - MINUTES_PER_DAY);
    expect(tests(vendu)).toEqual([]);
    passer(vendu, TROIS);
    expect(tests(vendu)).toEqual([['a', 'majeure', 'physique']]);
  });

  it('vendue avant la fin de sa semaine, aucun Test', () => {
    const banc = garder([BRUTE]);
    passer(banc, semaine - 60);
    objets(banc, () => []);
    passer(banc, semaine);
    expect(tests(banc)).toEqual([]);
  });

  it('chaque semaine gardée la rejoue ; la malepierre cédée, plus rien', () => {
    const banc = garder([BRUTE]);
    const jouees = [1, 2].map(() => {
      passer(banc, semaine);
      const n = tests(banc).length;
      banc.setState({ pendingCascade: null, suspendedCascades: [] });
      return n;
    });
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, items: [] })) });
    passer(banc, semaine);
    expect([...jouees, tests(banc).length]).toEqual([1, 1, 0]);
  });

  it.each([['guerrier-du-chaos', { creatureId: 'guerrier-du-chaos' }], ['un mort', { dead: true }]])('%s n’en fait aucun', (_, over) => {
    const banc = garder([BRUTE], over as SurchargeDeCombattant);
    passer(banc, semaine);
    expect(tests(banc)).toEqual([]);
  });
});

describe('un Test d’Exposition raté se retranche (TOS 21 l.7)', () => {
  const cat = avec({ 'trappings.json': [{ ...FICHE, id: 'eau-de-fixture', label: 'Eau', consumable: ops({ op: 'echecDExposition', volet: 'chaleur', remove: true }) }] });
  it.each([['barvalk', 'froid' as const, 'chaleur' as const], ['eau-de-fixture', 'chaleur' as const, 'froid' as const]])('%s retranche un échec de %s, pas de %s', (id, volet, autre) => {
    const banc = banc5e([objet(id, 'x', {}, cat)], {}, cat);
    for (const v of [volet, volet, autre]) applyExposureFailure(de(banc, 'a'), exposureFailureRank(de(banc, 'a'), v, cat), null, v, 0, cat, perteSansCritique(cat));
    const rangs = () => [volet, autre].map((v) => exposureFailureRank(de(banc, 'a'), v, cat));
    expect(rangs()).toEqual([3, 2]);
    user(banc, 'x');
    expect(rangs()).toEqual([2, 2]);
  });
  it('au cœur 4e, le dernier rang se lève seul, puis le premier', () => {
    const c = combattantDeTest({ id: 'a', label: 'a', camp: 'groupe', wounds: blessuresDeBase(40) });
    const rangs = [1, 2].map(() => { applyExposureFailure(c, exposureFailureRank(c, 'froid', QUATRE), null, 'froid', 0, QUATRE, perteSansCritique(QUATRE)); return exposureFailureRank(c, 'froid', QUATRE); });
    const apres = [1, 2].map(() => { retirerUnEchecDExposition(c, 'froid', QUATRE); return exposureFailureRank(c, 'froid', QUATRE); });
    expect([rangs, apres]).toEqual([[2, 3], [2, 1]]);
  });
});

describe('les effets permanents au n-ième usage (TOS 21 l.23)', () => {
  const cat = avec({ 'trappings.json': [{ ...FICHE, id: 'baume-de-fixture', label: 'Baume', permanentAuNiemeUsage: 2, consumableDuration: { heures: 1 }, consumable: ops({ op: 'grantTrait', trait: { id: 'insensible-a-la-douleur' } }) }] });
  it.each([['vrasha', 10], ['baume-de-fixture', 2]])('%s : ses effets passent, sauf au %i-ième usage du même personnage', (id, n) => {
    const banc = banc5e(Array.from({ length: n }, (_, i) => objet(id, `v${i}`, {}, cat)), {}, cat, [objet(id, 'w', {}, cat)]);
    const garde = (h: string) => hasTrait(de(banc, h), 'insensible-a-la-douleur');
    for (let i = 0; i < n; i++) {
      user(banc, `v${i}`);
      passer(banc, 11 * 60);
      expect(garde('a'), `usage ${i + 1}`).toBe(i + 1 === n);
    }
    user(banc, 'w');
    passer(banc, 11 * 60);
    expect(garde('b'), 'un autre buveur ne compte que ses usages').toBe(false);
  });
});

describe('un sens perdu en entier (TOS 21 l.23 ; CRB 038 l.264-268)', () => {
  const cat = avec({ 'trappings.json': [{ ...FICHE, id: 'collyre-de-fixture', label: 'Collyre', permanentAuNiemeUsage: 2, consumableDuration: { heures: 10 }, consumable: ops({ op: 'senseLoss', sense: 'vue', entier: true }) }] });
  const TOUS = ['vue', 'ouie', 'odorat', 'gout', 'toucher'] as const;
  it.each([['vrasha', 10, ['odorat', 'gout', 'toucher']], ['collyre-de-fixture', 2, ['vue']]])('%s : Désavantage aux Tests de ces sens tant que dure l’effet, à jamais au %i-ième usage', (id, n, perdus) => {
    const banc = banc5e(Array.from({ length: n }, (_, i) => objet(id, `v${i}`, {}, cat)), {}, cat);
    const genes = () => TOUS.filter((sense) => rollLine({ actor: de(banc, 'a'), test: { skill: { id: 'perception' }, sense }, difficulty: 'intermediaire' } as never, cat).sources?.some((l) => l.sens === 'desavantage'));
    expect(genes()).toEqual([]);
    for (let i = 0; i < n; i++) {
      user(banc, `v${i}`);
      expect(genes(), `usage ${i + 1}`).toEqual(perdus);
      passer(banc, 11 * 60);
      expect(genes(), `après l’usage ${i + 1}`).toEqual(i + 1 === n ? perdus : []);
    }
  });
});

describe('les doses d’une fiole (HEPG 09 l.150)', () => {
  const cat = avec({ 'trappings.json': [{ ...FICHE, id: 'flacon-de-fixture', label: 'Flacon', doses: 3, consumableDuration: { heures: 1 }, consumable: ops({ op: 'diseaseTestMod', amount: 10 }) }] });
  it.each([['extrait-de-racine-soleil', 10], ['flacon-de-fixture', 3]])('%s : la fiole sert %i fois, dit ce qui reste et le vaut', (id, n) => {
    const banc = banc5e([objet(id, 'f', { qty: 2 }, cat)], {}, cat);
    const fiche = entreeDe('trappings', id, cat)!;
    const neuve = prixListeDeLObjet(piece(banc, 'a', 'f')!, fiche, cat);
    user(banc, 'f');
    const f = piece(banc, 'a', 'f')!;
    expect([f.qty, itemLabel(f, cat).includes(`${n - 1}`), prixListeDeLObjet(f, fiche, cat)]).toEqual([2, true, Math.round(neuve * (1 - 1 / n / 2))]);
    for (let i = 1; i < n; i++) user(banc, 'f');
    expect([piece(banc, 'a', 'f')!.qty, piece(banc, 'a', 'f')!.dosesPrises]).toEqual([1, undefined]);
    for (let i = 0; i < n; i++) user(banc, 'f');
    expect(piece(banc, 'a', 'f')).toBeUndefined();
  });
});

describe('la table d’ivresse que nomme une boisson (HEPG 09 l.137-148)', () => {
  const cat = avec({
    'tables.json': [{ id: 'ivresse-de-fixture', type: 'tables', kind: 'tiree', label: 'Ivresse', die: { n: 1, sides: 6 }, source: SOURCE, entries: [{ id: 'gaiete', min: 1, max: 6, label: 'Gaieté', ops: [{ op: 'skillMod', skill: { id: 'charme' }, mod: 10 }] }] }],
    'trappings.json': [{ ...FICHE, id: 'hydromel-de-fixture', label: 'Hydromel', consumable: ops({ op: 'intoxicate', ivre: true, durationHours: 1, table: { id: 'ivresse-de-fixture' } }) }],
  });
  /** Boit deux verres de `id` au Test raté, le Tableau tiré à `face`. */
  const boireRate = (groupe: string | undefined, face: number): Combatant => {
    const banc = banc5e([objet('vin-de-narinocha', 'n1'), objet('vin-de-narinocha', 'n2')], { ...(groupe ? { groups: [groupe] } : {}) });
    for (const uid of ['n1', 'n2']) {
      expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet(uid)).refus).toBeNull();
      banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
      banc.setState((s) => ({ pendingCascade: testAvec(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-5) }) }));
      banc.actions.jetValider('cascade');
      draineCascade(banc.getState, 200, () => face);
    }
    return de(banc, 'a');
  };
  it('un Elfe tire la table du narinocha, tout autre le Tableau d’Ivresse', () => {
    const [elfe, humain] = [boireRate('elfe', 6), boireRate(undefined, 6)];
    expect([elfe, humain].map((c) => porteurDIvresse(c)?.ivre?.rangee)).toEqual(['confusion-kaleidoscopique', 'piece-tourne']);
    expect(rangeeDIvresse('confusion-kaleidoscopique', CINQ).label).toBe('Confusion kaléidoscopique');
    expect(elfe.activeEffects?.some((e) => e.drBonus?.some((d) => 'skill' in d && d.skill?.id === 'perception'))).toBe(true);
  });
  it('une boisson de fixture tire la sienne', () => {
    const banc = banc5e([objet('hydromel-de-fixture', 'h', {}, cat)], {}, cat);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('h')).refus).toBeNull();
    draineCascade(banc.getState, 200, () => 4);
    expect(porteurDIvresse(de(banc, 'a'))?.ivre?.rangee).toBe('gaiete');
  });
});

describe('la relance limitée à des Traits Psychologiques (HEPG 09 l.156)', () => {
  const cat = avec({ 'trappings.json': [{ ...FICHE, id: 'tisane-de-fixture', label: 'Tisane', consumableDuration: { heures: 1 }, consumable: ops({ op: 'freeReroll', psychTypes: ['haine'], surEchecSeulement: true, cadence: 'illimitee' }) }] });
  const CALME = { skill: { id: 'calme' } } as typeof TESTE_DE_TEST;
  const rate = (banc: Banc, psych?: string, rerolled = false): void => banc.setState({ pendingCascade: cascadeDuTest({
    sujet: CALME, actorId: 'a', label: 'Calme', skillValue: 50, difficulty: 'intermediaire', requireSL: 0, target: 50, roll: 99,
    success: verdictFixe(false), sl: drFixe(-5), onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW, ...(psych ? { contexte: 'psych', psych } : {}), ...(rerolled ? { rerolled } : {}),
  } as never) });
  const ouverte = (banc: Banc) => fermeturesDuFlux(banc.getState(), 'cascade', idDuTest(banc.getState())).relancer === null;
  it.each([['palliatif-viridescent', 'peur', 'haine'], ['tisane-de-fixture', 'haine', 'peur']])('%s : relance un Test raté contre %s, à chaque Test, une fois chacun ; pas contre %s', (id, contre, autre) => {
    const banc = banc5e([objet(id, 'p', {}, cat)], { groups: ['elfe'], fortune: 0 }, cat);
    user(banc, 'p');
    const lu = [contre, autre, undefined].map((psych) => { rate(banc, psych); return ouverte(banc); });
    expect(lu).toEqual([true, false, false]);
    for (let i = 0; i < 2; i++) {
      rate(banc, contre);
      banc.actions.jetRelancer('cascade', idDuTest(banc.getState()));
      expect(testOuvert(banc.getState())!.rerolled, `Test ${i + 1}`).toBe(true);
    }
    rate(banc, contre, true);
    expect(ouverte(banc), 'déjà relancé').toBe(false);
  });

  it.each([-1, 1])('le palliatif ramène à l’équilibre un yenlui à %i (HEPG 09 l.155)', (score) => {
    const catalogue = catalogueDuBanc({ yenlui: true });
    const banc = banc5e([objet('palliatif-viridescent', 'p', {}, catalogue)], { groups: ['elfe'] }, catalogue);
    const [elfe] = banc.getState().party;
    banc.setState({ party: [{ ...elfe, jauges: { yenlui: { score, depuis: banc.getState().gameTime } } }] as never });
    user(banc, 'p');
    expect(banc.getState().party[0].jauges?.yenlui?.score ?? 0).toBe(0);
  });
});

it.each([[true, false], [false, true]])('sous palliatif %s, le breuvage de sorcière met en Frénésie : %s (HEPG 09 l.154)', (palliatif, frenesie) => {
  const banc = banc5e([objet('palliatif-viridescent', 'p'), objet('breuvage-de-sorciere', 'b')], { groups: ['elfe'] });
  if (palliatif) user(banc, 'p');
  user(banc, 'b');
  expect(isFrenzied(banc.getState().party[0])).toBe(frenesie);
});

describe('la matière tirée d’un objet (HEPG 09 l.184)', () => {
  const BOIS = 'bois-du-bosquet-eternel';
  const BATON = 'baton-du-bosquet-eternel';
  const FER = 'fer-de-fixture';
  const cat = avec({ 'qualities.json': [{ id: FER, type: 'qualities', label: 'Fer', polarite: 'atout', subType: null, source: SOURCE, confere: [{ id: 'solide', value: 2 }], matiere: { groupes: ['base'], objet: { id: 'corde' }, dr: 2 } }] });
  const atelier = (...items: ItemInstance[]): Banc => {
    const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 738 }), { gold: 5000, silver: 0, brass: 0 }, idsDeTest);
    const metier = (spec: string) => ({ id: 'metier', spec, characteristic: 'dexterite' as const, advances: 50 });
    const banc = ouvrirLeBanc({ graine: 738, desFixes: false, catalogue: cat, etat: { party: [outiller({ ...h, id: 'A', skills: [...h.skills.filter((s) => s.id !== 'metier'), metier('forgeron'), metier('charpentier')], items: [...(h.items ?? []), ...items] })] } });
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    return banc;
  };
  const heros = (banc: Banc) => banc.getState().party[0];
  /** Le DR que pèse un Test de l'ouvrage engagé, puis l'objet né. */
  const ouvrer = (banc: Banc, ouvrage: string) => {
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, ouvrages: h.ouvrages!.map((o) => ({ ...o, fait: o.cible - 1 })) })) }));
    pratiquer(banc.getState, 'A', 'craft');
    const dr = sommeDesModificateursDR(activiteOuverte(banc.getState())!.modsDR);
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(8) }));
    banc.actions.jetValider('cascade');
    return { dr, ne: heros(banc).items!.filter((i) => i.trappingId === ouvrage).slice(-1)[0]! };
  };
  it.each([['hallebarde', BOIS, BATON, -4, 4], ['arc', BOIS, BATON, -4, 4], ['arme-simple', FER, 'corde', 2, 2]])('%s de « %s » : consomme un exemplaire, pèse sur le Test et transmet Solide', (ouvrage, matiere, objetDebite, dr, indice) => {
    const banc = atelier(objet(objetDebite, 'm', {}, cat));
    pratiquer(banc.getState, 'A', 'craft', { ouvrage, qualites: [matiere] });
    expect([heros(banc).ouvrages?.[0].objet?.atouts, heros(banc).items!.some((i) => i.uid === 'm')]).toEqual([[matiere], false]);
    const { dr: pese, ne } = ouvrer(banc, ouvrage);
    expect([pese, qualityIndice(ne, 'solide', cat)]).toEqual([dr, indice]);
  });
  it('sans bâton, l’ouvrage se refuse et le dit', () => {
    const banc = atelier();
    const dits = ditParLeGeste(banc, () => { pratiquer(banc.getState, 'A', 'craft', { ouvrage: 'arc', qualites: [BOIS] }); });
    expect([heros(banc).ouvrages, dits.refus]).toEqual([undefined, expect.objectContaining({ motif: 'matiereManquante', matiere: { id: BATON } })]);
  });
});
