// @vitest-environment jsdom
/** Les écrans d'une bande qui se fonde et de la table en ligne, sur des zones typées : la faction à choisir et ses factions
 *  prises, les chefs puis la bande, les sièges de la table, l'écu et les poses. MyEdO/game#5215, MyEdO/game#5325 */
import { describe, expect, it } from 'vitest';
import { bouton, entite, ligne, portraitDe, puce, type Blason, type Bouton, type Entite, type Jeu } from '../../src/hote/elements';
import type { ZonesDeLaTable } from '../../src/hote/table';
import { ecu } from './ecu';
import { ajusterLaScene } from './ecran';
import type { DessinsDeLHote } from './elements';
import { posesDeLaBande } from './fondation';
import { monterLeGabarit } from './gabarits';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<div class="portrait" data-buste="${id}"></div>`,
  figurine: (id, versLaGauche) => `<svg data-figure="${id}" data-gauche="${versLaGauche}"></svg>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {}, emblemes: { marteau: '<svg viewBox="0 0 1 1"><path id="marteau"/></svg>' } }, decor: { largeur: 100, hauteur: 64 },
};
const RIEN: Jeu = { fiche: null };
const monter = (html: string) => {
  document.body.innerHTML = html;
  return { $: (sel: string) => document.querySelector<HTMLElement>(sel), $$: (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)] };
};
const blason: Blason = { champ: '#aa0000' };

const faction = (id: string, nom: string, { refus = null, presse = false }: { refus?: string | null; presse?: boolean } = {}): Entite => ({
  ...entite(`faction/${id}`, nom, [
    ligne('court', `${nom}, en court`), ligne('texte', `Ce que sont ${nom}`), puce('depart', 'Départ', `Chez ${nom}`), puce('especes', 'Qui entre', 'Nains'), puce('effectif', 'Effectif', '12 au plus'),
    puce(`ennemi/${id === 'a' ? 'b' : 'a'}`, 'Ennemis', 'Un rival'), portraitDe(`${id}-1`), portraitDe(`${id}-2`), bouton(`choisir/${id}`, 'Fonder', { faction: id }, presse, refus),
  ]), blason,
});
const choix = (factions: Entite[], o: { pressee?: string } = {}) => monter(monterLeGabarit('faction', {
  'fondation.monde': [ligne('monde', 'Un monde'), ligne('demande', 'Choisissez')], 'groupe.coeur': [], 'groupe.factions': factions,
}, DESSINS, { ...o, retour: { id: 'titre', libelle: 'Revenir', refus: null } }));

describe('la faction à choisir', () => {
  it('montre la faction regardée, sa bande et le geste qui la fonde ; chaque écu, dans l’ordre des zones, est un bouton nommé', () => {
    const { $, $$ } = choix([faction('a', 'Les A'), faction('b', 'Les B')], { pressee: 'faction/b' });
    expect([$('h1')!.textContent, $('.dep')!.textContent, $('.mot')!.textContent]).toEqual(['Les B', 'Départ : Chez Les B', 'Ce que sont Les B']);
    expect($$('.faits dd').map((e) => e.textContent!.trim() || e.firstElementChild!.getAttribute('aria-label'))).toEqual(['Nains', '12 au plus', 'Un rival']);
    expect($$('.figures [data-figure]').map((e) => e.dataset.figure)).toEqual(['b-1', 'b-2']);
    expect($('.fonder button')!.dataset.jeu).toBe(JSON.stringify({ faction: 'b' }));
    expect($$('.rang-des-ecus button').map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.dataset.id])).toEqual([['Les A', 'false', 'faction/a'], ['Les B', 'true', 'faction/b']]);
    expect($('[data-geste="titre"]')!.tagName).toBe('BUTTON');
  });

  it('une faction prise s’éteint sous le nom que l’hôte lui donne et ne se regarde plus ; la première libre se regarde', () => {
    const { $, $$ } = choix([faction('a', 'Les A', { refus: 'Karl' }), faction('b', 'Les B')]);
    const [prise, libre] = $$('.rang-des-ecus button') as HTMLButtonElement[];
    expect([prise!.disabled, prise!.getAttribute('aria-label'), prise!.querySelector('em')!.textContent, libre!.disabled]).toEqual([true, 'Les A, Karl', 'Karl', false]);
    expect($('h1')!.textContent).toBe('Les B');
  });

  it('la faction que la partie tient se regarde sans que rien ne soit pressé', () => {
    expect(choix([faction('a', 'Les A'), faction('b', 'Les B', { presse: true })]).$('h1')!.textContent).toBe('Les B');
  });
});

