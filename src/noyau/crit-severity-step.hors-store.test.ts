import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult, resolveCritSeverity, critSeverityDecl, critSeverityInSeam, CRIT_TABLE_IDS, STRUCTURE_CRIT_TABLE } from './combatFlow';
import { stepInteraction, rollTableStep, tableSpec, tableStepDef } from './cascade';
import { draineCascade } from './cascade.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { makeRNG, d100 } from '../engine/dice';
import { resolveCritique, critTableRows } from '../engine/critical';
import { bonus, effectiveChar } from '../engine/characteristics';
import { critiqueTable, critTableKeyFor } from '../data/criticals';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { findTableEntry } from '../engine/tables';
import { createHero } from '../engine/character';
import { setDesFixes, desFixes } from '../engine/fixedDie';
import { testScene } from '../scenes/test-fixture';
import { snapshotSave } from './persistance/save';
import { instantaneDeLaCoop } from './coop';
import { hasCondition } from '../engine/conditions';
import type { Weapon, Combatant, HitLocation, ArmourPoints } from '../engine/types';

/** Dernière Blessure critique SUBIE (id d'entrée) — l'historique d'occurrence (LDB 18 l.71). */
const lastCrit = (c: Combatant): string | undefined => (c.critEntriesSuffered ?? [])[(c.critEntriesSuffered ?? []).length - 1];
const SANS_PA: ArmourPoints = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
import type { AttackResult } from '../engine/combat';
import { MAIN_RENDUE } from './combatEffects';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * SÉVÉRITÉ d'une Blessure critique en SEAM (#942 L4) — le d100 du Tableau des Critiques (LDB 18) est
 * une étape à TABLE de la séquence : tiré par le résolveur unique `rollTableStep`, injecté au moteur
 * en `forcedRoll` (dé NATUREL — `resolveCritique` applique LUI-MÊME le modificateur du régime,
 * LDB 18 l.17), et POSABLE (option « Dés fixés » + siège qui contrôle la victime) avant que le coup ne soit
 * résolu. Sans l'option, le chemin reste bit-à-bit celui d'avant (sonde différentielle ci-dessous).
 */

const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [] };

const LOCS: readonly HitLocation[] = LOCALISATIONS_DE_COUP;

/** Combat de fixture : un héros (victime, sans PA — aucune offre de Déviation) et un ennemi attaquant. */
function startFight(seed = 7) {
  banc.getState().ensemencerLeTirage(seed);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  const E = b.combatants.find((c) => c.kind === 'ennemi')!;
  H.items = (H.items ?? []).filter((i) => i.kind !== 'armor'); H.armour = { ...SANS_PA }; // aucune PA → la Déviation Critique (LDB 63) ne s'offre pas : on isole la fenêtre de sévérité
  return { H, E };
}

/** Coup Critique dont la localisation du Critique est FIGÉE (pas de re-tirage) → table déterministe. */
const critHit = (loc: HitLocation, woundsLost = 2): AttackResult => ({
  hit: true, attackerRoll: 44, netSL: 4, location: loc, critLocation: loc, damage: 6, woundsLost,
  critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
});

