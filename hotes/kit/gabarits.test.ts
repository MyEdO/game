// @vitest-environment jsdom
// MyEdO/game#5236, MyEdO/game#6789
import { afterEach, describe, expect, it } from 'vitest';
import { zonesDeLEditeur } from '../../src/hote/editeur';
import type { Bouton, Choix, Element, Entite, Formulaire, Jeu, JoueurDuSalon, Ligne } from '../../src/hote/elements';
import { emptyNarratif, emptyScene, ouvrirLEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import { CADRES, PLACES } from './ecran';
import { brancherLesElements, jeuDuClic, type DessinsDeLHote } from './elements';
import { GABARITS, monterLeGabarit } from './gabarits';

/** Les dessins de l'hôte de test : chaque dessin vide, un plan sans motif. */
const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }),
  fond: () => '',
  paysage: () => '',
  portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} },
  decor: { largeur: 100, hauteur: 64 },
};

const bouton = (id: string, libelle: string, jeu: Jeu, refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse: false, focus: false, detail: null, touche: null, refus });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const ligne = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });

/** Les zones de la compagnie à composer, à la forme que `zonesDeLaPartie` leur donne (`src/hote/groupe.ts`). */
const ZONES = {
  'groupe.titre': [entite('compagnie', 'La Compagnie', [
    { type: 'ligne', id: 'sous', ton: 'neutre', texte: 'Composer le groupe', detail: null, touche: null },
    { type: 'jauge', id: 'places', ton: 'neutre', libelle: 'Places', courant: 3, max: 4, texte: '3 sur 4' },
    { type: 'puce', id: 'bourse', ton: 'neutre', libelle: 'Bourse', valeur: '7 CO', detail: null, jeu: null },
  ])],
  'groupe.candidats': [entite('candidat/kurt', 'Kurt', [
    { type: 'ligne', id: 'fiche', ton: 'neutre', texte: 'Humain · Mercenaire', detail: null, touche: null },
    { type: 'puce', id: 'gages', ton: 'neutre', libelle: 'Gages', valeur: '1 CO', detail: null, jeu: null },
    bouton('engager/kurt', 'Engager · 1 CO', { type: 'changerDeCompagnie', args: ['kurt', 'bande', { aGages: true }] }, 'Pas assez d’argent : il faut 1 CO.'),
  ])],
  'groupe.pretires': [entite('pretire/wanda', 'Wanda', [
    { type: 'ligne', id: 'fiche', ton: 'neutre', texte: 'Humaine · Sorcière', detail: null, touche: null },
    bouton('recruter/wanda', 'Recruter', { type: 'recruter', args: ['wanda'] }, 'Le groupe est plein.'),
  ])],
  'groupe.roster': [entite('roster/astrid', 'Astrid', [
    bouton('recruter/astrid', 'Recruter', { roster: { recruter: 'astrid' } }),
    bouton('retirer/astrid', 'Supprimer', { roster: { retirer: 'astrid' } }),
    bouton('exporter/astrid', 'Exporter', { roster: { exporter: 'astrid' } }),
  ])],
  'groupe.import': [bouton('importer', 'Importer un personnage…', { roster: { importer: true } })],
  'groupe.gestes': [bouton('creation', 'Nouveau héros', { creation: { geste: 'ouvrir', args: [] } })],
  'groupe.campagnes': [entite('campagne/ennemi', 'L’Ennemi Intérieur', [bouton('lancer/ennemi', 'Lancer', { lancer: 'ennemi' })])],
  'groupe.heros': [
    entite('heros/bjorn', 'Bjorn', [{ type: 'portrait', id: 'portrait', combattant: 'bjorn' }, bouton('fiche/bjorn', 'Fiche', { fiche: { porteur: 'bjorn' } })]),
    entite('heros/mira', 'Mira', [bouton('fiche/mira', 'Fiche', { fiche: { porteur: 'mira' } }), bouton('renvoyer/mira', 'Renvoyer', { type: 'renvoyer', args: ['mira'] })]),
  ],
  'salon.sieges': [],
  'groupe.coeur': [],
} satisfies Parameters<typeof monterLeGabarit<'gestion'>>[1];

const poser = (zones: Parameters<typeof monterLeGabarit<'gestion'>>[1], o?: Parameters<typeof monterLeGabarit<'gestion'>>[3]) => {
  document.body.innerHTML = monterLeGabarit('gestion', zones, DESSINS, o);
  return document.body;
};
/** Le cadre posé au rôle `role`, `null` s'il n'est pas posé. */
const cadreAuRole = (page: HTMLElement, role: keyof typeof CADRES) => page.querySelector(`.place-cadre[data-rect="${CADRES[role].join(' ')}"]`);
afterEach(() => { document.body.innerHTML = ''; });

