/**
 * Registre de modes de ciblage — l'aiguilleur `currentTargetingMode` rend le bon mode selon l'état, et
 * les modes à liste exposent les bonnes `candidates` (soin = alliés soignables ; Surincantation =
 * overcastTargetCandidates ; attaque = ennemis via l'affordance par défaut).
 */
import { etapeDuGenre } from './cargaison.testkit';
import { BLESSURES_DU_BANC } from '../engine/tailles.testkit';
import { poserLElan } from '../engine/elan';
import { CORPS_A_CORPS, ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { currentTargetingMode, TILE_MODES, TARGETING_MODES } from './targetingModes';
import { combatantClickActs, intentionDuClicDeCase, jouerLeClicDeCase, cliquerSurLeCombattant } from './combatOrParty';
import { tilePreviewAt } from './targeting';
import { flyReachable } from './monde/path';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, REGLES_DE_MAGIE, TABLES_DE_SURINCANTATION } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { selectedAttackOption } from './combatManeuvers';
import type { ActiveEffect, Combatant, Weapon } from '../engine/types';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const TAILLES = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 2, monstrueuse: 3 };
const ARME = { type: 'melee', uid: 'arme-des-modes', label: 'Lame des modes', damage: { plusBF: true, flat: 2 },
  qualities: [], reach: 'Moyenne' } satisfies Weapon;

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'lightLevels.json': LIVRE_D_AMBIANCE['lightLevels.json'].filter((niveau) => niveau.id === 'jour'),
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'sizes.json': { id: 'sizes', type: 'sizes', label: 'Tailles de la fixture', value: {},
    provenanceDeLaValeur: { maison: 'Fixture de ciblage.' }, blessures: BLESSURES_DU_BANC, cranCRB: TAILLES, compteAuSurnombre: TAILLES, shipboardEnc: TAILLES, vehicleEnc: TAILLES, footprintSide: TAILLES },
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { id: 'combat-croisee-melee-difficulte', type: 'reglesOptionnelles', label: 'Couvert de test', citation: 'LDB 14 l.86',
      group: 'Combat', kind: 'mode', default: 'tresDifficile', options: ['intermediaire', 'tresDifficile'] },
    { id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation du test', citation: 'VDM 10 l.5-7',
      group: 'Magie', kind: 'flag', default: false },
  ],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'regles.json': [
    ...REGLES_DE_MAGIE,
    { id: 'avantage', type: 'regles', label: 'Avantage de test', desc: '', source: SOURCE,
      rangees: [{ id: 'par-point', label: 'Avantage', value: 10, famille: 'jet' }] },
    ...LIVRE_DES_COMPETENCES['regles.json'],
  ],
  'etats.json': [...ETATS_DU_COMBAT,
    { id: 'hemorragique', type: 'etats', label: 'Hémorragie de test', marqueCouleur: '#885555', source: SOURCE },
    { id: 'munition-logee', type: 'etats', label: 'Munition de test', marqueCouleur: '#885555', source: SOURCE },
  ],
  'skills.json': [
    CORPS_A_CORPS,
    { id: 'guerison', type: 'skills', label: 'Guérison', characteristic: 'intelligence', acces: 'avancee', source: SOURCE },
    { id: 'langue', type: 'skills', label: 'Langue', characteristic: 'intelligence', acces: 'avancee', source: SOURCE,
      specs: [{ id: 'magick', label: 'Magick' }] },
  ],
  'weaponGroups.json': [{ id: 'bagarre', type: 'weaponGroups', label: 'Bagarre', kind: 'weapon', combat: 'melee' }],
  'maneuvers.json': [{ id: 'pietinement', type: 'maneuvers', label: 'Piétinement du témoin', kind: 'pietinement',
    activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee',
    ecartDeTailleMin: 1, subType: { id: 'bagarre' }, damage: { plusBF: true, flat: 0 }, effects: [], source: SOURCE, rendu: null }],
  'spells.json': [{ id: 'projectile-des-modes', type: 'spells', label: 'Projectile des modes', famille: 'arcane',
    ecole: 'Fixture', subType: null, cn: 0, range: { kind: 'distance', value: 10, unite: 'm' },
    target: null, duration: null, desc: '', missile: true, damage: 3, source: SOURCE }],
  'actions.json': [
    { id: 'attaque-trait-du-temoin', type: 'actions', label: 'Choisir une attaque de test', icon: 'action/attaquer',
      surface: 'action', gate: ['hors-verrou-d-etat', 'peut-agir-hors-empoignade'],
      run: 'armerLAttaque', candidates: 'attaques-de-trait', coutAction: 'aucun', rendu: null },
    { id: 'retour-zone', type: 'actions', label: 'Retour du témoin', icon: 'interface/revenir', surface: 'interlude', gate: 'toujours',
      run: 'renoncerALaZone', mode: 'poseDeLaZone', exitSafe: true, role: 'renonce', coutAction: 'aucun', maison: 'Fixture de sortie de zone.', rendu: null },
    { id: 'sur-place', type: 'actions', label: 'Sur place', icon: 'interface/fait', surface: 'interlude', gate: 'toujours',
      run: 'resterSurPlace', mode: 'teleportation', exitSafe: false, role: 'valide', coutAction: 'aucun', maison: 'Fixture de téléportation.', rendu: null },
    { id: 'dissipation', type: 'actions', label: 'Dissiper', icon: 'action/dissiper', surface: 'gestes', gate: 'action-libre-hors-frenesie',
      run: 'armerLeMode', armed: true, mode: 'dissipation', candidates: 'sorts-dissipables', coutAction: 'action', source: SOURCE, rendu: null },
  ],
  'stakes.json': [{ id: 'dissipation-test', type: 'stakes', label: 'Dissipation du témoin', cascade: 'flux',
    template: 'Dissiper le sort en {ni} DR.', form: 'descripteur', source: SOURCE }],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const arena = () => emptyScene('arene-des-modes', 16, 12, CAT);

