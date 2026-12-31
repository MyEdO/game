import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { ownsLocal, intentAllowedFor } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import { castingBaseValue, incantationArcane } from '../engine/canauxDeMagie';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { oppositionEnCours, rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le Sorcier et son compagnon au combat, un seul ennemi debout, Démoniaque comme l'exige Fauche-démon. LDB 48 l.460 */
function auCombat() {
  const caster = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
  caster.spells = ['fauche-demon'];
  const compagnon = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 31 });
  banc.setState({ party: [caster, compagnon] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  const b = banc.getState().battle!;
  const lu = (id: string) => garanti(b.combatants.find((c) => c.id === id), id, 'combattant');
  const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  autres.forEach((e) => { e.dead = true; });
  E.groups = ['demon'];
  const H = lu(caster.id);
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 12, y: 10 };
  banc.setState({ battle: { ...b } });
  return { H, E, T: lu(compagnon.id) };
}

/** `H` valide Fauche-démon sur `cible`, son Test réussi de `sl` DR ; sa valeur nue départage. LDB 12 l.160 */
const incanter = (H: Combatant, cible: Combatant, sl: number) =>
  validerLeSortOppose(banc, H.id, cible.id, { cast: true, roll: 30, target: 70, sl: drFixe(sl), base: castingBaseValue(H, incantationArcane()), isCritical: false, isFumble: false });
const enJeu = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

describe('Incantation opposée : la cible jette son Test contre celui du lanceur', () => {
  it('le Test s’ouvre sur la Force Mentale, face au jet figé du lanceur, avant que le Sort s’applique (LDB 48 l.460)', () => {
    const { H, E } = auCombat();
    mettreLeMJ(banc);
    incanter(H, E, 6);
    const s = banc.getState();
    expect(oppositionEnCours(s)?.meta?.opposed).toMatchObject({ attackerId: H.id, aT: { roll: 30, target: 70, sl: 6 } });
    expect(rangeeOpposee(s, E.id)).toMatchObject({ teste: { characteristic: 'force-mentale' }, result: null });
    expect([incantationEnCours(s), enJeu(E.id).dead ?? false]).toEqual([null, false]);
  });

  it('le lanceur l’emporte au DR : la cible Démoniaque est annihilée', () => {
    const { H, E } = auCombat();
    E.characteristics['force-mentale'] = 20;
    incanter(H, E, 6);
    banc.getState().jetValider('cascade');
    expect(enJeu(E.id).dead).toBe(true);
  });

  it('la cible l’emporte : le Sort ne lui fait rien', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, E } = auCombat();
    E.characteristics['force-mentale'] = 100;
    poserLesBlessures(E, blessuresDeBase(20, 12, E));
    incanter(H, E, 0);
    banc.getState().jetValider('cascade');
    expect([oppositionEnCours(banc.getState()), enJeu(E.id).wounds.current, enJeu(E.id).dead ?? false]).toEqual([undefined, 12, false]);
  });

  it('la ligne de la cible dit sa Force Mentale nue, son État et sa cible (LDB 12 l.166)', () => {
    const { H, E } = auCombat();
    mettreLeMJ(banc);
    E.characteristics['force-mentale'] = 40;
    E.skills = [];
    poserLEtat(E, COND.extenue, 1, catalogueDuProcessus());
    incanter(H, E, 6);
    const { base, mods, target } = rangeeOpposee(banc.getState(), E.id);
    expect({ base, mods: mods?.map((m) => [m.label, m.value]), target }).toEqual({ base: 40, mods: [['Exténué', -10]], target: 30 });
  });
});

/** Les sièges d'une table à trois : l'hôte (0), qui tient le lanceur, Antoine (1), et Béa (2). #949, #1028 */
const SIEGES = { 0: 'Hôte', 1: 'Antoine', 2: 'Béa' };

describe('Incantation opposée à plusieurs sièges : la rangée suit la possession de la cible', () => {
  const voitLaFenetre = (seat: number): boolean => {
    banc.setState({ net: { ...banc.getState().net, mySeat: seat } });
    const s = banc.getState();
    const owner = modalOwnerOf(s);
    return owner === '*' || owner === null || ownsLocal(s, owner);
  };
  const jettentPour = (id: string) => [0, 1, 2].filter((seat) => intentAllowedFor(banc.getState(), seat, 'jetLancer', ['cascadeEnBande', id]));

  it('la cible d’un autre siège : lui seul voit la fenêtre et jette', () => {
    const { H, T } = auCombat();
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, seatNames: SIEGES, ownership: { [T.id]: 1 } } });
    incanter(H, T, 6);
    expect(rangeeOpposee(banc.getState(), T.id)).toMatchObject({ interactive: true, result: null });
    expect(jettentPour(T.id)).toEqual([1]);
    expect(voitLaFenetre(1)).toBe(true);
  });

  it('le Test dû ne se passe pas : valider avant de jeter ne ferme rien', () => {
    const { H, T } = auCombat();
    incanter(H, T, 6);
    banc.getState().jetValider('cascade');
    expect(rangeeOpposee(banc.getState(), T.id).result).toBeNull();
    banc.getState().jetLancer('cascadeEnBande', T.id);
    banc.getState().jetValider('cascade');
    expect(oppositionEnCours(banc.getState())).toBeUndefined();
  });

  it('une cible que nul siège ne tient jette son Test d’office : il ne reste qu’à le lire', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, T } = auCombat();
    T.aiControlled = true;
    incanter(H, T, 4);
    expect(rangeeOpposee(banc.getState(), T.id)).toMatchObject({ interactive: false, result: { roll: expect.any(Number) } });
    banc.getState().jetValider('cascade');
    expect(oppositionEnCours(banc.getState())).toBeUndefined();
  });

  it('l’ennemi que tient le siège MJ : ce siège seul jette', () => {
    const { H, E } = auCombat();
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 2, gmSeat: 2, ownership: {}, seatNames: SIEGES } });
    incanter(H, E, 4);
    expect(rangeeOpposee(banc.getState(), E.id)).toMatchObject({ interactive: true, result: null });
    expect(jettentPour(E.id)).toEqual([2]);
  });
});
