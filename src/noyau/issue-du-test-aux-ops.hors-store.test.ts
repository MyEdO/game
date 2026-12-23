/**
 * Les ops d'un Test de Psychologie ou d'une sanction de taverne reçoivent l'issue de CE Test : Maladresse sur un double
 * raté, jamais sur un raté simple. LDB 12 l.127
 */
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { createHero } from '../engine/character';
import { evalCondition } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import * as moteur from '../engine/ops';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { openRoundStartPsych } from './combatFlow';
import { openScriptedPsych } from './encounterPsychFlow';
import { catalogueDeTaverne, TORCHON_DE_FIXTURE } from './torchonDeFixture.testkit';

let appliquerLesOps: MockInstance<typeof moteur.appliquerLesOps>;
beforeEach(() => { appliquerLesOps = vi.spyOn(moteur, 'appliquerLesOps'); });

/** La Condition de fixture `si maladresse`, lue sous le contexte que les ops `op` ont reçu, et leur DR. */
function lueParLesOps(op: string): { maladresse: boolean; echec: boolean } {
  const { issue } = garanti(appliquerLesOps.mock.calls.find(([, ops]) => ops.some((o) => o.op === op)), op, 'ops jouées')[2];
  return { maladresse: evalCondition({ kind: 'maladresse' }, { flags: {}, gameTime: 0, issue }), echec: (issue?.sl ?? 0) < 0 };
}

/** Joue la rangée ou l'étape courante au d100 `d100`. */
const jouerTout = (banc: Banc, d100: number) => draineEtapes(banc.getState, 20, () => d100);
const heros = () => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  h.characteristics['force-mentale'] = 20;
  return h;
};

describe.each([[88, true], [87, false]])('raté à %i', (d100, maladresse) => {
  it('Psychologie de rencontre', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    const h = heros();
    banc.setState({ party: [h], pendingCascade: null, battle: null });
    openScriptedPsych(banc.getState, banc.setState, 'terreur', 1, 'Un spectre hurlant', [h]);
    jouerTout(banc, d100);
    expect(lueParLesOps('condition')).toEqual({ maladresse, echec: true });
  });

  it('Psychologie de combat', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    banc.setState({ party: [heros()] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const [H, E] = [b.combatants.find((c) => c.kind === 'heros')!, b.combatants.find((c) => c.kind === 'ennemi')!];
    for (const c of b.combatants) { if (c.id !== H.id && c.id !== E.id) c.dead = true; }
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 };
    for (const c of [H, E]) Object.assign(c, { size: 'moyenne', causesPeur: undefined, causesTerreur: undefined, psychState: [], psychTraits: [] });
    E.size = 'enorme';
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id) }, pendingCascade: null });
    appliquerLesOps.mockClear();
    openRoundStartPsych(banc.getState, banc.setState);
    const pc = banc.getState().pendingCascade!;
    const rangee = pc.participants[pc.cursor].participants!.find((p) => p.id === H.id)!;
    banc.getState().jetLancer('cascadeEnBande', rangee.id);
    banc.getState().jetImposerLeResultat('cascadeEnBande', d100, rangee.id);
    banc.getState().jetValider('cascade');
    expect(lueParLesOps('condition')).toEqual({ maladresse, echec: true });
  });

  it('sanction de taverne', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDeTaverne(), desFixes: true });
    const h = combattantDeTest({ id: 's0', label: 'Siège 0', kind: 'heros', characteristics: { endurance: 20 } });
    banc.setState({ battle: null, party: [h], pendingCascade: null, sequence: null });
    banc.getState().jouerALaTaverne(h.id, { gameId: TORCHON_DE_FIXTURE.id, opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    const jouee = draineEtapes(banc.getState, 10, (etape, rangee) => (
      etape.kind === 'taverneBoisson' ? d100 : rangee?.id.startsWith('danseur-') ? 1 : 100));
    expect(jouee.some((e) => e.kind === 'taverneBoisson'), 'prémisse : la chope s’ouvre').toBe(true);
    expect(lueParLesOps('intoxicate')).toEqual({ maladresse, echec: true });
  });
});
