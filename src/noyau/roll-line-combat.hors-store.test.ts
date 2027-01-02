import { reglerLeSoin, soinTenu } from './soin.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { inexplique } from './cascade.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { garanti } from '../lib/garanti';
import { rollStep } from './jetMonte';
import { rollLine, assertSeparabilite, SEPARABILITE, type RollLineCombat } from './ligneDeJet';
import { openCombatEndCascade, openContractionCascade } from './combat/finDeCombat';
import { openAttackCascade } from './combat/attaque';
import { resolveActGates } from './combat/turnHooks';
import { attackTestOf, combatBaseValue, combatValue } from '../engine/modeDeCombat';
import { combineMods } from '../engine/modificateursDAttaque';
import { type ModLine } from '../engine/combat';
import { combatTestPenalty, testStatePenalty, testStatePenaltyParts } from '../engine/porteeDUnTest';
import { testValue, testValueParts, skillBaseValue, rawCombatTestBase } from '../engine/skills';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { effectiveChar } from '../engine/characteristics';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { crewRoleValue } from '../engine/crewMorale';
import { clampTarget, exactDifficultyFromModifier, cibleDuTest, difficulteJouee, DIFFICULTY_LADDER, plafondDesMalus } from '../engine/tests';
import { rule } from '../engine/policy';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { RULE_REF } from '../engine/ruleRefs';
import { DIFFICULTE_PAR_DEFAUT, modificateurDeDifficulte, DIFFICULTY_NAMES, type Combatant, type Difficulty } from '../engine/types';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readCorpus, type CorpusFile } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { porteeDeGarde } from '../../scripts/guards/lib/couches.mjs';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { refDeRegle } from '../engine/reglesChiffrees';
import { ligneDe } from '../engine/modLine.testkit';
import { rangeeDuRole, forcerLeRole } from './equipageEnCombat.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Compétence de Navigation d'une Cogue (`propulsionsDuNavire`, MDG 60 l.8-9). */
const NAVIGATION = propulsionsDuNavire('cogue', undefined, 'maritime', catalogueDuProcessus())[0].competence;

/**
 * MONTEUR CANONIQUE — les sites de COMBAT (#1153 L1b). Chaque site migré est jugé sur DEUX grandeurs
 * indissociables, jamais relues du site :
 *  1. la CIBLE reste celle que `rollTest` jettera — RECALCULÉE ICI à la main depuis les jumelles du
 *     moteur (`combatValue`/`rawCombatTestBase` + `combatTestPenalty` + Difficulté, écrêtée par
 *     `clampTarget`) ;
 *  2. l'écart base→cible est INTÉGRALEMENT nommé (`inexplique === 0`) : plus une chip « autres ».
 * Chaque acteur PORTE un État (LDB 16) : sans lui, une base FONDUE se confondrait avec la valeur nue
 * et le test passerait sur un monteur faux.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Héros', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 40, force: 35, endurance: 40, initiative: 30, agilite: 30, dexterite: 32, intelligence: 40, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

/** État PORTÉ par toute fixture (LDB 16 : −10 par valeur) — c'est lui qui sépare la valeur NUE de la
 *  valeur jetée ; un acteur sain ne prouverait rien du canal. */
const ETAT = [{ id: 'empoisonne', value: 1 }] as never;

/** Effet ACTIF à `testMod` char-QUALIFIÉ : il vit DANS la valeur de combat (`combatValueModParts`) et
 *  PAS dans la pénalité d'États — c'est la composante qui distingue les deux canaux. */
const effetCT = [{ id: 'fx1', label: 'Mystracine', testModChar: 'capacite-de-tir', testMod: -10 }] as never;

const epee = { uid: 'w2', label: 'Épée', type: 'melee', damage: 4, qualities: [] } as never;

const arbalete = {
  uid: 'w1', label: 'Arbalète', type: 'distance', damage: 4, qualities: [], reload: 1, range: 60,
} as never;

function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: combatants.filter((c) => c.camp === 'groupe'),
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    },
    pendingCascade: null,
  } as never);
}

