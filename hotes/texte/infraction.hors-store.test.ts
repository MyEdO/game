/** L'hôte texte dit d'une infraction l'acte, le dieu et le prix à côté de chaque réponse, et la foi du prêtre à sa fiche.
 *  LDB 40 l.25-31, l.100 ; MyEdO/game#7680 */
import { expect, it } from 'vitest';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { ouvrirUneInfraction, PRIX_DU_NAIN } from '../../src/scenes/infractionDeTest.testkit';
import { HEROS } from '../../src/scenes/test-scenarios/pretre-et-commandements';
import { projeter, rendreLaFiche, rendreLaVue } from './vue';

it('la vue dit chaque option et ce qu’elle engage', () => {
  const banc = ouvrirLeBanc();
  ouvrirUneInfraction(banc);
  expect(rendreLaVue(projeter(banc.getState(), 0, 0))).toEqual(expect.arrayContaining([
    'renoncer = Renoncer · Le geste est abandonné, sans Point de Péché.', `persister = Persister · ${PRIX_DU_NAIN}`,
  ]));
});

it('la fiche dit le dieu, les Points de Péché, les commandements et leur prix, les actes de pénitence, et rien d’un profane', () => {
  const banc = ouvrirLeBanc();
  ouvrirUneInfraction(banc);
  const fiche = rendreLaFiche(banc.getState(), HEROS.sigmar)!.join(' ').replace(/\s+/g, ' ');
  expect(fiche).toContain('Culte Sigmar · Points de Péché 0');
  expect(fiche).toContain('Commandements reconnus : S’en prendre à un Nain (2 Points de Péché)');
  expect(fiche).toContain('Tuer un serviteur du Chaos');
  expect(rendreLaFiche(banc.getState(), 'enemy-enc-commandements-0')!.join(' ')).not.toContain('Culte');
});
