import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { previsualiserLeTest, runFlow } from './combatEffects';
import { testFlow } from './monde/flow';
import { fenetreDesParticipants } from './cascade';
import { testValue } from '../engine/skills';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';

const source = { book: 'livre-de-base', page: 119 };
const cat = catalogueDeTest({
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
    id, name: id, label: id, kind: 'heros',
    characteristics: { ...CHARS, agilite },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }], talents: [], items: [], psychState: [], engagedWith: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant;
}

describe('openSkillTest — candidats', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {} });
  });

  it('un Inconscient ne se porte pas candidat (LDB 16 l.113)', () => {
    const ko = hero('ko', 70, { conditions: [{ id: 'inconscient', value: 1 }] } as unknown as Partial<Combatant>);
    banc.setState({ party: [ko, hero('a', 50), hero('b', 40)] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    expect(pt.actorId).toBe('a');
    expect(candidatsDuTest(banc.getState()).map((c) => c.id), 'l’Inconscient n’est pas candidat').toEqual(['a', 'b']);
  });
});

describe('previsualiserLeTest — la voie visée ; LDB 12 l.195 ; EDOC 08 l.27', () => {
  it('la visée nomme ce que jette son jeteur : la voie retenue d’un Test « de X ou de Y », ou la seule', () => {
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {}, party: [hero('a', 50)] });
    const test = { skill: { id: 'athletisme' }, difficulty: 'intermediaire' as const, requireSL: 0 };
    const visee = (t: typeof test & { ou?: { skill: { id: string } }[] }) => previsualiserLeTest(banc.getState(), ['a'], { test: t })?.teste;
    expect([visee({ ...test, ou: [{ skill: { id: 'esquive' } }] }), visee({ ...test, skill: { id: 'esquive' } })])
      .toEqual([{ skill: { id: 'athletisme' } }, { skill: { id: 'esquive' } }]);
  });
});

describe('Test « de X ou de Y » imposé à son porteur — seules ses voies tentables s’offrent ; LDB 12 l.195 ; EDOC 08 l.27', () => {
  const porteur = (id: string, skills: unknown[]): Combatant => combattantDeTest({ id, label: id, kind: 'heros', skills: skills as never });
  const ORIENTATION = { skill: { id: 'orientation' } };
  const SAVOIR = { skill: { id: 'savoir', spec: 'reikland' } };
  const ouvrir = (guide: Combatant, [premiere, ...ou] = [ORIENTATION, SAVOIR]) => {
    const savant = porteur('savant', [{ id: 'savoir', spec: 'reikland', advances: 40 }]);
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {}, party: [guide, savant] });
    const test = { ...premiere, ou, difficulty: 'intermediaire' as const, requireSL: 0 };
    runFlow(banc.getState, banc.setState, testFlow(test, EMPTY_FLOW, EMPTY_FLOW), 'imposé', undefined, { heroId: guide.id });
  };
  const options = () => fenetreDesParticipants(banc.getState())?.voie?.options.map((o) => o.valeur);

  it('le porteur qui n’a que l’une des voies ne se voit offrir qu’elle, et l’autre lui est refusée', () => {
    ouvrir(porteur('guide', [{ id: 'orientation', advances: 30 }]));
    const avant = banc.getState().pendingTest!;
    expect([avant.actorId, avant.sujet, options()]).toEqual(['guide', { skill: { id: 'orientation' } }, undefined]);
    banc.getState().jetRegler('test', 'voie', 'savoir|reikland');
    const apres = banc.getState().pendingTest!;
    expect([apres.actorId, apres.sujet, apres.skill]).toEqual([avant.actorId, avant.sujet, avant.skill]);
  });

  it('le porteur qui a les deux voies se voit offrir les deux', () => {
    ouvrir(porteur('guide', [{ id: 'orientation', advances: 30 }, { id: 'savoir', spec: 'reikland', advances: 10 }]));
    expect(options()?.sort()).toEqual(['orientation', 'savoir|reikland']);
  });

  it('le porteur qui ne peut tenter aucune des voies subit le Test sur celle de sa plus forte chance, sans voie offerte', () => {
    const guide = porteur('guide', []);
    const charpentier = { skill: { id: 'metier', spec: 'charpentier' } };
    ouvrir(guide, [SAVOIR, charpentier]);
    const forte = testValue(guide, charpentier, undefined, cat) > testValue(guide, SAVOIR, undefined, cat) ? charpentier : SAVOIR;
    const pt = banc.getState().pendingTest!;
    expect([pt.actorId, pt.sujet, options()]).toEqual(['guide', forte, undefined]);
  });
});
