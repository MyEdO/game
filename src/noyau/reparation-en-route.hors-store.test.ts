/** Réparer un appareil, en route (EER 014 l.115 ; DPG 28 l.25) et au chantier d'une ville (EDOC 047 l.42-46), joué par le geste du groupe,
 *  dés posés à la fenêtre. */
import { etatsEnPuces } from '../hote/etatsEnPuces';
import { franchirLesEtapesSansSiege } from './piloteDeCascade';
import { programmerUnDocument } from './documentProgramme.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Id } from '../data/schemas/grammaire/ref';
import { createHero, skillCharacteristicById } from '../engine/character';
import { MINUTES_PER_DAY } from '../engine/clock';
import { materielDeBord } from '../engine/feuDeCoque';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avarieDeLaPropulsion, plafondEnVigueur } from '../engine/shipCritical';
import type { Combatant, SkillInstance } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { garanti } from '../lib/garanti';
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, type PoseDe } from './cascade.testkit';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import type { CampaignVessel } from './etat';
import { lieuEnVue } from './lieuEnVue';
import { buildScene } from './mapSpec';
import { navireVise } from './navireOps';
import { devisDAvitaillement } from './portFlow';
import { refusDeReparerEnRoute } from './reparationEnRoute';
import { totalDesBourses } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { purgeAdventureEffects } from './entretien/horloge';
import type { WorldMap } from './worldMap';
import { poserLInventaire } from '../engine/items/pose';

const [A, B] = ['A', 'B'].map(lieuDeTest);
const LOT = 'lot-de-materiaux-d-aeronef' as Id<'trapping'>;
const OUTILS = 'outils-professionnels-ingenieur';
const REUSSI = 1;
const RATE = 99;

let banc: Banc;
const get = () => banc.getState();
const coque = (): Combatant => garanti(navireVise(get()), 'aéronef', 'coque').coque;
const restants = () => materielDeBord(coque(), get().catalogue).find((m) => m.objet === LOT)?.restants;
const plafond = () => plafondEnVigueur(coque(), get().catalogue);
const vitesse = () => avarieDeLaPropulsion(garanti(entreeDe('propulsions', 'turbine-aeronautique', get().catalogue), 'turbine', 'propulsion') as never, coque(), get().catalogue).facteur;
const etape = () => garanti(get().pendingCascade, 'réparation', 'séquence').participants[get().pendingCascade!.cursor];

function heros(i: number, outils: boolean): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: ['Anton', 'Berta', 'Clara'][i], motivation: 'explorer', seed: 20 + i, id: `aero-${i}` });
  const apprend = (id: string, spec: string) => h.skills.push({ id, spec, characteristic: skillCharacteristicById(id), advances: 60 } as SkillInstance);
  if (i < 2) { apprend('voile', 'aeronef'); apprend('savoir', 'ingenierie'); }
  if (i === 0) apprend('metier', 'ingenieur');
  if (outils && i === 0) poserLInventaire(h, [...(h.items ?? []), garanti(itemFromTrappingById(OUTILS, idsDeTest), OUTILS, 'outils')]);
  return h;
}

/** Le groupe et son appareil posés en A, Anton ingénieur. */
function poses({ outils = true, navire = 'dirigeable-moyen', taille = 3 } = {}): void {
  banc = ouvrirLeBanc();
  mettreLeMJ(banc);
  get().fixerLeGroupe([0, 1, 2].map((i) => heros(i, outils)));
  const aire = (id: string) => buildScene({ id, label: id, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });
  const worldMap = {
    id: 'm', label: 'Le ciel',
    places: [{ id: A, label: 'Altdorf', taille, richesse: 3, pos: { x: 0, y: 0 }, scene: { id: 'aire-a' } }, { id: B, label: 'Nuln', pos: { x: 90, y: 0 }, scene: { id: 'aire-b' } }],
    routes: [{ id: 'r-ciel', a: { id: A }, b: { id: B }, km: 900, modes: ['dirigeable-moyen'], voie: { id: 'aerien' }, perilDie: 0 }],
  } as unknown as WorldMap;
  get().chargerLeProjet({ scenes: [aire('aire-a'), aire('aire-b')], entryId: 'aire-a', worldMap, projet: null });
  const vessel: CampaignVessel = { uid: 'aeronef-1', vehicleId: navire, jauges: {}, escale: A, cargo: [{ uid: 'soute', cargoId: 'charbon', enc: 80, basePriceGold: 1 }] };
  banc.setState({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], gameTime: MINUTES_PER_DAY + 5 * 60, vessel });
}
const abimer = (...lieux: string[]) => subirLesCritiques(banc, { file: lieux.map((id) => ({ id })) }, { altitude: 5 });
const cle = (rang = 0) => garanti(get().vessel?.criticals?.[rang], 'registre', 'Critique');

