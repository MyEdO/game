/**
 * LES ZONES DES SORTS, jouées par la porte du jeu : ce qu'elles mesurent, ce qu'elles arrêtent et ce qui les défait.
 * VDM 04 l.329-368 ; VDM 06 l.298-340 ; VDM 07 l.467-483 ; VDM 08 l.259-449 ; VDM 10 l.272-286 ; LDB 42 l.33 ; LDB 43 l.208 ; LDB 47 l.150, l.463 ; LDB 48 l.820 ;
 * DSLF 079 l.45-61 ; ISS 12 l.9 ; CRB 072 l.35
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tenuSansDefense, hasCondition } from '../engine/conditions';
import { effectiveMovement } from '../engine/encumbrance';
import { elanFixe } from '../engine/elan.testkit';
import { apercoit } from '../engine/perception';
import type { CleDOption } from '../engine/optionsDuLancement';
import { hasTrait } from '../engine/traits/dispatch';
import type { Combatant } from '../engine/types';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { applyStructureCriticalToTarget, castCommitZone, checkBattleOver, commitPlacedZone, leverLeSort, menerLeCouple } from './combatFlow';
import { armeDePosteDeTest, armeDeTest, objetDeTest } from '../engine/objetsDeTest.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { wardedAgainst } from './combat/hitModifiers';
import { moveEnv } from './monde/combatGeometry';
import { reachable } from './monde/path';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { crochetDuFeu } from './feuDuDecor';
import { heightAt, type Scene } from './monde/scene';
import { drFixe } from '../engine/tests.testkit';
import { zonesEnJeu } from './monde/zones';
import { auCombat, CAT, incanter, sort } from './optionsDeSurincantation.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';

type Combat = ReturnType<typeof auCombat>;
const RATE = 96, REUSSIT = 2;
interface Lancer { cible?: string; en?: { x: number; y: number }; choix?: string; de?: number; prises?: string[]; option?: number; sl?: number }
/** Incante `id` au jet de 13, ou au DR `sl`, sur `cible` ou au point `en`, `choix` et options retenus, et joue ses étapes, chaque dé à `de`. */
function lancer(combat: Combat, id: string, { cible, en, choix, de = 50, prises, option, sl }: Lancer = {}): Combat & { dr: number } {
  const jeu = combat.banc.getState;
  if (jeu().battle!.acted) donnerUnTourNeuf(combat.banc, 'l');
  incanter(combat, id, cible, choix);
  if (sl) combat.banc.setState((s) => ({ pendingCast: { ...s.pendingCast!, result: { ...s.pendingCast!.result!, sl: drFixe(sl) } } }));
  if (option) jeu().jetRegler('incantation', 'surincantationOption', option);
  if (prises) jeu().jetRegler('incantation', 'optionsDeSurincantation', prises.map((o) => `spells:${id}:${o}` as CleDOption));
  const dr = jeu().pendingCast!.result!.sl;
  lesDesA(de, de, () => {
    if (jeu().pendingCast?.zone && en) castCommitZone(jeu, combat.banc.setState, en);
    jeu().jetValider('incantation');
    if (jeu().pendingCascade?.participants[jeu().pendingCascade!.cursor].kind === 'dureeDuSort') { avanceEtapeCascade(jeu); jeu().jetValider('incantation'); }
    draineCascade(jeu, 60, (etape) => (etape.kind === 'contactDuSort' ? REUSSIT : undefined));
  });
  return { ...combat, dr };
}
const E = (id: string, x: number, plus: Partial<Combatant> = {}, kind: Combatant['kind'] = 'ennemi') => ({ id, x, kind, plus });
const perdues = (c: Combat, id: string) => c.qui(id).wounds.max - c.qui(id).wounds.current;
const zones = ({ banc }: Combat) => zonesEnJeu(banc.getState());
const scene = ({ banc }: Combat, plus: Partial<Scene>) => banc.setState((s) => ({ scene: { ...s.scene!, ...plus } }));
const invoque = ({ banc }: Combat) => banc.getState().battle!.combatants.find((c) => c.summon)!;
const peur = (c: Combatant) => c.psychState?.filter((p) => p.type === 'peur').length ?? 0;
const passerLeRound = ({ banc }: Combat, de = 50) => lesDesA(de, de, () => { franchirLeRound(banc, banc.getState().battle!.order); lancerLeRoundDu(banc); draineCascade(banc.getState, 40); });
/** Mène `id` en ligne droite jusqu'à la colonne `x`, chaque dé à `de`. */
const mener = ({ banc, qui }: Combat, id: string, x: number, de = 50) => {
  const { x: dep, y } = qui(id).pos!, sens = Math.sign(x - dep), chemin = Array.from({ length: Math.abs(x - dep) + 1 }, (_x, i) => ({ x: dep + sens * i, y }));
  lesDesA(de, de, () => { menerLeCouple(banc.getState, banc.setState, qui(id), chemin, chemin.slice(1)); draineCascade(banc.getState, 20); });
  banc.setState((s) => ({ battle: { ...s.battle! } }));
};
/** La case (`x`, `y`) est-elle à portée de marche de `id` ? */
const atteint = ({ banc, qui }: Combat, id: string, x: number, y = 4) => {
  const { scene: lieu, battle } = banc.getState();
  return reachable(lieu!, qui(id).pos!, 12, moveEnv(lieu, battle!, qui(id), CAT)).has(`${x},${y}`);
};
const jouerLeGeste = ({ banc }: Combat, id: string, qui = 'l', de = 1) => lesDesA(de, de, () => {
  donnerUnTourNeuf(banc, qui);
  banc.getState().jouerLeGesteOffert(qui, `spells/${id}`);
  draineCascade(banc.getState, 20);
});
const narrees = (id: string) => JSON.stringify([sort(id).effects, sort(id).surincantation, sort(id).variants]).match(/"op":"narrative"/g)?.length ?? 0;
/** La scène, son sol fait de `terrain` partout où `dedans`. */
const sol = (c: Combat, terrain: string, dedans: (x: number, y: number) => boolean) => scene(c, { layers: c.banc.getState().scene!.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => { const { w } = c.banc.getState().scene!.dimensions; return dedans(i % w, Math.floor(i / w)) ? terrain : t; }) })) });
afterEach(() => { vi.restoreAllMocks(); });

