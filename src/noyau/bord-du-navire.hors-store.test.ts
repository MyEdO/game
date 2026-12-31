/**
 * LE GROUPE À BORD DE SON NAVIRE (MyEdO/game#5155) : en route sur l'eau il se tient dans la scène de son navire, parmi l'équipage
 * embauché, chacun à sa fiche : le chirurgien y veille les malades (MyEdO/game#5150), un membre tiré au sort y subit toute la feuille
 * d'un événement, et tous défendent le pont à l'abordage. LDB 09 l.265 ; MDG 65 l.68 ; MDG 77 l.11-20 ; MDG 79 l.56-89
 */
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';
import { isOutOfAction } from '../engine/poseDesEtats';
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { desDuTest } from '../engine/dice.testkit';
import { faitsDe } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { maladieAuxDes } from '../engine/maladie.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { isInanimate } from '../engine/structures';
import { rangeeDeVoyage } from '../engine/travelTables';
import { lotsDeCale } from '../engine/caleDeTest.testkit';
import type { Combatant } from '../engine/types';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { garanti } from '../lib/garanti';
import { planEnMer } from './aubeDeVoyage.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { estAmarree } from './grappins';
import { applyEffects, runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { CampaignVessel } from './etat';
import { inBattleId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { auContact } from './monde/footprint';
import { pathTo } from './monde/path';
import { registerScene } from './monde/registreDesScenes';
import { groupesDesPresents } from './personneChoisie';
import { heightAt } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { ficheDuPnjDeScene, veilleursDeLaScene } from './monde/sceneNpc';
import { blessuresDuBord, estDuBord, gensDuBord, idDeLaSceneDuBord, nombreDInscrits } from './registresDuBord';
import { finalizePortArrivalTo } from './voyageEnMer/journee';
import { pontPrincipal } from './voyageEnMer/bord';
import type { WorldMap } from './worldMap';

const carte: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};
const quai = (id: string) => ({ ...emptyScene(id, 4, 4), label: id });
const navire = (reste: Partial<CampaignVessel> = {}): CampaignVessel => ({
  uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }], ...reste,
});

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const vague = () => regle('abordage-taille-de-vague', get().catalogue);

function auPort(vessel: CampaignVessel = navire(), regles: Parameters<typeof catalogueDuBanc>[0] = {}): void {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(regles) });
  seedBattleRng(1);
  for (const id of ['port-a', 'port-b']) registerScene(quai(id), get().catalogue);
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3), battle: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
    travelPlan: null, pendingCascade: null, suspendedCascades: [], flags: {}, journal: [], mode: 'exploration',
    vessel: { ...vessel, provisions: lotsDeCale({ 'ration-biscuits-de-mer': 2000 }, get().gameTime) },
  });
  get().quitterLaScene('port-a');
}
const appareiller = (opts: Parameters<ReturnType<typeof get>['partirEnVoyage']>[2] = { cadence: 'jourParJour' }) => get().partirEnVoyage('r1', 'mer', opts);
/** Le nom d'un rôle de l'équipage au catalogue. */
const role = (id: string) => garanti(entreeDe('crewRoles', id, get().catalogue), id, 'rôle').label;
const aBord = () => get().scene!.entities.filter((e) => estDuBord(e.id));
const consequence = (id: string): Flow => garanti(rangeeDeVoyage('bord', id, get().catalogue)?.consequence, id, 'conséquence');
/** Les effets d'une feuille qui visent un membre du bord au hasard. */
const effetsDe = (o: unknown): Effect[] => (o && typeof o === 'object'
  ? [...((o as { on?: string }).on === 'membreAuHasard' ? [o as Effect] : []), ...Object.values(o).flatMap(effetsDe)]
  : []);
/** En mer un jour ordinaire, sans séquence en cours, dans la scène du navire. */
function auLarge(vessel?: CampaignVessel, regles?: Parameters<typeof catalogueDuBanc>[0]): void {
  auPort(vessel, regles);
  appareiller();
  set({ pendingCascade: null, suspendedCascades: [], travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })! });
}

