/**
 * LES TROUPES D'UNE CAMPAGNE (`projets/<jeu>/troupes.json`, MyEdO/game#5215) : les listes de recrues de ses bandes, ses francs-tireurs, ses menaces et
 * les candidats de ses lieux, dont `troupesDuJeu` (`src/hote/troupesDuJeu.ts`) fait les profils de ses compagnies. Une seule forme pour tous les jeux. Module
 * de FORME, sans `file` : chaque projet a le sien. Un monde ouvert, sans bande à fonder, y écrit ses profils mêmes (`troupesDuMondeOuvertSchema`, MyEdO/game#8129).
 */
import { z } from 'zod';
import { conduiteSchema } from '../grammaire/campagne';
import { champsDeChoix } from '../grammaire/choixDeCreation';
import { listeCle } from '../grammaire/collection-cle';
import { gabaritAppliqueSchema } from '../grammaire/gabaritDeCreature';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { metaDesChamps, nommerChamps } from '../grammaire/meta';
import { idDe, recordDIds, refOuSpec, ref } from '../grammaire/ref';
import { sexeSchema } from '../grammaire/valeurs/apparence';
import { dureeEnJoursSchema } from '../grammaire/valeurs/durees';
import { enumNomme } from '../grammaire/valeurs/enums';
import { termeDeBaremeSchema } from '../grammaire/valeurs/formules';
import { moneySchema } from '../grammaire/valeurs/monnaie';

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

/** Des recrues du bestiaire (`RecrueDeFiche`) : leurs gabarits, et `porte`, ce qu'elles ont en plus de leur dotation. */
const recrueDeFicheSchema = nommerChamps(z.strictObject({
  ...commun, creature: nue('creature'), nom: texte.optional(), carrieres: carrieres.optional(), ...choixDuParcours, gabarits: listeSansCle(z.array(gabaritAppliqueSchema)).optional(), porte: z.array(refOuSpec('trapping')).readonly().optional(),
}), { ...metaCommune, creature: { label: 'créature', texte: { regime: 'technique' } }, nom: { label: 'nom', texte: { regime: 'designation' } }, ...metaDuParcours, gabarits: { label: 'gabarits' }, porte: { label: 'porte en plus' } });

/** Un franc-tireur de la liste `francs`. */
const recrueFrancheSchema = nommerChamps(z.strictObject({ franc: texte }), { franc: { label: 'franc-tireur', texte: { regime: 'technique' } } });

export const rangeeDeRecruesSchema = z.union([recrueDeCarriereSchema, recrueDeFicheSchema, recrueFrancheSchema]);
const recrues = z.array(rangeeDeRecruesSchema).min(1).readonly();

/** Combien d'hommes d'une bande peuvent être d'un de ces métiers ou archétypes (`PlacesDuProfil`, `noyau/profilsDeCompagnie.ts`). */
const metiers = z.array(texte).min(1).readonly();
const placesSchema = nommerChamps(z.strictObject({
  de: metiers, max: compte.optional(), parHomme: nommerChamps(z.strictObject({ nombre: compte, pour: metiers }), { nombre: { label: 'combien' }, pour: { label: 'pour chaque', texte: { regime: 'technique' } } }).optional(),
}), { de: { label: 'métiers', texte: { regime: 'technique' } }, max: { label: 'au plus' }, parHomme: { label: 'selon les siens' } });

/** Le poids de chaque but de l'IA (`ProfilDeCompagnie.ordres`). */
const butsSchema = z.partialRecord(conduiteSchema.shape.but, z.number().min(0));

/** La marche des compagnies que mène l'IA. */
const marcheSchema = nommerChamps(z.strictObject({ portee: z.number().positive(), heuresParJour: compte, seuilDeRepli: z.number().min(0).max(1) }), { portee: { label: 'portée' }, heuresParJour: { label: 'heures de route' }, seuilDeRepli: { label: 'seuil de repli' } });

/** Les troupes d'une campagne : d'où viennent ses valeurs (`maison`) ; ce que gagne une compagnie chaque semaine ; la marche des bandes que mène l'IA (leur portée en km, leurs heures
 *  de route, la part de leur effectif sous laquelle elles se replient) ; ses francs-tireurs, la fiche du bestiaire de même id et leur parcours ; ses bandes, de même id que leur faction, le
 *  poids des buts de l'IA qui les mène, leurs recrues, le chef d'abord, les francs-tireurs qu'elles engagent en plus, et les hommes que l'IA y compte de plus qu'ailleurs (`enPlus`) ; ses menaces, de cette taille ; et les candidats de ses lieux. */
