import { exigerLesProvenances } from '../grammaire/document';
import { nommerChamps } from '../grammaire/meta';
/**
 * Schémas zod de la CARTE DU MONDE d'un projet (`src/noyau/worldMap.ts`) — lieux, routes, services.
 *
 * ORDRE DU SEAM : le schéma voit `places[].port` AVANT `resolvePortRef` (`parseProject`), donc
 * sous ses DEUX formes — la forme SPARSE par référence
 * (`{ ref, …surcharges }`, le catalogue `naval-ports.json` fournissant les défauts) et la forme
 * CONCRÈTE à plat (`PortProfile` complet), que documente `MapPlace.port`. Un port sans `navalPort` porte donc son
 * profil en entier.
 */
import { z } from 'zod';
import { proseNommee } from '../grammaire/prose';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from '../grammaire/acces';
import { effectSchema, refuserLesParticipantsHorsDuTest, sceneFlowSchema } from './effets';
import { waterExposureModeSchema } from './variantesDEffet';
import { conditionCondCtxSchema } from '../grammaire/campagne';
import { echelonDeStatutSchema } from '../grammaire/valeurs/recolte';
import { emblemeSchema } from '../grammaire/valeurs/objets';
import { enumNomme, idDIconeSchema } from '../grammaire/valeurs/enums';
import { idDeMotifPoseSchema } from '../grammaire/valeurs/motifs';
import { pointDuPlanSchema } from '../grammaire/valeurs/plan';
import { decorSchema } from '../grammaire/decor';
import { chefsDuLieuSchema, effectifDuLieuSchema, guetDuLieuSchema, posteDuLieuSchema } from '../grammaire/effectif';
import { gouvernementSchema } from '../grammaire/gouvernement';
import { siteDuLieuSchema } from '../grammaire/sites';
import { ligneeDeRegion, regionSchema, villeDe, villesDe, villesParentesDe } from '../grammaire/region';
import { reposDAubergeSchema } from '../grammaire/hebergement';
import { offresDEtablissementSchema } from '../grammaire/offre';
import { tirageDEtablissementSchema } from '../grammaire/generateur';
import { compagnieDeDepartSchema, tenantDeFactionSchema } from '../grammaire/faction';
import {
  LIEUX_DE_LA_CARTE,
  REGIONS_DE_LA_CARTE,
  ROUTES_DE_LA_CARTE,
  routeBilletSchema,
  provenanceDeValeurSchema,
  provenancesDeRouteSchema,
  travelModeSchema,
} from '../grammaire/route';
import { idDe, type PorteeLocale, recordDIds, ref, refs, specDe } from '../grammaire/ref';
import { affinerAvecCatalogues } from '../grammaire/raffinement';
import { TALENT_D_ETIQUETTE } from '../../../engine/ruleRefs';
import { refuserLesIndividus } from '../grammaire/reference';
import { listeCle, marquerCollection, marqueDeRecord, ouvrirPortees } from '../grammaire/collection-cle';
import { traficSchema } from '../grammaire/contrebande';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { couvreSchema, PORTEES_DE_LA_SCENE, SCENES_DU_PROJET } from './communs';
import { entreeDe, type Catalogue } from '../catalogue/catalogue';
import { apportDuNiveau, litLaBenediction, seConsacre } from '../../../engine/croissances';
import { signalDuPortSchema } from '../defs/mer/naval-ports';
import { idDeLieuSchema, idDEtablissementSchema, tailleDuLieuSchema } from '../grammaire/lieu';
import type { IdDEtablissement } from '../../../lib/idDeLieu';

/** `WindDirection` (`engine/navigationAuVent.ts`) — cap dominant d'une route maritime (`MDG 63 l.98-106`). */
export const windDirectionSchema = enumNomme({ nord: 'Nord', sud: 'Sud', est: 'Est', ouest: 'Ouest' });

/** Libellé de chaque indice de Taille d'un lieu. MSRC 40 l.41-47 */
export const LIBELLES_DE_TAILLE: Readonly<Record<number, string>> = { 1: 'Hameau', 2: 'Village', 3: 'Ville', 4: 'Grande ville' };

/** Indice de Richesse d'un lieu, `MSRC 40 l.49-57` : la colonne n'imprime QUE 1 à 5 — « Misérable » y porte « - », donc
 *  aucun indice, et n'est pas authorable. Un nœud pour ses deux porteurs, le port (`portProfileSchema`) et le lieu sans
 *  port (`mapPlaceSchema`). Domaine FERMÉ aux deux bouts : c'est la colonne d'entrée du tableau de la Mise à prix
 *  (`MSRC 40 l.144-150`) et un terme du Prix d'offre (`MDG 81 l.71-76`), dont la première bande commence à 1 ; mesuré
 *  2026-09-01, 39/39 ports de `naval-ports.json` dans 1..5. */
export const richesseDuLieuSchema = z.number().int().min(1).max(5);

/** `PortProfile` (`engine/seaVoyage.ts`) en forme AUTHORÉE : SPARSE quand `navalPort` désigne une
 *  entrée de `naval-ports.json` (les champs présents sont des SURCHARGES locales), COMPLET sinon. */
export const portProfileSchema = nommerChamps(z
  .strictObject({
    navalPort: ref('navalPort').optional(),
    taille: tailleDuLieuSchema.optional(),
    richesse: richesseDuLieuSchema.optional(),
    /** Colonne Production : ids de cargaison, `'commerce-mer'`/`'minimum-vital'` compris. */
    production: refs('cargo', { sousListe: 'mer' }).optional(),
    /** Colonne Surplus : id de cargaison → indice. */
    surplus: recordDIds('cargo', z.number(), 'mer').optional(),
    demande: recordDIds('cargo', z.number(), 'mer').optional(),
    /** Grand port cosmopolite (`MDG 81 l.37-43`). */
    cosmopolite: z.boolean().optional(),
    signal: signalDuPortSchema.optional(),
    /** La taxe du vendeur de cargaison, au port comme à la halle du lieu (`prixDeVenteLocal`). MDG 10 l.21 */
    taxeDesVentesPct: z.number().int().min(1).max(100).optional(),
  })
  .superRefine((port, ctx) => {
    if (port.navalPort !== undefined) return;
    for (const champ of ['taille', 'richesse', 'production'] as const) {
      if (port[champ] === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [champ],
          message: `port sans « navalPort » : le profil est authoré EN ENTIER, « ${champ} » manque.`,
        });
      }
    }
  }), { navalPort: { label: "port du catalogue" }, taille: { label: "taille" }, richesse: { label: "richesse" }, production: { label: "production" , texte: { regime: "technique"} }, surplus: { label: "surplus" , texte: { regime: "technique"} }, demande: { label: "demande" , texte: { regime: "technique"} }, cosmopolite: { label: "cosmopolite" }, signal: { label: "signal du port" }, taxeDesVentesPct: { label: "taxe des ventes (%)" } });

/** `LandMarketProfile` (`engine/landCargo.ts`) sans sa Taille ni sa Richesse, que porte le lieu (`tailleEcrite`,
 *  `richesseEcrite`) — indices de commerce terrestre/fluvial (`MSRC 40`). */