describe('la scène du trajet est celle du navire (#5155)', () => {
  beforeEach(() => auPort());

  it('le groupe embarque au départ : la scène est celle du navire, l’équipage y a ses fiches, le groupe se tient sur son pont', () => {
    expect(aBord()).toEqual([]);
    const depart = get().gameTime;
    appareiller();
    const { scene, vessel, catalogue, partyPos, enSceneDepuis } = get();
    expect(scene!.id).toBe(idDeLaSceneDuBord(vessel!));
    expect(enSceneDepuis).toBe(depart);
    expect(pontPrincipal(scene!, 'navire', catalogue)).toContainEqual(expect.objectContaining({ x: partyPos.x, y: partyPos.y, z: partyPos.z ?? 0 }));
    expect(aBord().length).toBe(15);
    for (const e of aBord()) expect(ficheDuPnjDeScene(get(), e.id, null), e.id).toMatchObject({ id: e.id, label: role('mousse') });
    const cases = aBord().map((e) => `${e.pos.x},${e.pos.y},${e.z ?? 0}`);
    expect(new Set(cases).size, 'chacun sa case').toBe(cases.length);
  });

  it('en rade du port d’arrivée, « Explorer » mène à la scène de ce port, sans personne du bord', () => {
    appareiller();
    set({ pendingCascade: null, suspendedCascades: [], travelPlan: null });
    finalizePortArrivalTo(get, set, garanti(carte.places[1], 'B', 'port'), true);
    draineCascade(get);
    expect([positionDuGroupe(get())?.lieu, get().enSceneDepuis, get().lieuOuvert]).toEqual(['B', null, true]);
    get().fenetreFermer('ecranDuLieu');
    expect(get().scene!.id).toBe('port-b');
    expect(aBord()).toEqual([]);
  });

  it('un marin embauché ou perdu en route entre dans la scène ou en sort ; les autres gardent leur case', () => {
    appareiller();
    const avant = new Map(aBord().map((e) => [e.id, e.pos]));
    set((s) => ({ vessel: { ...s.vessel!, crew: [{ role: 'mousse', count: 14 }, { role: 'timonier', count: 1 }] } }));
    const noms = aBord().map((e) => ficheDuPnjDeScene(get(), e.id, null)!.label);
    expect([noms.length, noms.filter((n) => n === role('mousse')).length]).toEqual([15, 14]);
    for (const e of aBord()) if (avant.has(e.id)) expect(e.pos).toEqual(avant.get(e.id));
  });

  it('la partie sauvée en route se recharge à bord, chacun à sa case', () => {
    appareiller();
    set({ pendingCascade: null, suspendedCascades: [] });
    const avant = aBord();
    chargerSurLeBanc(banc, sauverLeBanc(banc), get().catalogue);
    expect(get().scene!.id).toBe(idDeLaSceneDuBord(get().vessel!));
    expect(aBord()).toEqual(avant);
    expect(ficheDuPnjDeScene(get(), avant[0].id, null)).toBeDefined();
  });

  it('rebaptisé et amélioré au port sans que le groupe l’ait quitté, le navire repart tel qu’il est', () => {
    appareiller();
    set((s) => ({ pendingCascade: null, suspendedCascades: [], travelPlan: null, enSceneDepuis: null, ...avecLaPosition(s, { lieu: lieuDeTest('A') }), vessel: { ...s.vessel!, label: 'La Mouette', upgrades: [{ id: 'lissage' }] } }));
    const depart = get().gameTime;
    appareiller();
    expect(get().scene!.entities.find((e) => e.id === 'navire')).toMatchObject({ label: 'La Mouette', upgrades: [{ id: 'lissage' }] });
    expect(get().enSceneDepuis).toBe(depart);
  });

  it('l’équipage ne compte auprès du groupe que sur le navire en route, jamais sur une route de terre (ADE II 21 l.168)', () => {
    set({ party: get().party.slice(0, 1) });
    appareiller();
    const [heros] = get().party;
    expect(groupesDesPresents(get(), heros)).toHaveLength(15);
    set((s) => ({ travelPlan: { ...s.travelPlan!, sea: undefined, vehicle: undefined, mode: 'pied' } }));
    expect(groupesDesPresents(get(), heros)).toEqual([]);
  });

  it('le navire perdu, nul de son équipage ne reste dans la scène', () => {
    appareiller();
    set({ vessel: null });
    expect(aBord()).toEqual([]);
  });

  it('la traversée rapide se joue aussi à bord', () => {
    appareiller({ fast: true });
    expect(get().travelPlan?.sea?.fast).toBeDefined();
    expect(get().scene!.id).toBe(idDeLaSceneDuBord(get().vessel!));
  });

  it('une coque sans plan de pont a son plancher, où l’équipage se tient', () => {
    auPort(navire({ vehicleId: 'navire-aigle', crew: [{ role: 'mousse', count: 2 }] }));
    appareiller();
    expect(get().scene!.id).toBe(idDeLaSceneDuBord(get().vessel!));
    expect(aBord()).toHaveLength(2);
  });
});

