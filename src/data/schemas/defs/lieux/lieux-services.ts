/**
 * Schéma de `lieux-services.json` — vocabulaire des SERVICES de lieu (#343) EXTENSIBLES par catalogue
 * (patron `naval-ports.json`). Le port et le marché d'un lieu portent leur propre schéma riche
 * (`MapPlace.port`/`MapPlace.market`) et lisent ici leur libellé, icône et fond par défaut. Désigné par
 * `ref('serviceDeLieu')` (`MapPlace.services[].kind`, et `PlacePoi.service` hors des établissements du lieu) et résolu par
 * `placeServices` (`src/noyau/worldMap.ts`) : id STABLE → libellé/icône d'affichage, offres, et niveaux d'une sorte qui se
 * développe (`docs/plans/2026-12-01-lieu-unique.md` § 3.3), chacun à sa provenance. Un livre de projet y ajoute ses sortes.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ref, refs } from '../../grammaire/ref';
import { couchagesDAubergeSchema } from '../../grammaire/hebergement';
import { offresDEtablissementSchema } from '../../grammaire/offre';
import { presentationDuChoixSchema } from '../../grammaire/presentation';
import {
  creancierSchema,
  evenementDInterludeSchema,
  marquesSchema,
  niveauxDEtablissementSchema,
  refuserLesMarquesEtrangeres,
  siegeSchema,
} from '../../grammaire/etablissement';
import { geoleSchema } from '../../grammaire/justice';
import { constructionSchema } from '../../grammaire/construction';
import { conditionCondCtxSchema } from '../../grammaire/campagne';
import { refusDAccesSchema, refuserLAccesMuet } from '../../grammaire/acces';
import { rafistoleurSchema } from '../../grammaire/reparation';
import { rangeeDuMonde } from '../regles/tables';

export const file = 'lieux-services.json';

export const famille = 'entite';

const doc = document(
  'lieux-services',
  famille,
  {
    /** Réplique de boniment (donnée d'auteur, saveur maison — pas de RAW à sourcer) affichée par le
     *  bandeau d'interlocuteur statique (`SpeakerBanner` variant `boniment`) du service. */
    hostLine: z.string().optional(),
    /** Le métier de qui tient un établissement de cette sorte, et sa forme féminine, absente quand elle est la même. MyEdO/game#7875 */
    metier: z.string().min(1).optional(),
    metierF: z.string().min(1).optional(),
    /** Bande d'ambiance par défaut du service. */
    backdrop: ref('fond').optional(),
    /** Archétype marchand ouvert par ce service (`src/data/merchants.json`, ex. `armurier` pour
     *  le forgeron) — routage vers le système marchand EXISTANT via `ouvrirLaBoutique`, aucune donnée
     *  de commerce dupliquée ici (#369). */
    merchantArchetype: ref('merchant').optional(),
    /** Le profil du lieu que cette sorte montre sans qu'il la déclare : son port (`MapPlace.port`), son marché
     *  (`MapPlace.market`), ou l'auberge de sa scène (`placeServices`). MyEdO/game#6057 */
    profil: z.enum(['port', 'marche', 'auberge']).optional(),
    /** Service d'HÉBERGEMENT : son offre de couchage est celle du lieu, sinon celle de la scène liée (`placeServices`). */
    hebergement: z.literal(true).optional(),
    /** Un établissement de cette sorte loge et nourrit sans note les compagnies de qui le tient (`logementDuLieu`). MyEdO/game#7616 */
    nourritLesSiens: z.literal(true).optional(),
    /** Les couchages d'auberge par défaut d'un établissement de ce type d'hébergement, qui ne déclare pas les siens
     *  (`placeServices`). LDB 66 l.12-16, l.28 */
    couchages: couchagesDAubergeSchema.optional(),
    /** Ce que tout établissement de ce type offre au groupe (`placeServices`). */
    offres: offresDEtablissementSchema.optional(),
    /** Ce que montre l'écran où un joueur le choisit (`presentationDuChoix`, `src/hote/presentation.ts`). MyEdO/game#6587 */
    presentation: presentationDuChoixSchema.optional(),
    /** Les ateliers (`trappings.json`, `outillage`) où travaille un artisan dans la ville d'un établissement de cette sorte
     *  en fonction (`metierDeLOuvrage`). LDB 23 l.74 */
    ateliers: refs('trapping', { min: 1 }).optional(),
    /** Qui rafistole là un véhicule. EDOC 047 l.46 */
    rafistoleur: rafistoleurSchema.optional(),
    /** Les niveaux où se développe un établissement de cette sorte, le niveau k au rang k − 1 ; l'établissement part du
     *  niveau 0, sa sorte et ce qu'il écrit. */
    niveaux: niveauxDEtablissementSchema.optional(),
    /** Un établissement de cette sorte bâti en partie est le bien du héros qui le bâtit (`batir`) : il le tient, seule son
     *  Activité le développe, et il disparaît en perdant son niveau 1. DSLF 058 l.5 ; DSLF 059 l.5, l.15-21 */
    bienDeHeros: z.literal(true).optional(),
    /** Les Activités dont le héros qui tient un établissement de cette sorte doit prendre l'une à chaque interlude, dans sa
     *  ville ; sans elle, l'établissement perd un niveau à la clôture (`entretiensManques`). DSLF 058 l.7 ; DSLF 099 l.45-51 */
    entretien: refs('activity', { min: 1 }).optional(),
    /** Les états durables et les gens (`MarqueDeSorte.poste`) qu'un établissement de cette sorte porte (op `marquer`,
     *  `EtatDeLEtablissement.marques`). DSLF 060 ; ADE3 06 l.42 */
    marques: marquesSchema.optional(),
    /** La table que son héros tire à chaque interlude pour un établissement de cette sorte, après son propre Événement
     *  (`noyau/interlude/`). DSLF 060 l.5 */
    evenementDInterlude: evenementDInterludeSchema.optional(),
    /** Un héros peut être membre d'un établissement de cette sorte qu'un autre tient (op `adherer`) : son quota, en pièces
     *  de son Échelon, par niveau de l'établissement et par mois. DSLF 061 l.11 */
    quotaParNiveau: z.number().int().min(1).optional(),
    /** Une structure de cette sorte peut être détruite à la place d'une autre qu'une op `detruireDesStructures` détruit, au
     *  choix du joueur (`noyau/developpement.ts`). Lustria 86 l.48 */
    detruiteALaPlace: z.literal(true).optional(),
    /** Le siège du lieu : qui tient un établissement de cette sorte en fonction le dirige, sous `tenueSi` (Condition
     *  `dirigeant`). Lustria 86 l.98, l.100 ; Lustria 87 l.139 */
    siege: siegeSchema.optional(),
    /** Les créanciers que suggère la sorte, au choix des héros qui empruntent sur le crédit d'un de ses niveaux : le nom sous lequel
     *  la dette le retient, ce qu'il est, et la créature dont il a la figure. ADE3 07 l.7 */
    creanciers: z.array(creancierSchema).min(1).optional(),
    /** Les Événements de la sorte qui se substituent aux rangées 55-57 et 58-60 des Événements d'Entreprise, au rang de
     *  l'op `evenementDeLaSorte`. ADE3 06 l.48 ; ADE3 09 l.83, l.87 */
    evenements: z.array(rangeeDuMonde).min(1).max(2).optional(),
    /** Ce qu'un établissement de cette sorte garde de prisonniers (op `emprisonner`). DSLF 085 l.11, l.15 */
    geole: geoleSchema.optional(),
    /** Un établissement de cette sorte affiche les primes des mandats de son lieu (`offresDesMandats`, `noyau/mandats.ts`).
     *  DSLF 102 l.9 */
    affiche: z.literal(true).optional(),
    /** Un établissement de cette sorte peut dire le dieu auquel il est consacré (`PlaceService.dieu`), que lit la Condition
     *  `etablissements` (`deSonDieu`). LDB 40 l.50 */
    consacre: z.literal(true).optional(),
    /** L'accès réservé des avis placardés (`Mandat.placarde`) de la ville où un établissement de cette sorte est bâti
     *  (`offresDesMandats`). DSLF 104 l.39 */
    avisSous: conditionCondCtxSchema.optional(),
    refusDesAvis: refusDAccesSchema.optional(),
    /** Ce que coûte un établissement de cette sorte à qui tient le lieu, et ce qu'il y fait une fois debout, bâti ou d'auteur
     *  (`engine/constructions.ts`), sous la règle `regie-des-lieux`. MyEdO/game#6075 */
    construction: constructionSchema.optional(),
  },
  {
    hostLine: { label: 'Réplique d’accueil', hint: 'Phrase dite par l’interlocuteur statique du service' },
    metier: { label: 'Métier', hint: 'Ce que l’on lit sous le nom de qui tient un établissement de cette sorte', texte: { regime: 'designation' } },
    metierF: { label: 'Métier au féminin', texte: { regime: 'designation' } },
    backdrop: { label: 'Bande d’ambiance', hint: 'Illustration d’arrière-plan par défaut du service' },
    merchantArchetype: { label: 'Archétype marchand ouvert', inverseCodex: true, hint: 'Marchand ouvert par ce service (catalogue des marchands)' },
    profil: { label: 'Profil du lieu', hint: 'Ce que le lieu montre sans déclarer d’établissement : son port, son marché ou l’auberge de sa scène' },
    hebergement: { label: 'Hébergement', hint: 'Le service offre le couchage du lieu, à défaut celui de la scène liée' },
    couchages: { label: 'Couchages d’auberge', hint: 'Couchages et repas vendus par défaut par un établissement de ce type' },
    presentation: { label: 'Présentation au choix', hint: 'Ce que montre l’écran où le joueur le choisit : sa gravure, son propos, ses figures' },
    offres: { label: 'Offres', hint: 'Ce que tout établissement de ce type offre au groupe' },
    ateliers: { label: 'Ateliers', hint: 'Les ateliers qu’un artisan trouve dans la ville d’un établissement de ce type' },
    rafistoleur: { label: 'Rafistoleur', hint: 'L’artisan qui y rafistole un véhicule, jusqu’à la fin de l’aventure' },
    niveaux: { label: 'Niveaux', hint: 'Les niveaux où se développe un établissement de ce type, du premier au dernier' },
    bienDeHeros: { label: 'Bien d’un héros', hint: 'Le héros qui bâtit un établissement de cette sorte le tient et le développe par son Activité' },
    entretien: { label: 'Entretien', hint: 'Les Activités dont son héros prend l’une à chaque interlude, sans quoi l’établissement perd un niveau' },
    marques: { label: 'Marques', hint: 'Les états durables et les gens que porte un établissement de cette sorte, le premier poste celui d’une recrue sans poste nommé' },
    evenementDInterlude: { label: 'Événement d’interlude', hint: 'La table que son héros tire pour lui à chaque interlude' },
    quotaParNiveau: { label: 'Quota par niveau', hint: 'Ce que son membre lui doit chaque mois, en pièces de son Échelon, par niveau de l’établissement' },
    detruiteALaPlace: { label: 'Détruite à la place', hint: 'Le joueur peut la détruire à la place d’une structure qu’un événement détruit' },
    siege: { label: 'Siège', hint: 'Qui tient un établissement de cette sorte en fonction dirige le lieu, tant que la condition y est vraie' },
    creanciers: { label: 'Créanciers', hint: 'Les créanciers au choix des héros qui empruntent sur le crédit d’un niveau' },
    nourritLesSiens: { label: 'Nourrit les siens', hint: 'Les compagnies de qui le tient y ont le gîte et le couvert sans payer' },
    geole: { label: 'Geôle', hint: 'Les prisonniers que garde un établissement de cette sorte' },
    affiche: { label: 'Affiche les primes', hint: 'Les mandats du lieu s’y prennent, chacun un contrat' },
    consacre: { label: 'Consacré', hint: 'Un établissement de cette sorte peut dire le dieu auquel il est consacré' },
    avisSous: { label: 'Avis réservés', hint: 'La condition pour prendre les avis placardés de sa ville' },
    refusDesAvis: { label: 'Refus des avis', hint: 'Ce que lit le joueur quand les avis placardés lui sont fermés' },
    construction: { label: 'Construction', hint: 'Ce qu’elle coûte à qui tient le lieu, et ce qu’elle y fait' },
    evenements: { label: 'Événements', hint: 'Les Événements de la sorte, joués à la place des Événements alternatifs d’une Entreprise' },
  },
  {
    codex: { keys: ['lieuxServices'] },
    edit: { dataset: 'lieuxServices' },
  },
  {
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const { avisSous: when, refusDesAvis: refus } = v as { avisSous?: unknown; refusDesAvis?: { texte: string } };
        refuserLesMarquesEtrangeres(v, ctx);
        refuserLAccesMuet({ when, ...(refus ? { refus } : {}) }, ctx, 'un avis', { when: 'avisSous', refus: 'refusDesAvis' });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
