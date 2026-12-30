import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { findTrappingById } from '../data';
import { describe, it, beforeEach, expect } from 'vitest';
import { FLOWS } from './rollFlowSpecs';
import { ARME_INTROUVABLE, mountUp } from './mount';
import { attackWeaponOf } from './combat/arme';
import { openAttackCascade } from './combat/attaque';
import { fenetreDAttaque } from './fenetreDAttaque';
import type { TravelPlan } from './devisDeTrajet';
import type { AttaqueDue } from './pendings/attaque';
import type { RollBreakdown } from '../engine/modeDeCombat';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { previewAttack, previewDefense, outOfSightTargetIds } from './combat/apercu';
import { defenseEnv } from './combat/environnement';
import { firedWeapon } from './combat/arme';
import { resolveAttack, attackPlan, resolveDualSecond } from './combat/resolution';
import { attackModifiers, combineMods } from '../engine/modificateursDAttaque';
import { bestRangedDefense } from '../engine/toucheResolue';
import { combatBaseValue, combatValue } from '../engine/modeDeCombat';
import { type ModLine } from '../engine/combat';
import { clampTarget, evaluateTest, reverseRoll, cibleDuTest } from '../engine/tests';
import { applyOps } from '../engine/ops';
import { volatileCharLines } from '../engine/characteristics';
import { dechirureFractureFicheId } from '../engine/evolutionDesTraumas';
import { traumaAuxDes } from '../engine/trauma.testkit';
import { inexplique } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { engage } from '../engine/engagement';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import { isDeepStrictEqual } from 'node:util';
import { ligneDe, renvoieA } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { RULE_REF } from '../engine/ruleRefs';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { etatInitialDuJeu } from './etatInitial';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const MAIN_SECONDAIRE = refDeRegle('main-secondaire');
const PLAFOND = RULE_REF['combiner-les-difficultes'];
const BENEDICTION = { label: 'Bénédiction de Bataille', source: { kind: 'sort' as const, id: 'benediction-de-bataille' } };
const BENEDICTION_REF = { category: 'spells', id: BENEDICTION.source.id };

/**
 * LOT 3 (R4) — `previewAttack` rejoue le MÊME env + modificateurs que la résolution, sans tirer le dé :
 * l'aperçu affiché AVANT « Lancer » ne doit jamais mentir (parité aperçu↔jet).
 */
const combatant = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'A', label: 'A', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [],
    weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
    ...over,
  })) as unknown as Combatant;

