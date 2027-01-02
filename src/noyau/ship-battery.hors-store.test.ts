import type { Id } from '../data/schemas/grammaire/ref';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { nomDe } from '../engine/nom';
import type { Combatant, ShipPoste } from '../engine/types';
import type { TraitInstance } from '../engine/statEntry';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { rangeBandName, toucheAuJetPose } from '../engine/toucheResolue';
import { jetDePiece } from '../engine/modeDeCombat';
import { sceneMetresPerTile } from '../geometry/grid';
import type { TravelPlan } from './devisDeTrajet';
import { applyShipPostes } from './monde/shipPostes';
import { resolveVolley } from '../engine/volley';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { draineCascade, poseSurDeNonTombe, tomberLesDes } from './cascade.testkit';
import { redigerLEntree } from '../hote/journal';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { vehicleCombatant } from '../engine/vehicle';
import { combattantDeTest, blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { bordeeEnCours, rangeeDe, rangeeDuRole, bordeeDeLIA } from './equipageEnCombat.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';
import { motsDuCombattant } from '../hote/motsDuCombattant';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// ── Flux JOUABLE (noyau) : Test d'équipage MULTI des Artilleurs → volée sur la coque (jumeau de la manœuvre). ──
const gunnerPJ = (): Combatant =>
  combattantDeTest({ id: 'gunner', label: 'Artilleur', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], fortune: 2, resilience: 1,
    skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 } });
const battPoste = (): ShipPoste =>
  ({ side: 'tribord', item: { uid: 'canon', label: 'Canon moyen', kind: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [{ id: 'recharge', value: 6 }] }, crewIds: ['gunner'] }) as unknown as ShipPoste;
const firingShip = (): Combatant =>
  combattantDeTest({ id: 'ship', label: 'Frégate', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['gunner'], postes: [battPoste()], pos: { x: 5, y: 5 }, wounds: blessuresDeBase(60), conditions: [], weapons: [] });
const enemyHull = (pos = { x: 9, y: 5 }): Combatant =>
  combattantDeTest({ id: 'target', label: 'Caraque', camp: 'ennemis', bodyShape: 'vehicule', creatureId: 'knarr', pos,
    characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 40, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
    wounds: blessuresDeBase(90), advantage: elanFixe(0), conditions: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], crewIds: [] });

/**
 * PORTÉE D'UNE BORDÉE — les BANDES du socle (`LDB 62 l.196-204` : Bout portant ÷10, Courte ÷2, Moyenne,
 * Longue ×2, Extrême ×3 ; au-delà = hors de portée). Le clic ne doit refuser QU'au-delà d'Extrême — en
 * deçà le tir part avec le modificateur de sa bande. Échelle par défaut : 2 m/case.
 */
