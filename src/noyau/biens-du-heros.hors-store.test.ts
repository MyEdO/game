/**
 * MyEdO/game#5484 — les biens d'un héros : une mention qui désigne une sorte d'établissement (`MentionDuPorteur.sorte`)
 * tient, à l'ouverture du projet (`chargerLeProjet`) et au recrutement (`recruterLeHeros`), le premier établissement de
 * cette sorte que la carte réserve au bien d'un héros (`PlaceService.bienDeHeros`) sans tenant ; sans lui, la mention reste.
 *
 * Carte et sorte d'établissement de FIXTURE (`catalogueAvec`) ; la recrue porte la mention par la dotation de premier
 * niveau de sa carrière, posée au seam du catalogue (`catalogueAvecDotations`).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { brouillonComplet, engage } from './creation/engagement.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueAvecDotations } from '../data/schemas/catalogue/dotationsDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { tenantDe } from '../engine/factions';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene, type Scene } from './monde/scene';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import type { MentionDuPorteur } from '../engine/types';
import type { WorldMap } from './worldMap';

const BASE = catalogueAvec({ 'lieux-services.json': [{ id: 'maison-de-test', type: 'lieux-services', label: 'Maison de test' }] });
const ID_DE_SORTE = idDeFixtureSousCatalogue('serviceDeLieu', 'maison-de-test', undefined, BASE);
/** La sorte de fixture, en référence neuve à chaque porteur. */
const sorte = () => ({ id: ID_DE_SORTE });
const mention = (): MentionDuPorteur => ({ nature: 'immeuble', label: 'Maison de test', sorte: sorte(), nombre: 1 });
const CARRIERE = brouillonComplet().careerId;
const NIVEAU_1 = collectionDuCatalogue('careerLevels', BASE).find((l) => l.career?.id === CARRIERE && l.level === 1)!;
const CATALOGUE = catalogueAvecDotations(BASE, CARRIERE, { niveau: [...NIVEAU_1.trappings, { label: 'Maison de test', nature: 'immeuble', sorte: sorte() }] });

const BOURG = lieuDeTest('bourg');
const LIBRE = etablissementDeTest('maison-libre');
const PREMIERE = etablissementDeTest('premiere-reservee');
const SECONDE = etablissementDeTest('seconde-reservee');

/** Le bourg : une maison de la sorte non réservée, puis `reservees` maisons réservées au bien d'un héros. */
const carte = (reservees: number): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' },
    services: [
      { id: LIBRE, kind: sorte(), label: 'Maison libre' },
      ...[PREMIERE, SECONDE].slice(0, reservees).map((id) => ({ id, kind: sorte(), label: id, bienDeHeros: true as const })),
    ],
  }],
});

function scene(): Scene {
  const s = emptyScene('scene-bourg', 6, 6);
  s.label = 'Bourg';
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

let banc: Banc;
const g = () => banc.getState();
/** Le tenant de l'établissement `etablissement` du bourg, tel que le lit tout lecteur (`tenantDe`). */
const tenant = (etablissement: typeof PREMIERE) => tenantDe(g(), { lieu: BOURG, etablissement });
const heros = (id: string) => combattantDeTest({ id, label: id, kind: 'heros', mentions: [mention()] });

/** Le projet ouvert sur la carte à `reservees` maisons réservées, le groupe `party` fixé avant. */
function ouvrir(reservees: number, party = [heros('h1')]): void {
  g().fixerLeGroupe(party);
  g().chargerLeProjet({ scenes: [scene()], entryId: 'scene-bourg', worldMap: carte(reservees), projet: null });
}

beforeEach(() => {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
});

describe('#5484 — à l’ouverture du projet, la mention d’un héros tient une maison réservée', () => {
  it('le héros tient la première maison réservée ; ni la maison non réservée ni la seconde ne lui vont', () => {
    ouvrir(2);
    expect([tenant(LIBRE), tenant(PREMIERE), tenant(SECONDE)]).toEqual([null, { heros: { id: 'h1' } }, null]);
  });

  it('une mention qui compte deux biens tient deux maisons réservées', () => {
    ouvrir(2, [combattantDeTest({ id: 'h1', label: 'h1', kind: 'heros', mentions: [{ ...mention(), nombre: 2 }] })]);
    expect([tenant(LIBRE), tenant(PREMIERE), tenant(SECONDE)]).toEqual([null, { heros: { id: 'h1' } }, { heros: { id: 'h1' } }]);
  });

  it('deux héros de la même sorte tiennent deux maisons, dans l’ordre des lieux', () => {
    ouvrir(2, [heros('h1'), heros('h2')]);
    expect([tenant(PREMIERE), tenant(SECONDE)]).toEqual([{ heros: { id: 'h1' } }, { heros: { id: 'h2' } }]);
  });

  it('sans maison réservée libre, la mention reste une mention', () => {
    ouvrir(1, [heros('h1'), heros('h2')]);
    expect(tenant(PREMIERE)).toEqual({ heros: { id: 'h1' } });
    expect(Object.values(g().tenants)).toEqual([{ heros: { id: 'h1' } }]);
    expect(g().party.find((h) => h.id === 'h2')?.mentions).toEqual([mention()]);
  });

  it('la sauvegarde rechargée garde la maison tenue', () => {
    ouvrir(1);
    const lue = lireSave(JSON.stringify(snapshotSave(g(), '2026-12-06T00:00:00Z')), null, CATALOGUE);
    if (typeof lue === 'string') throw new Error(lue);
    expect(tenantDe(chargerLaSave(lue, CATALOGUE).etat, { lieu: BOURG, etablissement: PREMIERE })).toEqual({ heros: { id: 'h1' } });
  });
});

describe('#5484 — en partie, la recrue tient sa maison réservée', () => {
  beforeEach(() => ouvrir(2, []));

  it('la mention de sa dotation de carrière tient la première maison réservée', () => {
    g().recruterLeHeros(engage('r1'));
    expect(g().party.find((h) => h.id === 'r1')?.mentions).toContainEqual(mention());
    expect([tenant(PREMIERE), tenant(SECONDE)]).toEqual([{ heros: { id: 'r1' } }, null]);
  });

  it('remplacé par lui-même, le héros garde sa maison sans en prendre une seconde', () => {
    g().recruterLeHeros(engage('r1'));
    g().remplacerLeHeros('r1', engage('r1'));
    expect([tenant(PREMIERE), tenant(SECONDE)]).toEqual([{ heros: { id: 'r1' } }, null]);
  });

  it('son remplaçant tient la maison réservée encore libre', () => {
    g().recruterLeHeros(engage('r1'));
    g().remplacerLeHeros('r1', engage('r2'));
    expect(tenant(SECONDE)).toEqual({ heros: { id: 'r2' } });
  });
});
