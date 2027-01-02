/**
 * CE QUE LE CAMP LAISSE, HORS DES ROUTES (MyEdO/game#8014), joué par le groupe : la cuisine et sa table, le cru qui rend malade, les
 * pièges du matin, le journal du trajet, la nuit d'un camp joué et celle du jour de repos. DSLF 117 l.13 ; DSLF 118 l.55 ; DSLF 119 l.7-55
 */
import { finishCombatEnd } from './combat/victoire';
import { beforeEach, describe, expect, it } from 'vitest';
import { setCadence } from '../engine/cadence';
import { dayIndex } from '../engine/clock';
import { prixListeDeLObjet, unitesDeLObjet } from '../engine/items/inventaire';
import { estRationCrue } from '../engine/provisions';
import { testDeRecuperation } from '../engine/rest';
import type { SkillInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { A_L_EAU, CAMPER, CARTO, RECUPERER, RIEN, banc, extenues, get, hanter, jouerLeJour, partir, plan, resultat, type Jouee } from './pleineNature.testkit';
import { aCampeParActivite } from './campDuTrajet';
import { avanceEtapeCascade, naitreDOffice } from './cascade.testkit';
import { avecLaReserve } from './compagnies';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { porteurParId } from './monde/combatants';
import { lireSave, snapshotSave } from './persistance/save';
import { etapesDuCampDuGroupe } from './nuitAuCamp';

beforeEach(() => { setCadence('manuel'); });

const [CUISINER, PIEGER, JOURNAL, CHASSER] = ['cuisiner', 'pieger-en-pleine-nature', 'tenir-un-journal', 'chasser-en-pleine-nature'];
const CANNE = { trappingId: 'canne-a-peche' }, RATION = { trappingId: 'ration' }, PIEGE = { trappingId: 'piege-a-animaux' };
/** Les rations du groupe : crues, puis sûres. */
const rations = (): [number, number] => {
  const toutes = get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'ration');
  const crues = (cru: boolean) => toutes.filter((i) => estRationCrue(i, get().catalogue) === cru).reduce((n, i) => n + unitesDeLObjet(i), 0);
  return [crues(true), crues(false)];
};
/** Les pions d'Empoisonné posés ce jour-là, à qui : le poison court ensuite jusqu'au soir. LDB 16 l.56 */
const empoisonnes = () => get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'empoisonne' && e.fait.valeur > 0 ? [[e.fait.cible, e.fait.valeur]] : []));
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
    expect([rations(), empoisonnes(), malades(), get().travelPlan?.evenementDu]).toEqual([reste, empoisonne ? [['h', empoisonne], ['k', empoisonne]] : [], maux, fumee]);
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

