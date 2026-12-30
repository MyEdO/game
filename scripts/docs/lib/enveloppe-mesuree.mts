/** L'enveloppe d'un document de données : ce qu'il porte, ce qui lui manque. */
import { parUnitesDeCode } from '../../guards/lib/lister.mjs';
import { ROLES_ENVELOPPE } from './roles-d-enveloppe.mjs';
import type { DivergenceEnveloppe, GroupeEnveloppe } from './formes-observees.mjs';

/**
 * Divergences d'ENVELOPPE, une ligne par (rôle, clé, motif, document, chemin) — le dénominateur de
 * #1467. Quatre motifs :
 *   `clé divergente`  — le rôle est porté sous un autre nom que sa cible (`key`/`nom` pour l'identité) ;
 *   `type divergent`  — la clé cible est là, sa classe de type ne l'est pas (`source` en chaîne) ;
 *   `clé absente`     — une ENTRÉE DE RACINE ne porte nulle part la clé cible d'un rôle requis
 *                       (`id` et `type` partout, `label` sur les familles `entité`/`table`, `source`
 *                       sur tout type dont la provenance se mesure, `requiseSelon`), ni
 *                       l'`alternative` déclarée par le rôle (`maison` pour `source`) ;
 *   `cible partielle` — un rôle `entiere` (le `type` du document) est porté par une PARTIE des
 *                       entrées du groupe, de racine ou EMBARQUÉ.
 * Hors rôle `entiere`, un document EMBARQUÉ ne compte que ses clés DIVERGENTES : il n'est jamais
 * sommé de porter un `id`.
 */
export function mesurerEnveloppe(groupes: readonly GroupeEnveloppe[]): DivergenceEnveloppe[] {
  const out: DivergenceEnveloppe[] = [];
  for (const g of groupes) {
    const parCle = new Map(g.cles.map((k) => [k.cle, k]));
    for (const [role, def] of Object.entries(ROLES_ENVELOPPE)) {
      for (const cle of def.divergentes) {
        const vue = parCle.get(cle);
        if (vue)
          out.push({ role, cle, motif: 'clé divergente', detail: '', document: g.document, chemin: g.chemin, entrees: vue.n });
      }
      if (!def.cible) continue;
      const cible = parCle.get(def.cible);
      if (!cible) {
        const requise =
          (def.requise || (def.requiseSurFamilles?.includes(g.famille) ?? false)) &&
          (def.requiseSelon === undefined || g.type === undefined || def.requiseSelon(g.type));
        const porteeParCle = role === 'identité' && g.identiteParCle;
        const satisfaitAutrement = def.alternative !== undefined && parCle.has(def.alternative);
        if (requise && !porteeParCle && !satisfaitAutrement && g.portee === 'racine' && g.nbEntrees > 0)
          out.push({ role, cle: def.cible, motif: 'clé absente', detail: '', document: g.document, chemin: g.chemin, entrees: g.nbEntrees });
        continue;
      }
      if (def.entiere && cible.n < g.nbEntrees)
        out.push({
          role,
          cle: def.cible,
          motif: 'cible partielle',
          detail: `${cible.n}/${g.nbEntrees}`,
          document: g.document,
          chemin: g.chemin,
          entrees: g.nbEntrees - cible.n,
        });
      if (!def.typeAttendu) continue;
      for (const { classe, n } of cible.parClasse)
        if (classe !== def.typeAttendu)
          out.push({ role, cle: def.cible, motif: 'type divergent', detail: classe, document: g.document, chemin: g.chemin, entrees: n });
    }
  }
  return out.sort(
    (a, b) =>
      parUnitesDeCode(a.role, b.role) ||
      parUnitesDeCode(a.cle, b.cle) ||
      parUnitesDeCode(a.motif, b.motif) ||
      parUnitesDeCode(a.detail, b.detail) ||
      parUnitesDeCode(a.document, b.document) ||
      parUnitesDeCode(a.chemin, b.chemin),
  );
}
