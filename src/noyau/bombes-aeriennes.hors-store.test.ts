/**
 * Les bombes larguées d'un appareil en vol : les cases admises, la Portée en hauteur, la Dispersion d'un raté, le rebond
 * d'une bombe vengeresse, le stock, l'IA. DPG 27 l.109-117 ; DPG 29 l.54, l.56, l.66 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { engage } from '../engine/engagement';
import { rangeeDeDispersion } from '../engine/scatter';
import { refDeRegle } from '../engine/reglesChiffrees';
import type { Combatant } from '../engine/types';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { availableAttacks } from './effetsDeManoeuvre';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { commitPlacedZone } from './combat/lancement';
import { enterRoundStartPause } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { distanceDeLAttaque } from './combat/environnement';
import { placedZoneValidAt, placingZoneOf } from './combat/poseDuSort';
import { previewAttack, type AttackPreview } from './combat/apercu';
import { arena } from './mapSpec';
import { capEnCombat } from './planDeNavire';
import { avecRencontres } from './monde/encounterAuthoring';
import type { Pt } from './monde/path';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { applyShipManeuver } from './shipManeuver';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const COQUE = 'enemy-e-0', PILOTE = 'enemy-e-1';
const AERIENNES = 'ratelier-de-bombes-aeriennes', VENGERESSES = 'ratelier-de-bombes-vengeresses';
const SOUS: Pt = { x: 40, y: 10 };

const SANS_BOMBE = ['gyrocoptere-rapide', 'gyrocoptere-de-bat', 'gyrocoptere-de-bat-arme', 'gyrobombardier-de-ravitaillement'];
const AU_LOIN: Pt = { x: 78, y: 2 };
let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const perdues = (id: string): number => lu(id).wounds.max - lu(id).wounds.current;

interface Mise { vehicule?: string; altitude?: number; camp?: 'groupe' | 'ennemis'; postes?: object[]; bord?: number; cibles?: Pt[]; siens?: Pt[]; dehors?: Pt }
let CIBLES: string[], SIENS: string[];
/** L'appareil ancré en (40, 10), cap E, son pilote et `bord` passagers, tous capables de servir une pièce ; l'autre camp en
 *  `cibles`, des alliés de l'appareil au sol en `siens`. */
function lancer({ vehicule = 'gyrocoptere', altitude = 60, camp = 'groupe', postes, bord = 0, cibles = [SOUS, AU_LOIN], siens = [], dehors = { x: 78, y: 28 } }: Mise = {}): void {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const autre = camp === 'groupe' ? 'ennemis' : 'groupe';
  const corps = (pos: Pt, camp: string, plus: object = {}) => ({
    statblock: { type: 'statblock', label: 'Soldat', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40, perception: 30, intelligence: 40, mouvement: 4, blessures: 60 },
      skills: ['explosifs', 'ingenierie', 'poudre-noire'].map((spec) => ({ id: 'projectiles', spec, value: 60 })).concat([{ id: 'voile', spec: 'aeronef', value: 60 }, { id: 'savoir', spec: 'ingenierie', value: 40 }]) },
    pos, camp, ...plus,
  });
  const equipage = Array.from({ length: 1 + bord }, (_, i) => `enemy-e-${1 + i}`);
  const premier = 2 + bord;
  CIBLES = cibles.map((_, i) => `enemy-e-${premier + i}`);
  SIENS = siens.map((_, i) => `enemy-e-${premier + cibles.length + i}`);
  const scene = avecRencontres(arena({ id: 'champ', label: 'Champ', w: 80, h: 30, heroStart: dehors }), [{
    id: 'e', enemies: [
      { vehicule: { id: vehicule }, label: 'Appareil', pos: { x: 40, y: 10 }, facing: 'E', camp, equipage: personnagesDeScene(...equipage), ...(altitude ? { altitude } : {}), ...(postes ? { postes } : {}) },
      ...equipage.map(() => corps({ x: 40, y: 10 }, camp, { station: { id: 'pont' } })),
      ...cibles.map((p) => corps(p, autre)), ...siens.map((p) => corps(p, camp)),
    ] as never,
  }]);
  banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
  g().lancerLaScene(scene);
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
}
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const seul = (engin: string, ammo: object, chef = PILOTE): object[] => [{ engin: { id: engin }, servants: personnagesDeScene(chef), munitions: ammo }];
const VENGE = { vehicule: 'gyrobombardier', postes: seul(VENGERESSES, { 'bombe-vengeresse': 8 }) };
const ratelierEventuel = () => lu(COQUE).postes?.find((p) => p.item.trappingId === AERIENNES || p.item.trappingId === VENGERESSES);
const ratelier = () => ratelierEventuel()!;
const stock = () => ratelier().ammo?.reduce((n, m) => n + (m.qty ?? 0), 0) ?? 0;

