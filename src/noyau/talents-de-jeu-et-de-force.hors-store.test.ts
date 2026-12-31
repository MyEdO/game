/**
 * Les Talents que joue la séance hors combat, sur des Talents de fixture : le double qui fait relancer l'adversaire de
 * jeu (CRB 021 l.97), le DR doublé d'une lecture étendue (l.608), le DR d'un Test opposé de Force à la table (l.644). #7376
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { willAutoResolve } from './combatAuto';
import { jetsEnVue } from './jetsEnVue';
import { jetSeul, jouerLeRound, testEtendu } from './testEtendu.testkit';

/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', tests: [{ skill: { id: 'calme' }, difficulty: 'accessible' }], avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;
type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const source = sourceDuCoeur('5e');
const [TRICHE, LECTURE, FORCE] = ['triche-de-test', 'lecture-de-test', 'force-de-test'];
const [CARTES, BRAS] = ['cartes-de-test', 'bras-de-test'];
const talent = (id: string, combat: Talent['combat']): Talent => ({ id, type: 'talents', label: id, source, max: 2, test: null, combat });
const CAT = catalogueAvec({
  'talents.json': [
    talent(TRICHE, { relanceAdverseSurDouble: [{ id: 'pari' }] }), talent(LECTURE, { doubleLeProgresEtendu: [{ id: 'recherche' }] }),
    talent(FORCE, { parPrise: [{ forceOpposee: 1 }, { forceOpposee: 3 }] }),
  ],
  'tavernGames.json': [
    { id: CARTES, type: 'tavernGames', label: CARTES, skill: { id: 'pari' }, mode: 'oppose', difficulty: 'intermediaire', source },
    { id: BRAS, type: 'tavernGames', label: BRAS, characteristic: 'force', mode: 'oppose', difficulty: 'intermediaire', source },
  ],
} as never, { regles: { 'jeux-de-taverne': true }, coeur: '5e' });

const heros = (id: string, talents: readonly (readonly [string, number])[]) => combattantDeTest({
  id, label: id, camp: 'groupe', progression: '5e', characteristics: { intelligence: 50, force: 50 },
  skills: [{ id: 'pari', characteristic: 'intelligence', advances: 10 }, { id: 'recherche', characteristic: 'intelligence', advances: 10 }],
  talents: talents.map(([talentId, times]) => ({ talentId, times })),
} as never);
let banc: Banc;
const get = () => banc.getState();
const courante = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
const vainqueur = () => get().tavernGames?.result?.resultat.winner;
function attables(a: readonly (readonly [string, number])[], b: readonly (readonly [string, number])[] = []): void {
  banc = ouvrirLeBanc({ catalogue: CAT, graine: 7376, desFixes: false, etat: { party: [heros('a', a), heros('b', b)] } });
}
beforeEach(() => { attables([]); });
afterEach(() => { vi.restoreAllMocks(); resetCadence(); });

describe('relanceAdverseSurDouble', () => {
  const RELANCE = 'taverneRelanceAdverse';
  /** `a` joue contre la salle : son vis-à-vis a jeté 05, lui jette `de`, et 95 attend toute relance. */
  const manche = (talents: readonly (readonly [string, number])[], jeu: string, de: number) => {
    attables(talents);
    imposerLesD100(5, ...Array<number>(20).fill(95));
    get().jouerALaTaverne('a', { gameId: jeu, opponent: { nature: 'profil', id: 'humain' } });
    avanceEtapeCascade(get, () => de);
  };
  it('un double ouvre le choix : relancer renverse la manche, garder la laisse', () => {
    for (const [choix, issue] of [['relancer', 'joueur'], ['garder', 'adversaire']] as const) {
      manche([[TRICHE, 1]], CARTES, 66);
      expect([courante()?.kind, courante()?.actorId]).toEqual([RELANCE, 'a']);
      avanceEtapeCascade(get, undefined, () => choix);
      expect(vainqueur(), choix).toBe(issue);
    }
  });
  /** MUTATION : `cadenceAuto()` à la place de `cadenceAutoCombat()` dans `relancerLesAdverses` (`noyau/tavernFlow.ts`), ou `arret`
   *  ôté de `openSequenceRound` (`noyau/sequenceCore.ts`) — rouge. */
  it('en Rapide, le choix attend le joueur, qui peut garder ; en Auto, le défaut relance (#7854)', () => {
    const ouvrir = (cadence: 'rapide' | 'auto') => {
      attables([[TRICHE, 1]]);
      setCadence(cadence);
      imposerLesD100(66, 5, ...Array<number>(20).fill(95));
      get().jouerALaTaverne('a', { gameId: CARTES, opponent: { nature: 'profil', id: 'humain' } });
      banc.jusquA((s) => !!s.pendingCascade && !willAutoResolve(s));
    };
    ouvrir('rapide');
    expect([courante()?.kind, courante()?.chosen, willAutoResolve(get())]).toEqual([RELANCE, undefined, false]);
    avanceEtapeCascade(get, undefined, () => 'garder');
    expect(vainqueur()).toBe('adversaire');
    ouvrir('auto');
    expect([courante()?.kind, vainqueur()]).toEqual([undefined, 'joueur']);
  });
  it('ni sans double, ni sans le Talent, ni à un jeu d’une autre épreuve', () => {
    const ouverts = ([[[[TRICHE, 1]], CARTES, 65], [[], CARTES, 66], [[[TRICHE, 1]], BRAS, 66]] as const).map(([talents, jeu, de]) => { manche(talents, jeu, de); return courante()?.kind; });
    expect(ouverts).toEqual([undefined, undefined, undefined]);
  });
  it('contre un compagnon, le jet relancé est celui de la rangée adverse', () => {
    attables([[TRICHE, 1]]);
    imposerLesD100(...Array<number>(20).fill(95));
    get().jouerALaTaverne('a', { gameId: CARTES, opponent: { nature: 'heros', id: 'b' } });
    avanceEtapeCascade(get, (_etape, rangee) => (rangee?.id === 'a' ? 55 : 5));
    expect([courante()?.kind, courante()?.actorId]).toEqual([RELANCE, 'a']);
    avanceEtapeCascade(get, undefined, () => 'relancer');
    expect(vainqueur()).toBe('joueur');
  });
  /** MUTATION : la garde ôtée de `relancerLAdverse`, `decidee` de `jetsDesCamps`, ou la condition du premier jet réussi
   *  (`noyau/tavernFlow.ts`) : rouge. */
  it.each([[95, 1, ['calme'], 'adversaire'], [95, 99, ['calme'], 'joueur'], [58, 1, ['calme'], 'adversaire']] as const)(
    'le compagnon aux Vapeurs, au premier jet %i, relancé à 05, ses Calmes au dé %i : gardes %j, l’emporte « %s » (CRB 021 l.97 ; VDM 75 l.211)', (premier, calme, gardes, issue) => {
      attables([[TRICHE, 1]]);
      applyOps(get().party[1], [VAPEURS], { idNeuf: idsDeTest, auteurId: null });
      imposerLesD100(...Array<number>(20).fill(5));
      get().jouerALaTaverne('a', { gameId: CARTES, opponent: { nature: 'heros', id: 'b' } });
      const vues: string[] = [];
      for (let i = 0; i < 8 && courante(); i++) {
        const e = courante()!;
        if (e.teste?.skill) vues.push(e.teste.skill.id);
        avanceEtapeCascade(get, (_e, rangee) => (rangee ? (rangee.id === 'a' ? 55 : premier) : calme), () => 'relancer');
      }
      expect([vues, vainqueur()]).toEqual([gardes, issue]);
    });
});