describe('le soignant de bord (#5150, LDB 09 l.265)', () => {
  const malade = () => garanti(get().party[0].diseases?.[0], 'maladie', 'du héros');
  const jourDeMer = (crew: CampaignVessel['crew']): number => {
    auLarge(navire({ crew }));
    const [premier] = get().party;
    expect(premier.skills.some((k) => k.id === 'guerison'), 'nul autre soignant').toBe(false);
    set({ party: [{ ...premier, diseases: [maladieAuxDes('verole-urticante', desDuTest, { incubation: 'instant' }, get().catalogue)!] }] });
    get().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(get, 60, () => 1);
    const reste = () => malade().minutesLeft;
    const avant = reste();
    get().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(get, 60, () => 1);
    return avant - reste();
  };

  it('le chirurgien embauché veille les malades ; un mousse ne les veille pas', () => {
    auLarge(navire({ crew: [{ role: 'mousse', count: 3 }, { role: 'chirurgien', count: 1 }] }));
    expect(veilleursDeLaScene(get()).map((c) => c.label)).toEqual([role('chirurgien')]);
    auLarge(navire({ crew: [{ role: 'mousse', count: 3 }] }));
    expect(veilleursDeLaScene(get())).toEqual([]);
  });

  it('avec lui, un héros malade perd deux jours de Durée par jour franchi ; sans lui, un', () => {
    expect(jourDeMer([{ role: 'mousse', count: 3 }])).toBe(MINUTES_PER_DAY);
    expect(jourDeMer([{ role: 'mousse', count: 3 }, { role: 'chirurgien', count: 1 }])).toBe(2 * MINUTES_PER_DAY);
  });
});

describe('un membre du bord tiré au sort subit toute la feuille de l’événement (MDG 79 l.65, l.69)', () => {
  it.each(['infestation-de-rats', 'infestation-de-rats-geants'])('%s : les attaques blessent un marin à sa fiche, sa blessure revient au registre', (id) => {
    auLarge(navire({ crew: [{ role: 'mousse', count: 40 }] }));
    set({ party: get().party.slice(0, 1) });
    const attaque = garanti(effetsDe(consequence(id)).find((e) => JSON.stringify(e).includes('attaquesSubies')), id, 'attaque de la feuille');
    let blesses = 0;
    for (let graine = 1; graine <= 12 && !blesses; graine++) {
      seedBattleRng(graine);
      applyEffects(get, set, [attaque]);
      draineCascade(get, 400, (e) => (e.kind === 'nombreDAttaquesSubies' ? 10 : undefined));
      set({ pendingCascade: null, suspendedCascades: [] });
      blesses = blessuresDuBord(get()).length + 40 - nombreDInscrits(get().vessel!);
    }
    expect(blesses, 'au moins un marin atteint').toBeGreaterThan(0);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
    expect(get().pnjsHeberges, 'aucune fiche ne reste hébergée').toEqual([]);
  });
});

