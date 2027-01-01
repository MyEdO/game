import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { seedBattleRng } from './battleRng';
import { voileDuLieu } from './meteoDuLieu';
import { losClear } from './monde/lineOfSight';
import { bus, EVT, type ChargeDeZone } from './bus';
import { resolveRanged } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { weaponWithAmmo } from '../engine/items/munitions';
import { damageString } from '../engine/items/arme';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { deMin, desDe } from '../engine/dice.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { draineCascade, type PoseDe } from './cascade.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

/**
 * Fumigène (LRCC 21 l.157, #4202) : lancée par le chemin d'attaque à distance ordinaire, Dégâts « – » ;
 * le nuage (rayon 2 m, 1d10 Rounds, masque la vue) naît du jet — sur la victime touchée, au point d'arrivée de la
 * Dispersion sur un raté (LDB 14 l.140). La Bombe (LDB 62 l.79) reste inchangée. Dégâts « – » : Lasso (LDB 62 l.76),
 * Mortier (AA 78 l.58) ; Boulet des fanatiques : +10 (ZI 13 l.47).
 */

const FUMEE = 'fumee-du-test';
const EXPLOSIF = 'explosif-du-test';
const LIEN = 'lien-du-test';
const MUNITION = 'munition-du-test';
const BOULET = 'boulet-du-test';
const objet = (id: string, categorie: string, groupe: string, profil: object) => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie, subType: { id: groupe }, qualities: [], enc: 0,
  price: null, availability: null, source: { book: 'livre-de-base', page: 1 }, ...profil,
});
const EXPLOSION = 'explosion-du-test';
const ENTRAVE = 'entrave-du-test';
const catalogue = catalogueAvec({
  'qualities.json': [
    qualiteDeFixture(EXPLOSION, { explosion: 'radius' }),
    { ...qualiteDeFixture(ENTRAVE, {}), effects: [
      { trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
        { op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: { charOf: 'force' } },
      ] } } },
    ] },
  ],
  'trappings.json': [
    objet(FUMEE, 'distance', 'lancer', {
      range: { bf: 3 }, damage: { aucun: true }, capabilities: { detruitAuLancer: true },
      onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
        { op: 'zone', shape: 'disc', radiusM: 2, blocksLoS: true, durationRounds: { dice: { n: 1, sides: 10 } }, rendu: { id: 'souffle-de-fumee' } },
      ] } } }],
    }),
    objet(EXPLOSIF, 'distance', 'explosifs', {
      range: { bf: 1 }, damage: { plusBF: false, flat: 12 }, qualities: [{ id: EXPLOSION, value: 5 }], capabilities: { detruitAuLancer: true },
    }),
    objet(LIEN, 'distance', 'entraves', { range: { bf: 2 }, damage: { aucun: true }, qualities: [{ id: ENTRAVE }] }),
    objet(MUNITION, 'ammunition', 'munition-de-siege', { damage: { plusBF: false, flat: 12 } }),
    objet(BOULET, 'melee', 'deux-mains', { damage: { plusBF: false, flat: 10 } }),
  ],
} as never);
let banc: Banc;
const cat = () => banc.getState().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); seedBattleRng(20261115); porteursDuDe = []; });

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARMURE = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

const instance = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat())!;
const arme = (id: string): Weapon => weaponFromItem(instance(id), undefined, undefined, undefined, cat());

const lanceur = (w: Weapon): Combatant => (blessuresSurLeProfil({
  id: 'h1', name: 'Lanceur', camp: 'groupe', characteristics: CHARS, wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [],
  movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 2, y: 7 }, size: 'moyenne', weapons: [w], items: [], fate: 0, armour: ARMURE,
}) as unknown as Combatant);

const cible = (): Combatant => (blessuresSurLeProfil({
  id: 'e1', name: 'Cible', camp: 'ennemis', characteristics: CHARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [],
  movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 8, y: 7 }, size: 'moyenne', weapons: [], items: [], armour: ARMURE,
}) as unknown as Combatant);

function poserLaBataille(cs: Combatant[]): void {
  const battle = {
    combatants: cs, order: cs.map((c) => c.id), baseOrder: cs.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: { ...emptyScene('scene-test'), metresPerTile: 1 }, gameTime: 12 * 60, pendingCascade: null, pendingFateSave: null });
}

const bataille = () => banc.getState().battle!;
const acteurs = () => [bataille().combatants[0], bataille().combatants[1]] as const;

/** Le dé de durée de la zone, posé à la porte comme le geste « Dés fixés » d'un joueur (#1508). */
const DUREE_POSEE = 4;
/** Les porteurs des dés de durée posés. */
let porteursDuDe: (string | undefined)[] = [];
const poseLaDuree: PoseDe = (etape) => {
  if (etape.kind !== 'operationsDe') return undefined;
  porteursDuDe.push(etape.actorId);
  return DUREE_POSEE;
};

/** Lance `w` sur la cible : touche par le Test de Projectiles résolu (`resolveRanged`, dé à 01), ou raté ; la séquence
 *  ouverte (dé de durée) se joue jusqu'au bout. */
function lancer(w: Weapon, touche: boolean): { zones: ChargeDeZone[]; avant: number } {
  poserLaBataille([lanceur(w), cible()]);
  const [h, e] = acteurs();
  const avant = e.wounds.current;
  const res: AttackResult = touche
    ? resolveRanged(
      (id) => entreeDe('trappings', id, cat()), h, e, w, desDe(deMin), 6, undefined, [], undefined, 1, false, undefined, { deFace: false }, cat(),
    )
    : { hit: false, attackerRoll: 88, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST };
  if (touche) expect(res.hit).toBe(true);
  const zones: ChargeDeZone[] = [];
  const off = bus.on(EVT.ANIM_AOE, (d) => { zones.push(d); });
  try {
    applyAttackResult(banc.getState, banc.setState, h, e, w, res, { suite: { passe: PASSE } });
    draineCascade(banc.getState, 20, poseLaDuree);
  } finally { off(); }
  return { zones, avant };
}