describe('bordée — la portée se juge aux BANDES, jamais à la Portée moyenne (LDB 62 l.196-204)', () => {
  const canon = 75; // Portée moyenne de la pièce du bord (m) → Longue = 150 m, Extrême = 225 m
  const monter = (cible: Combatant) => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [firingShip(), gunnerPJ(), cible], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never, party: [gunnerPJ()], facing: { ship: 'N' }, refus: null, scene: null as never });
  };

  it.each([['nul à bord', [], []], ['l’équipage loin des pièces', ['gunner'], []]])('%s ne sert les pièces du bord : le refus se dit, aucun Test ne s’ouvre (MDG 72 l.34)', (_cas, crewIds, servants) => {
    monter(enemyHull());
    const navire = { ...firingShip(), crewIds, postes: [{ ...battPoste(), crewIds: servants }] };
    const { battle } = banc.getState();
    banc.setState({ battle: { ...battle!, combatants: battle!.combatants.map((c) => (c.id === 'ship' ? navire : c)) } });
    banc.getState().ouvrirLaBordee('ship', 'target');
    expect([bordeeEnCours(banc.getState()), banc.getState().refus?.raison]).toMatchObject([undefined, { motif: 'bordeeSansServant' }]);
  });

  it('120 m (bande LONGUE) : le tir PART — la bande porte son malus, elle ne refuse pas', () => {
    monter(enemyHull({ x: 5 + 60, y: 5 })); // 60 cases × 2 m = 120 m
    expect(rangeBandName(60, canon, sceneMetresPerTile(banc.getState().scene), {}, {}), 'témoin : 120 m avec Portée 75 est bien la bande Longue').toBe('Longue');
    banc.getState().ouvrirLaBordee('ship', 'target');
    expect(bordeeEnCours(banc.getState()), 'un tir à portée Longue doit ouvrir son Test d’équipage').toBeDefined();
    expect(banc.getState().refus).toBeNull();
  });

  it.each([[10, 'Courte portée'], [30, 'Moyenne']] as const)('la cible visée à %i cases dit le bord, la distance et la bande (%s) ; hors d’une bordée, rien', (cases, bande) => {
    monter(enemyHull({ x: 5 + cases, y: 5 }));
    banc.setState({ mode: 'battle', scene: { ...emptyScene('mer', 100, 20), metresPerTile: 2 } });
    const { battle } = banc.getState();
    const dit = (action: 'bordee' | null) => { banc.setState({ battle: { ...battle!, action } }); return motsDuCombattant(banc.getState(), 'target', true); };
    expect(dit('bordee')).toContain(`Bordée tribord : ${cases} cases, ${bande}`);
    expect(dit(null)).not.toContain('Bordée');
  });

  it('230 m (au-delà d’Extrême = 225 m) : refus DIT, aucun Test ouvert', () => {
    monter(enemyHull({ x: 5 + 115, y: 5 })); // 115 cases × 2 m = 230 m
    expect(rangeBandName(115, canon, sceneMetresPerTile(banc.getState().scene), {}, {}), 'témoin : 230 m est hors de toute bande').toBeNull();
    banc.getState().ouvrirLaBordee('ship', 'target');
    expect(bordeeEnCours(banc.getState()), 'aucune volée hors de portée').toBeUndefined();
    expect(banc.getState().refus?.raison, 'et le refus se dit au point du geste').toBeTruthy();
  });
});

