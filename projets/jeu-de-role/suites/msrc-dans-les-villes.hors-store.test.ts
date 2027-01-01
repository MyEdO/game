/**
 * « Mort sur le Reik Compagnon », les gens des villes (MSRC 13, 14, 36, 44 et 47 à 60) et le guichet du paquebot (MSRC 62), sur le
 * paquet RÉEL. Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { moralDeTest } from '../../../src/engine/moralDeTest.testkit';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  aller,
  apprend,
  banc,
  cachee,
  dialogue,
  depuis,
  duo,
  entite,
  gagner,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  lire,
  objectifs,
  offertes,
  px,
  repondre,
  sonner,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, QUAIS = 'kemperbad-les-quais', VILLE = 'kemperbad-la-ville', GRISSENWALD = 'grissenwald', TOUR = 'chantier-de-la-tour', TEMPLIER = 'pdt-armes-du-templier';
const su = (id: string) => get().flags[`msrc-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
/** Les pages du tome que l'arrivée ouvre se referment, puis celle du Compagnon. */
function arriver(): void {
  unPas();
  for (let i = 0; i < 6 && dialogue()?.startsWith('msr-'); i++) { lire(); unPas(); }
}
/** `scene`, le groupe et sa barge, les drapeaux `ids` du Compagnon et `autres` posés, `or` couronnes en poche ; un pas ouvre ce qui attend. */
function a(scene: string, ids: string[] = [], autres: Record<string, boolean> = {}, or = 30, heure = 11): void {
  lancer(duo(), scene, { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, 'msr-port-suiveurs-finis': true, ...autres, ...Object.fromEntries(ids.map((i) => [`msrc-${i}`, true])) });
  banc.setState({ vessel: { uid: 'la-barge', vehicleId: 'barge-fluviale', label: 'Le Bérébéli', jauges: moralDeTest() } });
  depuis('kemperbad');
  creditBourse(get, banc.setState, get().party[0].id, { gold: or, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  sonner(heure);
  arriver();
}

describe('les quais de Kemperbad (MSRC, chapitres 13, 36 et 44)', () => {
  it('le comte Boorman monte en ville, sa fanfare d’abord', () => {
    a(QUAIS); aller(21, 11); expect([dialogue(), su('boorman-arrive'), cachee('boorman-au-quai')]).toEqual(['msrc-quai-boorman', true, false]); suivre('suite', 'malles', 'attendre'); expect(dialogue()).toBe('msrc-quai-le-chapeau'); repondre('fin'); expect(entite('boorman-au-quai')).toBeUndefined();
  });

  it('Hilma reçoit ses caisses, puis se bat pour rire', () => {
    a(QUAIS, ['boorman-arrive', 'fret']); const avant = sous(); voir('hilma'); suivre('livrer', 'suite', 'dit', 'chateau', 'tour', 'etelka', 'retour', 'rixe', 'oui'); expect([su('fret'), sous() > avant]).toEqual([false, true]); gagner(); expect([dialogue(), su('rixe-gagnee'), offertes()]).toEqual(['msrc-quai-la-tournee', true, ['gagne']]); suivre('gagne', 'fin');
    a(QUAIS, ['boorman-arrive']); voir('hilma'); suivre('rixe', 'oui'); tomber(); expect([offertes(), su('rixe-gagnee')]).toEqual([['perdu'], false]); suivre('perdu', 'fin'); voir('hilma'); expect(offertes()).toContain('encore');
  });

  it('le docteur Schnee a des lettres de Wittgendorf', () => {
    a(QUAIS, ['boorman-arrive', 'klaus-debout']); voir('docteur-schnee'); suivre('soigner', 'payer', 'retour', 'village', 'venir', 'retour', 'ernst', 'retour', 'retour', 'etudiants', 'retour', 'retour', 'fin');
    a(QUAIS, ['boorman-arrive'], { 'msr-ch7-clos': true, 'msr-ch8-depart': true, 'msr-ch8-accoste': true, 'msr-ch8-matthias-vu': true }); lire(); voir('docteur-schnee'); suivre('revenus', 'retour'); expect(su('schnee-flacon')).toBe(true);
  });

  it('la caisse arrive : on la laisse, on la dénonce, ou Morr la reprend', () => {
    const caisse = () => { a(QUAIS, ['boorman-arrive', 'caisse-a-bord']); expect(dialogue()).toBe('msrc-quai-la-caisse'); };
    caisse(); repondre('laisser'); expect([su('caisse-a-bord'), entite('hans-au-quai')]).toEqual([false, undefined]);
    caisse(); repondre('denoncer'); expect(dialogue()).toBe('msrc-quai-la-garde');
    caisse(); repondre('morr', 1); expect(dialogue()).toBe('msrc-quai-l-enterrement');
    caisse(); repondre('morr', RATE); expect(dialogue()).toBe('msrc-quai-ils-courent');
  });

  it('le guichet du paquebot : quatre billets, et trois moines que l’on prend à bord', () => {
    const guichet = (ids: string[] = []) => { a(QUAIS, ['boorman-arrive', ...ids], { 'msr-ch2-clos': true }); voir('hotesse-des-lignes-hindelin'); };
    guichet(); suivre('jumeaux', 'tarifs', 'luxe'); expect([ou(), su('wilhelm-luxe')]).toEqual(['msrc-empereur-wilhelm', true]);
    guichet(); suivre('tarifs', 'artiste'); repondre('musique', RATE); expect(dialogue()).toBe('msrc-paquebot-pas-artistes');
    guichet(['wilhelm-pris']); expect(offertes()).not.toContain('tarifs'); suivre('ordre', 'fin');
    a(QUAIS, ['boorman-arrive'], { 'msr-ch7-clos': true }); toucher('decor-2', 'partir'); expect(dialogue()).toBe('msrc-tombes-trois-moines'); suivre('oui', 'tous', 'pont'); expect([su('moines-a-bord'), get().worldMapOpen]).toEqual([true, true]);
  });
});

describe('Avaloi, de Grissenwald à Kemperbad (MSRC, chapitre 36)', () => {
  it('il monte, et débarque en parlant de soupe', () => {
    a(GRISSENWALD, [], { 'msr-ch3-clos': true }); lire(); voir('avaloi'); suivre('ou', 'retour', 'oui'); expect([dialogue(), su('avaloi-a-bord')]).toEqual(['msrc-gris-avaloi-monte', true]); repondre('fin');
    a(QUAIS, ['boorman-arrive', 'avaloi-a-bord']); expect([dialogue(), su('avaloi-a-kemperbad')]).toEqual(['msrc-quai-avaloi', true]); repondre('fin'); expect(entite('avaloi-au-quai')).toBeUndefined();
  });
});

describe('la semaine du comte (MSRC, chapitres 14 et 47 à 60)', () => {
  const ville = (...ids: string[]) => { a(VILLE, ['boorman-arrive', ...ids], { 'msr-ch5-clos': true }); if (dialogue()) lire(); expect(cachee('clerc-de-la-charte')).toBe(false); apprend('savoir', 'loi'); apprend('evaluation'); apprend('emprise-sur-les-animaux'); };

  it('les registres, une offre, et la clause retrouvée', () => {
    ville(); voir('clerc-de-la-charte'); suivre('qui', 'embauche'); repondre('papiers', 1); suivre('nuit', 'refuser'); repondre('guetter', 1); expect([dialogue(), su('boorman-reussite'), su('boorman-regle')]).toEqual(['msrc-ville-la-clause', true, true]);
    ville(); voir('clerc-de-la-charte'); repondre('embauche'); repondre('compter', 1); repondre('nuit'); repondre('prendre'); expect([dialogue(), su('boorman-vendu')]).toEqual(['msrc-ville-le-courant-d-air', true]); repondre('fin'); aller(25, 21); expect(cachee('clerc-de-la-charte')).toBe(true);
    ville(); voir('clerc-de-la-charte'); repondre('embauche'); repondre('papiers', RATE); expect(dialogue()).toBe('msrc-ville-pas-les-papiers');
  });

  it('le dîner : un carton, une soupière, et les bêtes d’Eusapia', () => {
    ville(); voir('dame-eusapia'); suivre('attaque', 'qui', 'retour', 'suivre', 'accepter', 'oui', 'fin'); expect([su('eusapia-engagee'), objectifs().includes('msrc-eusapia')]).toEqual([true, true]);
    voir('clerc-de-la-charte'); suivre('diner', 'eusapia', 'aller', 'assis'); repondre('charme', 1); repondre('plaquer', 1); expect(dialogue()).toBe('msrc-ville-la-soupiere-au-mur'); repondre('betes'); repondre('renoncer', 1); expect(dialogue()).toBe('msrc-ville-rien-du-tout'); suivre('partir', 'fin'); expect([su('boorman-regle'), su('boorman-connu'), objectifs().includes('msrc-eusapia')]).toEqual([true, true, false]);
  });

  it('on passe par la cuisine d’Avaloi, et l’on ouvre la cage', () => {
    ville('avaloi-a-kemperbad', 'eusapia-engagee'); voir('clerc-de-la-charte'); suivre('diner', 'cuisine', 'servir', 'assis', 'muscade', 'laisser', 'betes', 'ouvrir'); expect(dialogue()).toBe('msrc-ville-le-paon'); repondre('partir'); repondre('fin'); expect(su('boorman-regle')).toBe(true);
  });
});

describe('ceux que l’on retrouve (MSRC, chapitres 14, 36 et 44 ; MSRC 30 et 31)', () => {
  it('Sophie attend à l’écluse du Stir', () => { a('grande-ecluse-du-stir', ['sophie-vue', 'sophie-trahie']); expect(dialogue()).toBe('msrc-ecluse-sophie'); suivre('trahie', 'fin'); expect(su('sophie-a-l-ecluse')).toBe(true); });

  it('des pigeons en feu sur la tour', () => {
    const tour = () => { a(TOUR, [], { 'msr-ch2-clos': true, 'msr-tour-arretes': true, 'msr-ch2-goule-vaincue': true, 'msr-ch5-retrouvailles': true, 'msr-ch5-couronne-rouge-reglee': true }); if (!get().dialogue) aller(23, 16); expect(dialogue()).toBe('msrc-tour-les-pigeons'); };
    tour(); const xp = px(); repondre('monter', 1); expect(dialogue()).toBe('msrc-tour-eteint'); suivre('lui', 'nains'); expect([dialogue(), gagnes(xp)]).toEqual(['msrc-tour-aux-nains', tous(20)]);
    tour(); repondre('grain', RATE); expect(dialogue()).toBe('msrc-tour-roussi'); suivre('lui', 'partir'); expect(dialogue()).toBe('msrc-tour-un-pigeon');
  });

  it('à Middenheim, un mot du comte et l’intendant des Bildhofen ouvrent deux portes', () => {
    a(TEMPLIER, ['boorman-regle', 'boorman-connu', 'boorman-reussite', 'graf-delivre'], { 'pdt-arrives': true }); if (dialogue()) lire();
    voir('boorman-au-templier'); suivre('reussite', 'retour', 'mot', 'petra', 'fin'); expect(get().flags['pdt-reco-petra']).toBe(true); voir('intendant-des-bildhofen'); suivre('marechal', 'fin'); expect([get().flags['pdt-reco-genscher'], entite('intendant-des-bildhofen')]).toEqual([true, undefined]);
  });
});
