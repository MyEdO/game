/**
 * LE REBOND d'« Attaques en chaîne » À LA PORTE (#1508) — `LDB 47 l.338` : « Si *Attaques en chaîne*
 * réduit la cible à 0 Blessure, il rebondit sur une autre cible dans la portée initiale du Sort […]
 * infligeant de nouveau les mêmes Dégâts. Il peut rebondir un nombre maximum de fois égal à votre
 * Bonus de Force Mentale. »
 *
 * « Réduit la cible à 0 Blessure » se juge sur l'état FRAIS. Une fenêtre en vol sur la cible — dé de
 * sauvegarde (`LDB 85 l.98`), Déviation Critique (`LDB 63 l.30`) — n'a encore rien appliqué : le rebond
 * ne se joue donc qu'APRÈS elle, depuis la charge où il voyage (`ToucheDeProjectile.rebond`).
 *
 * Contrats POSITIFS, exercés par le VRAI geste (`applyCast` + les coutures de fenêtre des actions du noyau),
 * jumeaux de `sauvegardes-projectile-magique.hors-store.test.ts` dont ils reprennent les fixtures.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  catalogueDuBanc,
  ouvrirLeBanc,
  type Banc,
  catalogueDuJeu5e,
} from '../banc.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { BattleState } from '../etatDeBataille';
import { applyCast } from './resolutionDuSort';
import { evaluateMissile } from '../../engine/testDeMagie';
import { type CastResult } from '../../engine/magic';
import { seedBattleRng } from '../battleRng';
import { applyEffects } from '../effets/effets';
import { draineCascade } from '../cascade.testkit';
import type { Combatant } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { drFixe } from '../../engine/tests.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { emptyScene } from '../monde/sceneNeuve';

const source = { book: 'livre-de-base', page: 1 };
const base = livreDe(catalogueDuBanc());
/** LDB 47 l.338, à la forme de sa donnée. */
const CHAINE = {
  id: 'chaine-de-test', type: 'spells', label: 'Chaîne de test', famille: 'arcane', cn: 6, missile: true, damage: 4, desc: '', source,
  range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{
    op: 'chain', maxBounces: { bonusOf: 'force-mentale' }, hopM: { bonusOf: 'force-mentale' }, dansLaPortee: true,
    when: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 },
  }] } },
};
/** La sauvegarde de LDB 85 l.98, le Talent de LDB 10 l.1022. */
const SAUVEGARDE = { id: 'sauvegarde-de-test', type: 'traits', label: 'Sauvegarde', source, indice: { label: 'Indice' }, capabilities: { wardSave: true } };
const RESISTANCE = { id: 'resistance-de-test', type: 'talents', label: 'Résistance', source, max: { bonusOf: 'endurance' }, test: null, passive: [{ op: 'incomingSpellDRMod', amount: -2 }] };
const CAT = catalogueDeTest({
  ...base,
  'spells.json': [...(base['spells.json'] ?? []), CHAINE] as never,
  'traits.json': [...(base['traits.json'] ?? []), SAUVEGARDE] as never,
  'talents.json': [...(base['talents.json'] ?? []), RESISTANCE] as never,
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (combattantDeTest({
    id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }));

function setBattle(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
}

const cr = (sl: number): CastResult =>
  ({ cast: true, roll: 44, target: 60, sl: drFixe(sl), isCritical: false, isFumble: false });

/** Le Sort `CHAINE` (op `chain`) lancé par le VRAI chemin, sur `cible`. */
function lancerLaChaine(caster: Combatant, cible: Combatant, sl = 4): void {
  const spell = entreeDe('spells', CHAINE.id, CAT)!;
  const res = evaluateMissile(caster, cible, spell, cr(sl), undefined, 0, CAT);
  applyCast(banc.getState, banc.setState, PASSE, caster, [cible], spell, res, true);
}

/** Cible mourante à 1 PB : toute touche la « réduit à 0 Blessure ». */
const mourant = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  mk('ennemis', id, blessuresSurLeProfil({ pos: { x, y: 0 }, wounds: blessuresDeBase(8, 1), ...over }));

/** L'étape ouverte pour ce porteur, telle que la porte la nomme (`pushDie` suffixe l'index d'append). */
const etapeDe = (kind: string, actorId: string) =>
  (banc.getState().pendingCascade?.participants ?? []).find((s) => s.kind === kind && s.actorId === actorId);

/** POSE le dé de la fenêtre ouverte sur `actorId` — le geste du joueur, jamais un dé au hasard. */
function poserLeDe(actorId: string, n: number): void {
  const st = etapeDe('sauvegarde', actorId);
  expect(st, `aucune sauvegarde en vol sur ${actorId}`).toBeTruthy();
  banc.getState().jetImposerLeResultat('cascadeTirage', n, st!.id);
}

/** Les cibles des rebonds que dit le journal du combat, dans leur ordre (étape `rebond`). */
const rebonds = (): string[] => (banc.getState().battle?.log ?? [])
  .flatMap(({ entree: e }) => (e.sorte === 'etapeDuSort' && e.etape.etape === 'rebond' ? [e.etape.cible.id] : []));

describe('LDB 47 l.338 — le rebond attend la fenêtre de SAUVEGARDE de la cible', () => {
  /** Dard chaîné sur une cible qui SAUVE (`LDB 85 l.98`, Indice 6) ; la voisine est à 1 case. */
  function poser() {
    const mage = mk('groupe', 'mage', { pos: { x: 0, y: 0 } });
    const c1 = mourant('c1', 2, { traits: [{ id: SAUVEGARDE.id, value: 6 }] as never });
    const c2 = mk('ennemis', 'c2', { pos: { x: 3, y: 0 } });
    setBattle([mage, c1, c2]);
    lancerLaChaine(mage, c1);
    return { mage, c1, c2 };
  }

  it('(a) la fenêtre EN VOL : rien n’est appliqué, et la voisine n’a AUCUNE étape', () => {
    const { c1, c2 } = poser();
    const etapes = banc.getState().pendingCascade?.participants ?? [];
    expect(etapes.map((s) => `${s.kind}:${s.actorId}`), 'la seule fenêtre ouverte est la sauvegarde de la cible touchée').toEqual(['sauvegarde:c1']);
    expect(c1.wounds.current, 'aucune mutation avant le dé').toBe(1);
    expect(c2.wounds.current, 'le rebond n’a pas été joué par-dessus la fenêtre').toBe(30);
    expect(rebonds()).toHaveLength(0);
  });

  it('(a) dé posé 6 — le coup est IGNORÉ : la cible n’est pas réduite à 0, AUCUN rebond', () => {
    const { c1, c2 } = poser();
    poserLeDe('c1', 6);
    draineCascade(banc.getState);
    expect(c1.wounds.current, '1d10 ≥ 6 : le coup est ignoré').toBe(1);
    expect(c2.wounds.current, 'personne n’a été réduit à 0 : rien ne rebondit').toBe(30);
    expect(rebonds()).toHaveLength(0);
  });

  it('(a) dé posé 5 — le coup porte : la cible tombe à 0 et le Projectile rebondit UNE fois', () => {
    const { c1, c2 } = poser();
    poserLeDe('c1', 5);
    draineCascade(banc.getState);
    expect(c1.wounds.current, '1d10 < 6 : le coup porte').toBe(0);
    expect(c2.wounds.current, 'le rebond a frappé la voisine APRÈS la fenêtre').toBeLessThan(30);
    expect(rebonds(), 'une seule fois — la voisine survit, la chaîne s’arrête').toHaveLength(1);
  });
});

describe('LDB 63 l.30 — le rebond attend l’issue de la DÉVIATION CRITIQUE de la cible', () => {
  /** Cible TENUE par un siège humain (héros non piloté) et BLINDÉE : le Critique lui est OFFERT. */
  function poser() {
    const mage = mk('ennemis', 'mage', { pos: { x: 0, y: 0 } });
    const h1 = mk('groupe', 'h1', {
      pos: { x: 2, y: 0 }, wounds: blessuresDeBase(8, 1),
      armour: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 },
    });
    const h2 = mk('groupe', 'h2', { pos: { x: 3, y: 0 } });
    setBattle([mage, h1, h2]);
    lancerLaChaine(mage, h1, 6);
    return { mage, h1, h2 };
  }

  it('(b) la fenêtre de Déviation EN VOL : la voisine est intacte, aucun rebond', () => {
    const { h1, h2 } = poser();
    const etapes = banc.getState().pendingCascade?.participants ?? [];
    expect(etapes.some((s) => s.kind === 'deviation'), `une Déviation Critique est offerte : ${etapes.map((s) => s.kind).join(',')}`).toBe(true);
    expect(h1.wounds.current, 'aucune mutation avant la dernière décision de Critique').toBe(1);
    expect(h2.wounds.current, 'le rebond attend l’issue').toBe(30);
    expect(rebonds()).toHaveLength(0);
  });

  it('(b) la fenêtre tranchée : le Projectile rebondit sur la voisine', () => {
    const { h2 } = poser();
    draineCascade(banc.getState);
    expect(banc.getState().pendingCascade, 'la fenêtre est close').toBeNull();
    expect(h2.wounds.current, 'le rebond a frappé APRÈS la décision').toBeLessThan(30);
    expect(rebonds()).toHaveLength(1);
  });
});

describe('LDB 47 l.338 — la chaîne complète survit à une fenêtre en son milieu', () => {
  it('(c) chaîne de 3 : la 2ᵉ cible suspend, résolue → la 3ᵉ est touchée, sans doublon', () => {
    const mage = mk('groupe', 'mage', { pos: { x: 0, y: 0 } });
    const c1 = mourant('c1', 2);
    const c2 = mourant('c2', 3, { traits: [{ id: SAUVEGARDE.id, value: 6 }] as never });
    const c3 = mk('ennemis', 'c3', { pos: { x: 4, y: 0 } });
    setBattle([mage, c1, c2, c3]);
    lancerLaChaine(mage, c1);
    expect(c1.wounds.current, 'la 1ʳᵉ cible tombe sans fenêtre').toBe(0);
    expect(rebonds(), 'le 1ᵉʳ rebond est parti').toEqual(['c2']);
    expect(c3.wounds.current, 'la 3ᵉ attend : la 2ᵉ a une sauvegarde en vol').toBe(30);
    poserLeDe('c2', 5);
    draineCascade(banc.getState);
    expect(c2.wounds.current, 'le coup porte : la 2ᵉ tombe à 0').toBe(0);
    expect(c3.wounds.current, 'la chaîne reprend là où la fenêtre l’avait laissée').toBeLessThan(30);
    expect(rebonds(), 'deux rebonds, jamais le même maillon deux fois').toEqual(['c2', 'c3']);
  });

  it('(c) « un nombre maximum de fois égal à votre Bonus de Force Mentale » : BFM 1 → un seul rebond', () => {
    const mage = mk('groupe', 'mage', { pos: { x: 0, y: 0 }, characteristics: { ...CHARS, 'force-mentale': 10 } as never });
    const c1 = mourant('c1', 2);
    const c2 = mourant('c2', 3);
    const c3 = mourant('c3', 4);
    setBattle([mage, c1, c2, c3]);
    lancerLaChaine(mage, c1, 0);
    expect(c1.wounds.current).toBe(0);
    expect(c2.wounds.current, 'le rebond unique a frappé').toBe(0);
    expect(c3.wounds.current, 'le plafond est atteint : la chaîne s’arrête').toBe(1);
    expect(rebonds()).toHaveLength(1);
  });
});

describe('LDB 85 l.302 / LDB 10 l.1022 — « infligeant de nouveau les MÊMES Dégâts » : le jet du rebond est l’ORIGINAL', () => {
  it('(e) la Résistance à la Magie de la 1ʳᵉ cible ne change rien aux Dégâts de la 2ᵉ', () => {
    // « Le DR d'un Sort est uniquement modifié par le plus haut score du Talent […] dans la zone de sa
    // cible » : la cible d'un rebond est HORS de cette zone — elle est SA propre zone.
    const jouer = (resistante: boolean): number => {
      seedBattleRng(1);
      const mage = mk('groupe', 'mage', { pos: { x: 0, y: 0 } });
      const c1 = mourant('c1', 2, resistante ? { talents: [{ talentId: RESISTANCE.id, times: 1 }] as never } : {});
      const c2 = mk('ennemis', 'c2', { pos: { x: 3, y: 0 } });
      setBattle([mage, c1, c2]);
      lancerLaChaine(mage, c1);
      draineCascade(banc.getState);
      expect(c1.wounds.current, 'la 1ʳᵉ cible tombe dans les deux cas').toBe(0);
      expect(rebonds(), 'le rebond a bien eu lieu').toHaveLength(1);
      return c2.wounds.current;
    };
    expect(jouer(true), 'le DR réduit CONTRE la 1ʳᵉ cible ne suit pas le Projectile').toBe(jouer(false));
  });

  it('(e) depuis la REPRISE : le DR réduit de la 1ʳᵉ cible ne suit pas le Projectile', () => {
    const jouer = (resistante: boolean): number => {
      seedBattleRng(1);
      const mage = mk('groupe', 'mage', { pos: { x: 0, y: 0 } });
      const c1 = mourant('c1', 2, { traits: [{ id: SAUVEGARDE.id, value: 6 }] as never,
        ...(resistante ? { talents: [{ talentId: RESISTANCE.id, times: 1 }] as never } : {}) });
      const c2 = mk('ennemis', 'c2', { pos: { x: 3, y: 0 } });
      setBattle([mage, c1, c2]); lancerLaChaine(mage, c1);
      poserLeDe('c1', 5); draineCascade(banc.getState);
      expect(c1.wounds.current).toBe(0); expect(rebonds()).toHaveLength(1);
      return c2.wounds.current;
    };
    expect(jouer(true), 'la touche cuite par la fenêtre ne contamine pas le maillon').toBe(jouer(false));
  });
});

describe.each(['4e', '5e'] as const)('la cible du rebond, cœur %s (LDB 47 l.338 ; CRB 070 l.467)', (coeur) => {
  it('la plus proche de la précédente, de tout camp ; à distance égale, la première dans l’ordre du combat', () => {
    const premier = (ordre: readonly string[]): string => {
      const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc();
      banc = ouvrirLeBanc({ catalogue });
      const mage = mk('groupe', 'mage', { pos: { x: 0, y: 0 } });
      const c1 = mourant('c1', 5);
      const voisins = { loin: mk('ennemis', 'loin', { pos: { x: 7, y: 0 } }), allie: mk('groupe', 'allie', { pos: { x: 4, y: 0 } }), ennemi: mk('ennemis', 'ennemi', { pos: { x: 6, y: 0 } }) };
      setBattle([mage, c1, ...ordre.map((id) => voisins[id as keyof typeof voisins])]);
      const sort = entreeDe('spells', 'attaques-en-chaine', catalogue)!;
      applyCast(banc.getState, banc.setState, PASSE, mage, [c1], sort, evaluateMissile(mage, c1, sort, cr(4), undefined, undefined, catalogue), true);
      draineCascade(banc.getState);
      return rebonds()[0];
    };
    expect([premier(['loin', 'allie', 'ennemi']), premier(['loin', 'ennemi', 'allie'])]).toEqual(['allie', 'ennemi']);
  });
});

describe('LDB 47 l.338 — un Projectile garanti rebondit comme le Sort lancé (MyEdO/game#5727)', () => {
  it('une file de mourants tombe jusqu’au Bonus de Force Mentale de rebonds, par le jet comme sans lui', () => {
    const tombes = (lancer: (mage: Combatant, cible: Combatant) => void): [string[], string[]] => {
      const mage = mk('groupe', 'mage');
      const file = [2, 3, 4, 5, 6].map((x) => mourant(`c${x}`, x));
      setBattle([mage, ...file]);
      lancer(mage, file[0]);
      draineCascade(banc.getState);
      return [rebonds(), file.filter((c) => c.wounds.current === 0).map((c) => c.id)];
    };
    const attendu = [['c3', 'c4', 'c5'], ['c2', 'c3', 'c4', 'c5']];
    expect(tombes((mage, cible) => lancerLaChaine(mage, cible))).toEqual(attendu);
    expect(tombes((mage, cible) => { applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: mage.id } }, spell: { id: 'attaques-en-chaine' }, target: { kind: 'entite', entityId: { id: cible.id } }, mode: 'forcerLaReussite' }]); })).toEqual(attendu);
  });
});