const scene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 8, h: 8 }, ambiance: 'jour', layers: [{ z: 0, tiles: new Array(64).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

// Mode local : l'actif héros est piloté à la main (`controlsCombatant` → surfaçage des cibles éligibles).
const NET_LOCAL = { mode: 'local', mySeat: 0, ownership: {}, slots: [0, 0, 0, 0] };
const mkGet = (combatants: Combatant[]): (() => JeuDuNoyau) =>
  (() => ({ suspendedCascades: [], scene: scene(), catalogue: catalogueDuProcessus(), battle: { combatants, movementUsed: 0 }, facing: {}, gameTime: 12 * 60, ecrireAuJournal: () => {}, net: NET_LOCAL, party: [], compagnies: [], detenus: [], possessions: [] })) as unknown as () => JeuDuNoyau;

describe('previewAttack — parité aperçu ↔ résolution (R4)', () => {
  it('la valeur de toucher prévue == la cible du jet réellement résolu', () => {
    const a = combatant({ id: 'A', advantage: elanFixe(1)});
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const get = mkGet([a, b]);
    const preview = previewAttack(get, a, b);
    expect(preview.inRange).toBe(true);
    seedBattleRng(1);
    const r = resolveAttack(get, a, b, firedWeapon(findTrappingById, get().scene, a, b, undefined, get().battle?.combatants), jeterLeD100);
    expect(r).not.toBeNull();
    expect(preview.target).toBe(r!.res.attackerDetail!.target); // l'aperçu ne ment pas
  });

  it('estimation de dégâts : dmg = arme + Force', () => {
    const a = combatant({ id: 'A' }); // F 35 → BF 3 ; Épée +BF+4 → 7
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    expect(previewAttack(mkGet([a, b]), a, b, 'corps').dmg).toBe(7);
  });

  it('mêlée hors de portée (au-delà de l’Allonge) → inRange false', () => {
    const a = combatant({ id: 'A', pos: { x: 0, y: 0 } });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 5, y: 0 } });
    expect(previewAttack(mkGet([a, b]), a, b).inRange).toBe(false);
  });

  it.each([
    { situation: 'voisin à une case', distance: 1, engageAvecLaCible: false, cibleDuJet: 50 },
    { situation: 'engagé à une case', distance: 1, engageAvecLaCible: true, cibleDuJet: 70 },
    { situation: 'engagé à deux cases avec une Lance', distance: 2, engageAvecLaCible: true, cibleDuJet: 70 },
  ])('Surnombre à l’aperçu et au jet : $situation (LDB 14 l.108)', ({ distance, engageAvecLaCible, cibleDuJet }) => {
    const a = combatant({ id: 'A', pos: { x: 0, y: 0 } });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const lance = weaponFromItem(itemFromTrappingById('lance', idsDeTest)!);
    const allie = combatant({ id: 'A2', pos: { x: 1, y: distance }, weapons: [lance] });
    const get = mkGet([a, b, allie]);
    expect(previewAttack(get, allie, b).inRange).toBe(true);
    if (engageAvecLaCible) engage(allie, b);

    const apercu = previewAttack(get, a, b);
    seedBattleRng(1);
    const jet = resolveAttack(get, a, b, apercu.weapon, jeterLeD100)?.res.attackerDetail;
    expect({ apercu: apercu.target, jet: jet?.target }).toEqual({ apercu: cibleDuJet, jet: cibleDuJet });
    expect(a.engagedWith).toBeUndefined();
  });

  it('la Maîtrise du combat augmente seulement l’effectif du camp surpassé (LDB 10 l.761)', () => {
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const allie = combatant({ id: 'A2', pos: { x: 1, y: 1 } });
    const maitrise = [{ talentId: 'maitrise-du-combat', times: 1 }] as const;
    engage(allie, b);
    const get = mkGet([a, b, allie]);

    a.talents = [...maitrise];
    expect(previewAttack(get, a, b).target).toBe(70);
    b.talents = [...maitrise];
    expect(previewAttack(get, a, b).target).toBe(50);
  });

  it('un défenseur Engagé avec l’attaquant décompte aussi dans le Surnombre (LDB 14 l.108)', () => {
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const allie = combatant({ id: 'A2', pos: { x: 1, y: 1 } });
    const autreDefenseur = combatant({ id: 'B2', camp: 'ennemis', pos: { x: 0, y: 1 } });
    engage(allie, b);
    engage(autreDefenseur, a);
    expect(previewAttack(mkGet([a, b, allie, autreDefenseur]), a, b).target).toBe(50);
  });

  it('une mêlée reliée compte les Engagements directs autour du duel (#4107)', () => {
    const a1 = combatant({ id: 'A1' });
    const a2 = combatant({ id: 'A2', pos: { x: 1, y: 1 } });
    const a3 = combatant({ id: 'A3', pos: { x: 0, y: 2 } });
    const b1 = combatant({ id: 'B1', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const b2 = combatant({ id: 'B2', camp: 'ennemis', pos: { x: 0, y: 1 } });
    engage(a2, b1);
    engage(a2, b2);
    engage(a3, b2);
    const get = mkGet([a1, a2, a3, b1, b2]);

    const cibleDuJet = () => {
      seedBattleRng(1);
      return resolveAttack(get, a1, b1, firedWeapon(findTrappingById, get().scene, a1, b1), jeterLeD100)?.res.attackerDetail?.target;
    };
    expect(cibleDuJet()).toBe(70); // A1 et A2 contre B1
    engage(a1, b2);
    expect(cibleDuJet()).toBe(50); // A1 et A2 contre B1 et B2
  });

  it('le destrier et son cavalier forment un attaquant même si le destrier frappe (LDB 14 l.180, #4202)', () => {
    const cavalier = combatant({ id: 'C' });
    const destrier = combatant({ id: 'D', bodyShape: 'quadrupede' });
    const cible = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const allie = combatant({ id: 'A2', pos: { x: 1, y: 1 } });
    mountUp(cavalier, destrier, []);
    engage(cavalier, cible);
    engage(allie, cible);

    const get = mkGet([cavalier, destrier, cible, allie]);
    const apercu = previewAttack(get, destrier, cible);
    seedBattleRng(1);
    const jet = resolveAttack(get, destrier, cible, apercu.weapon, jeterLeD100)?.res.attackerDetail;
    expect({ apercu: apercu.target, jet: jet?.target }).toEqual({ apercu: 70, jet: 70 });
  });

  it('viser le destrier reprend l’Engagement du couple sans compter deux défenseurs (LDB 14 l.179, #4202)', () => {
    const a = combatant({ id: 'A' });
    const cavalier = combatant({ id: 'C', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const destrier = combatant({ id: 'D', camp: 'ennemis', bodyShape: 'quadrupede', pos: { x: 1, y: 0 } });
    const allie = combatant({ id: 'A2', pos: { x: 1, y: 1 } });
    mountUp(cavalier, destrier, []);
    engage(a, cavalier);
    engage(allie, cavalier);

    const get = mkGet([a, cavalier, destrier, allie]);
    const apercu = previewAttack(get, a, destrier);
    seedBattleRng(1);
    const jet = resolveAttack(get, a, destrier, apercu.weapon, jeterLeD100)?.res.attackerDetail;
    expect({ apercu: apercu.target, jet: jet?.target }).toEqual({ apercu: 70, jet: 70 });
  });

  it('le lien d’un destrier suffit pour son couple et deux liens comptent une fois (#4202)', () => {
    const a = combatant({ id: 'A' });
    const cible = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const cavalier = combatant({ id: 'C', pos: { x: 1, y: 1 } });
    const destrier = combatant({ id: 'D', bodyShape: 'quadrupede', pos: { x: 1, y: 1 } });
    mountUp(cavalier, destrier, []);
    engage(destrier, cible);
    const get = mkGet([a, cible, cavalier, destrier]);
    expect(previewAttack(get, a, cible).target).toBe(70);

    engage(cavalier, cible);
    const apercu = previewAttack(get, a, cible);
    seedBattleRng(1);
    const jet = resolveAttack(get, a, cible, apercu.weapon, jeterLeD100)?.res.attackerDetail;
    expect({ apercu: apercu.target, jet: jet?.target }).toEqual({ apercu: 70, jet: 70 });
  });

  it('choix d’arme : previewAttack(weaponUid) prend l’arme choisie + applique le -20 main secondaire, parité résolution', () => {
    const a = combatant({ id: 'A', pos: { x: 0, y: 0 }, weapons: [
      { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [], hand: 'main', hands: 1, uid: 'm' },
      { label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, reach: 'Très courte', qualities: [], hand: 'secondaire', hands: 1, uid: 'o' },
    ] as never });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const get = mkGet([a, b]);
    const main = previewAttack(get, a, b); // auto → Épée (main), aucune pénalité
    expect(main.weapon.label).toBe('Épée');
    expect(ligneDe(main.mods, MAIN_SECONDAIRE)).toBeUndefined();
    expect(main.difficulty, 'sans circonstance, la Difficulté de combat déclarée').toBe('intermediaire');
    const off = previewAttack(get, a, b, undefined, { weaponUid: 'o' }); // Dague (main secondaire) → -20
    expect(off.weapon.label).toBe('Dague');
    // « Attaquer avec votre main secondaire » est une entrée −20 du Tableau des Difficultés de Combat
    // (LDB 14) : elle COMPOSE le palier de la ligne au lieu d'y flotter en chip (#1153 L3b).
    expect(off.difficulty).toBe('difficile');
    expect(ligneDe(off.difficultyParts, MAIN_SECONDAIRE)?.value).toBe(-20);
    expect(ligneDe(off.mods, MAIN_SECONDAIRE)).toBeUndefined();
    expect(off.target, 'le −20 reste porté par la cible, palier ou chip').toBe(main.target - 20);
    seedBattleRng(2);
    const r = resolveAttack(get, a, b, off.weapon, jeterLeD100);
    expect(r!.weapon.label).toBe('Dague'); // parité : la résolution utilise la même arme choisie
  });

  it('tir sans Ligne de Vue → blocked', () => {
    const a = combatant({ id: 'A', pos: { x: 0, y: 0 }, weapons: [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }] as never });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 6, y: 0 } });
    const s = scene();
    (s.layers[0].tiles as string[])[3] = 'mur'; // mur intercalé sur la ligne (x=3,y=0)
    const get = (() => ({ suspendedCascades: [], scene: s, battle: { combatants: [a, b], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, ecrireAuJournal: () => {} })) as unknown as () => JeuDuNoyau;
    expect(previewAttack(get, a, b).blocked).toBe('ligneDeVue');
  });

  it('outOfSightTargetIds (grisage hors-LdV) : ennemi derrière un mur grisé au tir, pas en mêlée, pas les morts', () => {
    const s = scene();
    (s.layers[0].tiles as string[])[3] = 'mur'; // mur sur la ligne y=0 entre x=0 et x=6
    const archer = combatant({ id: 'A', pos: { x: 0, y: 0 }, weapons: [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }] as never });
    const hidden = combatant({ id: 'E1', camp: 'ennemis', pos: { x: 6, y: 0 } }); // derrière le mur
    const seen = combatant({ id: 'E2', camp: 'ennemis', pos: { x: 0, y: 5 } }); // ligne dégagée
    const deadHidden = combatant({ id: 'E3', camp: 'ennemis', pos: { x: 6, y: 1 }, dead: true });
    const mk = (cs: Combatant[], order: string[]) =>
      (() => ({ suspendedCascades: [], scene: s, battle: { combatants: cs, order, turn: 0, movementUsed: 0 }, facing: {}, gameTime: 12 * 60, ecrireAuJournal: () => {}, net: NET_LOCAL, party: [], compagnies: [], detenus: [], possessions: [] })) as unknown as () => JeuDuNoyau;
    const ids = outOfSightTargetIds(mk([archer, hidden, seen, deadHidden], ['A', 'E1', 'E2', 'E3']));
    expect(ids.has('E1')).toBe(true);
    expect(ids.has('E2')).toBe(false);
    expect(ids.has('E3')).toBe(false);
    // En mêlée la LdV ne bloque pas le ciblage → aucun grisage.
    const swordsman = combatant({ id: 'A', pos: { x: 0, y: 0 } });
    expect(outOfSightTargetIds(mk([swordsman, hidden, seen], ['A', 'E1', 'E2'])).size).toBe(0);
  });

  it('décomposition : target = base NUE + Σ mods (somme BRUTE — le plafond a sa propre ligne)', () => {
    const a = combatant({ id: 'A', advantage: elanFixe(1)});
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const p = previewAttack(mkGet([a, b]), a, b);
    // La somme est BRUTE depuis #1153 L3a : re-combiner (`combineMods`) amputerait la ligne de plafond
    // que l'aperçu vient d'émettre. C'est `inexplique === 0` qui juge, comme partout ailleurs.
    expect(inexplique({ base: p.base, mods: p.mods, target: p.target, difficulty: p.difficulty })).toBe(0);
    expect(p.base, 'base = valeur de combat NUE').toBe(combatBaseValue(a, 'melee', p.weapon, { cat: banc.getState().catalogue }));
    expect(p.base).toBe(50); // CC 50, pas de Spé
  });

  it('issue #202 — buff de Caractéristique (Bénédiction de Bataille +10 CC) : target INCHANGÉ, base amputé, ligne étiquetée `famille: \'jet\'`', () => {
    const a = combatant({ id: 'A', activeEffects: [{ ...BENEDICTION, characteristic: 'capacite-de-combat', bonus: 10 }] as never });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const withoutBuff = previewAttack(mkGet([combatant({ id: 'A' }), b]), combatant({ id: 'A' }), b);
    const withBuff = previewAttack(mkGet([a, b]), a, b);
    expect(withBuff.target).toBe(withoutBuff.target + 10); // le buff reste bien PORTÉ au jet (byte-identique à l'avant-split)
    expect(withBuff.base).toBe(withoutBuff.base); // le +10 est sorti de `base` vers une ModLine
    expect(inexplique({ base: withBuff.base, mods: withBuff.mods, target: withBuff.target, difficulty: withBuff.difficulty })).toBe(0);
    expect(ligneDe(withBuff.mods, BENEDICTION_REF)).toEqual({ label: BENEDICTION.label, value: 10, famille: 'jet', ref: BENEDICTION_REF });
  });
});

