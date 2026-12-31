/** Orgueil et Jalousie : deux objets runiques voisins, jugés par la synchronisation du jeu sur chaque porteur et chaque objet posé.
 *  DPG 33 l.35-43 ; DPG 34 l.155 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetInconnu } from '../engine/items/objetInconnu.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { resolveQualities } from '../engine/qualities/dispatch';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import type { Possession } from '../engine/possession';
import { redigerLEntree } from '../hote/journal';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import type { BattleState } from './etatDeBataille';
import { ficheDuPorteur } from './ficheDuPorteur';
import { type Scene } from './monde/scene';
import { emptyScene } from './monde/sceneNeuve';

const [FRAPPE, BATAILLE, GROMRIL, ACIER, PIERRE, PRECISION] = ['rune-de-frappe', 'rune-de-bataille', 'rune-maitresse-de-gromril', 'rune-maitresse-d-acier', 'rune-de-pierre', 'rune-de-precision'];
const runes = (...liste: (string | QualityInstance)[]): QualityInstance[] => liste.map((r) => (typeof r === 'string' ? { id: r } : r));
const datee = (le: number, ...ids: string[]): QualityInstance[] => ids.map((id) => ({ id, rune: { le } }));
const objet = (uid: string, qualities: QualityInstance[], id = 'epee', reste: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid, equipped: true, qualities, ...reste });
const corps = (id: string, x: number, items: ItemInstance[] = [], reste: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({
    id, label: id, camp: id.startsWith('e') ? 'ennemis' : 'groupe', pos: { x, y: 0 }, items, groups: ['nain'], wounds: blessuresDeBase(30),
    characteristics: { 'capacite-de-combat': 40, endurance: 30, 'force-mentale': 40 }, ...reste,
  });
  recomputeLoadout(c);
  return c;
};
/** À 1 m la case. */
function auCombat(combatants: Combatant[], sol: { x: number; objet: ItemInstance }[] = [], banc = ouvrirLeBanc()): Banc {
  const order = combatants.map((c) => c.id);
  const scene: Scene = { ...emptyScene('forge', 320, 4), metresPerTile: 1, entities: sol.map(({ x }, i) => ({ id: `sol-${i}`, kind: 'prop', pos: { x, y: 0 } }) as unknown as Scene['entities'][number]) };
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [],
    objetsAuSol: Object.fromEntries(sol.map((p, i) => [`sol-${i}`, [{ ...p.objet, equipped: false }]])),
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(deFixe(5)));
  return banc;
}
/** Hors combat, le groupe à la case 1 d'une scène où il peut poser un objet. */
function enRoute(party: Combatant[], reste: Partial<Parameters<Banc['setState']>[0]> = {}): Banc {
  const banc = ouvrirLeBanc();
  const scene = { ...emptyScene('route', 320, 4), metresPerTile: 1 };
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 1, y: 1 } } as never);
  banc.setState({ party });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'route', projet: null });
  banc.setState({ ...reste } as never);
  return banc;
}
const enJeu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const endormies = (it: ItemInstance): string[] => it.qualities.filter((q) => q.rune?.dort).map((q) => `${q.rune!.dort!.motif} ${q.id}`);
const chez = (c: Combatant): string[] => (c.items ?? []).flatMap(endormies);
const dorment = (banc: Banc, ...ids: string[]): string[][] => ids.map((id) => chez(enJeu(banc, id)));
/** Ce qui dort sur `a` puis sur `b`, portés à `ecart` mètres. */
const deux = (a: QualityInstance[], b: QualityInstance[], ecart = 100): string[][] => dorment(auCombat([corps('a', 0, [objet('a', a)]), corps('b', ecart, [objet('b', b)])]), 'a', 'b');

