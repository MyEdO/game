/** Les secours d'un groupe à terre (`releverLeGroupe`) : ce que ses morts portaient d'utile et leur bourse passent à ses vivants, et ses
 *  gains ne vont plus aux morts (`partsDuGain`). MyEdO/game#7967 */
import { expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { BANDAGES } from '../engine/healing';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { partsDuGain } from './bourseFlow';
import { engage } from './creation/engagement.testkit';
import { CATALOGUE, ouvrirLeBancDuPlan } from './delegationDuPlan.testkit';
import type { EtatDeJeu } from './etat';
import { ecrireActeur } from './monde/combatants';
import { secoursDu } from './secours';
import { REGLAGE } from './tourDeCampagne.testkit';
import { lieuDuGroupe } from './worldMap';

const RIEN = { kind: 'sequence', etapes: [] };
/** Les secours d'un jeu : un jour chez la personne `hote`, sur la place même où le groupe de `s` est tombé. */
const secoursChez = (s: EtatDeJeu, hote: string) => {
  const { id: lieu, scene } = garanti(lieuDuGroupe(s), 'groupe', 'lieu du groupe');
  return { soins: RIEN, chaqueJour: RIEN, reveil: RIEN, lieux: [], ailleurs: { jours: 1, lieu, scene: scene.id, personne: hote, dialogue: `${hote}-reveil`, drapeau: `secouru-par-${hote}` } };
};
const reglageAux = (secours: object) => ({ ...REGLAGE, secours }) as unknown as EtatDeJeu['reglageDuTour'];

it('le mort laisse ses bandages et sa bourse aux siens, et n’a plus de part à un gain', () => {
  const { banc, heros } = ouvrirLeBancDuPlan(0, false, false, CATALOGUE);
  const { getState: g, setState } = banc;
  setState({ tailleDuGroupe: 2, reglageDuTour: reglageAux(secoursChez(g(), 'asa')) } as never);
  g().recruterLeHeros(engage('a2'));
  const bandages = garanti(itemFromTrappingById(BANDAGES, idsDeTest, undefined, undefined, CATALOGUE), BANDAGES, 'objet');
  const bourse = (brass: number) => ({ gold: 0, silver: 0, brass });
  setState((s) => ecrireActeur(s, ['a1', 'a2'], (h) => ({ ...withBourseMoney({ ...h, items: [] }, bourse(0), idsDeTest), wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] }) as never));
  setState((s) => ecrireActeur(s, ['a2'], (h) => { const riche = withBourseMoney(h, bourse(9), idsDeTest); return { ...riche, dead: true, items: [...riche.items ?? [], { ...bandages, uid: 'b' }] }; }));
  expect(partsDuGain(g(), bourse(10))).toEqual({ a1: expect.objectContaining({}) });
  g().releverLeGroupe();
  expect(['a1', 'a2'].map((id) => [toBrass(bourseOf(heros(id))), (heros(id).items ?? []).some((i) => i.uid === 'b')])).toEqual([[9, true], [0, false]]);
});

it('un groupe à terre est soigné, porté à l’abri de ce lieu, sinon à celui d’ailleurs, y passe ses jours et se réveille ; un mourant choisit son Destin avant qu’on vienne', () => {
  const { banc: { getState: g, setState } } = ouvrirLeBancDuPlan(0, false, false, CATALOGUE);
  const temps = (nom: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag: nom } });
  const secours = { ...secoursChez(g(), 'asa'), soins: temps('soigne'), chaqueJour: temps('un-jour'), reveil: temps('reveille') };
  const { lieu, scene } = secours.ailleurs;
  setState({ reglageDuTour: reglageAux(secours), party: g().party.slice(0, 1).map((h) => ({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] })) } as never);
  const chez = (hote: string, jours: number) => ({
    kind: 'sequence', etapes: [
      temps('soigne'), { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu } } }] } }, { kind: 'effet', effet: { type: 'transition', scene: { id: scene } } },
      ...Array.from({ length: jours }, () => temps('un-jour')), temps('reveille'), temps(`secouru-par-${hote}`), { kind: 'effet', effet: { type: 'startDialogue', dialogue: { id: `${hote}-reveil` }, speakerId: { id: hote } } },
    ],
  });
  expect(secoursDu(g())).toEqual(chez('asa', 1));
  setState({ reglageDuTour: reglageAux({ ...secours, lieux: [{ pour: [lieu], ...secours.ailleurs, jours: 3, personne: 'oda', dialogue: 'oda-reveil', drapeau: 'secouru-par-oda' }] }) } as never);
  expect(secoursDu(g())).toEqual(chez('oda', 3));
  setState((s) => ({ party: s.party.map((h) => ({ ...h, mortEnSuspens: { cause: { genre: 'effet' }, auteur: null } })) }) as never);
  expect(secoursDu(g())).toBeNull();
});
