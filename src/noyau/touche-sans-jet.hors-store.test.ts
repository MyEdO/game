/**
 * Une touche sans jet propre est une attaque : elle compte ses Blessures critiques comme telle, sa victime peut les dévier,
 * et son auteur est crédité. LDB 13 l.161 ; LDB 18 l.17, l.46 ; LDB 63 l.30 ; LDB 62 l.252 ; LDB 14 l.30, l.34, l.161 ;
 * AA 45 l.5, l.15, l.21 ; AA 49 l.15-17 ; MDG 56 l.155-158, MDG 58 l.35 ; CRB 038 l.9 ; CRB 086 l.212
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { effectiveArmourAt, poserLesBlessures } from '../engine/characteristics';
import { isOutOfAction } from '../engine/poseDesEtats';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { findTrappingById } from '../data';
import { applyOps } from '../engine/ops';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { t } from '../i18n';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { appliquerEnChaine, draineCascade, draineEtapes } from './cascade.testkit';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { resolveWeaponArea } from './combatArea';
import { journaliser } from './combatLog';
import { applyOups } from './combat/oups';
import { firedWeapon } from './combat/arme';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { previewAttack } from './combat/apercu';
import { choiceStep } from './rollSeam';
import { fireTriggers } from './declenchement';
import { PASSE } from './laissezPasser.testkit';

const BE = 3;
const ARC = { label: 'Arc', type: 'distance', range: 60, damage: { flat: 6, plusBF: false }, qualities: [], uid: 'arc' } as unknown as Weapon;
const aPlat = (over: Parameters<typeof combattantDeTest>[0]): Combatant => combattantDeTest({
  camp: 'groupe', fate: 0, items: [], characteristics: { endurance: 30, force: 30 }, wounds: blessuresDeBase(40), ...over,
});

function monter(catalogue: Catalogue, combatants: Combatant[], des = true): Banc {
  const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: des });
  banc.setState({
    mode: 'battle', scene: testScene(), party: combatants.filter((c) => c.camp === 'groupe'), facing: {}, pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false, reachable: new Map(), selectedSpellId: null, log: [], zones: [], over: null } as never,
  });
  return banc;
}
const relu = (b: Banc, id: string): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const critiques = (c: Combatant): number => c.criticalWounds ?? 0;
/** Les Blessures critiques que le journal dit, triviales comprises (AA 46 l.13). */
const dites = (b: Banc): number => b.getState().battle!.log.filter((l) => l.entree.sorte === 'critique').length;
const drainer = (b: Banc, voie: 'devier' | 'subir' = 'subir') => draineCascade(b.getState, 60, () => 1, (e) => (e.options?.some((o) => o.key === voie) ? voie : undefined));

const aire = (qualite: 'a-explosion' | 'tir-de-zone') => (b: Banc) =>
  resolveWeaponArea(b.getState, b.setState, { passe: PASSE, issue: issueDeMarge(0),
    attacker: relu(b, 'auteur'), primaryTarget: relu(b, 'cible'), weapon: { ...ARC, qualities: [{ id: qualite, value: 4 }] } as Weapon,
    damage: 12, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 10,
  }, () => () => [relu(b, 'v')]).lines;
/** Chaque site rend les lignes qu'il confie à son appelant. */
const FAMILLES: { nom: string; jouer: (b: Banc) => EntreeDuJournal[] }[] = [
  { nom: 'Explosion (LDB 62 l.252 ; CRB 086 l.212)', jouer: aire('a-explosion') },
  { nom: 'Tir de zone (AA 49 l.17)', jouer: aire('tir-de-zone') },
  {
    nom: 'Oups, l’allié touché (LDB 14 l.30)',
    jouer: (b) => { applyOups(b.getState, b.setState, relu(b, 'auteur'), ARC, { id: 'allie', roll: 38, kind: 'hitAlly', label: 'Oups' }); return []; },
  },
  {
    nom: 'op `weaponHit` d’un effet de touche (EERC 036 l.27)',
    jouer: (b) => {
      const weapon = { ...ARC, onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 12, weaponHit: true }] } } }] } as unknown as Weapon;
      return fireTriggers(b.getState, relu(b, 'auteur'), 'onHit', { victim: relu(b, 'v'), weapon, jet: { roll: 31, critical: false }, location: 'corps', set: b.setState });
    },
  },
  {
    nom: 'Empoignade, Dégâts (LDB 14 l.161)',
    jouer: (b) => {
      const step = { ...choiceStep({ id: 'issue', kind: 'issueDEmpoignade', label: t('fenetre.empoignade'), actorId: 'auteur', options: [{ key: 'degats', label: t('valeur.degats') }], meta: { adversaire: 'v', issue: issueDeMarge(9), jetDeForce: 30 } })!, chosen: 'degats' };
      return appliquerEnChaine(b.getState, b.setState, step, battleRng()).applique;
    },
  },
];

