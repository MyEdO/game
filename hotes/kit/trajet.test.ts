// @vitest-environment jsdom
/** La route, la descente, la mer, la poursuite et l'arrivée où elles mènent. MyEdO/game#5236, #6504, #7160, #4411. */
import { expect, it } from 'vitest';
import type { Element } from '../../src/hote/elements';
import { bouton, choix, entite, ligne, type Bouton, type Entite, type Paysage } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { epreuveDuGroupe } from './epreuve';
import { trajetDuPanneau } from './trajet';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: (ids) => ids.map((id) => `<g data-couche="${id}"/>`).join(''), portrait: (id) => `<i data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const partir = bouton('jetLancer@cascade*', 'Tout lancer', { type: 'jetLancer', args: ['cascade'] });
const lancer = bouton('jetLancer@cascadeEnBande', 'Lancer', { type: 'jetLancer', args: ['cascadeEnBande', 'soldat'] });
const fiche = bouton('fiche/soldat', 'Fiche', { fiche: { porteur: 'soldat' } });
const cadence = bouton('jourParJour', 'Jour par jour', { type: 'fixerLaCadence', args: ['jourParJour'] });
type Jet = Extract<Element, { type: 'jet' }>;
const jet = (de: Partial<Jet> = {}): Jet => ({ type: 'jet', id: 'jets/0/0', ton: 'neutre', qui: null, combattant: 'soldat', libelle: 'Initiative', cible: '≤ 32', resultat: null, dr: null, verdict: null, modificateurs: [], detail: null, ...de });
const soldat = (...elements: Entite['elements']): Entite => entite('heros/soldat', 'Héros <A>', [fiche, ...elements]);

type Zones = Parameters<typeof trajetDuPanneau>[0];
const zones = (paysage: Paysage['paysage'], voie: Paysage['voie'] = 'route') => ({
  'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [ligne('etape', 'Postes de l’étape')],
  'fenetre.corps': [
    { type: 'paysage', id: 'scene/paysage', paysage, voie }, ligne('scene/jour', 'Festag'),
    ligne('voyage/titre', 'Route du comptoir'), choix('voyage/cadence', 'Cadence', [cadence]),
  ] as Element[],
  'fenetre.reglages': [], 'fenetre.gestes': [partir], 'groupe.heros': [soldat(lancer)], 'groupe.gestes': [], 'exploration.gestes': [],
}) satisfies Zones;
const montrer = (z: Zones, disposition = 'voyage', avis = '', d = dessins): HTMLElement => {
  const page = document.createElement('main');
  page.innerHTML = trajetDuPanneau(z, d, disposition, avis);
  return page;
};
const jeux = (page: ParentNode, dans = '') => [...page.querySelectorAll(`${dans} [data-jeu]`)].map(jeuDuClic);

it.each([['relief-collines-ombre', 'route'], ['relief-mer', 'mer']] as const)('le trajet sur %s garde ses calques, sa cadence, ses gestes et ses fiches', (couche, voie) => {
  const page = montrer(zones(['ciel-jour', couche], voie), 'voyage', '<span role="alert">Refus</span>');
  expect(page.querySelector(`[data-couche="${couche}"]`)).not.toBeNull();
  expect(page.querySelector('.trajet')?.getAttribute('data-voie')).toBe(voie === 'route' ? 'terre' : voie);
  expect(page.textContent).toContain('Héros <A>');
  expect(page.querySelector('button button')).toBeNull();
  expect(page.querySelector('[role=alert]')?.textContent).toBe('Refus');
  expect(jeux(page)).toEqual(expect.arrayContaining([partir.jeu, cadence.jeu, lancer.jeu, fiche.jeu]));
  expect(jeux(page)).toHaveLength(4);
});

it('le récit permet de continuer et les autres dispositions gardent leur propre écran', () => {
  const z = zones([]), suite = bouton('suite', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
  const page = montrer({ ...z, 'fenetre.corps': [ligne('recit/issue', 'Arrivée')], 'fenetre.gestes': [suite] }, 'recitDeVoyage');
  expect(jeux(page, '#evenement')).toEqual([suite.jeu]);
  expect(page.querySelector('#evenement')?.textContent).toContain('Arrivée');
  for (const enRoute of ['voyage', 'cascade', 'cascade/oppose', 'destin']) expect(trajetDuPanneau(z, dessins, enRoute, '')).not.toBe('');
  for (const autre of ['repos', 'interlude']) expect(trajetDuPanneau(z, dessins, autre, '')).toBe('');
});

it('le barrage du fleuve montre le risque et transmet le choix au bon obstacle', () => {
  const z = zones(['ciel-jour', 'relief-fleuve', 'equipage-barge'], 'fleuve');
  const barrage = ['deblayer', 'forcer'].map((id) =>
    ({ ...bouton(id, id === 'forcer' ? 'Forcer au bélier' : 'Déblayer à la main', { type: 'jetRegler', args: ['cascade', 'choix', id, 'river-peril-0-obstacle'] }), detail: id === 'forcer' ? 'Dégâts à la coque' : null }));
  const page = montrer({ ...z,
    'fenetre.etape': [ligne('etape', 'Barrage de débris')],
    'fenetre.corps': [...z['fenetre.corps'], { type: 'icone', id: 'voyage/peril', icone: 'nautique/bois-flottant' }],
    'fenetre.reglages': [choix('jetRegler@cascade#choix', 'Choisir', barrage)], 'fenetre.gestes': [], 'groupe.heros': [soldat()],
  });
  expect(page.querySelector('.trajet')?.getAttribute('data-voie')).toBe('fleuve');
  const carton = page.querySelector('#evenement')!;
  for (const dit of ['Barrage de débris', 'Dégâts à la coque']) expect(carton.textContent).toContain(dit);
  expect(jeux(carton)).toEqual(barrage.map((b) => b.jeu));
});

it('l’événement du jour rend le gras de son texte, au récit comme au carton', () => {
  const z = zones([]), evenement = [{ ...ligne('evenement/0', 'Calme'), evenement: { titre: 'Calme', de: null } }, ligne('evenement/0/texte', '**Calme.** Rien ne se passe.')];
  const page = montrer({ ...z, 'fenetre.corps': [...z['fenetre.corps'], ...evenement] });
  expect(page.querySelector('#recit b')?.textContent).toBe('Calme.');
  const carton = montrer({ ...z, 'fenetre.corps': [...z['fenetre.corps'], ...evenement], 'groupe.heros': [soldat(jet(), lancer)] });
  expect(carton.querySelector('#evenement b')?.textContent).toBe('Calme.');
});

it.each(['fleuve', 'air'] as const)('la voie %s se dit à la page, et le temps de la journée se lit au récit', (voie) => {
  const z = zones(['ciel-jour', 'relief-collines-ombre'], voie);
  const page = montrer({ ...z, 'fenetre.corps': [...z['fenetre.corps'], ligne(`${voie}/vent`, 'Vent de côté'), entite('bord/navire', 'Appareil', [])] });
  expect(page.querySelector('.trajet')?.getAttribute('data-voie')).toBe(voie);
  expect(page.querySelector('#recit')?.textContent).toContain('Vent de côté');
});

it('la relâche et le conseil restent jouables au port, après disparition de la carte de voyage', () => {
  const relache = [true, false].map((v) => bouton(String(v), v ? 'Accorder la relâche' : 'Refuser la relâche', { type: 'fenetreChoisir', args: ['relacheATerre', 'accorder', v] }));
  const z = { ...zones([]), 'groupe.heros': [soldat()] };
  const port = montrer({ ...z, 'fenetre.corps': [ligne('relache/port', 'Erengrad')], 'fenetre.gestes': [choix('fenetreChoisir@relacheATerre#accorder', 'Relâche', relache)] }, 'relacheATerre');
  for (const dit of ['Erengrad', 'Refuser la relâche']) expect(port.querySelector('#evenement')?.textContent).toContain(dit);
  expect(jeux(port, '#evenement')).toEqual(relache.map((b) => b.jeu));
  const paie = bouton('paie', 'Paie régulière', { type: 'fenetreChoisir', args: ['conseil', 'paie', 'paie-reguliere'] }, false, 'Bourse insuffisante.');
  const gratuite = bouton('gratuite', 'Pas de paie', { type: 'fenetreChoisir', args: ['conseil', 'paie', 'pas-de-paie'] });
  const payer = (valeurs: Bouton[]) => montrer({ ...z, 'fenetre.corps': [{ type: 'puce', id: 'conseil/solde', ton: 'neutre', libelle: 'Solde due', valeur: '4 CO', detail: null, jeu: null }],
    'fenetre.gestes': [choix('fenetreChoisir@conseil#paie', 'Payer', valeurs)] }, 'conseil');
  const conseil = payer([paie, gratuite]);
  expect(conseil.querySelector('[data-id="paie"]:disabled')).not.toBeNull();
  expect(jeuDuClic(conseil.querySelector('[data-id="gratuite"]'))).toEqual(gratuite.jeu);
  expect(conseil.textContent).toContain('Solde due : 4 CO');
  const recommandee = payer([{ ...paie, refus: null, focus: true }, gratuite]);
  expect([...recommandee.querySelectorAll('#evenement .carte.armee')].map((c) => c.getAttribute('data-id'))).toEqual(['paie']);
});

it('la fuite de vapeur ouvre son Test au bas du carton et garde l’écran des postes du navire', () => {
  const z = zones(['ciel-jour', 'relief-mer', 'equipage-navire'], 'mer');
  const page = montrer({ ...z,
    'fenetre.corps': [...z['fenetre.corps'], { type: 'icone', id: 'voyage/fuite', icone: 'voyage/navire-a-voile' }, entite('bord/navire', 'Cogue', []), ligne('voyage/enjeu', 'Ébouillanté')],
    'groupe.heros': [soldat(jet())],
  });
  expect(page.querySelector('#evenement')?.textContent).toContain('Ébouillanté');
  expect(page.querySelector('#jet')?.textContent).toContain('Initiative');
  expect(page.querySelector('[data-bord="postes"]')).not.toBeNull();
  expect(jeux(page, '#jet')).toContainEqual(partir.jeu);
});

it('la marche réserve les personnages au bandeau de la compagnie', () => {
  const page = montrer({ ...zones(['ciel-jour', 'equipage-pied']), 'groupe.heros': [soldat({ type: 'portrait', id: 'portrait', combattant: 'soldat' })] });
  expect(page.querySelector('[data-couche="ciel-jour"]')).not.toBeNull();
  expect(page.querySelector('[data-couche="equipage-pied"]')).toBeNull();
});

it.each(['terre', 'mer'])('la poursuite sur %s garde la distance, ses issues et ses gestes', (voie) => {
  const page = montrer({ ...zones([]), 'groupe.heros': [soldat()], 'fenetre.corps': [{ type: 'jauge', id: 'poursuite/' + voie, ton: 'neutre', libelle: 'Poursuite', courant: 4, max: 10, texte: '4/10',
    course: { role: 'Poursuivant', nom: 'Les brigands', issues: ['Rattrapés', 'Semés'] } }] }, 'cascade');
  expect(page.querySelector('.trajet')?.getAttribute('data-voie')).toBe(voie);
  expect(page.querySelector('#frise .reste')?.textContent).toContain('Distance 4');
  for (const dit of ['Les brigands', 'Rattrapés à 0', 'Semés à 10']) expect(page.querySelector('#navire')?.textContent).toContain(dit);
  expect(jeux(page)).toContainEqual(partir.jeu);
});

it('les postes de l’étape se jouent l’un après l’autre dans la fenêtre du Test', () => {
  const relancer = bouton('jetRelancer@cascadeEnBande', 'Relancer', { type: 'jetRelancer', args: ['cascadeEnBande', 'soldat'] });
  const poste = { nom: 'Plein air', enjeux: [{ genre: 'reussite', titre: 'Réussite', effet: 'Trouver un abri' }, { genre: 'echec', titre: 'Échec', effet: 'Un État Exténué' }] } as Jet['poste'];
  const tombe = jet({ poste, ton: 'echec', libelle: 'Survie en extérieur', resultat: '55', dr: 'DR −2', verdict: 'Échec' });
  const second = entite('heros/garde', 'Garde', [jet({ id: 'jets/0/1', combattant: 'garde', libelle: 'Perception' })]);
  const page = montrer({ ...zones(['ciel-jour', 'equipage-pied']), 'groupe.heros': [soldat(tombe, relancer), second] });
  const fenetre = page.querySelector('#jet')!;
  expect(page.querySelector('button button')).toBeNull();
  for (const dit of ['Héros <A>', 'Réussite', 'Trouver un abri', 'Un État Exténué', 'Lancer la suite']) expect(fenetre.textContent).toContain(dit);
  expect(fenetre.querySelector('[data-qui="garde"]')).not.toBeNull();
  expect(jeux(fenetre)).toEqual(expect.arrayContaining([relancer.jeu, partir.jeu, fiche.jeu]));
});

const testTente = (qui: string) => choix(`jetRegler@cascadeEnBande#voie/${qui}`, 'Test tenté', ['Cartographe', 'Dessin'].map((v, k) =>
  bouton(`jetRegler@cascadeEnBande#voie/${qui}/${k}`, v, { type: 'jetRegler', args: ['cascadeEnBande', 'voie', String(k), qui] }, k === 0)));

