// @vitest-environment jsdom
/** L'interlude du kit sur la maquette validée `interlude-interlude-en-ville` (`hotes/godot/cibles/validees.json`) : les
 *  Activités restantes à gauche, les lieux de la ville sur son plan, le lieu ouvert à droite, les avis au sceau, l'Activité
 *  de chaque héros au bandeau. Le registre de l'interlude reste séparé des héros. MyEdO/game#5742, #5236, #6503, #5481 */
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Jeu, LieuDuGeste } from '../../src/hote/elements';
import { appelDuFormulaire, brancherLesElements, type DessinsDeLHote } from './elements';
import type { GesteEnRond } from './kit';
import { lieu } from './lieu';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const soldat: Entite = {
  type: 'entite', id: 'repit/soldat', nom: 'Soldat', ton: 'neutre',
  elements: [{
    type: 'formulaire', verbe: 'fenetreChoisir', id: 'apport/soldat', refus: null, focus: false, libelle: 'Apport',
    champs: [
      { type: 'fixe', id: 'fenetre', nom: 'fenetre', valeur: 'interlude', optionnel: false },
      { type: 'fixe', id: 'axe', nom: 'axe', valeur: 'apport', optionnel: false },
      { type: 'saisieNombre', id: 'valeur', nom: 'valeur', valeur: 0, min: 0, max: 2400, pas: 1, libelle: 'Apport', optionnel: false, ton: 'neutre' },
      { type: 'fixe', id: 'pid', nom: 'pid', valeur: 'soldat', optionnel: false },
    ],
  }],
};
const colonie: Entite = {
  type: 'entite', id: 'domaine/comptoir', nom: 'Comptoir', ton: 'neutre',
  elements: [{ type: 'entite', id: 'etablissement/ferme', nom: 'Ferme', ton: 'neutre',
    elements: [{ type: 'puce', id: 'fait/0', libelle: 'Structure', valeur: 'Vacante', ton: 'neutre', detail: null, jeu: null }] }],
};

const PORT: LieuDuGeste = { id: 'port', nom: 'Port', icone: 'voyage/ancre', rang: 1, quartier: 'Les quais', hote: { dit: 'On embauche.' } };
const TAVERNE: LieuDuGeste = { id: 'taverne', nom: 'Taverne', icone: 'repos/chope', rang: 0 };
const BANQUE: LieuDuGeste = { id: 'banque', nom: 'Banque', icone: 'marchand/pieces', rang: 2, quoi: 'Opérations bancaires' };

/** Un héros de l'interlude tel que la projection le pose (`herosDeLInterlude`) à la phase des Activités : ses
 *  Activités restantes en jauge, l'Événement de sa période, l'Activité qu'il compose s'il en compose une, le choix de
 *  l'Activité, chacune à son lieu, le dépôt à la banque et le bouton qui la pratique. */
const membre = (id: string, nom: string, restantes: number, recues: number, evenement: string, composee?: string): Entite => {
  const activite = (k: number, libelle: string, lieu: LieuDuGeste, refus: string | null = null): Bouton => ({
    type: 'bouton', id: `activite/${k}`, libelle, jeu: { type: 'fenetreChoisir', args: ['interlude', 'activite', libelle, id] }, presse: composee === libelle, focus: false, detail: null, touche: null, refus,
    lieu, dessin: 'repos/chope', apercu: { nom: libelle, faits: `Test de ${libelle}` },
  });
  return {
    type: 'entite', id: `repit/${id}`, nom, ton: 'neutre',
    elements: [
      { type: 'jauge', id: 'restantes', ton: 'neutre', libelle: 'Activités restantes', courant: restantes, max: recues, texte: `${restantes} / ${recues}` },
      { type: 'puce', id: 'px', ton: 'neutre', libelle: 'PX', valeur: '50', detail: null, jeu: null },
      { type: 'puce', id: 'bourse', ton: 'neutre', libelle: 'Bourse', valeur: '3 CO', detail: null, jeu: null },
      { type: 'puce', id: 'evenement', ton: 'neutre', libelle: 'Événement', valeur: evenement, detail: null, jeu: null },
      ...(composee ? [{ type: 'entite', id: 'composee', ton: 'neutre', nom: composee, lieu: PORT, elements: [{ type: 'icone', id: 'icone', icone: 'repos/chope' }, { type: 'ligne', id: 'enjeu', ton: 'neutre', texte: 'Réussite : un gain.', detail: null, touche: null }] } satisfies Entite] : []),
      { type: 'choix', id: 'activite', ton: 'neutre', libelle: 'Activité', focus: false, refus: null, valeurs: [
        activite(0, 'Revenus', PORT), activite(1, 'Contrebande', PORT, 'Exige un bateau.'), activite(2, 'Pêche', PORT), activite(3, 'Ragots', TAVERNE),
      ] },
      ...(composee ? [{ type: 'bouton', id: 'pratiquer', libelle: 'Entreprendre', jeu: { type: 'pratiquerActivite', args: [id] }, presse: false, focus: false, detail: null, touche: null, refus: null } satisfies Bouton] : []),
      { type: 'formulaire', id: `depot/${id}`, libelle: 'Dépôt', verbe: 'deposer', focus: false, refus: null, champs: [], lieu: BANQUE },
    ],
  };
};
/** La carte d'un héros du groupe (`herosDuGroupe`) : son portrait, sa carrière, ses Blessures. */
const carteDuHeros = (id: string, nom: string, carriere: string): Entite => ({
  type: 'entite', id: `heros/${id}`, nom, ton: 'neutre',
  elements: [
    { type: 'portrait', id: 'portrait', combattant: id },
    { type: 'ligne', id: 'carriere', ton: 'neutre', texte: carriere, detail: null, touche: null },
    { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 11, max: 12, texte: '11 / 12' },
    { type: 'bouton', id: `fiche/${id}`, libelle: 'Fiche', jeu: { fiche: { porteur: id } }, presse: false, focus: false, detail: null, touche: null, refus: null },
  ],
});
const ligne = (id: string, texte: string, detail: string | null = null): Element => ({ type: 'ligne', id, ton: 'neutre', texte, detail, touche: null });