describe('flux tirDeBatterie (store) — bordée jouable bout-en-bout (MDG 73 l.73)', () => {
  it('ouvrirLaBordee ouvre le Test des Artilleurs (bord auto) ; roll ; Feu ! → la coque encaisse', () => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [firingShip(), gunnerPJ(), enemyHull()], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never, party: [gunnerPJ()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().ouvrirLaBordee('ship', 'target');
    const p = bordeeEnCours(banc.getState())!;
    expect(p.meta?.tirDeBatterie?.side).toBe('tribord'); // cible plein est, cap N → bordée tribord
    expect(rangeeDe(p, 'gunner').essential).toBe(true); // l'Artilleur est ESSENTIEL (★)
    const before = banc.getState().battle!.combatants.find((c) => c.id === 'target')!.wounds.current;
    banc.getState().jetLancer('cascadeEnBande', 'gunner'); // le PJ Artilleur lance SON jet
    expect(rangeeDe(bordeeEnCours(banc.getState()), 'gunner').result).toBeTruthy();
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    expect(bordeeEnCours(banc.getState())).toBeUndefined();
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'target')!.wounds.current).toBeLessThan(before); // la coque encaisse
    const entrees = banc.getState().battle!.log.map((l) => l.entree);
    expect(entrees.map((e) => e.sorte).slice(0, 2)).toEqual(['testDEquipage', 'geste']);
    expect(entrees[1]).toEqual({ sorte: 'geste', acteur: { id: 'ship', nom: nomDe(firingShip()) }, geste: { verbe: 'lacherLaBordee', bord: 'tribord', cible: { id: 'target', nom: nomDe(enemyHull()) }, pieces: 1, chef: { id: 'gunner', nom: nomDe(gunnerPJ()) } } });
  });

  it('aucune pièce ne porte sur le bord visé (cible en proue, pièces à tribord) → n’ouvre rien', () => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [firingShip(), gunnerPJ(), enemyHull({ x: 5, y: 1 })], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never, party: [gunnerPJ()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().ouvrirLaBordee('ship', 'target');
    expect(bordeeEnCours(banc.getState())).toBeUndefined();
  });

  it('Recharge : une pièce qui a tiré est DÉCHARGÉE (pas de 2e bordée avant rechargement, MDG 54-58 / LDB 62)', () => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [firingShip(), gunnerPJ(), enemyHull()], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never, party: [gunnerPJ()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().ouvrirLaBordee('ship', 'target');
    banc.getState().jetLancer('cascadeEnBande', 'gunner');
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    const poste = banc.getState().battle!.combatants.find((c) => c.id === 'ship')!.postes![0];
    expect(poste.loaded).toBe(false); // a tiré → déchargée, reste muette jusqu'à la fin du Test étendu de recharge
    expect(poste.reloadProgress).toBe(0); // recharge à zéro (RAW : pas d'auto-rechargement passif)
    banc.getState().ouvrirLaBordee('ship', 'target'); // 2e bordée même Round → pièce déchargée → aucune ne porte
    expect(bordeeEnCours(banc.getState())).toBeUndefined();
  });

  it('l’Artilleur prêtre est averti avant de tirer sur un navire neutre, jamais sur l’ennemi (LDB 40 l.31)', () => {
    const artilleur = () => ({ ...gunnerPJ(), talents: [{ talentId: 'beni', spec: 'shallya', times: 1 }] }) as Combatant;
    const face = (cible: Combatant) => {
      const combatants = [firingShip(), artilleur(), cible];
      applyShipPostes(combatants);
      banc.setState({ battle: { combatants, order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never, party: [artilleur()], facing: { ship: 'N' }, pendingCascade: null, scene: null as never });
      banc.getState().ouvrirLaBordee('ship', 'target');
      return banc.getState().pendingCascade?.participants[0].kind;
    };
    expect(face(enemyHull()), 'contre l’ennemi').toBe('tirDeBatterie');
    expect(face({ ...firingShip(), id: 'target', crewIds: [], postes: [], pos: { x: 9, y: 5 } } as Combatant), 'contre un neutre').toBe('infraction');
    banc.getState().jetRegler('cascade', 'choix', 'persister', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    banc.avancer(1);
    expect(bordeeEnCours(banc.getState())).toBeDefined();
  });

  it('équipage-ressource : après une bordée, les contributeurs sont marqués « engagés ce Round » (crewActed)', () => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [firingShip(), gunnerPJ(), enemyHull()], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never, party: [gunnerPJ()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().ouvrirLaBordee('ship', 'target');
    banc.getState().jetLancer('cascadeEnBande', 'gunner');
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    expect(banc.getState().battle!.crewActed?.['ship']).toContain('gunner'); // l'Artilleur a agi ce Round
    // Parallélisme (MDG 72 l.32) : la bordée est une tâche d'équipage, elle NE consomme PAS le tour du navire
    // (≠ `acted`) → manœuvre + bordée(s) + recharge coexistent le même Round, bornées par l'équipage (crewActed).
    expect(banc.getState().battle!.acted).toBe(false);
  });

});

// ── Munitions à AIRE en bordée (Explosion / Tir de zone) + EXTENSIBILITÉ onHit (point 4) ──────────────────
/** Scène minimale valide (LoS de `fireTriggers`). */
const navScene = () =>
  ({ id: 's', name: 's', dimensions: { w: 20, h: 20 }, ambiance: 'jour', metresPerTile: 10,
    layers: [{ z: 0, tiles: new Array(400).fill('eau') }], entities: [], dialogues: [], triggers: [], encounters: [] });
/** Marin exposé de la coque cible (pour être balayé par l'aire). */
const sailor = (id: string): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x: 9, y: 5 }, wounds: blessuresDeBase(6), advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 0, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, conditions: [], traits: [], talents: [], skills: [], weapons: [] });
/** Coque cible AVEC équipage exposé. */
const crewedHull = (crewIds: string[]): Combatant => ({ ...enemyHull(), crewIds } as Combatant);

