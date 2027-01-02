/**
 * L'objet que vise un Sort, choisi par le filtre de sa donnée, détruit ou remis en état ; l'objet au prix feint et l'objet
 * rangé hors du monde. VDM 33 l.179, l.262 ; VDM 51 l.238-246 ; ISS 09 l.37-47 ; ISS 13 l.27-45 ; CRB 071 l.444
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { toucherLesCouverts } from './combat/sortSurCible';
import { castTargetBlock, objetsQueViseLeSort } from './combat/incantation';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import { sellGain } from './merchantFlow';
import { type MerchantState } from './etalDuMarchand';
import { spellActionValue } from './monde/valeurDUneManoeuvre';
import { poserLObjet } from './objetsAuSol';
import { purgeClockEffects } from './entretien/horloge';
import { ciblesDActivite } from './verdictsDInterlude/artefact';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { sortDeTest, poserLesSorts } from './sortDeTest.testkit';
import { findTrappingById, type SpellData } from '../data';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armuresSousLesRegles, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { detruireLObjetVise, objetsVisables } from '../engine/items/usure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { totalEncumbrance } from '../engine/items/charge';
import { unitesDuTrapping } from '../engine/items/inventaire';
import type { CastResult } from '../engine/magic';
import { toBrass } from '../engine/money';
import { objetsDuSort } from '../engine/objetsDuSort';
import { applyOps } from '../engine/ops';
import { spellIsOffensive } from '../engine/polariteDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { devisDeTroc, optionsDeTroc, type DemandeDeTroc } from './troc';
import { emptyScene } from './monde/sceneNeuve';

const surLaCible = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as SpellData['effects'];
const auContact = (nom: string, champs: object) => sortDeTest(nom, { range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, ...champs } as Partial<SpellData>);
const ROUILLE = auContact('rouille', {
  cibleObjet: { dans: 'possessions', matiere: 'metal', magique: false, encMax: { sum: [1, { parTranche: 2, of: { dr: 'incantation' } }] } }, effects: surLaCible({ op: 'objetPerdu', tirage: 'vise' }),
});
const REMISE = auContact('remise', { cibleObjet: { dans: 'possessions' }, effects: surLaCible({ op: 'reparerUnObjet' }) });
const FEINTE = (filtre: object) => auContact('feinte', { cibleObjet: { dans: 'possessions', ...filtre }, effects: surLaCible({ op: 'prixFeint', facteur: 2 }) });
const TOUTES_LES_FEINTES = FEINTE({ deValeur: true, count: 'tous' });
poserLesSorts(ROUILLE, REMISE, TOUTES_LES_FEINTES);

const jet = (over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0, ...over });
const objet = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...over });
const pion = (id: string, camp: Combatant['camp'], x: number, items: ItemInstance[] = []): Combatant => {
  const c = combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), items });
  if (items.length) recomputeLoadout(c, catalogueDuJeu5e());
  return c;
};

/** Le banc du cœur 5e, `tous` en combat, la main au premier ; hors combat, `tous` au groupe. */
function ouvrir(tous: Combatant[], enCombat = true): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), ...{ jeu: JEU_DE_TEST_5E }, desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null,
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
const item = (banc: Banc, id: string, uid: string): ItemInstance | undefined => lu(banc, id).items?.find((i) => i.uid === uid);
const sort = (banc: Banc, s: { id: string }): SpellData => banc.getState().catalogue['spells.json']!.find((x) => x.id === s.id) as SpellData;
const lancer = (banc: Banc, cible: string, s: { id: string }, dr = 0): void => {
  applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, cible)], sort(banc, s), jet({ sl: drFixe(dr) }), false, undefined, {});
  draineCascade(banc.getState);
};
/** `spell` validé par la porte de l'incantation : rend les options de l'étape de l'objet, dans leur ordre. */
function optionsDeLObjet(banc: Banc, cible: string, s: { id: string }, dr = 0): string[] {
  banc.setState({ ...incantationPosee({ casterId: 'mage', targetId: cible, spellId: s.id, missile: false, result: jet({ sl: drFixe(dr) }) }) });
  banc.getState().jetValider('cascade');
  const etape = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'objetDuSort');
  expect(etape?.actorId, 'le choix revient au siège du lanceur').toBe('mage');
  return (etape?.options ?? []).map((o) => o.key);
}