describe('Rechargement — Test de Projectiles de la porte du Test de groupe (LDB 62 l.333 ; LDB 16 l.86-101)', () => {
  it('cible = valeur du Test, États et effet char-qualifié compris ; l’écart base→cible intégralement nommé', () => {
    const tireur = hero({
      id: 'tir', label: 'Tireur', conditions: ETAT, activeEffects: effetCT,
      skills: [{ id: 'projectiles', advances: 20, characteristic: 'capacite-de-tir' }] as never,
      weapons: [arbalete],
    });
    setBattle([tireur], 'tir');

    // ORACLE recalculé à la main depuis les jumelles du moteur (jamais relu du site).
    const sujet = attackTestOf(tireur, tireur.weapons[0], 'distance', { cat: get().catalogue });
    const valeur = testValue(tireur, sujet);
    const sain = testValue({ ...tireur, conditions: [], activeEffects: [] }, sujet);
    expect(valeur, 'l’État et l’effet char-qualifié comptent au Test — sinon le test ne prouve rien').toBe(sain - 20);

    get().rechargerLArme();
    const e = garanti(etapeDuGenre(get, 'recharge'), 'recharge', 'étape');
    expect(e.target).toBe(clampTarget(cibleDuTest(valeur + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(inexplique(e), 'aucune chip « autres »').toBe(0);
  });
});

describe('Main ensanglantée (`testerLaMain`) — cible montée sur la valeur de Test', () => {
  it('le gate de Dextérité se jette sur sa valeur de Test (`testValue`, États compris, LDB 16 l.125), cible = valeur + Accessible', () => {
    const brute = hero({ id: 'br', label: 'Brute', conditions: ETAT, handGates: [{ main: 'main', tantQue: 'hemorragique' }] as never, weapons: [] });
    setBattle([brute], 'br');
    const dex = testValue(brute, { characteristic: 'dexterite' });
    expect(dex, 'l’État sépare la Dextérité nue de la valeur jetée').toBeLessThan(effectiveChar(brute, 'dexterite'));

    openAttackCascade(get, set, { attackerId: 'br', targetId: 'br', location: null, result: null } as never, fixtureText('Attaquer'), 'action/attaquer');
    const e = garanti(etapeDuGenre(get, 'mainEnsanglantee'), 'mainEnsanglantee', 'étape');
    expect((e.base ?? 0) + (e.mods ?? []).reduce((n, m) => n + m.value, 0)).toBe(dex);
    expect(e.target).toBe(clampTarget(cibleDuTest(dex + modificateurDeDifficulte('accessible', '4e'))).target);
    expect(inexplique(e), 'aucun écart muet').toBe(0);
  });
});

describe('Guérison en combat — canal HORS COMBAT (`testValue`), inchangé', () => {
  it('cible = testValue + Difficulté, et le changement de mode la re-monte à l’identique', () => {
    const doc = hero({
      id: 'doc', label: 'Doc', conditions: ETAT,
      skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as never,
    });
    const blesse = hero({ id: 'bl', label: 'Blessé', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }] as never, pos: { x: 2, y: 1 } });
    setBattle([doc, blesse], 'doc');

    const v = testValue(doc, { skill: { id: 'guerison' } });
    const nue = skillBaseValue(doc, { skill: { id: 'guerison' } });
    expect(v, 'l’État sépare la nue de la valeur jetée').toBeLessThan(nue);

    banc.setState({ battle: { ...get().battle!, action: 'soins' } }); // le Soin se commet depuis son mode armé (`HEAL_MODE`)
    get().ouvrirLaGuerison('bl');
    const ph = soinTenu(get())!;
    expect(ph.target).toBe(clampTarget(cibleDuTest(v + modificateurDeDifficulte(ph.difficulty, '4e'))).target);

    reglerLeSoin(banc, 'acte', 'hemorragique');
    const ph2 = soinTenu(get())!;
    expect(ph2.target).toBe(clampTarget(cibleDuTest(v + modificateurDeDifficulte(ph2.difficulty, '4e'))).target);

    const ligne = rollLine({ actor: doc, test: { skill: { id: 'guerison' } }, difficulty: ph2.difficulty, valeur: ph2.skillValue });
    expect(ligne.base).toBe(nue);
    expect(inexplique({ ...ligne, difficulty: ph2.difficulty })).toBe(0);
  });
});

describe('Fin de rencontre (combat/finDeCombat) — Contraction et Corruption', () => {
  it('Contraction hors combat (`openContractionCascade`) : base NUE, Hémorragique −10 à résister à l’Infection mineure (LDB 16 l.105)', () => {
    const patient = hero({
      id: 'pa', label: 'Patient', conditions: [{ id: 'hemorragique', value: 1 }] as never,
      skills: [{ id: 'resistance', advances: 10, characteristic: 'endurance' }] as never,
      activeEffects: [
        { label: 'Effet d’Endurance', bonus: 0, duration: { scale: 'permanent' }, testModChar: 'endurance', testMod: 3 },
        { label: 'Effet contre l’infection', bonus: 0, duration: { scale: 'permanent' }, diseaseTestMod: { diseases: ['infection-mineure'], amount: 7 } },
      ],
    });
    banc.setState({ party: [patient], battle: null, pendingCascade: null } as never);
    const resVal = effectiveChar(patient, 'endurance') + 10;
    const diff: Difficulty = 'difficile';

    openContractionCascade(get, set, patient, 'infection-mineure', diff, fixtureText('Infection'));
    // #1117 L4 : bande d'UN porteur — l'arithmétique du jet vit sur la RANGÉE.
    const row = get().pendingCascade!.participants[0].participants![0];
    expect(row.base).toBe(resVal);
    expect(row.target).toBe(clampTarget(cibleDuTest(resVal + modificateurDeDifficulte(diff, '4e') - 10 + 3 + 7)).target);
    expect(row.mods?.map(({ label, value }) => [label, value])).toEqual([
      ['Hémorragique', -10], ['Effet d’Endurance', 3], ['Effet contre l’infection', 7],
    ]);
    expect(inexplique(row), 'aucune chip « autres »').toBe(0);
  });

  it.each(['courante-de-test', 'flux-de-test'])('Contraction de %s : Endurance Facile (LDB 20 l.41, l.62)', (disease) => {
    const patient = hero({ skills: [{ id: 'resistance', advances: 17, characteristic: 'endurance' }] as never });
    banc.setState({ party: [patient], battle: null, pendingCascade: null });

    openContractionCascade(get, set, patient, disease, 'facile', fixtureText('Contraction'));

    const [row] = get().pendingCascade!.participants[0].participants!;
    expect(row).toMatchObject({ base: 40, target: 80, label: 'Endurance', menace: 'maladie' });
  });

  it('Cascade de fin de combat : Contraction ET Corruption portent la pénalité de COMBAT en chips NOMMÉES', () => {
    const survivant = hero({
      id: 'sv', label: 'Survivant', conditions: ETAT, tookCriticalThisFight: true,
      skills: [{ id: 'resistance', advances: 10, characteristic: 'endurance' }] as never,
    } as never);
    const bete = hero({ id: 'be', label: 'Bête', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, dead: true, traits: [{ id: 'corruption', arg: 'mineure' }] } as never);
    setBattle([survivant, bete], 'sv');
    survivant.diseaseExposure = [{ disease: 'courante-de-test', difficulty: 'intermediaire' }] as never;

    openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
    const steps = get().pendingCascade?.participants ?? [];
    const penalite = combatTestPenalty(survivant);
    expect(penalite, 'l’État doit peser sur les Tests de COMBAT — sinon la fixture ne prouve rien').toBeLessThan(0);

    const maladies = steps.filter((s) => s.kind === 'maladieDeFinDeCombat').map((s) => s.participants![0]);
    expect(maladies).toMatchObject([
      { id: 'sv', base: 50, label: 'Résistance', menace: 'maladie' },
      { id: 'sv', base: 40, label: 'Endurance', menace: 'maladie' },
    ]);
    for (const maladie of maladies) {
      expect(maladie.target).toBe(clampTarget(cibleDuTest(maladie.base! + modificateurDeDifficulte(maladie.difficulty!, '4e') + penalite)).target);
      expect(inexplique(maladie), 'la pénalité de combat est NOMMÉE, pas « autres »').toBe(0);
    }
    const corruption = steps.find((s) => s.kind === 'expositionALaCorruption')?.participants?.find((r) => r.id === 'sv');
    if (corruption) {
      expect(corruption.base, 'base = Niveau de Compétence NU (l’État sort en chip)').toBe(skillBaseValue(survivant, { skill: { id: 'resistance' } }));
      expect(corruption.target, 'pénalité de combat comptée UNE fois').toBe(clampTarget(cibleDuTest(rawCombatTestBase(survivant, { skill: { id: 'resistance' } }) + modificateurDeDifficulte('intermediaire', '4e') + penalite)).target);
      expect(inexplique(corruption)).toBe(0);
    }
    // Les DEUX familles de BANDE doivent être produites, chacune avec la rangée du survivant (#1117 L4).
    // La fixture porte les DEUX entrées de Contraction (Blessure critique + exposition) : deux bandes.
    expect(steps.map((s) => s.kind), 'les DEUX familles de bande doivent être produites')
      .toEqual(['maladieDeFinDeCombat', 'maladieDeFinDeCombat', 'expositionALaCorruption']);
    expect(corruption?.id).toBe('sv');
  });
});

describe('Gate d’Action par Round (combat/turnHooks) — canal COMBAT « Test »', () => {
  it('base = valeur de Test de combat BRUTE, la pénalité d’États est comptée UNE fois et nommée', () => {
    const porteur = hero({
      id: 'po', label: 'Porteur', conditions: ETAT,
      activeEffects: [{ id: 'racine', label: 'Racine de mandragore', source: { kind: 'objet', id: 'racine-de-mandragore' }, testDAgir: { test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } } }] as never,
    });
    setBattle([porteur], 'po');

    const brut = rawCombatTestBase(porteur, { characteristic: 'force-mentale' });
    const penalite = combatTestPenalty(porteur);
    expect(penalite).toBeLessThan(0);
    expect(brut, 'la valeur BRUTE ne contient PAS la pénalité hors combat (sinon double compte)')
      .toBe(testValue(porteur, { characteristic: 'force-mentale' }) - testStatePenalty(porteur, undefined));

    resolveActGates(get, set, porteur);
    const step = (get().pendingCascade?.participants ?? []).find((s) => s.kind === 'testDAgir')!;
    expect(step.target).toBe(clampTarget(cibleDuTest(brut + modificateurDeDifficulte('intermediaire', '4e') + penalite)).target);
    expect(step.base, 'base = Caractéristique NUE, tout le reste est en chips').toBe(effectiveChar(porteur, 'force-mentale'));
    expect(inexplique(step), 'aucune chip « autres »').toBe(0);
  });
});

