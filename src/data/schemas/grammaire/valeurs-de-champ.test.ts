/**
 * STOCK des VOCABULAIRES encore sans libellés de valeurs (#1694) — banc À PART : la mesure part du seul
 * REGISTRE (`DEFS_DE_DOCUMENT`, et les payloads d'`OP_DEFS`), jamais d'un document synthétique bâti par
 * un autre banc.
 *
 * UNE descente, `descendre` (`grammaire/descente.ts`) — jamais une descente sœur. Le stock se tient
 * par VOCABULAIRE (le jeu ordonné des options), pas par nœud : plusieurs nœuds `z.enum` distincts
 * portent le même vocabulaire (mesure du 2026-09-23 : 223 nœuds pour 194 vocabulaires). Le COMPTE, lui,
 * se tient par NŒUD DISTINCT (`{ nommes, muets }`) : sans lui, un seul nœud nommé blanchissait ses
 * jumeaux `z.enum` muets, qui rendaient un `select` anonyme sans jamais paraître au stock.
 */
import { describe, it, expect } from 'vitest';
import { readCorpus } from '../../../../scripts/guards/lib/sourceCorpus.mjs';
import { z } from 'zod';
import { DEFS_DE_DOCUMENT } from '../validate';
import { capaciteDeCombatSchema, domaineDuChaosSchema, hasWhatSchema } from './mecanique/conditions';
import { OP_DEFS } from './mecanique/opsRecursives';
import { descendre, noeudsAuChemin } from './descente';
import { valeursDe } from './meta';
import { IDS_PAR_ESPACE } from '../../_ids.generated';
import { LIBELLES_DES_ICONES } from '../icons';
import { LIBELLES_DES_COUCHES } from '../paysages';
import { traitCapabilitiesSchema } from '../defs/creatures/traits';
import { schema as schemaActivites } from '../defs/regles/activities';
import { ACTIVITY_RESOLVERS } from '../../../engine/activities';
import { capaciteDObjetSchema } from './valeurs/armes';
import { GATES_D_ACTION, MODES_DE_CIBLAGE, PORTEES_D_INTENTION, RUNS_D_ACTION, SELECTEURS_D_ACTION } from '../defs/combat/actions';

/** Les ids AUTHORÉS des deux racines, tels que `npm run gen` les relève — la référence qui dit d'un
 *  vocabulaire qu'il ÉNUMÈRE des entités plutôt qu'un univers de mots. */
const IDS_CONNUS: ReadonlySet<string> = new Set(Object.values(IDS_PAR_ESPACE).flat());

/** Les IDs des registres d’actions (#4056) gardent l’ordre de leurs options dans le schéma. */
const VOCABULAIRES_DES_REGISTRES_D_ACTIONS: ReadonlySet<string> = new Set(
  [GATES_D_ACTION, SELECTEURS_D_ACTION, RUNS_D_ACTION, PORTEES_D_INTENTION, MODES_DE_CIBLAGE].map((ids) => ids.join('|')),
);

/** Les résolveurs d’Activité sont des IDs de registre dont l’ordre diffère entre moteur et schéma. */
const cleDesResolveurs = (ids: readonly string[]): string => ids.slice().sort().join('|');
const REGISTRE_DES_RESOLVEURS = cleDesResolveurs(ACTIVITY_RESOLVERS);

/**
 * Un vocabulaire d'IDS ne se nomme JAMAIS : ses options sont les ids d'un dataset, dont le nom FR est
 * déjà porté par l'entrée référencée — le redéclarer en ferait une SECONDE vérité. Il se DÉRIVE (jamais
 * une liste tenue à la main) : toutes ses options sont des ids authorés (`IDS_PAR_ESPACE`,
 * émis par `npm run gen`), là où un vocabulaire de mots (`action`, `free`,
 * `charge`) n'en est aucun.
 */
const estVocabulaireDIds = (options: readonly string[]): boolean => options.every((o) => IDS_CONNUS.has(o));

/**
 * Compte de NŒUDS distincts (par identité) qui portent un vocabulaire : combien le NOMMENT, combien
 * restent MUETS. L'agrégation par OU d'origine BLANCHISSAIT les jumeaux : un seul nœud nommé suffisait
 * à déclarer le vocabulaire couvert, pendant que ses jumeaux `z.enum` rendaient un `select` ANONYME
 * qu'aucun stock ne suivait (mesuré #1694 : `physique|mentale`, 1 nommé pour 2 muets).
 */
type CompteDeNoeuds = { nommes: number; muets: number };

/** Vocabulaires ATTEINTS depuis des schémas donnés : clé = les options dans leur ordre. Jouable sur une
 *  COPIE du registre (contrôle positif), jamais seulement sur `DEFS_DE_DOCUMENT`. */
function vocabulairesDe(schemas: readonly unknown[]): Map<string, CompteDeNoeuds> {
  const vus = new Map<string, CompteDeNoeuds>();
  descendre(schemas, ({ noeud, def }) => {
    if (def.type !== 'enum') return;
    const cle = Object.values(def.entries as Record<string, string>).join('|');
    const compte = vus.get(cle) ?? { nommes: 0, muets: 0 };
    if (valeursDe(noeud) !== undefined) compte.nommes += 1;
    else compte.muets += 1;
    vus.set(cle, compte);
    return 'elaguer';
  });
  return vus;
}

/** Le registre des documents ET les payloads d'`OP_DEFS` : un payload d'op est lu par un raffinement de
 *  `gameOpSchema` (`grammaire/descente.ts › enfantsDe`), que la descente d'un document ne traverse pas. */
const vocabulairesDuRegistre = (): Map<string, CompteDeNoeuds> =>
  vocabulairesDe([...DEFS_DE_DOCUMENT.map((d) => d.schema), ...Object.values(OP_DEFS)]);

/** Les vocabulaires qu'un `enumNomme` nomme DÉJÀ et qui gardent un jumeau MUET — doctrine
 *  « un enum = une const nommée au module qui le porte » (#1694). */
const jumeauxMuets = (vocabulaires: Map<string, CompteDeNoeuds>): string[] =>
  [...vocabulaires]
    .filter(([, c]) => c.nommes >= 1 && c.muets > 0)
    .map(([cle, c]) => `${cle} (${c.nommes} nommé(s), ${c.muets} muet(s))`)
    .sort();

