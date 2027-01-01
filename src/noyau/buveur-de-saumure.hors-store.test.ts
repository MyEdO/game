/**
 * Buveur de saumure : la gerbe qui rouille le métal et aveugle sans blesser, et la pinte d'eau de mer de chaque jour. MDG 34 l.13 ; #8058
 */
import { poserLInventaire } from '../engine/items/pose';
import { availableAttacks } from './effetsDeManoeuvre';
import { stacks } from '../engine/pionsDEtat';
import { beforeEach, describe, expect, it } from 'vitest';
import { armourPhysiqueAt } from '../engine/armourBypass';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { projeterLesEtats } from '../engine/conditions';
import { attachMutation } from '../engine/corruption';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, catalogueDuBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { spawnEnemy } from './monde/spawn';
import { carteEcrite } from './worldMap';
import { avecLaPosition } from './compagnies';
import { mutationById } from '../data/schemas/catalogue/mutations';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const g = () => banc.getState();
const MUTATION = 'buveur-de-saumure', GERBE = 'vomi-de-saumure';
const muter = (c: Combatant): Combatant => { attachMutation(c, garanti(mutationById(MUTATION, g().catalogue), MUTATION, 'mutation'), [], g().catalogue); return c; };
const objet = (id: string, sur: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...sur });
const ROUILLE = { op: 'damageArmour', bypass: 'metal', localisation: 'toutes', moitie: true } as const;
const ctx = () => ({ auteurId: null, idNeuf: idsDeTest, label: 'Rouille', catalogue: g().catalogue });

describe('la gerbe', () => {
  /** L'ennemi mutant face au héros en mailles sur cuir, qui jette `d100` à son Test de Résistance. */
  function cracher(d100: number): { avant: number; H: Combatant } {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
    poserLInventaire(H, [objet('chemise-de-mailles', { equipped: true }), objet('veste-de-cuir', { equipped: true })]);
    recomputeLoadout(H, g().catalogue);
    muter(E);
    poserLElan(E, 3);
    E.characteristics['capacite-de-tir'] = 85;
    E.characteristics.endurance = 40;
    H.characteristics.endurance = 40;
    H.skills = [];
    const b = g().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: false } });
    const avant = H.wounds.current;
    imposerLesD100(1, d100);
    aiCreatureFreeAttacks(banc.getState, reluDans(g, E));
    draineCascade(banc.getState);
    return { avant, H: reluDans(g, H) };
  }

  it('ne blesse pas, rouille le métal seul et sonne ; le Test de Résistance raté aveugle', () => {
    const { avant, H } = cracher(95);
    expect(H.wounds.current).toBe(avant);
    expect([stacks(H, 'sonne'), stacks(H, 'aveugle')]).toEqual([1, 1]);
    expect(H.items!.map((i) => i.usure)).toEqual([{ corps: 1 }, undefined]);
  });

  it('le Test réussi n’épargne que les yeux', () => {
    const { H } = cracher(2);
    expect([stacks(H, 'aveugle'), H.items![0].usure]).toEqual([0, { corps: 1 }]);
  });

  it('un héros mutant l’a parmi ses attaques, contre 3 Avantages', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    muter(H);
    poserLElan(H, 3);
    banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.indexOf(H.id), acted: false } });
    expect(availableAttacks(g().scene, reluDans(g, H), g().battle!, g().catalogue).find((o) => o.id === GERBE)?.cost).toMatchObject({ action: false, advantage: 3 });
  });

  it('Olg Blóðsalt la tient de sa mutation', () => {
    const olg = spawnEnemy({ ref: 'olg-blodsalt' }, 'olg', { x: 0, y: 0 }, sourceDeLaGraine);
    expect(olg.traits?.map((t) => t.id)).toContain(GERBE);
  });
});

