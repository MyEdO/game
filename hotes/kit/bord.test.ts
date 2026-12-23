// @vitest-environment jsdom
/** Le bord : ses postes au pont, la station en onglet, la semaine et ce que chacun y engage. MyEdO/game#7160, #5236. */
import { expect, it } from 'vitest';
import { bouton, puce, type Entite, type Formulaire } from '../../src/hote/elements';
import { bord, bordDuPanneau } from './bord';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-portrait="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const navire: Entite = { type: 'entite', id: 'bord/navire', nom: 'La Sterne', ton: 'neutre',
  elements: [puce('jour', 'Jour', '8'), puce('marins', 'Marins', '15')], jouera: [puce('jouera/progression', 'Progression du bateau', 'Greta · Commandement')] };
const membre = (id: string, role: string): Entite => ({
  type: 'entite', id: 'bord/heros/' + id, nom: id, ton: 'neutre',
  elements: [
    ...['capitaine', 'timonier'].map((r) => ({ ...bouton(`poste/${r}`, r, { type: 'affecterAuRoleABord', args: [id, r] }, r === role), exige: 'Voile', apercu: { nom: r, lignes: [{ nom: 'Compétence', valeur: 'Voile' }] } })),
    bouton('poste/libre', 'Rôle automatique', { type: 'affecterAuRoleABord', args: [id, null] }),
    { ...bouton('station/pont', 'Pont', { type: 'affecterALaStation', args: [id, 'pont'] }, true), detail: 'Un Test d’Athlétisme.' },
    bouton('station/libre', 'Sans station', { type: 'affecterALaStation', args: [id, null] }),
  ],
});
const heros = (id: string): Entite => ({ type: 'entite', id: `heros/${id}`, nom: id, ton: 'neutre', elements: [] });
const monter = (html: string) => { const page = document.createElement('div'); page.innerHTML = html; return page; };
const auPoste = (page: HTMLElement, id: string) => page.querySelector<HTMLElement>(`.au-pont [data-id="${id}"]`)!;

it('un poste pose le héros choisi, montre ses tenants et ne se confond pas avec un choix déjà lu', () => {
  const z = { 'fenetre.corps': [navire, membre('greta', 'capitaine'), membre('mira', 'timonier')], 'fenetre.gestes': [], 'groupe.heros': [heros('greta'), heros('mira')] };
  expect(bordDuPanneau(z, dessins, 'voyage', '')).toBe('');
  const page = monter(bordDuPanneau(z, dessins, 'voyage', '', { postes: true, membre: 'mira' }));
  expect(jeuDuClic(auPoste(page, 'poste/capitaine'))).toEqual({ type: 'affecterAuRoleABord', args: ['mira', 'capitaine'] });
  expect(auPoste(page, 'poste/capitaine').querySelector('[data-portrait="greta"]')).not.toBeNull();
  expect([auPoste(page, 'poste/timonier').getAttribute('aria-current'), auPoste(page, 'poste/capitaine').getAttribute('aria-current')]).toEqual(['true', null]);
  // Un poste tenu garde son aperçu : `aria-pressed` le tairait au survol.
  expect(auPoste(page, 'poste/timonier').matches('[data-apercu]:not([aria-pressed])')).toBe(true);
  expect(page.querySelector('#bord')?.textContent).toContain('Progression du bateau');
  expect(jeuDuClic(page.querySelector('#bord [data-id="poste/libre"]'))).toEqual({ type: 'affecterAuRoleABord', args: ['mira', null] });
  expect(page.querySelector('[data-bord="retour"]')).not.toBeNull();
  expect(page.querySelector('[data-bord-heros="mira"]')?.classList.contains('choisi')).toBe(true);
});

it('la station du héros choisi s’ouvre en onglet, avec ce qu’elle coûte', () => {
  const z = { 'fenetre.corps': [navire, membre('mira', 'capitaine')], 'groupe.heros': [heros('mira')] };
  expect(monter(bord(z, dessins)).querySelector('[data-k="onglet-2"]')?.textContent).toContain('Station de mira');
  const page = monter(bord(z, dessins, { station: true }));
  expect(jeuDuClic(page.querySelector('#bord [data-id="station/pont"]'))).toEqual({ type: 'affecterALaStation', args: ['mira', 'pont'] });
  expect(page.querySelector('#bord')?.textContent).toContain('Un Test d’Athlétisme.');
  expect(jeuDuClic(page.querySelector('#bord [data-id="station/libre"]'))).toEqual({ type: 'affecterALaStation', args: ['mira', null] });
});

it('la semaine règle l’Activité et l’engagement de chacun, puis se valide', () => {
  const activite = { type: 'fenetreChoisir', args: ['activitesEnMer', 'activite', 'commerce', 'greta'] };
  const valider = { type: 'fenetreValider', args: ['activitesEnMer'] };
  const mise: Formulaire = { type: 'formulaire', verbe: 'fenetreChoisir', id: 'investir/greta', libelle: 'Mise', focus: false, refus: null, limites: [puce('encLibre', 'Enc libre', '170')], champs: [
    { type: 'fixe', nom: 'axe', id: 'axe', valeur: 'investir', optionnel: false },
    { type: 'saisieNombre', nom: 'valeur', id: 'valeur', ton: 'neutre', libelle: 'Mise (CO)', min: 0, max: 85, pas: 1, valeur: 20, optionnel: false }] };
  const h: Entite = { ...membre('greta', ''), elements: [
    bouton('activite/commerce', 'Commerce', activite, true),
    bouton('activite/entrainement', 'Entraînement', { type: 'fenetreChoisir', args: [] }, false, 'Aucun marin'), mise] };
  const z = { 'fenetre.corps': [navire, h], 'fenetre.gestes': [bouton('fenetreValider@activitesEnMer', 'Valider', valider)], 'groupe.heros': [heros('greta')] };
  const page = monter(bordDuPanneau(z, dessins, 'activitesEnMer', ''));
  expect(jeuDuClic(auPoste(page, 'activite/commerce'))).toEqual(activite);
  expect([auPoste(page, 'activite/entrainement').dataset.bulle, jeuDuClic(auPoste(page, 'activite/entrainement'))]).toEqual(['Aucun marin', null]);
  expect(page.querySelector('#bord')?.textContent).toMatch(/Plafond\s*85[\s\S]*Enc libre\s*170/);
  expect(jeuDuClic(page.querySelector('[data-pas="1"]'))).toEqual({ type: 'fenetreChoisir', args: ['investir', 21] });
  const champ = page.querySelector<HTMLInputElement>('.engagement input')!;
  champ.value = '40';
  expect(appelDuFormulaire(champ.closest('form')!)).toEqual({ type: 'fenetreChoisir', args: ['investir', 40] });
  expect(jeuDuClic(page.querySelector('[data-id="fenetreValider@activitesEnMer"]'))).toEqual(valider);
  expect(page.querySelector('[data-bord="retour"]')).toBeNull();
});