/** Joue `f` sur la victime `v` à `restantes` Blessures ; `over` la modifie. */
function jouer(f: (typeof FAMILLES)[number], catalogue: Catalogue, restantes: number, over: Parameters<typeof combattantDeTest>[0] = {}): Banc {
  const v = aPlat({ id: 'v', label: 'v', pos: { x: 11, y: 5 }, ...over });
  poserLesBlessures(v, { ...v.wounds, current: restantes });
  const cibleDeLAire = aPlat({ id: 'cible', label: 'cible', camp: over.camp === 'ennemis' ? 'groupe' : 'ennemis', important: true, pos: { x: 10, y: 5 } });
  const b = monter(catalogue, [aPlat({ id: 'auteur', label: 'auteur', pos: { x: 9, y: 5 }, important: true, ...(over.camp ? { camp: over.camp } : {}) }), cibleDeLAire, v]);
  journaliser(b.getState, b.setState, f.jouer(b));
  return b;
}
const perteDe = (f: (typeof FAMILLES)[number], catalogue: Catalogue): number => 30 - relu(jouer(f, catalogue, 30), 'v').wounds.current;

const REGIMES = [
  ['du cœur 4e', () => catalogueDuBanc(), 0],
  ['d’Aux Armes', () => catalogueDuBanc({ 'combat-aa-blessures': 'aa' }), 1],
  ['du cœur 5e', () => catalogueDuJeu5e(), 0],
] as const;

describe.each(REGIMES)('régime %s : la touche sans jet propre compte comme une attaque', (_nom, composer, aZeroPile) => {
  it.each(FAMILLES)('$nom', (f) => {
    const cat = composer();
    const perte = perteDe(f, cat);
    expect(perte, 'la famille blesse').toBeGreaterThan(1);
    const apres = (restantes: number) => { const b = jouer(f, cat, restantes); drainer(b); return [relu(b, 'v').wounds.current, dites(b)]; };
    expect(apres(30), 'Blessures restantes').toEqual([30 - perte, 0]);
    expect(apres(perte), 'à 0 pile').toEqual([0, aZeroPile]);
    expect(apres(perte - 1), 'un excédent').toEqual([0, 1]);
  });
});

