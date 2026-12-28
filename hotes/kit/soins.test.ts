// @vitest-environment jsdom
/** Les soins du kit sur les états validés de la maquette `soins` : le docteur dans son cabinet, les héros entre eux ; le
 *  patient, l'acte et le soin demandé se choisissent par leurs gestes. MyEdO/game#7160 */
import { expect, it } from 'vitest';
import { bouton, jet } from '../godot/cibles/propositions/sources/maquettes/elements';
import maquette from '../godot/cibles/propositions/sources/maquettes/soins';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { soins } from './soins';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const [cabinet, salle] = maquette.etats.map((e) => e.zones);
const guerison = (resultat: string | null) => jet('cascade', { libelle: 'Guérison', resultat });
type ZonesDeSoins = Partial<ZonesDeLEcran>;
const monter = (z: ZonesDeSoins) => { document.body.innerHTML = soins(z, dessins); return document.body; };
const textes = (s: string) => [...document.querySelectorAll(s)].map((e) => e.textContent!.replace(/\s+/g, ' ').trim());

it('chez le docteur : sa page nomme ses soins, chaque acte son Test et son prix, le compte et le geste qui paie', () => {
  const page = monter(cabinet);
  expect(textes('#soins > .ruban')).toEqual(['Les soins du docteur']);
  expect(textes('#soins .ligne-de-liste').map((x) => x.replace(/ /g, ''))).toEqual(['PanserlesBlessuresGuérison5/–', 'RecoudrelacuisselacéréeChirurgie15/–']);
  expect(page.querySelector('#soins .mal')!.textContent).toContain('Cuisse lacérée');
  expect(page.querySelector('#soins .paie')!.textContent).toContain('Bourse de Greta');
  expect(textes('#soins .plaque')).toEqual(['Payer et soigner']);
  expect(page.querySelector('[data-piece="praticien"]')!.textContent).toContain('Guérison 62');
});

it('chez le docteur du quartier : les autres services au rail, le sien pressé, ce que le lieu en dit au pied', () => {
  const page = monter(cabinet);
  expect(textes('#rail > .ruban')).toEqual(['Services de Teuerberg']);
  expect(textes('#rail .plaque')).toHaveLength(5);
  expect(textes('#rail .plaque.armee')).toEqual(['Guilde des Médecins']);
  expect(textes('#rail .glose')).toEqual(['On passe de l’un à l’autre sans ressortir']);
  expect(jeuDuClic(page.querySelector('#rail .plaque'))).toEqual({ type: 'frequenterLeService', args: ['quartier', 'auberge'] });
});

it('entre héros : ni docteur ni prix ; l’acte refusé n’a pas de geste et dit sa raison', () => {
  const page = monter(salle);
  expect(page.querySelector('[data-piece="praticien"], .paie, #rail')).toBeNull();
  expect(textes('#soins > .ruban')).toEqual(['Les soins']);
  expect(textes('#soins .plaque')).toEqual(['Soigner']);
  const [panser, hemorragie] = page.querySelectorAll('#soins .ligne-de-liste');
  expect(jeuDuClic(panser)).toEqual({ type: 'fenetreChoisir', args: ['infirmerie', 'acte', 'blessures'] });
  expect(jeuDuClic(hemorragie)).toBeNull();
  expect(hemorragie.outerHTML).toContain('Greta ne saigne pas.');
});

it('la case d’un autre héros le prend pour patient, le retour ferme l’infirmerie', () => {
  const page = monter(salle);
  const cases = [...page.querySelectorAll('.case-du-heros')].map((c) => jeuDuClic(c));
  expect(cases).toContainEqual({ type: 'fenetreChoisir', args: ['infirmerie', 'patient', 'aldric'] });
  expect(cases).not.toContainEqual({ type: 'fenetreChoisir', args: ['infirmerie', 'patient', 'greta'] });
  expect(jeuDuClic(page.querySelector('[data-piece="retour"]'))).toEqual({ type: 'fenetreFermer', args: ['infirmerie'] });
});

it('le soin demandé ouvre son jet et le retour qui en change ; le dé tombé, le jet seul tient le bas', () => {
  const changer = (refus: string | null) => bouton('jetAnnuler@cascade', 'Annuler', { type: 'jetAnnuler', args: ['cascade'] }, false, refus);
  const demande: ZonesDeSoins = { ...cabinet, 'fenetre.corps': [guerison(null)], 'fenetre.gestes': [changer(null)] };
  expect(jeuDuClic(monter(demande).querySelector('[data-piece="retour"]'))).toEqual({ type: 'jetAnnuler', args: ['cascade'] });
  const lance: ZonesDeSoins = { ...cabinet, 'fenetre.corps': [guerison('12')], 'fenetre.gestes': [changer('Le dé est jeté.')] };
  expect(monter(lance).querySelector('[data-piece="retour"]')).toBeNull();
});

it('se tait sans patient à l’infirmerie : un jet d’une autre fenêtre garde sa disposition', () => {
  expect(soins({ ...salle, 'soins.patient': [], 'fenetre.corps': [guerison(null)] }, dessins)).toBe('');
});
