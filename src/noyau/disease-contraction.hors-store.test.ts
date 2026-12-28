import { elanFixe } from '../engine/elan.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openCombatEndCascade } from './combat/finDeCombat';
import { applyEffects, refusDOuvrirLeFlow } from './effets/effets';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { seedBattleRng } from './battleRng';
import { spawnEnemy } from './monde/spawn';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDeMaladie } from '../engine/journal.testkit';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { sourceDeLaGraine } from './rollSeam';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'a', label: 'A', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

function setBattle(combatants: Combatant[]) {
  banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as any });
}

/** Tests de fin de combat (maladie/Corruption) en flux cadence-aware : `openCombatEndCascade` collecte les
 *  étapes INFLUENÇABLES pour les héros conscients (cadence manuelle). On lance chaque étape puis on valide,
 *  jusqu'à fermeture (les conséquences mutent `c.diseases`/`c.corruption`). `finishCombatEnd` n'est pas
 *  requis hors victoire ; le writeback `party` n'est PAS testé ici (on lit les combattants du `battle`). */
function resolveCombatEnd(): void {
  openCombatEndCascade(banc.getState, banc.setState, 'victoire');
  for (let guard = 0; guard < 30; guard++) {
    const p = banc.getState().pendingCascade;
    if (!p?.combatEndBoundary) break;
    const cur = p.participants[p.cursor];
    // Les jets de bilan de combat sont des BANDES (#1117 L4) : on lance chaque RANGÉE ; une étape MONO
    // (upkeep différé non bandable) garde son lancer d'étape.
    if (cur?.participants) { for (const row of cur.participants) if (!row.result) banc.getState().jetLancer('cascadeEnBande', row.id); }
    else if (cur?.target != null && !cur.result) banc.getState().jetLancer('cascade', cur.id);
    banc.getState().jetValider('cascade');
  }
}

