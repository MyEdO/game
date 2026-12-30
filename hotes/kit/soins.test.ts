// @vitest-environment jsdom
/** Les soins du kit : le docteur dans son cabinet, les héros entre eux ; le
 *  patient, l'acte et le soin demandé se choisissent par leurs gestes. MyEdO/game#7160 */
import { expect, it } from 'vitest';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { soins } from './soins';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Jeu, Ligne, Puce, Ton } from '../../src/hote/elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
type ZonesDeSoins = Partial<ZonesDeLEcran>;
const bouton = (id: string, libelle: string, jeu: Jeu, presse = false, refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse, focus: false, detail: null, touche: null, refus });
const choix = (id: string, libelle: string, valeurs: Bouton[], type: Choix['type'] = 'choix'): Choix => ({ type, id, ton: 'neutre', libelle, focus: false, refus: null, valeurs });
const ligne = (id: string, texte: string, ton: Ton = 'neutre', detail: string | null = null): Ligne => ({ type: 'ligne', id, ton, texte, detail, touche: null });
const puce = (id: string, libelle: string, valeur: string): Puce => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail: null, jeu: null });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const guerison = (resultat: string | null): Element => ({
  type: 'jet', id: 'cascade', ton: 'neutre', qui: null, combattant: null, cible: null, libelle: 'Guérison', resultat, dr: null, verdict: null, modificateurs: [], detail: null,
});
const HEROS = [['aldric', 'Aldric'], ['greta', 'Greta Hartmann']] as const;
const groupe = HEROS.map(([id, nom]) => entite(`heros/${id}`, nom, [{ type: 'portrait', id: 'portrait', combattant: id }]));
const acte = (id: string, nom: string, exige: string, prix: string | undefined, presse: boolean, refus: string | null = null): Bouton => ({
  ...bouton(`fenetreChoisir@infirmerie#acte/${id}`, nom, { type: 'fenetreChoisir', args: ['infirmerie', 'acte', id] }, presse, refus), exige, ...(prix ? { prix } : {}),
});
/** L'infirmerie ouverte sur Greta : ses `actes`, ce que `attentes` dit d'elle, le geste qui la ferme. */
const surGreta = (actes: Bouton[], attentes: Element[], fermer: string): ZonesDeSoins => ({
  'soins.patient': [entite('greta', 'Greta Hartmann', [{ type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 8, max: 14, texte: '8 / 14' }, ...attentes])],
  'fenetre.reglages': [
    choix('fenetreChoisir@infirmerie#patient', 'Patiente', HEROS.map(([id, nom]) => bouton(`patient/${id}`, nom, { type: 'fenetreChoisir', args: ['infirmerie', 'patient', id] }, id === 'greta'))),
    choix('fenetreChoisir@infirmerie#acte', 'Acte', actes, 'liste'),
  ],
  'fenetre.gestes': [bouton('fenetreValider@infirmerie', 'Soigner', { type: 'fenetreValider', args: ['infirmerie'] }), bouton('fenetreFermer@infirmerie', fermer, { type: 'fenetreFermer', args: ['infirmerie'] })],
  'groupe.heros': groupe,
});
const cabinet: ZonesDeSoins = {
  ...surGreta(
    [acte('blessures', 'Panser les Blessures', 'Guérison', '5/–', true), acte('chirurgie', 'Recoudre la cuisse lacérée', 'Chirurgie', '15/–', false)],
    [ligne('plaie/cuisse', 'Cuisse lacérée, jambe gauche : la plaie attend d’être recousue.', 'neutre', 'Cuisse lacérée, à recoudre')], 'Retour au quartier',
  ),
  'exploration.lieu': [entite('lieu', 'Guilde des Médecins', [ligne('sous', 'Teuerberg, Bögenhafen')])],
  'fenetre.corps': [
    choix('maison/services', 'Services de Teuerberg', [['auberge', 'La Fin du Voyage'], ['taverne', 'Les Piques croisées'], ['joailliers', 'Guilde des Joailliers'], ['medecins', 'Guilde des Médecins'], ['guet', 'Caserne du Guet']]
      .map(([id, nom]) => bouton(id, nom, { type: 'frequenterLeService', args: ['quartier', id] }, id === 'medecins'))),
    ligne('maison/pied', 'On passe de l’un à l’autre sans ressortir'),
  ],
  'soins.praticien': [entite('praticien', 'Le docteur de la guilde', [ligne('soins', 'Les soins du docteur'), ligne('sous', 'Docteur en médecine · Guérison 62')])],
  'soins.compte': [puce('aPayer', 'À payer', '5/–'), puce('bourse', 'Bourse de Greta', '1 CO 3/–')],
};
const salle: ZonesDeSoins = {
  ...surGreta([acte('blessures', 'Panser les Blessures', 'Guérison', undefined, true), acte('hemorragie', 'Arrêter l’Hémorragie', 'Guérison', undefined, false, 'Greta ne saigne pas.')], [], 'Explorer'),
  'exploration.lieu': [entite('lieu', 'La Diligence', [ligne('sous', 'Auberge-relais · salle commune')])],
  'soins.soigneur': [entite('heros/aldric', 'Aldric', [ligne('test', 'Guérison')])],
};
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