export const troupesDeCampagneSchema = nommerChamps(z.strictObject({
  maison: texte,
  recompense: termeDeBaremeSchema,
  marche: marcheSchema,
  francs: listeCle(nommerChamps(z.strictObject({ id: nue('creature'), carrieres, ...choixDuParcours }), { id: { label: 'créature', texte: { regime: 'technique' } }, ...metaDuParcours }), 'id').readonly(),
  bandes: listeCle(nommerChamps(z.strictObject({ id: nue('faction'), buts: butsSchema, recrues, places: z.array(placesSchema).readonly(), francs: z.array(texte).readonly(), enPlus: compte.optional() }), { id: { label: 'faction', texte: { regime: 'technique' } }, buts: { label: 'buts de l’IA' }, recrues: { label: 'recrues' }, enPlus: { label: 'hommes en plus', hint: 'Ce qu’elle compte de plus que les autres bandes de l’IA, au départ comme au complet' }, places: { label: 'places', hint: 'Un métier absent en a sans limite' }, francs: { label: 'francs-tireurs', texte: { regime: 'technique' } } }), 'id').readonly(),
  menaces: listeCle(nommerChamps(z.strictObject({ id: texte, taille: z.union([z.literal(1), z.literal(2), z.literal(3)]), recrues }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, taille: { label: 'taille' }, recrues: { label: 'recrues' } }), 'id').readonly(),
  candidats: listeCle(nommerChamps(z.strictObject({ id: texte, recrues }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, recrues: { label: 'recrues' } }), 'id').readonly(),
}), { maison: { label: 'arbitrage maison', texte: { regime: 'atelier' } }, recompense: { label: 'gain d’une semaine' }, marche: { label: 'marche des bandes' }, francs: { label: 'francs-tireurs' }, bandes: { label: 'bandes' }, menaces: { label: 'menaces' }, candidats: { label: 'candidats des lieux' } }).superRefine((t, ctx) => {
  const connus = new Set<string>(t.francs.map((f) => f.id));
  const juger = (franc: string, path: (string | number)[]) => { if (!connus.has(franc)) ctx.addIssue({ code: 'custom', path, message: `« ${franc} » n’est pas un franc-tireur de la liste \`francs\`` }); };
  t.bandes.forEach((b, i) => b.francs.forEach((f, j) => juger(f, ['bandes', i, 'francs', j])));
  for (const cle of ['bandes', 'menaces', 'candidats'] as const) t[cle].forEach((x, i) => x.recrues.forEach((r, j) => { if ('franc' in r) juger(r.franc, [cle, i, 'recrues', j, 'franc']); }));
});
export type TroupesDeCampagne = z.output<typeof troupesDeCampagneSchema>;

/** Des recrues de la création (`RecrueDeCarriere`) d'un monde ouvert, à leur plan : au niveau `niveau` où elles entrent, ou engagées au premier avec `px` dépensés (absent : aucun) et `argent` (absent : sans le sou). */
const recrueDeMetierSchema = nommerChamps(z.strictObject({
  count: commun.count, carriere: nue('career'), plan: nue('planDeCarriere').optional(), niveau: compte.optional(), px: compte.optional(), argent: moneySchema.optional(),
}).refine((r) => r.niveau === undefined || (r.argent === undefined && r.px === undefined), 'une recrue entre à son niveau, ou avec ses PX et son argent'), {
  count: metaCommune.count, carriere: { label: 'carrière', texte: { regime: 'technique' } }, plan: { label: 'plan de carrière', texte: { regime: 'technique' } }, niveau: { label: 'niveau d’entrée' }, px: { label: 'PX dépensés', hint: 'Vide : aucun' }, argent: { label: 'argent', hint: 'Vide : sans le sou' },
});

/** Ce qu'un préparatif de voyage sert : la faim, les plaies à panser, un vêtement contre les intempéries, l'abri et le couchage du camp, la carte du trajet, l'objet qui aide à s'orienter,
 *  celui qu'une Activité de la route exige. */
export const sorteDePreparatifSchema = enumNomme({ vivres: 'vivres', pansement: 'pansements', vetement: 'vêtements', abri: 'abri', couchage: 'couchage', carte: 'carte', orientation: 'orientation', activite: 'objet d’une Activité' });

/** La marche d'un monde ouvert : le rapport de forces sous lequel nul n'attaque, ce qu'une compagnie se procure avant de marcher (`preparation`, absente : rien), et ce qu'elle garde alors
 *  en bourse (`reserve`, absente : rien). */
