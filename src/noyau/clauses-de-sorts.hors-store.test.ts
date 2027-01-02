/**
 * Les clauses de Sorts dont le moteur tenait déjà la conséquence : l'interruption d'une Focalisation (Perturber la Magie), le
 * membre considéré comme amputé le temps du Sort (Membre flétri).
 * VDM 11 l.53-63 ; VDM 57 l.177-179 ; LDB 18 l.249-275
 */
import { describe, expect, it } from 'vitest';
import { echoirLesEffets, echuAHorloge } from '../engine/conditions';
import { effectiveMovement } from '../engine/encumbrance';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { amputationCombatPenalty, consolidateAmputations } from '../engine/evolutionDesTraumas';
import { skillModSum } from '../engine/trauma';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { avanceEtapeCascade } from './cascade.testkit';
import { spellActionValue } from './monde/valeurDUneManoeuvre';
import { auCombat, CAT, dits, IA, incanter, pose, repondre, sort, valider } from './optionsDeSurincantation.testkit';

const FOCUS = { spell: 'carreau', dr: 3 };
/** Perturber la Magie lancé avec succès sur `c`, un focaliseur du camp `camp` à la Force Mentale `fm`. */
function perturber(camp: Combatant['camp'], fm: number, plus: Partial<Combatant> = { focus: FOCUS } as Partial<Combatant>) {
  const combat = auCombat({ id: 'c', x: 3, camp, plus: { ...plus, characteristics: { 'force-mentale': fm } } as Partial<Combatant> });
  combat.qui('l').characteristics['force-mentale'] = 100 - fm;
  incanter(combat, 'perturber-la-magie', 'c');
  combat.banc.setState({ net: { ...combat.banc.getState().net, gmSeat: undefined } });
  valider(combat.banc);
  return combat;
}
/** Le choix d'opposer, puis le jet du lanceur dans sa propre fenêtre. LDB 12 l.160 */
const opposer = ({ banc }: ReturnType<typeof perturber>): void => {
  repondre(banc, 'opposer');
  expect(banc.getState().pendingCascade?.participants.slice(-1)[0].actorId).toBe('l');
  avanceEtapeCascade(banc.getState, () => 50);
};
const imparfaite = ({ banc }: ReturnType<typeof perturber>) => /imparfaite/i.test(JSON.stringify([banc.getState().pendingCascade?.participants, dits(banc)]));

describe('Perturber la Magie', () => {
  it('le focaliseur adverse vaincu perd ses DR et subit une Incantation Imparfaite Mineure', () => {
    const combat = perturber('ennemis', 1);
    expect(combat.qui('c').focus, 'rien avant la décision du lanceur').toEqual(FOCUS);
    opposer(combat);
    expect(combat.qui('c').focus).toBeUndefined();
    expect(imparfaite(combat)).toBe(true);
  });

  it('le focaliseur adverse qui l’emporte garde tout', () => {
    const combat = perturber('ennemis', 99);
    opposer(combat);
    expect(combat.qui('c').focus).toEqual(FOCUS);
    expect(imparfaite(combat)).toBe(false);
  });

  it.each([[1, 99, undefined], [99, 1, FOCUS]])('un héros focaliseur à %i de Force Mentale jette son Test : dé %i', (fm, de, reste) => {
    const combat = perturber('groupe', fm);
    opposer(combat);
    expect(combat.qui('c').focus, 'son dé n’est pas tombé').toEqual(FOCUS);
    avanceEtapeCascade(combat.banc.getState, () => de);
    expect(combat.qui('c').focus).toEqual(reste);
    expect(imparfaite(combat)).toBe(reste === undefined);
  });

  it('le lanceur peut y renoncer', () => {
    const combat = perturber('ennemis', 1);
    repondre(combat.banc, 'renoncer');
    expect([combat.qui('c').focus, combat.banc.getState().pendingCascade]).toEqual([FOCUS, null]);
  });

  it.each<[string, Combatant['focus']]>([['ne focalise pas', undefined], ['a terminé', { ...FOCUS, roundsLeft: 1 }]])('sur une cible qui %s, ni choix ni Test : le Sort dit qu’il est sans objet', (_, focus) => {
    const { banc, qui } = perturber('ennemis', 1, { focus } as Partial<Combatant>);
    expect([qui('c').focus, banc.getState().pendingCascade]).toEqual([focus, null]);
    expect(dits(banc)).toContain('"raison":{"op":"interruptFocus"}');
  });

  it('le moteur ne le lance que sur un adversaire qui focalise', () => {
    const valeur = (plus: Partial<Combatant>) => spellActionValue(IA(), sort('perturber-la-magie'), { kind: 'unit', subject: pose('c', 'groupe', 1, plus) }, { landProb: 1, refEnemy: null, horizon: 3, catalogue: CAT });
    expect([valeur({}), valeur({ focus: FOCUS } as Partial<Combatant>) > 0]).toEqual([0, true]);
  });
});

