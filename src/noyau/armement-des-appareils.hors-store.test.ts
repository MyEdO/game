/**
 * L'armement des appareils : la pièce de série, plusieurs pièces à un servant, les servants manquants, le tir en vol, l'IA qui
 * approche et tire, la peinture qui cache, l'armement d'une bataille à l'autre, la bordée. DPG 27 l.7 ; DPG 29 l.40, l.52-58, l.66 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { describe, expect, it } from 'vitest';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { incidentDeTir } from '../engine/oups';
import { resolveVolley } from '../engine/volley';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import type { Combatant, ShipPoste } from '../engine/types';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { codexLookupById } from './codex/registry';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { applyOups } from './combat/oups';
import { applySurprise } from './combat/protection';
import { attackEnv } from './combat/environnement';
import { finalizeBattle } from './combat/victoire';
import { firedWeapon } from './combat/arme';
import { runEnemyAI } from './combat/tourDeLIA';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { availableAttacks } from './effetsDeManoeuvre';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { arena } from './mapSpec';
import { avecRencontres } from './monde/encounterAuthoring';
import { distanceDeCombat } from './monde/lineOfSight';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerLaSave, snapshotSave } from './persistance/save';
import { devisDAvitaillement } from './portFlow';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { bordeeEnCours, bordeeDeLIA } from './equipageEnCombat.testkit';

const COQUE = 'enemy-e-0', CIBLE = 'enemy-e-1', PILOTE = 'enemy-e-2', SERVANT = 'enemy-e-3';
const TIREUR = [{ id: 'projectiles', spec: 'ingenierie', value: 60 }, { id: 'projectiles', spec: 'poudre-noire', value: 60 }, { id: 'projectiles', spec: 'arbalete', value: 60 }];
const ORGUE = 'canon-orgue-nain', VAPEUR = 'canon-a-vapeur-nain', BRISEUR = 'canon-briseur', BOMBES = 'ratelier-de-bombes-aeriennes', BOULET = 'boulet-et-poudre' as Id<'trapping'>;

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });

interface Mise {
  vehicule?: string; altitude?: number; camp?: 'groupe' | 'ennemis'; postes?: object[]; competents?: boolean[]; distance?: number;
  catalogue?: Catalogue; arme?: boolean; talents?: object[]; vessel?: object;
}
const [W, X] = [80, 10];
/** L'appareil à x = 10, cap E, un membre d'équipage par rang de `competents` (il sait servir une pièce, ou non), un soldat de
 *  l'autre camp à `distance` cases devant. Le navire du groupe est cette coque quand `vessel` est posé. */
function lancer({ vehicule = 'gyrocoptere', altitude = 60, camp = 'groupe', postes, competents = [true], distance = 2, catalogue = catalogueDuBanc(SANS_DEROUTE), arme = false, talents, vessel }: Mise = {}): void {
  banc = ouvrirLeBanc({ catalogue });
  const autre = camp === 'groupe' ? 'ennemis' : 'groupe';
  const corps = (skills: object[], x: number, camp: string, plus: object = {}, arbalete = true) => ({
    statblock: { type: 'statblock', label: 'Aérostier', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40, perception: 30, intelligence: 40 }, skills, ...(talents ? { talents } : {}),
      traits: arbalete ? [{ id: 'a-distance', arg: 'arbalete', value: 8, range: 60 }] : [] },
    pos: { x, y: 8 }, camp, ...plus,
  });
  const equipage = competents.map((_, i) => `enemy-e-${i + 2}`);
  const scene = avecRencontres(arena({ id: 'champ', label: 'Champ', w: W, h: 20, heroStart: { x: camp === 'ennemis' ? X + distance : 70, y: camp === 'ennemis' ? 8 : 18 } }), [{
    id: 'e', enemies: [
      { vehicule: { id: vehicule }, label: 'Appareil', pos: { x: X, y: 8 }, facing: 'E', camp, equipage: personnagesDeScene(...equipage), ...(altitude ? { altitude } : {}), ...(postes ? { postes } : {}), ...(vessel ? { navireDeCampagne: true } : {}) },
      corps([], camp === 'ennemis' ? 78 : X + distance, autre),
      ...competents.map((sait) => corps([{ id: 'voile', spec: 'aeronef', value: 60 }, { id: 'savoir', spec: 'ingenierie', value: 40 }, ...(sait ? TIREUR : [])], X, camp, { station: { id: 'pont' } }, arme)),
    ] as never,
  }]);
  banc.setState({ party: groupeDeScenario(idsDeTest, ['soldat']) });
  recomputeLoadout(g().party[0]);
  g().lancerLaScene(scene);
  if (vessel) banc.setState({ vessel: { uid: 'navire-1', vehicleId: vehicule, jauges: {}, ...vessel } as never });
  g().lancerLeCombat('e');
}
const commencer = (mise?: Mise): void => { lancer(mise); lancerLeRoundDu(banc); banc.abandonner(); };

