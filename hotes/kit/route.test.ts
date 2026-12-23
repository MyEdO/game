// @vitest-environment jsdom
/** Le trajet à pied, la traversée et le récit de la route. MyEdO/game#5236, #6504. */
import { expect, it } from 'vitest';
import { bouton, choix, ligne, type Paysage } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { routeDeVoyage } from './route';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: (ids) => ids.map((id) => `<g data-couche="${id}"/>`).join(''), portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const partir = bouton('jetLancer@cascade', 'Tout résoudre', { type: 'jetLancer', args: ['cascade'] });
const lancer = bouton('jetLancer@cascadeEnBande', 'Lancer', { type: 'jetLancer', args: ['cascadeEnBande', 'soldat'] });
const fiche = bouton('fiche/soldat', 'Fiche', { fiche: { porteur: 'soldat' } });
const cadence = bouton('jourParJour', 'Jour par jour', { type: 'fixerLaCadence', args: ['jourParJour'] });

function zones(paysage: Paysage['paysage'], voie?: Paysage['voie']): Parameters<typeof routeDeVoyage>[0] {
  return {
    'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [ligne('etape', 'Postes de l’étape')],
    'fenetre.corps': [
      { type: 'paysage', id: 'scene/paysage', paysage, voie }, ligne('scene/jour', 'Festag'),
      ligne('voyage/titre', 'Route du comptoir'), choix('voyage/cadence', 'Cadence', [cadence]),
    ],
    'fenetre.reglages': [], 'fenetre.gestes': [{ ...partir, focus: true }],
    'groupe.heros': [{ type: 'entite', id: 'heros/soldat', ton: 'neutre', nom: 'Héros <A>', elements: [fiche, lancer] }],
    'groupe.gestes': [], 'exploration.gestes': [],
  };
}

it('la route et la mer gardent leurs calques, la cadence et les commandes des deux zones de la recette', () => {
  for (const couche of ['relief-collines-ombre', 'relief-mer'] as const) {
    const page = document.createElement('div');
    page.innerHTML = routeDeVoyage(zones(['ciel-jour', couche]), dessins, 'voyage', '<span role="alert">Refus</span>');
    expect(page.querySelector(`[data-couche="${couche}"]`)).not.toBeNull();
    expect(page.textContent).toContain('Héros <A>');
    expect(page.querySelector('button button')).toBeNull();
    expect(page.querySelector('[role=alert]')?.textContent).toBe('Refus');
    expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] .armee'))).toEqual(partir.jeu);
    expect(jeuDuClic(page.querySelector('[data-id="jourParJour"]'))).toEqual(cadence.jeu);
    expect([...page.querySelectorAll('[data-zone="groupe.heros"] [data-jeu]')].map(jeuDuClic)).toEqual([lancer.jeu, fiche.jeu]);
  }
});

it('le récit permet de continuer et les autres dispositions gardent leur propre écran', () => {
  const z = zones([]);
  const suite = bouton('suite', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
  const page = document.createElement('div');
  page.innerHTML = routeDeVoyage({ ...z, 'fenetre.corps': [ligne('recit/issue', 'Arrivée')], 'fenetre.gestes': [suite] }, dessins, 'recitDeVoyage', '');
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] [data-jeu]'))).toEqual(suite.jeu);
  expect(routeDeVoyage(z, dessins, 'repos', '')).toBe('');
  expect(routeDeVoyage(z, dessins, 'interlude', '')).toBe('');
});

