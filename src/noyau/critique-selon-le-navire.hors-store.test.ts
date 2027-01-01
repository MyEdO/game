/**
 * Le Critique d'un navire porte sur ce qu'il a : son moteur, ses pièces, ses Améliorations et tout son bord, en bataille et en
 * route. MDG 56 l.115-153 ; MDG 68 l.7-18, MDG 70 l.13-17, l.43-112 ; MSRC 29 l.7-51 ; DPG 28 l.27
 */
import { emplacementsDuGroupe } from './monde/acteurDeScene';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { faitsDe } from '../engine/faits';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { critiquesDeLaTable, rangeesDeCritiqueDeCoque } from '../data/schemas/catalogue/shipCriticals';
import { traitsPrives } from '../engine/critiquesAuRegistre';
import { rangeeQuiJoue } from '../engine/shipCritical';
import { contenanceDuNavire, vesselNavalTraits } from '../engine/navalTraits';
import { hydratePoste } from '../engine/items/postes';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { reliefEtToitureDeTest } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { avanceEtapeCascade } from './cascade.testkit';
import { cloturer } from './effets/suites';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition, compagnieParId } from './compagnies';
import { garnison } from '../bancDeLaGarde.testkit';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { jouerLaFile, subirLesCritiques } from './critiqueDeNavire.testkit';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { ameliorationsAuChantier, installerLAmelioration } from './voyageEnMer/chantier';
import { mDeCroisiere } from './voyageEnMer/croisiere';
import { shipUndercrew } from './shipCrew';
import { navireVise } from './navireOps';
import { runDailyUpkeep } from './upkeep';
import type { CampaignVessel } from './etat';
import type { Scene } from './monde/scene';
import type { MapRoute, MapRouteTrace, WorldMap } from './worldMap';

const COQUE = 'coque-du-bord';
const ENNEMI = 'coque-adverse';
const CAT = catalogueDeTest(livreDe(avecLeCalendrierDeFixture(catalogueDuBanc())));

const route = (id: string, corps: Partial<MapRouteTrace>): MapRoute => ({ id, a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: ['mer'], ...corps });
const MER = route('mer', { voie: { id: 'maritime' }, seaHeading: 'est' });
const FLEUVE = route('fleuve', { voie: { id: 'fluvial' }, modes: ['barge-fluviale'] });
const carte: WorldMap = {
  id: 'm', label: 'Eaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [MER, FLEUVE],
};
/** Quatre héros, chacun batelier et ingénieur. */
const HEROS = tousLesHerosDeScenario(idsDeTest).slice(0, 4).map((h): Combatant => ({
  ...h, wounds: { ...h.wounds, current: h.wounds.max }, skills: [
    ...h.skills.filter(({ id }) => id !== 'voile' && id !== 'metier'),
    ...['chaland', 'canonniere', 'monitor', 'cogue'].map((spec) => ({ id: 'voile', spec, characteristic: 'agilite' as const, advances: 10 })),
    { id: 'metier', spec: 'ingenieur', characteristic: 'intelligence', advances: 10 },
  ],
}));

const scene = (vehicule: string, party: readonly Combatant[]): Scene => ({
  type: 'scene', id: 's', label: 'Rencontre', metresPerTile: 4, dimensions: { w: 24, h: 24 }, ...reliefEtToitureDeTest(),
  layers: [{ z: 0, tiles: new Array(576).fill('eau') }],
  entities: [
    { id: COQUE, kind: 'personnage', vehicule: { id: vehicule }, pos: { x: 6, y: 6 }, facing: 'E', equipage: emplacementsDuGroupe(...party.map((_, i) => i + 1)) },
    { id: ENNEMI, kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 18, y: 18 }, facing: 'E' },
    { id: 'gabier', kind: 'personnage', pos: { x: 22, y: 2 }, statblock: { type: 'statblock', label: 'Gabier', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, agilite: 30, B: 12, M: 4 } } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [{ entityId: { id: ENNEMI }, camp: 'ennemis' }, { entityId: { id: 'gabier' }, camp: 'ennemis' }, { entityId: { id: COQUE }, camp: 'groupe', navireDeCampagne: true }] }],
});

