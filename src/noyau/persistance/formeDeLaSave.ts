/** Les données d’une sauvegarde, et les parts que la partie tient hors de la scène : logements, accords, états de lieu, entreprises, étapes. */
import type { RuleValue } from '../../engine/policy';
import type { Coeur } from '../../engine/modeleDeProgression';
import { biensDeLaRumeur, rangeeDeRumeur, SENS_DE_RUMEUR, TABLES_DE_RUMEURS } from '../../engine/landCargo';
import { type Combatant } from '../../engine/types';
import { type EtatDeJeu } from '../etat';
import { combattantsReecrits } from '../combattantsDeLEtat';
import { competencesDeLAtelier, refusDeLEntrepriseDeDepart, type SuiteDEntreprise } from '../entreprises';
import { integriteDuLieuSchema } from '../../data/schemas/grammaire/integrite';
import { exemplairesDeLaPossession } from '../../engine/possession';
import { type PlaceService } from '../worldMap';
import { z } from 'zod';
import { listeCle } from '../../data/schemas/grammaire/collection-cle';
import { cleDuNoeud, idDeLieuSchema, refDeLieuEtatSchema } from '../../data/schemas/grammaire/lieu';
import { compagnieDeDepartSchema, tenantDeFactionSchema } from '../../data/schemas/grammaire/faction';
import { idDe, refCouvre, refOuSpec, refs, ref, recordDIds } from '../../data/schemas/grammaire/ref';
import { gouvernementSchema } from '../../data/schemas/grammaire/gouvernement';
import { chefsDuLieuSchema, effectifDuLieuSchema, guetDuLieuSchema, posteDuLieuSchema } from '../../data/schemas/grammaire/effectif';
import { etatPoseAuLieuSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { essaiDArmureSchema } from '../../data/schemas/grammaire/valeurs/armure';
import { sizeCategorySchema } from '../../data/schemas/grammaire/valeurs/profil';
import { statutSchema } from '../../data/schemas/grammaire/valeurs/recolte';
import { champsDeSourceNeuve } from '../../data/schemas/grammaire/mecanique/tests';
import { marqueDeLaSorte } from '../../engine/croissances';
import { CONSCIENCE_PROFESSIONNELLE } from '../../engine/gages';
import { siteDuLieuSchema } from '../../data/schemas/grammaire/sites';
import { caractereDeChefSchema } from '../../data/schemas/grammaire/jauge';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { rangeeDeSite } from '../../data/schemas/catalogue/sites';
import { rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { effectTableDie, findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import { facesDuDe } from '../../engine/tables';
import { dayIndex } from '../../engine/clock';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';

export interface SaveGame {
  version: string;
  /** ISO — horodatage réel de la sauvegarde (méta d'affichage). */
  savedAt: string;
  /** Étiquette du slot (nom de la scène courante). */
  sceneLabel: string;
  /** Horloge de jeu (minutes) au moment de la sauvegarde. */
  gameTime: number;
  data: DonneesDeSave;
  /** Surcharges de règles maison (`policy.ts`) actives à la sauvegarde. */
  rules: Record<string, RuleValue>;
  /** Le cœur de règles de la partie à la sauvegarde (`coeurDeLaPartie`), sous lequel elle se rouvre. #6167 */
  coeur: Coeur;
  /** L'état du tirage de la partie à la sauvegarde : la graine qui, posée à son chargement, reprend la suite de ses
   *  tirages (`RNGAGraine.graine`). */
  tirage: number;
}

/**
 * Les clés de `EtatDeJeu` qui ne partent PAS en save, une raison par clé. Le contrat du snapshot est POSITIF : une
 * exclusion qui n'est pas ici n'existe pas. La même couture sert l'instantané coop (`noyau/coop.ts`).
 */
export const HORS_SAVE = {
  cadenceHote: 'cadence de table reçue dans la session coop',
  tailleDuGroupe: 'déclarée par le jeu, posée par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  formatDuContenu: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  successionDuPatron: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  offreLesPretires: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  richesseDeDepartDeCompagnie: 'déclarée par le jeu, posée par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  profilsDeCompagnie: 'déclarés par le jeu, posés par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  reglageDuTour: 'déclaré par le jeu, posé par l’hôte à chaque ouverture de la partie (`ouvrirAuGroupe`)',
  // #767 · #766
  campaignNarratif: 'couche runtime de projet, re-dérivée de `campaignDoc` (`narratifDuPaquet`, registreDesScenes.ts)',
  recapAjourne: 'report du récap jusqu’à la prochaine intention : une partie rouverte le repose',
  levee: 'levée d’un générateur, posée et retirée dans le même appel (`leverLeBrouillon`) : jamais en cours à la sauvegarde',
} as const satisfies Partial<Record<keyof EtatDeJeu, string>>;

/** Le `data` d'une save : `EtatDeJeu` moins `HORS_SAVE`. */
export type DonneesDeSave = Omit<EtatDeJeu, keyof typeof HORS_SAVE>;

/** Le logement d'un membre de la réserve (`Logement`) à la frontière de la save : le nœud de la carte et la minute
 *  d'arrivée. MyEdO/game#5302 ; MyEdO/game#5474 */
const logementSchema = z.strictObject({
  noeud: refDeLieuEtatSchema,
  depuis: z.number(),
});

const sejourDeLaReserveSchema = logementSchema.extend({ jusqua: z.number() })
  .refine(({ depuis, jusqua }) => depuis < jusqua);

export const lieuxDuMembreSchema = z.object({
  lieu: logementSchema.nullable(),
  sejoursPasses: z.array(sejourDeLaReserveSchema).min(1).optional(),
  homme: ref('creature', { poste: posteDuLieuSchema }).optional(),
  chef: posteDuLieuSchema.optional(),
}).refine(({ sejoursPasses = [], lieu }) => sejoursPasses.every((sejour, i) =>
  (i === 0 || sejoursPasses[i - 1].jusqua <= sejour.depuis) && (!lieu || sejour.jusqua <= lieu.depuis)));

/** Ce que la partie écrit d'un établissement (`EtatDeLEtablissement`) à la frontière de la save. DSLF 060 ;
 *  DSLF 061 l.11 ; DSLF 066 l.31-35 */
const etatDeLEtablissementSchema = z.object({
  marques: z.array(z.strictObject({ id: z.string(), compte: z.int().min(1).optional(), reste: z.int().min(1).optional(), attente: z.literal(true).optional(), conscience: z.string().optional(), recrue: z.literal(true).optional(),
    competence: refOuSpec('skill').optional(), origine: z.strictObject({ niveau: z.int().min(1), choix: z.string().min(1) }).optional(), servis: z.array(z.string().min(1)).min(1).optional() })).min(1)
    .refine((marques) => new Set(marques.map(({ compte: _, ...m }) => JSON.stringify(m))).size === marques.length).optional(),
  ordre: z.literal(true).optional(),
  dernierCout: z.int().nonnegative().optional(),
  membres: listeCle(z.strictObject({ id: z.string(), quota: z.int() }), 'id').optional(),
  recels: listeCle(z.strictObject({ id: z.string(), mois: z.int(), brass: z.int().min(1) }), 'id').optional(),
  exploitation: z.array(z.strictObject({ marque: z.string(), ligne: z.string(), part: z.int().min(1).max(100).optional(), pct: z.int().min(1).optional(), unites: z.int().min(1), brass: z.int().optional() })).min(1).optional(),
  tiragesDus: z.int().min(1).optional(),
  miracle: z.strictObject({ id: z.string().min(1) }).optional(),
});

/** L'état de l'établissement `service` est-il hors de sa forme, ou porte-t-il une marque que sa sorte ne déclare pas
 *  (`marqueDeLaSorte`) ou une Conscience professionnelle hors de sa table ou d'un poste qui n'en tire pas, un membre d'une sorte sans quota, un recel d'une sorte sans receleur, le compte d'une ligne
 *  d'exploitation que sa sorte ne déclare pas, ou des tirages dus d'une sorte sans échéance ? DSLF 060 ; DSLF 061 l.11 ;
 *  DSLF 066 l.31-35 ; Salzenmund 65 l.74-95 */
export function etatDEtablissementRefuse(service: PlaceService, cat: Catalogue): boolean {
  if (!etatDeLEtablissementSchema.safeParse(service).success) return true;
  const sorte = entreeDe('lieuxServices', service.kind.id, cat);
  return !!service.marques?.some((m) => !marqueDeLaSorte(service.kind.id, m.id, cat)
    || (m.conscience !== undefined && !marqueDeLaSorte(service.kind.id, m.id, cat)?.poste?.conscience)
    || (m.conscience !== undefined && !findEffectTableById(CONSCIENCE_PROFESSIONNELLE, cat).entries.some((r) => r.id === m.conscience)))
    || (service.membres !== undefined && !sorte?.quotaParNiveau)
    || (service.recels !== undefined && !sorte?.niveaux?.some((n) => n.recel))
    || !!service.exploitation?.some((c) => !marqueDeLaSorte(service.kind.id, c.marque, cat)?.exploitation?.some((l) => l.id === c.ligne))
    || (service.tiragesDus !== undefined && !sorte?.evenementDInterlude?.tousLes);
}

/** Les routes finies d'une compagnie (`Compagnie.routesFinies`) à la frontière de la save. */
export const routesFiniesSchema = z.array(z.strictObject({ route: z.string(), jour: z.int().nonnegative(), heures: z.number().nonnegative().optional() })).optional();

/** Ceux que le groupe a abattus (`EtatDeJeu.abattus`, `EtatDeJeu.combatsRapportes`) à la frontière de la save. */
export const abattusSchema = z.object({ abattus: z.array(z.string().min(1)), combatsRapportes: z.array(z.array(z.strictObject({ id: z.string().min(1), groupes: z.array(z.string()) }))) });
/** Les Ambitions soldées depuis le dernier interlude (`EtatDeJeu.ambitionsSoldees`) à la frontière de la save. */
export const ambitionsSoldeesSchema = z.array(z.strictObject({ ambition: z.string().min(1), sorte: idDe('sorteDAmbition'), perdue: z.literal(true).optional() }));

/** L'état d'une jauge (`EtatDeJauge`, `engine/jauges.ts`) à la frontière de la save. */
export const etatDeJaugeSchema = z.strictObject({
  score: z.int(), appliques: z.record(z.string(), z.int()).optional(), notes: z.array(z.string()).optional(), depuis: z.number().optional(),
  tenue: z.strictObject({ score: z.int(), jusqua: z.number() }).optional(),
});
/** Les jauges de campagne d'une compagnie (`EtatDeJeu.jauges`) à la frontière de la save. MyEdO/game#7486 */
export const jaugesDeCampagneSchema = recordDIds('jauge', etatDeJaugeSchema, 'campagne');

/** La mémoire d'une compagnie (`Compagnie.memoire`) à la frontière de la save. MyEdO/game#5325 */
export const memoireSchema = z.strictObject({
  explored: z.record(z.string(), z.array(z.string())), personnesVues: z.record(z.string(), z.record(z.string(), z.string())), meneurChoisi: z.string().nullable(),
  journal: z.array(z.looseObject({ sorte: z.string() })), reperesDuJournal: z.array(z.strictObject({ rang: z.int().nonnegative(), heure: z.int() })), clues: z.record(z.string(), z.looseObject({ stadeCourant: z.string(), statut: z.string() })),
  dialogueHistory: z.array(z.looseObject({ choiceText: z.string(), dialogueId: z.string() })), ...abattusSchema.shape, ambitionsSoldees: ambitionsSoldeesSchema, jauges: jaugesDeCampagneSchema,
}).refine((m) => m.journal.length === m.reperesDuJournal.length).optional();

/** Le départ d'une compagnie chez son joueur (`Compagnie.sortie`) à la frontière de la save. MyEdO/game#5325 */
export const sortieSchema = z.int().nonnegative().optional();
/** Ce qu'une compagnie a vécu chez son joueur (`Compagnie.vecu`) à la frontière de la save. MyEdO/game#5325 */
export const vecuSchema = z.strictObject({ minute: z.int(), jour: z.int(), aube: z.int() }).optional();

/** La tenue d'un établissement de la carte de l'état à la frontière de la save : son tenant d'auteur et les factions
 *  présentes, jugés sous le catalogue de la partie. MyEdO/game#5587 */
export const tenueDuNoeudSchema = z.object({ tenant: tenantDeFactionSchema.optional(), presences: refs('faction').optional() });

/** Les accords en cours et les pourparlers (`engine/accords.ts`) à la frontière de la save. MyEdO/game#7712 */
const partieDAccordSchema = z.union([z.strictObject({ faction: z.strictObject({ id: z.string() }) }), z.strictObject({ compagnie: z.strictObject({ id: z.string() }) })]);
const lienDAccord = { nature: ref('accord'), entre: z.tuple([partieDAccordSchema, partieDAccordSchema]) };
export const accordsSchema = z.array(z.strictObject({
  ...lienDAccord, depuis: z.number(), epoux: z.string().optional(), faveur: z.string().optional(), fief: z.strictObject({ id: idDeLieuSchema }).optional(),
  du: z.strictObject({ echeance: z.number(), regle: z.literal(true).optional(), servi: z.literal(true).optional(), manques: z.int().nonnegative() }).optional(),
}));
export const pourparlersSchema = z.array(z.strictObject({ ...lienDAccord, de: z.union([z.literal(0), z.literal(1)]), le: z.number(), refuse: z.enum(['refuse', 'trahi']).optional() }));

/** La vie d'un chef (`VieDeChef`, `engine/vieDeChef.ts`) à la frontière de la save. MyEdO/game#7711 */
export const vieDeChefSchema = z.strictObject({
  caractere: caractereDeChefSchema,
  jauges: recordDIds('jauge', etatDeJaugeSchema, 'chef').optional(),
  avis: z.record(z.string(), recordDIds('jauge', etatDeJaugeSchema, 'avisDeChef')).optional(),
  souvenirs: z.array(z.strictObject({ jauge: z.string(), facteur: z.string(), effet: z.int() })).optional(),
  gestes: z.record(z.string(), z.strictObject({ parole: z.number().optional(), present: z.number().optional() })).optional(),
});

/** La tenue d'un lieu de la carte de l'état à la frontière de la save : celle d'un établissement, ses compagnies de
 *  départ, ses hommes en armes et leurs chefs de départ. MyEdO/game#5587 ; MyEdO/game#7672 */
export const tenueDuLieuSchema = tenueDuNoeudSchema.extend({ compagnies: z.array(compagnieDeDepartSchema).optional(), site: siteDuLieuSchema.optional(), effectif: effectifDuLieuSchema.optional(), guet: guetDuLieuSchema.optional(),
  controle: ref('table', undefined, 'tiree').optional(), gouvernement: gouvernementSchema.optional(), chefs: chefsDuLieuSchema.optional() });

/** Une fouille close appartient à la rangée du site et ne s'y répète pas. La découverte d'un lieu reste attachée
 *  au site déclaré sur la carte, même lorsque celui-ci n'imposait pas de rangée. Lustria 84 l.9-11, l.44 */
const siteConnuSchema = z.strictObject({
  rangee: z.string(), surPiste: z.boolean(), closes: z.array(z.string()), vaincues: z.array(z.string()).min(1).optional(),
});
const visiteDuGroupeSchema = z.strictObject({ vague: z.number().int().positive().optional(), voieLibre: z.boolean().optional() });
const siteOuvertSchema = z.union([visiteDuGroupeSchema.extend({ lieu: z.string() }), visiteDuGroupeSchema.extend({ horsCarte: siteConnuSchema })]);

export function sitesRefuses(data: DonneesDeSave, cat: Catalogue): boolean {
  /** Le site connu `site`, du lieu `lieu` s'il est sur la carte ; `null` : refusé. */
  const connu = (site: unknown, lieu?: string) => {
    const lecture = siteConnuSchema.safeParse(site);
    if (!lecture.success) return null;
    const { rangee, surPiste, closes, vaincues = [] } = lecture.data;
    const def = rangeeDeSite(rangee, cat);
    if (!def || new Set(closes).size !== closes.length || closes.some((f) => def.repetable || !def.fouilles.some((id) => id === f))) return null;
    if (new Set(vaincues).size !== vaincues.length || vaincues.some((f) => !entreeDe('activities', f, cat)?.defense || !def.fouilles.some((id) => id === f))) return null;
    if (lieu === undefined) return def;
    const pose = data.worldMap?.places.find((p) => p.id === lieu)?.site;
    return pose && (pose.rangee === undefined || pose.rangee === rangee) && (pose.surPiste ?? false) === surPiste ? def : null;
  };
  const sites = data.sitesVisites ?? {};
  if (Object.entries(sites).some(([lieu, site]) => !connu(site, lieu))) return true;
  if (data.site == null) return false;
  const ouvert = siteOuvertSchema.safeParse(data.site);
  if (!ouvert.success) return true;
  const def = 'lieu' in ouvert.data ? connu(new Map(Object.entries(sites)).get(ouvert.data.lieu), ouvert.data.lieu) : connu(ouvert.data.horsCarte);
  const { voieLibre, vague } = ouvert.data;
  return !def || (!!voieLibre && !def.fouilles.some((f) => vague !== undefined && entreeDe('activities', f, cat)?.defense === vague));
}

/** Le grief d'un objet (`ItemInstance.grief`) à la frontière de la save : son auteur (`GriefDeLObjet.auteur`) jugé par sa
 *  forme seule, une compagnie dissoute pouvant l'avoir pris. MyEdO/game#6501 ; MyEdO/game#7023 */
const griefSchema = z.strictObject({
  lese: z.string().optional(), poursuite: z.string(), site: z.string().optional(), depuis: z.number(), parti: z.literal(true).optional(),
  levees: z.int().nonnegative().optional(), auteur: z.string().min(1).optional(),
});

/** Pour qui l'armure est faite (`ItemInstance.mesures`) à la frontière de la save. ADE3 22 l.11-33 */
const mesuresSchema = z.strictObject({
  pour: z.strictObject({ id: z.string().min(1), taille: sizeCategorySchema }).optional(), essais: z.record(z.string().min(1), essaiDArmureSchema),
  ouvrage: z.int().positive().optional(),
});

/** Un jour de campagne (`dayIndex`) persisté : un entier positif ou nul. MyEdO/game#7023 */
export const jourSchema = z.int().nonnegative();

/** Un objet d'un combattant, d'une possession, du navire de campagne ou du sol de `data` est-il refusé : son grief par sa porte (`griefSchema`), une
 *  puissance lésée absente du catalogue, une activité sans poursuite, ou un site hors de la carte de l'état ; le jour de
 *  son sujet (`ItemInstance.jourDuSujet`) par sa porte (`jourSchema`), sans sujet ou après le jour de la save ; ses
 *  mesures par la leur (`mesuresSchema`) ? Lustria 85 l.23-51 ; MyEdO/game#6501 ; MyEdO/game#7023 */
export function objetsRefuses(data: DonneesDeSave, cat: Catalogue): boolean {
  const portes: Combatant[] = [];
  combattantsReecrits(data, (c) => {
    portes.push(c);
    return c;
  });
  const objets = [...portes.flatMap((c) => c.items ?? []), ...(data.possessions ?? []).flatMap(exemplairesDeLaPossession), ...(data.vessel?.pieces ?? []).map((p) => p.item), ...Object.values(data.objetsAuSol ?? {}).flat()];
  return objets.some(({ grief, spec, jourDuSujet, mesures }) => {
    if (mesures !== undefined && !mesuresSchema.safeParse(mesures).success) return true;
    if (jourDuSujet !== undefined && (!jourSchema.safeParse(jourDuSujet).success || spec === undefined || jourDuSujet > dayIndex(data.gameTime))) return true;
    if (grief === undefined) return false;
    const lu = griefSchema.safeParse(grief);
    return !lu.success || (lu.data.lese !== undefined && !entreeDe('factions', lu.data.lese, cat)) || !entreeDe('activities', lu.data.poursuite, cat)?.poursuite
      || (lu.data.site !== undefined && !data.worldMap?.places.some((p) => p.id === lu.data.site));
  });
}

/** Ce que le journal désigne (`Designe`, `engine/journal.ts`), à la frontière de la save. */
export const designeSchema = z.strictObject({ id: z.string(), nom: z.string() });

/** Une rumeur (`noyau/rumeurs.ts`) à la frontière de la save : son porteur, et la compagnie dont elle parle, jugés par leur
 *  forme seule, comme l'auteur d'un grief. MSRC 40 l.176 ; MyEdO/game#7023 ; MyEdO/game#7128 */
const rumeurSchema = z.discriminatedUnion('genre', [
  z.strictObject({
    genre: z.literal('prix'), porteur: z.string().min(1), placeId: z.string(), biens: z.array(z.string()).min(1), mult: z.number().positive(),
    table: z.enum(TABLES_DE_RUMEURS), rangee: z.string(), sens: z.enum(SENS_DE_RUMEUR), jour: jourSchema,
  }),
  z.strictObject({ genre: z.literal('site'), porteur: z.string().min(1), neeA: z.string().optional(), jour: jourSchema, lieu: z.string(), fausse: z.literal(true).optional(), vue: z.literal(true).optional() }),
  z.strictObject({ genre: z.literal('detenteur'), porteur: z.string().min(1), neeA: z.string().optional(), jour: jourSchema, objet: designeSchema, compagnie: designeSchema, lieu: z.string() }),
  z.strictObject({ genre: z.literal('garnison'), porteur: z.string().min(1), neeA: z.string().optional(), jour: jourSchema, lieu: z.string(), hommes: z.int().nonnegative(), vue: z.literal(true).optional() }),
]);

/** Les rumeurs de `data` (`EtatDeJeu.rumeurs`) sont-elles refusées : par leur porte (`rumeurSchema`), entendues après le jour
 *  de la save, un Lieu hors de la carte de l'état, un site qui n'en est pas un, une garnison d'un lieu qui ne compte pas ses hommes ; pour celles de prix, un bien que le catalogue ne porte pas (`cargoes`), une rangée absente de sa table
 *  (`rangeeDeRumeur`) ou muette dans son sens (`biensDeLaRumeur`) ? MSRC 40 l.176 ; MyEdO/game#7023 ; MyEdO/game#7128 */
export function rumeursRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const lues = z.array(rumeurSchema).safeParse(data.rumeurs);
  const enTable = ({ rangee, table, sens }: Extract<z.output<typeof rumeurSchema>, { genre: 'prix' }>) => {
    const lue = rangeeDeRumeur(rangee, table, cat);
    return lue !== undefined && biensDeLaRumeur(lue, sens) !== undefined;
  };
  const place = (id: string) => data.worldMap?.places.find((p) => p.id === id);
  return !lues.success || lues.data.some((r) => {
    if (r.jour > dayIndex(data.gameTime)) return true;
    if (r.genre === 'prix') return !place(r.placeId) || !r.biens.every((b) => entreeDe('cargoes', b, cat)) || !enTable(r);
    return !place(r.lieu) || (r.neeA !== undefined && !place(r.neeA)) || (r.genre === 'site' && !place(r.lieu)?.site) || (r.genre === 'garnison' && !place(r.lieu)?.effectif);
  });
}

/** Un lot de cargaison (`CargoLot`), au fret d'un lieu ou chez un porteur, à la frontière de la save. Lustria 86 l.40 ;
 *  MyEdO/game#5480 ; MyEdO/game#7473 */
const lotSchema = z.strictObject({
  uid: z.string().min(1), cargoId: z.string().min(1), enc: z.number().positive(), basePriceGold: z.number().nonnegative(),
  nature: z.string().optional(), papiers: z.string().optional(),
  achat: z.strictObject({ lieu: idDeLieuSchema, jour: jourSchema, prixGold: z.number().nonnegative() }).optional(),
  refus: z.strictObject({ lieu: idDeLieuSchema, jour: jourSchema }).optional(), passe: idDeLieuSchema.optional(),
});

/** Les lots `lots` passent-ils leur porte (`lotSchema`), leur marchandise (`cargoes`) et leurs natures (`contrebande.json`)
 *  au catalogue de la partie ? */
export function lotsAdmis(lots: unknown, cat: Catalogue): boolean {
  const lus = z.array(lotSchema).safeParse(lots);
  const { natures } = cat['contrebande.json'];
  return lus.success && lus.data.every((l) => entreeDe('cargoes', l.cargoId, cat)
    && [l.nature, l.papiers].every((id) => id === undefined || natures.some((n) => n.id === id)));
}

/** La cargaison d'un porteur de `data`, cale du navire de campagne ou vrac d'une possession, est-elle refusée (`lotsAdmis`) ?
 *  MyEdO/game#7473 */
export const cargaisonsRefusees = (data: DonneesDeSave, cat: Catalogue): boolean =>
  [data.vessel?.cargo, ...(data.possessions ?? []).map((p) => p.cargo)].some((lots) => lots !== undefined && !lotsAdmis(lots, cat));

/** Une pièce du navire de campagne ou d'un véhicule possédé de `data` est-elle d'un engin, ou son coffre d'une munition, que le catalogue ne porte
 *  pas, ou en quantité qui n'est pas un entier positif ? MDG 57 l.45-59 */
export const piecesRefusees = ({ vessel, possessions }: DonneesDeSave, cat: Catalogue): boolean => [vessel, ...(possessions ?? [])].flatMap((x) => (x && 'pieces' in x && x.pieces) || []).some(({ item, ammo }) =>
  !entreeDe('siegeEngines', item.trappingId, cat) || (ammo ?? []).some((m) => !entreeDe('trappings', m.trappingId, cat) || !z.int().positive().safeParse(m.qty).success));

/** L'échange de ravitaillement d'un lieu (`EtatDeJeu.ravitaillementEchange`) à la frontière de la save : un entier non
 *  nul. Lustria 86 l.37, l.40 ; MyEdO/game#5480 */
export const echangeDuLieuSchema = z.int().refine((n) => n !== 0);

/** Le mécène d'un lieu (`EtatDeJeu.mecenes`) à la frontière de la save : la Faveur qu'on lui doit. Lustria 86 l.38 ;
 *  MyEdO/game#5480 */
export const meceneDuLieuSchema = z.strictObject({ faveur: z.string().min(1) });

/** L'état de la terre d'un lieu (`EtatDeJeu.terre`) à la frontière de la save : la minute où finit chacun. RM 48 l.67 */
export const etatsPosesDuLieuSchema = z.partialRecord(etatPoseAuLieuSchema, z.int().nonnegative());

/** Une Entreprise (`EtatDeJeu.entreprises`) à la frontière de la save : ce que chaque héros y a investi, sa dette (sa
 *  majoration, son facteur, son niveau suspendu), le refus de l'intérêt ou de la dette, la Source que relève au choix
 *  chaque niveau (clé : le niveau), ce que ses Événements posent pour la période et sur le Statut de ses Sources, les
 *  Sources prises à l'interlude précédent, ses Sources inventées (leur nom, leur borne, le héros à qui elles sont
 *  ouvertes), le modificateur de ses Tests de gain, les suites de ses Événements, la Compétence de son atelier et le compte de ses biens.
 *  ADE3 11 l.19 ;
 *  ADE3 06 l.22-24, l.46 ; ADE3 07 l.13, l.23, l.27, l.29 ; ADE3 09 ; ADE3 14 l.37 ; ADE3 17 l.37 ; ADE3 18 l.27, l.31 */
const entrepriseSchema = z.strictObject({
  investi: z.record(z.string().min(1), z.int().nonnegative()),
  dette: z.strictObject({
    montant: z.int().positive(), creancier: z.string().min(1), impayes: z.int().nonnegative(), majoration: z.int().min(2).optional(),
    facteur: z.int().min(2).optional(), niveauSuspendu: z.literal(true).optional(),
  }).optional(),
  refus: z.enum(['interet', 'dette']).optional(),
  relevesChoisis: z.record(z.string().regex(/^[1-9]\d*$/), z.string().min(1)).optional(),
  periode: z.array(z.strictObject({ op: z.looseObject({ op: z.string().min(1) }), jusqua: z.enum(['cloture', 'aventure', 'epuisement']) })).min(1).optional(),
  relevesDeStatut: z.array(z.strictObject({ source: z.string().min(1).optional(), standing: z.int().refine((n) => n !== 0), jusqua: z.enum(['cloture', 'aventure', 'durable']) })).min(1).optional(),
  dernieresPrises: z.array(z.strictObject({ heroId: z.string().min(1), source: z.string().min(1) })).min(1).optional(),
  sourcesInventees: z.array(z.strictObject({
    id: z.string().min(1), tests: champsDeSourceNeuve.tests, statut: statutSchema, label: z.string().min(1).optional(),
    jusqua: z.enum(['cloture', 'aventure']).optional(), heroId: z.string().min(1).optional(),
  })).min(1).optional(),
  modDeGain: z.strictObject({ mod: z.int(), rangee: z.string().min(1) }).optional(),
  suites: z.array(z.union([
    z.strictObject({ rangee: z.string().min(1), heroId: z.string().min(1), moment: z.literal('interludeSuivant'), duTireur: z.literal(true).optional() } satisfies ChampsDe<Extract<SuiteDEntreprise, { moment: 'interludeSuivant' }>>),
    z.strictObject({ rangee: z.string().min(1), heroId: z.string().min(1), moment: z.literal('chaqueInterlude') } satisfies ChampsDe<Extract<SuiteDEntreprise, { moment: 'chaqueInterlude' }>>),
    z.strictObject({ rangee: z.string().min(1), apres: z.string().min(1) }),
  ])).min(1).optional(),
  competence: refOuSpec('skill').optional(),
  inventaire: z.strictObject({ pieces: z.int().nonnegative(), perdus: z.int().nonnegative() }).optional(),
});

/** L'Entreprise `e` porte-t-elle une suite dont la rangée n'est d'aucune table du catalogue, dont la table `apres` n'y est
 *  pas, ou dont le tireur, comme celui d'une Source inventée, n'est pas son investisseur ? ADE3 17 l.37 ; ADE3 18 l.31 */
const suitesRefusees = (e: z.output<typeof entrepriseSchema>, cat: Catalogue): boolean =>
  (e.suites ?? []).some((x) => !rangeesNommees(cat).some((r) => r.rangee.id === x.rangee)
    || ('apres' in x ? !entreeDe('effectTables', x.apres, cat) : !(x.heroId in e.investi)))
  || (e.sourcesInventees ?? []).some((x) => x.heroId !== undefined && !(x.heroId in e.investi));

/** Les Entreprises de `data` sont-elles refusées : une clé qui ne désigne aucun établissement de la carte de l'état dont la
 *  sorte porte un crédit, une Entreprise refusée par sa porte (`entrepriseSchema`), ou la Compétence d'un atelier qu'aucun
 *  niveau de sa sorte n'offre (`competencesDeLAtelier`) ? ADE3 06 l.24 ; ADE3 11 l.19 */
export function entreprisesRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const aCredit = new Map((data.worldMap?.places ?? []).flatMap((p) => (p.services ?? []).flatMap((sv) => {
    const niveaux = entreeDe('lieuxServices', sv.kind.id, cat)?.niveaux;
    return niveaux?.some((n) => n.credit) ? [[cleDuNoeud({ lieu: p.id, etablissement: sv.id }), niveaux] as const] : [];
  })));
  return Object.entries(data.entreprises ?? {}).some(([cle, e]) => {
    const lue = parserSousCatalogue(entrepriseSchema, e, cat);
    if (!aCredit.has(cle) || !lue.success || suitesRefusees(lue.data, cat)) return true;
    const { competence } = lue.data;
    return competence !== undefined && !(aCredit.get(cle) ?? []).some((n) => competencesDeLAtelier(n.apporte?.atelier, cat).some((x) => refCouvre(x, competence)));
  });
}

/** L'Entreprise de départ d'un combattant (`Combatant.entrepriseDeDepart`) à la frontière de la save. ADE3 06 l.20, l.24 */
const entrepriseDeDepartSchema = z.strictObject({ sorte: z.string().min(1), apport: z.int().nonnegative(), creancier: z.string().min(1).optional(), competence: refOuSpec('skill').optional() });

/** Une Entreprise de départ que porte un combattant de `data` est-elle refusée : par sa porte (`entrepriseDeDepartSchema`),
 *  ou parce qu'elle ne se fonde pas sous `cat` (`refusDeLEntrepriseDeDepart`) ? ADE3 06 l.20, l.24 */
export function entreprisesDeDepartRefusees(data: DonneesDeSave, cat: Catalogue): boolean {
  const portes: Combatant[] = [];
  combattantsReecrits(data, (c) => {
    portes.push(c);
    return c;
  });
  return portes.some(({ entrepriseDeDepart: e }) => e !== undefined && (!parserSousCatalogue(entrepriseDeDepartSchema, e, cat).success || refusDeLEntrepriseDeDepart(e, cat) !== null));
}

const bienDInterludeSchema = z.strictObject({
  bienEnJeu: refDeLieuEtatSchema.optional(), biensTires: z.array(z.string()).optional(),
  contactEnJeu: z.strictObject({ sorte: z.string(), lieu: z.string() }).optional(), contactsTires: z.array(z.string()).optional(), tablesTirees: z.array(z.string()).optional(),
});

/** L'événement tiré d'un héros d'intermède (`InterludeHeroState.evenement`) à la frontière de la save : sa table, au
 *  catalogue de la partie, et son jet, un entier dans les faces du dé de la table ; et le héros qui a inversé son jet cet
 *  interlude (`InterludeState.inversion`), un héros de l'intermède ; l'établissement dont l'Événement se joue (`bienEnJeu`) et
 *  les clés de ceux qui en ont tiré un (`biensTires`), de même des Contacts (`contactEnJeu`, `contactsTires`), et les tables
 *  que le groupe a tirées (`tablesTirees`).
 *  Lustria 86 l.100 ; Lustria 87 l.7 ; MyEdO/game#5480 ; DSLF 053 l.9 ; DSLF 060 l.5 */
export function evenementsDInterludeRefuses(data: DonneesDeSave, cat: Catalogue): boolean {
  const inversion = data.interlude?.inversion;
  if (inversion !== undefined && !Object.prototype.hasOwnProperty.call(data.interlude?.perHero ?? {}, inversion)) return true;
  const { bienEnJeu, biensTires, contactEnJeu, contactsTires, tablesTirees } = data.interlude ?? {};
  if (!bienDInterludeSchema.safeParse({ bienEnJeu, biensTires, contactEnJeu, contactsTires, tablesTirees }).success) return true;
  return Object.values(data.interlude?.perHero ?? {}).some((st) => {
    const ev = st?.evenement;
    if (!ev) return false;
    if (!entreeDe('effectTables', ev.tableId, cat)) return true;
    return !Number.isInteger(ev.roll) || ev.roll < 1 || ev.roll > facesDuDe(effectTableDie(ev.tableId, cat));
  });
}

const champsDUnPoste = { activityId: z.string(), freeSkill: refOuSpec('skill').optional(), gibier: z.string().optional() };

/** Les champs de l'état des Étapes d'un trajet (`EtatDEtape`), à la frontière de la save : ceux d'un trajet du tour
 *  (`TrajetDuTour`) comme ceux du plan du groupe (`travelPlan`). EDOC 048 l.9, EDOC 052 l.43 ; EDOC 055 l.13 ; MyEdO/game#7127 */
export const champsDeLEtatDEtape = {
  etapes: z.int().positive().optional(),
  etapesDeMarche: z.number().positive().optional(),
  etapesOuvertes: z.int().nonnegative().optional(),
  evenementDu: z.literal(true).optional(),
  postes: z.record(z.string(), z.strictObject({ ...champsDUnPoste, jumeau: z.strictObject(champsDUnPoste).optional() })).optional(),
  stage: z.strictObject({
    index: z.int().nonnegative(), weather: z.string(), season: z.string(), livingIds: z.array(z.string()),
    results: z.array(z.looseObject({ activityId: z.string(), actorId: z.string() })), relevesDuCamp: z.array(z.string()),
    ravitailles: z.record(z.string(), z.array(z.string())), integrite: integriteDuLieuSchema.optional(), close: z.literal(true).optional(),
    auCamp: z.int().nonnegative().optional(), jourDuCamp: z.int().optional(), aguetsDeLaVeille: z.literal(true).optional(), reposAuCamp: z.enum(['du', 'pris']).optional(),
  }).optional(),
  extendedProgress: z.record(z.string(), z.number().nonnegative()).optional(),
  moindreDR: z.record(z.string(), z.number()).optional(),
  auteurs: z.record(z.string(), z.string()).optional(),
  diseasesAtStart: z.array(z.string()),
  vivresGates: z.literal(true).optional(),
  etapeDesBetes: z.literal(true).optional(),
  montureEnFuite: z.strictObject({ possessionUid: z.string(), cause: z.looseObject({ category: z.string(), id: z.string() }) }).optional(),
};

/** L'état des Étapes `e` est-il incohérent : plus d'Étapes ouvertes que d'Étapes, une Étape en cours qui n'est pas ouverte,
 *  ou un poste tenu par un héros hors de l'`effectif` de ses voyageurs. MyEdO/game#7127 */
function etatDEtapeIncoherent(e: { etapes?: number; etapesOuvertes?: number; postes?: Record<string, unknown>; stage?: { index: number } }, effectif: ReadonlySet<string>): boolean {
  const ouvertes = e.etapesOuvertes ?? 0;
  return (e.etapes !== undefined && ouvertes > e.etapes) || (e.stage !== undefined && e.stage.index >= ouvertes)
    || Object.keys(e.postes ?? {}).some((id) => !effectif.has(id));
}

/** Les états d'Étape de `data` sont-ils refusés : celui du plan du groupe (`travelPlan`) par la forme de ses champs
 *  (`champsDeLEtatDEtape`), lui ou celui d'un trajet du tour incohérent (`etatDEtapeIncoherent`) à l'effectif de sa
 *  compagnie, réserve comprise. MyEdO/game#7127 */
export function etatsDEtapeRefuses(data: DonneesDeSave): boolean {
  const effectif = (compagnie: string) => new Set([
    ...(compagnie === data.compagnieDuGroupe ? data.party : []),
    ...(data.compagnies ?? []).filter((c) => c.id === compagnie).flatMap((c) => c.reserve.map((m) => m.heros)),
  ].map((h) => h.id));
  const plan = data.travelPlan && z.looseObject(champsDeLEtatDEtape).safeParse(data.travelPlan);
  if (plan && (!plan.success || etatDEtapeIncoherent(plan.data, effectif(data.compagnieDuGroupe)))) return true;
  return Object.entries(data.tourDeCampagne?.trajets ?? {}).some(([compagnie, tr]) => tr !== undefined && etatDEtapeIncoherent(tr, effectif(compagnie)));
}

/** Un schéma par champ de `T`, les optionnels compris : un champ neuf du type s'écrit aussi à la frontière de la save. */
export type ChampsDe<T> = { [K in keyof T]-?: z.ZodType };