describe('Orgueil (DPG 33 l.35-37)', () => {
  const ORGUEIL = `orgueil ${FRAPPE}`;
  it.each([
    ['à 100 m', runes(FRAPPE), runes(FRAPPE), 100, [[], [ORGUEIL]]],
    ['à 101 m', runes(FRAPPE), runes(FRAPPE), 101, [[], []]],
    ['dans un autre ordre', runes(FRAPPE, BATAILLE), runes(BATAILLE, FRAPPE), 10, [[], [`orgueil ${BATAILLE}`, ORGUEIL]]],
    ['une rune de plus', runes(FRAPPE), runes(FRAPPE, BATAILLE), 10, [[], []]],
    ['une fois de plus', runes(FRAPPE), runes(FRAPPE, FRAPPE), 10, [[], []]],
    ['une autre cible choisie', runes({ id: FRAPPE, arg: 'x' }), runes({ id: FRAPPE, arg: 'y' }), 10, [[], []]],
    ['une Qualité ordinaire à côté', runes(FRAPPE, 'solide'), runes(FRAPPE), 10, [[], [ORGUEIL]]],
    ['aux seules Runes de Pierre', runes(PIERRE), runes(PIERRE), 10, [[], []]],
    ['une Rune de Pierre parmi d’autres', runes(PIERRE, FRAPPE), runes(PIERRE, FRAPPE), 10, [[], [`orgueil ${PIERRE}`, ORGUEIL]]],
    ['le plus récent d’abord', datee(9, FRAPPE), datee(4, FRAPPE), 10, [[ORGUEIL], []]],
    ['un objet trouvé avant un objet daté', datee(4, FRAPPE), runes(FRAPPE), 10, [[ORGUEIL], []]],
    ['à la dernière rune gravée', [...datee(1, FRAPPE), ...datee(9, BATAILLE)], datee(5, FRAPPE, BATAILLE), 10, [[ORGUEIL, `orgueil ${BATAILLE}`], []]],
  ] as const)('%s', (_cas, a, b, ecart, attendu) => {
    expect(deux([...a], [...b], ecart)).toEqual(attendu);
  });
  it('un objet inerte n’en éteint aucun autre', () => {
    const banc = auCombat([0, 80, 160].map((x, i) => corps(`h${i}`, x, [objet(`o${i}`, runes(FRAPPE))])));
    expect(dorment(banc, 'h0', 'h1', 'h2')).toEqual([[], [ORGUEIL], []]);
  });
  it('sous le livre de base de la 5e', () => {
    const banc = auCombat([corps('a', 0, [objet('a', runes(FRAPPE))]), corps('b', 9, [objet('b', runes(FRAPPE))])], [], ouvrirLeBanc({ catalogue: catalogueDuJeu5e() }));
    expect(dorment(banc, 'a', 'b')).toEqual([[], [ORGUEIL]]);
  });
});

describe('Jalousie (DPG 33 l.39-43)', () => {
  it.each([
    ['la seule rune maîtresse dort', runes(GROMRIL, FRAPPE), runes(GROMRIL, BATAILLE), 100, [[], [`jalousie ${GROMRIL}`]]],
    ['à 101 m', runes(GROMRIL, FRAPPE), runes(GROMRIL, BATAILLE), 101, [[], []]],
    ['deux runes maîtresses distinctes', runes(GROMRIL), runes(ACIER), 10, [[], []]],
    ['une rune ordinaire commune', runes(FRAPPE, GROMRIL), runes(FRAPPE, ACIER), 10, [[], []]],
    ['quelle que soit sa cible', runes({ id: GROMRIL, arg: 'x' }), runes({ id: GROMRIL, arg: 'y' }), 10, [[], [`jalousie ${GROMRIL}`]]],
    ['à la date de la rune maîtresse', [...datee(1, GROMRIL), ...datee(9, FRAPPE)], [...datee(5, GROMRIL), ...datee(2, BATAILLE)], 10, [[], [`jalousie ${GROMRIL}`]]],
  ] as const)('%s', (_cas, a, b, ecart, attendu) => {
    expect(deux([...a], [...b], ecart)).toEqual(attendu);
  });
  it('un objet que l’Orgueil rend inerte n’éteint aucune rune maîtresse', () => {
    const banc = auCombat([corps('a', 0, [objet('a', datee(5, GROMRIL, FRAPPE))]), corps('b', 80, [objet('b', [...datee(1, GROMRIL), ...datee(9, FRAPPE)])]), corps('c', 160, [objet('c', datee(7, GROMRIL, BATAILLE))])]);
    expect(dorment(banc, 'a', 'b', 'c')).toEqual([[], [`orgueil ${GROMRIL}`, `orgueil ${FRAPPE}`], []]);
  });
});

