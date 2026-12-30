/**
 * « How Did That Miss? » sur le Projectile magique (CRB 025 l.25 « the spell fizzles » ; CRB 070 l.31) : au cœur 5e, la
 * touche d'un Projectile sur un Personnage qui a du Destin attend son choix avant les Dégâts, une fenêtre par cible
 * touchée, dans l'ordre des cibles, sans qu'aucune n'écrase l'autre (LDB 17 l.29). Au cœur 4e, rien avant les Dégâts.
 * #6166
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDuDestin } from './destin.testkit';
import type { BattleState } from './etatDeBataille';
import { applyCast } from './combat/resolutionDuSort';
import { finalizeHeroDeath, instantaneAvantLeCoup } from './combat/critique';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { sortDeTest } from './sortDeTest.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { findSpellById, type SpellData } from '../data';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { PASSE } from './laissezPasser.testkit';
import { corruptionDue, corruptionsDues } from './corruptionDue.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

/** Trait de sauvegarde de fixture « 1d10 ≥ Indice » ; un Indice de 11 ne sauve jamais. LDB 85 l.98 */
const SAUVEGARDE = idDeFixture('trait', 'sauvegarde-du-destin');
poserLeDataset('traits', (livre) => [...livre, {
  id: SAUVEGARDE, type: 'traits', label: 'Sauvegarde de fixture', desc: '', indice: { label: 'Indice' },
  source: { book: 'livre-de-base', page: 1 }, capabilities: { wardSave: true },
}]);

/** Projectile de fixture : Dégâts 8 + DR. */
const PROJECTILE = sortDeTest('projectile-du-destin', { label: 'Projectile du destin', missile: true, damage: 8 }) as SpellData;

/** Projectile de fixture qui rebondit (op `chain`, LDB 47 l.338). */
const CHAINE = sortDeTest('chaine-du-destin', {
  label: 'Chaîne du destin', missile: true, damage: 8,
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'chain', when: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 }, dansLaPortee: true, maxBounces: 3, hopM: 3 }] } }] },
} as Partial<SpellData>) as SpellData;

/** Projectile de fixture dont l'effet impose un Test à sa cible. */
const ETOURDISSANT = sortDeTest('etourdissant-du-destin', {
  label: 'Projectile étourdissant', missile: true, damage: 8,
  effects: { kind: 'sequence', etapes: [{ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: combatStakeRef('piege-lame-force', undefined, catalogueDuProcessus()) }, reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] } } }] },
} as Partial<SpellData>) as SpellData;

/** Projectile de fixture dont l'effet expose sa cible à la Corruption. */
const CORRUPTEUR = sortDeTest('corrupteur-du-destin', {
  label: 'Projectile corrupteur', missile: true, damage: 0,
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } }] },
} as Partial<SpellData>) as SpellData;

const INCANTATION: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };

const heros = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', pos: { x, y: 0 }, fate: 1, wounds: { max: 12, current: 12 } as Combatant['wounds'], ...over });

/** Le banc au cœur `coeur`, le lanceur ennemi en (0,0) et `cibles` en jeu, le tour à la première cible. */
function combat(coeur: Coeur, cibles: Combatant[]): { banc: Banc; mage: Combatant } {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuDestin(coeur) });
  const mage = combattantDeTest({ id: 'mage', label: 'mage', camp: 'ennemis', pos: { x: 0, y: 0 }, fate: 0 });
  const combatants = [...cibles, mage];
  const order = combatants.map((c) => c.id);
  const battle = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null });
  return { banc, mage };
}

/** Le Projectile `spell` de `mage` lancé par `applyCast` sur `cibles`, la première en ancre. */
function lancer(banc: Banc, mage: Combatant, cibles: Combatant[], spell: SpellData = PROJECTILE): void {
  const mres = evaluateMissile(mage, cibles[0], spell, INCANTATION, undefined, 0, banc.getState().catalogue);
  applyCast(banc.getState, banc.setState, PASSE, mage, cibles, spell, mres, true);
}

const vivant = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const coupsSur = (banc: Banc, nom: string) =>
  banc.getState().battle!.log.map((e) => e.entree).filter((e) => e.sorte === 'coup' && 'cible' in e.issue && e.issue.cible === nom);

/** Les genres des effets du coup qui attendent le Destin de sa victime. */
const effetsEnAttente = (banc: Banc) => { const p = banc.getState().pendingFateSave; return p?.source === 'hit' ? (p.effets ?? []).map((e) => e.genre) : []; };