describe('à l’abordage, l’équipage embauché se bat sur notre pont (MDG 65 l.68)', () => {
  const notres = () => Object.keys(get().battle?.gensDuBord ?? {}).map((id) => garanti(inBattleId(get().battle, id), id, 'marin au combat'));
  const hostiles = () => get().battle!.combatants.filter((c) => c.camp === 'ennemis' && !isInanimate(c));
  const tomber = (corps: readonly Combatant[]) => { for (const c of corps) c.dead = true; };
  const aborder = (crew: CampaignVessel['crew'] = [{ role: 'mousse', count: 7 }], vehicleId = 'cogue', regles?: Parameters<typeof catalogueDuBanc>[0], shipRef = 'cogue') => {
    auLarge(navire({ crew, vehicleId }), regles);
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, boarding: { shipRef, crewRef: 'humain', nombre: 5, label: 'Cogue pirate' } as never } } });
  };
  const ouvrir = async () => { const { startChaseBoarding } = await import('./voyageEnMer/abordage'); startChaseBoarding(get, set); draineEtapes(get); };

  it('une vague monte aux côtés des héros, ceux de la scène à leur fiche ; les deux ponts se touchent par des planches', async () => {
    aborder();
    const scene0 = get().scene!.id, depuis = get().enSceneDepuis;
    const connus = new Set(gensDuBord(get()).map((m) => m.id));
    await ouvrir();
    const { battle, scene, catalogue } = get();
    expect(notres()).toHaveLength(vague());
    for (const c of notres()) {
      expect(connus.has(c.id), c.id).toBe(true);
      expect(c).toMatchObject({ camp: 'groupe', aiControlled: true, label: expect.stringContaining(role('mousse')) });
      expect(pontPrincipal(scene!, coque().id, catalogue)).toContainEqual(expect.objectContaining({ x: c.pos!.x, y: c.pos!.y, z: c.pos!.z ?? 0 }));
    }
    expect(aBord(), 'nul n’est à la fois au combat et dans le décor').toEqual([]);
    expect(gensDuBord(get()), 'le registre ne compte plus que les autres').toHaveLength(7 - vague());
    const env = { blocked: new Set<string>() } as never;
    expect(pathTo(scene!, notres()[0].pos!, hostiles()[0].pos!, env, catalogue)?.length, 'un chemin d’un pont à l’autre').toBeGreaterThan(0);
    expect(get().enSceneDepuis).toBe(depuis);
    expect(scene!.id).not.toBe(scene0);
    expect(battle!.over).toBeFalsy();
  });
  it('les deux coques sont amarrées bord à bord : aucune ne manœuvre pendant l’abordage (MSRC 43 l.70)', async () => {
    aborder();
    await ouvrir();
    const battle = get().battle!, coques = battle.combatants.filter(isInanimate);
    expect(coques).toHaveLength(2);
    for (const c of coques) expect(estAmarree(battle, c.id), c.id).toBe(true);
  });

  const chemin = async (nous: string, eux: string) => {
    aborder(undefined, nous, undefined, eux);
    await ouvrir();
    const { scene, catalogue } = get();
    return pathTo(scene!, notres()[0].pos!, hostiles()[0].pos!, { blocked: new Set<string>() } as never, catalogue)?.length ?? 0;
  };
  const aPonts = catalogueDuBanc()['vehicles.json'].filter((v) => v.ponts && (v.ship?.crew ?? 0) > 1 && v.voies?.some((w) => w.voie.id === 'maritime')).map((v) => v.id);
  it.each(aPonts)('%s : on passe à pied de son pont au plus haut des autres, et du plus étroit au sien', async (navire) => {
    const coupes: string[] = [];
    for (const [nous, eux] of [[navire, 'caraque'], ['knarr', navire]]) if (!(await chemin(nous, eux))) coupes.push(`${nous} contre ${eux}`);
    expect(coupes).toEqual([]);
  });

  const coque = () => garanti(get().battle!.combatants.find((c) => estLeNavireDeCampagne(c, get().vessel)), 'coque', 'du groupe');

  it('la relève monte quand la vague est tombée ; la défaite attend le dernier marin', async () => {
    aborder();
    await ouvrir();
    expect(coque().reserveDAbordage).toEqual({ vague: vague(), restant: 7 - vague() });
    tomber(notres());
    expect(checkBattleOver(get, set)).toBe(false);
    expect(notres()).toHaveLength(7);
    expect(notres().filter((c) => !isOutOfAction(c))).toHaveLength(7 - vague());
    expect(coque().reserveDAbordage!.restant).toBe(0);
    for (const c of [...notres(), ...hostiles()]) expect(c.pos!.h, c.id).toBe(heightAt(get().scene!, c.pos!.x, c.pos!.y, c.pos!.z ?? 0));
    tomber(get().party.map((h) => inBattleId(get().battle, h.id)!));
    tomber(notres());
    expect(checkBattleOver(get, set)).toBe(true);
    expect(get().battle!.over?.groupe).toBe('defaite');
  });

  it('plus de la moitié des siens perdus, ceux d’en bas comptés, le groupe fuit et sa relève ne monte plus (MSRC 43 l.74)', async () => {
    aborder([{ role: 'mousse', count: 2 * vague() }]);
    await ouvrir();
    const heros = get().party.map((h) => inBattleId(get().battle, h.id)!);
    const moitie = (2 * vague() + heros.length) / 2;
    expect(vague(), 'prémisse : une vague n’est pas la moitié des siens').toBeLessThanOrEqual(moitie);
    tomber(notres());
    expect(checkBattleOver(get, set)).toBe(false);
    const releve = notres().filter((c) => !isOutOfAction(c));
    expect(releve).toHaveLength(vague());
    expect(2 * vague() - 1, 'prémisse : plus de la moitié').toBeGreaterThan(moitie);
    tomber(releve.slice(1));
    expect(checkBattleOver(get, set)).toBe(true);
    expect(releve[0].exitReason).toBe('fuite');
    expect(notres()).toHaveLength(2 * vague());
  });

  it('au terme du combat, les morts quittent le registre, les blessés y gardent leurs Blessures, et le groupe revient à son bord', async () => {
    aborder();
    const depuis = get().enSceneDepuis;
    await ouvrir();
    const [mort, blesse] = notres();
    mort.dead = true;
    poserLesBlessures(blesse, { ...blesse.wounds, current: 3 });
    tomber(hostiles());
    expect(checkBattleOver(get, set)).toBe(true);
    draineCascade(get);
    expect(get().battle!.over?.groupe).toBe('victoire');
    expect(nombreDInscrits(get().vessel!)).toBe(6);
    expect(blessuresDuBord(get())).toEqual([3]);
    expect(faitsDe(get().journal).filter((f) => f.genre === 'equipage')).toEqual([expect.objectContaining({ raison: 'mort', valeur: -1 })]);
    get().fenetreFermer('victoire');
    get().reprendreLeVoyage();
    expect(get().scene!.id).toBe(idDeLaSceneDuBord(get().vessel!));
    expect(get().enSceneDepuis).toBe(depuis);
    expect(aBord()).toHaveLength(6);
  });

  it('la partie sauvée en plein abordage se recharge telle quelle, la scène du navire toujours connue au retour', async () => {
    aborder();
    await ouvrir();
    const ids = notres().map((c) => c.id);
    chargerSurLeBanc(banc, sauverLeBanc(banc), get().catalogue);
    expect(notres().map((c) => c.id)).toEqual(ids);
    expect(gensDuBord(get())).toHaveLength(7 - vague());
    tomber(hostiles());
    checkBattleOver(get, set);
    draineCascade(get);
    get().fenetreFermer('victoire');
    get().reprendreLeVoyage();
    expect(get().scene!.id).toBe(idDeLaSceneDuBord(get().vessel!));
    expect(aBord()).toHaveLength(7);
  });

  it('un monstre marin nage contre la coque, à portée de qui se tient au bord', () => {
    auLarge();
    jouerFlowEntier(runFlow(get, set, consequence('triton'), 'Triton'));
    draineEtapes(get);
    const { scene, catalogue } = get();
    const [triton] = hostiles();
    const pont = pontPrincipal(scene!, coque().id, catalogue);
    expect(pont.some((c) => auContact(scene, triton, { ...notres()[0], pos: { ...c, h: heightAt(scene!, c.x, c.y, c.z) } }, catalogue))).toBe(true);
    expect(notres()).toHaveLength(vague());
  });
});
