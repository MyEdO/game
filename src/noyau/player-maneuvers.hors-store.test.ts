/**
 * Manœuvres JOUEUR (« Manœuvre ▾ ») — un héros qui possède un trait d'attaque de créature
 * (mutation/polymorphie) peut l'activer. Couvre la SOURCE UNIQUE `availableManeuvers` (énumération
 * dédupliquée : traits abordables/légaux + Piétinement + mutation Tentacule) et le câblage des actions du noyau
 * (manœuvre de ZONE → étape `manoeuvre` ; manœuvre de mêlée CIBLÉE → étape `jetDAttaque` avec freeManeuverId).
 */
import { poserLElan } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { availableAttacks } from './effetsDeManoeuvre';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from '../engine/types';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { BattleState } from './etatDeBataille';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { LIVRE_DU_SOUFFLE, SOUFFLE_DE_FIXTURE, TRAIT_DU_SOUFFLE, TYPES_DE_SOUFFLE } from './betesDeFixture.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'traits.json': [...(LIVRE['traits.json'] ?? []), ...LIVRE_DU_SOUFFLE['traits.json']!],
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []), ...LIVRE_DU_SOUFFLE['maneuvers.json']!],
  'breath-types.json': [...(LIVRE['breath-types.json'] ?? []), ...LIVRE_DU_SOUFFLE['breath-types.json']!],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
/** Le Souffle de fixture d'Indice `value`, du Type `type`. */
const souffleDe = (value: number, type: keyof typeof TYPES_DE_SOUFFLE) => ({ id: TRAIT_DU_SOUFFLE, value, arg: TYPES_DE_SOUFFLE[type] });

const at = (camp: 'groupe' | 'ennemis', id: string, x: number, y: number, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, camp,
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], items: [], movement: 4, pos: { x, y }, ...over,
  })) as unknown as Combatant;

const mkBattle = (combatants: Combatant[], over: Partial<BattleState> = {}): BattleState =>
  ({ combatants, acted: false, ...over }) as unknown as BattleState;

const optionsDe = (porteur: Combatant, battle: BattleState) => {
  const { scene, catalogue } = banc.getState();
  return availableAttacks(scene, porteur, battle, catalogue);
};

