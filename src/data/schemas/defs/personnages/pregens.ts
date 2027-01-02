/** EDOC 145 l.376 ; MSRC 72 l.257 ; ZI 52 l.3 ; PDTP 01 l.3 */
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';
import { executeesDe } from '../../grammaire/mecanique/opsPorteuses';
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { sexeSchema } from '../../grammaire/valeurs/apparence';
import { listeCle } from '../../grammaire/collection-cle';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { metaDesChamps, nommerChamps } from '../../grammaire/meta';
import { META_PROSE, champsProse, proseAdressable } from '../../grammaire/prose';
import { ref } from '../../grammaire/ref';
import { dotationDeCatalogueSchema, listeDeDotations, sommeSchema } from '../../grammaire/reference';
import { maisonSchema } from '../../grammaire/valeurs/source';
import { ficheDeHerosSchema } from '../../grammaire/ficheDeHeros';

export const file = 'pregens.json';
export const famille = 'entite';

const entier = (min: number) => z.number().int().min(min);

/** Un secret, de prose adressée, dont les effets `ops` se jouent quand il est pris. */
function secretDe<O extends z.ZodType>(ops: O) {
  const champs = { id: z.string().min(1), label: z.string().min(1), ops: ops.optional(), maison: maisonSchema.optional() };
  return nommerChamps(
    proseAdressable(z.strictObject(champs), { type: 'pregens', exigeProse: true, porteurs: ['descRef'] }) as unknown as
      z.ZodObject<typeof champs & ReturnType<typeof champsProse>, z.core.$strict>,
    { id: { label: 'Identifiant' }, label: { label: 'Libellé' }, ...META_PROSE, ops: { label: 'Effets', hint: 'Joués quand le secret est pris' }, maison: { label: 'Arbitrage maison' } },
  );
}

/** EDOC 145 l.508-518 ; MSRC 72 l.383-393 ; PDTP 01 l.167-177 ; ZI 52 l.148-160 */
const secretsSchema = nommerChamps(z.strictObject({
  /** Joué à la naissance de la fiche (`heroDuPretire`). */
  grand: secretDe(opsExecutees()).optional(),
  auChoix: listeCle(secretDe(executeesDe(mecaniqueDe({ 'grantPsychTrait.envers': 'admis' }).gameOp)), 'id', { min: { taille: 1, message: 'Un prétiré à secrets en offre au moins un.' } }),
  somme: sommeSchema,
  /** L'id du secret dont la somme se prend dans la bourse d'un compagnon. EDOC 145 l.1296 */
  volee: z.string().optional(),
}), {
  grand: { label: 'Grand secret', hint: 'Indissociable du personnage' },
  auChoix: { label: 'Secrets au choix' },
  somme: { label: 'Somme par secret choisi' },
  volee: { label: 'Secret dont la somme est volée à un compagnon' },
}).refine((s) => s.volee === undefined || s.auChoix.some((x) => x.id === s.volee), { path: ['volee'], message: 'La somme volée nomme un des secrets au choix.' });

const doc = document(
  'pregens',
  famille,
  {
    ...ficheDeHerosSchema.shape,
    trappings: listeSansCle(listeDeDotations(dotationDeCatalogueSchema)),
    xp: entier(0),
    motivation: ref('motivation'),
    age: entier(1),
    sex: sexeSchema,
    /** La « Richesse de départ » imprimée. */
    richesse: sommeSchema,
    secrets: secretsSchema.optional(),
  },
  {
    ...metaDesChamps(ficheDeHerosSchema, { exigees: true }),
    xp: { label: 'Expérience actuelle' },
    motivation: { label: 'Motivation' },
    age: { label: 'Âge' },
    sex: { label: 'Sexe', hint: 'Sexe visuel (cosmétique)' },
    richesse: { label: 'Richesse de départ', hint: 'La somme imprimée, tirée au recrutement' },
    secrets: { label: 'Secrets' },
  },
  {
    codex: { keys: ['pregens'] },
    edit: { dataset: 'pregens' },
  },
  { exiges: ['desc', 'source'], fragmentsAdmis: ['blocs'], porteursDeProse: ['descRef'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
