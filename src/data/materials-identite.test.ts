import { catalogueDuProcessus } from './catalogueDuProcessus';
import { couleurDe } from './schemas/catalogue/apparences';
import { matieresDe } from './collections';
import { describe, it, expect } from 'vitest';
import { materials, findTeinteById } from './index';
import { DOMAINES_MATIERE, type MaterialEntry } from './schemas/materials.types';
import { propMaterial, roofMaterial, reliefMaterial } from '../noyau/monde/volume/matieres';

/**
 * IDENTITÉ D'UNE MATIÈRE DU MONDE (#1686) — l'identité est le couple (DOMAINE, id), et l'id est
 * UNIQUE dans TOUT le document `materials.json`, y compris ses palettes d’objet.
 * `MaterialRef.domain` en déclare CINQ (`src/data/schemas/materials.types.ts` : terrain, relief,
 * structure, roof, prop) ; les deux autres portent chacun SON dataset — `terrain` a le sien
 * (`terrains.json`, #1690 : règle et rendu dans la même entrée), `structure` un dataset d'apparence
 * (`structureAppearance.json`), un composite qui RÉFÉRENCE des matières : une référence y nomme son dataset,
 * un id commun à deux d'entre eux (`pierre`, terrain et matière de relief) ne se confond donc jamais.
 * Un homonyme se COMPOSE (`prop-ardoise` / `toit-ardoise`), il ne se distingue pas par le domaine du
 * lecteur : depuis le lot 2 les trois catalogues sont UN document, donc UN espace de noms, et deux
 * entrées de même id n'y seraient plus séparables du tout.
 *
 * Le contrat est DÉRIVÉ du dataset (aucune liste d'ids récitée ici) et il porte le TIE-BREAK : les
 * trois vues résolvent par `catalogEntry` sur un balayage VIVANT du document construit à l'identique
 * (`matieresDe(domaine).find`), donc un id en double y ferait gagner la PREMIÈRE déclaration en
 * silence. L'unicité, refusée au parse (collection à clé, `schemas/grammaire/collection-cle.ts`), rend
 * ce départage sans objet, et laisse UN seul chemin de résolution.
 */
const VUES: { domaine: string; entrees: readonly MaterialEntry[]; resout: (id: string) => { id: string } }[] = [
  { domaine: 'prop', entrees: matieresDe('prop'), resout: propMaterial },
  { domaine: 'roof', entrees: matieresDe('roof'), resout: roofMaterial },
  { domaine: 'relief', entrees: matieresDe('relief'), resout: reliefMaterial },
  { domaine: 'objet', entrees: matieresDe('objet'), resout: (id) => findTeinteById(id)! },
  { domaine: 'couleur', entrees: matieresDe('couleur'), resout: (id) => couleurDe(id, catalogueDuProcessus())! },
];

describe('identité des matières du monde — (domaine, id), id unique sur tout le document', () => {
  it('les vues par domaine PARTITIONNENT le document, sans reste, et le périmètre est celui déclaré', () => {
    expect(VUES.map((v) => v.domaine)).toEqual([...DOMAINES_MATIERE]);
    for (const v of VUES) expect(v.entrees.length, v.domaine).toBeGreaterThan(0);
    expect(
      VUES.reduce((n, v) => n + v.entrees.length, 0),
      'une entrée porte un domaine hors du périmètre déclaré : elle échapperait à toutes les gardes ci-dessous',
    ).toBe(materials.length);
  });

  it.each(VUES.map((v) => [v.domaine, v] as const))(
    'domaine %s : chaque id se résout par SON accesseur vers SON entrée (chemin unique `catalogEntry`)',
    (domaine, v) => {
      for (const e of v.entrees) expect(v.resout(e.id), `${domaine} : ${e.id}`).toBe(e);
    },
  );

  /**
   * RÉGRESSION que le lot INTERDIT : le retour aux ids NUS. `ardoise` porté à la fois par une matière
   * de toiture et par une matière de décor est exactement l'état d'avant la migration
   * `2026-09-05-1686-ardoise-ids-composes.mjs` — il doit être ROUGE ici, sous son nom.
   */
  it('un retour aux ids NUS (`ardoise` en `roof` ET en `prop`) est REFUSÉ, nominativement', () => {
    const nu = (domaine: string, entrees: readonly { id: string }[], compose: string) =>
      entrees.map((e) => ({ domaine, id: e.id === compose ? 'ardoise' : e.id }));
    const regresse = [
      ...nu('roof', matieresDe('roof'), 'toit-ardoise'),
      ...nu('prop', matieresDe('prop'), 'prop-ardoise'),
      ...matieresDe('relief').map((e) => ({ domaine: 'relief', id: e.id })),
    ];
    const parId = new Map<string, string[]>();
    for (const e of regresse) parId.set(e.id, [...(parId.get(e.id) ?? []), e.domaine]);
    const partages = [...parId].filter(([, d]) => d.length > 1).map(([id]) => id);
    expect(partages, 'la fixture de régression ne reproduit plus l’homonyme — la garde ne mesure rien').toEqual([
      'ardoise',
    ]);
    // Et la MÊME logique, jouée sur le dépôt, ne rend rien : c'est ce que les ids composés achètent.
    expect(matieresDe('roof').map((e) => e.id)).toContain('toit-ardoise');
    expect(matieresDe('prop').map((e) => e.id)).toContain('prop-ardoise');
    expect(materials.map((e) => e.id)).not.toContain('ardoise');
  });
});
