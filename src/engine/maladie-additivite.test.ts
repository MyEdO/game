/** Une maladie vit chaque minute une fois, et son cycle chaque minuit une fois, quel que soit le découpage du temps.
 *  LDB 20 l.10-14, l.139, l.194, l.206 ; EDOC 052 l.73 ; EDOC 055 l.13 ; MDG 75 l.31 ; #7270 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { deFixe } from './dice.testkit';
import { contractDisease, type Disease, type PorteurDeMaladies } from './disease';
import { poserLeTemps, vivreLesMaladies, journeeDesMaladies } from './cycleDesMaladies';
import { auxDes, ecouler, MALADIE_DE_TEST, tickDisease } from './maladie.testkit';
import { porteEntretien, applique } from './upkeepPorte.testkit';
import type { DiseaseTime } from '../data/schemas/defs/sante/maladies';

const cat0 = catalogueDuProcessus();
const vide = catalogueDeTest({});
const SOUCHE = idDeFixtureSousCatalogue('maladie', 'souche-de-test', undefined, vide);
const FILLE = idDeFixtureSousCatalogue('maladie', 'fille-de-test', undefined, vide);
const FRAICHE = idDeFixtureSousCatalogue('maladie', 'fraiche-de-test', undefined, vide);
const PHASEE = idDeFixtureSousCatalogue('maladie', 'phasee-de-test', undefined, vide);
const TENACE = idDeFixtureSousCatalogue('maladie', 'tenace-de-test', undefined, vide);
const enMinutes = (n: number): DiseaseTime => ({ dice: { n: 0, sides: 0, plus: n }, unite: 'minutes' });
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const maladie = (id: string, extra: Partial<Maladie>): Maladie => ({
  id, type: 'maladies', label: id, source: { book: 'livre-de-base', page: 186 }, contractDifficulty: 'intermediaire',
  incubation: enMinutes(60), duration: enMinutes(5000), symptoms: [], ...extra,
});
const base = livreDe(cat0);
const cat = catalogueDeTest({
  ...base,
  'maladies.json': [...(base['maladies.json'] ?? []),
    MALADIE_DE_TEST,
    maladie(SOUCHE, { mutation: { into: FILLE, afterDays: 1 } }),
    maladie(FILLE, { duration: enMinutes(9000) }),
    maladie(FRAICHE, { dureeAuFrais: true }),
    maladie(PHASEE, { duration: enMinutes(700), suite: [{ symptoms: [], duration: { dice: { n: 1, sides: 10 }, unite: 'days' } }] }),
    maladie(TENACE, { duration: enMinutes(700), endTestDifficulty: 'intermediaire', symptoms: [{ symptom: 'toxine' }] }),
  ],
});
const DECOUPAGES = [[1470], [30, 1440], [600, 870], [59, 1, 1, 1409], Array.from({ length: 147 }, () => 10)];
const equipage = (id: string, extra: Partial<PorteurDeMaladies> = {}): PorteurDeMaladies =>
  ({ id: 'e', label: 'e', camp: 'groupe', diseases: [contractDisease(id, undefined, cat)!], ...extra });
const sansDe = auxDes(deFixe(3), cat);
/** L'état que rendent les `decoupages` d'un même temps, un par découpage. */
const parDecoupage = (decoupages: readonly number[][], jouer: (minutes: number[]) => unknown): unknown[] => decoupages.map(jouer);
const memeEtat = (etats: unknown[]) => { for (const e of etats) expect(e).toEqual(etats[0]); return etats[0]; };

describe('l’état produit ne dépend pas du découpage du pas', () => {
  it('une éclosion en cours de pas vit le reliquat : 60 min d’incubation puis 5000 de Durée, après 1470 min (LDB 20 l.12-13)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    const etat = memeEtat(parDecoupage(DECOUPAGES, (pas) => {
      const h = { ...structuredClone(c), diseases: [contractDisease('rhume-de-test', { incubation: enMinutes(60), duration: enMinutes(5000) }, cat)!] };
      for (const m of pas) tickDisease(h, m, sansDe, () => {}, undefined, cat);
      return h.diseases;
    })) as Disease[];
    expect(etat).toMatchObject([{ phase: 'active', minutesLeft: 3590, infectedMinutes: 1470, activeDaysElapsed: 1 }]);
  });

  it('la mue tombe à son minuit et la fille vit la suite (EDOC 052 l.73)', () => {
    const mues = [[4000], [2000, 2000], [2159, 1, 1840], Array.from({ length: 400 }, () => 10)];
    const etat = memeEtat(parDecoupage(mues, (pas) => {
      const p = equipage(SOUCHE);
      for (const m of pas) ecouler(p, m, sansDe, cat);
      return p.diseases;
    })) as Disease[];
    // De midi : la mue au deuxième minuit (12 h + 24 h), 4000 - 2160 minutes vécues ensuite.
    expect(etat).toMatchObject([{ id: FILLE, phase: 'active', minutesLeft: 9000 - 1840, infectedMinutes: 1840 }]);
  });

  it('les vivres frais se comptent à leurs minutes, celles de l’incubation perdues (MDG 75 l.31)', () => {
    const etat = memeEtat(parDecoupage(DECOUPAGES, (pas) => {
      const p = equipage(FRAICHE, { regimeDeBord: { joursSansVivreFrais: 0, joursDeSoupe: 0, minutesAuFrais: 100 } });
      for (const m of pas) ecouler(p, m, sansDe, cat);
      return p;
    })) as PorteurDeMaladies;
    expect(etat.diseases).toMatchObject([{ minutesLeft: 5000 - 40 }]);
  });

  it('la phase qui doit son dé attend, puis vit ce qui a passé (Lustria 79 l.17-19)', () => {
    const etat = memeEtat(parDecoupage(DECOUPAGES, (pas) => {
      const p = equipage(PHASEE);
      for (const m of pas) ecouler(p, m, () => {}, cat);
      expect(p.diseases, 'le temps ne se vit pas pendant l’attente').toMatchObject([{ tempsDus: [{ sur: 'duree' }], vecueJusqua: expect.any(Number) }]);
      poserLeTemps(p, PHASEE, 'duree', 3, () => {}, undefined, cat);
      const [{ infectedMinutes: _vecues, ...dz }] = p.diseases!;
      return dz;
    })) as Disease;
    expect(etat).toMatchObject({ phase: 'active', etape: 1, minutesLeft: 3 * MINUTES_PER_DAY - (1470 - 760), vecueJusqua: 720 + 1470 });
    expect(etat.attente).toBeUndefined();
  });
});

