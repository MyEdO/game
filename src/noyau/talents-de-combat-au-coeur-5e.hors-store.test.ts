/**
 * Les Talents de combat du CRB joués au banc, sur des Talents de fixture : le coup bas (CRB 021 l.191), l'écart de
 * l'Esquive (CRB 021 l.616), la chute qui compte comme délibérée (CRB 021 l.109), l'arme que le porteur change
 * (CRB 021 l.302, l.640), les Dégâts sous l'Avantage (CRB 021 l.632), l'arme plus longue du défenseur (CRB 021 l.336) et l'aperçu de l'attaque visée
 * (CRB 021 l.101). #7376
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { poserLEtat } from '../engine/poseDesEtats';
import { hasCondition } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { isEngagedWith, setEngaged } from '../engine/engagement';
import { hasQuality } from '../engine/qualities/dispatch';
import { effectiveWeapon } from '../engine/weaponDamage';
import { resolveMelee } from '../engine/toucheResolue';
import { type AttackResult, type RollBreakdown } from '../engine/modeDeCombat';
import { issueDuCoupDeTest, coupDeTest } from '../engine/journal.testkit';
import { estJete } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { scenario as pontVitrine } from '../scenes/test-scenarios/pont-vitrine';
import { offresDeLActif } from './verbesDeLaBarre';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { MELEE, donnerUnTourNeuf, reluDans } from './combatDeTest.testkit';
import { applyLeafOps, ouvrirChute } from './effets/ops';
import { applyAttackResult } from './combat/toucheDuCoup';
import { defenseEnv } from './combat/environnement';
import { previewAttack } from './combat/apercu';
import { weaponContextOf } from './combat/arme';
import { apprendre, avecLesConditions, catalogueDuDuel, combatDeLElan, herosDeLElan } from './elanDuDuel.testkit';
import { vehiculeDeBord } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { desDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const CRB = { book: 'core-rulebook-5e', page: 1 };
const talent = (id: string, combat: object, test: object | null = null) => ({ id, type: 'talents', label: id, desc: 'Texte.', source: CRB, max: 1, test, combat });
const COUP_BAS = 'coup-bas-de-fixture';
const ECART = 'ecart-de-fixture';
const FELIN = 'felin-de-fixture';
const FELIN_SANS_AVANTAGE = 'felin-sans-avantage-de-fixture';
const ARTILLEUR = 'artilleur-de-fixture';
const ASSOMMEUR = 'assommeur-de-fixture';
const AU_CONTACT = 'au-contact-de-fixture';
const COGNEUR = 'cogneur-de-fixture';
const VISEUR = 'viseur-de-fixture';
const CHAR = 'char-de-fixture';
const CAT = avecLesConditions(catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [
  talent(COUP_BAS, { armeLeModeDeTouche: 'coupBas' }),
  talent(ECART, { esquiveDegage: { metres: 2 } }),
  talent(FELIN, { chuteToujoursDeliberee: true }, { matches: [{ skill: { id: 'athletisme' }, contexte: 'chute', donne: 'avantage' }] }),
  talent(FELIN_SANS_AVANTAGE, { chuteToujoursDeliberee: true }),
  talent(ARTILLEUR, { defautsIgnores: [{ defaut: { id: 'dangereuse' }, groupes: ['poudre-noire'] }] }),
  talent(ASSOMMEUR, { qualitesDesImprovisees: ['assommante'] }),
  talent(AU_CONTACT, { reglesIgnorees: ['allonge-longueur-d-arme'] }),
  talent(COGNEUR, { degatsEnPlus: [{ canal: 'melee', damage: 1 }, { canal: 'melee', circonstance: 'avantage', damage: 1 }] }),
  talent(VISEUR, { localisationVisee: { canal: 'melee', dr: -1, sansPenaliteSi: 'avantage' } }),
] }), ['sonne', 'a-terre']);

let banc: Banc;
afterEach(() => { vi.restoreAllMocks(); });
const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);

/** H et E Engagés sous `CAT`, au Turn de H ; `mainsNues` : H et E n'ont que leurs Mains nues. */
function duel(mainsNues = false, cat = CAT): { H: Combatant; E: Combatant } {
  banc = ouvrirLeBanc({ catalogue: cat });
  banc.getState().ensemencerLeTirage(3);
  const { H: [H], E: [E] } = combatDeLElan(banc, testScene(), [herosDeLElan()], 1);
  setEngaged(vif(H), vif(E));
  if (mainsNues) for (const c of [H, E]) Object.assign(vif(c), { items: [], loadouts: [], weapons: [unarmedWeapon(undefined, CAT)] });
  const order = [H.id, E.id];
  banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
  return { H, E };
}
const jet = (success: boolean, roll: number, mode?: 'parade' | 'esquive'): RollBreakdown =>
  ({ roll, success: verdictFixe(success), sl: drFixe(success ? 1 : -1), ...(mode ? { mode } : {}) }) as RollBreakdown;