describe('availableAttacks — énumération (pur)', () => {
  it('Arme d’abord (1ʳᵉ) ; Morsure +10 présente avec Avantage ≥ 1, absente à 0', () => {
    const enemy = at('ennemis', 'E', 5, 6);
    const heroAdv = at('groupe', 'H', 5, 5, { traits: [{ id: 'morsure', value: 10 }], advantage: elanFixe(1)});
    const m = optionsDe(heroAdv, mkBattle([heroAdv, enemy]));
    expect(m[0]?.id).toBe('arme'); // Arme d'abord
    const morsure = m.find((x) => x.id === 'morsure');
    expect(morsure).toBeTruthy();
    expect(morsure!.targeting).toBe('melee'); // mêlée → approche-puis-frappe
    expect(morsure!.cost.advantage).toBe(1);

    const heroNoAdv = at('groupe', 'H', 5, 5, { traits: [{ id: 'morsure', value: 10 }], advantage: elanFixe(0)});
    expect(optionsDe(heroNoAdv, mkBattle([heroNoAdv, enemy])).some((x) => x.id === 'morsure')).toBe(false);
  });

  it('Souffle +15 (Feu) : attaque de ZONE présente avec Avantage ≥ 2 (LDB 85 l.318)', () => {
    const enemy = at('ennemis', 'E', 5, 6);
    const hero = at('groupe', 'H', 5, 5, { traits: [souffleDe(15, 'feu')], advantage: elanFixe(2)});
    const souffle = optionsDe(hero, mkBattle([hero, enemy])).find((x) => x.id === SOUFFLE_DE_FIXTURE);
    expect(souffle).toBeTruthy();
    expect(souffle!.targeting).toBe('zone'); // étape `manoeuvre` (clic = point d’impact) ; LDB 85 l.318
    expect(souffle!.cost.advantage).toBe(2);

    const heroLow = at('groupe', 'H', 5, 5, { traits: [souffleDe(15, 'feu')], advantage: elanFixe(1)});
    expect(optionsDe(heroLow, mkBattle([heroLow, enemy])).some((x) => x.id === SOUFFLE_DE_FIXTURE)).toBe(false);
  });

  it('Piétinement : présent si un adversaire adjacent PLUS PETIT existe et Avantage ≥ 1', () => {
    const small = at('ennemis', 'E', 5, 6, { size: 'petite' });
    const hero = at('groupe', 'H', 5, 5, { size: 'grande', advantage: elanFixe(1)});
    const piet = optionsDe(hero, mkBattle([hero, small])).find((x) => x.id === 'pietinement');
    expect(piet).toBeTruthy();
    expect(piet, 'attaque gratuite de mêlée CANONIQUE (LDB 85 l.387)').toMatchObject({ targeting: 'melee', reach: 1, forceMelee: true, freeManeuverId: 'pietinement', cost: { action: false, advantage: entreeDe('maneuvers', 'pietinement', banc.getState().catalogue)!.coutEnAvantage } });
    expect(piet!.cost.movement, 'aucun Mouvement sans Se cabrer').toBeUndefined();

    const heroNoAdv = at('groupe', 'H', 5, 5, { size: 'grande', advantage: elanFixe(0)});
    expect(optionsDe(heroNoAdv, mkBattle([heroNoAdv, small])).some((x) => x.id === 'pietinement')).toBe(false);
  });

  it('trait Tentacules : présente avec l’arme que le trait accorde + un ennemi + pas encore utilisée', () => {
    const enemy = at('ennemis', 'E', 5, 6);
    const hero = at('groupe', 'H', 5, 5, { traits: [{ id: 'tentacules' }] });
    recomputeLoadout(hero, banc.getState().catalogue);
    const t = optionsDe(hero, mkBattle([hero, enemy])).find((x) => x.id === 'tentacule');
    expect(t).toBeTruthy();
    expect(t!.targeting).toBe('melee');
    expect(t!.cost.advantage).toBe(0);

    const used = at('groupe', 'H', 5, 5, { traits: [{ id: 'tentacules' }], freeAttacksThisTurn: { tentacules: 1 } }); // déjà jouée ce tour → plafond 1/tour atteint
    recomputeLoadout(used, banc.getState().catalogue);
    expect(optionsDe(used, mkBattle([used, enemy])).some((x) => x.id === 'tentacule')).toBe(false);
  });

  it('deux sources de Tentacules : deux uids d’arme distincts, la manœuvre épingle l’une d’elles (#2907)', () => {
    const enemy = at('ennemis', 'E', 5, 6);
    const hero = at('groupe', 'H', 5, 5, { traits: [{ id: 'tentacules' }, { id: 'tentacules', src: { kind: 'mutation', id: 'tentacule-epais' } }] });
    recomputeLoadout(hero, banc.getState().catalogue);
    const uids = hero.weapons.filter((w) => w.attackKind === 'tentacules').map((w) => w.uid);
    expect(uids).toHaveLength(2);
    expect(new Set(uids).size).toBe(2);
    const t = optionsDe(hero, mkBattle([hero, enemy])).find((x) => x.id === 'tentacule');
    expect(uids).toContain(t?.weaponUid);
  });

  it('inclut l’Arme (1ʳᵉ attaque) mais exclut les manœuvres de Charge (Cornes)', () => {
    const enemy = at('ennemis', 'E', 5, 6);
    const hero = at('groupe', 'H', 5, 5, { traits: [{ id: 'cornes', value: 8 }], advantage: elanFixe(5)});
    const m = optionsDe(hero, mkBattle([hero, enemy]));
    expect(m.some((x) => x.id === 'cornes')).toBe(false); // déclenchement charge (auto) → exclu de la liste
    expect(m.some((x) => x.id === 'arme')).toBe(true); // l'Arme EST une attaque de la liste
  });

  it('Métamorphose (Enfant d’Ulric) : la manœuvre SUR SOI (targeting self) n’apparaît PAS dans les attaques', () => {
    const enemy = at('ennemis', 'E', 5, 6);
    const hero = at('groupe', 'H', 5, 5, { traits: [{ id: 'metamorphose' }], advantage: elanFixe(5)});
    const m = optionsDe(hero, mkBattle([hero, enemy]));
    expect(m.some((x) => x.id === 'forme-hybride-ulric' || x.id === 'forme-humaine-ulric' || x.kind === 'hurlement')).toBe(false);
  });
});