let banc: Banc;
const get = () => banc.getState();
type Lieu = 'bataille' | 'route' | 'escale';
type Navire = Partial<Omit<CampaignVessel, 'uid' | 'vehicleId'>>;

/** Le navire de campagne `vehicleId`, en bataille, en route sur sa voie, ou à quai. */
const ouvrir = (lieu: Lieu, vehicleId: string, navire: Navire = {}, catalogue = CAT) => {
  banc = ouvrirLeBanc({ catalogue, desFixes: true });
  const heros = structuredClone(HEROS);
  get().lancerLaScene(scene(vehicleId, heros));
  banc.setState({
    party: heros, battle: null, travelPlan: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480, lastUpkeepDay: 0,
    vessel: { uid: 'bord-1', vehicleId, jauges: moralDeTest(), ...navire },
  });
  if (lieu === 'bataille') { get().lancerLeCombat('enc'); lancerLeRoundDu(banc); banc.abandonner(); expect(get().battle?.over).toBeFalsy(); }
  if (lieu === 'route') {
    const fluvial = entreeDe('vehicles', vehicleId, catalogue)?.voies[0].voie.id === 'fluvial';
    banc.setState({ travelPlan: garanti(fluvial
      ? planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, 'barge-fluviale')
      : planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), vehicleId, 'trajet') });
  }
};
const coqueId = (lieu: Lieu): string | undefined => (lieu === 'bataille' ? COQUE : undefined);
const coque = (): Combatant => garanti(get().battle ? get().battle!.combatants.find((c) => c.id === COQUE) : navireVise(get())?.coque, COQUE, 'coque');
const journal = () => (get().battle ? get().battle!.log.map((l) => l.entree) : get().journal);
/** Les Critiques qu'écrivent `entrees`, `localisation › rangée`. */
const critiques = (entrees: readonly EntreeDuJournal[] = journal()) => entrees.flatMap((e) => (e.sorte === 'critiqueDeNavire' && e.critique.rangee ? [`${e.critique.localisation} › ${e.critique.rangee.id}`] : []));
/** Les Critiques sans objet qu'écrivent `entrees`. */
const sansObjet = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) =>
  (e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'critiqueEcartee' && e.raison.cause === 'inapplicable' ? [e.raison] : []));
/** Un Critique à `localisation`, ses d10 et d100 à `critique`, chaque dé de sa rangée à `rangee` ; rend ce qui s'en dit. */
const frapper = (lieu: Lieu, localisation: string, critique: number, rangee = 1): EntreeDuJournal[] => {
  const depuis = journal().length;
  const id = coqueId(lieu);
  const dit = ouvrirLesCritiques(banc.getState, banc.setState, { ...(id ? { coqueId: id } : {}), file: [{ id: localisation }] });
  jouerLaFile(get, { critique, rangee });
  return [...dit, ...journal().slice(depuis)];
};
/** Joue toute étape en attente, ses dés à 5. */
const finirLesEtapes = (): void => { for (let n = 0; get().pendingCascade && n < 200; n++) avanceEtapeCascade(get, () => 5); };

