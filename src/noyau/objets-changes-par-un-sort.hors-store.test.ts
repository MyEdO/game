/**
 * L'objet qu'un Sort change : son état, sa nature, son nombre. LDB 47 l.97, l.230 ; CRB 070 l.245, l.335 ; CRB 071 l.444 ; ISS 11 l.45-47 ;
 * ISS 14 l.19 ; RM 48 l.119, l.179 ; VDM 05 l.314 ; VDM 10 l.465-468 ; ADE3 64 l.11
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast, ciblesDeLIncantation, effectiveSpellOf } from './combatFlow';
import { avecLaPosition } from './compagnies';
import { emptyScene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { ouvrirLeRepos } from './restFlow';
import { carteEcrite } from './worldMap';
import { purgeClockEffects } from './upkeep';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { flowDUsage } from '../engine/consumables';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { isRation, itemFromTrappingById, objetsAPrix, recomputeLoadout, trappingDuCatalogue, valeurDeLObjet } from '../engine/items';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { removeActiveEffects } from '../engine/conditions';
import { lignesDuTestDeMagie, type CastResult } from '../engine/magic';
import { dataLabel } from '../data/schemas/dataLabel';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { rationCount } from '../engine/provisions';
import { applyOps } from '../engine/ops';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';

const jet = (over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0, ...over });
const objet = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...over });
const pion = (id: string, kind: Combatant['kind'], x: number, items: ItemInstance[] = [], over: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({ id, label: id, kind, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), items, ...over });
  if (items.length) recomputeLoadout(c, catalogueDuJeu5e());
  return c;
};
/** Le banc du cœur 5e, `tous` au groupe, ou en combat, la main au premier. */
function ouvrir(tous: Combatant[], enCombat = false): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), ...{ jeu: JEU_DE_TEST_5E }, desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, partyPos: { x: 0, y: 5 },
    party: tous.filter((c) => c.kind === 'heros'),
    battle: !enCombat ? null : {
      combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
  return banc;
}
const lu = (banc: Banc, id: string): Combatant => {
  const s = banc.getState();
  return (s.battle?.combatants ?? s.party).find((c) => c.id === id)!;
};
const biens = (banc: Banc, id: string): ItemInstance[] => lu(banc, id).items ?? [];
/** Le Sort `id` du mage, son effet au choix `option` retenu. */
const sort = (banc: Banc, id: string, option?: string) => effectiveSpellOf({ spellId: id, effetAuChoix: option } as Parameters<typeof effectiveSpellOf>[0], lu(banc, 'mage'), banc.getState().catalogue)!;
/** `id` lancé par le mage sur `cible`, son effet `option`, l'objet `vise` ; l'étape de choix ouverte prend `choix`. */
const lancer = (banc: Banc, cible: string, id: string, { vise, option, choix, res = {} }: { vise?: string; option?: string; choix?: string; res?: Partial<CastResult> } = {}): void => {
  applyCast(banc.getState, banc.setState, lu(banc, 'mage'), [lu(banc, cible)], sort(banc, id, option), jet(res), false, undefined, vise === undefined ? {} : { objetsVises: { [cible]: vise } });
  if (choix !== undefined) choisir(banc, choix);
  draineCascade(banc.getState);
};
function choisir(banc: Banc, cle: string): void {
  const seq = banc.getState().pendingCascade;
  const etape = seq?.participants[seq.cursor];
  expect(etape?.options?.map((o) => o.key), `option ${cle} de ${etape?.kind}`).toContain(cle);
  banc.getState().jetRegler('cascade', 'choix', cle, etape!.id);
}
const avancer = (banc: Banc, minutes: number): void => {
  banc.setState({ gameTime: banc.getState().gameTime + minutes });
  purgeClockEffects(banc.getState, banc.setState, minutes);
};
const JOUR = 24 * 60;

