/** Les nœuds `GameOp` des paquets livrés, atteints par le parse (#847, #1473). */
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { defsDeDocument, opsDuParse } from '../../../scripts/docs/lib/slots-registre.mjs';
import { lireDocuments } from '../../../scripts/docs/lib/documents-de-donnee.mjs';
import { cheminsDesProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { horsDuParse, noeudsDOp } from '../../../src/data/noeudsDOp.testkit';

const RACINE = fileURLToPath(new URL('../../../', import.meta.url));
const PAQUETS = cheminsDesProjetsLivres(RACINE);
const { docs, brutParNom: bruts } = lireDocuments(RACINE, PAQUETS);
const nomsDesPaquets = new Set(docs.filter((d) => PAQUETS.includes(d.chemin)).map((d) => d.nom));

describe('GameOp des paquets livrés — jugés au parse (#847, #1473)', () => {
  it('chaque nœud GameOp des paquets livrés atteint son schéma de porteur', () => {
    const brutParNom = new Map([...bruts].filter(([nom]) => nomsDesPaquets.has(nom)));
    const noeuds = [...brutParNom].flatMap(([nom, doc]) => [...noeudsDOp(doc, nom)]);
    expect(noeuds.length).toBeGreaterThan(0);
    const atteintes = new Set(opsDuParse(brutParNom, defsDeDocument(PAQUETS)).map((o) => o.op));
    const lignes = horsDuParse(noeuds, atteintes);
    expect(lignes, `nœuds d’op hors du parse :\n${lignes.join('\n')}`).toEqual([]);
    expect(atteintes.size).toBe(noeuds.length);
  });
});
