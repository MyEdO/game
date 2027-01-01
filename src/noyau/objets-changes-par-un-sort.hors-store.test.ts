/**
 * L'objet qu'un Sort change : son état, sa nature, son nombre. LDB 47 l.97, l.228 ; CRB 070 l.245, l.335 ; CRB 071 l.444 ; ISS 11 l.45-47 ;
 * ISS 14 l.19 ; RM 48 l.119, l.179 ; VDM 33 l.84 ; VDM 63 l.214-217 ; ADE3 64 l.11
 */
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, ciblesDeLIncantation } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { menerLeCouple } from './combat/crochets';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { auLieuDeCulte, CULTE, toutJouer } from './cultes.testkit';
import { emitCombatEvent } from './combatEvents';
import { avecLaPosition } from './compagnies';
import { faitsDuLieu } from './faitsDuLieu';
import { entiteConnue } from './visionDuGroupe';
import { poserLObjet, refusDeRamasserHorsCombat } from './objetsAuSol';
import { casesDeLaZdE } from './monde/zones';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { ouvrirLeRepos } from './ouvertureDuRepos';
import { deDeCombat, franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { carteEcrite } from './worldMap';
import { purgeClockEffects } from './entretien/horloge';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { flowDUsage } from '../engine/consumables';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { isRation, objetsAPrix, valeurDeLObjet } from '../engine/items/inventaire';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { prendreEnMain } from '../engine/items/reception';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { fixtureText } from '../i18n/fixtureText';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { apercoit } from '../engine/perception';
import { estMagique } from '../engine/qualities/dispatch';
import { rationCount } from '../engine/provisions';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { objetsDuSort } from '../engine/objetsDuSort';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const jet = (over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0, ...over });
const objet = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...over });
const pion = (id: string, camp: Combatant['camp'], x: number, items: ItemInstance[] = [], over: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), items, ...over });
  if (items.length) recomputeLoadout(c, catalogueDuJeu5e());
  return c;
};
/** Le banc du cœur 5e, `tous` au groupe, ou en combat, la main au premier. */
function ouvrir(tous: Combatant[], enCombat = false): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, partyPos: { x: 0, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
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
const biens = (banc: Banc, id: string): readonly ItemInstance[] => lu(banc, id).items ?? [];
/** Le Sort `id` du mage, son effet au choix `option` retenu. */
const sort = (banc: Banc, id: string, option?: string) => effectiveSpellOf({ spellId: id, effetAuChoix: option } as Parameters<typeof effectiveSpellOf>[0], lu(banc, 'mage'), banc.getState().catalogue)!;
/** `id` lancé par le mage sur `cible`, son effet `option`, l'objet `vise` ; l'étape de choix ouverte prend `choix`. */
const lancer = (banc: Banc, cible: string, id: string, { vise, option, choix, pose, res = {} }: { vise?: string; option?: string; choix?: string; pose?: { x: number; y: number }; res?: Partial<CastResult> } = {}): void => {
  applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, cible)], sort(banc, id, option), jet(res), false, undefined, {
    ...(vise === undefined ? {} : { objetsVises: { [cible]: vise } }), ...(pose ? { pose: discDe(banc, pose) } : {}),
  });
  if (choix !== undefined) choisir(banc, choix);
  draineCascade(banc.getState);
};
/** Le disque de 3 m qu'un Sort pose à `centre`. */
const discDe = (banc: Banc, centre: { x: number; y: number }) => {
  const forme = { kind: 'disque' as const, rayon: 3 };
  return { centre, forme, cases: casesDeLaZdE(forme, centre, centre, 0, banc.getState().scene) };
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
/** `id` marche par les cases `xs` de sa rangée. */
const marcher = (banc: Banc, id: string, ...xs: number[]): void => {
  const chemin = xs.map((x) => ({ x, y: 5 }));
  menerLeCouple(banc.getState, banc.setState, lu(banc, id), chemin, chemin.slice(1));
  banc.setState((s) => ({ battle: { ...s.battle! } }));
};

describe('l’état d’un vivre', () => {
  it('« Conservation » en préserve un, choisi par la cible, le temps du Sort : CRB 070 l.245', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('ration'), objet('en-cas', { qty: 7 })])]);
    lancer(banc, 'mage', 'conservation', { choix: 'en-cas' });
    const etats = () => biens(banc, 'mage').map((i) => [i.trappingId, i.qty, i.etat?.id]);
    expect(etats()).toEqual([['ration', undefined, undefined], ['en-cas', 6, undefined], ['en-cas', 1, 'conserve']]);
    avancer(banc, 60 * JOUR);
    expect(biens(banc, 'mage').every((i) => i.etat === undefined)).toBe(true);
  });
  it('« Charme de malheur » gâte un vivre par jour, jamais celui qui est préservé, et la ration gâtée ne nourrit plus : RM 48 l.179', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('ration', { etat: { id: 'conserve' } }), objet('ration', { uid: 'r2' }), objet('ration', { uid: 'r3' })])]);
    lancer(banc, 'mage', 'charme-de-malheur');
    expect(rationCount(lu(banc, 'mage'))).toBe(3);
    banc.getState().avancerLeTemps(JOUR);
    draineCascade(banc.getState);
    expect(biens(banc, 'mage').filter((i) => i.etat?.id === 'gate')).toHaveLength(1);
    expect(biens(banc, 'mage').find((i) => i.uid === 'ration')?.etat?.id).toBe('conserve');
  });
  const repas = (etat?: ItemInstance['etat'], id = 'ration') => JSON.stringify(flowDUsage(objet(id, etat ? { etat } : {}), trappingDuCatalogue(catalogueDuJeu5e()), catalogueDuJeu5e()) ?? null);
  it('gâtée ou épicée, une ration ne se mange que d’elle-même, et ce qu’elle coûte : TAV 16 l.115-123 ; VDM 63 l.216', () => {
    expect(['gate', 'epice', 'sain', 'conserve'].map((id) => isRation(objet('ration', { etat: { id: id as 'gate' } })))).toEqual([false, false, true, true]);
    expect(repas()).toBe('null');
    expect(repas({ id: 'gate' })).toContain('exposeDisease');
    expect(repas({ id: 'epice' })).toContain('"difficulty":"facile"');
    expect([repas(undefined, 'repas-mauvais').includes('exposeDisease'), repas({ id: 'sain' }, 'repas-mauvais').includes('exposeDisease')]).toEqual([true, false]);
    expect(repas({ id: 'sain' }, 'repas-mauvais')).toContain('nourrir');
  });
  it('un état écrit au catalogue suffit : ce qu’il ajoute au repas, ce dont il garde, et sa fin avec sa cause', () => {
    const effet = (...ops: GameOp[]) => ({ kind: 'effet', effet: { type: 'ops', ops } }) as never;
    const etat = { type: 'etats-d-objet', source: { book: 'livre-de-base', page: 240 } } as const;
    const cat = catalogueDeTest({
      ...livreDe(catalogueDuJeu5e()), 'etats-d-objet.json': [
        { ...etat, id: 'sale', label: 'Salé', repas: effet({ op: 'condition', id: { id: 'sonne' } }) },
        { ...etat, id: 'scelle', label: 'Scellé', passager: true, empeche: ['sale'] as never },
      ],
    });
    const c = pion('mage', 'groupe', 0, [objet('ration'), objet('ration', { uid: 'r2' })]);
    const poser = (id: string, uid: string) => applyOps(c, [{ op: 'poserLEtatDeLObjet', etat: { id } } as GameOp], { auteurId: null, idNeuf: idsDeTest, catalogue: cat, objet: uid, defaultUntilTime: 90 });
    poser('scelle', 'ration');
    poser('sale', 'ration');
    poser('sale', 'r2');
    expect(c.items!.map((i) => i.etat)).toEqual([{ id: 'scelle', jusquA: 90 }, { id: 'sale' }]);
    expect(c.items!.map((i) => isRation(i, cat))).toEqual([true, false]);
    expect(JSON.stringify(flowDUsage(c.items![1], trappingDuCatalogue(cat), cat))).toContain('sonne');
  });
  it('« Goût du feu » épice un plat du lanceur, qui le mange par son geste : VDM 63 l.216', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('ration')])]);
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
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('ration', { etat: { id: 'gate' } }), objet('repas-mauvais')])]);
    lancer(banc, 'mage', 'flambee');
    expect(lu(banc, 'mage').activeEffects?.some((e) => e.gesteOffert)).toBe(true);
  });
});