describe('forceOpposee à la table', () => {
  it('s’annonce une fois sur la ligne du Test opposé, au total de la prise', () => {
    const drs = (prise: number, jeu: string, compagnon = false) => {
      attables(prise ? [[FORCE, prise]] : []);
      get().jouerALaTaverne('a', { gameId: jeu, opponent: compagnon ? { nature: 'heros', id: 'b' } : { nature: 'profil', id: 'humain' } });
      return jetsEnVue(get()).flatMap((j) => j.lignes).flatMap((l) => ('modsDR' in l && l.modsDR) || []).filter((m) => m.label === FORCE).map((m) => m.dr);
    };
    expect([drs(1, BRAS), drs(2, BRAS), drs(0, BRAS), drs(2, CARTES)]).toEqual([[1], [3], [], []]);
    expect([drs(2, BRAS, true), drs(2, CARTES, true)]).toEqual([[3], []]);
  });
});

describe('doubleLeProgresEtendu', () => {
  it('le DR d’une réussite compte double au total, celui d’un échec non, et de la seule Compétence visée', () => {
    const total = (talents: readonly (readonly [string, number])[], id: 'recherche' | 'pari', sl: number, success: boolean) => {
      attables(talents);
      get().ouvrirLeTestEtendu({ jet: jetSeul('a', 60, { skill: { id } }), label: 'Lire', drCible: 30 });
      jouerLeRound(banc, sl, { total: 5, reussi: success });
      return testEtendu(get())?.total;
    };
    expect([total([[LECTURE, 1]], 'recherche', 3, true), total([], 'recherche', 3, true), total([[LECTURE, 1]], 'pari', 3, true), total([[LECTURE, 1]], 'recherche', -2, false)]).toEqual([11, 8, 8, 3]);
  });
});
