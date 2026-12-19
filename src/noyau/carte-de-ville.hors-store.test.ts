/**
 * LA CARTE D'UNE VILLE (MyEdO/game#4277) : une ville est une région qui porte son plan (`Region.plan`). Sur la carte du
 * monde, elle se montre par un seul symbole à son `plan.pos`, d'où partent ses routes ; à son propre cadre, ses lieux,
 * ses rues et son décor, et la route qui en sort jusqu'au bord du plan ; l'écran d'un de ses lieux montre son plan.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { mondeEnVue } from './carteEnVue';
import { lieuEnVue } from './lieuEnVue';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { carteEcrite } from './worldMap';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';

/** Une carte à deux villes à plan dans le Reikland, et un bourg hors de toute ville : Altdorf, son palais et ses docks
 *  reliés par une rue, une colline à son décor ; Ubersreik et sa place du marché ; une route du bourg aux docks, une du
 *  marché au bourg. */
const CARTE = carteEcrite({
  id: 'carte', label: 'Carte',
  regions: [
    { id: 'reikland', label: 'Reikland' },
    { id: 'altdorf', label: 'Altdorf', parent: { id: 'reikland' }, plan: { pos: { x: 30, y: 40 }, decor: { poses: [{ id: 'colline', motif: 'relief/colline', pos: { x: 60, y: 30 } }], zones: [], traces: [] } } },
    { id: 'ubersreik', label: 'Ubersreik', parent: { id: 'reikland' }, plan: { pos: { x: 70, y: 60 } } },
  ],
  places: [
    { id: 'bourg', label: 'Le Bourg', pos: { x: 10, y: 10 }, scene: { id: 'bourg' }, region: { id: 'reikland' } },
    { id: 'palais', label: 'Le Palais', pos: { x: 20, y: 20 }, scene: { id: 'palais' }, region: { id: 'altdorf' } },
    { id: 'docks', label: 'Les Docks', pos: { x: 80, y: 80 }, scene: { id: 'docks' }, region: { id: 'altdorf' } },
    { id: 'marche', label: 'Le Marché', pos: { x: 50, y: 50 }, scene: { id: 'marche' }, region: { id: 'ubersreik' } },
  ],
  routes: [
    { id: 'rue', a: { id: 'palais' }, b: { id: 'docks' }, km: 1, modes: ['pied'] },
    { id: 'bourg-docks', a: { id: 'bourg' }, b: { id: 'docks' }, km: 20, modes: ['pied'] },
    { id: 'marche-bourg', a: { id: 'marche' }, b: { id: 'bourg' }, km: 30, modes: ['pied'] },
  ],
});

let banc: Banc;
const g = () => banc.getState();

beforeEach(() => {
  resetSceneRegistry();
  banc = ouvrirLeBanc();
  const scenes = CARTE.places.map((p) => {
    const scene = emptyScene(p.scene.id, 6, 6);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    return scene;
  });
  g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  g().chargerLeProjet({ scenes, entryId: 'palais', worldMap: CARTE, projet: null });
});

/** Chaque lieu du plan : son id, sa position, s'il est le symbole d'une ville ; et chaque route, de l'un à l'autre. */
const lu = (plan: NonNullable<ReturnType<typeof mondeEnVue>>) => ({
  lieux: plan.lieux.map((l) => ({ id: l.id, x: l.x, y: l.y, ville: !!l.ville })),
  routes: plan.routes.map((r) => [r.route, r.de, r.vers]),
});

describe('la carte du monde : chaque ville en un seul symbole, d’où partent ses routes', () => {
  it('le bourg hors des villes, puis le symbole de chaque ville à son `plan.pos` ; la rue d’Altdorf ne s’y montre pas', () => {
    expect(lu(mondeEnVue(g(), null)!)).toEqual({
      lieux: [
        { id: 'bourg', x: 0.1, y: 0.1, ville: false },
        { id: 'altdorf', x: 0.3, y: 0.4, ville: true },
        { id: 'ubersreik', x: 0.7, y: 0.6, ville: true },
      ],
      routes: [['bourg-docks', 'bourg', 'altdorf'], ['marche-bourg', 'ubersreik', 'bourg']],
    });
  });

  it('montrée sur la carte du monde, elle ne montre aucune ville', () => {
    expect(mondeEnVue(g(), null)!.ville).toBeNull();
  });
});

describe('le plan d’une ville : ses lieux, ses rues, son décor', () => {
  it('le palais et les docks, la rue entre eux, et la route du bourg tracée jusqu’au bord, vers le bourg', () => {
    const plan = mondeEnVue(g(), regionDeTest('altdorf'))!;
    expect(lu(plan)).toEqual({
      lieux: [
        { id: 'palais', x: 0.2, y: 0.2, ville: false },
        { id: 'docks', x: 0.8, y: 0.8, ville: false },
        { id: 'bourg', x: (50 - (20 * 50) / 30) / 100, y: 0, ville: false },
      ],
      routes: [['rue', 'palais', 'docks'], ['bourg-docks', 'bourg', 'docks']],
    });
    expect(plan.ville).toEqual({ id: 'altdorf', nom: 'Altdorf', sortie: null });
  });

  it('son décor est celui de son plan', () => {
    expect([mondeEnVue(g(), regionDeTest('altdorf'))!.decor.poses.map((p) => [p.x, p.y]), mondeEnVue(g(), null)!.decor.poses]).toEqual([[[0.6, 0.3]], []]);
  });

  it('la carte de la partie s’ouvre au plan de la ville où se tient le groupe', () => {
    expect(mondeEnVue(g())!.ville?.id).toBe('altdorf');
  });
});

describe('l’écran d’un lieu de la ville montre le plan de sa ville', () => {
  it('au palais, le plan d’Altdorf, le palais où se tient le groupe', () => {
    g().ouvrirLeLieu();
    const plan = lieuEnVue(g())!.plan;
    expect([plan.ville?.id, plan.lieux.filter((l) => l.ici).map((l) => l.id)]).toEqual(['altdorf', ['palais']]);
  });
});