describe('l’objet qui en devient un autre', () => {
  it('« Purification de l’eau » change un flacon du lot en eau : LDB 47 l.228', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('vin-bouteille', { qty: 3 })])]);
    lancer(banc, 'mage', 'purification-de-l-eau', { vise: 'vin-bouteille' });
    expect(biens(banc, 'mage').map((i) => [i.trappingId, i.qty ?? 1])).toEqual([['vin-bouteille', 2], ['eau', 1]]);
  });
  it('« Abondance de Rhya » double et rend sain tout vivre : ADE3 64 l.11', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('en-cas', { qty: 7 }), objet('ration', { etat: { id: 'gate' } }), objet('epee')])]);
    lancer(banc, 'mage', 'abondance-de-rhya');
    expect(biens(banc, 'mage').map((i) => [i.trappingId, i.qty, i.etat?.id])).toEqual([['en-cas', 14, 'sain'], ['ration', undefined, 'sain'], ['epee', undefined, undefined], ['ration', undefined, 'sain']]);
    expect(rationCount(lu(banc, 'mage'))).toBe(2);
  });
  it('« Creuset de Chamon » laisse au sol un métal du prix et du poids de l’arme fondue : CRB 071 l.444', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'ennemis', 1, [objet('epee', { equipped: true })])], true);
    const cat = banc.getState().catalogue;
    const [prix, enc] = [valeurDeLObjet(objet('epee'), cat), objet('epee').enc];
    lancer(banc, 'a', 'creuset-de-chamon', { vise: lu(banc, 'a').weapons.find((w) => w.derivedFromItem === undefined && w.uid)?.uid });
    expect([biens(banc, 'a'), lu(banc, 'a').weapons.some((w) => w.label === 'Épée')]).toEqual([[], false]);
    const sol = Object.values(banc.getState().objetsAuSol).flat();
    expect(sol.map((i) => [i.trappingId, i.enc, valeurDeLObjet(i, cat)])).toEqual([['metal-fondu', enc, prix]]);
  });
  it.each([[true, 1], [false, 0]])('« Fermentation » : un Test de Métier réussi (%s) affine le tonnelet : ISS 11 l.45-47', (reussi, raffine) => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('nourriture-courses-journee', { qty: 2 })], { skills: [{ id: 'metier', spec: 'brasseur', advances: 40 }] } as Partial<Combatant>)]);
    applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'mage')], sort(banc, 'fermentation', 'biere'), jet(), false, undefined, { objetsVises: { mage: 'nourriture-courses-journee' } });
    draineCascade(banc.getState, 200, () => (reussi ? 5 : 98));
    const tonnelet = biens(banc, 'mage').find((i) => i.trappingId === 'biere-tonnelet');
    expect(tonnelet).toBeDefined();
    expect(tonnelet!.qualities.filter((q) => q.id === 'raffine')).toHaveLength(raffine);
    expect(biens(banc, 'mage').find((i) => i.trappingId === 'nourriture-courses-journee')?.qty).toBe(1);
  });
});

