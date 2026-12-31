/** Un membre de gang dans Chroniques (MyEdO/game#7651) : un voleur rejoint un gang établi d'Altdorf, de Nuln ou d'Ubersreik,
 *  et de là seulement. DSLF 061 l.9-13 ; DSLF 067 l.15-17 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { equipesEnCampagne, mefaits, ouvrirLeTour, passerLeTour, poserFace } from '../../../src/noyau/equipes.testkit';
import { clore, confirmerLeTestDuFlow, interludeAuLieu, pratiquer } from '../../../src/noyau/interlude.testkit';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { createHero } from '../../../src/engine/character';
import { withBourseMoney } from '../../../src/engine/bourse';
import { avecObjet } from '../../../src/engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { fromBrass } from '../../../src/engine/money';
import { etablissementDeTest, lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { chroniques, contenu } from '../contenu';

const VOLEUR = 'voleur';

/** Le banc sans ses autres compagnies, dés fixés : un voleur en interlude au lieu `ici`, ses Événements tirés sans effet. */
function voleurA(ici: string): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  banc.actions.fixerLeGroupe([createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: VOLEUR, label: 'Voleur', seed: 1 })]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(chroniques))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  interludeAuLieu(banc, lieuDeTest(ici), 3);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const refus = (banc: Banc, activite: string) => refusDuChoix(banc.getState(), 'interlude', 'activite', activite, lui(banc).id)?.motif ?? null;
/** Les gangs dont le voleur est membre, par lieu, après avoir rejoint le gang `gang` du lieu `lieu`. */
function rejoindre(banc: Banc, lieu: string, gang: string): string[] {
  pratiquer(banc.getState, lui(banc).id, 'rejoindre-un-gang', { etablissement: cleDuNoeud({ lieu: lieuDeTest(lieu), etablissement: etablissementDeTest(gang) }) });
  confirmerLeTestDuFlow(banc, true, 1);
  draineCascade(banc.getState);
  return banc.getState().worldMap!.places.flatMap((p) => (p.services ?? []).filter((s) => s.membres?.some((m) => m.id === lui(banc).id)).map((s) => `${p.id}/${s.id}`));
}

describe('un membre de gang dans Chroniques (MyEdO/game#7651)', () => {
  it.each([['altdorf', 'crochets'], ['altdorf', 'poissons'], ['nuln', 'clan-havrebas'], ['ubersreik', 'gangs-du-baron'], ['ubersreik', 'clan-havrebas']])('à %s, il rejoint : %s', (lieu, gang) => {
    expect(rejoindre(voleurA(lieu), lieu, gang)).toEqual([`${lieu}/${gang}`]);
  }, 60_000);

  it('à la tête du sien à Altdorf, il envoie une équipe commettre ses méfaits en ville (MyEdO/game#7728)', () => {
    const banc = voleurA('altdorf');
    const vivres = () => ({ ...itemFromTrappingById('ration', idsDeTest)!, qty: 60 });
    banc.setState((s) => ({ party: s.party.map((h) => avecObjet(withBourseMoney(h, fromBrass(2000), idsDeTest), vivres())) }));
    pratiquer(banc.getState, lui(banc).id, 'fonder-un-gang', { batiment: 'gang' });
    clore(banc);
    ouvrirLeTour(banc, contenu.reglageDuTour!);
    passerLeTour(banc);
    expect(equipesEnCampagne(banc)).toEqual([['gangs-des-aventuriers', 2, 'altdorf']]);
    poserFace(banc, 'patrouille-routiere', lieuDeTest('altdorf'));
    for (let i = 0; i < 4; i++) passerLeTour(banc);
    expect(mefaits(banc).length).toBeGreaterThan(0);
    expect(equipesEnCampagne(banc).map(([, , lieu]) => lieu), 'une patrouille en ville ne l’en chasse pas').toEqual(['altdorf']);
  }, 120_000);

  it('une ville sans gang établi ne l’accueille pas', () => {
    expect(refus(voleurA('carroburg'), 'rejoindre-un-gang')).not.toBeNull();
  }, 60_000);
});
