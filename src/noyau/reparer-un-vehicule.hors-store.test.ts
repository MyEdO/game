/**
 * RÉPARER UN VÉHICULE POSSÉDÉ : ses Critiques, ses États et ses Blessures, en route et à l'atelier d'une ville, par le groupe ou
 * l'artisan, puis repartir. Joué sur une patache attelée et un char à vapeur de fixture, abîmés en voyage. EDOC 044 l.72-105,
 * l.334-355 ; EW 17 l.24-36 ; EW 19 l.135-139 ; DPG 28 l.25 ; #7491
 */
import { franchirLesEtapesSansSiege } from './piloteDeCascade';
import { verserEnBourse } from './bourse.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, livreAugmente, type Composition } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import { documentDeCritiques } from '../engine/shipCritical.testkit';
import type { TravelMode } from '../engine/travel';
import type { Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { garanti } from '../lib/garanti';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { BETE_DE_FIXTURE, livreDeLaBete } from './betesDeFixture.testkit';
import { totalDesBourses } from './bourseFlow';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { positionDuGroupe } from './compagnies';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { coqueTenue } from './coqueTenue';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { programmerUnDocument } from './documentProgramme.testkit';
import { purgeAdventureEffects } from './entretien/horloge';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { dossierDuBien } from './possessionsEnVue';
import { finirAPied } from './problemeDeVehicule';
import { recupererLaPossession } from './possessionsFlow';
import { refusDeDepart } from './travelFlow';
import type { WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const PATACHE = idDeFixture('vehicle', 'patache-de-fixture');
const AUTOCHAR = idDeFixture('vehicle', 'autochar-de-fixture');
const TANK = 'tank-a-vapeur-au-triple-canon';
const RECHANGE = 'essieu-de-fixture';
const SOURCE = { book: 'mer-des-griffes', page: 1 };
const HORS_D_USAGE = 'vehicule-hors-d-usage', RENVERSE = 'vehicule-renverse', FUITE = 'fuite-de-fixture', EPAVE = 'ruine-de-fixture';
const REUSSI = 1, RATE = 99;

const essai = (spec: string) => ({ test: { skill: { id: 'metier', spec }, difficulty: 'intermediaire' } });
const travail = (spec: string, minutes: number, plus: object = {}) => ({ essais: [essai(spec)], minutes, ...plus });
const pose = (id: string) => [{ op: 'condition', id: { id }, value: 1 }];

let banc: Banc;
const g = () => banc.getState();

/** Le catalogue du banc, une table de coque à fortune et atelier, une autre qui se répare partout, leurs Critiques, trois États à
 *  réparer, une pièce de rechange et les deux véhicules. */
function avecLesFixtures(regles: Composition['regles'] = {}): void {
  const fond = g().catalogue;
  const v = (id: string) => garanti(entreeDe('vehicles', id, fond), id, 'véhicule');
  const livre = livreDe(fond);
  const etats = (livre['etats.json'] as readonly { id: string }[]).map((e) =>
    (e.id === HORS_D_USAGE ? { ...e, retireAvec: [RENVERSE], reparation: travail('charpentier', 60) } : e.id === RENVERSE ? { ...e, reparation: travail('charpentier', 60) } : e));
  const chantier = (spec: string, plus: object = {}) => ({
    skill: { id: 'metier', spec }, difficulty: 'intermediaire', minutes: 60, blessures: { dice: { n: 1, sides: 10 } }, artisan: 65, tarif: 1, ...plus,
  });
  const { artisan: _a, tarif: _t, ...fortune } = chantier('charpentier');
  const table = (id: string, reparations: object, plus: object = {}) => ({ id: `table-${id}`, type: 'tables-de-coque', label: id, source: SOURCE, critiqueAZero: 'depassement', reparations, ...plus });
  const document = (id: string, lieu: string, entries: unknown[]) => documentDeCritiques(`table-${id}` as never, lieu as never, entries as never);
  const gabarit = garanti((livre['trappings.json'] as readonly { id: string }[]).find((x) => x.id === 'corde'), 'corde', 'objet');
  const { 'creatures.json': creatures, 'montures.json': montures, ...reste } = livreDeLaBete({ M: 4, endurance: 20 }) as Required<ReturnType<typeof livreDeLaBete>>;
  banc.recomposer(catalogueDeTest({
    ...livre, regles: { ...fond.composition.regles, ...regles }, 'etats.json': [
      ...etats,
      { id: FUITE, type: 'etats', label: 'Fuite de fixture', source: SOURCE, desc: 'Fixture.', persistsAfterCombat: true, reparation: travail('ingenieur', 60) },
      { id: EPAVE, type: 'etats', label: 'Ruine de fixture', source: SOURCE, desc: 'Fixture.', persistsAfterCombat: true, nonCumulable: true, reparation: travail('ingenieur', 4320, { lieu: 'atelier' }) },
    ],
    ...livreAugmente<Record<string, readonly unknown[]>>({ ...fond, ...livre } as never, {
      ...reste, 'creatures.json': creatures, 'montures.json': montures,
      'trappings.json': [{ ...gabarit, id: RECHANGE, label: 'Essieu de fixture' }],
      'tables-de-coque.json': [table('patache', { fortune, chantier: chantier('charpentier') }), table('autochar', { chantier: chantier('ingenieur', { partout: true }), remorquage: { par: 'animaux', min: 2, max: 2, part: 0.1 } }, { etatAZero: { id: EPAVE } })],
      'critiques-de-coque.json': [
        document('patache', 'roues', [{ id: 'essieu-brise', label: 'Essieu brisé', note: 'Fixture.', ops: pose(HORS_D_USAGE), reparation: {
          essais: [essai('charpentier'), { test: { skill: { id: 'conduite-d-attelage' }, difficulty: 'intermediaire' }, materiel: { id: RECHANGE } }], minutes: 60, lieu: 'atelier',
        } }]),
        document('patache', 'harnachement', [{ id: 'trait-casse', label: 'Trait cassé', note: 'Fixture.', ops: pose(HORS_D_USAGE), reparation: travail('charpentier', 60, { lieu: 'atelier' }) }]),
        document('patache', 'gouvernail', [{ id: 'patache-versee', label: 'Patache versée', note: 'Fixture.', ops: [...pose(HORS_D_USAGE), { op: 'cargaison', perduePct: 100 }], reparation: travail('charpentier', 60) }]),
        document('autochar', 'roues', [{ id: 'bielle-grippee', label: 'Bielle grippée', note: 'Fixture.', ops: pose(HORS_D_USAGE), reparation: travail('ingenieur', 720) }]),
      ],
      'vehicles.json': [
        { ...v('charrette'), id: PATACHE, label: 'Patache de fixture', tableDeCoque: { id: 'table-patache' }, traction: { par: 'animaux' as const, min: 1, max: 2, part: 0.1 }, propulsions: [{ propulsion: { id: 'attelage' as const }, betes: { min: 1, max: 2 } }] },
        { ...v('draisine-miniere'), id: AUTOCHAR, label: 'Autochar de fixture', tableDeCoque: { id: 'table-autochar' }, propulsions: [{ propulsion: { id: 'machine-a-vapeur-roulante' as const }, m: 5, crew: 1 }] },
      ],
    }),
  } as never));
}

type Outil = 'charpentier' | 'ingenieur';
const objet = (id: string) => garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, g().catalogue), id, 'objet');
/** Le héros, maître des Métiers `sait`, les outils de `outils` au sac. */
function hero({ sait = ['charpentier', 'ingenieur'], outils = [] }: { sait?: Outil[]; outils?: Outil[] }): Combatant {
  return blessuresSurLeProfil(combattantDeTest({
    id: 'h', label: 'Anton', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [],
    skills: [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 20 }, ...sait.map((spec) => ({ id: 'metier', spec, characteristic: 'dexterite' as const, advances: 20 }))],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: outils.map((o) => objet(`outils-professionnels-${o}`)), movement: 4,
  }));
}

