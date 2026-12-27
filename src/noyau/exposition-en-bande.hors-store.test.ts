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

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const HUIT_JOURS = 11520;
/** `n` héros à `fortune` Points de Chance qui portent chacun de la malepierre brute depuis le même instant, huit jours passés. */
function porteurs(n: number, fortune = 0) {
  banc.setState({ battle: null, pendingCascade: null, party: Array.from({ length: n }, (_, i) => combattantDeTest({
    id: `h${i}`, kind: 'heros', fortune, items: [{ ...objetDeTest('malepierre-brute'), uid: `eclat-${i}` }],
  })) });
  banc.getState().avancerLHorloge(HUIT_JOURS);
}
const etape = () => banc.getState().pendingCascade?.participants[0];

describe('des exposés ensemble', () => {
  it('passent leurs Tests dans une seule fenêtre', () => {
    porteurs(3);
    expect([etape()?.kind, etape()?.participants?.map((r) => r.id), banc.getState().pendingCascade?.participants.length, banc.getState().pendingCorruption, banc.getState().corruptionQueue])
      .toEqual(['expositionALaCorruption', ['h0', 'h1', 'h2'], 1, null, []]);
  });
  it('un seul garde la sienne', () => {
    porteurs(1);
    expect([banc.getState().pendingCorruption?.heroId, banc.getState().pendingCascade]).toEqual(['h0', null]);
  });
  it.each([[1, true], [0, false]])('tous les dés tombés d’un geste, le joueur n’est demandé que s’il peut en relancer un (Chance : %i)', (fortune, attendu) => {
    porteurs(3, fortune);
    imposerLesD100(1, 99, 99);
    const gestes = () => fenetreADessiner(banc.getState())!.gestes;
    const lancer = gestes().find((g) => g.attendu)!;
    expect(lancer.verbe).toBe('jetLancer');
    banc.getState().jetLancer(...(lancer.arguments as unknown as Parameters<ReturnType<Banc['getState']>['jetLancer']>));
    console.log('ZZ', JSON.stringify(gestes().map((g) => [g.cle, g.libelle, g.arguments, g.attendu, g.ouvert, g.raison])));
    expect([etape()?.participants?.map((r) => r.result?.success), demandeLeJoueur(banc.getState(), fenetreDuJeu(banc.getState())!)]).toEqual([[true, false, false], attendu]);
  });
});