/** Choisit `option`, puis joue le Test au dé `de` et le dé des Blessures à `blessures`. */
function repare(option: string, de: number, blessures = 6): void {
  if (!get().pendingCascade) get().reparerEnRoute();
  expect(etape().kind).toBe('choixDeReparation');
  avanceEtapeCascade(get, undefined, () => option);
  const poser: PoseDe = (e) => (e.kind === 'blessuresRafistolees' ? blessures : e.kind === 'reparationDeCoque' ? de : undefined);
  while (get().pendingCascade && ['reparationDeCoque', 'blessuresRafistolees'].includes(etape().kind)) avanceEtapeCascade(get, poser);
}
const finir = () => { if (get().pendingCascade) draineCascade(get, 20); };

beforeEach(() => poses());

describe('réparer un Critique avec les matériaux du bord (EER 014 l.115)', () => {
  it('réussi : le Critique sort du registre, un lot et quinze minutes y passent, le plafond et la vitesse sont rendus', () => {
    const neuf = [plafond(), vitesse()];
    abimer('ballon', 'moteur');
    expect([plafond() < neuf[0], vitesse()]).toEqual([true, 0.75]);
    const debut = get().gameTime;
    repare(`critique/${cle()}`, REUSSI);
    expect([get().vessel!.criticals!.length, restants(), get().gameTime - debut, plafond(), vitesse()]).toEqual([1, 2, 15, neuf[0], 0.75]);
    repare(`critique/${cle()}`, REUSSI);
    expect([get().vessel!.criticals, restants(), vitesse(), get().pendingCascade]).toEqual([[], 1, neuf[1], null]);
  });

  it('le Test est Difficile, et le choix dit son temps et les lots restants', () => {
    abimer('ballon');
    get().reparerEnRoute();
    expect(etape().options?.[0].detail).toBe('Métier (Ingénieur), Difficile (−20). 15 minutes. Réussi, un lot sur 3 est usé');
    avanceEtapeCascade(get, undefined, () => `critique/${cle()}`);
    expect([etape().difficulty, etape().actorId]).toEqual(['difficile', 'aero-0']);
  });

  it('raté : ni lot ni Critique en moins, les quinze minutes passent, et l’ouvrage se reprend', () => {
    abimer('ballon');
    const debut = get().gameTime;
    repare(`critique/${cle()}`, RATE);
    expect([get().vessel!.criticals!.length, restants(), get().gameTime - debut, etape().kind]).toEqual([1, 3, 15, 'choixDeReparation']);
  });

  it('le document que ses quinze minutes ouvrent retient la réparation jusqu’à sa fermeture (#4987)', () => {
    abimer('ballon');
    programmerUnDocument(banc, 10);
    const [debut, critique] = [get().gameTime, cle()];
    repare(`critique/${critique}`, REUSSI);
    expect([!!get().document, get().vessel!.criticals, restants(), get().gameTime - debut]).toEqual([true, [critique], 3, 15]);
    get().fenetreFermer('document');
    franchirLesEtapesSansSiege(get, banc.setState);
    expect([get().vessel!.criticals, restants(), get().gameTime - debut, get().pendingCascade]).toEqual([[], 2, 15, null]);
  });

  it('les trois lots usés, le geste se refuse ; un lot se rachète là où l’on commerce', () => {
    abimer('moteur', 'moteur', 'moteur', 'ballon');
    for (let i = 0; i < 3; i++) repare(`critique/${cle()}`, REUSSI);
    expect([restants(), etape().options?.[0].refus]).toEqual([0, { motif: 'sansMaterielDeBord', objet: { id: LOT } }]);
    finir();
    expect(devisDAvitaillement(get(), {}, 0).materiel).toMatchObject([{ id: LOT, max: 3 }]);
  });

  it('un gyrocoptère n’a pas de matériaux : seule la réparation de fortune s’offre', () => {
    poses({ navire: 'gyrocoptere' });
    abimer('moteur');
    get().reparerEnRoute();
    expect(etape().options?.map((o) => o.key)).toEqual([`fortune/${cle()}`, 'terminer']);
  });
});

