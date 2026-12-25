// @vitest-environment jsdom
/** Le lieu où le groupe se tient, aux rôles des maquettes validées `interlude-interlude-en-ville` et `arrivee-*`
 *  (`hotes/godot/cibles/validees.json`) : ce qu'on fait sur place, les départs, le journal. MyEdO/game#7025 */
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Ligne } from '../../src/hote/elements';
import type { DessinsDeLHote } from './elements';
import { lieuOuvert, type PagesDuLieu } from './lieuOuvert';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const ligne = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const bouton = (id: string, libelle: string, verbe: string, refus: string | null = null): Bouton =>
  ({ type: 'bouton', id, libelle, jeu: { type: verbe, args: [id] } as Bouton['jeu'], presse: false, focus: false, detail: null, touche: null, refus });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, nom, ton: 'neutre', elements });
const trajet = (id: string, nom: string, distance: string, modes: Bouton[]) =>
  entite(`trajet/${id}`, nom, [{ type: 'choix', id, ton: 'neutre', focus: false, refus: null, libelle: distance, valeurs: modes }]);
const service = entite('service/halle', 'La halle', [
  { type: 'icone', id: 'icone', icone: 'repos/chope' }, ligne('accueil', 'Du travail pour qui en veut.'),
  entite('offre/garde', 'Garder la halle', [bouton('prendre', 'Prendre', 'prendreLOffre')]),
]);

const poser = (corps: Element[], o: PagesDuLieu = {}) => {
  const page = document.createElement('main');
  page.innerHTML = lieuOuvert({
    'fenetre.titre': [ligne('titre', 'Le bourg')], 'fenetre.corps': [ligne('lieu/date', '3 Jahrdrung'), ...corps],
    'fenetre.gestes': [bouton('sortir', 'Explorer', 'fenetreFermer')], 'groupe.heros': [], 'carnet.titre': [], 'journal.lignes': [ligne('journal/0', 'Il pleut.')],
  }, dessins, { surface: '<svg data-carte></svg>', ...o });
  return page;
};

