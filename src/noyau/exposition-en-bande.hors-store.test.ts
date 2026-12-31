/** PLUSIEURS EXPOSÉS À LA CORRUPTION AU MÊME MOMENT (MyEdO/game#7875) : hors combat, leurs Tests tiennent en une fenêtre, comme à la fin d'un
 *  combat ; un exposé seul garde la sienne. LDB 19 l.29, l.61 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { demandeLeJoueur } from '../hote/semaine';
import { fenetreADessiner } from '../hote/gestes';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { fenetreDuJeu } from './combatAuto';
import { corruptionsDues } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const HUIT_JOURS = 11520;
/** `n` héros à `fortune` Points de Chance qui portent chacun de la malepierre brute depuis le même instant, huit jours passés. */
function porteurs(n: number, fortune = 0) {
  banc.setState({ battle: null, pendingCascade: null, party: Array.from({ length: n }, (_, i) => combattantDeTest({
    id: `h${i}`, camp: 'groupe', fortune, items: [{ ...objetDeTest('malepierre-brute'), uid: `eclat-${i}` }],
  })) });
  banc.getState().avancerLHorloge(HUIT_JOURS);
}
const etape = () => banc.getState().pendingCascade?.participants[0];

describe('des exposés ensemble', () => {
  it('passent leurs Tests dans une seule fenêtre', () => {
    porteurs(3);
    expect([etape()?.kind, etape()?.participants?.map((r) => r.id), banc.getState().pendingCascade?.participants.length, corruptionsDues(banc.getState()).length])
      .toEqual(['expositionALaCorruption', ['h0', 'h1', 'h2'], 1, 3]);
  });
  it('un seul garde la sienne', () => {
    porteurs(1);
    expect([etape()?.kind, etape()?.actorId, corruptionsDues(banc.getState()).map((d) => d.heroId)]).toEqual(['expositionALaCorruption', 'h0', ['h0']]);
  });
  it.each([[1, true], [0, false]])('tous les dés tombés d’un geste, le joueur n’est demandé que s’il peut en relancer un (Chance : %i)', (fortune, attendu) => {
    porteurs(3, fortune);
    imposerLesD100(1, 99, 99);
    const gestes = () => fenetreADessiner(banc.getState())!.gestes;
    expect(gestes().find((g) => g.attendu)?.verbe).toBe('jetLancer');
    banc.getState().jetLancer('cascadeEnBande');
    expect([etape()?.participants?.map((r) => r.result?.success), demandeLeJoueur(banc.getState(), fenetreDuJeu(banc.getState())!)]).toEqual([[true, false, false], attendu]);
  });
  it('chacun a sa Chance dans la même fenêtre : la relance de l’un ne touche pas le dé de l’autre', () => {
    porteurs(2, 1);
    imposerLesD100(99, 98, 1);
    banc.getState().jetLancer('cascadeEnBande');
    const relances = () => fenetreADessiner(banc.getState())!.gestes.filter((g) => g.verbe === 'jetRelancer' && g.ouvert).map((g) => g.rangee);
    expect(relances()).toEqual(['h0', 'h1']);
    banc.getState().jetRelancer('cascadeEnBande', 'h1');
    expect([etape()?.participants?.map((r) => r.result?.roll), banc.getState().party.map((h) => h.fortune), relances()]).toEqual([[99, 1], [1, 0], ['h0']]);
  });
});