export const landMarketProfileSchema = proseNommee(nommerChamps(z.strictObject({
  /** Colonne Produits : ids d'entrées de la voie `terre` de `cargoes.json` (marchandises ET marqueurs). */
  produits: refs('cargo', { sousListe: 'terre' }),
  demande: refs('cargo', { sousListe: 'terre' }).optional(),
  /** Ce que le lieu taxe ou interdit, un statut au plus une fois. Salzenmund 71 l.47 ; #7473 */
  trafic: listeCle(traficSchema, { nom: 'statut', de: (t) => t.statut.id }).optional(),
  /** Le Lieu tire sa Richesse du COMMERCE (`MSRC 40 l.37-39`) — d100 de quantité inversé. */
  commerceRichesse: z.boolean().optional(),
  /** Régions à Vin/Eau-de-vie supérieurs (`MSRC 40 l.91`). */
  wineBonusEchelons: z.number().optional(),
  backdrop: ref('fond').optional(),
}), { produits: { label: "produits" , texte: { regime: "technique"} }, demande: { label: "demande" , texte: { regime: "technique"} }, trafic: { label: "trafic" }, commerceRichesse: { label: "richesse commerciale" }, wineBonusEchelons: { label: "bonus du vin" }, backdrop: { label: "fond" } }), 'worldMap.places[].landMarket.hostLine');

/** Les établissements d'un lieu (`MapPlace.services`), que désigne hors du catalogue le point d'intérêt de son plan
 *  (`PlacePoi.service`) ; le lieu l'ouvre (`mapPlaceSchema`). #4277 */
export const SERVICES_DU_LIEU: PorteeLocale<IdDEtablissement> = { collection: 'services', catalogue: 'établissements du lieu' };

/** Le niveau atteint d'un établissement, quand il en a un. */
export const niveauAtteintSchema = z.number().int().min(1);

/** `PlaceService` — établissement d'un lieu (`id` stable, unique dans le lieu ; `kind` = id de `lieux-services.json`),
 *  hors port/marché qui portent leur schéma riche. `rest` = qualité et couchages d'auberge d'un établissement
 *  d'hébergement ; `couchages` absent : ceux du livre ; `scene` : la scène de l'établissement, l'unique lien
 *  établissement → scène ; `offres` : ce qu'il offre en plus de son type, ou à sa place sous le même id (`placeServices`) ;
 *  `hostLine` : ce que dit qui le tient, au lieu de l'accueil de sa sorte (MyEdO/game#7875) ;
 *  `niveau` : le niveau atteint de sa sorte, absent au niveau 0, celui de sa sorte et de ce qu'il écrit
 *  (`docs/plans/2026-12-01-lieu-unique.md` § 3.3) ; `ravitaillementEnPlus` : le ravitaillement qu'il apporte en plus de
 *  son niveau, sur une sorte dont le niveau en apporte (Lustria 87 l.127) ;
 *  `tirage` : le tirage du générateur dont il est né (`etablissementTire`, `src/noyau/generateur.ts`, MyEdO/game#7489) ;
 *  `echelon` : l'Échelon des gens qu'il sert, que lit l'écart d'un acteur avec le lieu (LDB 08 l.9) ;
 *  `savoirVivre` : l'étiquette qu'on y parle, la spécialisation du Talent Savoir-vivre qui manque au visiteur (GMB 33 l.25) ;
 *  `habitue` : la Condition, jugée sur le visiteur, sous laquelle l'écart n'y compte plus (GMB 33 l.33) ; `accueil` : la table
 *  d'accueil qui y remplace celle de la règle (`TABLE_D_ACCUEIL`) ;
 *  `when`/`refus` : son accès réservé (`champsDAcces`) ; `bienDeHeros` : réservé au bien d'un héros, sans tenant d'auteur,
 *  que la partie donne au héros dont une mention désigne sa sorte (`poserLesBiensDuHeros`). #4277 ; MyEdO/game#5474 ;
 *  MyEdO/game#5484 */