describe('`cibleObjet` : le filtre des objets visés', () => {
  it('la nature, la valeur, la bourse pleine parmi ce qui a de la valeur, elle seule : LDB 47 l.228 ; DSLF 018 l.49', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, [objet('ration'), objet('vin-bouteille'), objet('epee'), objet('eau'), objet('bourse', { money: { gold: 5, silver: 0, brass: 0 } })])]);
    const uids = (filtre: object) => objetsDuSort(lu(banc, 'mage'), lu(banc, 'a'), FEINTE(filtre), undefined, banc.getState().catalogue).map((o) => o.uid).sort();
    expect(uids({ nature: 'aliment' })).toEqual(['ration']);
    expect(uids({ nature: 'liquide' })).toEqual(['eau', 'vin-bouteille']);
    expect(uids({ deValeur: true })).toEqual(['bourse', 'epee', 'ration', 'vin-bouteille']);
    expect(uids({})).toEqual(['eau', 'epee', 'ration', 'vin-bouteille']);
  });
  it('`nombre: tous` les joue tous, sans choix à faire : DSLF 018 l.49', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, [objet('epee'), objet('eau'), objet('vin-bouteille')])]);
    banc.setState({ ...incantationPosee({ casterId: 'mage', targetId: 'a', spellId: TOUTES_LES_FEINTES.id, missile: false, result: jet() }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade?.participants.some((e) => e.kind === 'objetDuSort') ?? false).toBe(false);
    draineCascade(banc.getState);
    expect(['epee', 'eau', 'vin-bouteille'].map((u) => item(banc, 'a', u)!.prixFeint?.facteur)).toEqual([2, undefined, 2]);
  });
  it('« Défaut » n’altère qu’une arme au moins en partie de métal : VDM 33 l.96', () => {
    const arme = (id: string) => {
      const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'ennemis', 1, [objet(id, { equipped: true })])]);
      lancer(banc, 'a', { id: 'defaut-metal' });
      return item(banc, 'a', id)!.enchants?.length ?? 0;
    };
    expect([arme('epee'), arme('massue')]).toEqual([1, 0]);
  });
  it('« La Main Pourpre » exige un morceau pris à sa cible, et à elle : EDOC 104 l.102', () => {
    const refus = (provenance?: string) => {
      const banc = ouvrir([pion('mage', 'groupe', 0, [objet('meche-de-cheveux', provenance ? { provenance } : {})]), pion('a', 'ennemis', 1), pion('b', 'ennemis', 2)]);
      return castTargetBlock(banc.getState, lu(banc, 'mage'), sort(banc, { id: 'la-main-pourpre' }), lu(banc, 'a'))?.refus.motif ?? null;
    };
    expect([refus('a'), refus('b'), refus()]).toEqual([null, 'conditionDeLancement', 'conditionDeLancement']);
  });
  const garni = () => [objet('epee'), objet('hallebarde'), objet('dague'), objet('sac-a-dos')];
  it('les possessions, l’Encombrement selon le DR : VDM 33 l.179', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, garni())]);
    const uids = (dr: number) => objetsDuSort(lu(banc, 'mage'), lu(banc, 'a'), sort(banc, ROUILLE), { drDIncantation: dr }, banc.getState().catalogue).map((o) => o.uid);
    const enc = (id: string) => item(banc, 'a', id)!.enc;
    expect(uids(0).every((u) => enc(u) <= 1)).toBe(true);
    expect(uids(0)).not.toContain('sac-a-dos');
    expect(uids(8)).toContain('hallebarde');
    expect(uids(0)).not.toContain('hallebarde');
  });
  it('le verre et l’organique : VDM 45 l.177 ; CRB 071 l.444', () => {
    const c = pion('a', 'groupe', 1, [objet('miroir-a-main'), objet('bottes'), objet('cape'), objet('dague')]);
    const de = (matiere: 'verre' | 'organique') => objetsVisables(c, { dans: 'possessions', matiere }, catalogueDuJeu5e()).map((x) => x.uid).sort();
    expect([de('verre'), de('organique')]).toEqual([['miroir-a-main'], ['bottes', 'cape']]);
  });
  it('un objet hors du monde ne s’offre pas', () => {
    const c = pion('a', 'groupe', 1, [objet('dague', { horsDuMonde: { sort: 'x' } }), objet('hallebarde')]);
    const offerts = objetsVisables(c, { dans: 'possessions', matiere: 'metal' }, catalogueDuJeu5e()).map((o) => o.uid);
    expect(offerts).toContain('hallebarde');
    expect(offerts).not.toContain('dague');
  });
  it.each([[true, 'en combat'], [false, 'hors combat']])('l’étape du choix s’offre au lanceur, sur un allié (%s : %s)', (enCombat) => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, garni())], enCombat);
    const options = optionsDeLObjet(banc, 'a', ROUILLE);
    expect(options.length).toBeGreaterThan(1);
    draineCascade(banc.getState);
    expect(item(banc, 'a', options[0])!.destroyed).toBe(true);
    expect(lu(banc, 'a').items!.filter((i) => i.destroyed)).toHaveLength(1);
  });
  it.each([true, false])('une cible sans objet du filtre est refusée (combat %s)', (enCombat) => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1)], enCombat);
    expect(castTargetBlock(banc.getState, lu(banc, 'mage'), sort(banc, ROUILLE), lu(banc, 'a'))).toMatchObject({ refus: { motif: 'sansObjetVise' } });
  });
  it('l’IA lit la même offre : une cible sans objet du filtre ne vaut rien', () => {
    const banc = ouvrir([pion('mage', 'ennemis', 0), pion('a', 'groupe', 1, [objet('epee', { equipped: true })]), pion('nu', 'groupe', 1)]);
    const c = lu(banc, 'a');
    c.loadouts = [{ id: 'l', main: 'epee' }] as never;
    c.activeLoadoutId = 'l';
    recomputeLoadout(c, banc.getState().catalogue);
    const valeur = (id: string) => spellActionValue(lu(banc, 'mage'), sort(banc, ROUILLE), { kind: 'unit', subject: lu(banc, id) }, { landProb: 1, refEnemy: null, horizon: 3, catalogue: banc.getState().catalogue });
    expect([valeur('a') > 0, valeur('nu')]).toEqual([true, 0]);
    expect([ROUILLE, REMISE].map((s) => spellIsOffensive(sort(banc, s), banc.getState().catalogue))).toEqual([true, false]);
  });
});