describe('le moteur d’un navire à vapeur de conception tombe en panne sous un Critique à la Coque (MDG 56 l.117 ; MSRC 39 l.248 ; DPG 28 l.27)', () => {
  it.each<[Lieu, string, string]>([
    ['bataille', 'monitor', 'moteur-broute'], ['route', 'monitor', 'moteur-broute'],
    ['bataille', 'canonniere', 'moteur-broute-fluvial'], ['route', 'canonniere', 'moteur-broute-fluvial'],
  ])('en %s, %s tire %s à la table de sa voie', (lieu, vehicleId, panne) => {
    ouvrir(lieu, vehicleId);
    const id = coqueId(lieu);
    const dit = ouvrirLesCritiques(banc.getState, banc.setState, { ...(id ? { coqueId: id } : {}), file: [{ id: 'coque' }] });
    const tables: unknown[] = [];
    for (let p = get().pendingCascade; p?.participants[p.cursor]?.meta?.critiquesDeNavire; p = get().pendingCascade) {
      const e = p.participants[p.cursor];
      if (e.table) tables.push(e.table.tableId);
      avanceEtapeCascade(get, () => 10);
    }
    expect(tables[tables.length - 1]).toBe(`critique-de-coque-${vehicleId === 'monitor' ? 'navire-moteur' : 'navire-fluvial-moteur'}`);
    expect(critiques([...dit, ...journal()]).map((c) => c.split(' › ')[0])).toEqual(['coque', 'moteur']);
    expect(critiques()[critiques().length - 1]).toBe(`moteur › ${panne}`);
    expect(journal(), 'le d100 de la panne').toContainEqual(expect.objectContaining({ sorte: 'dePose', des: { n: 1, sides: 100 }, roll: 10 }));
    expect(coque().conditions.some((c) => c.id.startsWith('moteur-qui-broute'))).toBe(true);
  });

  it.each<[Lieu, string]>([['bataille', 'cogue'], ['route', 'cogue'], ['bataille', 'barge-fluviale'], ['route', 'barge-fluviale']])('en %s, %s, sans vapeur, n’en tire aucune', (lieu, vehicleId) => {
    ouvrir(lieu, vehicleId);
    expect(critiques(frapper(lieu, 'coque', 1)).map((c) => c.split(' › ')[0])).toEqual(['coque']);
  });

  it('un Test de Voile manqué n’éprouve pas le moteur, un Test de Métier (Ingénieur) si', () => {
    ouvrir('route', 'monitor');
    const teste = (skill: { id: string; spec?: string }) => {
      banc.setState({ pendingCascade: null });
      const depuis = get().journal.length;
      const id = garanti(get().travelPlan?.vehicle, 'monitor', 'coque du trajet').id;
      cloturer(banc.getState, banc.setState, undefined, [{ verbe: 'eprouverLeMoteur', coqueId: id, teste: skill, reussi: false, sl: -6, roll: 99 }]);
      jouerLaFile(get, { critique: 10, rangee: 1 });
      return critiques(journal().slice(depuis));
    };
    expect([teste({ id: 'voile', spec: 'monitor' }), teste({ id: 'metier', spec: 'ingenieur' })]).toEqual([[], ['moteur › moteur-broute']]);
  });

  it('l’explosion de son moteur l’arrête, et il ne tombe plus en panne (MDG 56 l.153)', () => {
    ouvrir('route', 'monitor');
    frapper('route', 'moteur', 99);
    const { vehicleId, criticals } = get().vessel!;
    expect(criticals).toContain('explosion');
    expect(mDeCroisiere({ vehicleId, criticals }, 'maritime', CAT)).toBe(0);
    finirLesEtapes();
    expect(critiques(frapper('route', 'coque', 4))).toEqual(['coque › dommages-sous-la-ligne-de-flottaison']);
  });
});