describe('Visibilité maritime de la bordée jouée (MDG 63 l.74-83 ; MDG 73 l.73)', () => {
  const jouer = (distance: number, visibilite: Id<'visibilite'>, mode: 'joueur' | 'ia') => {
    banc.abandonner();
    seedBattleRng(7);
    const cible = enemyHull({ x: 5 + distance, y: 5 });
    const g = gunnerPJ();
    const scene = {
      ...navScene(), metresPerTile: 1, dimensions: { w: 32, h: 20 },
      layers: [{ z: 0, tiles: new Array(640).fill('eau') }],
    };
    banc.setState({
      ...etatInitialDuJeu(), screen: 'campaign',
      battle: { combatants: [firingShip(), g, cible], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [g], facing: { ship: 'N' }, scene: scene as never,
      travelPlan: { sea: { weather: { precipitations: 'aucune', visibilite } } } as TravelPlan,
    });
    const avant = cible.wounds.current;
    let lignes: [string, number][] = [];
    if (mode === 'joueur') {
      banc.getState().ouvrirLaBordee('ship', 'target');
      expect(bordeeEnCours(banc.getState())).toBeDefined();
      lignes = (bordeeEnCours(banc.getState())!.meta?.aggregateDRMods ?? []).map((m) => [m.label, m.dr]);
      banc.getState().jetLancer('cascadeEnBande', 'gunner');
      banc.getState().jetValider('cascade');
      tomberLesDes(banc.getState);
    } else {
      const [navire] = banc.getState().battle!.combatants;
      expect(bordeeDeLIA(banc, navire, 'target')).toBe(true);
      tomberLesDes(banc.getState);
    }
    const etat = banc.getState().battle!;
    expect(etat.combatants.find((c) => c.id === 'ship')!.postes![0].loaded).toBe(false);
    return { lignes, pertes: avant - etat.combatants.find((c) => c.id === 'target')!.wounds.current };
  };

  describe.each(['joueur', 'ia'] as const)('porte %s', (mode) => {
    it.each([
      ['brume', 'Brume', 20, -1],
      ['brouillard', 'Brouillard', 10, -2],
      ['puree-de-pois', 'Purée de pois', 5, -3],
    ] as const)('%s (%s) : au seuil de %i m et un mètre au-delà', (id, libelle, seuil, malus) => {
      const auSeuil = jouer(seuil, id, mode);
      expect(auSeuil).toEqual(jouer(seuil, 'degage', mode));
      const clair = jouer(seuil + 1, 'degage', mode);
      const distant = jouer(seuil + 1, id, mode);
      expect(clair.pertes, 'le Test en clair a réellement touché').toBeGreaterThan(-malus);
      expect(distant.pertes).toBe(clair.pertes + malus);
      if (mode === 'joueur') expect(distant.lignes).toEqual([[libelle, malus]]);
    });
  });
});

/** Pièce avec qualités/enchant custom (Atout d'aire + effet onHit générique). */
const aireePoste = (qualities: { id: string; value?: number }[], onHit?: unknown): ShipPoste =>
  ({ side: 'tribord', crewIds: ['gunner'], item: { uid: 'canon', label: 'Canon', kind: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75,
    qualities: [{ id: 'recharge', value: 6 }, ...qualities], ...(onHit ? { enchants: [{ onHitEffects: onHit }] } : {}) } } as unknown as ShipPoste);
const shipWith = (poste: ShipPoste): Combatant => (blessuresSurLeProfil({ ...firingShip(), postes: [poste], wounds: blessuresDeBase(60) }) as Combatant);

const setupNaval = (poste: ShipPoste, hull: Combatant, extra: Combatant[] = []) => {
  seedBattleRng(7);
  const ship = shipWith(poste);
  banc.setState({ battle: { combatants: [ship, gunnerPJ(), hull, ...extra], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
    party: [gunnerPJ()], facing: { ship: 'N' }, scene: navScene() as never });
  banc.getState().ouvrirLaBordee('ship', 'target');
  banc.getState().jetLancer('cascadeEnBande', 'gunner');
  banc.getState().jetValider('cascade');
  tomberLesDes(banc.getState);
};

describe('bordée à munition à AIRE — balaie l’équipage exposé du navire cible (MDG 59-70 × ch.12)', () => {
  it('Tir de zone → la coque encaisse ET jusqu’à Indice marins exposés sont touchés', () => {
    const crew = [sailor('m1'), sailor('m2'), sailor('m3')];
    setupNaval(aireePoste([{ id: 'tir-de-zone', value: 2 }]), crewedHull(['m1', 'm2', 'm3']), crew);
    draineCascade(banc.getState);
    const after = banc.getState().battle!.combatants;
    expect(after.find((c) => c.id === 'target')!.wounds.current).toBeLessThan(90); // coque touchée
    const touched = ['m1', 'm2', 'm3'].filter((id) => after.find((c) => c.id === id)!.wounds.current < 6).length;
    expect(touched).toBe(2); // EXACTEMENT Indice (2) marins (≠ rayon métrique, dégénéré à 10 m/case)
  });

  it('Explosion → un marin exposé par point d’Indice est pris dans le souffle, comme les Éclats', () => {
    const crew = [sailor('m1'), sailor('m2'), sailor('m3')];
    setupNaval(aireePoste([{ id: 'a-explosion', value: 2 }]), crewedHull(['m1', 'm2', 'm3']), crew);
    draineCascade(banc.getState);
    const after = banc.getState().battle!.combatants;
    expect(['m1', 'm2', 'm3'].map((id) => after.find((c) => c.id === id)!.wounds.current < 6)).toEqual([true, true, false]);
  });

  it('munition SIMPLE (sans atout d’aire) → SEULE la coque encaisse, l’équipage est épargné (non-régression)', () => {
    const crew = [sailor('m1'), sailor('m2')];
    setupNaval(aireePoste([]), crewedHull(['m1', 'm2']), crew);
    const after = banc.getState().battle!.combatants;
    expect(after.find((c) => c.id === 'target')!.wounds.current).toBeLessThan(90);
    expect(['m1', 'm2'].every((id) => after.find((c) => c.id === id)!.wounds.current === 6)).toBe(true);
  });

  it('EXTENSIBILITÉ : un canon CUSTOM (atout onHit posant un État + Tir de zone) → touche multiple ET applique l’État, SANS code spécifique', () => {
    const crew = [sailor('m1'), sailor('m2')];
    // Atout onHit générique : pose « en-flammes » sur la victime (chemin fireTriggers, pas de pose bespoke).
    const onHit = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes-navire' }, value: 1 }] } } }];
    setupNaval(aireePoste([{ id: 'tir-de-zone', value: 2 }], onHit), crewedHull(['m1', 'm2']), crew);
    draineCascade(banc.getState);
    const after = banc.getState().battle!.combatants;
    const hull = after.find((c) => c.id === 'target')!;
    expect((hull.conditions ?? []).some((c) => c.id === 'en-flammes-navire')).toBe(true); // État appliqué à la coque par l'onHit générique en bordée
    expect(['m1', 'm2'].filter((id) => after.find((c) => c.id === id)!.wounds.current < 6).length).toBe(2); // ET aire : 2 marins
  });
});

describe('Cumul de rôles d’équipage (Manque de bras, MDG 72 l.48)', () => {
  it('cumul → +2 crans de Difficulté : cible PLUS DURE (−20)', () => {
    const cap = combattantDeTest({ id: 'cap', label: 'Cap', camp: 'groupe', skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 30 }] });
    const [normal, cumul] = [false, true].map((engage) => rangeeDuRole(banc.getState, cap, 'capitaine', { cumul: engage }));
    expect(cumul.target).toBe(normal.target! - 20);
  });
});