export const placeServiceSchema = proseNommee(nommerChamps(affinerAvecCatalogues(z.strictObject({
  id: idDEtablissementSchema,
  kind: ref('serviceDeLieu'),
  label: z.string().optional(),
  niveau: niveauAtteintSchema.optional(),
  ravitaillementEnPlus: z.literal(1).optional(),
  echelon: echelonDeStatutSchema.optional(),
  savoirVivre: specDe('talent', TALENT_D_ETIQUETTE).optional(),
  habitue: conditionCondCtxSchema.optional(),
  accueil: ref('table', undefined, 'accueil').optional(),
  benediction: ref('spell').optional(),
  dieu: ref('god').optional(),
  rest: reposDAubergeSchema.optional(),
  scene: ref(SCENES_DU_PROJET).optional(),
  tenant: tenantDeFactionSchema.optional(),
  bienDeHeros: z.literal(true).optional(),
  presences: refs('faction').optional(),
  offres: offresDEtablissementSchema.optional(),
  tirage: tirageDEtablissementSchema.optional(),
  /** Une prison notoire : la table des issues de l'évasion (Effet `sEvader`, `table`) qui y remplace celle de l'Activité.
   *  DSLF 095 l.19-27 */
  evasion: ref('table', undefined, 'parValeur').optional(),
  ...champsDAcces,
}).superRefine((service, ctx) => {
  refuserLAccesMuet(service, ctx, 'un établissement');
  for (const champ of ['savoirVivre', 'habitue', 'accueil'] as const) {
    if (service[champ] !== undefined && service.echelon === undefined) ctx.addIssue({ code: 'custom', path: [champ], message: 'l’accueil d’un établissement se mesure à l’Échelon de ses gens (« echelon »), qui manque.' });
  }
  if (service.bienDeHeros && service.tenant) ctx.addIssue({ code: 'custom', path: ['tenant'], message: 'un établissement réservé au bien d’un héros n’a pas de tenant d’auteur : la partie le donne au héros.' });
}), (lire) => {
  const cat = lire.catalogueLu('serviceDeLieu', 'spell', 'god');
  return (service, ctx) => {
    const faute = fauteDuNiveau(service, cat());
    if (faute) ctx.addIssue({ code: 'custom', path: ['niveau'], message: faute });
    const enPlus = fauteDuRavitaillementEnPlus(service, cat());
    if (enPlus) ctx.addIssue({ code: 'custom', path: ['ravitaillementEnPlus'], message: enPlus });
    const benediction = fauteDeLaBenediction(service, cat());
    if (benediction) ctx.addIssue({ code: 'custom', path: [benediction.champ], message: benediction.message });
  };
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, kind: { label: "type" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, niveau: { label: "niveau" }, ravitaillementEnPlus: { label: "ravitaillement en plus" }, echelon: { label: "Échelon de ses gens" }, savoirVivre: { label: "étiquette du lieu" , texte: { regime: "technique"} }, habitue: { label: "on l’y connaît" }, accueil: { label: "table d’accueil" , texte: { regime: "technique"} }, benediction: { label: "Bénédiction" }, dieu: { label: "divinité" }, rest: { label: "repos" }, scene: { label: "scène" , texte: { regime: "technique"} }, tenant: { label: "tenant" }, bienDeHeros: { label: "bien d’un héros" }, presences: { label: "factions présentes" , texte: { regime: "technique"} }, offres: { label: "offres" }, tirage: { label: "tirage du générateur" }, evasion: { label: "issues de l’évasion" , texte: { regime: "technique"} }, ...META_DE_L_ACCES }), 'worldMap.places[].services[].hostLine');

/** La faute du niveau d'un établissement : un niveau que sa sorte (`lieux-services.json`) ne déclare pas ; `null` sans faute.
 *  `docs/plans/2026-12-01-lieu-unique.md` § 3.3 */
export function fauteDuNiveau(service: { kind: { id: string }; niveau?: number }, cat: Catalogue): string | null {
  const declares = entreeDe('lieuxServices', service.kind.id, cat)?.niveaux?.length ?? 0;
  return service.niveau !== undefined && service.niveau > declares ? `niveau ${service.niveau} : la sorte « ${service.kind.id} » en déclare ${declares}.` : null;
}

/** La faute du ravitaillement en plus d'un établissement : sa sorte n'en apporte pas à son niveau atteint
 *  (`apportDuNiveau`) ; `null` sans faute. Lustria 87 l.127 */
export function fauteDuRavitaillementEnPlus(service: { kind: { id: string }; niveau?: number; ravitaillementEnPlus?: 1 }, cat: Catalogue): string | null {
  return service.ravitaillementEnPlus !== undefined && apportDuNiveau(service, cat) <= 0
    ? `ravitaillement en plus : la sorte « ${service.kind.id} » n’apporte aucun ravitaillement à ce niveau.` : null;
}

/** La faute de la Bénédiction d'un établissement ou de sa divinité, au champ qui la porte : l'une absente sur une sorte
 *  qui la lit (`litLaBenediction`), posée sur une autre qui ne se consacre pas (`seConsacre`), hors la divinité d'une sorte consacrée (`consacre`), une Bénédiction d'une autre famille que les Bénédictions (`beni`)
 *  ou hors de celles de sa divinité (`gods.json › blessings`) ; `null` sans faute. Lustria 86 l.82 ; #6733 */
export function fauteDeLaBenediction(
  service: { kind: { id: string }; benediction?: { id: string }; dieu?: { id: string } },
  cat: Catalogue,
): { champ: 'benediction' | 'dieu'; message: string } | null {
  const lue = litLaBenediction(service.kind.id, cat);
  const consacre = entreeDe('lieuxServices', service.kind.id, cat)?.consacre;
  for (const champ of ['benediction', 'dieu'] as const) {
    const nom = champ === 'benediction' ? 'Bénédiction' : 'divinité';
    if (lue && !service[champ]) return { champ, message: `${nom} : la sorte « ${service.kind.id} » en lit une, l’établissement la choisit.` };
    if (!lue && service[champ] && !seConsacre(service.kind.id, cat) && !(champ === 'dieu' && consacre)) return { champ, message: `${nom} : la sorte « ${service.kind.id} » n’en lit aucune.` };
  }
  if (!service.benediction || !service.dieu) return null;
  if (entreeDe('spells', service.benediction.id, cat)?.famille !== 'beni') return { champ: 'benediction', message: `Bénédiction : « ${service.benediction.id} » n’est pas une Bénédiction.` };
  return entreeDe('gods', service.dieu.id, cat)?.blessings.some((id) => id === service.benediction?.id)
    ? null : { champ: 'benediction', message: `Bénédiction : « ${service.benediction.id} » n’est pas une Bénédiction de « ${service.dieu.id} ».` };
}

const libelleDuPoiSchema = z.string();

/** `PlacePoi` (#345) — marqueur de PLAN, cible EXCLUSIVE `sceneId`, nommée par son `label`, OU `service` (un service
 *  RÉSOLU du lieu : établissement déclaré, ou port/marché automatique du catalogue), nommé par ce service ; un point qui
 *  vise un établissement à `scene` mène à cette scène (`entreesDuLieu`). #4277 ; MyEdO/game#5474 */
export const placePoiSchema = nommerChamps(z
  .strictObject({
    id: z.string(),
    label: libelleDuPoiSchema.optional(),
    /** Coordonnées PLAN-LOCALES, indépendantes de `MapPlace.pos`. */
    pos: pointDuPlanSchema,
    icon: idDIconeSchema.optional(),
    sceneId: ref(SCENES_DU_PROJET).optional(),
    service: ref(idDe('serviceDeLieu', undefined, { portee: SERVICES_DU_LIEU, nue: true })).optional(),
  })
  .superRefine((poi, ctx) => {
    if ((poi.sceneId === undefined) === (poi.service === undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'cible EXCLUSIVE — « sceneId » (transition) OU « service » (service résolu du lieu), jamais les deux ni aucun.',
      });
    }
    if (poi.sceneId !== undefined && !libelleDuPoiSchema.safeParse(poi.label).success) {
      ctx.addIssue({ code: 'custom', path: ['label'], message: 'un point d’intérêt qui mène à une scène porte son « label ».' });
    }
    if (poi.service !== undefined && 'label' in poi) {
      ctx.addIssue({ code: 'custom', path: ['label'], message: 'un point d’intérêt qui vise un service ne porte aucun « label » : il prend le nom du service.' });
    }
  }), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, pos: { label: "position" }, icon: { label: "icône" , texte: { regime: "technique"} }, sceneId: { label: "scène" , texte: { regime: "technique"} }, service: { label: "service" , texte: { regime: "technique"} } });

/** Ce qui clôt un lieu, dit à l'arrivée (`accueilDeLArrivee`, `noyau/lieuEnVue.ts`). #4277 */
const enceinteSchema = enumNomme({ palissade: 'Palissade', rempart: 'Rempart' });
/** MSRC 30 l.5-7 */
const amarrageSchema = enumNomme({ simple: 'Amarrage simple', 'cale-seche': 'Cale sèche' });

/** `MapPlace` — lieu posé sur la carte ; être dans `scene` = être à ce lieu. Sa Taille et sa Richesse ont chacune UN
 *  porteur (`tailleEcrite`, `richesseEcrite`) : son port, sinon `taille` et `richesse` ; un marché exige l'un des deux.
 *  MSRC 40 l.41-57 */