const CLORE = { type: 'fenetreValider', args: ['interlude'] } satisfies Bouton['jeu'];

/** L'interlude : Bjorn compose une Activité, Mira n'en compose aucune. */
const interlude = (selection = {}, { restantes = 1, aMira = 2, ...o }: { restantes?: number; aMira?: number; sortie?: GesteEnRond } = {}) => {
  const page = document.createElement('main');
  page.innerHTML = lieu({
    'fenetre.titre': [{ type: 'ligne', id: 'titre', ton: 'neutre', texte: 'Entre deux aventures', detail: null, touche: null }],
    'fenetre.corps': [
      ligne('repit/semaines', '1 semaine de répit', '1 Activité par semaine, 3 au plus'),
      ligne('repit/regional', 'Événement régional : Météo radieuse'), ligne('repit/cloture', 'Le groupe perdra 3 CO.'),
      ligne('repit/entretien/forge', 'La forge ferme sans entretien.'),
      membre('bjorn', 'Bjorn', restantes, 3, 'Profits abondants', 'Revenus'), membre('mira', 'Mira', aMira, 3, 'Rien à signaler'),
    ],
    'fenetre.gestes': [{ type: 'bouton', id: 'fenetreValider@interlude', libelle: 'Clore l’interlude', jeu: CLORE, presse: false, focus: false, detail: null, touche: null, refus: null }],
    'groupe.heros': [carteDuHeros('bjorn', 'Bjorn', 'Chasseur'), carteDuHeros('mira', 'Mira', 'Éclaireuse')],
  }, dessins, selection, o);
  return page;
};
/** La pièce de la maquette au rôle `role`. */
const auRole = (page: HTMLElement, role: string) => page.querySelector(`[data-piece="${role}"]`)!;
const enseignes = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('.enseigne')];