describe('l’eau et la table d’un lieu : LDB 48 l.708 ; LDB 49 l.20 ; CRB 072 l.91', () => {
  const carte = carteEcrite({ id: 'carte', label: 'Carte', places: ['bourg', 'moulin'].map((id, x) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, services: [{ id: 'auberge', kind: { id: 'auberge' } }] })), routes: [] } as never);
  const auBourg = (penurie = false): Banc => {
    const banc = ouvrir([pion('mage', 'groupe', 0)]);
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
    ouvrirLeRepos(banc.getState, banc.setState, { lieu: { nom: fixtureText('Auberge') }, places: { auberge: true } });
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
  it('l’offrande qu’épargne « Exigence de Rhya » se fait dans un temple, pour une pistole et un an : ADE3 64 l.19', () => {
    const banc = auLieuDeCulte('temple', [pion('mage', 'groupe', 0)]);
    banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, fromBrass(20), idsDeTest)) }));
    const offert = () => (lu(banc, 'mage').activeEffects ?? []).some((e) => e.effectId === 'offrande-a-la-nature');
    banc.getState().prendreLOffre(CULTE, 'offrande-a-la-nature');
    toutJouer(banc, () => true);
    expect([bourseBrass(lu(banc, 'mage')), offert()]).toEqual([8, true]);
    avancer(banc, 399 * JOUR);
    expect(offert()).toBe(true);
    avancer(banc, 2 * JOUR);
    expect(offert()).toBe(false);
    banc.getState().prendreLOffre(CULTE, 'offrande-a-la-nature');
    expect([bourseBrass(lu(banc, 'mage')), offert()]).toEqual([8, false]);
  });
  it('« Exigence de Rhya » épargne qui a fait une offrande, et stérilise la terre à la cinquième victime : ADE3 64 l.19-21', () => {
    const joue = (offrande: boolean) => {
      const banc = auBourg();
      banc.setState({ party: [pion('mage', 'groupe', 0, [], { characteristics: { ...lu(banc, 'mage').characteristics, sociabilite: 90 } }), ...['a', 'b', 'c', 'd', 'e'].map((id, x) => pion(id, 'groupe', x + 1))] });
      if (offrande) applyOps(lu(banc, 'e'), [{ op: 'effetDurable', effet: 'offrande-a-la-nature' }], { idNeuf: idsDeTest, auteurId: null });
      const exigence = sort(banc, 'exigence-de-rhya'), resultat = jet({ sl: drFixe(1) });
      const cibles = ciblesDeLIncantation(banc.getState(), { casterId: 'mage', targetId: 'mage', result: resultat } as Parameters<typeof ciblesDeLIncantation>[1], exigence);
      applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), cibles, exigence, resultat, false, undefined, {});
      draineCascade(banc.getState);
      return [cibles.map((c) => c.id).join(''), Object.keys(banc.getState().etatsPosesDesLieux[lieuDeTest('bourg')] ?? {})];
    };
    expect([joue(false), joue(true)]).toEqual([['abcde', ['sterile']], ['abcd', []]]);
  });
});

