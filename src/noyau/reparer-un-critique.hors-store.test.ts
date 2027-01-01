/**
 * Un Critique de navire se répare par la ligne de sa rangée, en route, à la halte et en bataille, et joue ce qu'il décrit : la barre
 * se brise, le mât cède, l'ancre se prend, la cargaison part. MDG 70 l.3-112 ; MDG 73 l.55-67 ; MSRC 29 l.27-61, MSRC 30 l.3-13
 */
import { franchirLesEtapesSansSiege } from './piloteDeCascade';
import { emplacementsDuGroupe } from './monde/acteurDeScene';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesDeCritiqueDeCoque, critiquesDeLaTable } from '../data/schemas/catalogue/shipCriticals';
import { apresLaReparation, passifsDesCritiques, reparationDuCritique, reparerDeFortune } from '../engine/critiquesAuRegistre';
import { malusDeBarreDesEtats } from '../engine/shipCritical';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { stacks } from '../engine/pionsDEtat';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { cargoTotalEnc } from '../engine/cargo';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import { TIME_COST } from '../engine/timeCost';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { reliefEtToitureDeTest } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { avanceEtapeCascade, draineEtapes, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import { piecesABord } from './monde/coqueDeCampagne';
import { deDeCombat, franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { capEnCombat } from './planDeNavire';
import { planEnMer } from './aubeDeVoyage.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { rompreAuTestManque, risquerLaMontee } from './critiqueDeNavire';
import { etapeDeLOuvrage, refusDeReparerEnRoute, reparerEnRoute } from './reparationEnRoute';
import { fixerLesCritiquesDuNavire } from './voyageEnMer/coque';
import { mDeCroisiere, refusDuDepartEnMer } from './voyageEnMer/croisiere';
import { runSeaDay } from './voyageEnMer/journee';
import { navireVise } from './navireOps';
import { avitaillerLeNavire } from './portFlow';
import { ouvrirLEtape } from './rollSeam';
import { applyShipManeuver } from './shipManeuver';
import { programmerUnDocument } from './documentProgramme.testkit';
import type { CampaignVessel } from './etat';
import type { Scene } from './monde/scene';
import type { MapRoute, WorldMap } from './worldMap';

const COQUE = 'coque-du-bord';
const CAT = catalogueDeTest(livreDe(avecLeCalendrierDeFixture(catalogueDuBanc())));
const MER: MapRoute = { id: 'mer', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' };
const CARTE: WorldMap = {
  id: 'm', label: 'Eaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [MER],
};

/** Quatre héros qui savent mener une cogue, sans aucun Métier ni outil. */
const HEROS = tousLesHerosDeScenario(idsDeTest).slice(0, 4).map((h): Combatant => ({
  ...h, wounds: { ...h.wounds, current: h.wounds.max }, skills: [
    ...h.skills.filter(({ id }) => id !== 'voile' && id !== 'metier'),
    { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 40 },
  ],
}));
/** `h` sait le Métier `spec`, ses outils sur lui à `outille`. */
const artisan = (h: Combatant, spec: string, outille = true): Combatant => ({
  ...h, skills: [...h.skills, { id: 'metier', spec, characteristic: 'dexterite', advances: 60 }],
  items: [...(h.items ?? []), ...(outille ? [garanti(itemFromTrappingById(`outils-professionnels-${spec}`, idsDeTest, undefined, undefined, CAT), spec, 'outils')] : [])],
});
const CHARPENTIERS = [artisan(HEROS[0], 'charpentier'), ...HEROS.slice(1)];

const scene = (vehicule: string, party: readonly Combatant[]): Scene => ({
  type: 'scene', id: 's', label: 'Rencontre', metresPerTile: 4, dimensions: { w: 24, h: 24 }, ...reliefEtToitureDeTest(),
  layers: [{ z: 0, tiles: new Array(576).fill('eau') }],
  entities: [
    { id: COQUE, kind: 'personnage', vehicule: { id: vehicule }, pos: { x: 6, y: 6 }, facing: 'E', equipage: emplacementsDuGroupe(...party.map((_, i) => i + 1)) },
    { id: 'coque-adverse', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 18, y: 18 }, facing: 'E' },
    { id: 'gabier', kind: 'personnage', pos: { x: 22, y: 2 }, statblock: { type: 'statblock', label: 'Gabier', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, agilite: 30, B: 12, M: 4 } } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [{ entityId: { id: 'coque-adverse' }, camp: 'ennemis' }, { entityId: { id: 'gabier' }, camp: 'ennemis' }, { entityId: { id: COQUE }, camp: 'groupe', navireDeCampagne: true }] }],
});

let banc: Banc;
const get = () => banc.getState();
type Lieu = 'bataille' | 'route' | 'escale';
type Navire = Partial<Omit<CampaignVessel, 'uid'>>;

/** La cogue de campagne, en bataille, en route, ou à quai. */
const ouvrir = (lieu: Lieu, navire: Navire = {}, party: Combatant[] = HEROS, catalogue: Catalogue = CAT) => {
  banc = ouvrirLeBanc({ catalogue, desFixes: true });
  const heros = structuredClone(party);
  const { vehicleId = 'cogue', ...reste } = navire;
  get().lancerLaScene(scene(vehicleId, heros));
  banc.setState({
    party: heros, battle: null, travelPlan: null, worldMap: CARTE, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480, lastUpkeepDay: 0,
    vessel: { uid: 'bord-1', vehicleId, jauges: moralDeTest(), ...(lieu === 'escale' ? { escale: lieuDeTest('A') } : {}), ...reste },
  });
  if (lieu === 'bataille') { get().lancerLeCombat('enc'); lancerLeRoundDu(banc); banc.abandonner(); expect(get().battle?.over).toBeFalsy(); }
  if (lieu === 'route') banc.setState({ travelPlan: garanti(planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), vehicleId, 'trajet') });
};
const coque = (): Combatant => garanti(get().battle ? get().battle!.combatants.find((c) => c.id === COQUE) : navireVise(get())?.coque, COQUE, 'coque');
const journal = () => (get().battle ? get().battle!.log.map((l) => l.entree) : get().journal);
const frapper = (localisation: string, critique: number, rangee?: number) =>
  subirLesCritiques(banc, { ...(get().battle ? { coqueId: COQUE } : {}), file: [{ id: localisation }], equipageEpargne: true }, { critique, ...(rangee === undefined ? {} : { rangee }) });