const marcheDuMondeOuvertSchema = nommerChamps(z.strictObject({ ...marcheSchema.shape, rapportMin: z.number().positive(), preparation: z.array(sorteDePreparatifSchema).readonly().optional(), reserve: moneySchema.optional() }), {
  ...metaDesChamps(marcheSchema, { exigees: true }), rapportMin: { label: 'rapport de forces au moins' }, preparation: { label: 'préparatifs' }, reserve: { label: 'réserve en bourse' },
});

/** Un poste de la route qu'une compagnie pourvoit avant de marcher : son Activité, et la valeur au-dessous de laquelle nul ne le tient à son gré (`valeur`, absente : quiconque peut le
 *  tenter). MyEdO/game#5602 */
export const posteDuProfilSchema = nommerChamps(z.strictObject({ poste: nue('activity'), valeur: compte.optional() }), { poste: { label: 'poste', texte: { regime: 'technique' } }, valeur: { label: 'valeur au moins', hint: 'Vide : quiconque peut le tenter' } });

/** Ce que l'IA ordonne à un profil : ses buts, ce qu'il change à la marche commune (`sansRepli` : il ne se replie jamais), et les ordres que lui seul a. */
const ordresSchema = nommerChamps(z.strictObject({
  buts: butsSchema, ...marcheDuMondeOuvertSchema.partial().shape, sansRepli: oui.optional(), contratMin: moneySchema.optional(), conquetesDeGuerre: oui.optional(), postes: z.array(posteDuProfilSchema).min(1).readonly().optional(),
}).refine((o) => o.sansRepli === undefined || o.seuilDeRepli === undefined, 'qui ne se replie jamais n’a pas de seuil'), {
  buts: { label: 'buts' }, ...metaDesChamps(marcheDuMondeOuvertSchema, { exigees: true }), sansRepli: { label: 'ne se replie jamais' }, contratMin: { label: 'contrat au moins à' }, conquetesDeGuerre: { label: 'ne conquiert qu’en guerre' }, postes: { label: 'postes de la route' },
});

/** Un profil d'un monde ouvert (`ProfilDeCompagnie`) : d'où viennent ses valeurs (`maison`), ses recrues, toutes de son effectif, sa période (absente : celle de tous), ses ordres (absents : il garde son lieu), la troupe qu'il
 *  mobilise en nombre, ses engins, ses véhicules et les métiers qu'il accueille en plus. */
const profilDuMondeOuvertSchema = nommerChamps(z.strictObject({
  id: texte, maison: texte.optional(), recrues: z.array(z.union([recrueDeMetierSchema, recrueDeFicheSchema])).min(1).readonly(), periode: dureeEnJoursSchema.optional(), ordres: ordresSchema.optional(),
  troupe: compte.optional(), engins: z.array(nue('engin')).min(1).readonly().optional(), vehicules: z.array(nue('vehicle')).min(1).readonly().optional(), accueille: z.array(nue('career')).min(1).readonly().optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, maison: { label: 'arbitrage maison', texte: { regime: 'atelier' } }, recrues: { label: 'recrues' }, periode: { label: 'période', hint: 'Vide : celle de tous les profils' }, ordres: { label: 'ordres' },
  troupe: { label: 'troupe en nombre' }, engins: { label: 'engins de siège', texte: { regime: 'technique' } }, vehicules: { label: 'véhicules', texte: { regime: 'technique' } }, accueille: { label: 'métiers accueillis', texte: { regime: 'technique' } },
});

/** Les troupes d'un monde ouvert, dont `profilsDuMondeOuvert` (`src/hote/troupesDuJeu.ts`) fait les profils de ses compagnies : d'où viennent ses valeurs (`maison`) ; la période d'une
 *  compagnie, où elle engage une recrue et reçoit sa récompense ; sa marche, et ses profils. MyEdO/game#8129 */
export const troupesDuMondeOuvertSchema = nommerChamps(z.strictObject({
  maison: texte, periode: dureeEnJoursSchema, recompense: termeDeBaremeSchema, marche: marcheDuMondeOuvertSchema, profils: listeCle(profilDuMondeOuvertSchema, 'id').readonly(),
}), { maison: { label: 'arbitrage maison', texte: { regime: 'atelier' } }, periode: { label: 'période' }, recompense: { label: 'gain d’une période' }, marche: { label: 'marche des compagnies' }, profils: { label: 'profils' } });
export type TroupesDuMondeOuvert = z.output<typeof troupesDuMondeOuvertSchema>;
