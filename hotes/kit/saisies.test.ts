// @vitest-environment jsdom
// MyEdO/game#5805
import { describe, expect, it } from 'vitest';
import { caseACocher, installerLesListesAChoisir, listeAChoisir } from './saisies';

describe('les saisies du kit', () => {
  it('la liste à choisir groupe ses entrées en boutons à leur clé, la choisie pressée, et se filtre sans accents', () => {
    document.body.innerHTML = listeAChoisir([
      { nom: 'Humains', entrees: [{ cle: 'reiklander', nom: 'Reiklander' }, { cle: 'middenlander', nom: 'Middenlander', precision: 'Middenheim' }] },
      { nom: 'Elfes', entrees: [{ cle: 'elfe', nom: 'Elfe des forêts' }] }], 'middenlander', 'data-a="espece"', { libelle: 'Espèce', coche: '<path/>' });
    const entrees = [...document.querySelectorAll<HTMLButtonElement>('.entree')];
    expect(entrees.map((e) => [e.dataset.a, e.dataset.k, e.getAttribute('aria-pressed')])).toEqual([['espece', 'reiklander', 'false'], ['espece', 'middenlander', 'true'], ['espece', 'elfe', 'false']]);
    expect(entrees[1].querySelector('.ligne-de-liste.choisie .coche')).not.toBeNull();
    expect([...document.querySelectorAll('.groupe')].map((g) => g.getAttribute('aria-label'))).toEqual(['Humains', 'Elfes']);

    installerLesListesAChoisir();
    const filtre = document.querySelector<HTMLInputElement>('[data-filtre]')!;
    filtre.value = 'FORET';
    filtre.dispatchEvent(new Event('input', { bubbles: true }));
    expect(entrees.map((e) => e.hidden)).toEqual([true, true, false]);
    expect([...document.querySelectorAll<HTMLElement>('.groupe')].map((g) => g.hidden)).toEqual([true, false]);
    filtre.value = 'middenheim';
    filtre.dispatchEvent(new Event('input', { bubbles: true }));
    expect(entrees.map((e) => e.hidden)).toEqual([true, false, true]);
  });

  it('la case à cocher porte ses attributs sur la case native, cochée ou non, avec son libellé', () => {
    const hote = document.createElement('div');
    hote.innerHTML = caseACocher('Lanceur', 'data-a="lanceur"', { cochee: true, coche: '<path/>' }) + caseACocher('Mutant', 'data-a="mutant"', { coche: '<path/>' });
    const cases = [...hote.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    expect(cases.map((c) => [c.dataset.a, c.checked])).toEqual([['lanceur', true], ['mutant', false]]);
    expect(cases[0].closest('label')!.textContent).toBe('Lanceur');
  });
});