describe('la victime tenue peut dévier (LDB 63 l.30)', () => {
  const blinde = (): Parameters<typeof combattantDeTest>[0] => ({ items: [{ uid: 'maille', name: 'Maille', kind: 'armor', equipped: true, pa: 1, locs: ['tete', 'brasG', 'brasD', 'corps', 'jambeG', 'jambeD'], qualities: [] }] as never, armour: { tete: 1, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 } });
  it.each(FAMILLES)('$nom : dévier ôte 1 PA et la Critique, subir la pose', (f) => {
    const cat = catalogueDuBanc();
    const issues = (['devier', 'subir'] as const).map((voie) => {
      const b = jouer(f, cat, 2, blinde());
      expect(relu(b, 'v').wounds.current, 'rien d’appliqué avant le choix').toBe(2);
      drainer(b, voie);
      const v = relu(b, 'v');
      return [v.wounds.current, critiques(v), Object.values(v.items![0]!.usure ?? {}).reduce<number>((n, x) => n + (x ?? 0), 0)];
    });
    expect(issues).toEqual([[0, 0, 1], [0, 1, 0]]);
  });

  it('deux victimes d’une même Explosion : chacune son étape, chacune touchée une fois', () => {
    const cat = catalogueDuBanc();
    const [v, w] = ['v', 'w'].map((id, i) => aPlat({ id, label: id, pos: { x: 11, y: 5 + i }, wounds: blessuresDeBase(40, 9), ...blinde() }));
    poserLesBlessures(v!, { ...v!.wounds, current: 5 });
    poserLesBlessures(w!, { ...w!.wounds, current: 5 });
    const etat = { trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } } };
    const b = monter(cat, [aPlat({ id: 'auteur', pos: { x: 0, y: 5 } }), aPlat({ id: 'cible', pos: { x: 10, y: 5 } }), v!, w!]);
    resolveWeaponArea(b.getState, b.setState, { passe: PASSE, issue: issueDeMarge(0),
      attacker: relu(b, 'auteur'), primaryTarget: relu(b, 'cible'), weapon: { ...ARC, qualities: [{ id: 'a-explosion', value: 4 }], onHitEffects: [etat] } as unknown as Weapon,
      damage: 12, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 10,
    }, () => () => [relu(b, 'v'), relu(b, 'w')]);
    expect(draineEtapes(b.getState, 60, () => 1, (e) => (e.options?.some((o) => o.key === 'devier') ? 'devier' : undefined)).map((e) => [e.kind, e.actorId])).toEqual([['deviation', 'v'], ['deviation', 'w']]);
    for (const id of ['v', 'w']) {
      const c = relu(b, id);
      expect([c.wounds.current, critiques(c), c.items![0]!.usure]).toEqual([0, 0, { corps: 1 }]);
      expect(c.conditions.filter((x) => x.id === 'assourdi').map((x) => x.value), 'l’État de l’arme, une fois').toEqual([1]);
      expect(faitsDe(b.getState().journal.concat(b.getState().battle!.log.map((l) => l.entree))).filter((x) => x.genre === 'blessures' && x.cible === id).map((x) => x.valeur), 'une seule perte').toEqual([-5]);
    }
  });

  it('un porteur que personne ne tient dévie d’office', () => {
    const b = jouer(FAMILLES[0]!, catalogueDuBanc(), 2, { ...blinde(), camp: 'ennemis', important: true });
    drainer(b);
    expect([critiques(relu(b, 'v')), relu(b, 'v').items![0]!.usure]).toEqual([0, { corps: 1 }]);
  });
});

describe('le figurant et l’auteur', () => {
  it.each(FAMILLES)('$nom : Mort subite au-delà de 0, au crédit de l’auteur (LDB 18 l.46)', (f) => {
    const cat = catalogueDuBanc();
    const perte = perteDe(f, cat);
    const figurant = { camp: 'ennemis' as const, porteurDeFiche: FICHE_DE_TEST };
    const etats = [perte, perte - 1].map((pb) => { const b = jouer(f, cat, pb, figurant); drainer(b); const v = relu(b, 'v'); return [isOutOfAction(v, cat), critiques(v), v.misHorsDeCombatPar]; });
    expect(etats).toEqual([[false, 0, 'auteur'], [true, 0, 'auteur']]);
  });

  it('la touche fait perdre l’Avantage de sa victime (LDB 14 l.217)', () => {
    const b = jouer(FAMILLES[0]!, catalogueDuBanc(), 30, { advantage: elanFixe(2) });
    expect(elanDe(relu(b, 'v'))).toBe(0);
  });

  it('sous Aux Armes, la victime déjà à 0 subit la Critique à une nouvelle Localisation (AA 45 l.5, l.11)', () => {
    const b = jouer(FAMILLES[0]!, catalogueDuBanc({ 'combat-aa-blessures': 'aa' }), 0);
    expect(drainer(b)).toContain('localisationDuCoup');
    expect(critiques(relu(b, 'v'))).toBe(1);
  });

  it.each([['subir', 1], ['devier', 0]] as const)('sans auteur (chaudière, MDG 56 l.155-158) : %s → %i Critique', (voie, attendu) => {
    const cat = catalogueDuBanc();
    const v = aPlat({ id: 'v', wounds: blessuresDeBase(40, 2), items: [{ ...itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, cat)!, equipped: true }] });
    recomputeLoadout(v, cat);
    expect(effectiveArmourAt(v, 'corps', cat)).toBeGreaterThan(0);
    const b = monter(cat, [v]);
    applyOps(relu(b, 'v'), [{ op: 'wounds', amount: 20, weaponHit: true }], { idNeuf: idsDeTest, auteurId: null, weapon: { ...ARC, qualities: [] }, location: 'corps', catalogue: cat, ...crochetsDeBlessure(b.getState, b.setState) });
    drainer(b, voie);
    expect([relu(b, 'v').wounds.current, critiques(relu(b, 'v'))]).toEqual([0, attendu]);
  });
});

