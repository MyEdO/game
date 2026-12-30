/**
 * CE QUE LE CAMP LAISSE, HORS DES ROUTES (MyEdO/game#8014), joué par le groupe : la cuisine et sa table, le cru qui rend malade, les
 * pièges du matin, le journal du trajet, la nuit d'un camp joué et celle du jour de repos. DSLF 117 l.13 ; DSLF 118 l.55 ; DSLF 119 l.7-57
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { setCadence } from '../engine/cadence';
import { stacks } from '../engine/conditions';
import { dayIndex } from '../engine/clock';
import { prixListeDeLObjet, unitesDeLObjet } from '../engine/items/inventaire';
import { estRationCrue } from '../engine/provisions';
import { testDeRecuperation } from '../engine/rest';
import type { SkillInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { A_L_EAU, CAMPER, CARTO, RECUPERER, RIEN, banc, extenues, get, jouerLeJour, partir, plan, resultat, type Jouee } from './pleineNature.testkit';
import { lireSave, snapshotSave } from './persistance/save';

beforeEach(() => { setCadence('manuel'); });

const [CUISINER, PIEGER, JOURNAL, CHASSER] = ['cuisiner', 'pieger-en-pleine-nature', 'tenir-un-journal', 'chasser-en-pleine-nature'];
const CANNE = { trappingId: 'canne-a-peche' }, RATION = { trappingId: 'ration' }, PIEGE = { trappingId: 'piege-a-animaux' };
/** Les rations du groupe : crues, puis sûres. */
const rations = (): [number, number] => {
  const toutes = get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'ration');
  const crues = (cru: boolean) => toutes.filter((i) => estRationCrue(i, get().catalogue) === cru).reduce((n, i) => n + unitesDeLObjet(i), 0);
  return [crues(true), crues(false)];
};
const malades = () => get().party.map((h) => (h.diseases ?? []).map((d) => d.id));
const offertes = (jouees: Jouee[], heros: string) => garanti(jouees.find((j) => j.id.startsWith(`activite-camp-${heros}`)), heros, 'choix du camp').options ?? [];
/** Karl pêche 6 rations crues, puis prend le soir l'Activité `soir`, au dé `de`. */
const pecherPuis = (soir: string, de = 10, cuisine = 4, objets = [CANNE], d100 = 90) => {
  partir({ h: 'naviguer', k: CHASSER }, { objets });
  return jouerLeJour({ h: 10, k: 1 }, { camp: { h: 'renoncer', k: soir }, auCamp: { k: de }, cuisine, d100 });
};
/** Le lendemain, sans vivres trouvés ni camp. */
const lendemain = (d100 = 90) => jouerLeJour({ h: 10, k: 30 }, { camp: RIEN, d100 });

describe('Cuisiner, DSLF 119 l.7-21', () => {
  it('réussi, tout le cru se mange sans risque', () => {
    pecherPuis(CUISINER);
    expect(rations()).toEqual([0, 6]);
    lendemain();
    expect([rations(), malades()]).toEqual([[0, 4], [[], []]]);
  });

  it.each([['le cru d’abord', 65, [3, 2]], ['puis le reste', 95, [0, 2]]] as const)('manqué, une ration perdue par DR négatif, %s', (_, de, reste) => {
    pecherPuis(CUISINER, de, 4, [CANNE, RATION]);
    expect(rations()).toEqual(reste);
  });

  it.each([
    ['infect, les deux Tests manqués', 1, [0, 0], 0, [[], []], undefined], ['infect encore', 3, [0, 0], 0, [[], []], undefined],
    ['gâté', 4, [0, 2], 0, [[], []], undefined], ['brûlé', 6, [0, 2], 0, [[], []], true], ['brûlé encore', 7, [0, 2], 0, [[], []], true],
    ['intoxication', 8, [0, 2], 6, [[], []], undefined], ['Flux sanglant', 9, [0, 2], 0, [['flux-sanglant'], ['flux-sanglant']], undefined],
    ['Courante galopante', 10, [0, 2], 0, [['courante-galopante'], ['courante-galopante']], undefined],
  ] as const)('à la Maladresse, %s', (_, cuisine, reste, empoisonne, maux, fumee) => {
    pecherPuis(CUISINER, 99, cuisine, [CANNE, RATION]);
    expect([rations(), get().party.map((h) => stacks(h, 'empoisonne')), malades(), plan().evenementDu]).toEqual([reste, [empoisonne, empoisonne], maux, fumee]);
  });

  it('gâté, le cru qui reste est perdu, le sec reste au sac', () => {
    partir({ h: CHASSER, k: CHASSER }, { objets: [CANNE, RATION] });
    jouerLeJour({ h: 1, k: 1 }, { camp: { h: 'renoncer', k: CUISINER }, auCamp: { k: 99 }, cuisine: 5 });
    expect(rations()).toEqual([0, 2]);
  });

  it('un repas infect ne coûte rien à qui réussit son Test', () => {
    pecherPuis(CUISINER, 99, 2, [CANNE, RATION], 1);
    expect(rations()).toEqual([0, 2]);
  });
});

