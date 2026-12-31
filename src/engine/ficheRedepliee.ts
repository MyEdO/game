/** La fiche d'un individu qui vit déjà, son profil redéplié : ce que sa dérivation change, reporté sur ce qu'il a vécu. TT 10 l.195 */
import type { Combatant } from './types';
import { estObjet } from '../lib/objet.mjs';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresReconciliees, poserLesBlessures } from './characteristics';
import { sousLesChamps } from './persistence';

/** Les clés des éléments de `liste` : leur désignation (`id`, `spec`), ou leur valeur, et leur rang parmi leurs pareils. */
function parCle(liste: readonly unknown[]): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const x of liste) {
    const cle = estObjet(x) && 'id' in x ? `${String(x.id)}|${JSON.stringify(x.spec)}` : JSON.stringify(x);
    let rang = 0;
    while (out.has(`${cle}#${rang}`)) rang++;
    out.set(`${cle}#${rang}`, x);
  }
  return out;
}

/** `vivant` au changement d'`avant` en `apres` : un nombre se décale d'autant, un objet et une liste se reportent élément par
 *  élément, ce qu'`apres` n'a plus s'en va, et ce que la vie seule a changé demeure. */
function reporter(vivant: unknown, avant: unknown, apres: unknown): unknown {
  if (memeJsonCanonique(avant, apres)) return vivant;
  if (apres === undefined || memeJsonCanonique(vivant, avant)) return structuredClone(apres);
  if (typeof vivant === 'number' && typeof avant === 'number' && typeof apres === 'number') return vivant + apres - avant;
  if (Array.isArray(vivant) && Array.isArray(avant) && Array.isArray(apres)) {
    const [v, d, n] = [parCle(vivant), parCle(avant), parCle(apres)];
    return [
      ...[...v].flatMap(([cle, x]) => (!d.has(cle) ? [x] : n.has(cle) ? [reporter(x, d.get(cle), n.get(cle))] : [])),
      ...[...n].flatMap(([cle, x]) => (d.has(cle) || v.has(cle) ? [] : [structuredClone(x)])),
    ];
  }
  if (estObjet(vivant) && estObjet(avant) && estObjet(apres)) {
    const cles = new Set([vivant, avant, apres].flatMap((o) => Object.keys(o)));
    return Object.fromEntries([...cles].flatMap((k) => {
      const x = reporter(vivant[k], avant[k], apres[k]);
      return x === undefined ? [] : [[k, x]];
    }));
  }
  return vivant;
}

/** Ce que la fiche tire de ses autres champs : les armes (`sousLesChamps`) et les Blessures (`blessuresReconciliees`). */
const DERIVES: ReadonlySet<string> = new Set(['weapons', 'wounds'] satisfies (keyof Combatant)[]);

/** La fiche `vivante` de l'individu dont la dérivation passe d'`avant` à `apres` : ses Blessures perdues, ses États et ce qu'il a
 *  vécu demeurent. */
export function ficheRedepliee(vivante: Readonly<Combatant>, avant: Combatant, apres: Combatant, cat: Catalogue): Combatant {
  const [v, d, n] = [vivante, avant, apres] as unknown as Record<string, unknown>[];
  const cles = new Set([d, n].flatMap((o) => Object.keys(o)));
  const champs = Object.fromEntries([...cles].flatMap((k) => (DERIVES.has(k) ? [] : [[k, reporter(v[k], d[k], n[k])]])));
  const c = sousLesChamps(structuredClone(vivante) as Combatant, champs, cat);
  poserLesBlessures(c, blessuresReconciliees(c, cat));
  return c;
}