export const mapPlaceSchema = ouvrirPortees(proseNommee(nommerChamps(z.strictObject({
  id: idDeLieuSchema,
  label: z.string(),
  /** Position sur la carte du monde. */
  pos: pointDuPlanSchema,
  scene: ref(SCENES_DU_PROJET),
  entry: z.string().optional(),
  /** L'enceinte du lieu : la scène où qui l'assaille affronte qui le tient (`plateauDeLaRencontre`,
   *  `noyau/tourDeCampagne/rencontre.ts`) ; absent : un lieu ouvert. MyEdO/game#7566 */
  assaut: ref(SCENES_DU_PROJET).optional(),
  /** Les deux scènes d'un lieu qui se peuple (`peuplerLeLieu`) et se rase (`tomberLesRuines`) : `scene` est celle de son état. Lustria 87 l.15 */
  scenesSelonSesHabitants: nommerChamps(z.strictObject({ peuple: ref(SCENES_DU_PROJET), desert: ref(SCENES_DU_PROJET) }), { peuple: { label: "scène du lieu peuplé" , texte: { regime: "technique"} }, desert: { label: "scène du lieu désert" , texte: { regime: "technique"} } }).optional(),
  /** Ce qui clôt le lieu quand les murs de ses scènes ne le montrent pas (`accueilDeLArrivee`, `noyau/lieuEnVue.ts`). #4277 */
  enceinte: enceinteSchema.optional(),
  /** Symbole du lieu (id du registre `src/data/schemas/motifs`), surcharge celui de sa Taille (`motifDuLieu`). */
  motif: idDeMotifPoseSchema.optional(),
  /** Les armoiries du lieu, montrées près de son symbole. MyEdO/game#5638 */
  embleme: emblemeSchema.optional(),
  /** Taille d'un lieu SANS port ; absente : le lieu n'est pas une agglomération. */
  taille: tailleDuLieuSchema.optional(),
  /** Richesse d'un lieu SANS port (`richesseDuLieuSchema`), MSRC 40 l.49-57 et l.144-150. */
  richesse: richesseDuLieuSchema.optional(),
  /** Ceux que l'impôt du lieu frappe, à qui le tient ou à son conseil (`recettes`, `noyau/villes.ts`) ; exigés d'un lieu gouverné. MSRC 40 l.176-261 */
  habitants: z.number().int().min(1).optional(),
  port: portProfileSchema.optional(),
  amarrage: amarrageSchema.optional(),
  constructeurDeBateaux: z.number().int().min(1).max(99).optional(),
  materiauxCaleSeche: z.boolean().optional(),
  market: landMarketProfileSchema.optional(),
  services: listeCle(placeServiceSchema, 'id').optional(),
  poi: listeCle(placePoiSchema, 'id').optional(),
  /** Bande d'ambiance du hub. */
  backdrop: ref('fond').optional(),
  /** EXISTENCE du lieu sur la carte (algèbre `Condition`, cf. `evalCondition`) — axe NŒUD du gating
   *  narratif : la destination n'apparaît qu'une fois révélée. Absente = toujours visible. */
  when: conditionCondCtxSchema.optional(),
  couvre: couvreSchema.optional(),
  tenant: tenantDeFactionSchema.optional(),
  /** Le droit que la ville lève à ses portes, à l'entrée comme à la sortie (`peagesDuTrajet`). EDOC 027 l.7 ; MDG 10 l.21 */
  octroi: ref('reseauRoutier').optional(),
  presences: refs('faction').optional(),
  /** Les factions dont une bande peut faire de ce lieu son camp (`noyau/camps.ts`) ; absent : aucune. MyEdO/game#7875 */
  heberge: refs('faction').optional(),
  compagnies: z.array(compagnieDeDepartSchema).optional(),
  /** Les hommes en armes du lieu, qui le défendent au nom de son tenant (`noyau/garde.ts`) ; absent : ils ne sont pas
   *  comptés. MSRC 40 l.267-272 ; MyEdO/game#7672 */
  effectif: effectifDuLieuSchema.optional(),
  /** Qui commande chaque poste du lieu : son chef, que la partie peut perdre et remplacer (`noyau/chefsDePoste.ts`). MyEdO/game#7672 */
  chefs: chefsDuLieuSchema.optional(),
  /** Qui y siège et comment s'y tranche une affaire (`noyau/affairesDeVille.ts`), au nom de son tenant d'auteur ; absent : le lieu
   *  n'a pas d'affaires. MyEdO/game#7769 */
  gouvernement: gouvernementSchema.optional(),
  /** La région la plus interne où se tient le lieu (`regionDe`). MyEdO/game#5490 */
  region: ref(REGIONS_DE_LA_CARTE).optional(),
  /** La croissance du lieu (`croissanceDuLieu`), dont les paliers atteints relèvent sa Taille et sa Richesse. Lustria 86 l.64 */
  croissance: ref('croissance').optional(),
  site: siteDuLieuSchema.optional(),
  /** Ce que le lieu ajoute à la présence du Guet : sa ville, son quartier, son mauvais renom ; absent : aucun Guet n'y
   *  veille. DSLF 082 l.9 ; DSLF 084 l.13-22 */
  presenceDuGuet: z.number().int().min(-5).max(3).optional(),
  /** Le Guet compté du lieu : de qui sont ses hommes (`effectif.guet`), et combien le mettent au complet ; absent : sa présence
   *  est le seul trait écrit. MyEdO/game#7672 */
  guet: guetDuLieuSchema.optional(),
  /** La table tirée sur le porteur d'une cargaison illicite à l'entrée du lieu (`noyau/controleDeCargaison.ts`). Salzenmund 69 l.31 */
  controle: ref('table', undefined, 'tiree').optional(),
  /** Ce que le lieu rapporte à la bande qui le tient, à chaque clôture du tour de campagne (`rapporterLeLieu`,
   *  `noyau/tourDeCampagne/deroule.ts`). Hors de toute scène, il en ouvre les portées VIDES. MyEdO/game#7431 */
  rapporte: ouvrirPortees(affinerAvecCatalogues(sceneFlowSchema, (lire) => {
    const cat = lire.catalogueLu('trait', 'groupe');
    return (flow, ctx) => refuserLesIndividus(flow, ctx, 'ce que rapporte un lieu', cat());
  }), PORTEES_DE_LA_SCENE, 'vide').optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, pos: { label: "position" }, scene: { label: "scène" , texte: { regime: "technique"} }, entry: { label: "entrée" , texte: { regime: "technique"} }, assaut: { label: "scène de l’assaut" , texte: { regime: "technique"} }, scenesSelonSesHabitants: { label: "scènes selon ses habitants" }, enceinte: { label: "enceinte" }, motif: { label: "symbole" , texte: { regime: "technique"} }, embleme: { label: "emblème" }, taille: { label: "taille" }, richesse: { label: "richesse" }, habitants: { label: "habitants" , hint: "Ceux que l’impôt du lieu frappe" }, port: { label: "port" }, amarrage: { label: "amarrage" }, constructeurDeBateaux: { label: "compétence du constructeur de bateaux" }, materiauxCaleSeche: { label: "matériaux pour le groupe" }, market: { label: "marché" }, services: { label: "services" }, poi: { label: "points d’intérêt" }, backdrop: { label: "fond" }, when: { label: "condition" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} }, tenant: { label: "tenant" }, octroi: { label: "octroi" }, presences: { label: "factions présentes" , texte: { regime: "technique"} }, heberge: { label: "factions qui y campent" , texte: { regime: "technique"} }, compagnies: { label: "compagnies de départ" }, effectif: { label: "hommes en armes" }, region: { label: "région" , texte: { regime: "technique"} }, croissance: { label: "croissance" , texte: { regime: "technique"} }, site: { label: "Site à fouiller" }, presenceDuGuet: { label: "présence du Guet" }, chefs: { label: "chefs de poste" }, gouvernement: { label: "gouvernement" }, guet: { label: "Guet compté" }, controle: { label: "contrôle des cargaisons" , texte: { regime: "technique"} }, rapporte: { label: "ce que le lieu rapporte" } }), 'worldMap.places[].prose').superRefine((lieu, ctx) => {
  if (lieu.gouvernement !== undefined && lieu.tenant === undefined)
    ctx.addIssue({ code: 'custom', path: ['gouvernement'], message: 'un gouvernement administre le lieu au nom de son tenant : posez « tenant ».' });
  if (lieu.gouvernement !== undefined && lieu.habitants === undefined)
    ctx.addIssue({ code: 'custom', path: ['habitants'], message: 'un gouvernement lève l’impôt de ses habitants : posez « habitants ».' });
  if ((lieu.guet === undefined) !== (lieu.effectif?.guet === undefined))
    ctx.addIssue({ code: 'custom', path: ['guet'], message: 'un Guet compté se pose avec ses hommes : « guet » et « effectif.guet » vont ensemble.' });
  for (const poste of posteDuLieuSchema.options) {
    if (lieu.chefs?.[poste] !== undefined && lieu.effectif?.[poste] === undefined)
      ctx.addIssue({ code: 'custom', path: ['chefs', poste], message: 'un chef commande un poste compté : posez ses hommes à « effectif », ou un poste vide.' });
  }
  if (lieu.guet !== undefined && lieu.presenceDuGuet === undefined)
    ctx.addIssue({ code: 'custom', path: ['guet'], message: 'un Guet compté veille au lieu : posez « presenceDuGuet ».' });
  if (lieu.taille !== undefined && lieu.port !== undefined)
    ctx.addIssue({ code: 'custom', path: ['taille'], message: 'un lieu à port tient sa taille de son port : « taille » ne s’y pose pas.' });
  if (lieu.market !== undefined && lieu.taille === undefined && lieu.port === undefined)
    ctx.addIssue({ code: 'custom', path: ['market'], message: 'un marché exige la taille du lieu : posez « taille », ou un port.' });
  if (lieu.richesse !== undefined && lieu.port !== undefined)
    ctx.addIssue({ code: 'custom', path: ['richesse'], message: 'un lieu à port tient sa richesse de son port : « richesse » ne s’y pose pas.' });
  if (lieu.market !== undefined && lieu.richesse === undefined && lieu.port === undefined)
    ctx.addIssue({ code: 'custom', path: ['market'], message: 'un marché exige la richesse du lieu : posez « richesse », ou un port.' });
  if (lieu.amarrage === 'cale-seche') return;
  for (const cle of ['constructeurDeBateaux', 'materiauxCaleSeche'] as const) {
    if (lieu[cle] === undefined) continue;
    ctx.addIssue({ code: 'custom', path: [cle], message: 'choisissez « Cale sèche » dans Amarrage pour conserver ce réglage.' });
  }
}), [SERVICES_DU_LIEU]);