const criticals = () => get().vessel!.criticals ?? [];
const refus = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'refus' ? [e.raison.motif] : []));
/** Joue l'étape au curseur sous `poser` et `choisir`, et rend son genre. */
const jouer = (poser?: PoseDe, choisir?: ChoisitCle) => { const e = get().pendingCascade?.participants[get().pendingCascade!.cursor]; avanceEtapeCascade(get, poser, choisir); return e?.kind; };
const relire = (catalogue: Catalogue = CAT) => { const save = sauverLeBanc(banc); banc.setState({ vessel: null, travelPlan: null, pendingCascade: null }); chargerSurLeBanc(banc, save); banc.recomposer(catalogue); };

describe('chaque rangée de navire répare ce que le livre écrit (MDG 70 l.41-112)', () => {
  const DIFFICULTES: Record<string, string> = { '+40': 'facile', '+20': 'accessible', '+0': 'intermediaire', '–10': 'complexe', '–20': 'difficile', '–30': 'tresDifficile' };
  const RANGEES = rangeesDeCritiqueDeCoque(CAT).filter(({ rangee: { note } }) => /Réparation : /.test(note ?? ''));
  const nom = (test: { skill?: { id: string; spec?: string }; characteristic?: string; crewTestType?: { id: string } }) => {
    if (test.crewTestType) return 'Entretien';
    if (test.characteristic) return entreeDe('characteristics', test.characteristic, CAT)!.label;
    const skill = garanti(test.skill, 'essai', 'Compétence');
    const spec = skill.spec && collectionDuCatalogue('skills', CAT).find((s) => s.id === skill.id)!.label;
    return spec ? `${spec} (${skill.spec})` : entreeDe('skills', skill.id, CAT)!.label;
  };
  const plat = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z()]+/g, '-');

  it('trente rangées en portent une', () => {
    expect(RANGEES).toHaveLength(30);
  });

  it.each(RANGEES.map(({ rangee }) => [rangee.id, rangee] as const))('%s', (_id, { note = '', reparation }) => {
    const ligne = note.slice(note.indexOf('Réparation : '));
    if (/impossible/.test(ligne)) return expect(reparation).toBe('remplacer');
    if (typeof reparation !== 'object') throw new Error('réparation en Tests attendue');
    const etendus = [...ligne.matchAll(/étendu (?:de |d'|d’)(.+?) (?:Très Difficile|Difficile|Complexe|Intermédiaire|Accessible|Facile) \((.\d+)\) pour un total de (\d+) DR/g)];
    expect(etendus.length).toBeGreaterThan(0);
    expect(reparation.essais.map(({ test, dr }) => [plat(nom(test)), test.difficulty, dr])).toEqual(etendus.map(([, test, mod, dr]) => [plat(test), DIFFICULTES[mod], Number(dr)]));
    expect(reparation.lieu).toBe(/cale sèche/.test(ligne) ? 'caleSeche' : undefined);
    const reperage = ligne.match(/Test de Perception \S+ \((.\d+)\) pour repérer/);
    expect(reparation.reperage?.difficulty).toBe(reperage ? DIFFICULTES[reperage[1]] : undefined);
    expect(!!reparation.fortune).toBe(/improvisé/.test(ligne));
  });
});

describe('réparer à l’heure (MDG 70 l.41 ; MDG 73 l.61)', () => {
  const heures = (rangee: string) => rangeesDeCritiqueDeCoque(CAT).find((r) => r.rangee.id === rangee)!.rangee.min!;
  /** Répare à la halte le Critique `cle` ; rend les minutes passées. */
  const reparer = (cle: string) => {
    const debut = get().gameTime;
    reparerEnRoute(get, banc.setState);
    const choix = get().pendingCascade!.participants[0];
    expect(choix.options!.map((o) => o.key)).toContain(`heures/${cle}`);
    jouer(undefined, () => `heures/${cle}`);
    return get().gameTime - debut;
  };

  it('un charpentier outillé répare la vergue en neuf heures, sans aucun Test, et le navire repart', () => {
    ouvrir('escale', { criticals: ['vergue-brisee'] }, CHARPENTIERS);
    expect(refusDuDepartEnMer(get, 'maritime')).toEqual({ motif: 'immobile' });
    expect(reparer('vergue-brisee')).toBe(heures('vergue-brisee') * 60);
    expect([heures('vergue-brisee'), criticals(), refusDuDepartEnMer(get, 'maritime')]).toEqual([9, [], null]);
    expect(journal().some((e) => e.sorte === 'geste' && e.geste.verbe === 'remettreEnEtat')).toBe(true);
  });

  it('le document que ces heures ouvrent retient la réparation jusqu’à sa fermeture (#4987)', () => {
    ouvrir('escale', { criticals: ['vergue-brisee'] }, CHARPENTIERS);
    programmerUnDocument(banc, 60);
    expect(reparer('vergue-brisee')).toBe(heures('vergue-brisee') * 60);
    expect([!!get().document, criticals()]).toEqual([true, ['vergue-brisee']]);
    get().fenetreFermer('document');
    franchirLesEtapesSansSiege(get, banc.setState);
    expect([criticals(), get().pendingCascade]).toEqual([[], null]);
  });

  it.each<[string, Combatant[], string]>([
    ['sans charpentier', HEROS, 'personneNePeutTenter'], ['sans outils', [artisan(HEROS[0], 'charpentier', false), ...HEROS.slice(1)], 'sansOutils'],
  ])('petit navire %s : le refus se dit avant le départ, puis chaque jour d’arrêt', (_cas, party, motif) => {
    ouvrir('escale', { criticals: ['vergue-brisee'] }, party);
    const avant = refusDuDepartEnMer(get, 'maritime');
    expect(avant?.motif).not.toBe('immobile');
    expect(refusDeReparerEnRoute(get())).toEqual(avant);
    if (motif === 'sansOutils') expect(avant?.motif).toBe(motif);
    ouvrir('route', {}, party);
    frapper('greement', 9);
    const jours = [0, 1].map(() => {
      const depuis = refus(journal()).length + refus(get().travelPlan?.sea?.lines ?? []).length;
      runSeaDay(get, banc.setState);
      draineEtapes(get, 80);
      banc.setState({ pendingRest: null, travelRecap: null });
      return refus([...journal(), ...(get().travelPlan?.log ?? []).flatMap((j) => j.lines.map((l) => l.entree))]).length > depuis;
    });
    expect(jours).toEqual([true, true]);
    expect(criticals()).toEqual(['vergue-brisee']);
  });

  it('un inscrit ou un homme de troupe ne remplace pas l’expert s’il ne sait pas le Métier ; un grand navire, si : l’équipage s’y met aux mêmes heures', () => {
    const grand = garanti(collectionDuCatalogue('vehicles', CAT).find((v) => v.ship && v.ship.longueurM > 40 && v.voies.some((x) => x.voie.id === 'maritime')), 'grand', 'grand navire').id;
    ouvrir('escale', { vehicleId: grand, criticals: ['vergue-brisee'], crew: [{ role: 'mousse', count: 30 }] });
    expect(reparer('vergue-brisee')).toBe(540);
    expect(criticals()).toEqual([]);
  });

  it('un Test d’équipage se joue par l’équipage, si petit que soit le navire : le mât brisé avance à un quart de sa vitesse', () => {
    ouvrir('escale', { criticals: ['mat-brise', 'mat-brise'] });
    const entiere = mDeCroisiere({ vehicleId: 'cogue' }, 'maritime', CAT);
    reparer('mat-brise');
    expect(mDeCroisiere(get().vessel!, 'maritime', CAT)).toBe(entiere / 4);
    expect(refusDeReparerEnRoute(get())).toEqual({ motif: 'hullIntact' });
  });

  it('le repérage manqué se retente le lendemain ; réussi, la réparation suit aussitôt', () => {
    ouvrir('escale', { criticals: ['barre-abimee'] }, CHARPENTIERS);
    const tenter = (de: number) => { reparerEnRoute(get, banc.setState); jouer(undefined, () => 'heures/barre-abimee'); expect(jouer(() => de)).toBe('rechercheDeCritique'); };
    tenter(99);
    expect([criticals(), refusDeReparerEnRoute(get())]).toEqual([['barre-abimee'], { motif: 'avarieNonReperee' }]);
    banc.setState({ gameTime: get().gameTime + 1440 });
    const debut = get().gameTime;
    tenter(1);
    expect([criticals(), get().gameTime - debut]).toEqual([[], heures('barre-abimee') * 60]);
  });

  it.each([['dommages-sous-la-ligne-de-flottaison', 'reparationEnCaleSeche'], ['quille-dechiquetee', 'reparationEnCaleSeche']])('%s attend la cale sèche', (cle, motif) => {
    ouvrir('escale', { criticals: [cle] }, CHARPENTIERS);
    expect(refusDeReparerEnRoute(get())).toEqual({ motif });
  });
});

describe('réparer quand le temps presse (MDG 70 l.19-41 ; MDG 73 l.61-65)', () => {
  /** Un jet de l'ouvrage `cle`, par `heros`, au d100 `de`. */
  const travailler = (cle: string, heros: string, de: number) => {
    const marin = garanti(get().battle!.combatants.find((c) => c.id === heros), heros, 'marin');
    const etape = garanti(etapeDeLOuvrage(get, coque(), cle, [marin]), cle, 'ouvrage');
    ouvrirLEtape(get, banc.setState, etape, fixtureText('ouvrage'));
    return jouer(() => de);
  };

  it('en bataille, chaque Round de travail ajoute ses DR ; à son terme le Critique tombe', () => {
    ouvrir('bataille', {}, CHARPENTIERS);
    frapper('coque', 1);
    expect(coque().critEntriesSuffered).toEqual(['coque-abimee']);
    travailler('coque-abimee', CHARPENTIERS[0].id, 1);
    const { dr } = garanti(coque().reparationsEnCours?.['coque-abimee'], 'coque-abimee', 'ouvrage en cours');
    expect(dr).toBeGreaterThan(0);
    expect(get().vessel!.reparationsEnCours).toEqual({ 'coque-abimee': { dr } });
    travailler('coque-abimee', CHARPENTIERS[0].id, 1);
    if (coque().critEntriesSuffered!.length) travailler('coque-abimee', CHARPENTIERS[0].id, 1);
    expect([coque().critEntriesSuffered, coque().reparationsEnCours ?? {}, criticals()]).toEqual([[], {}, []]);
  });

  it('au tour de la coque, chaque marin a l’offre d’y travailler, la joue de son Action, et la bataille relue en garde les DR', () => {
    ouvrir('bataille', {}, CHARPENTIERS);
    frapper('coque', 1);
    donnerUnTourNeuf(banc, COQUE, { crewActed: {} });
    const offres = () => { const { battle, scene: s, net, gameTime } = get(); return offresDeLActif({ active: coque(), battle: battle!, scene: s, netMode: net.mode, gameTime, state: get() })
      .flatMap(({ gate, args: { crewId, afflictionId } }) => (afflictionId === 'coque-abimee' && gate.ok ? [crewId] : [])); };
    expect(offres()).toContain(CHARPENTIERS[0].id);
    banc.jouerLaCase('secours-a-la-coque', { crewId: CHARPENTIERS[0].id, afflictionId: 'coque-abimee', shipId: COQUE });
    expect(jouer(() => 31)).toBe('reparationDeCritique');
    expect(offres()).not.toContain(CHARPENTIERS[0].id);
    const { reparationsEnCours } = coque();
    expect([reparationsEnCours?.['coque-abimee']?.dr, get().battle!.crewActed]).toEqual([expect.any(Number), { [COQUE]: [CHARPENTIERS[0].id] }]);
    const save = sauverLeBanc(banc);
    banc.setState({ battle: null, vessel: null });
    chargerSurLeBanc(banc, save);
    banc.recomposer(CAT);
    expect([coque().reparationsEnCours, get().vessel!.reparationsEnCours]).toEqual([reparationsEnCours, reparationsEnCours]);
  });

  it('l’ouvrage entamé survit à la partie relue', () => {
    ouvrir('route', { criticals: ['coque-abimee'], reparationsEnCours: { 'coque-abimee': { dr: 7 } } }, CHARPENTIERS);
    relire();
    expect([get().vessel!.reparationsEnCours, navireVise(get())!.coque.reparationsEnCours]).toEqual([{ 'coque-abimee': { dr: 7 } }, { 'coque-abimee': { dr: 7 } }]);
  });

  it('la bataille finie laisse au navire l’ouvrage entamé, que la route reprend', () => {
    ouvrir('bataille', {}, CHARPENTIERS);
    frapper('coque', 1);
    expect(travailler('coque-abimee', CHARPENTIERS[0].id, 31)).toBe('reparationDeCritique');
    const entame = garanti(coque().reparationsEnCours, 'coque-abimee', 'ouvrage entamé');
    banc.setState({ battle: null, travelPlan: garanti(planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), 'cogue', 'trajet') });
    expect([get().vessel!.criticals, coque().critEntriesSuffered, coque().reparationsEnCours]).toEqual([['coque-abimee'], ['coque-abimee'], entame]);
  });

  it('un marin sans le Métier le remplace par son rôle d’Entretien, deux DR de moins (MDG 73 l.65)', () => {
    ouvrir('bataille', { }, CHARPENTIERS);
    frapper('coque', 1);
    const marin = get().battle!.combatants.find((c) => c.id === HEROS[1].id)!;
    const etape = garanti(etapeDeLOuvrage(get, coque(), 'coque-abimee', [marin]), 'coque-abimee', 'ouvrage');
    expect(etape.modsDR?.map((m) => m.dr)).toContain(-2);
    const expert = garanti(etapeDeLOuvrage(get, coque(), 'coque-abimee', [get().battle!.combatants.find((c) => c.id === CHARPENTIERS[0].id)!]), 'coque-abimee', 'ouvrage');
    expect(expert.modsDR?.map((m) => m.dr) ?? []).not.toContain(-2);
  });

  it('en bataille, l’avarie à repérer l’est avant le premier jet', () => {
    ouvrir('bataille', {}, CHARPENTIERS);
    frapper('coque', 2);
    expect([travailler('barre-abimee', CHARPENTIERS[0].id, 99), travailler('barre-abimee', CHARPENTIERS[0].id, 1), travailler('barre-abimee', CHARPENTIERS[0].id, 1)])
      .toEqual(['rechercheDeCritique', 'rechercheDeCritique', 'reparationDeCritique']);
  });
});