interface Mise { ref?: string; ville?: boolean; services?: string[]; betes?: string[]; auberges?: boolean; km?: number; cargo?: object[]; enRoute?: () => void; critiques?: string[]; etats?: string[]; sait?: Outil[]; outils?: Outil[]; or?: number }
/** Le groupe part de A avec son véhicule, le voit s'abîmer en route, d'un Critique à chaque emplacement de `critiques` et d'`etats`, puis arrive en B, une `ville` ou un village. */
function arriverAbime({ ref = PATACHE, ville = false, critiques = [], etats = [], or = 9, services = [], betes = ['b1'], auberges = false, km = 60, cargo = [], enRoute, ...lui }: Mise): void {
  banc.setState({ party: [hero(lui)] });
  const lieu = (id: string, x: number) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 50 }, scene: { id: `scene-${id}` }, ...(ville ? { taille: 3, richesse: 3 } : { taille: 1 }), services: services.map((s) => ({ id: etablissementDeTest(`${s}-${id}`), kind: { id: s } })) });
  const worldMap = { id: 'm', label: 'Carte', places: [lieu('pa', 20), lieu('pb', 70)], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km, modes: ['pied'], perilDie: 0, ...(auberges ? { inns: true } : {}) }] } as unknown as WorldMap;
  g().chargerLeProjet({ scenes: ['pa', 'pb'].map((id) => ({ ...emptyScene('scene-test', 10, 10), id: `scene-${id}`, label: id })), entryId: 'scene-pa', worldMap, projet: null });
  const avec = { ownerId: 'h', location: { kind: 'avec-son-proprietaire' }, items: [] };
  banc.setState({ possessions: [{ ...avec, uid: 'char', nature: 'vehicule', vehicleId: ref, cargo }, ...betes.map((uid) => ({ ...avec, uid, nature: 'bete', ref: { id: BETE_DE_FIXTURE }, label: uid, sansCavalier: true }))] as unknown as Possession[] });
  verserEnBourse(banc.getState, banc.setState, 'h', { gold: or, silver: 0, brass: 0 });
  if (betes.length && ![AUTOCHAR, TANK].includes(ref)) g().attelerLaBete('b1', 'char');
  g().partirEnVoyage('r1', ref as TravelMode);
  draineCascade(g);
  for (const id of etats) poserSurLaCoqueDuTrajet(banc, id);
  if (critiques.length) subirLesCritiques(banc, { file: critiques.map((id) => ({ id })), coqueId: 'char' });
  finirAPied(g, banc.setState);
  if (enRoute) return enRoute();
  suivreLaRoute();
}
/** Le groupe va, nuit après nuit, jusqu'au lieu `vers`. */
function suivreLaRoute(vers = 'pb'): void {
  for (let i = 0; i < 12 && positionDuGroupe(g())?.lieu !== vers; i++) {
    if (g().pendingRest) g().fenetreValider('repos');
    draineCascade(g);
  }
  garanti(positionDuGroupe(g())?.lieu === vers || undefined, vers, 'arrivée');
}
const char = () => g().possessions.find((p) => p.uid === 'char') as Possession & { nature: 'vehicule' };
const coque = () => garanti(coqueTenue(g(), 'char'), 'char', 'coque').coque;
const pions = (id: string) => stacks(coque(), id, g().catalogue);
const blesser = (n: number) => banc.setState({ possessions: g().possessions.map((p) => (p.uid === 'char' ? { ...p, wounds: { current: coque().wounds.max - n, max: coque().wounds.max } } : p)) });
const roule = () => refusDeDepart(g(), 'r1', char().vehicleId as TravelMode) === null;
const argent = () => totalDesBourses(g().party).gold;
const etape = () => garanti(g().pendingCascade, 'réparation', 'séquence').participants[g().pendingCascade!.cursor];
const offres = () => Object.fromEntries((dossierDuBien(g(), 'h', 'char')?.reparer?.gestes ?? []).map((x) => [x.cle, x.refus?.motif ?? null]));
const refusDit = (geste: () => void) => ditParLeGeste(banc, geste).refus?.motif ?? null;

