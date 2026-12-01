/**
 * Les recrues de témoin : une recrue humaine du roster tirée par le noyau (`nouvelleRecrue`), et le groupe de trois
 * (Soldat, Chasseur, Ratier) que les tests de combat, d'épreuve et de hameau mènent.
 */
import { estUtile, PROFILS } from './index';
import { nouvelleRecrue } from '../noyau';

/** Une recrue Reiklander de la carrière `carriere`, tirée à la graine `graine`, nommée `nom`. */
export const recrueDu = (graine: number, carriere: string, nom = carriere) =>
  ({ ...nouvelleRecrue(graine, carriere, 'humains-reiklander', PROFILS.find((p) => p.id === carriere)!.identite, estUtile), label: nom });

/** Le groupe de trois recrues, Soldat, Chasseur et Ratier, tirées aux graines `graine`, `graine + 1` et `graine + 2`. */
export const groupeDeTrois = (graine = 31) => [recrueDu(graine, 'soldat', 'Hans'), recrueDu(graine + 1, 'chasseur', 'Greta'), recrueDu(graine + 2, 'ratier', 'Ulli')];
