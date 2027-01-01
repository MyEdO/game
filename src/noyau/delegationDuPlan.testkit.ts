/**
 * Le banc du plan conseillé au lieu (MyEdO/game#5214 D2, #5601) : une carte au Bourg, qui porte une échoppe, et au Hameau,
 * qui n'en porte pas ; l'échoppe vend l'article du plan de la suite, un vêtement qui se porte, que le plan attend au
 * niveau 1. Le groupe `a1` et la compagnie `b1`, formée au Bourg, chacun soldat au plan de la suite. Carte, scènes,
 * échoppe, article et plan DÉCLARÉS.
 */
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import { placeServiceMerchantId, type WorldMap } from './worldMap';
import { avecLaPosition, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import type { Combatant } from '../engine/types';
import type { IdDeCompagnie } from './designations';
import { emptyScene } from './monde/sceneNeuve';

const ARCHETYPE = 'marchand-de-test';
const SORTE = 'echoppe-de-test';
const SORTE_SANS_BOUTIQUE = 'echoppe-sans-boutique-de-test';
/** L'offre d'achat de l'échoppe du banc : un id hors du catalogue d'offres, que seul son Flow désigne (`echoppesAchetables`). */
export const OFFRE_D_ACHAT = 'commercer';
export const LIBELLE_DE_L_OFFRE = 'Commercer';
export const ARTICLE = 'article-de-test';
const PLAN = 'plan-de-test';
const source = { book: 'livre-de-base', page: 291 };
/** Les entrées que le banc déclare au catalogue ; une suite qui en déclare d'autres les étend. */
export const DECLARES = {
  'trappings.json': [{
    type: 'trappings', id: ARTICLE, label: 'Article de test', accord: 'masculin', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' }, qualities: [],
    availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'merchants.json': [{ id: ARCHETYPE, type: 'merchants', label: 'Marchand de test', categorie: { categories: ['trapping'] }, resaleRate: 0.5, curated: [ARTICLE] }],
  'lieux-services.json': [
    {
      id: SORTE, type: 'lieux-services', label: 'Échoppe de test', merchantArchetype: { id: ARCHETYPE },
      offres: [{ id: OFFRE_D_ACHAT, label: LIBELLE_DE_L_OFFRE, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'boutique' } }, temps: { minutes: 0 } }],
    },
    {
      id: SORTE_SANS_BOUTIQUE, type: 'lieux-services', label: 'Échoppe sans boutique de test', merchantArchetype: { id: ARCHETYPE },
      offres: [{ id: 'entrer', flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'port' } }, temps: { minutes: 0 } }],
    },
  ],
  'plans-de-carriere.json': [{
    id: PLAN, type: 'plans-de-carriere', label: 'Plan de test', carriere: { id: 'soldat' },
    talents: {}, skills: {}, characteristics: { 1: ['endurance'] }, equipement: { 1: [{ id: ARTICLE }] },
  }],
};
export const CATALOGUE = catalogueAvec(DECLARES as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
/** L'article du plan, désigné sous le catalogue de la suite. */
export const REF_DE_L_ARTICLE = { id: idDeFixtureSousCatalogue('trapping', ARTICLE, undefined, CATALOGUE) };
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
export const ECHOPPE = etablissementDeTest('echoppe');
export const ETAL = placeServiceMerchantId({ lieu: X, etablissement: ECHOPPE });

/** La carte du banc, l'échoppe du Bourg de la sorte dont une offre ouvre la boutique, ou de celle dont aucune ne l'ouvre si
 *  `sansBoutique`. */
const carte = (sansBoutique: boolean): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [
    {
      id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3,
      services: [{ id: ECHOPPE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', sansBoutique ? SORTE_SANS_BOUTIQUE : SORTE, undefined, CATALOGUE) }, label: 'L’échoppe' }],
    },
    { id: Y, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-hameau' } },
  ],
});

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

/** Le banc du plan et ses lectures : le héros `id`, sa bourse en sous de cuivre, ses unités de l'article, le stock de
 *  l'article à l'étal, et l'étal tiré par la compagnie `compagnie` (par défaut le groupe), son stock pris en mesure. */
export interface BancDuPlan {
  banc: Banc;
  heros: (id: string) => Combatant;
  bourse: (id: string) => number;
  unites: (id: string) => number;
  enStock: () => number;
  stockTire: (compagnie?: IdDeCompagnie) => number;
}

/** Le groupe `a1` et la compagnie formée au Bourg avec `b1`, chacun soldat au plan de la suite, `xp` PX et 100 CO ; le
 *  groupe passe au Hameau si `groupeAilleurs` ; l'échoppe est d'une sorte sans offre de boutique si `sansBoutique` ; sous `catalogue`. */
export function ouvrirLeBancDuPlan(xp: number, groupeAilleurs: boolean, sansBoutique = false, catalogue = CATALOGUE): BancDuPlan {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue });
  const g = banc.getState;
  g().chargerLeProjet({ scenes: [scene('scene-bourg'), scene('scene-hameau')], entryId: 'scene-bourg', worldMap: carte(sansBoutique), projet: null });
  g().recruterLeHeros(engage('a1'));
  g().creerLaCompagnie('Bande du bourg');
  g().recruterLeHeros(engage('b1'), g().compagnies[g().compagnies.length - 1].id);
  banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => withBourseMoney(
    { ...h, career: 'soldat', careerLevel: 1, planDeCarriere: PLAN, xp }, { gold: 100, silver: 0, brass: 0 }, idsDeTest)));
  if (groupeAilleurs) banc.setState((s) => avecLaPosition(s, { lieu: Y }));
  const heros = (id: string) => garanti(placeDuHeros(g(), id), id, 'héros placé').heros;
  const enStock = () => g().merchantStocks[ETAL]?.stock.find((l) => l.id === ARTICLE)?.qty ?? 0;
  return {
    banc,
    heros,
    bourse: (id) => toBrass(bourseOf(heros(id))),
    unites: (id) => (heros(id).items ?? []).filter((it) => it.trappingId === ARTICLE).length,
    enStock,
    stockTire: (compagnie) => {
      g().ouvrirLaBoutique(ECHOPPE, compagnie);
      g().fenetreFermer('marchand');
      return enStock();
    },
  };
}