describe('Résilience d’un contributeur d’équipage — cible INCHANGÉE', () => {
  it('cible = valeur du rôle + Difficulté (cumul : 2 crans plus dur), écrêtée comme `rollTest`', () => {
    const marin = hero({
      id: 'ma', label: 'Marin', conditions: ETAT, resilience: 2,
      skills: [{ id: 'voile', spec: 'cogue', advances: 15, characteristic: 'agilite' }] as never,
    });
    const role = entreeDe('crewRoles', 'timonier', catalogueDuProcessus())!;
    const v = crewRoleValue(marin, role, NAVIGATION).value!;

    setBattle([marin], 'ma');
    const forcer = (cumul: boolean) => forcerLeRole(banc, rangeeDuRole(get, marin, 'timonier', { cumul })).result!;
    expect(forcer(false).target).toBe(clampTarget(cibleDuTest(v + modificateurDeDifficulte('intermediaire', '4e'))).target);
    const cumule = forcer(true);
    expect(cumule.target).toBeLessThan(v);
    expect(inexplique({ base: v, target: cumule.target, mods: [{ label: 'Manque de bras', value: cumule.target! - v, famille: 'jet' }] })).toBe(0);
  });

  it('ÉCRÊTAGE aux bornes : une valeur de rôle à 110 force un DR 9 (cible 99)', () => {
    // Un jet FORCÉ par la Résilience vise la MÊME cible qu'un jet roulé : `clampTarget`
    // (`engine/tests.ts`) la borne à `targetMax`, et le DR se compte sur cette cible (LDB 12 l.92).
    // `targetMax` vaut 99 tant que la règle optionnelle « Tests supérieurs à 100 % »
    // (LDB 12 l.73-77, `test-plus-de-100`) est inactive — c'est le régime par défaut mesuré ici.
    const barreur = hero({
      id: 'ba', label: 'Barreur', conditions: ETAT, resilience: 1,
      characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 40, force: 35, endurance: 40, initiative: 30, agilite: 105, dexterite: 32, intelligence: 40, 'force-mentale': 35, sociabilite: 30 },
      skills: [{ id: 'voile', spec: 'cogue', advances: 15, characteristic: 'agilite' }] as never,
    });
    const role = entreeDe('crewRoles', 'timonier', catalogueDuProcessus())!;
    expect(crewRoleValue(barreur, role, NAVIGATION).value, 'la fixture doit VRAIMENT franchir le plafond').toBe(110);

    setBattle([barreur], 'ba');
    const forcee = forcerLeRole(banc, rangeeDuRole(get, barreur, 'timonier')).result!;
    expect(forcee.target, 'plafond 99 — la même cible que celle du jet roulé').toBe(99);
    expect(forcee.sl, 'DR 9 : les dizaines de la cible ÉCRÊTÉE (99) moins celles du dé forcé').toBe(9);
  });
});

