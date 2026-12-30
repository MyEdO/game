// @vitest-environment jsdom
/** La halle et le port du jeu, dessinés par le gabarit `commerce` sur les zones de l'hôte. MyEdO/game#7160, #4411 */
import { afterEach, expect, it } from 'vitest';
import { withBourseMoney } from '../../src/engine/bourse';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { lieuDeTest } from '../../src/engine/lieuDeTest.testkit';
import { fromBrass } from '../../src/engine/money';
import { effacerLesSurcharges, setRule } from '../../src/engine/policy';
import { preparerAQuai, zonesDuCommerce, type TenueAuCommerce } from '../../src/hote/commerce';
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import type { Appel } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { projeter } from '../../src/hote/projection';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { lesDesA } from '../../src/noyau/battleRng.testkit';
import {
  acheterAuMarche,
  aLaHalleDeTest,
  auPortDeTest,
  CONVOI_DE_TEST,
  etapeCourante,
  marchander,
  poserLeDeDuMarchandeur,
} from '../../src/noyau/cargaison.testkit';
import { avecLaPosition } from '../../src/noyau/compagnies';
import { tousLesHerosDeScenario } from '../../src/scenes/test-scenarios/_heros';
import { commerce } from './commerce';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { emptyScene } from '../../src/noyau/monde/sceneNeuve';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

function ouvrir(lieu: 'halle' | 'port', nombre = 1) {
  setRule('test-bandes-auto', 'off');
  const banc = ouvrirLeBanc();
  const heros = tousLesHerosDeScenario(idsDeTest).slice(0, nombre), [h] = heros;
  h.skills = [...h.skills.filter((s) => s.id !== 'marchandage'), { id: 'marchandage', advances: 45 } as (typeof h.skills)[number]];
  (lieu === 'port' ? auPortDeTest : aLaHalleDeTest)(banc.getState, banc.setState, heros);
  banc.setState({ scene: emptyScene('scene-P', 2, 2) });
  if (lieu === 'port') {
    const { vessel } = banc.getState();
    banc.setState({ ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('P') }), vessel: { ...vessel!, escale: lieuDeTest('P'), provisions: [] } });
  }
  const zones = (tenue: TenueAuCommerce = {}) => {
    const etat = banc.getState(), p = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(etat);
    const z = zonesDeLEcran(etat, p, fenetre, null, null, []);
    const lues = zonesDuCommerce(etat, p, fenetre, z, tenue);
    return lues && { ...z, ...lues };
  };
  const page = (tenue: TenueAuCommerce = {}) => {
    const racine = document.createElement('main');
    racine.innerHTML = commerce(zones(tenue) ?? {}, dessins, tenue);
    return racine;
  };
  return { ...banc, h, heros, zones, page };
}
const dits = (racine: ParentNode, selecteur: string) => [...racine.querySelectorAll(selecteur)].map((e) => e.textContent?.replace(/\s+/g, ' ').trim());
const verbes = (racine: ParentNode) => [...racine.querySelectorAll('[data-jeu]:not(.fermee):not([disabled])')].map((e) => (jeuDuClic(e) as Appel).type);

afterEach(() => effacerLesSurcharges());

it('la halle ouvre la page de la chose choisie : le lot du convoi, ses voies au prix du devis', () => {
  const { page } = ouvrir('halle');
  const racine = page();
  expect(dits(racine, '#titre [data-texte="titre"]')).toEqual(['La halle']);
  expect(racine.querySelector('#rail'), 'une halle n’a qu’un service').toBeNull();
  const lots = [...racine.querySelectorAll<HTMLElement>('[data-commerce-choisi^="lot/"]')];
  expect(lots.length).toBeGreaterThan(0);
  const choisi = lots[0].dataset.commerceChoisi!;
  const ouverte = page({ choisi });
  expect(ouverte.querySelector(`[data-commerce-choisi="${choisi}"]`)?.getAttribute('aria-pressed')).toBe('true');
  expect(dits(ouverte, '#page .voies .nom-propre')).toEqual(['Vendre', 'Brader', 'Déplacer']);
  expect(verbes(ouverte.querySelector('#page')!)).toEqual(['fenetreChoisir']);
  expect(verbes(page({ choisi, voie: 'brader' }).querySelector('#page')!)).toEqual(['fenetreChoisir']);
});