describe('l’objet pris en main, gardé hors du monde, inaperçu', () => {
  it('« En catimini » met en main la lame du sac, le lot partagé, l’autre arme gardée : LDB 47 l.146', () => {
    const sac = objet('sac-a-dos'), lame = objet('couteau', { qty: 2, inside: 'sac-a-dos' }), epee = objet('epee');
    const banc = ouvrir([pion('mage', 'groupe', 0, [sac, epee, lame], { loadouts: [{ id: 'a', main: 'epee' }], activeLoadoutId: 'a' } as Partial<Combatant>)]);
    expect(lu(banc, 'mage').weapons.some((w) => w.trappingId === 'couteau')).toBe(false);
    lancer(banc, 'mage', 'en-catimini');
    expect(lu(banc, 'mage').weapons.some((w) => w.trappingId === 'couteau')).toBe(true);
    expect(biens(banc, 'mage').filter((i) => i.trappingId === 'couteau').map((i) => `${i.qty ?? 1} ${i.inside ?? 'en main'}`).sort()).toEqual(['1 en main', '1 sac-a-dos']);
    expect(biens(banc, 'mage').some((i) => i.uid === 'epee')).toBe(true);
  });
  const JOYAUX = () => [objet('epee'), objet('bouclier')];
  it('« Visage du pauvre » cache tout ce qui a un prix, le rend à l’échéance, et Ranald en garde parfois : DSLF 018 l.49-51', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, JOYAUX())]);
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
  it('« Coffre en bois » ne rend l’objet qu’à une seconde incantation : ISS 11 l.25', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, JOYAUX())]);
    lancer(banc, 'mage', 'coffre-en-bois', { option: 'ranger', vise: 'epee' });
    banc.getState().rangerLObjet('epee', null);
    expect(biens(banc, 'mage').find((i) => i.uid === 'epee')?.horsDuMonde).toMatchObject({ parLeSort: true });
    avancer(banc, 400 * JOUR);
    lancer(banc, 'mage', 'coffre-en-bois', { option: 'reprendre' });
    expect(biens(banc, 'mage').map((i) => [i.uid, i.horsDuMonde])).toEqual([['epee', undefined], ['bouclier', undefined]]);
  });
  it('« Riche, pauvre, mendiant, voleur » cache un objet aux preneurs, et change ce que semble la bourse : LDB 42 l.197-201', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('h', 'groupe', 1, JOYAUX())]);
    applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'h')], sort(banc, 'riche-pauvre-mendiant-voleur', 'objet-cache'), jet(), false, undefined, {});
    draineCascade(banc.getState, 40, undefined, (e) => (['objet-cache', 'epee'].find((k) => e.options?.some((o) => o.key === k))));
    expect(objetsAPrix(lu(banc, 'h'), banc.getState().catalogue).map((i) => i.uid)).toEqual(['bouclier']);
    avancer(banc, JOUR);
    expect(objetsAPrix(lu(banc, 'h'), banc.getState().catalogue)).toHaveLength(2);
    const dr = (id: string) => skillDRBonus(lu(banc, 'h'), { id }, {}, banc.getState().catalogue);
    expect(dr('marchandage')).toBe(0);
    applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'h')], sort(banc, 'riche-pauvre-mendiant-voleur', 'bourse-vide'), jet(), false, undefined, {});
    draineCascade(banc.getState, 40, undefined, (e) => (['bourse-vide'].find((k) => e.options?.some((o) => o.key === k))));
    expect([dr('marchandage'), dr('subornation')]).toEqual([1, 0]);
  });
  it('« Substance de l’Ombre » cache aussi un objet, non celui qui le porte, et finit hors de l’ombre : VDM 51 l.292-296', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('epee'), objet('dague')]), pion('e', 'ennemis', 3)], true);
    applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'mage')], sort(banc, 'substance-de-l-ombre', 'objet'), jet(), false);
    choisir(banc, 'dague');
    draineCascade(banc.getState);
    const cat = banc.getState().catalogue;
    const aPrix = () => objetsAPrix(lu(banc, 'mage'), cat).map((i) => i.uid);
    expect([aPrix(), apercoit(lu(banc, 'e'), lu(banc, 'mage'), cat, 'net')]).toEqual([['epee'], true]);
    marcher(banc, 'mage', 0, 1);
    expect(aPrix()).toEqual(['epee', 'dague']);
  });
  it('« Substance de l’Ombre » fond un objet posé à portée de main : nul ne le voit ni ne le ramasse, jusqu’à la lumière : VDM 51 l.292-296', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('dague'), objet('epee')])]);
    banc.setState({ lightLevel: 0.2 });
    poserLObjet(banc.getState, banc.setState, 'dague');
    banc.setState({ partyPos: { x: 9, y: 5 } });
    poserLObjet(banc.getState, banc.setState, 'epee');
    banc.setState({ partyPos: { x: 0, y: 5 } });
    const [pres, loin] = ['dague', 'epee'].map((uid) => Object.entries(banc.getState().objetsAuSol).find(([, os]) => os.some((o) => o.uid === uid))![0]);
    const offertes = () => {
      const lieu = faitsDuLieu(banc.getState).entreesDuMonde(lu(banc, 'mage'));
      return lieu({ de: 'objetsPoses' }).map((e) => e.id);
    };
    expect([offertes().includes(pres), offertes().includes(loin)]).toEqual([true, false]);
    const entite = () => banc.getState().scene!.entities.find((e) => e.id === pres)!;
    const etat = () => [entiteConnue({ ...banc.getState(), battle: null }, entite()), refusDeRamasserHorsCombat(banc.getState(), pres, 'dague', 'mage')?.motif ?? null];
    const avant = etat();
    expect(avant).toEqual([true, null]);
    lancer(banc, 'mage', 'substance-de-l-ombre', { option: `pose/${pres}` });
    expect(etat()[0]).toBe(false);
    expect(etat()[1]).not.toBeNull();
    banc.getState().avancerLeTemps(1);
    draineCascade(banc.getState);
    expect(etat()[0], 'encore dans la pénombre').toBe(false);
    banc.setState({ lightLevel: 1 });
    banc.getState().avancerLeTemps(1);
    draineCascade(banc.getState);
    expect(etat()).toEqual(avant);
  });
  it('l’état et la garde d’un objet survivent à la sauvegarde', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('ration', { etat: { id: 'conserve', jusquA: 9000 } }), objet('epee', { horsDuMonde: { sort: 'coffre-en-bois', parLeSort: true } })])]);
    const relu = ouvrir([pion('mage', 'groupe', 0)]);
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(biens(relu, 'mage').map((i) => [i.uid, i.etat, i.horsDuMonde])).toEqual(biens(banc, 'mage').map((i) => [i.uid, i.etat, i.horsDuMonde]));
  });
});

