import { type JeuDeCritique } from '../data/schemas/catalogue/criticals';
import { critTableKeyFor, critiqueDoc } from '../data/schemas/catalogue/criticals';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { makeRNG } from './dice';
import type { RNG } from './dice';
import {
  resolveCritique,
  jeuDeCritique,
  critiqueTriviale,
  aaCriticalOffset,
  aaDeathByCriticalCount,
  prendreAmputationsDifferees,
  critEntryCodexCategory,
  findCritEntrySuffered,
  critTableRows,
} from './critical';
import { lancerDuTableau } from './critical.testkit';
import { removeSurgicalTrauma, surgeryTraumas, avecSequelles } from './trauma';
import { permanentAmputations } from './evolutionDesTraumas';
import { exposition as expositionDesCritiques } from '../data/schemas/defs/combat/criticals';
import { suiteDesEntrees } from '../data/schemas/grammaire/cle-d-espace';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { flowHasTest, spellOps, walkFlow, type Flow, type FlowTestNode } from './flowCore';
import { setRule, resetRule } from './policy';
import { CRITIQUE_DOCS } from '../data/criticals';
import { findTableEntryIndex } from './tables';
import { setEnTete, resetData } from '../data/overrides';
import type { Combatant, HitLocation } from './types';
import { desEnSuite, desDuTest } from './dice.testkit';
import { LOCALISATIONS_DE_COUP } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { entreeDeFait, faitsDe } from './faits';
import { campOf } from './relations';
import type { EntreeDuJournal } from './journal';
import { issueDeMarge } from './issueDeTest';
import { opsAuxDes } from './opsAuxDes.testkit';

// Blessures critiques par Localisation — UN lecteur, DEUX jeux (#1657 B2a, #1682) : le Livre de base
// (« Traumatisme », LDB 18) et l'approche ALTERNATIVE d'Aux Armes (AA 42-46). Le corps de ce fichier est
// PARAMÉTRÉ par `jeu` partout où la règle est la même — ce qui reste propre à chacun (le modificateur
// de SÉVÉRITÉ du d100 et la table de la rangée) est nommé, et le reste est joué deux fois.

/** RNG scripté : renvoie les valeurs dans l'ordre, bornées au domaine demandé. */
function seq(...values: number[]): RNG {
  return desEnSuite(values, { borne: true });
}

const cible = (E = 30): Combatant =>
  (blessuresSurLeProfil({
    id: 't', name: 'Cible', label: 'Cible', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 0),
    conditions: [], skills: [], traumas: [], critEntriesSuffered: [], bodyShape: 'humanoide',
  })) as unknown as Combatant;

const LOCS: readonly HitLocation[] = LOCALISATIONS_DE_COUP;
const JEUX: JeuDeCritique[] = ['ldb', 'aa'];
/** Une ligne d'Amputation tirée : son jeu, sa Localisation, l'id attendu, le dé naturel et le dépassement. */
type CasDAmputation = { jeu: JeuDeCritique; loc: HitLocation; id: string; de: number; overkill: number };

/** Étapes d'un Flow rendu en `sequence` (le nœud puis sa suite) — lecture NOMINATIVE, aucune forme supposée. */
const flowEtapes = (f: Flow | undefined): Flow[] => (f && f.kind === 'sequence' ? f.etapes : f ? [f] : []);
/** Le nœud `test` d'un Flow qui EN EST un — rouge nommé sinon (jamais un `undefined` silencieux). */
function noeudDeTest(f: Flow | undefined): FlowTestNode {
  if (!f || f.kind !== 'test') throw new Error(`noeud test attendu, recu : ${f ? f.kind : 'rien'}`);
  return f;
}
/** Ops d'une feuille `effet` — la conséquence telle qu'elle partira à `applyOps`. */
const opsDe = (f: Flow | undefined): GameOp[] => spellOps(f, 'target');
/** Le Flow d'amputation d'une rangée NOMMÉE — dé de sévérité FORCÉ sur son propre `min`. */
function critFlowAmputation(jeu: JeuDeCritique, loc: HitLocation, entryId: string): Flow | undefined {
  const e = critiqueDoc(jeu, critTableKeyFor(loc), catalogueDuProcessus()).entries.find((x) => x.id === entryId)!;
  const r = resolveCritique(jeu, cible(), loc, { forcedRoll: e.min ?? 1 });
  expect(r.critique.rangee.id).toBe(entryId);
  return r.testFlow;
}