/** Les vocabulaires NOMMÉS, par leurs options — un par `enumNomme` atteint depuis le registre. */
const NOMMES = [
  // `rencontreDefavorableSchema` : l'éclaireur prévenu l'évite ou non. DSLF 118 l.61
  'evitable|subie',
  // `interruptible` d'une op `delayed` (#5336) : ce que son interruption perd. LDB 43 l.20, l.97
  'priere|soin',
  // `sujetDeNouvelleSchema` : ce dont parle qui raconte des nouvelles. MyEdO/game#7917
  'places|routes|travail',
  // `abimeDuBateauSchema` : ce que le voyage a abîmé d'un bateau, et ce qu'une Activité en répare. Lustria 83 l.96
  'coque|avaries',
  // `sorteDAcquisSchema` : ce que perd l'op `perdreUnAcquis`. TOS 28 l.115 ; EDOC 103 l.34
  // `incompatibleSchema` : le type de ce qui s'exclut. CRB 021 l.394
  'talent|skill',
  // `axeDuCielSchema` : ce que compose l'auteur d'une météo imposée. TOS 28 l.164
  'temps|precipitations|temperature|visibilite|vent',
  // `surLAttaqueSchema.apres` : ce qui ouvre une manœuvre déclarée sur une attaque d'arme. AA 85 l.9, l.28
  'visee|engagement',
  // `natureDeCibleSchema` : ce qu'une Activité fait désigner. LDB 23 l.216, l.236 ; CRB 048 l.129, l.212
  'personne|lieu|faction',
  // `offreSchema.parCible.autres` : les autres cibles du lieu. LDB 23 l.246
  'personne|faction',
  // op `renseignerSurLaCible` : ce que l'observateur apprend. LDB 23 l.216 ; CRB 048 l.212
  'identite|force|faiblesse',
  // `combatSubstitute.gate` : ce qui ouvre une Compétence à la place de la Compétence de combat. LDB 09 l.103, l.287 ; EDOC 047 l.5
  'peur|sensible|enMarche',
  // `directionDePousseeSchema` : le cap que l'op `push` ne fixe pas. LDB 47 l.477 ; VDM 69 l.35-36 ; TOS 19 l.60
  'auChoix|auHasard|versLePlusProche|lanceur|auChoixAChaqueFois|courant',
  // `franchissementDeZoneSchema` : le sens où l'on franchit le bord d'une zone. LDB 49 l.31
  'entree|sortie|bord',
  // `castingKindSchema` : les familles de sorts d'un sort, d'un Trait et d'une Résistance à la Magie. HEPG 09 l.184 ; DPG 34 l.441-443
  'mineure|arcane|invocation|beni|chaos|runique',
  // `lesionEnConvalescenceSchema` : les lésions dont l'op `convalescenceAbregee` raccourcit la convalescence. MSRC 10 l.23
  'fracture|dechirure|luxation',
  // Condition `eclairage` : la lumière de la case. ADE II 21 l.365 ; VDM 51 l.284-296
  'plein|penombre|noir',
  // `champsDAura.affects` : qui l'aura touche. LDB 85 l.262 ; ADE3 71 l.15
  'ennemis|allies|tous|maitre|engages|cavalier',
  // `momentDeLUsageSchema` : quand se prend l'usage de séance qui décide l'issue d'un Test. LDB 10 l.1012-1016 ; CRB 021 l.514
  'avantLeJet|toutMoment',
  // Portée des cotisations et de la répartition d’un marchand. MyEdO/game#5251
  'compagnie',
  // `issueDEmpoignadeSchema` (LDB 14 l.159 ; VDM 27 l.230) : ce que fait le vainqueur d'une Empoignade.
  'degats|empetrer|liberer|etrangler|dissoudre',
  // `testMod.unite` et `incomingAttackMod.unite`, `incomingAttackMod.rangee` (#6165) : l'unité d'une pénalité d'État ou d'un apport à l'attaquant, la rangée de table qu'il partage. CRB 036 l.159 ; CRB 042 l.13 ; CRB 115 l.62
  'dense|ouvert',
  'depart|arrivee|deux',
  'dessus|couvert',
  // `graviteDeFractureSchema`. LDB 18 l.190-222 ; RM 48 l.273
  'mineur|majeur',
  'navigation|obstacle|perception|certain|ecluse',
  // `rollTable.drAjoute`. RM 48 l.437
  'negatif|signe',
  // `ouvrageSchema`. HEPG 42 l.229
  'structure|engin|vehicule',
  // `magieDeLArmeSchema`. RM 48 l.105
  'requise|absente',
  // `horsDuMonde.fin`, `horsDuMonde.reprise` et `objetPerdu.parmi`. ISS 11 l.31 ; DSLF 018 l.51
  'rendu',
  // `prendreEnMain.de`, `altitude.comme`, `transformerLObjet.en.matiere` : DSLF 018 l.23 ; VDM 39 l.83-85 ; ISS 10 l.31
  'sol|cible',
  'lanceur',
  'metal',
  // `etatPoseAuLieuSchema` et `poserLEtatDuLieu.duree.unite`. RM 48 l.67 ; LDB 49 l.20 ; ADE3 64 l.21
  'garantie|pourrie|sterile|eau-saine|eau-croupie|vivres-gates',
  'jours|saisons|annees',
  'dr|desavantage|avantage|cran',
  // `sortEnJeu.est` : ce qu'est le Sort en train de s'appliquer. CRB 071 l.507 ; CRB 074 l.11, l.39
  'durable|protecteur',
  // `domains.environmentBonus` : ce que donne un lieu, et à quel Test. CRB 070 l.71
  'avantage',
  'incantation|focalisation',
  // `preparationDeBatailleSchema` : ce qu'une Activité de bataille exige de déjà réussi. ADE II 28
  'fleeing|pursuing',
  'planned|scouted',
  'dr|avantage|desavantage',
  // `inversionPassiveSchema.incantationAdverse` : l'incantation ennemie qu'un passif inverse. DPG 34 l.237, l.349
  'contreLePorteur|enVue',
  'couvert',
  'couvertureTotale',
  // `zone.portes` (#6255) : ce que la zone fait des portes qu'elle touche. HEPG 45 l.217
  'renforcees',
  // `sexeSchema` (#1897) : le sexe d'une apparence, porté par `entityAppearanceSchema` et `pregens`.
  'M|F',
  'N|NE|E|SE|S|SO|O|NO',
  // `capDuDessin` (MyEdO/game#6461, #6491, #6522) : les caps dessinés d'un corps, `vehicles.json` › `dessins`, et `vues` (`grammaire/vues.ts`).
  'S|N',
  'aRejoindre|enDette|membre',
  'accelerer|changer',
  // `refusDeLaDetteSchema` : ce qu'un débiteur refuse à son créancier. ADE3 07 l.23, l.29
  'interet|dette',
  // `effetDurableSchema` : les effets durables d'une op et d'une Condition `effetDurable`.
  'esprit-aneanti|esprit-brise|salete-affrontee|corruption-recente|vice-assouvi|en-manque|vice-au-grand-jour|acide-sur-l-armure|fievre-dessechante|accuse-de-sorcellerie|apparence-embellie|cri-bestial|bande-du-recherche|bourse-pleine|offrande-a-la-nature|bourse-vide|bete-en-fuite|battue|cape-enduite|bourbier-d-abattement|camp-menace|debout-sur-sa-pierre-de-serment|chasseur-aux-trousses|demangeaison-attenuee|distrait|cecite-divine|devotion-a-prouver|endolori|marque-du-mutin|travail-bacle|domaine-tire|sang-frais|gros-bras|receleur-indique|venin-qui-endort|vents-defavorables-ignores|mauvaise-humeur|menace-sur-la-route|nuits-hantees|poison-persistant|membres-geles|paumes-violettes|paleur-cadaverique|poudre-de-veine|reputation-entachee|reputation-redoree|souille|membre-de-guilde|sang-bouillant|indice-geologie|indice-savoir-local|indice-ragot|indice-seconde-vue|indice-temps|parmi-les-esprits|parle-aux-betes|ordre-a-vue|parle-aux-oiseaux|parle-aux-morts|parle-a-la-nature|toutes-les-langues|bonne-impression|bonnes-adresses|medisances|vole-sur-la-route|recommandation|gratitude-promise|souvenir-efface|style-de-combat|ferveur-rituelle|fureur-rituelle|songes-corrupteurs|purulence|sens-exacerbes|voile-d-ombre|masque-enchante|sceptre-qui-se-recharge|test-compromis|vie-de-crime|art-de-la-troupe|depart-ivre-mort|marchandage-d-office|lettre-de-l-edition|tente-par-un-appat|obsession-1|obsession-2|obsession-3|obsession-4|sans-ambition-courte|hors-de-son-corps|sans-trace|foule-acquise|oreille-d-une-foule|haine-redoublee|coup-furieux|localisation-frappee|frenesie-tenace|pieges-reperes|chair-de-troll|nuage-embrase|penitence-due|excommunie|chasse-par-son-dieu|hurlement-de-la-bete-surmonte|bave-gluante|champichaman|morsure-du-crane-pourpre|pris-de-panique|objets-magiques-reveles|releve-des-morts|egare-dans-un-mirage|mene-dans-un-mirage|egare-hors-des-routes|etape-cartographiee|route-eclairee|voyage-planifie|offrande-de-vaul|meditation-des-cadai|esprit-domine-le-corps|sanctuaire-ouvert|veille-des-flammes|oeil-de-la-tempete|sanctuaire-de-l-esprit|etude-de-hoeth|etude-recente|envoute|sourd-au-chant|sagesse-de-hoeth|brumes-tournoyantes|brume-effrayante|cadence-ecoutee|cadence-remarquee|augure-morrslieb|augure-morrslieb-inverse|augure-morr|augure-morr-inverse|augure-ulric|augure-ulric-inverse|augure-la-tour|augure-la-tour-inverse|augure-sigmar|augure-sigmar-inverse|augure-le-marteau-legendaire|augure-le-marteau-legendaire-inverse|augure-verena|augure-verena-inverse|augure-blitzbeil|augure-blitzbeil-inverse|augure-le-donjon|augure-le-donjon-inverse|augure-le-demon|augure-le-demon-inverse|pret|brule-par-la-pluie-toxique|fige-dans-sa-fourrure|yeux-pleins-de-cendres|expose-par-un-vetement-souille|stigmates-du-rat-cornu|beni-par-le-rat-cornu|tout-a-son-affaire|tournoiement-du-fanatique|reserve-d-eau-de-mer',
  // `offreDEtablissementSchema.negoce` (#5480) : le sens du Marchandage d'une offre.
  'accords|mariages',
  'achat|vente',
  'verserEnArgent|verserEnHommes',
  // `incidentDeBete.cible` (#5277) : animal du héros ou monture qu'il sait monter.
  'monture|animal',
  // `incidentDeBete.deces` (#7465) : la cause dont la bête meurt sur un Échec, LDB 22 l.103.
  'maladie',
  // `jauges.json › porteur` : qui tient la jauge.
  'navire|personnage|lieu|pays|vehicule|chef|avisDeChef|relation|campagne',
  // Le terme de Formule `reserve` : la réserve du véhicule de l'auteur, EW 18 l.7-9.
  'score|marge',
  // `jauges.json › circonstances[].fait` (#7672, #7711) : le constat qu'une jauge de lieu ou de chef lit. EERC 108 l.17 ; AA 19 l.11
  'corvee|sansCorvee|guetAuComplet|guetDegarni|indemnise|impotHaut|impotBas|ruesLaissees|pille|refugies|bataille|assiege|detrousse|enPaix|garde|victoire|defaite|abandonne|sansGages|soldatsAuxTravaux|placeManquee|camaradeReleve|promu|laisseCaptif|rachete|ecoute|malEcoute|present|sansGrief|vaincuEnsemble|combattu|relache|hommesCombattus|lieuPris|aCede|combatCommun|captifsRendus|chefPerdu|cadeau|duRegle|duManque|parjure|rancuneOubliee|amitieRefroidie',
  // `caractereDeChefSchema` (#7711) : ce qui attache un chef à qui il sert. DSLF 100 l.9-11
  'devoir|ambition|interet|orgueil',
  // `jauges.json › paliers[].conduite` (#7711) : ce que fait un chef à ce palier. AA 19 l.11
  'rentreDansLeRang|seVend|changeDeCamp|donneDesHommes|nObeitPlus',
  // Le gouvernement d'un lieu et les affaires d'une ville (#7769). EERC 100 l.63 ; EDOC 027 l.5-7 ; MSR 22 l.21 ; MCLB 30 l.38
  'bas|ordinaire|haut',
  'tenues|laissees',
  'commerce|foi|humbles|ordre|defense|impot|etrangers',
  'election|nomination|fonction|rotation',
  // `incidentDeBete.issue` (#6281) : ce que devient la bête sur un Échec, LDB 22 l.24, l.103.
  'perdue|morte',
  // `grantPsychTrait.envers` : qui le Trait vise. VDM 63 l.78 ; ADE II 21 l.254
  'personneChoisie|porteur',
  // Condition `regarde.qui`. RM 48 l.299
  'adversaire',
  // Condition `effetDurable.who` : la personne à qui l'on parle.
  'interlocuteur',
  // `rollTable.memoriser` (#5277) : la rangée tirée comme Destinée du héros.
  'destinee',
  // `destineeDuTalentSchema.succession` : ce qu'une mort conforme laisse au prochain personnage.
  'destin|px',
  'dieu|benediction|miracle',
  // `idDIconeSchema` : les ids du registre d'icônes (`ICON_DEFS`), libellés par leur propre `label`.
  Object.keys(LIBELLES_DES_ICONES).join('|'),
  // `idDeCoucheSchema` : les ids du registre des paysages, libellés par leur propre `label`.
  Object.keys(LIBELLES_DES_COUCHES).join('|'),
  // `domainCircumstanceSchema` (#1715) : les circonstances (météo, saison, relief, lieu, bâti) qu'un
  // modificateur de Vent attend, et que l'appelant signale — vocabulaire FERMÉ des rubriques
  // `VDM 22-27`–`VDM 11`, partagé par `windModifiers[].when` et `…cancelledBy.circumstance`.
  'feu-proche|volcan-actif|ville-en-flammes|charnier|lieu-de-massacre|lieu-sans-mort|eau-abondante|milieu-sec|mois-sommerzeit|mois-vorgeheim|mois-ulriczeit|mois-vorhexen|tour|colline-elevee|sommet-de-montagne|en-vol|voyage-vers-equateur|metaux-abondants|temps-orageux|temps-brumeux|temps-ensoleille|brise-legere|ville|cite|pleine-nature|region-reculee|middenheim|assistance-chantee',
  'feu|flammeche|lueur',
  // `visuelDeMarqueSchema` (#5808, #5876) : la marque d'une entité qui dure, visuels de lumière compris (`grammaire/marque.ts`).
  'feu|flammeche|lueur|etoiles|sommeil|effroi|sursaut|voile|bourdonnement|liens|souffle-court|saignement|bulles|rage|mire|garde|concentration',
  'finDuTour|prochaineIncantation',
  // `windModifiers[].tests` (#3614) : les Tests qu'un modificateur de Vent porte (VDM 22-70).
  'incantation|focalisation|seconde-vue',
  // `perSLSchema.de` : `drLuSchema`, et le DR du Test de l'auteur. #7491
  'incantation|option|auteur',
  // `flowTestAJeteurSchema.jeteur` (#7491) : qui jette le Test d'un Sort ou d'une manœuvre. CRB 071 l.408
  'auteur',
  // `testDAgir.contre` : contre l’auteur de l’effet, ou l’un contre l’autre. TOS 28 l.13, l.190
  'auteur|lunLAutre',
  // `drLuSchema` (#5363, #6288) : le DR que lit une échelle « par +N DR » ou un palier. LRCC 23 l.235 ; LDB 47 l.17 ; CRB 070 l.77
  'incantation|lanceur',
  'incantation|option',
  // `coutDuGesteOffertSchema` : la part du tour d'un geste offert, hors l'Action. LDB 13 l.106
  'mouvement|gratuit',
  // Les réglages d'incantation de `regles.json` (#7377). LDB 46 ; VDM 10 ; CRB 070
  'lance|lanceEtDizaines',
  'net|incantation',
  'parSort|parVentAuNi|parVentAuDr',
  'colombage|moellons|pierres-seches|porterie|cloture|herse|terrassement|enduit',
  // `kitDEscalierSchema` (#4471) : la famille du kit 3D d'escalier d'un terrain bâti (`terrains.json`).
  'bois|pierre',
  // `kitDeToitSchema` (#4471) : la famille du kit 3D de toit d'une couverture (`materials.json`).
  'ardoise|tuile|chaume',
  'armeVisee|objetUtilise',
  'arme|armure|objet|particularite|boisson',
  'colonne|portion|variante',
  // `temperatureSchema.exposure` (#6498) : l'Exposition d'une température (`weather.json › temperatures[]`).
  'chaleur|froid',
  // Méthodes de fourrage, de la règle et de l'Activité (#6955). LDB 09 l.560-562
  'recherche|chasse|piegeage',
  // `banishNarrationSchema` (#3045) : la prose du retrait du jeu (`banish.narration`).
  'chaos|unravel',
  // `nomDePointSchema` (#6455) : le point qu'une pièce de la garde-robe offre (`points`) ou où elle se pose (`pose`).
  'cimier|embleme',
  // `partieDuTroncSchema` (#6485) : la partie du tronc que redessine la coupe d'une pièce de la garde-robe à une allure (`allures{}.dessins`).
  'dos|torse|jambes|epaules',
  // `partieDuCorpsSchema` (#6455) : la partie du corps que couvre chaque dessin d'une pièce de la garde-robe (`dessins`).
  'dos|torse|jambes|epaules|tete|main|monture',
  // `coupeDesManchesSchema`, `gesteEnMainSchema`, `priseEnMainSchema` (#6425) : la coupe des manches d'une pièce, le geste du bras et la prise de la main qui en tient une.
  'bouffantes|crevees|amples|retroussees|courtes',
  'leve|bas|hampe|appui',
  'poing|anse|paume|pouce|moignon',
  // `cacheDuCorpsSchema` (#6425) : ce que le dessin d'une variante remplace du corps.
  'pieds|jambe-gauche',
  // `humeurSchema` (#6425) : l'humeur du visage de qui porte une tenue (`tenue.humeur`).
  'crie|harangue|rit|jubile|sourit|serein|plaint|veille|ruse|gronde',
  'heroStart|personnage|prop',
  'hip|gable|shed|flat',
  // `lectureDeSortSchema.imparfaite` : la seule Incantation imparfaite d'un Sort lancé sans Test. VDM 74 l.9-15
  'mineure',
  'mineure|arcane|chaos',
  'mineure|majeure|importante',
  // `chiffresDuTestSchema.imparfaite`, `contrecoupSchema.sansComposant` (#7492). EDOC 100 l.7 ; LDB 49 l.5
  'mineure|majeure',
  // `graviteSchema`, `issueDuDelitSchema`, `geoleSchema` (#7420, #7658) : un délit, son issue et où il se purge. DSLF 084 l.37-41 ; DSLF 085 l.11
  'mineur|modere|grave|odieux',
  'ignore|coupable|acquitte|meconnu',
  'immobile|disparition',
  'poste|prison|maitre',
  'mineure|moderee|majeure',
  // `palierDuJetSchema` (#5274, #6255) : le palier du jet qui ouvre une bande d'issue d'Activité (`activities.outcomes[].palier`), ou que l'op `issueDuTest` donne.
  'minime|normal|impressionnant|stupefiant',
  'minuscule|tres-petite|petite|moyenne|grande|enorme|monstrueuse',
  // `sizeCategorySchema` (#1688) : la porte UNIQUE des defs qui nomment une catégorie de Taille
  // (`structures.taille`, `trappings.sizeFor`, `talents.size`, `CustomStatblock.size`), nommée avec
  // les 7 libellés de la table LDB 85 l.346-354.
  'minuscule|tresPetite|petite|moyenne|grande|enorme|monstrueuse',
  // `structureAppearance.dessins` (#6457) : la pièce d'arête dessinée, et sa place dans une ouverture de plusieurs arêtes.
  'mur|mur--gauche|mur--milieu|mur--droite|porte-fermee|porte-fermee--gauche|porte-fermee--milieu|porte-fermee--droite|porte-ouverte|porte-ouverte--gauche|porte-ouverte--milieu|porte-ouverte--droite|fenetre|fenetre--gauche|fenetre--milieu|fenetre--droite|fenetre-close|fenetre-close--gauche|fenetre-close--milieu|fenetre-close--droite|breche|breche--gauche|breche--milieu|breche--droite|echelle|echelle--gauche|echelle--milieu|echelle--droite',
  'nord|sud|est|ouest',
  // `tablesDeCiblesSchema` : les tables de Cibles d'un Trait octroyé ou d'une Qualité (EDOC 084 l.119 ; ADE II 21 l.118-133).
  'obsessions|creature-aleatoire',
  // `windAspectSchema` (MDG 63 l.103-106).
  'arriere|lateral|face',
  'atout|defaut',
  // `constat` d'un facteur de Moral (`crew-morale.json`, MDG 74 l.13-49).
  'maladie|manqueDeBras|disette|famine|relacheAccordee|relacheRefusee',
  // `accord` d'un libellé, clé d'enveloppe des documents (#6916).
  'masculin|feminin|masculinPluriel|femininPluriel',
  // `voie` du catalogue des cargaisons (#1684) : la table du livre qui porte l'entrée (MDG 78-81, MSRC 13).
  'mer|terre',
  // `spells[].once` (#6255) : ce qu'un sort à effet unique ne reçoit qu'une fois.
  'parCible|parDomaine',
  // `buildingAnchorSchema` (#1715) : où un ornement d'identité s'accroche sur un bâtiment.
  'ridge|facade|front',
  // `capabilities.explosion` d'une qualité (#6968) : la dimension de l'aire que chiffre son Indice (LDB 62 l.252, CRB 086 l.212).
  'radius|diameter',
  // `capabilities.piegeALame` d'une qualité (#6968) : ce que fait le choix de piéger une lame (LDB 62 l.278, CRB 086 l.272).
  'opposeDeForce|arrachement', 'ordinaire|majeure', 'or|argent|laiton|cuivre|etain|plomb|fer|acier|gromril|ithilmar|obsinite|malepierre|diamant|rubis|saphir|opale|jade|jais|ambre|obsidienne',
  // `target.span` d'un sort à Zone d'Effet (#5363) : la dimension que nomme sa Cible (LDB 47 l.15, LRCC 23 l.191, l.381).
  'radius|diameter|ligne-largeur|ligne-longueur',
  // `parRoundDes` d'une zone (#5924) : au Round de sa pose, ou au suivant (LRCC 21 l.179 ; LRCC 23 l.347).
  'pose|roundSuivant',
  'rancon|enrolement|vente',
  // `retestAt` (psychology, #1463) : le moment du re-test d'une affliction ciblée active.
  'roundStart|roundEnd',
  'route|alentours',
  'route|fleuve|mer|air|plongee',
  'tete|bras|corps|jambe',
  // Les trois jeux de tables et les atteintes des Critiques. LDB 18 l.57, AA 46 l.13 et CRB 038.
  'ldb|aa|crb',
  'blessures|degats',
  'doigts|main|orteils|pied|dents|parole|nez|yeux|oreilles|cicatrice',
  'main|bras',
  'pied|jambe',
  'appuis|appuisIndispensables|priseDouble|parole|menace|attrait',
  // `regles.allure` (#6790) : l'allure du Mouvement du tour. CRB 035 l.9
  'course',
  'apresLeSommeil|finDuJour',
  // `regles.penaliteDEchec` : ce qu'inflige un Test de privation échoué (LDB 18 l.327-340 ; CRB 037 l.57-67).
  'caracteristiques|desavantage',
  'vue|ouie|odorat|gout|toucher',
  'tournante|vis',
  'toutCoup|depassement',
  'toutes',
  'toute|khorne|nurgle|slaanesh|tzeentch',
  'action|free|charge|chargeAvecAvantage',
  'base|avancee',
  // `givePossessionSchema.nature` (`effets.ts`) : la nature de la possession donnée, MDG 74 l.13 ; Lustria 88 l.33.
  'bete|serviteur|vehicule|navire',
  'blessures|traumatisme|chirurgie|reeducation|infection|maladie|incision|aideMedicale',
  // `modificateur` (`reglesOptionnelles.ts`) : la lecture signée d'une règle chiffrée, bonus tel quel, malus en négatif.
  'bonus|malus',
  'boule|griffon',
  // `familleDEnginSchema` (#4574) : la famille d'un engin que lit `removeShipPoste`. MDG 57 l.21, l.29
  // `reparationDeCritique.lieu` : où une avarie de coque se répare. MDG 70 l.80, l.84 ; EDOC 047 l.42
  'caleSeche|atelier',
  'camp|lanceur',
  'canon|pierrier',
  'capacite-de-combat|capacite-de-tir',
  // `charKeySchema` (#3606) : les 10 Caractéristiques, nommées par `CHAR_LABELS`.
  'capacite-de-combat|capacite-de-tir|force|endurance|initiative|agilite|dexterite|intelligence|force-mentale|sociabilite',
  'circonstance|jet',
  'esquive|parade|init|resist|auto',
  'fermes|berceau',
  'favorable|hostile',
  'repas|priere|tapi|debout|hurlement',
  'fixe|variable|tout',
  // `apFromSchema`, `arrondiSchema` (#3606 M2a) : les vocabulaires des ops `wounds` et `lifeSteal`.
  'corps|least|membreAttaquant|jambe',
  // `armeAdverseSchema` (#6026) : ce qui touche le porteur, lu par la Condition `armeAdverse`.
  'corps|metal|leather|chaos|peau',
  'corruption|motivation|destinee|intention|cause|date|espece|ambitions|sante|attributPhysique|profil|competences|talents|traits|sorts|malefices|presages|magie|mutations|metal|auteur|danger|fabrication|sorcier|specialisation|mensonge|reticence',
  // `reserveVarieeSchema` (#6166) : la réserve que débite une dépense de `characteristics.options`, ou que varie l'op `gainResource`.
  'fortune|fate|determination|resilience|perteDeResilience',
  // `momentDuDestinSchema` (#6166) : le moment où une dépense de Destin s'offre (`characteristics.options[].moments`).
  'hit|immediate|slow|avantLesDegats',
  // `maladies.apresGuerison` (#7310) : ce que la guérison laisse au survivant. LDB 20 l.123 ; CRB 039 l.29 ;
  // Lustria 79 l.126
  'immunite|accoutumance|testQuotidienAvecAvantage',
  'floor|ceil',
  // `metierDAcheteurSchema` : ceux qu'une prise intéresse plus que le premier venu. Lustria 85 l.17-21
  'forgeron|alchimiste|guilde-d-ingenieurs|naturaliste|collectionneur|menagerie|maitre-des-betes|lanceur-de-sorts|sorcier-imperial|mage-elfe',
  'gable|stone-entry|sign|window-band|belfry|faitage',
  'flag|param|mode',
  'fleche|carreau|balle|boulet|pierre|objet-lance|trait-magique|jet-de-flammes|jet-de-souffle|eclair|rayon',
  'interlude|voyage|depart|mer|bataille|bataille-round|auberge|convoi',
  'melee|distance|zone|adversairesAutour|toutAutour|surLaRoute|surLeTrajet|soi',
  // `avancerLaCoque.vers` (#7491) : où le véhicule mène à sa cible. SWC 05 l.141
  'contact|flanc',
  'peau|cheveux|yeux|vet1|vet2|cuir|metal|metal2|corps|accent|bois|corne|fourrure|plume|vegetal|planche|joint|gravats|barreau|traverse|vitre',
  'physique|mentale',
  // `couchageDAubergeSchema` (#4277) : les couchages d'auberge d'un hébergement (LDB 66 l.12-16, l.28).
  'commune|chambre|grande|belle|repas',
  // `availabilitySchema`, `dispoPctAvailabilitySchema`, `harvestRaritySchema`, `harvestDangerSchema` (#3691),
  // `harvestSizeSchema`, `conservationSchema`, `etatDeRecolteSchema` (#738) : Disponibilité (LDB 59) et récolte (ZI 46 l.36-58, l.123-140), en ids nommés.
  'commune|limitee|rare|exotique',
  'limitee|rare',
  'commune|limitee|rare|exotique|unique',
  'inoffensive|inquietante|menacante|mortelle',
  'inf-moyenne|moyenne|grande|enorme|monstrueuse',
  'frais|conserve|faisande|pourri',
  'frais|conserve|faisande|pourri|perdu',
  // `giveTrappingSchema.recolte` (#738) : la pièce donnée vient d'une dépouille. ZI 46 l.123-129
  'fraiche|conservee',
  // `settlementSchema` (LDB 59 l.25-34) et `marketModeSchema` (#3606) : la taille d'agglomération d'un
  // marché et le mode de marché d'un marchand de scène.
  'village|ville|cite',
  // `formeDeTeteSchema` (#4413) : les formes de la tête d'un preset et d'une Mutation.
  'visage_inverse|nez_fort|arcades_marquees|joues_creuses|visage_long',
  // La clé d'indice de Taille de lieu de `disponibilite.json` › `colonneParTaille` (MSRC 40 l.43-49, #4277).
  '1|2|3|4',
  // `capabilities.incidentDeTir` d’une Qualité : les jets qui causent son Incident de Tir (DPG 25 l.64 ; DPG 27 l.58 ; ADE I 41 l.99).
  'doublePair|doubleZero|chaqueTir|auLoin',
  // `ratesPropresSchema.jets` (#5934) : les jets que la table de ratés d'une arme lit. LRCC 21 l.137-139
  'doubles|maladresses|rates',
  // Les rangs des emplacements rapides d'une entité de scène (`barreSchema`, #7796).
  '0|1|2|3|4|5',
  // `jokerDObjetMagiqueSchema` : l'objet ou l'arme magique au choix d'une dotation. LDB 08 l.2500 ; ADE II 21 l.21
  'objetMagique|armeMagique',
  // Le cœur de `reglesOptionnelles.json` › `coeur` (#6161).
  '4e|5e',
  'complet|sans-disponibilite|sans-marchandage|simplifie',
  // `natureDInfluenceSchema` (#2779) : la nature d'une Influence corruptrice, portée par `corruptionExposure`.
  'physique|spirituelle',
  'pied|monture|attelage|barge|navire',
  'pied|monture|mer',
  'pietre|normale|grande',
  'prop|roof|relief|objet|couleur',
  // `specialSchema.effet` (#1921) : l'effet d'un Spécial de jeu de taverne (NADJ 60 l.19).
  'cran|difficulte',
  // `typeDePossessionSchema` (#3012) : le `type` de la référence d'un effet `givePossession`, bête ou véhicule.
  'creature|vehicle',
  // `typeDeDotationDePossessionSchema` (#4143) : le `type` d'une dotation de POSSESSION, bête, véhicule ou engin de siège.
  'creature|vehicle|engin',
  'creature|vehicle|trapping',
  'cru|infusion|cataplasme|potion|onguent|onguent-partiel|enduit',
  // `grandeurSchema` (#5599) : les grandeurs du cœur discrétionnaire de l'IA de combat, clés des poids d'une doctrine.
  'damageDealt|threat|killSecure|overkill|flankRear|coverGain|highGround|preferredRange|approachDist|dangerAvoid|cohesion|objectif',
  'danger|blessure',
  // `allureSchema` (#6432) : l'allure d'un corps humanoïde d'une race de rendu (`raceAppearance.json`).
  'debout|voute|brute|os',
  // `circonstanceDuTestSchema` (#6817) : la circonstance du Test que nomme la ligne « Tests » d'un Talent.
  'defense|charge|auContact|attaqueSupplementaire|tirRapide|viseLaTete|armeDEquipe|enSelle|testEtendu',
  'voiles|autres',
  'voile|avirons',
  // `autreAllureSchema` (#6485) : l'allure autre que debout d'une coupe de pièce de la garde-robe (`allures`).
  'voute|brute|os',
  // `faceDuMotif` (#6457) : la face d'une case qu'habille une tuile de motif (`terrains.json`).
  'dessus|flanc|flanc-haut',
  // `zone.gate` : les seuls occupants que la zone garde. LDB 48 l.385/391 ; TOS 28 l.89
  // `terrains.json › terrainDifficile` (#6163) : la rangée de terrain de « neige, eau, terrain difficile » (LDB 14 l.82 ; CRB 036 l.167).
  'profond|boue',
  // `maneuvers.json › entraine` (#7040) : la proie que la touche entraîne, Engagée ou non (LDB 85 l.213 ; CRB 115 l.328).
  'proie|proieEngagee',
  // `classeDeQualiteSchema` (#4110) : la classe de qualité d'une dotation dont les Atouts sont au choix (LDB 60 l.7 ; LDB 60 l.11), ou les runes, celles d'un lot gravé. DPG 20
  'qualite|haute|rune|runeMaitresse',
  'rune|runeMaitresse',
  // `difficultySchema` (#1921) : l'échelle canon des Difficultés (LDB 12 l.143-151, EDO 78-82), nommée
  // par `DIFFICULTY_NAMES` ; `couvertDifficultySchema` en est le sous-univers de couvert (AA 76 l.19-42).
  'tresFacile|facile|accessible|intermediaire|complexe|difficile|tresDifficile|presqueImpossible|impossible',
  // `ActivityDef.expert` : l'expert que l'Activité exige (CRB 048 l.80, l.216).
  'requis|pourAvancee',
  // `classeDeCarriere.depuis` : la Classe de l'une des carrières du porteur, passées comprises (AA 85 l.5).
  'toujours',
  // `regles.augmentationExigee` : quand l'aidant d'un Soutien doit posséder une Augmentation (LDB 12 l.195 ; CRB 024 l.146).
  'toujours|competenceAvancee',
  // `testType` d'un `skillDRBonus` : tous les Tests d'équipage (MDG 74 l.58, l.69).
  'tous',
  'tous|unSuffit|pourSoi|compter|premierEchec',
  'tous|un|unOuChargement|attelageCompris',
  'intermedeOuTrahison|prochainRegain',
  'intermediaire|complexe|difficile|tresDifficile',
  'interruption|corruption',
  'lame1m|escrime|lourde2m|hampe|lance_cav|fleau|parade|poings|arc|arbalete|arme_feu|fronde|jet|entraves|explosif|cornes',
  // `depuisSchema` (`dispersion.ts`) : l'origine du décalage d'une rangée de Dispersion, LDB 14 l.140-149.
  'lanceur|cible',
  'lanceur|neutre|adverse',
  'lanceur|soi',
  // Rune naine (`fabrication.ts`) : l'issue de son défaut, puis ce qui le révèle, DPG 33 l.51-60.
  'consumee|dissipee|ephemere|usure|capricieuse',
  'attaque|coup|combat',
  // `statutSchema.tier` (#4056) : l'Échelon d'un Statut (`ECHELONS_DE_STATUT`), LDB 08 l.9.
  'bronze|argent|or',
  // `factureSchema` (`raceAppearance.ts`) : la facture des armes d'une race, #6425.
  'brutale|rongee',
  // `issueDeReactionSchema` (`reaction-au-statut.ts`) : l'issue d'une rangée de Réaction au Statut, LDB 08 l.43-45.
  'braver-le-statut|reactions-classiques|opinions-extremes',
  // `teneurSchema` (#1825 lot E) : ce que contiennent les chapitres d'un livre non couverts par une
  // fiche de l'Atlas — absente = livre de règles (`defs/regles/books.ts`).
  'scenario|mixte',
  // `posteDeRecompenseSchema` (#5223) : le poste du barème de récompense en PX d'un terme `bareme`.
  'seance/insuffisante|seance/bonne|seance/exceptionnelle|finDAventure/insuffisante|finDAventure/bonne|finDAventure/exceptionnelle|finDeCampagne/insuffisante|finDeCampagne/bonne|finDeCampagne/exceptionnelle|bonus|survie|pnjSauve|information|antagoniste|objectifMineur|objectifPrincipal|serieDAventures|ambition/courte|ambition/longue|ambition/progres|ambition/accomplie',
  'selfWound|weaponDamageActLast|actionPenalty|loseMovement|loseAction|trauma|hitAlly|misfire',
  'serviteur-divin',
  'weapon|ammo|armour|inventory',
  'arme|morsure|caudale|cornes|souffle|vomi|tentacules|etreinte|regard|langue|hurlement|pietinement|technique|empoignade',
  'animaux|porteurs',
  // `sousTypeDOptionSchema` (#6196) : le sous-type des Qualités qu'une option de `choix` tirée du catalogue propose.
  'arme|objet',
  'ailleurs|perdu|mort',
  'allie|ennemi',
  // `attitudeSchema` (`grammaire/faction.ts`) : le cran d'une faction envers une autre, MyEdO/game#7191.
  'allie|neutre|rival|hostile|guerre',
  // `rangeeSchema.engageeAvec` (`defs/regles/regles.ts`) : les engagés de la cible qui font le tir dans la mêlée, LDB 14 l.114 ;
  // CRB 036 l.203.
  'allie|quiconque',
  'bravoure|ami|staggering|belligerent|blackout',
  'excedent|vehicules|equipage|valeur',
  'execrable|mediocre|correct|superieur|excellent',
  'fixed|perDR|perHit|perKill',
  'froide|incertaine|moyenne|bonne|solide',
  'generalDown|intervention|noIntervention|combatWon|combatLost',
  'gold|silver|brass',
  'groupe|individu',
  'harness|jolt|wheel|crash',
  'imparfaite|moyenne|totale',
  'incantation|focalisation|dissipation',
  'ingestion|immersion',
  'ligne-de-force|pierre-gardienne|vortex|nexus|appui-arcanique|tempete|corruption|site',
  'melee|distance',
  'melee|distance|ammunition|armor|trapping',
  'metal|nonMagic',
  'might|startMight|allyTestMod|firstRoundBonus|planningBonus',
  'plus2|plus1|normal|minus1|half',
  // `cibleSelonLePorteurSchema` (#7464) : la cible qu'exige un passif d'arme. DPG 34 l.59, l.401
  'plusForte|nuisible|chacune',
  'plusGrand|enVol',
  'premier|courant|extreme',
  // `modDuLieu` d'une table (#7420, #7489) : le trait du lieu qu'ajoute son jet. DSLF 084 l.13-22 ; LDB 23 l.116
  'presenceDuGuet|taille',
  // `sort` de l'op `lotsIllicites` (#7473) : ce qu'il advient des lots illicites du groupe. Salzenmund 69 l.46
  'saisis|enRegle',
  'psych|tenirSaPlace|etatBrise|perilDesEaux|enFlammes|bandages|course|saut|chute|premierJourEnMer|tempeteEnMer|dechiffrage|detailsPrecis|objetsEloignes|lieuxMagiques|equipage|apaiserLEquipage|endormissement|incantation|incantationBlessante|blesser|amateurDArt|amateurDeTheatre|tourbillonADeuxArmes|dissipation|poison|toxineAmbiante|toxineSoporifique|contraction|document|intrigue|contact|oppositionDeMelee|desDeuxArmes|etat|froid|conduite|chaleur|rencontreDExpedition|oppose|jeuDEsprit|mendicite|influence|localiser|empetre|frenesie|secondeVue|pisteDeBlesse|veracite|mensonge|foule|potDeVin|reparation|pointeDeVitesse|coutDeRelance|briserUnObjet|faim|soif|marcheForcee|poursuite|fuite|sorcier|artefactMagique|frappeReactive|assommer|jeuDeCartes',
  // `methodes-d-intrigue` (#7489) : la précision d'un levier, la réponse devinée, les contextes d'un acte. HEPG 51 l.151-160, l.212-219
  'indice|raison|degre',
  'humeur|tout',
  'jeu|interlude',
  // `genreDeDeuxJetsSchema` : les dés lancés deux fois. MSRC 61 l.181 ; CRB 021 l.17, l.141
  'mutation|initiative|critique|imparfaiteMineure|imparfaiteMajeure',
  // `donneDuTalentSchema` : ce que la ligne « Tests » d'un Talent donne. CRB 021 l.5, l.530, l.680 ; MDG 39 l.54
  'avantage|unites|dispense|sansOpposition|drParNiveau',
  // `localisationsSchema` (#5414) : la table de Localisation d'une espèce du plan de bestiaire, LDB 76 l.15-29.
  'humanoide|quadrupede|oiseau|serpent|araignee|centaure|tentacules|bipede|apode',
  // `jets` d'une table d'Incident de Tir (`grammaire/incidentDeTir.ts`) : les jets qui la tirent. DPG 27 l.11
  'pairs|doubles',
  // `amateurSchema` : la contrepartie d'un Test de Sociabilité qu'une fiche déclare (ACE 93 l.60-62).
  'amateurDArt|amateurDeTheatre',
  'source-d-eau|blessures-et-etats',
  'source|adverseDuDehors',
  // `incomingAttackMod.vs` : l'attaquant admis, la source de l'affliction (CRB 041 l.25).
  'weeks|days|hours|minutes',
  // `issueDuTestSchema` : l'issue d'un Test : Commerce d'opportunité (MDG 80 l.11-23), op `issueDeSeance` (HEPG 17 l.21).
  'reussite|echec',
  'reussite|echec|echecCritique|etendu|palier|regle',
  'reussite|critique|echec|maladresse',
  // L'écran qu'ouvre l'effet `ouvrirLEtablissement` (`defs-scenes/effets.ts`). MyEdO/game#5476
  'repos|rumeurs|boutique|marche|port',
  // `modeDeToucheSchema` (#6163) : le mode de touche qu'une action ou un Talent arme. LDB 62 l.270-272 ; CRB 021 l.63 ; CRB 021 l.191, l.195 ; LDB 10 l.1008
  'repousse|battement|desarmement|coupBas|renversement',
  // `degatsEnPlusSchema.quand` et `localisationViseeSchema.sansPenaliteSi` : CRB 021 l.9, l.71, l.101, l.175, l.632
  'charge|visee|avantage',
  // `blessureCritique.entree` : la Blessure critique qu'une règle nomme. AA 83 l.89
  'cheville-tordue',
  'visee|avantage',
  'testsSociaux|interlude',
  'test|combat|threat|hold|rally',
  'any|majorite|all',
  // `capabilities` d'un objet magique (#740) : `sauvegarde`, `protectriceMajoree`, `critiquesIgnores`. ADE II 21 l.341, l.366, l.392-393
  'auMoins|auPlus',
  'projectileMagique|nonMagique',
  'prolongation|suites',
  // `castPenalty.doublesRates`. HEPG 42 l.123-125
  'dissipation|horsMagie',
  'distance',
  // `mitigateIncoming.contre.provenance` (#7464, #6255). DPG 34 l.149 ; VDM 27 l.242
  'coup|distanceOuSort|autre',
  'jetImpair|avantZeroBlessure',
  ...hasWhatSchema.options,
  'attaque|attaqueReussie|paradeDuDefenseur|paradeAdverse|defenseAdverse|testRate|initiative|caracteristiqueDInitiative|toutTest|critique|rechargement',
  'attaque|defense',
  // `jetRelanceSchema` (#7695) : les jets que relance l'op `relanceTenue`.
  'attaque|defense|incantation|imparfaite',
  // `perilDuLieu.acte`, `regles.integrite.risques` (#7490) : l'acte qui met un lieu en péril, l'issue de son tirage. LSS 38 l.96-118
  'attaque|sortDeZone|maladresse|course|renversement|traversee|secousse|seisme',
  'attirer|alterer',
  'aucune|degradation|eboulement|effondrement',
  'available|immediate',
  // `releve.garnison.qualite` d'un lieu (#7493). LSS 15 l.140-144
  'a|b|c',
  'avant-foret|brume-haute|brume-basse|relief-montagnes|relief-collines|relief-lisiere|relief-route|relief-fleuve|relief-galerie|relief-mer',
  // `grantReverseToken.sens` (#5277) : l'Avantage ou le Désavantage de Test (CRB 024 l.50-54).
  'avantage|desavantage',
  // `cout.en` d'un nœud `choix` (`grammaire/mecanique/`, #7491) : la réserve débitée. LDB 14 l.217 ; LDB 17
  'avantage|fortune|determination|fate',
  // `copierCaracteristique.contre`. DSLF 022 l.37
  'cibleDuSort',
  // `objetPerdu.tirage` (#5277, #738) : l'objet perdu d'une rangée d'événement.
  'plusPrecieux|moinsPrecieux|auHasard|plusLourds|reclames|auChoix|designe|vise',
  // `sortDeLOccupant.parmi.cible` (#738) : la cible du Sort qu'essaie l'occupant d'un objet. ADE II 21 l.177
  'adversaire|adversaireBlesse',
  // `feuDuDecor.geste` (#6255) : ce que le sort fait des feux du décor. ISS 12 l.10-28
  'allumer|eteindre|consumer',
  // `regarde.vers` (#6255) : ce que la cible regarde. LDB 48 l.333-363
  'caster|point|feu|decor',
  // `regardDepuis.corps` (#6255) : le corps qui prête ses yeux. VDM 69 l.285-295
  'lanceur|invocation|cibles|zone|alentour',
  // `depotsRestreints.genres` (#5277) : les dépôts bancaires qu'une rangée permet seuls.
  'investir|planque|mecenat',
  // `maladies.duration` (#6280) : la maladie qui dure jusqu’au traitement.
  'jusquAuTraitement',
  // `lieu` d'une Blessure critique de la chute (`chute.ts`, #7368). CRB 037 l.45
  'jambe|membre|corps|tete|aleatoire',
  // `revenusInterdits.pourLaProchaineAventure`, `statutDeSource.jusqua`, `choix.unanime` (#5481) : la durée d'un effet
  // posé sur une Entreprise et le vote de ses investisseurs (ADE3 09).
  'jusquALaFin',
  'cloture|aventure|durable',
  'investisseurs',
  'invisible|illusion|fumee|vapeurMagique|tenebres',
  'invisible|leurre|ordinaire|sansTache|secret',
  // `sourceInventee.jusqua`, `deLEntreprise.base` (#5481) : la borne d'une Source inventée et la base d'un prix lu sur
  // l'Entreprise ou l'établissement du héros (ADE3 10 l.31 ; ADE3 17 l.37 ; DSLF 060 l.15).
  'cloture|aventure',
  // `marques[].duree.borne` d'une sorte d'établissement (#7472). DSLF 060 ; Salzenmund 65 l.111
  'cloture|aventure|semaine|mois',
  'cout|interet|dernierCout',
  // `jauges.revueA` : HEPG 16 l.15.
  'aventure',
  'penalites|finDeRound',
  // `condition.pourLaProchaineAventure`, `suiteDEvenement.quand`, `tirageCommun.cible` (#5481) : l'État posé au début de
  // la prochaine aventure, la suite jouée à l'interlude suivant, le tirage du héros visé ou d'un autre (ADE3 12 l.35 ;
  // ADE3 11 l.27 ; ADE3 18 l.31 ; DSLF 060 l.27).
  'pendant',
  'instant',
  'interludeSuivant|chaqueInterlude',
  'heros|autreHeros',
  // `marquer.compte` (#5482) : la marque accrue du DR du Test qui la pose (DSLF 060 l.51).
  'dr',
  'droite|arquee',
  // `revenusInterdits.sourceVisee`, `statutDeSource.sourceVisee` (#5481) : la Source visée par une rangée d'événement.
  'laPlusPrise',
  'auChoix',
  'held|mainHand|autreMain|traitArme',
  'magic',
  'maxUnits',
  // `spellDurationSchema.clock.unite` : l'unité d'une durée au calendrier. EDO 84 l.51-229
  'minutes|hours|days|weeks|months|years',
  'moderee|grave',
  'moitieDuMouvement',
  'nuit|voyage|flux|combat',
  'noise|magic',
  'soignee|ordinaire|defectueuse',
  'soi|allie|adversaire|groupe|neutre|ennemis',
  'target|caster|victime',
  // `giveTrapping.provenance` (#6255) : de qui ou de quoi vient l'objet donné. EDOC 104 l.102 ; DSLF 079 l.25
  'target|nature',
  'tous|hostiles',
  'weaponGroupsMelee|weaponGroupsRanged|winds|cultBlessings|cultMiracles|cultChaos|seaShanties|careers|ciblesPsy|vices|diseases|sizes|mutations|breathTypes|damageTypes|weaponsMelee|weaponsRanged|exposureLevels|terrainsDElection|astres|runes|runesMajeures|groupesDAppartenance|metauxEtGemmes|arts|savoirs|arcaneDomains|sorts|potions|remedes|poisons|metiers|lieuxDeLaCarte|creaturesVisees|creatures|difficulties',
  'woundsCurrent|woundsMax|altitude|size|cranDeTaille|advantage|blessuresRecues|armureDuCorps|armureDeMetal|enCourse|meilleureArme|armesAPoudre|piecesEnEtat|allonge|joursSansManger|initiativeDeCombat|age|blessuresCritiques|destin|mouvement|altitudeEnPieds|mats|excesDeProfondeur|chance|focalisation|minutesDepuisCorruption|heuresDepuisLaMort|corruption|peche|echelonDeStatut',
  'yeux|nez|oreilles|bouche',
  'onHit|onCrit|onCritSubi|onWoundLoss|onSlain|onDeath|onZeroWounds|onBlessuresRegagnees|onMutation|onMortDuMaitre|onRoundStart|onStartled|onKill|onCorpseFound|onCharged|onHitTaken|onAttacked|onGainCondition|onEtatPsychologique|onCombatStart|onDegaine|onCombatEnd|onRoundEnd|onTurnStart|onTurnEnd|onEntreeDansLAura|onBruit|onHorloge|onDeplacement|onWake|onReveilDuDormeur|onTestDArmeGagne|onAttackResolved|onAttaquePerdue|onCastResolved|onMiscast|onSonSortDissipe|onRituelRompu|onSortDissipe|onDistraction|onAsperge|onRencontre|onFinDuVoyage|onProieTrouvee|onBattement|onProtectionPretee|onHorsSurete|onVehiculeBrise|onAllureForcee|onDesarmement|onDepouille|onSaisieEnLAir|onToucheMalgreLaDefense|onSauvegarde|onOwnTestFailed|onOwnTestPassed|onObjetUtilise|onSortSubi|onGainDeCorruption|onCorruptionProvoquee|onAgression|onAgresse|onPort|onActivite|onAugmentation|onBoisson|onIssueChoisie|onDelit',
  'soi|victime|engages|empoigne|maitre|cavalier|temoins|invocation|aBord|sonVehicule|porteurs',
  // `surchargeDeGabaritSchema` (#2972) : les facteurs de carrure qu'une race surcharge (`raceAppearance › gabaritOverride`).
  'sl|st|legs|arms|head',
  // `cibleObjet` d'un Sort (`defs/magie/spells.ts`) : où sont les objets qu'il vise. CRB 071 l.444
  'tenus|possessions',
  // `matiereViseeSchema` (`grammaire/valeurs/armure.ts`) : la matière de l'objet que vise un Sort. VDM 33 l.177
  'metal|leather|chaos|peau|verre|organique|nonMetal',
  // Cible `decor` (`grammaire/sort.ts`) : ce qu'un Sort vise du décor. Lustria 53 l.151 ; LDB 47 l.390
  'structure|batiment|objet|porte|flamme',
  // `cibleObjet.nature` (#6255) : ce que l'objet visé est. LDB 47 l.228 ; DSLF 079 l.25
  'aliment|liquide|sauvage|cru|alimentOuVetement',
  // `hasItem.provenance` (#6255) : au corps de qui l'objet fut pris. EDOC 104 l.102
  'target',
  // `verrouSchema` (#6255) : le genre et la qualité d'un verrou ; `porteDuDecor.geste` : ce que le sort fait de la porte. LDB 09 l.166-176
  'serrure|loquet|corde',
  'loquet|classique|securisee|coffre|blindee',
  'deverrouiller|fermer',
  // `matiereDObjetSchema` (`grammaire/valeurs/armure.ts`) : la matière d'un objet (`trappings.matiere`). LDB 47 l.236
  'metal|leather|chaos|peau|verre|organique',
  // Payloads d'`OP_DEFS` : `loseTurnWhatSchema`, `zoneShapeSchema`
  // (`grammaire/mecanique/valeursDOp.ts`) ;
  // `porteeDAssautSchema` (`grammaire/valeurs/enums.ts`), source du type moteur `PorteeDAssaut`.
  'melee|distance|all',
  // `attaqueAIssueSchema` (#6255) : l'attaque dont `issueDuTest` donne l'issue. VDM 57 l.125
  'melee|distance|all|empoignade',
  // `freeReroll.cadence` (#6255). PDTC 35 l.13 ; EDOC 104 l.90
  'round|illimitee',
  'action|movement',
  // La créature qu'un tour imposé attaque ou rejoint (op `tourImpose`). PDTC 27 l.192, l.383 ; VDM 51 l.108
  'adversaires|tous|allies|designee',
  'arrivee|lanceur|feu',
  'cible|lanceur',
  'plusProche|lanceur|objet|point',
  // `armourBypassCategorieSchema` (`grammaire/valeurs/armure.ts`) : l'armure qu'une frappe ignore.
  'all|metal|nonMagic|nonMetal|magic|pointsFaibles',
  // `matiereDArmureSchema` (#1463) : la matière d'une armure, Groupe d'une pièce (`weaponGroups.matiere`) et Trait Armure posé.
  'metal|leather|chaos|peau',
  // `coucheDArmureSchema` (#7468) : la couche d'une armure portée (`weaponGroups.rangDePort`, `weaponGroups.dessousAdmis`).
  'sortie|entree|interieur',
  'souple|flexible|rigide',
  'disc|wall',
  // `idDeMotifPoseSchema`, `idDeMotifDeZoneSchema`, `idDeMotifDeTraceSchema`, `idDeMotifDeMilieuSchema` (#5628, #5630, #6808) : le motif d'un lieu de
  // carte ou d'une pose du décor, d'une zone, d'un tracé, d'un milieu, nommés par `libellesDesMotifs`.
  'eau/marais|eau/recif|habillage/rose-des-vents|lieu/hameau|lieu/village|lieu/ville|lieu/grande-ville|lieu/capitale|lieu/chateau|lieu/tour|lieu/monastere|lieu/ruine|lieu/forteresse-naine|lieu/auberge|lieu/port|lieu/tombe|lieu/cercle|lieu/mine|lieu/pavillon-de-chasse|lieu/contree|relief/montagne|relief/colline|vegetation/sapin|vegetation/feuillu|vegetation/jungle|vegetation/bois-mort|ville/arbres|ville/champs|ville/tour|ville/porte|ville/gibet|ville/statue|ville/idole|ville/corbeaux|ville/gravats|ville/eclats-de-malepierre|ville/brume-de-malepierre',
  'eau/marais|eau/recif|eau/lac|eau/mer|eau/fleuve|relief/montagne|relief/colline|vegetation/sapin|vegetation/feuillu|vegetation/jungle|vegetation/bois-mort|ville/bati|ville/bati-de-bois|ville/place|ville/jardin|ville/arbres|ville/champs|ville/corbeaux|ville/bati-brule|ville/bati-de-cendre|ville/gravats|ville/monument|ville/terre-nue|ville/pave-de-cendre|ville/malepierre|ville/malepierre-vive|ville/eclats-de-malepierre|ville/brume-de-malepierre',
  'eau/riviere|ville/rue|ville/rempart|ville/chemin-de-ronde|ville/palissade|ville/pont|ville/quai|ville/rue-de-cendre|ville/lueur-de-malepierre|ville/veine-de-malepierre',
  'eau/marais|eau/recif|eau/lac|eau/mer|eau/fleuve|eau/riviere|relief/montagne|relief/colline|vegetation/sapin|vegetation/feuillu|vegetation/jungle|vegetation/bois-mort|ville/bati|ville/bati-de-bois|ville/place|ville/jardin|ville/arbres|ville/champs|ville/rue|ville/rempart|ville/chemin-de-ronde|ville/palissade|ville/pont|ville/quai|ville/corbeaux|ville/bati-brule|ville/bati-de-cendre|ville/gravats|ville/monument|ville/terre-nue|ville/pave-de-cendre|ville/rue-de-cendre|ville/malepierre|ville/malepierre-vive|ville/lueur-de-malepierre|ville/veine-de-malepierre|ville/eclats-de-malepierre|ville/brume-de-malepierre',
  'eclair-de-bouche|canalisation|etincelles|poussiere|explosion|eclat-magique|halo|gerbe-de-flammes|nuage|onde|nappe-de-flammes|entaille|sillage|choc|foudre|eblouissement|poussiere-d-or|brume-rampante|griffes-d-ambre|ronces|suaires|bourbier|crocs-du-sol|dechirure|fureur|effroi|griffures|machoires|balayage|encorne|fouet|claquement|givre|petrification|secousse|dissipation',
  'poussiere-de-course|elan-de-charge|glissade',
  // `deitySkillPickSchema` (#1653) : les Compétences du dieu que frappe `deitySkillMod`, dialecte miscast compris.
  'all|random',
  // `porteeDeLaQualiteSchema` (#738) : d'où une Qualité agit encore (`qualities.agit`). ADE II 21 l.171, l.210
  'fourreau|sac',
  // `faceDAreteSchema` (#700) : la face d'une arête d'où se découvre une porte secrète (`WallSeg.secret.face`).
  'portee|duree',
  'porteuse|voisine|les-deux',
  // `specsSourceDObjetSchema` : le registre que désigne la spécialisation d'un objet (`trappings.specsSource`). VDM 75 l.255 ; LDB 69 l.5-30 ; ADE II 21 l.466 ; ZI 46 l.25
  'arcaneDomains|sorts|potions|remedes|poisons|metiers|lieuxDeLaCarte|creaturesVisees|creatures|difficulties',
  // `outillageSchema` : le rôle d'une possession au Métier (`trappings.outillage.role`). LDB 23 l.74
  'outils|atelier',
  // `ouvrageEnCours.sur` (#7492) : la nature de l'ouvrage que l'op vise. HEPG 45 l.87-215
  'ordinaire|magique',
  // `marqueurDeGroupeSchema` : le marqueur de groupe d'arme que lit la Condition `armeDuGroupe`. CRB 086 l.232-234
  'poudre|lancee',
  // `posteSideSchema` (#3606 M1f) : le bord d'un poste, à la fiche de navire comme au poste monté d’une scène (`authoredShipPosteSchema.side`).
  'proue|tribord|poupe|babord',
  // `typeDeFoyerSchema` (#2820) : l'espace d'ids d'un foyer de règle (`foyerDeRegleSchema`).
  'regle|skill|talent|etat|quality|characteristic|spell|psychology|symptome|navalTrait',
  // `defs/regles/tables.ts` (#6551) : le kind d'une table de rencontre de voyage et sa catégorie. EDOC 054 l.7 ; CRB 076 l.183
  // `reparationDeCritique` : ce qu'un Critique de coque emporte, sans réparation. MDG 70 l.110-112
  'remplacer',
  'rencontre|accueil',
  'rencontre|jour|aube|toujours',
  // `aura.affects` (#7464). DPG 34 l.407
  'ennemis|allies|tous|maitre|engages|cavalier|servants',
  'positives|fortuites|dangereuses',
  // `defs/apparence/garde-robe.ts` (#3114, #3113, #3111) : le `kind` d'une entrée, la catégorie d'une pièce, le type de ce qu'un ensemble habille.
  'tete|coiffure|tenue|emplacement|piece|variante|ensemble|embleme|corps|corps-de-race',
  // `defs/regles/tables.ts` (#5481) : le `kind` d'une table.
  'tiree|parValeur|voyage',
  'monte|vehicule|bord|escale|rapide',
  'score|signe|dizaine',
  'vetement|armure|accessoire',
  'trapping|tenue',
  // `garde-robe.couvreChef` (#5408) : la pièce principale et ses ornements.
  'principal|ornement',
  // `baseDeCoutSchema` (#738) : ce que multiplie le coût d’un artefact. ADE II 21 l.27-34
  'prix|ni',
  'prochain',
  'prochain|auChoix',
  // `loseTurnCauseSchema` (#6586) : l'Action que l'op `loseTurn` retire, prise par un autre geste ou perdue.
  'prise|perdue',
  'prixDeLObjet',
  // `mainSchema` (`grammaire/valeurs/objets.ts`) : la main d'un objet tenu (`prises`) ou d'une arme (`weaponHand`).
  'main|secondaire',
  // `acteDeDeverrouillageSchema` (#3606 M2a2) : l'acte de soin qui lève le verrou d'un État (LDB 18).
  'medicalAid|surgery|magic|priere',
  // #6164. Régime de la variante et offre du réglage associé dans le livre de la partie.
  'coeur|aa',
  'supplement|crb',
  'suppressExposure|gatherInfo|noSurprise|mapMade|reverseToken|countsAsRest|campCare|abri|rencontreInversee|routeTrouvee|pasDouble|campMonte|campReposant|repasCuit|reposAuCamp',
  // `tableTirableSchema` (`grammaire/generateur.ts`, MyEdO/game#7489) : ce que tire une étape de générateur.
  'table|especesAleatoires',
  // `refDEtatSchema` (`grammaire/mecanique/valeursDOp.ts`, #3606 M2a2) : les marqueurs narratifs, réserve de la référence d'État.
  'petrifie',
  // `signalDuPortSchema` (#4357) : le signal d'un port, phare ou clocher (MDG 64 l.29-47).
  'phare|clocher',
  // `amarrageSchema` (MSRC 30 l.5-7).
  'simple|cale-seche',
  // `relatifSchema` (`defs/creatures/groups.ts`, #3045) : le Groupe relatif, lu par rapport au porteur du Trait psy.
  'engagesAvecPorteur|etrangersAuPorteur|alliesDuPorteur|autresRacesQueLePorteur',
  // `mouvement` d'une manœuvre (`defs/creatures/maneuvers.ts`, #7491). CRB 115 l.374
  'entier',
  // `status.carriere` (`grammaire/mecanique/`, #5477) : le Statut lu à l'entrée de la carrière. LDB 09 l.99
  'entree',
  // `marcheDuPort` (`grammaire/mecanique/`, #1652 lot 9) : les colonnes de l'Index qu'une escale bascule.
  'penurie|saturation',
  // `navireMod.jusqua` (#3606 M2e) : l'échéance de bord d'un modificateur de navire.
  'carenage|evenementDeBord|duree',
  // `sourceDeLaPosePsy` : ce qui cause la Peur ou la Terreur qu'un effet inspire. VDM 63 l.303
  'caster',
  // `departDuFeuSchema` (#7421) : ce qu'il faut à une partie de la coque pour prendre feu. EER 014 l.68, l.105
  'cargaison|critique',
  // `tirEnSelleSchema` : les côtés où tire un cavalier. AA 67 l.25
  'avant|main',
  'cavalier-surpris|cavalier-sonne|monture-surprise|monture-empetree',
  'cavalier|monture',
  // `exigenceDeSortieSchema` : ce qu'une sortie d'État demande. EDOC 043 l.45-47
  'sourceALArret|lameAPortee',
  // `cibleDeFeuilleSchema` (#3606 M2e) : la cible d'une feuille `ops` nommée par une chaîne ; `porteurs`, Lustria 87 l.51.
  'groupe|porteurs|heros|navire|membreAuHasard|participants|compagnonsTemoins|ciblesDuSort|target|caster',
  // `payeurSchema` (`grammaire/mecanique/valeursDOp.ts`, #5468) : qui paie un prix.
  'groupe|heros|compagnie',
  // `campSchema` (#5210) : les camps d'une rencontre.
  'groupe|ennemis|camp-3|camp-4|camp-5|camp-6',
  // `capaciteDeTraitSchema` (#4056) : une capacité de Trait, nommée par le libellé de son champ (`traits.suppressesCapabilities`).
  Object.keys(traitCapabilitiesSchema.shape).join('|'),
  // `capaciteDObjetSchema` (#4056) : une capacité d'objet, nommée par le libellé de son champ (`skills.tool.capability`).
  capaciteDObjetSchema.options.join('|'),
  // Conditions de combat (#3067) : capacités admises par CombatFeature et Domaines du Chaos du lanceur.
  capaciteDeCombatSchema.unwrap().options.join('|'),
  domaineDuChaosSchema.options.join('|'),
  // `natureDeMentionSchema` (`grammaire/valeurs/monnaie.ts`, #4053) : la nature d'une mention de dotation.
  'personne|bete|vehicule|immeuble|titre|intangible',
  'personne|maladies|objetsMagiques|parole|presences|objet|objets|lieux|passages|indice|direction|mort|meteo|tempetes',
  // `reveler.a` et `reveler.nature`. DSLF 018 l.33 ; VDM 39 l.263
  'cible|groupe',
  'naturels|telluriques|receleurs',
  // `flowTest.contre`. LDB 47 l.230
  'incantation',
  // `reveler.vers`. LDB 47 l.239-245 ; RM 48 l.315
  'nord|cible|objetPerdu',
  // `topUpAdvantage.amount` (`grammaire/mecanique/`, `ouReserve`) : le gabarit d'instance `INDICE_TEMPLATE`
  // (`engine/flowCore`), réservé à côté de la formule et nommé « valeur de l'indice ».
  '$indice',
  // `grantFreeAttack.frappeurs`, `.contre` et `pourChaque.qui` (#7491) : ceux du bord de l'auteur, le corps que choisit leur
  // riposte, et les adversaires Engagés, SWC 05, HEPG 30.
  'aBord|attelage',
  'choc',
  'sonBord',
  // `pourChaque.who.near` : autour du véhicule où l'auteur est à bord. EW 20 l.66, l.76
  'sonVehicule',
  'engages',
  // `choix.par` et `suspendreLObjet.parmi`. ADE2 13 l.55 ; Lustria 53 l.73 ; VDM 63 l.202
  'cible',
  // `variationDeJaugeSchema` : le sens de la variation d'une jauge du navire. MDG 50 l.55
  'versZero',
  // `cleDeTableDuDomaineSchema` (`defs/magie/domains.ts`) : la clé de rôle d'une table d'un Domaine (`tables`), visée par
  // `domainTable` d'une rangée de miscast, VDM 10 l.239.
  'arcaneMark',
  // `periodeDeDoseSchema` (#4839) : la période de la Dose d'un trapping (`dose`), LDB 72 l.22-30.
  'rencontre|jour|blessureCritique|comptee',
  // `couvertPerdu` (`structureCriticals`, #5759) : ce que la Structure effondrée ôte au couvert. AA 77 l.30, l.34
  'unCran|tout',
  // `detruireDesStructures.substitution` (#5480) : la substitution d'une Fortification, Lustria 87 l.23, l.27.
  'unique|aucune',
  'units-lowest|nul|remise',
  'vapeurs',
  // `castPenalty.sort` (#5480, #7464) : le malus qui ne vise qu'un sort, ouvert par un effet `sortOuvert` ou dissipé par le porteur. Lustria 87 l.143 ; DPG 34 l.225
  'ouvert|dissipe',
  // `imposeLeDe.test` (#7464) : le Test dont le dé est compté. DPG 34 l.219, l.383
  'dissipation|tirCritique',
  'ouvert|peuple',
  'ouvrir|debaucher|menacer|frapper|subir',
  // `pourLaProchaineAventure` (`champsDuModExecute`, #5480) : pendant la prochaine aventure ou jusqu'à sa fin, LDB 23 l.122.
  'pendant|jusquALaFin',
  // `conduiteSchema` (#7020) : le but d'une étape d'Ambition que conduit une compagnie.
  'conquerir|defendre|chasser|explorer|commercer|servir|sevir|detrousser|patrouiller',
  // `sortesDAmbition.json` (#7318) : qui porte une sorte d'Ambition.
  'heros|groupe',
  // `ActivityDef` › `contre` (#7672) : contre qui se joue le combat d'une Activité de round de bataille (ADE II 26-29).
  'troupe|chef',
  // `posteDuLieuSchema` (#7672) : le poste d'un homme dans l'effectif d'un lieu.
  'garnison|guet|milice',
  // La gravité d'une table d'Incantations Imparfaites et d'une relance : LDB 46 l.34, l.60 ; LDB 40 l.54 ; TOS 27 l.19.
  'mineure|majeure|colere|complication',
  // `modeles-de-batiment.json` : le palier de moyens et l'architecture régionale d'un modèle de bâtiment.
  'pauvre|colombageModeste|colombageMarchand|pierreBourgeoise|pierreNoble',
  'naine|nordique',
  // `champsDesValeursDeMaison` : le genre, la couverture, la girouette, le remplissage et le motif d'ossature, les lucarnes, le modèle
  // des fenêtres et des auvents, l'ornement du faîtage, les rives, les cheminées, les appuis des étages, le degré d'usure et la tête de tour d'une maison marchande.
  'roc|bastion|taudis|quais|artisan|dawi|villas|place|marchand',
  'planchesARecouvrement|tuiles',
  'cometeDoree|cometeBrunie|marteauDore',
  'mortar|fieldstone|clay|worn',
  'croixDeSaintAndre',
  'hautesPointues|rampantes',
  'abritee|breteche|pignon|balcon|fronton|ogive',
  'bardeaux',
  'piques|crete|moulinet|epis',
  'coyau',
  'coudees',
  'solives|consoles',
  'legere|forte',
  'machicoulis|hourd|poivriere|parapet',
  'lisse|taille|dalles',
  'logis|boutonnier|gantier|vitrier|tuilier|chaudronnier|relieur|ecrivain|potier|teinturier|sabotier|cordonnier|bourrelier|ramoneur|tanneur|vannier|tisserand|tailleur|ravaudeur|macon|armurier|blanchisseur|menuisier|charron|fondeur|chapelier|orfevre|serrurier|chandelier|forgeron|brossier|savonnier|herboriste|fleuriste|coutelier|tonnelier|batelier|cordier|poissonnier|voilier|calfat|debardeur|marin|logeur|traiteur|charcutier|fromager|boulanger|epicier|luthier|horloger|barbier|tambourineur|veilleur|negociant|garde|bureau|ecurie|remise',
  'nain|bois', 'gauche|droite',
  // `batimentSchema` (#7260) : la matière d'une cloison, et le battant d'une porte au départ.
  'mortar|worn|planchesClaires|stone|ashlar|pierreNaine|platre|lambris',
  'ferme|ouvert',
  // `tourelleDeToitSchema.coiffe` : la forme de la coiffe d'une tourelle de toit.
  'poivriere|coupole|cheminee',
  // `batisseurSchema` : la nature d'une clôture.
  'mur|muret|pilierDeCloture',
  'ashlar', 'ashlar|pierreNaine',
  // `variantesDAjout` : la matière d'une boîte et l'escalier de son accès, les volets et le vitrail d'une fenêtre, l'expression d'un mascaron, le modèle d'une applique et d'une traverse, le montage d'une
  // enseigne suspendue, le modèle d'une lanterne et du cadre d'une enseigne peinte, la découpe et l'orle d'une bannière murale, les parties d'un chantier.
  'stone|ashlar|pierreNaine|oak|worn',
  'ouverts|clos',
  'lancette|rose|roseDeMorr',
  'comedie|tragedie|ancetre',
  'ancre|crane|toile|cordage|barreaux|planches|porteCondamnee|vitreBrisee|lierre|breche|clayonnage|trou|fissure|levage|feuillage|lys|tronc|guirlande|contrefort|pinacle|colonne|arcature|arcade|fronton|comete|medaillon|pignonNain|ailes|voile|corne|echauguette|tourelle|meurtriere',
  'poutre|corde|linge',
  'potence|applique',
  'ronde|cage|fleuron|falot',
  'moulure|fronton|volutes',
  'pointe|queueDAronde|effrangee',
  'complet|bas',
  'etude|accesGauche|accesDroit|etageNeuf|echafaudage',
  // Capacité `penalitesDePort` d'une qualité (#6816) : l'artisanat qui module les pénalités de port, LDB 60 l.22, l.58 ; CRB 084 l.27, l.51.
  'reduitesDUnNiveau|doublees',
  // `ecartDeStatutSchema` : ce que mesure un écart de Statut. LDB 08 l.9-11
  // `effetDuVentEnVolSchema` : où la fuite mène l'appareil. EER 014 l.29
  'ecart|retour',
  'echelon|statut',
  // `environnementDeSceneSchema` : la classification écologique d'une scène, qui borne un passif ou un attribut de Domaine. LDB 48 l.686 ; CRB 028 l.80 ; ADE II 21 l.502
  'rural|urbain|sauvage',
  's-accrocher',
  // `modeleDePorteSchema`, `modeleDePortailSchema` (#7260) : les dessins des portes et des grandes portes du bâti.
  'cintree|linteau|coupee|vitree|panneaux|cloutee|naine|fortune|defoncee',
  'lames|croix|panneaux|ferree',
  // Op `bienDeLEntreprise` : le geste d'un Événement sur un bien. ADE3 09 l.19, l.27, l.91, l.131
  'voler|degrader|ameliorer|acquerir',
  // `etendueDeRegionSchema` : l'étendue d'une région de carte. ADE3 10 l.21, l.27
  'localite|province|grande-province',
].sort();