describe('l’état d’un vivre', () => {
  it('« Conservation » en préserve un, choisi par la cible, le temps du Sort : CRB 070 l.245', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('ration'), objet('en-cas', { qty: 7 })])]);
    lancer(banc, 'mage', 'conservation', { choix: 'en-cas' });
    const etats = () => biens(banc, 'mage').map((i) => [i.trappingId, i.qty, i.etat?.id]);
    expect(etats()).toEqual([['ration', undefined, undefined], ['en-cas', 6, undefined], ['en-cas', 1, 'conserve']]);
    avancer(banc, 60 * JOUR);
    expect(biens(banc, 'mage').every((i) => i.etat === undefined)).toBe(true);
  });
  it('« Charme de malheur » gâte un vivre par jour, jamais celui qui est préservé, et la ration gâtée ne nourrit plus : RM 48 l.179', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('ration', { etat: { id: 'conserve' } }), objet('ration', { uid: 'r2' }), objet('ration', { uid: 'r3' })])]);
    lancer(banc, 'mage', 'charme-de-malheur');
    expect(rationCount(lu(banc, 'mage'))).toBe(3);
    banc.getState().avancerLeTemps(JOUR);
    draineCascade(banc.getState);
    expect(biens(banc, 'mage').filter((i) => i.etat?.id === 'gate')).toHaveLength(1);
    expect(biens(banc, 'mage').find((i) => i.uid === 'ration')?.etat?.id).toBe('conserve');
  });
  const repas = (etat?: ItemInstance['etat'], id = 'ration') => JSON.stringify(flowDUsage(objet(id, etat ? { etat } : {}), trappingDuCatalogue(catalogueDuJeu5e()), catalogueDuJeu5e()) ?? null);
  it('gâtée ou épicée, une ration ne se mange que d’elle-même, et ce qu’elle coûte : TAV 16 l.115-123 ; VDM 10 l.467', () => {
    expect(['gate', 'epice', 'sain', 'conserve'].map((id) => isRation(objet('ration', { etat: { id: id as 'gate' } })))).toEqual([false, false, true, true]);
    expect(repas()).toBe('null');
    expect(repas({ id: 'gate' })).toContain('exposeDisease');
    expect(repas({ id: 'epice' })).toContain('"difficulty":"facile"');
    expect([repas(undefined, 'repas-mauvais').includes('exposeDisease'), repas({ id: 'sain' }, 'repas-mauvais').includes('exposeDisease')]).toEqual([true, false]);
    expect(repas({ id: 'sain' }, 'repas-mauvais')).toContain('nourrir');
  });
  it('« Goût du feu » épice un plat du lanceur, qui le mange par son geste : VDM 10 l.467', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('ration')])]);
    lancer(banc, 'mage', 'gout-du-feu', { option: 'plat' });
    expect(biens(banc, 'mage')[0].etat).toEqual({ id: 'epice' });
    banc.getState().utiliserLObjet('ration');
    const test = banc.getState().pendingCascade?.participants[0];
    expect(test?.kind).toBeDefined();
    draineCascade(banc.getState);
    expect(biens(banc, 'mage')).toEqual([]);
    expect(lu(banc, 'mage').hunger?.coveredDay).toBe(true);
  });
  it('« Flambée » offre de cuire ses vivres, que le feu rend sains : RM 48 l.119', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('ration', { etat: { id: 'gate' } }), objet('repas-mauvais')])]);
    lancer(banc, 'mage', 'flambee');
    expect(lu(banc, 'mage').activeEffects?.some((e) => e.gesteOffert)).toBe(true);
  });
});

