import { resolution } from '../engine/resolution.testkit';
import { testDeclare } from '../engine/resolutionDActivite';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { jouerLaSemaine } from './semaineEnMer.testkit';
import { avecActiviteRecomposee, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { withBourseMoney } from '../engine/bourse';
import { activityById } from '../engine/activities';
import { travelActivitySpec } from '../engine/equipageDEtape';
import { activiteMer } from '../engine/activiteMer.testkit';
import { buildSeaGenericStep } from './seaActivities';
import { composeRollLabel, effectiveTarget, stepDetail } from './libellesDeJet';
import { libelleDuTeste } from './rollSeam';
import { type RollRequest } from './jetMonte';
import { testValue } from '../engine/skills';
import { modificateurDeDifficulte } from '../engine/types';
import type { Combatant } from '../engine/types';
import type { ModLine } from '../engine/combat';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDe } from '../engine/nom';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * LA PORTE des Activités en mer (#1262 V2 L5) — les étapes de `seaActivities.ts` naissent de
 * `monoStep`, la séquence s'ouvre par `openSequence`. Ce fichier mesure chaque champ de l'étape
 * mintée et la POSSESSION posée par le mint, sur des données RÉELLES (catalogue `activities.json`,
 * pré-tirés).
 */

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Somme des modificateurs NOMMÉS d'une ligne montée — ce que le mint a SORTI de la base. */
const sommeMods = (mods: ModLine[] | undefined): number => (mods ?? []).reduce((s, m) => s + m.value, 0);

function freshState() {
  seedBattleRng(7);
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    battle: null,
    travelPlan: null,
    travelRecap: null,
    pendingCascade: null,
    pendingRest: null,
    pendingSeaActivities: null,
    gameTime: 8 * 60,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() },
    journal: [],
  } as never);
}

