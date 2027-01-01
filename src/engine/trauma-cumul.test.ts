import { describe, it, expect } from 'vitest';
import { traumaById, consolidateAmputations, setTraumaCount, traumaCumulOps, permanentAmputations } from './evolutionDesTraumas';
import { traumaFicheById, avecSequelles, type SequelleNeuve, volatilsDeCarac, passiveMods } from './trauma';
import type { Combatant, HitLocation } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

/**
 * #1318 E4/C-γ — la règle de COMPTAGE d'une séquelle vit sur SON entrée de `traumas.json`
 * (`TraumaFiche.cumul`) ; le moteur applique la règle déclarée sans énumérer aucune séquelle.
 * Un axe par test : `portee`, `unite`, `parPalier`, `escalade` (mode `remplace` ET `ajoute`).
 * RAW : LDB 18 l.245 (dents, « pour chaque paire… 1 Point de Sociabilité », « 1d10 dents » l.211 des
 * tables), l.249 (doigts, « 4 doigts ou plus → règle de la main tranchée »), l.271/275 (2 yeux/oreilles),
 * l.279 (« pour chaque orteil perdu, −1 Agilité et −1 Capacité de Combat »).
 */
const C = (traumas: SequelleNeuve[]): Combatant =>
  (blessuresSurLeProfil({
    id: 'c', label: 'C', camp: 'groupe', conditions: [], skills: [], items: [],
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), traumas: avecSequelles([], traumas),
  }) as unknown as Combatant);

const pose = (id: string, loc: HitLocation, n?: number): SequelleNeuve => {
  const t = traumaById(id, loc, cat);
  return n == null ? t : setTraumaCount(t, traumaFicheById(id, cat), n);
};

describe('AXE `portee` — le regroupement est celui que l’entrée DÉCLARE', () => {
  it('`localisation` (doigts, l.249 « cette main ») : les deux bras restent DEUX séquelles', () => {
    const c = C([pose('doigt-ampute', 'brasG'), pose('doigt-ampute', 'brasD'), pose('doigt-ampute', 'brasD')]);
    consolidateAmputations(c, cat);
    const doigts = (c.traumas ?? []).filter((t) => t.traumaId === 'doigt-ampute');
    expect(doigts).toHaveLength(2);
    expect(doigts.find((t) => t.location === 'brasG')!.count).toBe(1);
    expect(doigts.find((t) => t.location === 'brasD')!.count).toBe(2);
  });

  it('`localisation` (orteils, l.279) : chaque jambe garde SA séquelle — les zones restent identifiables', () => {
    const c = C([pose('orteil-ampute', 'jambeG'), pose('orteil-ampute', 'jambeD')]);
    consolidateAmputations(c, cat);
    const orteils = (c.traumas ?? []).filter((t) => t.traumaId === 'orteil-ampute');
    expect(orteils.map((t) => t.location).sort()).toEqual(['jambeD', 'jambeG']);
    // …et la pénalité TOTALE reste celle du RAW (« pour chaque orteil perdu, −1 Ag et −1 CC ») : les ops
    // sont GLOBALES au porteur, donc la somme par membre vaut la somme d'un cumul global.
    expect(volatilsDeCarac(passiveMods(c, cat), 'agilite', cat).map((p) => p.mod).reduce((s, n) => s + n, 0)).toBe(-2);
    expect(volatilsDeCarac(passiveMods(c, cat), 'capacite-de-combat', cat).map((p) => p.mod).reduce((s, n) => s + n, 0)).toBe(-2);
  });

  it('`porteur` (dents, l.245) : une seule séquelle, quelle que soit la Localisation d’origine', () => {
    const c = C([pose('dents-perdues', 'tete', 3), pose('dents-perdues', 'tete', 2)]);
    consolidateAmputations(c, cat);
    const dents = (c.traumas ?? []).filter((t) => t.traumaId === 'dents-perdues');
    expect(dents).toHaveLength(1);
    expect(dents[0].count).toBe(5);
  });
});

describe('AXE `unites` — la QUANTITÉ est déclarée par la LIGNE de Critique, pas par la séquelle', () => {
  it('les unités de la ligne ne comptent QUE pour les séquelles cumulatives', () => {
    const s = permanentAmputations(['langue-amputee', 'dents-perdues'], 'tete', 6, cat);
    expect(s.find((x) => x.traumaId === 'dents-perdues')!.count).toBe(6);
    expect(s.find((x) => x.traumaId === 'langue-amputee')!.count).toBeUndefined();
  });

  it('sans unités déclarées, une occurrence = 1 unité', () => {
    const [doigt] = permanentAmputations(['doigt-ampute'], 'brasD', undefined, cat);
    expect(doigt.count).toBe(1);
  });
});