it('l’achat composé tient à la page : l’Enc réglé, son compte, la part de chaque bourse ; au Marchandage, seule son offre reste', () => {
  const { getState, page, zones, h } = ouvrir('halle');
  getState().fenetreChoisir('marcheDeTerre', 'offre', zones()!['commerce.services']![0].elements[0].id.slice('offre/'.length));
  const composee = page();
  expect(composee.querySelector<HTMLInputElement>('#page input[type=range]')?.disabled).toBe(false);
  expect(composee.querySelector(`#page [data-qui="${h.id}"]`)).not.toBeNull();
  expect(dits(composee, '#page [data-place="page/geste"]')).toEqual(['Conclure l’achat']);

  lesDesA(10, 100, () => acheterAuMarche(getState, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10));
  marchander(getState);
  const avant = page();
  expect(avant.querySelectorAll('#scene-du-commerce .hote')).toHaveLength(1);
  expect(avant.querySelector('#page [data-jeu]'), 'la page se lit, elle ne se règle plus').toBeNull();
  expect(dits(avant, '#jet .camp .nom-propre')).toEqual([h.label, 'Le marchand']);
  expect(dits(avant, '#jet .carte .n').slice(0, 3)).toEqual(['Gagné', 'Succès Stupéfiant', 'Perdu']);
  poserLeDeDuMarchandeur(getState, 1);
  const apres = page();
  expect(apres.querySelectorAll('#jet .consequence'), 'le prix conclu, seul').toHaveLength(1);
  expect(apres.querySelector('#jet .consequence s')).not.toBeNull();
  expect(verbes(apres.querySelector('#jet')!)).toContain('jetValider');
});

it('l’achat hors des bourses garde sa conclusion, fermée, et dit ce qui la refuse', () => {
  const { getState, setState, page, zones } = ouvrir('halle');
  setState((s) => ({ party: s.party.map((x) => withBourseMoney(x, fromBrass(0), idsDeTest)) }));
  getState().fenetreChoisir('marcheDeTerre', 'offre', zones()!['commerce.services']![0].elements[0].id.slice('offre/'.length));
  const racine = page();
  expect(dits(racine, '#page [data-place="page/geste"] [aria-disabled="true"]')).toEqual(['Conclure l’achat']);
  expect(dits(racine, '#page .note.refus')[0]).toMatch(/\S/);
});

it('au Marchandage, chaque héros du groupe s’offre à le mener ; le dé posé, celui qui l’a jeté reste seul', () => {
  const { getState, page, heros } = ouvrir('halle', 2);
  lesDesA(10, 100, () => acheterAuMarche(getState, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10));
  marchander(getState);
  const testeurs = () => [...page().querySelectorAll('#jet [data-place^="fenetre/testeur"] [data-qui]')].map((e) => (e as HTMLElement).dataset.qui);
  expect(testeurs()).toEqual(heros.map((x) => x.id));
  poserLeDeDuMarchandeur(getState, 1);
  expect(testeurs()).toEqual([]);
});

it('à la halle, la contrebande se cherche par un geste du milieu, un Test de Ragot du groupe ; le port n’en offre pas', () => {
  const { getState, page } = ouvrir('halle');
  const duMilieu = () => [...page().querySelectorAll('#scene-du-commerce [data-jeu]')].filter((e) => (jeuDuClic(e) as Appel | null)?.type === 'chercherLaContrebande');
  expect(duMilieu()).toHaveLength(1);
  expect(duMilieu()[0].getAttribute('aria-disabled')).toBeNull();
  getState().chercherLaContrebande();
  expect(etapeCourante(getState)).toMatchObject({ kind: 'contrebande-recherche' });
  expect(ouvrir('port').page().querySelector('[data-jeu*="chercherLaContrebande"]')).toBeNull();
});

it('l’offre du milieu porte la marque de la contrebande, dépliée ou repliée sous un lot en page', () => {
  const { getState, setState, page } = ouvrir('halle');
  const marques = (tenue?: TenueAuCommerce) => dits(page(tenue), '#scene-du-commerce .offre .etiquette');
  expect(marques()).toEqual([]);
  const { landMarket } = getState(), [licite] = landMarket!.offers;
  setState({ landMarket: { ...landMarket!, offers: [licite, { ...licite, id: `taxee-courante:${licite.cargoId}`, statut: 'taxee-courante', nature: 'taxee-courante' }] } });
  expect(marques()).toEqual(['Contrebande']);
  expect(marques({ choisi: 'lot/lot-2' })).toEqual(['Contrebande']);
});

it('le port ouvre ses quatre services ; ce qui se prépare à quai se chiffre avant de se jouer', () => {
  const { page, zones } = ouvrir('port');
  const racine = page();
  expect(dits(racine, '#rail .plaque')).toHaveLength(4);
  for (const { id } of zones()!['commerce.services']!) expect(page({ service: id }).querySelector('#page .titre'), id).not.toBeNull();
  const avitailler = (tenue: TenueAuCommerce) => page({ service: 'avitaillement', ...tenue });
  const total = (tenue: TenueAuCommerce) => dits(avitailler(tenue), '#page .compte .somme');
  const plus = [...avitailler({}).querySelectorAll<HTMLElement>('#page .moins-plus button:last-child')].map((e) => jeuDuClic(e)!);
  const tenue = plus.reduce<TenueAuCommerce>((acquis, jeu) => preparerAQuai(acquis, jeu) ?? acquis, {});
  expect(Object.values(tenue.vivres ?? {}).some((n) => (n ?? 0) > 0)).toBe(true);
  expect(total(tenue)).not.toEqual(total({}));
  expect(preparerAQuai({}, { type: 'avitaillerLeNavire', args: [] }), 'un verbe du jeu se joue dans la partie').toBeNull();
});