describe('la réparation de fortune (DPG 28 l.25)', () => {
  it('un Critique rafistolé reste au registre sans effet, dit à la fiche, et revient à la fin de l’aventure', () => {
    const neuf = [plafond(), vitesse()];
    abimer('ballon', 'moteur');
    const abime = [plafond(), vitesse()];
    const registre = get().vessel!.criticals;
    repare(`fortune/${cle(0)}`, REUSSI);
    repare(`fortune/${cle(1)}`, REUSSI);
    finir();
    expect([get().vessel!.criticals!.length, restants(), plafond(), vitesse()]).toEqual([2, 3, ...neuf]);
    expect(etatsEnPuces(coque(), get().catalogue).filter((p) => p.id.startsWith('etat/critique')).map((p) => [p.libelle.endsWith(', rafistolé'), p.ton])).toEqual([[true, 'neutre'], [true, 'neutre']]);
    purgeAdventureEffects(get, banc.setState);
    expect([get().vessel!.criticals, plafond(), vitesse()]).toEqual([registre, ...abime]);
    expect(get().journal.filter((e) => e.sorte === 'critiqueDeNavire')).toHaveLength(2);
  });

  it('le Critique qui revient repose son État sur l’appareil', () => {
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), regles: catalogue.composition.regles, 'critiques-de-coque.json': (livreDe(catalogue)['critiques-de-coque.json'] as readonly { id: string; entries: object[] }[]).map((d) =>
      (d.id === 'aeronef-moteur' ? { ...d, entries: d.entries.map((e) => ({ ...e, ops: [{ op: 'condition', id: { id: 'vehicule-hors-d-usage' }, value: 1 }] })) } : d)) } as never));
    const pions = () => [stacks(coque(), 'vehicule-hors-d-usage', get().catalogue), get().vessel!.conditions?.map((c) => c.id)];
    abimer('moteur');
    expect(pions()).toEqual([1, ['vehicule-hors-d-usage']]);
    repare(`fortune/${cle()}`, REUSSI);
    finir();
    expect(pions()).toEqual([0, undefined]);
    purgeAdventureEffects(get, banc.setState);
    expect(pions()).toEqual([1, ['vehicule-hors-d-usage']]);
  });

  it('1d10 plus les DR de Blessures, perdues de nouveau à la fin de l’aventure, jamais sous 0', () => {
    const max = coque().wounds.max;
    const a = (current: number) => banc.setState({ vessel: { ...get().vessel!, wounds: { current, max } } });
    a(max - 15);
    get().reparerEnRoute();
    avanceEtapeCascade(get, undefined, () => 'fortune');
    expect(etape().difficulty).toBe('complexe');
    avanceEtapeCascade(get, () => 21);
    const { mod } = garanti(etape().de, 'blessures', 'dé');
    expect(mod).toBeGreaterThan(0);
    avanceEtapeCascade(get, () => 4);
    finir();
    expect([get().vessel!.wounds!.current, get().vessel!.blessuresRafistolees]).toEqual([max - 15 + 4 + mod!, 4 + mod!]);
    purgeAdventureEffects(get, banc.setState);
    expect([get().vessel!.wounds!.current, get().vessel!.blessuresRafistolees]).toEqual([max - 15, undefined]);
    banc.setState({ vessel: { ...get().vessel!, blessuresRafistolees: 9, wounds: { current: 5, max } } });
    purgeAdventureEffects(get, banc.setState);
    expect(get().vessel!.wounds!.current).toBe(0);
  });

  it('à une Blessure du compte, seule la Blessure rendue est comptée', () => {
    const max = coque().wounds.max;
    banc.setState({ vessel: { ...get().vessel!, wounds: { current: max - 1, max } } });
    repare('fortune', REUSSI);
    expect([get().vessel!.wounds!.current, get().vessel!.blessuresRafistolees]).toEqual([max, 1]);
  });
});

