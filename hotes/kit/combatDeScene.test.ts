// @vitest-environment jsdom
// MyEdO/game#7801
import { describe, expect, it } from 'vitest';
import { bouton, choix, jauge, ligne, puce, type Bouton, type Entite, type Jet } from '../../src/hote/elements';
import { MOTS_DU_COMBAT, teteDeScene, tourDeScene } from './combatDeScene';
import { jeuDuClic, type DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-portrait="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const poser = (html: string) => Object.assign(document.createElement('div'), { innerHTML: html });
const textes = (page: ParentNode, sel: string) => [...page.querySelectorAll(sel)].map((e) => e.textContent);
const offre = (id: string, place: Bouton['place'], refus: string | null = null): Bouton => ({ ...bouton(id, id, { suite: [] }, false, refus), place });
const qui = (id: string, ton: Entite['ton']): Entite => ({ type: 'entite', id: `ordre/${id}`, nom: id, ton, elements: [{ type: 'portrait', id: 'portrait', combattant: id }, jauge('blessures', 'Blessures', [9, 14])] });
const mira = (action: 'reussite' | 'neutre'): Entite => ({ type: 'entite', id: 'mira', nom: 'Mira', ton: 'neutre', elements: [puce('action', 'Action', 'disponible', null, action)] });
const tour = (action: 'reussite' | 'neutre' = 'reussite') => ({
  'combat.actif': [mira(action)],
  'combat.rapides': [bouton('rapide/0', 'Hâte', { suite: [] }), ligne('rapide/1', 'Libre')],
  'combat.offres': [choix('economie', 'Action', [
    { ...offre('attaque', 'action'), icone: 'action/attaquer' }, offre('defensive', 'action'), offre('fuir', 'gestes', 'Personne au contact'), offre('poser', 'gestes'), offre('ramasser', 'champ'), offre('annuler', 'outils', 'Rien à annuler'), offre('fin-de-tour', 'fin'),
  ]), { ...choix('offre/sort', 'Sort', [offre('hate', undefined), offre('bond', undefined)]), place: 'gestes' as const }],
});

describe('le combat en scène', () => {
  it('la tête : l’actif d’abord, sa vie comptée, chacun nommé au survol, le round suivant tu', () => {
    const page = poser(teteDeScene({ 'combat.ordre': [qui('orc', 'echec'), qui('mira', 'alerte'), { ...qui('mira', 'neutre'), id: 'suite/mira' }] }, dessins));
    expect([...page.querySelectorAll<HTMLElement>('[data-entite]')].map((r) => [r.dataset.id, r.dataset.bulle, r.querySelector('small')?.textContent])).toEqual([
      ['ordre/mira', 'mira · 9 / 14', '9 / 14'], ['ordre/orc', 'orc · 9 / 14', undefined],
    ]);
  });

  it('la chronique : son bouton et ses lignes, qu’il ouvre entières', () => {
    const z = { 'journal.titre': [{ ...mira('neutre'), id: 'journal', nom: 'Chronique' }], 'journal.lignes': [ligne('a', 'Round 1', 'alerte'), { ...ligne('b', 'Mira touche.'), detail: 'Dé 12' }] };
    expect(textes(poser(teteDeScene(z, dessins)), '[data-piece="journal"] > p')).toEqual(['Round 1', 'Mira touche.']);
    const ouverte = poser(teteDeScene(z, dessins, { pressee: 'journal' }));
    expect([textes(ouverte, '[data-piece="journal"] > p'), textes(ouverte, '[data-piece="journal-entier"] :is(h3, p, small)')]).toEqual([[], ['Round 1', 'Mira touche.Dé 12', 'Dé 12']]);
  });

  it('la feuille de route : la phrase qui dit comment gagner, chaque compte en jetons, ce qu’il dit au survol (MyEdO/game#5215)', () => {
    const z = { 'combat.tour': [
      { ...ligne('objectif', 'Percée'), detail: 'Amenez deux des vôtres au bord opposé.' },
      { ...ligne('objectif/arrivee/groupe', 'Au but : 1 des vôtres sur 2.', 'reussite'), icone: 'voyage/a-pied', jetons: [{ ton: 'reussite' as const }, { ton: 'neutre' as const }] },
      { ...ligne('objectif/rounds', 'Fin au Round 6.', 'alerte'), icone: 'interface/fin-du-tour', reste: 1 },
      { ...ligne('evenement', 'Brume', 'alerte'), detail: 'On n’y voit plus.' },
    ] };
    const feuille = poser(teteDeScene(z, dessins)).querySelector('[data-piece="objectif"]')!;
    expect(textes(feuille, 'h3, p')).toEqual(['Percée', 'Amenez deux des vôtres au bord opposé.', 'Brume']);
    const compte = feuille.querySelector<HTMLElement>('.gs-compteurs > li')!;
    expect([[...compte.querySelectorAll('i')].map((i) => i.className), compte.dataset.bulle]).toEqual([['reussite', 'neutre'], 'Au but : 1 des vôtres sur 2.']);
    expect(compte.textContent!.trim(), 'aucun texte').toBe('');
    expect(feuille.querySelector('.gs-compteurs > .alerte > b')?.textContent, 'le dernier Round, en rouge').toBe('1');
    expect(poser(teteDeScene({ 'combat.tour': [ligne('tour', 'Round 1')] }, dessins)).querySelector('[data-piece="objectif"]')).toBeNull();
  });

  it('la console montre l’attaque, à l’arme de l’actif, et un seul bouton pour les autres gestes, qui les montre, les fermés à la fin, leur raison au survol', () => {
    const page = poser(tourDeScene(tour(), dessins));
    expect([textes(page, '.gs-attaque button'), textes(page, '.gs-gestes-du-tour button'), page.querySelector('[data-piece="liste"]')]).toEqual([['attaque'], ['Gestes'], null]);
    const arme = (id: string) => `<b>${id}</b>`, actif = { ...mira('reussite'), elements: qui('mira', 'neutre').elements };
    expect(poser(tourDeScene({ ...tour(), 'combat.actif': [actif] }, { ...dessins, arme })).querySelector('.gs-attaque b')?.textContent).toBe('mira');
    const { id, element } = page.querySelector<HTMLElement>('.gs-gestes-du-tour button:last-child')!.dataset;
    expect(element).toBe('choix');
    const liste = poser(tourDeScene(tour(), dessins, { pressee: id })).querySelector('[data-piece="liste"]')!;
    expect([...liste.querySelectorAll<HTMLElement>('.gs-geste')].map((l) => [l.textContent, l.dataset.bulle])).toEqual([['defensive', undefined], ['ramasser', undefined], ['poser', undefined], ['Sort', undefined], ['fuir', 'Personne au contact']]);
    expect(liste.querySelector<HTMLElement>('footer button')?.dataset.id, 'son pied la referme').toBe(id);
    expect(textes(poser(tourDeScene(tour(), dessins, { pressee: 'offre/sort' })), '[data-piece="liste"] .gs-ligne')).toEqual(['hate', 'bond']);
  });

  it('les jeux d’armes sont des onglets contre l’attaque, chacun à l’image de son arme, celui en main allumé, hors des gestes (MyEdO/game#7778)', () => {
    const jeux = choix('offre/panoplie', 'Changer d’armes', [{ ...offre('panoplie/1', undefined), libelle: 'Épée', presse: true, sur: '1' }, { ...offre('panoplie/2', undefined), libelle: 'Arc', sur: '2', refus: 'Déjà changé ce tour' }]);
    const z = { ...tour(), 'combat.offres': [...tour()['combat.offres'], { ...jeux, place: 'gestes' as const }] };
    const actif = { ...mira('reussite'), elements: qui('mira', 'neutre').elements }, arme = (c: string, jeu?: string) => (jeu === '2' ? `<b>${c} ${jeu}</b>` : undefined);
    const page = poser(tourDeScene({ ...z, 'combat.actif': [actif] }, { ...dessins, arme }));
    expect([...page.querySelectorAll<HTMLElement>('.gs-jeux button')].map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.dataset.bulle, b.textContent, jeuDuClic(b)]))
      .toEqual([['Épée', 'true', 'Épée', expect.any(String), { suite: [] }], ['Arc', 'false', 'Arc\nDéjà changé ce tour', 'mira 2', null]]);
    expect(textes(poser(tourDeScene(z, dessins, { pressee: 'autres-gestes' })), '.gs-autres .gs-geste')).not.toContain('Changer d’armes');
  });

  it('un geste dit sous son nom ce qu’il prend au tour, une case comme une offre ; rien quand il n’y prend rien', () => {
    const z = { ...tour(), 'combat.rapides': [{ ...bouton('rapide/0', 'Encourager', { suite: [] }), cout: 'Gratuit' }, bouton('rapide/1', 'Hâte', { suite: [] })], 'combat.offres': [choix('economie', 'Action', [{ ...offre('attaque', 'action'), icone: 'action/attaquer', cout: 'Action' }])] };
    const page = poser(tourDeScene(z, dessins));
    expect([textes(page, '.gs-attaque small'), [...page.querySelectorAll('.case-r')].map((c) => c.querySelector('small')?.textContent)]).toEqual([['Action'], ['Gratuit', undefined]]);
  });

  it('un emplacement libre est une case creuse sans mot, qui s’ouvre pour se garnir ; un plein porte son nom et se joue', () => {
    const page = poser(tourDeScene(tour(), dessins));
    const cases = [...page.querySelectorAll<HTMLElement>('.case-r')].map((c) => [c.dataset.menu, c.querySelector('button')!]  as const);
    expect(cases.map(([, b]) => b.querySelector('span')?.textContent)).toEqual(['Hâte', undefined]);
    expect(cases.map(([menu, b]) => [menu, b.dataset.a, b.dataset.bulle?.split('\n')[0], b.querySelector('kbd')?.textContent])).toEqual([['rapide/0', undefined, MOTS_DU_COMBAT.changer, '1'], ['rapide/1', 'garnir', MOTS_DU_COMBAT.garnir, undefined]]);
    expect(jeuDuClic(page.querySelector('.case-r button')!)).toEqual({ suite: [] });
    const aChoisir = { ...bouton('rapide/0', 'Transmettre', { suite: [] }), ouvre: 'offre/sort' };
    expect(poser(tourDeScene({ ...tour(), 'combat.rapides': [aChoisir] }, dessins)).querySelector<HTMLElement>('.case-r button')!.dataset.id, 'plusieurs cibles : sa liste s’ouvre').toBe('offre/sort');
    const refusee = { ...bouton('mur', 'Mur', { suite: [] }, false, 'Pas maintenant') };
    const garnie = poser(tourDeScene(tour(), dessins, { garniture: { ...mira('neutre'), id: 'rapide/1', nom: 'Emplacement 2', elements: [refusee] } }));
    const ligneFermee = garnie.querySelector<HTMLElement>('[data-piece="liste"] .gs-ligne')!;
    expect([jeuDuClic(ligneFermee), ligneFermee.dataset.bulle], 'ce qui ne se joue pas à cet instant s’y range quand même').toEqual([{ suite: [] }, 'Pas maintenant']);
  });

  it('un emplacement se dessine à son sort, à défaut à son action ; le geste tenu se nomme au-dessus de la console', () => {
    const page = poser(tourDeScene({ ...tour(), 'combat.rapides': [
      { ...bouton('rapide/0', 'Hâte', { suite: [] }, true), icone: 'action/incanter', dessin: 'sort/hate/#fff' }, { ...bouton('rapide/1', 'Pommade', { suite: [] }), icone: 'journal/soin' },
    ] }, { ...dessins, objet: (id) => `<b>${id}</b>` }));
    expect([textes(page, '.case-r b'), page.querySelector('[role="status"]')?.textContent]).toEqual([['sort/hate/#fff', 'journal/soin'], 'Hâte']);
  });

  it('la fin du tour se remplit quand l’action est jouée, et demande encore sous sa bulle', () => {
    const fin = (action: 'reussite' | 'neutre') => poser(tourDeScene({ ...tour(action), 'combat.avis': [ligne('finDeTourArmee', 'Finir quand même ?')] }, dessins)).querySelector('#fin')!;
    expect([fin('reussite').className, fin('neutre').className, fin('neutre').querySelector('.bulle-refus')?.textContent]).toEqual(['', 'pleine', 'Finir quand même ?']);
  });

  it('la cible visée dit ses chances, le seuil du dé sans elles', () => {
    const jet = { type: 'jet', id: 'jet', ton: 'neutre', qui: null, libelle: 'Épée', cible: '≤ 45', modificateurs: [] } as unknown as Jet;
    const faits = (x: Jet) => textes(poser(tourDeScene({ 'combat.apercu': [{ ...puce('cible', 'Orc', ''), page: { ...qui('orc', 'echec'), elements: [x] } }] }, dessins)), '#apercu-cible .gs-faits dd');
    expect([faits({ ...jet, chances: { pourcent: 62 } } as Jet), faits(jet)]).toEqual([['62 %'], ['≤ 45']]);
  });

  it('au tour de l’adversaire, son nom et sa vie, rien à presser ; un refus se dit au-dessus de la console', () => {
    const page = poser(tourDeScene({ 'combat.actif': [qui('orc', 'echec')] }, dessins, { refus: 'Hors de portée' }));
    expect([page.querySelector('.gs-console.adverse > .gs-actif')?.textContent, page.querySelector('button'), page.querySelector('[role="alert"]')?.textContent]).toEqual(['orc9 / 14', null, 'Hors de portée']);
  });
});
