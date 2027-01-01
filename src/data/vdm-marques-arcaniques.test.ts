import { catalogueDuProcessus } from './catalogueDuProcessus';
import { findEffectTableById } from './schemas/catalogue/effectTables';
import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { creatures, effectTables, domains, findTalentById } from './index';
import { computeObtainability } from '../../scripts/data/lib/obtainabilityGraph';

/**
 * Les 8 tables « MARQUES ARCANIQUES DE <VENT> » (1d10, une par Domaine de Couleur) — `VDM 25 l.17`,
 * `VDM 31 l.15`, `VDM 37 l.17`, `VDM 43 l.17`, `VDM 49 l.17`, `VDM 55 l.13`, `VDM 61 l.18`,
 * `VDM 67 l.15`. Tirées par l'op `rollTable` variante `tableId` sur le résultat « Marqué par la
 * Magie » du Tableau des Incantations Imparfaites (`VDM 10 l.239`).
 *
 * La Marque 10 de chaque Domaine est la source d'OCTROI RAW des 8 Talents *Empreint de (Vent)*
 * (`VDM 83 l.102`) : le lien Domaine→Talent est DÉCLARÉ par l'op `grantTalent` de la rangée, jamais
 * par une table codée. Ce test le prouve BOUT-EN-BOUT — la donnée est vue par le graphe
 * d'obtenabilité (`table:<id>`), ce qui fait redescendre la baseline d'`obtainability-guard`.
 */
const PREFIX = 'vdm-marques-arcaniques-';
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const marques = effectTables.filter((t) => t.id.startsWith(PREFIX));

describe('Marques Arcaniques (VDM) — 8 tables d10, une par Domaine de Couleur', () => {
  it('8 tables, chacune keyée par un `domainId` existant qui porte un Vent', () => {
    expect(marques).toHaveLength(8);
    for (const t of marques) {
      const domainId = t.id.slice(PREFIX.length);
      const domain = domains.find((d) => d.id === domainId);
      expect(domain, `${t.id} : domaine « ${domainId} » introuvable`).toBeDefined();
      expect(domain!.ventDeMagie, `${domainId} sans Vent`).toBeTruthy();
    }
  });

  it('chaque table : 1d10, une rangée par face, contiguës depuis 1, source VDM avec folio', () => {
    for (const t of marques) {
      expect(t.die).toEqual({ n: 1, sides: 10 });
      expect(t.entries).toHaveLength(10);
      t.entries.forEach((r, i) => {
        expect(r.min, `${t.id} rangée ${i + 1}`).toBe(i + 1);
        expect(r.max, `${t.id} rangée ${i + 1}`).toBe(i + 1);
        expect(r.label, `${t.id} rangée ${i + 1} sans libellé`).toBeTruthy();
      });
      expect(t.source?.book).toBe('vents-de-la-magie');
      expect(t.source?.page).toBeGreaterThan(0);
    }
  });

  it('chaque rangée a son id et son texte, au livre ou dans son op ; sans mécanique, elle ne joue rien', () => {
    const rangees = marques.flatMap((t) => t.entries.map((r, i) => ({ rang: `${t.id.slice(PREFIX.length)}/${i + 1}`, r })));
    expect(new Set(rangees.map(({ r }) => r.id)).size).toBe(80);
    expect(rangees.filter(({ r }) => !r.id || !(r.desc ?? r.ops.find((o) => o.op === 'narrative')?.texte)).map(({ rang }) => rang)).toEqual([]);
    const sansMecanique = ['lumiere/7', 'metal/1', 'vie/1', 'vie/4', 'feu/2', 'bete/4'];
    const muettes = rangees.filter(({ r }) => !r.consequence && r.ops.every((o) => o.op === 'narrative'));
    expect(muettes.filter(({ r }) => r.ops.length === 0).every(({ rang }) => sansMecanique.includes(rang))).toBe(true);
    expect(sansMecanique.filter((rang) => !muettes.some((m) => m.rang === rang))).toEqual([]);
  });

  it('la rangée 10 de chaque table octroie un Talent *Empreint* DISTINCT et existant', () => {
    const granted = new Set<string>();
    for (const t of marques) {
      const ops = t.entries[9].ops.filter((o) => o.op === 'grantTalent');
      expect(ops, `${t.id} : rangée 10 sans grantTalent`).toHaveLength(1);
      const id = ops[0].op === 'grantTalent' ? ops[0].talent.id : '';
      expect(findTalentById(id), `${t.id} : Talent « ${id} » introuvable`).toBeDefined();
      expect(granted.has(id), `Talent « ${id} » octroyé par deux tables`).toBe(false);
      granted.add(id);
    }
    expect(granted.size).toBe(8);
  });

  it('les 8 Talents *Empreint* sont OBTENABLES par leur table (câblage réel du graphe)', () => {
    const { talentSources } = computeObtainability(ROOT);
    for (const t of marques) {
      const op = t.entries[9].ops.find((o) => o.op === 'grantTalent');
      const id = op?.op === 'grantTalent' ? op.talent.id : '';
      expect([...(talentSources.get(id) ?? [])], `${id} sans source de table`).toContain(`table:${t.id}`);
    }
  });

  it('Regard féroce vise toute créature des quatre espèces : loups, ours, sangliers, rats (VDM 67 l.19)', () => {
    const op = marques.flatMap((t) => t.entries).flatMap((r) => r.ops).find((o) => o.op === 'defenseParCaracteristique')!;
    const visees = op.op === 'defenseParCaracteristique' ? op.contre.map((c) => c.id as string) : [];
    const especes = ['loup', 'loup-funeste', 'ours', 'terreur-des-cavernes', 'sanglier', 'rat-geant', 'rat-loup'];
    // Le Vieux Dos-de-Pus est un razorgor, dessiné en sanglier. ZI 09 l.17
    const dues = creatures.filter((c) => especes.includes(c.appearance?.species ?? '') && c.id !== 'le-vieux-dos-de-pus').map((c) => c.id as string);
    expect([...visees].sort()).toEqual([...dues].sort());
  });

  it('chaque table est résoluble par `findEffectTableById` (référençable par `rollTable`)', () => {
    for (const t of marques) expect(findEffectTableById(t.id, catalogueDuProcessus()).id).toBe(t.id);
  });
});
