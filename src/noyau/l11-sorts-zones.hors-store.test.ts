/**
 * L11 — sorts à ZONE PERSISTANTE (LDB 47) : Mur de feu (« Quiconque traverse le mur de feu
 * gagne 1 État En flammes et subit une frappe de BFM Dégâts ») et Grands feux d'U'Zhul
 * (« le feu continue de brûler dans la ZdE pour la durée du Sort »).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castCommitZone } from './combat/lancement';
import { castZoneSpell } from './combat/incantation';
import { wardedAgainst, organicProjectile } from './combat/hitModifiers';
import { sceneMetresPerTile } from '../geometry/grid';
import { createHero } from '../engine/character';
import { findSpellById } from '../data';
import { testScene } from '../scenes/scene.testkit';
import { formeDeLaZdE, type CastResult } from '../engine/magic';
import { type MissileResult } from '../engine/testDeMagie';
import type { Combatant, Weapon } from '../engine/types';
import { flowPorteUneOp } from '../engine/flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { spellEffectOps } from '../engine/flowCore';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { naitreDOffice } from './cascade.testkit';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

describe('L11 — zones persistantes posées par les sorts', () => {
  function setup() {
    const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'W', seed: 3 });
    banc.setState({ party: [W] });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.getState().ensemencerLeTirage(5);
    const b = banc.getState().battle!;
    const caster = b.combatants.find((c) => c.label === 'W')!;
    caster.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 70 });
    caster.characteristics['force-mentale'] = 40; // BFM 4
    caster.pos = { x: 5, y: 10 };
    const T = b.combatants.filter((c) => c.camp === 'ennemis')[0];
    T.pos = { x: 10, y: 10 };
    return { caster, T };
  }

  it('Mur de feu : mur perpendiculaire centré sur le point posé, durée (BFM) Rounds, onCross armé', () => {
    const { caster, T } = setup();
    const ok: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(12), isCritical: false, isFumble: false };
    banc.setState({ ...incantationPosee({ casterId: caster.id, targetId: caster.id, spellId: 'mur-de-feu', missile: false, result: ok, overcast: { range: 0, zone: 0, duration: 0, targets: 0, damage: 0, option: 6 }, zone: { center: null, placing: true } }) } as never);
    castCommitZone(banc.getState, banc.setState, T.pos!);
    const wall = (banc.getState().battle!.zones ?? []).find((z) => z.label === 'Mur de feu')!;
    expect(wall).toBeTruthy();
    expect(wall.duration).toEqual({ scale: 'rounds', left: 4 }); // (BFM 4) Rounds
    expect(spellEffectOps(wall.onCross).some((o) => o.op === 'condition' && o.id.id === 'en-flammes')).toBe(true);
    // axe O→E → mur VERTICAL passant par le point ; longueur : BFM 4 m + 6 DR alloués / 2 × 4 m = 16 m → 8 cases
    expect(wall.tiles.every((t) => t.x === 10)).toBe(true);
    expect(wall.tiles).toHaveLength(8);
    expect(wall.tiles.some((t) => t.y === 10)).toBe(true);
    expect(wall.casterId).toBe(caster.id);
  });

  it('Forêt d’épines : onCross Empêtré porte escapeStrength = FM du lanceur (LDB 48 l.745)', () => {
    const { caster } = setup();
    castZoneSpell(banc.getState, banc.setState, caster, 'foret-d-epines', null);
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 3, idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    castCommitZone(banc.getState, banc.setState, { x: 8, y: 10 });
    const zone = (banc.getState().battle!.zones ?? []).find((z) => z.label === 'Forêt d\'épines')!;
    expect(zone).toBeTruthy();
    const empetreOp = spellEffectOps(zone.onCross).find((o): o is Extract<GameOp, { op: 'condition' }> => o.op === 'condition' && o.id.id === 'empetre');
    expect(empetreOp?.escapeStrength).toEqual({ charOf: 'force-mentale' });
  });

  it('Bouclier anti-flèches / Dôme : auras posées par le cast ; géométrie intérieur/extérieur', () => {
    const { caster, T } = setup();
    const ok: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(0), isCritical: false, isFumble: false };
    applyCast(banc.getState, banc.setState, PASSE, caster, [caster], findSpellById('bouclier-anti-fleches')!, ok, false);
    applyCast(banc.getState, banc.setState, PASSE, caster, [caster], findSpellById('dome')!, ok, false);
    const effects = caster.activeEffects ?? [];
    // Les DEUX auras déclarent leur zone par la ligne « Cible » de leur sort (`LDB 47 l.354` pour le
    // Bouclier anti-flèches, `l.408` pour le Dôme). Une ZdE est un DIAMÈTRE (`LDB 47 l.28`) : à BFM 4,
    // c'est 4 m de diamètre, donc 2 m de RAYON — jamais 4 m de rayon, une zone DEUX fois trop large.
    expect(effects.some((e) => e.arrowWard?.radiusM === 2)).toBe(true);
    expect(effects.some((e) => e.domeWard?.radiusM === 2)).toBe(true);
    // Géométrie : héros adjacent au porteur = couvert vs un tireur lointain…
    const ally = { ...caster, id: 'ally', activeEffects: [], pos: { x: 6, y: 10 } } as Combatant;
    const combatants = [caster, ally, T];
    const ARC = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, qualities: [], organicProjectile: true } as unknown as Weapon;
    const terre = banc.getState().scene;
    const mer = { ...terre!, metresPerTile: 10 };
    expect(wardedAgainst(combatants, T, ally, ARC, terre, banc.getState().catalogue)).toBe(true);
    // …mais un attaquant DANS la zone n'est pas gêné (le projectile n'« entre » pas).
    const inside = { ...T, id: 'in', pos: { x: 5, y: 11 } } as Combatant;
    expect(wardedAgainst([caster, ally, inside], inside, ally, ARC, terre, banc.getState().catalogue)).toBe(false);
    // ÉCHELLE DE LA SCÈNE (#1507) : l'aura reste chiffrée en MÈTRES, et sa conversion en cases est la
    // primitive partagée (`porteeEnCases`, plancher d'UNE case — formule verrouillée par
    // `echelle-de-scene.test.ts`). Avec la ZdE du RAW (4 m de DIAMÈTRE → 2 m de rayon), ce rayon tient
    // dans UNE case à toute échelle : un allié à DEUX cases n'est couvert ni à terre ni en mer. Le
    // contraste « couvert à terre, découvert en mer » que ces lignes montraient tenait à un rayon de
    // 4 m — la zone DOUBLÉE que ce lot corrige (LDB 47 l.28 : une ZdE est un diamètre).
    const loin = { ...caster, id: 'loin', activeEffects: [], pos: { x: 7, y: 10 } } as Combatant;
    expect(wardedAgainst([caster, loin, T], T, loin, ARC, terre, banc.getState().catalogue)).toBe(false);
    expect(wardedAgainst([caster, loin, T], T, loin, ARC, mer, banc.getState().catalogue)).toBe(false);
    // …et la case ADJACENTE au porteur reste couverte à toute échelle (plancher d'UNE case).
    expect(wardedAgainst(combatants, T, ally, ARC, mer, banc.getState().catalogue)).toBe(true);
  });

  it('gabarit de zone : 4 m de rayon = 2 cases à 2 m/case, 0 case à 10 m/case', () => {
    const mptTerre = sceneMetresPerTile(emptyScene('scene-test', 1, 1));
    const rayon4m = { target: { kind: 'area', span: 'radius', metres: 4 } } as const;
    const lanceur = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'L', seed: 3 });
    const forme = (zone: number, mpt: number) => formeDeLaZdE(rayon4m, lanceur, { zone, range: 0 }, mpt);
    expect([mptTerre, forme(0, mptTerre)]).toEqual([2, { kind: 'disque', rayon: 2 }]);
    expect(forme(0, 10)).toEqual({ kind: 'disque', rayon: 0 });
    // La Surincantation « +Zone » agrandit le MÊME gabarit métrique : elle suit l'échelle elle aussi.
    expect(forme(1, mptTerre)).toEqual({ kind: 'disque', rayon: 4 });
  });

  it('organicProjectile : flag maison Weapon.organicProjectile — flèches/carreaux/javelots oui, poudre/fronde/couteaux non', () => {
    const w = (organic: boolean | undefined): Weapon => ({ label: 'x', type: 'distance', damage: { plusBF: false, flat: 7 }, qualities: [], organicProjectile: organic } as unknown as Weapon);
    expect(organicProjectile(w(true))).toBe(true); // arc/arbalète/javelot (data trappings.json)
    expect(organicProjectile(w(false))).toBe(false);
    expect(organicProjectile(w(undefined))).toBe(false); // poudre noire/fronde/couteau de lancer : absent = non organique
  });

  it('Grands feux d’U’Zhul : disque (BFM m) autour de la cible touchée, perRound armé', () => {
    const { caster, T } = setup();
    const ok: CastResult & Partial<MissileResult> = {
      cast: true, roll: 30, target: 70, sl: drFixe(0), isCritical: false, isFumble: false,
      hit: true, woundsLost: 0, defenderDefeated: false, location: 'corps', issue: TOUCHE_DE_TEST,
    };
    applyCast(banc.getState, banc.setState, PASSE, caster, [T], findSpellById('grands-feux-d-u-zhul')!, ok, true);
    const fire = (banc.getState().battle!.zones ?? []).find((z) => z.label === "Grands feux d'U'Zhul")!;
    expect(fire).toBeTruthy();
    expect(fire.duration).toEqual({ scale: 'rounds', left: 4 }); // (BFM) Rounds
    expect(flowPorteUneOp(fire.perRound!, (o) => o.op === 'wounds' && o.ignoreAP === true)).toBe(true);
    expect(fire.tiles).toHaveLength(9);
    expect(fire.tiles.some((t) => t.x === 10 && t.y === 10)).toBe(true);
  });
});
