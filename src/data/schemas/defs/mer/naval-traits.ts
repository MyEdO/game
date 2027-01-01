import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/** MDG 54-58 ; MSRC 12 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { testFixeSchema } from '../../grammaire/mecanique/tests';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { passifsDe } from '../../grammaire/mecanique/opsRecursives';
import {
  bordDuVehiculeSchema,
  chocAmelioreSchema,
  frappeDuBordSchema,
  pieceMonteeSchema,
  propulsionApporteeSchema,
  servantsDAmeliorationSchema,
} from '../../grammaire/deplacement';
import { listeCle } from '../../grammaire/collection-cle';
import { ref, refs } from '../../grammaire/ref';
import { dureeEnJoursSchema } from '../../grammaire/valeurs/durees';
import { maisonSchema } from '../../grammaire/valeurs/source';
import { poseParLeGroupeSchema } from '../../grammaire/reparation';
import { sauvegardeSchema } from '../../grammaire/objetMagique';
import { riverWindDirId } from '../voyage/river-navigation';
import { MOTS_DES_PONTS } from '../../grammaire/carte-ascii';

export const file = 'naval-traits.json';
export const famille = 'entite';

const installBandSchema = nommerChamps(z.strictObject({
  /** Absente : la bande ne vaut que pour ses `vehicules`. SWC 05 l.81-83 ; EW 20 */
  maxLengthM: z.number().nullable().optional(),
  value: dureeEnJoursSchema,
  /** MSRC 39 l.53-131. */
  vehicules: refs('vehicle').optional(),
  maison: maisonSchema.optional(),
}), {
  maxLengthM: { label: 'Longueur maximale (m)', hint: 'Vide : la bande ne vaut que pour les véhicules qu’elle nomme' },
  value: { label: 'Valeur' },
  vehicules: { label: 'Types de véhicule' },
  maison: { label: 'Arbitrage maison' },
});

const installBaremeSchema = z.union([
  nommerChamps(z.strictObject({
    bands: z.array(installBandSchema).superRefine((bandes, ctx) => {
      const types = new Set<string>();
      bandes.forEach((bande, i) => {
        if (bande.maxLengthM === undefined && !bande.vehicules) ctx.addIssue({ code: 'custom', path: [i, 'vehicules'], message: 'Une bande sans longueur nomme ses véhicules' });
        bande.vehicules?.forEach((id, j) => {
          if (types.has(id)) {
            ctx.addIssue({ code: 'custom', path: [i, 'vehicules', j], message: `Type de véhicule « ${id} » répété dans ce barème` });
          }
          types.add(id);
        });
      });
    }),
    per: z.enum(['5m', '10m', 'unite']).optional(),
  }), { bands: { label: 'Bandes' }, per: { label: 'Unité de calcul' } }, { label: 'barème' }),
  nommerNoeud(z.literal('modele'), { label: 'ceux du modèle embarqué' }),
]);

/** Les mots des ponts (`MOTS_DES_PONTS`) qu'une Amélioration peut ouvrir : tous sauf l'échelle. */
type MotOuvrable = Exclude<keyof typeof MOTS_DES_PONTS, 'echelle'>;
const motOuvrableSchema = z.enum(Object.keys(MOTS_DES_PONTS).filter((mot) => mot !== 'echelle') as [MotOuvrable, ...MotOuvrable[]]);

const navalInstallSchema = nommerChamps(z.strictObject({
  voie: ref('voieDeDeplacement').optional(),
  installation: installBaremeSchema,
  weightEnc: installBaremeSchema.optional(),
  /** MDG 56 l.37 ; MDG 56 l.97 */
  jours: installBaremeSchema.optional(),
  /** MDG 56 l.37 */
  chantierSpecialise: z.boolean().optional(),
  parLeGroupe: poseParLeGroupeSchema.optional(),
}).superRefine((pose, ctx) => {
  for (const champ of ['installation', 'weightEnc'] as const) {
    const bareme = pose[champ];
    if (!bareme || bareme === 'modele') continue;
    bareme.bands.forEach(({ value }, i) => {
      if (typeof value !== 'number') ctx.addIssue({
        code: 'custom', path: [champ, 'bands', i, 'value'], message: 'Seule la durée de pose s’exprime en semaines.',
      });
    });
  }
}), { voie: { label: 'Gabarit de référence' }, installation: { label: 'Installation' }, weightEnc: { label: 'Poids (Enc)' }, jours: { label: 'Durée de pose' }, chantierSpecialise: { label: 'Exige un chantier naval spécialisé' }, parLeGroupe: { label: 'Pose par le groupe' } });

