import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDeTest, MAINS_NUES_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import type { Combatant } from '../engine/types';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { advanceCascade } from './piloteDeCascade';
import { beginShipwreck } from './shipwreck';
import { faitsDe } from '../engine/faits';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { capterLeJournal } from '../hote/journal.testkit';

const regle = 'mer-naufrage-natation';
const enjeu = 'mer-naufrage-nage';
const source = { book: 'livre-du-banc', page: 1 };
const a = { version: 'A', diff: 'intermediaire', mod: -8, cible: 44, issue: 'nage' } as const;
const b = { version: 'B', diff: 'difficile', mod: -13, cible: 19, issue: 'emporte' } as const;
type Temoin = typeof a | typeof b;

function catalogue({ version, diff, mod }: Temoin, avecEnjeu = true) {
  return catalogueDeTest({
    'books.json': [{ id: source.book, type: 'books', label: 'Livre du banc', abbr: 'BANC', langue: 'fr', folder: null }],
    'skills.json': [{
      id: 'natation', type: 'skills', label: `Nage ${version}`, characteristic: 'intelligence',
      desc: 'Compétence du banc', acces: 'base', tool: { capability: 'lockpicks', withoutMod: mod }, source,
    }],
    'trappings.json': [MAINS_NUES_DE_TEST],
    'reglesOptionnelles.json': [
      ...REGLES_DES_FLUX,
      {
        id: regle, type: 'reglesOptionnelles', label: 'Difficulté du banc', citation: 'MDG 67 l.63',
        kind: 'mode', default: 'complexe', options: ['complexe', 'intermediaire', 'difficile'],
        group: 'Voyage', maison: 'Difficulté du banc',
      },
    ],
    'stakes.json': avecEnjeu ? [{
      id: enjeu, type: 'stakes', label: `Enjeu ${version}`, template: `Atteindre la rive ${version}`,
      cascade: 'voyage', form: 'descripteur', source,
    }] : [],
    regles: { [regle]: diff },
  });
}

const catA = catalogue(a);
const catB = catalogue(b);
const allerRetour = [{ temoin: a, cat: catA }, { temoin: b, cat: catB }, { temoin: a, cat: catA }];

function nageur(id: string, aiControlled = false) {
  return combattantDeTest({ id, label: id, camp: 'groupe', aiControlled, characteristics: { force: 52 } });
}

function inconscient() {
  return combattantDeTest({ id: 'Marin', label: 'Marin', camp: 'groupe', conditions: [{ id: 'inconscient', value: 1 }] });
}

let banc: Banc;
let journal: string[];
let entrees: EntreeDuJournal[];
let catCourant: typeof catA;
const get = () => ({ ...banc.getState(), catalogue: catCourant });
beforeEach(() => {
  banc = ouvrirLeBanc();
  journal = capterLeJournal(banc);
  entrees = capterLesEntrees(banc);
  poserBattleRng(deDeLaPartie(deFixe(27)));
});

function embarquer(cat: typeof catA, party: Combatant[]) {
  catCourant = cat;
  expect(banc.getState().catalogue).not.toBe(catCourant);
  const jauges = moralDeTest({ score: 70 });
  const vehicleId = 'coque-du-banc';
  banc.setState({
    party, vessel: { uid: 'coque', vehicleId, label: 'Alouette', jauges },
    possessions: [{
      uid: 'mule', nature: 'bete', ref: { custom: { type: 'statblock', label: 'Mule', char: {} } }, ownerId: party[0].id, location: { kind: 'avec-son-proprietaire' },
      label: 'Mule du banc', items: [],
    }],
    travelPlan: { routeId: 'route', fromPlaceId: lieuDeTest('port'), toPlaceId: lieuDeTest('rive'), mode: 'mer', km: 10, kmDone: 2, hoursPerDay: 8, diseasesAtStart: [], interrupted: false },
    battle: null, scene: null, worldMap: null, worldMapOpen: true, partyWiped: false,
    pendingCascade: null, suspendedCascades: [], document: null, journal: [],
  });
  journal.length = 0;
  entrees.length = 0;
}

/** Les morts que le naufrage a écrites au journal, dans leur ordre. */
const morts = () => faitsDe(entrees).filter((f) => f.genre === 'mort');
const noye = (cible: string) => ({ genre: 'mort', cible, camp: 'groupe', cause: 'noyade', valeur: -1 });
/** La mule du premier héros à bord, perdue avec le navire. #6877 */
const mulePerdue = (cible: string) => ({ genre: 'possession', cible, camp: 'groupe', objet: { possession: { id: 'mule', nom: 'Mule du banc' } }, valeur: -1 });

function denouerLesTestsDeNatation() {
  const { participants } = get().pendingCascade!;
  banc.getState().jetLancer('cascade', participants[0].id);
  for (let i = 0; i < participants.length && get().pendingCascade; i++) {
    advanceCascade(get, banc.setState);
  }
  expect(get().pendingCascade).toBeNull();
}

