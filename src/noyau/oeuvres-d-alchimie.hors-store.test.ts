/**
 * Ce que font en jeu les œuvres de l'alchimiste (MyEdO/game#7701) : la poudre noire améliorée évite l'Incident de tir, celle de
 * Leonardo porte 2 Dégâts de plus, l'Al-kahest dissout une porte, le prisme de pouvoir tourne un Vent du lieu. VDM 21 l.93-166
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { weaponWithAmmo } from '../engine/items/munitions';
import { drDuJetDeFocalisation, lignesDuTestDeMagie } from '../engine/testDeMagie';
import { type SpellLike } from '../engine/canauxDeMagie';
import { ventsDominants, type MagicEnvironment } from '../engine/magicEnvironment';
import type { OupsResolved } from '../engine/oups';
import { apportsDeLaFiche } from '../engine/apportsDeLaFiche';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { sommeDesModificateursDR, type Combatant, type ItemInstance, type SkillInstance, type Weapon } from '../engine/types';
import { testValue } from '../engine/skills';
import { cibleDuTest } from '../engine/tests';
import { garanti } from '../lib/garanti';
import { applyOups } from './combat/oups';
import { gestesDeLObjet } from './gestesDeLObjet';
import type { BattleState } from './etatDeBataille';
import { magieDuLieu } from './magieDuLieu';
import { jeterAuRound, testEtendu } from './testEtendu.testkit';
import { porteFrappee } from './porteAEnfoncer.testkit';
import { emptyScene } from './monde/sceneNeuve';

const neuf = (id: string, qty = 1): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet'), qty });
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); setDesFixes(true); });
afterEach(() => setDesFixes(false));

describe('les poudres (VDM 21 l.93-96, l.134-136)', () => {
  const INCIDENT: OupsResolved = { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 44, kind: 'misfire', label: 'Incident de Tir !', explosion: { dr: 4 } };
  const pistolet = (): Weapon => ({ uid: 'pistolet', label: 'Pistolet', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [] }) as unknown as Weapon;
  /** Le tireur dont le pistolet, chargé de `munition`, connaît l'Incident de tir `INCIDENT`. */
  function incident(munition: string): { arme: Weapon; lui: () => Combatant } {
    const arme = weaponWithAmmo(pistolet(), neuf(munition));
    const c = combattantDeTest({ id: 'tireur', label: 'Tireur', camp: 'groupe', wounds: blessuresDeBase(30), weapons: [arme], characteristics: { 'capacite-de-tir': 40, endurance: 40 } as Combatant['characteristics'],
      skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 20 } as SkillInstance] });
    banc.setState({ battle: { combatants: [c], order: [c.id], baseOrder: [c.id], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState, mode: 'battle', scene: emptyScene('s'), party: [c] });
    const lui = () => banc.getState().battle!.combatants[0];
    applyOups(banc.getState, banc.setState, lui(), arme, INCIDENT, new Map());
    return { arme, lui };
  }
  const etape = () => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
  const perdues = (c: Combatant) => c.wounds.max - c.wounds.current;

  it.each([[31, 0, true], [92, 9, false]])('la poudre améliorée : un Test de Projectiles Intermédiaire à %i ; %i Blessures, arme gardée %j', (de, blessures, gardee) => {
    const { lui } = incident('poire-de-poudre-noire-amelioree');
    const st = etape();
    expect([st?.kind, st?.difficulty, st?.target, perdues(lui())]).toEqual(['incidentEvite', 'intermediaire', 60, 0]);
    banc.getState().jetLancer('cascade', st!.id);
    banc.getState().jetImposerLeResultat('cascade', de, st!.id);
    banc.getState().jetValider('cascade');
    expect([perdues(lui()), lui().weapons.some((w) => w.uid === 'pistolet')]).toEqual([blessures, gardee]);
  });

  it('la poudre ordinaire n’offre pas ce Test ; celle de Leonardo porte ses 2 Dégâts de plus dans l’Incident', () => {
    const [ordinaire, leonardo] = ['poire-de-poudre-noire', 'poudre-alchimique-de-leonardo'].map((id) => perdues(incident(id).lui()));
    expect(etape()?.kind).not.toBe('incidentEvite');
    expect([ordinaire, leonardo - ordinaire]).toEqual([9, 2]);
  });
});

