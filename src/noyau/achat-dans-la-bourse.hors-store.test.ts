/** L'achat de cargaison proposé d'office tient dans la place et dans la bourse, au port comme à la halle. MSRC 40 l.128 ; MDG 81 l.29 */
import { beforeEach, describe, expect, it } from 'vitest';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { aLaHalleDeTest, auPortDeTest, CONVOI_DE_TEST, NAVIRE_DE_TEST } from './cargaison.testkit';
import { devisDAchatEnPort } from './portFlow';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le devis de l'achat, `enc` choisi ou d'office, d'un groupe d'un seul héros qui a `gold` CO. */
const MARCHES = {
  port: { poser: auPortDeTest, devis: (enc?: number) => devisDAchatEnPort(banc.getState(), NAVIRE_DE_TEST, 'bois-mer', enc) },
  halle: { poser: aLaHalleDeTest, devis: (enc?: number) => devisDAchatDeCargaison(banc.getState(), CONVOI_DE_TEST, 'vin-eau-de-vie', enc) },
};
function propose(marche: keyof typeof MARCHES, gold: number, enc?: number) {
  const { poser, devis } = MARCHES[marche];
  poser(banc.getState, banc.setState, [tousLesHerosDeScenario(idsDeTest)[0]]);
  banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, { gold, silver: 0, brass: 0 }, idsDeTest)) }));
  const d = devis(enc);
  return [d.enc, d.estimationGold, d.refus?.motif];
}

describe('l’Encombrement proposé', () => {
  it.each([
    ['port', 'la bourse en paie une part', 125, [12, 120, undefined]],
    ['port', 'la bourse paie toute l’offre', 400, [40, 400, undefined]],
    ['halle', 'la part se paie au prix du lot partagé', 125, [11, 121, undefined]],
    ['halle', 'le lot entier se paie sans le surcoût du partage', 200, [20, 200, undefined]],
    ['halle', 'un sou de moins, et le lot se partage', 199, [18, 198, undefined]],
    ['halle', 'rien de payable au lot minimal : l’offre entière et son refus', 100, [20, 200, 'bourseSousPlancher']],
  ] as const)('%s : %s', (marche, _cas, gold, attendu) => {
    expect(propose(marche, gold)).toEqual(attendu);
  });

  it('une quantité choisie reste celle du joueur', () => {
    expect([propose('port', 125, 15)[0], propose('halle', 125, 15)[0]]).toEqual([15, 15]);
  });
});
