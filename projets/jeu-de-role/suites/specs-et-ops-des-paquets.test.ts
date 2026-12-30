/** Les nœuds `GameOp` des paquets livrés, atteints par le parse (#847, #1473). */
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { opsDuParse } from '../../../scripts/docs/lib/slots-registre.mjs';
import { listerDocuments } from '../../../scripts/docs/lib/classement-des-valeurs.mjs';
import { scanDuCorpus } from '../../../scripts/docs/lib/structures-scan.mjs';
import { cheminsDesProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { horsDuParse, noeudsDOp } from '../../../src/data/noeudsDOp.testkit';

const RACINE = fileURLToPath(new URL('../../../', import.meta.url));
const PAQUETS = cheminsDesProjetsLivres(RACINE);
const { defs, scan } = scanDuCorpus(RACINE, PAQUETS);
const nomsDesPaquets = new Set(listerDocuments(RACINE, PAQUETS).filter((d) => PAQUETS.includes(d.chemin)).map((d) => d.nom));

describe('GameOp des paquets livrés — jugés au parse (#847, #1473)', () => {
  it('chaque nœud GameOp des paquets livrés atteint son schéma de porteur', () => {
    const brutParNom = new Map([...scan.brutParNom].filter(([nom]) => nomsDesPaquets.has(nom)));
    const noeuds = [...brutParNom].flatMap(([nom, doc]) => [...noeudsDOp(doc, nom)]);
    expect(noeuds.length).toBeGreaterThan(0);
    const atteintes = opsDuParse({ brutParNom }, defs);
    const lignes = horsDuParse(noeuds, atteintes);
    expect(lignes, `nœuds d’op hors du parse :\n${lignes.join('\n')}`).toEqual([]);
    expect(atteintes.size).toBe(noeuds.length);
  });
});
