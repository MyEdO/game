/**
 * Fuir un combat (MyEdO/game#7448) : libre de tout Engagement, l'actif sort de la rencontre par une issue du plateau, pour
 * son Mouvement ; le dernier héros sorti, le groupe a fui, ses alliés gardent leur place. LDB 13 l.19 ; LDB 15 l.61 ; CRB 033 l.19
 */
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { engage } from '../creation/engagement.testkit';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import {
  draineCascade,
  naitreDOffice,
  draineEtapes,
} from '../cascade.testkit';
import { faitsDuJournal } from '../combatLog.testkit';
import { jouerLeTourDeLIA } from '../ouvertureDuTour.testkit';
import { actionGate } from '../actionRegistry';
import { fenetreDuJeu } from '../combatAuto';
import { checkBattleOver } from './finDeCombat';
import { inBattleId } from '../monde/combatants';
import { poserLEtat } from '../../engine/poseDesEtats';
import { testScene } from '../../scenes/scene.testkit';
import type { Combatant } from '../../engine/types';
import { poserLesBlessures } from '../../engine/characteristics';
import { COND } from '../../engine/etatsNommes';

const BORD = { x: 0, y: 8 };
const CENTRE = { x: 8, y: 8 };
const ACCES = { x: 9, y: 4 };

/** Le groupe `heros` au centre du plateau, face aux trois Mutants de la scène de banc, le tour au premier. */
function rencontre(heros: string[]): Banc {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueDuBanc(SANS_DEROUTE), etat: { tailleDuGroupe: heros.length } });
  banc.getState().lancerLaScene({ ...testScene(), entryPoints: { acces: ACCES } });
  naitreDOffice(banc.getState);
  for (const id of heros) banc.getState().recruterLeHeros(engage(id));
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  heros.forEach((id, i) => { combattant(banc, id).pos = { x: CENTRE.x, y: CENTRE.y - i }; });
  aSonTour(banc, heros[0]);
  return banc;
}

const combattant = (banc: Banc, id: string): Combatant => inBattleId(banc.getState().battle, id)!;
const ennemis = (banc: Banc): Combatant[] => banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');

/** Donne son tour à `id`, déplacé en `pos`. */
function aSonTour(banc: Banc, id: string, pos?: Combatant['pos']): void {
  if (pos) combattant(banc, id).pos = { ...pos };
  donnerUnTourNeuf(banc, id);
  banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false } as never);
}

/** Des adversaires debout mais Brisés : aucun ne poursuit les fuyards. */
function sansPoursuivants(banc: Banc): void {
  for (const e of ennemis(banc)) poserLEtat(e, COND.brise, 3, banc.getState().catalogue);
}

/** L'offre de quitter le combat à l'actif. */
const offre = (banc: Banc, id: string) => {
  const { battle, scene, catalogue, party } = banc.getState();
  return actionGate('sortie-du-combat', { battle: battle!, scene, catalogue, party, active: combattant(banc, id) } as never);
};

const sortis = (banc: Banc): string[] => banc.getState().battle!.combatants.filter((c) => c.exitReason === 'fuite').map((c) => c.id);

