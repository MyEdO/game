/**
 * LA CARTE D'UNE VILLE (MyEdO/game#4277) : une ville est une région qui porte son plan (`Region.plan`). Sur la carte du
 * monde, elle se montre par un seul symbole à son `plan.pos`, d'où partent ses routes ; à son propre cadre, ses lieux,
 * ses rues, son décor et les villes qu'elle contient, et la route qui en sort jusqu'au bord du plan, où le groupe et les
 * compagnies se montrent ; l'écran d'un de ses lieux montre son plan.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { boiteDeLaMarque, boitesAuNiveau, mondeEnVue, planDuCadre } from './carteEnVue';
import { fautesDuPlan } from './carteEnVue.testkit';
import { chebyshev } from '../engine/grid';
import { voyageEnVue } from './voyageEnVue';
import { decorDuPlan } from './decorDeCarte';
import { lieuEnVue } from './lieuEnVue';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { CADRE, LARGEUR_DU_SYMBOLE, carteEcrite } from './worldMap';
import { avecLaPosition } from './compagnies';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';

/** Une carte à deux villes à plan dans le Reikland, et un bourg hors de toute ville, à `bourg` : Altdorf, son palais et
 *  ses docks reliés par une rue, une colline à son décor, et Le Port, une ville dans Altdorf, et son quai ; Ubersreik et
 *  sa place du marché ; une route du bourg aux docks, une du marché au bourg, une du quai au bourg, une du quai aux
 *  docks. */
const carte = (bourg = { x: 10, y: 10 }) => carteEcrite({
  id: 'carte', label: 'Carte',
  regions: [
    { id: 'reikland', label: 'Reikland' },
    { id: 'altdorf', label: 'Altdorf', parent: { id: 'reikland' }, plan: { pos: { x: 30, y: 40 }, decor: { poses: [{ id: 'colline', motif: 'relief/colline', pos: { x: 60, y: 30 } }], zones: [], traces: [] } } },
    { id: 'ubersreik', label: 'Ubersreik', parent: { id: 'reikland' }, plan: { pos: { x: 70, y: 60 } } },
    { id: 'port', label: 'Le Port', parent: { id: 'altdorf' }, plan: { pos: { x: 90, y: 90 } } },
  ],
  places: [
    { id: 'bourg', label: 'Le Bourg', pos: bourg, scene: { id: 'bourg' }, region: { id: 'reikland' } },
    { id: 'palais', label: 'Le Palais', pos: { x: 20, y: 20 }, scene: { id: 'palais' }, region: { id: 'altdorf' } },
    { id: 'docks', label: 'Les Docks', pos: { x: 80, y: 80 }, scene: { id: 'docks' }, region: { id: 'altdorf' } },
    { id: 'marche', label: 'Le Marché', pos: { x: 50, y: 50 }, scene: { id: 'marche' }, region: { id: 'ubersreik' } },
    { id: 'quai', label: 'Le Quai', pos: { x: 50, y: 50 }, scene: { id: 'quai' }, region: { id: 'port' } },
  ],
  routes: [
    { id: 'rue', a: { id: 'palais' }, b: { id: 'docks' }, km: 1, modes: ['pied'] },
    { id: 'bourg-docks', a: { id: 'bourg' }, b: { id: 'docks' }, km: 20, modes: ['pied'] },
    { id: 'marche-bourg', a: { id: 'marche' }, b: { id: 'bourg' }, km: 30, modes: ['pied'] },
    { id: 'quai-bourg', a: { id: 'quai' }, b: { id: 'bourg' }, km: 30, modes: ['pied'] },
    { id: 'quai-docks', a: { id: 'quai' }, b: { id: 'docks' }, km: 1, modes: ['pied'] },
  ],
});

let banc: Banc;
const g = () => banc.getState();

/** La partie sur la carte `c`, le groupe entré au lieu `entree`. */
const charger = (c: ReturnType<typeof carte>, entree: string) => {
  resetSceneRegistry();
  banc = ouvrirLeBanc();
  const scenes = c.places.map((p) => {
    const scene = emptyScene(p.scene.id, 6, 6);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    return scene;
  });
  g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  g().chargerLeProjet({ scenes, entryId: entree, worldMap: c, projet: null });
};