const coup = (touche: boolean, over: Partial<AttackResult> = {}): AttackResult => coupDeTest(touche, {
  attackerRoll: 21, defenderRoll: touche ? 87 : 12, defenderDetail: jet(!touche, touche ? 87 : 12, 'parade'), netSL: touche ? 1 : -1, location: 'corps',
  damage: touche ? 9 : 0, woundsLost: touche ? 1 : 0, critical: false, advantageTo: touche ? 'attaquant' : 'defenseur', defenderDefeated: false,
  issue: issueDuCoupDeTest(touche), attackerDetail: jet(touche, 21), ...over,
});
const frapper = (a: Combatant, d: Combatant, res: AttackResult, arme: Weapon = vif(a).weapons[0]): void => { applyAttackResult(banc.getState, banc.setState, vif(a), vif(d), arme, res, { suite: { passe: PASSE } }); };

describe('Dirty Fighting : le coup bas (CRB 021 l.191)', () => {
  const offre = (c: Combatant) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'coup-bas');
  };

  it('s’offre à mains nues au porteur Engagé ; armé, elle se ferme et le geste est refusé', () => {
    const { H } = duel(true);
    apprendre(vif(H), COUP_BAS);
    expect(offre(H)?.gate).toEqual({ ok: true });
    vif(H).weapons = [MELEE];
    expect(offre(H)?.gate).toEqual({ ok: false, reason: { motif: 'pasAMainsNues' } });
    banc.getState().basculerLeModeDeTouche('coupBas');
    expect(vif(H).modeDeTouche, 'le même refus à l’exécution').toBeUndefined();
  });

  it('sans le Talent, elle ne s’offre pas', () => {
    const { H } = duel(true);
    expect(offre(H)?.gate.ok ?? false).toBe(false);
  });

  /** E frappé au corps par le mode armé de H : ses Blessures perdues, son État Sonné, le mode qui reste à H. */
  const jouer = (res: AttackResult, arme?: Weapon) => {
    const { H, E } = duel(true);
    apprendre(vif(H), COUP_BAS);
    banc.getState().basculerLeModeDeTouche('coupBas');
    expect(vif(H).modeDeTouche, 'prémisse : armé').toBe('coupBas');
    const avant = vif(E).wounds.current;
    const criticals = vif(E).criticalWounds ?? 0;
    frapper(H, E, res, arme);
    draineCascade(banc.getState, 30);
    return { perte: avant - vif(E).wounds.current, critiques: (vif(E).criticalWounds ?? 0) - criticals, mode: vif(H).modeDeTouche ?? null, sonne: hasCondition(vif(E), 'sonne') };
  };

  it('une Blessure au corps : la Blessure critique du mode remplace les Dégâts, et le mode est consommé', () => {
    const r = jouer(coup(true, { woundsLost: 5 }));
    expect([r.critiques, r.mode]).toEqual([1, null]);
    expect(r.perte, 'les 5 Blessures du coup ne tombent pas').toBeLessThan(5);
  });

  it('une touche ailleurs qu’au corps garde ses Dégâts, sans Blessure critique', () => {
    expect(jouer(coup(true, { woundsLost: 5, location: 'brasG' }))).toMatchObject({ perte: 5, critiques: 0 });
  });

  it('un coup manqué n’inflige rien et consomme le mode', () => {
    expect(jouer(coup(false))).toEqual({ perte: 0, critiques: 0, mode: null, sonne: false });
  });

  it('un coup porté avec une arme ne le consomme pas', () => {
    expect(jouer(coup(true, { woundsLost: 5 }), MELEE)).toMatchObject({ perte: 5, critiques: 0, mode: 'coupBas' });
  });

  it.each([['une cible debout', false, 'coupBas'], ['une cible déjà Sonnée', true, null]] as const)('l’IA face à %s (déjà Sonnée : %s) arme : %s', (_nom, sonnee, mode) => {
    const { H, E } = duel(true);
    apprendre(vif(E), COUP_BAS);
    if (sonnee) poserLEtat(vif(H), 'sonne', 1, CAT);
    const armes: string[] = [];
    const verbe = banc.getState().basculerLeModeDeTouche;
    banc.setState({ basculerLeModeDeTouche: (m) => { armes.push(m); verbe(m); } });
    jouerLeTourDeLIA(banc, H.id, E.id);
    expect(armes).toEqual(mode ? [mode] : []);
  });
});

