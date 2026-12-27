/**
 * LE VOYAGE EN MILIEU FERMÉ (MyEdO/game#7490) : une galerie et un égout, deux milieux de fixture que leur seule donnée
 * distingue (`MILIEUX`), se parcourent par les fonctions du voyage de surface : longueur et durée d'une Étape, temps par
 * lieu, Activités offertes et fermées, État tenace, dé de rencontre de l'Étape, rencontre au choix, poursuite de la route.
 * LSS 34-37
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, naitreDOffice, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { LIVRE_DES_PROFILS, saisonsDuCalendrierDeFixture, tablesDEtapeDeFixture, TABLES_D_ETAPE } from '../engine/profilsDeVoyageDeTest.testkit';
import { campaignStart } from '../engine/clock';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { garanti } from '../lib/garanti';
import { pionsRetirables, stacks } from '../engine/conditions';
import { desEnSuite } from '../engine/dice.testkit';
import { devisDeTrajet } from './travelFlow';
import { avecRencontres } from './monde/encounterAuthoring';
import { emptyScene } from './monde/scene';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { pursuitOf } from './pursuitFlow';
import type { Combatant } from '../engine/types';
import type { WorldMap } from './worldMap';
import { idDuTest, testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); setDesFixes(true); });
afterEach(resetDesFixes);
const get = () => banc.getState();

const VIDE = catalogueDeTest({});
const source = { book: 'lords-of-stone-and-steel', page: 52 };
const profil = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);
const saison = (id: string) => idDeFixtureSousCatalogue('saisonDeMeteo', id, undefined, VIDE);
const milieu = (id: string) => idDeFixtureSousCatalogue('milieu', id, undefined, VIDE);
const activite = (id: string) => idDeFixtureSousCatalogue('activity', id, undefined, VIDE);

const VEILLER = activite('veiller-de-fixture');
const SOUFFLER = activite('souffler-de-fixture');
const CHASSER = activite('chasser-de-fixture');
const POURSUIVANT = 'gobelin';
const BRIGAND = { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } } as const;

/** Les deux milieux : `km` d'une Étape, ses `jours`, le `seuil` du d10 de rencontre, le lieu et la table que tire la route. */
const MILIEUX = [
  { nom: 'une galerie', profil: profil('galerie-de-fixture'), saison: saison('temps-de-galerie'), milieu: milieu('galerie-de-fixture'), km: 20, jours: 1, seuil: 8, tenace: true },
  { nom: 'un égout', profil: profil('egout-de-fixture'), saison: saison('temps-d-egout'), milieu: milieu('egout-de-fixture'), km: 5, jours: 2, seuil: 4, tenace: false },
] as const;
type Milieu = (typeof MILIEUX)[number];
const KM = 40;

const TEMPS = idDeFixtureSousCatalogue('weatherCondition', 'temps-ferme', undefined, VIDE);
type LivreDuBanc = Parameters<typeof catalogueDeTest>[0];
interface Variante { epreuve?: NonNullable<LivreDuBanc['weather.json']>['conditions'][number]['epreuve']; passive?: boolean; rencontresTirees?: number; ferme?: boolean; score?: number; rangees?: readonly { id: string; min: number; max: number }[] }