describe('qui répare, et où', () => {
  it('sans les outils du Métier, ou sans rien d’abîmé, le geste se refuse', () => {
    expect(refusDeReparerEnRoute(get())).toEqual({ motif: 'hullIntact' });
    poses({ outils: false });
    abimer('ballon');
    expect(refusDeReparerEnRoute(get())).toEqual({ motif: 'sansOutils', qui: 'Anton', metier: { id: 'metier', spec: 'ingenieur' } });
    get().reparerEnRoute();
    expect(get().pendingCascade).toBeNull();
  });

  it('l’écran du lieu où l’appareil est posé offre de le réparer', () => {
    abimer('ballon');
    get().ouvrirLeLieu();
    const service = lieuEnVue(get())?.services.find((s) => s.id === 'reparation-en-route');
    expect(service?.gestes).toMatchObject([{ geste: { verbe: 'reparerEnRoute' }, refus: null }]);
  });

  it('en vol, le groupe répare avant la halte ; le lot usé l’est aussi sur la coque du trajet', () => {
    get().partirEnVoyage('r-ciel', 'dirigeable-moyen', { cadence: 'jourParJour' });
    const poser: PoseDe = (e) => (e.target != null ? 3 : e.table ? 5 : undefined);
    draineCascade(get, 200, poser);
    expect(garanti(get().pendingRest, 'halte', 'repos').travelHalt).toBe(true);
    abimer('ballon');
    const abime = plafond();
    get().fenetreValider('repos');
    avanceJusquAuGenre(get, 'choixDeReparation', poser);
    expect([get().travelPlan!.air!.altitude > 0, get().pendingRest]).toEqual([true, null]);
    repare(`critique/${cle()}`, REUSSI);
    finir();
    expect(plafond()).toBeGreaterThan(abime);
    expect([get().travelPlan!.vehicle!.critEntriesSuffered, get().travelPlan!.vehicle!.materielUse, get().vessel!.materielUse]).toEqual([[], { [LOT]: 1 }, { [LOT]: 1 }]);
    expect(get().pendingRest?.travelHalt).toBe(true);
  });
});