/** Ouvre le choix de réparer, y prend `option`, puis joue son Test à `de` et le dé des Blessures à `blessures`. */
function reparer(option: string, de = REUSSI, blessures = 6): void {
  g().reparerEnRoute('char');
  avanceEtapeCascade(g, undefined, () => option);
  finir({ reparationDeCoque: de, blessuresRafistolees: blessures });
}
function finir(des: Record<string, number>): void {
  const poser: PoseDe = (e) => des[String(e.kind)];
  while (g().pendingCascade && String(etape().kind) in des) avanceEtapeCascade(g, poser);
  if (g().pendingCascade) draineCascade(g, 20);
}
/** L'atelier rend les Blessures, au Test `de` et au dé `blessures`. */
function auxBlessures(verbe: 'reparerLeNavire' | 'reparerParLeGroupe', de = REUSSI, blessures = 4): void {
  g()[verbe]('char');
  finir({ 'reparation-permanente': de, 'reparation-permanente-degats': blessures });
}

beforeEach(() => { banc = ouvrirLeBanc(); avecLesFixtures(); });

describe('un véhicule brisé en route', () => {
  it('l’essieu cède : il ne roule plus ; réparé par le charpentier du groupe à l’atelier de la ville, il repart et arrive', () => {
    arriverAbime({ ville: true, critiques: ['roues'] });
    expect([char().criticals, pions(HORS_D_USAGE), roule()]).toEqual([['essieu-brise'], 1, false]);
    const debut = g().gameTime;
    reparer('avarie/essieu-brise/0');
    expect([char().criticals, pions(HORS_D_USAGE), roule(), g().gameTime - debut, argent()]).toEqual([undefined, 0, true, 60, 9]);
    g().partirEnVoyage('r1', PATACHE as TravelMode);
    draineCascade(g);
    expect([g().travelPlan?.mode, g().travelPlan?.vehicle?.id]).toEqual([PATACHE, 'char']);
  });

  it('raté, l’heure passe et l’essieu reste brisé', () => {
    arriverAbime({ ville: true, critiques: ['roues'] });
    const debut = g().gameTime;
    reparer('avarie/essieu-brise/0', RATE);
    expect([char().criticals, roule(), g().gameTime - debut]).toEqual([['essieu-brise'], false, 60]);
  });

  it('le document que l’heure de travail ouvre retient la réparation jusqu’à sa fermeture (#4987)', () => {
    arriverAbime({ ville: true, critiques: ['roues'] });
    programmerUnDocument(banc, 30);
    g().reparerEnRoute('char');
    avanceEtapeCascade(g, undefined, () => 'avarie/essieu-brise/0');
    avanceEtapeCascade(g, () => REUSSI);
    expect([!!g().document, char().criticals]).toEqual([true, ['essieu-brise']]);
    g().fenetreFermer('document');
    franchirLesEtapesSansSiege(g, banc.setState);
    expect([char().criticals, roule()]).toEqual([undefined, true]);
  });

  it('l’artisan de la ville s’en charge à une couronne l’heure ; sans l’argent, il refuse', () => {
    arriverAbime({ ville: true, critiques: ['roues'], sait: [] });
    expect(offres()).toMatchObject({ 'avarie/essieu-brise/0': 'nonTentable', 'avarie/essieu-brise/artisan': null });
    g().reparerEnRoute('char');
    avanceEtapeCascade(g, undefined, () => 'avarie/essieu-brise/artisan');
    expect(etape()).toMatchObject({ worldOwner: true, target: 65 });
    finir({ reparationDeCoque: REUSSI });
    expect([char().criticals, roule(), argent()]).toEqual([undefined, true, 8]);
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ ville: true, critiques: ['roues'], sait: [], or: 0 });
    expect(offres()['avarie/essieu-brise/artisan']).toBe('bourseInsuffisante');
  });

  it('entre deux héros, la part de chacun se règle au choix, suit au paiement de l’artisan, et s’éteint s’il échoue (#3004)', () => {
    for (const [de, bourses] of [[REUSSI, [8, 9]], [RATE, [9, 9]]] as const) {
      banc = ouvrirLeBanc();
      avecLesFixtures();
      arriverAbime({ ville: true, critiques: ['roues'], sait: [] });
      const [h] = g().party;
      banc.setState({ party: [h, { ...structuredClone(h), id: 'k', label: 'Second' }] });
      g().reparerEnRoute('char');
      const parts = () => zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, [])['fenetre.corps']
        .filter((e) => e.type === 'curseur').map((e) => [e.id, e.valeur]);
      expect(parts()).toEqual([['part/h', 120], ['part/k', 120]]);
      g().reglerLaPart('navire', 'k', 0);
      expect(parts()).toEqual([['part/h', 240], ['part/k', 0]]);
      avanceEtapeCascade(g, undefined, () => 'avarie/essieu-brise/artisan');
      avanceEtapeCascade(g, () => de);
      expect(g().partsReglees, 'éteint dès le Test, avant tout autre choix').toBeNull();
      finir({});
      expect([g().party.map((x) => totalDesBourses([x]).gold), g().partsReglees]).toEqual([bourses, null]);
    }
  });

  it.each(['au sac d’un héros', 'dans le véhicule'])('au village, la pièce de rechange %s se pose par la Conduite d’attelage et s’use', (ou) => {
    arriverAbime({ critiques: ['roues'], sait: [] });
    expect(offres()).toMatchObject({ 'avarie/essieu-brise/0': 'sansAtelierDAppareil', 'avarie/essieu-brise/1': 'sansMaterielDeBord' });
    const piece = objet(RECHANGE);
    if (ou === 'dans le véhicule') banc.setState({ possessions: g().possessions.map((p) => (p.uid === 'char' ? { ...p, items: [piece] } : p)) });
    else banc.setState({ party: g().party.map((h) => ({ ...h, items: [...(h.items ?? []), piece] })) });
    reparer('avarie/essieu-brise/1', RATE);
    const pieces = () => [...char().items, ...(g().party[0].items ?? [])].filter((i) => i.trappingId === RECHANGE).length;
    expect([pieces(), roule()]).toEqual([1, false]);
    reparer('avarie/essieu-brise/1');
    expect([pieces(), char().criticals, roule()]).toEqual([0, undefined, true]);
  });

  it('rafistolé au village avec ses outils, il roule jusqu’à la fin de l’aventure, puis casse de nouveau', () => {
    arriverAbime({ critiques: ['roues'], outils: ['charpentier'] });
    reparer('fortune/essieu-brise');
    expect([char().criticals?.length, pions(HORS_D_USAGE), roule()]).toEqual([1, 0, true]);
    purgeAdventureEffects(g, banc.setState);
    expect([char().criticals, pions(HORS_D_USAGE), roule()]).toEqual([['essieu-brise'], 1, false]);
  });

  it('deux avaries l’arrêtent : la première réparée, il ne roule pas encore', () => {
    arriverAbime({ ville: true, critiques: ['roues', 'harnachement'] });
    reparer('avarie/essieu-brise/0');
    expect([char().criticals, pions(HORS_D_USAGE), roule()]).toEqual([['trait-casse'], 1, false]);
    reparer('avarie/trait-casse/0');
    expect([char().criticals, pions(HORS_D_USAGE), roule()]).toEqual([undefined, 0, true]);
  });

  it('la sauvegarde garde l’avarie, et la réparation se joue après relecture', () => {
    arriverAbime({ ville: true, critiques: ['roues'] });
    chargerSurLeBanc(banc, sauverLeBanc(banc), g().catalogue);
    expect([char().criticals, roule()]).toEqual([['essieu-brise'], false]);
    reparer('avarie/essieu-brise/0');
    expect(roule()).toBe(true);
  });
});

