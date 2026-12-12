// @vitest-environment jsdom
import { expect, it } from 'vitest';
import type { Bouton, Entite, Formulaire } from '../../src/hote/elements';
import { dossier } from './dossier';
import { jeuDuClic, type DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  figurine: (id) => `<svg data-personnage="${id}"></svg>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const bloc = (id: string, elements: Entite['elements']): Entite => ({ type: 'entite', id, nom: 'La Sterne', ton: 'neutre', elements });
const changer = (id: string, objet?: string): Bouton => ({
  type: 'bouton', id, libelle: id, jeu: { fiche: { porteur: 'capitaine', objet } },
  presse: false, focus: false, touche: null, refus: null, detail: null,
});
const deplacer: Formulaire = {
  type: 'formulaire', verbe: 'deplacerLaCargaison', id: 'transfert', libelle: 'Déplacer', focus: false, refus: null,
  champs: [
    { type: 'fixe', id: 'lot', nom: 'lot', optionnel: false, valeur: 'laine' },
    { type: 'fixe', id: 'vers', nom: 'vers', optionnel: false, valeur: 'charrette' },
    { type: 'saisieNombre', id: 'enc', nom: 'enc', optionnel: false, min: 1, max: 25, pas: 1, valeur: 25, libelle: 'Quantité', ton: 'neutre' },
  ],
};

function afficher(nature: string) {
  const page = document.createElement('main');
  const bien = bloc('dossier/p1', [
    bloc('identite', [{ type: 'icone', id: 'figure/' + nature, icone: 'voyage/navire-a-voile' }]),
    bloc('profil', [{ type: 'puce', id: 'profil/m', libelle: 'M', valeur: '5', ton: 'neutre', detail: 'Mouvement', jeu: null }]),
    bloc('volets', [changer('charge', 'bien/p1/charge')]),
    bloc('contenu', [deplacer]), changer('retour'),
  ]);
  bien.nom = '<img src=x>';
  page.innerHTML = dossier({ 'fiche.objet': [bien] }, dessins);
  return page;
}

it('affiche les quatre cadres, la silhouette, le changement de section et le retour au porteur', () => {
  expect(dossier({ 'fiche.objet': [bloc('objet', [])] }, dessins)).toBe('');
  const page = afficher('campagne');
  expect(page.querySelectorAll('.place-cadre')).toHaveLength(4);
  expect(page.querySelector('.silhouette svg path')).not.toBeNull();
  expect(page.querySelector('img')).toBeNull();
  expect(jeuDuClic(page.querySelector('[data-id="charge"]'))).toEqual({ fiche: { porteur: 'capitaine', objet: 'bien/p1/charge' } });
  expect(jeuDuClic(page.querySelector('[data-id="retour"]'))).toEqual({ fiche: { porteur: 'capitaine' } });
  expect(afficher('bete').querySelector('[data-personnage="capitaine"]')).not.toBeNull();
  expect(afficher('vehicule').querySelector('.silhouette circle')).not.toBeNull();
});

it('transmet la quantité saisie avec le lot et le porteur choisis', () => {
  const page = afficher('campagne');
  const champ = page.querySelector('input')!;
  expect(champ.max).toBe('25');
  champ.value = '12';
  expect(jeuDuClic(page.querySelector('form button'))).toEqual({ type: 'deplacerLaCargaison', args: ['laine', 'charrette', 12] });
});