describe('Ce que la donnée seule joue', () => {
  it('Bénédiction de la rivière : l’eau s’ouvre au Mouvement du lanceur (DSLF 079 l.51)', () => {
    const joignable = (id?: string) => {
      const c = auCombat(E('e', 20));
      sol(c, 'eau', (x) => x >= 4 && x <= 6);
      if (id) lancer(c, id);
      return atteint(c, 'l', 5);
    };
    expect([joignable(), joignable('benediction-de-la-riviere')]).toEqual([false, true]);
  });

  it('Bosquet d’Ombre : −10 à qui attaque un opposant découvert, à la lumière seule (VDM 08 l.267-271)', () => {
    const malus = (lightLevel: number) => {
      const c = auCombat(E('c', 8), E('loin', 30));
      c.banc.setState({ lightLevel });
      lancer(c, 'bosquet-d-ombre', { en: { x: 8, y: 4 } });
      return ['c', 'loin'].map((id) => JSON.stringify(c.qui(id).passifsProjetes ?? []).includes('"incomingAttackMod"'));
    };
    expect([malus(1), malus(0)]).toEqual([[true, false], [false, false]]);
  });

  it('Ombre errante : immobile sans l’Action du lanceur, elle va au Round où il la guide (VDM 08 l.447)', () => {
    const c = lancer(auCombat(E('e', 20)), 'ombre-errante');
    c.banc.setState({ gameTime: 720, lightLevel: 1 } as never);
    scene(c, { ambiance: 'exterieur' });
    const va = () => { c.banc.getState().terminerLeTour(); const b = c.banc.getState().battle!; return [b.order[b.turn] === invoque(c).id, b.acted, b.movementUsed > 0]; };
    expect(va()).toEqual([true, true, true]);
    jouerLeGeste(c, 'ombre-errante');
    expect(va()).toEqual([true, false, false]);
    expect(narrees('ombre-errante')).toBe(0);
  });

  it('Chevaucher l’Obscurité : le corps reste, l’esprit va, invisible et sans Action ; le corps tué, il se perd (LDB 48 l.820-830)', () => {
    const combat = auCombat(E('e', 9));
    combat.qui('l').items = [objetDeTest('composant-d-incantation', { uid: 'comp', sortLie: 'chevaucher-l-obscurite' } as never)];
    const c = lancer(combat, 'chevaucher-l-obscurite');
    const esprit = invoque(c);
    expect([tenuSansDefense(c.qui('l'), CAT), effectiveMovement(c.qui('l'), CAT), effectiveMovement(esprit, CAT) > 0, apercoit(c.qui('e'), esprit, CAT), hasTrait(esprit.traits, 'ethere', CAT)]).toEqual([true, 0, true, false, true]);
    scene(c, { walls: Array.from({ length: 12 }, (_x, y) => ({ x: 4, y, side: 'E', material: { id: 'pierre' } })) as never });
    expect([atteint(c, esprit.id, 6), narrees('chevaucher-l-obscurite')]).toEqual([true, 1]);
  });

  it.each([['un cheval', 'cheval-de-monte', REUSSIT, true], ['un homme leste', undefined, REUSSIT, false], ['un homme lent', undefined, RATE, true]] as const)('Crevasse : %s y tombe ou non (VDM 04 l.339)', (_, creatureId, de, tombe) => {
    const plus = creatureId ? { groups: [...CAT['creatures.json'].find((x) => x.id === creatureId)!.grantGroups!] } : {};
    const c = lancer(auCombat(E('c', 8, plus as never)), 'crevasse-lumiere', { en: { x: 8, y: 4 }, de });
    expect(perdues(c, 'c') > 0).toBe(tombe);
  });

  it('Tempête de Shemtek : qui la voit et n’est pas des Cieux passe la Peur, allié compris ; la variante, personne (VDM 07 l.479-481)', () => {
    const effrayes = (choix: string) => {
      const cieux = { talents: [{ talentId: 'magie-des-arcanes', spec: 'cieux', times: 1 }] } as never;
      const c = auCombat(E('a', 4, {}, 'heros'), E('astromancien', 6, cieux, 'heros'), ...Array.from({ length: 9 }, (_x, i) => E(`e${i}`, 8 + i)));
      lancer(c, 'tempete-de-shemtek', { choix, de: RATE });
      passerLeRound(c, RATE);
      return ['a', 'astromancien', 'e0'].map((id) => peur(c.qui(id)));
    };
    expect([effrayes('croix'), effrayes('prudente')]).toEqual([[1, 0, 1], [0, 0, 0]]);
  });

  it('Frisson du givre : qui entre après coup perd aussi son Avantage, le lanceur non (LDB 43 l.216)', () => {
    const c = lancer(auCombat(E('e', 28, { advantage: elanFixe(3) })), 'frisson-du-givre');
    const porte = () => JSON.stringify(c.qui('e').passifsProjetes ?? []).includes('"spendAdvantage"');
    const avant = porte();
    mener(c, 'e', 10);
    expect([avant, porte(), JSON.stringify(c.qui('l').passifsProjetes ?? []).includes('"spendAdvantage"')]).toEqual([false, true, false]);
  });
});