// ---------------------------------------------------------------------------------------------
// CORPS PARAMÉTRÉ — ce que les deux jeux tiennent à l'identique.
// ---------------------------------------------------------------------------------------------
describe.each(JEUX)('resolveCritique (%s) — invariants partagés par les deux jeux', (jeu) => {
  it('résout une entrée de la table de la Localisation, avec ses ops d’effet immédiat', () => {
    const r = resolveCritique(jeu, cible(), 'tete', { forcedRoll: lancerDuTableau(jeu, 'tete', makeRNG(1)) });
    expect(r.critique.localisation).toBe('tete');
    expect(typeof r.label).toBe('string');
    expect(Array.isArray(r.ops)).toBe(true); // PB + États en GameOp, appliqués par applyOps
    expect(critiqueDoc(jeu, critTableKeyFor('tete'), catalogueDuProcessus()).entries.some((e) => e.id === r.critique.rangee.id)).toBe(true);
  });

  it('le résolveur ne tire que le dé de la table, sur chaque rangée de chaque Localisation (#7587)', () => {
    for (const loc of LOCS) for (const { min } of critiqueDoc(jeu, critTableKeyFor(loc), catalogueDuProcessus()).entries) {
      let tires = 0;
      const de = seq(min ?? 1);
      resolveCritique(jeu, cible(), loc, { forcedRoll: lancerDuTableau(jeu, loc, { ...de, int: (a: number, b: number) => { tires++; return de.int(a, b); } } as RNG) });
      expect(tires, `${loc} ${min}`).toBe(1);
    }
  });

  it('les traumatismes produits portent la Localisation du critique', () => {
    for (let s = 1; s <= 40; s++) {
      for (const t of resolveCritique(jeu, cible(), 'corps', { forcedRoll: lancerDuTableau(jeu, 'corps', makeRNG(s)) }).traumas) expect(t.location).toBe('corps');
    }
  });

  it('chaque amputation porte la perte et ses Tests dans le Flow de la rangée', () => {
    for (const doc of CRITIQUE_DOCS.filter((d) => d.jeu === jeu)) {
      for (const e of doc.entries) {
        if (!e.amputation) continue;
        const { flow } = e.amputation;
        expect(flowHasTest(flow), e.id).toBe(true);
        expect(spellOps(flow, 'target')).toEqual(expect.arrayContaining([
          expect.objectContaining({ op: 'amputer', sequels: expect.arrayContaining([expect.any(String)]) }),
        ]));
        walkFlow(flow, (node) => {
          if (node.kind !== 'test') return;
          expect(node.test.difficulty, e.id).toBeTruthy();
          expect(node.test.skill, e.id).toEqual({ id: 'resistance' });
          expect(node.test.stake, e.id).toBeUndefined();
        });
      }
    }
  });

  it('chaque nœud `test` porte sa Difficulté et une branche `fail` qui applique quelque chose', () => {
    let count = 0;
    for (const doc of CRITIQUE_DOCS.filter((d) => d.jeu === jeu)) {
      for (const e of doc.entries) {
        if (!e.test) continue;
        count++;
        expect(e.test.kind, `${e.id}`).toBe('test');
        expect(e.test.test.difficulty, `${e.id} : difficulté absente`).toBeTruthy();
        expect(spellOps(e.test.echec, 'target').length, `${e.id} : branche fail vide`).toBeGreaterThan(0);
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  /**
   * Repli « Tableau des Bras » (LDB 76 l.21 : « Si un animal possède une Localisation sans Tableau de
   * Critiques, comme un tentacule, une queue ou une aile, faites un jet sur le Tableau des Bras et
   * décrivez le résultat de façon appropriée. ») — garde EXHAUSTIVE, la classe et pas les cas.
   */
  describe('repli Tableau des Bras (LDB 76 l.21)', () => {
    const shapes = catalogueDuProcessus()['localisation.json'].shapes;
    const producedLocs = new Set<HitLocation>();
    for (const entries of Object.values(shapes)) for (const e of entries) producedLocs.add(e.localisation);

    it('localisation.json (humanoide/serpent/araignee) ne produit que des locs déjà couvertes', () => {
      expect(producedLocs.size).toBeGreaterThan(0);
      for (const loc of producedLocs) expect(critiqueDoc(jeu, critTableKeyFor(loc), catalogueDuProcessus()).entries.length, `loc ${loc}`).toBeGreaterThan(0);
    });

    it('les 6 HitLocation résolvent sur une table DÉDIÉE (les deux côtés partagent la leur, aucun repli exercé)', () => {
      expect(critiqueDoc(jeu, critTableKeyFor('brasG'), catalogueDuProcessus()).entries).toBe(critiqueDoc(jeu, critTableKeyFor('brasD'), catalogueDuProcessus()).entries);
      expect(critiqueDoc(jeu, critTableKeyFor('jambeG'), catalogueDuProcessus()).entries).toBe(critiqueDoc(jeu, critTableKeyFor('jambeD'), catalogueDuProcessus()).entries);
      expect(critiqueDoc(jeu, critTableKeyFor('tete'), catalogueDuProcessus()).entries).not.toBe(critiqueDoc(jeu, critTableKeyFor('brasD'), catalogueDuProcessus()).entries);
      expect(critiqueDoc(jeu, critTableKeyFor('corps'), catalogueDuProcessus()).entries).not.toBe(critiqueDoc(jeu, critTableKeyFor('brasD'), catalogueDuProcessus()).entries);
      expect(critiqueDoc(jeu, critTableKeyFor('jambeG'), catalogueDuProcessus()).entries).not.toBe(critiqueDoc(jeu, critTableKeyFor('brasD'), catalogueDuProcessus()).entries);
      for (const loc of LOCS) expect(critiqueDoc(jeu, critTableKeyFor(loc), catalogueDuProcessus()).entries.length).toBeGreaterThan(0);
    });

    it('une loc SANS table dédiée (tentacule/queue/aile future) retombe réellement sur la table des Bras', () => {
      const bras = critiqueDoc(jeu, critTableKeyFor('brasD'), catalogueDuProcessus()).entries;
      for (const exotic of ['tentacule', 'queue', 'aile'] as unknown as HitLocation[]) {
        expect(critiqueDoc(jeu, critTableKeyFor(exotic), catalogueDuProcessus()).entries).toBe(bras);
      }
    });
  });
});

// ---------------------------------------------------------------------------------------------
// CE QUI DIVERGE — la SÉVÉRITÉ et le LIBELLÉ de journal, et rien d'autre.
// ---------------------------------------------------------------------------------------------
describe('sévérité et journal — les deux seules divergences entre les jeux', () => {
  it('LDB 18 l.17 ; #1595 c.6222318751 : −20 si 0 < dépassement < BE, strictement ; minimum 01', () => {
    const jet = (overkill: number, de = 50): number => resolveCritique('ldb', cible(45), 'corps', { forcedRoll: lancerDuTableau('ldb', 'corps', seq(de)), overkill }).roll; // BE 4
    expect(jet(0)).toBe(50);
    expect(jet(1)).toBe(30);
    expect(jet(3)).toBe(30);
    expect(jet(4), 'égalité : pas de −20').toBe(50);
    expect(jet(6)).toBe(50);
    expect(jet(1, 10), 'minimum 01').toBe(1);
  });

  it('AA 45 l.15 : +10 par Blessure au-delà de 0 — et le décalage pousse jusqu’à la ligne LÉTALE plafond', () => {
    expect(aaCriticalOffset(0)).toBe(0);
    expect(aaCriticalOffset(8)).toBe(80); // exemple AA 45 l.33
    // Torse, d100 40 + overkill 8 (+80) = 120 ≥ 116 → « Éventré » (Mort), AA 46 l.88.
    const r = resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', seq(40)), overkill: 8 });
    expect(r.roll).toBe(120);
    expect(r.label).toBe('Éventré');
    expect(r.critique.mortelle).toBe(true);
  });

  it('la Blessure critique désigne sa rangée dans la table du jeu qui l’a résolue', () => {
    const ldb = resolveCritique('ldb', cible(), 'corps', { forcedRoll: lancerDuTableau('ldb', 'corps', seq(15)) }).critique;
    const aa = resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', seq(15)) }).critique;
    expect(ldb.rangee.category).toBe(critEntryCodexCategory('corps', 'ldb'));
    expect(aa.rangee.category).toBe(critEntryCodexCategory('corps', 'aa'));
    expect(aa.rangee.category).not.toBe(ldb.rangee.category);
  });
});

describe('jeuDeCritique — la règle optionnelle choisit le jeu, `twice` reste au chemin LDB', () => {
  afterEach(() => resetRule('combat-aa-blessures'));

  it('défaut = LDB ; `combat-aa-blessures = aa` = Aux Armes ; Sauvagerie (`twice`) reste LDB', () => {
    expect(jeuDeCritique()).toBe('ldb');
    setRule('combat-aa-blessures', 'aa');
    expect(jeuDeCritique()).toBe('aa');
    expect(jeuDeCritique(true)).toBe('ldb'); // LDB 41 l.170 : l'Atout ne coexiste pas avec la variante
  });

  it('les deux jeux tirent des tables DIFFÉRENTES au même dé', () => {
    const aa = resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', seq(15)) });
    const ldb = resolveCritique('ldb', cible(), 'corps', { forcedRoll: lancerDuTableau('ldb', 'corps', seq(15)) });
    expect(aa.label).toBe("Rien qu'une égratignure !");
    expect(ldb.label).not.toBe(aa.label);
  });
});

// ---------------------------------------------------------------------------------------------
// LIVRE DE BASE — les lignes nommées (LDB 18).
// ---------------------------------------------------------------------------------------------
describe('Livre de base (LDB 18 « Traumatisme ») — lignes nommées', () => {
  it('le résultat 00 (létal) est mortel', () => {
    const r = resolveCritique('ldb', cible(), 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', makeRNG(1)) });
    if (r.roll === 100) expect(r.critique.mortelle).toBe(true);
  });

  it('la table Corps comporte des Fractures, qui réduisent Force et Agilité de 30', () => {
    for (let s = 1; s <= 60; s++) {
      const frac = resolveCritique('ldb', cible(), 'corps', { forcedRoll: lancerDuTableau('ldb', 'corps', makeRNG(s)) }).traumas.find((t) => t.label.startsWith('Fracture'));
      if (!frac) continue;
      expect(frac.ops).toContainEqual({ op: 'charMod', characteristic: 'force', mod: -30 });
      expect(frac.ops).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -30 });
      return;
    }
    throw new Error('aucune Fracture trouvée sur 60 seeds');
  });

  // « Doigt sectionné » (BRAS 81-85) : « Amputation (Accessible) », sans nœud `test` de rangée → le
  // critique ne consomme qu'UN dé (la sévérité), et rend le Test d'Amputation à ouvrir par la porte.
  it('Doigt sectionné : un SEUL dé au moteur, et le Test d’Amputation (Accessible) rendu à la porte', () => {
    const r = resolveCritique('ldb', cible(30), 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', seq(83)) }); // un seul dé : rien d'autre ne tire
    expect(r.critique.rangee.id).toBe('doigt-sectionne');
    const [perte, noeud] = flowEtapes(r.testFlow);
    expect(noeudDeTest(noeud).test).toMatchObject({ skill: { id: 'resistance' }, difficulty: 'accessible' });
    expect(opsDe(perte)).toEqual([{ op: 'amputer', sequels: ['doigt-ampute'], localisation: 'brasD' }]);
    expect(r.traumas).toEqual([]);                                    // la plaie vient de l'op, à l'application
  });

  it('Doigt sectionné : l’op POSE la plaie chirurgicale et la séquelle, quel que soit le sort du Test (l.121)', () => {
    const [perte] = flowEtapes(resolveCritique('ldb', cible(30), 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', seq(83)) }).testFlow);
    const c = cible(30);
    applyOps(c, opsDe(perte), { auteurId: null, idNeuf: idsDeTest });
    expect(c.traumas!.some((t) => t.needsSurgery && t.label.startsWith('Amputation'))).toBe(true);
    expect(c.traumas!.some((t) => t.traumaId === 'doigt-ampute')).toBe(true);
  });

  it('une amputation, une ligne : la plaie et la séquelle d’une même op sont nommées ensemble (#4911)', () => {
    const c = cible(30);
    const sortie = applyOps(c, [{ op: 'amputer', sequels: ['main-bras-ampute'], localisation: 'brasD' }], { auteurId: null, idNeuf: idsDeTest });
    expect(sortie).toEqual([entreeDeFait(c, {
      genre: 'sequelle', cible: 't', camp: campOf(c), fiches: [{ fiche: 'amputation-plaie', unites: 1 }, { fiche: 'main-bras-ampute', unites: 1 }], localisation: 'brasD', forme: 'humanoide', valeur: 2,
    })]);
  });

  it('toute op `amputer` des tables, sur une cible sans séquelle, rend une seule entrée : sa pose (#4911)', () => {
    const LIEU: Record<string, HitLocation> = { tete: 'tete', bras: 'brasD', corps: 'corps', jambe: 'jambeG' };
    const amputations = (o: unknown): Extract<GameOp, { op: 'amputer' }>[] =>
      Array.isArray(o) ? o.flatMap(amputations)
        : o && typeof o === 'object' ? [...((o as GameOp).op === 'amputer' ? [o as Extract<GameOp, { op: 'amputer' }>] : []), ...Object.values(o).flatMap(amputations)] : [];
    const parRangee = CRITIQUE_DOCS.flatMap((doc) => doc.entries.flatMap((e) => amputations(e).map((op) => ({ id: `${doc.jeu}/${e.id}`, op, lieu: LIEU[doc.localisation] }))));
    expect(parRangee.length, 'les tables portent des op `amputer`').toBeGreaterThan(0);
    for (const { id, op, lieu } of parRangee) {
      const sortie = opsAuxDes(cible(30), [op], { auteurId: null, idNeuf: idsDeTest, location: lieu }, desDuTest);
      expect(sortie.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte)), id).toEqual(['sequelle']);
    }
  });

  // LDB 18 l.271
  it('op `amputer` sur le deuxième œil : l’œil posé, puis la Cécité que le cumul de deux yeux atteint', () => {
    const c = cible(30);
    const amputerLOeil = (): EntreeDuJournal[] => applyOps(c, [{ op: 'amputer', sequels: ['oeil-perdu'], localisation: 'tete' }], { auteurId: null, idNeuf: idsDeTest });
    amputerLOeil();
    expect(faitsDe(amputerLOeil())).toEqual([
      { genre: 'sequelle', cible: 't', camp: campOf(c), fiches: [{ fiche: 'oeil-perdu', unites: 1 }], localisation: 'tete', forme: 'humanoide', valeur: 1 },
      { genre: 'sequelle', cible: 't', camp: campOf(c), fiches: [{ fiche: 'cecite', unites: 1 }], localisation: 'tete', forme: 'humanoide', valeur: 1, cumul: { nombre: 2, de: 'oeil-perdu' } },
    ]);
  });

  it('un borgne qui perd les deux yeux n’en a perdu que deux', () => {
    const c = cible(30);
    for (const unites of [1, 2]) applyOps(c, [{ op: 'amputer', sequels: ['oeil-perdu'], unites, localisation: 'tete' }], { auteurId: null, idNeuf: idsDeTest });
    expect(c.traumas!.find((t) => t.traumaId === 'oeil-perdu')!.count).toBe(2);
  });

  it('op `amputer` `cicatrisee` : la séquelle, sans la plaie à soigner', () => {
    const perdues = (cicatrisee: boolean) => {
      const c = cible(30);
      applyOps(c, [{ op: 'amputer', sequels: ['main-bras-ampute'], localisation: 'brasD', ...(cicatrisee ? { cicatrisee } : {}) }], { auteurId: null, idNeuf: idsDeTest });
      return c.traumas!.map((t) => t.traumaId);
    };
    expect([perdues(false), perdues(true)]).toEqual([['amputation-plaie', 'main-bras-ampute'], ['main-bras-ampute']]);
  });

  // LDB 18 l.237
  it('une marque de saignement au bras (Blessure béante) n’est pas la plaie : l’op `amputer` au même bras pose la plaie', () => {
    const r = resolveCritique('ldb', cible(), 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', seq(48)) });
    expect(r.critique.rangee.id).toBe('blessure-beante');
    const c = cible();
    c.traumas = avecSequelles(c.traumas, r.traumas);
    const sortie = applyOps(c, [{ op: 'amputer', sequels: ['main-bras-ampute'], localisation: 'brasD' }], { auteurId: null, idNeuf: idsDeTest });
    expect(faitsDe(sortie).map((f) => f.genre === 'sequelle' && f.fiches.map((x) => 'fiche' in x && x.fiche))).toEqual([['amputation-plaie', 'main-bras-ampute']]);
  });

  it('« Bouche explosée » : le 1d10 de la LIGNE (`unites`) pilote le comptage de bout en bout', () => {
    // d100=83 → « Bouche explosée » (81-85) ; le 1d10 des dents DÉCLARÉ par la ligne (`amputer.unites`)
    // est tiré par l'op, à l'application — c'est une QUANTITÉ, pas un Test.
    const [perte] = flowEtapes(resolveCritique('ldb', cible(30), 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', seq(83)) }).testFlow);
    const c = cible(30);
    opsAuxDes(c, opsDe(perte), { auteurId: null, idNeuf: idsDeTest }, seq(7));
    const dents = c.traumas!.find((t) => t.traumaId === 'dents-perdues')!;
    expect(dents.count).toBe(7);
    expect(dents.ops).toContainEqual({ op: 'charMod', characteristic: 'sociabilite', mod: -3 }); // 7 dents = 3 paires
  });

  it('« Pied sectionné » : l’op pose la plaie chirurgicale ET la séquelle permanente de mobilité', () => {
    const [perte] = flowEtapes(resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(95)) }).testFlow); // 94-96
    const c = cible(30);
    applyOps(c, opsDe(perte), { auteurId: null, idNeuf: idsDeTest });
    expect(c.traumas!.some((t) => t.needsSurgery)).toBe(true);
    expect(c.traumas!.some((t) => t.ops?.some((o) => o.op === 'moveScale') && !t.needsSurgery)).toBe(true);
  });

  it('la séquelle permanente survit à la Chirurgie (le membre reste absent)', () => {
    const [perte] = flowEtapes(resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(95)) }).testFlow);
    const c = cible(30);
    applyOps(c, opsDe(perte), { auteurId: null, idNeuf: idsDeTest });
    c.criticalWounds = 1;
    removeSurgicalTrauma(c, surgeryTraumas(c)[0].uid); // opère la plaie chirurgicale
    expect(c.traumas!.some((t) => t.needsSurgery)).toBe(false); // plaie réparée
    expect(c.traumas!.some((t) => t.ops?.some((o) => o.op === 'moveScale'))).toBe(true); // mobilité réduite à VIE
  });

  // #195 — variantes de la table JAMBE.
  it('Orteil contusionné : le nœud de la rangée part en `testFlow` (Résistance) — la pénalité d’Agilité est sa branche `fail`', () => {
    const r = resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(5)) }); // 5 = crit « Orteil contusionné »
    const n = r.testFlow as Extract<typeof r.testFlow, { kind: 'test' }>;
    expect(n.kind).toBe('test');
    expect(n.test.skill).toEqual({ id: 'resistance' }); // LDB 18 l.167 : « Test de Résistance » (la COMPÉTENCE)
    expect(spellOps(n.echec, 'target')).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 });
    expect(spellOps(n.reussite, 'target')).toEqual([]); // Test réussi : aucune pénalité
    expect(r.ops.some((o) => o.op === 'charMod')).toBe(false); // l'issue vient de la porte, pas du moteur
  });
  it('l’entrée porte une note maison traçant la valeur `durationRounds` (règle stricte 7)', () => {
    const e = critiqueDoc('ldb', critTableKeyFor('jambeD'), catalogueDuProcessus()).entries.find((x) => x.id === 'orteil-contusionne')!;
    expect(e.maison).toBeTruthy();
    expect(spellOps(e.test!.echec, 'target')[0]).toMatchObject({ op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 });
  });

  // « Tendon rompu » (71-75) : « Votre jambe devient inutilisable (voir Membres Amputés) » = disable DIRECT,
  // sans Test ni Difficulté d'amputation → séquelle permanente `membre-inferieur-ampute`, PAS de plaie chirurgicale.
  it('Tendon rompu : séquelle permanente « membre inférieur amputé » SANS plaie chirurgicale ni test d’amputation', () => {
    const r = resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(72, 40)) }); // 72 = crit ; 40 = le nœud `test` (Difficile) de la ligne
    const disable = r.traumas.find((t) => t.traumaId === 'membre-inferieur-ampute')!;
    expect(disable).toBeTruthy();
    expect(disable.ops?.some((o) => o.op === 'moveScale')).toBe(true);
    expect(disable.ops).toContainEqual({ op: 'skillMod', skill: { id: 'esquive' }, mod: -20 });
    expect(disable.needsSurgery).toBeFalsy(); // pas une amputation chirurgicale : membre inutilisable
    expect(r.traumas.some((t) => t.needsSurgery && t.label === 'Amputation')).toBe(false);
    expect(r.traumas.some((t) => t.label.startsWith('Déchirure'))).toBe(true); // + Déchirure musculaire (Majeur)
  });

  // LDB 18 l.180/235-237.
  it('Pied écrasé : la plaie à échéance est posée avant le premier Test', () => {
    const r = resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(92)) });
    expect(r.critique.rangee.id).toBe('pied-ecrase');
    const plaie = r.traumas.find((t) => t.needsSurgery && t.label === 'Amputation')!;
    expect(plaie.joursDus).toEqual({ echeance: 'perteDuMembre', de: { n: 1, sides: 10 } });
    expect(plaie.amputateSequel).toBe('membre-inferieur-ampute');
    expect(r.traumas.some((t) => t.traumaId === 'orteil-ampute')).toBe(false); // rien n'est perdu avant le Test
  });
  it('Pied écrasé : sur un ÉCHEC à −2 DR, l’op retire 3 orteils SANS doubler la plaie à échéance', () => {
    const r = resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(92)) });
    const n = noeudDeTest(r.testFlow);
    const [perte] = flowEtapes(n.echec);
    const c = cible(30);
    c.traumas = avecSequelles(c.traumas, r.traumas);
    applyOps(c, opsDe(perte), { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(-2) });
    const orteil = c.traumas!.find((t) => t.traumaId === 'orteil-ampute')!;
    expect(orteil.count).toBe(3); // 1 + 2 DR
    expect(orteil.ops).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -3 });
    expect(orteil.ops).toContainEqual({ op: 'charMod', characteristic: 'capacite-de-combat', mod: -3 });
    const plaies = c.traumas!.filter((t) => t.needsSurgery && t.label === 'Amputation');
    expect(plaies).toHaveLength(1);                        // une seule plaie par membre
    expect(plaies[0].joursDus).toEqual({ echeance: 'perteDuMembre', de: { n: 1, sides: 10 } });           // et son échéance est intacte
  });
  it('Pied écrasé : Test RÉUSSI → aucun orteil perdu, mais le pied reste une plaie chirurgicale', () => {
    const r = resolveCritique('ldb', cible(30), 'jambeD', { forcedRoll: lancerDuTableau('ldb', 'jambeD', seq(92)) });
    expect(spellOps(noeudDeTest(r.testFlow).reussite, 'target')).toEqual([]); // réussite : rien
    const plaie = r.traumas.find((t) => t.needsSurgery && t.label === 'Amputation')!;
    expect(plaie.joursDus).toEqual({ echeance: 'perteDuMembre', de: { n: 1, sides: 10 } });
    expect(plaie.amputateSequel).toBe('membre-inferieur-ampute');
  });
});