describe('AXE `parPalier` — l’effet est l’op déclarée, à l’échelle du nombre de paliers', () => {
  it('dents : palier de 2 (l.245 « pour chaque paire ») — 1 dent = rien, 3 = −1 Soc, 4 = −2 Soc', () => {
    const fiche = traumaFicheById('dents-perdues', cat);
    expect(traumaCumulOps(fiche, 1)).toEqual([]);
    expect(traumaCumulOps(fiche, 3)).toEqual([{ op: 'charMod', characteristic: 'sociabilite', mod: -1 }]);
    expect(traumaCumulOps(fiche, 4)).toEqual([{ op: 'charMod', characteristic: 'sociabilite', mod: -2 }]);
  });

  it('orteils : palier de 1 (l.279) — 3 orteils = −3 Ag ET −3 CC', () => {
    const ops = traumaCumulOps(traumaFicheById('orteil-ampute', cat), 3);
    expect(ops).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -3 });
    expect(ops).toContainEqual({ op: 'charMod', characteristic: 'capacite-de-combat', mod: -3 });
  });

  it('les ops de BASE (non palières) survivent au comptage : l’œil garde sa perte de sens', () => {
    const ops = traumaCumulOps(traumaFicheById('oeil-perdu', cat), 2);
    expect(ops).toContainEqual({ op: 'senseLoss', sense: 'vue' });
    expect(ops).toContainEqual({ op: 'testMod', amount: -10, characteristic: 'sociabilite' }); // −5 par orbite vide (l.271)
  });
});

describe('AXE `escalade` — seuil + mode déclarés par l’entrée', () => {
  it('`remplace` (doigts → main tranchée, l.249) : au seuil, les doigts DISPARAISSENT au profit de la main', () => {
    const c = C([pose('doigt-ampute', 'brasD', 4)]);
    const log = consolidateAmputations(c, cat);
    expect((c.traumas ?? []).some((t) => t.traumaId === 'doigt-ampute')).toBe(false);
    expect((c.traumas ?? []).some((t) => t.traumaId === 'main-bras-ampute' && t.location === 'brasD')).toBe(true);
    expect(faitsDe(log)).toEqual([{ genre: 'sequelle', cible: 'c', camp: 'groupe', fiches: [{ fiche: 'main-bras-ampute', unites: 1 }], localisation: 'brasD', valeur: 1, cumul: { nombre: 4, de: 'doigt-ampute' } }]);
  });

  it('`remplace` : SOUS le seuil, rien n’escalade (3 doigts restent des doigts)', () => {
    const c = C([pose('doigt-ampute', 'brasD', 3)]);
    consolidateAmputations(c, cat);
    expect((c.traumas ?? []).find((t) => t.traumaId === 'doigt-ampute')!.count).toBe(3);
    expect((c.traumas ?? []).some((t) => t.traumaId === 'main-bras-ampute')).toBe(false);
  });

  it('l’escalade rend le fait de la séquelle atteinte, avec le cumul qui l’atteint', () => {
    const c = C([pose('oeil-perdu', 'tete'), pose('oeil-perdu', 'tete')]);
    expect(faitsDe(consolidateAmputations(c, cat))).toEqual([{ genre: 'sequelle', cible: 'c', camp: 'groupe', fiches: [{ fiche: 'cecite', unites: 1 }], localisation: 'tete', valeur: 1, cumul: { nombre: 2, de: 'oeil-perdu' } }]);
  });

  it('`ajoute` (oreilles → Surdité, l.275) : la séquelle comptée SURVIT à l’escalade', () => {
    const c = C([pose('oreille-perdue', 'tete'), pose('oreille-perdue', 'tete')]);
    consolidateAmputations(c, cat);
    expect((c.traumas ?? []).find((t) => t.traumaId === 'oreille-perdue')!.count).toBe(2);
    expect((c.traumas ?? []).some((t) => t.traumaId === 'surdite')).toBe(true);
  });

  it('l’escalade `localisation` ne franchit pas le membre : 4 doigts à droite laissent la main GAUCHE intacte', () => {
    const c = C([pose('doigt-ampute', 'brasD', 4), pose('doigt-ampute', 'brasG', 2)]);
    consolidateAmputations(c, cat);
    expect((c.traumas ?? []).some((t) => t.traumaId === 'main-bras-ampute' && t.location === 'brasG')).toBe(false);
    expect((c.traumas ?? []).find((t) => t.traumaId === 'doigt-ampute')!.location).toBe('brasG');
  });
});