describe('le cru au repas, DSLF 117 l.13 ; DSLF 119 l.9', () => {
  it.each([[90, [['courante-galopante'], ['courante-galopante']]], [1, [[], []]]] as const)('mangé cru, il expose à la Courante galopante, le Test à %i', (d100, maux) => {
    pecherPuis('renoncer');
    lendemain(d100);
    expect(malades()).toEqual(maux);
  });

  it('le sec se mange d’abord, et n’expose à rien', () => {
    pecherPuis('renoncer', 10, 4, [CANNE, RATION]);
    lendemain();
    expect([rations(), malades()]).toEqual([[6, 0], [[], []]]);
  });

  it('sur une route tracée, le gibier se mange sans risque', () => {
    partir({ h: 'chasser-et-pecher', k: 'chasser-et-pecher' }, { horsPiste: undefined, objets: [CANNE] });
    for (let i = 0; i < 2 && get().travelPlan; i++) jouerLeJour({ h: 1, k: 1 }, { d100: 90 });
    expect(malades()).toEqual([[], []]);
  });
});

describe('Piéger autour du camp, DSLF 119 l.51-57', () => {
  const PIEGEAGE = [{ id: 'piegeage', characteristic: 'dexterite', advances: 10 } as SkillInstance];
  /** Karl tend ses pièges au dé `de` ; les rations du soir, puis celles du lendemain. */
  const pieger = (de: number) => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [PIEGE, RATION], avancees: PIEGEAGE });
    const jouees = jouerLeJour({}, { camp: { h: 'renoncer', k: PIEGER }, auCamp: { k: de }, d100: 1 });
    const [soir, dr] = [rations(), plan().stage!.results.find((r) => r.activityId === PIEGER)!.sl];
    lendemain(1);
    return { jouees, soir, dr, matin: rations() };
  };
  it.each([['réussi', 10, 3, 3], ['critique, le double', 11, 3, 6], ['manqué', 65, -2, 0]] as const)('%s', (_, de, dr, prises) => {
    const joue = pieger(de);
    expect([joue.soir, joue.dr, joue.matin]).toEqual([[0, 2], dr, [prises, 0]]);
  });

  it('à la Maladresse, un prédateur vient au camp', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [PIEGE], avancees: PIEGEAGE });
    const tables = jouerLeJour({}, { camp: { h: 'renoncer', k: PIEGER }, auCamp: { k: 99 } }).map((j) => j.table);
    expect(tables).toContain('betes-en-chasse');
  });

  it('sans piège, l’Activité se refuse', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, { avancees: PIEGEAGE });
    expect(offertes(jouerLeJour({}, { camp: RIEN }), 'k')).not.toContain(PIEGER);
  });
});

