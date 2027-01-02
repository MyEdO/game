/**
 * Gating narratif de la carte du monde (#684 L1) — DEUX axes jamais fusionnés : le NŒUD existe-t-il
 * (`MapPlace.when`, anti-spoiler) et l'ARÊTE est-elle praticable (`MapRoute.when`, anti-backtracking,
 * le lieu déjà visité restant VISIBLE). Lecture PURE : `visiblePlaces` / `routesFrom` évaluent le
 * `ConditionCtx` fabriqué par l'appelant ; sans `ctx`, la carte est intégralement ouverte.
 */
import { describe, it, expect } from 'vitest';
import { parseProject } from '../noyau/documentDeProjet';
import { routesCliquables, routesFrom, routesEtat, visiblePlaces } from '../noyau/routesDuPlan';
import { type WorldMap } from '../noyau/worldMap';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { LIVRE_DE_SCENE } from '../noyau/monde/sceneCatalogue.testkit';
import { conditionCtxDe } from '../noyau/bourseFlow';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { refusDAcces, type Condition } from '../engine/flowCore';
import { type ConditionCtx } from '../engine/conditionsDuFlux';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etatInitialDuJeu } from '../noyau/etatInitial';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const ctx = (flags: Record<string, boolean> = {}): ConditionCtx => ({ flags, gameTime: 0 });

const carriere = idDeFixtureSousCatalogue('career', 'carriere-du-batelier-du-banc', undefined, catalogueDeTest({}));
const source = { book: 'livre-de-base', page: 1 } as const;
const catalogueAuStatut = (tier: 'argent' | 'bronze') => catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'classes.json': [{ id: 'citadins', type: 'classes', label: 'Classe du banc', source, trappings: [] }],
  'careers.json': [{ id: carriere, type: 'careers', label: 'Batelier du banc', class: { id: 'citadins' }, source }],
  'careerLevels.json': [{
    id: `${carriere}-1`, type: 'careerLevels', label: 'Premier niveau du batelier', carriere: { id: carriere },
    niveau: 1, statut: { tier, standing: 2 }, skills: [], talents: [], characteristics: [], trappings: [], source,
  }],
  'skills.json': [{
    id: 'charme', type: 'skills', label: 'Charme du banc', characteristic: 'sociabilite', acces: 'base', specs: [], source,
  }],
});
const CAT = catalogueAuStatut('argent');
const CAT_BRONZE = catalogueAuStatut('bronze');

const carteNonGatee: WorldMap = {
  id: 'carte-du-triangle',
  label: 'Les trois relais',
  places: [
    { id: lieuDeTest('relais-a'), label: 'Relais A', pos: { x: 20, y: 50 }, scene: { id: 's-a' } },
    { id: lieuDeTest('relais-b'), label: 'Relais B', pos: { x: 80, y: 50 }, scene: { id: 's-b' } },
    { id: lieuDeTest('relais-c'), label: 'Relais C', pos: { x: 50, y: 20 }, scene: { id: 's-b' } },
  ],
  routes: [
    { id: 'a-b', a: { id: lieuDeTest('relais-a') }, b: { id: lieuDeTest('relais-b') }, km: 10, modes: ['pied', 'diligence'] },
    { id: 'a-c', a: { id: lieuDeTest('relais-a') }, b: { id: lieuDeTest('relais-c') }, km: 12, modes: ['pied'] },
    { id: 'b-c', a: { id: lieuDeTest('relais-b') }, b: { id: lieuDeTest('relais-c') }, km: 8, modes: ['pied'] },
  ],
};

/** Carte-FIXTURE portant les DEUX axes sur le MÊME flag : le cap donné au quai révèle l'îlot ET ouvre
 *  la traversée. C'est la forme qu'une campagne à chapitres pose — construite ici (#1709), jamais
 *  empruntée à un paquet livré : ajouter un lieu à une campagne ne doit rougir aucun test. */