describe('Sévérité d’un Critique — la table LDB en étape (#942 L4)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [] }); });

  it('SENTINELLE : le fichier démarre option « Dés fixés » ÉTEINTE (aucune fuite d’un autre fichier)', () => {
    // Allumée, l'option ouvrirait ICI des fenêtres de pose, suspendrait les attaques et ferait disparaître
    // les Blessures. L'ouverture du banc la pose (`ouvrirLeProprietaire`) à chaque test.
    expect(desFixes()).toBe(false);
  });

  it('registre : une table déclarée par TABLE de rattachement, lignes = la DONNÉE `criticals.json` lue par `critTableRows`', () => {
    for (const key of ['tete', 'bras', 'corps', 'jambe'] as const) {
      const def = tableStepDef(CRIT_TABLE_IDS[key])!;
      expect(def, `table « ${key} » non enregistrée`).toBeDefined();
      expect(def.rows).toBe(critTableRows('ldb', key));
      expect(def.die).toEqual({ n: 1, sides: 100 });
    }
    // La projection Localisation → table est celle du moteur (repli Bras compris) : un seul chemin.
    for (const loc of LOCS) expect(critTableRows('ldb', critTableKeyFor(loc)).map((r) => r.id)).toEqual(critiqueTable('ldb', loc).map((r) => r.id));
    // La ligne d'affichage est le libellé de l'entrée atteinte par le dé EFFECTIF.
    expect(rollTableStep({ tableId: CRIT_TABLE_IDS.corps, forcedRoll: 46 }, makeRNG(1)).lines[0])
      .toBe(findTableEntry(critTableRows('ldb', 'corps'), 46).label);
  });

  it('déclaration : le −20 de 0 < dépassement < BE est un `mod` NÉGATIF, et la table BORNE à 01 (LDB 18 l.17 ; #1595 c.6222318751)', () => {
    const { H } = startFight();
    const be = bonus(effectiveChar(H, 'endurance'));
    expect(be).toBeGreaterThan(1);
    expect(critSeverityDecl(H, 'corps', 0).mod).toBe(0);
    expect(critSeverityDecl(H, 'corps', be).mod, 'égalité : pas de −20').toBe(0);
    expect(critSeverityDecl(H, 'corps', be + 2).mod).toBe(0);
    const petit = be - 1;
    const decl = critSeverityDecl(H, 'corps', petit);
    expect(decl).toMatchObject({ tableId: CRIT_TABLE_IDS.corps, mod: -20, clamp: 'minimum' });
    // Dé naturel 7 sous −20 : le dé effectif est BORNÉ à 01 (jamais une levée hors plage), même ligne
    // que le lookup moteur (qui fait son propre `Math.max(1, …)`).
    const rolled = rollTableStep({ ...decl, forcedRoll: 7 }, makeRNG(1));
    expect(rolled).toMatchObject({ roll: 7, die: 1 });
    expect(rolled.id).toBe(findTableEntry(critTableRows('ldb', 'corps'), 1).id);
    seedBattleRng(3);
    expect(resolveCritique('ldb', H, 'corps', battleRng(), { overkill: petit, forcedRoll: 7 }).roll).toBe(1);
  });

  it('une table de Critique que le Codex n’expose pas : la table à tirer et le tirage lèvent la même anomalie (#4574)', () => {
    const base = banc.getState().catalogue;
    const tete = base['criticals.json']!.find((doc) => doc.jeu === 'ldb' && doc.localisation === 'tete')!;
    const renomme = `${tete.id}-renomme`;
    const catalogue = catalogueDeTest({
      ...livreDe(base),
      'criticals.json': base['criticals.json']!.map((doc) => (doc === tete ? { ...doc, id: renomme } : doc)),
    });
    const anomalie = `[catégorie Codex des rangées de la table de Critique] « ${renomme} » introuvable`;
    expect(() => tableStepDef(CRIT_TABLE_IDS.tete, catalogue)).toThrow(anomalie);
    expect(() => resolveCritique('ldb', createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), 'tete', makeRNG(1), { forcedRoll: 10 }, catalogue)).toThrow(anomalie);
  });

  it('le dé, la ligne affichée et la blessure appliquée suivent le catalogue de la partie (LDB 18 l.53 ; #1667)', () => {
    const { H, E } = startFight();
    const base = banc.getState().catalogue;
    const livre = livreDe(base);
    const die = { n: 2, sides: 50 };
    const corps = base['criticals.json']!.find((doc) => doc.jeu === 'ldb' && doc.localisation === 'corps')!;
    const entree = { ...findTableEntry(critTableRows('ldb', 'corps', base), 5), id: 'critique-fixture', label: 'Blessure de fixture' };
    const catalogue = catalogueDeTest({
      ...livre,
      'criticals.json': base['criticals.json']!.map((doc) => doc !== corps ? doc : {
        ...doc, die, entries: doc.entries.map((row) => row.min === entree.min ? entree : row),
      }),
    });
    banc.recomposer(catalogue);
    setDesFixes(true);
    expect(applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'))).toBe(MAIN_RENDUE);
    const step = banc.getState().pendingCascade!.participants[0];
    expect(tableSpec(step.table!, catalogue)).toEqual(die);
    expect(tableSpec(step.table!, base)).toEqual({ n: 1, sides: 100 });
    banc.getState().jetImposerLeResultat('cascadeTirage', 5, step.id);
    const posee = banc.getState().pendingCascade!.participants[0];
    expect(posee.table!.result).toMatchObject({ roll: 5, id: entree.id, lines: [entree.label] });
    banc.getState().jetValider('cascade');
    const victime = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(lastCrit(victime)).toBe(entree.id);
  });

  it('SONDE DIFFÉRENTIELLE (option ÉTEINTE) : même ligne ET même flux RNG que le tirage moteur d’avant', () => {
    const { H } = startFight();
    for (let seed = 1; seed <= 25; seed++) {
      // Référence = le chemin d'avant : le moteur tire LUI-MÊME son d100 de sévérité.
      seedBattleRng(seed);
      const avant = resolveCritique('ldb', H, 'corps', battleRng());
      const apresRef = d100(battleRng()); // dé SUIVANT → mesure la consommation exacte du flux
      // Seam : le dé passe par l'étape à table, le moteur reçoit le naturel.
      seedBattleRng(seed);
      const seam = resolveCritSeverity(H, 'corps', 0);
      const apresSeam = d100(battleRng());
      expect(seam.crit.roll, `seed ${seed} : dé de sévérité décalé`).toBe(avant.roll);
      expect(seam.crit.critique.rangee.id, `seed ${seed} : ligne de Blessure différente`).toBe(avant.critique.rangee.id);
      expect(apresSeam, `seed ${seed} : le flux RNG a été décalé`).toBe(apresRef);
      // La déclaration résolue rend le MÊME dé/ligne que le moteur (les deux lookups concordent).
      expect(seam.table!.result).toMatchObject({ roll: avant.roll, die: avant.roll, id: avant.critique.rangee.id });
    }
  });

  it('option « Dés fixés » ÉTEINTE : la MÊME étape existe et se joue — le dé tombe dans la fenêtre, la ligne tirée EST celle appliquée', () => {
    // #1426 : aucune gate de possession sur la poussée. La table est déclarée pour TOUT porteur ;
    // l'option « Dés fixés » n'ajoute que la POSE du dé, jamais l'existence de l'étape.
    const { H, E } = startFight();
    const suspended = applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    expect(suspended).toBe(MAIN_RENDUE);
    const etapes = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(etapes).toHaveLength(1);
    expect(etapes[0].table!.tableId).toBe(CRIT_TABLE_IDS.corps);
    expect(stepInteraction(etapes[0])).toBe('table');
    // Le dé tombe DANS la fenêtre (kit = ce que la fenêtre offre) : la ligne tirée par l'étape est
    // celle que le moteur applique, et la révélation riche la RAPPORTE.
    banc.getState().jetLancer('cascadeTirage', etapes[0].id);
    const ligne = banc.getState().pendingCascade!.participants[0].table!.result!.id;
    draineCascade(banc.getState);
    const victime = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(victime.criticalWounds).toBe(1);
    expect(lastCrit(victime), 'la ligne tirée dans la fenêtre n’est pas celle appliquée').toBe(ligne);
  });

  it('l’étape de sévérité est poussée NON RÉSOLUE, l’attaque est SUSPENDUE, la victime INTACTE', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    const avant = { pb: H.wounds.current, crits: H.criticalWounds ?? 0 };
    const suspended = applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    expect(suspended).toBe(MAIN_RENDUE);
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.kind).toBe('deviation');
    expect(stepInteraction(step)).toBe('table'); // dé À POSER → les deux affordances de la modale
    expect(step.table).toMatchObject({ tableId: CRIT_TABLE_IDS.corps });
    expect(step.table!.result).toBeUndefined();
    // Aucune mutation de la victime tant que le dé n'est pas posé (parité avec l'offre de Déviation).
    expect(H.wounds.current).toBe(avant.pb);
    expect(H.criticalWounds ?? 0).toBe(avant.crits);
  });

  it('POSER le dé applique la VRAIE ligne de Blessure (ops/États de l’entrée), et l’étape porte sa provenance', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    // Ligne CHOISIE dans la donnée : une entrée à État (op `condition`), ni létale ni amputante.
    const entry = critiqueTable('ldb', 'corps').find((e) => !e.lethal && !e.amputation && (e.ops ?? []).some((o) => o.op === 'condition'))!;
    const cond = (entry.ops ?? []).find((o) => o.op === 'condition') as { op: 'condition'; id: { id: string } };
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.kind).toBe('deviation');
    if (entry.min === null) throw new Error('Borne basse manquante dans le tableau du LDB');
    banc.getState().jetImposerLeResultat('cascadeTirage', entry.min, step.id);
    const posee = banc.getState().pendingCascade!.participants[0];
    expect(posee.table!.result).toMatchObject({ roll: entry.min, die: entry.min, id: entry.id });
    expect(posee.fixed, 'la provenance « dé fixé » vit sur l’étape').toBe(true);
    banc.getState().jetValider('cascade'); // COMMIT : le Critique de CETTE ligne est résolu et appliqué
    const victime = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(lastCrit(victime), 'la ligne posée n’est pas celle appliquée').toBe(entry.id);
    expect(victime.criticalWounds).toBe(1);
    expect(hasCondition(victime, cond.id.id), `État « ${cond.id.id} » de la ligne non appliqué`).toBe(true);
    // Le rendu RICHE du résultat reste l'étape de révélation (CriticalBody), appendée après la pose.
    const reveal = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'critique')!;
    expect(reveal.reveal!.dice).toBe(entry.min);
  });

  /**
   * PLI POST-DÉ IMPUR (#1426) — `resolveCritique` consomme du RNG même sous dé posé (amputation, relances) :
   * sans mémo, explorer les poses (76 → 20 → 76) rendrait TROIS Critiques différents pour DEUX valeurs,
   * et la fenêtre mentirait sur son propre dé. Contrat mesuré : pour une étape donnée, un dé posé rend
   * TOUJOURS la même conséquence, et une valeur DÉJÀ VUE ne re-consomme aucun dé.
   */
  it('PLI IMPUR : re-poser un dé DÉJÀ VU rend LE MÊME Critique, sans re-consommer d’aléa (76 → 20 → 76)', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.kind).toBe('deviation');
    /** Pose le dé et rend { critique dérivé, dés consommés par le pli }. */
    const pose = (nat: number) => {
      const rng = battleRng();
      const brut = rng.int.bind(rng);
      let n = 0;
      (rng as { int: typeof brut }).int = (a: number, b: number) => { n++; return brut(a, b); };
      try { banc.getState().jetImposerLeResultat('cascadeTirage', nat, step.id); } finally { (rng as { int: typeof brut }).int = brut; }
      const apres = banc.getState().pendingCascade!.participants[0];
      return { crit: apres.deviation!.crit, ligne: apres.table!.result!.id, des: n };
    };
    const a = pose(76);
    const b = pose(20);
    const c = pose(76);
    expect(a.crit, 'le pli n’a rien dérivé').toBeTruthy();
    expect(a.des, 'une valeur JAMAIS VUE fait tourner le pli — s’il ne consomme rien, la sonde ne mord pas')
      .toBeGreaterThan(0);
    expect(b.ligne, '20 et 76 doivent tomber sur des lignes DIFFÉRENTES, sinon la sonde ne prouve rien')
      .not.toBe(a.ligne);
    expect(c.ligne).toBe(a.ligne);
    expect(c.crit, 'MÊME dé, MÊME étape → MÊME conséquence').toEqual(a.crit);
    expect(c.des, 'une valeur DÉJÀ VUE se re-sert du mémo : aucun dé de plus').toBe(0);
  });

  it('victime qu’AUCUN siège ne tient (ennemi sans siège MJ) : l’étape EXISTE, sa table est résolue D’OFFICE et franchie', () => {
    // Arbitrage 2026-08-23 : un porteur qu'aucun siège ne tient ne fait pas disparaître l'étape — le
    // socle la résout au rang du curseur (`cascade.poserLeCurseur`) et le bilan la montre. C'est le
    // MÊME code que pour une table de monde (Météo, événement de bord).
    const { H, E } = startFight();
    E.important = true; // LDB 18 l.44 : hors Mort subite
    setDesFixes(true);
    const suspended = applyAttackResult(banc.getState, banc.setState, H, E, hache, critHit('corps'));
    expect(suspended).toBe(MAIN_RENDUE);
    const etapes = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(etapes).toHaveLength(1);
    expect(etapes[0].table!.result, 'aucun siège ne la tient → le socle a tiré au rang du curseur').toBeTruthy();
    expect(stepInteraction(etapes[0]), 'plus rien à jouer : l’étape se franchit').toBe('affichage');
    const ligne = etapes[0].table!.result!.id;
    draineCascade(banc.getState);
    const victime = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(lastCrit(victime), 'la ligne résolue d’office n’est pas celle appliquée').toBe(ligne);
  });

  it('variante AUX ARMES : aucune fenêtre ni déclaration LDB — la sévérité reste au résolveur AA (#974)', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    // Le prédicat de seam est celui de la bifurcation moteur : AA seul hors Sauvagerie.
    expect(critSeverityInSeam(false)).toBe(false);
    expect(critSeverityInSeam(true)).toBe(true); // Sauvagerie → tables LDB (l'Atout ne coexiste pas avec AA)
    // Défense en profondeur : fabriquer une déclaration LDB sous AA promettrait une ligne que
    // le résolveur AA n'appliquerait pas → levée, jamais un dé posé silencieusement ignoré.
    expect(() => critSeverityDecl(H, 'corps', 0, false)).toThrow(/combat-aa-blessures/);
    const suspended = applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    expect(suspended, 'fenêtre LDB ouverte sous la variante AA').toBeUndefined();
    expect(banc.getState().pendingCascade!.participants.some((s) => s.table?.tableId === CRIT_TABLE_IDS.corps && s.kind === 'deviation')).toBe(false);
    // Le Critique appliqué vient bien des tables AA (id absent des tables LDB de la localisation).
    const victime = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(critiqueTable('ldb', 'corps').some((e) => e.id === lastCrit(victime))).toBe(false);
  });

  it('SAUVAGERIE, dé tiré : DEUX lancers consommés à l’étape, le dé retenu est celui qui s’affiche', () => {
    const { H } = startFight();
    // LDB 41 l.170 confie le tri au porteur béni ; le choix n'étant pas surfacé (attaquant IA/cadence
    // auto), la POLITIQUE appliquée est le plus élevé — et elle vit sur la DÉCLARATION (`keepHighest`).
    for (let seed = 1; seed <= 15; seed++) {
      const ref = makeRNG(seed);
      const a = ref.int(1, 100);
      const b = ref.int(1, 100);
      const troisieme = ref.int(1, 100); // le dé SUIVANT du flux si exactement DEUX sont consommés
      const decl = critSeverityDecl(H, 'corps', 0, true);
      expect(decl.keepHighest, 'la déclaration ne porte pas les deux lancers').toBe(2);
      seedBattleRng(seed);
      const rolled = rollTableStep(decl, battleRng());
      expect(rolled.roll, `seed ${seed} : ce n’est pas le dé retenu des deux lancers`).toBe(Math.max(a, b));
      expect(d100(battleRng()), `seed ${seed} : nombre de lancers consommés ≠ 2`).toBe(troisieme);
      // Le seam complet rend le MÊME dé : celui qui s'affiche est celui qui résout la ligne.
      seedBattleRng(seed);
      const { crit, table } = resolveCritSeverity(H, 'corps', 0, true);
      expect(table!.result!.roll).toBe(Math.max(a, b));
      expect(crit.roll).toBe(Math.max(a, b));
      expect(crit.critique.rangee.id).toBe(findTableEntry(critTableRows('ldb', 'corps'), Math.max(a, b)).id);
    }
  });

  it('SAUVAGERIE, dé POSÉ : un seul dé — le posé (arbitrage 2026-07-31 : poser un dé EST le choix)', () => {
    const { H } = startFight();
    const decl = critSeverityDecl(H, 'corps', 0, true);
    const premier = makeRNG(5).int(1, 100); // le flux est INTACT : rien n'est tiré pour la sévérité
    seedBattleRng(5);
    const rolled = rollTableStep({ ...decl, forcedRoll: 42 }, battleRng());
    expect(rolled).toMatchObject({ roll: 42, die: 42 });
    expect(d100(battleRng()), 'un dé a été consommé malgré le dé posé').toBe(premier);
    seedBattleRng(5);
    const { crit } = resolveCritSeverity(H, 'corps', 0, true, 42);
    expect(crit.roll, 'le dé posé a été écrasé par le multiplicateur de lancers').toBe(42);
    expect(crit.critique.rangee.id).toBe(findTableEntry(critTableRows('ldb', 'corps'), 42).id);
  });

  /**
   * UNE INSTANCE = UN ID (#1426) : deux Critiques sur la MÊME cible à la MÊME localisation dans la
   * MÊME séquence (Balayage, deux frappes du Maniement de deux armes) portaient un id d'étape
   * IDENTIQUE — les seams keyés par id (`liveMerge` de `commitStep`, la pose du dé
   * `jetImposerLeResultat('cascadeTirage')`) ne les distinguaient plus. L'index d'append les sépare.
   */
  it('deux Critiques MÊME cible / MÊME localisation dans une séquence = DEUX ids d’étape', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    const etapes = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(etapes, 'les deux Critiques doivent porter DEUX étapes').toHaveLength(2);
    expect(new Set(etapes.map((s) => s.id)).size, `id partagé : ${etapes[0].id}`).toBe(2);
    // Et la pose n'agit que sur l'étape SOUS LE CURSEUR : le dé de la seconde ne suit pas celui de la
    // première (avec un id partagé, elles répondaient au même geste).
    const entry = critiqueTable('ldb', 'corps').find((e) => !e.lethal && !e.amputation)!;
    if (entry.min === null) throw new Error('Borne basse manquante dans le tableau du LDB');
    banc.getState().jetImposerLeResultat('cascadeTirage', entry.min, etapes[0].id);
    const apres = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(apres[0].table!.result!.id).toBe(entry.id);
    expect(apres[1].table!.result, 'la SECONDE étape a été résolue par le geste de la première').toBeUndefined();
  });

  /**
   * SECRET DES POSES (#1426) — un dé exploré puis ABANDONNÉ n'appartient qu'au siège qui pose : sa
   * conséquence dérivée (`CascadeStep.foldMemo`, mémo du pli impur) ne quitte jamais ce siège. Les
   * deux surfaces sérialisées passent par la MÊME couture (`saves.snapshotSave`, dont
   * `coop.instantaneDeLaCoop`), et le mémo est purgé au COMMIT de l'étape.
   */
  it('le dé exploré puis ABANDONNÉ ne voyage pas : ni sauvegarde, ni snapshot coop, ni étape committée', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'));
    const step = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 76, step.id); // exploré…
    banc.getState().jetImposerLeResultat('cascadeTirage', 20, step.id); // …puis ABANDONNÉ
    const courante = banc.getState().pendingCascade!.participants[0];
    expect(Object.keys(courante.foldMemo ?? {}), 'sonde : le mémo doit bien porter les DEUX poses')
      .toEqual(expect.arrayContaining(['76', '20']));

    const brut = (o: unknown) => JSON.stringify(o);
    const save = snapshotSave(banc.getState(), 'test');
    expect(brut(save.data), 'le secret de pose part dans la SAUVEGARDE').not.toMatch(/foldMemo/);
    expect(brut(instantaneDeLaCoop(banc.getState())), 'le secret de pose part dans le SNAPSHOT diffusé').not.toMatch(/foldMemo/);
    // …et l'état lui-même s'en défait au COMMIT (le mémo ne sert que tant que l'étape est courante).
    banc.getState().jetValider('cascade');
    const committee = banc.getState().pendingCascade!.participants[0];
    expect(committee.committed).toBe(true);
    expect(committee.foldMemo, 'mémo survivant au commit').toBeUndefined();
  });
});

describe('libellé de la rangée de tirage des tables de Blessures critiques', () => {
  it('par Localisation : « Blessures critiques — <Localisation> », la Localisation lue au schéma', () => {
    expect(Object.values(CRIT_TABLE_IDS).map((id) => tableStepDef(id)?.label)).toEqual([
      'Blessures critiques — Tête', 'Blessures critiques — Bras', 'Blessures critiques — Corps', 'Blessures critiques — Jambe',
    ]);
  });
  it('sur une Structure : le libellé de la table, lu à la donnée (structure-criticals.json)', () => {
    expect(tableStepDef(STRUCTURE_CRIT_TABLE)?.label).toBe('Blessures critiques sur une Structure');
  });
});