describe('l’objet qui en devient un autre', () => {
  it('« Purification de l’eau » change un flacon du lot en eau : LDB 47 l.230', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('vin-bouteille', { qty: 3 })])]);
    lancer(banc, 'mage', 'purification-de-l-eau', { vise: 'vin-bouteille' });
    expect(biens(banc, 'mage').map((i) => [i.trappingId, i.qty ?? 1])).toEqual([['vin-bouteille', 2], ['eau', 1]]);
  });
  it('« Abondance de Rhya » double et rend sain tout vivre : ADE3 64 l.11', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('en-cas', { qty: 7 }), objet('ration', { etat: { id: 'gate' } }), objet('epee')])]);
    lancer(banc, 'mage', 'abondance-de-rhya');
    expect(biens(banc, 'mage').map((i) => [i.trappingId, i.qty, i.etat?.id])).toEqual([['en-cas', 14, 'sain'], ['ration', undefined, 'sain'], ['epee', undefined, undefined], ['ration', undefined, 'sain']]);
    expect(rationCount(lu(banc, 'mage'))).toBe(2);
  });
  it('« Creuset de Chamon » laisse au sol un métal du prix et du poids de l’arme fondue : CRB 071 l.444', () => {
    const banc = ouvrir([pion('mage', 'heros', 0), pion('a', 'ennemi', 1, [objet('epee', { equipped: true })])], true);
    const cat = banc.getState().catalogue;
    const [prix, enc] = [valeurDeLObjet(objet('epee'), cat), objet('epee').enc];
    lancer(banc, 'a', 'creuset-de-chamon', { vise: lu(banc, 'a').weapons.find((w) => w.derivedFromItem === undefined && w.uid)?.uid });
    expect([biens(banc, 'a'), lu(banc, 'a').weapons.some((w) => w.label === 'Épée')]).toEqual([[], false]);
    const sol = Object.values(banc.getState().objetsAuSol).flat();
    expect(sol.map((i) => [i.trappingId, i.enc, valeurDeLObjet(i, cat)])).toEqual([['metal-fondu', enc, prix]]);
  });
  it.each([[true, 1], [false, 0]])('« Fermentation » : un Test de Métier réussi (%s) affine le tonnelet : ISS 11 l.45-47', (reussi, raffine) => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('nourriture-courses-journee', { qty: 2 })], { skills: [{ id: 'metier', spec: 'brasseur', advances: 40 }] } as Partial<Combatant>)]);
    applyCast(banc.getState, banc.setState, lu(banc, 'mage'), [lu(banc, 'mage')], sort(banc, 'fermentation', 'biere'), jet(), false, undefined, { objetsVises: { mage: 'nourriture-courses-journee' } });
    draineCascade(banc.getState, 200, () => (reussi ? 5 : 98));
    const tonnelet = biens(banc, 'mage').find((i) => i.trappingId === 'biere-tonnelet');
    expect(tonnelet).toBeDefined();
    expect(tonnelet!.qualities.filter((q) => q.id === 'raffine')).toHaveLength(raffine);
    expect(biens(banc, 'mage').find((i) => i.trappingId === 'nourriture-courses-journee')?.qty).toBe(1);
  });
});

describe('l’eau et la table d’un lieu : LDB 48 l.712 ; LDB 49 l.20 ; CRB 072 l.91', () => {
  const carte = carteEcrite({ id: 'carte', label: 'Carte', places: ['bourg', 'moulin'].map((id, x) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, services: [{ id: 'auberge', kind: { id: 'auberge' } }] })), routes: [] } as never);
  const auBourg = (penurie = false): Banc => {
    const banc = ouvrir([pion('mage', 'heros', 0)]);
    if (penurie) banc.recomposer(catalogueDuBanc({ 'penurie-d-eau': true }));
    banc.setState((s) => ({ worldMap: carte, ...avecLaPosition(s, { lieu: lieuDeTest('bourg') }) }));
    return banc;
  };
  const poser = (banc: Banc, id: string, option: string): void => lancer(banc, 'mage', id, { option });
  const soif = (banc: Banc): boolean => {
    banc.setState({ lastUpkeepDay: 0, derniereAubeDeLaReserve: 0 });
    banc.getState().avancerLeTemps(JOUR);
    return draineCascade(banc.getState, 40, () => 1).includes('soif');
  };
  const repas = (banc: Banc): boolean => {
    ouvrirLeRepos(banc.getState, banc.setState, { lieu: { nom: dataLabel('Auberge') }, places: { auberge: true } });
    const offert = banc.getState().pendingRest!.couchages.some((c) => c.id === 'repas');
    banc.setState({ pendingRest: null });
    return offert;
  };
  it('un puits croupi assoiffe hors de toute pénurie ; un puits sain désaltère malgré elle ; l’un lève l’autre', () => {
    const [sec, sain] = [auBourg(), auBourg(true)];
    poser(sec, 'degradation', 'puits');
    poser(sain, 'don-de-vie', 'eau');
    expect([soif(auBourg()), soif(sec), soif(auBourg(true)), soif(sain)]).toEqual([false, true, true, false]);
    poser(sec, 'don-de-vie', 'eau');
    expect(Object.keys(sec.getState().etatsPosesDesLieux[lieuDeTest('bourg')])).toEqual(['eau-saine']);
  });
  it('une taverne aux vivres gâtés ne sert plus de repas, un jour', () => {
    const banc = auBourg();
    expect(repas(banc)).toBe(true);
    poser(banc, 'degradation', 'taverne');
    expect(repas(banc)).toBe(false);
    banc.setState({ gameTime: banc.getState().gameTime + JOUR });
    expect(repas(banc)).toBe(true);
  });
  it('« Exigence de Rhya » épargne qui a fait une offrande, et stérilise la terre à la cinquième victime : ADE3 64 l.19-21', () => {
    const joue = (offrande: boolean) => {
      const banc = auBourg();
      banc.setState({ party: [pion('mage', 'heros', 0, [], { characteristics: { ...lu(banc, 'mage').characteristics, sociabilite: 90 } }), ...['a', 'b', 'c', 'd', 'e'].map((id, x) => pion(id, 'heros', x + 1))] });
      if (offrande) applyOps(lu(banc, 'e'), [{ op: 'effetDurable', effet: 'offrande-a-la-nature' }], { idNeuf: idsDeTest, auteurId: null });
      const exigence = sort(banc, 'exigence-de-rhya'), resultat = jet({ sl: drFixe(1) });
      const cibles = ciblesDeLIncantation(banc.getState(), { casterId: 'mage', targetId: 'mage', result: resultat } as Parameters<typeof ciblesDeLIncantation>[1], exigence);
      applyCast(banc.getState, banc.setState, lu(banc, 'mage'), cibles, exigence, resultat, false, undefined, {});
      draineCascade(banc.getState);
      return [cibles.map((c) => c.id).join(''), Object.keys(banc.getState().etatsPosesDesLieux[lieuDeTest('bourg')] ?? {})];
    };
    expect([joue(false), joue(true)]).toEqual([['abcde', ['sterile']], ['abcd', []]]);
  });
});