describe('Plusieurs zones d’un seul lancer (LDB 47 l.150-162)', () => {
  const lumieres = (c: Combat) => zones(c).map((z) => (typeof z.lumiere === 'object' ? [z.lumiere.centre.x, z.lumiere.centre.y] : []));
  /** Lance les Feux follets de `en`, les lumières suivantes posées en `suite`. */
  const allumer = (...suite: [number, number][]) => {
    const c = lancer(auCombat(E('e', 28)), 'feux-follets', { en: { x: 6, y: 4 }, choix: 'torches' });
    for (const [x, y] of suite) commitPlacedZone(c.banc.getState, c.banc.setState, { x, y });
    return c;
  };
  it('Feux follets : autant de lumières que de Bonus d’Intelligence, posées une à une', () => {
    const c = allumer([9, 4], [6, 8], [12, 8]);
    expect([lumieres(c), c.banc.getState().pendingZoneADeplacer, narrees('feux-follets')]).toEqual([[[6, 4], [9, 4], [6, 8], [12, 8]], null, 0]);
  });
  it('Feux follets : le geste les déplace d’un même pas, et celle qui sortirait de la carte reste au bord', () => {
    const c = allumer([9, 4], [6, 8], [12, 8]);
    jouerLeGeste(c, 'feux-follets');
    commitPlacedZone(c.banc.getState, c.banc.setState, { x: 3, y: 2 });
    expect(lumieres(c)).toEqual([[3, 2], [6, 2], [3, 6], [9, 6]]);
    jouerLeGeste(c, 'feux-follets');
    commitPlacedZone(c.banc.getState, c.banc.setState, { x: 0, y: 0 });
    jouerLeGeste(c, 'feux-follets');
    const { w } = c.banc.getState().scene!.dimensions;
    commitPlacedZone(c.banc.getState, c.banc.setState, { x: Math.min(14, w - 4), y: 0 });
    expect(lumieres(c)[3][0]).toBe(Math.min(20, w - 1));
  });
});

