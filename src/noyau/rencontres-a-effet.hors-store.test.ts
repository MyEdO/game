/**
 * LA RENCONTRE D'UN VOYAGE PORTE SA SUITE, ET LE VOYAGE FINIT PAR SA PHASE D'ARRIVÉE (MyEdO/game#4005 ; MyEdO/game#4155) :
 * un trajet à pied sous la règle `voyage-etapes`, joué du départ au lieu d'arrivée, sous les profils et les tables d'Étape de
 * fixture ; puis chaque rangée de rencontre livrée, jouée jusqu'à l'arrivée.
 * EDOC 054 l.3-54 ; EDOC 055 l.11-15 ; LDB 51 l.208-221 ; CRB 076 l.158-213.
 */
import { verserEnBourse } from './bourse.testkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { createHero } from '../engine/character';
import { campaignStart } from '../engine/clock';
import { contractDisease } from '../engine/disease';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import type { Flow } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entreeDeSansObjet } from '../engine/journal';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { bourseBrass } from '../engine/bourse';
import { enJours, MALADIES_DE_TEST, idDeMaladie } from '../engine/maladie.testkit';
import { nomDe } from '../engine/nom';
import { avecLArrivee, avecLesProfils, avecLesTablesDEtape, rangeeDeFixture, TABLES_D_ETAPE, type RangeeDEtape } from '../engine/profilsDeVoyageDeTest.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade, renonceApres } from './cascade.testkit';
import type { WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const [DEPART, ARRIVEE, REGION] = [lieuDeTest('depart'), lieuDeTest('arrivee'), regionDeTest('pays')];
const BOURSE = 5000;
/** Les Rounds au bout desquels le groupe renonce à ce qui lui résiste. */
const ESSAIS = 5;
/** Une table de rencontre de fixture que nul profil ne tire. */
const [RENVOI, AU_CHOIX] = ['renvoi-de-fixture', 'choix-de-fixture'].map((id) => idDeFixtureSousCatalogue('table', id, undefined, catalogueDeTest({})));
let banc: Banc;
let livre: Catalogue;
beforeEach(() => { banc = ouvrirLeBanc(); livre = banc.getState().catalogue; setDesFixes(true); });
afterEach(resetDesFixes);
const get = () => banc.getState();
const lu = (id: string): Combatant => garanti(get().party.find((h) => h.id === id), id, 'héros du banc');
/** Ce qu'a gagné ou perdu la bourse de chacun. */
const gains = () => Object.fromEntries(get().party.map((h) => [h.id, bourseBrass(h) - BOURSE]));

const RIEN: Flow = { kind: 'sequence', etapes: [] };
type Ops = Extract<Extract<Flow, { kind: 'effet' }>['effet'], { type: 'ops' }>;
const ops = (on: Ops['on'], ...liste: Ops['ops']): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const sous = (brass: number): Ops['ops'][number] => ({ op: 'money', montant: { brass } });
const gagner = (brass: number) => ops('heros', sous(brass));

/** Le héros `id`, qui réussit ses Activités à coup sûr : son Succès Impressionnant tire la Rencontre de l'Étape. EDOC 054 l.9 */
const heros = (id: string, plus: Partial<Combatant> = {}): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 1 });
  const aguerri = [{ id: 'perception', characteristic: 'initiative', advances: 60 }, { id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 60 }] as Combatant['skills'];
  return { ...h, id, skills: [...h.skills.filter((k) => !aguerri.some((a) => a.id === k.id)), ...aguerri], travelRole: { activityId: 'approvisionnement' }, ...plus };
};

/** Le catalogue de fixture : chaque table d'Étape porte `consequence` à sa seule rangée, chaque profil de voyage `arrivee`, et la
 *  règle `voyage-etapes`, allumée si `etapes`, `finDuVoyage` à la fin du voyage. */
function catalogueALaRencontre(consequence: Flow, { arrivee, etapes = true, finDuVoyage = RIEN }: { arrivee?: Flow; etapes?: boolean; finDuVoyage?: Flow } = {}): Catalogue {
  const fond = avecLesProfils(livre);
  const documents = livreDe(fond);
  const tables = avecLesTablesDEtape(documents['tables.json'] ?? [], { n: 1, sides: 100 }, () => [{ ...rangeeDeFixture('rencontre-de-fixture'), consequence } as RangeeDEtape]);
  const [modele] = tables.filter((d) => d.id === TABLES_D_ETAPE[0]);
  const horsProfil = (id: string, suite: Flow) => ({ ...modele, id, entries: [{ ...rangeeDeFixture(`${id}-rangee`), ops: [], consequence: suite }] });
  return avecLArrivee(catalogueDeTest({
    ...documents, regles: { ...documents.regles, 'voyage-etapes': etapes },
    'reglesOptionnelles.json': (documents['reglesOptionnelles.json'] ?? []).map((r) => (r.id === 'voyage-etapes' ? { ...r, effects: [{ trigger: 'onFinDuVoyage', on: 'soi', flow: finDuVoyage }] } : r)),
    'tables.json': [...tables, horsProfil(RENVOI, gagner(7)), horsProfil(AU_CHOIX, { kind: 'choix', invite: 'Prendre ?', options: [{ id: 'oui', label: 'Oui', flow: gagner(9) }, { id: 'non', label: 'Non' }] })],
  } as never), arrivee as never);
}