it('le Test tenté se choisit dans la bande des testeurs, hors des plaques du jet', () => {
  const garde = entite('heros/garde', 'Garde', [jet({ id: 'jets/0/1', combattant: 'garde' }), testTente('garde')]);
  const page = montrer({ ...zones(['ciel-jour', 'equipage-pied']), 'groupe.heros': [soldat(jet(), lancer, testTente('soldat')), garde] });
  const bande = page.querySelector('#jet #verdict.tests')!;
  expect(jeux(bande)).toEqual(expect.arrayContaining(testTente('soldat').valeurs.map((v) => v.jeu)));
  expect(jeux(page).filter((j) => j !== null && 'type' in j && j.type === 'jetRegler')).toHaveLength(2);
  expect(bande.textContent).toContain('Test tenté');
});

it('au réglage des participants, le survol d’un portrait dit le nom du héros et ce qu’il apporte au jet', () => {
  const page = document.createElement('main');
  const valeur = { ...bouton('jetRegler@cascade#participants/0', 'Gunnar', { type: 'jetRegler', args: ['cascade', 'participants', ['garde']] }, true), detail: '≤ 35 · Soutien +10' };
  page.innerHTML = epreuveDuGroupe({
    'fenetre.titre': [ligne('titre', 'Perception')],
    'fenetre.reglages': [choix('jetRegler@cascade#participants', 'Participants', [valeur])], 'fenetre.corps': [jet()], 'fenetre.gestes': [partir],
  }, dessins);
  expect(page.querySelector('[data-primitive="testeurs"] [data-bulle]')?.getAttribute('data-bulle')).toBe('Gunnar · ≤ 35 · Soutien +10');
});