describe('un Critique que le navire n’a pas de quoi subir cède la place (MDG 68 l.7-18, MDG 70 l.104-112)', () => {
  /** Ce que la rangée veut du navire : un Trait, une pièce. */
  const rangees = (table: string) => [...new Set(collectionDuCatalogue('localisationsDeCoque', CAT).flatMap(({ id }) => critiquesDeLaTable(table, id, CAT)?.document ?? []))];
  const veut = (r: ReturnType<typeof rangees>[number]['entries'][number]) => ({
    traits: r.exige ?? [],
    familles: [...(r.crewHit && 'poste' in r.crewHit.crewTarget ? r.crewHit.crewTarget.poste.familles ?? [] : []), ...(r.ops ?? []).flatMap((o) => (o.op === 'removeShipPoste' ? o.familles : []))],
  });
  const nue = (upgrades: string[] = [], engins: string[] = []): Combatant => {
    ouvrir('escale', 'cogue');
    return { ...coque(), upgrades: upgrades.map((id) => ({ id })), postes: engins.map((id, i) => hydratePoste({ engin: { id } }, `piece-${i}`, CAT)) };
  };
  const enginDe = (famille: string) => garanti(collectionDuCatalogue('siegeEngines', CAT).find((e) => e.famille === famille), famille, 'engin').id;

  it.each(['navire', 'navire-fluvial'])('table %s : chaque rangée joue sur qui a ce qu’elle vise, et cède à une rangée qui a un effet sur qui ne l’a pas', (table) => {
    for (const { entries } of rangees(table)) for (const r of entries) {
      const { traits, familles } = veut(r);
      expect(rangeeQuiJoue(entries, r.id, nue(traits, familles.map(enginDe)), CAT), r.id).toBe(r.id);
      const remplacante = rangeeQuiJoue(entries, r.id, nue(), CAT);
      if (!traits.length && !familles.length) expect(remplacante, r.id).toBe(r.id);
      else if (remplacante !== undefined) expect(veut(garanti(entries.find((e) => e.id === remplacante), remplacante, 'rangée')), `${r.id} → ${remplacante}`).toEqual({ traits: [], familles: [] });
    }
  });

  it('la remplaçante est la plus proche en rangs, à égalité la moins grave', () => {
    const { entries } = garanti(rangees('navire').find((d) => d.localisation.id === 'equipements'), 'equipements', 'table');
    const joue = (id: string, ...a: Parameters<typeof nue>) => rangeeQuiJoue(entries, id, nue(...a), CAT);
    expect([joue('ancre-perdue', [], ['canon-petit']), joue('cabestan-bloque', ['embarcation-de-bord']), joue('embarcation-de-bord-perdue', [], ['pierrier'])])
      .toEqual(['canon-detache', 'embarcation-de-bord-perdue', 'canon-perdu']);
  });

  it.each<Lieu>(['bataille', 'route'])('en %s, un navire sans Amélioration ni pièce : la table des Équipements entière cède au même dé à la Coque', (lieu) => {
    ouvrir(lieu, 'cogue');
    const dit = frapper(lieu, 'equipements', 5);
    expect([sansObjet(dit), critiques(dit)]).toEqual([[{ motif: 'critiqueEcartee', cause: 'inapplicable', localisation: 'equipements', vers: 'coque' }], ['coque › gouvernail-endommage']]);
  });

  it.each<Lieu>(['bataille', 'route'])('en %s, un navire à vapeur touché aux Avirons l’est à la Coque', (lieu) => {
    ouvrir(lieu, 'monitor');
    const dit = frapper(lieu, 'avirons', 4);
    expect(sansObjet(dit)).toEqual([{ motif: 'critiqueEcartee', cause: 'inapplicable', localisation: 'avirons', vers: 'coque' }]);
    expect(critiques(dit)[0]).toBe('coque › dommages-sous-la-ligne-de-flottaison');
  });

  it('en bataille, la rangée lue et celle qui joue se disent une fois, la partie relue au milieu de ses dés', () => {
    ouvrir('escale', 'cogue', { upgrades: [{ id: 'ancre' }], pieces: ['canon-petit', 'canon-petit'].map((id, i) => ({ item: hydratePoste({ engin: { id } }, `piece-${i}`, CAT).item })) });
    const dit = ouvrirLesCritiques(banc.getState, banc.setState, { file: [{ id: 'equipements' }], de: 10 });
    const save = sauverLeBanc(banc);
    chargerSurLeBanc(banc, save);
    banc.recomposer(CAT);
    jouerLaFile(get, { rangee: 2 });
    expect(sansObjet([...dit, ...journal()])).toEqual([{ motif: 'critiqueEcartee', cause: 'inapplicable', rangee: 'embarcation-de-bord-perdue', par: 'canon-perdu' }]);
    expect(critiques()).toEqual(['equipements › canon-perdu']);
    expect(get().vessel!.pieces!.map((p) => [p.item.uid, !!p.item.destroyed])).toEqual([['piece-0', false], ['piece-1', true]]);
    expect(get().vessel!.criticals ?? []).toEqual([]);
  });
});