const hauteur = ({ banc }: Combat, x: number, y = 4) => heightAt(banc.getState().scene!, x, y);
const colonnes = (c: Combat) => [...new Set(zones(c)[0].tiles.map((t) => t.x))].sort((a, b) => a - b);
const lignes = (c: Combat) => [...new Set(zones(c)[0].tiles.map((t) => t.y))].sort((a, b) => a - b);
const lever = ({ banc, qui }: Combat, id: string) => lesDesA(50, 50, () => { leverLeSort(banc.getState, banc.setState, banc.getState().battle!.combatants, { spellId: id, casterId: qui('l').id }, false); draineCascade(banc.getState); });
/** Le lanceur assez savant pour dépenser 14 DR. LDB 47 l.17 */
const savant = (c: Combat) => { c.qui('l').characteristics.intelligence = 140; return c; };
const EN_VOL = (m: number) => ({ activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'altitude', m }] }] }) as never;
const structure = (c: Combat) => c.banc.getState().battle!.combatants.find((x) => x.zoneTenue);
const joueCombien = (id: string, option: number) => { const c = lancer(savant(auCombat(E('e', 28))), id, { en: { x: 12, y: 4 }, option, sl: 14 }); return [hauteur(c, 12), colonnes(c).length]; };

describe('Les dimensions d’une zone', () => {
  it('Crevasse : le fond et la longueur gagnent 1 m par +2 DR, le fond jusqu’à 10 m (VDM 04 l.341)', () => {
    // 3 m, 5 m et 10 m de long en cases de 2 m : un rayon de 0, 1 et 2 cases.
    expect([0, 4, 14].map((option) => joueCombien('crevasse-lumiere', option))).toEqual([[-3, 1], [-5, 3], [-10, 5]]);
  });

  it('Édifice érigé : qui vole à sa hauteur passe, et chaque +2 DR l’élève d’1 m ou l’allonge de 5 (VDM 04 l.359-366)', () => {
    const c = (prises: string[], m: number) => lancer(auCombat(E('e', 5, EN_VOL(m))), 'edifice-erige', { en: { x: 3, y: 4 }, prises });
    const passe = (prises: string[], m: number) => atteint(c(prises, m), 'e', 3);
    expect([passe([], 0), passe([], 1), passe(['hauteur'], 1), passe(['hauteur'], 2)]).toEqual([false, true, false, true]);
    expect(lignes(c(['longueur'], 0)).length).toBeGreaterThan(lignes(c([], 0)).length);
  });

  it('Pont : (Bonus de Force Mentale) mètres de côté, un seul côté de plus par +2 DR (LDB 47 l.463-471)', () => {
    const cotes = (...prises: string[]) => { const c = lancer(auCombat(), 'pont', { en: { x: 8, y: 4 }, prises }); return [colonnes(c).length, lignes(c).length]; };
    const [nu, long, large] = [cotes(), cotes('longueur'), cotes('largeur')];
    expect([long[0] > nu[0], long[1], large[0], large[1] > nu[1]]).toEqual([true, nu[1], nu[0], true]);
  });
});

