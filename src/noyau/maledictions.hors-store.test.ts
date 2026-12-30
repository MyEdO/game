/**
 * Le Bienfait et le Méfait d'un objet maudit jouent par ses seules Qualités, d'où qu'elles viennent.
 * VDM 12 l.776-930 ; VDM 02 l.410
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { effectiveArmourAt } from '../engine/characteristics';
import { isFrenzied } from '../engine/psychology';
import { desarmer } from './combat/desarmement';
import { lignesDAttaqueDeLObjet, lignesDeParadeDeLObjet } from '../engine/qualities/dispatch';
import { qualitesQuiServent } from '../engine/pieceDArmure';
import { testValue } from '../engine/skills';
import { gestesDesEffets } from '../engine/gesteOffert';
import { effetAgit } from '../engine/suspension';
import { attaqueImposee } from '../engine/conditions';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { bonusDe } from '../engine/characteristics';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { degatsAuDR, type AttackResult } from '../engine/combat';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
const cat = () => banc.getState().catalogue;

describe('les malédictions jouent par les Qualités de l’objet (VDM 12 l.776-930)', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); banc.getState().ensemencerLeTirage(7); });

  const objet = (id: string, qualities?: QualityInstance[]): ItemInstance => {
    const it = itemFromTrappingById(id, idsDeTest)!;
    return { ...it, equipped: true, ...(qualities ? { qualities } : {}) };
  };
  function setup(porte: ItemInstance) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const E = b.combatants.find((c) => c.kind === 'ennemi')!;
    H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
    for (const c of [H, E]) c.wounds = blessuresDeBase(40, 40, c);
    H.items = [porte];
    if (porte.kind === 'melee') { H.loadouts = [{ id: 'set', main: porte.uid }] as Combatant['loadouts']; H.activeLoadoutId = 'set'; }
    recomputeLoadout(H);
    return { H: acteur(H.id), E: acteur(E.id) };
  }
  const acteur = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  const touche = (over: Partial<AttackResult>): AttackResult => ({
    hit: true, attackerRoll: 45, netSL: 4, location: 'corps',
    damage: 6, woundsLost: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, ...over,
  });
  /** `de` frappe `sur` de `arme` ; chaque d100 de la suite tombe sur `d100`. */
  const frapper = (de: Combatant, sur: Combatant, arme: ItemInstance, over: Partial<AttackResult>, d100 = 99) => {
    applyAttackResult(banc.getState, banc.setState, de, sur, weaponFromItem(arme), touche(over), { suite: { passe: PASSE } });
    draineCascade(banc.getState, 200, () => d100);
  };

  it('le Bienfait de la dague et le Méfait de la hache, posés sur une épée ordinaire, jouent les deux', () => {
    const epee = objet('epee', [{ id: 'maudit' }, { id: 'adresse-maudite', value: 20 }, { id: 'fureur-incessante' }]);
    let { H, E } = setup(epee);
    const arme = weaponFromItem(epee);
    expect(lignesDAttaqueDeLObjet(arme, { attaquant: H, cible: E }, cat()).map((l) => l.value)).toEqual([20]);
    expect(lignesDeParadeDeLObjet(arme, cat()).map((l) => l.value)).toEqual([20]);
    expect(lignesDAttaqueDeLObjet(weaponFromItem(objet('dague')), { attaquant: H, cible: E }, cat()), 'une autre arme n’y gagne rien (VDM 12 l.827)').toEqual([]);
    frapper(H, E, epee, { woundsLost: 0 });
    expect(isFrenzied(acteur(H.id)), 'sans Blessure, aucun Test').toBe(false);
    frapper(acteur(H.id), acteur(E.id), epee, {});
    expect(isFrenzied(acteur(H.id))).toBe(true);
    expect(effetAgit(acteur(H.id), 'frenesie-tenace')).toBe(true);
    ({ H, E } = { H: acteur(H.id), E: acteur(E.id) });
    desarmer(banc.getState, banc.setState, E, H, H.weapons.find((w) => w.uid === epee.uid)!, 'chute');
    expect([isFrenzied(acteur(H.id)), effetAgit(acteur(H.id), 'frenesie-tenace')]).toEqual([false, false]);
  });

  it('chaque essai contre la fureur pèse −10 sur le suivant', () => {
    const hache = objet('hache-de-fureur-incessante');
    const { H, E } = setup(hache);
    frapper(H, E, hache, {}, 1);
    frapper(acteur(H.id), acteur(E.id), hache, {}, 1);
    expect((acteur(H.id).activeEffects ?? []).filter((e) => e.testModContexte === 'malediction').map((e) => e.testMod)).toEqual([-10, -10]);
  });

  it('la dague vole un Point de Chance à +2 DR ou moins, rien au-delà', () => {
    const dague = objet('dague-voleuse-de-chance');
    const { H, E } = setup(dague);
    H.fortune = 3;
    frapper(H, E, dague, { netSL: 3 });
    expect(acteur(H.id).fortune).toBe(3);
    frapper(acteur(H.id), acteur(E.id), dague, { netSL: 2 });
    expect(acteur(H.id).fortune).toBe(2);
  });

  it('la cotte fait fuir qui rate son Calme, et ne protège plus tant qu’il fuit', () => {
    const cotte = objet('cotte-de-mailles-de-bravoure-usurpee');
    const { H, E } = setup(cotte);
    expect(effectiveArmourAt(H, 'corps')).toBe(3);
    frapper(E, H, objet('epee'), {});
    expect(effetAgit(acteur(H.id), 'bravoure-usurpee')).toBe(true);
    expect(effectiveArmourAt(acteur(H.id), 'corps')).toBe(0);
  });

  it('l’épée de retenue se coince, et s’arrache par une Action', () => {
    const epee = objet('epee-de-retenue');
    const { H, E } = setup(epee);
    frapper(H, E, epee, { netSL: 2 });
    expect(effetAgit(acteur(H.id), 'lame-coincee'), 'aucune armure').toBe(false);
    acteur(E.id).items = [objet('cotte-de-mailles-de-bravoure-usurpee', [])];
    frapper(acteur(H.id), acteur(E.id), epee, { netSL: 2 });
    expect(effetAgit(acteur(H.id), 'lame-coincee')).toBe(true);
    const [geste] = gestesDesEffets(acteur(H.id));
    banc.setState((x) => ({ battle: x.battle && { ...x.battle, turn: x.battle.order.indexOf(H.id), acted: false } }));
    banc.actions.jouerLeGesteOffert(H.id, geste.id);
    draineCascade(banc.getState, 200, () => 1);
    expect(effetAgit(acteur(H.id), 'lame-coincee')).toBe(false);
  });

  it('le second vacarme du déchireur fait saigner qui l’entend', () => {
    const marteau = objet('dechireur-de-sociabilite');
    const { H, E } = setup(marteau);
    const saigne = () => [H, E].map((c) => !!acteur(c.id).conditions?.some((x) => x.id === 'hemorragique'));
    frapper(H, E, marteau, { netSL: 3 });
    expect(saigne()).toEqual([false, false]);
    frapper(acteur(H.id), acteur(E.id), marteau, { netSL: 3 });
    expect(saigne()).toEqual([true, true]);
  });

  it('le fléau désigne son porteur à tous ses adversaires dès qu’il est Engagé', () => {
    const fleau = objet('fleau-d-attention-non-sollicitee');
    const { H, E } = setup(fleau);
    expect(attaqueImposee(E, cat())).toBeUndefined();
    frapper(H, E, fleau, {});
    banc.setState((x) => ({ battle: x.battle && { ...x.battle } }));
    expect(attaqueImposee(acteur(E.id), cat())).toMatchObject({ parmi: 'designee', designee: H.id });
  });

  it('les bottes ne laissent pas de trace aux pieds, et trahissent la Discrétion jusque dans le sac', () => {
    for (const equipped of [true, false]) {
      const { H } = setup({ ...objet('bottes-du-remords-soudain'), equipped });
      const servent = qualitesQuiServent(H, H.items![0], cat());
      expect(servent.some(({ caps }) => caps?.sansTrace)).toBe(equipped);
      const nu = { ...H, items: [] };
      expect(testValue(H, { skill: { id: 'discretion' } }, undefined, cat()) - testValue(nu, { skill: { id: 'discretion' } }, undefined, cat())).toBe(-100);
    }
  });

  it.each([[6, 0], [7, 1], [10, 4]])('la fibule au sac, d10 à %i : le coup manqué touche à +%i DR (l.866)', (de, dr) => {
    const { H, E } = setup({ ...objet('fibule-d-attraction-non-souhaitee'), equipped: false });
    const avant = H.wounds.current;
    const jet = { label: 'Attaque', base: 40, modifier: 0, target: 40, roll: 62, sl: -2, success: false } as AttackResult['attackerDetail'];
    applyAttackResult(banc.getState, banc.setState, E, H, weaponFromItem(objet('epee')), touche({ hit: false, attackerRoll: 62, attackerDetail: jet, netSL: -2, location: undefined, damage: undefined, woundsLost: undefined, advantageTo: null }), { suite: { passe: PASSE } });
    const kinds = draineCascade(banc.getState, 200, (e) => (e.kind === 'sauvegarde' ? de : 99));
    expect(kinds).toContain('sauvegarde');
    const perdues = avant - acteur(H.id).wounds.current;
    if (!dr) expect(perdues).toBe(0);
    else expect(perdues).toBe(blessuresAuDR(E, H, dr));
  });
  const blessuresAuDR = (E: Combatant, H: Combatant, dr: number): number =>
    Math.max(1, degatsAuDR(E, weaponFromItem(objet('epee')), 62, dr, cat()) - bonusDe(H, 'endurance'));
});
