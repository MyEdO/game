/**
 * Le banc du voyage en mer : un groupe à bord de la cogue de campagne, sur la carte `carteDeMer`, au calendrier de fixture, et
 * les lectures du journal et de l'étape ouverte que ses suites partagent.
 */
import { garanti } from './lib/garanti';
import { idsDeTest } from './engine/idsDeTest.testkit';
import { beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './noyau/banc.testkit';
import { avecLeCalendrierDeFixture } from './engine/profilsDeVoyageDeTest.testkit';
import { catalogueDeTest, livreDe } from './data/schemas/catalogue/catalogueDeTest.testkit';
import { tousLesHerosDeScenario } from './scenes/test-scenarios/_heros';
import { seedBattleRng } from './noyau/battleRng';
import type { Catalogue } from './data/schemas/catalogue/catalogue';
import { interpolerLEnjeu, texteDeLEnjeu } from './data/schemas/catalogue/enjeux';
import type { Combatant } from './engine/types';
import { emptyScene } from './noyau/monde/scene';
import type { CascadeStep } from './noyau/pendings/cascade';
import { avanceEtapeCascade } from './noyau/cascade.testkit';
import { jetsEnVue } from './noyau/jetsEnVue';
import type { EntreeDuJournal } from './engine/journal';
import type { RegleOptionnelleId } from './engine/policy';
import { poserSurLaCoqueDuTrajet } from './noyau/coqueDuTrajet.testkit';
import { poserLeSiegeMJ } from './noyau/sieges';
import type { NetState } from './noyau/etat';
import { lieuDeTest } from './engine/lieuDeTest.testkit';
import { carteDeMer } from './noyau/carteDeMer.testkit';
import { avecLaPosition } from './noyau/compagnies';
import { moralDeTest } from './engine/moralDeTest.testkit';

/** L'entrée d'une manche de Poursuite en mer (MDG 13 l.353-369). */
export const estMancheEnMer = (e: EntreeDuJournal): boolean => e.sorte === 'compte' && e.compte.flux === 'poursuite' && 'enMer' in e.compte;

/** Le réseau où le siège 1, assis à la table (`siegesDeLaTable`), tient le rôle MJ. */
export const mjAuSiege1 = (net: NetState): NetState => poserLeSiegeMJ({ ...net, seatNames: { ...net.seatNames, 1: 'MJ' } }, 1);

/** La Météo du jour en mer, au journal (MDG 13 l.164). */
export const estLaMeteo = (e: EntreeDuJournal): boolean => e.sorte === 'donnee' && e.detail?.nature === 'meteoEnMer';

/** Les repères d'Orientation que disent `entrees` (MDG 13 l.306-330). */
export const reperesDe = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'reperes' ? [e.detail] : []));

export let banc: Banc;

/** Trois héros à l'Agilité distincte : l'ordre d'Initiative d'un abordage ne demande aucun départage. LDB 13 l.31 */
export const troisHeros = (): Combatant[] => tousLesHerosDeScenario(idsDeTest).slice(0, 3)
  .map((h, i) => ({ ...h, characteristics: { ...h.characteristics, agilite: h.characteristics.agilite + i } }));

export const get = () => banc.getState();

export function poserLaRegle(id: RegleOptionnelleId, valeur: string | number | boolean): void {
  const { catalogue } = get();
  banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), regles: { ...catalogue.composition.regles, [id]: valeur } }));
}

export const permettreLeSuccesDEquipageAZero = (): void => poserLaRegle('equipage-zero-dr-succes', true);

export const set: Banc['setState'] = (e) => banc.setState(e);

/** Pose sur la coque de trajet l'État `id` du péril `perilId`. MDG 13 l.471, l.483 */
export const etatDuPeril = (id: 'echoue' | 'empetre-navire', perilId: string) => poserSurLaCoqueDuTrajet(banc, id, perilId);

export function enjeuDe(etape: CascadeStep['stake']) {
  if (!etape || !('key' in etape)) throw new Error('Enjeu attendu dans le catalogue');
  const contenu = texteDeLEnjeu(etape.key, get().catalogue);
  if (!contenu) throw new Error(`Enjeu inconnu « ${etape.key.kind} »`);
  return { text: interpolerLEnjeu(etape, contenu.texte), foyer: contenu.foyer };
}

type EvenementDeBordDeFixture = Omit<Catalogue['sea-events.json']['boardEvents']['entries'][number], 'consequence'> & { consequence?: unknown };

export function poserLesEvenementsDeBord(entrees: EvenementDeBordDeFixture[]): void {
  const cat = get().catalogue;
  const doc = cat['sea-events.json'];
  banc.recomposer(catalogueDeTest({
    ...livreDe(cat),
    'sea-events.json': { ...doc, boardEvents: { ...doc.boardEvents, entries: entrees as typeof doc.boardEvents.entries } },
  }));
}