describe('quitter le combat', () => {
  it('se gagne au bord du plateau ou à un accès, libre de tout Engagement', () => {
    const banc = rencontre(['h1', 'h2']);
    expect(offre(banc, 'h1')).toMatchObject({ ok: false, reason: { motif: 'horsDIssue' } });
    banc.getState().quitterLeCombat();
    expect(sortis(banc), 'refusé hors d’une issue').toEqual([]);
    aSonTour(banc, 'h1', ACCES);
    expect(offre(banc, 'h1')).toMatchObject({ ok: true });
    aSonTour(banc, 'h1', BORD);
    expect(offre(banc, 'h1')).toMatchObject({ ok: true });
    const [mutant] = ennemis(banc);
    mutant.pos = { x: BORD.x + 1, y: BORD.y };
    mutant.engagedWith = ['h1'];
    combattant(banc, 'h1').engagedWith = [mutant.id];
    expect(offre(banc, 'h1')).toMatchObject({ ok: false, reason: { motif: 'alreadyEngaged' } });
  });

  it('l’ancre d’un adversaire n’est pas un accès', () => {
    const banc = rencontre(['h1', 'h2']);
    const scene = banc.getState().scene!;
    banc.setState({ scene: { ...scene, encounters: scene.encounters.map((e) => ({ ...e, adversaire: { id: 'acces' } })) } } as never);
    aSonTour(banc, 'h1', ACCES);
    expect(offre(banc, 'h1')).toMatchObject({ ok: false, reason: { motif: 'horsDIssue' } });
  });

  it('un effet qui interdit la fuite retient au combat : VDM 57 l.117', () => {
    const banc = rencontre(['h1', 'h2']);
    aSonTour(banc, 'h1', BORD);
    combattant(banc, 'h1').activeEffects = [{ label: 'Sort de test', bonus: 0, duration: { scale: 'rounds', left: 3 }, passive: [{ op: 'forbidFlee' }] }];
    expect(offre(banc, 'h1')).toMatchObject({ ok: false, reason: { motif: 'retenuAuCombat' } });
  });

  it('le Mouvement dépensé ne sort plus', () => {
    const banc = rencontre(['h1', 'h2']);
    aSonTour(banc, 'h1', BORD);
    donnerUnTourNeuf(banc, 'h1', { movementUsed: 99 });
    expect(offre(banc, 'h1')).toMatchObject({ ok: false });
  });

  it('un héros sort, les autres continuent sans que sa fuite compte en perte', () => {
    const banc = rencontre(['h1', 'h2']);
    aSonTour(banc, 'h1', BORD);
    banc.getState().quitterLeCombat();
    const { battle } = banc.getState();
    expect(sortis(banc)).toEqual(['h1']);
    expect(battle!.over).toBeNull();
    expect(battle!.order[battle!.turn], 'le tour passe').not.toBe('h1');
    expect(battle!.bandes!.groupe!.pertes).toEqual([]);
    expect(faitsDuJournal(battle!.log, 'presence').map((r) => r.fait)).toEqual([{ genre: 'presence', cible: 'h1', camp: 'groupe', raison: 'fuite', valeur: -1 }]);
  });

  it('le dernier héros sorti, le groupe a fui malgré ses alliés debout, et reprend l’exploration', () => {
    const banc = rencontre(['h1', 'h2']);
    const allie = { ...structuredClone(combattant(banc, 'h2')), id: 'allie', label: 'Allié', pos: { x: 12, y: 3 } } as Combatant;
    banc.getState().battle!.combatants.push(allie);
    sansPoursuivants(banc);
    for (const id of ['h1', 'h2']) {
      aSonTour(banc, id, BORD);
      banc.getState().quitterLeCombat();
    }
    draineCascade(banc.getState);
    expect(sortis(banc)).toEqual(['h1', 'h2']);
    expect(banc.getState().battle!.over?.groupe).toBe('fuite');
    expect(fenetreDuJeu(banc.getState())?.cle).toBe('fuite');
    banc.getState().fenetreFermer('fuite');
    expect(banc.getState()).toMatchObject({ mode: 'exploration', battle: null });
    expect(banc.getState().party.map((h) => [h.outOfRencontre ?? false, h.dead ?? false])).toEqual([[false, false], [false, false]]);
  });

  it('une compagnie alliée encore debout tient le camp du groupe', () => {
    const banc = rencontre(['h1']);
    const allie = { ...structuredClone(combattant(banc, 'h1')), id: 'renfort', label: 'Renfort', pos: { x: 12, y: 3 } } as Combatant;
    banc.getState().battle!.combatants.push(allie);
    banc.setState({ compagnies: [{ id: 'alliee', reserve: [{ heros: structuredClone(allie) }] }] } as never);
    aSonTour(banc, 'h1', BORD);
    banc.getState().quitterLeCombat();
    expect(sortis(banc)).toEqual(['h1']);
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('un héros tombé et l’autre sorti : le groupe a fui ; aucun sorti : il est défait', () => {
    const fuite = rencontre(['h1', 'h2']);
    combattant(fuite, 'h1').dead = true;
    sansPoursuivants(fuite);
    aSonTour(fuite, 'h2', BORD);
    fuite.getState().quitterLeCombat();
    draineCascade(fuite.getState);
    expect(fuite.getState().battle!.over?.groupe).toBe('fuite');

    const defaite = rencontre(['h1', 'h2']);
    for (const id of ['h1', 'h2']) combattant(defaite, id).dead = true;
    checkBattleOver(defaite.getState, defaite.setState);
    draineCascade(defaite.getState);
    expect(defaite.getState().battle!.over?.groupe).toBe('defaite');
  });

  it('le cavalier emmène sa monture', () => {
    const banc = rencontre(['h1', 'h2']);
    const monture = combattantDeTest({ ...structuredClone(ennemis(banc)[0]), id: 'monture', camp: 'groupe', mountable: true, riderId: 'h1', pos: { ...BORD } });
    banc.getState().battle!.combatants.push(monture);
    combattant(banc, 'h1').mountId = 'monture';
    aSonTour(banc, 'h1', BORD);
    banc.getState().quitterLeCombat();
    expect(sortis(banc)).toEqual(['h1', 'monture']);
  });

  it('la fuite d’une Scène de combat de bataille de masse ne soigne personne et ne relève pas les morts', () => {
    const banc = rencontre(['h1', 'h2']);
    combattant(banc, 'h1').dead = true;
    poserLesBlessures(combattant(banc, 'h2'), { ...combattant(banc, 'h2').wounds, current: 1 });
    sansPoursuivants(banc);
    aSonTour(banc, 'h2', BORD);
    banc.getState().quitterLeCombat();
    draineCascade(banc.getState);
    banc.setState({ massBattle: { combatScene: { sceneId: 'scene-de-test', hits: 0, hitters: [] } } } as never);
    expect(fenetreDuJeu(banc.getState())?.cle).toBe('repli');
    banc.getState().fenetreFermer('repli');
    expect(banc.getState().party.map((h) => [h.dead ?? false, h.wounds.current])).toEqual([[true, expect.any(Number)], [false, 1]]);
  });

  it('la défaite d’une Scène de combat de bataille de masse rend leurs Blessures aux héros, et le dit (MyEdO/game#6884)', () => {
    const banc = rencontre(['h1', 'h2']);
    for (const id of ['h1', 'h2']) {
      poserLesBlessures(combattant(banc, id), { ...combattant(banc, id).wounds, current: 0 });
      combattant(banc, id).dead = true;
    }
    checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    banc.setState({ massBattle: { combatScene: { sceneId: 'scene-de-test', hits: 0, hitters: [] } } } as never);
    const dits = banc.getState().journal.length;
    banc.getState().fenetreFermer('repli');
    const { party } = banc.getState();
    expect(party.map((h) => [h.dead ?? false, h.wounds.current === h.wounds.max])).toEqual([[false, true], [false, true]]);
    expect(banc.getState().journal.slice(dits).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' ? [e.fait] : [])))
      .toEqual(party.map((h) => ({ genre: 'blessures', cible: h.id, camp: 'groupe', valeur: h.wounds.max })));
  });

  it('le fuyard jette lui-même ses Tests de fin de rencontre, avant l’écran de fuite', () => {
    const banc = rencontre(['h1']);
    for (const e of ennemis(banc)) e.traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    sansPoursuivants(banc);
    aSonTour(banc, 'h1', BORD);
    banc.getState().quitterLeCombat();
    const { pendingCascade, battle } = banc.getState();
    expect(battle!.over, 'l’écran attend la séquence').toBeNull();
    const etape = pendingCascade!.participants.find((e) => e.kind === 'expositionALaCorruption')!;
    expect(etape.participants!.map((r) => [r.id, r.interactive])).toEqual([['h1', true]]);
    banc.getState().jetLancer('cascadeEnBande', 'h1');
    expect(banc.getState().pendingCascade!.participants.find((e) => e.id === etape.id)!.participants![0].result, 'jeté à la main').toBeTruthy();
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over?.groupe).toBe('fuite');
  });

  it('un adversaire Brisé acculé au bord sort de la rencontre', () => {
    const banc = rencontre(['h1', 'h2']);
    const [mutant] = ennemis(banc);
    mutant.pos = { x: 21, y: 15 };
    for (const c of banc.getState().battle!.combatants) c.engagedWith = [];
    poserLEtat(mutant, COND.brise, 3, banc.getState().catalogue);
    mutant.resolve = 0;
    jouerLeTourDeLIA(banc, 'h1', mutant.id);
    draineCascade(banc.getState);
    expect(sortis(banc)).toEqual([mutant.id]);
  });
});