// ---------------------------------------------------------------------------------------------
// AUX ARMES — les lignes nommées (AA 42-46).
// ---------------------------------------------------------------------------------------------
describe('Aux Armes (AA 42-46, approche alternative) — lignes nommées', () => {
  it('la colonne « Blessures » (AA 45 l.19) est une op `wounds` EN TÊTE, suivie des États immédiats', () => {
    // Torse, d100 15 → « Rien qu'une égratignure ! » (11-20) : Blessures 1 + 1 État Hémorragique.
    const r = resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', seq(15)) });
    expect(r.label).toBe("Rien qu'une égratignure !");
    expect(r.ops).toEqual([{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: { id: 'hemorragique' }, value: 1 }]);
    expect(r.critique.mortelle).toBe(false);
  });

  it('nœud `test` de la rangée : RENDU par `testFlow`, jamais roulé — sa branche `fail` porte l’À Terre (AA 46 l.71)', () => {
    // Torse 21-25 « Coup au ventre » : 1 Sonné + Résistance Facile (+40) sous peine À Terre.
    const r = resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', seq(22)) });
    expect(r.label).toBe('Coup au ventre');
    expect(r.ops).toEqual([{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: { id: 'sonne' }, value: 1 }]);
    const n = r.testFlow as Extract<typeof r.testFlow, { kind: 'test' }>;
    expect(n.test.difficulty).toBe('facile');
    expect(spellOps(n.echec, 'target')).toEqual([{ op: 'condition', id: { id: 'a-terre' }, value: 1 }]);
  });

  it('lignes triviales « T » (AA 46 l.13) DÉRIVÉES — non létales et sans perte de Blessure', () => {
    expect(critiqueTriviale('aa', 'brasD', 5)).toBe(true);   // 01-10 « Choc au poignet » = T
    expect(critiqueTriviale('aa', 'brasD', 25)).toBe(false); // 21-25 « Coupure mineure » = 1 Blessure
    // Une ligne LÉTALE ne perd aucune Blessure (« Mort » n'a pas de colonne) et n'est POURTANT pas
    // triviale : la clause `!lethal` de la dérivation porte tout le poids ici. Sans elle, une mort
    // n'incrémenterait plus `criticalWounds` (AA 46 l.7 : le compte qui tue).
    for (const doc of CRITIQUE_DOCS) {
      for (const e of doc.entries) {
        if (!e.lethal) continue;
        expect((e.ops ?? []).some((o) => o.op === 'wounds'), `${e.id} : une létale sans op wounds`).toBe(false);
        expect(critiqueTriviale(doc.jeu, doc.localisation === 'bras' ? 'brasD' : doc.localisation === 'jambe' ? 'jambeD' : doc.localisation, e.min ?? 1), `${e.id} : la mort est comptée triviale`).toBe(false);
      }
    }
  });

  it('les 6 rangées triviales sont EXACTEMENT celles qui ne perdent aucune Blessure (bijection re-mesurée)', () => {
    // CRB 038 l.72-76 : un 0 dans la colonne Wounds ne désigne pas le « T » d'Aux Armes.
    const triviales = CRITIQUE_DOCS.filter((d) => d.jeu !== 'crb').flatMap((d) => d.entries.filter((e) => !e.lethal && !(e.ops ?? []).some((o) => o.op === 'wounds')).map((e) => e.id));
    expect(triviales.sort()).toEqual(['aa-bras-01', 'aa-bras-11', 'aa-corps-01', 'aa-jambe-01', 'aa-jambe-11', 'aa-tete-01']);
  });

  it('mort par accumulation de Blessures Critiques (l.73)', () => {
    expect(aaDeathByCriticalCount(true, 0, 3, 2)).toBe(true);   // Inconscient + 0 PB + 3 > BE 2
    expect(aaDeathByCriticalCount(false, 0, 3, 2)).toBe(false); // pas Inconscient
    expect(aaDeathByCriticalCount(true, 4, 3, 2)).toBe(false);  // PB > 0
    expect(aaDeathByCriticalCount(true, 0, 2, 2)).toBe(false);  // 2 n'est pas > 2
  });

  // #125 / #153 — sous-effets RÉCURRENTS/chiffrés STRUCTURÉS (GameOp à durée, op `disarm`).
  it('« Choc au bras » (bras 11-20, l.113) : lâche l’objet + main inutilisable 1d10−BE Rounds', () => {
    const r = resolveCritique('aa', cible(), 'brasG', { forcedRoll: lancerDuTableau('aa', 'brasG', seq(15)) });
    expect(r.label).toBe('Choc au bras');
    expect(r.ops).toEqual([
      { op: 'disarm' },
      {
        op: 'maxWeaponHands', hands: 1,
        durationRounds: { minimum: 1, of: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { bonusOf: 'endurance' }, facteur: -1 } }] } }, membreInutilisable: 'main',
      },
    ]);
  });

  it('« Clef de bras » (bras 51-55, l.118) : lâche l’objet + bras inutilisable 1d10 Rounds', () => {
    const r = resolveCritique('aa', cible(), 'brasG', { forcedRoll: lancerDuTableau('aa', 'brasG', seq(53)) });
    expect(r.ops).toEqual([{ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }, { op: 'disarm' }, { op: 'maxWeaponHands', hands: 1, durationRounds: { dice: { n: 1, sides: 10 } }, membreInutilisable: 'bras' }]);
  });

  it('« Clavicule tordue » (corps 41-45, l.144) : lâche l’objet + bras inutilisable 1d10 Rounds', () => {
    const r = resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', seq(43)) });
    expect(r.ops).toEqual([{ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }, { op: 'disarm' }, { op: 'maxWeaponHands', hands: 1, durationRounds: { dice: { n: 1, sides: 10 } }, membreInutilisable: 'bras' }]);
  });

  it('« Cheville tordue » (jambe 21-25, l.166) : −10 Ag pendant 1d10 Rounds', () => {
    const r = resolveCritique('aa', cible(), 'jambeG', { forcedRoll: lancerDuTableau('aa', 'jambeG', seq(23)) });
    expect(r.ops).toEqual([{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }, { op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: { dice: { n: 1, sides: 10 } } }]);
  });

  it('« Genou tordu » (jambe 51-55, l.170) : −20 Ag pendant 1d10 Rounds', () => {
    const r = resolveCritique('aa', cible(), 'jambeG', { forcedRoll: lancerDuTableau('aa', 'jambeG', seq(53)) });
    expect(r.ops).toEqual([{ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }, { op: 'charMod', characteristic: 'agilite', mod: -20, durationRounds: { dice: { n: 1, sides: 10 } } }]);
  });

  it('« Orteil contusionné » (jambe 01-10, l.164) : la branche `fail` du nœud rendu porte −10 Ag 1 Round', () => {
    const r = resolveCritique('aa', cible(), 'jambeG', { forcedRoll: lancerDuTableau('aa', 'jambeG', seq(5)) });
    expect(r.label).toBe('Orteil contusionné');
    expect(r.ops).toEqual([]); // aucun effet immédiat : tout tient au Test
    const n = r.testFlow as Extract<typeof r.testFlow, { kind: 'test' }>;
    expect(spellOps(n.echec, 'target')).toEqual([{ op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 1 }]);
  });

  it('« Perte d’équilibre » (jambe 11-20, l.165) : le nœud teste l’ATHLÉTISME, pas la Résistance', () => {
    const r = resolveCritique('aa', cible(), 'jambeG', { forcedRoll: lancerDuTableau('aa', 'jambeG', seq(15)) });
    expect(r.label).toBe("Perte d'équilibre");
    const n = r.testFlow as Extract<typeof r.testFlow, { kind: 'test' }>;
    expect(n.test.skill).toEqual({ id: 'athletisme' }); // AA 46 l.95
    expect(spellOps(n.echec, 'target')).toEqual([{ op: 'condition', id: { id: 'a-terre' }, value: 1 }]);
    expect(critiqueDoc('aa', critTableKeyFor('jambeG'), catalogueDuProcessus()).entries.find((e) => e.id === 'aa-jambe-11')!.test!.test.skill).toEqual({ id: 'athletisme' });
  });

  // LDB 18 l.235.
  it('« Oreille mutilée » (tête 61-65, l.235) : AUCUN dé consommé, un nœud de Résistance Accessible rendu', () => {
    const r = resolveCritique('aa', cible(), 'tete', { forcedRoll: lancerDuTableau('aa', 'tete', seq(63)) }); // un SEUL dé : la sévérité ; aucun autre jet ici
    expect(r.label).toBe('Oreille mutilée');
    // Les États du Test (À Terre / Sonné / Inconscient, l.235) ne sont pas pré-décidés au moteur : seuls
    // restent les effets IMMÉDIATS que la ligne inflige (Blessures, Assourdi, Hémorragique).
    expect(r.ops.flatMap((o) => (o.op === 'condition' ? [o.id.id] : []))).toEqual(['assourdi', 'hemorragique']);
    expect(r.traumas).toEqual([]);                              // ni plaie ni séquelle pré-posées
    const [perte, noeud] = flowEtapes(r.testFlow);
    expect(noeudDeTest(noeud).test.skill).toEqual({ id: 'resistance' });   // LDB 18 l.235
    expect(noeudDeTest(noeud).test.difficulty).toBe('accessible');
    expect(spellOps(noeudDeTest(noeud).reussite, 'target')).toEqual([]);
    expect(opsDe(perte)).toEqual([{ op: 'amputer', sequels: ['oreille-perdue'], localisation: 'tete' }]);
  });

  it('« Oreille mutilée » : les États du Test sont ÉCHELONNÉS par DR dans la branche `fail` (LDB 18 l.76)', () => {
    const n = noeudDeTest(flowEtapes(resolveCritique('aa', cible(), 'tete', { forcedRoll: lancerDuTableau('aa', 'tete', seq(63)) }).testFlow)[1]);
    const fail = n.echec as Extract<Flow, { kind: 'sequence' }>;
    expect(opsDe(fail.etapes[0])).toEqual([{ op: 'condition', id: { id: 'a-terre' }, value: 1 }]);
    const paliers = fail.etapes.slice(1).map((etape) => etape as Extract<Flow, { kind: 'si' }>);
    expect(paliers.map((pal) => pal.condition)).toEqual([
      { kind: 'slThreshold', op: '<=', value: -2 },
      { kind: 'slThreshold', op: '<=', value: -4 },
    ]);
    expect(paliers.map((pal) => opsDe(pal.alors))).toEqual([
      [{ op: 'condition', id: { id: 'sonne' }, value: 1 }],
      [{ op: 'condition', id: { id: 'inconscient' }, value: 1, finDeRencontre: true }], // LDB 18 l.53, #4948
    ]);
  });

  it('« Main mutilée » (LDB bras 94-96, l.124) : DEUX Tests — la rangée PUIS l’amputation, la séquelle HORS du Test', () => {
    // RAW l.124 : « Vous perdez votre main – Amputation (Difficile). […] Réussissez un Test de
    // Résistance Difficile (-20) ou gagnez les États Sonné et À Terre » — deux jets, pas un doublon.
    const [rangee, amputation] = flowEtapes(critFlowAmputation('ldb', 'brasD', 'main-mutilee'));
    expect(noeudDeTest(rangee).test.difficulty).toBe('difficile');
    const [perte, noeud] = flowEtapes(amputation);
    expect(noeudDeTest(noeud).test.difficulty).toBe('difficile');
    expect(opsDe(perte)).toEqual([{ op: 'amputer', sequels: ['main-bras-ampute'], localisation: 'brasD' }]);
  });

  it('« Pied écrasé » (l.180) : le DR du premier Test règle la perte, avant le Test de plaie', () => {
    const r = resolveCritique('aa', cible(), 'jambeD', { forcedRoll: lancerDuTableau('aa', 'jambeD', seq(50, 5)), overkill: 6 });
    expect(r.label).toBe('Pied écrasé');
    const gate = noeudDeTest(r.testFlow);
    expect(gate.test.difficulty).toBe('accessible');
    expect(flowEtapes(gate.reussite)).toEqual([]);

    const [perte, plaie] = flowEtapes(gate.echec);
    expect(opsDe(perte)).toEqual([
      { op: 'condition', id: { id: 'a-terre' }, value: 1 },
      { op: 'amputer', sequels: ['orteil-ampute'], localisation: 'jambeD', unitesParDR: { every: 1, amount: 1, enCasDEchec: true } },
    ]);
    expect(noeudDeTest(plaie).test.difficulty).toBe('accessible');
    expect(opsDe(noeudDeTest(plaie).echec).map((op) => op.op)).toEqual(['condition', 'condition', 'condition']);
  });

  // ESCALADE de la ligne (LDB 18 l.122 « Pour chaque Round au cours duquel vous ne recevez pas d'Aide
  // Médicale, vous perdez un autre doigt » ; l.180 pour le délai de Chirurgie) : elle vit SUR la plaie
  // chirurgicale, que le nœud d'Amputation ne pose qu'à la porte — le critère doit donc la CRÉER.
  it.each<CasDAmputation>([
    { jeu: 'ldb', loc: 'brasD', id: 'main-ouverte', de: 88, overkill: 0 },
    { jeu: 'aa', loc: 'brasD', id: 'aa-bras-116', de: 98, overkill: 2 }, // 98 + 2×10 = 118
  ])('« Main ouverte » ($jeu, l.122) : la plaie chirurgicale PORTE l’escalade par Round', ({ jeu, loc, id, de, overkill }) => {
    const r = resolveCritique(jeu, cible(), loc, { forcedRoll: lancerDuTableau(jeu, loc, seq(de)), overkill });
    expect(r.critique.rangee.id).toBe(id);
    const plaie = r.traumas.find((t) => t.needsSurgery && t.label === 'Amputation')!;
    expect(plaie, 'aucune plaie chirurgicale : l’escalade par Round n’a plus de porteur').toBeTruthy();
    expect(plaie.perRound).toEqual({ versTraumaId: 'doigt-ampute' });
    expect(plaie.awaitingMedicalAid).toBe(true);
    expect(plaie.location).toBe(loc);
  });

  it.each<CasDAmputation>([
    { jeu: 'ldb', loc: 'jambeD', id: 'pied-ecrase', de: 92, overkill: 0 },
    { jeu: 'aa', loc: 'jambeD', id: 'aa-jambe-106', de: 90, overkill: 2 }, // 90 + 2×10 = 110
  ])('« Pied écrasé » ($jeu, l.180) : la MEME plaie porte le délai de Chirurgie', ({ jeu, loc, id, de, overkill }) => {
    const r = resolveCritique(jeu, cible(), loc, { forcedRoll: lancerDuTableau(jeu, loc, seq(de)), overkill });
    expect(r.critique.rangee.id).toBe(id);
    const plaies = r.traumas.filter((t) => t.needsSurgery && t.label === 'Amputation');
    expect(plaies, 'une plaie chirurgicale et une seule par membre').toHaveLength(1);
    expect(plaies[0].joursDus).toEqual({ echeance: 'perteDuMembre', de: { n: 1, sides: 10 } });
    expect(plaies[0].amputateSequel).toBe('membre-inferieur-ampute');
  });

  it('« Main ouverte » : sur le chemin RÉEL, l’op `amputer` NE DOUBLE PAS la plaie qui porte l’escalade', () => {
    const r = resolveCritique('ldb', cible(), 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', seq(88)) });
    const c = cible();
    c.traumas = avecSequelles(c.traumas, r.traumas);                                   // ce qu'`applyCriticalToTarget` pose avant la porte
    const [perte] = flowEtapes(r.testFlow);
    applyOps(c, opsDe(perte), { auteurId: null, idNeuf: idsDeTest });                           // ce que la porte applique en jouant le nœud
    const plaies = c.traumas!.filter((t) => t.needsSurgery && t.label === 'Amputation');
    expect(plaies).toHaveLength(1);
    expect(plaies[0].perRound, 'l’escalade a été perdue à l’application').toEqual({ versTraumaId: 'doigt-ampute' });
    expect(c.traumas!.some((t) => t.traumaId === 'doigt-ampute'), 'le doigt de la ligne n’est pas posé').toBe(true);
  });

  it('« Mâchoire mutilée » : la QUANTITÉ (1d10 dents) reste un dé de l’op, pas un Test (l.235)', () => {
    const [, amputation] = flowEtapes(critFlowAmputation('ldb', 'tete', 'machoire-mutilee'));
    const [perte] = flowEtapes(amputation);
    expect(opsDe(perte)).toEqual([
      { op: 'amputer', sequels: ['langue-amputee', 'dents-perdues'], localisation: 'tete', unites: { dice: { n: 1, sides: 10 } } },
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// AMPUTATION DIFFÉRÉE — même patron pour les deux jeux (« Une fois la rencontre terminée… »).
// ---------------------------------------------------------------------------------------------
describe.each<{ jeu: JeuDeCritique; roll: number }>([
  { jeu: 'ldb', roll: 48 },
  { jeu: 'aa', roll: 58 },
])('amputation DIFFÉRÉE ($jeu) — « Une fois la rencontre terminée… » (l.171)', ({ jeu, roll }) => {
  const marqueur = () => resolveCritique(jeu, cible(30), 'jambeD', { forcedRoll: lancerDuTableau(jeu, 'jambeD', seq(roll)) }); // un seul dé : rien d'autre ne tire

  it('ARME le nœud sur le marqueur `pendingAmputation` : aucun dé, aucune séquelle, aucun État ici', () => {
    const r = marqueur();
    expect(r.label).toBe("Coupure à l'orteil");
    expect(r.testFlow).toBeUndefined();                    // le Test ne part PAS dans le geste du critique
    expect(r.traumas.find((t) => t.pendingAmputation)!.label).toBe("Coupure à l'orteil");
    expect(r.traumas.some((t) => t.needsSurgery)).toBe(false);
    // Seuls restent les effets IMMÉDIATS de la ligne (Blessures + Hémorragique) : aucun État du Test.
    expect(r.ops.flatMap((o) => (o.op === 'condition' ? [o.id.id] : []))).toEqual(['hemorragique']);
  });

  it('le nœud ARMÉ est le GATE Intermédiaire (l.171) dont l’échec joue le Test d’Amputation Accessible (l.235)', () => {
    const gate = noeudDeTest(marqueur().traumas.find((t) => t.pendingAmputation)!.pendingAmputation);
    expect(gate.test.skill).toEqual({ id: 'resistance' });
    expect(gate.test.difficulty).toBe('intermediaire');
    expect(spellOps(gate.reussite, 'target')).toEqual([]);   // gate réussi → PAS d'amputation du tout
    const [perte, interne] = flowEtapes(gate.echec);
    expect(noeudDeTest(interne).test.difficulty).toBe('accessible');
    expect(opsDe(perte)).toEqual([{ op: 'amputer', sequels: ['orteil-ampute'], localisation: 'jambeD' }]);
  });

  it('les DEUX Tests portent des LIBELLÉS distincts — deux « Résistance » homonymes seraient injoignables', () => {
    const gate = noeudDeTest(marqueur().traumas.find((t) => t.pendingAmputation)!.pendingAmputation);
    const interne = noeudDeTest(flowEtapes(gate.echec)[1]);
    expect(gate.test.label).toBe('Perte de l’orteil');
    expect(interne.test.label).toBe('Plaie d’amputation');
  });

  it('`prendreAmputationsDifferees` CONSOMME le marqueur et rend le Flow à ouvrir par la porte', () => {
    const c = cible(30);
    c.traumas = avecSequelles(c.traumas, marqueur().traumas);
    const dus = prendreAmputationsDifferees(c);
    expect(dus.map((d) => d.label)).toEqual(["Coupure à l'orteil"]);
    expect(dus[0].flow.kind).toBe('test');
    expect(c.traumas!.some((t) => t.pendingAmputation)).toBe(false);   // marqueur consommé
    expect(prendreAmputationsDifferees(c)).toEqual([]);                // et non rejouable
  });
});

// ---------------------------------------------------------------------------------------------
// SÉQUELLES PERMANENTES et LECTURE d'un id subi.
// ---------------------------------------------------------------------------------------------
describe('permanentAmputations — séquelles permanentes par id de fiche (LDB 18 l.231-283, DROITIER)', () => {
  it('jambe : pied (membre-inferieur-ampute) → Mouvement ÷2 + −20 Esquive ; orteil → −1 Ag/CC', () => {
    const [pied] = permanentAmputations(['membre-inferieur-ampute'], 'jambeG');
    expect(pied.ops?.some((o) => o.op === 'moveScale')).toBe(true);
    expect(pied.ops).toContainEqual({ op: 'skillMod', skill: { id: 'esquive' }, mod: -20 });
    const [orteil] = permanentAmputations(['orteil-ampute'], 'jambeD');
    expect(orteil.ops).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -1 });
    expect(orteil.ops).toContainEqual({ op: 'charMod', characteristic: 'capacite-de-combat', mod: -1 });
  });
  it('bras (DROIT ou GAUCHE) main amputée : interdit d’arme à 2 mains, AUCUN charMod (#101 LDB 18 l.261)', () => {
    for (const loc of ['brasD', 'brasG'] as const) {
      const [main] = permanentAmputations(['main-bras-ampute'], loc);
      expect(main.ops?.some((o) => o.op === 'maxWeaponHands')).toBe(true);
      expect(main.ops?.some((o) => o.op === 'charMod')).toBeFalsy(); // la pénalité −20 est portée par amputationCombatPenalty
    }
  });
  it('bras : doigt (perte d’UN doigt) → count 1, AUCUN charMod (#101 LDB 18 l.249), pas la règle de la main', () => {
    const [doigt] = permanentAmputations(['doigt-ampute'], 'brasD');
    expect(doigt.traumaId).toBe('doigt-ampute');
    expect(doigt.count).toBe(1);
    expect(doigt.ops?.some((o) => o.op === 'charMod')).toBeFalsy();
    expect(doigt.ops?.some((o) => o.op === 'maxWeaponHands')).toBeFalsy();
  });
  it('tête : « Coup défigurant » cumule œil (−5 Soc) + nez (−20 Soc)', () => {
    const s = permanentAmputations(['nez-ampute', 'oeil-perdu'], 'tete');
    expect(s.map((x) => x.traumaId).sort()).toEqual(['nez-ampute', 'oeil-perdu']);
    expect(s.find((x) => x.traumaId === 'nez-ampute')!.ops).toContainEqual({ op: 'charMod', characteristic: 'sociabilite', mod: -20 });
  });
  it('tête : « Mâchoire mutilée » — la LIGNE fait perdre 1d10 dents (`unites`), la langue n’est pas comptée', () => {
    const s = permanentAmputations(['langue-amputee', 'dents-perdues'], 'tete', 4);
    expect(s.find((x) => x.traumaId === 'langue-amputee')!.ops).toContainEqual({ op: 'skillMod', skill: { id: 'langue' }, mod: -100 });
    expect(s.find((x) => x.traumaId === 'langue-amputee')!.count).toBeUndefined(); // séquelle non cumulative
    const dents = s.find((x) => x.traumaId === 'dents-perdues')!;
    expect(dents.count).toBe(4);
    expect(dents.ops).toContainEqual({ op: 'charMod', characteristic: 'sociabilite', mod: -2 }); // 4 dents = 2 paires
  });
  it('les pertes de dents de Critiques utilisent un dé de quantité en table de Tête', () => {
    for (const doc of CRITIQUE_DOCS) {
      for (const e of doc.entries) {
        const pertes = spellOps(e.amputation?.flow, 'target')
          .filter((op) => op.op === 'amputer')
          .filter((op) => op.sequels.includes('dents-perdues'));
        for (const perte of pertes) {
          expect(doc.localisation, e.id).toBe('tete');
          expect(perte.unites, e.id).toEqual({ dice: { n: 1, sides: 10 } });
        }
      }
    }
  });
});

describe('findCritEntrySuffered — UNE boucle sur les documents (id subi → entrée + table + jeu)', () => {
  it('retrouve une entrée de CHAQUE document, avec sa table et son jeu', () => {
    for (const doc of CRITIQUE_DOCS) {
      const found = findCritEntrySuffered(doc.entries[0].id)!;
      expect(found, `${doc.id}`).toBeTruthy();
      expect(found.table).toBe(doc.localisation);
      expect(found.jeu).toBe(doc.jeu);
    }
  });
  it('la catégorie Codex de chaque document est celle que déclare son exposition (`niche.categories`)', () => {
    const edit = expositionDesCritiques.edit;
    const declarees = 'niche' in edit ? edit.niche.categories : {};
    expect(Object.values(declarees).sort()).toEqual(CRITIQUE_DOCS.map((d) => suiteDesEntrees(d.id)).sort());
    for (const doc of CRITIQUE_DOCS) {
      const attendue = Object.keys(declarees).find((c) => declarees[c] === suiteDesEntrees(doc.id));
      expect(attendue, doc.id).toBeDefined();
      expect(critEntryCodexCategory(doc.localisation, doc.jeu), doc.id).toBe(attendue);
    }
  });
  it('un id inconnu rend `undefined` (aucune levée : le Codex reste défensif)', () => {
    expect(findCritEntrySuffered('id-qui-n-existe-pas')).toBeUndefined();
  });
});

describe('CriticalResolved.naturel : le dé du tableau, avant le modificateur de sévérité (LDB 10 l.769 ; #1595 c.6227274650 Q3)', () => {
  it('le naturel se tire au dé que porte le tableau de la localisation (LDB 18 l.53 ; AA 45 l.11 ; #1667)', () => {
    setEnTete('aaCriticalsCorps', [{ ancetre: '[criticals-aa-corps]', champ: 'die', valeur: { n: 1, sides: 10 } }]);
    try {
      const naturels = Array.from({ length: 50 }, (_, s) => resolveCritique('aa', cible(), 'corps', { forcedRoll: lancerDuTableau('aa', 'corps', makeRNG(s + 1)) }).naturel!);
      expect(Math.max(...naturels)).toBeLessThanOrEqual(10);
      expect(Math.min(...naturels)).toBeGreaterThanOrEqual(1);
    } finally {
      resetData();
    }
  });
  it('aa, 8 Blessures au-delà de 0 : roll 128, naturel 48 (AA 45 l.15)', () => {
    const r = resolveCritique('aa', cible(), 'corps', { overkill: 8, forcedRoll: 48 });
    expect(r.roll).toBe(128);
    expect(r.naturel).toBe(48);
  });
  it('ldb, dépassement sous le BE : roll 28, naturel 48 (LDB 18 l.17)', () => {
    const r = resolveCritique('ldb', cible(), 'corps', { overkill: 1, forcedRoll: 48 });
    expect(r.roll).toBe(28);
    expect(r.naturel).toBe(48);
  });
});

describe('Aux Armes : la dernière rangée de chaque table est ouverte (AA 46 l.38, l.63, l.88, l.113)', () => {
  const OUVERTES: [HitLocation, 'tete' | 'bras' | 'corps' | 'jambe', string][] = [
    ['tete', 'tete', 'aa-tete-00'], ['brasD', 'bras', 'aa-bras-136'], ['corps', 'corps', 'aa-corps-116'], ['jambeD', 'jambe', 'aa-jambe-126'],
  ];
  it.each(OUVERTES)('%s : la donnée écrit `max: null`, les rangées lues l’ouvrent', (_loc, cle, id) => {
    const rangees = critTableRows('aa', cle);
    const derniere = critiqueDoc('aa', critTableKeyFor(_loc), catalogueDuProcessus()).entries[critiqueDoc('aa', critTableKeyFor(_loc), catalogueDuProcessus()).entries.length - 1];
    expect(derniere.id).toBe(id);
    expect(derniere.max).toBeNull();
    if (derniere.min === null) throw new Error(`Borne basse absente sur ${derniere.id}`);
    for (const jet of [derniere.min, 150, 1000]) expect(findTableEntryIndex(rangees, jet), `jet ${jet}`).toBe(rangees.length - 1);
  });
  it.each(OUVERTES)('%s : 100, 150 et 1000 au-delà du dernier plafond écrit tombent sur la dernière rangée', (loc, _cle, id) => {
    const derniere = critiqueDoc('aa', critTableKeyFor(loc), catalogueDuProcessus()).entries[critiqueDoc('aa', critTableKeyFor(loc), catalogueDuProcessus()).entries.length - 1];
    const min = derniere.min;
    if (min === null) throw new Error(`Borne basse absente sur ${derniere.id}`);
    for (const jet of [100, 150, 1000].filter((j) => j >= min)) {
      const r = resolveCritique('aa', cible(), loc, { forcedRoll: jet });
      expect(r.roll, `jet ${jet}`).toBe(jet);
      expect(r.critique.rangee.id, `jet ${jet}`).toBe(id);
      expect(r.critique.mortelle).toBe(true);
      expect(critiqueTriviale('aa', loc, jet)).toBe(false);
    }
  });
  it.each(OUVERTES)('%s : le plafond de l’avant-dernière rangée reste fermé', (loc) => {
    const table = critiqueDoc('aa', critTableKeyFor(loc), catalogueDuProcessus()).entries;
    const avantDerniere = table[table.length - 2];
    expect(resolveCritique('aa', cible(), loc, { forcedRoll: avantDerniere.max! }).critique.rangee.id).toBe(avantDerniere.id);
  });
});