describe('la main qui s’allonge, le morceau pris à sa cible', () => {
  it('« Longue allonge » ramasse et soulève 2 d’Encombrement au plus, à la portée du Sort : DSLF 018 l.23', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('dague'), objet('hallebarde'), objet('epee')])]);
    for (const [uid, x] of [['dague', 3], ['hallebarde', 3], ['epee', 8]] as const) {
      banc.setState({ partyPos: { x, y: 5 } });
      poserLObjet(banc.getState, banc.setState, uid);
    }
    banc.setState({ partyPos: { x: 0, y: 5 } });
    const refus = () => Object.entries(banc.getState().objetsAuSol).map(([decor, [o]]) => [o.uid, refusDeRamasserHorsCombat(banc.getState(), decor, o.uid, 'mage')?.motif ?? null]);
    expect(refus()).toEqual([['dague', 'ramasserHorsDePortee'], ['hallebarde', 'ramasserHorsDePortee'], ['epee', 'ramasserHorsDePortee']]);
    lancer(banc, 'mage', 'longue-allonge');
    expect(refus()).toEqual([['dague', null], ['hallebarde', 'ramasserHorsDePortee'], ['epee', 'ramasserHorsDePortee']]);
    expect(skillDRBonus(lu(banc, 'mage'), { id: 'escalade' }, {}, banc.getState().catalogue)).toBe(1);
  });
  it('« Longue allonge » vide à distance les poches d’un adversaire à sa portée, par un Test opposé d’Escamotage : DSLF 018 l.23', () => {
    const adroit = { characteristics: { ...combattantDeTest({}).characteristics, dexterite: 99 } }, distrait = { characteristics: { ...combattantDeTest({}).characteristics, initiative: 1 } };
    const banc = ouvrir([pion('mage', 'groupe', 0, [], adroit), pion('pres', 'ennemis', 3, [objet('miroir-a-main'), objet('hallebarde')], distrait), pion('loin', 'ennemis', 12, [objet('dague')], distrait)], true);
    lancer(banc, 'mage', 'longue-allonge');
    banc.setState((e) => ({ battle: { ...e.battle!, acted: false } }));
    const offres = () => offresDesGestesOfferts(banc.getState(), 'mage').filter((o) => o.ref.category !== 'regles');
    expect(offres().map((o) => o.geste.args[2])).toEqual(['pres']);
    banc.actions.jouerLeGesteOffert('mage', offres()[0].id, 'pres');
    draineCascade(banc.getState);
    expect([biens(banc, 'mage').map((i) => i.trappingId), biens(banc, 'pres').map((i) => i.trappingId)]).toEqual([['miroir-a-main'], ['hallebarde']]);
  });
  it('qui connaît « La Main Pourpre » arrache une mèche à qui il touche, et ne la lance que sur lui : EDOC 104 l.102', () => {
    const cultiste = { talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }], spells: ['la-main-pourpre'] } as Partial<Combatant>;
    const banc = ouvrir([pion('mage', 'groupe', 0, [], cultiste), pion('a', 'ennemis', 1), pion('b', 'ennemis', 2)], true);
    const refus = (id: string) => castTargetBlock(banc.getState, lu(banc, 'mage'), sort(banc, 'la-main-pourpre'), lu(banc, id))?.refus.motif ?? null;
    const toucher = () => {
      const s = banc.getState(), mage = lu(banc, 'mage');
      emitCombatEvent('onHit', { get: banc.getState, set: banc.setState, battle: s.battle!, self: mage, sink: (l) => s.ecrireAuJournal(l), triggerCtx: { victim: lu(banc, 'a'), weapon: mage.weapons[0], location: 'corps', woundsDealt: 1, attackType: 'melee' } });
    };
    expect([refus('a'), refus('b')]).toEqual(['conditionDeLancement', 'conditionDeLancement']);
    expect(offresDesGestesOfferts(banc.getState(), 'mage').filter((o) => o.ref.category !== 'regles').map((o) => o.geste.args[2]), 'à portée de main').toEqual(['a']);
    toucher(); toucher();
    expect(biens(banc, 'mage').map((i) => [i.trappingId, i.provenance])).toEqual([['meche-de-cheveux', 'a']]);
    expect([refus('a'), refus('b')]).toEqual([null, 'conditionDeLancement']);
    const autre = ouvrir([pion('mage', 'groupe', 0, [], { ...cultiste, spells: [] }), pion('a', 'ennemis', 1)], true);
    emitCombatEvent('onHit', { get: autre.getState, set: autre.setState, battle: autre.getState().battle!, self: lu(autre, 'mage'), sink: () => {}, triggerCtx: { victim: lu(autre, 'a'), weapon: lu(autre, 'mage').weapons[0], location: 'corps', woundsDealt: 1, attackType: 'melee' } });
    expect(biens(autre, 'mage')).toEqual([]);
  });
  it.each([['adroite', 99, 1, ['a']], ['maladroite', 1, 99, []]] as const)('hors combat, sa main %s prend la mèche d’un passant en vue, une par victime : EDOC 104 l.102 ; DSLF 027 l.19', (_, dexterite, initiative, prises) => {
    const car = (plus: object) => ({ characteristics: { ...combattantDeTest({}).characteristics, ...plus } });
    const cultiste = (spells: string[]) => ouvrir([pion('mage', 'groupe', 0, [], { talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }], spells, ...car({ dexterite }) } as Partial<Combatant>), pion('a', 'groupe', 1, [], car({ initiative }))]);
    const banc = cultiste(['la-main-pourpre']);
    const offres = () => offresDesGestesOfferts(banc.getState(), 'mage').filter((o) => o.refus === null).map((o) => [o.geste.args[2], o.libelle]);
    expect(offres()).toEqual([['a', 'Magie du Chaos : a']]);
    banc.actions.jouerLeGesteOffert('mage', offresDesGestesOfferts(banc.getState(), 'mage')[0].id, 'a');
    draineCascade(banc.getState);
    expect([biens(banc, 'mage').map((i) => i.provenance), offres().length]).toEqual([prises, 0]);
    banc.getState().avancerLHorloge(60);
    expect(offres().length, 'une heure plus tard, à qui a encore sa mèche').toBe(1 - prises.length);
    expect(offresDesGestesOfferts(cultiste([]).getState(), 'mage')).toEqual([]);
  });
});