beforeEach(() => charger(carte(), 'palais'));

/** La carte de la partie montrée au cadre `cadre` par son verbe (`changerDeCadre`) : l'id d'une ville, `null` le monde. */
const auCadre = (cadre: string | null) => {
  g().changerDeCadre(cadre === null ? null : regionDeTest(cadre));
  return mondeEnVue(g())!;
};

/** Chaque lieu du plan : son id, sa position, s'il est le symbole d'une ville, s'il est ici ; et chaque route, de l'un à
 *  l'autre. */
const lu = (plan: NonNullable<ReturnType<typeof mondeEnVue>>) => ({
  lieux: plan.lieux.map((l) => ({ id: l.id, x: l.x, y: l.y, ville: !!l.ville, ici: l.ici })),
  routes: plan.routes.map((r) => [r.route, r.de, r.vers]),
});

/** Le bord du plan d'une ville où sort, depuis son centre (50, 50), la direction `(dx, dy)`, en fractions du plan. */
const auBord = (dx: number, dy: number) => {
  const t = Math.min(...[dx, dy].map((c) => (c === 0 ? Infinity : 50 / Math.abs(c))));
  return { x: (50 + dx * t) / 100, y: (50 + dy * t) / 100 };
};

describe('la carte du monde : chaque ville en un seul symbole, d’où partent ses routes', () => {
  it('le bourg hors des villes, puis le symbole de chaque ville à son `plan.pos`, ici celui où se tient le groupe ; les rues d’Altdorf ne s’y montrent pas', () => {
    expect(lu(auCadre(null))).toEqual({
      lieux: [
        { id: 'bourg', x: 0.1, y: 0.1, ville: false, ici: false },
        { id: 'altdorf', x: 0.3, y: 0.4, ville: true, ici: true },
        { id: 'ubersreik', x: 0.7, y: 0.6, ville: true, ici: false },
      ],
      routes: [['bourg-docks', 'bourg', 'altdorf'], ['marche-bourg', 'ubersreik', 'bourg'], ['quai-bourg', 'altdorf', 'bourg']],
    });
  });

  it('montrée sur la carte du monde, elle ne montre aucune ville', () => {
    expect(auCadre(null).ville).toBeNull();
  });

  it('la zone d’une région sans contour entoure ses lieux et le symbole de ses villes', () => {
    const c = carte();
    const symbole = (id: string) => ({ pos: c.regions!.find((r) => r.id === id)!.plan!.pos, region: { id: regionDeTest('reikland') } });
    const reikland = { regions: c.regions!.filter((r) => r.id === 'reikland'), places: [c.places[0], symbole('altdorf'), symbole('ubersreik')] };
    expect(auCadre(null).decor).toEqual(decorDuPlan(reikland, catalogueDu(g())));
  });
});