/**
 * #1153 L3a — l'aperçu affiche la cible que `rollTest` jettera. Deux grandeurs y sont confrontées :
 * la cible NON ÉCRÊTÉE (`combatValue + combineMods(mods)`, la somme combinée seule) et la cible
 * RENDUE — leur écart est l'amputation du plafond des Difficultés, portée par sa propre ligne, plus
 * la borne `targetMax` de `clampTarget`.
 */
const cibleNonEcretee = (a: Combatant, kind: 'melee' | 'distance', w: Combatant['weapons'][number], mods: ModLine[]): number =>
  combatValue(a, kind, w) + combineMods(mods);

describe('previewAttack — plafond des Difficultés NOMMÉ et cible écrêtée (#1153 L3a)', () => {
  const foe = () => combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
  const hors = (p: { mods: ModLine[] }) => p.mods.filter((m) => !renvoieA(PLAFOND)(m));

  it('NOMINAL (aucun plafond, aucune borne) : la cible rendue EST la cible non écrêtée', () => {
    const a = combatant({ id: 'A', advantage: elanFixe(1)});
    const b = foe();
    const p = previewAttack(mkGet([a, b]), a, b);
    expect(p.target).toBe(cibleNonEcretee(a, 'melee', p.weapon, hors(p)));
    expect(ligneDe(p.mods, PLAFOND)).toBeUndefined();
    expect(p.clamped).toBeUndefined();
  });

  it('CIRCONSTANCES mordantes : cible INCHANGÉE, amputation NOMMÉE dans la composition du palier', () => {
    // Deux entrées de la TABLE des Difficultés de Combat : Localisation visée −20 (`LDB 14 l.73`) et
    // Main secondaire −20 (l.78). Σ = −40 → la combinaison plafonne à −30 (l.93). Le plafond ne borne
    // QUE cette famille : c'est le seul régime où il mord.
    const gauchere = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [], hand: 'secondaire' };
    const a = combatant({ id: 'A', weapons: [gauchere] as never });
    const b = foe();
    const p = previewAttack(mkGet([a, b]), a, b, 'tete');
    const mods = attackModifiers(a, b, p.weapon, { kind: 'melee', location: 'tete' }).mods;
    const somme = mods.reduce((s, m) => s + m.value, 0);
    const combine = combineMods(mods);
    expect(somme, 'la fixture doit VRAIMENT franchir le plafond des malus').toBe(-40);
    expect(combine).toBe(-30);

    expect(p.target, 'la cible ne bouge pas d’un point').toBe(cibleNonEcretee(a, 'melee', p.weapon, mods));
    // L'amputation reste imputable : elle est une COMPOSANTE du palier dérivé (`LDB 14 l.93` : « le
    // Test devient simplement Très Difficile (-30) »), jamais un résidu muet en chip « autres ».
    expect(p.difficulty).toBe('tresDifficile');
    expect(ligneDe(p.difficultyParts, PLAFOND)?.value).toBe(combine - somme);
    expect(p.mods.some((m) => m.famille === 'circonstance'), 'le palier porte les circonstances').toBe(false);
    expect(inexplique({ base: p.base, mods: p.mods, target: p.target, difficulty: p.difficulty })).toBe(0);
  });

  it('les ÉTATS du jeteur ne se plafonnent PAS : 4 pions Exténué pèsent −40 sur la cible (LDB 16 l.11)', () => {
    // « si vous avez 3 États *Exténué*, vous subissez une pénalité de -30 à tous vos Tests » — la
    // règle d'accumulation serait morte au 4ᵉ pion si le plafond des Difficultés (LDB 14 l.93) la bornait.
    const trois = combatant({ id: 'A', conditions: [{ id: 'extenue', value: 3 }] as never } as never);
    const quatre = combatant({ id: 'A', conditions: [{ id: 'extenue', value: 4 }] as never } as never);
    const b = foe();
    const sain = previewAttack(mkGet([combatant({ id: 'A' }), b]), combatant({ id: 'A' }), b);
    const p3 = previewAttack(mkGet([trois, b]), trois, b);
    const p4 = previewAttack(mkGet([quatre, b]), quatre, b);
    expect(p3.target).toBe(sain.target - 30);
    expect(p4.target).toBe(sain.target - 40);
    expect(ligneDe(p4.mods, { category: 'etats', id: 'extenue' })).toMatchObject({ value: -40, famille: 'jet' });
    expect(inexplique({ base: p4.base, mods: p4.mods, target: p4.target, difficulty: p4.difficulty })).toBe(0);
  });

  it('BORNE : l’Avantage hors plafond ne promet plus une cible > 99 que le jet n’atteindra jamais', () => {
    const a = combatant({ id: 'A', advantage: elanFixe(6)}); // CC 50 + 60 hors plafond = 110
    const b = foe();
    const p = previewAttack(mkGet([a, b]), a, b);
    const nonEcretee = cibleNonEcretee(a, 'melee', p.weapon, hors(p));
    expect(nonEcretee, 'la fixture doit franchir la borne — sinon le test ne mesure rien').toBe(110);
    expect(p.target).toBe(clampTarget(cibleDuTest(nonEcretee)).target);
    expect(p.target).toBe(99);
    expect(p.clamped, 'écrêtage MESURÉ → la chip « plafond 99 » devient nommable').toBe(-11);
    expect(inexplique({ base: p.base, mods: p.mods, target: p.target, difficulty: p.difficulty, clamped: p.clamped })).toBe(0);
  });

  it('la BORNE suit la POLICY : « Tests supérieurs à 100 % » (LDB 12 l.73-77) active ⇒ cible 110, aucun écrêtage', () => {
    // La borne n'est pas un nombre en dur du monteur : `clampTarget` lit `targetMax`, que la règle
    // optionnelle `test-plus-de-100` porte à 999 (`engine/testPolicy.ts`). Le même aperçu rend alors la
    // cible entière, et le DR gagne ses tranches au-delà de 100 (LDB 12 l.77).
    const a = combatant({ id: 'A', advantage: elanFixe(6)});
    const b = foe();
    banc.recomposer(catalogueDuBanc({ 'test-plus-de-100': true }));
    const p = previewAttack(mkGet([a, b]), a, b);
    expect(p.target).toBe(110);
    expect(p.clamped).toBeUndefined();
    expect(inexplique({ base: p.base, mods: p.mods, target: p.target, difficulty: p.difficulty })).toBe(0);
  });

  /**
   * SONDE PROMUE (#1153 L3a) — les DEUX lignes volatiles de Caractéristique du pool non-cumul
   * (meilleur bonus ET pire pénalité, `volatileCharLines`) sur un vrai `Combatant` : un buff magique
   * et une SÉQUELLE réelle (`traumaById`), sur une arme à Résolution ALTERNATIVE (`resolveChar`,
   * ADE II 29 l.124) pour que la carac du jet soit celle que la séquelle frappe. Elles vivent DANS
   * `combatBaseValue` (via `effectiveChar`) : les afficher sans les retirer de la base doublerait le
   * compte, et leur ligne doit porter le nom de SON octroyeur, jamais un libellé de famille partagé.
   */
  it('POOL non-cumul : buff ET séquelle sortent de la base en lignes DISTINCTES, cible intacte', () => {
    const trauma = traumaAuxDes(dechirureFractureFicheId('fracture', 'majeur', 'corps'), { be: 3, d10: 5 }, 'corps');
    const belier = { label: 'Bélier', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [], resolveChar: 'force' } as never;
    const a = combatant({
      id: 'A', weapons: [belier], traumas: [trauma] as never,
      activeEffects: [{ ...BENEDICTION, characteristic: 'force', bonus: 10 }] as never,
    } as never);
    const b = foe();
    const lignes = volatileCharLines(a, 'force');
    expect(lignes.map((l) => l.value).sort((x, y) => x - y), 'la fixture doit produire LES DEUX lignes du pool').toEqual([-30, 10]);

    const p = previewAttack(mkGet([a, b]), a, b);
    expect(p.weapon.label, 'l’aperçu doit bien tirer l’arme à Résolution alternative').toBe('Bélier');
    expect(p.base, 'les deux lignes sont SORTIES de la base').toBe(combatBaseValue(a, 'melee', belier, { cat: banc.getState().catalogue }) + 20);
    // La ligne REBASÉE se recolle à la grandeur du moteur : valeur de combat FONDUE (les volatiles
    // dedans) + les seuls modificateurs SITUATIONNELS combinés. Les lignes du pool ne sont donc
    // comptées qu'une fois — les verser dans `combineMods` les compterait deux.
    const situationnels = p.mods.filter((m) => !lignes.some((l) => isDeepStrictEqual(l, m)) && !renvoieA(PLAFOND)(m));
    expect(p.base + p.mods.reduce((s, m) => s + m.value, 0))
      .toBe(combatValue(a, 'melee', belier) + combineMods(situationnels));
    const labels = p.mods.map((m) => m.label);
    expect(new Set(labels).size, 'aucun libellé dupliqué : chaque composante nomme SON octroyeur').toBe(labels.length);
    expect(ligneDe(p.mods, BENEDICTION_REF)?.value).toBe(10);
    expect(labels).toContain(trauma.label);
    expect(inexplique({ base: p.base, mods: p.mods, target: p.target, difficulty: p.difficulty })).toBe(0);
  });
});

