import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { checkTriggers } from './effets/declencheurs';
import { flowFromEffects } from './monde/flow';
import { type Scene, type Trigger } from './monde/scene';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { MOIS_DE_FIXTURE } from '../engine/profilsDeVoyageDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'calendarMonths.json': MOIS_DE_FIXTURE,
  'calendarWeekdays.json': [{ id: 'jour-du-test', type: 'calendarWeekdays', label: 'Jour du test', source: { book: 'livre-de-base', page: 1 } }],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

/** Intégration : `temporalCondition` doit gater le trigger dans `checkTriggers` — il ne se déclenche
 *  qu'en étant DANS la zone ET DANS la fenêtre horaire. On observe un effet `journal` (évite la
 *  question du flag) et on pilote `gameTime` au cran près. */
const sceneWith = (trigger: Trigger): Scene => ({
  ...emptyScene('t', 5, 5, cat), ambiance: 'interieur', triggers: [trigger],
});

const spotTrigger: Trigger = {
  id: 'spot', rect: { x: 0, y: 0, w: 5, h: 5 }, once: false,
  when: { kind: 'time', window: { afterHour: 21, afterMinute: 30, beforeHour: 21, beforeMinute: 45 } },
  flow: flowFromEffects([{ type: 'journal', desc: 'TIC' }]),
};

describe('temporalCondition — intégration checkTriggers (proximité ET fenêtre horaire)', () => {
  function run(gameTime: number, partyPos = { x: 2, y: 2 }) {
    banc.setState({ scene: sceneWith(spotTrigger), partyPos, gameTime, journal: [], flags: {} });
    checkTriggers(banc.getState, banc.setState);
    return banc.getState().journal.map((e) => texteRedige(e)).join('|');
  }

  it('dans la zone mais AVANT la fenêtre (21:29) → ne se déclenche pas', () => {
    expect(run(21 * 60 + 29)).not.toContain('TIC');
  });
  it('dans la zone ET dans la fenêtre (21:35) → se déclenche', () => {
    expect(run(21 * 60 + 35)).toContain('TIC');
  });
  it('dans la fenêtre mais HORS de la zone → ne se déclenche pas', () => {
    expect(run(21 * 60 + 35, { x: 9, y: 9 })).not.toContain('TIC');
  });
  it('À la borne `before` (21:45, EXCLUSIVE) → ne se déclenche pas', () => {
    expect(run(21 * 60 + 45)).not.toContain('TIC');
  });
});

/** #803 : `Trigger.rect.z` — un trigger posé au rez (z absent/0) ne doit PAS se déclencher pour le
 *  groupe à l'étage au-dessus (même x/y), et réciproquement (patron #782 `SceneEffectZone.z`). */
const groundTrigger: Trigger = {
  id: 'ground', rect: { x: 0, y: 0, w: 5, h: 5 }, once: false,
  flow: flowFromEffects([{ type: 'journal', desc: 'REZ' }]),
};

const upperTrigger: Trigger = {
  id: 'upper', rect: { x: 0, y: 0, w: 5, h: 5, z: 1 }, once: false,
  flow: flowFromEffects([{ type: 'journal', desc: 'ETAGE' }]),
};

describe('Trigger.rect.z — étage (#803)', () => {
  function run(trigger: Trigger, partyPos: { x: number; y: number; z?: number }) {
    banc.setState({ scene: sceneWith(trigger), partyPos, journal: [], flags: {} });
    checkTriggers(banc.getState, banc.setState);
    return banc.getState().journal.map((e) => texteRedige(e)).join('|');
  }

  it('trigger au rez (z absent) + groupe au rez (z absent) → se déclenche', () => {
    expect(run(groundTrigger, { x: 2, y: 2 })).toContain('REZ');
  });

  it('trigger au rez (z:0) + groupe à l’étage 1, même x/y → ne se déclenche PAS', () => {
    expect(run(groundTrigger, { x: 2, y: 2, z: 1 })).not.toContain('REZ');
  });

  it('trigger à l’étage 1 + groupe à l’étage 1, même x/y → se déclenche', () => {
    expect(run(upperTrigger, { x: 2, y: 2, z: 1 })).toContain('ETAGE');
  });

  it('trigger à l’étage 1 + groupe au rez (z absent) → ne se déclenche PAS', () => {
    expect(run(upperTrigger, { x: 2, y: 2 })).not.toContain('ETAGE');
  });
});

describe('deux déclencheurs, une page à la fois', () => {
  const page = (id: string, once: boolean): Trigger => ({ id, rect: { x: 0, y: 0, w: 5, h: 5 }, once, flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id } }]) });
  const dialogue = (id: string) => ({ id, start: { id: 'n' }, nodes: [{ id: 'n', texte: id, choix: [{ id: 'fin', texte: 'Fin.' }] }] });

  it('le second attend la fin du premier, et s’ouvre au pas suivant', () => {
    const scene = { ...sceneWith(page('un', true)), triggers: [page('un', true), page('deux', true)], dialogues: [dialogue('un'), dialogue('deux')] } as unknown as Scene;
    banc.setState({ scene, partyPos: { x: 2, y: 2 }, journal: [], flags: {}, dialogue: null });
    const pas = () => { checkTriggers(banc.getState, banc.setState); return banc.getState().dialogue?.dialogue.id; };
    expect(pas()).toBe('un');
    banc.setState({ dialogue: null }); expect(pas()).toBe('deux');
    banc.setState({ dialogue: null }); expect(pas()).toBeUndefined();
  });
});