/** Le catalogue du banc : les deux milieux, leur profil et leur table de temps, sous un même temps que règle la `variante`. */
function livre({ epreuve, passive, rencontresTirees, ferme, score, rangees }: Variante): Catalogue {
  const fond = get().catalogue;
  const posteDeVoyage = (id: string) => ({ id, type: 'activities' as const, label: id, icon: 'navigation/repos' as const, contexts: ['voyage' as const], source, stageOutcome: 'countsAsRest' as const });
  return catalogueDeTest({
    ...bibliothequeDe(fond),
    regles: { ...fond.composition.regles, 'voyage-etapes': true, 'voyage-etapes-supplementaires': false, 'voyage-etapes-duree': false },
    'milieux.json': [...fond['milieux.json'], ...MILIEUX.map((m) => ({ id: m.milieu, type: 'milieux' as const, label: m.nom, source }))],
    'activities.json': [VEILLER, SOUFFLER, CHASSER].map(posteDeVoyage),
    'profils-de-voyage.json': [
      ...LIVRE_DES_PROFILS['profils-de-voyage.json'],
      ...MILIEUX.map((m) => ({
        type: 'profils-de-voyage' as const, id: m.profil, label: m.nom, source, modificateurs: [], tablesDEtape: [TABLES_D_ETAPE[1]], agresseurs: { id: 'agresseurs-des-routes' as const }, milieuxDesRoutes: ['souterrain' as const],
        kmParEtape: m.km, joursParEtape: m.jours, saisons: ['printemps' as const, ...MILIEUX.map((x) => x.saison)], activites: [VEILLER, SOUFFLER],
        cadence: { die: { n: 1, sides: 10 }, seuil: m.seuil }, ...(m.tenace ? { passive: [{ op: 'etatTenace' as const, etat: { id: 'extenue' as const } }] } : {}),
      })),
    ],
    'weather.json': {
      ...fond['weather.json'],
      seasons: [
        ...saisonsDuCalendrierDeFixture([{ min: 1, max: null, weather: { id: TEMPS } }], { n: 1, sides: 10 }),
        ...MILIEUX.map((m) => ({ id: m.saison, label: m.nom, lieu: { id: m.milieu }, die: { n: 1, sides: 10 }, entries: [{ min: 1, max: null, weather: { id: TEMPS } }] })),
      ],
      conditions: [{
        id: TEMPS, label: 'Temps fermé', icon: 'meteo/sec' as const, ...(epreuve ? { epreuve } : {}), ...(rencontresTirees ? { rencontresTirees } : {}), ...(score === undefined ? {} : { integrite: { regle: { id: 'souterrain' as const }, score } }),
        ...(passive ? { passive: [{ op: 'testMod' as const, amount: -10 }] } : {}), ...(ferme ? { activitesFermees: [SOUFFLER] } : {}),
      }],
      physicalTestChars: [],
    },
    'tables.json': [...fond['tables.json'].filter((t) => !TABLES_D_ETAPE.some((id) => id === t.id)), ...tablesDEtapeDeFixture({ n: 1, sides: 6 }, () =>
      (rangees ?? [{ id: 'rencontre', min: 1, max: 6 }]).map((r) => ({ ...r, label: r.id }))).map(({ categorie: _categorie, ...table }) => table)],
  });
}

const heros = (id: string, activityId: string = VEILLER): Combatant => combattantDeTest({
  id, label: id, kind: 'heros', movement: 4, wounds: blessuresDeBase(30), travelRole: { activityId },
  characteristics: { agilite: 40, endurance: 40, intelligence: 40, initiative: 40, 'force-mentale': 40 },
} as never);

/** Pose une route de `KM` km dans le milieu `m`, sous la `variante`, et le groupe `party` à son départ ; `embuscade`,
 *  l'effectif de la rencontre qui l'y attend, ou `adversaire` si elle n'en nomme pas les participants. */
