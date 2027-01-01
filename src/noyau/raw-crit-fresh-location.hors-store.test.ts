import { hitLocationByShape } from '../engine/localisationDuCoup';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { draineCascade, tirerLesLocalisations, tirerLaSeverite } from './cascade.testkit';
import { critiquesDe } from '../engine/journal.testkit';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { reverseRoll } from '../engine/tests';
import { LOCALISATIONS_DE_COUP, type Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { drFixe } from '../engine/tests.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #80 — LDB 18 l.53/55 : un Coup Critique re-tire la Localisation (1d100 FRAIS, jamais l'inversion de
 * la touche), et les Dégâts non-Critiques sont recalculés à cette nouvelle Localisation. La mêlée le
 * faisait déjà (`woundsAtCritLocation` + `chosenCritLocation`) ; on FIGE ici les deux autres chemins
 * où la loc était « par dé inversé » : le Projectile magique (`evaluateMissile`) et le Critique de
 * défense opposée (`applyCoupCritiqueSec`).
 */
const mkTarget = (armour: Partial<Record<string, number>> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'T', name: 'Cible', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0, ...armour },
    skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
  })) as unknown as Combatant;

const caster = (): Combatant =>
  (blessuresSurLeProfil({
    id: 'C', name: 'Mage', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [], armour: {} as never,
    skills: [], talents: [], movement: 4, pos: { x: 0, y: 0 },
  })) as unknown as Combatant;

const missile = (): SpellData =>
  ({ id: idDeFixture('spell', 'dard'), type: 'spells', label: 'Dard', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', source: { book: 'LDB', page: 0 }, missile: true, damage: 8 });

const critCast: CastResult = { cast: true, roll: 50, target: 60, sl: drFixe(2), isCritical: true, isFumble: false };

describe('#80 Projectile magique — Dégâts recalculés à la Localisation fournie (evaluateMissile locOverride)', () => {
  it('locOverride → Localisation = override, Dégâts RÉ-ÉVALUÉS à cette loc (PA portés à cette loc)', () => {
    const tete = evaluateMissile(caster(), mkTarget({ tete: 4 }), missile(), critCast, 'tete');
    const corps = evaluateMissile(caster(), mkTarget({ tete: 4 }), missile(), critCast, 'corps');
    expect(tete.location).toBe('tete');
    expect(corps.location).toBe('corps');
    // Même coup, deux loc : la loc protégée (tête, 4 PA) encaisse exactement 4 Blessures de moins que le corps (0 PA).
    expect((corps.woundsLost ?? 0) - (tete.woundsLost ?? 0)).toBe(4);
  });

  it('sans override → Localisation = jet d’Incantation inversé (LDB 46, comportement inchangé)', () => {
    const r = evaluateMissile(caster(), mkTarget(), missile(), critCast);
    expect(r.location).toBe(hitLocationByShape(reverseRoll(critCast.roll), 'humanoide'));
  });
});

/** `h` seul en combat. */
const poser = (h: Combatant): void => {
  const battle = {
    combatants: [h], order: [h.id], baseOrder: [h.id], turn: 0, round: 1, action: null,
    selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, pendingCascade: null, pendingFateSave: null });
};

describe('#80 Critique de défense opposée — Localisation = 1d100 frais, décorrélée du jet (LDB 18 l.53)', () => {
  it('le d100 posé à la porte décide du lieu, quel que soit le jet opposé', () => {
    for (const jet of [11, 99]) for (const lieu of LOCALISATIONS_DE_COUP) {
      const h = mkTarget();
      poser(h);
      applyCoupCritiqueSec(banc.getState, banc.setState, h, jet, 'double', {}, [], undefined, instantaneAvantLeCoup(h));
      const genres = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCritiqueSansTouche' ? deDeLaLocalisation(lieu) : 1));
      expect(genres.filter((k) => k === 'localisationDuCritiqueSansTouche'), `${jet}, ${lieu}`).toHaveLength(1);
      const { combatants, log } = banc.getState().battle!;
      expect(combatants[0].criticalWounds).toBe(1);
      expect(critiquesDe(log.map((l) => l.entree)).map((c) => c.localisation), `${jet}`).toEqual([lieu]);
    }
  });
});

describe('#43.2 Critique de défense opposée — HÉROS blindé : étape de déviation (LDB 63 l.30)', () => {
  it('héros victime AVEC armure → pousse une étape `self` (choix Dévier/Subir), Critique différé', () => {
    const h = mkTarget({ tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 }); // id 'T', camp 'groupe'
    poser(h);
    applyCoupCritiqueSec(banc.getState, banc.setState, h, 11, 'double', {}, [], undefined, instantaneAvantLeCoup(h));
    tirerLesLocalisations(banc.getState);
    const dev = tirerLaSeverite(banc.getState).deviation;
    expect(dev?.mode).toBe('self'); // suspendu : choix Dévier/Subir
    expect(h.criticalWounds ?? 0).toBe(0); // Critique toujours différé à la résolution (non appliqué à ce stade)
  });
});