describe('Tenir un journal, DSLF 119 l.23-27', () => {
  const LETTRE = { talents: ['lire-ecrire'], km: 48 };
  const journal = () => get().party.flatMap((h) => h.items ?? []).find((i) => i.trappingId === 'journal');
  it.each([['bien écrit', 1, 144, ['raffine'], 3], ['de justesse', 50, 72, [], 1], ['manqué', 90, 72, ['bacle'], -1]] as const)('%s, un seul Test, et il guide comme une carte de sa route', (_, de, prix, qualites, dr) => {
    partir({ h: 'naviguer', k: A_L_EAU }, LETTRE);
    const premier = jouerLeJour({ h: 20 }, { camp: { h: 'renoncer', k: JOURNAL }, auCamp: { k: de } });
    expect([offertes(premier, 'k').includes(JOURNAL), journal()]).toEqual([true, undefined]);
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-30T00:00:00.000Z')), null, get().catalogue);
    expect(typeof lue === 'object' && lue?.data.travelPlan?.auteurs).toEqual({ [JOURNAL]: 'k' });
    const second = jouerLeJour({ h: 20 }, { camp: RIEN });
    expect(second.filter((j) => j.id.startsWith('activite-camp')).flatMap((j) => j.options ?? [])).not.toContain(JOURNAL);
    const ecrit = garanti(journal(), 'journal', 'journal du trajet');
    expect([ecrit.spec, prixListeDeLObjet(ecrit, undefined, get().catalogue), ecrit.qualities.map((q) => q.id)]).toEqual(['r1', prix, qualites]);
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [{ trappingId: 'journal', spec: ecrit.spec, qualities: ecrit.qualities }] });
    jouerLeJour({ h: 30 });
    expect(resultat('h').sl).toBe(dr);
  });

  it('un journal et une carte ne se cumulent pas', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [{ trappingId: 'journal', spec: 'r1' }, { trappingId: 'carte', spec: 'r1' }] });
    jouerLeJour({ h: 30 });
    expect(resultat('h').sl).toBe(1);
  });

  it('le même soir, un seul le tient ; sans lire ni écrire, nul', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, LETTRE);
    const jouees = jouerLeJour({ h: 20 }, { camp: { h: JOURNAL, k: 'renoncer' }, auCamp: { h: 1 } });
    expect(['h', 'k'].map((h) => offertes(jouees, h).includes(JOURNAL))).toEqual([true, false]);
    partir({ h: 'naviguer', k: A_L_EAU });
    expect(offertes(jouerLeJour({}, { camp: RIEN }), 'k')).not.toContain(JOURNAL);
  });
});

describe('la nuit du camp joué, DSLF 119 l.33-41', () => {
  const testsDuCamp = (jouees: Jouee[]) => jouees.filter((j) => j.kind === 'campement').length;

  it.each([['réussi', 10, 0], ['manqué', 65, 1]] as const)('un camp %s : nul second Test du camp, et le froid se juge sur lui', (_, de, expositions) => {
    partir({ h: 'naviguer', k: A_L_EAU }, { regles: { 'voyage-attraper-froid': true } });
    jouerLeJour({}, { camp: { h: 'renoncer', k: CAMPER }, auCamp: { k: de }, ciel: 40 });
    const nuit = jouerLeJour({}, { camp: RIEN });
    expect([testsDuCamp(nuit), nuit.filter((j) => j.kind === 'etapeExposition').length > 0]).toEqual([0, expositions > 0]);
  });

  it('hors d’un tel trajet, le Test du camp demeure', () => {
    partir({}, { actif: false });
    jouerLeJour({});
    const suite = jouerLeJour({});
    expect(testsDuCamp(suite)).toBeGreaterThan(0);
  });

  it.each([[10, 'intermediaire'], [11, 'accessible'], [65, 'complexe']] as const)('la nuit qui suit un jour de repos garde la Difficulté du camp, monté à %i', (de, difficulte) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({}, { camp: { h: RECUPERER, k: CAMPER }, auCamp: { k: de } });
    const soir = dayIndex(get().gameTime);
    const vues: unknown[] = [];
    const cesse = releverLesNuits(soir + 1, vues);
    jouerLeJour({}, { camp: RIEN });
    cesse();
    expect(vues.slice(-2)).toEqual([difficulte, difficulte]);
    expect(extenues()).toEqual([0, 0]);
  });

  it('la carte de la veille guide encore après un jour de repos, une fois', () => {
    const naviguer = (camp: Record<'h' | 'k', string>) => {
      partir({ h: 'naviguer', k: CARTO });
      jouerLeJour({ h: 10, k: 1 }, { camp });
      jouerLeJour({ h: 10, k: 65 }, { camp: RIEN });
      const premier = resultat('h').sl;
      jouerLeJour({ h: 10, k: 65 }, { camp: RIEN });
      return [premier, resultat('h').sl];
    };
    expect([naviguer(RIEN), naviguer({ h: 'renoncer', k: RECUPERER })]).toEqual([[3, 2], [3, 2]]);
  });
});

/** Relève dans `vues` la Difficulté que la guérison du jour `jour` donne à chacun pendant ce jour. */
function releverLesNuits(jour: number, vues: unknown[]): () => void {
  return banc.subscribe((s) => { if (dayIndex(s.gameTime) === jour) vues.push(...s.party.map((h) => testDeRecuperation(h, jour).difficulty)); });
}