function poser(m: Milieu, variante: Variante = {}, party: Combatant[] = [heros('h')], embuscade?: number | 'adversaire'): void {
  banc.recomposer(livre(variante));
  seedBattleRng(7);
  const region = regionDeTest('region-fermee');
  const scene = (id: string) => ({ ...emptyScene('scene-test', 10, 10), id, label: id });
  const maison = { maison: 'Banc des milieux fermés.' };
  const worldMap: WorldMap = {
    id: 'c', label: 'c',
    regions: [{ id: region, label: m.nom, milieux: [m.milieu], provenanceDesMilieux: maison, profilDeVoyage: { id: m.profil }, provenanceDuProfilDeVoyage: maison } as never],
    places: [
      { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' } },
      { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: KM, modes: ['pied'], perilDie: 8, region: { id: region },
      ...(embuscade ? { ambush: { scene: { id: 'lieu-a' }, encounter: 'enc-route' } } : {}) }],
  };
  banc.setState({ party, gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes: [embuscade === 'adversaire' ? { ...scene('lieu-a'), entryPoints: { adverse: { x: 5, y: 3 } }, encounters: [{ id: 'enc-route', members: [], adversaire: { id: 'adverse' } }] } : embuscade ? avecRencontres(scene('lieu-a'), [{ id: 'enc-route', enemies: Array.from({ length: embuscade }, (_, i) => ({ statblock: BRIGAND, pos: { x: 5, y: 3 + i } })) }]) : scene('lieu-a'), scene('lieu-b')], entryId: 'lieu-a', worldMap, projet: null });
  banc.setState({ gameTime: campaignStart() });
}

interface Jouees { genres: string[]; tables: string[]; jours: number }
/** Part et joue le trajet, chaque dé de table sur `poserLeDe`, jusqu'à ce que `arret` tienne ou qu'il arrive. */
function voyager(poserLeDe?: PoseDe, arret: () => boolean = () => false, choisir?: ChoisitCle): Jouees {
  const jouees: Jouees = { genres: [], tables: [], jours: 0 };
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  for (let i = 0; i < 400 && get().travelPlan && !arret(); i++) {
    jouees.jours = Math.max(jouees.jours, (get().travelPlan?.log?.length ?? 0) + 1);
    const cascade = get().pendingCascade;
    if (cascade) {
      const table = cascade.participants[cascade.cursor]?.table?.tableId;
      const genre = avanceEtapeCascade(get, poserLeDe, choisir);
      if (genre) jouees.genres.push(genre);
      if (table) jouees.tables.push(table);
    } else if (testOuvert(get())) { get().jetLancer('cascade', idDuTest(get())); get().jetValider('cascade'); }
    else if (get().pendingRest) get().fenetreValider('repos');
    else banc.reprendreTout();
  }
  return jouees;
}
/** Le dé de rencontre de l'Étape tombe à `n`, et `autres` donne les autres dés. */
const deDeLEtape = (n: number, autres?: PoseDe): PoseDe => (etape, rangee) => (etape.table?.tableId.startsWith('rencontre-de-l-etape') ? n : autres?.(etape, rangee));
const compte = (genres: readonly string[], genre: string) => genres.filter((g) => g === genre).length;

describe.each(MILIEUX)('$nom se parcourt par les fonctions du voyage de surface ; LSS 34 l.5-9', (m) => {
  const etapes = KM / m.km;

  it('la longueur d’une Étape donne leur nombre, sa durée les jours de route, au devis comme au trajet', () => {
    poser(m);
    expect(devisDeTrajet(get(), 'groupe', garanti(get().worldMap, 'carte', 'carte du banc').routes[0], lieuDeTest('pa'), 'pied').plan?.days).toBe(etapes * m.jours);
    const { jours, genres } = voyager(deDeLEtape(1));
    expect(get().travelPlan, 'prémisse : le trajet arrive').toBeNull();
    expect([jours, compte(genres, 'etape-meteo'), compte(genres, 'rencontreDeVoyageDuJour')]).toEqual([etapes * m.jours, etapes, etapes]);
  });

  it('chaque Étape tire son temps à la table du lieu ; LSS 35 l.9-13', () => {
    poser(m);
    const { tables } = voyager(deDeLEtape(1));
    expect(tables.filter((id) => id.startsWith('stage-weather-'))).toEqual(Array(etapes).fill(`stage-weather-${m.saison}`));
  });

  for (const [de, rencontres] of [[m.seuil - 1, 0], [m.seuil, etapes]] as const) {
    it(`le dé de l’Étape à ${de} : ${rencontres} rencontre(s) tirée(s), et aucun dé du jour ; LSS 37 l.5-7`, () => {
      poser(m);
      const { genres, tables } = voyager(deDeLEtape(de));
      expect([compte(genres, 'rencontreDeVoyage'), compte(genres, 'rencontreDeVoyageDuJour')]).toEqual([rencontres, etapes]);
      expect(new Set(tables.filter((id) => id.startsWith('rencontre-de-l-etape'))).size, 'un seul dé, celui du profil').toBe(1);
    });
  }

  it(`au repos, l’Exténué du voyageur ${m.tenace ? 'tient jusqu’à l’arrivée' : 'part'} ; LSS 36 l.9`, () => {
    poser(m, {}, [{ ...heros('h'), conditions: [{ id: 'extenue', value: 2 }] } as Combatant]);
    const auRepos = () => pionsRetirables(garanti(get().party[0], 'h', 'voyageur'), 'extenue', false, get().catalogue, true);
    const [avant] = [auRepos()];
    voyager(deDeLEtape(1), () => !!get().travelPlan?.stage);
    const enRoute = auRepos();
    voyager(deDeLEtape(1));
    expect([avant, enRoute]).toEqual([2, m.tenace ? 0 : 2]);
  });

  it('le temps de l’Étape pose ses passifs sur le voyageur, et les reprend à l’arrivée ; LSS 35 l.55', () => {
    poser(m, { passive: true });
    const portes = () => (garanti(get().party[0], 'h', 'voyageur').passifsProjetes ?? []).filter((p) => p.op.op === 'testMod').length;
    const avant = portes();
    voyager(deDeLEtape(1), () => !!get().travelPlan?.stage);
    const enRoute = portes();
    for (let i = 0; i < 400 && get().travelPlan; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, deDeLEtape(1));
      else if (get().pendingRest) get().fenetreValider('repos');
      else banc.reprendreTout();
    }
    expect([avant, enRoute, portes()]).toEqual([0, 1, 0]);
  });

  for (const [cas, activityId, ferme, tenu] of [
    ['du profil', SOUFFLER, false, SOUFFLER], ['que le temps ferme', SOUFFLER, true, undefined], ['hors du profil', CHASSER, false, undefined],
  ] as const) {
    it(`une Activité ${cas} : ${tenu ? 'tenue' : 'pas tenue'} à l’Étape ; LSS 36 l.7, l.39`, () => {
      poser(m, { ferme }, [heros('h', activityId)]);
      voyager(deDeLEtape(1), () => !!get().travelPlan?.stage?.results.length || get().travelPlan?.stage?.index === 1);
      expect(get().travelPlan?.stage?.results.map((r) => r.activityId)).toEqual(tenu ? [tenu] : []);
    });
  }

  it('une Étape sans aucun poste jette aussi son dé de rencontre ; LSS 37 l.5', () => {
    poser(m, {}, [heros('h', CHASSER)]);
    expect(compte(voyager(deDeLEtape(m.seuil)).genres, 'rencontreDeVoyage')).toBe(etapes);
  });

  it('sous un temps à deux tirages, le groupe retient l’une des deux rencontres, seule jouée ; LSS 35 l.35', () => {
    poser(m, { rencontresTirees: 2, rangees: [{ id: 'gauche', min: 1, max: 3 }, { id: 'droite', min: 4, max: 6 }] });
    let tirages = 0;
    const des = deDeLEtape(10, (etape) => (etape.kind === 'rencontreDeVoyage' && !etape.table?.result ? [1, 6][tirages++ % 2] : undefined));
    const jouees = () => get().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'rangeeCommune' ? [e.cible.id] : []));
    const { genres } = voyager(des, () => jouees().length > 0);
    expect([compte(genres, 'rencontreDeVoyage'), compte(genres, 'rencontreRetenue'), jouees()]).toEqual([2, 1, ['gauche']]);
  });
});

