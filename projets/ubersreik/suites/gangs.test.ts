/** Un membre de gang à Ubersreik (MyEdO/game#7651) : du Quartier des Marchands, un voleur rejoint au choix chacun des trois
 *  gangs de la ville ; il vole aussi dans un bourg du duché, où nul Guet ne veille, et non dans une ruine.
 *  DSLF 061 l.9-13 ; DSLF 084 l.13-33 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { draineCascade, poseSansEffet, poseSurDeNonTombe } from '../../../src/noyau/cascade.testkit';
import { estDetention } from '../../../src/noyau/compagnies';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { confirmerLeTestDuFlow, interludeAuLieu, pratiquer } from '../../../src/noyau/interlude.testkit';
import { MINUTES_PER_DAY } from '../../../src/engine/clock';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { applyEffects } from '../../../src/noyau/effets/effets';
import { poserLesDes } from '../../../src/engine/desDesTests.testkit';
import { premierTour } from '../../../src/noyau/tourDeCampagne/reglage';
import { createHero } from '../../../src/engine/character';
import { etablissementDeTest, lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { contenu, ubersreik } from '../contenu';

const VOLEUR = 'voleur';
/** La face de « Promené avec une pancarte », peine Modérée sans geôle. */
const PANCARTE = 9;

/** Le banc sans ses autres compagnies, dés fixés : un voleur, Escamotage et Crochetage appris, en interlude au lieu `ici`, ses Événements tirés sans effet. */
function voleurA(ici: string): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  const voleur = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: VOLEUR, label: 'Voleur', seed: 1 });
  for (const id of ['escamotage', 'crochetage'] as const) if (!voleur.skills.some((s) => s.id === id)) voleur.skills.push({ id, characteristic: 'dexterite', advances: 10 });
  banc.actions.fixerLeGroupe([voleur]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(ubersreik))).toBeNull();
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

describe('un membre de gang à Ubersreik (MyEdO/game#7651)', () => {
  it.each([['dunkelfeucht', 'gangs-du-baron'], ['artisans', 'clan-havrebas'], ['teubrucke', 'doigts-crochus']])('de n’importe quel quartier, il rejoint le gang de %s', (lieu, gang) => {
    expect(rejoindre(voleurA('marchands'), lieu, gang)).toEqual([`${lieu}/${gang}`]);
  }, 60_000);

  it('hors de la ville, aucun gang ne l’accueille', () => {
    expect(refus(voleurA('buchendorf'), 'rejoindre-un-gang')).not.toBeNull();
  }, 60_000);

  it('un bourg sans Guet se vole, et personne ne voit même un vol manqué ; un lieu inhabité n’a rien à voler', () => {
    const banc = voleurA('buchendorf');
    expect(['vol-a-la-tire', 'extorsion', 'cambriolage', 'grand-larcin'].map((id) => refus(banc, id))).toEqual([null, null, null, null]);
    pratiquer(banc.getState, lui(banc).id, 'cambriolage');
    confirmerLeTestDuFlow(banc, false, -1);
    draineCascade(banc.getState, 50, poseSurDeNonTombe(10));
    expect([lui(banc).casier?.gravite, banc.getState().detenus]).toEqual([undefined, []]);
    expect(refus(voleurA('taubeberg'), 'cambriolage')).not.toBeNull();
  }, 60_000);

  it('le dernier héros libre, pris pour un délit Modéré, passe du poste à la prison, puis à son procès, et la partie continue', () => {
    const banc = voleurA('marktplatz');
    banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 7658) }));
    poserLesDes({ charme: 1, divertissement: 1, commandement: 1 });
    const { id } = lui(banc);
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: id, ops: [
      { op: 'delit', gravite: 'modere', flagrant: true }, { op: 'rangeeDeTable', table: { id: 'justice-du-lieu' }, value: 1 },
    ] }], undefined, undefined, { heroId: id });
    draineCascade(banc.getState, 50, poseSansEffet);
    const { avancerLHorloge } = banc.getState();
    const apres = (jours: number) => {
      lesDesA(PANCARTE, 1, () => {
        avancerLHorloge(jours * MINUTES_PER_DAY);
        draineCascade(banc.getState, 50, poseSansEffet);
      });
      const s = banc.getState();
      return [s.party.map((h) => h.id), s.detenus.filter(estDetention).map((d) => [d.heros.id, d.geole]), s.partyWiped ?? false];
    };
    expect([apres(0), apres(1), apres(6)]).toEqual([[[], [[id, 'poste']], false], [[], [[id, 'prison']], false], [[id], [], false]]);
    expect(lui(banc).casier?.gravite).toBeUndefined();
  }, 60_000);
});