/**
 * STOCK DÉCROISSANT — vocabulaires de MOTS (hors ids d'entités) qu'aucun `enumNomme` ne nomme encore.
 * Chacun est nommé par ses OPTIONS, ce qui l'identifie où qu'il vive (champ de racine, rangée,
 * profondeur, grammaire partagée). Cette liste ne fait que DÉCROÎTRE : nommer un vocabulaire, c'est
 * le retirer d'ici.
 */
const VOCABULAIRES_SANS_LIBELLES: string[] = [
  '5m|10m|unite',
  '>=|<=|==|<|>',
  'N|E|S|O|cour',
  'N|E|\\|/',
  'Variable|Personnelle|Très courte|Courte|Moyenne|Longue|Très longue|Considérable',
  'X|V',
  'action|mouvement|gratuit|aucun',
  'allyTestMod|firstRoundBonus|planningBonus',
  'all|blackpowder',
  'all|movement',
  'armyMight',
  'arriere|cote|contraire',
  'auberge|maison|camp',
  'aucun|retard|quart-de-tour|demi-tour',
  'bete|vehicule-terrestre|navire|engin',
  'bout-portant|courte|moyenne|longue|extreme',
  'brasPrincipal|random',
  'classe|relais|compagnie|peage|patrouille',
  'complet|partiel',
  'current|ever',
  'dangereuse|tresDangereuse|extreme',
  'dechirure|fracture',
  'declare|tirage',
  'action|situation|gestes|geste-d-etat|gouttiere-arche|selecteur-de-sets|coin-de-tour|bandeau-de-phase|interlude|pastille-etat|pastille-entite|frise|geste-secondaire',
  'defense|attaque|lesDeux',
  'dominant|nord|sud|ouest|est',
  'douleur|mobilite|structurel|sensoriel|maladie|faim|magique|etat|ivresse|intrinseque',
  'dr|dr-ecrete|toute-la-reserve|points-de-la-ligne|points-de-la-ligne-suivante|chiffres-du-de|gain-au-choix|aucun-gain|termine-le-passage',
  'encounter|threatened',
  'exact|correct|derive-mineure|derive|derive-majeure',
  'etendu|terreur|simple',
  'froid|chaleur',
  'tirImmobile|dansLeTas',
  'heure|minute|round',
  'indice|rumeur',
  'inferieur|superieur',
  'interieur|exterieur',
  'interior|exterior',
  'jamais|toujours|si-ecart',
  'jet|forcerLaReussite',
  'ladder|surface',
  'le-plus-lent|aucun',
  'localisation|porteur',
  'min|max|sum|first',
  'movement|all',
  'm|km',
  'nuit|voyage|meteo|flux|activite|combat',
  'none|half|crawl',
  'oppose|etendu',
  'groupe|heros',
  'pas|trot|galop',
  'rafle-le-pot|reprend-mise|cible-ou-passe|remise-ou-abandon|quitte-la-manche',
  'remplace|ajoute',
  'reserve|choix',
  'roll|wounds|extra|mv|points|compteur',
  'sort|rituel',
  'source|group|any',
  'success|stupefying',
  'team|thrower|pot|volley',
  'tete|brasG|brasD|corps|jambeG|jambeD',
  'trait|amelioration',
  'valide|renonce',
  'verbatim|descripteur',
  'victime|soi',
  'x+|x-|y+|y-',
  'x|y',
];