describe('l’objet pris en main, gardé hors du monde, inaperçu', () => {
  it('« En catimini » met en main la lame du sac, le lot partagé, l’autre arme gardée : LDB 47 l.146', () => {
    const sac = objet('sac-a-dos'), lame = objet('couteau', { qty: 2, inside: 'sac-a-dos' }), epee = objet('epee');
    const banc = ouvrir([pion('mage', 'heros', 0, [sac, epee, lame], { loadouts: [{ id: 'a', main: 'epee' }], activeLoadoutId: 'a' } as Partial<Combatant>)]);
    expect(lu(banc, 'mage').weapons.some((w) => w.trappingId === 'couteau')).toBe(false);
    lancer(banc, 'mage', 'en-catimini');
    expect(lu(banc, 'mage').weapons.some((w) => w.trappingId === 'couteau')).toBe(true);
    expect(biens(banc, 'mage').filter((i) => i.trappingId === 'couteau').map((i) => `${i.qty ?? 1} ${i.inside ?? 'en main'}`).sort()).toEqual(['1 en main', '1 sac-a-dos']);
    expect(biens(banc, 'mage').some((i) => i.uid === 'epee')).toBe(true);
  });
  const JOYAUX = () => [objet('epee'), objet('bouclier')];
  it('« Visage du pauvre » cache tout ce qui a un prix, le rend à l’échéance, et Ranald en garde parfois : DSLF 018 l.49-51', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, JOYAUX())]);
    lancer(banc, 'mage', 'visage-du-pauvre', { res: { sl: drFixe(3) } });
    expect(objetsAPrix(lu(banc, 'mage'), banc.getState().catalogue)).toEqual([]);
    banc.getState().avancerLeTemps(60);
    draineCascade(banc.getState, 40, () => 1);
    expect(biens(banc, 'mage')).toHaveLength(1);
    banc.getState().avancerLeTemps(119);
    draineCascade(banc.getState, 40, () => 50);
    expect(biens(banc, 'mage')).toHaveLength(1);
    avancer(banc, 5);
    expect(biens(banc, 'mage').map((i) => i.horsDuMonde)).toEqual([undefined]);
    expect(objetsAPrix(lu(banc, 'mage'), banc.getState().catalogue)).toHaveLength(1);
  });
  it('« Coffre en bois » ne rend l’objet qu’à une seconde incantation : ISS 11 l.31', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, JOYAUX())]);
    lancer(banc, 'mage', 'coffre-en-bois', { option: 'ranger', vise: 'epee' });
    banc.getState().rangerLObjet('epee', null);
    expect(biens(banc, 'mage').find((i) => i.uid === 'epee')?.horsDuMonde).toMatchObject({ parLeSort: true });
    avancer(banc, 400 * JOUR);
    lancer(banc, 'mage', 'coffre-en-bois', { option: 'reprendre' });
    expect(biens(banc, 'mage').map((i) => [i.uid, i.horsDuMonde])).toEqual([['epee', undefined], ['bouclier', undefined]]);
  });
  it('« Riche, pauvre, mendiant, voleur » cache un objet aux preneurs, et change ce que semble la bourse : LDB 42 l.199-203', () => {
    const banc = ouvrir([pion('mage', 'heros', 0), pion('h', 'heros', 1, JOYAUX())]);
    applyCast(banc.getState, banc.setState, lu(banc, 'mage'), [lu(banc, 'h')], sort(banc, 'riche-pauvre-mendiant-voleur', 'objet-cache'), jet(), false, undefined, {});
    draineCascade(banc.getState, 40, undefined, (e) => (['objet-cache', 'epee'].find((k) => e.options?.some((o) => o.key === k))));
    expect(objetsAPrix(lu(banc, 'h'), banc.getState().catalogue).map((i) => i.uid)).toEqual(['bouclier']);
    avancer(banc, JOUR);
    expect(objetsAPrix(lu(banc, 'h'), banc.getState().catalogue)).toHaveLength(2);
    const dr = (id: string) => skillDRBonus(lu(banc, 'h'), { id }, {}, banc.getState().catalogue);
    expect(dr('marchandage')).toBe(0);
    applyCast(banc.getState, banc.setState, lu(banc, 'mage'), [lu(banc, 'h')], sort(banc, 'riche-pauvre-mendiant-voleur', 'bourse-vide'), jet(), false, undefined, {});
    draineCascade(banc.getState, 40, undefined, (e) => (['bourse-vide'].find((k) => e.options?.some((o) => o.key === k))));
    expect([dr('marchandage'), dr('subornation')]).toEqual([1, 0]);
  });
  it('l’état, la garde et l’inaperçu d’un objet survivent à la sauvegarde', () => {
    const banc = ouvrir([pion('mage', 'heros', 0, [objet('ration', { etat: { id: 'conserve', jusquA: 9000 } }), objet('epee', { horsDuMonde: { sort: 'coffre-en-bois', parLeSort: true } }), objet('bouclier', { inapercu: { jusquA: 9000 } })])]);
    const relu = ouvrir([pion('mage', 'heros', 0)]);
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(biens(relu, 'mage').map((i) => [i.uid, i.etat, i.horsDuMonde, i.inapercu])).toEqual(biens(banc, 'mage').map((i) => [i.uid, i.etat, i.horsDuMonde, i.inapercu]));
  });
});

