/** Le facteur d'une jauge (`jauges.json`, `src/engine/jauges.ts`), sa désignation, et la jauge que lisent les tables de mer. */
import { z } from 'zod';
import { entreeDe, type Catalogue } from '../catalogue/catalogue';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { idDe, ref } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { effetSigneSchema, sourceRefSchema } from './valeurs';

export const facteurDeJaugeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  effect: effetSigneSchema,
  groupe: z.string().min(1).optional(),
  /** SWC 03 l.418 */
  aBord: structureDuDomaine(nommerChamps(z.strictObject({ groupe: ref(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true })), min: z.number().int().min(1) }), {
    groupe: { label: 'Groupe' },
    min: { label: 'Effectif minimal' },
  }), { raison: 'un groupe compté à bord : seul un facteur de jauge le demande', ticket: 7494 }).optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  effect: { label: 'Effet' },
  groupe: { label: 'Groupe non cumulatif', texte: { regime: 'technique' } },
  aBord: { label: 'Compté tant qu’il y a, à bord' },
  source: { label: 'Source' },
}), { raison: 'ce qui déplace une jauge : seul le catalogue des jauges (`jauges.json`) déclare des facteurs', ticket: 7488 });

/** Un facteur désigné, l'un de ceux d'une jauge : le formulaire d'une op `jauge` les offre au point (`noeudDuChampAuPoint`). */
export const facteurDeLaJaugeSchema = ref(z.string().min(1));

/** Refuse à `path` un `facteur` que la jauge `jauge` ne porte pas sous `cat` ; une jauge inconnue est refusée par sa référence. */
export function refuserLeFacteurInconnu(jauge: string, facteur: string, cat: Catalogue, ctx: z.RefinementCtx, path: (string | number)[]): void {
  const portee = entreeDe('jauges', jauge, cat);
  if (portee && !portee.facteurs.some((f) => f.id === facteur)) ctx.addIssue({ code: 'custom', path, message: `« ${facteur} » n’est pas un facteur de la jauge « ${portee.label} ».` });
}

/** MDG 15 l.28, l.89, l.129 */
export const humeurLueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  jauge: ref('jauge', undefined, 'navire'),
  modDePort: z.number(),
  source: sourceRefSchema,
}), {
  jauge: { label: 'Jauge lue' },
  modDePort: { label: 'Modificateur d’événement au port' },
  source: { label: 'Source' },
}), { raison: 'la jauge que lisent ensemble les trois tables de mer : seul `sea-events.json` les porte', ticket: 7488 });