describe('resolveDualSecond — la 2ᵉ frappe vise la cible que le moteur jetterait (#1153 L3a)', () => {
  it('BORNE : la cible de la 2ᵉ frappe est écrêtée à 99 comme tout autre jet (`rollTest`)', () => {
    const a = combatant({ id: 'A', advantage: elanFixe(8), weapons: [
      { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [], hand: 'main', hands: 1, uid: 'm' },
      { label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, reach: 'Très courte', qualities: [], hand: 'secondaire', hands: 1, uid: 'o' },
    ] as never });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never });
    const off = a.weapons[1];
    seedBattleRng(7);
    const res = resolveDualSecond(mkGet([a, b]), () => undefined, a, b, off, 30).res;
    const avant = cibleNonEcretee(a, 'melee', off, attackModifiers(a, b, off, { kind: 'melee' }).mods);
    expect(avant, 'la fixture franchit la borne').toBe(110);
    expect(res.attackerDetail!.target, 'la 2ᵉ frappe est bornée comme les autres jets').toBe(99);
  });

  it('MODS AU JET : la 2ᵉ frappe subit la somme ENTIÈRE des pénalités du jeteur (−40)', () => {
    // État Aveuglé ×2 (−20, `LDB 16`) + Maladresse du Round précédent (`LDB 14 l.26` ; −20 en fixture) : deux
    // modificateurs du JETEUR, hors table des Difficultés de Combat — rien à plafonner (l.48/93).
    const a = combatant({ id: 'A', characteristics: { ...combatant({}).characteristics, 'capacite-de-combat': 80 }, conditions: [{ id: 'aveugle', value: 2 }] as never, nextActionPenalty: -20, weapons: [
      { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [], hand: 'main', hands: 1, uid: 'm' },
      { label: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, reach: 'Très courte', qualities: [], hand: 'secondaire', hands: 1, uid: 'o' },
    ] as never } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never });
    const off = a.weapons[1];
    const lignes = attackModifiers(a, b, off, { kind: 'melee' }).mods;
    expect(ligneDe(lignes, MAIN_SECONDAIRE)?.value, 'LDB 14 l.137').toBe(-20);
    const mods = lignes.filter((m) => !renvoieA(MAIN_SECONDAIRE)(m));
    const somme = mods.reduce((s, m) => s + m.value, 0);
    expect(somme, 'les deux sources somment −40 brut').toBe(-40);
    expect(mods.every((m) => m.famille === 'jet'), 'aucune entrée de la table ici').toBe(true);
    expect(combineMods(mods), 'aucun plafond ne mord sur des mods au jet').toBe(-40);

    seedBattleRng(7);
    const res = resolveDualSecond(mkGet([a, b]), () => undefined, a, b, off, 30).res;
    expect(res.attackerDetail!.target).toBe(combatValue(a, 'melee', off) - 60);
  });
});

describe('attackPlan — gate PRÉ-clic du tir (parité avec le refus de sort)', () => {
  // Arc de Portée 4 m : bande Extrême ≤ ×3 = 12 m = 6 cases (1 case = 2 m).
  const archer = (over: Partial<Combatant> = {}) =>
    combatant({ id: 'A', pos: { x: 0, y: 0 }, weapons: [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 4, qualities: [] }] as never, ...over });

  it('cible sans Ligne de Vue → blocked (la modale ne s’ouvre jamais)', () => {
    const a = archer();
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 6, y: 0 } });
    const s = scene();
    (s.layers[0].tiles as string[])[3] = 'mur';
    const get = (() => ({ suspendedCascades: [], scene: s, battle: { combatants: [a, b], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, ecrireAuJournal: () => {} })) as unknown as () => JeuDuNoyau;
    expect(attackPlan(get, a, b)).toEqual({ kind: 'bloque', reason: { motif: 'ligneDeVueMasquee' } });
  });

  it('au-delà de Portée ×3 → blocked « hors de portée » ; à exactement ×3 → attack', () => {
    const a = archer();
    const far = combatant({ id: 'B', camp: 'ennemis', pos: { x: 7, y: 0 } }); // 14 m > 12 m
    const edge = combatant({ id: 'C', camp: 'ennemis', pos: { x: 6, y: 0 } }); // 12 m = Extrême
    const get = mkGet([a, far, edge]);
    expect(attackPlan(get, a, far)).toEqual({ kind: 'bloque', reason: { motif: 'cibleHorsDePortee' } });
    expect(attackPlan(get, a, edge).kind).toBe('attaque');
  });
});

/**
 * PARITÉ PRÉ/POST-JET de la Difficulté (#1153 L4) — la ligne RÉSOLUE dit la MÊME chose que le
 * pré-jet : même Difficulté (texte ET modificateur), mêmes chips, même cible. Avant ce lot, le
 * post-jet (`bd`, `engine/modificateursDAttaque.ts`) recevait les modificateurs BRUTS : la Difficulté disparaissait
 * de la ligne au moment du résultat et les circonstances y ressortaient en chips — deux écrans pour
 * un seul jet. Le tir MOBILE à courte portée est choisi parce que sa combinaison ne tombe sur AUCUN
 * cran de l'échelle : c'est le régime « Combinée » qui doit traverser le jet intact.
 */