/** `puis` : le catalogue du trajet dès sa deuxième Étape ouverte. */
interface Trajet { catalogue: Catalogue; puis?: Catalogue; groupe?: Combatant[]; km?: number; etapes?: number; bourg?: boolean; option?: 'premiere' | 'derniere'; de?: number }
/** Joue le trajet du départ au lieu d'arrivée, chaque Test au dé `de`, chaque choix à sa `option`, ce qui résiste à `ESSAIS` Rounds abandonné ; rend les options des choix
 *  offerts. */
function voyager({ catalogue, puis, groupe = [heros('anna'), heros('bert')], km = 20, etapes = 1, bourg, option = 'premiere', de = 5 }: Trajet): string[] {
  banc.recomposer(catalogue);
  seedBattleRng(7);
  const scene = (id: string) => ({ ...emptyScene('scene-test', 10, 10), id, label: id });
  const worldMap = {
    id: 'c', label: 'c', regions: [{ id: REGION, label: 'Pays' }],
    places: [
      { id: DEPART, label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' }, region: { id: REGION } },
      { id: ARRIVEE, label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' }, region: { id: REGION }, ...(bourg ? { taille: 2 } : {}) },
    ],
    routes: [{ id: 'r1', a: { id: DEPART }, b: { id: ARRIVEE }, km, modes: ['pied'], perilDie: 0, region: { id: REGION }, etapes, provenances: { etapes: { maison: 'Banc.' } } }],
  } as unknown as WorldMap;
  banc.setState({ party: groupe, travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes: [scene('lieu-a'), scene('lieu-b')], entryId: 'lieu-a', worldMap, projet: null } as never);
  banc.setState({ gameTime: campaignStart() });
  for (const h of groupe) verserEnBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: BOURSE });
  const choix: string[] = [];
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  for (let i = 0; i < 300 && (get().travelPlan || get().pendingCascade); i++) {
    if (puis && (get().travelPlan?.etapesOuvertes ?? 0) > 1 && get().catalogue !== puis) banc.recomposer(puis);
    if (renonceApres(get, ESSAIS)) continue;
    if (get().pendingCascade) {
      avanceEtapeCascade(get, (e) => (e.table || e.de ? undefined : de), (e) => {
        const cles = (e.options ?? []).map((o) => o.key);
        choix.push(cles.join('|'));
        return option === 'premiere' ? cles[0] : cles[cles.length - 1];
      });
    } else if (get().pendingRest) get().fenetreValider('repos');
    else banc.reprendreTout();
  }
  expect([get().travelPlan, get().pendingCascade, get().battle], 'le trajet arrive').toEqual([null, null, null]);
  return choix;
}

describe('la suite d’une Rencontre lit son voyage (MyEdO/game#4005)', () => {
  it('la dernière Étape se distingue des autres ; EDOC 054 l.51', () => {
    voyager({ catalogue: catalogueALaRencontre({ kind: 'si', condition: { kind: 'derniereEtape' }, alors: gagner(1), sinon: gagner(100) }), etapes: 3, km: 120 });
    expect(gains()).toEqual({ anna: 201, bert: 0 });
  });

  it.each([['approvisionnement', 1], ['rester-aux-aguets', 100]])('l’Activité menée dans l’Étape se lit chez tout le groupe : %s ; EDOC 054 l.49', (activityId, gain) => {
    const suite: Flow = { kind: 'si', condition: { kind: 'activiteDEtape', activite: { id: 'approvisionnement' } }, alors: gagner(1), sinon: gagner(100) };
    voyager({ catalogue: catalogueALaRencontre(suite), groupe: [heros('anna', { travelRole: { activityId: 'rester-aux-aguets' } }), heros('bert', { travelRole: { activityId } })] });
    expect(gains()).toEqual({ anna: gain, bert: 0 });
  });

  it('la rangée d’une table de rencontre, jouée par renvoi, l’est une fois pour la compagnie, son choix compris ; LDB 51 l.214, l.221', () => {
    voyager({ catalogue: catalogueALaRencontre(ops('groupe', { op: 'rangeeDeTable', table: { id: RENVOI }, value: 1 } as never)) });
    const parRenvoi = gains();
    const choix = voyager({ catalogue: catalogueALaRencontre(ops('groupe', { op: 'rangeeDeTable', table: { id: AU_CHOIX }, value: 1 } as never)) });
    expect([parRenvoi, gains(), choix.filter((c) => c === 'oui|non')]).toEqual([{ anna: 7, bert: 0 }, { anna: 9, bert: 0 }, ['oui|non']]);
  });

  it('la rumeur va à l’oreille de qui la porte ; EDOC 054 l.17', () => {
    voyager({ catalogue: catalogueALaRencontre(ops('heros', { op: 'rumeur' })) });
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toMatchObject([entreeDeSansObjet(nomDe(lu('anna')), { motif: 'sansRumeurNeuve' })]);
  });
});

