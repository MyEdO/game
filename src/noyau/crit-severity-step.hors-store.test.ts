import { critTableKeyFor } from '../data/schemas/catalogue/criticals';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { critSeverityDecl, CRIT_TABLE_IDS } from './combat/deroulementDesCritiques';
import { STRUCTURE_CRIT_TABLE } from './combat/critiqueDeStructure';
import { rollTableStep, tableSpec, tableStepDef } from './tableDEtape';
import { stepInteraction } from './interactionDEtape';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { makeRNG } from '../engine/dice';
import { resolveCritique, critTableRows } from '../engine/critical';
import { bonus, effectiveChar } from '../engine/characteristics';
import { critiqueDoc } from '../data/schemas/catalogue/criticals';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { findTableEntry } from '../engine/tables';
import { createHero } from '../engine/character';
import { setDesFixes, desFixes } from '../engine/fixedDie';
import { testScene } from '../scenes/scene.testkit';
import { snapshotSave } from './persistance/save';
import { instantaneDeLaCoop } from './coop';
import { hasCondition } from '../engine/conditions';
import type { Weapon, Combatant, HitLocation, ArmourPoints } from '../engine/types';

/** Dernière Blessure critique SUBIE (id d'entrée) — l'historique d'occurrence (LDB 18 l.71). */
const lastCrit = (c: Combatant): string | undefined => (c.critEntriesSuffered ?? [])[(c.critEntriesSuffered ?? []).length - 1];
const SANS_PA: ArmourPoints = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
import type { AttackResult } from '../engine/modeDeCombat';
import { MAIN_RENDUE } from './effets/marche';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * SÉVÉRITÉ d'une Blessure critique en SEAM (#942 L4) — le d100 du Tableau des Critiques (LDB 18) est
 * une étape à TABLE de la séquence : tiré par le résolveur unique `rollTableStep`, injecté au moteur
 * en `forcedRoll` (dé NATUREL — `resolveCritique` applique LUI-MÊME le modificateur du régime,
 * LDB 18 l.17), et POSABLE (option « Dés fixés » + siège qui contrôle la victime) avant que le coup ne soit
 * résolu.
 */

const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [] };

const LOCS: readonly HitLocation[] = LOCALISATIONS_DE_COUP;

/** La graine du coup, semée une fois l'Initiative départagée. */
const GRAINE_DU_COUP = 1199730150;

/** Combat de fixture : un héros (victime, sans PA — aucune offre de Déviation) et un ennemi attaquant. */
function startFight() {
  banc.getState().ensemencerLeTirage(7);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().ensemencerLeTirage(GRAINE_DU_COUP);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  poserLInventaire(H, (H.items ?? []).filter((i) => i.kind !== 'armor')); H.armour = { ...SANS_PA }; // aucune PA → la Déviation Critique (LDB 63) ne s'offre pas : on isole la fenêtre de sévérité
  return { H, E };
}

