/**
 * LE SUJET D'UNE CARTE (MyEdO/game#6581) : la carte de la région d'un héros prend la région où il entre en jeu ; l'étal vend
 * une carte par région de son lieu ; l'Effet `giveTrapping` désigne celle qu'on trouve. EDOC 053 l.37 ; ADE I 40 l.98
 */
import { emptyScene } from './monde/sceneNeuve';
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { REGION_DU_PORTEUR } from '../data/schemas/grammaire/sourcesDeSpecs';
import { projetSchema } from '../data/schemas/defs-scenes/projet';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemLabel } from '../engine/items/don';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { garanti } from '../lib/garanti';
import { applyEffects } from './effets/effets';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { WorldMap } from './worldMap';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';

const CATALOGUE = catalogueAvec({ 'trappings.json': [{
  id: 'carte-de-test', type: 'trappings', label: 'Carte de test', accord: 'feminin', categorie: 'trapping', subType: null, enc: 0, availability: 'commune',
  source: { book: 'livre-de-base', page: 1 }, reach: null, localisation: null, pa: null, damage: null, qualities: [], price: { gold: 1, silver: 0, brass: 0 }, specsSource: 'lieuxDeLaCarte',
}] });
const CARTE = idDeFixtureSousCatalogue('trapping', 'carte-de-test', undefined, CATALOGUE);

const [EMPIRE, COMTE, VILLE] = ['empire', 'comte', 'ville'].map(regionDeTest);
const PLACE = lieuDeTest('place');
const carte = (region?: typeof VILLE): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  regions: [
    { id: EMPIRE, label: 'L’Empire' }, { id: COMTE, label: 'Le Comté', parent: { id: EMPIRE } },
    { id: VILLE, label: 'La Ville', parent: { id: COMTE }, plan: { pos: { x: 0, y: 0 } } },
  ],
  places: [{ id: PLACE, label: 'Place', pos: { x: 0, y: 0 }, scene: { id: 'place' }, ...(region && { region: { id: region } }) }],
});

function scene(): Scene {
  const s = emptyScene('place', 5, 5);
  s.entities.push(
    { id: 'depart', kind: 'heroStart', pos: { x: 1, y: 1 } },
    { id: 'colporteur', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', rayon: [CARTE] } },
  );
  return s;
}

let banc: Banc;
const g = () => banc.getState();
const cartes = () => (g().party[0].items ?? []).filter((i) => i.trappingId === CARTE);

function ouvrir(worldMap: WorldMap): void {
  const deLaRegion = garanti(itemFromTrappingRef({ id: CARTE, spec: REGION_DU_PORTEUR }, idsDeTest, undefined, undefined, CATALOGUE), CARTE, 'carte');
  g().fixerLeGroupe([combattantDeTest({ id: 'h', camp: 'groupe', items: [deLaRegion] })]);
  g().chargerLeProjet({ scenes: [scene()], entryId: 'place', worldMap, projet: null });
}

beforeEach(() => {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
});

describe('le sujet d’une carte', () => {
  it('la carte de la région prend celle où le héros entre en jeu, hors de sa ville', () => {
    ouvrir(carte(VILLE));
    expect(cartes().map((i) => i.spec)).toEqual([COMTE]);
    expect(itemLabel(cartes()[0], CATALOGUE)).toContain('Le Comté');
  });

  it('hors de toute région, elle reste celle de la région, à nommer', () => {
    ouvrir(carte());
    expect(cartes().map((i) => i.spec)).toEqual([REGION_DU_PORTEUR]);
    expect(itemLabel(cartes()[0], CATALOGUE)).toContain('de la région');
  });

  it('l’étal vend une carte de chaque région de son lieu', () => {
    ouvrir(carte(VILLE));
    g().jouerAction('colporteur', 'commercer');
    expect(garanti(g().merchant, 'colporteur', 'étal').stock.map((l) => l.id)).toEqual([VILLE, COMTE, EMPIRE].map((r) => `${CARTE}|${r}`));
  });

  it('une carte trouvée décrit la région que l’Effet désigne', () => {
    ouvrir(carte());
    const don: Effect = { type: 'giveTrapping', objet: { id: CARTE }, sujet: { region: { id: EMPIRE } }, heroId: 'h' };
    applyEffects(banc.getState, banc.setState, [don]);
    expect(cartes().map((i) => i.spec)).toEqual([REGION_DU_PORTEUR, EMPIRE]);
  });
});

describe('le sujet écrit d’une carte se juge à la carte du projet', () => {
  const objetDeSource = (decritUnLieu: boolean) => garanti(collectionDuCatalogue('trappings', catalogueDuProcessus()).find((x) => decritUnLieu === (x.specsSource === 'lieuxDeLaCarte')), 'specsSource', 'objet du catalogue').id;
  const juger = (objet: string, sujet: unknown): string[] => {
    const p = structuredClone(paquetDeTest);
    p.scenes[0].triggers = [{ id: 'carte', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: objet }, sujet } } }] as never[];
    const r = parserSousCatalogue(projetSchema, p, catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  const route = paquetDeTest.worldMap.routes[0].id;

  it('une route de la carte passe, une région inconnue et un objet sans lieu sont refusés', () => {
    expect(juger(objetDeSource(true), { route: { id: route } })).toEqual([]);
    expect(juger(objetDeSource(true), { region: { id: 'nulle-part' } }).join()).toContain('« nulle-part » est absent du catalogue des régions de la carte');
    expect(juger(objetDeSource(false), { route: { id: route } })).toEqual(['Seul un objet qui décrit un lieu de la carte du monde a un sujet.']);
  });
});