describe('Step Aside : l’Esquive réussie écarte et dégage (CRB 021 l.616)', () => {
  const esquive = coup(false, { defenderDetail: jet(true, 12, 'esquive') });
  const distance = (a: Combatant, b: Combatant) => Math.hypot(vif(a).pos!.x - vif(b).pos!.x, vif(a).pos!.y - vif(b).pos!.y);

  it('le joueur choisit son écart : plus loin, dégagé, sans attaque gratuite', () => {
    const { H, E } = duel();
    apprendre(vif(H), ECART);
    const [avant, blessures] = [distance(H, E), vif(H).wounds.current];
    frapper(E, H, esquive);
    const etape = avanceJusquAuGenre(banc.getState, 'ecartDeLEsquive');
    expect([etape.actorId, etape.options!.map((o) => o.key).includes('rester')], 'à lui, et rester est offert').toEqual([H.id, true]);
    draineCascade(banc.getState, 30);
    expect(distance(H, E)).toBeGreaterThan(avant);
    expect([isEngagedWith(vif(H), vif(E), CAT), vif(H).wounds.current]).toEqual([false, blessures]);
  });

  it('au bord d’une falaise, aucun écart ne le fait tomber', () => {
    const { H, E } = duel();
    apprendre(vif(H), ECART);
    Object.assign(vif(E).pos!, { x: vif(H).pos!.x + 1, y: vif(H).pos!.y });
    const scene = banc.getState().scene!, { w } = scene.dimensions;
    const sol = (height: number[]) => banc.setState({ scene: { ...scene, layers: [{ ...scene.layers[0], height }] } });
    const plat = scene.layers[0].tiles.map(() => 4), sens = () => {
      frapper(E, H, esquive);
      const options = avanceJusquAuGenre(banc.getState, 'ecartDeLEsquive').options!.map((o) => o.key);
      draineCascade(banc.getState, 30, undefined, (e) => (e.kind === 'ecartDeLEsquive' ? 'rester' : undefined));
      return options.sort();
    };
    sol(plat);
    expect(sens(), 'à plat').toEqual(['N', 'NO', 'O', 'S', 'SO', 'rester']);
    sol(plat.map((h, i) => (i % w < vif(H).pos!.x ? 0 : h)));
    expect(sens(), 'la falaise à l’ouest').toEqual(['N', 'S', 'rester']);
  });

  it('à sa station d’un véhicule, aucun écart : le véhicule ne recule pas sous lui', () => {
    const bibliotheque = bibliothequeDe(CAT), vehicules = bibliotheque['vehicles.json'] as readonly { id: string }[];
    const cat = composer({ ...bibliotheque, 'vehicles.json': [...vehicules, { ...vehicules.find((v) => v.id === 'diligence')!, id: CHAR, stations: [{ station: { id: 'pont' } }] }] }, CAT.composition);
    const { H, E } = duel(false, cat);
    apprendre(vif(H), ECART);
    const battle = banc.getState().battle!, pos = { ...vif(H).pos! };
    const char = combattantDeTest({ id: 'char', label: 'char', camp: 'groupe', creatureId: CHAR, bodyShape: 'vehicule', pos, weapons: [], crewIds: [H.id] } as never);
    banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === H.id ? { ...c, station: 'pont' } : c)).concat(char) } });
    expect(vehiculeDeBord(banc.getState().battle!.combatants, vif(H), cat)?.id, 'prémisse : il est à bord').toBe('char');
    frapper(E, H, esquive);
    expect(draineCascade(banc.getState, 30)).not.toContain('ecartDeLEsquive');
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'char')!.pos).toEqual(pos);
  });

  it('« rester » ne bouge ni ne dégage', () => {
    const { H, E } = duel();
    apprendre(vif(H), ECART);
    const pos = { ...vif(H).pos! };
    frapper(E, H, esquive);
    draineCascade(banc.getState, 30, undefined, (e) => (e.kind === 'ecartDeLEsquive' ? 'rester' : undefined));
    expect(vif(H).pos).toEqual(pos);
    expect(isEngagedWith(vif(H), vif(E), CAT)).toBe(true);
  });

  it('l’IA s’écarte d’elle-même', () => {
    const { H, E } = duel();
    apprendre(vif(E), ECART);
    const avant = distance(H, E);
    frapper(H, E, esquive);
    expect(draineCascade(banc.getState, 30)).not.toContain('ecartDeLEsquive');
    expect(distance(H, E)).toBeGreaterThan(avant);
    expect(isEngagedWith(vif(H), vif(E), CAT)).toBe(false);
  });

  it.each<[string, boolean, AttackResult]>([
    ['sans le Talent', false, esquive],
    ['à la Parade', true, coup(false)],
    ['à la Localisation absente (EERC 030 l.39)', true, { ...coup(false, { defenderDetail: jet(false, 87, 'esquive') }), issue: { genre: 'localisationAbsente', attaquant: 'E', cible: 'H', lieu: 'tete' } } as AttackResult],
    ['touché malgré l’Esquive', true, coup(true, { defenderDetail: jet(false, 87, 'esquive') })],
  ])('%s, aucun écart', (_nom, porteur, res) => {
    const { H, E } = duel();
    if (porteur) apprendre(vif(H), ECART);
    const pos = { ...vif(H).pos! };
    frapper(E, H, res);
    expect(draineCascade(banc.getState, 30)).not.toContain('ecartDeLEsquive');
    expect([vif(H).pos, isEngagedWith(vif(H), vif(E), CAT)]).toEqual([pos, true]);
  });
});