describe('Difficulté — parité PRÉ-jet ↔ ligne RÉSOLUE (#1153 L4)', () => {
  const archer = () => combatant({
    id: 'A', pos: { x: 0, y: 0 },
    weapons: [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }] as never,
  });
  /** Le tireur a DÉJÀ bougé ce Round (`LDB 14 l.70` : −10) — lu à l'identique par l'aperçu et par la résolution. */
  const getMobile = (combatants: Combatant[]): (() => JeuDuNoyau) =>
    (() => ({ suspendedCascades: [], scene: scene(), party: [], compagnies: [], detenus: [], battle: { combatants, movementUsed: 1 }, facing: {}, gameTime: 12 * 60, ecrireAuJournal: () => {}, net: NET_LOCAL })) as unknown as () => JeuDuNoyau;

  it('tir mobile à courte portée : le résultat annonce la MÊME Difficulté combinée que l’aperçu', () => {
    const a = archer();
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 3, y: 0 } });
    const get = getMobile([a, b]);
    const p = previewAttack(get, a, b);
    expect(p.difficultyCombined, 'la fixture doit VRAIMENT tomber hors des crans — sinon elle ne juge pas le régime').toEqual(expect.any(Number));
    seedBattleRng(3);
    const r = resolveAttack(get, a, b, firedWeapon(findTrappingById, get().scene, a, b, undefined, get().battle?.combatants), jeterLeD100);
    const d = r!.res.attackerDetail!;
    expect(d.difficulty).toBe(p.difficulty);
    expect(d.difficultyCombined).toBe(p.difficultyCombined);
    expect(d.difficultyParts).toEqual(p.difficultyParts);
    expect(d.mods).toEqual(p.mods.filter((m) => m.famille === 'jet'));
    expect(d.target, 'la cible du jet est celle que l’aperçu promettait').toBe(p.target);
    expect(inexplique({ base: d.base, mods: d.mods, target: d.target, difficulty: d.difficulty, difficultyCombined: d.difficultyCombined, clamped: d.clamped })).toBe(0);
  });

  it('mêlée à la Localisation visée : le résultat annonce le MÊME cran (−20) que l’aperçu', () => {
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const get = mkGet([a, b]);
    const p = previewAttack(get, a, b, 'tete');
    expect(p.difficulty, 'entrée de la table `LDB 14 l.73`').toBe('difficile');
    seedBattleRng(4);
    const r = resolveAttack(get, a, b, firedWeapon(findTrappingById, get().scene, a, b, undefined, get().battle?.combatants), jeterLeD100, 'tete');
    const d = r!.res.attackerDetail!;
    expect(d.difficulty).toBe('difficile');
    expect(d.difficultyCombined).toBeUndefined();
    expect(d.difficultyParts?.map((m) => m.ref)).toEqual(p.difficultyParts?.map((m) => m.ref));
    expect(d.target).toBe(p.target);
    expect(inexplique({ base: d.base, mods: d.mods, target: d.target, difficulty: d.difficulty, clamped: d.clamped })).toBe(0);
  });

  /**
   * RANGÉE DÉFENSE — la ligne adverse du pré-jet annonce la Difficulté que le défenseur subira
   * VRAIMENT. Défenseur monté (fiche `esquive-montee`) : l'aperçu dit ce que la résolution passe au jet. Les deux lisent la même liste (`defenseTargetMods`) et les mêmes
   * lignes de contexte (`defenseEnv`).
   */
  it('la rangée DÉFENSE dit la même Difficulté avant et après le jet (défenseur monté)', () => {
    const a = combatant({ id: 'A' });
    // Défenseur SANS arme et bien plus Agile que combattant : sa meilleure défense est l'Esquive —
    // la seule que la monte pénalise (`LDB 14 l.182`).
    const b = combatant({
      id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never,
      characteristics: { 'capacite-de-combat': 25, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 70, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    });
    const destrier = combatant({ id: 'D', camp: 'ennemis', bodyShape: 'quadrupede', pos: { x: 1, y: 0 } });
    mountUp(b, destrier, []);
    const monte = mkGet([a, b, destrier]);
    const lignes = defenseEnv(monte(), b, a, b.weapons[0]);
    expect(lignes.esquive.map((m) => m.ref), 'la fixture doit VRAIMENT porter la pénalité de monte').toEqual([refDeRegle('esquive-montee')]);

    const pending = previewDefense(b, { vsWeapon: a.weapons[0], defenseEnv: lignes });
    expect(pending.label).toBe('Esquive');
    expect(pending.difficulty, 'la circonstance compose le palier').toBe('difficile');

    seedBattleRng(6);
    const r = resolveAttack(monte, a, b, firedWeapon(findTrappingById, monte().scene, a, b, undefined, monte().battle?.combatants), jeterLeD100);
    const dd = r!.res.defenderDetail!;
    expect(dd.difficulty, 'le résultat dit la MÊME Difficulté que la rangée pré-jet').toBe(pending.difficulty);
    expect(dd.difficultyParts).toEqual(pending.difficultyParts);
    expect(inexplique({ base: dd.base, mods: dd.mods, target: dd.target, difficulty: dd.difficulty, difficultyCombined: dd.difficultyCombined, clamped: dd.clamped })).toBe(0);
  });

  /**
   * MÊME contrat pour le TIR DÉFENDU (`LDB 13 l.135` : Protectrice 2+ / Bout Portant / tireur Engagé).
   * Fiche `esquive-montee` : la résolution du tir la passe comme l'aperçu.
   */
  it('TIR DÉFENDU : la rangée défense et le jet résolu disent la même Difficulté (défenseur monté)', () => {
    const archer = combatant({
      id: 'A', pos: { x: 0, y: 0 },
      weapons: [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }] as never,
    });
    // Défenseur AGILE (Esquive = meilleure défense) et au CONTACT : à bout portant, le tir s'oppose (LDB 14 l.40).
    const b = combatant({
      id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never,
      characteristics: { 'capacite-de-combat': 25, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 70, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    });
    const destrier = combatant({ id: 'D', camp: 'ennemis', bodyShape: 'quadrupede', pos: { x: 1, y: 0 } });
    mountUp(b, destrier, []);
    const monte = mkGet([archer, b, destrier]);
    const lignes = defenseEnv(monte(), b, archer, b.weapons[0]);
    expect(lignes.esquive.map((m) => m.ref), 'la fixture doit VRAIMENT porter la pénalité de monte').toEqual([refDeRegle('esquive-montee')]);

    const rd = bestRangedDefense(findTrappingById, archer, b, archer.weapons[0], 1, true, 2);
    expect(rd?.mode, 'la fixture doit VRAIMENT ouvrir une défense au tir').toBe('esquive');
    const pending = previewDefense(b, { mode: rd!.mode, parryWeapon: rd!.parryWeapon, vsWeapon: archer.weapons[0], defenseEnv: lignes });
    expect(pending.difficulty).toBe('difficile');

    seedBattleRng(8);
    const dd = resolveAttack(monte, archer, b, firedWeapon(findTrappingById, monte().scene, archer, b, undefined, monte().battle?.combatants), jeterLeD100)!.res.defenderDetail!;
    expect(dd.difficulty, 'le tir défendu applique la MÊME pénalité d’esquive que l’aperçu').toBe(pending.difficulty);
    expect(dd.difficultyParts).toEqual(pending.difficultyParts);
    expect(inexplique({ base: dd.base, mods: dd.mods, target: dd.target, difficulty: dd.difficulty, difficultyCombined: dd.difficultyCombined, clamped: dd.clamped })).toBe(0);
  });

  /**
   * CÂBLAGE de la CHANCE, mesuré sur le CHEMIN RÉEL (le geste public `jetAjouterUnDR`, celle
   * que la modale appelle, jouée sur le banc du noyau) et non sur la présence d'un argument dans le source : un
   * paramètre nommé `compo` qui vaudrait `undefined` passerait tous les scans. Dépenser un point de
   * Chance relève le DR — jamais la Difficulté ni ses chips.
   */
  it('la CHANCE re-dérive sans changer la Difficulté annoncée (action réelle du flux)', () => {
    const a = combatant({ id: 'A', camp: 'groupe', fortune: 2 } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    banc.setState({
      // Blizzard : le temps du lieu pose sa règle d'attaque (LDB 14 l.76) dans l'`env` — c'est
      // EXACTEMENT ce que la re-dérivation ne reçoit plus. Sans elle, la fixture ne discrimine rien.
      mode: 'battle', scene: { ...scene(), meteo: { temps: { id: 'blizzard' } } }, party: [a], gameTime: 12 * 60,
      battle: { combatants: [a, b], order: [a.id, b.id], baseOrder: [a.id, b.id], turn: 0, round: 1, movementUsed: 0, acted: false, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map() },
      net: { mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} },
    } as never);
    seedBattleRng(5);
    const r = resolveAttack(banc.getState, a, b, firedWeapon(findTrappingById, banc.getState().scene, a, b, undefined, banc.getState().battle?.combatants), jeterLeD100, 'tete')!; // Localisation visée : entrée de la table (−20)
    const avant = r.res.attackerDetail!;
    expect(avant.difficulty, 'la fixture doit VRAIMENT composer un palier depuis l’env').toBe('tresDifficile');

    banc.setState({ ...attaquePosee({ attackerId: a.id, targetId: b.id, location: 'tete', result: r.res } as never) });
    FLOWS.cascade.ajouterUnDR(banc.getState, banc.setState, idDeLAttaque(banc.getState()));
    const apres = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(apres.sl, 'la Chance donne bien +1 DR').toBe(avant.sl + 1);
    expect(apres.difficulty, 'la Difficulté ne bouge pas d’un cran').toBe(avant.difficulty);
    expect(apres.difficultyParts).toEqual(avant.difficultyParts);
    expect(apres.mods).toEqual(avant.mods);
    expect(inexplique({ base: apres.base, mods: apres.mods, target: apres.target, difficulty: apres.difficulty, difficultyCombined: apres.difficultyCombined, clamped: apres.clamped })).toBe(0);
  });

  /**
   * RÉGRESSION DE RECETTE — un TIR à bout portant (l'attaquant porte AUSSI une arme de mêlée) dont on
   * dépense la Chance : la re-dérivation repassait par le choix d'arme (`pickAttackWeaponList`, qui
   * reprend la mêlée dès qu'elle est à portée) et rendait « Corps à corps » avec la base de l'épée,
   * pendant que la Difficulté composée du TIR était transportée telle quelle — d'où une chip
   * « autres » à chaque clic. Le +1 DR ne change QUE le DR : arme, libellé, base, cible, Difficulté
   * et composition sont FIGÉS par la résolution d'origine.
   */
  it('CHANCE sur un TIR à bout portant : rien ne bouge que le DR (l’arme ne se re-choisit pas)', () => {
    const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [], uid: 'bow' };
    const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [], uid: 'sw' };
    const a = combatant({ id: 'A', camp: 'groupe', fortune: 2, pos: { x: 0, y: 0 }, weapons: [arc, epee] } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } }); // AU CONTACT : la mêlée est à portée
    banc.setState({
      mode: 'battle', scene: scene(), party: [a], gameTime: 12 * 60,
      battle: { combatants: [a, b], order: [a.id, b.id], baseOrder: [a.id, b.id], turn: 0, round: 1, movementUsed: 0, acted: false, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map() },
      net: { mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} },
      ...attaquePosee({ attackerId: a.id, targetId: b.id, location: null, result: null, weaponUid: 'bow' }),
    } as never);
    seedBattleRng(3);
    FLOWS.cascade.lancer(banc.getState, banc.setState, idDeLAttaque(banc.getState()));
    const avant = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(avant.label, 'la fixture doit VRAIMENT résoudre un TIR').toBe('Projectiles');

    FLOWS.cascade.ajouterUnDR(banc.getState, banc.setState, idDeLAttaque(banc.getState()));
    const apres = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(apres.sl).toBe(avant.sl + 1);
    expect(apres.label, 'le tir ne devient pas une frappe').toBe(avant.label);
    expect(apres.base, 'la base reste celle de l’arme tirée').toBe(avant.base);
    expect(apres.target).toBe(avant.target);
    expect(apres.difficulty).toBe(avant.difficulty);
    expect(apres.difficultyParts).toEqual(avant.difficultyParts);
    expect(inexplique({ base: apres.base, mods: apres.mods, target: apres.target, difficulty: apres.difficulty, difficultyCombined: apres.difficultyCombined, clamped: apres.clamped }), 'aucune chip « autres » à l’écran').toBe(0);
  });
});