describe('un État se répare par son travail', () => {
  it('renversé et hors d’usage : le redresser le remet en état, d’un seul travail', () => {
    arriverAbime({ etats: [HORS_D_USAGE, RENVERSE], outils: ['charpentier'] });
    expect([Object.keys(offres()).filter((k) => k.startsWith('avarie')), roule()]).toEqual([[`avarie/${RENVERSE}/0`], false]);
    reparer(`avarie/${RENVERSE}/0`);
    expect([pions(RENVERSE), pions(HORS_D_USAGE), roule()]).toEqual([0, 0, true]);
  });

  it('un État qui se cumule rend un pion par réparation', () => {
    arriverAbime({ ref: AUTOCHAR, etats: [FUITE, FUITE], outils: ['ingenieur'] });
    expect(pions(FUITE)).toBe(2);
    reparer(`avarie/${FUITE}/0`);
    expect(pions(FUITE)).toBe(1);
    reparer(`avarie/${FUITE}/0`);
    expect([pions(FUITE), refusDit(() => g().reparerEnRoute('char'))]).toEqual([0, 'hullIntact']);
  });

  it('une épave ne se refait qu’à l’atelier, ses Blessures avec elle ; l’artisan y passe trois jours', () => {
    arriverAbime({ ref: AUTOCHAR, etats: [EPAVE], outils: ['ingenieur'] });
    expect(offres()).toEqual({ [`avarie/${EPAVE}/0`]: 'sansAtelierDAppareil' });
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ ref: AUTOCHAR, ville: true, etats: [EPAVE], or: 100 });
    const debut = g().gameTime;
    reparer(`avarie/${EPAVE}/artisan`);
    expect([pions(EPAVE), g().gameTime - debut, argent()]).toEqual([0, 4320, 28]);
  });

  it('la bielle du char se refait partout en douze heures, avec les outils ; sans eux, le refus les nomme', () => {
    arriverAbime({ ref: AUTOCHAR, critiques: ['roues'] });
    expect(offres()).toEqual({ 'avarie/bielle-grippee/0': 'sansOutils' });
    banc.setState({ party: g().party.map((h) => ({ ...h, items: [objet('outils-professionnels-ingenieur')] })) });
    const debut = g().gameTime;
    reparer('avarie/bielle-grippee/0');
    expect([roule(), g().gameTime - debut]).toEqual([true, 720]);
  });
});

