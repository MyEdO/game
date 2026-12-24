// @vitest-environment jsdom
/** La compagnie à composer : d'où viennent les recrues, ceux de la salle et les gestes du visé, la campagne à lancer, le
 *  groupe et ses places libres. MyEdO/game#7160, #4411 */
import { expect, it } from 'vitest';
import type { Bouton, Entite } from '../../src/hote/elements';
import { bouton, choix, entite, jauge, ligne, portrait, puce } from '../godot/cibles/propositions/sources/maquettes/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
type Zones = Parameters<typeof monterLeGabarit<'gestion'>>[1];

const PLEIN = 'Le groupe est plein.';
const pretire = (id: string, refus: string | null = null): Entite => entite(`pretire/${id}`, id, [ligne('fiche', 'Humaine · Sorcière'), bouton(`recruter/${id}`, 'Recruter', { type: 'recruterLePretire', args: [id] }, false, refus)]);
const ZONES: Zones = {
  'groupe.titre': [entite('compagnie', 'La Compagnie', [ligne('sous', 'Composer le groupe'), { ...jauge('places', 'Places', 2, 4), texte: '2 sur 4' }])],
  'groupe.coeur': [], 'groupe.avis': [], 'groupe.candidats': [], 'salon.sieges': [],
  'groupe.gestes': [bouton('creation', 'Créer un personnage', { creation: { geste: 'ouvrir', args: [] } })],
  'groupe.import': [bouton('importer', 'Importer un personnage…', { roster: { importer: true } })],
  'groupe.pretires': ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => pretire(id)),
  'groupe.roster': [entite('roster/astrid', 'Astrid', [bouton('recruter/astrid', 'Recruter', { roster: { recruter: 'astrid' } }), bouton('retirer/astrid', 'Supprimer', { roster: { retirer: 'astrid' } })])],
  'groupe.campagnes': [
    { ...entite('campagne/ennemi', 'L’Ennemi Intérieur', [ligne('desc', 'Une place pour Altdorf.'), bouton('lancer/ennemi', 'Lancer', { lancer: 'ennemi' })]), page: entite('affiche/ennemi', 'L’Ennemi Intérieur', [ligne('sur', 'On recherche'), ligne('chapitre', 'Chapitre 1')]) },
    entite('campagne/arene', 'L’Arène', [ligne('desc', 'Du sable et du sang.'), bouton('lancer/arene', 'Lancer', { lancer: 'arene' }, false, 'Il faut un héros.')]),
  ],
  'groupe.heros': [
    entite('heros/bjorn', 'Bjorn', [portrait('bjorn'), ligne('carriere', 'Chasseur'), bouton('renvoyer/bjorn', 'Renvoyer', { type: 'renvoyer', args: ['bjorn'] })]),
    entite('heros/mira', 'Mira', [ligne('carriere', 'Éclaireuse')]),
  ],
};
const poser = (zones: Partial<Zones> = {}, o: Parameters<typeof monterLeGabarit<'gestion'>>[3] = {}) => {
  document.body.innerHTML = monterLeGabarit('gestion', { ...ZONES, ...zones }, dessins, o);
  return document.body;
};
const attributs = (page: HTMLElement, a: string) => [...page.querySelectorAll(`[${a}]`)].map((e) => e.getAttribute(a));
const visees = (page: HTMLElement) => [...page.querySelectorAll('[data-recrue][aria-pressed="true"]')].map((e) => e.getAttribute('data-recrue'));

it('un onglet par provenance qui a des recrues, aucun quand une seule en a', () => {
  expect(attributs(poser(), 'data-provenance')).toEqual(['groupe.pretires', 'groupe.roster']);
  expect(poser().querySelector('.recruter .glose')!.textContent).toBe('5 voyageurs dans la salle, sur 7');
  expect(attributs(poser({ 'groupe.candidats': [entite('candidat/kurt', 'Kurt', [])] }), 'data-provenance')).toHaveLength(3);
  expect(attributs(poser({ 'groupe.roster': [] }), 'data-provenance')).toEqual([]);
  expect(attributs(poser({}, { provenance: 'groupe.roster' }), 'data-recrue')).toEqual(['roster/astrid']);
});

it('la salle montre cinq recrues ; ses flèches en font le tour, fermées quand toutes y tiennent', () => {
  const page = poser();
  expect(attributs(page, 'data-recrue')).toEqual(['pretire/a', 'pretire/b', 'pretire/c', 'pretire/d', 'pretire/e']);
  expect(attributs(page, 'data-tour-de-salle')).toEqual(['1', '1']);
  expect(attributs(poser({}, { tour: 1 }), 'data-recrue')).toEqual(['pretire/f', 'pretire/g']);
  const fleches = poser({}, { provenance: 'groupe.roster' }).querySelectorAll<HTMLButtonElement>('[data-tour-de-salle]');
  expect([...fleches].map((f) => f.disabled)).toEqual([true, true]);
});