/** Combat 2 héros + 2 ennemis, héros actif au centre. `over` patche le `battle`. */
function combat(over: Record<string, unknown> = {}) {
  const hero = combattantDeTest({ id: 'h1', camp: 'groupe', pos: { x: 6, y: 6 }, weapons: [ARME], items: [] });
  const ally = combattantDeTest({ id: 'h2', camp: 'groupe', pos: { x: 5, y: 6 } });
  const ennemi = (id: string, x: number) =>
    combattantDeTest({ id, camp: 'ennemis', pos: { x, y: 6 }, size: 'moyenne', porteurDeFiche: FICHE_DE_TEST });
  const e1 = ennemi('e1', 7);
  const e2 = ennemi('e2', 8);
  const battle = {
    combatants: [hero, ally, e1, e2], order: ['h1', 'h2', 'e1', 'e2'], baseOrder: ['h1', 'h2', 'e1', 'e2'],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...over,
  } as never;
  banc.setState({ battle, screen: 'campaign', scene: arena(), gameTime: 12 * 60, lightLevel: 1, party: [hero, ally], pendingCleave: null, pendingDualStrike: null, pendingCascade: null, pendingSiegeAim: null, refus: null });
  return { hero, ally, e1, e2 };
}

/** Le clic d'une SURFACE réelle sur la case de `c` (curseur clavier/manette, clic-sol) : le geste du noyau
 *  (`jouerLeClicDeCase`, la porte `combatantClickActs` comprise), confirmé. */
function cliqueSaCase(c: Combatant) {
  jouerLeClicDeCase(banc.getState, { ...c.pos! }, true);
}