describe('ORACLE du canal combat — balayage EXHAUSTIF (#1153 L1b, sonde promue)', () => {
  /** Les composantes d'États sortent EN TÊTE de `testValueParts` — invariant POSITIONNEL dont dépend
   *  le `.slice()` de `partsHorsEtats` (`rollSeam.ts`). S'il tombait, le canal « Test de combat »
   *  retirerait les mauvaises lignes et l'oracle THROW ; ce test le dit AVANT, à l'endroit du fait. */
  it('les parts d’ÉTAT sont EN TÊTE de `testValueParts` (le découpage positionnel en dépend)', () => {
    const charge = hero({
      id: 'ch', label: 'Chargé', conditions: [{ id: 'empoisonne', value: 2 }] as never,
      skills: [{ id: 'natation', advances: 20, characteristic: 'force' }] as never,
      activeEffects: [{ id: 'malchance', label: 'Malédiction de malchance', testMod: -10 },
        // Part NON-État (mod de Test char-qualifié) : sans elle, l'ordre ne serait pas OBSERVABLE.
        { id: 'vigueur', label: 'Vigueur', testModChar: 'force', testMod: 10 }] as never,
    });
    const etats = testStatePenaltyParts(charge, { id: 'natation' }).filter((p) => p.value !== 0);
    const toutes = testValueParts(charge, { skill: { id: 'natation' } });
    expect(etats.length, 'la fixture doit produire des parts d’État').toBeGreaterThan(0);
    expect(toutes.length).toBeGreaterThanOrEqual(etats.length);
    expect(toutes.slice(0, etats.length)).toEqual(etats);
  });

  it('224 combinaisons (canal × État × effet × profil) : ZÉRO reconstruction en échec', () => {
    const CANAUX: { combat: RollLineCombat; test?: SujetDuJet }[] = [
      { combat: { kind: 'melee' } },
      { combat: { kind: 'melee', weapon: epee } },
      { combat: { kind: 'distance' } },
      { combat: { kind: 'distance', weapon: arbalete } },
      { combat: { kind: 'test' }, test: { characteristic: 'force-mentale' } },
      { combat: { kind: 'test' }, test: { characteristic: 'dexterite' } },
      { combat: { kind: 'test' }, test: { skill: { id: 'resistance' } } },
    ];
    const ETATS = [[], [{ id: 'empoisonne', value: 1 }], [{ id: 'empoisonne', value: 2 }], [{ id: 'sonne', value: 1 }]];
    const EFFETS = [
      [],
      [{ id: 'e1', label: 'Mystracine', testModChar: 'capacite-de-tir', testMod: -10 }],
      // Couple char-QUALIFIÉ : une ligne pour la mêlée, une pour le canal « Test de combat » (FM) — c'est
      // le seul jeu qui produit une part NON-État à côté d'une part d'État (le découpage positionnel s'y joue).
      [{ id: 'e2', label: 'Bénédiction', testModChar: 'capacite-de-combat', testMod: 10 },
        { id: 'e2b', label: 'Ferveur', testModChar: 'force-mentale', testMod: -10 }],
      [{ id: 'e3', label: 'Malédiction de malchance', testMod: -20 }],
    ];
    const PROFILS = [
      [],
      [{ id: 'projectiles', advances: 20, characteristic: 'capacite-de-tir' },
        { id: 'corps-a-corps', advances: 15, characteristic: 'capacite-de-combat' },
        { id: 'resistance', advances: 10, characteristic: 'endurance' }],
    ];

    const ko: string[] = [];
    let cas = 0;
    for (const c of CANAUX) {
      for (const [ie, etat] of ETATS.entries()) {
        for (const [ix, fx] of EFFETS.entries()) {
          for (const [ip, sk] of PROFILS.entries()) {
            cas += 1;
            const a = hero({ id: 'x', label: 'X', conditions: etat as never, activeEffects: fx as never, skills: sk as never, weapons: [arbalete, epee] });
            const nom = `${c.combat.kind}${'weapon' in c.combat && c.combat.weapon ? '+arme' : ''}/état${ie}/fx${ix}/profil${ip}`;
            try {
              // (1) valeur DÉRIVÉE par le canal, (2) MÊME valeur FOURNIE par l'appelant : les deux
              // passent par l'oracle, et doivent donner la MÊME ligne.
              const derive = rollLine({ actor: a, ...(c.test ? { test: c.test } : {}), difficulty: 'intermediaire', combat: c.combat });
              const valeur = derive.base + derive.mods.reduce((s, m) => s + m.value, 0);
              const fournie = rollLine({ actor: a, ...(c.test ? { test: c.test } : {}), difficulty: 'intermediaire', combat: c.combat, valeur });
              if (fournie.base !== derive.base) ko.push(`${nom} : base fournie ${fournie.base} ≠ dérivée ${derive.base}`);
              if (fournie.target !== derive.target) ko.push(`${nom} : cible fournie ${fournie.target} ≠ dérivée ${derive.target}`);
              // ORACLE : la ligne se réduit EXACTEMENT à la formule moteur du canal.
              const attendu = c.combat.kind === 'test'
                ? rawCombatTestBase(a, c.test ?? {}) + combatTestPenalty(a)
                : combatValue(a, c.combat.kind, c.combat.weapon);
              if (valeur !== attendu) ko.push(`${nom} : ${valeur} ≠ formule moteur ${attendu}`);
              const nue = c.combat.kind === 'test'
                ? skillBaseValue(a, c.test ?? {})
                : combatBaseValue(a, c.combat.kind, c.combat.weapon, { cat: get().catalogue });
              if (derive.base !== nue) ko.push(`${nom} : base ${derive.base} ≠ valeur NUE ${nue}`);
              if (inexplique({ ...derive, difficulty: 'intermediaire' }) !== 0) ko.push(`${nom} : écart muet`);
            } catch (e) {
              ko.push(`${nom} : THROW ${(e as Error).message.slice(0, 80)}`);
            }
          }
        }
      }
    }
    expect(cas, 'le balayage doit couvrir les 224 combinaisons annoncées').toBe(224);
    expect(ko, `Reconstructions en échec :\n${ko.join('\n')}`).toEqual([]);
  });

  it('`sense` transite des DEUX côtés du canal « Test de combat » — aucun THROW, ligne exacte', () => {
    // Le canal dérive sa valeur d'un côté et ses composantes de l'autre : si `sense` n'entrait que
    // dans l'un des deux, un Test sense-scopé (Surdité, LDB 18) ferait diverger les deux et l'oracle
    // refuserait un site pourtant juste.
    const sourd = hero({
      id: 'so', label: 'Sourd', conditions: ETAT,
      skills: [{ id: 'perception', advances: 20, characteristic: 'initiative' }] as never,
    });
    const ligne = rollLine({ actor: sourd, test: { skill: { id: 'perception' }, sense: 'ouie' }, difficulty: 'intermediaire', combat: { kind: 'test' } });
    expect(ligne.base).toBe(skillBaseValue(sourd, { skill: { id: 'perception' } }));
    expect(inexplique({ ...ligne, difficulty: 'intermediaire' })).toBe(0);
  });
});