/** MDG 68 l.20 ; MSRC 29 l.27 */
const cargaisonExposeeSchema = nommerNoeud(nommerChamps(z.strictObject({
  localisation: ref('localisationDeCoque'),
  parMarin: z.number().int().positive(),
}), {
  localisation: { label: 'Emplacement', hint: 'Où la coque encaisse le coup' },
  parMarin: { label: 'Chances par marin', hint: 'Ses chances au dé qui désigne la victime, contre une par marin exposé' },
}), { nom: 'cargaison exposée' });

/** MDG 56 l.99 ; MSRC 39 l.37 */
const reparationAlourdieSchema = nommerNoeud(nommerChamps(z.strictObject({
  surcoutPct: z.number().int().positive(),
  crans: z.number().int().positive().optional(),
}), {
  surcoutPct: { label: 'Surcoût (%)', hint: 'Ce qu’une réparation de la coque coûte de plus, en or comme en pièces détachées' },
  crans: { label: 'Crans de Difficulté', hint: 'De combien de degrés chaque Test de réparation durcit ; vide : aucun' },
}), { nom: 'réparation alourdie' });

/** MSRC 39 l.137 */
const lieuFragileSchema = nommerNoeud(nommerChamps(z.strictObject({
  localisation: ref('localisationDeCoque'),
  facteur: z.number().int().min(2),
}), {
  localisation: { label: 'Emplacement', hint: 'Où la coque encaisse le coup' },
  facteur: { label: 'Facteur des Dégâts', hint: 'Par combien s’y multiplient les Dégâts d’un coup' },
}), { nom: 'emplacement fragile' });

/** MSRC 39 l.125, l.133 */
const ventDuFleuveSchema = nommerNoeud(z.partialRecord(riverWindDirId, nommerNoeud(nommerChamps(z.strictObject({
  ajout: z.number().int().optional(),
  facteur: z.number().int().min(2).optional(),
}).refine(({ ajout, facteur }) => (ajout === undefined) !== (facteur === undefined), { message: 'Une direction ajoute des points ou multiplie le pourcentage' }), {
  ajout: { label: 'Points ajoutés', hint: 'Ce que la voilure ajoute au pourcentage de vitesse du vent' },
  facteur: { label: 'Facteur', hint: 'Par combien elle multiplie le pourcentage de vitesse du vent' },
}), { nom: 'effet de la voilure' })), { nom: 'voilure sur le fleuve' });

const partDeVitesseSchema = z.number().int().min(1).max(100);

/** MSRC 39 l.35 */
const allureExigeanteSchema = nommerNoeud(nommerChamps(z.strictObject({
  difficulty: difficultySchema,
  echecPct: partDeVitesseSchema,
  impressionnantPct: partDeVitesseSchema,
  avarie: nommerNoeud(nommerChamps(z.strictObject({ vitessePct: partDeVitesseSchema, prixPct: partDeVitesseSchema }), {
    vitessePct: { label: 'Vitesse gardée (%)', hint: 'Ce que la coque abîmée garde de sa vitesse, jusqu’à sa réparation' },
    prixPct: { label: 'Prix de la réparation (%)', hint: 'En part du prix de la pose' },
  }), { nom: 'avarie' }),
}), {
  difficulty: { label: 'Difficulté', hint: 'Celle du Test de Navigation que l’allure demande chaque jour' },
  echecPct: { label: 'Vitesse sur un Échec (%)', hint: 'Ce que le bateau garde de sa vitesse, le Test manqué' },
  impressionnantPct: { label: 'Vitesse sur un Échec Impressionnant (%)', hint: 'Ce que le bateau garde de sa vitesse' },
  avarie: { label: 'Coque abîmée', hint: 'Ce qu’un Échec Stupéfiant fait à la coque' },
}), { nom: 'allure exigeante' });