describe('le plan d’une ville : ses lieux, ses rues, son décor', () => {
  it('le palais et les docks, la rue entre eux, le symbole du Port, ville dans la ville, et la route du bourg tracée jusqu’au bord, vers le bourg', () => {
    const plan = auCadre('altdorf');
    expect(lu(plan)).toEqual({
      lieux: [
        { id: 'palais', x: 0.2, y: 0.2, ville: false, ici: true },
        { id: 'docks', x: 0.8, y: 0.8, ville: false, ici: false },
        { id: 'port', x: 0.9, y: 0.9, ville: true, ici: false },
        { id: 'bourg', ...auBord(-20, -30), ville: false, ici: false },
      ],
      routes: [['rue', 'palais', 'docks'], ['bourg-docks', 'bourg', 'docks'], ['quai-bourg', 'port', 'bourg'], ['quai-docks', 'port', 'docks']],
    });
    expect(plan.ville).toEqual({ id: 'altdorf', nom: 'Altdorf', sortie: { verbe: 'changerDeCadre', args: [null] } });
    const { decor } = carte().regions!.find((r) => r.id === 'altdorf')!.plan!;
    expect(plan.decor, 'aucune zone autour de ses propres lieux').toEqual(decorDuPlan({ decor, places: [] }, catalogueDu(g())));
  });

  it('le plan d’une ville dans une ville : chaque route qui en sort au bord, vers son autre bout au premier cadre qui les sépare ; on en sort vers la ville qui la contient', () => {
    const plan = auCadre('port');
    expect(lu(plan)).toEqual({
      lieux: [
        { id: 'quai', x: 0.5, y: 0.5, ville: false, ici: false },
        { id: 'bourg', ...auBord(-20, -30), ville: false, ici: false },
        { id: 'docks', ...auBord(-10, -10), ville: false, ici: false },
      ],
      routes: [['quai-bourg', 'quai', 'bourg'], ['quai-docks', 'quai', 'docks']],
    });
    expect(plan.ville).toEqual({ id: 'port', nom: 'Le Port', sortie: { verbe: 'changerDeCadre', args: ['altdorf'] } });
  });

  it('le bout d’une route qui sort s’y montre en sortie : la direction où elle sort, sans le symbole ni le cartouche du lieu, son nom posé dans le cadre (#7024)', () => {
    const c = carte();
    charger({ ...c, places: c.places.map((p) => (p.id === 'bourg' ? { ...p, motif: 'lieu/ville' as const } : p)) }, 'palais');
    const plan = auCadre('port');
    const lieu = (id: string) => plan.lieux.find((l) => l.id === id)!;
    const sortie = (dx: number, dy: number, lieu: string) => ({ dx: dx / Math.hypot(dx, dy), dy: dy / Math.hypot(dx, dy), lieu });
    expect((({ id, nom, x, y, ici, symbole, bandeau, embleme, ville, sortie }) => ({ id, nom, x, y, ici, symbole, bandeau, embleme, ville, sortie }))(lieu('bourg')))
      .toEqual({ id: 'bourg', nom: 'Le Bourg', ...auBord(-20, -30), ici: false, sortie: sortie(-20, -30, 'bourg') });
    expect([lieu('docks').sortie, lieu('docks').etiquette?.ancre], 'sortie au coin haut gauche : le nom à droite, dans le cadre').toEqual([sortie(-10, -10, 'docks'), 'debut']);
  });

  it('une sortie dit les faits de sa destination, ceux que le lieu montre à son propre cadre : sa Taille, son tenant, ses établissements ; sa marque, la flèche seule, ne porte pas l’écu du tenant (#7024)', () => {
    const c = carte();
    charger({ ...c, places: c.places.map((p) => (p.id === 'bourg' ? { ...p, taille: 3, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' as const }, label: 'L’Auberge' }] } : p)) }, 'palais');
    banc.setState({ tenants: { [cleDuNoeud({ lieu: lieuDeTest('bourg') })]: { compagnie: { id: g().compagnieDuGroupe } } } });
    const fiche = (cadre: string | null) => (({ taille, tenant, etablissements }) => ({ taille, tenant, etablissements }))(auCadre(cadre).lieux.find((l) => l.id === 'bourg')!);
    const [auMonde, enSortie] = [fiche(null), fiche('port')];
    expect([enSortie, !!auMonde.taille && !!auMonde.tenant && auMonde.etablissements.length > 0]).toEqual([auMonde, true]);
    const plan = auCadre('port');
    const i = plan.lieux.findIndex((l) => l.id === 'bourg');
    const cote = plan.symbole * plan.cadre.w / plan.niveaux[0];
    const marque = boitesAuNiveau(plan, 0, 1).symboles[i];
    expect([plan.lieux[i].sortie !== undefined, marque.l, marque.h], 'la marque de la sortie sans les armes du lieu (`boiteDeLaMarque`)')
      .toEqual([true, ...(({ l, h }) => [l, h])(boiteDeLaMarque(cote, { embleme: false, tenant: false }))]);
  });

  it('des sorties dans presque la même direction s’écartent le long du bord, au coin d’un côté à l’autre, chacune à une largeur de symbole des autres, dans l’ordre de leurs directions, chacune nommée (#7024)', () => {
    const c = carte();
    const dehors = { a1: { x: 31, y: 90 }, a2: { x: 31.4, y: 90 }, a3: { x: 30.6, y: 90 }, c1: { x: 70, y: 0 }, c2: { x: 70, y: 0.5 }, c3: { x: 69.5, y: 0 } };
    charger(carteEcrite({
      ...c,
      places: [...c.places, ...Object.entries(dehors).map(([id, pos]) => ({ id, label: `Vers ${id}`, pos, scene: { id }, region: { id: 'reikland' } }))],
      routes: [...c.routes, ...Object.keys(dehors).map((id) => ({ id: `palais-${id}`, a: { id: 'palais' }, b: { id }, km: 20, modes: ['pied' as const] }))],
    }), 'palais');
    const plan = auCadre('altdorf');
    const lieu = (id: string) => plan.lieux.find((l) => l.id === id)!;
    const ids = Object.keys(dehors);
    const auCadreDe = (id: string) => ({ x: lieu(id).x * CADRE.w, y: lieu(id).y * CADRE.h });
    const ecarts = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => chebyshev(auCadreDe(a), auCadreDe(b))));
    const direction = ([lieu, { x, y }]: [string, { x: number; y: number }]) => ({ dx: (x - 30) / Math.hypot(x - 30, y - 40), dy: (y - 40) / Math.hypot(x - 30, y - 40), lieu });
    expect(Math.min(...ecarts), 'chaque sortie à une largeur de symbole au moins des autres').toBeGreaterThanOrEqual(LARGEUR_DU_SYMBOLE * CADRE.w - 1e-9);
    expect(ids.map((id) => lieu(id).sortie), 'chacune garde sa direction').toEqual(Object.entries(dehors).map(direction));
    expect([['a3', 'a1', 'a2'].map((id) => lieu(id).y), ['a3', 'a1', 'a2'].every((id, i, t) => i === 0 || lieu(t[i - 1]).x < lieu(id).x)], 'au bas du plan, dans l’ordre de leurs directions').toEqual([[1, 1, 1], true]);
    expect([lieu('c3').y, lieu('c2').x, lieu('c3').x < lieu('c1').x || lieu('c1').y < lieu('c2').y], 'au coin, de part et d’autre, dans l’ordre').toEqual([0, 1, true]);
    expect(fautesDuPlan(plan)).toEqual([]);
  });

  it('un lieu au bord, où se tient le groupe, y est ici et y montre sa compagnie', () => {
    charger(carte(), 'bourg');
    const plan = auCadre('altdorf');
    expect([plan.lieux.filter((l) => l.ici).map((l) => l.id), plan.compagnies.map((c) => [c.id, c.ou])]).toEqual([['bourg'], [[g().compagnieDuGroupe, { lieu: 'bourg' }]]]);
  });

  it('un lieu du dehors posé au point même du symbole de la ville n’a pas de bord où sortir : la carte est refusée au chargement', () => {
    const refus = (c: ReturnType<typeof carte>) => parserSousCatalogue(worldMapSchema, c, catalogueDu(g())).error?.issues.map((i) => [i.path.join('.'), i.message]);
    expect([refus(carte()), refus(carte({ x: 30, y: 40 }))]).toEqual([undefined, [
      ['places.0.pos', 'le lieu « bourg » se pose au point même du symbole de la ville « altdorf », sur le même cadre : aucune direction ne les sépare.'],
    ]]);
  });

  it('à l’éditeur, qui projette la carte avant sa validation, ce lieu du dehors n’a pas de bord : ni lui ni ses routes ne se montrent au plan', () => {
    const c = carte({ x: 30, y: 40 });
    const plan = planDuCadre(c, regionDeTest('altdorf'), c, () => undefined, catalogueDu(g()));
    expect([plan.noeuds.map((n) => [n.id, n.pos]), plan.routes.map((r) => [r.route, r.de, r.vers])]).toEqual([
      [['palais', { x: 20, y: 20 }], ['docks', { x: 80, y: 80 }], ['port', { x: 90, y: 90 }]],
      [['rue', 'palais', 'docks'], ['quai-docks', 'port', 'docks']],
    ]);
  });

  it('son décor est celui de son plan', () => {
    expect([auCadre('altdorf').decor.poses.map((p) => [p.x, p.y]), auCadre(null).decor.poses]).toEqual([[[0.6, 0.3]], []]);
  });

  it('la carte de la partie s’ouvre au plan de la ville où se tient le groupe', () => {
    expect(mondeEnVue(g())!.ville?.id).toBe('altdorf');
  });
});

describe('les compagnies en marche sur le plan d’une ville', () => {
  /** Une compagnie sans membre en marche au tour de campagne sur la route `route`, de `de` à `vers`. */
  const enMarche = (id: string, route: string, de: string, vers: string) => ({
    compagnie: { id, label: id, reserve: [], position: null },
    trajet: [id, { route, mode: 'pied' as const, depuis: { lieu: lieuDeTest(de) }, vers: { lieu: lieuDeTest(vers) }, depart: 0, heures: 4, H: 6, arrivee: 240, aConfronterDepuis: 0, tranchesJugees: 0, faitDuDepart: 0 }] as const,
  });
  const ou = (cadre: string | null) => auCadre(cadre).compagnies.map((c) => [c.id, c.ou]);

  beforeEach(() => {
    const marches = [enMarche('sortante', 'bourg-docks', 'docks', 'bourg'), enMarche('en-ville', 'rue', 'palais', 'docks')];
    banc.setState({
      gameTime: 60,
      compagnies: [...g().compagnies, ...marches.map((m) => m.compagnie)],
      tourDeCampagne: { numero: 1, debut: 0, graine: 0, ordres: {}, rencontres: [], trajets: Object.fromEntries(marches.map((m) => m.trajet)) },
    });
  });

  it('au plan de la ville, celle qui en sort marche jusqu’au bord, celle qui y reste de rue en rue', () => {
    const marche = (route: string, de: string, vers: string) => ({ marche: { route, de, vers, depart: 0, arrivee: 240, part: 0.25 } });
    expect(ou('altdorf')).toEqual([[g().compagnieDuGroupe, { lieu: 'palais' }], ['sortante', marche('bourg-docks', 'docks', 'bourg')], ['en-ville', marche('rue', 'palais', 'docks')]]);
  });

  it('au plan de la ville, celle qui passe entre deux lieux du dehors sur une route qu’il ne trace pas ne s’y montre pas', () => {
    const c = carte();
    charger({ ...c, routes: [...c.routes, { id: 'marche-docks', a: { id: lieuDeTest('marche') }, b: { id: lieuDeTest('docks') }, km: 20, modes: ['pied'] }] }, 'palais');
    const passante = enMarche('passante', 'marche-bourg', 'marche', 'bourg');
    banc.setState({ gameTime: 60, compagnies: [...g().compagnies, passante.compagnie], tourDeCampagne: { numero: 1, debut: 0, graine: 0, ordres: {}, rencontres: [], trajets: Object.fromEntries([passante.trajet]) } });
    const plan = auCadre('altdorf');
    expect([plan.lieux.map((l) => l.id), plan.compagnies.map((c) => c.id)]).toEqual([['palais', 'docks', 'port', 'bourg', 'marche'], [g().compagnieDuGroupe]]);
  });

  it('au monde, celle qui sort de la ville sur une route hors-piste, que le plan ne trace pas, y marche', () => {
    const c = carte();
    charger({ ...c, routes: c.routes.map((r) => (r.id === 'bourg-docks' ? { ...r, horsPiste: true } : r)) }, 'palais');
    const sortante = enMarche('sortante', 'bourg-docks', 'docks', 'bourg');
    banc.setState({ gameTime: 60, compagnies: [...g().compagnies, sortante.compagnie], tourDeCampagne: { numero: 1, debut: 0, graine: 0, ordres: {}, rencontres: [], trajets: Object.fromEntries([sortante.trajet]) } });
    const plan = auCadre(null);
    expect([plan.routes.map((r) => r.route), plan.compagnies.map((x) => [x.id, x.ou])]).toEqual([
      ['marche-bourg', 'quai-bourg'],
      [[g().compagnieDuGroupe, { lieu: 'altdorf' }], ['sortante', { marche: { route: 'bourg-docks', de: 'altdorf', vers: 'bourg', depart: 0, arrivee: 240, part: 0.25 } }]],
    ]);
  });

  it('au monde, chacune ramenée au symbole de la ville : celle dont les deux bouts y tombent s’y tient', () => {
    expect(ou(null)).toEqual([
      [g().compagnieDuGroupe, { lieu: 'altdorf' }],
      ['sortante', { marche: { route: 'bourg-docks', de: 'altdorf', vers: 'bourg', depart: 0, arrivee: 240, part: 0.25 } }],
      ['en-ville', { lieu: 'altdorf' }],
    ]);
  });
});

describe('l’écran d’un lieu de la ville montre le plan de sa ville', () => {
  it('au palais, le plan d’Altdorf, le palais où se tient le groupe', () => {
    g().ouvrirLeLieu();
    const plan = lieuEnVue(g())!.plan;
    expect([plan.ville?.id, plan.lieux.filter((l) => l.ici).map((l) => l.id)]).toEqual(['altdorf', ['palais']]);
  });
});

describe('le cadre de la carte : un état du noyau, changé par son verbe', () => {
  /** Joue le geste `geste` que la vue offre. */
  const jouer = (geste: GesteDuNoyau) => (g()[geste.verbe] as (...args: unknown[]) => void)(...geste.args);
  const vue = () => mondeEnVue(g())!;

  it('la carte tenue tout entière dans Altdorf s’ouvre sur son plan, que le groupe s’y tienne ou non, et n’offre pas d’en sortir (#7252)', () => {
    const { regions, places, routes, ...reste } = carte();
    const dAltdorf = { ...reste, regions: regions!.filter((r) => r.id !== 'ubersreik'), places: places.filter((p) => p.id !== 'bourg' && p.id !== 'marche'), routes: routes.filter((r) => r.id === 'rue' || r.id === 'quai-docks') };
    charger(dAltdorf, 'palais');
    expect(vue().ville).toEqual({ id: 'altdorf', nom: 'Altdorf', sortie: null });
    banc.setState((s) => avecLaPosition(s, null));
    expect(vue().ville?.id, 'groupe hors de tout lieu').toBe('altdorf');
    expect(auCadre('port').ville?.sortie, 'une ville dans la ville garde sa sortie').toEqual({ verbe: 'changerDeCadre', args: ['altdorf'] });
    charger({ ...dAltdorf, decor: { poses: [], zones: [], traces: [] } }, 'palais');
    banc.setState((s) => avecLaPosition(s, null));
    expect(vue().ville, 'un monde dessiné reste montré').toBeNull();
  });

  it('la sortie qu’offre le plan d’Altdorf montre le monde, le symbole d’Altdorf qu’offre le monde y rentre', () => {
    jouer(vue().ville!.sortie!);
    const monde = vue();
    expect(monde.ville).toBeNull();
    jouer(monde.lieux.find((l) => l.id === 'altdorf')!.ville!);
    expect(vue().ville?.id).toBe('altdorf');
  });

  it('le groupe en marche dans une rue d’Altdorf reste au plan d’Altdorf ; entre Altdorf et le Port, au plan d’Altdorf ; d’Altdorf au bourg, au monde', () => {
    const enRoute = (routeId: string, de: string, vers: string) => {
      banc.setState((s) => ({ ...avecLaPosition(s, null), travelPlan: { routeId, fromPlaceId: lieuDeTest(de), toPlaceId: lieuDeTest(vers), mode: 'pied', departAt: 0, hoursPerDay: 6, km: 1, kmDone: 0, interrupted: false } }));
      return [vue().ville?.id ?? null, voyageEnVue(g())!.carte.ville?.id ?? null];
    };
    expect([enRoute('rue', 'palais', 'docks'), enRoute('quai-docks', 'docks', 'quai'), enRoute('bourg-docks', 'docks', 'bourg')]).toEqual([['altdorf', 'altdorf'], ['altdorf', 'altdorf'], [null, null]]);
  });

  it('une région sans plan ou un id hors de la carte ne change pas le cadre', () => {
    auCadre('port');
    g().changerDeCadre(regionDeTest('reikland'));
    g().changerDeCadre(regionDeTest('nulle-part'));
    expect(vue().ville?.id).toBe('port');
  });

  it('le cadre choisi tient tant que le groupe reste au même cadre, et cède au sien quand il en change', () => {
    auCadre('port');
    banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest('docks') }));
    const auxDocks = vue().ville?.id;
    banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest('bourg') }));
    expect([auxDocks, vue().ville]).toEqual(['port', null]);
  });
});