describe('currentTargetingMode — aiguilleur unique', () => {
  beforeEach(() => { banc.setState({ battle: null, party: [], pendingCleave: null, pendingDualStrike: null, pendingCascade: null, pendingSiegeAim: null }); });

  it('mode NEUTRE → attaque', () => {
    combat();
    expect(currentTargetingMode(banc.getState).id).toBe('attaque');
  });
  it('action=cast → mode cast', () => {
    combat({ action: 'incantation', selectedSpellId: 'projectile-des-modes' });
    expect(currentTargetingMode(banc.getState).id).toBe('incantation');
  });
  it('action=heal → mode soin', () => {
    combat({ action: 'soins' });
    expect(currentTargetingMode(banc.getState).id).toBe('soins');
  });
  it('action=dispel → mode DISSIPATION (jamais l’attaque : le clic viserait le porteur pour le frapper)', () => {
    combat({ action: 'dissipation' });
    expect(currentTargetingMode(banc.getState).id).toBe('dissipation');
  });
  it('action=battery → mode bordée', () => {
    combat({ action: 'bordee' });
    expect(currentTargetingMode(banc.getState).id).toBe('bordee');
  });
  it('action=teleport → mode téléportation', () => {
    combat({ action: 'teleportation' });
    expect(currentTargetingMode(banc.getState).id).toBe('teleportation');
  });
  it('pendingCleave → mode Frappe Mortelle (priorité maximale)', () => {
    combat();
    banc.setState({ pendingCleave: { attackerId: 'h1', hitIds: [], count: 0 } as never });
    expect(currentTargetingMode(banc.getState).id).toBe('frappeMortelle');
  });
  it('pendingDualStrike → mode 2ᵉ frappe', () => {
    combat();
    banc.setState({ pendingDualStrike: { attackerId: 'h1', offWeaponUid: 'x', jet: 1 } as never });
    expect(currentTargetingMode(banc.getState).id).toBe('deuxArmes');
  });
  it('incantation, ses cibles se désignent → mode Surincantation', () => {
    combat();
    banc.setState({ ...incantationPosee({ casterId: 'h1', targetId: 'e1', spellId: 'projectile-des-modes', missile: true, pickingTargets: true, result: { cast: true } } as never) });
    expect(currentTargetingMode(banc.getState).id).toBe('surincantation');
  });
  it('pose de zone (pilonnage indirect) → mode placing-zone', () => {
    combat();
    banc.setState({ pendingSiegeAim: { gunnerId: 'h1', weaponUid: 'w', radius: 2, rangeTiles: 10 } as never });
    expect(currentTargetingMode(banc.getState).id).toBe('poseDeLaZone');
  });
});