const CAP_SEL = 'cap-donne';
const carteBarge: WorldMap = {
  id: 'fixture-barge',
  label: 'Fixture — le cap donné au quai',
  places: [
    { id: lieuDeTest('quai'), label: 'Le Quai', pos: { x: 10, y: 10 }, scene: { id: 's-quai' } },
    { id: lieuDeTest('ilot'), label: 'L’Îlot', pos: { x: 40, y: 20 }, scene: { id: 's-ilot' }, when: { kind: 'flag', expr: CAP_SEL } },
  ],
  routes: [{
    id: 'route-quai-ilot',
    a: { id: lieuDeTest('quai') },
    b: { id: lieuDeTest('ilot') },
    km: 30,
    modes: ['mer'],
    when: { kind: 'flag', expr: CAP_SEL },
    refus: { texte: 'Aucun cap n’est donné : la barge ne sait pas encore où porter le sel.' },
  }],
};

describe('carte sans `when` — l’offre est identique avec et sans ctx', () => {
  it('conserve tous les lieux et routes', () => {
    const map = carteNonGatee;
    expect(map.places.length).toBeGreaterThan(0);
    expect(map.routes.length).toBeGreaterThan(0);
    expect(map.places.some((p) => p.when)).toBe(false);
    expect(map.routes.some((r) => r.when)).toBe(false);

    expect(visiblePlaces(map, ctx())).toEqual(map.places);
    expect(visiblePlaces(map)).toEqual(map.places);
    for (const p of map.places) {
      expect(routesFrom(map, p.id, ctx())).toEqual(routesFrom(map, p.id));
    }
    // La somme des offres par lieu couvre bien toutes les routes (la mesure porte sur du réel).
    const vues = new Set(map.places.flatMap((p) => routesFrom(map, p.id, ctx()).map((r) => r.id)));
    expect(vues.size).toBe(map.routes.length);
  });
});

describe('les DEUX axes sur un MÊME flag — le cap donné au quai révèle l’îlot ET sa traversée', () => {
  it('sans le cap : un seul lieu offert, aucune route ; avec : les deux lieux et la traversée', () => {
    expect(visiblePlaces(carteBarge, ctx()).map((p) => p.id)).toEqual(['quai']);
    expect(routesFrom(carteBarge, lieuDeTest('quai'), ctx())).toEqual([]);

    const cap = ctx({ [CAP_SEL]: true });
    expect(visiblePlaces(carteBarge, cap).map((p) => p.id)).toEqual(['quai', 'ilot']);
    expect(routesFrom(carteBarge, lieuDeTest('quai'), cap).map((r) => r.id)).toEqual(['route-quai-ilot']);
  });

  it('la traversée fermée reste CONSULTABLE, avec sa raison joueur (`routesEtat` + `refus`)', () => {
    const etat = routesEtat(carteBarge, lieuDeTest('quai'), ctx());
    expect(etat.map((e) => [e.route.id, e.ouverte])).toEqual([['route-quai-ilot', false]]);
    expect(etat[0].route.refus).toBeTruthy();
  });

  it('`routesCliquables` : une route vers un lieu non révélé n’est ni tracée ni cliquable, même offerte fermée', () => {
    expect(routesEtat(carteBarge, lieuDeTest('quai'), ctx())).toHaveLength(1);
    expect(routesCliquables(carteBarge, lieuDeTest('quai'), ctx())).toEqual([]);
    expect(routesCliquables(carteBarge, lieuDeTest('quai'), ctx({ [CAP_SEL]: true })).map((e) => [e.route.id, e.ouverte])).toEqual([['route-quai-ilot', true]]);
  });
});

const carteGatee: WorldMap = {
  id: 'ch1',
  label: 'Chapitre 1',
  places: [
    { id: lieuDeTest('auberge'), label: 'La Diligence', pos: { x: 10, y: 30 }, scene: { id: 's-auberge' } },
    { id: lieuDeTest('altdorf'), label: 'Altdorf', pos: { x: 60, y: 30 }, scene: { id: 's-altdorf' } },
    {
      id: lieuDeTest('bogenhafen'),
      label: 'Bögenhafen',
      pos: { x: 20, y: 70 },
      scene: { id: 's-bogenhafen' },
      when: { kind: 'flag', expr: 'edo-ch1-bogenhafen-revelee' },
    },
  ],
  routes: [
    { id: 'auberge-altdorf', a: { id: lieuDeTest('auberge') }, b: { id: lieuDeTest('altdorf') }, km: 100, modes: ['pied'] },
    {
      id: 'altdorf-auberge-retour',
      a: { id: lieuDeTest('altdorf') },
      b: { id: lieuDeTest('auberge') },
      from: { id: lieuDeTest('altdorf') },
      km: 100,
      modes: ['pied'],
      when: { kind: 'not', of: { kind: 'flag', expr: 'edo-ch1-clos' } },
      refus: { texte: 'La route du relais est derrière vous.' },
    },
  ],
};

