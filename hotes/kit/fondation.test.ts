// @vitest-environment jsdom
/** La faction à choisir et la table en ligne, sur des zones typées : ses factions prises, les sièges de la table, l'écu.
 *  MyEdO/game#5215, MyEdO/game#5325 */
import { describe, expect, it } from 'vitest';
import { bouton, entite, ligne, portraitDe, puce, type Blason, type Bouton, type Entite, type Jeu } from '../../src/hote/elements';
import type { ZonesDeLaTable } from '../../src/hote/table';
import { ecu } from './ecu';
import { ajusterLaScene } from './ecran';
import type { DessinsDeLHote } from './elements';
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