describe('candidates des modes à liste', () => {
  beforeEach(() => { banc.setState({ battle: null, party: [], pendingCleave: null, pendingDualStrike: null, pendingCascade: null, pendingSiegeAim: null }); });

  it('soin : candidates = alliés que CE soigneur peut soigner (un allié blessé adjacent)', () => {
    const { hero, ally } = combat({ action: 'soins' });
    poserLesBlessures(ally, { ...ally.wounds, current: Math.max(0, ally.wounds.max - 4) }); // soignable
    hero.skills = [...hero.skills.filter((sk) => sk.id !== 'guerison'), { id: 'guerison', advances: 10, characteristic: 'intelligence' } as never];
    banc.setState({ battle: { ...banc.getState().battle! } });
    const mode = currentTargetingMode(banc.getState);
    const ids = mode.candidates!(banc.getState, hero).map((c) => c.id);
    expect(ids).toContain('h2');
    expect(ids).not.toContain('e1'); // jamais un ennemi
  });
  it('soin : un soigneur sans Guérison ni Bandages n’a aucune candidate (LDB 09 ; LDB 74 l.41)', () => {
    const { hero, ally } = combat({ action: 'soins' });
    poserLesBlessures(ally, { ...ally.wounds, current: Math.max(0, ally.wounds.max - 4) });
    hero.skills = hero.skills.filter((sk) => sk.id !== 'guerison');
    poserLInventaire(hero, hero.items!.filter((it) => it.trappingId !== 'bandages'));
    banc.setState({ battle: { ...banc.getState().battle! } });
    expect(currentTargetingMode(banc.getState).candidates!(banc.getState, hero)).toEqual([]);
  });

  it('surincantation : candidates = overcastTargetCandidates (autres ennemis en portée, hors la cible)', () => {
    const { hero } = combat();
    banc.setState({ ...incantationPosee({ casterId: 'h1', targetId: 'e1', spellId: 'projectile-des-modes', missile: true, pickingTargets: true, result: { cast: true } } as never) });
    const mode = currentTargetingMode(banc.getState);
    const ids = mode.candidates!(banc.getState, hero).map((c) => c.id);
    expect(ids).toContain('e2'); // l'autre ennemi en portée
    expect(ids).not.toContain('e1'); // la cible principale est exclue
    expect(ids).not.toContain('h1'); // ni le lanceur
  });

  it('attaque : l’affordance vise les ENNEMIS (réticule sur l’ennemi, none sur l’allié)', () => {
    const { hero, ally, e1 } = combat();
    const mode = currentTargetingMode(banc.getState);
    expect(mode.affordance!(banc.getState, hero, e1).kind).toBe('ok'); // ennemi adjacent → frappe
    expect(mode.affordance!(banc.getState, hero, ally).kind).toBe('none'); // allié → pas une cible d'attaque
  });

  it('le réticule expose la frappe gratuite d’une psychologie privée après consommation de l’Action', () => {
    const { hero, e1 } = combat({ acted: true });
    const etat = banc.getState();
    const repli = CAT;
    const id = 'fougue-privee-de-ciblage';
    const psychologie = {
      id, type: 'psychology', label: 'Fougue de ciblage', marqueCouleur: '#c0301e', desc: 'Psychologie de test.', source: { book: 'livre-de-test', page: 1 }, rendu: null,
    } as const;
    const sansFougue = catalogueDeTest({ ...livreDe(CAT), 'psychology.json': [psychologie] });
    const avecFougue = catalogueDeTest({
      ...livreDe(CAT), 'psychology.json': [{ ...psychologie, passive: [{ op: 'grantFreeAttack', weapon: 'held', when: 'available' }] }],
    });
    hero.psychState = [{ type: id }];
    expect(entreeDe('psychologies', id, repli)).toBeUndefined();

    const avant = catalogueBranche();
    brancherLeCatalogue(() => repli);
    try {
      const resultats = [avecFougue, sansFougue, avecFougue].map((catalogue) => {
        const lire = () => ({ ...etat, catalogue });
        const option = selectedAttackOption(etat.scene, hero, etat.battle!, catalogue);
        const reticule = currentTargetingMode(lire).affordance!(lire, hero, e1);
        return [option?.cost.action, reticule.kind];
      });
      expect(resultats).toEqual([[false, 'ok'], [undefined, 'none'], [false, 'ok']]);
      expect(catalogueBranche()).toBe(repli);
    } finally {
      brancherLeCatalogue(avant ? () => avant : null);
    }
  });

  it('Frappe Mortelle : le libellé du réticule SUIT attackTestLabel (arme à Résolution alternative), jamais codé en dur (#203)', () => {
    const { hero, e1 } = combat();
    hero.weapons[0] = { ...hero.weapons[0], resolveChar: 'force' };
    banc.setState({ pendingCleave: { attackerId: 'h1', hitIds: [], count: 0 } as never, battle: { ...banc.getState().battle! } });
    const mode = currentTargetingMode(banc.getState);
    const r = mode.affordance!(banc.getState, hero, e1);
    expect(r.kind).toBe('ok');
    expect((r as { skill: string }).skill).toBe('Force');
  });

  it('2ᵉ frappe (deux armes) : le libellé du réticule SUIT attackTestLabel de l’arme SECONDAIRE, jamais codé en dur (#203)', () => {
    const { hero, e1 } = combat();
    const off = { ...hero.weapons[0], uid: 'off1', resolveChar: 'force' as const };
    hero.weapons = [...hero.weapons, off];
    banc.setState({ pendingDualStrike: { attackerId: 'h1', offWeaponUid: 'off1', jet: 1 } as never, battle: { ...banc.getState().battle! } });
    const mode = currentTargetingMode(banc.getState);
    const r = mode.affordance!(banc.getState, hero, e1);
    expect(r.kind).toBe('ok');
    expect((r as { skill: string }).skill).toBe('Force');
  });
});