describe('Une zone qui vaut une Structure', () => {
  const foret = () => lancer(auCombat(E('e', 28)), 'cri-de-guerre-du-druide', { en: { x: 14, y: 4 } });
  it('Forêt de Sang : ses 30 Blessures s’entament et restent entamées à la fin du combat (VDM 06 l.335 ; AA 10)', () => {
    const c = foret();
    expect(structure(c)!.wounds.max).toBe(30);
    lancer(c, 'crevasse-lumiere', { en: { x: 14, y: 4 } });
    const reste = structure(c)!.wounds.current;
    expect(reste).toBeLessThan(30);
    c.banc.setState({ battle: null, mode: 'exploration' } as never);
    expect(c.banc.getState().scene!.zonesPosees!.map((z) => z.structure?.blessures).filter(Boolean)).toEqual([reste]);
  });
  it('Forêt de Sang : ses Blessures à 0, le coup qui la détruit l’ôte (AA 10 l.114, l.127)', () => {
    const c = foret(), { getState, setState } = c.banc;
    for (let i = 0; i < 2; i++) { lancer(c, 'crevasse-lumiere', { en: { x: 14, y: 4 } }); lever(c, 'crevasse-lumiere'); }
    expect([structure(c)!.wounds.current, zones(c).some((z) => z.structure)]).toEqual([0, true]);
    applyStructureCriticalToTarget(getState, setState, structure(c)!, { attackerId: 'l' }, [], { forcedRoll: 96 });
    checkBattleOver(getState, setState);
    expect([structure(c), zones(c).some((z) => z.structure)]).toEqual([undefined, false]);
  });
  it('Forêt de Sang : le feu la brûle (VDM 06 l.335)', () => {
    const c = foret();
    lancer(c, 'purification', { en: { x: 14, y: 4 } });
    expect([structure(c), zones(c).some((z) => z.structure)]).toEqual([undefined, false]);
  });
  it('Forêt de Sang : hors combat aussi, le feu la brûle', () => {
    const c = foret(), { getState, setState } = c.banc, l = c.qui('l');
    setState({ battle: null, mode: 'exploration' } as never);
    const avant = zones(c).some((z) => z.structure);
    crochetDuFeu(getState, setState).onFeuDuDecor({ op: 'feuDuDecor', geste: 'allumer' }, l, { centreDeZone: { x: 14, y: 4 }, casesDeZone: [{ x: 14, y: 4 }] } as never);
    expect([avant, zones(c).some((z) => z.structure)]).toEqual([true, false]);
  });
  it.each([['sans maçon', {}, 'clock'], ['avec un allié maçon', { skills: [{ id: 'metier', spec: 'macon', characteristic: 'dexterite', advances: 5 }] }, 'permanent']] as const)('Édifice érigé %s (VDM 04 l.361)', (_, plus, scale) => {
    const c = lancer(auCombat(E('a', 6, plus as never, 'heros')), 'edifice-erige', { en: { x: 3, y: 4 } });
    expect(zones(c)[0].duration.scale).toBe(scale);
  });
});

describe('Ce qui protège d’une zone et ce qui la chasse', () => {
  it.each([['un mur', { walls: Array.from({ length: 12 }, (_x, y) => ({ x: 10, y, side: 'E', material: { id: 'pierre' } })) }, true], ['un tonneau', { entities: [{ id: 't', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 11, y: 4 } }] }, false]] as const)('Blizzard ardent d’Ygethmor : derrière %s (VDM 10 l.280)', (_, plus, sauf) => {
    const combat = auCombat(E('e', 12), E('nu', 9));
    scene(combat, plus as never);
    const c = lancer(combat, 'blizzard-ardent-d-ygethmor', { en: { x: 8, y: 4 }, de: RATE });
    passerLeRound(c, RATE);
    expect([perdues(c, 'nu') > 0, perdues(c, 'e') === 0, hasCondition(c.qui('e'), 'a-terre')]).toEqual([true, sauf, !sauf]);
  });

  it('Coup de vent, doux : il dissipe la brume et souffle (Bonus de Force Mentale) heures (ISS 12 l.27)', () => {
    const c = lancer(auCombat(E('e', 28)), 'linceul-de-brume', { en: { x: 8, y: 4 } });
    const brume = () => zones(c).some((z) => z.vapeur);
    const avant = brume();
    lancer(c, 'coup-de-vent-iss', { en: { x: 5, y: 4 }, choix: 'doux' });
    expect([avant, brume()]).toEqual([true, false]);
    expect(zones(c).find((z) => z.chasse)!.duration).toMatchObject({ scale: 'clock', until: c.banc.getState().gameTime + 180 });
  });
});