describe('axe NŒUD — `MapPlace.when` retire le lieu tant que le récit ne l’a pas révélé', () => {
  it('flag absent → Bögenhafen n’existe pas ; flag posé → elle apparaît', () => {
    expect(visiblePlaces(carteGatee, ctx()).map((p) => p.id)).toEqual(['auberge', 'altdorf']);
    expect(visiblePlaces(carteGatee, ctx({ 'edo-ch1-bogenhafen-revelee': true })).map((p) => p.id)).toEqual([
      'auberge',
      'altdorf',
      'bogenhafen',
    ]);
  });

  it('sans ctx → carte intégralement ouverte (contrat de non-régression)', () => {
    expect(visiblePlaces(carteGatee)).toEqual(carteGatee.places);
    expect(routesFrom(carteGatee, lieuDeTest('altdorf')).map((r) => r.id)).toEqual([
      'auberge-altdorf',
      'altdorf-auberge-retour',
    ]);
  });
});

describe('axe ARÊTE — `MapRoute.when` ferme le trajet SANS effacer le lieu', () => {
  it('chapitre clos → la route de retour disparaît, l’auberge reste visible', () => {
    const clos = ctx({ 'edo-ch1-clos': true });
    expect(routesFrom(carteGatee, lieuDeTest('altdorf'), clos).map((r) => r.id)).toEqual(['auberge-altdorf']);
    expect(visiblePlaces(carteGatee, clos).map((p) => p.id)).toContain('auberge');
  });

  it('chapitre ouvert → la route de retour est offerte depuis Altdorf seulement (`from` conservé)', () => {
    const ouvert = ctx();
    expect(routesFrom(carteGatee, lieuDeTest('altdorf'), ouvert).map((r) => r.id)).toEqual([
      'auberge-altdorf',
      'altdorf-auberge-retour',
    ]);
    expect(routesFrom(carteGatee, lieuDeTest('auberge'), ouvert).map((r) => r.id)).toEqual(['auberge-altdorf']);
  });

  it('les deux axes sont indépendants : un lieu masqué ne ferme pas les routes de ses voisins', () => {
    const c = ctx();
    expect(visiblePlaces(carteGatee, c).map((p) => p.id)).not.toContain('bogenhafen');
    expect(routesFrom(carteGatee, lieuDeTest('auberge'), c).map((r) => r.id)).toEqual(['auberge-altdorf']);
  });
});

describe('`routesEtat` — lecteur de la VUE : TOUTES les routes du lieu, chacune avec son verdict (#684 L2)', () => {
  it('chapitre clos → la route de retour est RENDUE, marquée fermée (elle disparaît de `routesFrom`)', () => {
    const clos = ctx({ 'edo-ch1-clos': true });
    expect(routesEtat(carteGatee, lieuDeTest('altdorf'), clos).map((e) => [e.route.id, e.ouverte])).toEqual([
      ['auberge-altdorf', true],
      ['altdorf-auberge-retour', false],
    ]);
    // Le VOYAGE ne propose que l'ouverte : les deux lecteurs ne disent pas la même chose.
    expect(routesFrom(carteGatee, lieuDeTest('altdorf'), clos).map((r) => r.id)).toEqual(['auberge-altdorf']);
  });

  it('chapitre ouvert → mêmes routes que `routesFrom`, toutes ouvertes', () => {
    const ouvert = ctx();
    expect(routesEtat(carteGatee, lieuDeTest('altdorf'), ouvert).map((e) => e.route.id)).toEqual(
      routesFrom(carteGatee, lieuDeTest('altdorf'), ouvert).map((r) => r.id),
    );
    expect(routesEtat(carteGatee, lieuDeTest('altdorf'), ouvert).every((e) => e.ouverte)).toBe(true);
  });

  it('mêmes prédicats a/b/from que `routesFrom` : la jumelle `from` reste hors du sens inverse', () => {
    const clos = ctx({ 'edo-ch1-clos': true });
    expect(routesEtat(carteGatee, lieuDeTest('auberge'), clos).map((e) => e.route.id)).toEqual(['auberge-altdorf']);
  });

  it('sans ctx → tout est ouvert, et l’offre est celle de `routesFrom` (non-régression)', () => {
    expect(routesEtat(carteGatee, lieuDeTest('altdorf')).map((e) => [e.route.id, e.ouverte])).toEqual([
      ['auberge-altdorf', true],
      ['altdorf-auberge-retour', true],
    ]);
  });

  it('carte sans `when` : `routesEtat` rend exactement l’offre de `routesFrom`', () => {
    for (const p of carteNonGatee.places) {
      expect(routesEtat(carteNonGatee, p.id, ctx()).map((e) => e.route)).toEqual(routesFrom(carteNonGatee, p.id, ctx()));
      expect(routesEtat(carteNonGatee, p.id, ctx()).every((e) => e.ouverte)).toBe(true);
    }
  });
});