/**
 * CHEMIN RÉEL DU BOUTON « +1 DR » (repro de recette #1153) — la modale d'attaque lance par
 * `fluxDAttaque` et influence par `jetAjouterUnDR`. Le jet
 * initial ne figeait pas l'arme RÉELLEMENT tirée : la re-dérivation repassait par le choix d'arme
 * (`pickAttackWeaponList`, `mount.ts` — la mêlée l'emporte dès qu'elle est à portée) et un tir au
 * contact devenait « Corps à corps » avec la base des mains nues, la Difficulté composée du TIR
 * restant transportée → chip « autres » à chaque clic.
 */
describe('BOUTON « +1 DR » sur la ligne résolue — le chemin du store fige l’arme (#1153)', () => {
  const arbalete = { label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [], uid: 'it-99' };

  /** Fixture du recetteur : Tireur ADJACENT au Gobelin (les mains nues sont à portée). */
  const ouvrir = (weaponUid?: string) => {
    const a = combatant({ id: 'A', camp: 'groupe', fortune: 4, pos: { x: 0, y: 0 }, weapons: [arbalete] } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never });
    banc.setState({
      mode: 'battle', scene: scene(), party: [a], gameTime: 12 * 60,
      battle: { combatants: [a, b], order: [a.id, b.id], baseOrder: [a.id, b.id], turn: 0, round: 1, movementUsed: 0, acted: false, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map() },
      net: { mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} },
      ...attaquePosee({ attackerId: a.id, targetId: b.id, location: null, result: null, ...(weaponUid ? { weaponUid } : {}) }),
    } as never);
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    return attaqueEnCours(banc.getState())!.result!.attackerDetail!;
  };

  it('arme CHOISIE (réglage `attaque.arme`) : 2 clics « +1 DR » ne changent que le DR', () => {
    const avant = ouvrir('it-99');
    expect(avant.label, 'la fixture doit VRAIMENT résoudre un TIR').toBe('Projectiles');
    for (let i = 0; i < 2; i++) banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    const apres = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(apres.label, 'le tir ne devient pas une frappe').toBe(avant.label);
    expect(apres.base).toBe(avant.base);
    expect(apres.target).toBe(avant.target);
    expect(apres.difficulty).toBe(avant.difficulty);
    expect(apres.sl).toBe(avant.sl + 2);
    expect(inexplique({ base: apres.base, mods: apres.mods, target: apres.target, difficulty: apres.difficulty, difficultyCombined: apres.difficultyCombined, clamped: apres.clamped }), 'aucune chip « autres »').toBe(0);
  });

  it('arme AUTO-CHOISIE (aucun uid au pending) : le jet FIGE l’arme, la re-dérivation ne la re-choisit pas', () => {
    const avant = ouvrir();
    // Le gel porte sur l'OBJET arme, jamais sur l'uid : `weaponUid` reste le choix du JOUEUR, et son
    // absence discrimine l'attaque naturelle (`attackWeaponOf`, #1026).
    expect(attaqueEnCours(banc.getState())!.weapon?.uid, 'le jet fige l’arme réellement tirée').toBe('it-99');
    expect(attaqueEnCours(banc.getState())!.weaponUid, 'l’uid du joueur n’est pas réécrit').toBeUndefined();
    for (let i = 0; i < 2; i++) banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    const apres = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(apres.label).toBe(avant.label);
    expect(apres.base).toBe(avant.base);
    expect(apres.target).toBe(avant.target);
    expect(inexplique({ base: apres.base, mods: apres.mods, target: apres.target, difficulty: apres.difficulty, difficultyCombined: apres.difficultyCombined, clamped: apres.clamped })).toBe(0);
  });

  /** Les canaux FRÈRES de la même ligne résolue passent tous par `rederiveAttack`, donc par
   *  `pa.weaponUid` : dé CHOISI (Résilience, `LDB 17 l.68`) et Relance de Chance (`l.56`). */
  it('dé CHOISI et Relance : mêmes arme, base et Difficulté que le jet d’origine', () => {
    const avant = ouvrir('it-99');
    banc.getState().jetImposerLeResultat('cascade', 5, idDeLAttaque(banc.getState()));
    const force = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(force.label, 'le dé choisi ne re-choisit pas l’arme').toBe(avant.label);
    expect(force.base).toBe(avant.base);
    expect(force.difficulty).toBe(avant.difficulty);
    expect(inexplique({ base: force.base, mods: force.mods, target: force.target, difficulty: force.difficulty, difficultyCombined: force.difficultyCombined, clamped: force.clamped })).toBe(0);

    banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState()));
    const relance = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(relance.label).toBe(avant.label);
    expect(relance.base).toBe(avant.base);
    expect(inexplique({ base: relance.base, mods: relance.mods, target: relance.target, difficulty: relance.difficulty, difficultyCombined: relance.difficultyCombined, clamped: relance.clamped })).toBe(0);
  });

  /**
   * LE CAS DE LA RECETTE — l'uid désigne une arme que le combattant ne TIENT pas. `Combatant.weapons`
   * ne porte que le loadout ACTIF (`recomputeLoadout`, `engine/items/armesDuPorteur.ts`) alors que `items` porte
   * toutes les possessions : `weapons.find(uid)` échoue et l'auto-choix reprenait la main — au
   * contact, la mêlée l'emporte, et le TIR résolu devenait « Corps à corps » au premier clic
   * d'influence. L'arme FIGÉE au jet rend la re-dérivation indépendante de la résolution d'uid.
   */
  it('uid HORS loadout actif : le jet fige l’arme tirée, les influences ne re-choisissent pas', () => {
    const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [], uid: 'w-arc' };
    const a = combatant({ id: 'A', camp: 'groupe', fortune: 4, pos: { x: 0, y: 0 }, weapons: [arc] } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never });
    banc.setState({
      mode: 'battle', scene: scene(), party: [a], gameTime: 12 * 60,
      battle: { combatants: [a, b], order: [a.id, b.id], baseOrder: [a.id, b.id], turn: 0, round: 1, movementUsed: 0, acted: false, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map() },
      net: { mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} },
      // `it-99` : uid d'une possession NON tenue (hors loadout actif) — exactement ce que la recette a posé.
      ...attaquePosee({ attackerId: a.id, targetId: b.id, location: null, result: null, weaponUid: 'it-99' }),
    } as never);
    expect(a.weapons.map((w) => w.uid), 'la fixture doit VRAIMENT désigner un uid absent des armes tenues').not.toContain('it-99');

    seedBattleRng(3);
    const vues = ARME_INTROUVABLE.vues;
    lancerLAttaque(banc.getState());
    expect(ARME_INTROUVABLE.vues, 'l’uid introuvable est CRIÉ, jamais absorbé en silence').toBeGreaterThan(vues);
    const avant = attaqueEnCours(banc.getState())!.result!.attackerDetail!;

    for (let i = 0; i < 2; i++) banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    const apres = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    expect(apres.label, 'le jet résolu ne change pas d’arme sous l’influence').toBe(avant.label);
    expect(apres.base).toBe(avant.base);
    expect(apres.target).toBe(avant.target);
    expect(apres.difficulty).toBe(avant.difficulty);
    expect(inexplique({ base: apres.base, mods: apres.mods, target: apres.target, difficulty: apres.difficulty, difficultyCombined: apres.difficultyCombined, clamped: apres.clamped }), 'aucune chip « autres »').toBe(0);
  });
});