/** `RoutePeril` — péripétie d'AUTEUR tirée chaque jour de voyage à `chance` %. Hors de toute scène, elle en ouvre
 *  les portées VIDES (`ouvrirPortees`, source `'vide'`) : aucune référence locale de la scène n'y résout. */
export const routePerilSchema = nommerChamps(ouvrirPortees(affinerAvecCatalogues(z.strictObject({
  label: z.string(),
  chance: z.number(),
  /** Sous quelle condition le péril se tire ; absente, chaque jour. */
  when: conditionCondCtxSchema.optional(),
  effects: listeSansCle(z.array(effectSchema)),
}), (lire) => {
  const cat = lire.catalogueLu('trait', 'groupe');
  return (peril, ctx) => {
    refuserLesIndividus(peril.effects, ctx, 'une péripétie de route', cat());
    refuserLesParticipantsHorsDuTest(peril.effects, ctx, 'effects');
  };
}), PORTEES_DE_LA_SCENE, 'vide'), { label: { label: "libellé" , texte: { regime: "designation"} }, chance: { label: "probabilité" }, when: { label: "condition" }, effects: { label: "effets" } });

/** Une référence à un lieu de la carte, extrémité de route ou départ de billet. */
type RefDuLieu = NonNullable<z.output<typeof routeBilletSchema>['depuis']>;

/** Fautes d'un billet contre SA route : véhicule de `cat` à classes de passage offert sur la route, classes connues,
 *  `depuis` exigé sur une route à double sens et désignant une de ses extrémités. */
function fautesDuBillet(route: { a: RefDuLieu; b: RefDuLieu; from?: RefDuLieu; modes: string[] }, mode: string, billet: z.infer<typeof routeBilletSchema>, cat: Catalogue): string[] {
  const travel = entreeDe('vehicles', mode, cat)?.travel;
  if (!travel) return [`« ${mode} » n'est pas un véhicule à passage payant (\`vehicles.json\` sans \`travel\`).`];
  const fautes: string[] = [];
  if (!route.modes.includes(mode)) fautes.push(`le billet « ${mode} » est posé sur une route qui n'offre pas ce mode.`);
  const classes = new Set(travel.classes.map((c) => c.id));
  const posees = [billet.price, ...(billet.marchandage?.paliers ?? []).map((p) => p.price)].flatMap((p) => Object.keys(p));
  for (const c of new Set(posees)) if (!classes.has(c)) fautes.push(`classe « ${c} » inconnue du véhicule « ${mode} » (classes : ${[...classes].join(', ')}).`);
  if (route.from == null && billet.depuis == null) fautes.push('route à double sens : « depuis » doit dire de quel lieu part le billet.');
  const depuis = billet.depuis?.id;
  if (depuis != null && depuis !== route.a.id && depuis !== route.b.id) fautes.push(`« depuis » (« ${depuis} ») n'est pas une extrémité de la route.`);
  if (depuis != null && route.from != null && depuis !== route.from.id) fautes.push(`« depuis » (« ${depuis} ») contredit le sens unique de la route (« ${route.from.id} »).`);
  return fautes;
}

/** Valeurs de route dont la provenance se dit : posés, `perilDie`, `speed`, `etapes` et le courant (`aval`, `sansCourant`) l'exigent. */
const PROVENANCE_EXIGEE = { perilDie: 'du dé de péril', speed: 'de la vitesse', etapes: 'du nombre d’Étapes', courant: 'du sens de l’eau' } as const;