it('le barrage du fleuve montre le risque et transmet le choix au bon obstacle', () => {
  const z = zones(['ciel-jour', 'relief-fleuve', 'equipage-barge'], 'fleuve');
  const barrage = ['deblayer', 'forcer'].map((id) =>
    bouton(id, id === 'forcer' ? 'Forcer au bélier' : 'Déblayer à la main', { type: 'jetRegler', args: ['cascade', 'choix', id, 'river-peril-0-obstacle'] }));
  const page = document.createElement('div');
  page.innerHTML = routeDeVoyage({ ...z,
    'fenetre.etape': [ligne('etape', 'Barrage de débris')],
    'fenetre.corps': [...z['fenetre.corps'], { type: 'icone', id: 'voyage/peril', icone: 'nautique/bois-flottant' },
      ligne('peril/forcer', 'Dégâts à la coque'), ligne('fleuve/vent', 'Vent de côté')],
    'fenetre.reglages': [choix('jetRegler@cascade#choix', 'Choisir', barrage)], 'fenetre.gestes': [],
  }, dessins, 'voyage', '');
  expect(page.querySelector('[data-voie="fleuve"]')?.textContent).toContain('Barrage de débris');
  expect(page.textContent).toContain('Dégâts à la coque');
  expect(page.textContent).toContain('Vent de côté');
  expect([...page.querySelectorAll('[data-zone="fenetre.reglages"] [data-jeu]')].map(jeuDuClic)).toEqual(barrage.map((b) => b.jeu));
});

it('le vol dit sa voie et rassemble le vent de sa dernière journée', () => {
  const z = zones(['ciel-jour', 'relief-montagnes-jour'], 'air');
  const page = document.createElement('div');
  page.innerHTML = routeDeVoyage({ ...z, 'fenetre.corps': [...z['fenetre.corps'], ligne('air/0/vent', 'Vent arrière'), ligne('air/altitude', 'Altitude : 100 pieds.')] }, dessins, 'voyage', '');
  expect(page.querySelector('[data-voie="air"] [data-zone="route.vent"]')?.textContent).toBe('Vent arrièreAltitude : 100 pieds.');
});

it('la relâche et le conseil restent jouables au port, après disparition de la carte de voyage', () => {
  const page = document.createElement('div');
  const relache = [true, false].map((v) => bouton(String(v), v ? 'Oui' : 'Non', { type: 'fenetreChoisir', args: ['relacheATerre', 'accorder', v] }));
  const z = zones([]);
  page.innerHTML = routeDeVoyage({ ...z, 'fenetre.corps': [ligne('relache/port', 'Erengrad')],
    'fenetre.gestes': [choix('fenetreChoisir@relacheATerre#accorder', 'Relâche', relache)],
  }, dessins, 'relacheATerre', '');
  expect(page.textContent).toContain('Erengrad');
  expect(page.textContent).toContain('Refuser la relâche');
  expect([...page.querySelectorAll('[data-zone="fenetre.gestes"] [data-jeu]')].map(jeuDuClic)).toEqual(relache.map((b) => b.jeu));
  const paie = bouton('paie', 'Paie régulière', { type: 'fenetreChoisir', args: ['conseil', 'paie', 'paie-reguliere'] }, false, 'Bourse insuffisante.');
  const gratuite = bouton('gratuite', 'Pas de paie', { type: 'fenetreChoisir', args: ['conseil', 'paie', 'pas-de-paie'] });
  page.innerHTML = routeDeVoyage({ ...z, 'fenetre.corps': [ligne('conseil/solde', 'Solde due')],
    'fenetre.gestes': [choix('fenetreChoisir@conseil#paie', 'Payer', [paie, gratuite])],
  }, dessins, 'conseil', '');
  expect(page.querySelector('[data-id="paie"]:disabled')).not.toBeNull();
  expect(jeuDuClic(page.querySelector('[data-id="gratuite"]'))).toEqual(gratuite.jeu);
  expect(page.textContent).toContain('Solde due');
});

it('la fuite de vapeur remplace le socle par le jet et conserve les fiches et les postes du navire', () => {
  const z = zones(['ciel-jour', 'relief-mer', 'equipage-navire']);
  const page = document.createElement('div');
  page.innerHTML = routeDeVoyage({ ...z,
    'fenetre.corps': [...z['fenetre.corps'], { type: 'icone', id: 'voyage/fuite', icone: 'voyage/navire-a-voile' },
      { type: 'entite', id: 'bord/navire', nom: 'Cogue', ton: 'neutre', elements: [] }, ligne('voyage/enjeu', 'Ébouillanté')],
    'groupe.heros': [{ ...z['groupe.heros'][0], elements: [fiche, { type: 'jet', id: 'jets/0/0', ton: 'neutre', qui: null, combattant: 'soldat',
      libelle: 'Initiative', cible: '≤ 32', resultat: null, dr: null, verdict: null, modificateurs: [], detail: null }] }],
  }, dessins, 'voyage', '');
  expect(page.textContent).toContain('Ébouillanté');
  expect(page.querySelector('.camp-du-jet')?.textContent).toContain('Initiative');
  expect(page.querySelector('[data-bord="postes"]')).not.toBeNull();
  expect(jeuDuClic(page.querySelector('[data-zone="groupe.heros"] [data-jeu]'))).toEqual(fiche.jeu);
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] [data-jeu]'))).toEqual(partir.jeu);
});