describe('SONDES PROMUES (#1153 L1b) — ce que le monteur NE fait PAS encore', () => {
  it('l’oracle du monteur REFUSE le canal hors combat sur une valeur de COMBAT', () => {
    const tireur = hero({
      id: 'tir', label: 'Tireur', conditions: ETAT, activeEffects: effetCT,
      skills: [{ id: 'projectiles', advances: 20, characteristic: 'capacite-de-tir' }] as never,
      weapons: [arbalete],
    });
    const valeur = combatValue(tireur, 'distance', tireur.weapons[0]);
    // Canal HORS COMBAT sur une valeur de combat : la reconstruction rate — en DEV, elle THROW.
    expect(() => rollLine({ actor: tireur, test: { characteristic: 'capacite-de-tir' }, difficulty: 'intermediaire', valeur }))
      .toThrow(/ne se reconstruit pas/);
    // MÊME valeur par son canal : la ligne se monte et s'explique intégralement.
    const ligne = rollLine({ actor: tireur, difficulty: 'intermediaire', valeur, combat: { kind: 'distance', weapon: tireur.weapons[0] } });
    expect(ligne.base).toBe(combatBaseValue(tireur, 'distance', tireur.weapons[0], { cat: get().catalogue }));
    expect(inexplique({ ...ligne, difficulty: 'intermediaire' })).toBe(0);
  });

  /**
   * MATRICE du mode plafonné (`LDB 14 l.89-94`) — les six régimes de la règle, jugés sur TROIS
   * grandeurs : la cible que le combat applique, la DIFFICULTÉ que la ligne annonce, et l'écart
   * base→cible intégralement nommé. Les plafonds sont lus de la POLICY
   * (`combat-plafond-bonus-difficulte`, `plafondDesMalus`), jamais écrits en dur : un jeu de
   * valeurs maison doit faire bouger l'attendu avec le moteur.
   *
   * DEUX formes d'annonce, une seule règle : `palier` = un CRAN de la table que les circonstances
   * composent exactement (RAW : « le Test devient simplement Très Difficile (-30) ») ; `combine` =
   * leur modificateur RÉEL quand il ne tombe sur aucun cran (l'échelle n'en nomme pas ; l'affichage
   * en fait « Combinée (+30) »). Dans les DEUX cas les circonstances quittent les chips et la
   * composition est portée par la Difficulté. Sans circonstance : rien à composer.
   */
  const capB = rule('combat-plafond-bonus-difficulte') as number;
  const capM = plafondDesMalus(catalogueDuProcessus());
  const MATRICE: { nom: string; mods: ModLine[]; attendu: number; mord: boolean; palier?: Difficulty; combine?: number }[] = [
    { nom: 'aucun plafond ne mord (un mod au jet, une circonstance)', mods: [{ label: 'Sonné', value: -10, famille: 'jet' }, { label: 'À Terre', value: 20, famille: 'circonstance' }], attendu: 10, mord: false, palier: 'accessible' },
    { nom: 'MALUS de CIRCONSTANCES mordant (Σ −60)', mods: [{ label: 'Brouillard', value: -20, famille: 'circonstance' }, { label: 'Localisation visée', value: -20, famille: 'circonstance' }, { label: 'Main secondaire', value: -20, famille: 'circonstance' }], attendu: -capM, mord: true, palier: 'impossible' },
    { nom: 'ÉTATS du JETEUR : la somme est SÈCHE, aucun plafond (Σ −50, `LDB 16 l.11`)', mods: [{ label: 'Sonné', value: -10, famille: 'jet' }, { label: 'Aveuglé', value: -20, famille: 'jet' }, { label: 'Empêtré', value: -20, famille: 'jet' }], attendu: -50, mord: false },
    { nom: 'BONUS mordant (Σ +80)', mods: [{ label: 'Viser', value: 40, famille: 'circonstance' }, { label: 'À Terre', value: 40, famille: 'circonstance' }], attendu: capB, mord: true, palier: 'tresFacile' },
    { nom: 'BONUS ET MALUS de circonstances mordants (les deux sommes plafonnent, puis s’ajoutent)', mods: [{ label: 'Viser', value: 40, famille: 'circonstance' }, { label: 'À Terre', value: 40, famille: 'circonstance' }, { label: 'Brouillard', value: -20, famille: 'circonstance' }, { label: 'Main secondaire', value: -20, famille: 'circonstance' }, { label: 'Obscurité', value: -20, famille: 'circonstance' }], attendu: capB - capM, mord: true, combine: capB - capM },
    { nom: 'AVANTAGE hors plafond, circonstances mordantes à côté', mods: [{ label: 'Avantage', value: 70, famille: 'jet' }, { label: 'Brouillard', value: -20, famille: 'circonstance' }, { label: 'Obscurité', value: -20, famille: 'circonstance' }, { label: 'Main secondaire', value: -20, famille: 'circonstance' }], attendu: 70 - capM, mord: true, palier: 'impossible' },
    { nom: 'AVANTAGE SEUL : rien à plafonner malgré une somme > +60', mods: [{ label: 'Avantage', value: 70, famille: 'jet' }], attendu: 70, mord: false },
  ];

  it('les Difficultés extrêmes se choisissent d’une seule règle : paliers joués et plafond des malus combinés (EDO 81 l.55-64)', () => {
    const livre = livreDe(get().catalogue);
    const sous = (active: boolean) => catalogueDeTest({ ...livre, regles: { ...livre.regles, 'difficultes-extremes': active } });
    const brume: ModLine[] = [{ label: 'Brouillard', value: -40, famille: 'circonstance' }, { label: 'Obscurité', value: -20, famille: 'circonstance' }];
    const jouees = (active: boolean) => {
      const cat = sous(active);
      const annonce = (difficulty: Difficulty) => { const l = rollLine({ difficulty, valeur: 70 }, cat); return [l.difficulty, l.target]; };
      return [annonce('impossible'), annonce('presqueImpossible'), annonce('tresDifficile'), rollLine({ difficulty: 'intermediaire', valeur: 70, surLaCible: brume, plafond: 'difficultes' }, cat).target, difficulteJouee('facile', cat)];
    };
    expect(jouees(true)).toEqual([['impossible', 20], ['presqueImpossible', 30], ['tresDifficile', 40], 20, 'facile']);
    expect(jouees(false)).toEqual([['tresDifficile', 40], ['tresDifficile', 40], ['tresDifficile', 40], 40, 'facile']);
  });

  it.each(MATRICE)('MODE PLAFONNÉ — $nom', ({ mods, attendu, mord, palier, combine }) => {
    const somme = mods.reduce((s, m) => s + m.value, 0);
    expect(combineMods(mods), 'la matrice doit décrire la combinaison RÉELLE du moteur').toBe(attendu);
    expect(attendu !== somme, 'le régime annoncé (mordant ou non) doit être celui que le moteur produit').toBe(mord);

    const l = rollLine({ difficulty: 'intermediaire', valeur: 60, surLaCible: mods, plafond: 'difficultes' });
    expect(l.target).toBe(clampTarget(cibleDuTest(60 + attendu)).target);
    expect(l.difficulty, 'la Difficulté annoncée par la ligne').toBe(palier ?? DIFFICULTE_PAR_DEFAUT);
    expect(l.difficultyCombined, 'le modificateur COMBINÉ ne paraît que hors des crans').toBe(combine);
    if (palier || combine != null) {
      // Difficulté COMPOSÉE : les circonstances (et l'écart du plafond) la font — elles quittent les
      // chips, et leur somme EST la valeur annoncée (le cran, ou le combiné).
      const parts = l.difficultyParts ?? [];
      expect(parts.reduce((s, m) => s + m.value, 0)).toBe(palier ? modificateurDeDifficulte(palier, '4e') : combine);
      expect(parts).toEqual(expect.arrayContaining(mods.filter((m) => m.famille === 'circonstance')));
      expect(l.mods.some((m) => m.famille === 'circonstance'), 'aucune circonstance restée en chip').toBe(false);
      expect(l.mods).toEqual(mods.filter((m) => m.famille !== 'circonstance'));
      if (mord) expect(ligneDe(parts, RULE_REF['combiner-les-difficultes'])?.value).toBe(attendu - somme);
    } else {
      // Aucune circonstance à composer : la ligne garde sa Difficulté et TOUT se lit en chips.
      expect(l.difficultyParts).toBeUndefined();
      expect(ligneDe(l.mods, RULE_REF['combiner-les-difficultes']), 'aucune chip décorative quand rien n’est amputé').toBeUndefined();
    }
    expect(inexplique({ ...l }), 'aucune chip « autres »').toBe(0);

    // HORS mode : la somme reste BRUTE et AUCUNE composition ne se fait — le plafond (et la
    // Difficulté qu'il compose) est un régime de COMBAT, pas un défaut du monteur.
    const brut = rollLine({ difficulty: 'intermediaire', valeur: 60, surLaCible: mods });
    expect(brut.target).toBe(clampTarget(cibleDuTest(60 + somme)).target);
    expect(ligneDe(brut.mods, RULE_REF['combiner-les-difficultes'])).toBeUndefined();
    expect(brut.difficulty).toBe('intermediaire');
    expect(brut.difficultyCombined).toBeUndefined();
    expect(brut.difficultyParts).toBeUndefined();
    expect(inexplique({ ...brut })).toBe(0);
  });

  /**
   * HORS DES CRANS DE L'ÉCHELLE — `difficultyFromModifier` est un PLUS PROCHE VOISIN : un −15 y
   * trouve « Complexe (−10) » (MESURÉ), une Difficulté MENTEUSE de 5 points. Le monteur refuse ce
   * rabattage ; la circonstance ne retourne pas en chip pour autant (la ligne dirait alors une
   * Difficulté Intermédiaire que la situation contredit) : elle COMPOSE une Difficulté combinée que
   * l'affichage nomme telle quelle. Le −15 est celui que le combat produit RÉELLEMENT : bande de
   * portée Extrême (−30) halvée par le Talent Tireur embusqué (`sniperRangeAdjust`, appelé par
   * `attackModifiers` — la ligne reste une circonstance de la table).
   */
  it('MODE PLAFONNÉ — une circonstance hors cran (−15) COMPOSE une Difficulté combinée', () => {
    const mods: ModLine[] = [{ label: 'Distance extrême', value: -15, famille: 'circonstance', ref: refDeRegle('portee-d-une-arme') }];
    const l = rollLine({ difficulty: 'intermediaire', valeur: 60, surLaCible: mods, plafond: 'difficultes' });
    expect(l.difficulty, 'aucun cran ne vaut −15 : la Difficulté déclarée reste le porteur').toBe('intermediaire');
    expect(l.difficultyCombined, 'le modificateur RÉEL voyage tel quel').toBe(-15);
    expect(l.difficultyParts, 'la circonstance est absorbée par la Difficulté combinée').toEqual(mods);
    expect(l.mods, 'plus une seule chip : la Difficulté porte tout').toEqual([]);
    expect(l.target, 'la cible ne bouge pas d’un point').toBe(45);
    expect(inexplique({ ...l })).toBe(0);
  });

  it('l’étape porte la Difficulté que ses circonstances composent, sans la laisser en chip ni la perdre (LDB 14 l.89-94)', () => {
    for (const { mods } of MATRICE) {
      const spec: Parameters<typeof rollLine>[0] = { difficulty: 'intermediaire', valeur: 60, surLaCible: mods, plafond: 'difficultes' };
      const { difficulty, difficultyCombined, difficultyParts } = rollLine(spec);
      const etape = rollStep(spec);
      expect([etape.difficulty, etape.difficultyCombined, etape.difficultyParts]).toEqual([difficulty, difficultyCombined, difficultyParts]);
    }
  });
});