describe('le Test de chacun compte les réussites, et la poursuite de la route s’ouvre à leur nombre ; LSS 35 l.77', () => {
  const [galerie] = MILIEUX;
  const passer = {
    kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', chacun: 'compter', stake: { key: { dataset: 'voyage', kind: 'etape-tunnel-occupe' } } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{
      op: 'poursuiteDeRoute', distance: 2, perSL: { every: 1, amount: 1 }, competence: { id: 'athletisme' }, poursuivants: { id: POURSUIVANT, nombre: 3 },
      rattrape: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } },
    }] } },
  } satisfies Variante['epreuve'];
  const TROIS = ['a', 'b', 'c'];
  /** Les héros dont le Test réussit : les autres jettent 100. */
  const reussissent = (n: number): PoseDe => (etape, rangee) => (rangee && etape.id !== undefined && TROIS.includes(rangee.id) ? (TROIS.indexOf(rangee.id) < n ? 5 : 98) : undefined);

  for (const [reussites, distance] of [[3, undefined], [2, 4], [0, 2]] as const) {
    it(`${reussites} réussites sur trois : ${distance === undefined ? 'aucune poursuite' : `poursuite à Distance ${distance}`}`, () => {
      poser(galerie, { epreuve: passer }, TROIS.map((id) => heros(id)));
      voyager(deDeLEtape(1, reussissent(reussites)), () => !!pursuitOf(get()));
      const p = pursuitOf(get());
      expect([p?.distance, p?.fuyards.map((c) => c.id), p?.poursuivants.length]).toEqual(distance === undefined ? [undefined, undefined, undefined] : [distance, TROIS, 3]);
    });
  }

  /** Mène la course où `a` traîne et où les siens tranchent `choix`, jusqu'à sa clôture, et au récit de l'`embuscade` qui s'ensuit. */
  const courir = (choix: string, embuscade?: number | 'adversaire'): void => {
    poser(galerie, { epreuve: passer }, TROIS.map((id) => heros(id)), embuscade);
    let tests = 0;
    const des: PoseDe = (etape, rangee) => (!rangee ? undefined : etape.kind === 'testDeChacun' && tests++ < 3 ? 98 : rangee.id === 'a' ? 98 : 5);
    const close = () => get().journal.some((l) => l.sorte === 'jalon' && l.jalon.flux === 'poursuite' && l.jalon.moment === 'cloture');
    voyager(deDeLEtape(1, des), () => close() && (!embuscade || !!get().travelRecap?.then), (etape) => (etape.options?.some((o) => o.key === choix) ? choix : undefined));
    expect(close(), 'prémisse : la course se clôt').toBe(true);
  };

  it.each([['laisser:a', [1, 0, 0]], ['affronter', [1, 1, 1]]] as const)('%s : seuls les rattrapés subissent ce que l’op porte ; LDB 15 l.94', (choix, subis) => {
    courir(choix);
    expect(get().party.map((h) => stacks(h, 'extenue'))).toEqual(subis);
  });

  it.each([['laisser:a', ['a'], 1], ['affronter', TROIS, 3]] as const)('%s, la route a son embuscade : seuls les rattrapés y tombent, sans être Surpris', (choix, pris, adversaires) => {
    courir(choix, 3);
    expect(get().travelRecap?.then).toMatchObject({ kind: 'ambush', encounter: 'enc-route', noSurprise: true });
    get().fenetreFermer('recitDeVoyage');
    const enJeu = garanti(get().battle, 'embuscade', 'combat').combatants.filter((c) => !c.outOfRencontre);
    expect([enJeu.filter((c) => c.kind === 'heros').map((c) => c.id), enJeu.filter((c) => c.kind !== 'heros').length]).toEqual([pris, adversaires]);
    expect(get().party.map((h) => stacks(h, 'extenue')), 'l’embuscade remplace la conséquence de l’op').toEqual([0, 0, 0]);
  });

  it('la rencontre attend un adversaire : ceux qui ont rattrapé le groupe l’y affrontent', () => {
    courir('affronter', 'adversaire');
    get().fenetreFermer('recitDeVoyage');
    naitreDOffice(get);
    const enJeu = garanti(get().battle, 'embuscade', 'combat').combatants.filter((c) => c.kind !== 'heros');
    expect(enJeu.map((c) => c.creatureId)).toEqual([POURSUIVANT, POURSUIVANT, POURSUIVANT]);
  });

  it('rattrapé, chacun joue ce que l’op porte, et le trajet reprend jusqu’à l’arrivée', () => {
    poser(galerie, { epreuve: passer }, TROIS.map((id) => heros(id)));
    const { genres } = voyager(deDeLEtape(1, () => 100));
    expect(get().travelPlan, 'le trajet arrive').toBeNull();
    expect(compte(genres, 'etape-meteo')).toBe(KM / galerie.km);
  });
});

