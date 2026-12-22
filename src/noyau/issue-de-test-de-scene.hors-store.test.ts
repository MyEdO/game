/**
 * L'issue d'un Test de scène traverse son Flow : la branche ouverte par le Test, l'étape de choix qu'elle ouvre et la
 * clôture qui porte la suite la gardent, sauvegarde relue comprise. LDB 12 l.127
 */
import { describe, expect, it } from 'vitest';
import type { FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { runFlow } from './combatEffects';
import { testFlow } from './monde/flow';
import { chargerLaSave, snapshotSave } from './persistance/save';

const marque = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const lit = (nom: string): Flow => ({
  kind: 'sequence', etapes: [
    { kind: 'si', condition: { kind: 'maladresse' }, alors: marque(`${nom}-maladresse`) },
    { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -2 }, alors: marque(`${nom}-dr`) },
  ],
});
const ECHEC: Flow = { kind: 'sequence', etapes: [lit('branche'), { kind: 'choix', invite: 'Continuer', oui: lit('choix') }, lit('cloture')] };

describe('l’issue d’un Test de scène', () => {
  it.each([
    [66, ['branche-dr', 'branche-maladresse', 'choix-dr', 'choix-maladresse', 'cloture-dr', 'cloture-maladresse']],
    [65, ['branche-dr', 'choix-dr', 'cloture-dr']],
  ])('un %i raté : branche, choix et clôture relus de la sauvegarde lisent la même issue', (d100, attendus) => {
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [combattantDeTest({ id: 'a', label: 'a', kind: 'heros', characteristics: { dexterite: 40 } })] } });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, ECHEC));
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', d100);
    banc.getState().jetValider('test');
    const cascade = banc.getState().pendingCascade;
    expect(cascade?.participants[cascade.cursor]?.kind).toBe('choixDeFlux');
    banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(banc.getState(), 'x')))).etat);
    avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    expect(Object.keys(banc.getState().flags).sort()).toEqual(attendus);
  });
});