describe('Catfall : la chute subie se rattrape (CRB 021 l.109)', () => {
  /** Les genres d'étape que joue la chute de `metres` de H, son Test posé à `de`, son dé de Dégâts à 1, et sa perte. */
  function choir(porteur: boolean, de: number, metres = 8, prep: (H: Combatant) => void = () => {}): { genres: string[]; perte: number } {
    const { H } = duel();
    poserLesBlessures(vif(H), blessuresDeBase(200, 200, vif(H)));
    if (porteur) apprendre(vif(H), FELIN);
    prep(vif(H));
    const avant = vif(H).wounds.current;
    ouvrirChute(banc.getState, banc.setState, vif(H), metres);
    const genres = draineCascade(banc.getState, 30, (e) => (e.kind === 'chuteRattrapee' ? de : e.kind === 'chuteDe' || e.kind === 'testDeclenche' ? 1 : undefined));
    return { genres, perte: avant - vif(H).wounds.current };
  }

  it('le porteur jette le Test de la chute délibérée, qui réduit la chute ; un autre la subit entière', () => {
    const [porteur, autre] = [choir(true, 1), choir(false, 1)];
    expect([porteur.genres[0], autre.genres.includes('chuteRattrapee')]).toEqual(['chuteRattrapee', false]);
    expect(porteur.perte).toBeLessThan(autre.perte);
  });

  it('la chute qu’un effet inflige (op `fall`) se rattrape de même ; sans le Talent, non', () => {
    const genres = (id: string | null): string[] => {
      const { H } = duel();
      if (id) apprendre(vif(H), id);
      const { forgerUnId } = banc.getState();
      applyLeafOps(banc.getState, banc.setState, vif(H), { type: 'ops', on: 'target', ops: [{ op: 'fall', hauteur: { metres: 8 } }] }, { auteurId: null, idNeuf: forgerUnId });
      return draineCascade(banc.getState, 30);
    };
    expect([genres(FELIN), genres(null)].map((g) => g.includes('chuteRattrapee'))).toEqual([true, false]);
  });

  it('le saut volontaire que le porteur fait sans Test ne se rejette pas', () => {
    const { H, E } = duel();
    apprendre(vif(H), FELIN);
    const scene = pontVitrine.construire(idsDeTest, CAT).scene;
    vif(E).dead = true;
    vif(H).engagedWith = [];
    placeCombatant(vif(H), scene, { x: 7, y: 6, z: 1 });
    banc.setState({ scene });
    donnerUnTourNeuf(banc, H.id, { movedPreAction: false, reachable: new Map(), preview: null });
    const avant = vif(H).wounds.current;
    banc.getState().franchirLArete({ x: 7, y: 5, z: 1 }, 'chute');
    const genres = draineCascade(banc.getState, 30, undefined, (e) => (e.kind === 'declaration-de-chute' ? 'sauter' : undefined));
    expect(genres[0]).toBe('declaration-de-chute');
    expect(genres).not.toContain('chuteRattrapee');
    expect(vif(H).wounds.current).toBeLessThan(avant);
  });

  it('le Test raté laisse la chute entière', () => {
    expect(choir(true, 99).perte).toBe(choir(false, 99).perte);
  });

  it('Inconscient, il la subit entière', () => {
    expect(choir(true, 1, 8, (H) => { poserLEtat(H, 'inconscient', 1, CAT, { auteur: null }); }).genres).not.toContain('chuteRattrapee');
  });

  it('le Talent qui donne l’Avantage « en tombant » inverse le dé de ce Test ; sans lui, non (CRB 021 l.109)', () => {
    const de = (id: string): number | undefined => {
      const { H } = duel();
      apprendre(vif(H), id);
      ouvrirChute(banc.getState, banc.setState, vif(H), 8);
      const [rangee] = avanceJusquAuGenre(banc.getState, 'chuteRattrapee').participants!;
      imposerLesD100(91);
      banc.getState().jetLancer('cascadeEnBande', rangee.id);
      const [jetee] = banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor].participants!;
      return estJete(jetee.result) ? jetee.result.roll : undefined;
    };
    expect([de(FELIN), de(FELIN_SANS_AVANTAGE)]).toEqual([19, 91]);
  });
});

