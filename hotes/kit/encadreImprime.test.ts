import { expect, it } from 'vitest';
import { encadreImprime } from './encadreImprime';

it('le document de la fiche porte la charte v1 sans feuille externe ni geste', () => {
  const contenu = encadreImprime({
    nom: 'Greta <Holzmann>', sousTitres: ['Ratier'], colonnes: [['CC', 40]],
    rubriques: [{ titre: 'Notes', lignes: [{ texte: 'Pont & quai\n<img src=x>' }] }],
  });
  expect(contenu).toContain('font-family:Georgia,serif');
  expect(contenu).toContain('font-size:10.5pt');
  expect(contenu).toContain('font-size:15pt');
  expect(contenu).toContain('Greta &lt;Holzmann&gt;');
  expect(contenu).toContain('Pont &amp; quai<br>&lt;img src=x&gt;');
  expect(contenu).toContain('>40</td>');
  expect(contenu).not.toMatch(/data-apercu|<button|class=|<img/);
});
