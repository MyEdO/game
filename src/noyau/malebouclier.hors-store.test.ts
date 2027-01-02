/**
 * #6026 — un sort de fixture à la forme de Malebouclier, lancé par le chemin produit (`applyCast`) : pour la durée du sort,
 * l'op `effetsDeclenches` fait de son effet `onHitTaken` une source du lanceur. L'attaquant qui le touche en mêlée à mains nues,
 * d'une arme naturelle ou d'une arme de métal perd 5 + le Bonus de Force Mentale du lanceur, PA lus au membre qui a porté
 * l'attaque, PA de métal ignorés. LRCC 23 l.245
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveChar } from '../engine/characteristics';
import { pendingPlusExtensions, resolvePlusExtension, tickDurations } from '../engine/conditions';
import { brasDeLaMain, mainDuBras, membreDeLAttaque, type HitLocation } from '../engine/localisations';
import { humanizeOp } from './codex/humanize';
import { snapshotSave, lireSave } from './persistance/save';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { CastResult } from '../engine/magic';
import type { Combatant, Main, Weapon } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** PA sans matière connue, distincts par Localisation : la perte dit où les PA ont été lus. */
const PA_DE_L_ATTAQUANT = { tete: 2, brasG: 1, brasD: 0, corps: 4, jambeG: 4, jambeD: 4 };
const REUSSITE: CastResult = { cast: true, roll: 21, target: 70, sl: drFixe(2), isCritical: false, isFumble: false };
const TOUCHE: AttackResult = naitreLaTouche({
  attackerRoll: 30, netSL: 1, location: 'corps', damage: 1, woundsLost: 1,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');

/** Sort de fixture : la riposte de Malebouclier (LRCC 23 l.245), pour BFM Rounds. */
const SORT_DE_FIXTURE = {
  id: 'riposte-de-fixture', type: 'spells', label: 'Riposte de fixture', famille: 'arcane', cn: 6,
  range: { kind: 'self' }, target: { kind: 'self' }, duration: { kind: 'rounds', value: { bonusOf: 'force-mentale' }, plus: true },
  desc: 'Fixture',
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetsDeclenches', effects: [{
    trigger: 'onHitTaken', on: 'victime', attackType: 'melee',
    flow: {
      kind: 'si', condition: { kind: 'any', of: [{ kind: 'armeAdverse', is: 'corps' }, { kind: 'armeAdverse', is: 'metal' }] },
      alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { sum: [5, { bonusOf: 'force-mentale' }] }, ignoreTB: false, ignoreAP: false, bypassArmour: 'metal', apFrom: 'membreAttaquant' }] } },
    },
  }] }] } },
  source: { book: 'rat-cornu-compagnon', page: 45 },
};

const enCombat = (c: Combatant) => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
const arme = (over: Partial<Weapon> = {}): Weapon => ({ label: 'Arme de fixture', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], ...over } as Weapon);

/** Un combat réel : le héros `H` a lancé le sort de fixture (`lance`), l'ennemi `E` porte 3 PA de métal partout (Trait Armure)
 *  et des PA sans matière par Localisation. La riposte attendue est nette du Bonus d'Endurance de l'attaquant. */
function combat(lance = true): { H: Combatant; E: Combatant; riposte: number } {
  banc.recomposer(catalogueAvec({ 'spells.json': [SORT_DE_FIXTURE] } as never));
  banc.getState().ensemencerLeTirage(5);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  E.armour = { ...PA_DE_L_ATTAQUANT };
  E.traits = [{ id: 'armure', value: 3, matiere: 'metal' }] as never;
  banc.setState({ battle: { ...b } });
  if (lance) applyCast(banc.getState, banc.setState, PASSE, enCombat(H), [enCombat(H)], entreeDe('spells', SORT_DE_FIXTURE.id, banc.getState().catalogue)!, REUSSITE, false);
  return { H, E, riposte: 5 + bonus(effectiveChar(enCombat(H), 'force-mentale')) - bonus(effectiveChar(enCombat(E), 'endurance')) };
}

/** Les PB que perd l'attaquant `E` quand il touche `H` de `w`. */
function perteDeLAttaquant(E: Combatant, H: Combatant, w: Weapon): number {
  const avant = enCombat(E).wounds.current;
  applyAttackResult(banc.getState, banc.setState, enCombat(E), enCombat(H), w, TOUCHE, { suite: { passe: PASSE } });
  return avant - enCombat(E).wounds.current;
}