describe.each(MILIEUX)('$nom qui menace ruine : le maladroit s’épuise ou ébranle le lieu ; LSS 35 l.65', (m) => {
  const traverser = {
    kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', chacun: 'pourSoi', stake: { key: { dataset: 'voyage', kind: 'etape-tunnel-delabre' } } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: {
      kind: 'choix', invite: 'S’épuiser ?', options: [
        { id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } },
        { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'perilDuLieu', acte: 'traversee', plus: 2 }] } } },
      ],
    },
  } satisfies Variante['epreuve'];
  const maladroit: PoseDe = (etape, rangee) => (rangee && etape.kind === 'testDeChacun' ? (rangee.id === 'a' ? 98 : 5) : undefined);
  const perdues = () => get().party.map((h) => 30 - h.wounds.current);
  const jouer = (choix: string, d100: number) => {
    poser(m, { epreuve: traverser, score: 20 }, [heros('a'), heros('b')]);
    let tranche = false;
    voyager(deDeLEtape(1, maladroit), () => tranche, (etape) => {
      if (etape.kind !== 'choixDeFlux') return undefined;
      tranche = true;
      poserBattleRng({ ...desEnSuite([d100], { borne: true, ensuite: 96 }), graine: () => 0 });
      return choix;
    });
  };

  it('épuisé, il laisse le lieu tel quel', () => {
    jouer('oui', 1);
    expect([get().travelPlan?.stage?.integrite?.score, get().party.map((h) => stacks(h, 'extenue'))]).toEqual([20, [1, 0]]);
  });

  it('sinon le score monte de 2 et le d100 se jette : au plus bas, rien de plus', () => {
    jouer('non', 1);
    expect([get().travelPlan?.stage?.integrite?.score, perdues(), get().pendingCascade?.participants.some((e) => e.id.startsWith('perilEboulement')) ?? false]).toEqual([22, [0, 0], false]);
  });

  it('au plus haut, des pierres tombent sur lui seul', () => {
    jouer('non', 94);
    for (let i = 0; i < 10 && get().pendingCascade; i++) avanceEtapeCascade(get, () => 96);
    const [a, b] = perdues();
    expect([a > 0, b]).toEqual([true, 0]);
  });
});
