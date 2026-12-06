// @vitest-environment jsdom
// MyEdO/game#5236
import { afterEach, describe, expect, it } from 'vitest';
import type { Bouton, Choix, Element, Entite, Jeu } from '../../src/hote/elements';
import { CADRES } from './ecran';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { GABARITS, monterLeGabarit } from './gabarits';
import { plaque } from './kit';

/** Les dessins de l'hôte de test : chaque dessin vide, un plan sans motif. */
const DESSINS: DessinsDeLHote = {
  icone: () => '',
  fond: () => '',
  paysage: () => '',
  portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} },
  decor: { largeur: 100, hauteur: 64 },
};

const bouton = (id: string, libelle: string, jeu: Jeu, refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse: false, focus: false, detail: null, touche: null, refus });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });

/** Les zones de la compagnie à composer, à la forme que `zonesDeLaPartie` leur donne (`src/hote/groupe.ts`). */
const ZONES = {
  'groupe.titre': [entite('compagnie', 'La Compagnie', [
    { type: 'ligne', id: 'sous', ton: 'neutre', texte: 'Composer le groupe', detail: null, touche: null },
    { type: 'jauge', id: 'places', ton: 'neutre', libelle: 'Places', courant: 3, max: 4, texte: '3 / 4' },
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
    expect([...titre.querySelectorAll('.sous-titre')].map((s) => s.textContent)).toEqual(['Composer le groupe', 'Places 3 / 4 · Bourse 7 CO']);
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

  it('sans geste passé, aucune action de coin ; la plaque passée s’y pose telle que le projet l’a dessinée', () => {
    expect(poser(ZONES).querySelector('[data-primitive="actionDeCoin"]')).toBeNull();
    const coin = poser(ZONES, { geste: plaque('Fonder la bande', 'data-geste="fonder"', { armee: true, taille: 'appel' }) }).querySelector('[data-primitive="actionDeCoin"]')!;
    expect(coin.getAttribute('data-rect')).toBe(CADRES['action-de-coin'].join(' '));
    const fonder = coin.querySelectorAll<HTMLButtonElement>('[data-primitive="plaque"]');
    expect([...fonder].map((b) => [b.dataset.geste, b.textContent, b.disabled, b.classList.contains('armee')])).toEqual([['fonder', 'Fonder la bande', false, true]]);
  });

  it('la plaque fermée passée garde dans l’action de coin sa fermeture et sa raison en bulle', () => {
    const coin = poser(ZONES, { geste: plaque('Fonder la bande', 'data-geste="fonder"', { fermee: true, titre: 'Le chef manque.' }) }).querySelector('[data-primitive="actionDeCoin"]')!;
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

/** Les zones du récit d'un combat, à la forme que `recitDuCombat` leur donne (`src/hote/recit.ts`) : l'issue en titre,
 *  une ligne qui porte un caractère à échapper ; au bilan, un héros et une ligne du solde. */
const RECIT = {
  'recit.titre': [{ ...entite('issue', 'Victoire', [
    { type: 'ligne', id: 'aide', ton: 'neutre', texte: 'Les ruines <au> Nord & l’Est', detail: null, touche: null },
    { type: 'ligne', id: 'jours', ton: 'neutre', texte: 'Deux jours', detail: null, touche: null },
  ]), ton: 'reussite' }],
  'recit.bilan': [
    entite('heros/bjorn', 'Bjorn', [{ type: 'portrait', id: 'portrait', combattant: 'bjorn' }, { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 4, max: 12, texte: '4 / 12' }]),
    { type: 'ligne', id: 'px', ton: 'neutre', texte: '20 PX', detail: null, touche: null },
  ],
} satisfies Parameters<typeof monterLeGabarit<'recit'>>[1];

describe('le gabarit du récit', () => {
  const continuer = plaque('Continuer', 'data-geste="continuer"', { armee: true, taille: 'appel' });
  const poserLeRecit = (o?: Parameters<typeof monterLeGabarit<'recit'>>[3]) => {
    document.body.innerHTML = monterLeGabarit('recit', RECIT, DESSINS, o);
    return document.body;
  };

  it('l’issue se pose en bannière, ses lignes dessous, échappées une fois et jointes, puis le geste passé', () => {
    const banniere = poserLeRecit({ geste: continuer }).querySelector('.scene-fixe > [data-primitive="issue"]')!;
    expect(banniere.querySelector('.banniere')!.textContent).toBe('Victoire');
    const suite = banniere.querySelector('p')!;
    expect(suite.textContent).toBe('Les ruines <au> Nord & l’Est · Deux jours');
    expect(suite.querySelector('au')).toBeNull();
    expect([...banniere.children].map((c) => c.getAttribute('data-geste') ?? c.className)).toEqual(['banniere', 'ombre', 'continuer']);
    expect(document.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe('Victoire');
  });

  it('ce que l’issue rend se lit dans la fenêtre du bas, au ruban « Bilan », en cases : chaque héros en carte, puis le reste dans une case qui défile', () => {
    const fenetre = cadreAuRole(poserLeRecit(), 'fenetre')!;
    expect(fenetre.querySelector('.ruban')!.textContent).toBe('Bilan');
    const cases = [...fenetre.querySelector('.rang-heros')!.children];
    expect(cases.map((c) => (c.hasAttribute('data-entite') ? c.getAttribute('data-id') : c.getAttribute('data-defile')))).toEqual(['heros/bjorn', 'liste']);
    expect(cases[0].querySelector(':scope > .carte .n')!.textContent).toBe('Bjorn');
    expect([...cases[1].querySelectorAll('[data-element]')].map((e) => e.getAttribute('data-id'))).toEqual(['px']);
  });

  it('sur la cour : ni cartouche, ni action de coin, ni socle, ni fond plein', () => {
    const page = poserLeRecit({ geste: continuer });
    expect([cadreAuRole(page, 'cartouche'), cadreAuRole(page, 'socle'), page.querySelector('[data-primitive="actionDeCoin"]')]).toEqual([null, null, null]);
    expect(page.querySelector('[data-primitive="ecran"]')!.classList.contains('neutre')).toBe(true);
  });
});
