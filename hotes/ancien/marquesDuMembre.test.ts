import { expect, it } from 'vitest';
import { portrait } from '../kit/kit';
import { ligneDuMembre, marquesDuMembre, sejourDuMembre, signeDeVoie } from './marquesDuMembre';

it('le portrait garde le signe sous son cadre, le nom et les attributs sont échappés', () => {
  const nom = 'Feu <clair> & "or"';
  const signe = signeDeVoie({ icone: 'feu/flamme', teinte: '#e8693a' }, nom);
  expect(signe).toContain('aria-label="Feu &lt;clair&gt; &amp; &quot;or&quot;"');
  expect(portrait('buste', 'groupe', { voie: { signe, nom } })).toContain(
    `<div>buste</div><span class="voie-au-portrait">${signe}<b>Feu &lt;clair&gt; &amp; &quot;or&quot;</b></span></div>`,
  );
  expect(portrait('buste', 'groupe')).not.toContain('voie-au-portrait');
  expect(signeDeVoie(undefined, nom)).toBe('');
  expect(sejourDuMembre('a" b', '')).toContain('data-id="a&quot; b"');
});

it('une marque vide disparaît et le détail reste dans son aperçu', () => {
  expect(marquesDuMembre('etat', [])).toBe('');
  const marques = marquesDuMembre('sequelles', [{ libelle: '<bras>', apercu: { nom: 'Bras', texte: 'Repos' } }]);
  expect(marques).toContain('data-genre="sequelle"');
  expect(marques).toContain('pastille mention cire');
  const souillure = marquesDuMembre('souillure', [{ libelle: 'Corruption 3 / 2', depasse: true }, { libelle: 'Tentacule', genre: 'mutation' }, { libelle: 'Courante', genre: 'maladie' }]);
  expect([...souillure.matchAll(/data-(?:genre|primitive)="(mutation|maladie|etiquette)"/g)].map((m) => m[1])).toEqual(['etiquette', 'mutation', 'maladie']);
  expect(souillure).toContain('etiquette compte cire');
  expect(marques).toContain('&lt;bras&gt;');
  expect(marques).toContain('Repos');
  expect(ligneDuMembre({ texte: 'Test', chances: 0 }, false)).toContain('0\u00a0%');
});