describe('manœuvres en combat (store)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }, banc.getState().catalogue);
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    enemies.slice(1).forEach((e) => (e.dead = true));
    const E = enemies[0];
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 };
    poserLesBlessures(E, blessuresDeBase(30, 30, E));
    E.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, movementUsed: 0, acted: false } });
    return { H, E };
  }

  it('Souffle CIBLÉ : l’attaque armée puis le clic-entité (point d’impact) ouvrent l’étape `manoeuvre`, jet différé', () => {
    const { H, E } = setup();
    H.traits = [souffleDe(15, 'feu')];
    poserLElan(H, 3);
    banc.getState().armerLAttaque(SOUFFLE_DE_FIXTURE);
    cliquerSurLeCombattant(banc.getState, E.id);
    const etape = banc.getState().pendingCascade?.participants.find((p) => p.kind === 'manoeuvre');
    expect(etape).toMatchObject({ actorId: H.id, result: null, meta: { attaque: SOUFFLE_DE_FIXTURE, cible: E.id, avantage: 2 } });
    expect(banc.getState().battle!.acted).toBe(false);
  });

  it('deux Souffles de Types différents : chacun a sa clé, et l’attaque en attente résout le Souffle choisi (LDB 85 l.322)', () => {
    const { H, E } = setup();
    H.traits = [souffleDe(15, 'feu'), souffleDe(12, 'froid')];
    poserLElan(H, 3);
    const options = optionsDe(H, banc.getState().battle!).filter((o) => o.kind === 'souffle');
    expect(options.map((o) => [o.id, o.label])).toEqual([[SOUFFLE_DE_FIXTURE, 'Souffle de fixture (Feu)'], [`${SOUFFLE_DE_FIXTURE}~2`, 'Souffle de fixture (Froid)']]);
    banc.getState().armerLAttaque(`${SOUFFLE_DE_FIXTURE}~2`);
    cliquerSurLeCombattant(banc.getState, E.id);
    const attaque = String(banc.getState().pendingCascade!.participants[0].meta?.attaque);
    expect(attaque).toBe(`${SOUFFLE_DE_FIXTURE}~2`);
    const a = attaqueDeCle(H.traits, attaque, banc.getState().catalogue)!;
    expect([a.def.label, a.indice]).toEqual(['Souffle de fixture (Froid)', 12]);
  });

  it('manœuvre de mêlée ciblée : battle.action=maneuver + clic-cible → attaque freeManeuverId=morsure', () => {
    const { H, E } = setup();
    H.traits = [{ id: 'morsure', value: 10 }];
    poserLElan(H, 2);
    banc.getState().armerLAttaque('morsure');
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true }); // 2e tap (parité attaque de base : 1er = aperçu)
    const pa = attaqueEnCours(banc.getState());
    expect(pa).toBeTruthy();
    expect(pa!.freeManeuverId).toBe('morsure');
    expect(pa!.targetId).toBe(E.id);
    expect(pa!.result).toBeNull(); // rien n’est tiré avant Lancer
    // L’Avantage est dépensé à la FRAPPE (coût RAW 1), après tous les portails — chemin d'attaque unifié.
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.advantage).toBe(1);
  });

  it('mêlée gratuite sur cible DISTANTE : CHARGE puis frappe, même Action dépensée (≠ refus « hors de portée »)', () => {
    const { H, E } = setup();
    H.traits = [{ id: 'morsure', value: 10 }];
    poserLElan(H, 2);
    E.pos = { x: 14, y: 10 }; // hors d'Allonge
    banc.setState({ battle: { ...banc.getState().battle!, acted: true, movementUsed: 0 } }); // Action déjà dépensée
    banc.getState().armerLAttaque('morsure');
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    banc.reprendreLesEnAttente(); // joue le glissé d'approche (charge) → ouvre la frappe
    const pa = attaqueEnCours(banc.getState());
    expect(pa!.freeManeuverId).toBe('morsure');
    expect(pa!.fromCharge).toBe(true); // s'est ruée au contact (gratuite = approche permise même Action dépensée)
    expect(banc.getState().battle!.acted).toBe(true); // la gratuite NE rend PAS l'Action (préservée à la résolution)
  });

  it('Morsure (reach 1, forceMelee) ignore une arme tenue À DISTANCE : approche en mêlée au lieu de tirer', () => {
    const { H, E } = setup();
    H.traits = [{ id: 'morsure', value: 10 }];
    poserLElan(H, 2);
    H.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 0 }, range: 30, qualities: [], uid: 'bow' }] as Combatant['weapons']; // arme tenue = arc
    E.pos = { x: 14, y: 10 };
    banc.getState().armerLAttaque('morsure');
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    banc.reprendreLesEnAttente(); // joue le glissé d'approche (charge) → ouvre la frappe
    const pa = attaqueEnCours(banc.getState());
    expect(pa!.freeManeuverId).toBe('morsure'); // la Morsure reste une attaque de MÊLÉE…
    expect(pa!.fromCharge).toBe(true); // …elle s'approche (charge), elle ne tire pas à distance
  });

  it('manœuvre gratuite = 1/tour (RAW LDB 85 l.237) : Morsure indisponible après une 1ʳᵉ Morsure, même avec de l\'Avantage', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.traits = [{ id: 'morsure', value: 10 }];
    H.characteristics['capacite-de-combat'] = 90;
    poserLElan(H, 3); // assez pour 3 Morsures si elles n'étaient PAS plafonnées
    banc.getState().armerLAttaque('morsure');
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true }); // E adjacent → frappe directe
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    const h2 = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(h2.freeAttacksThisTurn?.morsure).toBe(1); // comptée
    expect(h2.advantage).toBeGreaterThanOrEqual(1); // il RESTE de l'Avantage (coût −1, ±1 selon l'issue de la touche)…
    expect(optionsDe(h2, st.battle!).some((o) => o.id === 'morsure')).toBe(false); // …mais le plafond 1/tour est atteint
  });
});