describe('cœur 5e : une fenêtre de Destin par cible touchée, dans l’ordre des cibles : CRB 025 l.25 ; CRB 070 l.31', () => {
  it('deux héros touchés : H1 nie, puis H2 garde ; chacun une seule application, le journal dans l’ordre', () => {
    const H1 = heros('h1', 3);
    const H2 = heros('h2', 5);
    const { banc, mage } = combat('5e', [H1, H2]);
    lancer(banc, mage, [H1, H2]);
    const g = banc.getState;
    expect(g().pendingFateSave, 'la fenêtre de H1 tient la main').toMatchObject({ heroId: 'h1', source: 'avantLesDegats', touche: { mode: 'projectile' } });
    expect(g().fateSaveQueue.map((p) => p.heroId), 'celle de H2 attend son rang').toEqual(['h2']);
    expect([vivant(banc, 'h1').wounds.current, vivant(banc, 'h2').wounds.current], 'rien d’écrit avant les choix').toEqual([12, 12]);
    const l0 = g().battle!.log.length;
    g().fenetreChoisir('destin', 'issue', 'eviter');
    expect(g().pendingFateSave, 'la fenêtre de H2 prend la main').toMatchObject({ heroId: 'h2', source: 'avantLesDegats' });
    expect(g().fateSaveQueue).toEqual([]);
    g().fenetreChoisir('destin', 'issue', 'accepter');
    expect(g().pendingFateSave).toBeNull();
    const [h1, h2] = [vivant(banc, 'h1'), vivant(banc, 'h2')];
    expect([h1.wounds.current, h1.fate, h1.conditions ?? []], 'H1 : ni Dégâts ni État, Destin dépensé').toEqual([12, 0, []]);
    expect(h2.fate, 'H2 garde son Destin').toBe(1);
    expect(h2.wounds.current, 'H2 subit les Dégâts').toBeLessThan(12);
    expect([coupsSur(banc, 'h1').length, coupsSur(banc, 'h2').length], 'une seule application par cible').toEqual([1, 1]);
    const lignes = g().battle!.log.slice(l0).map((e) => e.entree).filter((e) => e.sorte === 'coup' || e.sorte === 'fait');
    expect(lignes).toMatchObject([
      { sorte: 'fait', fait: { genre: 'reserve', cible: 'h1', champ: 'fate', valeur: -1 } },
      { sorte: 'coup', issue: { genre: 'manque', cible: 'h1', sort: { id: PROJECTILE.id } } },
      { sorte: 'coup', issue: { genre: 'touche', cible: 'h2' } },
    ]);
  });

  it('la sauvegarde ratée puis le Destin nié : un seul dé de sauvegarde, le Destin ouvert une fois', () => {
    const H1 = heros('h1', 3, { traits: [{ id: SAUVEGARDE, value: 11 }] as Combatant['traits'] });
    const { banc, mage } = combat('5e', [H1]);
    lancer(banc, mage, [H1]);
    const g = banc.getState;
    expect(draineCascade(g), 'le dé de sauvegarde tombe, et rate').toEqual(['sauvegarde']);
    expect(g().pendingFateSave, 'chemin : le Destin s’ouvre après la sauvegarde').toMatchObject({ heroId: 'h1', source: 'avantLesDegats' });
    g().fenetreChoisir('destin', 'issue', 'eviter');
    expect([g().pendingCascade, g().pendingFateSave], 'ni second dé, ni second Destin').toEqual([null, null]);
    expect([vivant(banc, 'h1').wounds.current, vivant(banc, 'h1').fate]).toEqual([12, 0]);
  });

  it('le rebond d’« Attaques en chaîne » sur un héros à Destin : nié, il s’arrête là', () => {
    const T0 = heros('t0', 1, { fate: 0, wounds: { max: 12, current: 1 } as Combatant['wounds'] });
    const H2 = heros('h2', 2);
    const { banc, mage } = combat('5e', [T0, H2]);
    lancer(banc, mage, [T0], CHAINE);
    const g = banc.getState;
    draineCascade(g);
    expect(vivant(banc, 't0').wounds.current, 'chemin : la première cible tombe à 0 Blessure').toBe(0);
    expect(g().pendingFateSave, 'le rebond attend le Destin de H2').toMatchObject({ heroId: 'h2', source: 'avantLesDegats' });
    g().fenetreChoisir('destin', 'issue', 'eviter');
    expect([vivant(banc, 'h2').wounds.current, vivant(banc, 'h2').fate, g().pendingFateSave]).toEqual([12, 0, null]);
    expect(coupsSur(banc, 'h2'), 'la reprise journalise la touche niée').toMatchObject([{ issue: { genre: 'manque', sort: { id: CHAINE.id } } }]);
  });

  it('l’IA nie un Projectile qui met le porteur à 0 Blessure', () => {
    const H1 = heros('h1', 3, { wounds: { max: 12, current: 1 } as Combatant['wounds'] });
    const { banc, mage } = combat('5e', [H1]);
    setCadence('auto');
    try {
      lancer(banc, mage, [H1]);
      expect(banc.getState().pendingFateSave, 'chemin : la fenêtre ouverte').toMatchObject({ heroId: 'h1', source: 'avantLesDegats' });
      banc.getState().reprendreLaCadence();
      banc.jusquA((s) => !s.pendingFateSave);
      expect([vivant(banc, 'h1').fate, vivant(banc, 'h1').wounds.current]).toEqual([0, 1]);
    } finally { resetCadence(); }
  });
});

