/**
 * Les SPÉCIAUX d'un jeu de taverne au FLUX (NADJ 16 l.82) : figés à l'ouverture par siège, ils règlent
 * la Difficulté des Tests du SEUL joueur qui a le Talent — jamais celle de son vis-à-vis.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { bibliothequeDe, collectionDuCatalogue, composer } from '../data/schemas/catalogue/catalogue';
import { libelleDeDifficulte, type Combatant } from '../engine/types';
import type { CascadeStep } from './pendings';
import type { TavernPayload } from './tavernFlow';
import { avanceEtapeCascade } from './cascade.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();

/** Un pré-tiré, avec ou sans Tireur d'élite. */
function heros(rang: number, tireur: boolean): Combatant {
  const h = tousLesHerosDeScenario(idsDeTest)[rang] as Combatant;
  const autres = (h.talents ?? []).filter((t) => t.talentId !== 'tireur-d-elite');
  return { ...h, talents: tireur ? [...autres, { talentId: 'tireur-d-elite', times: 1 }] : autres };
}

const courant = (): CascadeStep | undefined => {
  const pc = get().pendingCascade;
  return pc?.participants[pc.cursor];
};

/** Tranche le choix de ligne visée ouvert, et le commit. */
function vise(cle: string): void {
  expect(courant()?.kind, 'la ligne visée est à choisir').toBe('taverneLancerVisee');
  avanceEtapeCascade(get, undefined, () => cle);
}

/** Le lancer ouvert. */
function lancer(): CascadeStep {
  const band = get().pendingCascade!.participants.find((s) => s.kind === 'taverneLancer');
  expect(band, 'un lancer est ouvert').toBeDefined();
  return band!;
}

/** Pose un lancer raté (dé naturel 99) sur le lancer ouvert, puis le commit. */
function rate(): void {
  expect(courant()?.kind, 'le lancer est ouvert').toBe('taverneLancer');
  avanceEtapeCascade(get, () => 99);
}

/** Le libellé de l'option « Cornes » (rang 2) du choix de ligne ouvert. */
const optionCornes = (): string | undefined => courant()?.options?.find((o) => o.key === '2')?.label;

beforeEach(() => {
  seedBattleRng(5);
  banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
});

describe('L’Arène — Tireur d’élite, « un cran plus facile » (NADJ 16 l.82)', () => {
  it('les Cornes passent à Facile pour le tireur, et restent Accessibles pour son vis-à-vis', () => {
    const a = heros(0, true);
    const b = heros(1, false);
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'arene', opponent: { kind: 'heros', id: b.id } });
    expect((get().sequence!.chargeUtile as TavernPayload).specials, 'figés à l’ouverture, au seul siège qui a le Talent')
      .toEqual({ [a.id]: [expect.objectContaining({ effet: 'cran', hasTalent: 'tireur-d-elite', steps: 1 })] });

    expect(optionCornes(), 'le choix le DIT').toContain(libelleDeDifficulte('facile', '4e'));
    vise('2');
    expect(lancer().participants![0].difficulty).toBe('facile');
    rate();
    for (let i = 1; i < 5; i++) { vise('0'); rate(); }

    expect(courant()?.actorId, 'le passage du vis-à-vis').toBe(b.id);
    expect(optionCornes()).toContain(libelleDeDifficulte('accessible', '4e'));
    vise('2');
    expect(lancer().participants![0].difficulty).toBe('accessible');
  });
});

describe('Manche opposée contre la salle — la Difficulté du challenger ne s’impose pas à l’habitué', () => {
  it('un Spécial posé aux Dominos (Codex) : le tireur joue Facile, l’habitué reste Accessible', () => {
    const cat = get().catalogue;
    const jeux = collectionDuCatalogue('tavernGames', cat).map((g) => (g.id === 'dominos'
      ? { ...g, specials: [{ effet: 'cran' as const, hasTalent: 'tireur-d-elite', steps: 1, source: { book: 'nuits-agitees-et-dures-journees', page: 94 } }] }
      : g));
    banc.recomposer(composer({ ...bibliothequeDe(cat), 'tavernGames.json': jeux }, cat.composition));
    const a = heros(0, true);
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { kind: 'profil', id: 'humain' } });
    const etape = get().pendingCascade!.participants[0];
    expect(etape.difficulty, 'le challenger, un cran plus facile').toBe('facile');
    const aT = etape.meta!.opposed!.aT!;
    expect(aT.target - aT.base!, 'l’habitué : Accessible (+20), sans le Talent').toBe(20);
    expect(etape.meta!.opposed!.difficulty).toBe('accessible');
  });
});