describe('les Blessures de la coque', () => {
  it('à 0 Blessure il ne roule plus ; l’atelier en rend 1d10 plus les DR, à une couronne la Blessure pour l’artisan, et il repart', () => {
    arriverAbime({ ville: true });
    blesser(coque().wounds.max);
    expect(roule()).toBe(false);
    auxBlessures('reparerLeNavire', 65);
    expect([coque().wounds.current, argent(), roule()]).toEqual([4, 5, true]);
    const debut = g().gameTime;
    g().reparerParLeGroupe('char');
    finir({ 'reparation-permanente': garanti(etape().target, 'réparation', 'cible du Test'), 'reparation-permanente-degats': 5 });
    expect([coque().wounds.current, argent(), g().gameTime - debut]).toEqual([9, 5, 60]);
  });

  it('l’atelier ne rend que les Blessures : l’essieu a son propre travail', () => {
    arriverAbime({ ville: true, critiques: ['roues'] });
    blesser(3);
    auxBlessures('reparerParLeGroupe');
    expect([char().wounds, char().criticals, roule()]).toEqual([undefined, ['essieu-brise'], false]);
  });

  it('au village, la patache n’a pas d’atelier ; le char se répare avec ses outils, et le refus les nomme sans eux', () => {
    arriverAbime({ outils: ['charpentier'] });
    blesser(5);
    expect([refusDit(() => g().reparerParLeGroupe('char')), refusDit(() => g().reparerLeNavire('char'))]).toEqual(['sansAtelierDAppareil', 'sansAtelierDAppareil']);
    reparer('fortune', REUSSI, 9);
    expect([char().wounds, char().blessuresRafistolees]).toEqual([undefined, 5]);
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ ref: AUTOCHAR });
    blesser(5);
    expect(refusDit(() => g().reparerParLeGroupe('char'))).toBe('sansOutils');
    banc.setState({ party: g().party.map((h) => ({ ...h, items: [objet('outils-professionnels-ingenieur')] })) });
    auxBlessures('reparerParLeGroupe', REUSSI, 9);
    expect([char().wounds, char().blessuresRafistolees]).toEqual([undefined, undefined]);
  });

  it('intact, ou hors de portée, le geste se refuse', () => {
    arriverAbime({ ville: true });
    expect([refusDit(() => g().reparerEnRoute('char')), refusDit(() => g().reparerParLeGroupe('char')), refusDit(() => g().reparerEnRoute('ailleurs')), refusDit(() => g().reparerLeNavire('ailleurs'))])
      .toEqual(['hullIntact', 'aucuneBlessureARestaurer', 'possessionIntrouvable', 'possessionIntrouvable']);
  });
});

