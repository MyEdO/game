import { critiqueDoc, critTableKeyFor, type CritTableKey, type JeuDeCritique } from './schemas/catalogue/criticals';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { CRITIQUE_DOCS, critiqueEntries } from './criticals';
import { deDeLaTableTiree, facesDuDe, tableOuverte } from '../engine/tables';
import type { HitLocation } from '../engine/types';

/**
 * `criticals.json` — la COLLECTION de documents-tables (#1657 B2a, #1682) : un document par
 * (`jeu` × `localisation`), chacun avec SON espace de tirage d100. Ce fichier garde la FORME de la
 * collection ; les lignes et leur résolution sont gardées par `src/engine/critical.test.ts`.
 */

const JEUX: JeuDeCritique[] = ['ldb', 'aa', 'crb'];
const FAMILLES: CritTableKey[] = ['tete', 'bras', 'corps', 'jambe'];

describe('collection de documents-tables — un document par jeu × famille de Localisation', () => {
  it('chaque couple (jeu, famille) a exactement un document, identifié, sans doublon d’id de document', () => {
    const ids = CRITIQUE_DOCS.map((d) => d.id);
    expect(new Set(ids).size, ids.join(', ')).toBe(ids.length);
    for (const d of CRITIQUE_DOCS) {
      expect(d.type).toBe('criticals');
      expect(d.label.length).toBeGreaterThan(0);
      expect(JEUX).toContain(d.jeu);
      expect(FAMILLES).toContain(d.localisation);
    }
    expect(CRITIQUE_DOCS.map((d) => `${d.jeu}/${d.localisation}`).sort()).toEqual(
      JEUX.flatMap((j) => FAMILLES.map((f) => `${j}/${f}`)).sort(),
    );
  });

  it('aucun id de rangée en collision entre les documents', () => {
    const ids = CRITIQUE_DOCS.flatMap((d) => d.entries.map((e) => e.id));
    const doublons = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(doublons).toEqual([]);
  });

  it('chaque rangée porte sa provenance à l’ENTRÉE', () => {
    for (const d of CRITIQUE_DOCS) {
      for (const e of d.entries) {
        expect(e.source?.book, `${d.id}/${e.id}`).toBeTruthy();
        expect(typeof e.source?.page, `${d.id}/${e.id}`).toBe('number');
      }
    }
  });
});

describe.each(CRITIQUE_DOCS.map((d) => [d.id, d] as const))('espace de tirage du dé de la table (%s)', (_id, doc) => {
  it('couvre les faces de son dé sans trou ni chevauchement, bandes ouvertes comprises (AA 46 l.38, l.63, l.88, l.113)', () => {
    expect(doc.entries.filter((e) => e.min === null)).toHaveLength(doc.jeu === 'crb' ? 1 : 0);
    const bandes = tableOuverte(doc.entries);
    for (let r = 1; r <= facesDuDe(deDeLaTableTiree(doc)); r++) {
      const couvrantes = bandes.filter((e) => r >= e.min && r <= e.max).map((e) => e.id);
      expect(couvrantes, `roll ${r} sur ${doc.id}`).toHaveLength(1);
    }
  });
  it('exactement une entrée létale, au plafond (« 00 ») ou ouverte', () => {
    const letales = doc.entries.filter((e) => e.lethal);
    expect(letales.map((e) => e.id)).toHaveLength(1);
    expect(letales[0].max).toBe(doc.jeu === 'ldb' ? facesDuDe(deDeLaTableTiree(doc)) : null); // LDB 18 ; AA 46 l.38, l.63, l.88, l.113
  });
});

describe('critTableKeyFor / critiqueDoc — projection Localisation → table (LDB 18 : un tableau par membre)', () => {
  it('les deux côtés d’un membre projettent sur la MÊME famille', () => {
    expect(critTableKeyFor('brasG')).toBe('bras');
    expect(critTableKeyFor('brasD')).toBe('bras');
    expect(critTableKeyFor('jambeG')).toBe('jambe');
    expect(critTableKeyFor('jambeD')).toBe('jambe');
    expect(critTableKeyFor('tete')).toBe('tete');
    expect(critTableKeyFor('corps')).toBe('corps');
  });

  it('une Localisation SANS table dédiée retombe sur les Bras (LDB 76 l.21), dans son propre jeu', () => {
    for (const jeu of JEUX) {
      for (const exotic of ['tentacule', 'queue', 'aile'] as unknown as HitLocation[]) {
        expect(critTableKeyFor(exotic)).toBe('bras');
        expect(critiqueDoc(jeu, critTableKeyFor(exotic), catalogueDuProcessus()).entries).toBe(critiqueDoc(jeu, 'bras', catalogueDuProcessus()).entries);
      }
    }
  });
});

describe('accès FAIL-FAST — une donnée amputée est nommée, jamais absorbée', () => {
  it('`critiqueEntries` refuse un id de document inconnu, en listant les ids réels', () => {
    expect(() => critiqueEntries('criticals-inexistant')).toThrow(/criticals-inexistant/);
    expect(() => critiqueEntries('criticals-inexistant')).toThrow(/criticals-ldb-tete/);
  });
  it('les rangées servies sont la référence LIVE du document (l’édition Codex reste visible en jeu)', () => {
    expect(critiqueEntries('criticals-ldb-tete')).toBe(critiqueDoc('ldb', 'tete', catalogueDuProcessus()).entries);
    expect(critiqueDoc('ldb', critTableKeyFor('brasG'), catalogueDuProcessus()).entries).toBe(critiqueDoc('ldb', critTableKeyFor('brasD'), catalogueDuProcessus()).entries);
  });
});