describe('la Phase d’arrivée (MyEdO/game#4155)', () => {
  it('ce qui attendait la fin du voyage s’y joue, puis l’arrivée du profil ; sans la règle « Voyage par Étapes », le profil se tait ; EDOC 055 l.15', () => {
    const enSuspens = ops('groupe', { op: 'effetsDeclenches', effet: 'recommandation', sansEcheance: true, effects: [{ trigger: 'onFinDuVoyage', on: 'soi', flow: ops('target', { op: 'leverLEffetDurable', effet: 'recommandation' }, sous(10)) }] } as never);
    voyager({ catalogue: catalogueALaRencontre(enSuspens, { arrivee: gagner(1) }), etapes: 1 });
    const parEtapes = gains();
    voyager({ catalogue: catalogueALaRencontre(RIEN, { arrivee: gagner(1), etapes: false }) });
    expect([parEtapes, gains()]).toEqual([{ anna: 11, bert: 10 }, { anna: 0, bert: 0 }]);
  });

  it.each([[true, true, 5], [false, true, 0], [true, false, 0]])('l’effet de fin de voyage de la règle, dans une agglomération (%s), par Étapes (%s), ne touche que l’Exténué ; EDOC 055 l.11', (bourg, etapes, gain) => {
    const finDuVoyage: Flow = { kind: 'si', condition: { kind: 'all', of: [{ kind: 'compare', subject: { who: 'target', etat: 'extenue' }, op: '>=', value: 1 }, { kind: 'agglomeration' }] }, alors: ops('target', sous(5)), sinon: RIEN };
    voyager({ catalogue: catalogueALaRencontre(RIEN, { etapes, finDuVoyage }), groupe: [heros('anna', { conditions: [{ id: 'extenue', value: 1 }] as never }), heros('bert')], bourg });
    expect(gains()).toEqual({ anna: gain, bert: 0 });
  });

  it('la maladie prise en route s’y déclare, celle du départ non ; EDOC 055 l.13', () => {
    const verole = () => contractDisease('verole-de-test', { incubation: enJours(300), duration: enJours(5) })!;
    voyager({ catalogue: catalogueALaRencontre(ops('heros', { op: 'contractDisease', disease: { id: idDeMaladie('verole-de-test') } })), groupe: [heros('anna'), heros('bert', { diseases: [verole()] })] });
    expect(get().party.map((h) => h.diseases?.map((d) => d.phase))).toEqual([['active'], ['incubation']]);
  });
});

describe('chaque rangée de rencontre livrée se joue jusqu’à l’arrivée (MyEdO/game#4005)', () => {
  it.each([['premiere', 100], ['derniere', 5]] as const)('à sa %s option, les Tests au dé %i', (option, de) => {
    const rangees = livre['tables.json'].flatMap((t) => (t.kind === 'tiree' && t.nature === 'rencontre' ? t.entries.map((r) => ({ table: t.id, value: r.min ?? 1 })) : []));
    expect(rangees.length, 'prémisse : des rangées à jouer').toBeGreaterThan(0);
    const calme = catalogueALaRencontre(RIEN);
    const enPanne = rangees.flatMap(({ table, value }) => {
      const catalogue = catalogueALaRencontre(ops('groupe', { op: 'rangeeDeTable', table: { id: table }, value } as never));
      try { voyager({ catalogue, puis: calme, option, de }); return []; } catch (e) { return [`${table} ${value} : ${String(e).slice(0, 300)}`]; }
    });
    expect(enPanne).toEqual([]);
  }, 120_000);
});