describe('la magie des objets éteinte, le Contre-sort armé', () => {
  it('« Apaiser les vents » endort la magie des objets et des lanceurs dans son aire, entrants compris, et la rend à qui en sort : ADE3 47 l.67', () => {
    const magique = (uid: string) => objet('epee', { uid, equipped: true, qualities: [{ id: 'magique' }] });
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('h', 'groupe', 1, [magique('m1'), objet('bouclier')]), pion('t', 'groupe', 20, [magique('m2')]), pion('e', 'ennemis', 38)], true);
    lancer(banc, 't', 'armure-aethyrique');
    const sorts = () => (lu(banc, 't').activeEffects ?? []).flatMap((e) => e.sourceSpellId ?? []);
    expect(sorts()).toContain('armure-aethyrique');
    lancer(banc, 'h', 'apaiser-les-vents', { pose: { x: 1, y: 5 } });
    const cat = banc.getState().catalogue;
    const dort = (id: string) => [biens(banc, id).map((i) => i.magieEndormie?.id), estMagique(lu(banc, id).weapons.find((w) => w.uid?.startsWith('m')), cat), castBlockedBy(lu(banc, id), 'langue', cat) !== null];
    expect(dort('h')).toEqual([['apaiser-les-vents', undefined], false, true]);
    expect(dort('t')).toEqual([[undefined], true, false]);
    marcher(banc, 't', 20, 2);
    expect(sorts()).toEqual([]);
    expect(dort('t')).toEqual([['apaiser-les-vents'], false, true]);
    marcher(banc, 't', 2, 30);
    expect(dort('t')).toEqual([[undefined], true, false]);
    banc.setState((e) => ({ battle: { ...e.battle!, zones: [] } }));
    expect(dort('h')).toEqual([[undefined, undefined], true, false]);
  });
  it('« Bouclier en acier doré » aide le Contre-sort contre un Sort qui vise le lanceur, jamais contre un autre : VDM 33 l.39', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0)], true);
    lancer(banc, 'mage', 'bouclier-en-acier-dore', { pose: { x: 0, y: 5 } });
    const cat = banc.getState().catalogue;
    const dr = (vise: boolean) => lignesDuTestDeMagie(lu(banc, 'mage'), 'dissipation', 'toujours', { env: {}, vise } as never, cat).reduce((n, l) => n + l.dr, 0);
    expect([dr(true), dr(false)]).toEqual([1, 0]);
  });

  it.each([[1, true], [10, undefined]])('« Rigidité de l’acier » donne au cuir la pièce de plate, puis rend l’objet et tire 1d10 (%i, détruit : %s) : ISS 10 l.31-35', (de, detruit) => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('calotte-de-cuir', { equipped: true }), objet('baton-de-combat')])]);
    const { matiere, subType, pa, qualities, enc } = biens(banc, 'mage')[0];
    lancer(banc, 'mage', 'rigidite-de-l-acier', { vise: 'calotte-de-cuir' });
    const calotte = () => biens(banc, 'mage').find((i) => i.uid === 'calotte-de-cuir')!;
    expect(calotte()).toMatchObject({ matiere: 'metal', subType: 'plate', pa: objet('heaume-ouvert', {}).pa, enc: 1 });
    expect(objetsDuSort(lu(banc, 'mage'), lu(banc, 'mage'), sort(banc, 'rigidite-de-l-acier'), undefined, banc.getState().catalogue).map((o) => o.uid)).toEqual(['baton-de-combat']);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    deDeCombat(de);
    avancer(banc, JOUR);
    draineCascade(banc.getState);
    expect(calotte().destroyed).toBe(detruit);
    expect(calotte()).toMatchObject({ ...(matiere ? { matiere } : {}), subType, pa, qualities, enc });
    expect(calotte().enchants).toBeUndefined();
  });
  it('« Rigidité de l’acier » fait de l’épée de bois une épée, qui frappe, puis la rend : ISS 10 l.33', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('epee-d-entrainement-en-bois')])]);
    const cat = banc.getState().catalogue, avant = structuredClone(biens(banc, 'mage')[0]);
    lancer(banc, 'mage', 'rigidite-de-l-acier', { vise: avant.uid });
    const epee = () => biens(banc, 'mage')[0];
    expect(epee()).toMatchObject({ kind: 'melee', matiere: 'metal', bladed: true, damage: objet('epee').damage });
    prendreEnMain(lu(banc, 'mage'), epee(), 'main', cat);
    recomputeLoadout(lu(banc, 'mage'), cat);
    expect(lu(banc, 'mage').weapons.some((w) => w.uid === avant.uid)).toBe(true);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    deDeCombat(10);
    avancer(banc, JOUR);
    draineCascade(banc.getState);
    expect(epee()).toMatchObject({ kind: avant.kind, trappingId: avant.trappingId });
    expect([epee().damage, epee().bladed, lu(banc, 'mage').weapons.some((w) => w.uid === avant.uid)]).toEqual([avant.damage, avant.bladed, false]);
  });
  it('« Rigidité de l’acier » : un 3 dégrade l’objet, que le sort suivant détruit à sa fin quel que soit le dé : ISS 10 l.35', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('calotte-de-cuir')])]);
    const calotte = () => biens(banc, 'mage').find((i) => i.uid === 'calotte-de-cuir')!;
    const jouer = (de: number) => { lancer(banc, 'mage', 'rigidite-de-l-acier', { vise: 'calotte-de-cuir' }); deDeCombat(de); avancer(banc, JOUR); draineCascade(banc.getState); return [calotte().etat?.id, calotte().destroyed]; };
    expect(jouer(3)).toEqual(['degrade', undefined]);
    expect(jouer(10)).toEqual(['degrade', true]);
  });
  it('une lanterne reçue puis prise en main éclaire ; une ration prise en main ne s’emploie pas : LDB 74 l.43', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0)]);
    const tenir = (id: string) => {
      applyOps(lu(banc, 'mage'), [{ op: 'giveTrapping', objet: { id } }, { op: 'prendreEnMain' }] as GameOp[], { auteurId: null, catalogue: banc.getState().catalogue, idNeuf: idsDeTest });
      return biens(banc, 'mage').find((i) => i.trappingId === id)?.equipped;
    };
    expect([tenir('lanterne'), !!tenir('ration')]).toEqual([true, false]);
  });
  it('« Appât » attire à chaque Round qui rate son Calme vers celui qui tient l’objet, où qu’il soit passé : PDTC 27 l.15', () => {
    const jouer = (de: number, passe = false) => {
      const banc = ouvrir([pion('mage', 'groupe', 0, [objet('ration')]), pion('ami', 'groupe', 20), pion('e', 'ennemis', 9), pion('loup', 'ennemis', 5, [], { traits: [{ id: 'bestial' }] })], true);
      lancer(banc, 'mage', 'appat', { vise: 'ration' });
      if (passe) {
        const [ration, ...reste] = lu(banc, 'mage').items!;
        poserLInventaire(lu(banc, 'mage'), reste);
        poserLInventaire(lu(banc, 'ami'), [ration]);
      }
      deDeCombat(de);
      franchirLeRound(banc, ['e', 'mage', 'ami', 'loup']);
      lancerLeRoundDu(banc);
      return [lu(banc, 'e'), lu(banc, 'loup')].map((c) => [!!c.activeEffects?.some((x) => x.effectId === 'tente-par-un-appat'), c.pos!.x]);
    };
    const [e, loup] = jouer(100);
    expect([e[0], loup[0]]).toEqual([true, false]);
    expect(e[1]).toBeLessThan(9);
    expect(jouer(100, true)[0][1]).toBeGreaterThan(9);
    expect(jouer(1)[0]).toEqual([false, 9]);
  });
});