describe('le Critique qui prive le navire d’une Amélioration (MDG 70 l.61, l.73, l.110, l.112)', () => {
  const porte = (id: string) => vesselNavalTraits(get().vessel, CAT).some((x) => x.id === id);

  it.each([['ancre', 'equipements', 5], ['clinfoc', 'greement', 5], ['lissage', 'coque', 1]] as const)(
    '%s : perdue au Critique, offerte au chantier, sa pose lève le Critique sans la doubler', (trait, localisation, de) => {
      ouvrir('escale', 'cogue', { upgrades: [{ id: trait }], escale: lieuDeTest('A') });
      const offerte = () => ameliorationsAuChantier(get().vessel!, get().party, null, undefined, CAT).some((d) => d.traitId === trait);
      expect([porte(trait), offerte()]).toEqual([true, false]);
      frapper('escale', localisation, de);
      expect([porte(trait), offerte(), [...traitsPrives(get().vessel!.criticals, CAT)]]).toEqual([false, true, [trait]]);
      banc.setState({ pendingCascade: null, party: get().party.map((h) => withBourseMoney(h, { gold: 5000, silver: 0, brass: 0 }, idsDeTest)) });
      installerLAmelioration(banc.getState, banc.setState, trait);
      expect([porte(trait), get().vessel!.criticals, get().vessel!.upgrades]).toEqual([true, [], [{ id: trait }]]);
    });

  it('l’embarcation de bord perdue se remplace au chantier, au prix du modèle choisi (MDG 56 l.69-79 ; MDG 70 l.112)', () => {
    ouvrir('escale', 'cogue', { upgrades: [{ id: 'embarcation-de-bord' }], escale: lieuDeTest('A') });
    const devis = () => ameliorationsAuChantier(get().vessel!, get().party, null, undefined, CAT).filter((d) => d.traitId === 'embarcation-de-bord');
    expect(devis()).toEqual([]);
    frapper('escale', 'equipements', 9);
    expect(porte('embarcation-de-bord')).toBe(false);
    banc.setState({ pendingCascade: null, party: get().party.map((h) => withBourseMoney(h, { gold: 5000, silver: 0, brass: 0 }, idsDeTest)) });
    const [choisi, ...autres] = devis();
    expect(autres.length).toBeGreaterThan(0);
    const { vessel } = get();
    const pleine = [{ uid: 'fret', cargoId: collectionDuCatalogue('cargoes', CAT)[0].id, enc: contenanceDuNavire('cogue', vessel!.upgrades, CAT), basePriceGold: 1 }];
    expect(ameliorationsAuChantier({ ...vessel!, cargo: pleine }, get().party, null, undefined, CAT).filter((d) => d.traitId === 'embarcation-de-bord')).toEqual([]);
    const { purchase } = garanti(entreeDe('vehicles', choisi.modele, CAT), 'embarcation-de-bord', 'modèle');
    const prix = toBrass(garanti(purchase?.price, 'embarcation-de-bord', 'prix du modèle'));
    const fonds = () => get().party.reduce((somme, h) => somme + toBrass(bourseOf(h)), 0);
    const avant = fonds();
    installerLAmelioration(banc.getState, banc.setState, 'embarcation-de-bord', 1, choisi.modele);
    expect([porte('embarcation-de-bord'), get().vessel!.criticals, avant - fonds()]).toEqual([true, [], prix]);
    expect(get().vessel!.upgrades, 'le modèle choisi prend la place de l’embarcation perdue').toEqual([{ id: 'embarcation-de-bord', modele: { id: choisi.modele } }]);
  });

  it('l’Amélioration de conception revient de même, sans entrer aux Améliorations posées', () => {
    ouvrir('escale', 'navire-faucon', { escale: lieuDeTest('A') });
    frapper('escale', 'greement', 5);
    expect(porte('clinfoc')).toBe(false);
    banc.setState({ pendingCascade: null, party: get().party.map((h) => withBourseMoney(h, { gold: 5000, silver: 0, brass: 0 }, idsDeTest)) });
    installerLAmelioration(banc.getState, banc.setState, 'clinfoc');
    expect([porte('clinfoc'), get().vessel!.upgrades]).toEqual([true, undefined]);
  });

  it('la coque abîmée ôte son Lissage au Mouvement du navire', () => {
    const m = (criticals: string[]) => mDeCroisiere({ vehicleId: 'cogue', upgrades: [{ id: 'lissage' }], criticals }, 'maritime', CAT);
    expect(m([]) - m(['coque-abimee'])).toBe(1);
  });

  it('nul Critique ne prive d’un Trait qui porte la cale ou une propulsion', () => {
    const prives = rangeesDeCritiqueDeCoque(CAT).flatMap(({ rangee }) => rangee.prive ?? []);
    expect(prives.length).toBeGreaterThan(0);
    expect(prives.filter((id) => { const trait = entreeDe('navalTraits', id, CAT); return trait?.capacityPct !== undefined || trait?.apporte; })).toEqual([]);
  });
});