it('la marche réserve les personnages aux cartes de la compagnie', () => {
  const z = zones(['ciel-jour', 'equipage-pied']);
  const html = routeDeVoyage({ ...z, 'groupe.heros': [{ ...z['groupe.heros'][0], elements: [fiche, { type: 'portrait', id: 'portrait', combattant: 'soldat' }] }] },
    { ...dessins, figurine: (id) => `<svg data-pion="${id}"></svg>` }, 'voyage', '');
  expect(html).not.toContain('data-pion="soldat"');
  expect(html).not.toContain('equipage-pied');
});

it.each([['terre', 'route'], ['mer', 'mer']])('la poursuite sur %s garde la distance, le seuil et les gestes', (lieu, voie) => {
  const z = zones([]);
  z['fenetre.corps'] = [{ type: 'jauge', id: 'poursuite/' + lieu, ton: 'neutre', libelle: 'Distance', courant: 4, max: 10, texte: '4/10' }];
  const page = document.createElement('div');
  page.innerHTML = routeDeVoyage(z, dessins, 'cascade', '');
  expect(page.querySelector('.route-voyage')?.getAttribute('data-voie')).toBe(voie);
  expect(page.textContent).toContain('4/10');
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] [data-jeu]'))).toEqual(partir.jeu);
});

it('le voyage garde les postes sur les cartes et rassemble les gestes dans le bandeau commun', () => {
  const z = zones(['ciel-jour', 'equipage-pied']);
  const page = document.createElement('main');
  const relancer = bouton('jetRelancer@cascadeEnBande', 'Relancer', { type: 'jetRelancer', args: ['cascadeEnBande', 'soldat'] });
  page.innerHTML = routeDeVoyage({ ...z,
    'fenetre.gestes': [{ ...partir, id: 'jetLancer@cascade*' }],
    'groupe.heros': [{ ...z['groupe.heros'][0], elements: [fiche, { type: 'jet', id: 'jets/0/0', ton: 'echec', qui: null, combattant: 'soldat',
      poste: { nom: 'Plein air', enjeux: [{ genre: 'reussite', titre: 'Réussite', effet: 'Trouver un abri' }, { genre: 'echec', titre: 'Échec', effet: 'Un État Exténué' }] }, libelle: 'Survie en extérieur', cible: '≤ 34',
      resultat: '55', dr: 'DR −2', verdict: 'Échec', modificateurs: [], detail: null }, relancer] }],
  }, dessins, 'voyage', '');
  expect(page.querySelector('.ordres-route,.postes-route,button button')).toBeNull();
  const carte = page.querySelector('.participant-etape')!;
  expect(carte.textContent).toContain('Plein air');
  expect(carte.querySelector('[data-element="jet"]')).toBeNull();
  const bandeau = page.querySelector('.fenetre-du-tour')!;
  expect([...bandeau.querySelectorAll('.enjeu-du-jet strong')].map((e) => e.textContent)).toEqual(['Réussite', 'Échec']);
  expect(bandeau.querySelector('[data-place="fenetre/droite"]')?.textContent).toContain('Trouver un abri');
  expect(bandeau.querySelector('[data-place="fenetre/centre"]')?.textContent).toContain('Échec · DR −2');
  expect(bandeau.querySelector('.camp-du-jet')?.textContent).toContain('Héros <A>');
  expect(jeuDuClic(bandeau.querySelector('[data-id^="jetRelancer"]'))).toEqual(relancer.jeu);
  expect(jeuDuClic(carte.querySelector('[data-id^="fiche/"]'))).toEqual(fiche.jeu);
  expect(jeuDuClic(bandeau.querySelector('[data-id^="jetLancer"]'))).toEqual(partir.jeu);
});