it('seule la recrue visée porte ses gestes ; celle du milieu l’est d’abord', () => {
  expect(visees(poser())).toEqual(['pretire/c']);
  const page = poser({}, { recrue: 'pretire/a' });
  expect(visees(page)).toEqual(['pretire/a']);
  expect(jeuDuClic(page.querySelector('.gestes-de-la-recrue .plaque'))).toEqual({ type: 'recruterLePretire', args: ['a'] });
  expect(page.querySelectorAll('.gestes-de-la-recrue')).toHaveLength(1);
  const roster = poser({}, { provenance: 'groupe.roster' });
  expect(jeuDuClic(roster.querySelector('.gestes-de-la-recrue [data-id="retirer/astrid"]'))).toEqual({ roster: { retirer: 'astrid' } });
  expect(roster.querySelectorAll('button button')).toHaveLength(0);
});

it('un groupe plein ferme « Recruter » et dit pourquoi au survol', () => {
  const recruter = poser({ 'groupe.pretires': [pretire('a', PLEIN)] }).querySelector<HTMLButtonElement>('.gestes-de-la-recrue .plaque')!;
  expect([recruter.disabled, recruter.dataset.bulle, jeuDuClic(recruter)]).toEqual([true, PLEIN, null]);
});

it('l’affiche porte la campagne choisie et son lancement, les autres se choisissent à leur avis', () => {
  const page = poser();
  expect(page.querySelector('.affiche-de-campagne')!.textContent).toContain('Chapitre 1');
  expect(jeuDuClic(page.querySelector('.affiche-de-campagne .plaque'))).toEqual({ lancer: 'ennemi' });
  expect(attributs(page, 'data-campagne')).toEqual(['campagne/arene']);
  expect(page.querySelector<HTMLElement>('[data-campagne]')!.dataset.bulle).toBe('Du sable et du sang.');
  const arene = poser({}, { campagne: 'campagne/arene' });
  expect(attributs(arene, 'data-campagne')).toEqual(['campagne/ennemi']);
  expect(arene.querySelector<HTMLElement>('.affiche-de-campagne .plaque')!.dataset.bulle).toBe('Il faut un héros.');
});

it('au bandeau, chaque héros ses gestes, puis les places libres : la première dit que le groupe peut partir', () => {
  const page = poser(), cases = [...page.querySelectorAll('.case-du-heros')];
  expect(cases.map((c) => c.querySelector('.nom-propre')!.textContent)).toEqual(['Bjorn', 'Mira', 'Place libre', 'Place libre']);
  expect(jeuDuClic(cases[0].querySelector('.gestes-de-la-case button'))).toEqual({ type: 'renvoyer', args: ['bjorn'] });
  expect(cases.map((c) => c.textContent!.includes('Le groupe peut partir à deux.'))).toEqual([false, false, true, false]);
  expect(poser({}, { campagne: 'campagne/arene' }).textContent).not.toContain('peut partir');
});

it('en ligne, une place libre choisit son siège', () => {
  const siege = choix('emplacement/2', 'Aventurier 3', [bouton('emplacement/2/0', 'Vous', { type: 'affecterLEmplacementAuSiege', args: [2, 0] }, true), bouton('emplacement/2/1', 'Lena', { type: 'affecterLEmplacementAuSiege', args: [2, 1] })]);
  const valeurs = poser({ 'salon.sieges': [siege] }).querySelectorAll('.siege .segments>button');
  expect([...valeurs].map((v) => v.textContent)).toEqual(['Vous', 'Lena']);
  expect(jeuDuClic(valeurs[1])).toEqual({ type: 'affecterLEmplacementAuSiege', args: [2, 1] });
});

it('la croix ne se pose que si la page a de quoi fermer ; les refus de la partie se lisent sous Recruter', () => {
  expect(poser().querySelector('[data-a="fermer-panneau"]')).toBeNull();
  expect(poser({}, { fermer: true }).querySelector('[data-a="fermer-panneau"]')).not.toBeNull();
  expect(poser({ 'groupe.avis': [ligne('refus', 'Le fichier ne se lit pas.')] }).querySelector('.recruter')!.textContent).toContain('Le fichier ne se lit pas.');
});

