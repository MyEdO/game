/** #6926 : la fin d'un effet actif ou d'un contrecoup d'incantation se dit par le fait `effet` (`effetActif`), au flux réel. */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { purgeAdventureEffects, purgeClockEffects } from './entretien/horloge';
import { reserveDuGroupe } from './compagnies';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { mettreALAbri } from '../engine/exposure';
import { entreeDeFait } from '../engine/faits';
import { FIN } from '../engine/journal.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { ALL_MAGIC, type ActiveEffect, type EffectSource } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const T0 = 8 * 60;
const heros = () => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' });

describe('la purge d’horloge dit la fin de chaque contrecoup et de chaque effet échu (#6926)', () => {
  it('C5 : le contrecoup puis l’effet, chacun par sa fin', () => {
    const banc = ouvrirLeBanc();
    const h = heros();
    h.activeEffects = [{ label: 'Veille (fixture)', bonus: 0, duration: { scale: 'clock', until: T0 + 10 } }];
    h.castPenalties = [{ label: 'Drain (fixture)', skill: ALL_MAGIC, mod: -10, untilTime: T0 + 10 }];
    banc.setState({ party: [h], gameTime: T0 + 11 });
    expect(purgeClockEffects(banc.getState, banc.setState).map(({ entree }) => entree)).toEqual([FIN(h, 'Drain (fixture)'), FIN(h, 'Veille (fixture)')]);
  });
});

describe('la mise à l’abri dit la fin du péril d’Exposition, une fois (CRB 037 l.57-59)', () => {
  const REGLE: EffectSource = { kind: 'regle', id: 'regle-de-la-fixture-6926' };
  const P6 = (): ActiveEffect => ({ perilDExposition: 'froid', label: 'Péril (fixture)', source: REGLE, bonus: 0, duration: { scale: 'clock', until: 100 } });

  it('C6 (a) : mettreALAbri rend la fin du péril', () => {
    const banc = ouvrirLeBanc();
    const h = heros();
    h.activeEffects = [P6()];
    expect(mettreALAbri(h, banc.getState().catalogue)).toEqual([FIN(h, 'Péril (fixture)', REGLE)]);
  });

  it('C6 (b) : à l’abri d’une scène intérieure, la purge d’horloge dit la fin du péril, une fois', () => {
    const banc = ouvrirLeBanc();
    const h = heros();
    h.activeEffects = [P6()];
    banc.setState({ party: [h], gameTime: 50, scene: { ...emptyScene('abri-de-la-fixture-6926'), ambiance: 'interieur' } });
    expect(purgeClockEffects(banc.getState, banc.setState).map(({ entree }) => entree)).toEqual([FIN(h, 'Péril (fixture)', REGLE)]);
  });
});

describe('l’ouverture de l’interlude dit la fin des effets et des contrecoups de l’aventure (LDB 23 l.207)', () => {
  it('C7 : l’effet puis le contrecoup, chacun par sa fin', () => {
    const banc = ouvrirLeBanc();
    const h = heros();
    h.activeEffects = [{ label: 'Réputation (fixture)', passive: [{ op: 'statusMod', amount: 1 }], bonus: 0, duration: { scale: 'adventure' } }];
    h.castPenalties = [{ label: 'Contrecoup (fixture)', skill: ALL_MAGIC, mod: -10, aventure: true }];
    banc.setState({ party: [h] });
    expect(purgeAdventureEffects(banc.getState, banc.setState)).toEqual([FIN(h, 'Réputation (fixture)'), FIN(h, 'Contrecoup (fixture)')]);
  });

  it('le héros de la réserve d’une autre compagnie y perd aussi les siens (Lustria 83 l.123-126)', () => {
    const banc = ouvrirLeBanc();
    const r = combattantDeTest({ id: 'r', label: 'R', camp: 'groupe' });
    r.activeEffects = [{ label: 'Présage (fixture)', bonus: 0, duration: { scale: 'adventure' } }];
    banc.setState({ party: [heros()], compagnies: [{ id: 'c1', label: 'C1', position: null, reserve: [{ heros: r }] }] } as never);
    expect(purgeAdventureEffects(banc.getState, banc.setState)).toEqual([FIN(r, 'Présage (fixture)')]);
    expect(r.activeEffects).toEqual([]);
  });

  it('un héros en réserve du groupe la connaît aussi', () => {
    const banc = ouvrirLeBanc();
    const garde = combattantDeTest({ id: 'garde', label: 'Garde', camp: 'groupe', activeEffects: [{ label: 'Réputation (fixture)', passive: [{ op: 'statusMod', amount: 1 }], bonus: 0, duration: { scale: 'adventure' } }] });
    banc.setState((s) => ({ party: [heros()], compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, reserve: [{ heros: garde, lieu: null }] } : c)) }));
    expect(purgeAdventureEffects(banc.getState, banc.setState)).toEqual([FIN(garde, 'Réputation (fixture)')]);
    expect(reserveDuGroupe(banc.getState()).map(({ heros: h }) => h.activeEffects ?? [])).toEqual([[]]);
  });
});

describe('une feuille à durée tirée en jours se dit par la durée du fait de sa pose (MDG 79 l.84)', () => {
  it('C10 : le seul fait de la pose, à sa durée en minutes', () => {
    const banc = ouvrirLeBanc();
    const h = heros();
    banc.setState({ party: [h], gameTime: T0 });
    const op = { op: 'skillDRBonus', skill: { id: 'competence-de-la-fixture-6926' }, bonus: 2 } as const;
    const feuille = { kind: 'effet', effet: { type: 'ops', on: 'groupe', label: 'Feuille (fixture)', pendantJours: 3, ops: [op] } } as unknown as Flow;
    const l0 = banc.getState().journal.length;
    jouerFlowEntier(runFlow(banc.getState, banc.setState, feuille));
    expect(banc.getState().journal.slice(l0)).toEqual([
      entreeDeFait(h, { genre: 'effet', cible: 'h', camp: 'groupe', op, valeur: 1, duree: { minutes: 3 * MINUTES_PER_DAY } }, { libelle: fixtureText('Feuille (fixture)') }),
    ]);
  });
});