const pieces = () => availableAttacks(g().scene, lu(PILOTE), g().battle!, g().catalogue).filter((o) => o.label.startsWith('Servir'));
/** Le pilote arme l'offre `id` et tire sur `cible`, au d100 `jet`. */
function tirer(id: string, cible = CIBLE, jet = 21): void {
  g().armerLAttaque(id);
  cliquerSurLeCombattant(banc.getState, cible, { confirm: true });
  lesDesA(1, jet, () => { lancerLAttaque(g()); g().jetValider('cascade'); draineCascade(banc.getState); });
}
const coffres = () => lu(COQUE).postes!.map((p) => p.ammo?.map((m) => m.qty));

describe('l’armement de série (DPG 29 l.40, l.52-56)', () => {
  it('le gyrocoptère sans `postes` tire son canon à vapeur : le pilote, seul à bord, le sert', () => {
    commencer({ distance: 2 });
    aLui(PILOTE);
    const [bombes, vapeur] = lu(COQUE).postes!;
    expect(pieces().map((o) => o.id)).toEqual([`poste:${bombes.item.uid}`, 'poste']);
    tirer('poste');
    expect([vapeur.item.trappingId, vapeur.loaded, bombes.item.trappingId, g().battle!.acted]).toEqual([VAPEUR, false, BOMBES, true]);
  });

  it('`postes: []` lui ôte la pièce ; une pièce authorée la remplace', () => {
    commencer({ postes: [] });
    aLui(PILOTE);
    expect([pieces(), lu(COQUE).postes]).toEqual([[], []]);
    commencer({ postes: [{ engin: { id: 'canon-a-soufre' }, servants: personnagesDeScene(PILOTE) }] });
    expect(lu(COQUE).postes!.map((p) => p.item.trappingId)).toEqual(['canon-a-soufre']);
  });

  it('à deux, nul ne la tient d’avance : qui la prend la sert', () => {
    commencer({ competents: [true, true] });
    aLui(SERVANT);
    expect(lu(COQUE).postes![0].crewIds).toBeUndefined();
    g().servirLePoste();
    expect(lu(COQUE).postes![0].crewIds).toEqual([SERVANT]);
  });

  it('d’un appareil posé, qui n’est pas à bord ne sert pas la pièce : il frappe la coque', () => {
    commencer({ camp: 'ennemis', altitude: 0, distance: 1 });
    const heros = g().party[0].id;
    aLui(heros);
    g().servirLePoste();
    cliquerSurLeCombattant(banc.getState, COQUE, { confirm: true });
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', COQUE);
    expect([lu(COQUE).postes![0].crewIds, lu(heros).mannedPoste, attaqueEnCours(g())?.attackerId]).toEqual([[PILOTE], undefined, heros]);
  });

  it('un bateau et un affût au sol n’en reçoivent aucune, et leur servant ne se devine pas', () => {
    commencer({ vehicule: 'cogue', altitude: 0 });
    expect(lu(COQUE).postes).toBeUndefined();
    commencer({ vehicule: 'cogue', altitude: 0, postes: [{ engin: { id: BRISEUR } }] });
    expect(lu(COQUE).postes![0].crewIds).toBeUndefined();
  });

  it('la fiche du Codex la montre, son bord et ses munitions', () => {
    const rangees = (id: string) => codexLookupById('vehicles', id, BIBLIOTHEQUE, catalogueDuProcessus())!.sections!.find((s) => s.title === 'Artillerie de série')?.rows;
    expect(rangees('gyrocoptere')).toEqual([BOMBES, VAPEUR].map((id) => expect.objectContaining({ t: 'ref', category: 'siegeEngines', id })));
    expect(rangees('dirigeable-petit')).toEqual([expect.objectContaining({ show: expect.stringMatching(/^2 × /), badge: expect.stringMatching(/^Proue.*10 /) })]);
    expect(rangees('ballon-de-guerre')).toBeUndefined();
  });
});