/** `chef` arme son râtelier à neuf. */
function armer(chef = PILOTE): void {
  aLui(chef);
  g().armerLAttaque(availableAttacks(g().scene, lu(chef), g().battle!, g().catalogue).find((o) => o.weaponUid === ratelier().item.uid)!.id);
}
/** Les dés de Dispersion, dans leur ordre : directions et distances. */
const disperser = (...des: number[]): PoseDe => {
  const reste = [...des];
  return (e) => (e.kind === 'dispersionDe' && !e.de?.result ? reste.shift() : undefined);
};
/** Le dé de direction qui décale la bombe vers l'est. LDB 14 l.142-149 */
const EST_DU_DE = Array.from({ length: 10 }, (_, i) => i + 1).find((n) => { const r = rangeeDeDispersion(n); return r.dx > 0 && r.dy === 0; })!;
const dispersions: string[] = [];
/** Ce qui admet chaque souffle en attente de sa Dispersion. */
const passes: unknown[] = [];
/** Largue sur `pt`, au d100 `jet`, les dés de Dispersion à `des`. */
function larguer(pt: Pt, jet: number, des: number[] = [], chef = PILOTE): void {
  if (!g().pendingSiegeAim) armer(chef);
  commitPlacedZone(banc.getState, banc.setState, pt);
  expect(g().refus?.raison).toBeUndefined();
  const pose = disperser(...des);
  dispersions.length = passes.length = 0;
  lancerLAttaque(g());
  g().jetImposerLeResultat('cascade', jet, idDeLAttaque(g()));
  g().jetValider('cascade');
  draineCascade(banc.getState, 60, (e, r) => { if (e.kind === 'dispersionDe' && !dispersions.includes(e.id)) { dispersions.push(e.id); const chute = e.meta?.dispersion?.chute; passes.push(chute && 'passe' in chute ? chute.passe : undefined); } return pose(e, r); });
}
const refusSur = (pt: Pt) => { commitPlacedZone(banc.getState, banc.setState, pt); return [g().refus?.raison.motif, attaqueEnCours(g())]; };
const valide = (pt: Pt): boolean => placedZoneValidAt(banc.getState, placingZoneOf(g(), g().catalogue)!, pt);
const avancer = (cases: number): void => applyShipManeuver(banc.getState, banc.setState, COQUE, { success: false, movement: 99, dr: 0 } as never, 0, cases * 2);

beforeEach(() => { dispersions.length = passes.length = 0; });

describe('l’armement de série (DPG 29 l.54, l.56, l.58)', () => {
  it('quatre bombes aériennes, huit vengeresses, aucune au rapide, au Pack Mule et au ravitailleur', () => {
    const bombes = (vehicule: string) => { lancer({ vehicule }); return ratelierEventuel() && [ratelier().item.trappingId, stock()]; };
    expect(['gyrocoptere', 'gyrocoptere-au-canon-a-soufre', 'gyrocoptere-sans-canon'].map(bombes)).toEqual(Array(3).fill([AERIENNES, 4]));
    expect(bombes('gyrobombardier')).toEqual([VENGERESSES, 8]);
    expect(SANS_BOMBE.map(bombes)).toEqual(Array(SANS_BOMBE.length).fill(undefined));
  });

  it('un ballon de guerre et un dirigeable en portent par la scène ; un passager les largue, pas le pilote', () => {
    for (const vehicule of ['ballon-de-guerre', 'dirigeable-moyen']) {
      const passager = 'enemy-e-2';
      lancer({ vehicule, bord: 1, postes: seul(AERIENNES, { 'bombe-aerienne': 4 }, passager) });
      larguer(SOUS, 1, [], passager);
      expect([vehicule, stock(), perdues(CIBLES[0]) > 0, g().battle!.acted]).toEqual([vehicule, 3, true, true]);
    }
  });
});

