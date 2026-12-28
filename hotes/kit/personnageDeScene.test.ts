// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { DessinsDeLHote } from './elements';
import { personnageDeScene, type PersonnageEnScene, type VueDuPersonnage } from './personnageDeScene';

const DESSINS = { icone: () => ({ trace: '' }), paysage: () => '', fond: () => '', portrait: () => '', figurine: (id: string) => `<svg data-qui="${id}"></svg>` } as unknown as DessinsDeLHote;
const PERSONNAGE: PersonnageEnScene = { id: 'garde', nom: 'Karl', precision: 'Garde', valeur: '31', attrs: 'data-a="ouvrir"', courant: false };
const LISTE: Extract<VueDuPersonnage, { sorte: 'liste' }> = {
  sorte: 'liste', outils: [{ nom: 'Rencontres', attrs: 'data-a="lieu"' }], recherche: '<input>', hasard: { nom: 'Au hasard', attrs: 'data-a="auHasard"' },
  naissances: [{ nom: 'Une fiche vierge', precision: 'Tout reste à écrire.', attrs: 'data-a="partirDeRien"' }], titre: 'Mes personnages', filtre: '', tete: [], personnages: [PERSONNAGE], vide: '',
};
const lire = (v: VueDuPersonnage): HTMLElement => Object.assign(document.createElement('div'), { innerHTML: personnageDeScene(v, DESSINS) });
const gestes = (e: ParentNode, sel: string) => [...e.querySelectorAll<HTMLElement>(`${sel} [data-a]`)].map((b) => b.dataset.a);

describe('les personnages en scène (MyEdO/game#7945)', () => {
  it('tous : d’où un neuf naît, puis chacun debout, le dernier ouvert marqué, ses notes en bulle ; sa Force tue quand il n’en a pas', () => {
    const page = lire({ ...LISTE, personnages: [{ ...PERSONNAGE, courant: true, bulle: 'Aime <le vin>' }, { ...PERSONNAGE, id: 'rat', nom: 'Rat', valeur: '' }] });
    expect(gestes(page, '.gs-naissance')).toEqual(['partirDeRien', 'auHasard']);
    expect([...page.querySelectorAll<HTMLElement>('.gs-personnage')].map((b) =>
      [b.querySelector<HTMLElement>('[data-qui]')!.dataset.qui, b.querySelector('b')!.textContent, b.querySelector('em')?.textContent, b.getAttribute('aria-current'), b.getAttribute('aria-pressed'), b.dataset.bulle]))
      .toEqual([['garde', 'Karl', 'Force 31', 'true', null, 'Aime <le vin>'], ['rat', 'Rat', undefined, null, null, undefined]]);
  });

  it('un choix ouvert dit de chacun s’il est pris, et ce qui se fait d’eux au pied', () => {
    const choix = { dit: '1 choisi', gestes: [{ nom: 'Supprimer', attrs: 'data-a="supprimer"' }], appel: { nom: 'Ajouter', attrs: 'data-a="dansUneRencontre"' } };
    const page = lire({ ...LISTE, personnages: [{ ...PERSONNAGE, choisi: true }, { ...PERSONNAGE, id: 'rat', choisi: false }], choix });
    expect([...page.querySelectorAll('.gs-personnage')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    expect([page.querySelector('footer p')!.textContent, gestes(page, '.gs-gardes > footer')]).toEqual(['1 choisi', ['supprimer', 'dansUneRencontre']]);
    expect(lire(LISTE).querySelector('.gs-gardes > footer')).toBeNull();
  });

  it('un seul, puis ses réglages : sa fiche toujours là, un seul geste principal', () => {
    const [fiche, saisie] = [{ cle: 'garde fiche', html: '<article>Karl</article>' }, { cle: 'garde identite', html: '<input data-a="nom">' }];
    const appel = { nom: 'Garder', attrs: 'data-a="garder"' };
    const ouvert = lire({ sorte: 'ouvert', outils: [], id: 'garde', nom: 'Karl', fiche, gestes: [{ nom: 'Modifier', precision: 'Son nom, ses scores.', attrs: 'data-a="modifier"' }], appel });
    const reglages = lire({ sorte: 'reglages', outils: [], nom: 'Modifier Karl', onglets: [{ nom: 'Identité', attrs: 'data-a="onglet"', tenue: true }], saisie, fiche, appel: { nom: 'Terminer', attrs: 'data-a="terminer"' } });
    expect([ouvert, reglages].map((p) => [p.querySelector('.gs-sa-fiche article')!.textContent, p.querySelectorAll('.gs-appel').length])).toEqual([['Karl', 1], ['Karl', 1]]);
    expect([gestes(ouvert, '.gs-ses-gestes'), gestes(reglages, '.gs-saisie')]).toEqual([['modifier', 'garder'], ['onglet', 'nom', 'terminer']]);
    expect(reglages.querySelector<HTMLElement>('.gs-saisie .gs-corps')!.dataset.cle).toBe('garde identite');
  });
});