describe('l’Al-kahest (VDM 21 l.127-129)', () => {
  it('une fiole ouvre la porte la plus solide, et s’y use', () => {
    const fioles = neuf('al-kahest', 2);
    const h = combattantDeTest({ id: 'h', label: 'Gerhardt', camp: 'groupe', wounds: blessuresDeBase(12), weapons: [unarmedWeapon()], items: [fioles], characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40 } as Combatant['characteristics'] });
    banc.setState({ party: [h], flags: {} });
    banc.getState().enfoncerLaPorte({ label: 'Porte', doorBE: 12, doorB: 60, heroIds: [h.id] });
    banc.getState().jetRegler('cascadeEnBande', 'arme', fioles.uid, h.id);
    banc.getState().jetLancer('cascadeEnBande', h.id);
    banc.getState().jetImposerLeResultat('cascadeEnBande', 5, h.id);
    banc.getState().jetValider('cascade');
    expect(porteFrappee(banc.getState())).toBeNull();
    expect(banc.getState().party[0].items!.find((i) => i.uid === fioles.uid)?.qty).toBe(1);
  });
});

describe('le prisme de pouvoir (VDM 21 l.148-166)', () => {
  function sorcier(spec?: string, dominant: string | null = 'dhar'): { uid: string } {
    const prisme = neuf('prisme-de-pouvoir');
    banc.setState({
      party: [combattantDeTest({ id: 's', label: 'S', camp: 'groupe', items: [prisme], talents: spec ? [{ talentId: 'magie-des-arcanes', spec, times: 1 }] : [], skills: [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 60 } as SkillInstance] })],
    });
    banc.getState().chargerLeProjet({ scenes: [{ ...emptyScene('lieu', 10, 10), ...(dominant && { magie: { saturationLevelId: 'elevee', dominantWinds: [dominant] } }) }], entryId: 'lieu', projet: null } as never);
    return { uid: prisme.uid };
  }
  const poses = (uid: string) => {
    const usages = gestesDeLObjet(banc.getState(), 's', uid)?.utiliser;
    return usages && 'choix' in usages ? usages.choix.filter((c) => c.geste.verbe === 'poserLePrisme') : [];
  };
  function tester(...des: number[]): void {
    for (const de of des) {
      jeterAuRound(banc, de);
      banc.getState().jetValider('cascade');
    }
  }

  it.each([['attirer', 5, 'dhar', ['dhar', 'feu']], ['alterer', 20, 'cieux', ['feu']]] as const)('%s : à %i DR, le lieu donne au Vent du sorcier ce qu’il donnait à %s', (voie, drCible, dominant, dominants) => {
    const { uid } = sorcier('feu', dominant);
    expect(poses(uid).filter((c) => !c.refus).map((c) => c.geste.args)).toEqual([[uid, voie]]);
    banc.actions.poserLePrisme(uid, voie);
    expect(testEtendu(banc.getState())).toMatchObject({ drCible });
    for (let i = 0; i < 20 && testEtendu(banc.getState()); i++) tester(1);
    expect(ventsDominants(magieDuLieu(banc.getState(), banc.getState().party[0]))).toEqual(dominants);
    expect(poses(uid)).toHaveLength(2);
    banc.getState().entrerDansLaScene(emptyScene('ailleurs', 6, 6));
    expect(ventsDominants(magieDuLieu(banc.getState(), banc.getState().party[0]))).toBeUndefined();
    banc.getState().quitterLaScene('lieu');
    expect(ventsDominants(magieDuLieu(banc.getState(), banc.getState().party[0])), 'parti puis revenu').toEqual(dominants);
  });

  it('en mer, Kristine échange Feu contre Vie : sa Focalisation double au lieu de perdre 1 DR (l.796)', () => {
    const { uid } = sorcier('feu', null);
    expect(poses(uid).every((c) => c.refus)).toBe(true);
    banc.setState({ travelPlan: { mode: 'mer' } as never });
    expect(poses(uid).map((c) => [c.geste.args[1], !c.refus])).toEqual([['attirer', true], ['alterer', true]]);
    banc.actions.poserLePrisme(uid, 'alterer');
    for (let i = 0; i < 20 && testEtendu(banc.getState()); i++) tester(1);
    const env = magieDuLieu(banc.getState(), banc.getState().party[0]);
    expect(env.refraction).toEqual({ de: { id: 'vie' }, vers: { id: 'feu' }, echange: true });
    const feu = { domain: { id: 'feu' } } as SpellLike;
    const focalise = (lieu: MagicEnvironment) => [sommeDesModificateursDR(lignesDuTestDeMagie(banc.getState().party[0], 'focalisation', 'toujours', { spell: feu, sea: { atSea: true }, env: lieu })),
      drDuJetDeFocalisation(banc.getState().party[0], feu, { success: true, sl: 3 }, true, lieu).dr];
    expect([focalise({}), focalise(env)]).toEqual([[-1, 3], [0, 6]]);
  });

  it('en un lieu qui ne favorise aucun Vent, la Lumière n’y gagne rien : son -1 DR est le sien (VDM 23 l.27)', () => {
    const { uid } = sorcier('lumiere', null);
    expect(poses(uid).every((c) => c.refus)).toBe(true);
    const lumiere = { domain: { id: 'lumiere' } } as SpellLike;
    const env: MagicEnvironment = { refraction: { de: { id: 'metal' }, vers: { id: 'lumiere' }, echange: true } };
    expect(lignesDuTestDeMagie(banc.getState().party[0], 'incantation', 'toujours', { spell: lumiere, env }).map((l) => l.dr)).toEqual([-1]);
  });

  it('sans Domaine à servir, ne se pose pas', () => {
    const { uid } = sorcier();
    banc.actions.poserLePrisme(uid, 'attirer');
    expect(testEtendu(banc.getState())).toBeNull();
  });
});