describe('Piéger autour du camp, DSLF 119 l.45-49', () => {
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

  it('la carte que porte un compagnon guide qui navigue', () => {
    const naviguer = (porteurs: readonly string[]) => {
      partir({ h: 'naviguer', k: A_L_EAU }, { objets: [{ trappingId: 'carte', spec: 'r1' }] });
      banc.setState((s) => ({ party: s.party.map((h) => (porteurs.includes(h.id) ? h : { ...h, items: [] })) }));
      jouerLeJour({ h: 30 });
      return resultat('h').sl;
    };
    const [sans, sienne, sonCompagnon] = [naviguer([]), naviguer(['h']), naviguer(['k'])];
    expect([sienne > sans, sonCompagnon]).toEqual([true, sienne]);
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

/** Joue ce qui se présente, étapes et nuits, tant que `reste` : chaque dé à 1, ou à `d100`, tiré quand il est vide. */
const jouerTantQue = (reste: () => unknown, ...d100: [(number | undefined)?]) => {
  for (let i = 0; i < 60 && reste(); i++) { if (get().pendingCascade) avanceEtapeCascade(get, () => (d100.length ? d100[0] : 1)); else if (get().pendingRest) get().fenetreValider('repos'); else banc.reprendreTout(); }
};

describe('le jour de repos et la nuit du camp', () => {
  it('récupérer au dernier camp : le jour de repos se vit, puis le groupe arrive, DSLF 119 l.39', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, { km: 20, objets: [RATION, RATION, RATION] });
    hanter(get().party, get());
    jouerLeJour({ h: 1 }, { camp: { h: RECUPERER, k: 'renoncer' }, prix: { h: 1 } });
    expect([plan().km - plan().kmDone, plan().stage?.reposAuCamp], 'prémisse : le chemin fait, le repos dû').toEqual([0, 'du']);
    const soir = dayIndex(get().gameTime);
    jouerTantQue(() => get().travelPlan);
    expect([get().travelPlan, extenues()[0], extenues()[1] > 0, dayIndex(get().gameTime) - soir]).toEqual([null, 0, true, 2]);
  });

  it('une bête abattue le soir ne mange pas le jour de repos : la nuit d’abord, DSLF 119 l.39, l.55', () => {
    /** Karl piège au dé `de`, Hilda récupère : le jour où le groupe repart, et ses kilomètres du jour de repos. */
    const reprise = (de: number) => {
      partir({ h: 'naviguer', k: A_L_EAU }, { objets: [PIEGE, RATION, RATION, RATION], avancees: [{ id: 'piegeage', characteristic: 'dexterite', advances: 10 } as SkillInstance], ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' } } as never);
      jouerLeJour({ h: 1 }, { camp: { h: RECUPERER, k: PIEGER }, auCamp: { k: de }, prix: { h: 1, k: 1 } });
      const [soir, faits, coupe] = [dayIndex(get().gameTime), plan().kmDone, plan().interrupted];
      if (coupe) {
        get().fenetreFermer('recitDeVoyage');
        naitreDOffice(get);
        jouerTantQue(() => get().pendingCascade, undefined); // des dés égaux ne départageraient jamais l'Initiative
        finishCombatEnd(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
        jouerTantQue(() => get().pendingCascade);
        get().fenetreFermer('victoire');
        jouerTantQue(() => get().pendingCascade);
        expect(get().battle, 'prémisse : le combat quitté').toBeNull();
        get().reprendreLeVoyage();
      }
      jouerTantQue(() => plan().stage?.reposAuCamp === 'du');
      const repos = dayIndex(get().gameTime) - soir;
      jouerTantQue(() => plan().kmDone === faits);
      return { coupe: !!coupe, jours: [repos, dayIndex(get().gameTime) - soir] };
    };
    const [paisible, battue] = [reprise(65), reprise(99)];
    expect([paisible.coupe, battue.coupe], 'prémisse : le combat du soir').toEqual([false, true]);
    expect(battue.jours).toEqual(paisible.jours);
  });

  it('le camp joué vaut sa nuit, et celle du jour de repos ; pas la suivante', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({}, { camp: RIEN });
    const aube = garanti(plan().stage?.jourDuCamp, 'jourDuCamp', 'jour du camp') + 1;
    const nuits = () => [0, 1, 2].map((n) => aCampeParActivite(get(), 'h', aube + n));
    const sans = nuits();
    banc.setState((s) => ({ travelPlan: { ...s.travelPlan!, stage: { ...s.travelPlan!.stage!, reposAuCamp: 'pris' } } }));
    expect([sans, nuits()]).toEqual([[true, false, false], [true, true, false]]);
  });

  it('un compagnon logé en ville n’est pas de ce camp ; celui qui suit le groupe, si', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({}, { camp: RIEN });
    const membre = (id: string) => combattantDeTest({ id, camp: 'groupe', label: id, items: [] });
    const crue = { ...garanti(itemFromTrappingById('ration', idsDeTest), 'ration', 'ration'), uid: 'crue', sauvage: true as const };
    banc.setState((s) => ({ compagnies: avecLaReserve(s.compagnies, s.compagnieDuGroupe, () => [
      { heros: { ...membre('loge'), items: [crue] }, lieu: { noeud: { lieu: 'pa' }, depuis: 0 } as never }, { heros: membre('suit'), lieu: null },
    ]) }));
    const aube = garanti(plan().stage?.jourDuCamp, 'jourDuCamp', 'jour du camp') + 1;
    expect(['h', 'loge', 'suit'].map((id) => aCampeParActivite(get(), id, aube))).toEqual([true, false, true]);
    const [loge, suit] = ['loge', 'suit'].map((id) => garanti(porteurParId(get(), id), id, 'réserviste'));
    expect(etapesDuCampDuGroupe(get, [suit, loge], aube).map((e) => e.meta?.chaineDuCamp?.campeurs)).toEqual([['loge']]);
  });
});

it('l’avertissement de l’éclaireur et l’Étape cartographiée finissent avec le voyage, DSLF 118 l.55, l.61', () => {
  const acquis = () => get().party.flatMap((h) => h.activeEffects ?? []).map((e) => e.effectId).filter((id) => id === 'route-eclairee' || id === 'etape-cartographiee');
  for (const [poste, effet] of [['eclairer', 'route-eclairee'], [CARTO, 'etape-cartographiee']] as const) {
    partir({ h: 'naviguer', k: poste }, { km: 30 });
    jouerLeJour({ h: 10, k: 1 }, { camp: RIEN });
    const [soir, tenus] = [get().gameTime, acquis()];
    expect(tenus, `prémisse : ${effet}`).toContain(effet);
    jouerLeJour({ h: 10, k: 95 }, { camp: RIEN });
    jouerTantQue(() => get().travelPlan);
    expect([get().travelPlan, get().gameTime - soir < 36 * 60, acquis()]).toEqual([null, true, []]);
  }
});

/** Relève dans `vues` la Difficulté que la guérison du jour `jour` donne à chacun pendant ce jour. */
function releverLesNuits(jour: number, vues: unknown[]): () => void {
  return banc.subscribe((s) => { if (dayIndex(s.gameTime) === jour) vues.push(...s.party.map((h) => testDeRecuperation(h, jour).difficulty)); });
}