describe('lieuOuvert', () => {
  it('chaque offre d’un service s’ouvre d’un bouton à son nom, sans se prendre d’ici', () => {
    const page = poser([service]);
    const annonce = page.querySelector<HTMLElement>('[data-id="service/halle"] button')!;
    expect([annonce.textContent!.trim(), annonce.dataset.tableau, annonce.dataset.annonce]).toEqual(['Garder la halle', 'service/halle', 'offre/garde']);
    expect(page.querySelector('[data-jeu*="prendreLOffre"]')).toBeNull();
    expect(page.querySelector('[data-id="service/halle"]')!.textContent).toContain('Du travail pour qui en veut.');
  });

  it('les départs fermés de la même raison ne disent qu’elle, une fois ; un départ ouvert montre les modes de chacun, le fermé à sa raison', () => {
    const fermes = poser([trajet('a', 'Le port', '2 km', [bouton('pied', 'À pied', 'partirEnVoyage', 'La herse est baissée.')]), trajet('b', 'Le moulin', '4 km', [bouton('pied', 'À pied', 'partirEnVoyage', 'La herse est baissée.')])]);
    expect(fermes.textContent!.split('La herse est baissée.')).toHaveLength(2);
    expect(fermes.querySelector('[data-jeu*="partirEnVoyage"]')).toBeNull();
    const ouverts = poser([trajet('a', 'Le port', '2 km', [bouton('pied', 'À pied', 'partirEnVoyage')]), trajet('b', 'Le moulin', '4 km', [bouton('pied', 'À pied', 'partirEnVoyage', 'La herse est baissée.')])]);
    expect([...ouverts.querySelectorAll<HTMLButtonElement>('[data-id="pied"]')].map((b) => [b.disabled, b.hasAttribute('data-jeu')])).toEqual([[false, true], [true, false]]);
    expect([...ouverts.querySelectorAll('[data-entite] > .rang > .qui')].map((q) => q.textContent!.includes('Le port') || q.textContent!.includes('Le moulin')), 'l’entité à son rang, dont les gestes passent sous le nom (MyEdO/game#7392)').toEqual([true, true]);
  });

  it('le rôle de marche de chaque membre se dit sous son nom et se déplie sur ceux qui s’offrent, les Compétences à pratiquer sous leur titre', () => {
    const choix = (id: string, libelle: string, valeurs: Bouton[]): Element => ({ type: 'choix', id, ton: 'neutre', focus: false, refus: null, libelle, valeurs });
    const page = poser([entite('marche/hilda', 'Hilda', [
      choix('role', 'Au mieux : Guet', [bouton('au-mieux', 'Au mieux : Guet', 'affecterAuRoleDeMarche'), bouton('camp', 'Monter un camp', 'affecterAuRoleDeMarche', 'Exténuée.')]),
      choix('pratique', 'Pratiquer une Compétence', [bouton('calme', 'Calme', 'affecterAuRoleDeMarche')]),
    ])]);
    const role = page.querySelector<HTMLElement>('details[data-id="marche/hilda"]')!;
    expect(['Hilda', 'Au mieux : Guet'].every((x) => role.querySelector('summary')!.textContent!.includes(x))).toBe(true);
    expect([...role.querySelectorAll<HTMLButtonElement>('[data-element="bouton"]')].map((b) => [b.textContent!.trim(), b.disabled]))
      .toEqual([['Au mieux : Guet', false], ['Monter un camp', true], ['Calme', false]]);
    expect(role.textContent).toContain('Pratiquer une Compétence');
  });

  it('une compagnie du lieu porte son premier geste au bout de sa rangée, les autres dessous', () => {
    const compagnie = (id: string, ...gestes: string[]) => entite(`compagnie/${id}`, id, gestes.map((g) => bouton(g, g, 'fenetreChoisir')));
    const page = poser([compagnie('seule', 'rejoindre'), compagnie('bavarde', 'rejoindre', 'acheter', 'vendre')]);
    const lus = (id: string, ou: string) => [...page.querySelectorAll(`[data-id="compagnie/${id}"] ${ou} button`)].map((b) => b.getAttribute('data-id'));
    expect([lus('seule', '.rang'), lus('seule', '.gestes')]).toEqual([['rejoindre'], []]);
    expect([lus('bavarde', '.rang'), lus('bavarde', '.gestes')]).toEqual([['rejoindre'], ['acheter', 'vendre']]);
  });

  it('qui parle au lieu dit pour qui, puis ce qu’il offre, et chaque geste ce qu’il engage', () => {
    const page = poser([entite('porteParole/capitaine', 'Officier', [ligne('role', 'Garnison'), ligne('parole', 'Que voulez-vous ?'), bouton('sommer', 'Sommer', 'fenetreChoisir'), ligne('sommer/note', 'Ses hommes partent.')])]);
    const lui = page.querySelector('[data-id="porteParole/capitaine"]')!;
    expect([lui.querySelector('.rang')!.textContent!.trim(), lui.querySelector('.rang button')]).toEqual([expect.stringMatching(/Officier\s*Garnison$/), null]);
    expect(lui.textContent!.indexOf('Que voulez-vous')).toBeLessThan(lui.textContent!.indexOf('Sommer'));
    expect(lui.querySelector('.gestes')!.textContent).toContain('Ses hommes partent.');
  });

  it('qui attend une réponse passe avant tout le reste, sinon après les services', () => {
    const capitaine = entite('porteParole/capitaine', 'Officier', [ligne('role', 'Garnison'), ligne('parole', 'Que voulez-vous ?'), bouton('sommer', 'Sommer', 'fenetreChoisir')]);
    const places = (ton: Entite['ton']) => {
      const texte = poser([service, { ...capitaine, ton }], { gestes: '<button>Tenir le lieu</button>' }).querySelector('.sur-place')!.textContent!;
      return ['Officier', 'Tenir le lieu', 'La halle'].sort((a, b) => texte.indexOf(a) - texte.indexOf(b));
    };
    expect([places('alerte'), places('neutre')]).toEqual([['Officier', 'Tenir le lieu', 'La halle'], ['Tenir le lieu', 'La halle', 'Officier']]);
    expect(poser([capitaine]).textContent, 'il y a quelqu’un').not.toContain('Aucun service');
  });

  it('la carte s’ouvre d’un rond, sauf quand la page pose sa sortie', () => {
    const carte = bouton('lieu/carte', 'Ouvrir la carte', 'ouvrirLaCarte');
    const ouvre = (o?: PagesDuLieu) => poser([carte], o).querySelectorAll('[data-jeu*="ouvrirLaCarte"]').length;
    expect([ouvre(), ouvre({ sortie: { libelle: 'Retour', attrs: '', icone: dessins.icone('interface/revenir') } })]).toEqual([1, 0]);
  });

  it('le journal prend la place de ce qu’on fait sur place, et la lui rend', () => {
    const ferme = poser([service]);
    expect(ferme.querySelector('[data-volet="journal"]')!.getAttribute('aria-pressed')).toBe('false');
    const ouvert = poser([service], { volet: 'journal' });
    expect(ouvert.querySelector('[data-zone="journal.lignes"]')!.textContent).toContain('Il pleut.');
    expect(ouvert.querySelector('[data-id="service/halle"]')).toBeNull();
    expect(ouvert.querySelector('[data-volet="journal"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('la fenêtre du lieu fermée, le groupe sur place garde le nom du lieu et ses gestes, et sans eux aucun panneau vide', () => {
    const zones = { 'fenetre.gestes': [], 'groupe.heros': [], 'carnet.titre': [], 'exploration.gestes': [bouton('exploration/0', 'Le lieu', 'ouvrirLeLieu')], 'groupe.gestes': [bouton('creation', 'Nouveau héros', 'creer')] };
    const page = document.createElement('main');
    const montre = (z: Parameters<typeof lieuOuvert>[0]) => {
      page.innerHTML = lieuOuvert(z, dessins, { nom: 'Le bourg' });
      return [page.querySelector('.de-titre .gothique')!.textContent, [...page.querySelectorAll('.sur-place button')].map((b) => b.textContent!.trim())];
    };
    expect(montre({ ...zones, 'fenetre.titre': [], 'fenetre.corps': [] })).toEqual(['Le bourg', ['Le lieu', 'Nouveau héros']]);
    expect(page.textContent).not.toContain('Aucun service');
    expect(montre({ ...zones, 'exploration.gestes': [], 'groupe.gestes': [], 'fenetre.titre': [], 'fenetre.corps': [] })).toEqual(['Le bourg', []]);
    expect(page.querySelector('.sur-place'), 'sans geste, aucun panneau vide').toBeNull();
  });
});