// LDB 85 l.387 ; LDB 14 l.153.
describe('réticule du Piétinement', () => {
  it('le réticule nomme Corps à corps (Bagarre), la Spé que le jet tire', () => {
    const { hero, e1 } = combat();
    hero.size = 'grande';
    e1.pos = { x: 6, y: 5 };
    poserLElan(hero, 2);
    banc.setState({ battle: { ...banc.getState().battle! } });
    banc.getState().armerLAttaque('pietinement');
    const etat = banc.getState();
    expect(selectedAttackOption(etat.scene, hero, etat.battle!, CAT)?.id).toBe('pietinement');
    const r = currentTargetingMode(banc.getState).affordance!(banc.getState, hero, e1);
    expect(r.kind).toBe('ok');
    expect((r as { skill: string }).skill).toBe('Corps à corps (Bagarre)');
  });
});

describe('TILE_MODES — garde structurelle : aperçu non-vide sur une tuile valide (#198)', () => {
  beforeEach(() => { banc.setState({ battle: null, party: [], pendingCleave: null, pendingDualStrike: null, pendingCascade: null, pendingSiegeAim: null }); });

  it('catalogue = teleport + push + placing-zone, chacun avec tileValidAt/commitTile/tilePreview', () => {
    expect(TILE_MODES.map((m) => m.id).sort()).toEqual(['poseDeLaZone', 'poussee', 'teleportation']);
    for (const m of TILE_MODES) {
      expect(typeof m.tileValidAt).toBe('function');
      expect(typeof m.commitTile).toBe('function');
      expect(typeof m.tilePreview).toBe('function');
    }
  });

  it('teleport : tilePreview non-vide (target + chemin depuis le téléporté) sur une tuile de battle.reachable', () => {
    const { hero } = combat({ action: 'teleportation', teleportes: [{ id: 'h1', cases: 0, op: { op: 'teleport', metres: 2 }, label: 'Téléportation' }], reachable: new Map([['9,6', 0]]) });
    const mode = TILE_MODES.find((m) => m.id === 'teleportation')!;
    const pt = { x: 9, y: 6 };
    expect(mode.tileValidAt(banc.getState, hero, pt)).toBe(true);
    const pv = mode.tilePreview(banc.getState, hero, pt);
    expect(pv).not.toBeNull();
    expect(pv!.target).toEqual(pt);
    expect(pv!.path).toEqual([hero.pos, pt]);
  });

  it('push : tilePreview non-vide et porte le COÛT de battle.reachable', () => {
    const { hero } = combat({ action: 'poussee', reachable: new Map([['8,6', 2]]) });
    const mode = TILE_MODES.find((m) => m.id === 'poussee')!;
    const pt = { x: 8, y: 6 };
    expect(mode.tileValidAt(banc.getState, hero, pt)).toBe(true);
    const pv = mode.tilePreview(banc.getState, hero, pt);
    expect(pv).not.toBeNull();
    expect(pv!.cost).toBe(2);
  });

  it('placing-zone : tilePreview non-vide (au moins un libellé de badge)', () => {
    const { hero } = combat();
    const mode = TILE_MODES.find((m) => m.id === 'poseDeLaZone')!;
    const pv = mode.tilePreview(banc.getState, hero, { x: 6, y: 7 });
    expect(pv).not.toBeNull();
    expect(pv!.label).toBeTruthy();
  });

  it('tilePreviewAt (sélecteur au survol, #198) : non-vide en mode PUSH sur une case atteignable, null en mode neutre (ATTACK n’a pas de tileValidAt)', () => {
    combat({ action: 'poussee', reachable: new Map([['8,6', 1]]) });
    expect(tilePreviewAt(banc.getState, { x: 8, y: 6 })).not.toBeNull();
    combat({ action: null }); // mode neutre → attaque implicite, pas un mode-case
    expect(tilePreviewAt(banc.getState, { x: 7, y: 6 })).toBeNull();
  });
});