describe('où tombe la bombe (DPG 27 l.115)', () => {
  it('sous l’appareil : le souffle blesse, la bombe manque au râtelier', () => {
    lancer({ cibles: [SOUS, { x: 60, y: 10 }] });
    armer();
    expect([valide(SOUS), valide({ x: 60, y: 10 })]).toEqual([true, false]);
    larguer(SOUS, 1);
    expect([perdues(CIBLES[0]) > 0, perdues(CIBLES[1]), stock(), dispersions]).toEqual([true, 0, 3, []]);
  });

  it('hors des cases de l’appareil, le refus se dit et le placeur reste ouvert', () => {
    lancer({ cibles: [{ x: 60, y: 10 }] });
    armer();
    expect(refusSur({ x: 60, y: 10 })).toEqual(['largageHorsDeLAppareil', null]);
    expect(g().pendingSiegeAim).not.toBeNull();
  });

  it('une case survolée ce Round s’admet, plus au Round suivant', () => {
    lancer();
    avancer(12);
    expect(lu(COQUE).pos!.x).toBe(52);
    armer();
    expect([valide(SOUS), valide({ x: 46, y: 10 }), valide({ x: 52, y: 10 }), valide({ x: 38, y: 10 })]).toEqual([true, true, true, false]);
    larguer(SOUS, 1);
    expect(perdues(CIBLES[0])).toBeGreaterThan(0);
    enterRoundStartPause(banc.getState, banc.setState);
    lancerLeRoundDu(banc);
    banc.abandonner();
    armer();
    expect([valide(SOUS), ...refusSur(SOUS)]).toEqual([false, 'largageHorsDeLAppareil', null]);
  });

  it('au sol, aucun largage ; aucune cible sous le souffle, le refus du pilonnage', () => {
    lancer({ altitude: 0 });
    armer();
    expect([g().refus?.raison.motif, g().pendingSiegeAim]).toEqual(['auSol', null]);
    lancer({ cibles: [{ x: 60, y: 10 }] });
    armer();
    expect(refusSur(SOUS)).toEqual(['siegeSansCible', null]);
  });

  it('la dernière bombe partie, le refus se dit', () => {
    lancer({ postes: seul(AERIENNES, { 'bombe-aerienne': 1 }) });
    larguer(SOUS, 1);
    expect(stock()).toBe(0);
    armer();
    expect([g().refus?.raison.motif, g().pendingSiegeAim]).toEqual(['sansMunition', null]);
  });
});

describe('la Portée est une hauteur (DPG 27 l.115)', () => {
  const apercu = (altitude: number): AttackPreview => {
    lancer({ altitude, postes: seul(AERIENNES, { 'bombe-aerienne': 4 }) });
    return previewAttack(banc.getState, lu(PILOTE), lu(CIBLES[0]), undefined, { weaponUid: ratelier().item.uid, tirIndirect: true });
  };
  /** Les lignes de l'aperçu, celles qui font la Difficulté comprises. */
  const lignes = (p: AttackPreview) => [...p.mods, ...(p.difficultyParts ?? [])].map((m) => [m.ref?.id, m.value]);

  it('les bandes se lisent de l’altitude, en yards', () => {
    const bandes = [15, 75, 150, 300, 450].map((pieds) => lignes(apercu(pieds)).find(([id]) => id === refDeRegle('portee-d-une-arme').id)?.[1] ?? 0);
    expect(bandes).toEqual([40, 20, 0, -10, -30]);
    expect(distanceDeLAttaque(g(), lu(PILOTE), lu(CIBLES[0]), lu(PILOTE).weapons.find((w) => w.trappingId === AERIENNES)!, g().catalogue) * 2).toBe(150);
  });

  it('ni Taille ni couvert du repère ; le tir en vol pèse', () => {
    expect(lignes(apercu(150))).toEqual([[refDeRegle('tir-en-vol').id, -20]]);
  });

  it('au-delà d’Extrême, le refus se dit', () => {
    lancer({ altitude: 453 });
    armer();
    expect([g().refus?.raison.motif, g().pendingSiegeAim]).toEqual(['largageTropHaut', null]);
  });
});