describe('Fumigène — le nuage naît du jet (#4202)', () => {
  it('touche : nuage de 2 m centré sur la victime, masquant, 1d10 Rounds tirés à la porte, rendu recopié et émis ; aucun PB perdu', () => {
    const w = arme(FUMEE);
    expect(damageString(w.damage)).toBe('–');
    const { zones, avant } = lancer(w, true);
    const [, e] = acteurs();
    expect(e.wounds.current).toBe(avant);
    const zs = bataille().zones ?? [];
    expect(zs).toHaveLength(1);
    const z = zs[0];
    expect(z.blocksLoS).toBe(true);
    expect(z.rendu).toEqual({ id: 'souffle-de-fumee' });
    expect(z.duration).toEqual({ scale: 'rounds', left: DUREE_POSEE });
    expect(z.tiles).toContainEqual({ x: 8, y: 7 });
    expect(z.tiles).toContainEqual({ x: 6, y: 7 });
    expect(z.tiles).not.toContainEqual({ x: 5, y: 7 });
    expect(zones).toEqual([expect.objectContaining({ de: 'h1', centre: { x: 8, y: 7 }, rendu: 'souffle-de-fumee' })]);
    // Un tir qui traverse le nuage n'a plus de Ligne de Vue.
    expect(losClear(banc.getState().scene!, { x: 2, y: 7 }, { x: 12, y: 7 }, voileDuLieu(banc.getState(), null))).toBe(false);
  });

  it('le dé de durée du nuage est présenté au lanceur, qui le pose (#1508)', () => {
    lancer(arme(FUMEE), true);
    expect([porteursDuDe, bataille().zones?.[0]?.duration]).toEqual([['h1'], { scale: 'rounds', left: DUREE_POSEE }]);
  });

  it('raté : le nuage se pose au point d’arrivée de la Dispersion', () => {
    const { zones } = lancer(arme(FUMEE), false);
    const zs = bataille().zones ?? [];
    expect(zs).toHaveLength(1);
    expect(zones).toHaveLength(1);
    const centre = zones[0].centre;
    expect(centre).not.toEqual({ x: 8, y: 7 });
    expect(zs[0].tiles).toContainEqual({ x: centre.x, y: centre.y });
    // Le dé de durée s'ouvre à la porte sous la Dispersion, au lanceur.
    const { duration } = zs[0];
    expect(duration.scale === 'rounds' && duration.left >= 1 && duration.left <= 10).toBe(true);
  });
});

describe('Bombe (LDB 62 l.79) — inchangée', () => {
  it('raté : rien ne se pose', () => {
    lancer(arme(EXPLOSIF), false);
    expect(bataille().zones ?? []).toHaveLength(0);
  });

  it('touche : Dégâts +12 et Explosion, la victime perd des PB', () => {
    const w = arme(EXPLOSIF);
    expect(damageString(w.damage)).toBe('+12');
    const { avant } = lancer(w, true);
    expect(acteurs()[1].wounds.current).toBeLessThan(avant);
  });
});

describe('Dégâts « – » (LDB 62 l.76 ; AA 78 l.58) et Boulet (ZI 13 l.47)', () => {
  it('Lasso : touche sans Dégâts, Empêtré posé', () => {
    const w = arme(LIEN);
    expect(damageString(w.damage)).toBe('–');
    const { avant } = lancer(w, true);
    const [, e] = acteurs();
    expect(e.wounds.current).toBe(avant);
    expect(e.conditions.map((c) => c.id)).toContain('empetre');
  });

  it('Mortier + bombe de mortier : la munition seule, +12', () => {
    const tir = weaponWithAmmo({ label: 'Mortier de test', type: 'distance', damage: { aucun: true }, qualities: [] }, instance(MUNITION), cat());
    expect(tir.damage).toEqual({ plusBF: false, flat: 12 });
  });

  it('Boulet : +10', () => {
    expect(arme(BOULET).damage).toEqual({ plusBF: false, flat: 10 });
  });
});

describe('zone posée par un effet « à la mort » (onSlain)', () => {
  it('une seule zone, posée par le walker de combat', () => {
    const trait: NonNullable<LivreDeTest['traits.json']>[number] = {
      id: 'trait-de-test-fumee', type: 'traits', label: 'Fumée à la mort', source: { book: 'livre-de-base', page: 338 },
      effects: [{
        trigger: 'onSlain', on: 'soi',
        flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [
          { op: 'zone', shape: 'disc', radiusM: 2, blocksLoS: true, durationRounds: 3 },
        ] } },
      }],
    };
    const livre = livreDe(cat());
    banc.recomposer(catalogueDeTest({ ...livre, 'traits.json': [...(livre['traits.json'] ?? []), trait] }));
    poserLaBataille([lanceur(arme(LIEN)), { ...cible(), traits: [{ id: trait.id }] }]);
    const [, e] = acteurs();
    poserLesBlessures(e, { ...e.wounds, current: 0 });
    e.dead = true;
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    draineCascade(banc.getState, 20);
    const zs = bataille().zones ?? [];
    expect(zs).toHaveLength(1);
    expect(zs[0]).toMatchObject({ duration: { scale: 'rounds', left: 3 }, blocksLoS: true, casterId: 'e1' });
  });
});