/** `MapRoute` — route entre deux lieux, bidirectionnelle sauf `from` (sens unique d'initiation). */
export const mapRouteSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({
  id: z.string(),
  a: ref(LIEUX_DE_LA_CARTE),
  b: ref(LIEUX_DE_LA_CARTE),
  from: ref(LIEUX_DE_LA_CARTE).optional(),
  /** Distance en kilomètres (`LDB 51 l.178`) — en MILLES sur une voie de procédure `mer` ; absente, celle du tracé à
   *  l'`echelle` de la carte (`kmDeLaRoute`). MyEdO/game#5629 */
  km: z.number().optional(),
  /** Les points par où passe son tracé, de `a` à `b`, ses bouts exclus, au cadre où ses deux lieux se séparent (`cadreDe`). MyEdO/game#5629 */
  points: z.array(pointDuPlanSchema).min(1).optional(),
  /** Nombre d'Étapes de base du trajet (`EDOC 050 l.5`, `l.22`), valeur de scénario, 0 pour une route qui se
   *  marche sans Étape ; absent, la règle `voyage-etapes-km-par-etape`. */
  etapes: z.number().int().min(0).optional(),
  modes: z.array(travelModeSchema),
  /** Billet d'auteur par véhicule (`EDO 09 l.65`), posé sur la première route du trajet couvert. */
  billets: marquerCollection(recordDIds('vehicle', routeBilletSchema), marqueDeRecord()).optional(),
  /** Déplacement d'auteur par mode (`LDB 51 l.178`). À pied : force la vitesse. */
  speed: z.partialRecord(travelModeSchema, z.number(), { error: (iss) => (iss as { issues?: readonly { message: string }[] }).issues?.[0]?.message }).optional(),
  /** Seuil du d10 quotidien de péripétie (`LDB 51 l.208`) ; 0 = désactivé. */
  perilDie: z.number().optional(),
  /** La table de rencontre que tire son dé du jour, à la place de toute autre. MSRC 37 l.5 */
  rencontres: ref('table', undefined, 'tiree').optional(),
  perils: z.array(routePerilSchema).optional(),
  /** Cible du « Attaqués ! » ; `at` = ancrage DÉTERMINISTE en mer (fraction 0-1, défaut 0.5, #212). */
  ambush: nommerChamps(z
    .strictObject({ scene: ref(SCENES_DU_PROJET), entry: z.string().optional(), encounter: z.string(), at: z.number().optional() }), { scene: { label: "scène" , texte: { regime: "technique"} }, entry: { label: "entrée" , texte: { regime: "technique"} }, encounter: { label: "rencontre" , texte: { regime: "technique"} }, at: { label: "position" } })
    .optional(),
  /** Relais d'auberges en bord de route : la halte de NUIT propose l'auberge. */
  inns: z.boolean().optional(),
  /** La région la plus interne que traverse la route : celle de ses haltes et de sa météo (`regionDe`). MyEdO/game#5490 */
  region: ref(REGIONS_DE_LA_CARTE).optional(),
  /** La voie de la route ; sans elle, la route se voyage à la procédure `route`. MSRC 27 l.5-11 ; MDG 59 l.9 */
  voie: ref('voieDeDeplacement').optional(),
  /** Le malus des Tests de Navigation sur ses eaux fluviales. MSR 40 l.9 */
  navPenalty: z.number().int().max(-1).optional(),
  seaHeading: windDirectionSchema.optional(),
  /** Le Détroit que traverse la route de mer, et où va son courant. MDG 67 l.37-47 */
  detroit: ref('detroit').optional(),
  courantDuDetroit: windDirectionSchema.optional(),
  /** La sorte de ses postes de péage (`reseau-routier.json`), que lit `peagesDuTrajet` ; absente : elle est libre. EDOC 059 l.7 ; MSRC 23 l.13 */
  peage: ref('reseauRoutier').optional(),
  /** Le nombre d'écluses de la route fluviale, chacune un poste de péage. MSRC 23 l.7-9 */
  ecluses: z.number().int().min(1).optional(),
  /** La table de rencontre tirée à l'approche de chacune. MSRC 25 l.3-5 */
  rencontresALEcluse: ref('table', undefined, 'tiree').optional(),
  /** L'extrémité où descend le cours d'une route de procédure `fleuve`, ou son eau sans courant (canal, lac) : l'un des deux y est exigé, et aucun ailleurs. LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
  aval: ref(LIEUX_DE_LA_CARTE).optional(),
  /** Le courant ne change la vitesse dans aucun sens. LDB 52 l.106 ; CRB 078 l.137 */
  courantNegligeable: z.literal(true).optional(),
  sansCourant: z.literal(true).optional(),
  /** Route HORS-PISTE : à travers champs, plus lente (`WorldMapParams.offRoadSpeedFactor`), jamais tracée sur la carte mais
   *  offerte parmi les trajets. Décision de l'utilisateur, 2026-12-03, MyEdO/game#5702 (commentaire 7374605946) : « Chaque lieu
   *  est relié au plus proche à travers champs, plus lentement ; la carte ne dessine rien, le trajet apparaît quand on choisit
   *  le lieu. » */
  horsPiste: z.boolean().optional(),
  /** Périls de rivière tirés chaque jour (`MSRC 31 l.3-33, MSRC 32 l.3-17`, `river-perils.json`). */
  riverPerils: z.array(nommerChamps(z.strictObject({ perilId: z.string(), chance: z.number() }), { perilId: { label: "péril" , texte: { regime: "technique"} }, chance: { label: "probabilité" } })).optional(),
  /** PRATICABILITÉ du trajet (`champsDAcces`) — axe ARÊTE du gating narratif, indépendant de `mapPlaceSchema.when`. */
  ...champsDAcces,
  /** Exposition HYDRIQUE de la descente (`MSRC 53 l.5-9, MSRC 54 l.3-5`) — déclenche l'Effet `waterExposure`. */
  riverExposure: nommerChamps(z
    .strictObject({
      source: z.string().optional(),
      mode: waterExposureModeSchema,
      chance: z.number(),
    }), { source: { label: "source" , texte: { regime: "technique"} }, mode: { label: "mode"  }, chance: { label: "probabilité" } })
    .optional(),
  couvre: couvreSchema.optional(),
  provenances: provenancesDeRouteSchema.optional(),
}), (lire) => {
  const cat = lire.catalogueLu('vehicle', 'voieDeDeplacement');
  return (route, ctx) => {
    if (route.km === undefined && entreeDe('voiesDeDeplacement', route.voie?.id, cat())?.procedure === 'mer') ctx.addIssue({ code: 'custom', path: ['km'], message: 'une route de mer dit sa distance, en milles : aucun tracé ne la mesure.' });
    const posees = { courant: !!route.aval || !!route.sansCourant, perilDie: route.perilDie !== undefined, speed: Object.keys(route.speed ?? {}).length > 0, etapes: route.etapes !== undefined };
    for (const cle of Object.keys(PROVENANCE_EXIGEE) as (keyof typeof PROVENANCE_EXIGEE)[]) {
      if (posees[cle] && !route.provenances?.[cle]) {
        ctx.addIssue({ code: 'custom', path: ['provenances', cle], message: `provenance manquante : cite le livre et la page, ou dis la raison maison ${PROVENANCE_EXIGEE[cle]}.` });
      }
    }
    refuserLAccesMuet(route, ctx, 'un trajet');
    if (!route.detroit !== !route.courantDuDetroit) ctx.addIssue({ code: 'custom', path: ['courantDuDetroit'], message: 'Un Détroit et le sens de son courant se disent ensemble.' });
    const surFleuve = entreeDe('voiesDeDeplacement', route.voie?.id, cat())?.procedure === 'fleuve';
    if (surFleuve ? !route.aval === !route.sansCourant : posees.courant)
      ctx.addIssue({ code: 'custom', path: ['aval'], message: surFleuve ? 'Une route fluviale dit le bout où son eau descend, ou qu’elle est sans courant : l’un des deux.' : 'Seule une route fluviale a un aval ou une eau sans courant.' });
    if (route.courantNegligeable && !route.aval) ctx.addIssue({ code: 'custom', path: ['courantNegligeable'], message: 'Un courant négligeable se dit d’une route qui a un aval.' });
    if (route.aval && route.aval.id !== route.a.id && route.aval.id !== route.b.id)
      ctx.addIssue({ code: 'custom', path: ['aval'], message: `« ${route.aval.id} » n’est pas une extrémité de la route.` });
    for (const [mode, billet] of Object.entries(route.billets ?? {}))
      for (const message of fautesDuBillet(route, mode, billet, cat())) ctx.addIssue({ code: 'custom', path: ['billets', mode], message });
  };
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, a: { label: "extrémité de départ" , texte: { regime: "technique"} }, b: { label: "extrémité d’arrivée" , texte: { regime: "technique"} }, from: { label: "provenance" , texte: { regime: "technique"} }, km: { label: "kilomètres", hint: "Vide, la longueur du tracé à l’échelle de la carte" }, points: { label: "points du tracé", hint: "Vide, la route n’a pas de trait à la carte ; en mer et dans les airs, il se trace seul" }, etapes: { label: "étapes" }, modes: { label: "modes" , texte: { regime: "technique"} }, billets: { label: "billets" , texte: { regime: "technique"} }, speed: { label: "vitesse" , texte: { regime: "technique"} }, perilDie: { label: "dé de péril" }, rencontres: { label: "table des rencontres du jour", hint: "Vide : celles du profil de voyage ou du Cœur" }, perils: { label: "périls" }, ambush: { label: "embuscade" }, inns: { label: "auberges" }, region: { label: "région", texte: { regime: "technique" } }, voie: { label: "voie" }, navPenalty: { label: "malus de Navigation", hint: "Aux Tests de Navigation du bateau sur ce fleuve" }, seaHeading: { label: "cap en mer"  }, detroit: { label: "Détroit" }, courantDuDetroit: { label: "courant du Détroit", hint: "Où il va" }, peage: { label: "péage", texte: { regime: "technique" } }, ecluses: { label: "écluses" }, rencontresALEcluse: { label: "table des rencontres à l’écluse" }, aval: { label: "aval", hint: "L’extrémité où l’eau descend", texte: { regime: "technique" } }, courantNegligeable: { label: "courant négligeable", hint: "L’eau descend vers l’aval sans changer la vitesse d’un bateau" }, sansCourant: { label: "sans courant", hint: "Un canal, un lac" }, horsPiste: { label: "hors-piste" }, riverPerils: { label: "périls fluviaux" }, ...META_DE_L_ACCES, riverExposure: { label: "exposition fluviale" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} }, provenances: { label: "provenances" } });