describe('plusieurs pièces, un servant (DPG 29 l.40)', () => {
  it('le petit dirigeable offre ses deux canons au même servant, qui tire l’un puis l’autre', () => {
    commencer({ vehicule: 'dirigeable-petit', distance: 20 });
    aLui(PILOTE);
    expect(pieces().map((o) => o.label)).toEqual(['Servir Canon Briseur (1)', 'Servir Canon Briseur (2)']);
    const [a, b] = lu(COQUE).postes!;
    const autre = pieces().find((o) => o.id !== 'poste')!;
    expect(autre.weaponUid).toBe(a.item.uid);
    g().armerLAttaque('poste');
    g().armerLAttaque(autre.id);
    expect([lu(PILOTE).mannedPoste!.item.uid, g().battle!.selectedAttack, g().battle!.acted, lu(PILOTE).weapons.filter((w) => w.uid === a.item.uid || w.uid === b.item.uid).length]).toEqual([a.item.uid, 'poste', false, 1]);
    tirer(pieces().find((o) => o.id !== 'poste')!.id);
    expect([a.loaded, b.loaded, coffres()]).toEqual([true, false, [[10], [9]]]);
    aLui(PILOTE);
    tirer(pieces().find((o) => o.id !== 'poste')!.id);
    expect([a.loaded, b.loaded, coffres()]).toEqual([false, false, [[9], [9]]]);
  });

  it('un autre prend la pièce que le premier a laissée : celui-ci n’y compte plus', () => {
    commencer({ vehicule: 'dirigeable-petit', competents: [true, true], postes: [0, 1].map(() => ({ engin: { id: BRISEUR }, side: 'proue', servants: personnagesDeScene(PILOTE) })) });
    const libre = lu(COQUE).postes!.find((p) => p !== lu(PILOTE).mannedPoste)!;
    aLui(SERVANT);
    g().servirLePoste(libre.item.uid);
    expect(libre.crewIds).toEqual([SERVANT]);
    aLui(PILOTE);
    expect(pieces().map((o) => o.id)).toEqual(['poste']);
  });
});

describe('servants manquants (DPG 27 l.7)', () => {
  /** La pénalité des servants manquants au tir de `engin`, servi par `competents`. */
  const malus = (engin: string, competents: boolean[], catalogue?: Catalogue, vehicule = 'dirigeable-moyen') => {
    commencer({ vehicule, altitude: 0, competents, catalogue, postes: [{ engin: { id: engin }, servants: personnagesDeScene(...(competents.map((_, i) => `enemy-e-${i + 2}`))) }] });
    const { scene, battle, campaignNarratif, catalogue: cat } = g();
    const arme = firedWeapon(objetDuNarratif(campaignNarratif, cat), scene, lu(PILOTE), lu(CIBLE), lu(COQUE).postes![0].item.uid, battle!.combatants, undefined, undefined, cat);
    const { mods, drMods } = attackModifiers(lu(PILOTE), lu(CIBLE), arme, { kind: 'distance' } as never, cat) as { mods: { value?: number; ref?: object }[]; drMods?: { dr?: number; value?: number; ref?: object }[] };
    const ligne = [...mods, ...(drMods ?? [])].find((l) => JSON.stringify(l.ref) === JSON.stringify(refDeRegle('servants-manquants')));
    return ligne && ('dr' in ligne ? ligne.dr : ligne.value);
  };

  it('−10 par servant manquant ou sans la Compétence, rien à effectif plein', () => {
    expect([[true, true], [true], [true, false], [false, false]].map((c) => malus(BRISEUR, c))).toEqual([undefined, -10, -10, -20]);
    expect([[true], [false]].map((c) => malus(VAPEUR, c)), 'une pièce sans Arme d’équipe demande un servant').toEqual([undefined, -10]);
  });

  it('sur un bateau aussi ; aucune pièce d’un autre livre', () => {
    expect(malus(BRISEUR, [true], undefined, 'cogue')).toBe(-10);
    expect(malus('canon-moyen', [true], undefined, 'cogue')).toBeUndefined();
  });
});