const doc = document(
  'naval-traits',
  famille,
  {
    kind: z.enum(['trait', 'amelioration']),
    install: navalInstallSchema.optional(),
    ranked: z.boolean().optional(),
    passive: passifsDe().optional(),
    /** MDG 56 l.115 ; MSRC 39 l.248 */
    apporte: propulsionApporteeSchema.optional(),
    /** MDG 56 l.29 */
    ram: nommerChamps(z.strictObject({ ic: z.number(), ap: z.number() }), { ic: { label: 'Indice de Critique' }, ap: { label: 'Points d’Armure' } }).optional(),
    /** SWC 05 l.81-83 */
    choc: chocAmelioreSchema.optional(),
    /** MDG 56 l.170 ; MSRC 39 l.83 ; MSRC 39 l.107 ; AA 76 l.15 */
    structure: ref('structure').optional(),
    /** MSRC 39 l.107 ; LDB 15 l.55 */
    allegeDuPourtour: z.number().min(0).optional(),
    /** MSRC 39 l.65 */
    navTestMod: z.number().optional(),
    /** MSRC 39 l.57 */
    testDeBarre: testFixeSchema.optional(),
    /** SWC 03 l.1146 ; MSRC 39 l.115 */
    capacityPct: z.number().optional(),
    /** MDG 56 l.99 ; MSRC 39 l.37 */
    reparation: reparationAlourdieSchema.optional(),
    /** MDG 56 l.43 */
    rouille: z.literal(true).optional(),
    /** MSRC 39 l.137 */
    fragile: lieuFragileSchema.optional(),
    /** MSRC 39 l.35 */
    allure: allureExigeanteSchema.optional(),
    /** MSRC 39 l.125, l.133 */
    ventDuFleuve: ventDuFleuveSchema.optional(),
    /** MSRC 39 l.73 */
    mVersLAval: z.number().int().positive().optional(),
    /** MDG 56 l.89 */
    moral: z.number().int().optional(),
    /** MDG 56 l.170 */
    ouvreLeMot: motOuvrableSchema.optional(),
    /** MDG 68 l.20 ; MSRC 29 l.27 */
    cargaisonExposee: cargaisonExposeeSchema.optional(),
    /** SKC 23 l.33 */
    sauvegarde: sauvegardeSchema.optional(),
    /** MDG 56 l.79 */
    canot: ref('vehicle').optional(),
    /** EW 20 l.23-38 */
    exige: refs('navalTrait', { min: 1 }).optional(),
    /** EW 20 l.23-38 */
    remplace: refs('navalTrait', { min: 1 }).optional(),
    /** EW 20 l.13-15, l.23-44 */
    armement: z.array(pieceMonteeSchema).min(1).optional(),
    /** EW 20 l.23-38 */
    remplaceLArmement: refs('station', { min: 1 }).optional(),
    /** EW 16 l.13-15 ; EW 20 l.48-58 */
    bords: listeCle(bordDuVehiculeSchema, 'id', { min: { taille: 1, message: 'au moins un bord' } }).optional(),
    /** EW 20 l.54, l.58 */
    bordCouvert: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
    /** EW 20 l.54 */
    frappeDuBord: frappeDuBordSchema.optional(),
    /** EW 20 l.72 */
    viseeLevee: ref('localisationDeCoque').optional(),
    /** EW 20 l.76 */
    servants: servantsDAmeliorationSchema.optional(),
  },
  {
    kind: { label: 'Nature', hint: 'Trait naval ou Amélioration installable' },
    install: { label: 'Coût d’installation', hint: 'Coût (or), poids et durée de pose, par type de bateau, par longueur de coque ou au modèle' },
    ranked: { label: 'À paliers', hint: 'Amélioration cumulable par palier (plutôt qu’achat unique)' },
    passive: {
      label: 'Effets passifs',
      hint: 'Effets mécaniques permanents tant que le Trait/l’Amélioration équipe le navire',
    },
    apporte: { label: 'Propulsion apportée', hint: 'La propulsion que l’Amélioration ajoute au bateau, et son Mouvement sur les voies qui le fixent ; ailleurs, celui du bateau' },
    ram: { label: 'Bélier', hint: 'Bonus de collision (IC + PA), sous-système collision hors vocabulaire combattant' },
    choc: { label: 'Choc', hint: 'Ce que l’Amélioration change au choc du véhicule qui heurte' },
    structure: {
      label: 'Structure de pont',
      hint: 'La Structure que l’Amélioration installe ; sa Pénalité de Couvert est le couvert de qui se tient sur le pont',
    },
    allegeDuPourtour: {
      label: 'Allège du pourtour (m)',
      hint: 'Posée, la Structure borde le pont principal, franchissable par cette hauteur d’allège',
    },
    navTestMod: {
      label: 'Modificateur de manœuvre',
      hint: 'Points au Test de Navigation pour DIRIGER le navire (ex. Bouteur +20, Gréement de course −10)',
    },
    testDeBarre: {
      label: 'Test de barre',
      hint: 'Le Test que le barreur ajoute à chaque Test de Navigation pour diriger ; vide : aucun',
    },
    capacityPct: {
      label: 'Contenance (%)',
      hint: 'Part de la Contenance du navire que l’Amélioration lui ajoute',
    },
    reparation: { label: 'Réparation alourdie', hint: 'Ce que l’Amélioration ajoute au prix et aux Tests de qui répare la coque' },
    rouille: { label: 'Rouille', hint: 'Les Points d’Armure de l’Amélioration se perdent tant que la coque est Salie' },
    fragile: { label: 'Emplacement fragile', hint: 'Où un coup reçu par la coque cause davantage de Dégâts ; vide : nulle part' },
    allure: { label: 'Allure exigeante', hint: 'Le Test que le barreur doit chaque jour à la vitesse du bateau ; vide : aucun' },
    ventDuFleuve: { label: 'Vent du fleuve', hint: 'Ce que la voilure change à la vitesse que donne le vent d’une journée de descente, direction par direction ; vide : rien' },
    mVersLAval: { label: 'Mouvement vers l’aval', hint: 'Les points de Mouvement gagnés en descendant le courant' },
    moral: { label: 'Moral', hint: 'Ce que sa pose ajoute au Moral de l’équipage' },
    ouvreLeMot: {
      label: 'Arêtes ouvertes à bord',
      hint: 'Le mot des cartes des ponts dont l’Amélioration installée ouvre chaque arête en fenêtre aux volets clos',
    },
    cargaisonExposee: { label: 'Cargaison exposée', hint: 'Ce qu’un coup à l’Équipage peut toucher à la place d’un marin ; vide : rien' },
    canot: { label: 'Canot de sauvetage', hint: 'Le bateau qui recueille ceux du bord quand le navire sombre, à son Équipage et à sa Contenance' },
    exige: { label: 'Exige', hint: 'Les Améliorations que le véhicule porte déjà' },
    remplace: { label: 'Remplace', hint: 'Les Améliorations que sa pose ôte' },
    armement: { label: 'Armement', hint: 'Les pièces qu’elle monte, chacune à sa station' },
    remplaceLArmement: { label: 'Remplace l’armement', hint: 'Les stations dont elle ôte les pièces de conception' },
    bords: { label: 'Places à bord', hint: 'Les bords qu’elle change ; les autres restent ceux du véhicule' },
    bordCouvert: { label: 'Bord couvert', hint: 'Le bord du véhicule que sa Structure abrite, des tirs comme des coups venus du dehors ; vide : tout le pont, des tirs seuls', texte: { regime: 'technique' } },
    frappeDuBord: { label: 'Frapper du bord couvert', hint: 'L’Allonge qu’il faut pour frapper un adversaire à pied, et la règle de cette attaque' },
    viseeLevee: { label: 'Emplacement à découvert', hint: 'L’emplacement de la coque qui se vise sans pénalité' },
    servants: { label: 'Servants', hint: 'Ce qu’elle donne à qui tient la station' },
    sauvegarde: { label: 'Coup ignoré au dé', hint: 'Le dé qui fait passer une attaque à travers la coque sans l’abîmer' },
  },
  {
    codex: { keys: ['navalTraits'] },
    edit: { dataset: 'navalTraits' },
  },
  {
    exiges: ['desc'],
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const e = v as { id: string; allegeDuPourtour?: number; structure?: unknown; bordCouvert?: string; frappeDuBord?: unknown; armement?: { station?: unknown }[] };
        if (e.allegeDuPourtour !== undefined && !e.structure)
          ctx.addIssue({ code: 'custom', path: ['allegeDuPourtour'], message: `${e.id} : allège du pourtour sans \`structure\` — le pourtour pose la Structure de l’Amélioration` });
        if (e.bordCouvert !== undefined && !e.structure) ctx.addIssue({ code: 'custom', path: ['bordCouvert'], message: `${e.id} : un bord couvert sans \`structure\` qui l’abrite` });
        if (e.frappeDuBord && e.bordCouvert === undefined) ctx.addIssue({ code: 'custom', path: ['frappeDuBord'], message: `${e.id} : une frappe du bord sans \`bordCouvert\`` });
        e.armement?.forEach(({ station }, i) => { if (!station) ctx.addIssue({ code: 'custom', path: ['armement', i, 'station'], message: `${e.id} : une pièce montée dit la station où elle se sert` }); });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