it('chaque rangée qui choisit son Test porte le nom de son testeur', () => {
  const page = document.createElement('main');
  page.innerHTML = epreuveDuGroupe({
    'fenetre.reglages': [testTente('soldat'), testTente('garde')],
    'fenetre.corps': [jet({ id: 'rangee/0', qui: 'Soldat' }), jet({ id: 'rangee/1', qui: 'Garde', combattant: 'garde' })], 'fenetre.gestes': [partir],
  }, dessins);
  const bande = page.querySelector('#jet #verdict.tests')!;
  for (const dit of ['Soldat · Test tenté', 'Garde · Test tenté']) expect(bande.textContent).toContain(dit);
  expect(jeux(page).filter((j) => j !== null && 'type' in j && j.type === 'jetRegler')).toHaveLength(4);
});

it('chaque testeur de la bande garde ses gestes : ceux du Test en cours en plaques, ceux des autres repliés à leur nom', () => {
  const quatre = (qui: string) => ['Relancer', 'Ajouter un DR', 'Réussir à coup sûr', 'Pactiser'].map((nom, k) =>
    bouton(`jetGeste${k}@cascadeEnBande/${qui}`, nom, { type: 'jetRelancer', args: ['cascadeEnBande', qui, String(k)] }));
  const bande = ['wanda', 'harbull', 'werner'], page = document.createElement('main');
  page.innerHTML = epreuveDuGroupe({
    'fenetre.corps': bande.map((qui, k) => jet({ id: `rangee/${k}`, qui, combattant: qui })), 'fenetre.gestes': [partir, ...bande.flatMap(quatre)],
  }, dessins);
  expect(page.querySelectorAll('#suites [data-place^="fenetre/plaque-"]'), 'les quatre gestes de Wanda et la suite').toHaveLength(5);
  const replies = page.querySelector('.menu-de-gestes')!.textContent!;
  expect(bande.filter((qui) => replies.includes(qui))).toEqual(['harbull', 'werner']);
  expect(jeux(page), 'aucun geste perdu').toEqual(expect.arrayContaining([partir, ...bande.flatMap(quatre)].map((g) => g.jeu)));
});