describe('ce que le porteur change à son arme et à la défense adverse', () => {
  const emploi = (c: Combatant, w: Weapon) => effectiveWeapon(w, weaponContextOf(vif(c), w, undefined, undefined, CAT), CAT);

  it('Gunner : le pistolet n’est plus Dangereuse aux mains du porteur (CRB 021 l.302)', () => {
    const { H, E } = duel();
    apprendre(vif(H), ARTILLEUR);
    const pistolet: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 8 }, qualities: [{ id: 'dangereuse' }], range: 20, weaponGroup: 'poudre-noire' };
    expect([H, E].map((c) => hasQuality(emploi(c, pistolet), 'dangereuse', CAT))).toEqual([false, true]);
  });

  it('Strike to Stun : l’arme improvisée est Assommante aux mains du porteur (CRB 021 l.640)', () => {
    const { H, E } = duel();
    apprendre(vif(H), ASSOMMEUR);
    const objet = itemFromTrappingById('arme-improvisee', idsDeTest, undefined, undefined, CAT)!;
    for (const c of [H, E]) {
      vif(c).skills = [{ id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 5 }];
      Object.assign(vif(c), { items: [objet], loadouts: [{ id: 'set', main: objet.uid }], activeLoadoutId: 'set' });
      recomputeLoadout(vif(c), CAT);
    }
    expect([H, E].map((c) => hasQuality(emploi(c, vif(c).weapons[0]), 'assommante', CAT))).toEqual([true, false]);
    expect(hasQuality(emploi(H, MELEE), 'assommante', CAT), 'une arme employée comme telle').toBe(false);
  });

  it('In-fighter : la défense de l’adversaire porte `sansAllonge` contre le porteur seul (CRB 021 l.336)', () => {
    const { H, E } = duel();
    const env = () => defenseEnv(banc.getState(), vif(E), vif(H), undefined).sansAllonge;
    expect(env()).toBeUndefined();
    apprendre(vif(H), AU_CONTACT);
    expect(env()).toBe(true);
  });

  it('Strike Mighty Blow : le coup lit l’Avantage de son propre jet (CRB 021 l.632)', () => {
    /** Les Dégâts du coup de H contre E, ses points d'élan `elan`, au Talent `talent`, au d100 imposé 12. */
    const degats = (elan: number, talentId?: string): number => {
      const { H, E } = duel();
      if (talentId) apprendre(vif(H), talentId);
      poserLElan(vif(H), elan);
      imposerLesD100(12);
      const { damage } = resolveMelee(vif(H), vif(E), MELEE, desDe(battleRng()), { defense: 'aucune' }, CAT);
      vi.restoreAllMocks();
      return damage!;
    };
    expect([degats(1, COGNEUR) - degats(1), degats(0, COGNEUR) - degats(0)]).toEqual([2, 1]);
  });

  it('Careful Strike : l’aperçu de l’attaque visée tient compte de l’Avantage attendu (CRB 021 l.101)', () => {
    const { H, E } = duel();
    apprendre(vif(H), VISEUR);
    const dr = () => previewAttack(banc.getState, vif(H), vif(E), 'tete').modsDR?.find((l) => l.ref?.id === 'viser-une-localisation')?.dr ?? 0;
    expect(dr()).toBe(-1);
    poserLElan(vif(H), 1);
    expect(dr()).toBe(0);
  });
});