/** Coup Critique dont la localisation du Critique est FIGÉE (pas de re-tirage) → table déterministe. */
const critHit = (loc: HitLocation, woundsLost = 2): AttackResult => (naitreLaTouche({
  attackerRoll: 44, netSL: 4, location: loc, damage: 6, woundsLost,
  critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, loc));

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
    for (const loc of LOCS) expect(critTableRows('ldb', critTableKeyFor(loc)).map((r) => r.id)).toEqual(critiqueDoc('ldb', critTableKeyFor(loc), catalogueDuProcessus()).entries.map((r) => r.id));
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
    expect(resolveCritique('ldb', H, 'corps', { overkill: petit, forcedRoll: 7 }).roll).toBe(1);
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
    expect(() => resolveCritique('ldb', createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), 'tete', { forcedRoll: 10 }, catalogue)).toThrow(anomalie);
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
    expect(applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } })).toBe(MAIN_RENDUE);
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

  it('option « Dés fixés » ÉTEINTE : la MÊME étape existe et se joue — le dé tombe dans la fenêtre, la ligne tirée EST celle appliquée', () => {
    // #1426 : aucune gate de possession sur la poussée. La table est déclarée pour TOUT porteur ;
    // l'option « Dés fixés » n'ajoute que la POSE du dé, jamais l'existence de l'étape.
    const { H, E } = startFight();
    const suspended = applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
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
    const suspended = applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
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
    const entry = critiqueDoc('ldb', critTableKeyFor('corps'), catalogueDuProcessus()).entries.find((e) => !e.lethal && !e.amputation && (e.ops ?? []).some((o) => o.op === 'condition'))!;
    const cond = (entry.ops ?? []).find((o) => o.op === 'condition') as { op: 'condition'; id: { id: string } };
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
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

  it('re-poser le dé rend le Critique de sa ligne, sans tirer aucun autre dé (76 → 20 → 76, #1426, #7587)', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.kind).toBe('deviation');
    /** Pose le dé et rend le Critique dérivé, sa ligne et le nombre de dés consommés. */
    const pose = (nat: number) => {
      const des = vi.spyOn(battleRng(), 'int');
      try { banc.getState().jetImposerLeResultat('cascadeTirage', nat, step.id); } finally { des.mockRestore(); }
      const apres = banc.getState().pendingCascade!.participants[0];
      return { crit: apres.deviation!.crit, ligne: apres.table!.result!.id, des: des.mock.calls.length };
    };
    const [a, b, c] = [76, 20, 76].map(pose);
    expect(a.crit).toBeTruthy();
    expect(b.ligne).not.toBe(a.ligne);
    expect([c.ligne, c.crit]).toEqual([a.ligne, a.crit]);
    expect([a.des, b.des, c.des]).toEqual([0, 0, 0]);
  });

  it('victime qu’AUCUN siège ne tient (ennemi sans siège MJ) : l’étape EXISTE, sa table est résolue D’OFFICE et franchie', () => {
    // Arbitrage 2026-08-23 : un porteur qu'aucun siège ne tient ne fait pas disparaître l'étape — le
    // socle la résout au rang du curseur (`cascade.poserLeCurseur`) et le bilan la montre. C'est le
    // MÊME code que pour une table de monde (Météo, événement de bord).
    const { H, E } = startFight();
    E.important = true; // LDB 18 l.44 : hors Mort subite
    setDesFixes(true);
    const suspended = applyAttackResult(banc.getState, banc.setState, H, E, hache, critHit('corps'), { suite: { passe: PASSE } });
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

  it('variante AUX ARMES : la même étape, sur le tableau d’Aux Armes, son +10 par Blessure en modificateur (AA 45 l.15)', () => {
    const { H, E } = startFight();
    setDesFixes(true);
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    const cat = banc.getState().catalogue;
    const tableId = critiqueDoc('aa', 'corps', cat).id;
    expect(critSeverityDecl(H, 'corps', 3, false, cat)).toMatchObject({ tableId, mod: 30 });
    expect(critSeverityDecl(H, 'corps', 3, true, cat).tableId, 'doublée : le tableau du cœur (AA 41 l.5)').toBe(CRIT_TABLE_IDS.corps);
    expect(tableStepDef(tableId, cat)!.rows).toBe(critTableRows('aa', 'corps', cat));
    expect(applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } })).toBe(MAIN_RENDUE);
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.table!.tableId).toBe(tableId);
    banc.getState().jetImposerLeResultat('cascadeTirage', 40, step.id);
    const ligne = banc.getState().pendingCascade!.participants[0].table!.result!.id;
    draineCascade(banc.getState);
    const victime = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(lastCrit(victime)).toBe(ligne);
    expect(critTableRows('aa', 'corps', cat).some((r) => r.id === ligne)).toBe(true);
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
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
    const etapes = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(etapes, 'les deux Critiques doivent porter DEUX étapes').toHaveLength(2);
    expect(new Set(etapes.map((s) => s.id)).size, `id partagé : ${etapes[0].id}`).toBe(2);
    // Et la pose n'agit que sur l'étape SOUS LE CURSEUR : le dé de la seconde ne suit pas celui de la
    // première (avec un id partagé, elles répondaient au même geste).
    const entry = critiqueDoc('ldb', critTableKeyFor('corps'), catalogueDuProcessus()).entries.find((e) => !e.lethal && !e.amputation)!;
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
    applyAttackResult(banc.getState, banc.setState, E, H, hache, critHit('corps'), { suite: { passe: PASSE } });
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