// ── Chaque coup de bordée par la couture du coup, selon sa CIBLE (MDG 73 l.73 « un ennemi », EDOC 047 l.23) ──
describe('bordée — chaque coup passe par la couture du coup, quelle que soit la cible', () => {
  /** Créature ciblée : corps localisé, PA 2 partout. */
  const pirate = (traits: TraitInstance[] = []): Combatant =>
    combattantDeTest({ ...sailor('target'), label: 'Pirate', wounds: blessuresDeBase(30), armour: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 },
      characteristics: { ...sailor('x').characteristics, endurance: 30 }, traits });
  /** Coque SANS profil naval (EDOC 047 l.23-25). */
  const chariot = (): Combatant => (combattantDeTest({ ...enemyHull(), label: 'Chariot', creatureId: undefined }));
  const deuxPieces = (): ShipPoste[] => [battPoste(), { ...battPoste(), item: { ...battPoste().item, uid: 'canon2' } } as ShipPoste];
  const monter = (cible: Combatant, postes = [battPoste()]) => {
    seedBattleRng(7);
    const ship = { ...firingShip(), postes } as Combatant;
    banc.setState({ battle: { combatants: [ship, gunnerPJ(), cible], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [gunnerPJ()], facing: { ship: 'N' }, pendingCascade: null, suspendedCascades: [], scene: navScene() as never });
    return ship;
  };
  /** Les tirs tels que la bordée les pose (`resolveVolley`), au jet fixé. */
  const tirs = (ship: Combatant, roll: number) =>
    resolveVolley(ship, ship.postes!, 3, true, [gunnerPJ()]).map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, issue: s.issue, de: roll }));
  const critiquesDites = () => banc.getState().battle!.log.filter((l) => l.kind === 'critique').map((l) => redigerLEntree(l.entree));
  const cible = () => banc.getState().battle!.combatants.find((c) => c.id === 'target')!;

  it('annulée à sa fenêtre, la bordée ne coûte rien : la pièce reste chargée, ses servants libres (MDG 72 l.48, MDG 73 l.73)', () => {
    monter(pirate());
    const chargee = () => banc.getState().battle!.combatants.find((c) => c.id === 'ship')!.postes![0].loaded;
    const avant = chargee();
    banc.getState().ouvrirLaBordee('ship', 'target');
    banc.getState().jetAnnuler('cascade');
    const { battle, pendingCascade } = banc.getState();
    expect([pendingCascade, chargee(), battle!.crewActed, battle!.log, cible().wounds.current]).toEqual([null, avant, undefined, [], 30]);
  });

  it('créature : la bordée jouée bout-en-bout la blesse, sans aucun État naval', () => {
    monter(pirate());
    banc.getState().ouvrirLaBordee('ship', 'target');
    banc.getState().jetLancer('cascadeEnBande', 'gunner');
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    expect(cible().wounds.current).toBeLessThan(30);
    expect(cible().conditions.filter((c) => /navire|voie-d-eau/.test(c.id))).toEqual([]);
    expect(banc.getState().battle!.acted, 'la bordée ne consomme pas l’Action du navire (MDG 72 l.32)').toBe(false);
  });

  it('chariot : un double inflige des Blessures, et son Critique se dit sans table', () => {
    const ship = monter(chariot());
    expect(jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'target', actedAvant: false, tirs: tirs(ship, 33) })).toBe(false);
    expect(cible().wounds.current).toBeLessThan(90);
    expect(critiquesDites()).toEqual(['Chariot n’a pas de table de Critiques : il ne subit pas de Blessure critique.']);
  });

  it('dirigeable : chaque pièce porte où son dé inversé tombe, au côté d’où vient la bordée (EER 014 l.49)', () => {
    const ship = monter({ ...vehicleCombatant(entreeDe('vehicles', 'dirigeable-moyen', catalogueDuProcessus())!, 'target')!, camp: 'ennemis', pos: { x: 9, y: 5 } });
    const battle = banc.getState().battle!;
    banc.setState({ battle: { ...battle, combatants: [...battle.combatants, { ...sailor('pilote'), camp: 'ennemis' }] }, facing: { ship: 'N', target: 'O' } });
    jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'target', actedAvant: false, tirs: [...tirs(ship, 12), ...tirs(ship, 17)] });
    draineCascade(banc.getState, 10);
    const portees = banc.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'coup' && 'chiffres' in e ? [e.chiffres.emplacement] : []));
    expect(portees).toEqual([{ id: 'coque' }, { id: 'ballon' }]);
  });

  it('suspension : un coup qui ouvre une sauvegarde suspend, le coup suivant attend sa fermeture', () => {
    const p = pirate([{ id: 'demoniaque', value: 9 }]);
    const ship = monter(p, deuxPieces());
    const coups = tirs(ship, 34);
    expect(coups).toHaveLength(2);
    expect(jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'target', actedAvant: false, tirs: coups })).toBe(true);
    expect(banc.getState().pendingCascade, 'la sauvegarde du 1er coup est ouverte').not.toBeNull();
    expect(cible().wounds.current, 'aucune Blessure avant la sauvegarde').toBe(30);
    const un = toucheAuJetPose(gunnerPJ(), pirate([{ id: 'demoniaque', value: 9 }]), coups[0].weapon, jetDePiece(coups[0].issue, 34), coups[0].issue.sl, { deFace: false }).woundsLost!;
    draineCascade(banc.getState, 4, poseSurDeNonTombe(1)); // la fenêtre se ferme : dé raté (1 < 9) s'il reste à jeter
    expect(cible().wounds.current, 'les DEUX coups appliqués, le 2e après la reprise').toBe(30 - 2 * un);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.acted, 'l’Action du navire rendue après la reprise').toBe(false);
  });

  it('aire sur un chariot : le rayon de l’Explosion balaie qui se tient à côté (EDOC 047 l.23)', () => {
    const voisin = { ...sailor('m1'), pos: { x: 9, y: 6 } } as Combatant;
    seedBattleRng(7);
    const ship = { ...firingShip(), postes: [aireePoste([{ id: 'a-explosion', value: 4 }])] } as Combatant;
    banc.setState({ battle: { combatants: [ship, gunnerPJ(), chariot(), voisin], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [gunnerPJ()], facing: { ship: 'N' }, scene: { ...navScene(), metresPerTile: 2 } as never });
    banc.getState().ouvrirLaBordee('ship', 'target');
    banc.getState().jetLancer('cascadeEnBande', 'gunner');
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    expect(cible().wounds.current).toBeLessThan(90);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'm1')!.wounds.current).toBeLessThan(6);
  });
});