describe('un navire percé en mer (MDG 70 l.19-25)', () => {
  /** Le navire percé vit `rounds` Rounds ; rend son Inondation, et s'il flotte. */
  const vivre = (rounds: number, party: Combatant[], navire: Navire = {}) => {
    ouvrir('route', navire, party);
    frapper('coque', 8);
    expect(stacks(coque(), 'voie-d-eau', CAT)).toBe(1);
    get().avancerLeTemps(rounds * TIME_COST.combatRound);
    for (let n = 0; get().pendingCascade && n < 400; n++) jouer((e) => (e.target === undefined ? undefined : Math.max(1, Math.floor(e.target / 20) * 10)));
    return get().travelPlan?.vehicle;
  };

  it('dont l’équipage rebouche et écope à temps ne coule pas', () => {
    const bord = garanti(vivre(200, CHARPENTIERS, { crew: [{ role: 'mousse', count: 12 }] }), 'cogue', 'navire à flot');
    expect([stacks(bord, 'voie-d-eau', CAT), stacks(bord, 'naufrage', CAT), criticals()]).toEqual([0, 0, []]);
  });

  it('sans équipage pour le faire, il coule', () => {
    const inertes = HEROS.map((h) => ({ ...h, conditions: [...h.conditions, { id: 'inconscient', value: 1 }] }));
    const bord = vivre(200, inertes);
    expect(bord === undefined || stacks(bord, 'naufrage', CAT) > 0).toBe(true);
  });

  it('le jour en mer s’arrête à la coque qui sombre malgré l’équipage, et le bord nage', () => {
    ouvrir('route', { crew: [{ role: 'mousse', count: 12 }] }, CHARPENTIERS);
    frapper('coque', 8);
    runSeaDay(get, banc.setState);
    const joues: [string | undefined, boolean][] = [];
    for (let n = 0; get().pendingCascade && n < 400; n++) {
      const perdu = !get().travelPlan?.vehicle || stacks(coque(), 'naufrage', CAT) > 0;
      joues.push([jouer((e) => (e.target === undefined ? undefined : 100)), perdu]);
    }
    expect([get().travelPlan, joues.some(([, perdu]) => !perdu), joues.filter(([, perdu]) => perdu).map(([genre]) => genre)])
      .toEqual([null, true, get().party.map(() => 'naufrageNatation')]);
  });

  it('les jets de la manche se résument au journal', () => {
    vivre(200, CHARPENTIERS, { crew: [{ role: 'mousse', count: 12 }] });
    expect(journal().filter((e) => e.sorte === 'etendu' && e.test === 'reparation').length).toBeLessThanOrEqual(1);
  });
});

