/**
 * LES TROUPES D'UNE CAMPAGNE (`projets/<jeu>/troupes.json`, MyEdO/game#5215) : les listes de recrues de ses bandes, ses francs-tireurs, ses menaces et
 * les candidats de ses lieux, dont `troupesDuJeu` (`src/hote/troupesDuJeu.ts`) fait les profils de ses compagnies. Une seule forme pour tous les jeux. Module
 * de FORME, sans `file` : chaque projet a le sien.
 */
import { z } from 'zod';
import { conduiteSchema } from '../grammaire/campagne';
import { champsDeChoix } from '../grammaire/choixDeCreation';
import { listeCle } from '../grammaire/collection-cle';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { nommerChamps } from '../grammaire/meta';
import { idDe, recordDIds, refOuSpec, ref } from '../grammaire/ref';
import { sexeSchema } from '../grammaire/valeurs/apparence';
import { termeDeBaremeSchema } from '../grammaire/valeurs/formules';

const oui = z.literal(true);
const texte = z.string().min(1);
const compte = z.int().min(1);
const nue = <S extends Parameters<typeof idDe>[0]>(sorte: S) => idDe(sorte, undefined, { nue: true });

/** Un parcours de carrière (`ParcoursDeCarriere`, `engine/pnjDeCarriere.ts`). */
const carrieres = recordDIds('career', compte);
const choixDuParcours = {
  talentsDeCarriere: recordDIds('career', listeSansCle(z.array(refOuSpec('talent')))).optional(),
  competencesDeCarriere: recordDIds('career', listeSansCle(z.array(refOuSpec('skill')))).optional(),
  dotationsDeCarriere: champsDeChoix.trappingChoices,
};
const metaDuParcours = {
  carrieres: { label: 'carrières', hint: 'Chacune au niveau atteint, la dernière actuelle' }, talentsDeCarriere: { label: 'talents choisis' },
  competencesDeCarriere: { label: 'compétences choisies' }, dotationsDeCarriere: { label: 'dotations choisies', texte: { regime: 'technique' } },
} as const;

/** Ce qu'une rangée dit de toutes ses recrues : combien (`count`, absent : une), et si elle mène la bande. */
const commun = { count: compte.optional(), chef: oui.optional() };
const metaCommune = { count: { label: 'combien', hint: 'Vide : une seule' }, chef: { label: 'mène la bande' } };

/** Des recrues de la création (`RecrueAuBudget`) : `niveau`, celui de leur carrière où elles s'engagent, `px`, ce qu'elles ont dépensé depuis qu'elles y sont, dotées de l'équipement de leur plan. */
const recrueDeCarriereSchema = nommerChamps(z.strictObject({
  ...commun, carriere: nue('career'), plan: nue('planDeCarriere').optional(), espece: nue('species').optional(), niveau: compte.optional(), px: compte.optional(),
  apparence: nommerChamps(z.strictObject({ sex: sexeSchema.optional(), tenue: nue('gardeRobe').optional(), apparencesObjets: recordDIds('trapping', ref('apparence')).optional() }), { sex: { label: 'sexe' }, tenue: { label: 'tenue', texte: { regime: 'technique' } }, apparencesObjets: { label: 'forme de ses objets' } }).optional(),
}), { ...metaCommune, carriere: { label: 'carrière', texte: { regime: 'technique' } }, plan: { label: 'plan de carrière', texte: { regime: 'technique' } }, espece: { label: 'espèce', hint: 'Vide : tirée à la création', texte: { regime: 'technique' } }, niveau: { label: 'niveau de carrière', hint: 'Vide : le premier' }, px: { label: 'expérience', hint: 'Déjà dépensée à son plan ; vide : aucune' }, apparence: { label: 'apparence' } });

/** Des recrues du bestiaire (`RecrueDeFiche`) : `porte`, ce qu'elles ont en plus de leur dotation. */
const recrueDeFicheSchema = nommerChamps(z.strictObject({
  ...commun, creature: nue('creature'), nom: texte.optional(), carrieres: carrieres.optional(), ...choixDuParcours, porte: z.array(refOuSpec('trapping')).readonly().optional(),
}), { ...metaCommune, creature: { label: 'créature', texte: { regime: 'technique' } }, nom: { label: 'nom', texte: { regime: 'designation' } }, ...metaDuParcours, porte: { label: 'porte en plus' } });

/** Un franc-tireur de la liste `francs`. */
const recrueFrancheSchema = nommerChamps(z.strictObject({ franc: texte }), { franc: { label: 'franc-tireur', texte: { regime: 'technique' } } });