describe('une bombe à côté explose où elle se disperse (DPG 27 l.117 ; LDB 14 l.140-149)', () => {
  /** Une rangée de soldats, un par case, sur la ligne de la visée : ceux que le souffle a pris disent où il a éclaté. */
  const EST = [40, 43, 46, 49, 52].map((x) => ({ x, y: 10 }));
  const pris = () => CIBLES.map((id, i) => (perdues(id) > 0 ? EST[i].x : 0)).filter(Boolean);

  it('elle part de la case visée, bornée à la moitié de la hauteur', () => {
    lancer({ altitude: 36, cibles: EST });
    larguer(SOUS, 84, [EST_DU_DE, 20]);
    expect([pris(), dispersions.length, stock()], '36 pieds, 6 yards au plus : 3 cases').toEqual([[43], 2, 3]);
    lancer({ altitude: 150, cibles: EST });
    larguer(SOUS, 84, [EST_DU_DE, 12]);
    expect(pris(), '12 mètres : 6 cases').toEqual([46]);
  });

  it('9 : sous l’appareil ; 10 : à la case visée', () => {
    lancer({ cibles: EST });
    avancer(12);
    larguer(SOUS, 84, [9]);
    expect(pris(), 'l’appareil est ancré en x = 52').toEqual([52]);
    lancer({ cibles: EST });
    avancer(12);
    larguer(SOUS, 84, [10]);
    expect(pris()).toEqual([40]);
  });

  /** MUTATION : `victimeDuTir` sans `seLargue` (`noyau/combat/`) — rouge. */
  it('à côté d’une case où l’on se bat, elle se disperse sans dévier dans la mêlée', () => {
    lancer({ altitude: 36, cibles: [SOUS], siens: [{ x: 41, y: 10 }] });
    engage(lu(SIENS[0]), lu(CIBLES[0]));
    larguer(SOUS, 71, [EST_DU_DE, 20]);
    expect([perdues(CIBLES[0]), dispersions.length]).toEqual([0, 2]);
  });

  it('une Maladresse à l’Incident de Tir ne disperse rien', () => {
    lancer();
    larguer(SOUS, 88, [10]);
    expect([dispersions, perdues(CIBLES[0]), g().battle!.acted]).toEqual([[], 0, true]);
    lancer();
    larguer(SOUS, 79, [10]);
    expect([dispersions.length, perdues(CIBLES[0]) > 0], 'un Oups ordinaire la laisse tomber').toEqual([1, true]);
  });
});

describe('la bombe vengeresse rebondit (DPG 27 l.117)', () => {
  const LOIN: Pt = { x: 50, y: 10 };

  it('après la touche, un second souffle, une fois, d’un rayon de 3', () => {
    const passe = (x: number) => { lancer({ ...VENGE, altitude: 150, cibles: [SOUS, LOIN, { x: 50 + x, y: 10 }, AU_LOIN] }); larguer(SOUS, 1, [EST_DU_DE, 20]); return CIBLES.slice(0, 3).map((id) => perdues(id) > 0); };
    expect([passe(1), dispersions.length]).toEqual([[true, true, true], 2]);
    expect(passe(3), 'à 6 mètres du second impact, hors de son rayon').toEqual([true, true, false]);
  });

  it('après un raté aussi, depuis la case où elle est tombée', () => {
    lancer({ ...VENGE, altitude: 150, cibles: [SOUS, LOIN, AU_LOIN] });
    larguer(SOUS, 84, [EST_DU_DE, 10, EST_DU_DE, 10]);
    expect([dispersions.length, perdues(CIBLES[1]) > 0]).toEqual([4, true]);
    expect(passes, 'la porte franchie suit la chute et le rebond (LDB 40 l.25-31)').toEqual(Array(4).fill('franchie'));
  });

  it('à 9 ou 10, elle ne rebondit pas ; une bombe aérienne, jamais', () => {
    const blessures = (mise: Mise, des: number[]) => { lancer(mise); larguer(SOUS, 1, des); return [perdues(CIBLES[0]), dispersions.length]; };
    const [neuf, dix] = [9, 10].map((d) => blessures(VENGE, [d]));
    expect([neuf[1], dix[1], neuf[0] > 0, dix[0]]).toEqual([1, 1, true, neuf[0]]);
    expect(blessures({}, [])[1]).toBe(0);
  });
});

