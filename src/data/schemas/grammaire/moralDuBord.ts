/** Les paies et les constats du bord qui déplacent la jauge du Moral d'équipage (`crew-morale.json`). MDG 74 l.21-48 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { facteurDeLaJaugeSchema } from './jauge';
import { listeSansCle } from './liste-sans-cle';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';
import { plageOuverteSchema } from './valeurs/plages';

const facteur = { facteur: { label: 'Facteur', texte: { regime: 'technique' } } } as const;
const admission = { raison: 'ce que le bord fait au Moral d’équipage : seul `crew-morale.json` le porte', ticket: 7488 };

/** MDG 74 l.21-47 */
export const paieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  facteur: facteurDeLaJaugeSchema,
  foisLaSolde: z.number().min(0),
  recommandee: z.literal(true).optional(),
}), {
  ...facteur,
  foisLaSolde: { label: 'Multiplicateur de la solde' },
  recommandee: { label: 'Paie recommandée' },
}), admission);

/** MDG 74 l.29, l.30, l.37, l.41, l.42, l.49 */
export const constatDuBordSchema = enumNomme({
  maladie: 'Une maladie fait rage à bord',
  manqueDeBras: 'L’équipage est sous son minimum requis',
  disette: 'La nourriture manque',
  famine: 'L’équipage n’a rien à manger',
  relacheAccordee: 'La relâche à terre est accordée',
  relacheRefusee: 'La relâche à terre est refusée',
});

/** MDG 74 l.26, l.36 */
const vivreSeulSchema = structureDuDomaine(nommerChamps(z.strictObject({ vivreSeul: ref('trapping') }), {
  vivreSeul: { label: 'Seul vivre mangé', texte: { regime: 'technique' } },
}), admission);

/** Un constat du bord et le facteur qu'il suscite. MDG 74 l.26, l.29, l.30, l.36, l.37, l.41, l.42, l.49 */
export const circonstanceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  fait: z.union([nommerNoeud(constatDuBordSchema, { label: 'État du bord' }), nommerNoeud(vivreSeulSchema, { label: 'Seul vivre mangé' })]),
  facteur: facteurDeLaJaugeSchema,
}), {
  fait: { label: 'Constat' },
  ...facteur,
}), admission);

/** Combien de membres d'équipage mène chaque officier, arrondi au-dessus, et le facteur que ce nombre suscite, s'il en suscite un. MDG 74 l.24, l.39, l.48 */
const palierDEncadrementSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...plageOuverteSchema.shape, facteur: facteurDeLaJaugeSchema.optional() }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  ...facteur,
}), admission);

/** Les officiers du bord, et ce que leur nombre fait au Moral. MDG 74 l.13, l.24, l.39, l.48 */
export const encadrementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  officier: ref('creature'),
  paliers: listeSansCle(z.array(palierDEncadrementSchema)),
}), {
  officier: { label: 'Profil d’officier', hint: 'Un inscrit dont le rôle prend ce profil est un officier' },
  paliers: { label: 'Membres d’équipage par officier', hint: 'D’un seul tenant ; un palier sans facteur ne suscite rien' },
}), admission);