export const rangeeDeRecruesSchema = z.union([recrueDeCarriereSchema, recrueDeFicheSchema, recrueFrancheSchema]);
const recrues = z.array(rangeeDeRecruesSchema).min(1).readonly();

/** Combien d'hommes d'une bande peuvent être d'un de ces métiers ou archétypes (`PlacesDuProfil`, `noyau/profilsDeCompagnie.ts`). */
const metiers = z.array(texte).min(1).readonly();
const placesSchema = nommerChamps(z.strictObject({
  de: metiers, max: compte.optional(), parHomme: nommerChamps(z.strictObject({ nombre: compte, pour: metiers }), { nombre: { label: 'combien' }, pour: { label: 'pour chaque', texte: { regime: 'technique' } } }).optional(),
}), { de: { label: 'métiers', texte: { regime: 'technique' } }, max: { label: 'au plus' }, parHomme: { label: 'selon les siens' } });

/** Les troupes d'une campagne : d'où viennent ses valeurs (`maison`) ; ce que gagne une compagnie chaque semaine ; la marche des bandes que mène l'IA (leur portée en km, leurs heures
 *  de route, la part de leur effectif sous laquelle elles se replient) ; ses francs-tireurs, la fiche du bestiaire de même id et leur parcours ; ses bandes, de même id que leur faction, le
 *  poids des buts de l'IA qui les mène, leurs recrues, le chef d'abord, les francs-tireurs qu'elles engagent en plus, et les hommes que l'IA y compte de plus qu'ailleurs (`enPlus`) ; ses menaces, de cette taille ; et les candidats de ses lieux. */
export const troupesDeCampagneSchema = nommerChamps(z.strictObject({
  maison: texte,
  recompense: termeDeBaremeSchema,
  marche: nommerChamps(z.strictObject({ portee: z.number().positive(), heuresParJour: compte, seuilDeRepli: z.number().min(0).max(1) }), { portee: { label: 'portée' }, heuresParJour: { label: 'heures de route' }, seuilDeRepli: { label: 'seuil de repli' } }),
  francs: listeCle(nommerChamps(z.strictObject({ id: nue('creature'), carrieres, ...choixDuParcours }), { id: { label: 'créature', texte: { regime: 'technique' } }, ...metaDuParcours }), 'id').readonly(),
  bandes: listeCle(nommerChamps(z.strictObject({ id: nue('faction'), buts: z.partialRecord(conduiteSchema.shape.but, z.number().min(0)), recrues, places: z.array(placesSchema).readonly(), francs: z.array(texte).readonly(), enPlus: compte.optional() }), { id: { label: 'faction', texte: { regime: 'technique' } }, buts: { label: 'buts de l’IA' }, recrues: { label: 'recrues' }, enPlus: { label: 'hommes en plus', hint: 'Ce qu’elle compte de plus que les autres bandes de l’IA, au départ comme au complet' }, places: { label: 'places', hint: 'Un métier absent en a sans limite' }, francs: { label: 'francs-tireurs', texte: { regime: 'technique' } } }), 'id').readonly(),
  menaces: listeCle(nommerChamps(z.strictObject({ id: texte, taille: z.union([z.literal(1), z.literal(2), z.literal(3)]), recrues }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, taille: { label: 'taille' }, recrues: { label: 'recrues' } }), 'id').readonly(),
  candidats: listeCle(nommerChamps(z.strictObject({ id: texte, recrues }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, recrues: { label: 'recrues' } }), 'id').readonly(),
}), { maison: { label: 'arbitrage maison', texte: { regime: 'atelier' } }, recompense: { label: 'gain d’une semaine' }, marche: { label: 'marche des bandes' }, francs: { label: 'francs-tireurs' }, bandes: { label: 'bandes' }, menaces: { label: 'menaces' }, candidats: { label: 'candidats des lieux' } }).superRefine((t, ctx) => {
  const connus = new Set<string>(t.francs.map((f) => f.id));
  const juger = (franc: string, path: (string | number)[]) => { if (!connus.has(franc)) ctx.addIssue({ code: 'custom', path, message: `« ${franc} » n’est pas un franc-tireur de la liste \`francs\`` }); };
  t.bandes.forEach((b, i) => b.francs.forEach((f, j) => juger(f, ['bandes', i, 'francs', j])));
  for (const cle of ['bandes', 'menaces', 'candidats'] as const) t[cle].forEach((x, i) => x.recrues.forEach((r, j) => { if ('franc' in r) juger(r.franc, [cle, i, 'recrues', j, 'franc']); }));
});
export type TroupesDeCampagne = z.output<typeof troupesDeCampagneSchema>;
