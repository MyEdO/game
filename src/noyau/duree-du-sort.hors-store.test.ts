/**
 * LE DÉ DE LA DURÉE D'UN SORT à la porte (`pousserLeDeDeLaDuree`) : un seul par lancer, après le jet d'incantation, avant
 * ses effets. VDM 33 l.72 ; LRCC 23 l.81 ; #7587
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import type { Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';

const SORT = 'contact-dore';

function auCamp() {
  const [w, s] = groupeDeScenario(idsDeTest, ['sorcier', 'soldat']);
  w.spells = [...(w.spells ?? []), SORT];
  const banc = ouvrirLeBanc({ graine: 7, etat: { party: [w, s] } });
  return { banc, w, s, maintenant: banc.getState().gameTime };
}
/** Joue les étapes, le dé de la durée à `duree`, la résistance de la cible ratée ; rend leurs genres. */
const jouer = (banc: Banc, duree: number, max = 20) =>
  draineEtapes(banc.getState, max, (e) => (e.kind === 'deDuSort' ? duree : e.kind === 'testDeclenche' ? 100 : undefined)).map((e) => e.kind);
const heros = (banc: Banc, id: string) => banc.getState().party.find((c) => c.id === id)!;
const echeances = (c: Combatant) => (c.activeEffects ?? []).map((e) => e.duration);

function reussirLIncantation(banc: Banc, reussie: boolean): void {
  jeterLIncantation(banc.getState());
  const pc = incantationEnCours(banc.getState())!;
  reglerLIncantation(banc.setState, { result: { ...pc.result!, cast: reussie, sl: drFixe(7), isCritical: false, isFumble: false } });
  banc.getState().jetValider('cascade');
}

describe('le dé de la durée d’un Sort', () => {
  it('incantation réussie : le dé tombe avant l’effet, qui dure (Force Mentale) minutes par point', () => {
    const { banc, w, s, maintenant } = auCamp();
    banc.getState().incanterLeSort(w.id, SORT, s.id);
    reussirLIncantation(banc, true);
    expect(echeances(heros(banc, s.id)), 'rien avant le dé').toEqual([]);
    expect(jouer(banc, 7, 1)).toEqual(['deDuSort']);
    expect(echeances(heros(banc, s.id)), 'l’hôte reprend, son jet figé').toEqual([]);
    banc.getState().jetValider('cascade');
    expect(jouer(banc, 7)).toEqual(['testDeclenche']);
    expect(new Set(echeances(heros(banc, s.id)).map((d) => JSON.stringify(d))))
      .toEqual(new Set([JSON.stringify({ scale: 'clock', until: maintenant + w.characteristics['force-mentale'] * 7 })]));
  });

  it('incantation ratée : aucun dé de durée', () => {
    const { banc, w, s } = auCamp();
    banc.getState().incanterLeSort(w.id, SORT, s.id);
    reussirLIncantation(banc, false);
    expect(jouer(banc, 7)).not.toContain('deDuSort');
    expect(echeances(heros(banc, s.id))).toEqual([]);
  });

  it('lancer garanti d’un Effet d’auteur : le dé tombe, puis le Sort se joue', () => {
    const { banc, w, s, maintenant } = auCamp();
    jouerFlowEntier(runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: w.id } }, spell: { id: SORT }, target: { kind: 'entite', entityId: { id: s.id } }, mode: 'forcerLaReussite' } } as unknown as Flow));
    expect(jouer(banc, 3)).toEqual(['deDuSort', 'testDeclenche']);
    expect(echeances(heros(banc, s.id))[0]).toEqual({ scale: 'clock', until: maintenant + w.characteristics['force-mentale'] * 3 });
  });
});