describe('ce que la rangée dit et joue (MDG 70 l.47-112)', () => {
  it('la barre abîmée se brise au Test de Manœuvre manqué de trois DR, pas de deux, et ne se brise qu’une fois', () => {
    ouvrir('route');
    frapper('coque', 2);
    const manquer = (sl: number, test = 'manoeuvre') => { rompreAuTestManque(get, banc.setState, coque(), test, { success: false, sl }); return stacks(coque(), 'barre-brisee', CAT); };
    expect([manquer(-2), manquer(-5, 'progression'), manquer(-3), manquer(-6)]).toEqual([0, 0, 1, 1]);
    expect(refusDuDepartEnMer(get, 'maritime')).not.toBeNull();
    fixerLesCritiquesDuNavire(get, banc.setState, get().vessel!, []);
    expect([stacks(coque(), 'barre-brisee', CAT), refusDuDepartEnMer(get, 'maritime')]).toEqual([0, null]);
  });

  it('en bataille, la barre brisée ne vire plus', () => {
    ouvrir('bataille');
    frapper('coque', 2);
    const virer = () => { applyShipManeuver(get, banc.setState, COQUE, { success: true, dr: 1, movement: 0, label: 'essai' }, 1); return capEnCombat(get(), COQUE); };
    const cap = virer();
    expect(cap).not.toBe('E');
    rompreAuTestManque(get, banc.setState, coque(), 'manoeuvre', { success: false, sl: -4 });
    expect(virer()).toBe(cap);
  });

  it.each([[25, true], [26, false]])('qui monte au gréement aux cordages rompus, le d100 à %i : il doit tenir ou non', (de, tombe) => {
    ouvrir('bataille');
    frapper('greement', 1);
    const marin = get().battle!.combatants.find((c) => c.id === HEROS[0].id)!;
    risquerLaMontee(get, banc.setState, coque(), marin, 'greement');
    expect(jouer(() => de)).toBe('risqueDeChute');
    const epreuve = get().pendingCascade?.participants[get().pendingCascade!.cursor];
    expect(epreuve?.participants?.[0].teste?.skill?.id).toBe(tombe ? 'athletisme' : undefined);
  });

  it('le pont n’est pas le gréement : nul dé n’y tombe', () => {
    ouvrir('bataille');
    frapper('greement', 1);
    risquerLaMontee(get, banc.setState, coque(), get().battle!.combatants.find((c) => c.id === HEROS[0].id)!, 'pont');
    expect(get().pendingCascade).toBeNull();
  });

  it.each<[string, number, string[]]>([['tient', 1, ['mat-fissure']], ['cède', 100, ['mat-brise']]])('en route, le mât fissuré est éprouvé une fois par jour : il %s', (_cas, de, attendus) => {
    ouvrir('route');
    frapper('greement', 8);
    expect(stacks(coque(), 'mat-fissure', CAT)).toBe(1);
    const jours = new Set<string>();
    banc.subscribe(({ pendingCascade }) => { for (const e of pendingCascade?.participants ?? []) if (e.kind === 'mer-etat-du-jour') jours.add(e.id); });
    deDeCombat(de);
    runSeaDay(get, banc.setState);
    draineEtapes(get, 80, (e) => (e.table || e.de ? undefined : 41));
    expect([jours.size, criticals(), stacks(coque(), 'mat-fissure', CAT)]).toEqual([1, attendus, attendus[0] === 'mat-fissure' ? 1 : 0]);
  });

  it.each<[Lieu, number, number]>([['bataille', 90, 0], ['bataille', 91, 1], ['route', 90, 0], ['route', 91, 1]])('en %s, l’ancre à la traîne au d100 à %i : prise ou non, et le navire s’arrête avec elle', (lieu, de, prise) => {
    ouvrir(lieu, { upgrades: [{ id: 'ancre' }] });
    frapper('equipements', 1);
    expect([criticals(), stacks(coque(), 'ancre-a-la-traine', CAT)]).toEqual([['cabestan-bloque'], 1]);
    if (lieu === 'bataille') franchirLeRound(banc, [COQUE]);
    else runSeaDay(get, banc.setState);
    draineEtapes(get, 80, (e) => (e.de?.spec.sides === 100 ? de : e.table || e.de ? undefined : 41));
    expect(stacks(coque(), 'ancre-prise', CAT)).toBe(prise);
    if (lieu === 'route' && prise) expect(mDeCroisiere(get().vessel!, 'maritime', CAT)).toBe(0);
  });

  it('le cabestan bloqué laisse filer l’ancre : prise, elle arrête le navire ; réparé, il repart', () => {
    ouvrir('escale', { upgrades: [{ id: 'ancre' }], criticals: ['cabestan-bloque'], conditions: [{ id: 'ancre-a-la-traine', value: 1 }, { id: 'ancre-prise', value: 1 }] });
    expect(mDeCroisiere(get().vessel!, 'maritime', CAT)).toBe(0);
    fixerLesCritiquesDuNavire(get, banc.setState, get().vessel!, []);
    expect([get().vessel!.conditions ?? [], mDeCroisiere(get().vessel!, 'maritime', CAT) > 0]).toEqual([[], true]);
  });

  it('le ballot passé par-dessus bord quitte la cale, au dé (MDG 70 l.47)', () => {
    const cargo = [{ uid: 'lot', cargoId: collectionDuCatalogue('cargoes', CAT)[0].id, enc: 80, basePriceGold: 1 }];
    ouvrir('route', { cargo });
    frapper('cargaison', 1, 30);
    expect(cargoTotalEnc(get().vessel!.cargo ?? [])).toBe(50);
    expect(criticals()).toEqual([]);
  });

  it('le canon détaché est hors service jusqu’à sa réparation', () => {
    ouvrir('escale', { pieces: [{ item: hydratePoste({ engin: { id: 'canon-petit' } }, 'piece-0', CAT).item }] });
    frapper('equipements', 3);
    expect(get().vessel!.pieces?.map((p) => p.horsService)).toEqual([true]);
    fixerLesCritiquesDuNavire(get, banc.setState, get().vessel!, []);
    expect(get().vessel!.pieces?.map((p) => p.horsService)).toEqual([undefined]);
  });
});