describe('ce que le livre fait du véhicule cassé', () => {
  const LOT = { uid: 'lot', cargoId: 'charbon', enc: 12, basePriceGold: 1 };
  const ici = () => positionDuGroupe(g())?.lieu;
  const journal = (verbe: string) => g().journal.filter((e) => e.sorte === 'geste' && e.geste.verbe === verbe).length;

  it('renversé, il se débarrasse de son chargement (EDOC 047 l.34)', () => {
    arriverAbime({ critiques: ['roues'], cargo: [LOT] });
    expect(char().cargo).toMatchObject([{ enc: 12 }]);
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ critiques: ['gouvernail'], cargo: [LOT], enRoute: () => undefined });
    expect(char().cargo).toEqual([]);
  });

  it('les deux-roues du catalogue le font, à l’arrêt', () => {
    arriverAbime({ ref: 'charrette', cargo: [LOT], critiques: ['roues'], enRoute: () => undefined });
    expect([char().cargo, char().criticals]).toEqual([[], ['vehicule-renverse']]);
  });

  it('cassé, il reste au lieu que le groupe quitte, son attelage le suit ; sa reprise se fait là', () => {
    arriverAbime({ critiques: ['roues'] });
    expect([ici(), char().location]).toEqual(['pb', { kind: 'avec-son-proprietaire' }]);
    g().partirEnVoyage('r1', 'pied');
    draineCascade(g);
    expect([char().location, g().possessions.find((p) => p.uid === 'b1')]).toMatchObject([{ kind: 'au-lieu', ref: { lieu: 'pb' } }, { location: { kind: 'avec-son-proprietaire' } }]);
    expect([journal('laisserLeVehicule'), refusDit(() => g().reparerEnRoute('char'))]).toEqual([1, 'possessionIntrouvable']);
    suivreLaRoute('pa');
    expect(refusDit(() => recupererLaPossession(g, banc.setState, 'char'))).toBe('possessionAilleurs');
  });

  it('un véhicule qui roule suit le groupe à pied', () => {
    arriverAbime({});
    g().partirEnVoyage('r1', 'pied');
    draineCascade(g);
    expect([char().location.kind, journal('laisserLeVehicule')]).toEqual(['avec-son-proprietaire', 0]);
  });

  it('une épave se remorque à deux bêtes (EW 19 l.139) ; à une seule, elle reste', () => {
    arriverAbime({ ref: AUTOCHAR, etats: [EPAVE], betes: ['b1', 'b2'] });
    g().attelerLaBete('b1', 'char');
    expect(char().location.kind).toBe('avec-son-proprietaire');
    g().attelerLaBete('b2', 'char');
    g().partirEnVoyage('r1', 'pied');
    draineCascade(g);
    expect(char().location.kind).toBe('avec-son-proprietaire');
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ ref: AUTOCHAR, etats: [EPAVE], betes: ['b1', 'b2'] });
    g().attelerLaBete('b1', 'char');
    g().partirEnVoyage('r1', 'pied');
    draineCascade(g);
    expect(char().location.kind).toBe('au-lieu');
  });

  it('un tank en état ne prend pas d’attelage', () => {
    arriverAbime({ ref: AUTOCHAR });
    expect(refusDit(() => g().attelerLaBete('b1', 'char'))).toBe('vehiculeSansAttelage');
  });

  it('cassé en plein trajet puis réparé à la halte, le trajet reprend avec lui, à son allure', () => {
    avecLesFixtures({ 'voyage-allures': true });
    arriverAbime({ critiques: ['roues'], outils: ['charpentier'], km: 300, enRoute: () => {
      const { kmDone } = g().travelPlan!;
      expect([g().travelPlan!.mode, roule(), ici()]).toEqual(['pied', false, undefined]);
      reparer('fortune/essieu-brise');
      if (g().pendingRest) g().fenetreValider('repos');
      draineCascade(g);
      expect([g().travelPlan?.mode, g().travelPlan?.allure, g().travelPlan?.vehicle?.id, (g().travelPlan?.kmDone ?? 0) >= kmDone, journal('reprendreLeVehicule')]).toEqual([PATACHE, 'pas', 'char', true, 1]);
    } });
  });
});