describe('cœur 4e : LDB 17 l.29-32', () => {
  it('aucune fenêtre avant les Dégâts du Projectile', () => {
    const H1 = heros('h1', 3);
    const { banc, mage } = combat('4e', [H1]);
    lancer(banc, mage, [H1]);
    expect(banc.getState().pendingFateSave).toBeNull();
    expect(vivant(banc, 'h1').wounds.current).toBeLessThan(12);
  });

  it('le coup évité emporte le Test que le Projectile létal a imposé : LDB 17 l.32', () => {
    const H1 = heros('h1', 3, { wounds: { max: 12, current: 1 } as Combatant['wounds'] });
    const { banc, mage } = combat('4e', [H1]);
    lancer(banc, mage, [H1], ETOURDISSANT);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100))).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: 'h1', source: 'hit' });
    expect(effetsEnAttente(banc), 'chemin : les effets du Projectile attendent').toContain('projectile');
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    draineCascade(banc.getState, 50, poseSurDeNonTombe(100));
    const h = vivant(banc, 'h1');
    expect([h.wounds.current, h.conditions, h.criticalWounds ?? 0, h.fate, banc.getState().critiquesSuspendus]).toEqual([1, [], 0, 0, []]);
  });

  it('le coup évité emporte l’Exposition à la Corruption du Projectile létal (Brûlure) : LDB 17 l.32 ; LDB 19 l.29', () => {
    const H1 = heros('h1', 3, { wounds: { max: 12, current: 1 } as Combatant['wounds'] });
    const { banc, mage } = combat('4e', [H1]);
    lancer(banc, mage, [H1], { ...findSpellById('brulure')!, damage: 8 });
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100))).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: 'h1', source: 'hit' });
    expect(effetsEnAttente(banc), 'chemin : l’Exposition du Projectile attend').toContain('projectile');
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect([corruptionDue(banc.getState()), corruptionsDues(banc.getState()).slice(1), vivant(banc, 'h1').conditions, vivant(banc, 'h1').corruption ?? 0]).toEqual([null, [], [], 0]);
  });

  it('l’Exposition d’un premier Projectile, sa Blessure soignée, reste quand le suivant est évité : LDB 17 l.32', () => {
    const { banc, mage } = combat('4e', [heros('h1', 3, { armour: { tete: 9, brasG: 9, brasD: 9, corps: 9, jambeG: 9, jambeD: 9 } })]);
    const h = vivant(banc, 'h1');
    lancer(banc, mage, [h], CORRUPTEUR);
    expect(corruptionsDues(banc.getState()).map((d) => d.niveau), 'chemin : l’Exposition du premier Projectile due').toEqual(['mineure']);
    poserLesBlessures(h, { ...h.wounds, current: 12 });
    lancer(banc, mage, [h], { ...CORRUPTEUR, damage: 40 });
    while (banc.getState().pendingCascade && !banc.getState().pendingFateSave) avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir');
    expect(banc.getState().pendingFateSave, 'chemin : la mort du second').toMatchObject({ source: 'hit' });
    expect(effetsEnAttente(banc), 'chemin : celle du second attend').toContain('projectile');
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(corruptionsDues(banc.getState()).map((d) => d.niveau)).toEqual(['mineure']);
  });

  it('deux héros qui tombent dans la même résolution ont chacun leur fenêtre, sans écrasement', () => {
    const H1 = heros('h1', 3);
    const H2 = heros('h2', 5);
    const { banc, mage } = combat('4e', [H1, H2]);
    const g = banc.getState;
    for (const h of [H1, H2]) finalizeHeroDeath(g, banc.setState, h, instantaneAvantLeCoup(h), [], mage);
    expect([g().pendingFateSave?.heroId, g().fateSaveQueue.map((p) => p.heroId)]).toEqual(['h1', ['h2']]);
    g().fenetreChoisir('destin', 'issue', 'survivre');
    expect([g().pendingFateSave?.heroId, g().fateSaveQueue]).toEqual(['h2', []]);
    g().fenetreChoisir('destin', 'issue', 'survivre');
    expect([g().pendingFateSave, vivant(banc, 'h1').fate, vivant(banc, 'h2').fate]).toEqual([null, 0, 0]);
  });
});