describe('les instruments (VDM 21 l.99, l.109, l.140-144)', () => {
  const porteur = (id: string) => combattantDeTest({ id: 'p', label: 'P', camp: 'groupe', items: [{ ...neuf(id), equipped: true }] });
  const drDesPassifsDe = (id: string, skill: string, contexte?: 'lieuxMagiques') => apportsDeLaFiche(porteur(id), { teste: { skill: { id: skill } }, contexte }, cibleDuTest(40), catalogueDuProcessus()).dr;

  it('la boussole aimantée donne 2 DR d’Orientation', () => {
    expect([skillDRBonus(porteur('boussole-aimantee'), { id: 'orientation' }), skillDRBonus(porteur('boussole-aimantee'), { id: 'perception' })]).toEqual([2, 0]);
  });
  it('la boussole d’argent météorique en donne 2 pour localiser un lieu magique, aucun ailleurs', () => {
    expect([drDesPassifsDe('boussole-d-argent-meteorique', 'orientation', 'lieuxMagiques'), drDesPassifsDe('boussole-d-argent-meteorique', 'orientation')]).toEqual([2, 0]);
  });
  it('le télescope donne +20 en Perception de ce qui est éloigné, rien de près', () => {
    const valeur = (contexte?: 'objetsEloignes') => testValue(porteur('telescope'), { skill: { id: 'perception' }, ...(contexte ? { contexte } : {}) });
    expect(valeur('objetsEloignes') - valeur()).toBe(20);
  });
});
