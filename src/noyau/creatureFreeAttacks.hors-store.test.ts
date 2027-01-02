import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { activeCombatant } from './combat/arme';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { resolveRoundBoundary } from './combat/passageDuTour';
import type { Combatant } from '../engine/types';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';

import { areGrappling, empoigner, membreDeLaPrise } from '../engine/grapple';
import { setCadence } from '../engine/cadence';
import { draineCascade, jouerLaFrappe } from './cascade.testkit';
import { jouerPourLIA } from './piloteDeCascade';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { reluDans } from './combatDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { isOutOfAction } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

// Attaques GRATUITES de créature (Taille & traits) : Morsure / Attaque caudale / Piétinement,
// chacune 1 Avantage, OPPOSÉE (cible Surprise ici → résolution instantanée), gratuite (LDB 85).
describe('aiCreatureFreeAttacks — attaques gratuites de créature (RAW)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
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
    H.pos = { x: 10, y: 10 }; H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]); // Surpris → ne se défend pas → résolution instantanée
    E.pos = { x: 11, y: 10 }; E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85; E.characteristics.force = 45;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: false } });
    return { H: reluDans(banc.getState, H), E: reluDans(banc.getState, E) };
  }

  /** L'IA arme l'attaque de trait `attaque` de `E` et clique `H`. */
  const jouerLAttaque = (E: Combatant, attaque: string, H: Combatant) => jouerPourLIA(banc.getState, E.id, (a) => {
    a.armerLAttaque(attaque);
    a.cliquerLaCase({ ...H.pos! }, H.id, { confirm: true });
  });

  it('Morsure : touche, dégâts infligés, Action NON consommée (gratuite)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 1);
    const before = H.wounds.current;
    const suspended = aiCreatureFreeAttacks(banc.getState, E);
    // Cible Surprise : aucune défense ; la Blessure critique d'un porteur tenu ouvre son étape (LDB 63 l.30).
    expect(suspended).toBe(true);
    expect(banc.getState().battle!.acted, 'Action intacte pendant la fenêtre').toBe(false);
    draineCascade(banc.getState);
    const st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
    expect(st.battle!.acted).toBe(false); // attaque GRATUITE : l'Action n'est pas consommée
    // (sur une touche, le coût −1 Avantage est compensé par le +1 du vainqueur du Test opposé — RAW)
  });

  it('coût : une attaque gratuite RATÉE dépense bien 1 Avantage (CC=1 → échec)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 2); E.characteristics['capacite-de-combat'] = 1; // rate → pas de +1 du vainqueur
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.advantage).toBeLessThan(2);
  });

  it('cible Surprise, Morsure RATÉE : raté sans effet, aucun Avantage ne bouge hors du coût et de la Surprise (LDB 16 l.135 ; LDB 14 l.202 ; arbitrage A6 2026-10-13)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'moyenne';
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 3); E.characteristics['capacite-de-combat'] = 1;
    poserLElan(H, 0);
    aiCreatureFreeAttacks(banc.getState, E);
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.advantage, 'la cible ne s’est pas défendue : rien ne lui revient').toBe(0);
    expect(b.combatants.find((c) => c.id === E.id)!.advantage, '3 − 1 (coût) + 1 (Surprise), et rien d’autre').toBe(3);
  });

  it('cible Surprise, Morsure qui retire des Blessures : la cible perd TOUT son Avantage (LDB 14 l.217)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'moyenne';
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 1);
    poserLElan(H, 3);
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.wounds.current).toBeLessThan(before);
    expect(h.advantage).toBe(0);
  });

  it('Attaque caudale : cible de Taille INFÉRIEURE qui perd des PB → À Terre (LDB 85 l.47)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'attaque-caudale', value: 14 }]; poserLElan(E, 1);
    aiCreatureFreeAttacks(banc.getState, E);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.conditions.some((c) => c.id === 'a-terre')).toBe(true);
  });

  it('file priorisée : Morsure (trait) PUIS Piétinement (Taille) résolus, file vidée', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 5);
    H.aiControlled = true; // porteur non tenu : ses Blessures critiques sans étape (LDB 63 l.30 ; #1858)
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(e.pendingFreeAttacks, 'file épuisée pour ce tour').toEqual([]);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before); // ≥ 1 attaque a touché
  });

  it('sans Avantage : aucune attaque gratuite, file vidée', () => {
    const { H, E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 0);
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBe(before);
  });

  it('Cornes : Attaque gratuite gagnée par une Charge qui rapporte l’Avantage, sans coût d’Avantage (LDB 85 l.83)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'cornes', value: 14 }]; poserLElan(E, 0); E.chargedThisTurn = true; E.chargeAvecAvantage = true; // réserve vide : la gratuite ne coûte rien
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
  });

  it('Cornes : sans Charge, aucune Attaque de Cornes (0 Avantage → rien)', () => {
    const { H, E } = setup();
    E.traits = [{ id: 'cornes', value: 14 }]; poserLElan(E, 0); E.chargedThisTurn = false;
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBe(before);
  });

  it('Souffle (Feu) : zone, Test opposé CT/Esquive → dégâts ignorant les PA + En flammes', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 85;
    H.characteristics.agilite = 1; H.skills = H.skills.filter((s) => s.id !== 'esquive');
    H.armour = { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 }; // PA ignorés par le Feu
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    const st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.conditions.some((c) => c.id === 'en-flammes')).toBe(true);
    expect(st.battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(0); // 2 − 2 (le Souffle ne gagne pas d'Avantage)
  });

  it('Vomissement : zone (3 Av), dégâts BE+4 + Sonné + corrosion (cuir porté)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'vomissement', value: 0 }]; poserLElan(E, 3); E.characteristics['capacite-de-tir'] = 85; E.characteristics.endurance = 40; // BE 4 → BE+4 Dégâts
    H.characteristics.agilite = 1; H.skills = H.skills.filter((s) => s.id !== 'esquive');

    poserLInventaire(H, [{ uid: 'jaque', name: 'Jaque de cuir', subType: 'cuir-bouilli', kind: 'armor', equipped: true, locs: ['corps'], pa: 2, enc: 1, qualities: [] } as never]);
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.wounds.current).toBeLessThan(before); // BE+4 Dégâts infligés
    expect(h.conditions.some((c) => c.id === 'sonne')).toBe(true);
    expect(h.items!.find((i) => i.uid === 'jaque')!.usure).toEqual({ corps: 1 }); // corrosion : 1 Dégât au cuir
  });

  it('Souffle (Fumée) : la zone s’enfume — Lignes de vue bloquées pendant BE Rounds (RAW)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'souffle', value: 0, arg: 'fumee' }]; poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 85; E.characteristics.endurance = 40; // BE 4
    aiCreatureFreeAttacks(banc.getState, E);
    const smoke = (banc.getState().battle!.zones ?? []).find((z) => z.blocksLoS)!;
    expect(smoke).toBeTruthy();
    expect(smoke.tiles.length).toBeGreaterThan(0);
    expect(smoke.duration).toEqual({ scale: 'rounds', left: 4 }); // durée = Bonus d'Endurance (40 → 4)
    expect(smoke.tiles.some((s) => s.x === H.pos!.x && s.y === H.pos!.y)).toBe(true); // la cible est dans la fumée
  });

  it('Fumée : −1 Round par frontière de Round, dissipation à 0, dite par la zone', () => {
    setup();
    const b0 = banc.getState().battle!;
    banc.setState({ battle: { ...b0, zones: [{ label: 'Fumée', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 2 }, blocksLoS: true }] } });
    resolveRoundBoundary(banc.getState, banc.setState);
    expect(banc.getState().battle!.zones).toEqual([{ label: 'Fumée', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 1 }, blocksLoS: true }]);
    const l0 = banc.getState().battle!.log.length;
    resolveRoundBoundary(banc.getState, banc.setState);
    expect(banc.getState().battle!.zones ?? []).toEqual([]); // épuisée → dissipée
    expect(banc.getState().battle!.log.slice(l0).filter((e) => e.kind === 'information' && e.entree.sorte === 'zone').map((e) => e.entree))
      .toEqual([{ sorte: 'zone', zone: { libelle: 'Fumée' }, issue: 'dissipee' }]);
  });

  it('C9d : le Souffle de fumée dit la pose de sa zone, nommée par son Type et sourcée à sa manœuvre, BE Rounds, Lignes de vue bloquées (LDB 85 l.329)', () => {
    const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
    const FUMEE = { id: 'fumee-de-la-fixture-6926', type: 'breath-types', label: 'Fumée (fixture)', source: { book: 'livre-de-base', page: 341 }, fumee: true, rendu: { id: idDeFixture('rendu', 'rendu-de-la-fixture-6926') } } satisfies NonNullable<LivreDeTest['breath-types.json']>[number];
    banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livre, 'breath-types.json': [...(livre['breath-types.json'] ?? []), FUMEE] }) });
    banc.getState().ensemencerLeTirage(2);
    const { E } = setup();
    E.traits = [{ id: 'souffle', value: 0, arg: FUMEE.id }]; poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 85; E.characteristics.endurance = 40;
    const l0 = banc.getState().battle!.log.length;
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.zones!.map(({ source, label }) => ({ source, label }))).toEqual([{ source: { kind: 'manoeuvre', id: 'souffle' }, label: FUMEE.label }]);
    expect(banc.getState().battle!.log.slice(l0).map((e) => e.entree).filter((e) => e.sorte === 'zone'))
      .toEqual([{ sorte: 'zone', zone: { entite: { kind: 'manoeuvre', id: 'souffle' }, libelle: FUMEE.label }, issue: 'posee', duree: { rounds: 4 }, bloqueLaVue: true }]);
  });

  it('Regard pétrifiant, joué par l’IA par le geste du joueur : dépense tout l’Avantage, marge ≥ 6 DR → cible Pétrifiée', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'regard-petrifiant' }]; poserLElan(E, 6); E.characteristics['capacite-de-tir'] = 90; // +6 DR d'Avantage + CT élevée
    H.characteristics.initiative = 1; H.skills = H.skills.filter((s) => s.id !== 'initiative');
    jouerLAttaque(E, 'regard-petrifiant', H);
    banc.avancer(4000);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect([h.conditions.some((c) => c.id === 'petrifie'), isOutOfAction(h)]).toEqual([true, true]);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(0); // tout dépensé
  });

  it('Étreinte glaciale, jouée par l’IA par le geste du joueur : 2 Avantages, succès → 1d10+DR Blessures ignorant BE et PA', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'etreinte-glaciale' }]; poserLElan(E, 2); E.characteristics['capacite-de-combat'] = 90;
    H.armour = { tete: 6, brasG: 6, brasD: 6, corps: 6, jambeG: 6, jambeD: 6 }; // PA ignorés
    const before = H.wounds.current;
    jouerLAttaque(E, 'etreinte-glaciale', H);
    banc.avancer(4000);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(0); // 2 − 2
  });

  it('« 8 Tentacules +9 » : 8 Attaques gratuites à coût 0, Empêtré sur Dégâts, Avantage non consommé (LDB 85 l.405)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'tentacules', count: 8, value: 9 }]; poserLElan(E, 0); E.characteristics['capacite-de-combat'] = 95; // coût 0 : pas besoin d'Avantage
    H.aiControlled = true; // porteur non tenu : ses Blessures critiques sans étape (LDB 63 l.30 ; #1858)
    const before = H.wounds.current;
    const suspended = aiCreatureFreeAttacks(banc.getState, E);
    expect(suspended).toBe(false); // cible Surprise → résolution instantanée
    const st = banc.getState();
    const h = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(before - h.wounds.current).toBeGreaterThan(20); // ≥ plusieurs touches à +9 : bien 8 attaques, pas 1
    expect(h.conditions.some((c) => c.id === 'empetre')).toBe(true); // « Si elle cause des Dégâts … Empêtré »
    expect(st.battle!.acted).toBe(false); // gratuites : l'Action n'est pas consommée
  });

  // LDB 85 l.405 ; CRB 115 l.316
  it.each([['oui', true], ['non', false]] as const)('Tentacules : le joueur qui blesse entame ou non l’Empoignade, %s', (cle, prise) => {
    const { H, E } = setup();
    H.traits = [{ id: 'tentacules', count: 2, value: 9 }]; H.characteristics['capacite-de-combat'] = 95;
    projeterLesEtats(H, []);
    E.traits = []; E.size = 'moyenne'; poserLesBlessures(E, blessuresDeBase(200, 200, E)); projeterLesEtats(E, [{ id: 'surpris', value: 1 }]);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id) } });
    const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
    banc.getState().armerLAttaque('tentacules');
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    jouerLaFrappe(banc.getState, 12);
    const jouees = draineCascade(banc.getState, 50, undefined, (e) => (e.kind === 'choixDeclenche' ? cle : undefined));
    expect(jouees.filter((k) => k === 'choixDeclenche')).toHaveLength(1);
    expect(vif(E.id).wounds.current).toBeLessThan(200);
    expect([areGrappling(vif(H.id), vif(E.id)), stacks(vif(E.id), 'empetre')]).toEqual([prise, prise ? 1 : 0]);
  });

  it('Constricteur : toute touche → Empêtré + PRISE d’Empoignade établie ; Vampirique : la Morsure soigne', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }, { id: 'constricteur' }, { id: 'vampirique' }]; poserLElan(E, 1);
    poserLesBlessures(E, blessuresDeBase(40, 10, E)); // blessé → peut se soigner
    aiCreatureFreeAttacks(banc.getState, E);
    const st = banc.getState();
    const hLive = st.battle!.combatants.find((c) => c.id === H.id)!;
    const eLive = st.battle!.combatants.find((c) => c.id === E.id)!;
    expect(hLive.conditions.some((c) => c.id === 'empetre')).toBe(true);
    expect(areGrappling(eLive, hLive)).toBe(true); // `grapple:true` : la touche établit la PRISE (LDB 14 l.157 — l'IA la travaille ensuite, LOT B)
    expect(eLive.wounds.current).toBeGreaterThan(10); // drainé (Vampirique)
  });

  it('Hurlement fantomatique, joué par la file des gratuites au geste du joueur (`lancerLAttaqueDeZone`) : zone vivante, 1d10 ignore BE+PA + 3 Assourdi, dépense tous les Av', () => {
    setCadence('auto'); // le Test de Résistance enfoui du héros passif se résout INLINE comme un monstre (pas de cascade joueur)
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'hurlement-fantomatique' }]; poserLElan(E, 4); E.characteristics.initiative = 40;
    H.armour = { tete: 6, brasG: 6, brasD: 6, corps: 6, jambeG: 6, jambeD: 6 }; // PA ignorés
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    draineCascade(banc.getState);
    const st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.conditions.filter((c) => c.id === 'assourdi').length >= 1).toBe(true);
    expect(st.battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(0); // tous les Avantages dépensés
  });

  it('Hurlement de la Bête indomptable : aucune défense, chaque cible gagne 3 Assourdi (MCLB 38 l.22)', () => {
    setCadence('auto');
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'hurlement-de-la-bete-indomptable' }]; poserLElan(E, 1); E.characteristics.initiative = 45;
    aiCreatureFreeAttacks(banc.getState, E);
    draineCascade(banc.getState);
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, 'assourdi')).toBe(3);
  });

  it('Venin : Morsure venimeuse sur PB → Test de Résistance raté → Empoisonné (LDB 85 l.326)', () => {
    setCadence('auto'); // le Test de Résistance enfoui du héros passif se résout INLINE comme un monstre (pas de cascade joueur)
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }, { id: 'venin', arg: 'intermediaire' }]; poserLElan(E, 1);
    H.characteristics.endurance = 1; // Endurance minime → Résistance ratée quasi à coup sûr
    H.skills = H.skills.filter((s) => s.id !== 'resistance');
    aiCreatureFreeAttacks(banc.getState, E);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.conditions.some((c) => c.id === 'empoisonne')).toBe(true);
  });

  // ── Tentacules / Langue préhensile : entame & résolution d'Empoignade (LDB 85 l.405/213) ──
  it('Tentacules : une touche établit la PRISE d’Empoignade (grapple:true, « entame une Empoignade avec ce tentacule »)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'tentacules', count: 1, value: 9 }]; poserLElan(E, 0); E.characteristics['capacite-de-combat'] = 95; // coût 0
    aiCreatureFreeAttacks(banc.getState, E);
    const st = banc.getState();
    const hLive = st.battle!.combatants.find((c) => c.id === H.id)!;
    const eLive = st.battle!.combatants.find((c) => c.id === E.id)!;
    expect(hLive.conditions.some((c) => c.id === 'empetre')).toBe(true);
    expect(areGrappling(eLive, hLive)).toBe(true); // la touche entame l'Empoignade
    expect(membreDeLaPrise(eLive, hLive), 'la prise est celle du Tentacule').toBe('tentacules');
  });

  it('Langue préhensile : touche une proie plus PETITE → Empêtré, PRISE établie, proie ENTRAÎNÉE vers la créature', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'langue-prehensile', value: 9, range: 12 }]; poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 95; // 1 Av, touche
    E.pos = { x: 10, y: 10 }; E.size = 'grande';
    H.pos = { x: 14, y: 10 }; H.size = 'moyenne';
    H.characteristics.agilite = 1; H.skills = H.skills.filter((s) => s.id !== 'esquive'); // ne peut esquiver
    aiCreatureFreeAttacks(banc.getState, E);
    const st = banc.getState();
    const hLive = st.battle!.combatants.find((c) => c.id === H.id)!;
    const eLive = st.battle!.combatants.find((c) => c.id === E.id)!;
    expect(hLive.conditions.some((c) => c.id === 'empetre')).toBe(true);
    expect(areGrappling(eLive, hLive)).toBe(true); // « conserver la cible enroulée … démarrage d'une Empoignade »
    expect(hLive.pos!.x).toBeLessThan(14); // « il est entraîné vers la créature » (Taille inférieure)
  });

  // LDB 85 l.213
  it('Langue préhensile : touche absorbée (BE + PA ≥ Indice + DR) → la Blessure minimale de la touche, et Empêtré quand même', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    // 1 Av : celui de la Langue, aucun pour un Piétinement (LDB 85 l.387) sur la proie entraînée
    E.traits = [{ id: 'langue-prehensile', value: 1, range: 12 }]; poserLElan(E, 1); E.characteristics['capacite-de-tir'] = 95;
    E.pos = { x: 10, y: 10 }; E.size = 'grande';
    H.pos = { x: 14, y: 10 }; H.size = 'moyenne';
    H.characteristics.agilite = 1; H.skills = H.skills.filter((s) => s.id !== 'esquive');
    H.characteristics.endurance = 99; H.armour = { ...H.armour, corps: 5 }; // BE 9 + PA ≥ Indice 1 + DR de la touche
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    const before = H.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    const hLive = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(before - hLive.wounds.current, 'la Blessure minimale d’une touche réussie (LDB 13 l.159)').toBe(1);
    expect(hLive.conditions.some((c) => c.id === 'empetre')).toBe(true);
  });

  it('Empoignade tenue par un Tentacule : résolue en Attaque GRATUITE (Test opposé de Force), Action NON consommée', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.traits = [{ id: 'tentacules', count: 1, value: 9 }]; poserLElan(E, 0);
    E.characteristics.force = 90; // Force écrasante
    H.characteristics.force = 1; // la proie perd le Test opposé de Force
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    empoigner(E, H, 'tentacules'); // prise de son Tentacule, établie au tour précédent
    const before = H.wounds.current;
    expect(aiCreatureFreeAttacks(banc.getState, E), 'la proie du joueur jette sa part').toBe(true);
    draineCascade(banc.getState);
    const st = banc.getState();
    expect(st.battle!.acted).toBe(false); // résolution GRATUITE : la créature CONSERVE son Action (PAS verrouillée)
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before); // Dégâts d'Empoignade (BF+DR, PA ignorés)
    expect(st.battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'fait' && e.fait.cible === H.id && (e.fait.genre === 'localisation' || e.fait.genre === 'blessures')).map((e) => e.sorte === 'fait' && e.fait.genre), 'le Test opposé GAGNÉ : la Localisation, puis les Blessures')
      .toEqual(['localisation', 'blessures']);
  });

  // LDB 85 l.405 : « Gagnez une Action d'Attaque gratuite par tentacule » ; la résolution en consomme une.
  it('Empoignade par un Tentacule : la résolution consomme LA gratuite du tentacule — pas de 2ᵉ frappe', () => {
    banc.getState().ensemencerLeTirage(4);
    const { H, E } = setup();
    E.traits = [{ id: 'tentacules', count: 1, value: 4 }]; poserLElan(E, 0);
    E.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(300, 300, H));
    projeterLesEtats(H, []); // la proie se défendrait d'une frappe : toute frappe ouvrirait sa défense
    empoigner(E, H, 'tentacules');
    expect(aiCreatureFreeAttacks(banc.getState, E), 'la proie du joueur jette sa part').toBe(true);
    expect(defenseEnCours(banc.getState()) ?? null, 'aucune défense ouverte').toBeNull();
    draineCascade(banc.getState);
    expect(aiCreatureFreeAttacks(banc.getState, activeCombatant(banc.getState().battle!)!), 'la file reprend sans rien ouvrir').toBe(false);
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(e.freeAttacksThisTurn?.tentacules, 'une gratuite par tentacule').toBe(1);
    expect(defenseEnCours(banc.getState()) ?? null, 'aucune frappe de tentacule en plus').toBeNull();
    expect(e.pendingFreeAttacks ?? [], 'la file ne porte plus de tentacule').not.toContain('tentacules');
  });

  // #5992 : la créature mise hors de combat par la Blessure critique défensive de sa gratuite (LDB 13 l.183) voit
  // son tour finir sous la file (`advanceTurn` la lève) ; la file s'arrête, elle ne relit pas la file levée.
  it('gratuite qui met la créature hors de combat par le Critique de la Parade adverse : son tour finit, la file s’arrête', () => {
    const { H, E } = setup();
    E.traits = [{ id: 'morsure', value: 14 }]; poserLElan(E, 5); E.important = true;
    E.characteristics['capacite-de-combat'] = 30; poserLesBlessures(E, blessuresDeBase(40, 40, E));
    projeterLesEtats(H, []); H.aiControlled = true; // l'IA défend le héros, comme en rencontre jouée
    H.characteristics.agilite = 1; H.characteristics['capacite-de-combat'] = 60; // il pare : seule la Parade cause le Critique
    const T = banc.getState().battle!.combatants.find((c) => c.camp === 'ennemis' && c.id !== E.id)!;
    T.dead = false; T.pos = { x: 30, y: 30 }; // un allié debout : la mise hors de combat de E ne clôt pas le combat
    imposerLesD100(95, 11, 54, 95, 99, 99, 99, 99, 99, 99);
    const suspendu = aiCreatureFreeAttacks(banc.getState, E);
    const b = banc.getState().battle!;
    const e = b.combatants.find((c) => c.id === E.id)!;
    expect(isOutOfAction(e), 'la Blessure critique défensive met la créature hors de combat').toBe(true);
    expect(activeCombatant(b)?.id, 'son tour a fini sous sa gratuite').not.toBe(E.id);
    expect(suspendu, 'le tour est passé : l’appelant ne le reprend pas').toBe(true);
    expect(e.pendingFreeAttacks, 'la file levée au passage du tour se repose au prochain tour de la créature').toBeUndefined();
  });
});
