import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyCriticalToTarget } from './combat/critique';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { critiquesDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { critiqueAuDe } from '../engine/critical.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** LDB 17 l.68 ; LDB 18 l.53 ; #1595 c.6226467544. */
const mk = (): Combatant =>
  (blessuresSurLeProfil({
    id: 'T', name: 'Cible', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
  })) as unknown as Combatant;

describe('applyCriticalToTarget — la Localisation fournie est utilisée verbatim (résolue en amont)', () => {
  it('localisation fournie → le Critique est résolu à cette localisation', () => {
    seedBattleRng(1);
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(mk(), 'tete', 0, log, () => {}, { get: banc.getState, prerolled: critiqueAuDe(mk(), 'tete', 20) });
    expect(critiquesDe(log).map((c) => c.localisation)).toEqual(['tete']);
  });

  it('un Critique est bien appliqué à la localisation donnée', () => {
    seedBattleRng(1);
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(mk(), 'corps', 0, log, () => {}, { get: banc.getState, prerolled: critiqueAuDe(mk(), 'corps', 20) });
    expect(critiquesDe(log).map((c) => c.localisation)).toEqual(['corps']);
  });
});

describe('applyCriticalToTarget — libellé de localisation adapté à la forme du corps (créatures)', () => {
  it('critique sur quadrupède → localisation « (Membre antérieur droit) », jamais « (Bras droit) » humanoïde', () => {
    seedBattleRng(1);
    const log: EntreeDuJournal[] = [];
    const t = mk();
    t.bodyShape = 'quadrupede';
    applyCriticalToTarget(t, 'brasD', 0, log, () => {}, { get: banc.getState, prerolled: critiqueAuDe(t, 'brasD', 20) });
    expect(critiquesDe(log).map((c) => c.forme), 'la forme du corps est gelée au tirage').toEqual(['quadrupede']);
    expect(log.some((l) => texteRedige(l).includes('(Membre antérieur droit)'))).toBe(true);
    expect(log.some((l) => texteRedige(l).includes('(Bras droit)'))).toBe(false);
  });
});
describe("réglage attack.localisationDuCritique — « Je ne faillirai pas ! » sous (B) (LDB 17 l.68 ; #1595 c.6226467544, c.6228496170 R1)", () => {
  beforeEach(() => {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    banc.setState({ battle: null, pendingCascade: null });
  });

  /** Le héros attaque une cible à `current` Blessures, `paBrasG` PA au Bras gauche et `autresPA` ailleurs, `chanceux` ou sous Mort subite ; la graine fait rater son jet. */
  function attaqueRatee(current: number, paBrasG = 0, autresPA = 0, chanceux = true) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 };
    H.resilience = 1;
    E.pos = { x: 11, y: 10 };
    poserLesBlessures(E, blessuresDeBase(30, current, E));
    E.armour = { tete: autresPA, brasG: paBrasG, brasD: autresPA, corps: autresPA, jambeG: autresPA, jambeD: autresPA };
    E.talents = chanceux ? [{ talentId: 'chanceux', times: 1 }] as never : []; // AA 45 l.45
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), movementUsed: 0, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    expect(attaqueEnCours(banc.getState())!.result!.hit, 'la graine fait rater le jet').toBe(false);
  }
  /** « Je ne faillirai pas ! » : le résultat choisi réussit sans double. */
  function forcer(valeur = 21) {
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', valeur, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.hit).toBe(true);
    expect(res.critical, 'aucun double : pas de Coup Critique au jet').toBe(false);
  }

  it("'aa', cible déjà à 0 (branche 1) : le choix est accepté et le Critique tombe à la Localisation choisie", () => {
    attaqueRatee(0);
    forcer();
    banc.getState().jetRegler('cascade', 'localisationDuCritique', 'jambeG', idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.critLocation).toBe('jambeG');
    banc.getState().jetValider('cascade');
    expect(res.location).toBe('jambeG');
  });

  it("'aa', passage à 0 (branche 2), résultat choisi 32 : le Critique tombe au Bras gauche, à ses PA, sans d100 choisi (R1 ; LDB 13 l.133)", () => {
    /** Le coup forcé à 32, `pa` PA au Bras gauche et 9 ailleurs, et la cible après le coup. */
    const coup = (pa: number) => {
      attaqueRatee(2, pa, 9);
      forcer(32);
      const E = banc.getState().battle!.combatants.find((c) => c.camp === 'ennemis')!;
      const res = attaqueEnCours(banc.getState())!.result!;
      expect(res.location, 'le jet inversé, 23, est le Bras gauche').toBe('brasG');
      banc.getState().jetRegler('cascade', 'localisationDuCritique', 'jambeG', idDeLAttaque(banc.getState()));
      expect(res.critLocation, 'aucun d100 de Localisation à choisir').toBeUndefined();
      banc.getState().jetValider('cascade');
      const critiques = critiquesDe((banc.getState().battle?.log ?? []).map((l) => l.entree));
      return { res, cible: E, critiques };
    };
    const nu = coup(0);
    expect(nu.res.woundsLost!, 'le coup suffit à passer à 0').toBeGreaterThanOrEqual(2);
    expect(nu.cible.wounds.current, 'la cible est tombée à 0').toBe(0);
    expect(nu.cible.criticalWounds, 'une seule Blessure critique (AA 45 l.21)').toBe(1);
    expect(nu.critiques).toHaveLength(1);
    expect(nu.critiques[0].localisation, 'le Critique tombe au Bras gauche').toBe('brasG');
    const arme = coup(3);
    expect(arme.res.woundsLost!, 'les PA lues sont celles du Bras gauche').toBeLessThan(nu.res.woundsLost!);
  });

  it('sans Résilience dépensée : aucun choix', () => {
    attaqueRatee(0);
    banc.getState().jetRegler('cascade', 'localisationDuCritique', 'jambeG', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result!.critLocation).toBeUndefined();
  });

  it('cible sous Mort subite, double forcé : aucun choix (LDB 18 l.44 ; AA 45 l.43 ; #1595 c.6219992594)', () => {
    attaqueRatee(20, 0, 0, false);
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 11, idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result!.critical, 'précondition : le double fait le Coup Critique au jet').toBe(true);
    banc.getState().jetRegler('cascade', 'localisationDuCritique', 'tete', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result!.critLocation).toBeUndefined();
  });
});