/**
 * SORTIE de l'interlude `poseDeLaZone` (#1411 P0-B) — UN mode, DEUX sources (sort de ZdE après jet,
 * pilonnage indirect de siège) : l'entrée du registre `retour-zone` doit MORDRE pour les deux,
 * routée par `placingZoneOf` comme le commit l'est déjà (`commitPlacedZone`).
 */
describe('interlude `poseDeLaZone` — la sortie du registre MORD, par source', () => {
  beforeEach(() => { banc.setState({ battle: null, party: [], pendingCleave: null, pendingDualStrike: null, pendingCascade: null, pendingSiegeAim: null }); });

  it('PILONNAGE : la sortie referme le placeur — le pending tombe et le mode avec lui', () => {
    combat({ selectedAttack: 'servir-mortier' });
    banc.setState({ pendingSiegeAim: { gunnerId: 'h1', weaponUid: 'w', radius: 2, rangeTiles: 10 } as never });
    expect(currentTargetingMode(banc.getState).id).toBe('poseDeLaZone');
    banc.jouerLaCase('retour-zone');
    expect(banc.getState().pendingSiegeAim, 'le placeur de siège doit être refermé').toBeNull();
    expect(banc.getState().battle!.selectedAttack, 'l’option « Servir … » se désarme avec lui').toBeUndefined();
    expect(currentTargetingMode(banc.getState).id).not.toBe('poseDeLaZone');
  });

  it('SORT de zone : la MÊME sortie revient à la modale — le jet posé n’est pas perdu', () => {
    combat();
    banc.setState({ ...incantationPosee({ casterId: 'h1', spellId: 'projectile-des-modes', result: { cast: true }, zone: { placing: true } } as never) });
    expect(currentTargetingMode(banc.getState).id).toBe('poseDeLaZone');
    banc.jouerLaCase('retour-zone');
    expect(incantationEnCours(banc.getState()), 'le sort JETÉ survit : on revient à sa modale').not.toBeNull();
    expect(incantationEnCours(banc.getState())!.zone!.placing).toBe(false);
    expect(currentTargetingMode(banc.getState).id).not.toBe('poseDeLaZone');
  });
});

/**
 * TÉLÉPORTATION À L'ÉTAGE (z > 0) — l'ensemble `battle.reachable` est ÉCRIT par `flyReachable`
 * (convention `tileKey` : z=0 sans suffixe, z>0 « x,y,z ») ; le mode et le commit doivent le LIRE
 * avec la même clé, sinon plus aucune case n'est valide à l'étage — pas même celle du lanceur, qui
 * porte la sortie « Rester sur place ». La sonde bâtit l'ensemble avec le VRAI écrivain.
 */