describe('l’explosion du dépôt de munitions (MDG 70 l.51)', () => {
  const piece = (id: string) => ({ item: hydratePoste({ engin: { id } }, `piece-${id}`, CAT).item });
  it.each<[string, Navire, number]>([
    ['aucune pièce', {}, 0], ['une baliste', { pieces: [piece('baliste')] }, 0], ['un canon', { pieces: [piece('canon-petit')] }, 3],
    ['un canon perdu', { pieces: [{ item: { ...piece('canon-petit').item, destroyed: true } }] }, 0],
  ])('%s à bord : trois États En flammes, et des Critiques de Coque pour une pièce à poudre', (_nom, navire, attendus) => {
    ouvrir('route', 'cogue', navire);
    subirLesCritiques(banc, { file: [{ id: 'cargaison' }], equipageEpargne: true }, { critique: 9, rangee: 3 });
    expect(critiques().filter((c) => c.startsWith('coque'))).toHaveLength(attendus);
    expect(coque().conditions.filter((c) => c.id === 'en-flammes-navire').reduce((n, c) => n + c.value, 0)).toBe(3);
  });
});

describe('les Éclats sont pour tout le bord (MDG 70 l.13-17)', () => {
  const EQUIPAGE = [{ role: 'mousse', count: 12 }, { role: 'vigie', count: 8 }];
  const blessesDuRegistre = () => (get().vessel!.crew ?? []).flatMap((l) => l.blessures ?? []);
  const herosBlesses = (avant: Combatant[]) => {
    const actuels = get().battle?.combatants ?? get().party;
    return avant.filter((h) => garanti(actuels.find((c) => c.id === h.id), h.id, 'héros').wounds.current < h.wounds.current);
  };
  /** Les Éclats 8 de la vergue brisée ; rend les dés que leur tirage a demandés, et les héros touchés. */
  const vergue = (lieu: Lieu, face: number) => {
    const des: unknown[] = [];
    const id = coqueId(lieu);
    const avant = structuredClone(get().battle ? get().battle!.combatants.filter((c) => HEROS.some((h) => h.id === c.id)) : get().party);
    ouvrirLesCritiques(banc.getState, banc.setState, { ...(id ? { coqueId: id } : {}), file: [{ id: 'greement' }] });
    for (let p = get().pendingCascade; p?.participants[p.cursor]?.meta?.critiquesDeNavire; p = get().pendingCascade) {
      const e = p.participants[p.cursor];
      if (e.meta?.opsDeCle === 'equipage.eclats') des.push(e.de?.spec);
      avanceEtapeCascade(get, (st) => (st.table ? 9 : face));
    }
    return { des, heros: herosBlesses(avant).length };
  };

  it.each<Lieu>(['bataille', 'route'])('en %s, 8 touchés distincts parmi 4 héros et 20 inscrits, d’un seul dé', (lieu) => {
    ouvrir(lieu, 'cogue', { crew: EQUIPAGE });
    const { des, heros } = vergue(lieu, 1);
    expect(des).toEqual([{ n: 1, sides: 24 }]);
    // Rangs 0, 3, 6 … 21 : les héros 0 et 3, les mousses 2, 5, 8 et 11, les vigies 2 et 5.
    expect([heros, get().vessel!.crew!.map((l) => l.blessures?.length)]).toEqual([2, [4, 2]]);
  });

  it('la troupe du groupe en reçoit sa part, et garde ses Blessures', () => {
    ouvrir('route', 'cogue');
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, effectif: garnison(4) } : c)) }));
    expect(vergue('route', 1)).toEqual({ des: [], heros: 4 });
    const { compagnies, compagnieDuGroupe } = get();
    expect(compagnieParId({ compagnies }, compagnieDuGroupe)?.effectif?.garnison?.map((l) => [l.count, l.blessures?.length])).toEqual([[4, 4]]);
  });

  it('plus d’Éclats que de gens : tous touchés, sans dé', () => {
    ouvrir('route', 'cogue', { crew: [{ role: 'mousse', count: 3 }] });
    expect(vergue('route', 1)).toEqual({ des: [], heros: 4 });
    expect(blessesDuRegistre()).toHaveLength(3);
  });

  it.each([[1, [0, 2]], [2, [1, 3]]] as const)('un bord de héros seuls : deux Éclats pour quatre, un dé à %i désigne les touchés', (face, touches) => {
    ouvrir('route', 'cogue');
    ouvrirLesCritiques(banc.getState, banc.setState, { file: [{ id: 'greement' }], de: 5 });
    const { de } = garanti(get().pendingCascade?.participants[0], 'eclats', 'dé des Éclats');
    jouerLaFile(get, { rangee: face });
    expect([de?.spec, herosBlesses(HEROS).map((h) => h.id)]).toEqual([{ n: 1, sides: 4 }, touches.map((i) => HEROS[i].id)]);
  });

  /** Tout inscrit que le jeu héberge porte `profil` dès sa naissance. */
  const fairePorter = (profil: Pick<Combatant, 'important' | 'meurtSubitement'>) => {
    banc.subscribe((s) => { for (const { fiche } of s.pnjsHeberges) Object.assign(fiche, profil); });
  };

  /** Un inscrit important à une Blessure de la fin, que les Éclats mettent à terre. LDB 18 l.46 */
  const abattreUnInscrit = (lieu: Lieu) => {
    ouvrir(lieu, 'cogue', { crew: [{ role: 'mousse', count: 3, blessures: [1, 1, 1] }] });
    fairePorter({ important: true });
    const id = coqueId(lieu);
    const dit = ouvrirLesCritiques(banc.getState, banc.setState, { ...(id ? { coqueId: id } : {}), file: [{ id: 'greement' }], de: 9 });
    jouerLaFile(get);
    return dit;
  };

  it.each<Lieu>(['bataille', 'route'])('en %s, sans Mort subite, l’inscrit mis à terre joue la Blessure critique qu’il doit, puis revient au registre ou le quitte (LDB 18 l.17)', (lieu) => {
    const dit = abattreUnInscrit(lieu);
    const attendent = get().pnjsHeberges.map((h) => h.fiche.id);
    expect(attendent).toHaveLength(lieu === 'bataille' ? 3 : 0);
    finirLesEtapes();
    const tout = [...dit, ...journal(), ...get().journal];
    expect([tout.some((e) => e.sorte === 'critique'), get().pnjsHeberges]).toEqual([true, []]);
    const revenus = faitsDe(tout).filter((f) => f.genre === 'presence' && f.raison === 'retourABord').map((f) => f.cible);
    expect(revenus).toEqual(expect.arrayContaining(attendent));
    const { crew = [] } = get().vessel!;
    expect(crew.reduce((n, l) => n + l.count, 0) + faitsDe(tout).filter((f) => f.genre === 'equipage').length).toBeGreaterThanOrEqual(3);
  });

  it('un autre navire : le tirage porte sur son Équipage, et le journal dit combien de marins sans fiche sont touchés', () => {
    ouvrir('bataille', 'cogue', { crew: EQUIPAGE });
    subirLesCritiques(banc, { coqueId: ENNEMI, file: [{ id: 'greement' }] }, { critique: 9, rangee: 1 });
    expect(journal().flatMap((e) => (e.sorte === 'critiqueDeNavire' && e.critique.rangee ? [[e.critique.eclats, e.critique.anonymes]] : []))).toEqual([[8, 8]]);
    expect(blessesDuRegistre()).toEqual([]);
  });

  it.each<[Lieu, number[], number]>([['route', [], 0], ['route', [3], 1], ['bataille', [3], 0], ['bataille', [0], 1]])(
    'en %s, blessés du registre %j : %i bras manque aux huit qu’il faut (MDG 56 l.107 ; MDG 72 l.50)', (lieu, blessures, manque) => {
      ouvrir(lieu, 'cogue', { crew: [{ role: 'mousse', count: 4, ...(blessures.length ? { blessures } : {}) }] });
      expect(shipUndercrew(get, coque(), []).tranches > 0).toBe(manque > 0);
    });

  it('un inscrit touché deux fois garde ses Blessures, et guérit de son Bonus d’Endurance par jour (LDB 18 l.294)', () => {
    ouvrir('route', 'cogue', { crew: [{ role: 'mousse', count: 1 }] });
    vergue('route', 1);
    const [un] = blessesDuRegistre();
    expect(un).toBeGreaterThan(0);
    vergue('route', 1);
    const [deux] = blessesDuRegistre();
    expect(deux).toBeLessThan(un);
    const jours: (number | undefined)[] = [];
    for (let j = 1; j <= 12 && blessesDuRegistre().length; j++) {
      banc.setState({ gameTime: get().gameTime + 1440 });
      runDailyUpkeep(get, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
      jours.push(blessesDuRegistre()[0]);
    }
    expect(jours[0]! - deux).toBeGreaterThan(0);
    expect([jours[jours.length - 1], get().vessel!.crew]).toEqual([undefined, [{ role: 'mousse', count: 1 }]]);
  });

  it('un inscrit qui en meurt quitte le registre (CRB 038 l.96-98)', () => {
    ouvrir('route', 'cogue', { crew: [{ role: 'mousse', count: 2, blessures: [1] }] }, composer(livreDe(CAT), { coeur: '5e', regles: {} }));
    fairePorter({ meurtSubitement: true });
    vergue('route', 1);
    expect(get().vessel!.crew).toEqual([{ role: 'mousse', count: 1, blessures: [expect.any(Number)] }]);
    expect(faitsDe(journal()).filter((f) => f.genre === 'equipage')).toEqual([expect.objectContaining({ raison: 'mort', valeur: -1 })]);
  });

  it('la partie relue garde les blessés et le dé des Éclats en attente', () => {
    const jouer = (relire: boolean) => {
      ouvrir('route', 'cogue', { crew: [{ role: 'mousse', count: 20, blessures: [2, 0] }] });
      ouvrirLesCritiques(banc.getState, banc.setState, { file: [{ id: 'greement' }], de: 9 });
      if (relire) { const save = sauverLeBanc(banc); banc.setState({ vessel: null, pendingCascade: null }); chargerSurLeBanc(banc, save); banc.recomposer(CAT); }
      expect(get().pendingCascade).not.toBeNull();
      jouerLaFile(get, { rangee: 3 });
      return get().vessel!.crew;
    };
    const relu = jouer(true);
    expect(relu).toEqual(jouer(false));
    expect(relu![0].blessures!.length).toBeGreaterThan(2);
  });
});