describe('l’IA largue (DPG 27 l.115 ; DPG 29 l.56)', () => {
  const tour = (): void => lesDesA(1, 11, () => {
    runEnemyAI(banc.getState, banc.setState, PILOTE);
    banc.jusquA(() => { draineCascade(banc.getState); return !!g().battle!.acted; });
    draineCascade(banc.getState);
  });
  const GROUPE = [{ x: 50, y: 10 }, { x: 51, y: 10 }, { x: 50, y: 11 }];

  it('elle passe au-dessus du plus grand groupe et l’y bombarde', () => {
    lancer({ camp: 'ennemis', cibles: [{ x: 36, y: 10 }, ...GROUPE] });
    aLui(PILOTE);
    tour();
    expect([CIBLES.map((id) => perdues(id) > 0), stock()]).toEqual([[false, true, true, true], 3]);
  });

  it('elle vire et s’arrête au-dessus du groupe hors de son axe, où la direction du groupe la ferait passer à côté', () => {
    lancer({ camp: 'ennemis', cibles: [{ x: 43, y: 10 }, { x: 41, y: 17 }, { x: 41, y: 18 }, { x: 41, y: 19 }] });
    aLui(PILOTE);
    const visees: Pt[] = [];
    const cesser = banc.subscribe((s) => { const centre = attaqueEnCours(s)?.center; if (centre) visees.push(centre); });
    tour();
    cesser();
    expect([capEnCombat(g(), COQUE), lu(COQUE).pos, visees[0]]).toMatchObject(['S', { x: 40, y: 18 }, { x: 40, y: 18 }]);
    expect([CIBLES.map((id) => perdues(id) > 0), stock()]).toEqual([[false, true, true, true], 3]);
  });

  it('aucun largage à portée de son Mouvement : elle avance vers le plus grand groupe, non vers le plus proche', () => {
    lancer({ camp: 'ennemis', cibles: [{ x: 28, y: 10 }, { x: 58, y: 10 }, { x: 59, y: 10 }] });
    aLui(PILOTE);
    lesDesA(1, 11, () => { runEnemyAI(banc.getState, banc.setState, PILOTE); draineCascade(banc.getState); });
    expect([lu(COQUE).pos!.x, stock()]).toEqual([50, 4]);
  });

  it('un des siens sous le souffle la retient', () => {
    lancer({ camp: 'ennemis', altitude: 60, cibles: [GROUPE[0]], siens: [{ x: 49, y: 10 }, { x: 51, y: 10 }] });
    aLui(PILOTE);
    tour();
    expect([perdues(SIENS[0]), stock()]).toEqual([0, 4]);
  });

  it('les bombes épuisées, elle revient à sa pièce', () => {
    lancer({ camp: 'ennemis', altitude: 15, postes: [...seul(AERIENNES, {}), { engin: { id: 'crepiteuse' }, servants: personnagesDeScene(PILOTE) }], cibles: [{ x: 50, y: 10 }] });
    aLui(PILOTE);
    tour();
    expect([stock(), lu(COQUE).postes![1].loaded]).toEqual([0, false]);
  });
});