describe('le gabarit de la gestion', () => {
  it('un cadre dont toutes les zones sont vides ne se pose pas', () => {
    const page = poser({ ...ZONES, 'groupe.candidats': [], 'groupe.pretires': [], 'groupe.roster': [], 'groupe.import': [], 'groupe.gestes': [] });
    expect(cadreAuRole(page, 'colonne-gauche')).toBeNull();
    expect(cadreAuRole(page, 'campagnes')).not.toBeNull();
  });

  it('sans personne à recruter, la composition d’une compagnie ne pose que le groupe (#7525)', () => {
    const rubans = (zones: typeof ZONES) => [...poser(zones, { compagnie: { titre: 'Votre groupe', aide: '', raccourci: null }, geste: bouton('partir', 'Partir', { type: 'x', args: [] }) }).querySelectorAll('.fondation > .cadre > .ruban')].map((r) => r.textContent);
    expect(rubans(ZONES)).toEqual(['Recruter', 'Votre groupe']);
    expect(rubans({ ...ZONES, 'groupe.candidats': [], 'groupe.pretires': [], 'groupe.roster': [], 'groupe.import': [], 'groupe.heros': [] } as never)).toEqual(['Votre groupe']);
  });

  it('une liste toute fermée de la même raison la dit une fois au-dessus d’elle ; une entité offerte, ou deux raisons, ne disent rien (MyEdO/game#7400)', () => {
    const pretire = (id: string, refus: string | null) => entite(`pretire/${id}`, id, [bouton(`recruter/${id}`, 'Recruter', { type: 'recruter', args: [id] }, refus), bouton(`voir/${id}`, 'Voir', { type: 'voir', args: [id] })]);
    const dites = (...refus: (string | null)[]) => {
      const colonne = cadreAuRole(poser({ ...ZONES, 'groupe.candidats': [], 'groupe.roster': [], 'groupe.pretires': refus.map((r, i) => pretire(`h${i}`, r)) }), 'colonne-gauche')!;
      return [...colonne.querySelectorAll('.avertissement')].map((g) => [g.textContent, g.nextElementSibling?.getAttribute('data-id')]);
    };
    expect(dites('Héros de la 4e.', 'Héros de la 4e.')).toEqual([['Héros de la 4e.', 'pretire/h0']]);
    expect(dites('Héros de la 4e.', null)).toEqual([]);
    expect(dites('Héros de la 4e.', 'Le groupe est plein.')).toEqual([]);
  });

  it('chaque cadre porte le ruban de la table et ses zones dans leur ordre', () => {
    const page = poser(ZONES);
    const colonne = cadreAuRole(page, 'colonne-gauche')!;
    expect(colonne.querySelector('.ruban')!.textContent).toBe('Recruter');
    expect([...colonne.querySelectorAll('[data-element="entite"]')].map((e) => e.getAttribute('data-id'))).toEqual(['candidat/kurt', 'pretire/wanda', 'roster/astrid']);
    expect([...colonne.querySelectorAll(':scope [data-defile] > [data-element="bouton"]')].map((b) => b.getAttribute('data-id'))).toEqual(['creation', 'importer']);
    expect(cadreAuRole(page, 'campagnes')!.querySelector('.ruban')!.textContent).toBe('Campagnes');
  });

  it('le contenu d’un cadre défile et le déclare', () => {
    const colonne = cadreAuRole(poser(ZONES), 'colonne-gauche')!;
    expect(colonne.querySelectorAll('[data-defile="liste"] [data-element="entite"]')).toHaveLength(3);
  });

  it('dans un cadre, une entité se pose au rang du kit, tous ses boutons au bout du rang', () => {
    const page = poser(ZONES);
    for (const [id, boutons] of [['pretire/wanda', ['recruter/wanda']], ['roster/astrid', ['recruter/astrid', 'retirer/astrid', 'exporter/astrid']], ['campagne/ennemi', ['lancer/ennemi']]] as const) {
      const rang = page.querySelector(`[data-entite][data-id="${id}"] > .rang`)!;
      expect(rang.querySelector('.carte')).toBeNull();
      expect([...rang.querySelectorAll(':scope > .plaque.petite[data-element="bouton"]')].map((b) => b.getAttribute('data-id'))).toEqual(boutons);
    }
    expect(page.querySelector('[data-entite][data-id="pretire/wanda"] .sous-titre')!.textContent).toBe('Humaine · Sorcière');
  });

  it('le cartouche porte le nom de la compagnie, puis deux lignes : l’aide, puis les comptes', () => {
    const page = poser(ZONES);
    const titre = cadreAuRole(page, 'cartouche')!;
    expect(titre.querySelector('.cartouche .n')!.textContent).toBe('La Compagnie');
    expect([...titre.querySelectorAll('.sous-titre')].map((s) => s.textContent)).toEqual(['Composer le groupe', 'Places 3 sur 4 · Bourse 7 CO']);
    expect(titre.querySelector('[data-element="jauge"]')).toBeNull();
    expect(page.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe('La Compagnie');
  });

  it('le socle montre chaque héros en carte, ses autres gestes en plaques petites hors de la carte', () => {
    const socle = poser(ZONES).querySelector('.socle-compagnie')!;
    expect([...socle.querySelectorAll('[data-entite] > .carte .n')].map((n) => n.textContent)).toEqual(['Bjorn', 'Mira']);
    const mira = socle.querySelector('[data-entite][data-id="heros/mira"]')!;
    expect(mira.querySelector(':scope > .plaque.petite[data-element="bouton"][data-id="renvoyer/mira"]')).not.toBeNull();
  });

  it('le socle pose les éléments d’une zone qui ne sont pas des entités ensemble, dans une case qui défile après ses cartes', () => {
    const siege: Choix = { type: 'choix', id: 'emplacement/2', ton: 'neutre', libelle: 'Aventurier 3', focus: false, refus: null, valeurs: [bouton('emplacement/2/0', 'Anna', { type: 'affecterLEmplacementAuSiege', args: [2, 0] })] };
    const rangee = poser({ ...ZONES, 'salon.sieges': [siege, { ...siege, id: 'mj', libelle: 'Pilotage du monde' }] }).querySelector('.socle-compagnie .rang-heros')!;
    expect(rangee.children).toHaveLength(3);
    expect(rangee.children[2].getAttribute('data-defile')).toBe('liste');
    expect([...rangee.children[2].querySelectorAll('[data-element="choix"]')].map((c) => c.getAttribute('data-id'))).toEqual(['emplacement/2', 'mj']);
  });

  it('aucun bouton dans un bouton : chaque geste reste dans son entité', () => {
    const page = poser(ZONES);
    expect(page.querySelectorAll('button button')).toHaveLength(0);
    const astrid = page.querySelector('[data-entite][data-id="roster/astrid"]')!;
    expect([...astrid.querySelectorAll('[data-element="bouton"]')].map((b) => b.getAttribute('data-id'))).toEqual(['recruter/astrid', 'retirer/astrid', 'exporter/astrid']);
  });

  it('le bouton refusé d’un rang est fermé et porte sa raison en bulle', () => {
    const recruter = poser(ZONES).querySelector<HTMLButtonElement>('[data-entite][data-id="pretire/wanda"] [data-id="recruter/wanda"]')!;
    expect(recruter.disabled).toBe(true);
    expect(recruter.dataset.bulle).toBe('Le groupe est plein.');
    expect(jeuDuClic(recruter.querySelector('span'))).toBeNull();
  });

  it('chaque bouton d’un rang joue le sien ; au socle, un clic sur la carte joue le geste principal', () => {
    const page = poser(ZONES);
    expect(jeuDuClic(page.querySelector('[data-id="recruter/astrid"] span'))).toEqual({ roster: { recruter: 'astrid' } });
    expect(jeuDuClic(page.querySelector('[data-id="retirer/astrid"] span'))).toEqual({ roster: { retirer: 'astrid' } });
    expect(jeuDuClic(page.querySelector('[data-id="lancer/ennemi"] span'))).toEqual({ lancer: 'ennemi' });
    expect(jeuDuClic(page.querySelector('[data-id="heros/bjorn"] > .carte .n'))).toEqual({ fiche: { porteur: 'bjorn' } });
  });

  it('un candidat se pose au rang : ses gages en puce, « Engager » à son coût, refusé en bulle ; rebranché, son clic joue l’intention', () => {
    const page = poser(ZONES);
    const rang = page.querySelector('[data-entite][data-id="candidat/kurt"] > .rang')!;
    expect(rang.querySelector('.carte')).toBeNull();
    expect(rang.querySelector('[data-element="puce"][data-id="gages"]')!.textContent).toContain('1 CO');
    const engager = rang.querySelector<HTMLButtonElement>(':scope > .plaque.petite[data-element="bouton"][data-id="engager/kurt"]')!;
    expect(engager.textContent).toContain('Engager · 1 CO');
    expect(engager.disabled).toBe(true);
    expect(engager.dataset.bulle).toBe('Pas assez d’argent : il faut 1 CO.');
    const [kurt] = ZONES['groupe.candidats'];
    const ouvert = poser({ ...ZONES, 'groupe.candidats': [{ ...kurt, elements: kurt.elements.map((x) => (x.type === 'bouton' ? { ...x, refus: null } : x)) }] });
    expect(jeuDuClic(ouvert.querySelector('[data-id="engager/kurt"] span'))).toEqual({ type: 'changerDeCompagnie', args: ['kurt', 'bande', { aGages: true }] });
  });

  it('sans geste passé, aucune action de coin ; le kit rend le geste en action de coin', () => {
    expect(poser(ZONES).querySelector('[data-primitive="actionDeCoin"]')).toBeNull();
    const coin = poser(ZONES, { geste: { id: 'fonder', libelle: 'Fonder la bande', refus: null } }).querySelector('[data-primitive="actionDeCoin"]')!;
    expect(coin.getAttribute('data-rect')).toBe(CADRES['action-de-coin'].join(' '));
    const fonder = coin.querySelectorAll<HTMLButtonElement>('[data-primitive="plaque"]');
    expect([...fonder].map((b) => [b.dataset.geste, b.textContent, b.disabled, b.classList.contains('armee')])).toEqual([['fonder', 'Fonder la bande', false, true]]);
  });

  it('un geste local reste du texte, sans commande du noyau même si son id contient des guillemets', () => {
    const geste = { id: 'a" data-jeu="b', libelle: '<b>Avancer</b>', refus: null };
    const action = poser(ZONES, { geste }).querySelector<HTMLButtonElement>('[data-geste]')!;
    expect([action.dataset.geste, action.dataset.jeu, action.textContent]).toEqual([geste.id, undefined, geste.libelle]);
    expect(action.querySelector('b')).toBeNull();
  });

  it('le refus ferme l’action de coin et donne sa raison en bulle', () => {
    const coin = poser(ZONES, { geste: { id: 'fonder', libelle: 'Fonder la bande', refus: 'Le chef manque.' } }).querySelector('[data-primitive="actionDeCoin"]')!;
    const fonder = coin.querySelector<HTMLButtonElement>('[data-geste="fonder"]')!;
    expect([fonder.disabled, fonder.dataset.bulle]).toEqual([true, 'Le chef manque.']);
  });

  it('la croix ne se pose que si l’appelant a de quoi fermer l’écran', () => {
    expect(poser(ZONES).querySelector('[data-a="fermer-panneau"]')).toBeNull();
    expect(poser(ZONES, { fermer: true }).querySelector('[data-a="fermer-panneau"]')).not.toBeNull();
  });

  it('la table des gabarits est sérialisable', () => {
    expect(JSON.parse(JSON.stringify(GABARITS))).toEqual(GABARITS);
  });
});

/** Les zones d'une victoire, à la forme que `recitDeLaFenetre` leur donne (`src/hote/recit.ts`). */
const REPRENDRE = { ...bouton('fermer', 'Reprendre', { type: 'fenetreFermer', args: ['victoire'] }), focus: true };
const destinataire = (objet: number, pid: string, nom: string, charge: string, presse: boolean): Bouton =>
  ({ ...bouton(`ligne/${objet}/${pid}`, nom, { type: 'fenetreChoisir', args: ['victoire', 'ligne', { ligne: objet, pid }] }), presse, detail: charge });
const HACHE: Choix = { type: 'choix', id: 'ligne/0', ton: 'neutre', libelle: 'Hache', focus: false, refus: null, valeurs: [destinataire(0, 'ilyanwe', 'Ilyanwe', 'Enc 4 / 6', false), destinataire(0, 'berta', 'Berta', 'Enc 5 / 8', true)] };
const VICTOIRE = {
  'recit.titre': [entite('issue', 'Victoire', [ligne('suite/0', '20 PX pour chaque membre'), ligne('suite/1', '14/6 répartis entre les bourses')])],
  'recit.pertes': [entite('perte/ilyanwe', 'Ilyanwe', [ligne('critique/0', 'Nez cassé'), ligne('sequelle/1', 'Main amputée')]), entite('perte/berta', 'Berta', [ligne('horsDeCombat/0', 'Hors de combat')])],
  'recit.vaincus': [ligne('vaincu/0', 'Orc ×1'), ligne('vaincu/1', 'Grand Loup ×1'), bouton('depecer/loup', 'Dépecer', { type: 'fenetreChoisir', args: ['victoire', 'depecer', 'loup'] })],
  'recit.butin': [HACHE],
  'recit.geste': [REPRENDRE],
} satisfies Parameters<typeof monterLeGabarit<'recit'>>[1];
/** Une fin sans rien dans la fenêtre du bas. */
const DEFAITE = { ...VICTOIRE, 'recit.titre': [entite('issue', 'Défaite', [ligne('suite/0', 'Le combat est perdu.')])], 'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [] };

const recit = (zones: Parameters<typeof monterLeGabarit<'recit'>>[1]) => {
  document.body.innerHTML = monterLeGabarit('recit', zones, DESSINS);
  return document.body;
};
/** La place `nom` de la fenêtre du bas. */
const placeDeLaFenetre = (page: HTMLElement, nom: string) => page.querySelector<HTMLElement>(`#jet [data-place="fenetre/${nom}"]`)!;

describe('le gabarit du récit', () => {
  it('l’issue porte son nom en bannière et sa suite, une part par ligne, sans dialogue', () => {
    const page = recit(VICTOIRE);
    expect(page.querySelector('.issue-du-combat .banniere')!.textContent).toBe('Victoire');
    expect(page.querySelector('[data-place="issue/suite"]')!.textContent).toBe('20 PX pour chaque membre · 14/6 répartis entre les bourses');
    expect(page.querySelector('[role="dialog"]')).toBeNull();
    expect(page.querySelector('.socle-compagnie')).toBeNull();
  });

  it('la fenêtre du bas porte ses trois places à leur rect, chacune sous sa rubrique', () => {
    const page = recit(VICTOIRE);
    expect(page.querySelector('#jet')!.getAttribute('data-rect')).toBe(CADRES.fenetre.join(' '));
    expect(page.querySelector('#jet .ruban')!.textContent).toBe('Butin');
    const places = ['pleine-gauche', 'pleine-centre', 'pleine-droite'].map((p) => placeDeLaFenetre(page, p));
    expect(places.map((p) => p.querySelector('.rub')!.textContent)).toEqual(['Pertes', 'Vaincus', 'Butin, à qui va chaque objet']);
    expect(places.map((p) => [p.style.left, p.style.top, p.style.width, p.style.height].map(parseFloat))).toEqual(['pleine-gauche', 'pleine-centre', 'pleine-droite'].map((p) => PLACES[`fenetre/${p}`]));
  });

  it('une perte se lit en ligne : le membre, ses pertes l’une sous l’autre, `plusieurs` quand il en a plus d’une', () => {
    const lignes = [...placeDeLaFenetre(recit(VICTOIRE), 'pleine-gauche').querySelectorAll<HTMLElement>('[data-defile="liste"] > .ligne-b')];
    expect(lignes.map((l) => [l.querySelector('span')!.textContent, l.querySelector('i')!.innerHTML, l.classList.contains('plusieurs')]))
      .toEqual([['Ilyanwe', 'Nez cassé<br>Main amputée', true], ['Berta', 'Hors de combat', false]]);
  });

  it('un vaincu se lit en ligne de liste, son dépeçage au bout, qui joue son jeu', () => {
    const vaincus = placeDeLaFenetre(recit(VICTOIRE), 'pleine-centre');
    expect([...vaincus.querySelectorAll('.ligne-de-liste')].map((l) => [l.querySelector('.n')!.textContent, l.querySelector('[data-element="bouton"]')?.textContent ?? null]))
      .toEqual([['Orc ×1', null], ['Grand Loup ×1', 'Dépecer']]);
    expect(jeuDuClic(vaincus.querySelector('[data-id="depecer/loup"] span'))).toEqual({ type: 'fenetreChoisir', args: ['victoire', 'depecer', 'loup'] });
  });

  it('un objet se lit en ligne : son nom et la liste de ses destinataires, la valeur pressée choisie, chacun sa charge et son jeu', () => {
    const objet = placeDeLaFenetre(recit(VICTOIRE), 'pleine-droite').querySelector('[data-defile="liste"] > .ligne-b')!;
    expect(objet.querySelector('span')!.textContent).toBe('Hache');
    const liste = objet.querySelector<HTMLElement>('.liste-a-choisir')!;
    expect([liste.dataset.la, liste.querySelector('input')!.value, liste.querySelector('input')!.placeholder]).toEqual(['ligne/0/berta', 'Berta', 'À qui ?']);
    expect(JSON.parse(liste.dataset.arbre!).entrees.map((e: { nom: string; precision: string }) => [e.nom, e.precision])).toEqual([['Ilyanwe', 'Enc 4 / 6'], ['Berta', 'Enc 5 / 8']]);
    document.body.insertAdjacentHTML('beforeend', `<div class="deroulant">${JSON.parse(liste.dataset.arbre!).entrees.map((e: { cle: string; attrs: string }) => `<button ${e.attrs} data-k="${e.cle}">x</button>`).join('')}</div>`);
    expect(jeuDuClic(document.querySelector('.deroulant [data-k="ligne/0/ilyanwe"]'))).toEqual({ type: 'fenetreChoisir', args: ['victoire', 'ligne', { ligne: 0, pid: 'ilyanwe' }] });
  });

  it('une place sans élément dit son vide ; les vaincus n’en ont pas', () => {
    const page = recit({ ...VICTOIRE, 'recit.pertes': [], 'recit.butin': [] });
    expect(['pleine-gauche', 'pleine-centre', 'pleine-droite'].map((p) => placeDeLaFenetre(page, p).querySelector('.glose')?.textContent ?? null)).toEqual(['Aucune perte.', null, 'Aucun objet.']);
  });

  it('quand une place a du contenu, le geste est le rond maître de la fin, rien sous la bannière', () => {
    const page = recit(VICTOIRE);
    const fin = page.querySelector<HTMLElement>('#fin')!;
    expect([fin.getAttribute('data-rect'), fin.querySelector('.rubrique')!.textContent]).toEqual([CADRES['fin-du-tour'].join(' '), 'Reprendre']);
    expect(jeuDuClic(fin.querySelector('[data-primitive="rond"]'))).toEqual({ type: 'fenetreFermer', args: ['victoire'] });
    expect(page.querySelector('[data-place="issue/geste"]')).toBeNull();
  });

  it('quand aucune place n’a de contenu, ni fenêtre ni rond : le geste est la plaque d’appel armée sous la bannière', () => {
    const page = recit(DEFAITE);
    expect([page.querySelector('#jet'), page.querySelector('#fin')]).toEqual([null, null]);
    const appel = page.querySelector<HTMLButtonElement>('.issue-du-combat [data-place="issue/geste"] > .plaque.appel.armee')!;
    expect(appel.textContent).toBe('Reprendre');
    expect(jeuDuClic(appel.querySelector('span'))).toEqual({ type: 'fenetreFermer', args: ['victoire'] });
  });

  it('sous la bannière, la suite puis la sortie en colonne au haut de la suite : chacune au moins de sa hauteur, la sortie à son écart de la suite, qu’une suite plus longue descend', () => {
    const page = recit(DEFAITE);
    const [suite, geste] = ['suite', 'geste'].map((n) => page.querySelector<HTMLElement>(`[data-piece="issue"] .places-empilees > div > [data-place="issue/${n}"]`)!);
    const [[, ys, , hs], [xg, yg, lg, hg]] = ['suite', 'geste'].map((n) => PLACES[`issue/${n}`]);
    expect(page.querySelector<HTMLElement>('.places-empilees')!.style.top).toBe(`${ys}px`);
    expect([suite.style.minHeight, geste.parentElement!.style.paddingTop, geste.parentElement!.style.paddingLeft, geste.style.width, geste.style.minHeight].map(parseFloat)).toEqual([hs, yg - ys - hs, xg, lg, hg]);
    expect([suite.style.position, suite.style.height, geste.style.position, geste.style.height], 'dans le flux, de hauteur libre').toEqual(['', '', '', '']);
  });
});

/** Les zones de l'éditeur à l'ouverture d'un projet d'une scène, telles que la session les rend (`zonesDeLEditeur`). */
const EDITION = zonesDeLEditeur(ouvrirLEdition({ scenes: [emptyScene('atelier', 4, 4)], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false }));
const edition = (o?: Parameters<typeof monterLeGabarit<'edition'>>[3]) => {
  document.body.innerHTML = monterLeGabarit('edition', EDITION, DESSINS, o);
  return document.body;
};
/** Les ids des éléments du kit posés dans `el`, chacun hors de tout autre élément, dans leur ordre. */
const idsDesElements = (el: globalThis.Element) =>
  [...el.querySelectorAll<HTMLElement>('[data-element]')].filter((e) => !e.parentElement!.closest('[data-element]')).map((e) => e.dataset.id);

describe('le gabarit de l’édition', () => {
  it('le plan de campagne sépare les outils, les couches, la barre et les propriétés', () => {
    const page = edition({ plan: { nord: 15, taille: '4 × 4 cases' } });
    const plan = cadreAuRole(page, 'plan')!;
    const volets = cadreAuRole(page, 'volets')!;
    expect(plan.textContent).toContain('15°');
    expect(plan.querySelector('[data-id="couche/ajouter"]')).toBeTruthy();
    expect(volets.querySelector('[data-id="couche/ajouter"]')).toBeNull();
    expect(volets.querySelectorAll('.palette-d-edition button')).toHaveLength(EDITION['editeur.outils'][0].valeurs.length);
    expect(cadreAuRole(page, 'pied')!.textContent).toContain('4 × 4 cases');
    expect(cadreAuRole(page, 'inspecteur')!.querySelector('.inspecteur-d-edition')).toBeTruthy();
    const barre = cadreAuRole(page, 'barre-d-outils')!;
    expect(barre.querySelector('[data-id="document/carte"]')).toBeTruthy();
    expect(barre.querySelector('[data-id="tester"]')!.hasAttribute('disabled')).toBe(true);
  });

  it('chaque zone se pose dans le cadre de son rôle, dans l’ordre de la table', () => {
    const page = edition();
    for (const c of GABARITS.edition.cadres) {
      const ids = c.zones.flatMap((z) => EDITION[z].map((e) => e.id));
      if (!ids.length) continue;
      expect(idsDesElements(cadreAuRole(page, c.role)!), c.role).toEqual(ids);
    }
  });

  it('la barre, les volets et le pied sont de bois, l’inspecteur de parchemin', () => {
    const page = edition();
    const fond = (role: keyof typeof CADRES) => cadreAuRole(page, role)!.querySelector(':scope > .cadre > .fond')!.classList;
    expect((['barre-d-outils', 'volets', 'inspecteur'] as const).map((r) => [fond(r).contains('bois'), fond(r).contains('parchemin')])).toEqual([[true, false], [true, false], [false, true]]);
  });

  it('la barre pose ses zones dans la rangée du kit, sans ruban ; les volets défilent sous leur ruban', () => {
    const page = edition();
    const barre = cadreAuRole(page, 'barre-d-outils')!;
    expect([!!barre.querySelector(':scope > .cadre > .fond > .gestes'), barre.querySelector('[data-defile]'), barre.querySelector('.ruban')]).toEqual([true, null, null]);
    const volets = cadreAuRole(page, 'volets')!;
    expect([!!volets.querySelector(':scope > .cadre > .fond > [data-defile="liste"]'), volets.querySelector('.ruban')!.textContent]).toEqual([true, 'Scène']);
  });

  it('l’écran est un lieu, sans dialogue', () => {
    const page = edition();
    expect(page.querySelector('.ecran-plein')!.classList.contains('lieu')).toBe(true);
    expect(page.querySelector('[role="dialog"]')).toBeNull();
  });

  it('la croix se pose sous le lieu si l’appelant a de quoi fermer l’écran', () => {
    expect(edition().querySelector('[data-a="fermer-panneau"]')).toBeNull();
    expect(edition({ fermer: true }).querySelector('.lieu [data-a="fermer-panneau"]')).not.toBeNull();
  });

  it('un cadre dont les zones sont vides ne se pose pas : le pied, rien n’étant pointé à l’ouverture', () => {
    expect(EDITION['editeur.pointee']).toEqual([]);
    const page = edition();
    expect([cadreAuRole(page, 'pied'), !!cadreAuRole(page, 'barre-d-outils')]).toEqual([null, true]);
  });
});

describe('le tour de combat (#5209, #5742, #7160)', () => {
  it('garde six emplacements rapides, l’armé pressé, le refus en bulle et la fin une seule fois, à sa place', () => {
    const sort = { ...bouton('rapide/0', 'Soin', { suite: [] }), icone: 'repos/chope', presse: true };
    const fin = { ...bouton('fin-de-tour', 'Fin du tour', { suite: [] }), place: 'fin' as const, touche: 'fin_de_tour' as const };
    const libre = { type: 'ligne', id: 'rapide/1', ton: 'neutre', texte: 'Libre', detail: null, touche: null } as const;
    document.body.innerHTML = monterLeGabarit('combat', {
      'combat.actif': [entite('mira', 'Mira', [])],
      'combat.offres': [{ type: 'choix', id: 'economie/aucun', ton: 'neutre', libelle: 'Tour', focus: false, refus: null, valeurs: [fin] }],
      'combat.rapides': [sort, libre, { ...sort, id: 'rapide/2', refus: 'Épuisé', presse: false },
        ...[3, 4, 5].map((n) => ({ ...libre, id: 'rapide/' + n }))],
      'combat.avis': [], 'combat.apercu': [], 'combat.ordre': [], 'combat.tour': [], 'journal.titre': [], 'journal.lignes': [],
    }, DESSINS);
    const barre = document.querySelector('#barre')!;
    expect(barre.querySelectorAll('#rapides .case-r')).toHaveLength(6);
    expect(barre.querySelector('[data-id="rapide/0"]')?.classList.contains('armee')).toBe(true);
    expect(barre.querySelector('[data-id="rapide/2"]')?.getAttribute('data-bulle')).toBe('Épuisé');
    expect(document.querySelectorAll('[data-id="fin-de-tour"]')).toHaveLength(1);
    expect(document.querySelector('#fin [data-id="fin-de-tour"]')).not.toBeNull();
    document.body.replaceChildren();
  });

  it('un nom rapide long déborde près d’un court, et se coupe à sa case près d’un autre long', () => {
    const rapide = (id: string, libelle: string) => ({ ...bouton(id, libelle, { suite: [] }), icone: 'repos/chope' });
    document.body.innerHTML = monterLeGabarit('combat', {
      'combat.actif': [entite('mira', 'Mira', [])], 'combat.offres': [],
      'combat.rapides': ['Fléchette', 'Dôme', 'Libre', 'Brise-crâne', 'Pourfendeur', 'Dard'].map((n, k) => rapide('rapide/' + k, n)),
      'combat.avis': [], 'combat.apercu': [], 'combat.ordre': [], 'combat.tour': [], 'journal.titre': [], 'journal.lignes': [],
    }, DESSINS);
    expect([...document.querySelectorAll('#rapides .case-r')].map((c) => c.classList.contains('serre')))
      .toEqual([false, false, true, true, true, false]);
    document.body.replaceChildren();
  });
});

/** Un indice du carnet, à la forme que `zonesDuCarnet` lui donne (`src/hote/ecran.ts`) : sa puce de genre, son bouton
 *  qui l'épingle (`epingle`, pressé quand il l'est), puis ses lectures, la dernière en tête, chacune sa prose et le titre
 *  du document qu'elle croise, qui le porte en `page`. */
const indiceDuCarnet = (id: string, epingle: boolean, lectures: [stade: string, prose: string, document?: Entite][]) => entite(`indice/${id}`, id, [
  { type: 'puce', id: 'genre', ton: 'neutre', libelle: 'Indice', valeur: null, detail: null, jeu: null },
  { ...bouton('epingle', epingle ? 'Détacher' : 'Épingler', { type: 'epinglerLIndice', args: [id, !epingle] }), presse: epingle },
  ...lectures.flatMap(([stade, prose, doc]) => [...(prose ? [ligne(`lecture/${stade}`, prose)] : []), ...(doc ? [{ ...ligne(`titre/${stade}`, doc.nom), page: doc } as Element] : [])]),
]);
const LETTRE = entite('document/lettre', 'La lettre', [ligne('texte', 'Premier paragraphe.\n\nSecond *paragraphe*.')]);
const CARNET = {
  'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
  'carnet.affaires': [
    entite('affaire/heritage', 'Un héritage', [indiceDuCarnet('lettre', false, [['affidavit', 'On lit l’affidavit.'], ['lettre', '', LETTRE]])]),
    entite('affaire/guilde', 'La guilde', [indiceDuCarnet('sceau', true, [['sceau', 'Un sceau brisé.']]), indiceDuCarnet('registre', false, [['registre', 'Le registre.']])]),
  ],
  'carnet.documents': [LETTRE],
} satisfies Parameters<typeof monterLeGabarit<'carnet'>>[1];
const carnet = (zones: Parameters<typeof monterLeGabarit<'carnet'>>[1], o?: Parameters<typeof monterLeGabarit<'carnet'>>[3]) => {
  document.body.innerHTML = monterLeGabarit('carnet', zones, DESSINS, o);
  return document.body;
};
/** Les lignes du rail : libellé et compte. */
const railDuCarnet = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('[data-piece="colonne-gestion"] .rubrique-du-rail .plaque')]
  .map((p) => `${p.querySelector('span')!.textContent} ${p.querySelector('.prix')!.textContent}${p.classList.contains('armee') ? ' armée' : ''}`);

describe('le gabarit du carnet (#4411, #7160)', () => {
  it('le rail compte les indices épinglés de toutes les affaires, puis chaque affaire et ses indices, l’ouverte armée', () => {
    expect(railDuCarnet(carnet(CARNET))).toEqual(['Épinglés 1', 'Un héritage 1 armée', 'La guilde 2']);
    expect(document.querySelector('[data-piece="colonne-gestion"] .documents')!.textContent).toContain('La lettre');
  });

  it('l’affaire ouverte est celle que la tenue presse, la première sans elle', () => {
    expect(carnet(CARNET).querySelector('#affaire .titre')!.textContent).toBe('Un héritage');
    const page = carnet(CARNET, { pressee: 'affaire/guilde' });
    expect(page.querySelector('#affaire .titre')!.textContent).toBe('La guilde');
    expect(page.querySelector('#affaire .sous-titre')!.textContent).toBe('2 indices');
    expect(railDuCarnet(page)).toEqual(['Épinglés 1', 'Un héritage 1', 'La guilde 2 armée']);
    expect(page.querySelector('[data-id="affaire/guilde"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('les lectures se lisent la dernière en tête, les précédentes atténuées, le document en paragraphes sous son titre', () => {
    const page = carnet(CARNET);
    const [derniere, precedentes] = [...page.querySelectorAll('#affaire .lectures > div')];
    expect(derniere.querySelector('.rub')!.textContent).toBe('Dernière lecture');
    expect(derniere.querySelector('.lu:not(.attenue)')!.textContent).toBe('On lit l’affidavit.');
    expect(precedentes.querySelector('.rub')!.textContent).toBe('Lectures précédentes');
    const lettre = precedentes.querySelector('.lu.attenue')!;
    expect(lettre.querySelector('.tete')!.textContent).toBe('La lettre');
    expect([...lettre.querySelectorAll('p')].map((p) => p.innerHTML)).toEqual(['Premier paragraphe.', 'Second <i>paragraphe</i>.']);
  });

  it('chaque indice porte son bouton qui l’épingle, son jeu ; la croix ne se pose que si l’appelant a de quoi fermer', () => {
    const page = carnet(CARNET);
    expect(JSON.parse(page.querySelector<HTMLElement>('#affaire [data-id="epingle"]')!.dataset.jeu!)).toEqual({ type: 'epinglerLIndice', args: ['lettre', true] });
    expect(page.querySelector('[data-a="fermer-panneau"]')).toBeNull();
    expect(carnet(CARNET, { fermer: true }).querySelector('[data-piece="fermer"][data-a="fermer-panneau"]')).not.toBeNull();
  });

  it('sans affaire, rien ne se pose', () => {
    expect(monterLeGabarit('carnet', { ...CARNET, 'carnet.titre': [], 'carnet.affaires': [] }, DESSINS)).toBe('');
  });
});

/** Un joueur du salon. */
const joueur = (nom: string, o: Partial<JoueurDuSalon> = {}): JoueurDuSalon => ({ nom, qualite: 'Invité', hote: false, vous: false, absent: false, heros: [], ...o });
/** Un formulaire du salon, à la forme que `zonesDuSalon` lui donne (`src/hote/salon.ts`). */
const formulaireDuSalon = (verbe: string, refus: string | null, champs: string[]): Formulaire => ({
  type: 'formulaire', id: verbe, libelle: verbe, verbe, focus: false, refus,
  champs: champs.map((nom) => ({ type: 'saisieTexte', id: `${verbe}/${nom}`, ton: 'neutre', nom, optionnel: false, libelle: nom, valeur: '' })),
});

describe('le gabarit du salon (#4411, #7160)', () => {
  const monter = (zones: Parameters<typeof monterLeGabarit<'salon'>>[1]): HTMLElement => {
    document.body.innerHTML = `<main>${monterLeGabarit('salon', zones, DESSINS)}</main>`;
    return document.querySelector('main')!;
  };
  const sieges = (page: HTMLElement) => [...page.querySelectorAll('[data-piece="tablee"] .siege')];
  const HORS_SESSION = { 'salon.etat': [], 'salon.gestes': [formulaireDuSalon('heberger', 'Ouvrez une partie.', ['nom']), formulaireDuSalon('rejoindre', null, ['code', 'nom']), bouton('fermer', 'Fermer', { salon: false })], 'salon.sieges': [] };

  it('hors session : quatre sièges à pourvoir, rejoindre et héberger, celui que la partie refuse fermé avec sa raison', () => {
    const page = monter(HORS_SESSION);
    expect(sieges(page).map((s) => s.className)).toEqual(Array.from({ length: 4 }, () => 'siege vide'));
    expect(page.querySelector('[data-piece="colonne-gestion"] form')!.getAttribute('data-verbe')).toBe('rejoindre');
    const heberger = page.querySelector('[data-piece="volet-droit"]')!;
    expect([heberger.querySelector<HTMLButtonElement>('form button')!.disabled, heberger.querySelector('.refus')!.textContent]).toEqual([true, 'Ouvrez une partie.']);
    expect(jeuDuClic(page.querySelector('[data-piece="fermer"]')!)).toEqual({ salon: false });
  });

  it('le code s’écrit en capitales dans ses cases, et « Rejoindre » joue le code et le nom', () => {
    const page = monter(HORS_SESSION);
    const joues: unknown[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const [code, nom] = [...page.querySelectorAll<HTMLInputElement>('[data-verbe="rejoindre"] input')];
    code.value = 'k7m2';
    code.dispatchEvent(new Event('input', { bubbles: true }));
    expect([...page.querySelectorAll('.cases b')].map((b) => b.textContent)).toEqual(['K', '7', 'M', '2', '', '']);
    nom.value = 'Lena';
    page.querySelector<HTMLButtonElement>('[data-verbe="rejoindre"] button')!.click();
    expect(joues).toEqual([{ type: 'rejoindre', args: ['K7M2', 'Lena'] }]);
  });

  const offre = (id: string, libelle: string, valeurs: Bouton[]): Choix => ({ type: 'choix', id, ton: 'neutre', libelle, focus: false, refus: null, valeurs });
  it('en session : le code, un siège par joueur et ses héros, l’attribution de chaque siège offert, le Maître du Jeu au pied', () => {
    const attribuer = (id: string, siege: number) => ({ type: 'affecterLeHerosAuSiege' as const, args: [id, siege] });
    const page = monter({
      'salon.etat': [
        { ...ligne('code', 'Partie ABC234'), code: 'ABC234' },
        { ...ligne('siege/0', 'Karl (vous)'), joueur: joueur('Karl', { hote: true, vous: true, heros: [{ id: 'h0', carriere: 'Soldat' }] }) },
        { ...ligne('siege/1', 'Otto — reconnexion…'), joueur: joueur('Otto', { absent: true }) },
      ],
      'salon.gestes': [bouton('quitter', 'Quitter le salon', { salon: 'quitter' })],
      'salon.sieges': [offre('heros/h0', 'Gunnar', [{ ...bouton('heros/h0/0', 'Karl', attribuer('h0', 0)), presse: true }, bouton('heros/h0/1', 'Otto', attribuer('h0', 1))]), offre('mj', 'Pilotage du monde', [bouton('mj/ia', 'Automatique', { type: 'affecterLeSiegeMJ', args: [null] })])],
    });
    expect(page.querySelector('.code')!.textContent).toBe('ABC234');
    expect(sieges(page).map((s) => s.className)).toEqual(['siege bois vous', 'siege bois absent', 'siege vide', 'siege vide']);
    const rangee = page.querySelector('[data-piece="volet-droit"] .rang')!;
    expect(rangee.textContent).toContain('Soldat');
    expect(rangee.querySelector('[aria-pressed="true"]')!.textContent).toBe('Karl');
    expect(jeuDuClic(rangee.querySelectorAll('button')[1])).toEqual(attribuer('h0', 1));
    expect(page.querySelector('.mj')!.textContent).toContain('Pilotage du monde');
    expect(jeuDuClic(page.querySelector('[data-id="quitter"]')!)).toEqual({ salon: 'quitter' });
  });
});

/** Les zones des sauvegardes, à la forme que `zonesDesSauvegardes` leur donne (`src/hote/sauvegardes.ts`) : un
 *  emplacement plein, sa sauvegarde en page, et un vide ; au menu de la partie, l'instant de la partie ouverte. */
const SAUVEGARDES = {
  'partie.menu': [{ ...entite('menu', 'Menu de la partie', []), page: entite('instant', 'Steinbruck', [ligne('date', '14 Pflugzeit 2512 CI'), ligne('heure', '18:20')]) }],
  'sauvegardes.emplacements': [
    {
      ...entite('emplacement/auto', 'Emplacement automatique', [ligne('fiche', 'Steinbruck · 14 Pflugzeit 2512 CI · 18:05 · 16/11/2026 21:48'), { ...bouton('charger/auto', 'Charger', { charger: 'auto' }), focus: true }]),
      page: entite('sauvegarde/auto', 'Steinbruck', [ligne('date', '14 Pflugzeit 2512 CI'), ligne('heure', '18:05'), ligne('le', 'Sauvegardée le 16/11/2026 21:48')]),
    },
    entite('emplacement/1', 'Emplacement 1', [ligne('fiche', '— vide —'), bouton('sauvegarder/1', 'Sauvegarder', { sauvegarder: 1 }, 'Impossible de sauvegarder en plein combat.')]),
  ],
  'sauvegardes.avis': [{ type: 'ligne', id: 'retrait/3', ton: 'alerte', texte: 'Emplacement 3 : sauvegarde d’un autre format, retirée.', detail: null, touche: null }],
  'sauvegardes.gestes': [bouton('fermer', 'Fermer', { sauvegardes: false })],
} satisfies Parameters<typeof monterLeGabarit<'sauvegardes'>>[1];

describe('le gabarit des sauvegardes (#4411, #7160)', () => {
  const monter = (zones: Parameters<typeof monterLeGabarit<'sauvegardes'>>[1]): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('sauvegardes', zones, DESSINS);
    return document.body;
  };

  it('le cartouche dit l’instant de la partie ouverte, et le tait sans elle', () => {
    expect(monter(SAUVEGARDES).querySelector('[data-piece="cartouche"]')!.textContent).toContain('Steinbruck · 14 Pflugzeit 2512 CI · 18:20');
    expect(monter({ ...SAUVEGARDES, 'partie.menu': [] }).querySelector('[data-piece="cartouche"]')!.textContent).toBe('Sauvegardes');
  });

  it('un feuillet par emplacement aux rôles de la table : le plein dit sa sauvegarde, visé par le bouton que l’Entrée joue ; le vide sa ligne', () => {
    const page = monter(SAUVEGARDES);
    expect(page.querySelector('[data-piece="emplacements"]')!.getAttribute('data-rect')).toBe(CADRES.emplacements.join(' '));
    const [plein, vide] = [...page.querySelectorAll('.feuillet')];
    expect(plein.className).toContain('vise');
    expect([plein.querySelector('.titre')!.textContent, plein.querySelector('.date')!.textContent, plein.querySelector('.reel')!.textContent])
      .toEqual(['Steinbruck', '14 Pflugzeit 2512 CI · 18:05', 'Sauvegardée le 16/11/2026 21:48']);
    expect(jeuDuClic(plein.querySelector('[data-id="charger/auto"]')!)).toEqual({ charger: 'auto' });
    expect(vide.className).toContain('libre');
    expect(vide.querySelector('.blanc em')!.textContent).toBe('— vide —');
    expect(vide.querySelector<HTMLButtonElement>('[data-id="sauvegarder/1"]')!.disabled).toBe(true);
  });

  it('l’avis des sauvegardes retirées à son rôle, absent sans retrait ; la croix joue le geste qui ferme', () => {
    const page = monter(SAUVEGARDES);
    expect(page.querySelector('[data-piece="avis"]')!.textContent).toBe('Emplacement 3 : sauvegarde d’un autre format, retirée.');
    expect(jeuDuClic(page.querySelector('[data-piece="fermer"]')!)).toEqual({ sauvegardes: false });
    expect(monter({ ...SAUVEGARDES, 'sauvegardes.avis': [] }).querySelector('[data-piece="avis"]')).toBeNull();
  });

  it('ce que l’hôte dit du dernier geste se pose au rôle de l’avis ; un instant sans lieu ne dit que sa date et son heure', () => {
    document.body.innerHTML = monterLeGabarit('sauvegardes', { ...SAUVEGARDES, 'sauvegardes.avis': [], 'partie.menu': [{ ...SAUVEGARDES['partie.menu'][0], page: { ...SAUVEGARDES['partie.menu'][0].page, nom: '' } }] },
      DESSINS, { avis: '<span role="status">Partie sauvegardée.</span>' });
    expect(document.querySelector('[data-piece="avis"] [role="status"]')!.textContent).toBe('Partie sauvegardée.');
    expect(document.querySelector('[data-piece="cartouche"]')!.textContent).toBe('Sauvegardes14 Pflugzeit 2512 CI · 18:20');
  });
});

/** Les zones de la fin de séance, à la forme que `zonesDeLaSeance` (`src/hote/seance.ts`) leur donne. */
const caseDe = (id: string, detail: string, presse = false, refus: string | null = null): Bouton => ({ ...bouton(id, `Case ${id}`, { type: 'fenetreChoisir', args: ['finDeSeance', id as never, !presse] }, refus), detail, presse });
const herosDeSeance = (n: number): Entite => entite(`heros/h${n}`, `Héros ${n}`, [
  { type: 'portrait', id: 'portrait', combattant: `h${n}` }, ligne('carriere', 'Tueur'), ligne('gain/px', '+50 PX'), ligne('gain/determination', '+1 Dét.'),
  entite('motivation', 'Motivation', [{ type: 'puce', id: 'determination', ton: 'neutre', libelle: 'Détermination', valeur: '1 / 2', detail: null, jeu: null }, ligne('ecrit', 'La <gloire>'), caseDe('motivation', '+1 Dét.', true)]),
  entite('ambitionShort', 'Ambition à court terme', [ligne('absent', 'Aucune'), caseDe('ambitionPersonnelleCourte', '+50 PX', false, 'Le scénario décide.')]),
]);
const SEANCE_OUVERTE = {
  'seance.heros': [herosDeSeance(1), herosDeSeance(2)],
  'seance.groupe': [caseDe('ambitionCourte', '+50 PX à chaque héros')],
};
const GESTES_DE_SEANCE = [
  bouton('fenetreFermer/finDeSeance', 'Continuer', { type: 'fenetreFermer', args: ['finDeSeance'] }),
  bouton('fenetreValider/finDeSeance', 'Terminer la séance', { type: 'fenetreValider', args: ['finDeSeance'] }),
];

describe('le gabarit de la fin de séance (#5295, #7160)', () => {
  const monter = (zones: Parameters<typeof monterLeGabarit<'seance'>>[1], avis = ''): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('seance', zones, DESSINS, { avis });
    return document.body;
  };
  const ZONES_DE_SEANCE = { ...SEANCE_OUVERTE, 'fenetre.titre': [ligne('titre', 'Fin de séance')], 'fenetre.gestes': GESTES_DE_SEANCE, 'partie.menu': [] };

  it('un feuillet par héros : ses gains, ce qu’il a écrit, ses cases à leur gain, la cochée cochée, la refusée fermée et sa raison en bulle', () => {
    const page = monter(ZONES_DE_SEANCE);
    const feuillets = page.querySelectorAll('.seance-heros');
    expect(feuillets).toHaveLength(2);
    expect(feuillets[0].querySelector('.gain')!.textContent).toBe('+50 PX+1 Dét.');
    expect([...feuillets[0].querySelectorAll('.ecrit')].map((p) => p.textContent)).toEqual(['La <gloire>', 'Aucune']);
    const [cochee, refusee] = feuillets[0].querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect([cochee.checked, cochee.disabled, refusee.checked, refusee.disabled]).toEqual([true, false, false, true]);
    expect(refusee.closest<HTMLElement>('label')!.dataset.bulle).toBe('Le scénario décide.');
    expect(jeuDuClic(cochee)).toEqual({ type: 'fenetreChoisir', args: ['finDeSeance', 'motivation', false] });
  });

  it('la croix referme, l’action de coin termine, une seule fois chacune ; au-dessus, l’avis de l’hôte', () => {
    const page = monter(ZONES_DE_SEANCE, '<span role="status">Choix enregistré.</span>');
    expect(jeuDuClic(page.querySelector('[data-piece="fermer"]')!)).toEqual({ type: 'fenetreFermer', args: ['finDeSeance'] });
    expect([...page.querySelectorAll('[data-piece="action-de-coin"] button')].map((b) => [b.textContent, b.classList.contains('armee')])).toEqual([['Terminer la séance', true]]);
    expect(page.querySelector('[role="status"]')!.textContent).toBe('Choix enregistré.');
  });

  it('au-delà de quatre héros, les feuillets se serrent ; sans héros, rien ne se pose', () => {
    expect(monter(ZONES_DE_SEANCE).querySelector('#feuillets')!.className).toBe('');
    expect(monter({ ...ZONES_DE_SEANCE, 'seance.heros': [1, 2, 3, 4, 5].map(herosDeSeance) }).querySelector('#feuillets')!.className).toBe('nombreux');
    expect(monter({ ...ZONES_DE_SEANCE, 'seance.heros': [] }).innerHTML).toBe('');
  });
});

describe('le gabarit du chapitre (#717, #7160)', () => {
  const SANS_FENETRE = { 'fenetre.titre': [], 'fenetre.corps': [], 'fenetre.gestes': [], 'groupe.heros': [] };
  const monter = (zones: Parameters<typeof monterLeGabarit<'chapitre'>>[1]): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('chapitre', zones, DESSINS);
    return document.body;
  };

  it('le chapitre qui s’ouvre : son numéro sur la toile, son texte en paragraphes, la compagnie au bandeau', () => {
    const page = monter({
      ...SANS_FENETRE,
      'fenetre.corps': [ligne('chapitre/numero', 'III'), ligne('chapitre/titre', 'La traversée'), ligne('chapitre/recit', 'Une barque.\n\nUne rive.')],
      'fenetre.gestes': [bouton('fenetreValider/ouverture', 'Commencer', { type: 'fenetreValider', args: ['ouverture'] })],
    });
    expect(page.querySelector('.toile')!.textContent).toBe('III');
    expect([...page.querySelectorAll('#carton p')].map((p) => p.textContent)).toEqual(['Une barque.', 'Une rive.']);
    expect(page.querySelector('#seance')).toBeNull();
  });

  it('celui qui se clôt : ses PX signés, chaque liste ou son vide, la fin de séance qu’il ouvre en colonnes', () => {
    const page = monter({
      ...SANS_FENETRE, 'fenetre.titre': [ligne('titre', 'Fin de chapitre')],
      'fenetre.corps': [
        ligne('chapitre/titre', 'À quai'), { ...ligne('chapitre/px', '12 PX'), gain: '+12' }, ligne('chapitre/chronique', 'Chronique'), ligne('chapitre/objectif/0', 'Passe franchie'),
        ligne('chapitre/tombes', 'Tombés'), ligne('chapitre/sansPerte', 'Aucune perte'), ligne('chapitre/lieux', 'Lieux'), ligne('chapitre/lieu/0', 'Altdorf'),
      ],
      ...SEANCE_OUVERTE,
    });
    expect(page.querySelector('.px b')!.textContent).toBe('+12');
    expect(page.querySelector('.solde')!.textContent).toContain('Passe franchie');
    expect([...page.querySelectorAll('.deux p')].map((p) => p.textContent)).toEqual(['Altdorf', 'Aucune perte']);
    expect(page.querySelectorAll('#seance .col')).toHaveLength(3);
    expect(page.querySelector('#seance.nombreux')).toBeNull();
  });

  it('une autre fenêtre ne pose rien', () => {
    expect(monter({ ...SANS_FENETRE, 'fenetre.corps': [ligne('butin', 'Une bourse')] }).innerHTML).toBe('');
  });
});

/** Les zones du menu de la partie, à la forme que `zonesDeLaPartie` (`src/hote/groupe.ts`) et `zonesDeLaPause`
 *  (`src/hote/sauvegardes.ts`) leur donnent. */
const MENU = {
  'partie.menu': [{ ...entite('menu', 'Menu de la partie', [{ type: 'icone', id: 'icone', icone: 'interface/reglages' }]), page: entite('instant', 'Steinbruck', [ligne('date', '14 Pflugzeit 2512 CI'), ligne('heure', '18:20')]) }],
  'partie.gestes': [bouton('sauvegardes', 'Sauvegardes', { sauvegardes: true }), bouton('reglages', 'Options', { reglages: true }), bouton('quitter', 'Quitter la partie', { quitter: true })],
  'partie.pause': [{ type: 'ligne', id: 'sur', ton: 'neutre', texte: 'Partie en pause', detail: null, touche: null }, { type: 'ligne', id: 'auto', ton: 'neutre', texte: 'Dernière sauvegarde automatique à 18:05.', detail: null, touche: null }],
} satisfies Parameters<typeof monterLeGabarit<'menu'>>[1];

describe('le gabarit de l’écran titre (#4411, #7160)', () => {
  const outilDe = (id: string, libelle: string, jeu: Parameters<typeof bouton>[2]) => ({ ...bouton(id, libelle, jeu), icone: 'interface/reglages', place: 'outils' as const });
  const ACCUEIL = {
    'accueil.titre': [entite('titre', 'Warhammer Fantasy', [ligne('sur', 'Jeu de rôle dans le Vieux Monde'), ligne('campagne', 'L’Ennemi Intérieur')])],
    'accueil.reprise': [{ ...bouton('continuer', 'Continuer', { charger: 'auto' }), page: entite('reprise', 'Steinbruck', [ligne('date', '14 Pflugzeit 2512 CI'), ligne('heure', '18:20')]) }],
    'accueil.gestes': [
      bouton('jouer', 'Jouer', { accueil: 'jouer' }), bouton('salon', 'Jouer en ligne', { accueil: 'salon' }, 'Aucun réseau'),
      outilDe('combat', 'Combat', { accueil: 'combat' }), outilDe('reglages', 'Options', { reglages: true }),
    ],
    'partie.gestes': [bouton('sauvegardes', 'Sauvegardes', { sauvegardes: true })],
  } satisfies Parameters<typeof monterLeGabarit<'accueil'>>[1];
  const monter = (zones: Parameters<typeof monterLeGabarit<'accueil'>>[1]): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('accueil', zones, DESSINS);
    return document.body;
  };
  const entrees = (page: HTMLElement) => [...page.querySelectorAll<HTMLButtonElement>('[data-piece="entrees"] button')].map((b) => [b.dataset.id, b.classList.contains('armee'), b.disabled]);

  it('le grand titre libre : le sur-titre, le nom du jeu, le filet, la campagne, chacun à sa place', () => {
    const page = monter(ACCUEIL);
    expect(page.querySelector('[data-piece="titre-libre"]')!.getAttribute('data-rect')).toBe(CADRES['titre-libre'].join(' '));
    expect([...page.querySelectorAll<HTMLElement>('[data-piece="titre-libre"] > [data-place]')].map((e) => [e.dataset.place, e.textContent]))
      .toEqual([['titre-libre/sur', 'Jeu de rôle dans le Vieux Monde'], ['titre-libre/nom', 'Warhammer Fantasy'], ['titre-libre/filet', ''], ['titre-libre/suite', 'L’Ennemi Intérieur']]);
    expect(monterLeGabarit('accueil', { ...ACCUEIL, 'accueil.titre': [] }, DESSINS), 'sans titre, rien').toBe('');
  });

  it('le décor du jeu derrière tout l’écran, aucun sans lui', () => {
    const [titre] = ACCUEIL['accueil.titre'];
    const page = document.createElement('div');
    page.innerHTML = monterLeGabarit('accueil', { ...ACCUEIL, 'accueil.titre': [{ ...titre, elements: [...titre.elements, { type: 'paysage', id: 'decor', paysage: ['accueil-couchant'] }] }] }, { ...DESSINS, paysage: (couches) => `<g data-couches="${couches}"></g>` });
    expect(page.querySelector('.ecran-plein > .decor-d-ecran:first-child [data-couches]')?.getAttribute('data-couches')).toBe('accueil-couchant');
    expect(monter(ACCUEIL).querySelector('.decor-d-ecran')).toBeNull();
  });

  it('« Continuer » armé en tête, l’instant qu’il reprend dessous, puis les entrées de jeu, la refusée fermée, et les gestes de la partie ; sans reprise, la première entrée armée', () => {
    const page = monter(ACCUEIL);
    expect(entrees(page)).toEqual([['continuer', true, false], ['jouer', false, false], ['salon', false, true], ['sauvegardes', false, false]]);
    expect(page.querySelector('[data-place="entrees/reprise"]')!.textContent).toBe('Steinbruck · 14 Pflugzeit 2512 CI · 18:20');
    expect(jeuDuClic(page.querySelector('[data-id="continuer"]')!)).toEqual({ charger: 'auto' });
    const nue = monter({ ...ACCUEIL, 'accueil.reprise': [] });
    expect(entrees(nue)).toEqual([['jouer', true, false], ['salon', false, true], ['sauvegardes', false, false]]);
    expect(nue.querySelector('[data-place="entrees/reprise"]'), 'rien à reprendre, rien sous l’entrée').toBeNull();
  });

  it('les outils à leur rôle, un rond et son libellé chacun, son jeu au clic ; sans outil, aucune rangée', () => {
    const page = monter(ACCUEIL);
    const rangee = page.querySelector('[data-piece="outils"]')!;
    expect(rangee.getAttribute('data-rect')).toBe(CADRES.outils.join(' '));
    expect([...rangee.querySelectorAll<HTMLElement>('.outil')].map((o) => [o.dataset.id, o.textContent])).toEqual([['combat', 'Combat'], ['reglages', 'Options']]);
    expect(jeuDuClic(rangee.querySelector('[data-id="reglages"]')!)).toEqual({ reglages: true });
    expect(monter({ ...ACCUEIL, 'accueil.gestes': ACCUEIL['accueil.gestes'].slice(0, 2) }).querySelector('[data-piece="outils"]')).toBeNull();
  });
});

