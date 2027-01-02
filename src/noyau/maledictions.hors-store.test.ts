/**
 * Le Bienfait et le Méfait d'un objet maudit jouent par ses seules Qualités, d'où qu'elles viennent.
 * VDM 78 l.3-139 ; VDM 12 l.52
 */
import { poserLInventaire } from '../engine/items/pose';
import { poserLesBlessures } from '../engine/characteristics';
import { issuesDuTest } from '../engine/porteeDUnTest';
import { testDuLancement } from '../engine/canauxDeMagie';
import { jouerLIssueDuTest } from './declenchement';
import { cibleDeLaLigne, refusDEvaluation } from './inspectionDeLEtal';
import type { AttackResult } from '../engine/modeDeCombat';
import { degatsAuDR } from '../engine/toucheResolue';
import { cibleDuTesteur, combatTestPenalty } from '../engine/porteeDUnTest';
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { evitePour } from './accueil';
import { imposerLesD100 } from './battleRng.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { effectiveArmourAt } from '../engine/characteristics';
import { ciblesDeLAcharne, isFrenzied } from '../engine/psychology';
import { desarmer } from './combat/desarmement';
import { lignesDAttaqueDeLObjet, lignesDeParadeDeLObjet } from '../engine/qualities/dispatch';
import { qualitesQuiServent } from '../engine/pieceDArmure';
import { testValue } from '../engine/skills';
import { gestesDesEffets } from '../engine/gesteOffert';
import { effetAgit, effetsAgissants } from '../engine/suspension';
import { attaqueImposee } from '../engine/tourImpose';
import { applyOps } from '../engine/ops';
import { evaluateTest } from '../engine/tests';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { bonusDe } from '../engine/characteristics';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import { coupDeTest, issueDuCoupDeTest } from '../engine/journal.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { cibleImposee, mouvementImpose } from './refusDuTour';
import { advanceTurn } from './combat/passageDuTour';
import { voileDuLieu } from './meteoDuLieu';
import { franchirLesAuras } from './combat/entreeDansLAura';
import { libererLesEspritsDesObjetsBrises } from './espritsDesObjets';
import { refusDuLancer } from './combat/incantation';
import { bonusAuChoixDuJet } from '../engine/lecture';
import { detruireLObjetVise } from '../engine/items/usure';
import { revelerLObjet } from '../engine/items/connaissance';
import { campOf } from '../engine/relations';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { findSpellById } from '../data';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
const cat = () => banc.getState().catalogue;

/** La fureur, d'un autre Test et d'un autre malus, et l'arme qui la porte. */
const AUTRE_FUREUR = 'fureur-du-banc';
poserLeDataset('qualities', (livre) => {
  const { effects, ...reste } = livre.find((q) => q.id === 'fureur-incessante')!;
  const autres = JSON.parse(JSON.stringify(effects).replace(/"force-mentale"/g, '"endurance"').replace(/"amount":-10/g, '"amount":-25'));
  return [...livre, { ...reste, id: AUTRE_FUREUR, label: AUTRE_FUREUR, effects: autres } as never];
});
poserLeDataset('trappings', (livre) => [...livre, { ...livre.find((t) => t.id === 'hache-de-fureur-incessante')!, id: 'arme-du-banc', label: 'arme-du-banc', qualities: [{ id: 'maudit' }, { id: AUTRE_FUREUR }] } as never]);