describe('l’objet visé, détruit ou remis en état', () => {
  it('l’arme tenue est lâchée et détruite, une seule fois : CRB 071 l.444', () => {
    const a = pion('a', 'groupe', 1, [objet('epee'), objet('dague')]);
    a.loadouts = [{ id: 'l', main: 'epee' }] as never;
    a.activeLoadoutId = 'l';
    recomputeLoadout(a, catalogueDuJeu5e());
    expect(a.weapons.some((w) => w.uid === 'epee')).toBe(true);
    const banc = ouvrir([pion('mage', 'groupe', 0), a]);
    lancer(banc, 'a', ROUILLE);
    expect([item(banc, 'a', 'epee')!.destroyed, item(banc, 'a', 'dague')!.destroyed]).toEqual([true, undefined]);
    expect(lu(banc, 'a').weapons.some((w) => w.uid === 'epee')).toBe(false);
  });
  it('un groupe désigné ou un vortex qui le couvre le vise de même : CRB 071 l.444', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, [objet('dague')])]);
    toucherLesCouverts(banc.getState, banc.setState, lu(banc, 'mage'), {
      casterId: 'mage', spell: sort(banc, ROUILLE), res: jet(), critWound: false, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0, duree: {},
    } as never, [lu(banc, 'a')]);
    draineCascade(banc.getState);
    expect(item(banc, 'a', 'dague')!.destroyed).toBe(true);
  });
  it('la réparation rend son état d’origine à l’armure usée, puis à l’objet brisé : VDM 33 l.262 ; ISS 09 l.47', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, [objet('dague'), objet('plastron', { equipped: true, usure: { corps: 1 } }), objet('epee', { destroyed: true, damageTaken: 2 })]), pion('e', 'ennemis', 9)]);
    const pa = lu(banc, 'a').armour.corps;
    expect(objetsDuSort(lu(banc, 'mage'), lu(banc, 'a'), sort(banc, REMISE), undefined, banc.getState().catalogue).map((o) => o.uid)).toEqual(['epee', 'plastron', 'dague']);
    lancer(banc, 'a', REMISE);
    expect([item(banc, 'a', 'epee')!.destroyed, item(banc, 'a', 'epee')!.damageTaken ?? 0]).toEqual([undefined, 0]);
    lancer(banc, 'a', REMISE);
    expect([item(banc, 'a', 'plastron')!.usure, lu(banc, 'a').armour.corps]).toEqual([undefined, pa + 1]);
  });
});

