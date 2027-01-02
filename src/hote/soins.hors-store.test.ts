/** L'infirmerie ouverte, projetée à l'écran : le patient et ses plaies, le praticien, chaque acte à ce qu'il exige et à son
 *  tarif, le compte de l'acte choisi (`infirmerieEnVue`). LDB 09 l.256-269, LDB 10 l.182, LDB 75 l.19. MyEdO/game#7160 */
import { expect, it } from 'vitest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import type { MedicNpc } from '../noyau/acteDeSoin';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { verserEnBourse } from '../noyau/bourse.testkit';
import { heroDuDuel } from '../noyau/combatDeTest.testkit';
import { ouvrirLeMedecin } from '../noyau/medicFlow';
import { zonesDeLEcran } from './ecran/ensemble';
import type { Choix, Element } from './elements';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';

const DOCTEUR: MedicNpc = {
  id: 'docteur', label: nomDe({ id: 'docteur', label: 'Docteur' }), skill: { id: 'guerison', value: 62 }, intBonus: 4,
  acts: [{ act: 'blessures', montant: { gold: 0, silver: 5, brass: 0 } }, { act: 'chirurgie', montant: { gold: 0, silver: 15, brass: 0 } }],
};
/** Un héros blessé, une cuisse à recoudre, son compagnon qui possède Guérison, chacun 1 CO en bourse ; l'infirmerie ouverte sur lui, chez `praticien` s'il y en a un. */
function chevet(praticien?: MedicNpc) {
  const banc = ouvrirLeBanc();
  const compagnon: Combatant = { ...heroDuDuel(), skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] };
  const patient: Combatant = { ...heroDuDuel(), wounds: blessuresDeBase(14, 8), traumas: [{ uid: 'cuisse', label: 'Cuisse lacérée', location: 'jambeG', needsSurgery: true }] };
  banc.setState({ mode: 'exploration', battle: null, party: [patient, compagnon] });
  for (const h of [patient, compagnon]) verserEnBourse(banc.getState, banc.setState, h.id, { gold: 1, silver: 0, brass: 0 });
  ouvrirLeMedecin(banc.getState, banc.setState, patient.id, praticien);
  const etat = banc.getState();
  return { patient: etat.party[0], zones: zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []) };
}
const actes = (reglages: Element[]) => (reglages.find((g) => g.id === 'fenetreChoisir@infirmerie#acte') as Choix).valeurs;

it('chez un praticien : son Test, la plaie du patient et ce qui l’attend, chaque acte tarifé, le compte de l’acte choisi', () => {
  const { patient, zones } = chevet(DOCTEUR);
  const [malade] = zones['soins.patient']!, [docteur] = zones['soins.praticien']!;
  expect(malade.id).toBe(patient.id);
  expect(malade.elements).toEqual([
    expect.objectContaining({ type: 'jauge', id: 'blessures', courant: patient.wounds.current, max: patient.wounds.max }),
    expect.objectContaining({ id: `plaie/${patient.traumas![0].uid}`, texte: expect.stringContaining('Cuisse lacérée'), detail: expect.stringContaining('Cuisse lacérée') }),
  ]);
  expect(docteur).toMatchObject({ nom: 'Docteur', elements: [{ id: 'soins' }, { id: 'sous', texte: expect.stringContaining('62') }] });
  expect(actes(zones['fenetre.reglages']).filter((b) => b.prix).map((b) => [b.dessin, b.exige, b.prix])).toEqual([
    ['journal/soin', 'Guérison', '5/–'], ['medical/scalpel', 'Chirurgie', '15/–'],
  ]);
  expect(zones['soins.compte']).toEqual([expect.objectContaining({ id: 'aPayer', valeur: '5/–' }), expect.objectContaining({ id: 'bourse' })]);
});

it('entre héros : ni praticien, ni tarif, ni compte', () => {
  const { zones } = chevet();
  expect([zones['soins.praticien'], zones['soins.compte']]).toEqual([[], []]);
  expect(actes(zones['fenetre.reglages']).some((b) => b.prix)).toBe(false);
});

it('sans infirmerie ouverte, aucune zone de soins', () => {
  const etat = ouvrirLeBanc().getState();
  expect(zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), null, null, null, [])['soins.patient']).toBeUndefined();
});