/** `WorldMapParams` — réglages RAW de voyage au niveau CARTE, tous paramétrables. */
export const worldMapParamsSchema = nommerChamps(z.strictObject({
  /** Heures de voyage par jour sans Test (`LDB 51 l.195`, défaut 6). */
  hoursPerDay: z.number().optional(),
  /** Plafond de marche forcée en heures/jour (défaut 10). */
  forcedMaxHours: z.number().optional(),
  /** Seuil d10 de péripétie par défaut des routes (défaut 8, `LDB 51 l.208`). */
  perilDie: z.number().optional(),
  /** Facteur de la vitesse d'un trajet hors-piste (`MapRoute.horsPiste`), défaut 0,5 (`TRAVEL_DEFAULTS.offRoadSpeedFactor`). */
  offRoadSpeedFactor: z.number().positive().optional(),
  /** La valeur, en PX, de ce qu'on rencontre au hasard sur une carte dont la région n'en dit aucune (`dangersDeLaRoute`) :
   *  valeur d'adaptation, comme celle d'une région. MyEdO/game#7502 ; MyEdO/game#7134 */
  valeurDesRencontres: z.int().min(1).optional(),
  provenanceDeLaValeurDesRencontres: provenanceDeValeurSchema.optional(),
}), { hoursPerDay: { label: "heures par jour" }, forcedMaxHours: { label: "durée forcée maximale" }, perilDie: { label: "dé de péril" }, offRoadSpeedFactor: { label: "facteur de vitesse hors-piste" }, valeurDesRencontres: { label: 'valeur des rencontres' }, provenanceDeLaValeurDesRencontres: { label: 'provenance de la valeur des rencontres' } }).superRefine(exigerLesProvenances([['valeurDesRencontres', 'provenanceDeLaValeurDesRencontres', 'de la valeur des rencontres de la carte']]));

/** Parcours d'un billet : ses TRONÇONS couverts (`routeId>départ`, première route comprise) et les fautes
 *  de sa `suite` — chaque route porte le mode, part du lieu où arrive la précédente (dans son sens unique
 *  s'il y en a un), et n'est couverte qu'une fois. */
function parcoursDuBillet(
  routes: readonly { id: string; a: RefDuLieu; b: RefDuLieu; from?: RefDuLieu; modes: string[] }[],
  premiere: { id: string; a: RefDuLieu; b: RefDuLieu; from?: RefDuLieu },
  mode: string,
  billet: { suite?: string[]; depuis?: RefDuLieu },
): { fautes: string[]; troncons: string[] } {
  const depart = (premiere.from ?? billet.depuis)?.id;
  const fautes: string[] = [];
  if (depart == null) return { fautes, troncons: [] };
  const troncons = [`${premiere.id}>${depart}`];
  const vues = new Set([premiere.id]);
  let ici = depart === premiere.a.id ? premiere.b.id : premiere.a.id;
  for (const id of billet.suite ?? []) {
    const r = routes.find((x) => x.id === id);
    if (!r) break;
    if (vues.has(id)) fautes.push(`route « ${id} » couverte deux fois par le même billet.`);
    vues.add(id);
    if (!r.modes.includes(mode)) fautes.push(`route « ${id} » n'offre pas le mode « ${mode} ».`);
    if ((r.a.id !== ici && r.b.id !== ici) || (r.from != null && r.from.id !== ici)) {
      fautes.push(`route « ${id} » ne part pas de « ${ici} », où arrive la route précédente : la suite n'est pas contiguë.`);
      break;
    }
    troncons.push(`${id}>${ici}`);
    ici = r.a.id === ici ? r.b.id : r.a.id;
  }
  return { fautes, troncons };
}

/** Les fautes d'imbrication des régions `regions` : une région qui se contient elle-même par ses parents. */
export function fautesDImbrication(regions: readonly { id: string; parent?: { id: string } }[]): { index: number; message: string }[] {
  return regions.flatMap((region, index) => {
    const lignee = ligneeDeRegion(regions, region);
    const boucle = lignee[lignee.length - 1]?.parent?.id;
    return boucle !== undefined && lignee.some((r) => r.id === boucle) ? [{ index, message: `la région « ${region.id} » se contient elle-même par ses régions parentes.` }] : [];
  });
}

/** `WorldMap` — graphe de LIEUX et de ROUTES au niveau PROJET, qui ouvre leurs portées. Un POI est unique
 *  dans son lieu (`listeCle`) ET sur la carte : le `superRefine` en pied refuse l'id qu'un AUTRE lieu porte déjà. */