it('sans campagnes à choisir, l’affiche dit le départ de la page ; ses gestes locaux restent du texte, le premier ouvert armé', () => {
  const partir = { id: 'a" data-jeu="b', libelle: '<b>Partir</b>', refus: 'Il faut un chef.' }, prete = { id: 'composer', libelle: 'Bande prête', refus: null };
  const page = poser({ 'groupe.campagnes': [] }, { depart: { nom: 'Malepierre', desc: 'Il faut un chef.', gestes: [partir, prete] } });
  expect(page.querySelector('.campagnes .ruban')!.textContent).toBe('Départ');
  expect(page.querySelector('.affiche-de-campagne .titre')!.textContent).toBe('Malepierre');
  const gestes = [...page.querySelectorAll<HTMLButtonElement>('.affiche-de-campagne [data-geste]')];
  expect(gestes.map((b) => [b.dataset.geste, b.dataset.jeu, b.textContent, b.disabled, b.dataset.bulle ?? '', b.classList.contains('armee')]))
    .toEqual([[partir.id, undefined, partir.libelle, true, partir.refus, false], [prete.id, undefined, prete.libelle, false, '', true]]);
  expect(page.querySelector('.affiche-de-campagne b')).toBeNull();
  expect(page.textContent, 'le départ fermé, le groupe ne peut pas partir').not.toContain('peut partir');
});

it('le départ qui attend une réponse ne laisse ni recruter ni créer', () => {
  const page = poser({}, { depart: { nom: 'Altdorf', desc: 'Abandonner ?', gestes: [{ id: 'continuer', libelle: 'Continuer', refus: null }], attend: true } });
  expect([page.querySelector('.recruter'), page.querySelector('.salle-des-recrues')]).toEqual([null, null]);
  expect(page.querySelectorAll('.case-du-heros')).toHaveLength(4);
});

it('la recrue du milieu déjà prise, la première encore libre est visée', () => {
  expect(visees(poser({ 'groupe.pretires': [pretire('a', PLEIN), pretire('b'), pretire('c', PLEIN)] }))).toEqual(['pretire/b']);
});

it('un groupe de plus de quatre places en montre quatre, puis une libre après ses membres', () => {
  const places = (tenues: number) => {
    const membres = Array.from({ length: tenues }, (_, k) => entite(`heros/m${k}`, `Membre ${k}`, [jauge('blessures', 'Blessures', 9, 9)]));
    return [...poser({ 'groupe.titre': [entite('compagnie', 'La bande', [jauge('places', 'Places', tenues, 15)])], 'groupe.heros': membres }).querySelectorAll('.case-du-heros')].map((c) => c.querySelector('.nom-propre')!.textContent);
  };
  expect(places(1)).toEqual(['Membre 0', 'Place libre', 'Place libre', 'Place libre']);
  expect(places(5).slice(4)).toEqual(['Membre 4', 'Place libre']);
  expect(document.querySelector('#bandeau .jauge'), 'les Blessures attendent la partie').toBeNull();
});

it('la salle peinte tient un voyageur debout par recrue et une chaise par place libre', () => {
  const silhouettes = (o: Parameters<typeof poser>[1]) => poser({}, o).querySelectorAll('.decor-d-ecran circle[r="10.5"]').length;
  expect(silhouettes({})).toBe(0);
  expect(silhouettes({ salle: true })).toBe(5 + 2);
  expect(document.querySelectorAll('.decor-d-ecran path[stroke-dasharray]')).toHaveLength(2);
});

it('le cartouche dit la compagnie, puis ses places et sa bourse à leur ligne', () => {
  const compagnie = ZONES['groupe.titre']![0] as Entite;
  const page = poser({ 'groupe.titre': [{ ...compagnie, elements: [...compagnie.elements, puce('bourse', 'Bourse', '12/–')] }] });
  expect([...page.querySelectorAll('#titre .sous-titre')].map((e) => e.textContent)).toEqual(['Composer le groupe', '2 sur 4 · Bourse 12/–']);
});

it('un voyageur à gages dit ce qu’il demande sous son nom, le pré-tiré ne demande rien (MyEdO/game#7169)', () => {
  const kurt = entite('candidat/kurt', 'Kurt', [ligne('fiche', 'Humain · Batelier'), puce('gages', 'Gages', '1 CO'), bouton('engager/kurt', 'Engager · 1 CO', { type: 'changerDeCompagnie', args: ['kurt'] })]);
  const dits = (o: Parameters<typeof poser>[1]) => [...poser({ 'groupe.candidats': [kurt] }, o).querySelectorAll('.recrue .etat')].map((e) => e.textContent);
  expect(dits({ provenance: 'groupe.candidats' })).toEqual(['Gages 1 CO']);
  expect(dits({})).toEqual([]);
});

it('« Modifier », sur la case d’un membre, ouvre la création sur lui (MyEdO/game#7167)', () => {
  const ouvrir: Bouton['jeu'] = { creation: { geste: 'ouvrir', args: ['lena'] } };
  const page = poser({ 'groupe.heros': [entite('heros/lena', 'Lena', [bouton('modifier/lena', 'Modifier', ouvrir)])] });
  const geste = page.querySelector<HTMLButtonElement>('.gestes-de-la-case button')!;
  expect([geste.textContent, JSON.parse(geste.dataset.jeu!)]).toEqual(['Modifier', ouvrir]);
});
