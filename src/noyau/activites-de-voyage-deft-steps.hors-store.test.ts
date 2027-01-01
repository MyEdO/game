/**
 * Les Activités de voyage de Deft Steps, Light Fingers sous leur règle optionnelle : le fourrage par DR, la cueillette vénéneuse,
 * le guetteur sans Test, la carte au prix de ses Étapes, le camp qui abrite et règle la récupération de qui dort dehors.
 * DSLF 118 l.7, l.17, l.57 ; DSLF 119 l.33, l.47, l.55 ; #5934
 */
import { poserLEtat } from '../engine/poseDesEtats';
import { travelActivitySpecs, type TravelActivityResult } from '../engine/equipageDEtape';
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { applyTravelActivityResult } from '../engine/activities';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { toBrass, toMoney } from '../engine/money';
import { testDeRecuperation } from '../engine/rest';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { fourrageDe } from '../engine/postesDEtape';
import { forageYield } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc } from './banc.testkit';
import { applierDe } from './cascade';
import { buildStageSteps, dispenseParLePleinAir } from './travelPostes';
import { recuperationAuCamp } from './voyageursDuTrajet';

const sous = (ouverte: boolean) => catalogueAvec({}, { coeur: '4e', regles: { 'activites-de-voyage-deft-steps': ouverte } });
const DSLF = sous(true);
const EDOC = sous(false);
const activite = (id: string) => garanti(entreeDe('activities', id, DSLF), id, 'Activité');
/** Les personnes que nourrit l'Activité `id` à 0, 1 et 3 DR. */
const rendement = (id: string) => {
  const def = activite(id);
  return [0, 1, 3].map((sl) => forageYield({ success: true, sl }, fourrageDe(def), DSLF));
};
/** L'issue de l'Activité `id`, tenue sur un jet posé. */
const issue = (id: string, { roll, sl, success }: { roll: number; sl: number; success: boolean }): TravelActivityResult => {
  const def = activite(id);
  const spec = garanti(travelActivitySpecs(combattantDeTest({ id: 'h', camp: 'groupe' }), def, {}, DSLF)[0], id, 'spec');
  return applyTravelActivityResult(spec, def, { roll, target: 40, sl: drFixe(sl), success: verdictFixe(success) }, DSLF);
};

describe('le fourrage par DR (DSLF 118 l.7, l.17 ; DSLF 119 l.47)', () => {
  it('une personne par DR à la cueillette et au piège, deux à la chasse, personne à 0 DR', () => {
    expect(['approvisionnement', 'pieger', 'chasser-et-pecher'].map(rendement)).toEqual([[0, 1, 3], [0, 1, 3], [0, 2, 6]]);
  });

  it('la jungle de Lustrie et le campement gardent le rendement du livre de base (Lustria 83 l.76 ; LDB 09 l.552)', () => {
    expect(['fourrager-en-jungle', 'pieger-en-jungle', 'chasser-en-jungle'].map(rendement)).toEqual([[1, 2, 4], [2, 4, 8], [2, 4, 8]]);
    expect([0, 1, 3].map((sl) => forageYield({ success: true, sl }, { fourrage: 'recherche' }, DSLF))).toEqual([1, 2, 4]);
  });

  it('la cueillette manquée sur une Maladresse empoisonne, un simple échec non, et nul n’est Exténué', () => {
    const rendu = (roll: number) => {
      const { ops, extenue } = issue('approvisionnement', { roll, sl: -3, success: false });
      return [ops, extenue];
    };
    expect([rendu(88), rendu(87)]).toEqual([[[{ op: 'condition', id: { id: 'empoisonne' }, value: 1 }], false], [[], false]]);
  });
});

describe('le guetteur (DSLF 119 l.55)', () => {
  it('ne fait de Test qu’Exténué', () => {
    const cible = (c: Combatant) => travelActivitySpecs(c, activite('rester-aux-aguets'), {}, DSLF)[0]?.target;
    const frais = combattantDeTest({ id: 'h', camp: 'groupe' });
    const las = combattantDeTest({ id: 'l', camp: 'groupe' });
    poserLEtat(las, 'extenue', 1, DSLF);
    expect(cible(frais)).toBeNull();
    expect(cible(las)).toBeGreaterThan(0);
  });
});

describe('la carte (DSLF 118 l.57)', () => {
  const prix = (sl: number, etapes: number) => {
    const banc = ouvrirLeBanc({ catalogue: DSLF });
    banc.setState({
      party: [combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', skills: [{ id: 'metier', spec: 'cartographe', characteristic: 'dexterite', advances: 20 }] })],
      worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never,
      travelPlan: { routeId: 'r', km: 24, etapes, postes: { h: { activityId: 'etablir-cartes' } }, ...(etapes > 1 ? { extendedProgress: { 'etablir-cartes': etapes - 1 }, moindreDR: { 'etablir-cartes': 1 } } : {}) } as never,
    });
    const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
    const batch = garanti(steps.find((s) => s.kind === 'etapePosteEnBande'), 'etapePosteEnBande', 'étape');
    const part = garanti(batch.participants?.find((p) => p.id === 'h'), 'h', 'rangée');
    part.result = { roll: 30, target: part.target, sl: drFixe(sl), success: verdictFixe(true) };
    applierDe('etapePosteEnBande')!(banc.getState, banc.setState, batch, undefined, { steps, index: steps.indexOf(batch) });
    const bilan = garanti(steps.find((s) => s.kind === 'etapeBilan'), 'etapeBilan', 'étape');
    applierDe('etapeBilan')!(banc.getState, banc.setState, bilan, undefined, { steps, index: steps.indexOf(bilan) });
    const carte = banc.getState().party[0].items?.find((i) => i.trappingId === 'carte');
    return carte?.valeurDeMarche && toBrass(carte.valeurDeMarche);
  };
  const troisPistoles = toBrass(toMoney({ silver: 3 }));

  it('vaut 3 pistoles par Étape, le double si chaque Test donne 1 DR ou plus', () => {
    expect([prix(0, 1), prix(2, 1), prix(0, 3), prix(1, 3)]).toEqual([1, 2, 3, 6].map((n) => n * troisPistoles));
  });
});

describe('le camp (DSLF 119 l.33)', () => {
  const camp = (sl: number) => [issue('monter-camp', { roll: 1, sl, success: true })];

  it('réussi, il dispense de l’Exposition ; Stupéfiant, il rend la nuit Accessible', () => {
    expect([1, 7].map((sl) => dispenseParLePleinAir({ results: camp(sl) } as never))).toEqual([true, true]);
    expect([1, 7].map((sl) => recuperationAuCamp(camp(sl), DSLF))).toEqual(['intermediaire', undefined]);
    expect(recuperationAuCamp([], DSLF)).toBe('intermediaire');
  });

  it('sans la règle, dormir dehors ne change pas le Test de récupération (LDB 18 l.294)', () => {
    expect(recuperationAuCamp([], EDOC)).toBeUndefined();
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    expect([testDeRecuperation(c, 1).difficulty, testDeRecuperation(c, 1, 'intermediaire').difficulty]).toEqual(['accessible', 'intermediaire']);
  });
});