// ── Sonde du juge promue (#1906) : un VRAI véhicule routier (`chariot-lourd`, schéma `vehicles`), en cible puis en tireur ──
describe('bordée et véhicule routier réel (chariot-lourd) — EDOC 047 l.23-25, MDG 73 l.73', () => {
  const lourd = (over: Partial<Combatant>): Combatant =>
    ({ ...enemyHull(), creatureId: 'chariot-lourd', label: 'Chariot lourd', ...over } as Combatant);

  it('en CIBLE : la bordée part et se résout sans lever ; aucun État naval sur une coque routière', () => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [firingShip(), gunnerPJ(), lourd({})], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [gunnerPJ()], facing: { ship: 'N' }, pendingCascade: null, refus: null, scene: navScene() as never });
    banc.getState().ouvrirLaBordee('ship', 'target');
    expect(bordeeEnCours(banc.getState()), `refus : ${JSON.stringify(banc.getState().refus?.raison)}`).toBeDefined();
    banc.getState().jetLancer('cascadeEnBande', 'gunner');
    expect(() => { banc.getState().jetValider('cascade'); tomberLesDes(banc.getState); }).not.toThrow();
    const c = banc.getState().battle!.combatants.find((x) => x.id === 'target')!;
    expect(c.wounds.current).toBeLessThan(90);
    expect(c.conditions.filter((x) => /navire|voie-d-eau/.test(x.id))).toEqual([]);
  });

  it('en TIREUR : un chariot ne lâche pas de bordée — refus dit, aucun Test ouvert', () => {
    seedBattleRng(7);
    const tireur = lourd({ id: 'ship', camp: 'neutre', crewIds: ['gunner'], postes: [battPoste()], pos: { x: 5, y: 5 } });
    banc.setState({ battle: { combatants: [tireur, gunnerPJ(), enemyHull()], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [gunnerPJ()], facing: { ship: 'N' }, refus: null, scene: navScene() as never });
    expect(() => banc.getState().ouvrirLaBordee('ship', 'target')).not.toThrow();
    expect(bordeeEnCours(banc.getState())).toBeUndefined();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'bordeeSansNavire', navire: 'Chariot lourd' });
  });
});