describe('naufrage sous le catalogue de la partie', () => {
  it('monte le Test du pilote et celui du marin, que le socle tire à son tour, sous A/B/A', () => {
    for (const { cat, temoin } of allerRetour) {
      const { version, diff, mod, cible, issue } = temoin;
      embarquer(cat, [nageur('Pilote'), nageur('Mousse', true), inconscient()]);
      beginShipwreck(get, banc.setState);
      expect(entrees.slice(0, 1)).toEqual([entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' })]);
      expect(morts(), 'le marin inconscient se noie, dit après la bannière et l’ouverture').toEqual([noye('Marin')]);
      expect(faitsDe(entrees)).toEqual([noye('Marin')]);
      const [pilote, mousse] = banc.getState().pendingCascade!.participants;
      for (const step of [pilote, mousse]) {
        expect(step).toMatchObject({
          kind: 'naufrageNatation', rollLabel: `Nage ${version}`, difficulty: diff, teste: { skill: { id: 'natation' } },
          base: 52, mods: [{ label: 'Sans outil', value: mod }], target: cible, stake: { key: { dataset: 'voyage', kind: enjeu } },
        });
      }
      expect(pilote).toMatchObject({ actorId: 'Pilote', result: null });
      expect(mousse).toMatchObject({ actorId: 'Mousse', result: null });
      denouerLesTestsDeNatation();
      expect(banc.getState().document).toMatchObject({
        genre: 'naufrage', navire: { nom: 'Alouette' }, rivage: null,
        heros: [
          { id: 'Pilote', nom: 'Pilote', issue, test: { difficulty: diff, target: cible, roll: 27 } },
          { id: 'Mousse', nom: 'Mousse', issue, test: { difficulty: diff, target: cible, roll: 27 } },
          { id: 'Marin', issue: 'inconscient' },
        ],
      });
      expect(faitsDe(entrees), 'la mule sombre quand le sort de son propriétaire est joué').toContainEqual(mulePerdue('Pilote'));
      expect(morts(), 'EXACTEMENT une noyade par nageur qui échoue').toEqual(issue === 'nage' ? [noye('Marin')] : [noye('Marin'), noye('Pilote'), noye('Mousse')]);
    }
  });

  it('résout sur place le groupe que nul siège ne tient, sous A/B/A', () => {
    for (const { cat, temoin } of allerRetour) {
      embarquer(cat, [nageur('Mousse', true)]);
      beginShipwreck(get, banc.setState);
      expect(banc.getState().pendingCascade).toBeNull();
      expect(banc.getState().document).toMatchObject({
        genre: 'naufrage', navire: { nom: 'Alouette' },
        heros: [{ id: 'Mousse', nom: 'Mousse', issue: temoin.issue, test: { roll: 27, target: temoin.cible, difficulty: temoin.diff } }],
      });
      expect(entrees).toContainEqual(expect.objectContaining({
        sorte: 'jet', camp: expect.objectContaining({ nom: 'Mousse', sujet: expect.objectContaining({ teste: expect.objectContaining({ skill: { id: 'natation' } }), difficulte: temoin.diff }), roll: 27, cible: temoin.cible }),
        reussi: temoin.issue === 'nage',
      }));
      expect(morts(), 'le nageur sans pilote qui échoue se noie').toEqual(temoin.issue === 'nage' ? [] : [noye('Mousse')]);
    }
  });

  it('relit la difficulté lors de la résolution d’un Test ouvert sous A', () => {
    embarquer(catA, [nageur('Pilote')]);
    beginShipwreck(get, banc.setState);
    catCourant = catB;
    denouerLesTestsDeNatation();
    expect(banc.getState().document).toMatchObject({
      genre: 'naufrage', heros: [{ id: 'Pilote', issue: 'nage', test: { roll: 27, target: 44, difficulty: b.diff } }],
    });
    expect(morts()).toEqual([]);
  });

  it('refuse l’enjeu absent avant de perdre la coque, la cargaison ou le marin inconscient', () => {
    embarquer(catalogue(a, false), [inconscient(), nageur('Pilote')]);
    const avant = banc.getState();
    const etat = () => {
      const { vessel, possessions, party, travelPlan, worldMapOpen, partyWiped, pendingCascade, document, journal } = banc.getState();
      return { vessel, possessions, party, travelPlan, worldMapOpen, partyWiped, pendingCascade, document, journal };
    };
    const copie = structuredClone(etat());
    expect(() => beginShipwreck(get, banc.setState)).toThrow("stakeRef('voyage/mer-naufrage-nage')");
    expect(banc.getState()).toBe(avant);
    expect(etat()).toEqual(copie);
    expect(journal).toEqual([]);
  });

  it('termine le naufrage sans enjeu ni jet quand aucun marin ne peut nager', () => {
    embarquer(catalogue(a, false), [inconscient()]);
    beginShipwreck(get, banc.setState);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().document).toMatchObject({
      genre: 'naufrage', navire: { nom: 'Alouette' }, heros: [{ id: 'Marin', nom: 'Marin', issue: 'inconscient' }],
    });
    expect(entrees.slice(0, 1)).toEqual([entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' })]);
    expect(faitsDe(entrees.slice(1, 3))).toEqual([mulePerdue('Marin'), noye('Marin')]);
    expect(morts()).toEqual([noye('Marin')]);
    expect(banc.getState().partyWiped).toBe(true);
  });
});