it('projette trois cours distinctes à l’arrivée et ne propose que les gestes ouverts par le récit', () => {
  const suite = bouton('fenetreFermer@recitDeVoyage', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
  const cours = new Set<string>();
  for (const enceinte of ['rempart', 'palissade', 'aucune']) {
    const page = montrer({
      'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [],
      'fenetre.corps': [
        ligne('recit/issue', 'Arrivée à Bourg B'), ligne('recit/duree', 'Voyage de 2 h.'), entite('recit/jour/0', 'Jour 1', [ligne('e', 'Une roue casse')]),
        entite(`arrivee/${enceinte}`, 'Bourg B', []),
      ],
      'fenetre.reglages': [], 'fenetre.gestes': [suite],
      'exploration.lieu': [entite('lieu', 'Bourg B', [ligne('sous', enceinte), ligne('recit', 'Une halte.', 'neutre', 'Arrivée à Bourg B · Voyage de 2 h.')])],
      'escale.services': [entite('service/logis', 'Le relais', [ligne('accueil', 'Il reste <un lit>')])],
      'escale.departs': [entite('depart/r1', 'Bourg A', [ligne('sous', '30 km')])],
      'groupe.heros': [soldat()], 'groupe.gestes': [], 'exploration.gestes': [],
    }, 'recitDeVoyage');
    for (const dit of [enceinte, 'Il reste <un lit>', '30 km', 'Une halte.', 'Arrivée à Bourg B', 'Une roue casse']) expect(page.textContent).toContain(dit);
    expect(page.querySelector('#partir')?.textContent, 'les départs, puis le récit sous son nom').toMatch(/Bourg A.*Récit de voyage.*Une roue casse/s);
    expect(jeux(page)).toEqual(expect.arrayContaining([suite.jeu, fiche.jeu]));
    expect(jeux(page)).toHaveLength(2);
    cours.add(page.querySelector('svg svg')!.innerHTML.replace(/relais-\w+-/g, ''));
  }
  expect(cours.size).toBe(3);
});