describe('l’op qui rouille', () => {
  it('garde la moitié arrondie au supérieur, touche après touche, jusqu’au dernier PA', () => {
    const c = combattantDeTest({ id: 'c', items: [objet('chemise-de-mailles', { equipped: true, pa: 5 })] });
    recomputeLoadout(c, g().catalogue);
    const corps = [5, 0, 0, 0].map((n) => { if (!n) applyOps(c, [ROUILLE], ctx()); return armourPhysiqueAt(c, 'corps', g().catalogue); });
    expect(corps).toEqual([5, 3, 2, 1]);
    expect(opSansObjet(c, ROUILLE, ctx())).toEqual({ op: 'damageArmour' });
  });

  it('entame l’armure de métal d’un Trait, pas sa peau', () => {
    const c = combattantDeTest({ id: 'c', traits: [{ id: 'armure', value: 4, matiere: 'metal' }] as never });
    const peau = combattantDeTest({ id: 'p', traits: [{ id: 'armure', value: 4 }] as never });
    for (const x of [c, peau]) applyOps(x, [ROUILLE], ctx());
    expect([c, peau].map((x) => armourPhysiqueAt(x, 'corps', g().catalogue))).toEqual([2, 4]);
  });
});

describe('la pinte d’eau de mer', () => {
  /** Le mutant à `ou`, une outre en main si `outre`. */
  function aTerre(ou: 'cote' | 'plaine', outre: boolean): void {
    const lieu = (id: string, x: number) => ({ id, label: id, pos: { x, y: 0 }, scene: { id }, region: { id } });
    const provenanceDesMilieux = { maison: 'fixture' };
    const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [
      { id: 'cote', label: 'Côte', milieux: ['regions-cotieres'], provenanceDesMilieux }, { id: 'plaine', label: 'Plaine', milieux: ['prairie'], provenanceDesMilieux },
    ], places: [lieu('cote', 0), lieu('plaine', 10)], routes: [] } as never);
    const h = muter(combattantDeTest({ id: 'h', camp: 'groupe', items: outre ? [objet('outre-a-eau')] : [] }));
    banc.setState({ party: [h], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [], pendingCascade: null, worldMap });
    aller(ou);
  }
  const aller = (ou: string): void => banc.setState({ ...avecLaPosition(g(), { lieu: lieuDeTest(ou) }) });
  const extenue = (): number => stacks(g().party[0], 'extenue');
  /** Les États Exténué gagnés chacun des `n` jours suivants. */
  const jours = (n: number): number[] => Array.from({ length: n }, () => { const avant = extenue(); g().avancerLHorloge(MINUTES_PER_DAY); return extenue() - avant; });

  it('sans mer ni réserve, chaque jour exténue', () => {
    aTerre('plaine', true);
    expect(jours(2)).toEqual([1, 1]);
  });

  it('la nuit dormie n’efface pas la pinte manquée : il s’éveille, et la porte tout le jour', () => {
    aTerre('plaine', false);
    const h = g().party[0];
    poserLInventaire(h, Array.from({ length: 40 }, (_, i) => ({ ...objet('ration'), uid: `ration-${i}` })));
    const veilles = [1, 2, 3].map(() => {
      banc.setState({ gameTime: dayIndex(g().gameTime) * MINUTES_PER_DAY + 20 * 60 });
      g().reposerLeGroupe(1);
      draineEtapes(banc.getState);
      const auReveil = extenue();
      g().avancerLHorloge(4 * 60);
      return [auReveil, extenue()];
    });
    expect(veilles).toEqual([[0, 1], [0, 1], [0, 1]]);
  });

  it('sur la côte, il boit', () => {
    aTerre('cote', false);
    expect(jours(2)).toEqual([0, 0]);
    aller('plaine');
    expect(jours(1)).toEqual([1]);
  });

  it('l’outre remplie sur la côte tient huit jours, et la perdre l’en prive', () => {
    aTerre('cote', true);
    jours(1);
    aller('plaine');
    expect(jours(9)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1]);
    aller('cote');
    jours(1);
    aller('plaine');
    poserLInventaire(g().party[0], []);
    expect(jours(1)).toEqual([1]);
  });
});