describe('les malédictions jouent par les Qualités de l’objet (VDM 78 l.3-139)', () => {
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
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
    for (const c of [H, E]) poserLesBlessures(c, blessuresDeBase(40, 40, c));
    poserLInventaire(H, [porte]);
    if (porte.kind === 'melee') { H.loadouts = [{ id: 'set', main: porte.uid }] as Combatant['loadouts']; H.activeLoadoutId = 'set'; }
    recomputeLoadout(H);
    return { H: acteur(H.id), E: acteur(E.id) };
  }
  const acteur = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  const touche = ({ hit = true, ...over }: Partial<AttackResult>): AttackResult => coupDeTest(hit, {
    attackerRoll: 45, netSL: 4, location: 'corps',
    damage: 6, woundsLost: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: issueDuCoupDeTest(hit), ...over,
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
    expect(lignesDAttaqueDeLObjet(weaponFromItem(objet('dague')), { attaquant: H, cible: E }, cat()), 'une autre arme n’y gagne rien (VDM 78 l.52)').toEqual([]);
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
    expect(combatTestPenalty(acteur(H.id), { characteristic: 'force-mentale', contexte: 'malediction' }, cat())).toBe(-20);
  });

  it('une arme d’un autre Test et d’un autre malus joue la même Qualité', () => {
    const arme = objet('arme-du-banc');
    const { H, E } = setup(arme);
    const malus = () => (['endurance', 'force-mentale'] as const).map((characteristic) => combatTestPenalty(acteur(H.id), { characteristic, contexte: 'malediction' }, cat()));
    frapper(H, E, arme, {}, 1);
    expect([malus(), isFrenzied(acteur(H.id))]).toEqual([[-25, 0], false]);
    frapper(acteur(H.id), acteur(E.id), arme, {}, 99);
    expect([malus(), isFrenzied(acteur(H.id)), effetAgit(acteur(H.id), 'frenesie-tenace')]).toEqual([[-50, 0], true, true]);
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
    poserLInventaire(acteur(E.id), [objet('cotte-de-mailles-de-bravoure-usurpee', [])]);
    frapper(acteur(H.id), acteur(E.id), epee, { netSL: 2 });
    expect(effetAgit(acteur(H.id), 'lame-coincee')).toBe(true);
    const [geste] = gestesDesEffets(acteur(H.id));
    banc.setState((x) => ({ battle: x.battle && { ...x.battle, turn: x.battle.order.indexOf(H.id), acted: false } }));
    banc.actions.jouerLeGesteOffert(H.id, geste.id);
    draineCascade(banc.getState, 200, () => 1);
    expect(effetAgit(acteur(H.id), 'lame-coincee')).toBe(false);
  });

  it.each(['corps', 'jambeG'] as const)('l’épée lit l’armure de la Localisation touchée : %s (VDM 78 l.76)', (location) => {
    const epee = objet('epee-de-retenue');
    const { H, E } = setup(epee);
    poserLInventaire(E, [objet('cotte-de-mailles-de-bravoure-usurpee', [])]);
    frapper(H, E, epee, { netSL: 2, location });
    expect(effetAgit(acteur(H.id), 'lame-coincee')).toBe(location === 'corps');
  });

  it('le vacarme n’assourdit pas qui porte un casque, mais le blesse (VDM 78 l.62)', () => {
    const marteau = objet('dechireur-de-sociabilite');
    const { H, E } = setup(marteau);
    poserLInventaire(E, [objet('heaume')]);
    recomputeLoadout(E);
    const avant = [H, E].map((c) => c.wounds.current);
    frapper(H, E, marteau, { netSL: 3, woundsLost: 0 });
    expect([H, E].map((c) => !!acteur(c.id).conditions.some((x) => x.id === 'assourdi'))).toEqual([true, false]);
    expect([H, E].map((c, i) => avant[i]! - acteur(c.id).wounds.current)).toEqual([1, 1]);
  });

  it.each(['sonne', 'inconscient'])('la fureur finit quand son porteur est %s (VDM 78 l.109)', (etat) => {
    const hache = objet('hache-de-fureur-incessante');
    const { H, E } = setup(hache);
    frapper(H, E, hache, {});
    expect(isFrenzied(acteur(H.id))).toBe(true);
    applyOps(acteur(H.id), [{ op: 'condition', id: { id: etat }, value: 1 }] as GameOp[], { catalogue: cat(), auteurId: null, idNeuf: idsDeTest });
    draineCascade(banc.getState);
    expect([isFrenzied(acteur(H.id)), effetAgit(acteur(H.id), 'frenesie-tenace')]).toEqual([false, false]);
  });

  it('la cotte et la hache portées ensemble comptent chacune ses essais (VDM 78 l.44, VDM 78 l.109)', () => {
    const hache = objet('hache-de-fureur-incessante');
    const { H, E } = setup(hache);
    const calme = () => testValue(acteur(H.id), { skill: { id: 'calme' } }, undefined, cat()) + combatTestPenalty(acteur(H.id), { skill: { id: 'calme' }, contexte: 'malediction' }, cat());
    const avant = calme();
    frapper(H, E, hache, {}, 1);
    expect(combatTestPenalty(acteur(H.id), { characteristic: 'force-mentale', contexte: 'malediction' }, cat())).toBe(-10);
    expect(calme()).toBe(avant);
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

  it('le fléau désigne son porteur à tous ses adversaires dès sa première attaque, pas avant (VDM 78 l.95)', () => {
    const fleau = objet('fleau-d-attention-non-sollicitee');
    const { H, E } = setup(fleau);
    frapper(E, H, objet('epee'), {});
    banc.setState((x) => ({ battle: x.battle && { ...x.battle } }));
    expect(attaqueImposee(acteur(E.id), cat()), 'Engagé sans avoir attaqué').toBeUndefined();
    frapper(acteur(H.id), acteur(E.id), fleau, {});
    banc.setState((x) => ({ battle: x.battle && { ...x.battle } }));
    expect(attaqueImposee(acteur(E.id), cat())).toMatchObject({ parmi: 'designee', designee: H.id });
  });

  it('les bottes ne laissent pas de trace aux pieds, et ratent toute Discrétion, 01 compris, jusque dans le sac (VDM 78 l.35)', () => {
    for (const equipped of [true, false]) {
      const { H } = setup({ ...objet('bottes-du-remords-soudain'), equipped });
      const servent = qualitesQuiServent(H, H.items![0], cat());
      expect(servent.some(({ caps }) => caps?.sansTrace)).toBe(equipped);
      const jet = { teste: { skill: { id: 'discretion' } } } as Parameters<typeof issuesDuTest>[1];
      for (const de of [1, 5, 40]) expect(evaluateTest(de, { ...cibleDuTesteur(H, { skill: { id: 'discretion' } }, 'tresFacile', cat()), sources: issuesDuTest(H, jet, cat()) })).toMatchObject({ success: false, sl: -6 });
      expect(issuesDuTest({ ...H, items: [] }, jet, cat())).toEqual([]);
    }
  });

  it.each([[6, 0], [7, 1], [10, 4]])('la fibule au sac, d10 à %i : le coup manqué touche à +%i DR (VDM 78 l.89)', (de, dr) => {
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

  const etats = (id: string) => acteur(id).conditions.map((x) => x.id);
  const battle = () => banc.getState().battle!;
  const aSonTour = (id: string) => banc.setState((x) => ({ battle: x.battle && { ...x.battle, turn: x.battle.order.indexOf(id), acted: false } }));

  it('coincée, seule l’épée quitte la main : l’autre arme et le second membre servent, et la vulnérabilité finit avec l’Action (VDM 78 l.76)', () => {
    const [epee, dague] = [objet('epee-de-retenue'), objet('dague')];
    const { H, E } = setup(epee);
    poserLInventaire(H, [epee, dague]);
    H.loadouts = [{ id: 'set', main: epee.uid, secondaire: dague.uid }];
    recomputeLoadout(H);
    poserLInventaire(acteur(E.id), [objet('cotte-de-mailles-de-bravoure-usurpee', [])]);
    frapper(acteur(H.id), acteur(E.id), epee, { netSL: 2 });
    expect(acteur(H.id).weapons.map((w) => w.uid).filter((u) => u === epee.uid || u === dague.uid)).toEqual([dague.uid]);
    const vulnerable = () => effetsAgissants(acteur(H.id)).some((e) => e.passive?.some((o) => o.op === 'incomingAttackMod'));
    expect(vulnerable(), 'la lame coincée n’expose pas à elle seule').toBe(false);
    aSonTour(H.id);
    banc.actions.jouerLeGesteOffert(H.id, gestesDesEffets(acteur(H.id))[0]!.id);
    expect(vulnerable(), 'pendant l’Action').toBe(true);
    draineCascade(banc.getState, 200, () => 1);
    expect(acteur(H.id).weapons.some((w) => w.uid === epee.uid)).toBe(true);
    banc.setState((x) => ({ battle: x.battle && { ...x.battle, order: [H.id, E.id], baseOrder: [H.id, E.id], turn: 1 } }));
    advanceTurn(banc.getState, banc.setState);
    draineCascade(banc.getState, 200, () => 99);
    expect(vulnerable(), 'le Round passé').toBe(false);
  });

  it('sans armure, l’épée se coince au premier Critique, pas avant (VDM 78 l.78)', () => {
    const epee = objet('epee-de-retenue');
    const { H, E } = setup(objet('cape'));
    poserLInventaire(E, [epee]);
    E.loadouts = [{ id: 'set', main: epee.uid }];
    E.activeLoadoutId = 'set';
    recomputeLoadout(E);
    const enMain = () => acteur(E.id).weapons.some((w) => w.uid === epee.uid);
    frapper(E, H, epee, { netSL: 2 });
    expect(enMain()).toBe(true);
    frapper(acteur(E.id), acteur(H.id), epee, { netSL: 5, critical: true, attackerRoll: 44 }, 20);
    expect(enMain()).toBe(false);
  });

  it('sous la fureur, nul ennemi debout, l’allié conscient le plus proche devient la cible, et le combat dure (VDM 78 l.109)', () => {
    const hache = objet('hache-de-fureur-incessante');
    const { H, E } = setup(hache);
    frapper(H, E, hache, {});
    const allie = { ...structuredClone(acteur(H.id)), id: 'allie', activeEffects: [], psychState: undefined, pos: { x: 12, y: 10 } } as Combatant;
    battle().combatants.push(allie);
    const cible = () => cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), null), acteur(H.id), cat())?.id;
    expect(cible()).toBe(E.id);
    for (const c of battle().combatants) if (c.camp === 'ennemis') { c.dead = true; poserLesBlessures(c, { ...c.wounds, current: 0 }); }
    expect(cible()).toBe('allie');
    expect(ciblesDeLAcharne(acteur(H.id), battle().combatants, cat()).map((c) => c.id)).toEqual(['allie']);
    expect(checkBattleOver(banc.getState, banc.setState), 'un être conscient reste').toBe(false);
    applyOps(acteur(H.id), [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] as GameOp[], { catalogue: cat(), auteurId: null, idNeuf: idsDeTest });
    draineCascade(banc.getState);
    expect(checkBattleOver(banc.getState, banc.setState), 'sonné').toBe(true);
  });

  it('la puanteur colle un jour : qui a l’odorat fin et entre à 6 mètres résiste ou vomit, un autre non (VDM 78 l.117)', () => {
    const pistolet = objet('pistolet-de-solitude-involontaire');
    const { H, E } = setup(pistolet);
    H.pos = { x: 4, y: 4 };
    battle().combatants.forEach((c, i) => { if (c.camp === 'ennemis') c.pos = { x: 30, y: 20 + i }; });
    const [nez, sansNez] = battle().combatants.filter((c) => c.camp === 'ennemis');
    nez!.talents = [...nez!.talents, { talentId: 'sens-aiguise', spec: 'odorat', times: 1 }];
    const soc = () => testValue(acteur(H.id), { characteristic: 'sociabilite' }, undefined, cat());
    const avant = soc();
    frapper(H, E, pistolet, { netSL: 2 });
    frapper(acteur(H.id), acteur(E.id), pistolet, { netSL: 2 });
    expect(evitePour(acteur(H.id), cat()), 'chacun l’évite').toBeDefined();
    expect(evitePour(acteur(E.id), cat())).toBeUndefined();
    expect(soc(), 'deux tirs ne s’ajoutent pas').toBe(Math.max(0, avant - 30));
    const approcher = (c: Combatant) => {
      const depart = c.pos!;
      acteur(c.id).pos = { x: 5, y: 4 };
      franchirLesAuras(banc.getState, banc.setState, acteur(c.id), depart, [{ x: 5, y: 4 }]);
      draineCascade(banc.getState, 200, () => 99);
      return etats(c.id).includes('sonne');
    };
    expect(approcher(sansNez!)).toBe(false);
    acteur(sansNez!.id).pos = { x: 30, y: 25 };
    expect(approcher(nez!)).toBe(true);
  });

  it.each(['capuchon', 'echarpe'])('%s sur les oreilles protège de l’assourdissement, pas du bruit (VDM 78 l.62)', (id) => {
    for (const equipped of [true, false]) {
      const marteau = objet('dechireur-de-sociabilite');
      const { H, E } = setup(marteau);
      poserLInventaire(E, [{ ...objet(id), equipped }]);
      const avant = E.wounds.current;
      frapper(H, E, marteau, { netSL: 3, woundsLost: 0 });
      expect([etats(E.id).includes('assourdi'), avant - acteur(E.id).wounds.current]).toEqual([!equipped, 1]);
    }
  });

  it('la cotte ne fait trembler que si le coup touche ce qu’elle couvre, fût-ce sous une autre armure (VDM 78 l.42-44)', () => {
    for (const [location, attendu] of [['corps', true], ['jambeG', false]] as const) {
      const cotte = objet('cotte-de-mailles-de-bravoure-usurpee');
      const { H, E } = setup(cotte);
      poserLInventaire(H, [cotte, objet('jambieres-d-acier')]);
      recomputeLoadout(H);
      frapper(E, H, objet('epee'), { location });
      expect(effetAgit(acteur(H.id), 'bravoure-usurpee')).toBe(attendu);
    }
  });

  it.each(['arc', 'naturelle'])('la fibule rattrape aussi le coup manqué d’une attaque : %s (VDM 78 l.89)', (genre) => {
    const { H, E } = setup({ ...objet('fibule-d-attraction-non-souhaitee'), equipped: false });
    const arme = genre === 'arc' ? weaponFromItem(objet('arc')) : { ...weaponFromItem(objet('epee')), uid: undefined, trappingId: undefined, naturelle: true } as never;
    const jet = { label: 'Attaque', base: 40, modifier: 0, target: 40, roll: 62, sl: -2, success: false } as AttackResult['attackerDetail'];
    applyAttackResult(banc.getState, banc.setState, E, H, arme, touche({ hit: false, attackerRoll: 62, attackerDetail: jet, netSL: -2, location: undefined, damage: undefined, woundsLost: undefined }), { suite: { passe: PASSE } });
    expect(draineCascade(banc.getState, 200, (e) => (e.kind === 'sauvegarde' ? 10 : 99))).toContain('sauvegarde');
  });

  it('un Fabriqué sans sorcier ni Territorial erre (LDB 85 l.140)', () => {
    const { H, E } = setup(objet('epee'));
    const erre = () => { banc.setState((x) => ({ battle: x.battle && { ...x.battle } })); return mouvementImpose(battle(), acteur(E.id), cat())?.op.geste; };
    expect(erre()).toBeUndefined();
    E.traits = [...(E.traits ?? []), { id: 'fabrique' }];
    expect(erre()).toBeUndefined();
    E.summon = { byId: 'parti' };
    expect(erre()).toBe('errer');
    delete E.summon;
    const sorcier = battle().combatants.find((c) => c.camp === 'ennemis' && c.id !== E.id)!;
    sorcier.talents = [...sorcier.talents, { talentId: 'magie-des-arcanes', spec: 'mort', times: 1 }];
    expect(erre()).toBeUndefined();
    sorcier.dead = true;
    expect(erre()).toBe('errer');
    E.traits = [...E.traits, { id: 'territorial' }];
    expect(erre()).toBeUndefined();
    void H;
  });

  const poser = (qui: Combatant, op: object, objet: string) => applyOps(qui, [op] as GameOp[], { catalogue: cat(), auteurId: null, idNeuf: idsDeTest, objet });
  const pierreDe = (id: string) => acteur(id).items!.find((i) => i.trappingId === 'rubis-igne')!;
  /** Un sorcier du Feu qui tient un rubis igné, dans la mêlée. */
  const sorcier = () => {
    const { H, E } = setup(objet('rubis-igne'));
    H.loadouts = [{ id: 'nu' }];
    H.activeLoadoutId = 'nu';
    H.talents = [...H.talents, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
    H.spells = ['corps-de-feu', 'almanach'];
    recomputeLoadout(H);
    return { H: acteur(H.id), E: acteur(E.id) };
  };

  it.each(['lieur', 'inconnu'])('la pierre brisée d’un coup libère son esprit dans la mêlée : %s (VDM 77 l.29)', (lie) => {
    const { H } = sorcier();
    poser(H, { op: 'poserLEtatDeLObjet', etat: { id: 'habite' }, esprit: { id: 'elementaire-mineur' } }, pierreDe(H.id).uid);
    if (lie === 'inconnu') pierreDe(H.id).lieurDeLEsprit = 'parti';
    const esprits = () => battle().combatants.filter((c) => c.creatureId === 'elementaire-mineur');
    libererLesEspritsDesObjetsBrises(banc.getState, banc.setState);
    expect(esprits(), 'intacte, elle le garde').toEqual([]);
    detruireLObjetVise(acteur(H.id), pierreDe(H.id).uid, cat());
    libererLesEspritsDesObjetsBrises(banc.getState, banc.setState);
    draineCascade(banc.getState);
    if (lie === 'lieur') expect(esprits().map((c) => campOf(c))).toEqual(['groupe']);
    const venus = esprits().length;
    libererLesEspritsDesObjetsBrises(banc.getState, banc.setState);
    expect(esprits(), 'une seule fois').toHaveLength(venus);
    expect(pierreDe(H.id).etat).toBeUndefined();
  });

  it('la pierre prend une main libre (VDM 77 l.27)', () => {
    const { H } = sorcier();
    const jouable = () => {
      recomputeLoadout(acteur(H.id));
      return !!bonusAuChoixDuJet(acteur(H.id), { porteur: H.id, ...testDuLancement(acteur(H.id), findSpellById('corps-de-feu')!, cat()) }, true, cat());
    };
    const [epee, bouclier] = [objet('epee'), objet('bouclier')];
    poserLInventaire(H, [...H.items!, epee, bouclier]);
    expect(jouable(), 'mains nues').toBe(true);
    H.loadouts = [{ id: 'nu', main: epee.uid }];
    expect(jouable(), 'épée seule').toBe(true);
    poserLInventaire(H, [...H.items!, { ...objet('composant-d-incantation'), sortLie: 'corps-de-feu' }]);
    expect(jouable(), 'épée et Composant : au choix').toBe(true);
    H.loadouts = [{ id: 'nu' }];
    expect(jouable(), 'Composant seul').toBe(true);
    poserLInventaire(H, H.items!.slice(0, -1));
    H.loadouts = [{ id: 'nu', main: epee.uid, secondaire: bouclier.uid }];
    expect(jouable(), 'épée et bouclier').toBe(false);
  });

  const viserSoi = (id: string) => { if (battle().action === 'incantation') banc.actions.cliquerLaCase(acteur(id).pos!, id); };
  /** Le lanceur dit « Corps de feu » par son geste, dé à `de` ; `pierre` : il y joue sa pierre. */
  const incanter = (id: string, pierre: boolean, de = 12) => {
    aSonTour(id);
    banc.actions.incanterLeSort(id, 'corps-de-feu', id);
    viserSoi(id);
    if (pierre) banc.actions.jetJouerLeModificateur('cascade', idDeLIncantation(banc.getState()));
    imposerLesD100(de);
    banc.actions.jetLancer('cascade', idDeLIncantation(banc.getState()));
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState, 200, () => 99);
  };
  it.each([['une main', true, 1], ['une main', false, 0], ['deux mains', true, 0]] as const)('%s libre(s), pierre jouée : %s — il reste %i Composant (VDM 77 l.27)', (mains, pierre, reste) => {
    const { H } = sorcier();
    const epee = objet('epee');
    poserLInventaire(H, [...H.items!, epee, { ...objet('composant-d-incantation'), sortLie: 'corps-de-feu' }]);
    H.skills = [...H.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }];
    H.loadouts = [{ id: 'nu', ...(mains === 'une main' ? { main: epee.uid } : {}) }];
    recomputeLoadout(H);
    incanter(H.id, pierre);
    expect(acteur(H.id).items!.filter((i) => i.sortLie === 'corps-de-feu').length).toBe(reste);
  });
  it.each([['une main', true, 1], ['une main', false, 0], ['deux mains', true, 0]] as const)('Langue (Magick) manquée, %s libre(s), pierre jouée : %s — il reste %i Composant (VDM 77 l.27)', (mains, pierre, reste) => {
    const { H } = sorcier();
    const epee = objet('epee');
    poserLInventaire(H, [...H.items!, epee, { ...objet('composant-d-incantation'), sortLie: 'corps-de-feu' }]);
    H.skills = [...H.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }];
    H.loadouts = [{ id: 'nu', ...(mains === 'une main' ? { main: epee.uid } : {}) }];
    recomputeLoadout(H);
    incanter(H.id, pierre, 97);
    expect(acteur(H.id).items!.filter((i) => i.sortLie === 'corps-de-feu').length).toBe(reste);
  });

  it('le mot de pouvoir se dit d’une voix, par qui le sait, pierre en main (VDM 77 l.29)', () => {
    const { H } = sorcier();
    poser(H, { op: 'poserLEtatDeLObjet', etat: { id: 'habite' }, esprit: { id: 'elementaire-mineur' } }, pierreDe(H.id).uid);
    pierreDe(H.id).sortRetenu = 'corps-de-feu';
    const sort = findSpellById('corps-de-feu')!;
    const refus = () => refusDuLancer(banc.getState(), acteur(H.id), acteur(H.id), sort, pierreDe(H.id).uid)?.motif;
    expect(refus()).toBeUndefined();
    pierreDe(H.id).identified = false;
    expect(refus()).toBe('motDePouvoirInconnu');
    revelerLObjet(pierreDe(H.id));
    expect(refus()).toBeUndefined();
    const [epee, bouclier] = [objet('epee'), objet('bouclier')];
    poserLInventaire(H, [...H.items!, epee, bouclier]);
    H.loadouts = [{ id: 'nu', main: epee.uid, secondaire: bouclier.uid }];
    expect(refus()).toBe('mainOccupee');
    H.loadouts = [{ id: 'nu' }];
    poser(acteur(H.id), { op: 'sansVoix' }, pierreDe(H.id).uid);
    expect(refus()).toBe('incantationBloquee');
  });

  it('le butin décrit sans lot dit ses Qualités à qui a la Seconde vue (VDM 77 l.26)', () => {
    const { H } = setup(objet('epee'));
    const ligne = { uid: 'l1', label: 'Pierre', effect: { type: 'giveTrapping', objet: { id: 'rubis-igne' } } } as never;
    const cible = cibleDeLaLigne(banc.getState(), ligne);
    expect(cible.qualities?.map((q) => q.id)).toContain('pierre-de-pouvoir');
    H.skills = H.skills.filter((s) => s.id !== 'evaluation');
    const refus = () => refusDEvaluation([H], { ...cible, appraiseTriedDay: 0 }, 'evaluation', 0, cat())?.motif;
    expect(refus()).toBe('evaluationARetenter');
    H.talents = [...H.talents, { talentId: 'seconde-vue', times: 1 }];
    expect(refus()).toBeUndefined();
  });

  it('la maladie de l’ignominie dure jusqu’à un Test de Sociabilité, puis un jour (VDM 78 l.131)', () => {
    const local = ouvrirLeBanc();
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    local.setState({ party: [hero] });
    const lui = () => local.getState().party[0]!;
    const ops = (findEffectTableById('vdm-maladie-coups-de-poing-maudits', local.getState().catalogue) as unknown as { entries: { ops: GameOp[] }[] }).entries[0]!.ops.map((o) => ({ ...o, apresUnTest: { id: 'sociabilite' } }));
    jouerFlowEntier(runFlow(local.getState, local.setState, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops } } as never, 'Ignominie' as never, { heroId: lui().id }));
    draineCascade(local.getState, 200, () => 1);
    expect((lui().diseases ?? []).length).toBe(1);
    const malade = () => (lui().diseases ?? []).length > 0;
    const passer = (jours: number) => { local.actions.avancerLeTemps(jours * 1440); draineCascade(local.getState, 200, () => 1); };
    passer(6);
    expect(malade(), 'aucune interaction').toBe(true);
    const test = (characteristic: 'sociabilite' | 'force') => jouerLIssueDuTest(local.getState, lui().id, { jet: { porteur: lui().id, teste: { characteristic } }, issue: { reussi: true, sl: 1 }, de: 20, set: local.setState } as never);
    test('force');
    passer(3);
    expect(malade(), 'une épreuve de Force').toBe(true);
    test('sociabilite');
    passer(2);
    expect(malade(), 'l’interaction passée').toBe(false);
  });

  it('au terme de son service, la bête s’en va seule : l’autre, liée du même Sort, reste (VDM 12 l.364)', () => {
    const { H } = setup(objet('epee'));
    const [une, autre] = battle().combatants.filter((c) => c.camp === 'ennemis');
    for (const c of [une!, autre!]) c.summon = { byId: H.id, spellId: 'lier-une-bete-monstrueuse' } as Combatant['summon'];
    applyOps(une!, [{ op: 'dissiper', service: true }], { catalogue: cat(), auteurId: H.id, idNeuf: idsDeTest, ...crochetsDeBlessure(banc.getState, banc.setState) });
    expect([une!, autre!].map((c) => !!battle().combatants.some((x) => x.id === c.id))).toEqual([false, true]);
  });
});