const projet = (map: unknown) => ({
  type: 'projet',
  id: 'fixture-gating',
  label: 'Fixture de gating',
  versionContenu: 1,
  maison: 'fixture de test',
  scenes: ['s-auberge', 's-altdorf', 's-bogenhafen'].map((id) => ({ ...emptyScene(id, 3, 3, CAT), label: id })),
  worldMap: map,
  narratif: emptyNarratif(),
});

describe('le statut du groupe est lu dans le catalogue de la partie', () => {
  const seuil: Condition = { kind: 'status', atLeast: { tier: 'argent', standing: 1 } };
  const raison = 'La route est réservée aux bateliers de rang Argent.';
  const refus = { motif: 'accesReserve', texte: raison };
  const carteAuStatut = parseProject(projet({
    ...carteGatee,
    places: carteGatee.places.map((p) => p.id === 'bogenhafen' ? { ...p, when: seuil } : p),
    routes: carteGatee.routes.map((r) => r.id === 'altdorf-auberge-retour' ? { ...r, when: seuil, refus: { texte: raison } } : r),
  }), CAT).worldMap!;
  const heros = combattantDeTest({ id: 'batelier-du-banc', label: 'Batelier du banc', camp: 'groupe', career: carriere, careerLevel: 1 });
  const partie = { ...etatInitialDuJeu(0), worldMap: carteAuStatut };
  const contextes = [CAT, CAT_BRONZE, CAT].map((catalogue) => ({
    ...conditionCtxDe({ ...partie, catalogue }),
    party: [heros],
  }));
  const verrou = carteAuStatut.routes[1];
  const depart = lieuDeTest('altdorf');

  it('révèle le lieu en Argent, le masque en Bronze et le retrouve sous le premier catalogue', () => {
    expect(contextes.map((c) => visiblePlaces(carteAuStatut, c).map((p) => p.id))).toEqual([
      ['auberge', 'altdorf', 'bogenhafen'],
      ['auberge', 'altdorf'],
      ['auberge', 'altdorf', 'bogenhafen'],
    ]);
  });

  it('offre le retour en Argent et expose son refus en Bronze même quand les deux extrémités restent visibles', () => {
    expect(contextes.map((c) => refusDAcces(verrou, c))).toEqual([null, refus, null]);
    expect(contextes.map((c) => routesEtat(carteAuStatut, depart, c))).toEqual([
      [{ route: carteAuStatut.routes[0], ouverte: true }, { route: verrou, ouverte: true }],
      [{ route: carteAuStatut.routes[0], ouverte: true }, { route: verrou, ouverte: false }],
      [{ route: carteAuStatut.routes[0], ouverte: true }, { route: verrou, ouverte: true }],
    ]);
    expect(contextes.map((c) => routesFrom(carteAuStatut, depart, c).map((r) => r.id))).toEqual([
      ['auberge-altdorf', 'altdorf-auberge-retour'],
      ['auberge-altdorf'],
      ['auberge-altdorf', 'altdorf-auberge-retour'],
    ]);
    expect(routesCliquables(carteAuStatut, depart, contextes[1])).toContainEqual({ route: verrou, ouverte: false });
  });

  it('conserve le contexte littéral et l’ouverture de la carte sans contexte', () => {
    const litteral: ConditionCtx = { ...ctx(), party: [heros] };
    expect(visiblePlaces(carteAuStatut, litteral).map((p) => p.id)).toEqual(['auberge', 'altdorf']);
    expect(refusDAcces(verrou, litteral)).toEqual(refus);
    expect(visiblePlaces(carteAuStatut)).toEqual(carteAuStatut.places);
    expect(routesFrom(carteAuStatut, depart)).toEqual(carteAuStatut.routes);
  });
});