describe('le Test de fin de Durée suspend la maladie (LDB 20 l.194 ; MDG 75 l.19)', () => {
  /** La fiche d'une Durée finie à la minute 760 du pas, avant minuit, passée d'un jour ; ses Tests dus. */
  const enFinDeDuree = () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    c.diseases = [contractDisease(TENACE, { incubation: 'instant', duration: undefined }, cat)!];
    const porte = porteEntretien();
    tickDisease(c, 700, sansDe, porte.defer, undefined, cat);
    tickDisease(c, MINUTES_PER_DAY, sansDe, porte.defer, undefined, cat);
    return { c, porte };
  };

  it('guérie : le minuit attendu ne doit aucune Toxine', () => {
    const { c, porte } = enFinDeDuree();
    expect(porte.specs.map((s) => s.kind)).toEqual(['maladie-fin-de-duree']);
    applique(c, porte.specs[0], { success: true }, deFixe(3), cat, porte.defer);
    expect([c.diseases, porte.specs.length]).toEqual([[], 1]);
  });

  it('ratée : la Durée neuve vit l’attente, sa Toxine du minuit comprise, à son jour', () => {
    const { c, porte } = enFinDeDuree();
    const minutes: (number | undefined)[] = [];
    applique(c, porte.specs[0], { success: false, sl: -3 }, deFixe(3), cat, (spec, minute) => { porte.defer(spec); minutes.push(minute); });
    expect(porte.specs.map((s) => s.kind)).toEqual(['maladie-fin-de-duree', 'maladie-test-quotidien', 'maladie-fin-de-duree']);
    expect(minutes[0]).toBe(MINUTES_PER_DAY);
  });
});

describe('le cycle d’un minuit', () => {
  const minuit = MINUTES_PER_DAY;
  const active = (extra: Partial<Disease> = {}): PorteurDeMaladies => ({
    id: 'e', label: 'e', camp: 'groupe', diseases: [{ ...contractDisease(FRAICHE, { incubation: 'instant' }, cat)!, ...extra }],
  });

  it('ne se joue pas pour une maladie née après lui', () => {
    const p = active({ vecueJusqua: minuit + 1 });
    journeeDesMaladies(p, minuit, false, () => {}, undefined, cat);
    expect(p.diseases![0].activeDaysElapsed).toBeUndefined();
  });

  it('le soin du jour ne presse une Durée au frais que s’il reste du frais (MDG 75 l.31 ; LDB 09 l.265)', () => {
    for (const [minutesAuFrais, reste] of [[undefined, 5000], [10, 5000 - MINUTES_PER_DAY]] as const) {
      const p = active();
      p.regimeDeBord = { joursSansVivreFrais: 0, joursDeSoupe: 0, ...(minutesAuFrais ? { minutesAuFrais } : {}) };
      journeeDesMaladies(p, minuit, true, () => {}, undefined, cat);
      expect(p.diseases![0].minutesLeft).toBe(reste);
    }
  });

  it('l’incubation retenue perd le reliquat du pas (EDOC 055 l.13)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    c.diseases = [contractDisease('rhume-de-test', { incubation: enMinutes(60), duration: enMinutes(5000) }, cat)!];
    vivreLesMaladies(c, 0, 1000, () => {}, { defer: () => {}, peutDeclarer: () => false, journeeActive: () => {}, finDeDuree: () => false }, cat);
    expect(c.diseases).toMatchObject([{ phase: 'incubation', minutesLeft: 0, vecueJusqua: 1000 }]);
    vivreLesMaladies(c, 1000, 1010, () => {}, undefined, cat);
    expect(c.diseases).toMatchObject([{ phase: 'active', minutesLeft: 4990 }]);
  });

  it('un même temps offert deux fois ne se vit qu’une', () => {
    const p = active();
    p.diseases = [contractDisease('rhume-de-test', { incubation: 'instant', duration: enMinutes(5000) }, cat)!];
    for (let k = 0; k < 2; k++) vivreLesMaladies(p, 0, 1000, () => {}, undefined, cat);
    expect(p.diseases![0].minutesLeft).toBe(4000);
  });
});