/**
 * TIR DÉFENDU + influence — LE cas de la recette (#1153). À bout portant, la cible oppose sa défense
 * (`LDB 14 l.40`) : le résultat porte donc un `defenderDetail`. La re-dérivation branchait sur
 * `finishMelee` dès qu'une défense existait, SANS regarder le type de l'arme : une arbalète repassait
 * par `attackTestLabel(weapon, 'melee')` et `combatValue(attacker, 'melee', …)` — « Corps à corps »,
 * base de Capacité de Combat — pendant que la Difficulté composée du TIR restait transportée, d'où la
 * chip « autres ». Le patron correct est celui de `finishDefenseResult` : brancher par `weapon.type`.
 */
describe('TIR DÉFENDU : les influences ne transforment pas le tir en frappe (#1153)', () => {
  const arbalete = { label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [], uid: 'it-99' };

  const ouvrir = () => {
    const a = combatant({ id: 'A', camp: 'groupe', fortune: 4, resilience: 2, pos: { x: 0, y: 0 }, weapons: [arbalete] } as never);
    // Cible ADJACENTE et AGILE : à bout portant elle oppose son Esquive → `defenderDetail` posé.
    const b = combatant({
      id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 }, weapons: [] as never,
      characteristics: { 'capacite-de-combat': 25, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 70, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    });
    banc.setState({
      mode: 'battle', scene: scene(), party: [a], gameTime: 12 * 60,
      battle: { combatants: [a, b], order: [a.id, b.id], baseOrder: [a.id, b.id], turn: 0, round: 1, movementUsed: 0, acted: false, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map() },
      // Pas de siege MJ : l'ennemi n'est pas SURFACE, il oppose donc sa defense automatiquement.
      net: NET_LOCAL,
      ...attaquePosee({ attackerId: a.id, targetId: b.id, location: null, result: null, weaponUid: 'it-99' }),
    } as never);
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.defenderDetail, 'la fixture doit VRAIMENT ouvrir une défense au tir').toBeDefined();
    expect(res.attackerDetail!.label, 'et résoudre un TIR').toBe('Projectiles');
    return res.attackerDetail!;
  };

  const memeLigne = (avant: RollBreakdown, apres: RollBreakdown, quoi: string) => {
    expect(apres.label, `${quoi} : le tir ne devient pas une frappe`).toBe(avant.label);
    expect(apres.base, `${quoi} : la base reste celle du tir`).toBe(avant.base);
    expect(apres.difficulty, `${quoi} : la Difficulté ne bouge pas`).toBe(avant.difficulty);
    expect(apres.difficultyParts).toEqual(avant.difficultyParts);
    expect(inexplique({ base: apres.base, mods: apres.mods, target: apres.target, difficulty: apres.difficulty, difficultyCombined: apres.difficultyCombined, clamped: apres.clamped }), `${quoi} : aucune chip « autres »`).toBe(0);
  };

  it('CHANCE « +1 DR » ×2 : la ligne résolue reste le MÊME tir', () => {
    const avant = ouvrir();
    for (let i = 0; i < 2; i++) banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    memeLigne(avant, attaqueEnCours(banc.getState())!.result!.attackerDetail!, '+1 DR');
  });

  it('canaux FRÈRES sur le même tir défendu : dé choisi, Relance, Résilience', () => {
    const avant = ouvrir();
    banc.getState().jetImposerLeResultat('cascade', 5, idDeLAttaque(banc.getState()));
    memeLigne(avant, attaqueEnCours(banc.getState())!.result!.attackerDetail!, 'dé choisi');
    banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState()));
    memeLigne(avant, attaqueEnCours(banc.getState())!.result!.attackerDetail!, 'Relance');
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    memeLigne(avant, attaqueEnCours(banc.getState())!.result!.attackerDetail!, 'Résilience');
  });
});