describe('le forgeron d’une auberge relais (EDOC 047 l.46)', () => {
  const SIENNES = ['fortune/essieu-brise/artisan', 'fortune/artisan'];
  it.each([['auberge', true], ['forgeron', true], ['temple', false]] as const)('au village, %s : le rafistolage payé s’offre (%s)', (service, offert) => {
    arriverAbime({ critiques: ['roues'], sait: [], services: [service] });
    blesser(4);
    expect(SIENNES.map((cle) => offres()[cle])).toEqual(offert ? [null, null] : [undefined, undefined]);
  });

  it('il rafistole l’essieu pour une couronne : le véhicule repart jusqu’à la ville, et l’essieu cède à la fin de l’aventure', () => {
    arriverAbime({ critiques: ['roues'], sait: [], services: ['auberge'] });
    g().reparerEnRoute('char');
    avanceEtapeCascade(g, undefined, () => 'fortune/essieu-brise/artisan');
    expect(etape()).toMatchObject({ worldOwner: true, target: 45 });
    finir({ reparationDeCoque: RATE });
    expect([argent(), roule()]).toEqual([9, false]);
    reparer('fortune/essieu-brise/artisan');
    expect([argent(), roule(), char().criticals?.length]).toEqual([8, true, 1]);
    purgeAdventureEffects(g, banc.setState);
    expect(roule()).toBe(false);
  });

  it('il rend les Blessures ; sans l’argent, il refuse', () => {
    arriverAbime({ sait: [], services: ['forgeron'] });
    blesser(8);
    reparer('fortune/artisan', 45, 5);
    expect([argent(), coque().wounds.max - coque().wounds.current]).toEqual([8, 3]);
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ critiques: ['roues'], sait: [], services: ['auberge'], or: 0 });
    expect(offres()[SIENNES[0]]).toBe('bourseInsuffisante');
  });

  it.each([true, false])('sur une route, auberges : %s', (auberges) => {
    arriverAbime({ critiques: ['roues'], sait: [], auberges, enRoute: () => expect(offres()[SIENNES[0]]).toBe(auberges ? null : undefined) });
  });

  it('un char à vapeur n’a rien à attendre de lui', () => {
    arriverAbime({ ref: AUTOCHAR, critiques: ['roues'], sait: [], services: ['auberge', 'forgeron'] });
    expect(offres()).toEqual({ 'avarie/bielle-grippee/0': 'nonTentable' });
  });

  it('il sait la charpenterie, pas l’ingénierie : un gyrocoptère ne se rafistole que par un ingénieur du groupe', () => {
    arriverAbime({ sait: [], services: ['auberge', 'forgeron'] });
    banc.setState({ possessions: [...g().possessions, { uid: 'aero', ownerId: 'h', nature: 'vehicule', vehicleId: 'gyrocoptere', location: { kind: 'avec-son-proprietaire' }, items: [], wounds: { current: 5, max: 20 } }] as never });
    expect((dossierDuBien(g(), 'h', 'aero')?.reparer?.gestes ?? []).map((x) => x.cle)).toEqual(['fortune']);
  });
});

