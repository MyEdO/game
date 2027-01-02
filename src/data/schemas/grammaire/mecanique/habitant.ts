/**
 * LES LIENS D'UN HABITANT D'UNE VILLE ET CE QU'UNE PARTIE EN CHANGE (MyEdO/game#8169) : où il tient quelque chose, ce qu'il fait pour vivre, et l'écart
 * que la partie lui pose, lus par l'op `changerUnHabitant` et par la sauvegarde. Un lieu ou une vie que la ville n'a plus s'ignore à la lecture
 * (`villeA`, `noyau/monde/ville/changements.ts`).
 */
import { z } from 'zod';
import { posteDuLieuSchema } from '../effectif';
import { nommerChamps, variante } from '../meta';
import { enumNomme } from '../valeurs/enums';

const TECHNIQUE = { regime: 'technique' } as const;
const identifiant = z.string().min(1);

/** Où l'on tient quelque chose : un local, une adresse du guide, ou une place nommée de la ville. */
export const refDeTenueSchema = z.union([
  variante('Un local', nommerChamps(z.strictObject({ local: identifiant }), { local: { label: 'local', texte: TECHNIQUE } })),
  variante('Une adresse du guide', nommerChamps(z.strictObject({ adresse: identifiant }), { adresse: { label: 'adresse', texte: TECHNIQUE } })),
  variante('Une place de la ville', nommerChamps(z.strictObject({ place: identifiant }), { place: { label: 'place', texte: TECHNIQUE } })),
]);

const lieuxTenus = z.array(refDeTenueSchema).min(1);
const armes = nommerChamps(z.strictObject({ lieu: identifiant, poste: posteDuLieuSchema, chef: z.literal(true).optional() }), {
  lieu: { label: 'lieu', texte: TECHNIQUE }, poste: { label: 'poste' }, chef: { label: 'en est le chef' },
}).optional();

/** Ce qu'un habitant fait pour vivre : tenir un lieu (`ou`, un par moment d'emploi de sa journée, en reprenant au premier), aller d'un lieu à l'autre, ou quitter la ville ; en armes, `armes` dit de quel effectif il est. */
export const emploiSchema = z.union([
  variante('Tenir un lieu', nommerChamps(z.strictObject({ ou: lieuxTenus, armes }), { ou: { label: 'où' }, armes: { label: 'en armes' } })),
  variante('Aller d’un lieu à l’autre', nommerChamps(z.strictObject({ tournee: lieuxTenus, armes }), { tournee: { label: 'tournée' }, armes: { label: 'en armes' } })),
  variante('Hors de la ville', nommerChamps(z.strictObject({ hors: z.literal(true) }), { hors: { label: 'hors de la ville' } })),
]);

const champsDeLOuvrage = { vie: identifiant, niveau: z.int().min(1).optional(), emploi: emploiSchema.optional() };

/** Ce qu'une partie change à un habitant : il n'est plus de la ville (`fin`) ; il est à un autre métier ou à une autre situation du peuplement (`vie`), à son niveau, avec ou sans emploi ; il loge ailleurs. */
export const champsDuChangement = {
  fin: enumNomme({ mort: 'Mort', depart: 'Parti de la ville' }).optional(),
  ouvrage: nommerChamps(z.strictObject(champsDeLOuvrage), { vie: { label: 'métier ou situation', texte: TECHNIQUE }, niveau: { label: 'niveau' }, emploi: { label: 'emploi', hint: 'Vide : sans emploi' } }).optional(),
  logis: refDeTenueSchema.optional(),
};
export const META_DU_CHANGEMENT = { fin: { label: 'n’est plus de la ville' }, ouvrage: { label: 'nouvel ouvrage' }, logis: { label: 'nouveau logis' } } as const;
export type ChangementDHabitant = { [C in keyof typeof champsDuChangement]?: z.output<(typeof champsDuChangement)[C]> };

const depuis = z.int().nonnegative();
/** Ce qui a changé pour un habitant, chaque chose à la minute (depuis l'époque) où elle a eu lieu : il n'est plus de la ville, mort ou parti ; il est à une autre `vie` du peuplement, avec ou sans `emploi` ; il loge ailleurs. */
export const ecartDHabitantSchema = z.strictObject({
  fin: z.strictObject({ depuis, mort: z.literal(true).optional() }).optional(),
  ouvrage: z.strictObject({ ...champsDeLOuvrage, depuis }).optional(),
  logis: z.strictObject({ depuis, ou: refDeTenueSchema }).optional(),
});