describe('tir en vol (LDB 85 l.439 ; CRB 115 l.110 ; DPG 29 l.58)', () => {
  /** La ligne du tir en vol, à l'arbalète du passager et au canon du pilote. */
  const enVol = (mise: Mise) => {
    commencer({ arme: true, competents: [true, true], postes: [{ engin: { id: VAPEUR }, servants: personnagesDeScene(PILOTE) }], ...mise });
    const ligne = (id: string, arme: (c: Combatant) => Combatant['weapons'][number]) => {
      aLui(id);
      const l = attackEnv(banc.getState, lu(id), lu(CIBLE), arme(lu(id)), { tirImmobile: true }).env.find((x) => JSON.stringify(x.ref) === JSON.stringify(refDeRegle('tir-en-vol'))) as { value?: number; dr?: number } | undefined;
      return l && (l.dr ?? l.value);
    };
    return [ligne(SERVANT, (c) => c.weapons.find((w) => w.type === 'distance')!), ligne(PILOTE, (c) => c.weapons.find((w) => w.trappingId === VAPEUR)!)];
  };

  it('−20 à l’arbalète comme au canon ; au sol, rien ; Casse-cou l’ignore aux deux', () => {
    expect(enVol({})).toEqual([-20, -20]);
    expect(enVol({ altitude: 0 })).toEqual([undefined, undefined]);
    expect(enVol({ talents: [{ id: 'casse-cou', times: 1 }] })).toEqual([undefined, undefined]);
  });

  it('en 5e, −2 DR', () => {
    expect(enVol({ catalogue: catalogueDuJeu5e() })).toEqual([-2, -2]);
  });
});

describe('l’IA et la pièce sans bord (DPG 29 l.52)', () => {
  /** Le tour du pilote, ses d100 à 11, jusqu'à `cond`. */
  const tourDeLIA = (cond: () => boolean): void => lesDesA(1, 11, () => { runEnemyAI(banc.getState, banc.setState, PILOTE); banc.jusquA(() => { draineCascade(banc.getState); return cond(); }); draineCascade(banc.getState); });
  it('le gyrocoptère ennemi vient à portée de vapeur et tire, puis recharge', () => {
    commencer({ camp: 'ennemis', distance: 10, postes: [{ engin: { id: VAPEUR }, servants: personnagesDeScene(PILOTE) }] });
    const piece = () => lu(COQUE).postes![0];
    const heros = g().battle!.combatants.find((c) => c.id === g().party[0].id)!;
    aLui(PILOTE);
    tourDeLIA(() => piece().loaded === false);
    expect(distanceDeCombat(g().scene, lu(COQUE), heros, g().catalogue) * 2).toBeLessThanOrEqual(5);
    expect(piece().loaded).toBe(false);
    const x = lu(COQUE).pos!.x;
    banc.abandonner();
    banc.setState({ battle: { ...g().battle!, crewActed: {}, tourEnCours: undefined } });
    aLui(PILOTE);
    const recharge = () => piece().loaded === true || (piece().reloadProgress ?? 0) > 0;
    tourDeLIA(recharge);
    expect([lu(COQUE).pos!.x, g().battle!.crewActed?.[COQUE]], 'à portée, il tient l’air sur place, sans manœuvre').toEqual([x, undefined]);
    expect(recharge()).toBe(true);
  });

  it('premier servant de deux pièces, il tire l’autre quand la sienne est vide', () => {
    commencer({ camp: 'ennemis', vehicule: 'dirigeable-petit', distance: 15, postes: [0, 1].map(() => ({ engin: { id: BRISEUR }, servants: personnagesDeScene(PILOTE) })) });
    lu(PILOTE).mannedPoste!.loaded = false;
    const autre = lu(COQUE).postes!.find((p) => p !== lu(PILOTE).mannedPoste)!;
    aLui(PILOTE);
    tourDeLIA(() => autre.loaded === false);
    expect([lu(PILOTE).mannedPoste, autre.loaded]).toEqual([autre, false]);
  });
});