describe('le gabarit du menu de la partie (#4411, #7160)', () => {
  const REPRENDRE = { id: 'reprendre', libelle: 'Reprendre', refus: null };
  const monter = (zones: Parameters<typeof monterLeGabarit<'menu'>>[1], o: Parameters<typeof monterLeGabarit<'menu'>>[3] = { geste: REPRENDRE }): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('menu', zones, DESSINS, o);
    return document.body;
  };
  const places = (page: HTMLElement, piece: string) => [...page.querySelectorAll<HTMLElement>(`[data-piece="${piece}"] > [data-place]`)].map((e) => [e.dataset.place, e.textContent]);

  it('le grand titre libre à son rôle : le sur-titre de la pause, le nom du menu, le filet, chacun à sa place', () => {
    const page = monter(MENU);
    expect(page.querySelector('[data-piece="titre-libre"]')!.getAttribute('data-rect')).toBe(CADRES['titre-libre'].join(' '));
    expect(places(page, 'titre-libre')).toEqual([['titre-libre/sur', 'Partie en pause'], ['titre-libre/nom', 'Menu de la partie'], ['titre-libre/filet', '']]);
    expect(page.querySelector('[role="dialog"]')!.className, 'posé sur le jeu, qu’il voile').toContain('sur-le-jeu');
  });

  it('la colonne des entrées : le geste local qui reprend, armé, l’instant de la partie sous lui, les gestes de la partie, ceux de la page, la sortie sous un trait, la dernière sauvegarde', () => {
    const page = monter(MENU, { geste: REPRENDRE, raccourcis: [{ id: 'carte', libelle: 'Carte', refus: null }] });
    expect(places(page, 'entrees').map(([place]) => place)).toEqual(['entrees/principale', 'entrees/reprise', 'entrees/autres']);
    const principale = page.querySelector<HTMLElement>('[data-place="entrees/principale"] button')!;
    expect([principale.dataset.geste, principale.className.includes('armee')]).toEqual(['reprendre', true]);
    expect(page.querySelector('[data-place="entrees/reprise"]')!.textContent).toBe('Steinbruck · 14 Pflugzeit 2512 CI · 18:20');
    const autres = page.querySelector('[data-place="entrees/autres"]')!;
    expect([...autres.children].map((e) => (e instanceof HTMLButtonElement ? e.dataset.id ?? e.dataset.geste : e.className.split(' ')[0]))).toEqual(['sauvegardes', 'reglages', 'carte', 'filet', 'quitter', 'dernier']);
    expect(jeuDuClic(autres.querySelector('[data-id="quitter"]')!)).toEqual({ quitter: true });
    expect(autres.querySelector('.dernier')!.textContent).toBe('Dernière sauvegarde automatique à 18:05.');
    expect([...autres.querySelectorAll('button')].some((b) => b.className.includes('armee')), 'seule la principale est armée').toBe(false);
  });

  it('au coin, le rond du menu, armé, joue le geste qui reprend ; sans geste local, ni rond ni principale ; sans sortie ni sauvegarde, ni trait ni dernière', () => {
    const rond = monter(MENU).querySelector<HTMLElement>('[data-piece="coins"] button')!;
    expect([rond.dataset.geste, rond.getAttribute('aria-label'), rond.getAttribute('data-rect') ?? rond.parentElement!.getAttribute('data-rect')]).toEqual(['reprendre', 'Menu de la partie', CADRES.coins.join(' ')]);
    const nu = monter({ ...MENU, 'partie.gestes': MENU['partie.gestes'].slice(0, 1), 'partie.pause': MENU['partie.pause'].slice(0, 1), 'partie.menu': [entite('menu', 'Menu de la partie', [])] }, {});
    expect(nu.querySelector('[data-piece="coins"]')).toBeNull();
    expect(places(nu, 'entrees')).toEqual([['entrees/autres', 'Sauvegardes']]);
    expect(monterLeGabarit('menu', { ...MENU, 'partie.menu': [] }, DESSINS), 'sans menu, rien').toBe('');
  });
});