describe('libellés de VALEURS — stock nominatif décroissant des VOCABULAIRES', () => {
  it('le stock des vocabulaires SANS libellés est celui déclaré, et il DÉCROÎT', () => {
    const stock = [...vocabulairesDuRegistre()]
      .filter(([cle, c]) => {
        const options = cle.split('|');
        return c.nommes === 0 && !estVocabulaireDIds(options)
          && !VOCABULAIRES_DES_REGISTRES_D_ACTIONS.has(cle) && cleDesResolveurs(options) !== REGISTRE_DES_RESOLVEURS;
      })
      .map(([cle]) => cle)
      .sort();
    expect(stock).toEqual(VOCABULAIRES_SANS_LIBELLES.slice().sort());
  });

  it('les champs resolver des Activités désignent exactement les entrées du registre des résolveurs', () => {
    for (const chemin of [[0, 'resolver'], [0, 'issues', 0, 'resolver']]) {
      const registres = noeudsAuChemin(schemaActivites, undefined, chemin)
        .filter((noeud) => noeud instanceof z.ZodEnum)
        .map((noeud) => noeud.options.slice().sort());
      expect(registres, chemin.join('.')).toEqual([ACTIVITY_RESOLVERS.slice().sort()]);
    }
  });

  it('les vocabulaires NOMMÉS sont ceux des defs migrés, tous atteints depuis le registre', () => {
    const nommes = [...vocabulairesDuRegistre()].filter(([, c]) => c.nommes > 0).map(([cle]) => cle).sort();
    expect(nommes).toEqual(NOMMES);
  });

  it('un vocabulaire NOMMÉ ne laisse AUCUN jumeau muet — un enum = une const nommée', () => {
    expect(
      jumeauxMuets(vocabulairesDuRegistre()),
      'ces vocabulaires sont nommés à un endroit et redéclarés en `z.enum` ailleurs : partager la const',
    ).toEqual([]);
  });

  it('contrôle positif : un jumeau MUET injecté dans une COPIE du registre est VU', () => {
    const copie = [
      ...DEFS_DE_DOCUMENT.map((d) => d.schema),
      z.object({ jumeau: z.enum(['physique', 'mentale']) }),
    ];
    expect(jumeauxMuets(vocabulairesDe(copie))).toEqual(['physique|mentale (1 nommé(s), 1 muet(s))']);
  });
});