describe('le chantier d’une ville répare pour de bon (EDOC 047 l.42-46)', () => {
  const VERBES = ['reparerLeNavire', 'reparerParLeGroupe'] as const;
  const or = () => totalDesBourses(get().party).gold;
  const max = () => coque().wounds.max;
  const blesser = (perdues: number, blessuresRafistolees?: number) =>
    banc.setState({ vessel: { ...get().vessel!, wounds: { current: max() - perdues, max: max() }, blessuresRafistolees } });
  const services = () => { get().ouvrirLeLieu(); return garanti(lieuEnVue(get()), 'lieu', 'écran').services; };
  const riche = () => verserEnBourse(get, banc.setState, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
  /** Joue le Test au dé `de`, puis le dé des Blessures à `face` ; rend le modificateur de ce dé. */
  function ouvrage(verbe: typeof VERBES[number], de: number, face = 4): number {
    get()[verbe]();
    expect(etape().kind).toBe('reparation-permanente');
    avanceEtapeCascade(get, () => de);
    if (!get().pendingCascade) return 0;
    expect(etape().kind).toBe('reparation-permanente-degats');
    const { mod } = garanti(etape().de, 'blessures', 'dé');
    avanceEtapeCascade(get, () => face);
    finir();
    return mod!;
  }

  it('l’artisan rend 1d10 plus les DR et les Critiques en une heure, à une couronne la Blessure', () => {
    riche();
    abimer('ballon', 'moteur');
    blesser(15);
    const [bourse, debut] = [or(), get().gameTime];
    get().reparerLeNavire();
    expect(etape()).toMatchObject({ worldOwner: true, target: 65, teste: { skill: { id: 'metier', spec: 'ingenieur' } }, stake: { values: { tarif: 1, minutes: 60, plafond: 15 } } });
    banc.setState({ pendingCascade: null });
    const dr = ouvrage('reparerLeNavire', 21);
    expect(dr).toBeGreaterThan(0);
    expect([coque().wounds.current, get().vessel!.criticals, bourse - or(), get().gameTime - debut]).toEqual([max() - 15 + 4 + dr, [], 4 + dr, 60]);
  });

  it('raté, l’heure passe sans rien rendre ni coûter', () => {
    riche();
    abimer('ballon');
    blesser(15);
    const [bourse, debut, registre] = [or(), get().gameTime, get().vessel!.criticals];
    ouvrage('reparerLeNavire', RATE);
    expect([coque().wounds.current, get().vessel!.criticals, or(), get().gameTime - debut, get().pendingCascade]).toEqual([max() - 15, registre, bourse, 60, null]);
  });

  it('l’Ingénieur du groupe s’en charge sans payer ni user un lot, l’atelier fournissant les outils', () => {
    poses({ outils: false, navire: 'gyrocoptere' });
    riche();
    abimer('moteur');
    const bourse = or();
    get().reparerParLeGroupe();
    expect(etape()).toMatchObject({ actorId: 'aero-0', teste: { skill: { id: 'metier', spec: 'ingenieur' } } });
    banc.setState({ pendingCascade: null });
    ouvrage('reparerParLeGroupe', REUSSI);
    expect([get().vessel!.criticals, or()]).toEqual([[], bourse]);
  });

  it('sans Ingénieur dans le groupe, seul l’artisan répare', () => {
    blesser(5);
    banc.setState({ party: get().party.slice(1) });
    riche();
    expect(services().find((x) => x.id === 'chantier')?.gestes.map((g) => [g.id, g.refus?.motif])).toEqual([['constructeur', undefined], ['groupe', 'nonTentable']]);
  });

  it('un village n’a pas de chantier ; la ville l’offre à côté de la réparation en route, chacun son verbe', () => {
    poses({ taille: 1 });
    abimer('ballon');
    expect(services().map((x) => x.id)).toEqual(['reparation-en-route']);
    for (const verbe of VERBES) {
      get()[verbe]();
      expect([get().refus?.raison, get().pendingCascade]).toEqual([{ motif: 'sansAtelierDAppareil' }, null]);
    }
    poses();
    abimer('ballon');
    const offerts = services();
    expect(offerts.map((x) => [x.id, ...x.gestes.map((g) => g.geste.verbe)])).toEqual([['chantier', ...VERBES], ['reparation-en-route', 'reparerEnRoute']]);
    expect([new Set(offerts.map((x) => x.nom)).size, new Set(offerts.flatMap((x) => x.gestes.map((g) => g.libelle))).size]).toEqual([2, 3]);
  });

  it('une coque pleine mais rafistolée se répare : ni ses Blessures ni ses Critiques ne reviennent à la fin de l’aventure', () => {
    abimer('ballon');
    blesser(0, 4);
    repare(`fortune/${cle()}`, REUSSI);
    finir();
    expect(coque().wounds.current).toBe(max());
    ouvrage('reparerParLeGroupe', REUSSI);
    purgeAdventureEffects(get, banc.setState);
    expect([get().vessel!.wounds!.current, get().vessel!.criticals, get().vessel!.blessuresRafistolees]).toEqual([max(), [], undefined]);
  });

  it('les Blessures perdues se réparent d’abord, puis les rafistolées, chacune au même prix', () => {
    riche();
    blesser(2, 15);
    const bourse = or();
    const rendues = 4 + ouvrage('reparerLeNavire', 21);
    expect([coque().wounds.current, get().vessel!.blessuresRafistolees, bourse - or()]).toEqual([max(), 17 - rendues, rendues]);
  });

  it('coque pleine et Critique au registre, le chantier s’offre et ne coûte rien ; intacte, il se refuse', () => {
    get().reparerLeNavire();
    expect(get().refus?.raison).toEqual({ motif: 'aucuneBlessureARestaurer' });
    abimer('ballon');
    blesser(0);
    const bourse = or();
    ouvrage('reparerLeNavire', REUSSI);
    expect([get().vessel!.criticals, or()]).toEqual([[], bourse]);
  });
});