describe('la magie des objets éteinte, le Contre-sort armé', () => {
  it('« Apaiser les vents » tait les objets magiques, et eux seuls, le temps du Sort : ADE3 47 l.67', () => {
    const anneau = objet('epee', { uid: 'magique', qualities: [{ id: 'magique' }] }), banal = objet('bouclier');
    const banc = ouvrir([pion('mage', 'heros', 0), pion('h', 'heros', 1, [anneau, banal])], true);
    lancer(banc, 'h', 'apaiser-les-vents');
    const suspendus = () => (lu(banc, 'h').activeEffects ?? []).flatMap((e) => e.suppressedSource?.id ?? []);
    expect(suspendus()).toEqual(['epee']);
    removeActiveEffects(lu(banc, 'h'), (e) => e.sourceSpellId === 'apaiser-les-vents' || !!e.suppressedSource, [], banc.getState().catalogue);
    expect(suspendus()).toEqual([]);
  });
  it('« Bouclier en acier doré » aide le Contre-sort contre un Sort qui vise le lanceur, jamais contre un autre : VDM 05 l.269', () => {
    const banc = ouvrir([pion('mage', 'heros', 0)], true);
    lancer(banc, 'mage', 'bouclier-en-acier-dore');
    const cat = banc.getState().catalogue;
    const dr = (vise: boolean) => lignesDuTestDeMagie(lu(banc, 'mage'), 'dissipation', 'toujours', { env: {}, vise } as never, cat).reduce((n, l) => n + l.dr, 0);
    expect([dr(true), dr(false)]).toEqual([1, 0]);
  });
});