describe('téléportation — les cases se lisent à la clé de `flyReachable`, étage compris', () => {
  const etage = () => {
    const scene = arena();
    return { ...scene, layers: [...scene.layers, { z: 1, tiles: new Array(16 * 12).fill('herbe') }] };
  };
  /** Combat armé en téléportation, lanceur posé à l'étage `z`, portée réelle depuis `flyReachable`. */
  function armer(z: number) {
    const { hero } = combat();
    hero.pos = { x: 6, y: 6, ...(z ? { z } : {}) };
    const scene = etage();
    const reachable = flyReachable(scene, hero.pos, 3, { blocked: new Set<string>() }, banc.getState().catalogue);
    banc.setState({ scene, battle: { ...banc.getState().battle!, action: 'teleportation', teleportes: [{ id: hero.id, cases: 0, op: { op: 'teleport', metres: 2 }, label: 'Téléportation' }], reachable } as never });
    return { hero, reachable };
  }

  for (const z of [0, 1]) {
    it(`z=${z} : la case du lanceur et une voisine sont VALIDES pour le mode`, () => {
      const { hero, reachable } = armer(z);
      expect(reachable.size, 'sans case atteignable, la sonde ne mesurerait rien').toBeGreaterThan(1);
      const mode = TILE_MODES.find((m) => m.id === 'teleportation')!;
      expect(mode.tileValidAt(banc.getState, hero, { ...hero.pos! }), 'sa propre case porte la sortie « Rester sur place »').toBe(true);
      expect(mode.tileValidAt(banc.getState, hero, { x: 7, y: 6, ...(z ? { z } : {}) })).toBe(true);
    });

    it(`z=${z} : « Rester sur place » SORT du mode, et un clic valide TÉLÉPORTE`, () => {
      const { hero } = armer(z);
      banc.jouerLaCase('sur-place');
      expect(banc.getState().battle!.action, 'la sortie doit désarmer la téléportation').toBeNull();
      const { hero: h2 } = armer(z);
      banc.getState().cliquerLaCase({ x: 6, y: 7, ...(z ? { z } : {}) });
      expect(h2.pos).toEqual({ x: 6, y: 7, ...(z ? { z } : {}) });
      expect(banc.getState().battle!.action).toBeNull();
      expect(hero.id).toBe(h2.id);
    });
  }
});

/**
 * LA PORTE DE CLIC (`combatantClickActs`, partagée carte/curseur/frise) ne filtre que le HORS-SUJET :
 * une cible `invalid` PASSE, pour que le commit prononce son refus. Deux garde-fous structurels.
 */
describe('porte de clic — elle laisse passer l’infaisable pour qu’il soit DIT', () => {
  beforeEach(() => { banc.setState({ battle: null, party: [], refus: null }); });

  it('AUCUN mode à `candidates` ne se passe d’affordance (sinon sa cible invalide ne serait jamais jugée)', () => {
    const sansAffordance = TARGETING_MODES.filter((m) => m.candidates && !m.affordance).map((m) => m.id);
    expect(sansAffordance, 'un mode à candidates SANS affordance fermerait le clic sur ses non-candidats').toEqual([]);
  });

  it('sa PROPRE case ne commet rien (mode neutre) : aucun geste, aucun refus', () => {
    const { hero } = combat();
    expect(intentionDuClicDeCase(banc.getState, { ...hero.pos! }), 'se cliquer soi-même n’est pas un geste').toBeNull();
    expect(banc.getState().refus).toBeNull();
  });
});

/**
 * MODE DISSIPATION (LDB 46 l.161-165) — la cible du clic est le PORTEUR du Sort, jamais un adversaire
 * à frapper (spec HUD §1d). Le SORT reste un paramètre : commit direct quand le porteur n'en porte
 * qu'un, élection du porteur (panneau-paramètre de la console) quand il en porte plusieurs.
 */
