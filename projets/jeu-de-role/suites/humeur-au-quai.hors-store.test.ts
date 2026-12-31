/** Les offrandes de Frère Aldo au quai de Salzenmund, jouées sur la campagne livrée. MDG 79 l.7 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { beforeEach, expect, it } from 'vitest';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { tousLesHerosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { campagnes } from '../campagnes';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { verserEnBourse } from '../../../src/noyau/bourse.testkit';
import { ouvrirDialogue } from '../../../src/noyau/dialogue';
import { texteRedige } from '../../../src/hote/journal.testkit';
import { moralDeTest } from '../../../src/engine/moralDeTest.testkit';

const LOUP = campagnes.find((c) => c.id === 'loup-et-saumure')!;
const quai = paquetDuJeu(LOUP).scenes.find((s) => s.dialogues.some((d) => d.id === 'dlg-aldo'))!;
let banc: Banc;
const redige = () => banc.getState().journal.map(texteRedige).join('\n');
beforeEach(() => {
  banc = ouvrirLeBanc({ etat: { party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) } });
  expect(poserLaCampagne(banc.getState, campagneDuJeu(LOUP), quai.id)).toBeNull();
});

const get = () => banc.getState();
const offrir = (reponse: string): void => {
  const dialogue = get().scene!.dialogues.find((d) => d.id === 'dlg-aldo')!;
  banc.setState({ dialogue: ouvrirDialogue(get(), dialogue) });
  get().fenetreChoisir('dialogue', 'reponse', reponse);
  draineCascade(get);
};
const score = () => get().vessel!.jauges?.['humeur-de-manann']?.score ?? 0;

it('une offrande déplace l’Humeur ; la même une seconde fois ne change rien, et le journal le dit', () => {
  verserEnBourse(get, banc.setState, get().party[0].id, { gold: 200, silver: 0, brass: 0 });
  banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', label: 'Le Grimm', jauges: moralDeTest() } });
  offrir('faire-sacrifice-moyen');
  const apres = score();
  expect(apres).toBeGreaterThanOrEqual(6);
  expect(redige()).toContain(`Humeur de Manann +${apres} (${apres})`);
  offrir('faire-sacrifice-moyen');
  expect(score()).toBe(apres);
  expect(redige()).toContain('ne joue qu’une fois, sans effet');
  offrir('faire-petit-sacrifice');
  expect(score()).toBe(apres);
  expect(redige()).toContain('un effet au moins aussi fort compte déjà');
});