describe('la peinture du ballon de guerre (DPG 29 l.66)', () => {
  it('en embuscade, elle ôte 20 à la Perception qui doit repérer ceux qu’il porte ; un dirigeable, rien', () => {
    const cible = (vehicule: string) => {
      commencer({ vehicule, camp: 'ennemis' });
      applySurprise(banc.getState, banc.setState, 'groupe');
      return g().pendingCascade!.participants.flatMap((e) => e.participants ?? []).find((r) => r.id === g().party[0].id)!.target!;
    };
    expect(cible('ballon-de-guerre') - cible('dirigeable-moyen')).toBe(-20);
  });
});

describe('l’armement d’une bataille à l’autre (MDG 57 l.45-59 ; AA 79 l.44-51)', () => {
  /** L'engin et le coffre de chaque pièce ; `null`, perdue. */
  const etatDe = (postes: readonly Pick<ShipPoste, 'item' | 'ammo'>[]) => postes.map(({ item, ammo }) => (item.destroyed ? null : [item.trappingId, ...(ammo ?? []).map((m) => m.qty)]));
  /** Une bataille du navire `vessel`, où l'on joue `geste` : ses pièces à l'entrée, et à la sortie. */
  const bataille = (vessel: object, geste: () => void = () => {}, mise: Mise = {}) => {
    commencer({ vehicule: 'dirigeable-petit', distance: 20, ...mise, vessel });
    const entree = etatDe(lu(COQUE).postes!);
    geste();
    finalizeBattle(banc.getState, banc.setState);
    return { entree, sortie: etatDe(g().vessel!.pieces!), vessel: g().vessel! };
  };
  const unTir = () => { aLui(PILOTE); tirer('poste'); };
  const relire = () => chargerLaSave(JSON.parse(JSON.stringify(snapshotSave({ ...g(), battle: null }, '2026-12-25T00:00:00.000Z'))), g().catalogue).etat.vessel!;
  const enVente = (vessel: ReturnType<typeof relire>) => devisDAvitaillement({ ...g(), vessel }, {}, 0).materiel.map(({ id, max }) => [id, max]);
  /** La pièce du pilote explose. */
  const exploser = () => {
    const { item } = lu(PILOTE).mannedPoste!;
    const arme = lu(PILOTE).weapons.find((w) => w.uid === item.uid)!;
    applyOups(banc.getState, banc.setState, lu(PILOTE), arme, incidentDeTir(arme, 100, g().catalogue)!);
    draineCascade(banc.getState);
    expect(item.destroyed).toBe(true);
  };
  const QUI_EXPLOSE = { catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'incidents-de-tir-dpg': true }) };

  it('les boulets tirés manquent à la bataille suivante, sauvegarde comprise ; le port les vend', () => {
    const { entree, sortie } = bataille({}, unTir);
    expect([entree, sortie]).toEqual([[[BRISEUR, 10], [BRISEUR, 10]], [[BRISEUR, 10], [BRISEUR, 9]]]);
    const relue = relire();
    expect(enVente(relue)).toContainEqual([BOULET, 1]);
    const seconde = bataille(relue, unTir);
    expect([seconde.entree, seconde.sortie]).toEqual([[[BRISEUR, 10], [BRISEUR, 9]], [[BRISEUR, 10], [BRISEUR, 8]]]);
  });

  it('la pièce de série qui explose n’est plus à bord à la bataille suivante ; le port la vend', () => {
    const grand = { vehicule: 'dirigeable-grand', ...QUI_EXPLOSE };
    const { entree, sortie, vessel } = bataille({}, exploser, grand);
    expect([entree, sortie]).toEqual([[[ORGUE], [ORGUE]], [[ORGUE], null]]);
    expect(enVente(vessel)).toContainEqual([ORGUE, 1]);
    expect(bataille(vessel, undefined, grand).entree).toEqual([[ORGUE]]);
  });

  it('la pièce que pose une scène garde son coffre d’une bataille à l’autre', () => {
    const postes = [{ engin: { id: 'canon-moyen' }, side: 'proue', munitions: { [BOULET]: 5 }, servants: personnagesDeScene(PILOTE) }];
    const { entree, vessel } = bataille({}, unTir, { postes });
    expect(entree).toEqual([['canon-moyen', 5]]);
    expect(bataille(vessel, undefined, { postes }).entree).toEqual([['canon-moyen', 4]]);
    expect(bataille(vessel).entree, 'l’armement de série l’attendait, entier').toEqual([[BRISEUR, 10], [BRISEUR, 10]]);
  });

  it('perdue, la pièce que pose une scène se rachète au port comme celle de la fiche', () => {
    const postes = [{ engin: { id: ORGUE }, side: 'proue', servants: personnagesDeScene(PILOTE) }];
    const { sortie, vessel } = bataille({}, exploser, { postes, ...QUI_EXPLOSE });
    expect([sortie, enVente(vessel)]).toEqual([[null], [[ORGUE, 1]]]);
  });
});

