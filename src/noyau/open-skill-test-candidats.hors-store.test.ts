import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { previsualiserLeTest } from './effets/branches';
import { runFlow } from './effets/effets';
import { flowFromEffects, testFlow } from './monde/flow';
import { fenetreDesParticipants } from './piloteDeCascade';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { catalogueDeTest, ENJEU_DU_TEST_SIMPLE, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const source = { book: 'livre-de-base', page: 119 };
const cat = catalogueDeTest({
  'stakes.json': ENJEU_DU_TEST_SIMPLE,
  ...LIVRE_DES_COMPETENCES,
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, ...LIVRE_DES_COMPETENCES['reglesOptionnelles.json']],
  'skills.json': [
    ...LIVRE_DES_COMPETENCES['skills.json'],
    { id: 'esquive', type: 'skills', label: 'Esquive du test', characteristic: 'agilite', acces: 'base', source },
    { id: 'orientation', type: 'skills', label: 'Orientation du test', characteristic: 'intelligence', acces: 'avancee', source },
  ],
  'etats.json': [{ id: 'inconscient', type: 'etats', label: 'Inconscient', marqueCouleur: '#808080', source }],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

/** Candidats d'un Test de scène (`openSkillTest`) : seul qui peut tenter le Test s'y porte (LDB 09 l.30,
 *  LDB 16 l.113). */

const CHARS = {
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30,
  agilite: 40, dexterite: 40, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
};

function hero(id: string, agilite: number, over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, name: id, label: id, camp: 'groupe',
    characteristics: { ...CHARS, agilite },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }], talents: [], items: [], weapons: [], psychState: [], engagedWith: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant;
}

describe('openSkillTest — candidats', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null, travelPlan: null, scene: null, flags: {} });
  });

  it('un Inconscient ne se porte pas candidat (LDB 16 l.113)', () => {
    const ko = hero('ko', 70, { conditions: [{ id: 'inconscient', value: 1 }] } as unknown as Partial<Combatant>);
    banc.setState({ party: [ko, hero('a', 50), hero('b', 40)] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = testOuvert(banc.getState())!;
    expect(pt.actorId).toBe('a');
    expect(candidatsDuTest(banc.getState()).map((c) => c.id), 'l’Inconscient n’est pas candidat').toEqual(['a', 'b']);
  });
});

describe('previsualiserLeTest — la voie visée ; LDB 12 l.195 ; EDOC 050 l.9', () => {
  it('la visée nomme ce que jette son jeteur : la voie retenue d’un Test « de X ou de Y », ou la seule', () => {
    banc.setState({ battle: null, pendingCascade: null, travelPlan: null, scene: null, flags: {}, party: [hero('a', 50)] });
    const test = { skill: { id: 'athletisme' }, difficulty: 'intermediaire' as const, drRequis: 0 };
    const visee = (t: typeof test & { ou?: { skill: { id: string } }[] }) => previsualiserLeTest(banc.getState(), ['a'], { test: t })?.teste;
    expect([visee({ ...test, ou: [{ skill: { id: 'esquive' } }] }), visee({ ...test, skill: { id: 'esquive' } })])
      .toEqual([{ skill: { id: 'athletisme' } }, { skill: { id: 'esquive' } }]);
  });
});

describe('Test « de X ou de Y » imposé à son porteur — seules ses voies tentables s’offrent ; LDB 12 l.195 ; EDOC 050 l.9', () => {
  const porteur = (id: string, skills: unknown[]): Combatant => combattantDeTest({ id, label: id, camp: 'groupe', skills: skills as never });
  const ORIENTATION = { skill: { id: 'orientation' } };
  const SAVOIR = { skill: { id: 'savoir', spec: 'reikland' } };
  const ouvrir = (guide: Combatant, [premiere, ...ou] = [ORIENTATION, SAVOIR]) => {
    const savant = porteur('savant', [{ id: 'savoir', spec: 'reikland', advances: 40 }]);
    banc.setState({ battle: null, pendingCascade: null, travelPlan: null, scene: null, flags: {}, party: [guide, savant] });
    const test = { ...premiere, ou, difficulty: 'intermediaire' as const, drRequis: 0 };
    runFlow(banc.getState, banc.setState, testFlow(test, EMPTY_FLOW, flowFromEffects([{ type: 'setFlag', flag: 'echoue', value: true }])), 'imposé', { heroId: guide.id });
  };
  const options = () => fenetreDesParticipants(banc.getState())?.voie?.options.map((o) => o.valeur);

  it('le porteur qui n’a que l’une des voies ne se voit offrir qu’elle, et l’autre lui est refusée', () => {
    ouvrir(porteur('guide', [{ id: 'orientation', advances: 30 }]));
    const avant = testOuvert(banc.getState())!;
    expect([avant.actorId, avant.sujet, options()]).toEqual(['guide', { skill: { id: 'orientation' } }, undefined]);
    banc.getState().jetRegler('cascade', 'voie', 'savoir|reikland', idDuTest(banc.getState()));
    const apres = testOuvert(banc.getState())!;
    expect([apres.actorId, apres.sujet, apres.rollLabel]).toEqual([avant.actorId, avant.sujet, avant.rollLabel]);
  });

  it('le porteur qui a les deux voies se voit offrir les deux', () => {
    ouvrir(porteur('guide', [{ id: 'orientation', advances: 30 }, { id: 'savoir', spec: 'reikland', advances: 10 }]));
    expect(options()?.sort()).toEqual(['orientation', 'savoir|reikland']);
  });

  it('le porteur qui ne peut tenter aucune des voies échoue sans jeter ; LDB 09 l.30 ; CRB 020 l.17', () => {
    ouvrir(porteur('guide', []), [SAVOIR, { skill: { id: 'metier', spec: 'charpentier' } }]);
    expect([testOuvert(banc.getState()), banc.getState().flags]).toEqual([null, { echoue: true }]);
  });
});
