/** MDG 81 l.96-110 ; MSRC 40 l.65-74 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDuDeParDocument, rangeeDeTable } from '../../grammaire/valeurs/plages';
import { saisonSchema } from '../../grammaire/valeurs/meteo';
import type { DiceSpec } from '../../../../engine/dice';
import { raffinementDeCatalogue } from '../../grammaire/raffinement';
import { voieSchema } from './cargoes';

export const file = 'cargaisons-aleatoires.json';
export const famille = 'entite';

/** Une rangée d'une colonne : la référence de la cargaison qu'elle désigne, à sa fourchette. */
export const rangee = rangeeDeTable('cargo');

type Document = { id: string; die: DiceSpec; voie: z.output<typeof voieSchema>; saison: z.output<typeof saisonSchema>; entries: z.output<typeof rangee>[] };

const nomDeRangee = (r: z.output<typeof rangee>) => `la rangée ${r.min}-${r.max} (${r.id})`;

const verifierLesCargaisons = raffinementDeCatalogue((lire) => {
  const { refus, porteLeMarqueur } = lire.catalogue('cargo');
  const marchandise = porteLeMarqueur('price');
  return (v, ctx) => {
    const colonnes = new Map<string, string>();
    for (const [i, t] of (v as Document[]).entries()) {
      const colonne = `${t.voie} › ${t.saison}`;
      const deja = colonnes.get(colonne);
      if (deja !== undefined) ctx.addIssue({ code: 'custom', path: [i, 'saison'], message: `${file} › ${t.id} : la colonne ${colonne} est déjà tirée par « ${deja} ».` });
      colonnes.set(colonne, t.id);
      for (const [j, r] of t.entries.entries()) {
        const erreur = refus(r.id, t.voie) ?? (marchandise(r.id) ? null : `« ${r.id} » ne porte aucun prix : un marqueur de colonne Production/Produits n'est pas une marchandise.`);
        if (erreur) ctx.addIssue({ code: 'custom', path: [i, 'entries', j, 'id'], message: `${file} › ${t.id} : ${nomDeRangee(r)} — ${erreur}` });
      }
    }
  };
});

const doc = document(
  'cargaisons-aleatoires',
  famille,
  { voie: voieSchema, saison: saisonSchema },
  {
    voie: { label: 'Voie', hint: 'Le livre dont la table porte la colonne : maritime (MDG 81) ou terrestre et fluviale (MSRC 40)' },
    saison: { label: 'Saison', hint: 'La colonne saisonnière imprimée que tire ce document' },
  },
  {
    codex: { keys: ['cargaisonsAleatoires'] },
    edit: { dataset: 'cargaisonsAleatoires' },
  },
  {
    rangee,
    deDeTirage: true,
    affinerDataset: (dataset) =>
      couvertureDuDeParDocument<Document>(file, nomDeRangee)(dataset).check(verifierLesCargaisons),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