describe('le mât fissuré en bataille, le canon perdu en route (MDG 70 l.64, l.111)', () => {
  it.each<[string, number, string[]]>([['tient', 1, ['mat-fissure']], ['cède', 100, ['mat-brise']]])('à la fin du Round, le mât fissuré %s', (_cas, de, attendus) => {
    ouvrir('bataille');
    frapper('greement', 8);
    deDeCombat(de);
    franchirLeRound(banc, [COQUE]);
    lancerLeRoundDu(banc);
    expect([coque().critEntriesSuffered, criticals()]).toEqual([attendus, attendus]);
  });

  it('la pièce perdue en route manque au navire jusqu’à son rachat au port, au prix du catalogue', () => {
    const pieces = [{ item: hydratePoste({ engin: { id: 'canon-petit' } }, 'piece-0', CAT).item }];
    ouvrir('route', { pieces });
    frapper('equipements', 7);
    const { vessel } = get();
    expect([vessel!.pieces!.map((p) => !!p.item.destroyed), navireVise(get())!.coque.postes ?? []]).toEqual([[true], []]);
    ouvrir('escale', { pieces: vessel!.pieces }, HEROS.map((h) => withBourseMoney(h, { gold: 5000, silver: 0, brass: 0 }, idsDeTest)));
    const fonds = () => get().party.reduce((somme, h) => somme + toBrass(bourseOf(h)), 0);
    const avant = fonds();
    expect(avitaillerLeNavire(get, banc.setState, { 'canon-petit': 1 }, 0)).not.toEqual([]);
    expect([get().vessel!.pieces!.map((p) => !!p.item.destroyed), piecesABord(get().vessel!, CAT).map((p) => p.item.trappingId)]).toEqual([[false], ['canon-petit']]);
    expect(avant - fonds()).toBe(toBrass(entreeDe('siegeEngines', 'canon-petit', CAT)!.price));
  });
});

