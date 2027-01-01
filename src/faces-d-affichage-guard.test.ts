/** Garde des faces d'affichage. MyEdO/game#1988 */
import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { corpusDeLaGarde } from '../scripts/guards/lib/labelLogic.mjs';
import {
  collectFacesDAffichage,
  scanFaceDAffichageIdentite,
  scanFaceDeDonneeString,
  scanLiantsLitterauxDesFaces,
} from '../scripts/guards/lib/facesDAffichage.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/**
 * FACE D'AFFICHAGE en position d'IDENTITÉ (#1988 §7) — une fonction exportée de `src/` au retour DÉCLARÉ
 * `PlayerText` rend un texte montré au joueur, qui change avec la langue : il ne sert ni de clé, ni
 * d'opérande de comparaison, ni d'argument de recherche (b). Une face de `src/data/**` qui lit `.label`
 * naît `PlayerText` (c), et ses liants vivent au catalogue (d). Cible 0 ; coutures AU SITE par
 * `RATCHET_EXCEPTIONS` (« coutures légitimes » ci-dessus).
 */
describe('garde de FACE D’AFFICHAGE (#1988 §7)', () => {
  const FACES = new Map([['trappingRefLabel', 'src/data/index.ts'], ['t', 'src/i18n/index.ts'], ['specLabel', 'src/data/recherche.ts']]);
  const identite = (src: string, rel = 'src/ui/sonde.tsx') => scanFaceDAffichageIdentite(rel, src, FACES).map((f) => f.line);

  it('les faces sont COLLECTÉES par leur type de retour, sur le corpus de la garde', () => {
    const faces = collectFacesDAffichage(corpusDeLaGarde());
    for (const f of ['t', 'dataLabel', 'refLabel', 'nomDe', 'trappingRefLabel', 'mutationTablePlayerLabel', 'specLabel', 'conditionLabel']) {
      expect(faces.has(f), `la face \`${f}\` doit être COLLECTÉE par son type de retour`).toBe(true);
    }
  });

  it('(b) chaque position d’identité est vue : clé calculée, index, égalité, `in`, `switch`, méthodes de clé', () => {
    const src = [
      'import { trappingRefLabel } from "../data";',
      'export const a = { ...choices, [trappingRefLabel(ref)]: v };',
      'export const b = choices[trappingRefLabel(ref)];',
      'export const c = trappingRefLabel(ref) === x;',
      'export const d = trappingRefLabel(ref) in choices;',
      'switch (trappingRefLabel(ref)) { default: break; }',
      'export const e = xs.includes(trappingRefLabel(ref));',
      'export const f = m.get(trappingRefLabel(ref));',
      'm.set(trappingRefLabel(ref), 1);',
    ].join('\n');
    expect(identite(src)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('(b) un test de PRÉSENCE (`=== undefined`, `!= null`) n’est pas une identité ; le texte comparé à un autre l’est', () => {
    const src = [
      'import { trappingRefLabel } from "../data";',
      'const need = trappingRefLabel(ref);',
      'export const a = need !== undefined;',
      'export const b = null != trappingRefLabel(ref);',
      'export const c = need === x;',
    ].join('\n');
    expect(identite(src)).toEqual([5]);
  });

  it('(b) ALIAS suivi, import RENOMMÉ suivi ; nom de face MASQUÉ par une liaison locale ignoré', () => {
    const src = [
      'import { t as tr } from "../i18n";',
      'const k = tr("ref.ou");',
      'export const a = choices[k];',
      'export const b = xs.find((t) => t === y);',
      'export function c(t: string) { return m[t]; }',
    ].join('\n');
    expect(identite(src)).toEqual([3]);
  });

  it('(b) une méthode qui GARDE le texte reste la face : casse, blancs, forme Unicode, `String()`', () => {
    const src = [
      'import { trappingRefLabel } from "../data";',
      'import { t } from "../i18n";',
      'export const a = trappingRefLabel(r).toLowerCase() === y;',
      'export const b = m[trappingRefLabel(r).trim()];',
      'export const c = m[String(trappingRefLabel(r))];',
      "export const d = x === t('k').normalize().toUpperCase();",
    ].join('\n');
    expect(identite(src)).toEqual([3, 4, 5, 6]);
  });

  it('(b) positions de PRÉDICAT : receveur de méthode de texte, argument de `RegExp#test`, paire d’une table', () => {
    const src = [
      'import { trappingRefLabel } from "../data";',
      "export const e = trappingRefLabel(r).includes('x');",
      "export const f = trappingRefLabel(r).startsWith('x');",
      "export const g = trappingRefLabel(r).endsWith('x');",
      'export const h = trappingRefLabel(r).match(/x/);',
      'export const i = trappingRefLabel(r).search(/x/);',
      'export const j = /x/.test(trappingRefLabel(r));',
      'export const k = new Map(xs.map((x) => [trappingRefLabel(x), x]));',
      'export const l = Object.fromEntries(xs.map((x) => [trappingRefLabel(x), 1]));',
      "export const n = [trappingRefLabel(r), 'x'].join(' ');",
    ].join('\n');
    expect(identite(src)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('(b) ALIAS par affectation (`let`) et TRANSITIF ; une ré-affectation à un id le libère', () => {
    const src = [
      'import { trappingRefLabel } from "../data";',
      'let u; u = trappingRefLabel(r); export const n = m[u];',
      'const v = trappingRefLabel(r); const w = v; export const o = m[w];',
      "let q = trappingRefLabel(r); q = 'id'; export const p = m[q];",
    ].join('\n');
    expect(identite(src)).toEqual([2, 3]);
  });

  it('(b) HORS du volet : l’affichage, l’attribut JSX `key=`, et un appel de fonction non-face', () => {
    const src = [
      'import { trappingRefLabel } from "../data";',
      'export const a = <li key={trappingRefLabel(ref)}>{trappingRefLabel(ref)}</li>;',
      'export const b = `${trappingRefLabel(ref)} (3)`;',
      'export const c = choices[refKey(id, spec)];',
    ].join('\n');
    expect(identite(src)).toEqual([]);
  });

  it('(c) une export de `src/data/**` qui lit `.label` et rend `string`, déclaré ou INFÉRÉ, est refusée ; `PlayerText`, un type déclaré, ou hors `data/` passe', () => {
    const src = [
      'export function a(id: string): string { return find(id)?.label ?? id; }',
      'export const b = (id: string): string => find(id)?.label ?? id;',
      'export function c(id: string): PlayerText { return dataLabel(find(id)?.label, id); }',
      'export function d(id: string): string { return find(id)?.id ?? id; }',
      'export function e(id: string) { return find(id)?.label ?? id; }',
      'export const g = (id: string) => find(id)?.label;',
      'export function h(label: string): SkillData | undefined { return xs.find((s) => s.label === label); }',
    ].join('\n');
    expect(scanFaceDeDonneeString('src/data/sonde.ts', src).map((f) => f.face)).toEqual(['a', 'b', 'e', 'g']);
    expect(scanFaceDeDonneeString('src/ui/sonde.ts', src)).toEqual([]);
  });

  it('(d) liant littéral d’au moins deux lettres dans une face de `data/index.ts` ou `catalogue/libelles.ts` ; clé, id et opérande passent', () => {
    const src = [
      'export function a(xs: string[]): PlayerText { return dataLabel(xs.join(" ou ")); }',
      'export function b(n: number): PlayerText { const s = `${n} parmi : x`; return dataLabel(s); }',
      'export function c(r: R): PlayerText { return r.w === "arme" ? t("ref.armeAuChoix") : refLabel("skills", r); }',
      'export function d(r: R): PlayerText { return "choice" in r ? t(`absent.${r.n}`) : dataLabel(r.l); }',
      'export function e(r: R): string { return r.l + " ou "; }',
      'function f(xs: string[]): PlayerText { return dataLabel(xs.join(" ou ")); }',
    ].join('\n');
    expect(scanLiantsLitterauxDesFaces('src/data/recherche.ts', src).map((f) => `${f.face}:${f.line}`)).toEqual(['a:1', 'b:2', 'f:6']);
    expect(scanLiantsLitterauxDesFaces('src/data/schemas/catalogue/libelles.ts', src).map((f) => `${f.face}:${f.line}`)).toEqual(['a:1', 'b:2', 'f:6']);
    expect(scanLiantsLitterauxDesFaces('src/data/autre.ts', src)).toEqual([]);
  });

  it('MUTATION (d) sur la face RÉELLE : réintroduire `\' ou \'` dans `trappingRefLabel` rougit', () => {
    const rel = 'src/data/schemas/catalogue/libelles.ts';
    const reel = readFileSync(join(ROOT, rel), 'utf8');
    const site = "if ('pick' in ref) return libelleDuParmi(ref.pick, ref.of.map((option) => trappingRefLabel(option, cat)));";
    expect(reel, 'le site de la mutation a bougé : re-pointer ce test').toContain(site);
    expect(scanLiantsLitterauxDesFaces(rel, reel)).toEqual([]);
    const mute = reel.replace(site, "if ('pick' in ref) return dataLabel(ref.of.map((option) => trappingRefLabel(option, cat)).join(' ou '));");
    expect(scanLiantsLitterauxDesFaces(rel, mute).map((f) => f.face)).toEqual(['trappingRefLabel']);
  });
});