describe('DISPEL_MODE — le clic-token élit le PORTEUR, il n’attaque jamais', () => {
  /** Marque un combattant PORTEUR de `n` Sorts permanents distincts (effets `ActiveEffect.spell`).
   *  Forme RÉELLE d'un effet actif (`bonus` et `duration` REQUIS, `engine/types.ts`) : un effet sans
   *  durée n'existe nulle part dans le jeu et fait jeter le peintre de pastilles
   *  (`gameIso/effectIcons.ts` lit `e.duration.scale`). Le type le GARDE ici. */
  function porteur(c: Combatant, n: number) {
    c.activeEffects = Array.from({ length: n }, (_, i): ActiveEffect => ({
      label: `Effet ${i + 1}`,
      bonus: 0,
      duration: { scale: 'permanent' },
      spell: { spellId: `sort-${i + 1}`, casterId: 'e2', label: `Sort ${i + 1}`, ni: 3 + i },
    }));
  }

  beforeEach(() => { banc.setState({ battle: null, party: [], pendingCascade: null, dispelCarrierId: null }); });

  it('deux Sorts sur le porteur → le clic ÉLIT le porteur (aucune attaque, aucun jet ouvert)', () => {
    const { hero, e1 } = combat({ action: 'dissipation' });
    hero.skills.push({ id: 'langue', spec: 'magick', advances: 10 } as never);
    porteur(e1, 2);
    cliquerSurLeCombattant(banc.getState, 'e1');
    expect(banc.getState().dispelCarrierId, 'le porteur est élu — le SORT reste à choisir').toBe('e1');
    expect(attaqueEnCours(banc.getState()), 'cliquer le porteur ne l’attaque JAMAIS en mode Dissiper').toBeNull();
    expect(banc.getState().pendingCascade, 'rien n’est engagé tant que le paramètre n’est pas choisi').toBeNull();
  });

  it('UN seul Sort → commit DIRECT (un panneau à un choix serait du bruit)', () => {
    const { hero, e1 } = combat({ action: 'dissipation' });
    hero.skills.push({ id: 'langue', spec: 'magick', advances: 10 } as never);
    porteur(e1, 1);
    cliquerSurLeCombattant(banc.getState, 'e1');
    expect(banc.getState().dispelCarrierId, 'aucun paramètre à demander').toBeNull();
    expect(etapeDuGenre(banc.getState, 'dissipation')).toMatchObject({ extendedDrTarget: 3, meta: { sort: 'sort-1', lanceurDuSort: 'e2' } });
  });

  it('cible SANS Sort dissipable : rien au survol, et le clic d’une SURFACE dit son refus', () => {
    const { hero, e1, e2 } = combat({ action: 'dissipation' });
    hero.skills.push({ id: 'langue', spec: 'magick', advances: 10 } as never);
    porteur(e1, 2);
    const mode = currentTargetingMode(banc.getState);
    expect(mode.affordance!(banc.getState, hero, e2), 'invalide = le survol n’affiche rien').toMatchObject({ kind: 'invalid', reason: 'sans-sort-dissipable' });
    expect(mode.affordance!(banc.getState, hero, e1)).toMatchObject({ kind: 'ok', title: 'Dissiper' });
    // Le clic passe par la PORTE partagée des 3 surfaces (carte/curseur/frise) : elle doit LAISSER
    // PASSER une cible invalide, sinon le commit ne prononce jamais son refus.
    expect(combatantClickActs(banc.getState, e2), 'la porte de clic ferme la cible : le refus ne se dirait jamais').toBe(true);
    cliqueSaCase(e2);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'sansSortDissipable' });
    expect(banc.getState().dispelCarrierId).toBeNull();
    expect(attaqueEnCours(banc.getState()), 'jamais une attaque en mode Dissiper').toBeNull();
  });

  it('le refus ne CONSOMME rien : ni Action, ni Mouvement, ni Avantage, ni jet ouvert', () => {
    const { hero, e1, e2 } = combat({ action: 'dissipation' });
    hero.skills.push({ id: 'langue', spec: 'magick', advances: 10 } as never);
    porteur(e1, 2);
    const avant = { ...banc.getState().battle! } as unknown as Record<string, unknown>;
    const avAvantage = hero.advantage;
    cliqueSaCase(e2);
    const apres = banc.getState().battle! as unknown as Record<string, unknown>;
    expect(banc.getState().refus?.raison, 'témoin : le refus a bien été prononcé').toBeTruthy();
    expect([apres.acted, apres.movementUsed, apres.action]).toEqual([avant.acted, avant.movementUsed, avant.action]);
    expect(hero.advantage).toBe(avAvantage);
    expect(banc.getState().pendingCascade, 'aucune fenêtre de jet n’a été ouverte').toBeNull();
  });

  it('les CANDIDATS du mode (Tab/curseur) sont les porteurs, pas les ennemis', () => {
    const { hero, e1 } = combat({ action: 'dissipation' });
    porteur(e1, 2);
    const mode = currentTargetingMode(banc.getState);
    expect(mode.candidates!(banc.getState, hero).map((c) => c.id)).toEqual(['e1']);
  });
});