/** `id`, prêtre de `dieu`. */
const consacrer = (id: string, dieu: string): void => { lu(id).talents = [{ talentId: 'beni', spec: dieu, times: 1 }] as Combatant['talents']; };
const unNain = (id: string): void => { lu(id).groups = ['nain']; };
const porte = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
const repondre = (cle: 'renoncer' | 'persister'): void => {
  expect(porte()?.kind).toBe('infraction');
  avanceEtapeCascade(banc.getState, undefined, () => cle);
  banc.avancer(1);
};
const piecesDe = (id: string) => availableAttacks(g().scene, lu(id), g().battle!, g().catalogue);

describe('les commandements d’un dieu à bord (LDB 40 l.25-31)', () => {
  const CREPITEUSE = { postes: [{ engin: { id: 'crepiteuse' }, servants: personnagesDeScene(PILOTE) }, ...seul(AERIENNES, { 'bombe-aerienne': 4 })] };
  const tenue = () => lu(PILOTE).mannedPoste?.item.trappingId;

  it('le largage : qui la bombe prendrait passe la porte ; renoncer garde le placeur, persister l’ouvre', () => {
    lancer();
    consacrer(PILOTE, 'sigmar');
    unNain(CIBLES[0]);
    armer();
    for (const cle of ['renoncer', 'persister'] as const) {
      commitPlacedZone(banc.getState, banc.setState, SOUS);
      expect([porte()?.meta?.consentements, attaqueEnCours(g())]).toEqual([[`gods/sigmar/nain@${CIBLES[0]}`], null]);
      repondre(cle);
      expect([!!g().pendingSiegeAim, !!attaqueEnCours(g())]).toEqual([cle === 'renoncer', cle === 'persister']);
    }
  });

  it('changer de pièce : celle que le dieu réprouve ne passe en main qu’après la porte, son Péché à la prise', () => {
    lancer(CREPITEUSE);
    aLui(PILOTE);
    expect(tenue()).toBe(AERIENNES);
    consacrer(PILOTE, 'shallya');
    const offre = piecesDe(PILOTE).find((o) => o.pieceATenir)!.id;
    g().armerLAttaque(offre);
    repondre('renoncer');
    expect([tenue(), g().battle!.selectedAttack ?? 'arme', lu(PILOTE).sinPoints ?? 0]).toEqual([AERIENNES, 'arme', 0]);
    g().armerLAttaque(offre);
    repondre('persister');
    expect([tenue(), g().battle!.selectedAttack, lu(PILOTE).sinPoints]).toEqual(['crepiteuse', 'poste', 2]);
  });

  const tourDeLIA = (): void => lesDesA(1, 11, () => {
    runEnemyAI(banc.getState, banc.setState, PILOTE);
    banc.jusquA(() => { draineCascade(banc.getState); return !!g().battle!.acted; });
    draineCascade(banc.getState);
  });
  const NAINS = [{ x: 46, y: 10 }, { x: 46, y: 11 }], AUTRE = { x: 50, y: 10 };

  it.each([['taal', [true, true, false]], ['sigmar', [false, false, true]]])('l’IA d’un prêtre de %s largue sur qui son dieu ne protège pas', (dieu, blesses) => {
    lancer({ camp: 'ennemis', postes: seul(AERIENNES, { 'bombe-aerienne': 4 }), cibles: [...NAINS, AUTRE] });
    consacrer(PILOTE, dieu);
    CIBLES.slice(0, 2).forEach(unNain);
    aLui(PILOTE);
    tourDeLIA();
    expect([CIBLES.map((id) => perdues(id) > 0), stock(), lu(PILOTE).sinPoints ?? 0]).toEqual([blesses, 3, 0]);
  });

  it.each([['sigmar', 'crepiteuse'], ['shallya', AERIENNES]])('l’IA d’un prêtre de %s, ses bombes épuisées, tient : %s', (dieu, piece) => {
    lancer({ camp: 'ennemis', altitude: 15, postes: [{ engin: { id: 'crepiteuse' }, servants: personnagesDeScene(PILOTE) }, ...seul(AERIENNES, {})], cibles: [{ x: 50, y: 10 }] });
    consacrer(PILOTE, dieu);
    aLui(PILOTE);
    tourDeLIA();
    expect([tenue(), lu(PILOTE).sinPoints ?? 0]).toEqual([piece, 0]);
  });
});