describe('AUTHORING verrouillé par CONSTRUCTION — le schéma refuse la carte qui mentirait au joueur', () => {
  it('`when` posé sans `refus` : REFUSÉ — un trajet fermable doit dire au joueur POURQUOI', () => {
    const muette = {
      ...carteGatee,
      routes: carteGatee.routes.map((r) => {
        if (r.id !== 'altdorf-auberge-retour') return r;
        const { refus: _sans, ...reste } = r;
        return reste;
      }),
    };
    expect(() => parseProject(projet(muette), CAT)).toThrow(/refus/);
    // La MÊME carte, `refus` en place, passe : c'est bien l'invariant qui mord, pas la forme.
    expect(() => parseProject(projet(carteGatee), CAT)).not.toThrow();
  });

  it('`when` dont le kind n’est pas évaluable au contexte de la carte : REFUSÉ (il serait FAUX en silence)', () => {
    const horsPortee = {
      ...carteGatee,
      places: carteGatee.places.map((p) =>
        p.id === 'bogenhafen'
          ? { ...p, when: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 } }
          : p,
      ),
    };
    expect(() => parseProject(projet(horsPortee), CAT)).toThrow(/compare/);
  });

  it('kind hors portée IMBRIQUÉ sous `all`/`not` : refusé aussi (la récursion ne l’oublie pas)', () => {
    const imbrique = {
      ...carteGatee,
      routes: carteGatee.routes.map((r) =>
        r.id === 'altdorf-auberge-retour'
          ? { ...r, when: { kind: 'all', of: [{ kind: 'flag', expr: 'a' }, { kind: 'not', of: { kind: 'foeInLoS' } }] } }
          : r,
      ),
    };
    expect(() => parseProject(projet(imbrique), CAT)).toThrow(/foeInLoS/);
  });

  it('l’algèbre ÉVALUABLE passe entière, imbrication comprise (drapeaux, horloge, groupe, bourse)', () => {
    const riche = {
      ...carteGatee,
      places: carteGatee.places.map((p) =>
        p.id === 'bogenhafen'
          ? {
            ...p,
            when: {
              kind: 'all',
              of: [
                { kind: 'flag', expr: 'edo-ch1-bogenhafen-revelee' },
                { kind: 'not', of: { kind: 'money', atLeast: { gold: 1 } } },
                { kind: 'any', of: [{ kind: 'partyDead', who: 'any' }, { kind: 'skill', id: 'charme' }] },
              ],
            },
          }
          : p,
      ),
    };
    expect(() => parseProject(projet(riche), CAT)).not.toThrow();
  });
});

describe('`refus` — raison JOUEUR transportée jusqu’au consommateur (rendue par `GatedAction`)', () => {
  it('survit au parse du paquet et est portée par la route offerte', () => {
    const map = parseProject(projet(carteGatee), CAT).worldMap!;
    const route = routesFrom(map, lieuDeTest('altdorf'), ctx()).find((r) => r.id === 'altdorf-auberge-retour')!;
    expect(route.refus?.texte).toBe('La route du relais est derrière vous.');
    expect(route.when).toEqual({ kind: 'not', of: { kind: 'flag', expr: 'edo-ch1-clos' } });
    expect(map.places.find((p) => p.id === 'bogenhafen')!.when).toEqual({
      kind: 'flag',
      expr: 'edo-ch1-bogenhafen-revelee',
    });
  });
});