describe('le gabarit de l’exploration (#7160)', () => {
  const monter = (zones: Parameters<typeof monterLeGabarit<'exploration'>>[1], o?: Parameters<typeof monterLeGabarit<'exploration'>>[3]): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('exploration', zones, DESSINS, o);
    return document.body;
  };
  const LIEU_OUVERT = {
    'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], 'journal.lignes': [],
    'exploration.gestes': [], 'dialogue.orateur': [], 'dialogue.replique': [], 'dialogue.reponses': [],
    'exploration.lieu': [entite('scene', 'La Diligence', [ligne('sous', 'Le soir')])],
    'groupe.heros': [entite('heros/mira', 'Mira', [])],
  };
  const verbe = (id: string): Jeu => ({ type: 'cliquerLaCase', args: [id] }) as unknown as Jeu;
  const texte = (page: HTMLElement, s: string) => page.querySelector(s)?.textContent?.trim();

  it('chaque geste va à sa place : la chose sur la scène, le geste au bord gauche, la sortie au pied', () => {
    const page = monter({
      ...LIEU_OUVERT,
      'exploration.gestes': [
        { ...bouton('comptoir', 'Parler', verbe('comptoir')), place: 'champ', sur: 'gustav' }, { ...bouton('fouiller', 'Fouiller', verbe('fouiller'), 'Rien à fouiller.'), place: 'gestes' },
        { ...bouton('carte', 'Carte', verbe('carte')), place: 'ecrans' }, { ...bouton('sortir', 'Sortir', verbe('sortir')), place: 'retour' },
      ],
    });
    expect(texte(page, '[data-piece="cartouche"] .gothique')).toBe('La Diligence');
    expect(jeuDuClic(page.querySelector('.marque-de-scene[data-sur="gustav"]'))).toEqual(verbe('comptoir'));
    expect(texte(page, '#gestes-groupe .rubrique')).toBe('Fouiller');
    expect(jeuDuClic(page.querySelector('#gestes-groupe button')), 'un geste refusé ne se joue pas').toBeNull();
    expect(jeuDuClic(page.querySelector('[data-piece="ouvrir-1"]'))).toEqual(verbe('carte'));
    expect(jeuDuClic(page.querySelector('[data-piece="retour"]'))).toEqual(verbe('sortir'));
  });

  it('la conversation : une réponse par plaque, son Test annoncé et son prix, la refusée fermée de sa raison', () => {
    const page = monter({
      ...LIEU_OUVERT,
      'dialogue.orateur': [ligne('orateur', 'Gustav')], 'dialogue.replique': [ligne('replique', 'Que voulez-vous ?')],
      'dialogue.reponses': [
        { ...bouton('sonder', 'Le sonder', verbe('sonder')), page: entite('sonder', 'Le sonder', [{ type: 'puce', id: 'test', ton: 'neutre', libelle: 'Intuition', valeur: 'Difficile', detail: null, jeu: null }]) },
        { ...bouton('chopes', 'Quatre chopes', verbe('chopes'), 'Pas assez d’argent.'), page: entite('chopes', 'Quatre chopes', [{ type: 'puce', id: 'prix', ton: 'neutre', libelle: 'Prix', valeur: '4 sc', detail: null, jeu: null }]) },
      ],
    });
    const [sonder, chopes] = page.querySelectorAll<HTMLElement>('#jet .reponses .plaque');
    expect(texte(page, '.camp.parle [data-texte="réplique"]')).toBe('Que voulez-vous ?');
    expect(sonder!.querySelector('.annonce')!.textContent).toMatch(/Intuition.*Difficile/);
    expect(jeuDuClic(sonder!)).toEqual(verbe('sonder'));
    expect([jeuDuClic(chopes!), chopes!.textContent]).toEqual([null, expect.stringContaining('4 sc')]);
    expect(page.querySelector('.bandeau-des-heros, [data-piece="bandeau"]'), 'la conversation prend la place du groupe').toBeNull();
  });

  it('la fouille : une prise par héros et par objet, celle qui le tient cochée, et « Laisser »', () => {
    const prise = (id: string, libelle: string, presse = false): Bouton => ({ ...bouton(id, libelle, verbe(id)), presse });
    const page = monter({
      ...LIEU_OUVERT, 'fenetre.titre': [ligne('titre', 'Butin')],
      'fenetre.corps': [entite('fouille', 'Le corps', [ligne('par', 'Fouillé par Mira')]), entite('charge/mira', 'Mira', []), entite('charge/bjorn', 'Bjorn', [])],
      'fenetre.reglages': [{ type: 'choix', id: 'epee', ton: 'neutre', libelle: 'Épée', page: entite('epee', 'Épée', []), valeurs: [prise('mira', 'Mira', true), prise('bjorn', 'Bjorn'), prise('laisser', 'Laisser')] } as unknown as Choix],
    });
    const prises = [...page.querySelectorAll<HTMLElement>('.partage .prise')];
    expect(prises.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(jeuDuClic(prises[1]!)).toEqual(verbe('bjorn'));
    expect(texte(page, '.partage .laisser')).toBe('Laisser');
  });

  it('un choix de plus de trois valeurs tient en cartes paginées, à la page de la valeur retenue, que ses pas tournent', () => {
    const page = monter({
      ...LIEU_OUVERT, 'fenetre.titre': [ligne('titre', 'Désigner un héros')],
      'fenetre.reglages': [{ type: 'choix', id: 'heros', ton: 'neutre', libelle: '', valeurs: ['Bjorn', 'Mira', 'Aldric', 'Greta'].map((n) => ({ ...bouton(n, n, verbe(n)), presse: n === 'Greta' })) } as unknown as Choix],
      'fenetre.gestes': [bouton('valider', 'Désigner', verbe('valider'))],
    });
    const joues: Jeu[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const vues = () => [...page.querySelectorAll<HTMLElement>('.paginee > .carte:not([hidden]) .n')].map((n) => n.textContent);
    expect(vues()).toEqual(['Greta']);
    page.querySelector<HTMLElement>('[data-tourner="-1"]')!.click();
    expect([vues(), joues]).toEqual([['Bjorn', 'Mira', 'Aldric'], []]);
    page.querySelector<HTMLElement>('.paginee > .carte')!.click();
    expect(joues).toEqual([verbe('Bjorn')]);
  });
});