export type Fichier = { readonly chemin: string; readonly source: string };

const sourcesDeSrc = (): Fichier[] =>
  readCorpus(['src']).map(({ rel, text }) => ({ chemin: rel, source: text }));

const RX_DECLARATION_NOMMEE = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)[^=\n]*=\s*enumNomme\s*\(/g;
/** Récepteur nommé, éventuellement CLONÉ en chemin (`X.describe(…).extract(…)`) — c'est justement le
 *  clone qui échappe au refus posé sur l'instance. */
const RX_SELECTION =
  /([A-Za-z_$][\w$]*)((?:\s*\.\s*[A-Za-z_$][\w$]*\s*\([^()]*\))*)\s*\.\s*(extract|exclude)\s*\(/g;
const RX_SELECTION_INLINE = /enumNomme\s*\(\s*\{[^{}]*\}\s*\)\s*\.\s*(extract|exclude)\s*\(/g;

/**
 * GARDE STRUCTURELLE (#1694) : `.extract(`/`.exclude(` posé sur un enum NOMMÉ. Le refus posé par
 * `enumNomme` sur l'instance ne survit pas à un clone (`.describe(…)`, `.meta(…)` rendent un nœud
 * neuf dont les méthodes zod sont intactes) — un sous-enum naîtrait alors SANS libellés, en silence.
 * Le récepteur se reconnaît par sa DÉCLARATION `const X = enumNomme(` où qu'elle vive dans `src/**`
 * (les deux sélections réelles, `defs/objets/disponibilite.ts` et `grammaire/valeurs/enums.ts`, portent sur
 * `availabilitySchema`/`difficultySchema`, deux `z.enum` NUS : elles restent légitimes).
 * Fonction PURE des sources — jouable sur une COPIE (contrôle positif).
 */
export function selectionsSurEnumNomme(fichiers: readonly Fichier[]): string[] {
  const nommes = new Set<string>();
  for (const { source } of fichiers) {
    RX_DECLARATION_NOMMEE.lastIndex = 0;
    let d: RegExpExecArray | null;
    while ((d = RX_DECLARATION_NOMMEE.exec(source))) nommes.add(d[1]);
  }
  const fautes: string[] = [];
  for (const { chemin, source } of fichiers) {
    for (const rx of [RX_SELECTION, RX_SELECTION_INLINE]) {
      rx.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(source))) {
        const inline = rx === RX_SELECTION_INLINE;
        if (!inline && !nommes.has(m[1])) continue;
        const ligne = source.slice(0, m.index).split('\n').length;
        fautes.push(`${chemin}:${ligne} .${inline ? m[1] : m[3]}()`);
      }
    }
  }
  return fautes.sort();
}

describe('un sous-univers se déclare par son propre enumNomme, jamais par .extract/.exclude', () => {
  it('aucune sélection posée sur un enum NOMMÉ dans src/**', () => {
    expect(
      selectionsSurEnumNomme(sourcesDeSrc()),
      'zod rend un sous-enum SANS les libellés du parent : déclarer le sous-univers par son propre enumNomme',
    ).toEqual([]);
  });

  it('contrôle positif : une sélection injectée dans une COPIE de source est VUE', () => {
    const copie: Fichier[] = [
      { chemin: 'a.ts', source: "export const nature = enumNomme({ physique: 'Physique', mentale: 'Mentale' });\n" },
      { chemin: 'b.ts', source: 'const sous = nature.extract([\n  ‘physique’,\n]);\n' },
      { chemin: 'c.ts', source: "const direct = enumNomme({ a: 'A', b: 'B' }).exclude(['b']);\n" },
      { chemin: 'd.ts', source: "const clone = nature.describe('x').extract(['physique']);\n" },
    ];
    expect(selectionsSurEnumNomme(copie)).toEqual([
      'b.ts:1 .extract()',
      'c.ts:1 .exclude()',
      'd.ts:1 .extract()',
    ]);
  });

  it('une sélection sur un enum NU (jamais nommé) reste légitime', () => {
    const copie: Fichier[] = [{ chemin: 'a.ts', source: "const s = nuSchema.extract(['a']);\n" }];
    expect(selectionsSurEnumNomme(copie)).toEqual([]);
  });
});