export function freshState() {
  seedBattleRng(1); // jour 1 navigable → le Test de Progression se joue
  set({
    party: troisHeros(),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null,
    worldMap: carteDeMer,
    ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
    travelPlan: null,
    travelRecap: null,
    pendingRest: null,
    pendingCascade: null,
    suspendedCascades: [],
    gameTime: 8 * 60, // 08:00 jour 0
    lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] },
    journal: [],
  } as never);
}

export function cataloguesDuJour() {
  const origine = get().catalogue;
  const meteo = garanti(origine['weather.json'], 'weather.json', 'document');
  const navigation = garanti(origine['sea-navigation.json'], 'sea-navigation.json', 'document');
  const source = { book: 'livre-meteo-de-test', page: 1 };
  const ordreA = ['calme-plat', 'legere-brise', 'brise-fraiche', 'vent-modere', 'vent-violent', 'violente-tempete'] as const;
  const ordreB = ['legere-brise', 'calme-plat', 'brise-fraiche', 'vent-violent', 'vent-modere', 'violente-tempete'] as const;
  const composer = (version: 'A' | 'B') => {
    const a = version === 'A';
    const ordre = a ? ordreA : ordreB;
    const mod = a ? 0 : 1;
    const axe = <I extends string>(id: I, label: string) => ({ id, label: `${label} ${version}`, source });
    const cat = catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Météo de test', abbr: 'TEST', langue: 'VF', folder: null }],
      'sea-navigation.json': { ...navigation, vent: {
        ...navigation.vent, windTickThreshold: a ? 1 : 2, windTicksPerDay: a ? 1 : 2,
        roseDesVents: { die: { n: 1, sides: 10 }, entries: [
          { min: 1, max: 6, direction: a ? 'dominant' : 'est', source },
          { min: 7, max: 10, direction: a ? 'nord' : 'sud', source },
        ] },
      } },
      'weather.json': {
        ...meteo,
        saisons: meteo.saisons.map((table) => (table.id !== 'mer-des-griffes' ? table : {
          ...table, die: { n: 1, sides: 10 },
          decalages: { saison: { ete: mod, automne: mod, hiver: mod, printemps: mod }, merChaude: {} },
          entries: [
            { min: 1, max: 6, precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: a ? 'degage' : 'brume' }, vent: { id: 'legere-brise' } },
            { min: 7, max: null, precipitations: { id: 'legeres' }, temperature: { id: a ? 'froide' : 'chaude' }, visibilite: { id: a ? 'brume' : 'degage' }, vent: { id: 'brise-fraiche' } },
          ],
        })),
        temperatures: [axe('mediane', 'Médiane'), a ? axe('froide', 'Froide') : axe('chaude', 'Chaude')],
        precipitations: [axe('aucune', 'Aucune'), axe('legeres', 'Légères')],
        visibilites: [axe('degage', 'Dégagé'), axe('brume', 'Brume')],
        vents: ordre.map((id) => {
          const vent = garanti(meteo.vents.find((v) => v.id === id), id, 'force de vent');
          return { ...vent, ...axe(id, vent.label) };
        }),
      },
    });
    return { version, cat, ordre };
  };
  const a = composer('A');
  return [a, composer('B'), a];
}

export function stepCascade(): void {
  avanceEtapeCascade(get);
}

/** L'étape de cascade ouverte sous le curseur : sa valeur cible de Test étendu et la sorte que `jetsEnVue` en lit. LDB 12 l.174 */
function etendueOuverte(): { cible: number | undefined; sorte: string | undefined } {
  const p = get().pendingCascade!;
  return { cible: p.participants[p.cursor]?.extendedDrTarget, sorte: jetsEnVue(get())[0]?.sorte };
}

/** Joue la cascade active jusqu'à ouvrir l'étape `kind`, et rend `etendueOuverte`. */
export function ouvrirLEtapeEtendue(kind: string): ReturnType<typeof etendueOuverte> | undefined {
  for (let i = 0; i < 80 && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    if (p.participants[p.cursor]?.kind === kind) return etendueOuverte();
    stepCascade();
  }
  return undefined;
}

/** Groupe de prétirés, poste ÉPINGLÉ par index (`shipRole`, le geste du roster) ; Voile aux index
 *  `voile`, aucun autre porteur de Voile ni de Ramer. */
export function equipage(postes: (string | undefined)[], voile: number[]): Combatant[] {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, postes.length).map((h, i) => ({
    ...h,
    ...(postes[i] ? { shipRole: postes[i] } : {}),
    skills: [...h.skills.filter((sk) => sk.id !== 'voile' && sk.id !== 'ramer'), ...(voile.includes(i) ? [{ id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }] : [])],
  }));
  set({ party } as never);
  return party;
}

/** Ouvre un banc neuf avant chaque test, la saison du jour de mer lue au calendrier de fixture (le printemps). */
export function poserLeBancDeMer(): void {
  // La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
  beforeEach(() => {
    banc = ouvrirLeBanc();
    banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
  });
}