describe('la bordée (MDG 73 l.73)', () => {
  const enVol = refDeRegle('tir-en-vol');
  /** Les pièces `engin`, toutes en proue, `servants` d'entre l'équipage à chacune, devant la cible. */
  const ranger = (engin: string, servants: string[], mise: Mise = {}, combien = 1) => commencer({
    vehicule: 'ballon-de-guerre', distance: 10, competents: [true, true, true, true],
    postes: Array.from({ length: combien }, () => ({ engin: { id: engin }, side: 'proue', servants: personnagesDeScene(...servants), ...(engin === BRISEUR ? { munitions: { [BOULET]: 10 } } : {}) })), ...mise,
  });

  it('en vol, le Test d’équipage perd 2 DR ; au sol, rien', () => {
    const lignes = (mise: Mise) => {
      ranger(ORGUE, [PILOTE], mise);
      g().ouvrirLaBordee(COQUE, CIBLE);
      return bordeeEnCours(g())!.meta?.aggregateDRMods?.filter((l) => l.ref?.id === enVol.id).map((l) => l.dr);
    };
    expect([lignes({}), lignes({ altitude: 0 }), lignes({ catalogue: catalogueDuJeu5e() })]).toEqual([[-2], undefined, [-2]]);
  });

  it('à l’auto-pilote aussi', () => {
    const dr = (altitude: number) => {
      ranger(ORGUE, [PILOTE], { altitude });
      lesDesA(1, 21, () => bordeeDeLIA(banc, lu(COQUE), CIBLE));
      return g().battle!.log.map((l) => l.entree).flatMap((e) => (e.sorte === 'testDEquipage' ? [e.dr] : []))[0];
    };
    expect(dr(60) - dr(0)).toBe(-2);
  });

  it('chaque pièce perd 1 DR par servant manquant ou sans la Compétence, au même compte que son tir seul (DPG 27 l.7)', () => {
    /** Le DR de la pièce, sur un Test d'équipage à `dr`, et ce que le même tir seul perd. */
    const dr = (servants: string[], mise?: Mise) => {
      ranger(ORGUE, servants, mise);
      const equipage = g().battle!.combatants.filter((c) => lu(COQUE).crewIds!.includes(c.id));
      return resolveVolley(lu(COQUE), lu(COQUE).postes!, 6, true, equipage, undefined, g().catalogue)[0].issue.sl;
    };
    const plein = dr([PILOTE, SERVANT, 'enemy-e-4', 'enemy-e-5']);
    expect([dr([PILOTE]), dr([PILOTE, SERVANT]), dr([PILOTE, SERVANT], { competents: [true, false, true, true] })].map((x) => x - plein)).toEqual([-3, -1, -3]);
  });

  it('un servant de deux pièces du même bord : chacune perd sa munition et se décharge (MDG 57 l.45-59)', () => {
    ranger(BRISEUR, [PILOTE], {}, 2);
    lesDesA(1, 21, () => { bordeeDeLIA(banc, lu(COQUE), CIBLE); draineCascade(banc.getState); });
    expect([coffres(), lu(COQUE).postes!.map((p) => p.loaded)]).toEqual([[[9], [9]], [false, false]]);
  });
});

it('l’offre d’une autre pièce est une offre de la barre du joueur, ouverte', () => {
  commencer({ vehicule: 'dirigeable-petit', distance: 20 });
  aLui(PILOTE);
  const s = g();
  const offres = offresDeLActif({ scene: s.scene, active: lu(PILOTE), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.args.attackId && String(o.args.attackId).startsWith('poste'));
  expect(offres.map((o) => o.gate.ok)).toEqual([true, true]);
});