describe('l’atelier est celui du Métier que le véhicule demande', () => {
  it('au village, le chantier naval a un atelier de charpentier : la patache s’y refait, l’épave du char non', () => {
    arriverAbime({ critiques: ['roues'], services: ['chantier'] });
    expect(offres()).toMatchObject({ 'avarie/essieu-brise/0': null, 'avarie/essieu-brise/artisan': null });
    banc = ouvrirLeBanc();
    avecLesFixtures();
    arriverAbime({ ref: AUTOCHAR, etats: [EPAVE], services: ['chantier'] });
    expect(offres()).toEqual({ [`avarie/${EPAVE}/0`]: 'sansAtelierDAppareil' });
  });

  it('un tank demande un ingénieur : son accès détruit se refait en douze heures, un charpentier n’y peut rien', () => {
    arriverAbime({ ref: TANK, etats: ['acces-detruit'] });
    banc.setState({ party: [hero({ sait: ['charpentier'], outils: ['charpentier'] })] });
    expect(offres()).toMatchObject({ 'avarie/acces-detruit/0': 'nonTentable' });
    banc.setState({ party: [hero({ outils: ['ingenieur'] })] });
    const debut = g().gameTime;
    reparer('avarie/acces-detruit/0');
    expect([pions('acces-detruit'), g().gameTime - debut]).toEqual([0, 720]);
  });
});

describe('à l’écran', () => {
  it('la fiche du véhicule dit chaque réparation, sa durée, son prix ou son refus, et en offre les gestes', () => {
    arriverAbime({ ville: true, critiques: ['roues'], sait: [] });
    blesser(4);
    const lu = garanti(dossierDuBien(g(), 'h', 'char')?.reparer, 'char', 'réparations');
    expect([lu.choix, lu.atelier.map((a) => [a.geste, a.refus?.motif ?? null])]).toEqual([
      { geste: { verbe: 'reparerEnRoute', args: ['char'] }, refus: null },
      [[{ verbe: 'reparerLeNavire', args: ['char'] }, null], [{ verbe: 'reparerParLeGroupe', args: ['char'] }, 'nonTentable']],
    ]);
    const zones = JSON.stringify(zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), { fiche: { porteur: 'h', objet: 'bien/char/etat' } }, null, [])['fiche.objet']);
    for (const mot of ['Essieu brisé', '1 CO', 'Essieu de fixture', '"reparerEnRoute"', '"reparerLeNavire"']) expect(zones).toContain(mot);
  });
});
