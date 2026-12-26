// @vitest-environment jsdom
/** La bataille de masse : les Scènes et leurs postés, la fenêtre qui poste et celle du facteur, le choc et l'issue en carton. MyEdO/game#7160, #5236. */
import { expect, it } from 'vitest';
import { bouton, jauge, ligne, puce, type Bouton, type Choix, type Element, type Entite, type Jet } from '../../src/hote/elements';
import { batailleDuPanneau } from './bataille';
import { jeuDuClic, type DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-portrait="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const NOMS = { mira: 'Mira Vogel', bjorn: 'Bjorn Ek' };
const heros = Object.entries(NOMS).map(([id, nom]): Entite => ({ type: 'entite', id: `heros/${id}`, nom, ton: 'neutre', elements: [] }));
const jet: Jet = { type: 'jet', id: 'choc', ton: 'reussite', qui: null, combattant: null, libelle: 'Puissance', cible: '≤ 50', resultat: '12', dr: '+4 DR', verdict: 'Réussite', modificateurs: [puce('bonus', 'Bonus', '+10')], detail: null };
const armee = (camp: 'allie' | 'ennemi', nom: string, puissance: number, choc?: { jet: Jet; ote: string }): Entite => ({
  type: 'entite', id: `armee/${camp}`, nom, ton: 'neutre', elements: [{ ...jauge('puissance', 'Puissance', [puissance, 100]), texte: `${puissance} · départ 60` }], ...(choc ? { choc } : {}) });
const poster = (scene: string, id: keyof typeof NOMS, presse: boolean): Bouton => ({ ...bouton(id, NOMS[id], { type: 'fenetreChoisir', args: ['batailleDeMasse', presse ? 'retirerDuPoste' : 'ajouterAuPoste', scene, id] }, presse), sur: id, exige: 'Commandement · ≤ 42' });
const engager = (scene: string) => ({ type: 'fenetreChoisir', args: ['batailleDeMasse', 'scene', scene] });
const scene = (id: string, nom: string, postes: Element[] = [], resolue = false): Entite => ({
  type: 'entite', id: `scene/${id}`, nom, ton: resolue ? 'reussite' : 'neutre', elements: [puce('effet', '−5 Puissance', null), ...postes, bouton('engager', 'Résoudre', engager(id), false, resolue ? 'Déjà résolue' : null)] });
const choix = (id: string, valeurs: Bouton[]): Choix => ({ type: 'choix', id, ton: 'neutre', libelle: 'Choisir', focus: false, refus: null, valeurs });
const motivation = (tient: boolean) => scene('motivation', 'Motivation', [choix('postes', [poster('motivation', 'mira', tient), poster('motivation', 'bjorn', false)])]);
const spectaculaire = { type: 'fenetreChoisir', args: ['batailleDeMasse', 'engager', true] };
const quitter = { type: 'fenetreFermer', args: ['batailleDeMasse'] };
const FACTEUR = 'bataille/choisirAlea';
const zones = (corps: Element[]) => ({
  'fenetre.titre': [ligne('titre', 'La bataille')], 'groupe.heros': heros, 'fenetre.corps': corps,
  'fenetre.gestes': [bouton('fenetreFermer@batailleDeMasse', 'Terminer la bataille', quitter)],
});
const auRound = (...scenes: Entite[]) => zones([ligne('bataille/round', 'Round 1 / 3'), armee('allie', 'La garnison', 50), armee('ennemi', 'La horde', 55), ligne('bataille/terrain', 'La plaine détrempée'), ...scenes,
  bouton('bataille/tirerAlea', 'Tirer un facteur', { type: 'fenetreChoisir', args: ['alea', null] }), choix(FACTEUR, [bouton('peur', 'Peur', { type: 'fenetreChoisir', args: ['alea', 'peur'] })]),
  bouton('bataille/geste/0', 'Test spectaculaire', spectaculaire)]);
const monter = (z: ReturnType<typeof zones>, ouverte?: string) => { const page = document.createElement('div'); page.innerHTML = batailleDuPanneau(z, dessins, 'batailleDeMasse', '', { ouverte }); return page; };
const laScene = (page: HTMLElement, id: string) => page.querySelector<HTMLElement>(`.champ-des-scenes [data-id="scene/${id}"]`)!;

it('une Scène montre ses postés et la place qu’elle offre, s’engage, et une seule est armée', () => {
  expect(batailleDuPanneau(auRound(motivation(true)), dessins, 'voyage', '')).toBe('');
  const page = monter(auRound(scene('pluie', 'Pluie de flèches', [], true), motivation(true), scene('assaut', 'Assaut')));
  expect(laScene(page, 'motivation').querySelector('[data-portrait="mira"]')).not.toBeNull();
  expect(laScene(page, 'motivation').querySelector('[data-bataille="scene/motivation"] .medaillon')).not.toBeNull();
  expect(jeuDuClic(laScene(page, 'motivation').querySelector('[data-id="engager"]'))).toEqual(engager('motivation'));
  expect([...page.querySelectorAll('.champ-des-scenes .vise[data-id]')].map((s) => s.getAttribute('data-id'))).toEqual(['scene/motivation']);
  expect(laScene(page, 'pluie').classList.contains('ferme')).toBe(true);
  expect(laScene(page, 'assaut').querySelector('[data-bataille]')).toBeNull();
  expect(page.querySelector('#puissance')?.textContent).toMatch(/Pluie de flèches\s*Jouée[\s\S]*Motivation\s*Mira[\s\S]*Assaut\s*Tout le groupe/);
  expect(jeuDuClic(page.querySelector('#puissance [data-id="bataille/geste/0"]'))).toEqual(spectaculaire);
  expect(page.querySelector('#recit')?.textContent).toContain('La plaine détrempée');
});

it('la fenêtre d’une Scène poste ou retire chaque héros, avec le Test qu’il y ferait', () => {
  const page = monter(auRound(motivation(true)), 'scene/motivation');
  const carte = (id: string) => page.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
  expect(jeuDuClic(carte('mira'))).toEqual({ type: 'fenetreChoisir', args: ['batailleDeMasse', 'retirerDuPoste', 'motivation', 'mira'] });
  expect(jeuDuClic(carte('bjorn'))).toEqual({ type: 'fenetreChoisir', args: ['batailleDeMasse', 'ajouterAuPoste', 'motivation', 'bjorn'] });
  expect(carte('bjorn').textContent).toContain('Commandement · ≤ 42');
  expect([carte('mira').textContent?.includes('posté'), carte('bjorn').textContent?.includes('posté')]).toEqual([true, false]);
  expect(page.querySelector('[data-piece="retour"][data-bataille=""]')?.textContent).toContain('Revenir au champ');
});

it('le facteur se tire ou se choisit ; plus de trois Scènes se tiennent sur deux rangées, le terrain au panneau', () => {
  const page = monter(auRound(motivation(false), scene('a', 'A'), scene('b', 'B'), scene('c', 'C')), FACTEUR);
  expect(jeuDuClic(page.querySelector('[data-id="peur"]'))).toEqual({ type: 'fenetreChoisir', args: ['alea', 'peur'] });
  expect(page.querySelector(`[data-bataille="${FACTEUR}"]`)?.getAttribute('aria-expanded')).toBe('true');
  expect(page.querySelector('.champ-des-scenes')?.classList.contains('en-rangees')).toBe(true);
  expect(page.querySelector('#recit')).toBeNull();
  expect(page.querySelector('#puissance')?.textContent).toContain('La plaine détrempée');
});

it('le Test spectaculaire tombé montre les deux dés, ce que chacun ôte, et la suite', () => {
  const suivant = { type: 'fenetreValider', args: ['batailleDeMasse'] };
  const page = monter(zones([ligne('bataille/round', 'Round 1 / 3'), armee('allie', 'La garnison', 42, { jet, ote: '15' }), armee('ennemi', 'La horde', 40, { jet: { ...jet, ton: 'echec', verdict: 'Échec', resultat: '88' }, ote: '8' }),
    { ...bouton('bataille/geste/0', 'Rassemblement', spectaculaire), sur: 'mira' }, bouton('bataille/geste/1', 'Round suivant', suivant)]));
  const carton = page.querySelector<HTMLElement>('#epreuve')!;
  expect(carton.querySelector('[data-id="armee/allie"]')?.textContent).toMatch(/12[\s\S]*Puissance ≤ 50 \+10[\s\S]*Réussite[\s\S]*ôte 15/);
  expect(carton.querySelector('[data-id="armee/ennemi"]')?.textContent).toMatch(/88[\s\S]*Échec[\s\S]*ôte 8/);
  expect(carton.querySelector('.milieu')?.textContent).toMatch(/42 contre 40[\s\S]*réduisent l’ennemi de 15, l’ennemi réduit les Personnages de 8/);
  expect(carton.querySelector('[data-id="bataille/geste/0"]')?.textContent).toContain('Rassemblement : Mira');
  expect(jeuDuClic(carton.querySelector('[data-id="bataille/geste/1"]'))).toEqual(suivant);
  expect(page.querySelector('.champ-des-scenes')).toBeNull();
});

it.each([
  { reste: 21, dit: 'En fuite', doitFuir: true },
  { reste: 0, dit: 'Détruite', doitFuir: false },
])('l’issue dit qui l’emporte et rend la main ; le vaincu à $reste : $dit', ({ reste, dit, doitFuir }) => {
  const page = monter(zones([armee('allie', 'La garnison', 42), armee('ennemi', 'La horde', reste), ligne('bataille/issue', 'La garnison l’emporte', 'reussite', 'Rounds de bataille joués : 3')]));
  const carton = page.querySelector<HTMLElement>('#epreuve')!;
  expect(carton.querySelector('[data-id="armee/allie"]')?.textContent).toContain('Victoire');
  expect(carton.querySelector('[data-id="armee/ennemi"]')?.textContent).toContain(dit);
  expect(carton.querySelector('.milieu')?.textContent).toContain('Rounds de bataille joués : 3');
  expect(carton.querySelector('.milieu')?.textContent?.includes('doit fuir')).toBe(doitFuir);
  expect(jeuDuClic(carton.querySelector('.gestes [data-id]'))).toEqual(quitter);
  expect(page.querySelector('[data-piece="retour"]')).toBeNull();
});