describe('les gestes et les porteurs jugés', () => {
  const phrases = (banc: Banc) => banc.getState().battle!.log.filter((l) => l.entree.sorte === 'sommeilDeRune').map((l) => redigerLEntree(l.entree));
  it('un pas endort l’objet, le pas inverse l’éveille ; l’arme, la fiche et le journal le disent', () => {
    const banc = auCombat([corps('h', 102, [objet('h', runes(FRAPPE))]), corps('e', 0, [objet('e', runes(FRAPPE))])]);
    const aller = (x: number) => {
      donnerUnTourNeuf(banc, 'h', { movedPreAction: false });
      for (let i = 0; i < 2; i++) banc.getState().cliquerLaCase({ x, y: 0 });
      banc.reprendreTout();
      return { x: enJeu(banc, 'h').pos!.x, dort: chez(enJeu(banc, 'h')).length, agit: resolveQualities(enJeu(banc, 'h').weapons.find((w) => w.uid === 'h')!, banc.getState().catalogue).some((q) => q.id === FRAPPE) };
    };
    expect(phrases(banc)).toEqual([]);
    expect(aller(100)).toEqual({ x: 100, dort: 1, agit: false });
    expect(ficheDuPorteur(banc.getState(), 'h')!.possessions[0].dort!.cause).toMatch(/Orgueil/);
    expect(aller(102)).toEqual({ x: 102, dort: 0, agit: true });
    expect(phrases(banc)).toEqual([expect.stringMatching(/Orgueil/), expect.any(String)]);
  });
  it('un ennemi porteur, un objet planté et un engin en poste éteignent comme un héros', () => {
    const ennemi = auCombat([corps('h', 50, [objet('h', runes(FRAPPE))]), corps('e', 0, [objet('e', runes(FRAPPE))])]);
    expect(dorment(ennemi, 'h', 'e')).toEqual([[`orgueil ${FRAPPE}`], []]);
    const banniere = (x: number) => auCombat([corps('h', 0, [objet('h', runes(BATAILLE), 'etendard')])], [{ x, objet: objet('b', runes(BATAILLE), 'etendard') }]);
    expect([100, 101].map((x) => dorment(banniere(x), 'h')[0].length)).toEqual([1, 0]);
    const piece = (x: number) => {
      const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'piece', catalogueDuProcessus()), crewIds: ['h'] };
      poste.item = { ...poste.item, qualities: [...poste.item.qualities, ...datee(9, PRECISION)] };
      const affut = combattantDeTest({ id: 'affut', camp: 'neutre', pos: { x, y: 0 }, inert: true, wounds: blessuresDeBase(0), postes: [poste] });
      const banc = auCombat([corps('h', x + 1, [], { mannedPoste: poste }), affut, corps('e', 0, [objet('e', runes(PRECISION))])]);
      return [endormies(enJeu(banc, 'affut').postes![0].item), resolveQualities(enJeu(banc, 'h').weapons.find((w) => w.uid === 'piece')!, catalogueDuProcessus()).some((q) => q.id === PRECISION)];
    };
    expect([piece(100), piece(103)]).toEqual([[[`orgueil ${PRECISION}`], false], [[], true]]);
  });
  it('le groupe est ensemble hors combat ; l’objet transmis change de porteur, posé puis laissé loin il n’éteint plus', () => {
    const banc = enRoute([corps('h', 0, [objet('a', runes(FRAPPE))]), corps('i', 0, [objet('b', runes(FRAPPE))]), corps('j', 0)]);
    const cause = () => banc.getState().party.flatMap((c) => c.items!).find((it) => it.uid === 'b')!.qualities[0].rune?.dort;
    expect(cause()).toMatchObject({ motif: 'orgueil', porteur: 'h' });
    expect(ficheDuPorteur(banc.getState(), 'i')!.possessions.find((p) => p.uid === 'b')!.dort!.cause).toMatch(/Orgueil.*\bh\b/);
    banc.getState().transmettreLObjet('a' as never, 'j' as never);
    expect(cause()).toMatchObject({ motif: 'orgueil', porteur: 'j' });
    banc.getState().poserLObjet('a' as never);
    expect(cause()).toMatchObject({ motif: 'orgueil' });
    expect(cause()).not.toHaveProperty('porteur');
    banc.setState({ partyPos: { x: 200, y: 1 } });
    expect(cause()).toBeUndefined();
  });
  it('une possession qui suit le groupe compte, au lieu où il n’est pas elle ne compte plus', () => {
    const chariot = (location: Possession['location']) => ({ uid: 'char', ownerId: 'h', nature: 'vehicule', vehicleId: 'diligence', location, items: [objet('a', runes(FRAPPE), 'epee', { equipped: false })] }) as Possession;
    const banc = enRoute([corps('h', 0, [objet('b', runes(FRAPPE))])], { possessions: [chariot({ kind: 'avec-son-proprietaire' })] } as never);
    expect(chez(banc.getState().party[0])).toEqual([`orgueil ${FRAPPE}`]);
    banc.setState({ possessions: [chariot({ kind: 'au-lieu', ref: { lieu: 'ailleurs' } } as never)] });
    expect(chez(banc.getState().party[0])).toEqual([]);
  });
  it('l’ouverture du combat, l’entrée et la sortie d’un combattant rejugent', () => {
    const [h, i] = [corps('h', 0, [objet('a', runes(FRAPPE))]), corps('i', 200, [objet('b', runes(FRAPPE))])];
    const banc = enRoute([h, i]);
    expect(chez(banc.getState().party[1])).toHaveLength(1);
    auCombat([...banc.getState().party], [], banc);
    expect(dorment(banc, 'h', 'i')).toEqual([[], []]);
    const avec = (combatants: Combatant[]) => banc.setState({ battle: { ...banc.getState().battle!, combatants } });
    avec([...banc.getState().battle!.combatants, corps('e', 150, [objet('0', runes(FRAPPE))])]);
    expect(dorment(banc, 'h', 'i')).toEqual([[], [`orgueil ${FRAPPE}`]]);
    avec(banc.getState().battle!.combatants.filter((c) => c.id !== 'e'));
    expect(dorment(banc, 'h', 'i')).toEqual([[], []]);
    expect(phrases(banc)).toHaveLength(3);
  });
  it('un objet non identifié dort sans que le journal ni la fiche en disent la cause', () => {
    const banc = auCombat([corps('a', 0, [objet('a', runes(FRAPPE))]), corps('b', 9, [objetInconnu(objet('b', runes(FRAPPE)))])]);
    expect([dorment(banc, 'b')[0].length, phrases(banc)]).toEqual([1, []]);
    expect(ficheDuPorteur(banc.getState(), 'b')!.possessions[0].dort?.cause ?? null).toBeNull();
  });
});
