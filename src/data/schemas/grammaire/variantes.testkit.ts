/** Ce qu'une variante d'un document peut republier, lu à son schéma. */
import { defDe, descendre, enfantsDe } from './descente';
import { CLES_DU_NOM } from './document';

/** L'objet que `noeud` enveloppe. */
const objetDe = (noeud: unknown): unknown => (defDe(noeud)?.type === 'object' ? noeud : objetDe(enfantsDe(noeud)[0]!.noeud));

/** Les champs qu'une variante d'une entrée de `schema` peut republier, hors du nom ; aucun, d'un document sans variantes. */
export function champsDeVariante(schema: unknown): string[] {
  let champs: string[] = [];
  descendre([schema], ({ noeud }) => {
    if (defDe(noeud)?.type !== 'object') return;
    const variantes = enfantsDe(noeud).find((e) => e.cle === 'variants');
    if (!variantes) return;
    champs = enfantsDe(objetDe(variantes.noeud)).flatMap((e) => (e.cle === undefined || e.cle === 'when' || (CLES_DU_NOM as readonly string[]).includes(e.cle) ? [] : [e.cle]));
    return 'arreter';
  });
  return champs;
}