const arme = (hand: 'main' | 'secondaire', hands: 1 | 2 = 1) => ({ id: 'a', label: 'a', hand, hands, damage: 4, qualities: [], type: 'melee' }) as unknown as Weapon;
/** Membre flétri sur l'option `effet`. */
function fletrir(effet: string) {
  const combat = auCombat({ id: 'c', x: 3 });
  incanter(combat, 'membre-fletri', 'c', effet);
  valider(combat.banc);
  return combat;
}
const mesure = (c: Combatant) => ({
  main: amputationCombatPenalty(c, arme('main')), secondaire: amputationCombatPenalty(c, arme('secondaire')), deuxMains: amputationCombatPenalty(c, arme('main', 2)),
  esquive: skillModSum(c, { id: 'esquive' }, undefined, CAT), mouvement: effectiveMovement(c),
});
const INDEMNE = mesure(pose('c', 'ennemis', 3));
const DEMI = { ...INDEMNE, esquive: -20, mouvement: Math.floor(INDEMNE.mouvement / 2) };

describe('Membre flétri', () => {
  it.each([
    ['bras-gauche', { ...INDEMNE, secondaire: -20, deuxMains: -20 }],
    ['bras-droit', { ...INDEMNE, main: -20, deuxMains: -20 }],
    ['jambe-gauche', DEMI],
    ['jambe-droite', DEMI],
  ])('%s : amputé de ce seul côté, sans plaie, puis indemne à l’échéance', (effet, attendu) => {
    const { qui, banc } = fletrir(effet);
    const c = qui('c');
    expect(mesure(c)).toEqual(attendu);
    expect([c.conditions.map((e) => e.id), c.wounds.current, c.traumas?.length, c.traumas?.some((t) => t.needsSurgery)]).toEqual([['extenue'], 60, 1, false]);
    // (Bonus de Force Mentale 3) minutes
    const { gameTime } = banc.getState();
    echoirLesEffets(c, echuAHorloge(gameTime + 2), [], CAT);
    expect(mesure(c)).toEqual(attendu);
    echoirLesEffets(c, echuAHorloge(gameTime + 3), [], CAT);
    expect([mesure(c), c.traumas]).toEqual([INDEMNE, []]);
  });

  const engourdir = (c: Combatant, loc: HitLocation, minutes: number, op: Partial<GameOp> = { passagere: true } as Partial<GameOp>) =>
    applyOps(c, [{ op: 'amputer', sequels: ['main-bras-ampute'], localisation: loc, ...op } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, defaultUntilTime: minutes });

  it('deux lancers sur le même bras ne se cumulent pas, et le dernier échu rend le membre', () => {
    const c = pose('c', 'ennemis', 1);
    engourdir(c, 'brasG', 5);
    engourdir(c, 'brasG', 9);
    expect([mesure(c).secondaire, c.traumas?.length]).toEqual([-20, 1]);
    echoirLesEffets(c, echuAHorloge(5), [], CAT);
    expect(mesure(c).secondaire).toBe(-20);
    echoirLesEffets(c, echuAHorloge(9), [], CAT);
    expect(c.traumas).toEqual([]);
  });

  it('un membre déjà perdu ne revient pas à la fin du Sort', () => {
    const c = pose('c', 'ennemis', 1);
    engourdir(c, 'brasG', 0, {});
    const perdu = structuredClone(c.traumas);
    engourdir(c, 'brasG', 5);
    echoirLesEffets(c, echuAHorloge(5), [], CAT);
    expect(c.traumas).toEqual(perdu);
  });

  it('une jambe engourdie ne coûte aucune Caractéristique de base au Livre de base 5e', () => {
    const c = pose('c', 'ennemis', 1);
    const avant = structuredClone(c.characteristics);
    applyOps(c, [{ op: 'amputer', sequels: ['membre-inferieur-ampute'], localisation: 'jambeG', passagere: true }], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, critiqueId: 'k', defaultUntilTime: 5 });
    expect(c.traumas?.[0]).toMatchObject({ crb: true, atteinte: 'pied' });
    consolidateAmputations(c, CAT);
    expect(c.characteristics).toEqual(avant);
  });
});
