import { describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { rechargeDuTour } from './monde/shipPostes';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { hydratePoste } from '../engine/items/postes';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { resolveVolley } from '../engine/volley';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { PASSE } from './laissezPasser.testkit';
import { equipageAbstrait } from './shipCrew';
import type { Combatant, ShipPoste } from '../engine/types';

const cat = catalogueDuProcessus();
const VALEURS = { 'capacite-de-combat': 30, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const marin = (id: string): Combatant => combattantDeTest({ id, label: id, camp: 'neutre', characteristics: VALEURS, wounds: blessuresDeBase(90), advantage: elanFixe(0),
  skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }], talents: [], weapons: [], conditions: [], movement: 4, pos: { x: 5, y: 5 } });
const coque = (id: string, camp: 'groupe' | 'ennemis', x: number, suite: Partial<Combatant>): Combatant =>
  combattantDeTest({ id, label: id, camp, bodyShape: 'vehicule', creatureId: 'knarr', pos: { x, y: 5 }, wounds: blessuresDeBase(90), conditions: [], weapons: [], skills: [], talents: [], crewIds: [], ...suite });
const scene = (metresPerTile: number) => ({ id: 's', name: 's', dimensions: { w: 40, h: 20 }, ambiance: 'jour', metresPerTile, layers: [{ z: 0, tiles: new Array(800).fill('eau') }], entities: [], dialogues: [], triggers: [], encounters: [] });

/** Un navire à une pièce que nul n'est nommé pour servir, son coffre garni de deux boulets, face à une coque à `distance` cases. */
function monter(distance: number, { metresPerTile = 10, piece = {}, jeu }: { metresPerTile?: number; piece?: Partial<ShipPoste['item']>; jeu?: Parameters<typeof ouvrirLeBanc>[0] } = {}): Banc {
  const banc = ouvrirLeBanc(jeu);
  seedBattleRng(7);
  const poste = hydratePoste({ side: 'tribord', engin: { id: 'canon-moyen' }, munitions: { 'boulet-et-poudre': 2 }, selectedAmmo: { id: 'boulet-et-poudre' } } as never, 'canon', cat);
  Object.assign(poste.item, piece);
  const navire = coque('navire', 'groupe', 5, { crewIds: ['m1', 'm2'], postes: [poste] });
  const heros: Combatant = { ...marin('heros'), camp: 'groupe', pos: { x: 0, y: 0 } };
  banc.setState({ battle: { combatants: [navire, marin('m1'), marin('m2'), coque('cible', 'ennemis', 5 + distance, { crewIds: ['e1'] }), { ...marin('e1'), camp: 'ennemis' }, heros], order: ['navire'], turn: 0, round: 1, acted: false, log: [] } as never,
    party: [heros], facing: { navire: 'N' }, refus: null, scene: scene(metresPerTile) as never });
  return banc;
}
const vif = (banc: Banc, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** L'équipage n'a personne du groupe : la bordée part sur place. */
const tirer = (banc: Banc) => {
  banc.getState().ouvrirLaBordee('navire', 'cible');
  draineCascade(banc.getState);
};

describe('pièce que sert l’équipage abstrait (MDG 72 l.34)', () => {
  it('sa bordée dépense un coup de son coffre et la décharge (MDG 57 l.45-59)', () => {
    const banc = monter(4);
    tirer(banc);
    const [poste] = vif(banc, 'navire').postes!;
    expect([poste.ammo![0].qty, poste.loaded]).toEqual([1, false]);
  });

  it('se recharge au Tour du navire, une fois par marin libre et par Round', () => {
    const banc = monter(4);
    tirer(banc);
    banc.setState((s) => ({ battle: { ...s.battle!, crewActed: {} } }));
    const offre = () => rechargeDuTour(objetDuNarratif(null, cat), vif(banc, 'navire'), banc.getState().battle!, banc.getState().scene, undefined, cat);
    expect(offre()).toMatchObject({ porteur: { id: 'm1' }, arme: { uid: 'canon' } });
    seedBattleRng(1); banc.getState().rechargerLArme('canon');
    draineCascade(banc.getState);
    const { battle } = banc.getState();
    expect(battle!.crewActed?.navire).toContain('m1');
    expect(battle!.acted, 'l’Action du navire reste (MDG 72 l.32)').toBe(false);
    expect(vif(banc, 'navire').postes![0].reloadProgress).toBeGreaterThan(0);
    expect(offre()?.porteur.id).toBe('m2');
  });

  it('à l’échelle d’une rencontre à terre, nul ne la recharge à sa place', () => {
    const banc = monter(4, { metresPerTile: 2 });
    vif(banc, 'navire').postes![0].loaded = false;
    expect(rechargeDuTour(objetDuNarratif(null, cat), vif(banc, 'navire'), banc.getState().battle!, banc.getState().scene, undefined, cat)).toBeUndefined();
  });
});

describe('explosion de Salve d’une pièce que sert l’équipage abstrait (DPG 24 l.19)', () => {
  it('blesse une fois par tir qui reste dans CETTE pièce', () => {
    const perdues = (chambered: number): number => {
      const banc = monter(4, { jeu: { catalogue: catalogueDuJeu5e() }, piece: { qualities: [{ id: 'salve', value: 3 }, { id: 'explosion-de-salve' }] } });
      const { catalogue, battle } = banc.getState();
      const nef = vif(banc, 'navire');
      Object.assign(nef.postes![0], { chambered });
      const [{ weapon, tireur }] = resolveVolley(nef, nef.postes!, -2, false, battle!.combatants.filter((c) => nef.crewIds!.includes(c.id)), equipageAbstrait(banc.getState, nef), catalogue);
      const avant = vif(banc, tireur.id).wounds.current;
      jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'cible', actedAvant: false, tirs: [{ tireurId: tireur.id, weapon, issue: { success: verdictFixe(false), sl: drFixe(-2) }, de: 100, depense: {} }] });
      draineCascade(banc.getState);
      return avant - vif(banc, tireur.id).wounds.current;
    };
    const [une, trois] = [perdues(1), perdues(3)];
    expect(une).toBeGreaterThan(0);
    expect(trois).toBe(3 * une);
  });
});

describe('portée minimale d’une pièce de bord (ADE II 29 l.142-144)', () => {
  const minimale = { piece: { minRangeBand: 'courte' as const, range: 200 } };
  it('trop près, la bordée est refusée et le dit', () => {
    const banc = monter(1, minimale);
    tirer(banc);
    expect([banc.getState().refus?.raison, vif(banc, 'navire').postes![0].loaded]).toMatchObject([{ motif: 'tirTropProche' }, undefined]);
  });
  it('à Courte, elle part', () => {
    const banc = monter(6, minimale);
    tirer(banc);
    expect([banc.getState().refus, vif(banc, 'navire').postes![0].loaded]).toEqual([null, false]);
  });
});