describe('Tir de zone : la bande du tir ajuste les Dégâts de l’arme (AA 49 l.15, l.19 ; MDG 58 l.35)', () => {
  const TROMBLON = { ...ARC, label: 'Tromblon', uid: 'tromblon', qualities: [{ id: 'tir-de-zone', value: 3 }] } as Weapon;
  const face = (x: number, regles: Parameters<typeof catalogueDuBanc>[0] = {}): Banc => {
    const tireur = aPlat({ id: 'auteur', label: 'auteur', pos: { x: 5, y: 5 }, weapons: [TROMBLON] });
    return monter(catalogueDuBanc(regles), [tireur, aPlat({ id: 'v', camp: 'ennemis', important: true, pos: { x, y: 5 } })]);
  };
  it.each([[6, 9], [12, 6], [80, 3]] as const)('cible en x = %i : Dégâts d’arme %i, à l’aperçu comme à l’arme tirée', (x, attendu) => {
    const b = face(x);
    const s = b.getState();
    const [a, v] = [relu(b, 'auteur'), relu(b, 'v')];
    expect(previewAttack(b.getState, a, v).dmg).toBe(attendu);
    expect(firedWeapon(findTrappingById, s.scene, a, v, undefined, s.battle!.combatants, undefined, undefined, s.catalogue).damage).toEqual({ flat: attendu, plusBF: false });
    expect(firedWeapon(findTrappingById, s.scene, a, v, undefined, s.battle!.combatants, undefined, undefined, s.catalogue, true).damage, 'une case visée').toEqual({ flat: 6, plusBF: false });
  });

  const JET = { issue: { success: verdictFixe(true), sl: drFixe(2) }, de: 74 };
  it.each([['cœur 4e', {}, 10, 0], ['cœur 4e', {}, 7, 1], ['Aux Armes', { 'combat-aa-blessures': 'aa' }, 8, 1], ['Aux Armes', { 'combat-aa-blessures': 'aa' }, 7, 1]] as const)('%s : le coup complet compte un seul Critique et une seule perte', (_n, regles, pb, attendu) => {
    const b = face(6, regles);
    poserLesBlessures(relu(b, 'v'), { ...relu(b, 'v').wounds, current: pb });
    jouerLesTirsDeBordee(b.getState, b.setState, { passe: PASSE, targetId: 'v', actedAvant: false, tirs: [{ tireurId: 'auteur', weapon: TROMBLON, ...JET }] });
    drainer(b);
    expect(dites(b)).toBe(attendu);
    const coup = b.getState().battle!.log.map((l) => l.entree).find((e) => e.sorte === 'coup');
    expect(coup).toMatchObject({ chiffres: { degats: 6 + 3 + 2, blessures: 6 + 3 + 2 - BE } });
    expect(b.getState().battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'fait' && e.fait.genre === 'blessures'), 'aucune perte hors du coup').toEqual([]);
  });

  /** Le tir de bordée de `weapon` sur `v` en `x`, un voisin `w` dans l'aire : les Blessures que chacun perd. */
  const bordee = (x: number, weapon: Weapon, cible: Parameters<typeof combattantDeTest>[0] = {}): { b: Banc; perdues: number[] } => {
    const b = monter(catalogueDuBanc(), [
      aPlat({ id: 'auteur', label: 'auteur', pos: { x: 5, y: 5 }, weapons: [weapon] }),
      aPlat({ id: 'v', camp: 'ennemis', important: true, pos: { x, y: 5 }, ...cible }),
      aPlat({ id: 'w', camp: 'ennemis', important: true, pos: { x, y: 6 } }),
    ]);
    const avant = ['v', 'w'].map((id) => relu(b, id).wounds.current);
    jouerLesTirsDeBordee(b.getState, b.setState, { passe: PASSE, targetId: 'v', actedAvant: false, tirs: [{ tireurId: 'auteur', weapon, ...JET }] });
    drainer(b);
    return { b, perdues: ['v', 'w'].map((id, i) => avant[i]! - relu(b, id).wounds.current) };
  };
  it.each([['Bout portant', 60, 6, [8, 0]], ['Courte à Longue', 60, 12, [5, 5]], ['Extrême', 4, 11, [2, 2]]] as const)('%s (Portée %i m, x = %i) : la cible et son voisin perdent %j', (_n, range, x, attendu) => {
    expect(bordee(x, { ...TROMBLON, range }).perdues).toEqual(attendu);
  });

  it.each(['a-explosion', 'tir-de-zone'])('%s : l’aire frappe quand le coup met sa cible hors de combat (LDB 62 l.252 ; AA 49 l.17)', (id) => {
    const { b, perdues } = bordee(12, { ...TROMBLON, qualities: [{ id, value: 3 }] } as Weapon, { porteurDeFiche: FICHE_DE_TEST, important: undefined, wounds: blessuresDeBase(1) });
    expect(isOutOfAction(relu(b, 'v'), b.getState().catalogue), 'chemin : la cible tombe').toBe(true);
    expect(perdues).toEqual([1, 5]);
  });

  it.each([[6, 11], [12, 11], [80, 11]] as const)('l’Incident de tir d’un tir en x = %i lit l’arme sans sa bande : %i Blessures (LDB 14 l.34)', (x, attendu) => {
    const b = face(x);
    const s = b.getState();
    const arme = firedWeapon(findTrappingById, s.scene, relu(b, 'auteur'), relu(b, 'v'), undefined, s.battle!.combatants, undefined, undefined, s.catalogue);
    applyOups(b.getState, b.setState, relu(b, 'auteur'), arme, { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: 88, kind: 'misfire', label: 'Incident', explosion: { dr: 8 } }, new Map([['sauvegarde', 1], ['casse', 1]]));
    expect(40 - relu(b, 'auteur').wounds.current).toBe(attendu);
  });
});