export const worldMapSchema = nommerChamps(ouvrirPortees(z
  .strictObject({
    id: z.string(),
    label: z.string(),
    params: worldMapParamsSchema.optional(),
    places: listeCle(mapPlaceSchema, 'id'),
    routes: listeCle(mapRouteSchema, 'id'),
    regions: listeCle(regionSchema, 'id').optional(),
    /** Le lieu où se tient le groupe au lancement quand la scène d'entrée n'est la scène d'aucun lieu. MyEdO/game#5490 */
    depart: ref(LIEUX_DE_LA_CARTE).optional(),
    decor: decorSchema.optional(),
    /** Les kilomètres que vaut un centième de la largeur de la carte. MyEdO/game#5629 */
    echelle: z.number().positive().optional(),
    /** L'enceinte d'un lieu ouvert où l'on en a bâti une (`enceinteDuLieu`, `noyau/constructionsDuLieu.ts`) ; absente : la carte n'en laisse pas bâtir. MyEdO/game#6075 */
    enceinteBatie: ref(SCENES_DU_PROJET).optional(),
  })
  .superRefine((carte, ctx) => {
    // Un tronçon (route, sens) n'est vendu que par UN billet d'un même véhicule.
    const billetDuTroncon = new Map<string, string>();
    carte.routes.forEach((route, i) => {
      for (const [mode, billet] of Object.entries(route.billets ?? {})) {
        const { fautes, troncons } = parcoursDuBillet(carte.routes, route, mode, billet);
        for (const message of fautes) ctx.addIssue({ code: 'custom', path: ['routes', i, 'billets', mode, 'suite'], message });
        for (const troncon of troncons) {
          const cle = `${mode}|${troncon}`;
          const deja = billetDuTroncon.get(cle);
          if (deja == null) billetDuTroncon.set(cle, route.id);
          else if (deja !== route.id) {
            const [id, depuis] = troncon.split('>');
            ctx.addIssue({ code: 'custom', path: ['routes', i, 'billets', mode], message: `route « ${id} » depuis « ${depuis} » couverte en « ${mode} » par deux billets (celui de « ${deja} » et celui de « ${route.id} ») : les billets se chevauchent.` });
          }
        }
      }
    });
    const lieuDuPoi = new Map<string, string>();
    carte.places.forEach((lieu, i) => {
      (lieu.poi ?? []).forEach((poi, j) => {
        const autre = lieuDuPoi.get(poi.id);
        if (autre !== undefined && autre !== lieu.id)
          ctx.addIssue({ code: 'custom', path: ['places', i, 'poi', j], message: `POI « ${poi.id} » déjà posé au lieu « ${autre} » : un id de POI est unique sur la carte.` });
        else lieuDuPoi.set(poi.id, lieu.id);
      });
    });
    const regions = carte.regions ?? [];
    for (const { index, message } of fautesDImbrication(regions)) ctx.addIssue({ code: 'custom', path: ['regions', index, 'parent'], message });
    const regionParId = (ref: { id: string } | undefined) => regions.find((r) => r.id === ref?.id);
    /** Borne au cadre du plan de la ville `ville` (0 à 100 sur chaque axe) les points `points` de `quoi`, au chemin
     *  `path` ; rien hors de toute ville. MyEdO/game#4277 */
    const auCadreDe = (ville: (typeof regions)[number] | undefined, quoi: string, path: PropertyKey[], points: readonly { x: number; y: number }[]) => {
      if (ville && points.some((p) => p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100))
        ctx.addIssue({ code: 'custom', path, message: `${quoi} sort du cadre du plan de la ville « ${ville.id} » (0 à 100 sur chaque axe).` });
    };
    carte.routes.forEach((route, i) => {
      const [deA, deB] = [route.a, route.b].map(({ id }) => villesDe(regions, regionParId(carte.places.find((p) => p.id === id)?.region)));
      const ville = deA.find((v) => deB.includes(v));
      if (route.points) auCadreDe(ville, `le tracé de la route « ${route.id} »`, ['routes', i, 'points'], route.points);
      if (route.km === undefined && (ville || carte.echelle === undefined))
        ctx.addIssue({ code: 'custom', path: ['routes', i, 'km'], message: `la route « ${route.id} » ne dit pas sa distance, et ${ville ? `le plan de la ville « ${ville.id} »` : 'la carte'} n'a pas d'échelle où la mesurer.` });
    });
    const idsDeLieux = new Set<string>(carte.places.map((lieu) => lieu.id));
    /** Chaque nœud d'un cadre (`null` : le monde) à sa position : le symbole d'une ville (`ville`), ou un lieu. */
    const noeuds: { cadre: string | null; pos: { x: number; y: number }; id: string; ville: boolean; path: PropertyKey[] }[] = [];
    regions.forEach((region, i) => {
      // Sur le cadre parent, le symbole de la ville porte l'id de sa région : il ne peut être celui d'un lieu. MyEdO/game#4277
      if (region.plan && idsDeLieux.has(region.id))
        ctx.addIssue({ code: 'custom', path: ['regions', i, 'id'], message: `la ville « ${region.id} » porte l'id d'un lieu de la carte : son symbole et ce lieu se confondraient.` });
      if (region.contour) auCadreDe(villeDe(regions, region), `le contour de la région « ${region.id} »`, ['regions', i, 'contour'], region.contour);
      if (!region.plan) return;
      const [cadre] = villesParentesDe(regions, region);
      auCadreDe(cadre, `le symbole de la ville « ${region.id} »`, ['regions', i, 'plan', 'pos'], [region.plan.pos]);
      noeuds.push({ cadre: cadre?.id ?? null, pos: region.plan.pos, id: region.id, ville: true, path: ['regions', i, 'plan', 'pos'] });
      const decor = region.plan.decor;
      decor?.poses.forEach((d, j) => auCadreDe(region, `la pose « ${d.id} » du décor`, ['regions', i, 'plan', 'decor', 'poses', j, 'pos'], [d.pos]));
      decor?.zones.forEach((d, j) => auCadreDe(region, `la zone « ${d.id} » du décor`, ['regions', i, 'plan', 'decor', 'zones', j, 'contour'], d.contour));
      decor?.traces.forEach((d, j) => auCadreDe(region, `le tracé « ${d.id} » du décor`, ['regions', i, 'plan', 'decor', 'traces', j, 'points'], d.points));
    });
    // L'éditeur désigne un élément de décor par son id sur toute la carte, tous décors confondus. MyEdO/game#4277
    const decors = [{ decor: carte.decor, path: ['decor'] as PropertyKey[] }, ...regions.map((r, i) => ({ decor: r.plan?.decor, path: ['regions', i, 'plan', 'decor'] }))];
    for (const collection of ['poses', 'zones', 'traces'] as const) {
      const autres = new Set<string>();
      for (const { decor, path } of decors) {
        const siens = decor?.[collection] ?? [];
        siens.forEach((d, j) => {
          if (autres.has(d.id)) ctx.addIssue({ code: 'custom', path: [...path, collection, j], message: `l'élément « ${d.id} » du décor porte l'id d'un élément d'un autre décor de la carte : un id de décor est unique sur la carte.` });
        });
        for (const d of siens) autres.add(d.id);
      }
    }
    carte.places.forEach((lieu, i) => {
      const cadre = villeDe(regions, regionParId(lieu.region));
      auCadreDe(cadre, `le lieu « ${lieu.id} »`, ['places', i, 'pos'], [lieu.pos]);
      noeuds.push({ cadre: cadre?.id ?? null, pos: lieu.pos, id: lieu.id, ville: false, path: ['places', i, 'pos'] });
    });
    // Un nœud au point même du symbole d'une ville de son cadre : aucune direction ne les sépare. Les symboles précèdent
    // les lieux dans `noeuds`. MyEdO/game#4277
    noeuds.forEach((n, k) => {
      const ville = noeuds.slice(0, k).find((m) => m.ville && m.cadre === n.cadre && m.pos.x === n.pos.x && m.pos.y === n.pos.y);
      if (ville)
        ctx.addIssue({ code: 'custom', path: n.path, message: `${n.ville ? 'la ville' : 'le lieu'} « ${n.id} » se pose au point même du symbole de la ville « ${ville.id} », sur le même cadre : aucune direction ne les sépare.` });
    });
  }),[LIEUX_DE_LA_CARTE, ROUTES_DE_LA_CARTE, REGIONS_DE_LA_CARTE]), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, params: { label: "paramètres" }, places: { label: "lieux" }, routes: { label: "routes" }, regions: { label: "régions" }, depart: { label: "lieu de départ", texte: { regime: "technique" } }, decor: { label: "décor" }, echelle: { label: "échelle", hint: "Les kilomètres que vaut un centième de la largeur de la carte ; elle donne leur distance aux routes qui n’en disent pas" }, enceinteBatie: { label: "enceinte bâtie", texte: { regime: "technique" }, hint: "La scène où se défend un lieu ouvert où l’on a bâti une enceinte ; vide, on n’en bâtit pas" } });
