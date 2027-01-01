/** Les aides de création de l'Atelier des PNJ (`aides.json`), que le *Bestiaire non officiel* propose et que l'atelier
 *  applique à la création, en un statbloc ordinaire (`appliquerLAide`, `atelier.ts`) : modèles de carrière, renforts,
 *  rôles de bête. Aucune n'est lue par le noyau. MyEdO/game#5705 */
import { z } from 'zod';
import { composerLeJeu } from '../../src/hote/catalogue';
import { idDe, jugerSousCatalogue, recordDIds, refOuSpec, refs } from '../../src/noyau';
import donnees from './aides.json';

const identite = { id: z.string().min(1), label: z.string().min(1) };
const competenceSchema = refOuSpec('skill', undefined, 'specOuChoixFacultatifs');

/** Un modèle de carrière : les Caractéristiques, Compétences et Talents qu'il fait progresser, ses Traits facultatifs,
 *  ses possessions du catalogue et celles qu'il nomme hors du catalogue, sa bourse de `des` d10 de pièces. */
const modeleSchema = z.strictObject({
  sorte: z.literal('modele'), ...identite,
  characteristics: refs('characteristic'), skills: z.array(competenceSchema), talents: refs('talent'),
  traitsFacultatifs: refs('trait'), possessions: refs('trapping'), horsCatalogue: z.array(z.string().min(1)),
  bourse: z.strictObject({ des: z.number().int().positive(), piece: z.enum(['gold', 'silver', 'brass']) }),
});
/** Un renfort : ses modificateurs de profil, ses Indices d'Arme et d'Armure ajoutés, ses Traits et Talents. */
const renfortSchema = z.strictObject({
  sorte: z.literal('renfort'), ...identite, profil: recordDIds('characteristic', z.number().int()),
  arme: z.number().int().optional(), armure: z.number().int().optional(), traits: refs('trait').optional(), talents: refs('talent').optional(),
});
/** Un rôle de bête : la Compétence qu'il renforce et le Talent qu'il donne à son maximum. */
const roleSchema = z.strictObject({ sorte: z.literal('role'), ...identite, skill: competenceSchema, talent: idDe('talent') });
const aideSchema = z.discriminatedUnion('sorte', [modeleSchema, renfortSchema, roleSchema]);

/** Une aide de création. */
export type Aide = z.infer<typeof aideSchema>;
/** Une Compétence d'une aide, et sa spécialisation. */
export type CompetenceDAide = z.infer<typeof competenceSchema>;

/** Toutes les aides, par sorte, et le passage du livre qui les donne. */
export const { reference: REFERENCE_DES_AIDES, aides: AIDES } = jugerSousCatalogue(composerLeJeu({ regles: {} }), () => z.strictObject({
  reference: z.strictObject({ book: idDe('book'), page: z.number().int(), pageFin: z.number().int() }), aides: z.array(aideSchema),
}).parse(donnees));
/** Les aides de la sorte `sorte`. */
export const aidesDeLaSorte = <S extends Aide['sorte']>(sorte: S): Extract<Aide, { sorte: S }>[] =>
  AIDES.filter((a): a is Extract<Aide, { sorte: S }> => a.sorte === sorte);