/**
 * CONTRAT DE LA DIFFICULTÉ COMPOSÉE — sonde EXHAUSTIVE promue en garde (sonde du juge de design :
 * 7840 combinaisons, 0 échec ; élargie #1153 L4 aux modificateurs HORS crans et à un jeu de plafonds
 * maison). Elle ne juge AUCUN cas particulier : elle balaie le produit cartésien des régimes
 * (5 Difficultés déclarées × mode plafonné ou non × modificateurs sur et hors crans × familles ×
 * Avantage hors table × valeur de base écrêtante × plafond de la POLICY) et exige de CHAQUE ligne
 * montée les six invariants du lot :
 *
 *  1. la CIBLE est celle que le moteur applique — l'affichage ne déplace pas un point ;
 *  2. la ligne s'EXPLIQUE : `base + Σ chips + modificateur de la Difficulté AFFICHÉE + écrêtage ===
 *     cible` (l'arithmétique exacte de `reconciled` : reste ≠ 0 ⇒ chip « autres » à l'écran) ;
 *  3. la Difficulté composée ne ment jamais : sa composition SOMME au modificateur qu'elle annonce —
 *     le CRAN quand elle en nomme un, le COMBINÉ sinon (et alors aucun cran ne valait cette somme) ;
 *  4. en mode composé, plus AUCUNE circonstance ne reste en chip — la Difficulté les porte ;
 *  5. aucune composition hors mode plafonné, ni sans circonstance à composer ;
 *  6. jamais de combiné quand la Difficulté déclarée n'est pas neutre — un palier authoré ne se fait
 *     jamais avaler (gate explicite de `composeDifficulty`).
 *
 * La matrice ci-dessus vaut pour ses six régimes ; ce balayage vaut pour la RÈGLE — une régression
 * d'une condition de composition y rougit sans qu'on ait à deviner la fixture qui la révèle.
 */