/**
 * ATTAQUE NATURELLE (#1026) — une gratuite de créature (Morsure, Attaque caudale) n'a AUCUNE arme
 * tenue qui la porte : `attackWeaponOf` la synthétise, et son discriminateur est « l'uid du pending ne
 * désigne aucune arme tenue ». Le gel du jet (#1153) fige l'OBJET arme, jamais l'uid : réécrire l'uid
 * avec l'arme auto-choisie transformait la morsure en Fléchette, à l'écran ET aux Dégâts.
 */
describe('ATTAQUE NATURELLE : le gel du jet ne la transforme pas en arme tenue (#1026)', () => {
  it('freeManeuverId morsure + fléchettes tenues : l’arme reste la morsure (mêlée)', () => {
    const flechettes = { label: 'Fléchettes', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 20, qualities: [], uid: 'it-fl' };
    const a = combatant({
      id: 'A', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [flechettes],
      traits: [{ id: 'morsure', label: 'Morsure', indice: 4 }],
    } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const battle = { combatants: [a, b] } as never;
    const pa = { attackerId: a.id, targetId: b.id, location: null, result: null, freeManeuverId: 'morsure' } as unknown as AttaqueDue;
    expect(attackWeaponOf(findTrappingById, banc.getState().scene, battle, a, b, pa).type, 'la morsure est une attaque de MÊLÉE').toBe('melee');

    // Et APRÈS le gel du jet (l'objet arme figé est l'arme TENUE) : la morsure prime toujours.
    const gele = { ...pa, weapon: flechettes } as unknown as AttaqueDue;
    expect(attackWeaponOf(findTrappingById, banc.getState().scene, battle, a, b, gele).type, 'le gel ne prime jamais sur l’attaque naturelle').toBe('melee');
  });
});


describe('Visibilité maritime du tir joué (MDG 63 l.74-83)', () => {
  const arc = { label: 'Arc', type: 'distance', subType: 'arc', damage: { plusBF: false, flat: 6 }, range: 20, qualities: [], uid: 'arc-mer' } as const;
  const plan = (visibilite: Id<'visibilite'>) => ({ sea: { weather: { precipitations: 'aucune', visibilite } } }) as TravelPlan;
  const ouvrir = (distance: number, travelPlan: TravelPlan | null, geste: 'tir' | 'melee' | 'pilonnage' = 'tir', metresParCase = 1) => {
    banc.abandonner();
    const a = combatant({
      id: 'A', fortune: 2, resilience: 1, pos: { x: 1, y: 1 },
      ...(geste === 'melee' ? {} : { weapons: [{ ...arc, ...(geste === 'pilonnage' ? { indirect: true } : {}) }] }),
    } as never);
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1 + distance, y: 1 }, weapons: [] });
    const pont = { ...scene(), metresPerTile: metresParCase, dimensions: { w: 30, h: 8 }, layers: [{ z: 0, tiles: new Array(240).fill('herbe') }] };
    banc.setState({
      ...etatInitialDuJeu(), screen: 'campaign', mode: 'battle', scene: pont, party: [a], gameTime: 0, travelPlan,
      battle: { combatants: [a, b], order: [a.id, b.id], baseOrder: [a.id, b.id], turn: 0, round: 1, movementUsed: 0, acted: false, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map() },
      net: NET_LOCAL,
    } as never);
    if (geste === 'pilonnage') {
      banc.setState({ pendingSiegeAim: { gunnerId: a.id, weaponUid: arc.uid, radius: 2, rangeTiles: null } });
      banc.getState().poserLePointDImpact(b.pos!);
    } else {
      const pending = {
        attackerId: a.id, targetId: b.id, location: null, result: null,
        ...(geste === 'melee' ? {} : { weaponUid: arc.uid }),
      };
      openAttackCascade(banc.getState, banc.setState, pending, fixtureText('Attaque'), 'action/attaquer');
    }
    const vue = fenetreDAttaque(banc.getState())?.jet;
    expect(vue && 'pending' in vue, 'la vraie fenêtre propose son jet').toBe(true);
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.attackerDetail, 'le vrai jet est tombé').toBeDefined();
    return { attente: vue && 'pending' in vue ? vue.pending : null, tombe: res.attackerDetail!, net: res.netSL };
  };

  it.each([
    ['brume', 'Brume', 20, -1],
    ['brouillard', 'Brouillard', 10, -2],
    ['puree-de-pois', 'Purée de pois', 5, -3],
  ] as const)('%s (%s) : au seuil de %i m et un mètre au-delà', (id, libelle, seuil, malus) => {
    const auSeuil = ouvrir(seuil, plan(id));
    expect(auSeuil.attente?.modsDR).toBeUndefined();
    expect(auSeuil.tombe.modsDR).toBeUndefined();

    const degage = ouvrir(seuil + 1, plan('degage'));
    expect(degage.tombe.modsDR).toBeUndefined();
    const distant = ouvrir(seuil + 1, plan(id));
    const ligne = [expect.objectContaining({ label: libelle, dr: malus })];
    expect(distant.attente?.modsDR).toEqual(ligne);
    expect(distant.tombe.modsDR).toEqual(ligne);
    expect(distant.attente?.target).toBe(degage.attente?.target);
    expect(distant.tombe).toMatchObject({ roll: degage.tombe.roll, target: degage.tombe.target, success: degage.tombe.success, sl: degage.tombe.sl + malus });
    expect(distant.net).toBe(degage.net + malus);
  });

  it('conserve une seule ligne pour Chance, dé choisi et Résilience', () => {
    const { tombe } = ouvrir(11, plan('brouillard'));
    const lire = () => attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    expect(lire()).toMatchObject({ roll: tombe.roll, sl: tombe.sl + 1, modsDR: tombe.modsDR });
    banc.getState().jetImposerLeResultat('cascade', 29, idDeLAttaque(banc.getState()));
    expect(lire()).toMatchObject({ roll: 29, sl: evaluateTest(29, cibleDuTest(tombe.target)).sl - 2, modsDR: tombe.modsDR });
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    expect(lire().success).toBe(true);
    expect(lire().sl).toBeGreaterThanOrEqual(1);
    expect(lire().modsDR).toEqual(tombe.modsDR);
  });

  it('le DR annoncé par l’inversion est celui du tir inversé sous le brouillard', () => {
    ouvrir(11, plan('brouillard'));
    const g = banc.getState;
    const tireur = g().battle!.combatants.find((c) => c.id === 'A')!;
    applyOps(tireur, [{ op: 'grantReverseToken', skill: { id: 'projectiles' } }], { auteurId: null, idNeuf: g().forgerUnId, label: 'Observer une cible' });
    g().jetImposerLeResultat('cascade', 82, idDeLAttaque(g()));
    const resultat = attaqueEnCours(g())!.result!.attackerDetail!;
    const inverse = reverseRoll(resultat.roll);
    const dr = evaluateTest(inverse, cibleDuTest(resultat.target)).sl - 2;
    expect(FLOWS.cascade.reversePreview(g, idDeLAttaque(g()))).toMatchObject({ roll: inverse, sl: dr });
    g().jetInverser('cascade', idDeLAttaque(g()));
    expect(attaqueEnCours(g())!.result!.attackerDetail).toMatchObject({ roll: inverse, sl: dr, modsDR: resultat.modsDR });
  });

  it('la mêlée, le pilonnage d’une case et le tir fluvial jouent sans ligne de visibilité', () => {
    expect(ouvrir(1, plan('puree-de-pois'), 'melee', 10).tombe.modsDR).toBeUndefined();
    expect(ouvrir(11, plan('brouillard'), 'pilonnage').tombe.modsDR).toBeUndefined();
    expect(ouvrir(11, { river: {}, mode: 'fleuve' } as TravelPlan).tombe.modsDR).toBeUndefined();
    expect(ouvrir(11, null).tombe.modsDR).toBeUndefined();
  });
});