describe('#1262 V2 L5 — les Activités en mer passent par la PORTE', () => {
  beforeEach(freshState);

  it('Cartographie — l’étape MINTÉE porte CHAQUE CHAMP attendu, et le porteur est le cartographe', () => {
    const [cartographe, autre] = get().party;
    (cartographe as Combatant).skills = [{ id: 'metier', spec: 'cartographe', advances: 20 } as never];
    (cartographe as Combatant).characteristics = { ...cartographe.characteristics, dexterite: 40 };
    // La planque est bornée par la bourse du cartographe (MDG 80 l.29).
    set({ party: get().party.map((h) => (h.id === cartographe.id ? withBourseMoney(h, { gold: 7, silver: 0, brass: 0 }, idsDeTest) : h)), pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } } as never);

    jouerLaSemaine(get, { [cartographe.id]: { activityId: 'cartographie', stashGold: 7 } });

    const casc = get().pendingCascade;
    expect(casc, 'la séquence des Activités doit être ouverte (surface M)').toBeTruthy();
    expect(casc!.purpose).toBe('seaActivities');
    const step = casc!.participants.find((s) => s.kind === 'merActiviteCarte')!;
    expect(step, 'l’étape de Cartographie doit être dans la séquence').toBeTruthy();

    // L'étape attendue, champ à champ.
    const hero = get().party.find((h) => h.id === cartographe.id)!;
    const test: RollRequest['test'] = { skill: { id: 'metier', spec: 'cartographe' } };
    const def = activityById('cartographie')!;
    const difficulty = testDeclare(def)!.difficulty;
    const attendu = {
      id: `merActiviteCarte-${hero.id}`, kind: 'merActiviteCarte', actorId: hero.id,
      label: composeRollLabel(hero, 'Cartographie', test), difficulty, rollLabel: 'Métier (Cartographe)',
      base: testValue(hero, { skill: { id: 'metier', spec: 'cartographe' } }), target: effectiveTarget(hero, test, difficulty).target,
      result: null, meta: { stashGold: 7, activityId: def.id },
    };

    // POSSESSION posée par le mint : le jeteur EST le cartographe, pas un autre héros du groupe.
    expect(step.actorId, 'possession de l’étape (`monoStep` la pose depuis `actor`)').toBe(cartographe.id);
    expect(step.actorId, 'possession détournée vers un autre héros du groupe').not.toBe(autre.id);

    expect(step.id).toBe(attendu.id);
    expect(step.kind).toBe(attendu.kind);
    expect(step.label).toBe(attendu.label);
    expect(step.rollLabel).toBe(attendu.rollLabel);
    expect(step.difficulty).toBe(attendu.difficulty);
    expect(step.result).toBe(attendu.result);
    expect(step.meta).toEqual(attendu.meta);
    expect(step.target).toBe(attendu.target);
    // La base NUE + ses modificateurs NOMMÉS valent la valeur de Test (invariant de `rollLine`).
    expect(step.base! + sommeMods(step.mods)).toBe(attendu.base);
    expect(step.base! + sommeMods(step.mods) + modificateurDeDifficulte(difficulty, '4e')).toBe(step.target);
  });

  /**
   * #1479 — LA SEMAINE EST **UNE** SÉQUENCE. L'émetteur POUSSE ses étapes, et `openSequence` dérive la
   * surface des porteurs (`surfaceDesEtapes`). Comportement mesuré ici : une étape résolue d'office tombe
   * DANS la fenêtre, où son bilan se lit — jamais dans un lot séparé qui ne s'affiche nulle part.
   */
  function deuxCartographes(): [Combatant, Combatant] {
    const [a, b] = get().party;
    for (const h of [a, b]) {
      (h as Combatant).skills = [{ id: 'metier', spec: 'cartographe', advances: 20 } as never];
      (h as Combatant).characteristics = { ...h.characteristics, dexterite: 40 };
    }
    return [a, b];
  }

  it('semaine MIXTE (un héros tenu, un héros conduit par l’IA) → UNE fenêtre qui porte les DEUX étapes, celle que personne ne tient déjà résolue DEDANS', () => {
    const [ia, tenu] = deuxCartographes(); // l'IA est en TÊTE : le curseur s'y pose d'abord
    set({
      party: get().party.map((h) => (h.id === ia.id ? { ...h, aiControlled: true } : h)),
      pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } },
    } as never);

    jouerLaSemaine(get, {
      [tenu.id]: { activityId: 'cartographie' },
      [ia.id]: { activityId: 'cartographie' },
    });

    const casc = get().pendingCascade;
    expect(casc, 'un seul héros tenu suffit à ouvrir la fenêtre de la semaine').toBeTruthy();
    expect(casc!.purpose).toBe('seaActivities');
    const etapes = casc!.participants.filter((s) => s.kind === 'merActiviteCarte');
    expect(etapes.map((s) => s.actorId).sort(), 'les DEUX Activités sont dans la MÊME séquence — aucun lot résolu à part')
      .toEqual([tenu.id, ia.id].sort());
    expect(etapes.find((s) => s.actorId === ia.id)!.result, 'personne ne la tient : son dé tombe DANS la fenêtre, visible au bilan').toBeTruthy();
    expect(etapes.find((s) => s.actorId === tenu.id)!.result, 'celle du joueur attend SON dé').toBeNull();
  });

  it('CONTRÔLE — semaine que PERSONNE ne tient : aucune fenêtre de `seaActivities` (la sonde discrimine)', () => {
    const [a, b] = deuxCartographes();
    set({
      party: get().party.map((h) => ({ ...h, aiControlled: true })),
      pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } },
    } as never);

    jouerLaSemaine(get, {
      [a.id]: { activityId: 'cartographie' },
      [b.id]: { activityId: 'cartographie' },
    });

    expect(get().pendingCascade?.purpose, 'tout est résolu d’office : rien à ouvrir').not.toBe('seaActivities');
  });

  /**
   * Chemin GÉNÉRIQUE (`merActiviteGenerique`) : AUCUNE Activité de contexte 'mer' ne l'emprunte
   * aujourd'hui (chaque entrée 'mer' d'`activities.json` a son travail de mer), mais la donnée est éditable au
   * Compendium. Le `def` étant un ARGUMENT du mint, il s'exerce avec une Activité 'mer' sans travail de mer
   * dérivée d'une entrée réelle d'`activities.json`, à DEUX compétences (le choix de la meilleure est exercé).
   */
  const MER = activiteMer({ id: 'releve-des-cotes', label: 'Relevé des côtes', resolution: resolution({ skill: { id: 'metier', spec: 'cartographe' }, difficulty: 'intermediaire', ou: [{ skill: { id: 'art', spec: 'cartographie' } }] }) });

  it('chemin GÉNÉRIQUE — le MINT rend la MÊME cible et la MÊME valeur que `travelActivitySpec`, et possède le héros', () => {
    const hero = get().party[0];
    const def = MER;
    const spec = travelActivitySpec(hero, def)!;
    expect(spec.target, 'le def choisi doit lancer un Test').not.toBeNull();

    const step = avecActiviteRecomposee(banc, def, () => buildSeaGenericStep(get, set, hero, def))!;
    expect(step, 'le mint doit rendre une étape (cible calculable)').toBeTruthy();
    expect(step.actorId).toBe(hero.id);
    expect(step.kind).toBe('merActiviteGenerique');
    expect(step.id).toBe(`merActiviteGenerique-${hero.id}`);
    expect([step.label, step.rollLabel]).toEqual([stepDetail(nomDe(hero), dataLabel(def.label)), libelleDuTeste(step.teste!, get().catalogue)]);
    expect(step.meta).toEqual({ activityId: def.id });
    expect(step.target).toBe(spec.target);
    expect(step.base! + sommeMods(step.mods)).toBe(spec.value);
  });

  /**
   * RÈGLE OPTIONNELLE « Tests >100 % » (LDB 12 l.77) : la borne de cible vient du SEUL constructeur
   * (`clampTarget`, `engine/tests.ts`, lu de `getTestPolicy`). Le mint et `travelActivitySpec`
   * (`engine/equipageDEtape.ts`) partent de la même cible brute (`cibleDuTest`) et la bornent par lui :
   * règle éteinte, plafond 99 des deux côtés ; règle active, le plafond se lève des deux côtés.
   */
  it('« Tests >100 % » — le mint et `travelActivitySpec` suivent la même policy de bornage', () => {
    const hero = get().party[0];
    (hero as Combatant).skills = [{ id: 'metier', spec: 'cartographe', advances: 200 } as never];
    (hero as Combatant).characteristics = { ...hero.characteristics, dexterite: 80 };
    set({ party: [...get().party] } as never);
    const cible = get().party[0];
    const def = MER;

    // Policy par DÉFAUT : plafond 99 des deux côtés.
    const eteint = avecActiviteRecomposee(banc, def, () => buildSeaGenericStep(get, set, cible, def))!;
    expect(eteint.target).toBe(travelActivitySpec(cible, def)!.target);
    expect(eteint.target).toBe(99);

    banc.recomposer(catalogueDuBanc({ 'test-plus-de-100': true }));
    const actif = avecActiviteRecomposee(banc, def, () => buildSeaGenericStep(get, set, cible, def))!;
    expect(actif.target, 'le plafond se lève avec la règle').toBeGreaterThan(99);
    expect(actif.target, 'la cible est la valeur PLEINE : 80 Dex + 200 avances, Difficulté intermédiaire (+0)').toBe(280);
    expect(actif.target).toBe(actif.base! + sommeMods(actif.mods) + modificateurDeDifficulte(testDeclare(def)!.difficulty, '4e'));
    expect(travelActivitySpec(cible, def)!.target, 'la même cible bornée par le constructeur').toBe(actif.target);
  });
});