describe('l’interlude sur la maquette validée', () => {
  it('les Activités restantes tiennent la colonne de gauche : le rythme, un rang par héros, son Événement et ses losanges', () => {
    const gauche = auRole(interlude(), 'colonne-gauche');
    expect(gauche.querySelector('.ruban')?.textContent).toBe('L’interlude');
    expect(gauche.querySelector('.titre')?.textContent).toBe('Activités restantes');
    expect(gauche.querySelector('.sous-titre')?.textContent).toBe('1 Activité par semaine, 3 au plus');
    const rangs = [...gauche.querySelectorAll<HTMLElement>('.habitant')];
    expect(rangs.map((r) => r.querySelector('.rang .sous-titre')?.textContent)).toEqual(['Événement · Profits abondants', 'Événement · Rien à signaler']);
    expect(rangs.map((r) => [r.querySelectorAll('.pas > i').length, r.querySelectorAll('.pas > i:not(.vide)').length])).toEqual([[3, 1], [3, 2]]);
    expect(rangs[0].querySelector('.pas')?.getAttribute('aria-label')).toBe('1 sur 3');
  });

  it('la clôture nomme d’abord les héros dont il reste des Activités, un second clic la joue ; sans reste, le premier la joue', () => {
    const joues: Jeu[] = [];
    const clore = (restantes: number, aMira: number) => {
      const page = interlude({}, { restantes, aMira });
      brancherLesElements(page, (jeu) => joues.push(jeu));
      return page.querySelector<HTMLButtonElement>('[data-id="fenetreValider@interlude"]')!;
    };
    const retenue = clore(1, 2);
    retenue.click();
    expect(joues).toEqual([]);
    expect(retenue.dataset.bulle).toBe('Il reste des Activités, perdues à la clôture : Bjorn, Mira. Cliquez encore pour clore.');
    retenue.click();
    clore(0, 0).click();
    expect(joues).toEqual([CLORE, CLORE]);
  });

  it('le plan porte une enseigne par lieu, du haut au bas par rang, une épingle sous chacune', () => {
    const page = interlude();
    expect(enseignes(page).map((e) => [e.dataset.service, e.querySelector('.rubrique')?.textContent])).toEqual([['port', 'Revenus'], ['taverne', 'Ragots'], ['banque', 'Opérations bancaires']]);
    const hauteur = (service: string) => parseFloat(enseignes(page).find((e) => e.dataset.service === service)!.style.top);
    expect([hauteur('taverne') < hauteur('port'), hauteur('port') < hauteur('banque')]).toEqual([true, true]);
    expect(page.querySelectorAll('.epingles circle')).toHaveLength(3);
    expect(page.querySelectorAll('.epingles circle.choisie')).toHaveLength(1);
  });

  it('au-delà de huit lieux, chacun garde une épingle à lui sur le plan', () => {
    const page = document.createElement('main');
    page.innerHTML = lieu({ 'fenetre.corps': [{ type: 'entite', id: 'repit/bjorn', nom: 'Bjorn', ton: 'neutre', elements: [{ type: 'choix', id: 'activite', ton: 'neutre', libelle: 'Activité', focus: false, refus: null,
      valeurs: Array.from({ length: 16 }, (_, k): Bouton => ({ type: 'bouton', id: `activite/${k}`, libelle: `A${k}`, jeu: { type: 'fenetreChoisir', args: [] }, presse: false, focus: false, detail: null, touche: null, refus: null, lieu: { id: `l${k}`, nom: `L${k}`, icone: 'x', rang: k } })) }] }] }, dessins);
    const places = enseignes(page).map((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
    expect(new Set(places.map(String)).size).toBe(16);
    expect(places.every(([x, y]) => x > 0 && x < 100 && y > 10 && y < 100)).toBe(true);
  });

  it('le lieu ouvert tient la colonne de droite : celui de l’Activité prise, en entier, les autres en médaillons, les fermées en dernier', () => {
    const droite = auRole(interlude(), 'colonne-droite');
    expect(droite.querySelector('.ruban')?.textContent).toBe('Les quais');
    expect(droite.querySelector('.titre')?.textContent).toBe('Port');
    expect(droite.querySelector('.pnj')?.textContent).toBe('On embauche.');
    expect(droite.querySelector('.activite.prise')?.textContent).toContain('Test de Revenus');
    expect(droite.querySelector('.activite.prise i')?.textContent).toBe('Réussite : un gain.');
    const breves = [...droite.querySelectorAll<HTMLButtonElement>('.activite-breve > button')];
    expect(breves.map((b) => [b.getAttribute('aria-label'), b.disabled, b.dataset.bulle])).toEqual([['Pêche', false, undefined], ['Contrebande', true, 'Exige un bateau.']]);
    expect(droite.querySelector('[data-id="pratiquer"]')).not.toBeNull();
  });

  it('un autre lieu offre ses Activités à leur nom, sans l’envoi de l’Activité prise ailleurs', () => {
    const droite = auRole(interlude({ service: 'taverne' }), 'colonne-droite');
    expect(droite.querySelector('.titre')?.textContent).toBe('Taverne');
    expect([...droite.querySelectorAll('button.activite')].map((b) => b.querySelector('.nom-propre')?.textContent)).toEqual(['Ragots']);
    expect(droite.querySelector('.activite.prise, [data-id="pratiquer"]')).toBeNull();
    expect(auRole(interlude({ service: 'banque' }), 'colonne-droite').querySelector('[data-id="depot/bjorn"]')).not.toBeNull();
  });

  it('les avis se posent sous les Activités restantes, chacun à son sceau, l’entretien et l’événement régional compris', () => {
    const note = auRole(interlude(), 'note');
    expect([...note.querySelectorAll('.avis')].map((a) => [a.querySelector('[data-primitive="sceau"]') !== null, a.textContent])).toEqual([
      [true, 'Le groupe perdra 3 CO.'], [true, 'La forge ferme sans entretien.'], [true, 'Événement régional : Météo radieuse'],
    ]);
    expect(interlude().querySelector('.interlude')?.textContent?.match(/Événement régional/g)).toHaveLength(1);
  });

  it('le bandeau dit l’Activité que chacun mène, ou l’attente du héros choisi ; sa case le choisit, puis ouvre sa fiche', () => {
    const page = interlude({ membre: 'repit/mira' });
    const [bjorn, mira] = [...page.querySelectorAll<HTMLElement>('.case-du-heros')];
    expect(bjorn.querySelector('.sous-titre')?.textContent).toBe('Chasseur');
    expect(bjorn.querySelector('.dit p')?.textContent).toBe('Revenus');
    expect(bjorn.dataset.membreDuLieu).toBe('repit/bjorn');
    expect(mira.querySelector('.etiquette')?.textContent).toBe('À envoyer en ville');
    expect([mira.classList.contains('choisi'), mira.dataset.membreDuLieu, mira.dataset.jeu?.includes('fiche')]).toEqual([true, undefined, true]);
    expect(bjorn.querySelector('.etiquette')).toBeNull();
  });

  it('sans Activité restante, le héros choisi n’attend plus d’être envoyé, à sa case ni sur le plan', () => {
    const dit = (restantes: number) => { const page = interlude({}, { restantes }); return [page.querySelector('.case-du-heros .etiquette')?.textContent, page.querySelectorAll('.fantome').length]; };
    expect([dit(1), dit(0)]).toEqual([['À envoyer en ville', 1], [undefined, 0]]);
  });

  it('ce qui quitte la partie se tient au coin de l’écran, jamais au milieu des services', () => {
    const sortie = { libelle: 'Écran titre', attrs: 'data-observer', icone: dessins.icone('interface/revenir') }, page = interlude({}, { sortie });
    expect(page.querySelector('[data-primitive="coins"] [data-observer]')?.getAttribute('aria-label')).toBe('Écran titre');
    expect(auRole(page, 'colonne-droite').querySelector('[data-observer]')).toBeNull();
  });

  it('le titre nomme l’écran, puis sa durée', () => {
    const titre = auRole(interlude(), 'cartouche');
    expect(titre.querySelector('.n')?.textContent).toBe('Entre deux aventures');
    expect(titre.querySelector('.sous-titre')?.textContent).toBe('1 semaine de répit');
  });

  it('une enseigne porte le portrait des héros qui s’y rendent, et l’ombre du héros choisi au lieu ouvert', () => {
    const port = (selection = {}) => enseignes(interlude(selection)).find((e) => e.dataset.service === 'port')!;
    const visages = (e: HTMLElement, qui: string) => [...e.querySelectorAll(qui)].map((p) => p.getAttribute('data-qui'));
    expect([visages(port(), '.qui > .portrait'), visages(port(), '.fantome > .portrait')]).toEqual([[], ['bjorn']]);
    expect([visages(port({ membre: 'repit/mira', service: 'taverne' }), '.qui > .portrait'), visages(port({ membre: 'repit/mira', service: 'taverne' }), '.fantome > .portrait')]).toEqual([['bjorn'], []]);
  });
});

it('le domaine ouvre ses structures sans prendre une place du groupe ni devenir un héros sélectionnable', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [colonie, soldat] }, dessins, { service: 'domaines' });
  expect(page.querySelectorAll('.habitant')).toHaveLength(1);
  expect(page.querySelector('.habitant')?.textContent).toContain('Soldat');
  expect(page.querySelector('[data-service="domaines"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(page.querySelector('.services')?.textContent).toContain('Ferme');
  expect(page.querySelector('.services')?.textContent).toContain('Vacante');
});

it('l’apport saisi passe au bon associé par un argument numérique', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [soldat] }, dessins);
  expect(page.querySelector('[data-service="domaines"]')).toBeNull();
  const formulaire = page.querySelector('form')!;
  formulaire.querySelector('input[type="number"]')!.setAttribute('value', '240');
  expect(appelDuFormulaire(formulaire)).toEqual({ type: 'fenetreChoisir', args: ['interlude', 'apport', 240, 'soldat'] });
});