describe('DIFFICULTÉ COMPOSÉE — contrat balayé sur tout le produit cartésien des régimes (#1153)', () => {
  /** Crans de la table (`LDB 14`), des deux signes — plus un −15 HORS cran (bande de portée Extrême
   *  halvée par Tireur embusqué), qui ne peut se dire qu'en Difficulté combinée. */
  const VALEURS = [-40, -30, -20, -15, -10, 10, 20, 40, 60];
  const FAMILLES = ['circonstance', 'jet'] as const;
  /** Difficultés DÉCLARÉES : Intermédiaire (le combat, `LDB 13 l.118`) et quatre autres — un site
   *  qui déclare la sienne doit la GARDER, la composition ne peut pas l'avaler. */
  const DIFFICULTES: Difficulty[] = ['intermediaire', 'accessible', 'difficile', 'tresDifficile', 'facile'];
  /** 45 = cible confortable ; 95 = régime où `clampTarget` mord (l'écrêtage doit rester nommable). */
  const BASES = [45, 95];
  const total = (mods: ModLine[]): number => mods.reduce((s, m) => s + m.value, 0);

  const echecs: string[] = [];
  let cas = 0;
  let composees = 0;
  let combinees = 0;

  const juge = (difficulty: Difficulty, valeur: number, mods: ModLine[], plafond: boolean, cat: Catalogue) => {
    cas++;
    const l = rollLine({ difficulty, valeur, surLaCible: mods, ...(plafond ? { plafond: 'difficultes' as const } : {}) }, cat);
    const ou = `${difficulty}/${valeur}/${plafond ? 'plafonné' : 'brut'}/${JSON.stringify(mods.map((m) => `${m.value} ${m.famille}`))}`;

    // 1. CIBLE : la combinaison du moteur, écrêtée par la primitive du jet.
    const combine = plafond ? combineMods(mods, cat) : total(mods);
    const attendue = clampTarget(cibleDuTest(valeur + modificateurDeDifficulte(difficulty, '4e') + combine)).target;
    if (l.target !== attendue) echecs.push(`CIBLE ${ou} → ${l.target} ≠ ${attendue}`);

    // 2. La ligne s'EXPLIQUE intégralement (`inexplique` juge la MÊME arithmétique que l'écran).
    if (inexplique({ ...l }) !== 0) echecs.push(`INEXPLIQUÉ ${ou} → reste ${inexplique({ ...l })}`);

    // 6. Une Difficulté DÉCLARÉE non neutre n'est jamais avalée : ni cran composé, ni combiné.
    if (modificateurDeDifficulte(difficulty, '4e') !== 0 && (l.difficulty !== difficulty || l.difficultyCombined != null)) {
      echecs.push(`DÉCLARÉE AVALÉE ${ou} → ${l.difficulty}/${l.difficultyCombined}`);
    }

    if (!l.difficultyParts) {
      if (l.difficultyCombined != null) echecs.push(`COMBINÉ SANS COMPOSITION ${ou}`);
      return;
    }
    composees++;
    // 3. La Difficulté composée ne ment pas : sa composition somme au modificateur qu'elle annonce.
    if (l.difficultyCombined != null) {
      combinees++;
      if (total(l.difficultyParts) !== l.difficultyCombined) {
        echecs.push(`COMBINÉ MENTEUR ${ou} → composition ${total(l.difficultyParts)} ≠ ${l.difficultyCombined}`);
      }
      if (exactDifficultyFromModifier(l.difficultyCombined)) {
        echecs.push(`COMBINÉ ALORS QU'UN CRAN EXISTE ${ou} → ${l.difficultyCombined}`);
      }
      if (l.difficulty !== difficulty) echecs.push(`COMBINÉ SUR UNE AUTRE DIFFICULTÉ ${ou} → ${l.difficulty}`);
    } else if (total(l.difficultyParts) !== modificateurDeDifficulte(l.difficulty, '4e')) {
      echecs.push(`CRAN MENTEUR ${ou} → composition ${total(l.difficultyParts)} ≠ ${modificateurDeDifficulte(l.difficulty, '4e')} (${l.difficulty})`);
    }
    // 4. Aucune circonstance laissée en chip quand la Difficulté les porte.
    if (l.mods.some((m) => m.famille === 'circonstance')) echecs.push(`CIRCONSTANCE EN CHIP ${ou}`);
    // 5. Jamais de composition hors mode plafonné, ni sans circonstance à composer.
    if (!plafond) echecs.push(`COMPOSITION HORS MODE PLAFONNÉ ${ou}`);
    if (!l.difficultyParts.some((m) => m.famille === 'circonstance')) echecs.push(`COMPOSITION SANS CIRCONSTANCE ${ou}`);
  };

  const balaye = (cat: Catalogue) => {
    for (const d of DIFFICULTES) {
      for (const plafond of [true, false]) {
        for (const a of VALEURS) {
          for (const fa of FAMILLES) {
            juge(d, 45, [{ label: 'A', value: a, famille: fa }], plafond, cat);
            for (const b of VALEURS) {
              for (const fb of FAMILLES) {
                const paire: ModLine[] = [{ label: 'A', value: a, famille: fa }, { label: 'B', value: b, famille: fb }];
                for (const base of BASES) juge(d, base, paire, plafond, cat);
                // Avantage : hors table de Difficulté (`LDB 14 l.48`), donc `famille: 'jet'`.
                juge(d, 45, [...paire, { label: 'Avantage', value: 60, famille: 'jet' }], plafond, cat);
              }
            }
          }
        }
      }
    }
  };

  it('six invariants, sur des milliers de combinaisons : aucune ligne ne ment ni ne cache', () => {
    balaye(get().catalogue);
    expect(cas, 'le balayage doit couvrir des milliers de cas — un produit tronqué ne prouve rien').toBeGreaterThan(7000);
    expect(composees, 'il doit VRAIMENT produire des Difficultés composées, sinon il ne juge que le repli').toBeGreaterThan(100);
    expect(combinees, 'et de VRAIES combinées hors crans, sinon la moitié du contrat n’est pas jugée').toBeGreaterThan(100);
    expect(echecs.slice(0, 20)).toEqual([]);
  });

  /** Le plafond est une DONNÉE de policy (`plafondDesMalus`) : la MÊME règle tient sans les Difficultés extrêmes, à −30. */
  it('les six invariants tiennent sous le plafond du seul Livre de base, −30 (LDB 14 l.93)', () => {
    const livre = livreDe(get().catalogue);
    const cat = catalogueDeTest({ ...livre, regles: { ...livre.regles, 'difficultes-extremes': false } });
    cas = 0; composees = 0; combinees = 0; echecs.length = 0;
    balaye(cat);
    expect(combineMods([{ label: 'A', value: -40, famille: 'circonstance' }, { label: 'B', value: -40, famille: 'circonstance' }], cat), 'la policy doit VRAIMENT avoir bougé').toBe(-30);
    expect(cas).toBeGreaterThan(7000);
    expect(composees).toBeGreaterThan(100);
    expect(echecs.slice(0, 20)).toEqual([]);
  });
});

/**
 * ÉTANCHÉITÉ du mot « Combinée » et du champ dérivé (#1153) — la Difficulté combinée est un fait
 * d'AFFICHAGE : le mot vit dans le catalogue i18n et dans sa SEULE maison, `noyau/difficultyText.ts`, qui le
 * met en mots pour tout hôte ; nulle part ailleurs, et l'échelle de la règle reste à NEUF crans (`LDB 14`, EDO
 * App.2 comprise). Le modificateur combiné, lui, est DÉRIVÉ par le monteur : aucun site ne peut le déclarer à
 * l'entrée ni l'écrire en donnée. STRUCTURELLE : elle lit les SOURCES, jamais une liste tenue à la main.
 */