const TITRE = { ...entite('compagnie', 'Les A', [ligne('etape', 'Qui la mène ?')]), blason };
const chef = (id: string, elements: Entite['elements'], focus = false): Entite => entite(id, `Le ${id}`, [ligne('metier', 'Soldat'), ...elements, { ...bouton(`prendre/${id}`, 'Prendre la tête', RIEN), focus }]);
const membre = (id: string, refus: string | null = null): Entite => entite(`membre/${id}`, `Le ${id}`, [ligne('metier', 'Soldat · 6 pistoles'), portraitDe(id), bouton(`fiche/${id}`, 'Ouvrir la fiche', { fiche: { porteur: id } }), bouton(`renvoyer/${id}`, 'Renvoyer', RIEN, false, refus)]);
const ENTRER = { id: 'commencer', libelle: 'Entrer', refus: 'Quatre membres de moins' };
const VIDE = { 'fondation.titre': [TITRE], 'fondation.comptes': [puce('bourse', 'Bourse', '100 CO')], 'fondation.chefs': [], 'fondation.membres': [], 'fondation.recrues': [] };

describe('la bande à lever', () => {
  it('sans chef : chacun en pied, ce qu’il vaut et son geste, celui que le joueur crée sans figure ni valeurs, et rien qui parte', () => {
    const { $, $$ } = monter(monterLeGabarit('fondation', { ...VIDE, 'fondation.chefs': [chef('halpern', [portraitDe('halpern'), puce('profil/CC', 'CC', '45'), ligne('faits', 'Blessures 12'), ligne('talents', 'Discret')]), chef('sien', [], true)] }, DESSINS, { geste: ENTRER }));
    expect($$('.chefs button').map((b) => [b.getAttribute('aria-label'), b.classList.contains('armee')])).toEqual([['Prendre la tête, Le halpern', false], ['Prendre la tête, Le sien', true]]);
    expect($$('.carte-chef').map((c) => [...c.querySelectorAll('.profil div, p')].map((e) => e.textContent))).toEqual([['CC45', 'Blessures 12', 'Discret'], []]);
    expect([$$('.chefs [data-figure]').length, $$('.chefs .neuf').length, $('[data-geste="commencer"]')]).toEqual([1, 1, null]);
  });

  it('avec son chef : ses membres en scène de gauche à droite, chacun sa fiche et son renvoi à son nom, le refus dit ; la bande part par son geste', () => {
    const recrue = entite('recrue/r', 'Voleur halfling', [ligne('reste', '2 à recruter'), ligne('prix', '8 CO'), ligne('gages', 'puis 6 pistoles la semaine'), portraitDe('r'), bouton('engager/r', 'Engager', RIEN)]);
    const { $, $$ } = monter(monterLeGabarit('fondation', { ...VIDE, 'fondation.membres': [membre('chef', 'Il mène'), membre('un'), membre('deux')], 'fondation.recrues': [recrue] }, DESSINS, { geste: ENTRER }));
    expect($$('.membre [data-figure]').map((e) => [e.dataset.figure, e.dataset.gauche])).toEqual([['un', 'false'], ['chef', 'false'], ['deux', 'true']]);
    expect($$('.nom-du-membre').map((b) => [b.tagName, b.textContent])).toEqual([['BUTTON', 'Le un'], ['BUTTON', 'Le chef'], ['BUTTON', 'Le deux']]);
    expect($$('[data-id^="renvoyer/"]').map((b) => [b.getAttribute('aria-label'), (b as HTMLButtonElement).disabled])).toEqual([['Renvoyer Le un', false], ['Renvoyer Le chef', true], ['Renvoyer Le deux', false]]);
    expect($('.recrue')!.getAttribute('aria-label')).toBe('Engager, Voleur halfling, 2 à recruter, 8 CO, puis 6 pistoles la semaine');
    expect(($('[data-geste="commencer"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([1, 5, 9, 15, 20])('%i membres : le chef au centre, chacun dans la scène, nul à la place d’un autre, huit au plus autour du chef', (n) => {
    const poses = posesDeLaBande(n);
    expect([poses.length, poses[0]!.x]).toEqual([n, 640]);
    expect(poses.every((p) => p.x >= 60 && p.x <= 1220)).toBe(true);
    expect(new Set(poses.map((p) => `${p.x}/${p.pied}`)).size).toBe(n);
    expect(poses.filter((p) => p.loin)).toHaveLength(Math.max(0, n - 9));
  });
});

describe('la table en ligne', () => {
  const siege = (id: string, ton: 'reussite' | 'neutre' | 'alerte'): Entite => ({ ...entite(id, `Joueur ${id}`, [ligne('faction', 'Les A'), ligne('etat', `État ${id}`, ton), portraitDe(`${id}-1`), ...(id === 'a' ? [puce('vous', 'Vous', null)] : [])]), blason });
  const gestes: Bouton[] = [bouton('retoucher', 'Retoucher', RIEN), { ...bouton('entrer', 'Entrer', RIEN, false, 'On attend Marc'), focus: true }];
  const zones: ZonesDeLaTable = {
    'table.titre': [entite('table', 'La table', [ligne('attend', 'On attend Marc')])], 'table.code': [ligne('code', 'K7')],
    'table.joueurs': [siege('a', 'reussite'), siege('b', 'neutre'), siege('c', 'alerte'), entite('libre', 'Place libre', [ligne('faction', 'Donnez le code')])], 'table.gestes': gestes,
  };

  it('assied chaque joueur sous son écu, à son état ; le sien se dit ; un siège libre n’a ni écu ni figure ; les figures se font face', () => {
    const { $, $$ } = monter(monterLeGabarit('table', zones, DESSINS));
    expect($$('.siege').map((e) => [e.className, e.querySelector('b')?.textContent, e.querySelector('.etat')?.textContent, e.querySelectorAll('.ecu').length, e.querySelectorAll('[data-figure]').length, e.getAttribute('aria-current')])).toEqual([
      ['siege pret', 'Joueur a', 'État a', 1, 1, 'true'], ['siege pense', 'Joueur b', 'État b', 1, 1, null], ['siege absent', 'Joueur c', 'État c', 1, 1, null], ['siege libre', undefined, undefined, 0, 0, null],
    ]);
    expect($$('.siege [data-figure]').map((e) => e.dataset.gauche)).toEqual(['false', 'false', 'true']);
    expect([$('.siege.libre')!.textContent!.trim(), $('.code [role="img"]')!.getAttribute('aria-label')]).toEqual(['Place libreDonnez le code', 'K7']);
    expect(($$('.gestes-de-la-table button') as HTMLButtonElement[]).map((b) => [b.disabled, b.dataset.bulle ?? ''])).toEqual([[false, ''], [true, 'On attend Marc']]);
  });
});

describe('l’écu', () => {
  it('peint son champ et pose son emblème à sa place ; sans blason, l’écu nu', () => {
    const { $ } = monter(ecu({ champ: '#aa0000', embleme: 'marteau', place: { x: 17, y: 17, cote: 66 } }, DESSINS));
    expect([$('.champ-de-l-ecu')!.getAttribute('style'), $('#marteau') !== null]).toEqual(['fill:#aa0000', true]);
    expect(monter(ecu({}, DESSINS)).$('#marteau')).toBeNull();
  });
});

describe('la scène d’un écran entier', () => {
  it.each([[1280, 720, 'translate(0px) scale(1)'], [640, 820, 'translate(0px, 230px) scale(0.5)'], [1920, 720, 'translate(320px) scale(1)']])('tient d’un bloc, centrée, à %i×%i', (largeur, hauteur, transformee) => {
    Object.assign(window, { innerWidth: largeur, innerHeight: hauteur });
    const { $ } = choix([faction('a', 'Les A')]);
    ajusterLaScene(720);
    expect($('.scene-fixe')!.style.transform).toBe(transformee);
  });
});
