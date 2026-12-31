// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fixtureText } from '../../src/i18n/fixtureText';
import { ligne, type Choix } from '../../src/hote/elements';
import { tableDuLivre } from '../../src/hote/texteDuLivre';
import type { DessinsDeLHote } from './elements';
import { aLaSuite } from './elementsDeScene';
import { personnageDeScene, type PersonnageEnScene, type VueDuPersonnage } from './personnageDeScene';

const DESSINS = { icone: () => ({ trace: '' }), paysage: () => '', fond: () => '', portrait: () => '', figurine: (id: string) => `<svg data-qui="${id}"></svg>` } as unknown as DessinsDeLHote;
const PERSONNAGE: PersonnageEnScene = { id: 'garde', nom: 'Karl', qui: 'Garde', etats: [], attrs: 'data-a="ouvrir"', courant: false };
const LISTE: Extract<VueDuPersonnage, { sorte: 'liste' }> = {
  sorte: 'liste', outils: [{ nom: 'Rencontres', attrs: 'data-a="lieu"' }], recherche: '<input>', hasard: { nom: 'Au hasard', attrs: 'data-a="auHasard"' },
  naissances: [{ nom: 'Une fiche vierge', precision: 'Tout reste à écrire.', attrs: 'data-a="partirDeRien"' }], titre: 'Mes personnages', filtre: '', tete: [], personnages: [PERSONNAGE], vide: '',
};
const lire = (v: VueDuPersonnage): HTMLElement => Object.assign(document.createElement('div'), { innerHTML: personnageDeScene(v, DESSINS) });
const gestes = (e: ParentNode, sel: string) => [...e.querySelectorAll<HTMLElement>(`${sel} [data-a]`)].map((b) => b.dataset.a);

describe('les personnages en scène (MyEdO/game#7945)', () => {
  it('tous : d’où un neuf naît, puis chacun debout, ce qu’il est sous son nom, sans Blessures ; le dernier ouvert marqué, ses notes en bulle', () => {
    const page = lire({ ...LISTE, personnages: [{ ...PERSONNAGE, courant: true, bulle: 'Aime <le vin>' }, { ...PERSONNAGE, id: 'rat', nom: 'Rat' }] });
    expect(gestes(page, '.gs-naissance')).toEqual(['partirDeRien', 'auHasard']);
    expect([...page.querySelectorAll<HTMLElement>('.gs-galerie > .gs-compagnon')].map((b) =>
      [b.querySelector<HTMLElement>('[data-qui]')!.dataset.qui, b.querySelector('b')!.textContent, b.lastElementChild!.textContent, b.getAttribute('aria-current'), b.getAttribute('aria-pressed'), b.dataset.bulle]))
      .toEqual([['garde', 'Karl', 'Garde', 'true', null, 'Aime <le vin>'], ['rat', 'Rat', 'Garde', null, null, undefined]]);
  });

  it('un choix ouvert dit de chacun s’il est pris, et ce qui se fait d’eux au pied', () => {
    const choix = { dit: '1 choisi', gestes: [{ nom: 'Supprimer', attrs: 'data-a="supprimer"' }], appel: { nom: 'Ajouter', attrs: 'data-a="dansUneRencontre"' } };
    const page = lire({ ...LISTE, personnages: [{ ...PERSONNAGE, choisi: true }, { ...PERSONNAGE, id: 'rat', choisi: false }], choix });
    expect([...page.querySelectorAll('.gs-galerie > .gs-compagnon')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    expect([page.querySelector('footer p')!.textContent, gestes(page, '.gs-gardes > footer')]).toEqual(['1 choisi', ['supprimer', 'dansUneRencontre']]);
    expect(lire(LISTE).querySelector('.gs-gardes > footer')).toBeNull();
  });

  it('un seul, aux fautes qui empêchent sa fiche ; ses réglages à la place de la fiche ; un seul geste principal', () => {
    const appel = { nom: 'Garder', attrs: 'data-a="garder"' };
    const fautif = lire({ sorte: 'fiche', outils: [{ nom: 'Modifier', attrs: 'data-a="modifier"' }], nom: 'Karl', sous: 'Garde', aide: 'Estimée', fiche: { fautes: '<p>Sans carrière</p>' }, appel });
    const reglages = lire({ sorte: 'reglages', outils: [], id: 'garde', nom: 'Karl', sous: 'Garde', aide: '', onglets: [{ nom: 'Identité', attrs: 'data-a="onglet"', tenue: true }], cle: 'garde identite', html: '<input data-a="nom">', appel: { nom: 'Voir la fiche', attrs: 'data-a="terminer"' } });
    expect([fautif, reglages].map((p) => [p.querySelector('h1')!.textContent, p.querySelector('header p')!.textContent, p.querySelector<HTMLElement>('header p')!.dataset.bulle, p.querySelectorAll('.gs-appel').length])).toEqual([['Karl', 'Garde', 'Estimée', 1], ['Karl', 'Garde', undefined, 1]]);
    expect([fautif.querySelector('.gs-page')!.textContent, gestes(fautif, '.gs-fiche'), gestes(reglages, '.en-reglage')]).toEqual(['Sans carrière', ['modifier', 'garder'], ['onglet', 'nom', 'terminer']]);
    expect([reglages.querySelector<HTMLElement>('[data-qui]')!.dataset.qui, reglages.querySelector<HTMLElement>('.gs-saisie .gs-corps')!.dataset.cle, reglages.querySelector('.gs-page')]).toEqual(['garde', 'garde identite', null]);
  });
});

it('un choix se lit en segments, et en lignes, chacune sa raison, dès qu’une valeur se refuse (MyEdO/game#7026)', () => {
  const valeur = (id: string, refus: string | null) => ({ type: 'bouton', id, ton: 'neutre', focus: false, libelle: id, detail: null, presse: id === 'ferme', refus, jeu: { type: 'fenetreChoisir', args: [id] } });
  const lu = (refus: string | null) => {
    const choix = { type: 'choix', id: 'batiment', ton: 'neutre', libelle: 'Structure à bâtir', focus: false, refus: null, valeurs: [valeur('ferme', null), valeur('port', refus)] } as unknown as Choix;
    const page = Object.assign(document.createElement('div'), { innerHTML: aLaSuite([choix], DESSINS) });
    return [page.querySelectorAll('.gs-modes > button').length, [...page.querySelectorAll<HTMLElement>('.gs-ligne')].map((b) => [b.textContent, b.getAttribute('aria-pressed'), b.getAttribute('aria-disabled'), b.dataset.bulle])];
  };
  expect(lu(null)).toEqual([2, []]);
  expect(lu('Il faut 150 Bois.')).toEqual([0, [['ferme', 'true', null, undefined], ['port', 'false', 'true', 'Il faut 150 Bois.']]]);
});

it('une ligne du livre garde sa table et ses paragraphes au dossier (MyEdO/game#7801)', () => {
  const page = Object.assign(document.createElement('div'), { innerHTML: aLaSuite([ligne('regle', fixtureText('Avant la table.\n\n| 1d10 | Effet |\n| --- | --- |\n| 1–5 | Rien |'))], { ...DESSINS, table: tableDuLivre }) });
  expect([[...page.querySelectorAll('th, td')].map((c) => c.textContent), page.querySelector('p')!.textContent, page.textContent!.includes('|')]).toEqual([['1d10', 'Effet', '1–5', 'Rien'], 'Avant la table.', false]);
});