describe('la touche secondaire fait perdre au moins une Blessure, comme la primaire (LDB 13 l.159)', () => {
  const perte = (victime: Parameters<typeof combattantDeTest>[0], weapon: Weapon): number => {
    const b = monter(catalogueDuBanc(), [aPlat({ id: 'auteur', pos: { x: 0, y: 5 } }), aPlat({ id: 'cible', pos: { x: 10, y: 5 } }), aPlat({ id: 'v', pos: { x: 11, y: 5 }, ...victime })]);
    resolveWeaponArea(b.getState, b.setState, { passe: PASSE, issue: issueDeMarge(0), attacker: relu(b, 'auteur'), primaryTarget: relu(b, 'cible'), weapon, damage: 1, jet: { roll: 31, critical: false }, location: 'corps', distanceTiles: 10 }, () => () => [relu(b, 'v')]);
    return 40 - relu(b, 'v').wounds.current;
  };
  const BOMBE = { ...ARC, qualities: [{ id: 'a-explosion', value: 4 }] } as Weapon;
  it.each([
    ['un Personnage', {}, BOMBE, 1],
    ['une coque (MDG 68 l.41)', { bodyShape: 'vehicule', creatureId: 'coracle' }, BOMBE, 0],
    ['une arme sans Dégâts (LDB 62 l.76)', {}, { ...BOMBE, damage: { aucun: true } } as Weapon, 0],
  ] as const)('%s', (_n, victime, arme, attendu) => {
    expect(perte(victime, arme)).toBe(attendu);
  });
});