describe('DIFFICULTÉ COMBINÉE — étanchéité du vocabulaire et du champ dérivé (#1153)', () => {
  it('l’échelle de Difficulté reste à NEUF crans — « combinee » n’en est pas un', () => {
    expect([...DIFFICULTY_LADDER]).toHaveLength(9);
    expect(Object.keys(DIFFICULTY_NAMES)).toHaveLength(9);
    expect([...DIFFICULTY_LADDER]).not.toContain('combinee');
    expect(Object.keys(DIFFICULTY_NAMES)).not.toContain('combinee');
  });

  /** Ce qui est interdit hors de la maison et du catalogue, c'est de MANIPULER le mot : un littéral de
   *  chaîne, une clé, un id. Le mot en COMMENTAIRE reste légitime (il explique ce que l'affichage en fera) :
   *  le scan neutralise donc les commentaires avant de chercher. Les couches sans prose (`src/engine`,
   *  `src/noyau`, avec les zones de l'hôte web que `porteeDeGarde` balaie) refusent toute forme, accents et casse confondus ; ailleurs, le mot se cherche
   *  comme libellé (« Combinée », « COMBINÉE ») ou comme clé/id sans accent (`difficulty.combinee`), car
   *  l'adjectif minuscule accentué d'une prose (« tête combinée » d'un descriptif d'arme) n'est pas le mot de
   *  la Difficulté. Les deux exemptions se nomment par chemin. */
  const MAISON = 'src/noyau/difficultyText.ts';
  const CATALOGUE = 'src/i18n/messages/fr/';
  const COUCHES_SANS_PROSE = porteeDeGarde(['engine', 'noyau']).map((d) => `${d}/`);
  const sansCommentaires = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  // Les LITTÉRAUX de chaîne du code restant (simples, doubles, gabarits) — c'est là que le mot
  // deviendrait une donnée.
  const litteraux = (src: string): string[] => [...sansCommentaires(src).matchAll(/'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\]*)`/g)]
    .map((m) => m[1] ?? m[2] ?? m[3] ?? '');
  const motifDe = (rel: string): RegExp =>
    COUCHES_SANS_PROSE.some((c) => rel.startsWith(c)) ? /combin[ée]e/i : /combinee|Combin[ée]e|COMBIN[ÉE]E/;
  const porteLeMot = (f: Pick<CorpusFile, 'rel' | 'text'>): boolean => litteraux(f.text).some((s) => motifDe(f.rel).test(s));
  const fuit = (f: Pick<CorpusFile, 'rel' | 'text'>): boolean => f.rel !== MAISON && !f.rel.startsWith(CATALOGUE) && porteLeMot(f);

  it('le mot ne se MANIPULE que dans sa maison, `noyau/difficultyText.ts`, et le catalogue i18n', () => {
    const fichiers = readCorpus(['src']);
    expect(fichiers.length, 'le scan doit VOIR des fichiers — un scan cassé serait vert à vide').toBeGreaterThan(1000);
    expect(fichiers.filter(fuit).map((f) => f.rel)).toEqual([]);
    // Le scan MORD : le même détecteur trouve le mot dans la maison et dans le catalogue, sinon il ne mesure rien.
    const porteurs = fichiers.filter(porteLeMot).map((f) => (f.rel.startsWith(CATALOGUE) ? CATALOGUE : f.rel));
    expect([...new Set(porteurs)].sort()).toEqual([CATALOGUE, MAISON]);
  });

  it('le scan MORD sur toute forme dans les couches sans prose, et sur le libellé partout ailleurs', () => {
    expect(fuit({ rel: 'src/noyau/sonde.ts', text: "const s = 'difficulté combinée (+10)';" })).toBe(true);
    expect(fuit({ rel: 'src/engine/sonde.ts', text: "const s = 'CombinÉe';" })).toBe(true);
    expect(fuit({ rel: 'src/noyau/sonde.ts', text: 'const s = `combinee`;' })).toBe(true);
    expect(fuit({ rel: 'src/hote/sonde.ts', text: "const s = 'Combinée (+10)';" })).toBe(true);
    expect(fuit({ rel: 'src/hote/sonde.ts', text: "const s = 'difficulty.combinee';" })).toBe(true);
    expect(fuit({ rel: 'src/data/sonde.ts', text: "const s = 'tête combinée';" })).toBe(false);
    expect(fuit({ rel: 'src/noyau/sonde.ts', text: '// la Difficulté combinée' })).toBe(false);
    expect(fuit({ rel: MAISON, text: "const s = 'combinée';" })).toBe(false);
  });

  it('`difficultyCombined` est DÉRIVÉ : absent de la déclaration d’entrée et de toute donnée', () => {
    const seam = readFileSync(resolve(__dirname, '../noyau/ligneDeJet.ts'), 'utf8');
    const decl = seam.slice(seam.indexOf('interface RollLineBase'), seam.indexOf('export type RollLineSpec'));
    expect(decl.length, 'le découpage doit VOIR la déclaration d’entrée').toBeGreaterThan(200);
    expect(decl).not.toContain('difficultyCombined');
    const data = resolve(__dirname, '../data');
    const json = listerDossier(data).filter((f) => f.endsWith('.json'));
    expect(json.length).toBeGreaterThan(10);
    const enDonnee = json.filter((f) => readFileSync(join(data, f), 'utf8').includes('difficultyCombined'));
    expect(enDonnee).toEqual([]);
  });
});

/**
 * INVARIANT DE SÉPARABILITÉ (#1153) — la partition des modificateurs en DEUX familles (entrées de la
 * table plafonnées / modificateurs du jeteur hors plafond) est un ARBITRAGE #1218 : `LDB 14 l.93`
 * énonce la combinaison sans dire d'où vient chaque modificateur. C'est cet arbitrage qui autorise le
 * monteur à couper la ligne en deux (Difficulté composée d'un côté, chips du jeteur de l'autre), et
 * `combineMods` qui l'applique. Une combinaison qui mordrait AUSSI les mods du jeteur laisserait le
 * TOTAL juste et la Difficulté fausse — un mensonge muet.
 *
 * Sans mock de MODULE, la régression se simule en appelant l'invariant avec une combinaison qui ment, et le
 * CÂBLAGE se mesure sur le SOURCE du monteur.
 */
describe('SÉPARABILITÉ du plafond — le monteur refuse une combinaison qui déborde (#1153)', () => {
  const mods: ModLine[] = [
    { label: 'Brouillard', value: -20, famille: 'circonstance' },
    { label: 'Sonné', value: -20, famille: 'jet' },
  ];

  it('THROW quand la combinaison ampute AUSSI les modificateurs du jeteur', () => {
    // −30 au lieu de −40 : un plafond qui aurait mordu les deux familles. Les circonstances valent
    // toujours −20 → 10 points remboursés en douce à la Difficulté.
    expect(() => assertSeparabilite(mods, -30, -20)).toThrow(/n’est pas séparable|n'est pas séparable/);
  });

  it('MUET quand elle se sépare — le vrai `combineMods` est dans ce cas', () => {
    expect(() => assertSeparabilite(mods, combineMods(mods), combineMods(mods.filter((m) => m.famille === 'circonstance')))).not.toThrow();
    expect(combineMods(mods), 'le moteur RÉEL sépare bien les deux familles').toBe(-40);
  });

  /** CÂBLAGE mesuré à l'EXÉCUTION : un appel présent dans le source peut être commenté, déplacé dans
   *  une branche morte ou masqué par un `if` — seul le compteur d'invocations RÉELLES prouve que
   *  chaque ligne plafonnée y passe. */
  it('CÂBLÉ : chaque ligne plafonnée passe RÉELLEMENT par l’invariant (compteur d’exécution)', () => {
    const avant = SEPARABILITE.vus;
    rollLine({ difficulty: 'intermediaire', valeur: 55, surLaCible: mods, plafond: 'difficultes' });
    rollLine({ difficulty: 'intermediaire', valeur: 55, surLaCible: mods, plafond: 'difficultes' });
    expect(SEPARABILITE.vus - avant, 'une ligne plafonnée = un passage par l’invariant').toBe(2);
    // HORS mode plafonné il n'y a rien à séparer : la garde ne doit pas s'inviter.
    const horsMode = SEPARABILITE.vus;
    rollLine({ difficulty: 'intermediaire', valeur: 55, surLaCible: mods });
    expect(SEPARABILITE.vus - horsMode).toBe(0);
  });
});
