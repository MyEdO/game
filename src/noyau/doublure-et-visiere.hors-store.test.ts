/**
 * Doublure requise, renfort et visière des armures d'Archives III (#7468), par les gestes de la fiche et de la barre.
 * ADE3 25 l.30, l.34, l.42, l.46
 */
import { describe, expect, it } from 'vitest';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { gestesDeLObjet } from './gestesDeLObjet';
import { dataLabel } from '../data/schemas/dataLabel';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armuresSousLesRegles, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { ignoredArmourAP } from '../engine/items/armure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { retirerLesUnites } from '../engine/items/inventaire';
import type { ItemInstance } from '../engine/types';
import { penalitesEnVigueur } from '../engine/wearPenalty';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

const ADE3 = catalogueDuBanc({ 'armures-ade3': true });

const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, ADE3), id, 'objet de test'), uid: id, ...plus });
const porte = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => objet(id, { equipped: true, ...plus });

/** Un banc sous la règle d'Archives III : `h`, qui a `items`, et `b`, les mains vides, sur une place où tient un armurier. */
function fiche(...items: ItemInstance[]) {
  const scene = emptyScene('place', 4, 4);
  scene.entities.push({ id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
  const banc = ouvrirLeBanc({ catalogue: ADE3 });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', items });
  recomputeLoadout(h, ADE3);
  banc.setState({ party: [h, combattantDeTest({ id: 'b', camp: 'groupe', items: [] })], scene, partyPos: { x: 1, y: 1 } });
  const { getState: s } = banc;
  const lu = () => s().party[0];
  const portees = () => lu().items!.filter((i) => i.equipped).map((i) => i.uid);
  return { banc, s, lu, portees, gestes: (uid: string) => gestesDeLObjet(s(), 'h', uid)!, refus: () => s().refus?.raison };
}

const manquante = (it: ItemInstance) => ({ motif: 'doublureManquante', objet: dataLabel(it.label) });

describe('une pièce à doublure requise ne se porte que sur sa doublure (ADE3 25 l.46)', () => {
  it('refusée sans doublure, et sur une doublure qui ne couvre pas ses Localisations', () => {
    const brassards = objet('brassards');
    const f = fiche(brassards, porte('camail'));
    expect(f.gestes('brassards').porter!.refus).toEqual(manquante(brassards));
    f.s().equiperLObjet('brassards', true);
    expect([f.portees(), f.refus()]).toEqual([['camail'], manquante(brassards)]);
  });

  it('refusée sur une doublure qui n’en couvre qu’une partie', () => {
    const f = fiche(objet('brassards'), porte('doublure', { locs: ['brasD', 'corps'] }));
    expect(f.gestes('brassards').porter!.refus).toEqual(manquante(objet('brassards')));
  });

  it('refusée sur du cuir, qui n’est pas une doublure', () => {
    const f = fiche(objet('brassards'), porte('veste-de-cuir'));
    expect(f.gestes('brassards').porter!.refus).toEqual(manquante(objet('brassards')));
  });

  it('admise sur sa doublure ; un plastron s’en passe', () => {
    const f = fiche(objet('brassards'), porte('doublure'));
    f.s().equiperLObjet('brassards', true);
    expect(f.portees()).toEqual(['brassards', 'doublure']);
    expect(fiche(objet('plastron')).gestes('plastron').porter!.refus).toBeNull();
  });
});

describe('la doublure qui sort du port emporte les pièces qui l’exigent (ADE3 25 l.46)', () => {
  const armure = () => fiche(porte('brassards'), porte('jambieres-d-acier'), porte('plastron'), porte('doublure'), objet('doublure-renforcee'), objet('sac-a-dos'));

  it('la fiche dit ce qui s’ôte avec elle', () => {
    const f = armure();
    expect(f.gestes('doublure').emporte.map((i) => i.uid)).toEqual(['brassards', 'jambieres-d-acier']);
    expect([f.gestes('plastron').emporte, f.gestes('doublure-renforcee').emporte]).toEqual([[], []]);
  });

  it.each<[string, (f: ReturnType<typeof fiche>) => void]>([
    ['ôtée', (f) => f.s().equiperLObjet('doublure', false)],
    ['rangée', (f) => f.s().rangerLObjet('doublure', 'sac-a-dos')],
    ['cédée', (f) => f.s().transmettreLObjet('doublure', 'b')],
    ['posée au sol', (f) => f.s().poserLObjet('doublure')],
    ['vendue', (f) => {
      f.s().ouvrirLeMarchand('armurier');
      f.s().fenetreChoisir('marchand', 'ajouterALaVente', 'doublure');
      f.s().fenetreChoisir('marchand', 'vendre', true);
    }],
  ])('%s', (_sortie, sortir) => {
    const f = armure();
    sortir(f);
    expect(f.portees()).toEqual(['plastron']);
    expect([f.lu().armour.brasD, f.lu().armour.corps]).toEqual([0, 3]);
    expect(f.lu().items!.some((i) => i.uid === 'brassards')).toBe(true);
  });

  it('perdue par une op du moteur', () => {
    const h = combattantDeTest({ id: 'h', camp: 'groupe', items: [porte('brassards'), porte('doublure')] });
    retirerLesUnites(h, { doublure: 1 }, [], undefined, ADE3);
    expect(h.items!.map((i) => [i.uid, i.equipped])).toEqual([['brassards', false]]);
  });

  it('échangée contre une doublure qui couvre les mêmes Localisations, les pièces restent', () => {
    const f = armure();
    f.s().equiperLObjet('doublure-renforcee', true);
    expect(f.portees()).toEqual(['brassards', 'jambieres-d-acier', 'plastron', 'doublure-renforcee']);
  });

  it('échangée contre une doublure plus courte, seule la pièce découverte s’ôte, et le journal la nomme', () => {
    const f = fiche(porte('brassards'), porte('jambieres-d-acier'), porte('doublure'), objet('doublure', { uid: 'courte', locs: ['brasG', 'brasD', 'corps'] }));
    f.s().equiperLObjet('courte', true);
    expect(f.portees()).toEqual(['brassards', 'courte']);
    const [geste] = f.s().journal.slice(-1);
    expect(geste?.sorte === 'geste' && geste.geste.verbe === 'troquer' && geste.geste.contre.map((o) => o.nom)).toEqual([objet('doublure').label, objet('jambieres-d-acier').label]);
  });

  it('une pièce déjà portée sans doublure le reste quand un autre objet change de mains', () => {
    const f = fiche(porte('brassards'), porte('camail'));
    f.s().transmettreLObjet('camail', 'b');
    expect(f.portees()).toEqual(['brassards']);
    const items = [porte('brassards')];
    expect(armuresSousLesRegles(items, ADE3)).toBe(items);
  });
});

describe('une doublure renforcée comble les Points faibles de la plate (ADE3 25 l.30)', () => {
  const ignores = (loc: 'brasD' | 'tete', critical: boolean, ...items: ItemInstance[]) =>
    ignoredArmourAP(combattantDeTest({ items }), loc, { roll: 13, critical, empaleuse: true }, ADE3);

  it('un Critique d’Empaleuse au bras ignore la plate sur doublure simple, pas sur doublure renforcée', () => {
    expect(ignores('brasD', true, porte('brassards'), porte('doublure'))).toBe(3);
    // La doublure renforcée est Partielle : le Critique ignore son propre PA. ADE3 25 l.42
    expect(ignores('brasD', true, porte('brassards'), porte('doublure-renforcee'))).toBe(1);
    expect(ignores('brasD', false, porte('brassards'), porte('doublure-renforcee'))).toBe(0);
  });

  it('ni à une Localisation qu’elle ne couvre pas, ni ôtée, ni inutilisable', () => {
    expect(ignores('tete', true, porte('heaume'), porte('doublure-renforcee'))).toBe(3);
    expect(ignores('brasD', true, porte('brassards'), objet('doublure-renforcee'))).toBe(3);
    expect(ignores('brasD', true, porte('brassards'), porte('doublure-renforcee', { usure: { brasD: 2 } }))).toBe(3);
  });
});

describe('la visière (ADE3 25 l.34)', () => {
  /** PA ignorés à la tête : Localisation 32 (jet 23), puis 23 (jet 32). */
  const ignores = (items: readonly ItemInstance[]) => [23, 32].map((roll) => ignoredArmourAP(combattantDeTest({ items }), 'tete', { roll, critical: false, empaleuse: false }, ADE3));

  it('ouverte, le casque est Partiel ; fermée, il ne l’est plus', () => {
    const f = fiche(porte('bassinet'));
    expect([f.gestes('bassinet').visiere, ignores(f.lu().items!)]).toEqual([{ geste: { verbe: 'basculerLaVisiere', args: ['bassinet'] }, refus: null, ouverte: false }, [0, 0]]);
    f.s().basculerLaVisiere('bassinet');
    expect([f.gestes('bassinet').visiere!.ouverte, ignores(f.lu().items!)]).toEqual([true, [3, 0]]);
    f.s().basculerLaVisiere('bassinet');
    expect([f.gestes('bassinet').visiere!.ouverte, ignores(f.lu().items!)]).toEqual([false, [0, 0]]);
  });

  /** Les pénalités de Perception du port de `items`. */
  const perception = (...items: ItemInstance[]) => penalitesEnVigueur({ items }, ADE3).flatMap((p) => (p.competence.id === 'perception' ? [p.value] : []));

  it('ouverte, −10 en Perception à la place des −20 de la pièce, que son artisanat module', () => {
    const bassinet = porte('bassinet');
    const pratique = porte('bassinet', { qualities: [...bassinet.qualities, { id: 'pratique' }] });
    expect([perception(bassinet), perception({ ...bassinet, visiereOuverte: true })]).toEqual([[-20], [-10]]);
    expect([perception(pratique), perception({ ...pratique, visiereOuverte: true })]).toEqual([[-10], []]);
    expect(perception(porte('heaume', { visiereOuverte: true }))).toEqual(perception(porte('heaume')));
  });

  it('le casque ôté puis remis garde sa visière ouverte, et la passe des règles aussi', () => {
    const f = fiche(porte('bassinet'));
    f.s().basculerLaVisiere('bassinet');
    f.s().equiperLObjet('bassinet', false);
    f.s().equiperLObjet('bassinet', true);
    expect(f.gestes('bassinet').visiere!.ouverte).toBe(true);
    expect(armuresSousLesRegles(f.lu().items!, catalogueDuBanc())[0].visiereOuverte).toBe(true);
  });

  it('un heaume sans visière n’a pas ce geste, et le verbe le refuse', () => {
    const f = fiche(porte('heaume'));
    expect(f.gestes('heaume').visiere).toBeNull();
    f.s().basculerLaVisiere('heaume');
    expect([f.refus(), f.lu().items![0].visiereOuverte]).toEqual([{ motif: 'noVisor' }, undefined]);
  });

  describe('en combat, au prix de l’Action', () => {
    function enCombat(items: ItemInstance[], over: Partial<BattleState> = {}) {
      const f = fiche(...items);
      f.banc.setState({
        battle: {
          combatants: f.s().party, order: ['h', 'b'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
          movementUsed: 0, movedPreAction: false, acted: false, loadoutSwapped: false, over: null, log: [], ...over,
        } as BattleState,
      });
      const battle = () => f.s().battle!;
      const casque = (uid: string) => battle().combatants[0].items!.find((i) => i.uid === uid)!;
      const offre = () => offresDeLActif({ active: battle().combatants[0], battle: battle(), scene: f.s().scene, netMode: 'local', gameTime: 0, state: f.s(), catalogue: ADE3, campaignNarratif: null }).find((o) => o.actionId === 'visiere');
      return { ...f, battle, casque, offre };
    }

    it('offerte au porteur d’un casque à visière, elle consomme l’Action', () => {
      const f = enCombat([porte('bassinet')]);
      expect([f.offre()?.gate.ok, f.offre()?.geste]).toEqual([true, { verbe: 'basculerLaVisiere', args: ['bassinet'] }]);
      f.s().basculerLaVisiere('bassinet');
      expect([f.casque('bassinet').visiereOuverte, f.battle().acted]).toEqual([true, true]);
    });

    it('sans Action, refusée', () => {
      const f = enCombat([porte('bassinet')], { acted: true });
      expect(f.offre()?.gate.ok).toBe(false);
      f.s().basculerLaVisiere('bassinet');
      expect([f.casque('bassinet').visiereOuverte, f.refus()]).toEqual([undefined, { motif: 'actionSpent' }]);
    });

    it('sans casque à visière porté, pas offerte, et refusée', () => {
      const f = enCombat([porte('heaume'), objet('bassinet')]);
      expect(f.offre()).toBeUndefined();
      f.s().basculerLaVisiere('bassinet');
      expect([f.refus(), f.battle().acted]).toEqual([{ motif: 'noVisor' }, false]);
    });
  });
});