describe('un objet ou une créature, porté ou au sol', () => {
  it.each([['objet', [undefined, 40]], ['creature', [true, 37]]] as const)('« Restauration », %s : ISS 09 l.47-49', (choix, attendu) => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('a', 'groupe', 1, [objet('epee', { destroyed: true })])]);
    const a = lu(banc, 'a');
    poserLesBlessures(a, { ...a.wounds, current: 40 });
    a.corruption = 3;
    applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [a], sort(banc, { id: 'restauration' }), jet({ sl: drFixe(0) }), false, undefined, {});
    draineCascade(banc.getState, 60, undefined, (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
    expect([item(banc, 'a', 'epee')?.destroyed, lu(banc, 'a').wounds.current]).toEqual(attendu);
  });
  it.each([['restauration', 'destroyed', true, undefined], ['preservation', 'etat', undefined, { id: 'conserve' }]] as const)('« %s » joue l’objet posé à terre : ISS 09 l.47 ; ISS 14 l.9', (id, champ, destroyed, attendu) => {
    const banc = ouvrir([pion('mage', 'groupe', 0)], false);
    banc.setState((s) => ({ partyPos: { x: 0, y: 5 }, scene: { ...s.scene!, entities: [{ id: 'tas', kind: 'prop', decor: { id: 'chest' }, pos: { x: 1, y: 5 } }] as never }, objetsAuSol: { tas: [objet('epee', destroyed ? { destroyed } : {})] } }));
    applyCast(banc.getState, banc.setState, PASSE, lu(banc, 'mage'), [lu(banc, 'mage')], sort(banc, { id }), jet({ sl: drFixe(0) }), false, undefined, { objetsVises: { mage: 'epee' } });
    draineCascade(banc.getState, 60, undefined, (e) => (e.options?.some((o) => o.key === 'objet') ? 'objet' : undefined));
    const [epee] = banc.getState().objetsAuSol.tas;
    if (attendu === undefined) expect(epee[champ]).toBeUndefined();
    else expect(epee[champ]).toMatchObject(attendu);
  });
  it('l’objet posé à un autre étage que le lanceur n’est pas à sa portée', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0)], false);
    const vises = (z: number) => {
      banc.setState((s) => ({ partyPos: { x: 0, y: 5 }, scene: { ...s.scene!, layers: [s.scene!.layers[0], { ...s.scene!.layers[0], z: 1 }], entities: [{ id: 'tas', kind: 'prop', decor: { id: 'chest' }, pos: { x: 1, y: 5 }, ...(z ? { z } : {}) }] as never }, objetsAuSol: { tas: [objet('epee', { destroyed: true })] } }));
      return objetsQueViseLeSort(banc.getState(), lu(banc, 'mage'), lu(banc, 'mage'), sort(banc, { id: 'restauration' }), undefined).map((o) => o.uid);
    };
    expect([vises(0), vises(1)]).toEqual([['epee'], []]);
  });
  it('« Restauration » vise qui ne porte rien, « Préservation » non : ISS 09 l.49', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('nu', 'groupe', 1)]);
    const refus = (id: string) => castTargetBlock(banc.getState, lu(banc, 'mage'), sort(banc, { id }), lu(banc, 'nu'))?.refus.motif;
    expect([refus('restauration'), refus('preservation')]).toEqual([undefined, 'sansObjetVise']);
  });
});