describe('Fin de combat — infection post-critique (LDB 20 l.90) & persistance des maladies', () => {
  beforeEach(() => { banc.setState({ mode: 'exploration', journal: [], pendingCascade: null }); });

  it('héros ayant subi un critique : Test de Résistance Très Facile (+60) — E 40 réussit → pas de maladie, flag consommé', () => {
    const combatant = hero({ id: 'a', tookCriticalThisFight: true }); // E 40 → cible ≥ 100 → réussite garantie
    setBattle([combatant]);
    banc.setState({ party: [hero({ id: 'a' })] });
    resolveCombatEnd();
    expect(combatant.diseases ?? []).toHaveLength(0);
    expect(combatant.tookCriticalThisFight).toBe(false); // consommé (idempotent)
  });

  it('héros E 30 ayant subi un critique : Test +60 raté → contracte une Infection Mineure (l.72)', () => {
    seedBattleRng(4); // 1er d100 = 93 > cible 90 (E 30 + 60) → échec garanti
    const combatant = hero({ id: 'a', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, tookCriticalThisFight: true });
    setBattle([combatant]);
    banc.setState({ party: [hero({ id: 'a' })] });
    resolveCombatEnd();
    expect(combatant.diseases?.some((d) => d.id === 'infection-mineure')).toBe(true);
  });

  it('blessure PANSÉE pendant le combat (Guérison/bandage) → pas d’Infection post-critique (LDB 18 l.298)', () => {
    seedBattleRng(4); // ce seed ferait ÉCHOUER le Test +60 (E 30) sans pansement
    const combatant = hero({ id: 'a', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, tookCriticalThisFight: true, woundDressed: true });
    setBattle([combatant]);
    banc.setState({ party: [hero({ id: 'a' })] });
    resolveCombatEnd();
    expect(combatant.diseases ?? []).toHaveLength(0); // pansé → aucune infection, aucune étape posée
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('une maladie déjà contractée survit à la fin du combat (aucun nouveau Test)', () => {
    const combatant = hero({ id: 'a', diseases: [contractDisease('infection-mineure', { incubation: enJours(2), duration: enJours(5) })!] });
    setBattle([combatant]);
    banc.setState({ party: [hero({ id: 'a' })] });
    resolveCombatEnd();
    expect(combatant.diseases?.map((d) => d.id)).toEqual(['infection-mineure']);
  });
});

describe('Fin de combat — règle « Utilisation des Maladies » (maladie-mode, LDB 20 l.35)', () => {
  beforeEach(() => { seedBattleRng(4); banc.setState({ mode: 'exploration', journal: [], pendingCascade: null }); });
  const e30 = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

  it("'off' : pas d'Infection Mineure post-critique, flag tookCriticalThisFight consommé", () => {
    reglerLaPartie('maladie-mode', 'off');
    const c = hero({ id: 'a', characteristics: e30, tookCriticalThisFight: true });
    setBattle([c]); banc.setState({ party: [hero({ id: 'a', characteristics: e30 })] });
    resolveCombatEnd();
    expect(c.diseases ?? []).toHaveLength(0);
    expect(c.tookCriticalThisFight).toBe(false);
  });

  it("'situational' : pas d'Infection Mineure post-critique (sautée comme en 'off')", () => {
    reglerLaPartie('maladie-mode', 'situational');
    const c = hero({ id: 'a', characteristics: e30, tookCriticalThisFight: true });
    setBattle([c]); banc.setState({ party: [hero({ id: 'a', characteristics: e30 })] });
    resolveCombatEnd();
    expect(c.diseases ?? []).toHaveLength(0);
  });

  it("'situational' : GARDE la Blessure Purulente d'un Trait Infecté (Skavens/Nurgle)", () => {
    reglerLaPartie('maladie-mode', 'situational');
    // Exposition unifiée (op exposeDisease) : Infecté → 'blessure-purulente' dans diseaseExposure.
    const c = hero({ id: 'a', characteristics: e30, diseaseExposure: [{ disease: 'blessure-purulente' }] });
    setBattle([c]); banc.setState({ party: [hero({ id: 'a', characteristics: e30 })] });
    resolveCombatEnd();
    expect(c.diseases?.some((d) => d.id === 'blessure-purulente')).toBe(true);
  });

  it("'off' : pas de Blessure Purulente + exposition purgée", () => {
    reglerLaPartie('maladie-mode', 'off');
    const c = hero({ id: 'a', characteristics: e30, diseaseExposure: [{ disease: 'blessure-purulente' }] });
    setBattle([c]); banc.setState({ party: [hero({ id: 'a', characteristics: e30 })] });
    resolveCombatEnd();
    expect(c.diseases ?? []).toHaveLength(0);
    expect(c.diseaseExposure).toBeUndefined();
  });
});

// #143 : le vrai prédicat RAW de la boucle de fin de combat est « suit les règles de Personnage »
// (LDB 18 l.5 « la plupart des Personnages » ; LDB 20 l.14/206 « Personnage »), pas `kind === 'heros'` —
// un ennemi MODÉLISÉ comme personnage (PNJ humain hostile, `followsCharacterRules`) fait ses Tests de
// fin de combat (maladie/Corruption) comme un héros ; une créature générique en reste exemptée.
describe('Fin de combat — prédicat personnage-vs-créature (#143, followsCharacterRules)', () => {
  beforeEach(() => { banc.setState({ mode: 'exploration', journal: [], pendingCascade: null }); });

  const e30 = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
  const enemy = (p: Partial<Combatant>): Combatant =>
    (blessuresSurLeProfil({
      id: 'e', label: 'E', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST,
      characteristics: e30,
      wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
      weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      ...p,
    }) as Combatant);

  it("un ennemi GÉNÉRIQUE (sans `followsCharacterRules`) n'a AUCUN Test de maladie de fin de combat, même après un critique", () => {
    seedBattleRng(4); // roll garanti raté si jamais testé (93 > toute cible raisonnable)
    const monster = enemy({ id: 'e', tookCriticalThisFight: true });
    setBattle([monster]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(monster.diseases ?? []).toHaveLength(0);
    expect(monster.tookCriticalThisFight).toBe(true); // jamais décidé → marqueur NON consommé (créature exemptée)
  });

  it('un ennemi PERSONNAGE (`followsCharacterRules: true`) contracte une Infection Mineure post-critique comme un héros (LDB 20 l.90)', () => {
    seedBattleRng(4); // 1er d100 = 93 > cible 90 (E 30 + 60) → échec garanti
    const npc = enemy({ id: 'e', followsCharacterRules: true, tookCriticalThisFight: true });
    setBattle([npc]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(npc.diseases?.some((d) => d.id === 'infection-mineure')).toBe(true);
    expect(npc.tookCriticalThisFight).toBe(false); // consommé (idempotent), comme un héros
  });

  it("un ennemi GÉNÉRIQUE exposé à la Corruption (créature affrontée corrompue) n'a AUCUN Test d'Exposition de fin de combat", () => {
    seedBattleRng(4);
    const corruptSource = enemy({ id: 'src', traits: [{ id: 'corruption', arg: 'mineure' }] });
    const monster = enemy({ id: 'e' });
    setBattle([corruptSource, monster]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(monster.corruption ?? 0).toBe(0);
  });

  it("un ennemi PERSONNAGE (`followsCharacterRules: true`) EST exposé à la Corruption de fin de combat comme un héros (LDB 19/85 p.338)", () => {
    seedBattleRng(4); // roll 93 > cible ~30 (Résistance Intermédiaire, E 30) → échec garanti → gain de Corruption
    const corruptSource = enemy({ id: 'src', traits: [{ id: 'corruption', arg: 'mineure' }] });
    const npc = enemy({ id: 'e', followsCharacterRules: true });
    setBattle([corruptSource, npc]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(npc.corruption ?? 0).toBeGreaterThan(0);
  });

  it('un allié à fiche porteur de Corruption (mineure) expose les héros, quel que soit son camp (LDB 19 l.27, l.41)', () => {
    seedBattleRng(4); // roll 93 > cible ~30 (Résistance Intermédiaire, E 30) → échec garanti → gain de Corruption
    const allieCorrompu = enemy({ id: 'allie', kind: 'heros', traits: [{ id: 'corruption', arg: 'mineure' }] });
    const heros = enemy({ id: 'h', kind: 'heros', porteurDeFiche: undefined });
    setBattle([allieCorrompu, heros]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(heros.corruption ?? 0).toBeGreaterThan(0);
  });
});

// #152 (suite #143) : le flag `followsCharacterRules` doit aussi profiter aux ennemis spawnés depuis
// le BESTIAIRE (`spawnEnemy`, réf de scène), pas seulement aux statblocs d'éditeur — sinon un
// Cultiste/Brigand/Voleur (PNJ humain hostile) posé par `ref` échapperait à ses Tests de Personnage.
describe('Fin de combat — #152 : bestiaire humain rétro-flagué (CreatureData.followsCharacterRules)', () => {
  beforeEach(() => { banc.setState({ mode: 'exploration', journal: [], pendingCascade: null }); });

  it('Cultiste (bestiaire, flagué) contracte une Infection Mineure post-critique comme un héros (LDB 20 l.90)', () => {
    seedBattleRng(4); // même graine que le #143 direct : E30 → 1er d100 93 > cible 90 → échec garanti
    const npc = spawnEnemy({ ref: 'cultiste' }, 'e', { x: 0, y: 0 }, sourceDeLaGraine);
    npc.tookCriticalThisFight = true;
    setBattle([npc]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(npc.diseases?.some((d) => d.id === 'infection-mineure')).toBe(true);
    expect(npc.tookCriticalThisFight).toBe(false); // consommé (idempotent), comme un héros
  });

  it('Orc (bestiaire, GÉNÉRIQUE non flagué) n’a AUCUN Test de maladie de fin de combat, même après un critique', () => {
    seedBattleRng(4);
    const npc = spawnEnemy({ ref: 'orc' }, 'e', { x: 0, y: 0 }, sourceDeLaGraine);
    npc.tookCriticalThisFight = true;
    setBattle([npc]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(npc.diseases ?? []).toHaveLength(0);
    expect(npc.tookCriticalThisFight).toBe(true); // jamais décidé → marqueur NON consommé (créature exemptée)
  });

  it('Cultiste (bestiaire, flagué) EST exposé à la Corruption de fin de combat comme un héros (LDB 19/85 p.338)', () => {
    seedBattleRng(4); // roll 93 > cible ~30 (Résistance Intermédiaire, E 30) → échec garanti → gain de Corruption
    const corruptSource = spawnEnemy({ ref: 'orc' }, 'src', { x: 0, y: 0 }, sourceDeLaGraine);
    corruptSource.traits = [{ id: 'corruption', arg: 'mineure' }];
    const npc = spawnEnemy({ ref: 'cultiste' }, 'e', { x: 0, y: 0 }, sourceDeLaGraine);
    setBattle([corruptSource, npc]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(npc.corruption ?? 0).toBeGreaterThan(0);
  });

  it('Orc (bestiaire, GÉNÉRIQUE non flagué) exposé à une créature corrompue n’a AUCUN Test de Corruption de fin de combat', () => {
    seedBattleRng(4);
    const corruptSource = spawnEnemy({ ref: 'orc' }, 'src', { x: 0, y: 0 }, sourceDeLaGraine);
    corruptSource.traits = [{ id: 'corruption', arg: 'mineure' }];
    const npc = spawnEnemy({ ref: 'orc' }, 'e', { x: 0, y: 0 }, sourceDeLaGraine);
    setBattle([corruptSource, npc]);
    banc.setState({ party: [] });
    resolveCombatEnd();
    expect(npc.corruption ?? 0).toBe(0);
  });
});

describe('Effet d’éditeur inflictDisease (LDB 20)', () => {
  beforeEach(() => { banc.setState({ battle: null, mode: 'exploration', journal: [] }); });

  it.each([
    { maladie: 'Fièvre grise', incubation: 17 },
    { maladie: 'Fièvre rouge', incubation: 43 },
  ])('contracte et nomme $maladie sous le catalogue reçu', ({ maladie, incubation }) => {
    const catalogue = catalogueDeTest({
      'maladies.json': [{
        id: 'fievre-du-banc', type: 'maladies', label: maladie, desc: 'Une fièvre.',
        source: { book: 'livre-du-banc', page: 1 }, contractDifficulty: 'intermediaire',
        incubation: { dice: { n: 0, sides: 0, plus: incubation }, unite: 'minutes' },
        duration: { dice: { n: 0, sides: 0, plus: 120 }, unite: 'minutes' },
        symptoms: [],
      }],
    });
    const get: Banc['getState'] = () => ({ ...banc.getState(), catalogue });
    const effet = { type: 'inflictDisease', disease: 'fievre-du-banc' } as const;
    const flow = { kind: 'effet', effet } as const;
    banc.setState({ party: [hero({ id: 'a' }), hero({ id: 'b' })] });

    expect(refusDOuvrirLeFlow(get(), flow)).toBeNull();
    applyEffects(get, banc.setState, [effet]);
    expect(get().party[0].diseases).toMatchObject([{ id: effet.disease, phase: 'incubation', minutesLeft: incubation }]);
    expect(get().party[1].diseases).toBeUndefined();
    expect(get().journal).toContainEqual(entreeDeMaladie('a', effet.disease, 'A'));
    expect(get().pendingCascade?.title).toBe(t('eff.titreDeMaladie', { disease: maladie }));
    expect(refusDOuvrirLeFlow(get(), flow)).toEqual({ motif: 'maladieDejaPortee', qui: nomDe(get().party[0]), maladie: { id: effet.disease } });

    applyEffects(get, banc.setState, [effet]);
    expect(get().party[0].diseases).toHaveLength(1);
  });

  it('un héros immunisé ne contracte rien : ni maladie, ni entrée, ni révélation (LDB 20 l.127-129)', () => {
    const catalogue = catalogueDeTest({
      'maladies.json': [{
        id: 'fievre-du-banc', type: 'maladies', label: 'Fièvre du banc', desc: 'Une fièvre.',
        source: { book: 'livre-du-banc', page: 1 }, contractDifficulty: 'intermediaire',
        incubation: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'minutes' },
        duration: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'minutes' },
        symptoms: [], apresGuerison: 'immunite',
      }],
    });
    const get: Banc['getState'] = () => ({ ...banc.getState(), catalogue });
    banc.setState({ party: [hero({ id: 'a', maladiesSurvecues: ['fievre-du-banc'] })] });
    applyEffects(get, banc.setState, [{ type: 'inflictDisease', disease: 'fievre-du-banc' }]);
    expect([get().party[0].diseases ?? [], get().journal, get().pendingCascade]).toEqual([[], [], null]);
  });
});
