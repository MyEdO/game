/**
 * LES COMPLICATIONS DE POURSUITE (MyEdO/game#451) : le meneur de chaque manche gêne un adversaire, et le lieu change ce que
 * chaque manche teste. LDB 15 l.113-119
 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, deAuDR } from './cascade.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import type { CascadeStep } from './pendings/cascade';
import { adversaireDeCourse } from './pursuit.testkit';
import { ouvrirLaPoursuite, pursuitOf } from './pursuitFlow';

const heros = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', movement: 4, characteristics: { ...combattantDeTest({ id: 'x' }).characteristics, agilite: 45 }, ...over });

function ouvrir(regles: Parameters<typeof catalogueDuBanc>[0], party: Combatant[], { milieu, adversaires = [adversaireDeCourse('x', 'x'), adversaireDeCourse('y', 'y')] }: { milieu?: string; adversaires?: Combatant[] } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(regles), cadence: 'manuel', desFixes: true });
  const carte = { id: 'w', label: 'W', routes: [], regions: [{ id: 'r', label: 'R', milieux: [milieu] }], places: [{ id: 'l', label: 'L', region: { id: 'r' }, services: [] }] };
  banc.setState({ party, ...(milieu ? { worldMap: carte, compagnies: banc.getState().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, position: { lieu: 'l' } } : c)) } : {}) } as never);
  ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: party.map(({ id }) => ({ id })), poursuivants: adversaires.map(({ id }) => ({ id })), fiches: adversaires, distance: 5, escapeAt: 99 });
  return banc;
}
const etape = (banc: Banc): CascadeStep => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
const course = (banc: Banc) => pursuitOf(banc.getState())!;

/** Joue la manche ouverte : le groupe au DR `dr`, chaque adversaire au DR `adverse` ; la Distance revient à 50. */
function manche(banc: Banc, dr: number, adverse: number, choix?: string): void {
  const e = etape(banc);
  const p = banc.getState().pendingCascade!;
  const participants = e.participants!.map((r) => (r.interactive ? r : { ...r, result: { ...r.result!, sl: adverse, success: adverse >= 0 } }));
  const { chargeUtile, ...seq } = banc.getState().sequence as never as { chargeUtile: object };
  banc.setState({ pendingCascade: { ...p, participants: p.participants.map((x) => (x.id === e.id ? { ...x, participants } : x)) }, sequence: { ...seq, chargeUtile: { ...chargeUtile, distance: 50 } } } as never);
  avanceEtapeCascade(banc.getState, (x, rangee) => deAuDR(rangee ?? x, dr));
  if (choix !== undefined) avanceEtapeCascade(banc.getState, undefined, () => choix);
}
const geneDe = (banc: Banc, id: string): number => (etape(banc).participants!.find((r) => r.id === id)!.modsDR ?? []).reduce((n, m) => n + m.dr, 0);

describe('« Esquive-moi ça ! » (LDB 15 l.117)', () => {
  it('le meneur choisit un adversaire, qui perd un DR à la manche suivante, puis plus', () => {
    const banc = ouvrir({ 'poursuite-esquive-moi-ca': true }, [heros('a')]);
    manche(banc, 3, 0);
    expect([course(banc).phase, etape(banc).options?.map((o) => o.key)]).toEqual(['obstacle', ['gener:x', 'gener:y', 'personne']]);
    avanceEtapeCascade(banc.getState, undefined, () => 'gener:y');
    expect([geneDe(banc, 'x'), geneDe(banc, 'y'), geneDe(banc, 'a')]).toEqual([0, -1, 0]);
    manche(banc, 3, 0, 'personne');
    expect([geneDe(banc, 'x'), geneDe(banc, 'y')]).toEqual([0, 0]);
  });

  it('mené par un adversaire, le plus mal classé des poursuivis est gêné', () => {
    const banc = ouvrir({ 'poursuite-esquive-moi-ca': true }, [heros('a', { movement: 5 }), heros('b')]);
    manche(banc, 0, 4);
    expect([course(banc).phase, geneDe(banc, 'a'), geneDe(banc, 'b')]).toEqual(['course', 0, -1]);
    expect(banc.getState().journal.some((e) => e.sorte === 'geste' && e.geste.verbe === 'gener' && e.geste.cible.id === 'b')).toBe(true);
  });

  it('sans la règle, aucun Obstacle', () => {
    const banc = ouvrir({}, [heros('a')]);
    manche(banc, 3, 0);
    expect([course(banc).phase, etape(banc).kind]).toEqual(['course', 'mouvementDePoursuite']);
  });
});

describe('« Prendre en compte l’environnement » (LDB 15 l.119)', () => {
  it('la première manche se court, les suivantes tirent leur épreuve parmi celles du lieu', () => {
    const banc = ouvrir({ 'poursuite-epreuves-du-terrain': true }, [heros('a', { movement: 5 })], { milieu: 'ville' });
    expect(course(banc).epreuve).toBeUndefined();
    const vues = new Map<string | undefined, string | undefined>();
    for (let i = 0; i < 40; i++) {
      const jouee = course(banc).epreuve;
      manche(banc, 0, 0);
      expect(etape(banc)).toMatchObject({ kind: 'terrainDePoursuite', de: { spec: { n: 1, sides: 4 } } });
      avanceEtapeCascade(banc.getState);
      expect([jouee, course(banc).distance], 'le bonus de Mouvement ne vaut qu’à la course').toEqual([jouee, jouee === undefined || jouee === 'course' ? 51 : 50]);
      vues.set(course(banc).epreuve, etape(banc).participants!.find((r) => r.id === 'a')!.teste?.skill?.id);
    }
    expect([...vues.keys()].sort()).toEqual(['course', 'gardes', 'grille', 'pont']);
    expect(['commandement', 'intimidation']).toContain(vues.get('gardes'));
    expect(vues.get('pont')).toBe('athletisme');
  });

  it('hors de tout lieu qui les porte, chaque manche se court', () => {
    const banc = ouvrir({ 'poursuite-epreuves-du-terrain': true }, [heros('a')], { milieu: 'mer' });
    manche(banc, 0, 0);
    expect(course(banc).epreuve).toBe('course');
  });
});