describe('Le sol réservé à certains', () => {
  const surLEau = (plus: Partial<Combatant>, large: number) => { const c = auCombat(E('e', 14, plus)); sol(c, 'eau', (x) => x >= 13 - large && x <= 12); return c; };
  it('Illusion grandiose : la dupe franchit l’eau sur le pont, qui a la Seconde vue non, et le leurre levé la rend à l’eau (VDM 08 l.384-392)', () => {
    const passe = (plus: Partial<Combatant>) => atteint(lancer(surLEau(plus, 3), 'illusion-grandiose', { en: { x: 11, y: 4 }, choix: 'passage' }), 'e', 11);
    expect([passe({}), passe({ talents: [{ talentId: 'seconde-vue', times: 1 }] } as never)]).toEqual([true, false]);
    const c = lancer(surLEau({}, 3), 'illusion-grandiose', { en: { x: 11, y: 4 }, choix: 'passage' }), { getState, setState } = c.banc;
    const aLEau = () => (getState().pendingCascade?.participants ?? []).filter((p) => p.kind === 'expositionHydrique').map((p) => p.actorId);
    mener(c, 'e', 11);
    const surLePont = aLEau();
    leverLeSort(getState, setState, getState().battle!.combatants, { spellId: 'illusion-grandiose', casterId: 'l' }, false);
    expect([surLePont, aLEau()]).toEqual([[], ['e']]);
    expect(narrees('illusion-grandiose')).toBe(0);
  });
  it.each([['un ruisseau de 4 m', 2, false], ['un fleuve de 12 m', 6, true]] as const)('Marcher sur les eaux : %s (LDB 42 l.33)', (_, large, porte) => {
    const c = auCombat(E('e', 28));
    sol(c, 'eau', (x) => x >= 4 && x < 4 + large);
    lancer(c, 'marcher-sur-les-eaux');
    expect(atteint(c, 'l', 4)).toBe(porte);
  });
});

describe('Ce que la zone vise', () => {
  it('Chant revigorant : l’homme-arbre Inconscient se réveille, guérit et perd son Round ; l’humain n’en a rien (VDM 06 l.304)', () => {
    const blesse = { wounds: { ...blessuresDeBase(60), current: 20 } };
    const c = auCombat(E('arbre', 5, { ...blesse, groups: ['farfadets-dryades-lemures-et-hommes-arbres'], conditions: [{ id: 'inconscient', value: 1 }] } as never, 'heros'), E('h', 6, { ...blesse, conditions: [{ id: 'inconscient', value: 1 }] } as never, 'heros'));
    lancer(c, 'chant-revigorant', { en: { x: 5, y: 4 } });
    const etat = (id: string) => [hasCondition(c.qui(id), 'inconscient'), c.qui(id).wounds.current > 20, !!c.qui(id).loseNextAction, !!c.qui(id).loseNextMovement];
    expect([etat('arbre'), etat('h')]).toEqual([[false, true, true, true], [true, false, false, false]]);
  });
  it('Vent sauvage : la flèche et le carreau s’y perdent, la balle et le boulet non (DSLF 079 l.61)', () => {
    const c = lancer(auCombat(E('e', 20)), 'vent-sauvage');
    const { battle, scene: lieu } = c.banc.getState();
    const armes = [armeDeTest('arc'), armeDeTest('arbalete'), armeDeTest('pistolet'), armeDePosteDeTest('canon-moyen')];
    expect(armes.map((a) => wardedAgainst(battle!.combatants, c.qui('e'), c.qui('l'), a, lieu, CAT))).toEqual([true, true, false, false]);
  });
});
