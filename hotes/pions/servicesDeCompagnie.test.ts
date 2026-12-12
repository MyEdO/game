// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { apercuDesPaliers, cadreDeService, carteDArticle, gesteDuService, tuileDEquipement } from './servicesDeCompagnie';

it('le geste du palier garde son aperçu et le coût manquant dans la bonne colonne', () => {
  const prix = [
    { nombre: 2, unite: 'CO', icone: 'ressource/bourse', manque: false },
    { nombre: 1, unite: 'trophée', icone: 'journal/mort', manque: true },
  ];
  const paliers = apercuDesPaliers('Forge', 0, false, [
    { apports: [], prix }, { apports: [{ icone: 'objet/armure', chiffre: '2', texte: '2 <armures>' }], prix },
  ]);
  const { attrs } = gesteDuService({ action: 'ameliorer', id: 'a"b', paliers });
  const page = document.createElement('main');
  page.innerHTML = `<button ${attrs}></button>`;
  const bouton = page.querySelector('button')!;
  expect(bouton.dataset.id).toBe('a"b');
  expect(JSON.parse(bouton.dataset.apercu!)).toEqual(paliers);
  page.innerHTML = paliers.planche!;
  expect(page.querySelector('[aria-current=true] .acquis')?.getAttribute('colspan')).toBe('2');
  expect(page.querySelector('.prochain .manque .cout')?.getAttribute('aria-label')).toBe('1 trophée');
  expect(page.querySelector('.prochain .apport')?.textContent).toBe('2 <armures>');
});

it('la présentation des objets compare les mesures sans interpréter les noms comme des balises', () => {
  const nom = '<objet>';
  const mesures = [{ nom: 'PA', valeur: 3, ecart: -1, chiffre: true }];
  const article = carteDArticle({ nom, icone: 'objet/armure', mesures, qualites: '', acheter: '' });
  const tuile = tuileDEquipement({ cle: 'armure', titre: 'Armure', ouvert: true, nom, mesures, resume: '' });
  const page = document.createElement('main');
  for (const nombre of [4, 5]) {
    page.innerHTML = cadreDeService({
      titre: 'Forge', tete: '', bourse: '', trophees: '',
      page: { type: 'equipement', porteur: '', emplacements: [tuile], offres: Array(nombre).fill(article), vide: '' },
    });
    expect(page.querySelector<HTMLElement>('.etal')!.style.getPropertyValue('--colonnes')).toBe(String(nombre));
    expect(page.querySelectorAll('.mesure.baisse')).toHaveLength(nombre + 1);
    expect(page.querySelector('.emplacement.choisi .nom-objet')?.textContent).toBe(nom);
    expect(page.querySelector('objet')).toBeNull();
  }
});