describe('#6026 — Malebouclier : la riposte frappe le membre qui a touché le lanceur', () => {
  it.each<[string, Partial<Weapon>, keyof typeof PA_DE_L_ATTAQUANT]>([
    ['épée de métal en main directrice : bras droit', { matiere: 'metal', hand: 'main' }, 'brasD'],
    ['épée de métal en main secondaire : bras gauche', { matiere: 'metal', hand: 'secondaire' }, 'brasG'],
    ['mains nues : bras de la main', { unarmed: true, hand: 'main' }, 'brasD'],
    ['morsure : tête', { natural: true, attackKind: 'morsure', hand: 'main' }, 'tete'],
  ])('%s, PA de métal ignorés', (_cas, over, membre) => {
    const { H, E, riposte } = combat();
    expect(perteDeLAttaquant(E, H, arme(over))).toBe(riposte - PA_DE_L_ATTAQUANT[membre]);
  });

  it('un bâton de bois ne déclenche rien', () => {
    const { H, E } = combat();
    expect(perteDeLAttaquant(E, H, arme({ label: 'Bâton de fixture' }))).toBe(0);
  });

  it('un tir qui touche ne déclenche rien', () => {
    const { H, E } = combat();
    expect(perteDeLAttaquant(E, H, arme({ label: 'Arc de fixture', type: 'distance', matiere: 'metal' }))).toBe(0);
  });

  it('sans le sort, une épée de métal qui touche ne déclenche rien', () => {
    const { H, E } = combat(false);
    expect(perteDeLAttaquant(E, H, arme({ matiere: 'metal' }))).toBe(0);
  });

  it('après l’expiration du sort, prolongation refusée, une touche ne déclenche plus rien', () => {
    const { H, E } = combat();
    const lanceur = enCombat(H);
    for (let i = 0; i < 20 && !pendingPlusExtensions(lanceur).length; i++) tickDurations(lanceur);
    for (const offre of pendingPlusExtensions(lanceur)) resolvePlusExtension(lanceur, offre, false);
    expect(lanceur.activeEffects?.some((e) => e.effects?.length)).toBe(false);
    banc.setState({ battle: { ...banc.getState().battle! } });
    expect(perteDeLAttaquant(E, H, arme({ matiere: 'metal' }))).toBe(0);
  });

  it('l’effet porteur d’effets déclenchés survit à un aller-retour de sauvegarde', () => {
    const { H } = combat();
    const porte = enCombat(H).activeEffects?.filter((e) => e.effects?.length);
    expect(porte).toHaveLength(1);
    expect(porte![0].effects![0].source).toEqual({ kind: 'sort', id: SORT_DE_FIXTURE.id, lancer: { parId: H.id, dr: expect.any(Number) } });
    const relue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-05T00:00:00Z')), null);
    if (typeof relue === 'string') throw new Error(`save refusée : ${relue}`);
    const h = relue.data.battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.activeEffects?.filter((e) => e.effects?.length)).toEqual(porte);
  });
});

describe('#6026 — main et bras : la main directrice au bras droit (#153)', () => {
  it('main → bras, bras → main, aucune main ailleurs', () => {
    expect([brasDeLaMain('main'), brasDeLaMain('secondaire')]).toEqual(['brasD', 'brasG']);
    expect([mainDuBras('brasD'), mainDuBras('brasG'), mainDuBras('corps'), mainDuBras(undefined)]).toEqual(['main', 'secondaire', undefined, undefined]);
  });

  it.each<[string | undefined, Main | undefined, HitLocation]>([
    ['cornes', 'secondaire', 'tete'],
    ['pietinement', 'secondaire', 'jambeD'],
    ['caudale', 'secondaire', 'corps'],
    ['arme', undefined, 'brasD'],
    [undefined, undefined, 'brasD'],
  ])('membre de l’attaque : %s, main %s → %s', (attackKind, main, membre) => {
    expect(membreDeLAttaque(attackKind, main)).toBe(membre);
  });
});

describe('#6026 — Codex : la riposte nomme celui qui la subit', () => {
  it('l’effet déclenché se rend « déclencheur — destinataire »', () => {
    const op = SORT_DE_FIXTURE.effects.effet.ops[0] as unknown as GameOp;
    expect(humanizeOp(op)).toContain('Quand touché (Corps à corps) — l’autre partie de l’événement');
  });
});