describe('`prixFeint` : ISS 13 l.37-39', () => {
  const etal = (extra: Partial<MerchantState> = {}): MerchantState => ({
    entityId: 'p', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false, ...extra,
  });
  const feint = (facteur: number, jusquA = 800) => ({ prixFeint: { facteur, jusquA } });
  const gain = (banc: Banc, it: ItemInstance): number => toBrass(sellGain(it, etal(), findTrappingById, banc.getState(), banc.getState().catalogue));
  it.each([['du catalogue', {}], ['non identifié', { identified: false as const }], ['pré-valué', { valeurDeMarche: { gold: 2, silver: 0, brass: 0 } }]])('l’objet %s se vend au prix que l’acheteur lui voit, sa valeur vraie intacte', (_, over) => {
    const banc = ouvrir([pion('mage', 'groupe', 0)], false);
    const vrai = objet('hallebarde', over);
    expect(gain(banc, vrai)).toBeGreaterThan(0);
    expect(gain(banc, { ...vrai, ...feint(5) })).toBe(5 * gain(banc, vrai));
    expect(gain(banc, { ...vrai, ...feint(0) })).toBe(0);
    expect(gain(banc, { ...vrai, ...feint(5, 720) }), 'à l’échéance').toBe(gain(banc, vrai));
  });
  it('au Troc, il s’échange au prix qu’il paraît valoir, à part de son vrai semblable', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0, [objet('hallebarde'), { ...objet('hallebarde'), uid: 'seconde' }, { ...objet('hallebarde', feint(5)), uid: 'feinte' }, ...[1, 2, 3, 4, 5, 6].map((n) => ({ ...objet('dague'), uid: `d${n}` }))])], false);
    banc.setState({ merchant: etal({ stock: [{ id: 'dague', qty: 99 }] }) });
    const devis = () => devisDeTroc(banc.getState().merchant!, banc.getState(), { giveHeroId: 'mage', giveArticle: 'hallebarde', getStockId: 'dague', getCount: 20 } as DemandeDeTroc, findTrappingById, banc.getState().catalogue).quote!;
    const compte = () => optionsDeTroc(banc.getState(), banc.getState().merchant!, findTrappingById, banc.getState().catalogue).find((x) => x.article === 'hallebarde')!.count;
    const [cher, seul] = [devis().giveCount, compte()];
    banc.setState({ gameTime: 800 });
    expect([devis().giveCount > cher, seul, compte()]).toEqual([true, 1, 2]);
    banc.setState({ gameTime: 720 });
    lu(banc, 'mage').items!.find((i) => i.uid === 'feinte')!.prixFeint = { facteur: 0 };
    expect(compte(), 'le vrai d’abord').toBe(1);
  });
  it('vendu, l’objet part avec son illusion ; donné, posé ou brisé, il la garde jusqu’à l’échéance, sans double', () => {
    const banc = ouvrir([pion('mage', 'groupe', 0), pion('b', 'groupe', 0)], false);
    const mettre = () => banc.setState((s) => ({ objetsAuSol: {}, party: s.party.map((h) => ({ ...h, items: h.id === 'mage' ? [objet('hallebarde', feint(5))] : [] })) }));
    const ou = (id: string) => lu(banc, id).items!.filter((i) => i.uid === 'hallebarde');
    mettre();
    banc.getState().transmettreLObjet('hallebarde' as never, 'b' as never);
    expect([ou('mage'), ou('b').map((i) => i.prixFeint)]).toEqual([[], [feint(5).prixFeint]]);
    mettre();
    poserLObjet(banc.getState, banc.setState, 'hallebarde');
    expect([ou('mage'), Object.values(banc.getState().objetsAuSol).flat().map((i) => i.prixFeint)]).toEqual([[], [feint(5).prixFeint]]);
    mettre();
    const brise = structuredClone(lu(banc, 'mage'));
    detruireLObjetVise(brise, 'hallebarde', banc.getState().catalogue);
    expect(brise.items!.map((i) => [i.destroyed, i.prixFeint])).toEqual([[true, feint(5).prixFeint]]);
    banc.setState({ merchant: etal({ sellCart: [{ uid: 'hallebarde', heroId: 'mage' }] }) });
    const prix = gain(banc, ou('mage')[0]);
    banc.getState().fenetreChoisir('marchand', 'vendre', true);
    expect(ou('mage')).toEqual([]);
    expect(lu(banc, 'mage').items!.reduce((n, i) => n + (i.money ? toBrass(i.money) : 0), 0)).toBe(prix);
  });
});