describe('les commandes d’un bateau de rivière (MSRC 29 l.35-43)', () => {
  it('les rames brisées se rendent à la godille, une demi-vitesse, et la réparation ne se refait pas', () => {
    const cles = apresLaReparation(['rames-fluvial'], 'rames-fluvial', CAT);
    expect([cles, passifsDesCritiques(cles, CAT).map((p) => p.op), reparationDuCritique(cles[0], CAT)]).toEqual([[reparerDeFortune('rames-fluvial')], [{ op: 'moveScale', num: 1, den: 2 }], undefined]);
  });

  it('le gouvernail brisé rend la barre très difficile : −30', () => {
    expect(malusDeBarreDesEtats({ conditions: [{ id: 'gouvernail-brise', value: 1 }] }, CAT).map((l) => l.value)).toEqual([-30]);
    expect(malusDeBarreDesEtats({ conditions: [{ id: 'barre-brisee', value: 1 }] }, CAT)).toEqual([]);
  });
});

describe('une table de coque de fixture joue sans code', () => {
  const FICTIVE = 'greement-de-fixture';
  const cat = catalogueDeTest({
    ...livreDe(CAT),
    'critiques-de-coque.json': livreDe(CAT)['critiques-de-coque.json']!.map((d) => (d.id !== 'navire-greement' ? d : { ...d, entries: [{
      id: FICTIVE, label: 'Avarie de fixture', min: 1, max: 10, note: 'Témoin', exige: ['clinfoc'], prive: ['clinfoc'],
      passive: [{ op: 'moveScale', num: 0, den: 1 }],
      reparation: { essais: [{ test: { characteristic: 'force', difficulty: 'facile' }, dr: 3 }], fortune: [{ op: 'moveScale', num: 1, den: 2 }] },
    }] })),
  });

  it('sa rangée exige, prive, arrête, puis se répare de fortune', () => {
    expect(critiquesDeLaTable('navire', 'greement', cat)?.document.entries.map((r) => r.id)).toEqual([FICTIVE]);
    ouvrir('escale', { upgrades: [{ id: 'clinfoc' }] }, HEROS, cat);
    frapper('greement', 4);
    expect([criticals(), mDeCroisiere(get().vessel!, 'maritime', cat), reparationDuCritique(FICTIVE, cat)?.essais.length]).toEqual([[FICTIVE], 0, 1]);
    reparerEnRoute(get, banc.setState);
    jouer(undefined, () => `heures/${FICTIVE}`);
    expect(mDeCroisiere(get().vessel!, 'maritime', cat)).toBe(mDeCroisiere({ vehicleId: 'cogue' }, 'maritime', cat) / 2);
  });
});