describe('`horsDuMonde` : VDM 51 l.238-246', () => {
  const HORS = { horsDuMonde: { sort: ROUILLE.id, jusquA: 800 } };
  const range = () => [objet('sac-a-dos', HORS), objet('dague', { ...HORS, inside: 'sac-a-dos' }), objet('epee', HORS), objet('hallebarde')];
  it('ni poids, ni main, ni compte : le reste du sac pèse seul', () => {
    const c = pion('a', 'groupe', 0, range());
    expect(totalEncumbrance(c, catalogueDuJeu5e())).toBe(totalEncumbrance(pion('b', 'groupe', 0, [objet('hallebarde')]), catalogueDuJeu5e()));
    expect(unitesDuTrapping([c], 'epee')).toBe(0);
    c.loadouts = [{ id: 'l', main: 'epee' }] as never;
    c.activeLoadoutId = 'l';
    recomputeLoadout(c, catalogueDuJeu5e());
    expect(c.weapons.some((w) => w.uid === 'epee')).toBe(false);
  });
  it('ni vente, ni don, ni pose, ni perte, ni confiscation ne l’atteint ; le geste le dit', () => {
    const banc = ouvrir([pion('a', 'groupe', 0, range()), pion('b', 'groupe', 0)], false);
    const refus = () => banc.getState().refus?.raison;
    banc.getState().transmettreLObjet('epee' as never, 'b' as never);
    expect(refus()).toMatchObject({ motif: 'objetHorsDuMonde' });
    banc.setState({ refus: null });
    poserLObjet(banc.getState, banc.setState, 'epee');
    expect(refus()).toMatchObject({ motif: 'objetHorsDuMonde' });
    const c = structuredClone(lu(banc, 'a'));
    const ctx = { auteurId: null, label: 'test', idNeuf: idsDeTest, catalogue: banc.getState().catalogue } as never;
    applyOps(c, [{ op: 'objetPerdu', tirage: 'plusPrecieux' }], ctx);
    applyOps(c, [{ op: 'confisquer', tout: true } as never], ctx);
    expect(c.items!.map((i) => i.uid)).toEqual(['sac-a-dos', 'dague', 'epee']);
    const gestes = gestesDeLObjet(banc.getState(), 'a', 'epee')!;
    expect(Object.entries(gestes).filter(([, g]) => g && !Array.isArray(g) && 'refus' in g && !g.refus).map(([nom]) => nom)).toEqual(['sortir']);
  });
  it('ni l’activité d’intermède, ni la fonte des armures ne le touche', () => {
    const s = ouvrir([pion('a', 'groupe', 0, range())], false).getState();
    const arme = { ...entreeDe('activities', 'evaluation', s.catalogue), armeAuChoix: true } as never;
    expect(ciblesDActivite(s, s.party[0], arme).armes.map((i) => i.uid)).toEqual(['hallebarde']);
    const [porte, rangee] = [objet('plastron', { equipped: true }), objet('plastron', { uid: 'range', equipped: true, ...HORS })];
    const cat = catalogueDuJeu5e();
    const sous = armuresSousLesRegles([porte, rangee], cat);
    expect(sous.find((i) => i.uid === 'range')).toBe(rangee);
    expect(sous.filter((i) => i.uid !== 'range')).toEqual(armuresSousLesRegles([porte], cat));
  });
  it('hors combat, l’objet en sort avec son contenu', () => {
    const banc = ouvrir([pion('a', 'groupe', 0, range())], false);
    banc.getState().rangerLObjet('sac-a-dos' as never, null);
    expect(lu(banc, 'a').items!.filter((i) => i.horsDuMonde).map((i) => i.uid)).toEqual(['epee']);
    expect(item(banc, 'a', 'dague')!.inside).toBe('sac-a-dos');
  });
  it('en combat, l’en sortir coûte l’Action, refusée une fois prise ou hors de son tour : VDM 51 l.246', () => {
    const banc = ouvrir([pion('a', 'groupe', 0, range()), pion('b', 'groupe', 1, [objet('dague', { ...HORS, uid: 'autre' })]), pion('e', 'ennemis', 9)]);
    banc.getState().rangerLObjet('autre' as never, null);
    expect(banc.getState().refus?.raison).toMatchObject({ motif: 'horsDuTour' });
    banc.getState().rangerLObjet('epee' as never, null);
    expect([item(banc, 'a', 'epee')!.horsDuMonde, banc.getState().battle!.acted]).toEqual([undefined, true]);
    banc.getState().rangerLObjet('sac-a-dos' as never, null);
    expect(banc.getState().refus?.raison).toMatchObject({ motif: 'actionSpent' });
    expect(item(banc, 'a', 'sac-a-dos')!.horsDuMonde).toBeDefined();
  });
  it.each([false, true])('à l’échéance, ce qui y reste est perdu, et le journal le dit (porteur mort %s) : VDM 51 l.246', (mort) => {
    const banc = ouvrir([{ ...pion('a', 'groupe', 0, range()), ...(mort ? { dead: true } : {}) }], false);
    expect(purgeClockEffects(banc.getState, banc.setState)).toEqual([]);
    banc.setState({ gameTime: 800 });
    const dites = purgeClockEffects(banc.getState, banc.setState);
    expect(lu(banc, 'a').items!.map((i) => i.uid)).toEqual(['hallebarde']);
    expect(dites.filter((l) => JSON.stringify(l).includes('"possession"'))).toHaveLength(3);
  });
});
