/**
 * LES IDS QU'UN VERBE DÉSIGNE (#2898) : un alias de type par genre d'id que le jeu sait énumérer, et LA table
 * (`DESIGNATIONS`) qui, pour chaque nom d'alias, donne son nom en mots et lit dans l'état les ids valides. Les paramètres d'`ActionsDuNoyau` (`actionsDuNoyau.ts`, `rollFlowSpecs.ts`) portent ces alias ; le générateur
 * des verbes (`scripts/docs/lib/verbesDeLaPartie.mjs`) lit le NOM de l'alias écrit dans la déclaration du paramètre,
 * pour les seules clés de cette table, et un hôte (`argumentsDuVerbe`, `src/hote/geste.ts`) refuse un id que la table ne
 * rend pas. Un genre neuf : un alias et une entrée ici, rien dans l'hôte.
 */
import { travailAOptions } from '../engine/brassage';
import { lesDeliberations } from './villes';
import { cleDeLaCible } from '../engine/cibleDesignee';
import { ciblesDesignables } from './cibleDesignee';
import { natureDeCibleSchema } from '../data/schemas/grammaire/cibleDesignee';
import { objectifsDeLaPartie } from './etatDeBataille';
import { type Jeu } from './etat';
import type { ActionId } from '../data';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { actesDeSoin, actesDeSoinOfferts, libelleDeLActe, type HealMode } from '../engine/healing';
import { gestesOfferts } from './creation/vueDeLaCreation';
import { compagnieParId, herosDeLInterlude, herosHorsScene, herosPlaces, membresEtDetenusDuGroupe } from './compagnies';
import { roundOuvertAuxSoins } from './sortieDeLEtat';
import { rumeursACeder } from './passageDesRumeurs';
import { portesDuMobile } from './marcheDuGroupe';
import { echoppesDuLieu, entreesDuLieu, hebergementsDuLieu, servicesDuLieu } from './lieuFlow';
import { couchagesDeLaNuit } from './restFlow';
import { libelleDuLitteral } from './libelles';
import { itemLabel } from '../engine/items/don';
import { usagesAuChoix, type UsageVise } from '../engine/consumables';
import { libelleDeLUsage } from './verdictDeConsommation';
import { gestesAuGreDe } from './visee';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { learnableSpells } from '../engine/grimoire';
import { cleDuSortAApprendre } from './depenseDePx';
import { sourcesDuCatalogue } from '../engine/croissances';
import { rangeesDesSites } from '../data/schemas/catalogue/sites';
import { trappingsInstanciables } from '../data/schemas/catalogue/trappingsInstanciables';
import { t } from '../i18n';
import { file as fichierActions } from '../data/schemas/defs/combat/actions';
import { cleDEntrainement, entrainementOptions, cleDuTalentAApprendre, specsAApprendre } from '../engine/apprentissage';
import { capacitesMagiques, matieresDOuvrage, qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { estNeeEnPersonnage, exemplairesDeLaPossession } from '../engine/possession';
import { nomDeLOption, nomDeLOuvrage, runesGravables } from '../engine/ouvrages';
import { type Combatant, type OuvrageEnCours } from '../engine/types';
import { cleDuTravail } from '../engine/repair';
import { competencesDeLAtelier } from './entreprises';
import { testeDeLaCle } from '../engine/skills';
import { libelleDuTeste } from './rollSeam';
import { libelleDePsy } from '../engine/psych/ciblage';
import { travelModeLabels, travelVehicles, vehicleTravel } from '../engine/travel';
import { actionsDe, libelleDAction } from './monde/usable';
import { creneauxDuHeros } from './progressionDuHeros';
import { combattantsAPlacer } from './deploiement';
import { sortesAPoser } from './pieges';
import { actAfterIds, actFirstIds } from './turnEconomy';
import { preemptShooterIds } from './targeting';
import { BENCHED } from './shipCrew';
import { chansonsDuChanteur, choixDePaieOuverts } from './conseilDeBord';
import { creaturesADepecer, entityPickables } from './effets/butin';
import { activeCombatant } from './combat/arme';
import { clesDeDefenseDeLActif } from './combat/choixDeDefense';
import { garnituresDe } from './emplacementsRapides';
import { fenetreDAttaque, lieuxDeLattaque } from './fenetreDAttaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import { FLOWS } from './rollFlowSpecs';
import { FLOW_VERBS, type FlowKey } from './flowVerbs';
import { NOUVEAU_CHANTIER, cleDeLOption } from './verdictsDInterlude/ouvrages';
import { articlesACommander } from './verdictsDInterlude/inventions';
import { traitsPsyChoisissables } from './verdictsDInterlude/cibles';
import { disciplinesDeDressage } from './dressage';
import {
  avecLaBataille,
  porteursDuGroupe,
  betesHorsRencontre,
  betesActrices,
  porteurParId,
  maitreDuPorteur,
} from './monde/combatants';
import {
  capsDePousseeEnAttente,
  choixDeCiblesEnAttente,
  optionsDuSortEnAttente,
  optionsDeSurincantationEnAttente,
  formesEnAttente,
  domainesEnAttente,
} from './reglagesDIncantation';
import { availableAttacks } from './effetsDeManoeuvre';
import { postesAArmer } from './echangeDePiece';
import { idsDuCoupleMonte } from './targetingModes';
import { reponsesDuNoeud } from './dialogue';
import { plaiesDeLOperation } from './acteDeSoin';
import { seaActivitiesCatalog } from './seaActivities';
import { catalogEntryOf } from '../engine/articles';
import { objetsPrevus } from './objetPrevu';
import { affichesLues } from './compagnieRejointe';
import { candidatsDuDepart, idsAAcheter, modesDuDepart, preparatifsAAcheter } from './preparerLeDepart';
import { libelleDeLaRepartition, lignesDAchat } from './etalDuMarchand';
import { bulkCarriers, nomDuNavire } from './carriers';
import { offresDeCargaison } from './cargaison';
import { libelleDuDepot, presentationDuDepot } from './interludeEnVue';
import { nomEnVue, pnjsEnVue } from './visionDuGroupe';
import { jaugeDuMoral } from '../engine/crewMorale';
import { findCargoById } from '../engine/cargo';
import { ambitionsDeLaPartie, objetDuNarratif } from './monde/resolveursDuNarratif';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { lesIssues, lesCaptifs, lesChefsEnJeu, lesSieges, lesVoix } from './designationsDesVilles';
import { battleSceneById } from './chocDeBataille';
import { postesDeBataille } from './massBattleFlow';
import { runesDormantesDe } from './defautsDeRune';
import { critiquesReparables, entreeDuCritiqueDeNavire } from '../engine/critiquesAuRegistre';

/** Un combattant : la file de combat et le groupe (`porteurParId`, `monde/combatants.ts`). */
export type IdDeCombattant = string;
/** Une délibération ouverte au conseil d'une ville : une affaire, ou une élection (`deliberationsOuvertes`). MyEdO/game#7769 */
export type IdDeDeliberation = string;
/** Une voix d'un conseil de ville : un de ses sièges, ou son seigneur. MyEdO/game#7769 */
export type IdDeVoix = string;
/** Une issue d'une délibération ouverte, ou d'une affaire que l'on propose. MyEdO/game#7769 */
export type IdDIssue = string;
/** Un captif de guerre, en fiche ou en nombre (`captifsEnJeu`), ou un détenu. MyEdO/game#7707 */
export type IdDeCaptif = string;
/** Un chef que nul joueur ne mène, là où se tient qui le nomme : un poste du lieu, ou l'id de la compagnie qu'il commande (`chefEnVue`). MyEdO/game#7711 */
export type IdDeChef = string;
/** Un siège du conseil d'une ville. MyEdO/game#7769 */
export type IdDeSiege = string;
/** Une affaire du catalogue que son conseil tranche. MyEdO/game#7769 */
export type IdDAffaireDeVille = string;
/** Un accord que passent les factions (`accords.json`). MyEdO/game#7712 */
export type IdDAccord = string;
/** Une faction du catalogue. MyEdO/game#7712 */
export type IdDeFaction = string;
/** Un héros du groupe (`party`). */
export type IdDeHeros = string;
/** Un membre de la compagnie du groupe : un héros engagé, de sa réserve ou détenu (`membresEtDetenusDuGroupe`),
 *  l'argument des verbes hors scène. MyEdO/game#5251 */
export type IdDeMembre = string;
/** Un porteur d'avancement : un membre de la compagnie du groupe, ou la bête d'un membre née en Personnage
 *  (`estNeeEnPersonnage`), le porteur des verbes d'achat de progression. ADE3 68 l.5 ; #7465 */
export type IdDePorteurDAvancement = string;
/** Un patient de l'infirmerie : un membre de la compagnie du groupe, une bête ou un serviteur qui le suit (`porteursDuGroupe`),
 *  ou celui que le Round ouvre aux soins (`roundOuvertAuxSoins`). #6145 ; MyEdO/game#7854 */
export type IdDePatient = string;
/** Un héros placé : engagé au groupe ou dans la réserve de n'importe quelle compagnie (`herosPlaces`). MyEdO/game#5251 */
export type IdDeHerosPlace = string;
/** Une compagnie de la partie (`EtatDeJeu.compagnies`). MyEdO/game#5251 */
export type IdDeCompagnie = string;
/** Un profil de compagnie que le jeu déclare (`EtatDeJeu.profilsDeCompagnie`). MyEdO/game#5214 */
export type IdDeProfil = string;
/** La cible d'un Sort incanté : un combattant, une bête ou un serviteur qui suit le groupe (`betesHorsRencontre`). ADE3 70 l.15 */
export type IdDeCibleDeSort = string;
/** Un porteur d'objets : un membre de la compagnie du groupe ou une possession (`resolveCarrier`, `monde/carrier.ts`). */
export type IdDePorteur = string;
/** Une possession du groupe, par son `uid`. */
export type IdDePossession = string;
/** Le navire de campagne (`vessel`), par son `uid`. */
export type IdDuNavire = string;
/** Un objet porté (`ItemInstance.uid`) par un héros, un combattant (les munitions de ses pièces, `ShipPoste.ammo`,
 *  comprises) ou une possession. */
export type IdDObjet = string;
/** Une arme que manie un combattant, par son `uid` : un objet (`IdDObjet`), ou l'arme d'un de ses Traits (`armesDUnTrait`). LDB 85 l.9 */
export type IdDArme = string;
/** Une entité de la scène courante (`scene.entities`). */
export type IdDEntiteDeScene = string;
/** Ce que le clic d'une case désigne (`cliquerLaCase`) : en combat un combattant, hors combat une entité de la scène. */
export type IdDuClic = string;
/** Un combattant que le choix `debutDuRound.promouvoir` accepte (`actFirstIds`, `turnEconomy.ts`). */
export type IdDeCombattantPromouvable = string;
/** Un combattant après qui le choix `debutDuRound.agirApres` fait jouer le dernier placé (`actAfterIds`, `turnEconomy.ts`). */
export type IdDuPredecesseur = string;
/** Un combattant que le siège place encore au déploiement (`combattantsAPlacer`). */
export type IdDeCombattantAPlacer = string;
/** Une sorte de piège qu'un combattant à placer peut poser (`piegesAPoser`). */
export type IdDeSorteDePiege = string;
/** Un tireur que le choix `debutDuRound.viser` et `declencherLeTirPreventif` acceptent (`preemptShooterIds`, `targeting.ts`). */
export type IdDeTireurRapide = string;
/** Une chanson que le réglage `cascade.chanson` accepte (`chansonsDuChanteur`, `conseilDeBord.ts`). */
export type IdDeChanson = string;
/** Une forme que le Sort en attente laisse au choix de son lanceur (`formesAuChoix`), par l'id de son arme ou de sa créature. LDB 47 l.319 ; LDB 48 l.23 */
export type IdDeFormeConjuree = string;
/** Un choix de cibles déclaré par le sort en attente. */
export type IdDeChoixDeCibles = string;
/** Une option de l'effet racine `choix` du sort en attente (`optionsDuSortEnAttente`). VDM 57 l.74 */
export type IdDOptionDuSort = string;
/** Un Domaine offert au sort en attente (`domainesEnAttente`). HEPG 35 l.29 */
export type IdDeDomaineDuLancement = string;
/** Un cap offert aux poussées au choix du sort en attente (`capsDePousseeEnAttente`). VDM 39 l.186 */
export type IdDeCapDePoussee = string;
/** Une option de Surincantation offerte au sort en attente, par sa clé (`CleDOption`). LDB 47 l.17 */
export type IdDOptionDeSurincantation = string;
/** Un choix de paie que le choix `conseil.paie` accepte (`choixDePaieOuverts`, `conseilDeBord.ts`). */
export type IdDeChoixDePaie = string;
/** Une créature que le choix `victoire.depecer` accepte (`creaturesADepecer`, `effets/butin.ts`). */
export type IdDeCreatureADepecer = string;
/** Le cavalier ou la monture que le choix `cibleDeMonture.cible` accepte (`idsDuCoupleMonte`, `targetingModes.ts`). */
export type IdDuCoupleMonte = string;
/** Une Activité en mer du catalogue (`seaActivitiesCatalog`, MDG 80 l.5). */
export type IdDActiviteEnMer = string;
/** Une réponse VISIBLE du nœud de dialogue courant, par son `id` (`reponsesDuNoeud`, `dialogue.ts`). */
export type IdDeReponseDeDialogue = string;
/** Un geste que la vue du brouillon de la création en cours offre, par sa clé (`gestesOfferts`, `vueDeLaCreation.ts`). #6048 */
export type IdDeGesteDeCreation = string;
/** Une Blessure Critique que l'opération armée ou le soin de l'infirmerie peut viser, par son `uid` (`plaiesDeLOperation`, `acteDeSoin.ts`). */
export type IdDePlaieDeLOperation = string;
/** Un accès de pièce que le mobile du monde emprunte, par son `id` (`portesDuMobile`, `marcheDuGroupe.ts`). */
export type IdDePorte = string;
/** Un indice présent au carnet (`clues`). */
export type IdDIndice = string;
/** Un objectif ouvert de la partie (`objectifsDeLaPartie`). */
export type IdDObjectif = string;
/** Une Ambition du narratif de la campagne, par son `id`. */
export type IdDAmbition = string;
export type IdDEtapeDAmbition = string;
/** Une origine du narratif de la campagne, par son `id`. */
export type IdDOrigine = string;
export type IdDeSorteDAmbition = string;
/** Un pré-tiré de la donnée (`pregens.json`), par son `id`. */
export type IdDePretire = string;
/** Une offre du registre des actions qui arme une intention (`run: armerLIntention`, `actions.json`), par son `id`. */
export type IdDIntention = string;
/** Une offre du registre des actions qui intimide (`run: tenterDIntimider`, `actions.json`), par son `id`. LDB 09 l.204,
 *  l.273 */
export type IdDIntimidation = ActionId;
/** Une offre du registre des actions payée à la réserve d'Avantage (`run: tenterUnCoup`, `actions.json`), par son `id`. AA 84 l.33-34 */
export type IdDuCoupDAvantage = ActionId;
/** Une offre du registre des actions qui joue la ruse d'un Talent (`run: tenterUneRuse`, `actions.json`), par son `id`. LDB 10 l.95, l.362, l.451 */
export type IdDeRuse = ActionId;
/** Un article du stock du marchand ouvert, ou que l'interlude permet de commander (`articlesACommander`), par sa clé : l'id de son entrée de catalogue (`catalogEntryOf`, `articles.ts`)
 *  et sa spécialisation, `refKey` (`engine/careerSlots.ts`). CRB 097 l.15-17 */
export type IdDArticle = string;
/** Un article visé par le geste d’achat de l’échoppe ouverte (`lignesDAchat`). */
export type IdDArticleAAcheter = string;
/** Une ligne du butin ouvert (`pendingLoot`, `pendingVictory`), par son `uid` (`LootGear`). */
export type IdDeLigneDeButin = string;
/** Une ligne de la répartition des achats payés (`MerchantState.pendingDistribution`), par son `uid`. */
export type IdDeLigneDeRepartition = string;
/** Un porteur de vrac du groupe (`bulkCarriers`, `carriers.ts`) : l'`uid` d'une bête ou d'un véhicule possédé, ou
 *  `vessel`, le navire de campagne. */
export type IdDePorteurDeCargaison = string;
/** Un lot de vrac d'un porteur du groupe, par son `uid` (`CargoLot`). */
export type IdDeCargaison = string;
/** Une offre du marché ouvert, par son id (`offresDeCargaison`, `cargaison.ts`). */
export type IdDOffreDeCargaison = string;
/** Un dépôt en banque, par son `uid` (`BankDeposit`). */
export type IdDeDepot = string;
/** Un sort du catalogue (`spells.json`). */
export type IdDeSort = string;
/** Un Domaine de Magie du catalogue (`domains.json`). */
export type IdDeDomaine = string;
/** Un petit prodige du catalogue (`petits-prodiges.json`). ADE3 79 l.7 */
export type IdDePetitProdige = string;
/** Un sort à apprendre : son id, ou sa clé sous le Domaine où un héros le retiendrait (`cleDuSortAApprendre`). HEPG 35 l.27 */
export type IdDeSortAApprendre = string;
/** Une préparation d'un objet que le jeu connaît (`preparationSchema`). MSRC 09 l.7-23 */
export type IdDUsage = UsageVise;
/** Un set d'armes d'un combattant (`WeaponLoadout.id`). */
export type IdDePanoplie = string;
/** Un État du catalogue (`etats.json`). */
export type IdDeCondition = string;
/** Un geste qu'un combattant joue à son gré (`gestesAuGreDe`), par la source de l'effet qui l'offre, ou la Structure à réparer. */
export type IdDeGesteOffert = string;
/** Une rune capricieuse qui dort sur ce que porte ou sert un combattant (`runesDormantesDe`), par sa Qualité. DPG 33 l.60 */
export type IdDeRuneDormante = string;
/** Ce dont un combattant se remet (`seRemettre`) : un État du catalogue, ou un Critique de
 *  son véhicule, par sa clé (`Combatant.critEntriesSuffered`). MDG 70 l.41 */
export type IdDAffliction = string;
/** Un acte de soin de l'infirmerie : un acte du corps, ou l'État que l'acte retire (`actesDeSoin`). */
export type IdDActeDeSoin = HealMode;
/** Une Faveur due au groupe (`favors`), par son `id`. */
export type IdDeFaveur = string;
/** Un préparatif du départ que le groupe prépare (`Jeu.preparation`) dont une unité au moins s'achète à son lieu, par son id
 *  (`idDuPreparatif`), ou tous (`TOUT`). MyEdO/game#5602 */
export type IdDePreparatif = string;
/** Une façon de prendre la route du départ que le groupe prépare (`modesDuDepart`) : son mode, et l'allure ou le bateau à lui qui la fait. MyEdO/game#6516 */
export type IdDeModeDuDepart = string;
/** Quelqu'un prêt à partir au lieu du groupe pour le poste qu'il cherche (`candidatsAuPoste`). MyEdO/game#5602 */
export type IdDeCandidat = string;
/** Une affiche de recrutement que lit le groupe (`affichesLues`), par sa compagnie et son poste. MyEdO/game#5602 */
export type IdDAffiche = string;
/** Une rumeur que le groupe cède à une compagnie de son lieu (`gestesDeRumeur`), par cette compagnie et son sujet. MyEdO/game#7128 */
export type IdDeRumeurACeder = string;
/** Une Activité du catalogue (`activities.json`) : d'interlude, de préparation ou Scène de bataille. */
export type IdDActivite = string;
/** Une table de sites (`sites.json`), par son id. Lustria 84 l.21 ; MyEdO/game#5274 */
export type IdDeTableDeSites = string;
/** Une rangée d'une table de sites (`sites.json`), par son id. Lustria 84 l.21-32 */
export type IdDeRangeeDeSite = string;
/** Une fouille qu'une rangée de la table des sites offre, par l'id de son Activité (`sites.json`). Lustria 84 l.44-51 */
export type IdDeFouille = string;
/** Un objet du catalogue (`trappings.json`). */
export type IdDObjetDuCatalogue = string;
/** Une sorte d'établissement du catalogue (`lieux-services.json`). */
export type IdDeSorteDEtablissement = string;
export type IdDeSorteDeContact = string;
/** La clé d'une cible désignée (`cleDeLaCible`). */
export type CleDeCible = string;
/** Un Niveau de Carrière du catalogue (`careerLevels.json`). */
export type IdDeNiveauDeCarriere = string;
/** La clé du nœud d'un établissement (`cleDuNoeud`), que son seul id ne désigne que dans son lieu. */
export type CleDEtablissement = string;
/** Une possession que le catalogue décrit : une créature (`creatures.json`) ou un véhicule (`vehicles.json`). */
export type IdDePossessionDuCatalogue = string;
/** Une Motivation du catalogue (`motivations.json`). LDB 06 l.115-127 */
export type IdDeMotivation = string;
/** Un générateur composé (`generateurs.json`). MyEdO/game#7489 */
export type IdDeGenerateur = string;
/** Un dieu du catalogue (`gods.json`). */
export type IdDeDieu = string;
/** Un Groupe du catalogue (`groups.json`). */
export type IdDeGroupe = string;
/** Un créancier que suggère une sorte d'établissement (`creanciers`, `lieux-services.json`), par son nom. ADE3 07 l.7 */
export type IdDeCreancier = string;
/** Une Compétence que peut servir l'atelier d'une Entreprise (`competencesDeLAtelier`), par sa clé (`refKey`). ADE3 11 l.19 */
export type IdDeCompetenceDAtelier = string;
/** Une Source de revenu d'une sorte d'établissement (`apporte.sources`, `lieux-services.json`). ADE3 06 l.40 */
export type IdDeSourceDeRevenu = string;
/** Un Atout, un Défaut (`qualitesDArtisanat`), une capacité magique (`capacitesMagiques`), une matière (`matieresDOuvrage`) ou une rune (`runesGravables`) qu'un ouvrage peut viser. */
export type IdDeQualiteDArtisanat = string;
/** Un ouvrage en cours d'un héros (`Combatant.ouvrages`), par son uid, ou un nouveau (`NOUVEAU_CHANTIER`). LDB 23 l.100 */
export type IdDeChantier = string;
/** Une option d'un ouvrage à DR fixe du catalogue (`activities.json › ouvrage.options`), par son groupe et son id
 *  (`cleDeLOption`). LSS 42 l.17-41, l.50-73 */
export type IdDOptionDOuvrage = string;
/** AA 48 l.57-65 */
export type IdDAtoutOptionnel = string;
/** Une défense dans une Compétence substituée (`FenetreDeDefense.substituees`). LDB 09 l.105, l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 */
export type IdDeDefenseSubstituee = `substituee:${string}`;
/** Un lieu que l'attaque en attente peut viser sur sa cible, Localisation d'un corps ou emplacement d'une coque
 *  (`lieuxVisables`). LDB 14 l.73 ; EDOC 047 l.5 */
export type IdDeLieuVisable = string;
/** Une apparence du catalogue (`apparences.json`), ou la forme propre d'un objet (`TrappingData.shape`). */
export type IdDApparence = string;
/** Un emplacement du corps (`garde-robe.json?kind=emplacement`). */
export type IdDEmplacementDuCorps = string;
/** Un Talent du catalogue (`talents.json`). */
export type IdDeTalent = string;
/** Un Trait du catalogue (`traits.json`). */
export type IdDeTrait = Id<'trait'>;
/** Une Carrière du catalogue (`careers.json`). */
export type IdDeCarriere = string;
/** Un Niveau de Carrière du catalogue (`careerLevels.json`), alternatif compris. #7492 */
export type IdDeNiveau = string;
/** Un plan de carrière du catalogue (`plans-de-carriere.json`). MyEdO/game#5849 */
export type IdDePlanDeCarriere = string;
/** Un emplacement de carrière d'un porteur d'avancement (`creneauxDuHeros`, `progressionDuHeros.ts`), par sa clé. */
export type IdDeCreneau = string;
/** Une Compétence ou un Talent du catalogue (`skills.json`, `talents.json`) : l'option d'un emplacement. */
export type IdDeCompetenceOuDeTalent = string;
/** Une Compétence ou une Caractéristique qu'un porteur d'avancement peut s'entraîner à acquérir (`entrainementOptions`), par sa
 *  clé (`cleDEntrainement`). */
export type IdDEntrainement = string;
/** Une Compétence dont l'actif se défend « Sur la défensive » (`competencesDeDefense`), par sa clé (`refKey`). */
export type IdDeCompetenceDeDefense = string;
/** La clé d'un Talent à apprendre hors carrière et de sa spécialisation (`cleDuTalentAApprendre`). LDB 23 l.66 */
export type IdDeTalentAApprendre = string;
/** Un travail sur un objet porté : le réparer, ou l'ajuster à son porteur, par sa clé (`cleDuTravail`, `engine/repair.ts`).
 *  ADE3 22 l.27 */
export type IdDeTravail = string;
/** Une voie du Test de groupe de l'étape courante de la séquence ouverte (`CascadeStep.voies`), par sa clé (`cleDuTeste`).
 *  LDB 12 l.195 ; EDOC 050 l.9 */
export type IdDeVoie = string;
/** Une offre nommée d'une entité de la scène courante (`ActionOfferte.id`, `actionsDe`). */
export type IdDActionDEntite = string;
/** Une échoppe du lieu où se tient une compagnie (`echoppesDuLieu`), par son `id`. MyEdO/game#5214 */
export type IdDEchoppeDuLieu = string;
/** Un établissement d'hébergement du lieu où se tient le groupe (`hebergementsDuLieu`), par son `id`. */
export type IdDHebergementDuLieu = string;
/** Un service du lieu où se tient le groupe (`servicesDuLieu`), port, marché et auberge dérivée compris, par son `id`. */
export type IdDeServiceDuLieu = string;
/** Une offre d'un service du lieu où se tient le groupe (`ResolvedPlaceService.offres`), par son `id`. */
export type IdDOffreDuService = string;
/** Un couchage de la nuit à régler (`couchagesDeLaNuit`). LDB 66 */
export type IdDeCouchage = string;
/** Une ligne de la table des facteurs environnementaux de la bataille de masse (`mass-battle.json › hazards`). ADE II 29 l.200 */
export type IdDAleaDeBataille = string;
/** Une Scène de la situation du Round de la bataille de masse (`MassBattleState.situation`). ADE II 29 l.7 */
export type IdDeSceneDeBataille = string;
/** Un poste de la bataille de masse où se poste un PJ (`postesDeBataille`, `massBattleFlow.ts`). ADE II 28 l.25, ADE II 29 l.7-9 */
export type IdDePosteDeBataille = string;
/** Un point d'intérêt du plan du lieu où se tient le groupe qui mène à une scène (`entreesDuLieu`, `lieuFlow.ts`). */
export type IdDePointDInteret = string;
/** Un jeu de taverne du catalogue (`tavern-games.json`). */
export type IdDeJeuDeTaverne = string;
/** LDB 77 l.7 */
export type IdDeProfilStandard = string;
/** Une route de la carte du monde (`MapRoute.id`). */
export type IdDeRoute = string;
/** Un mode de voyage du catalogue ou réservé (`travelModeSchema`). */
export type IdDeModeDeVoyage = string;
/** Un rôle d'équipage naval (`crew-roles.json`), ou le Repos (`BENCHED`). */
export type IdDeRoleABord = string;
/** Une station à bord (`stations.json`). */
export type IdDeStation = string;
/** Une pièce d'artillerie montée d'un combattant (`ShipPoste.item.uid`). */
export type IdDePoste = string;
/** Un poste de série d'un navire que le groupe a sous la main (`postesAArmer`). */
export type IdDePosteAArmer = string;
/** Un trait naval du catalogue (`naval-traits.json`) : Amélioration ou trait de navire. */
export type IdDeTraitNaval = string;
/** Le modèle d'une Embarcation de bord. MDG 56 l.69-79 */
export type IdDeVehicule = string;
/** La rangée d'un flux de jet à plusieurs jets ouvert, par l'id de son slot (`RollFlowHandlers.rangees`), ou d'un choix de
 *  fenêtre, par l'id de son héros (`CorpsDesChoix`). */
export type IdDeRangee = string;
/** Une Compétence du catalogue (`skills.json`). */
export type IdDeCompetence = string;
/** Une Manœuvre du catalogue (`maneuvers.json`). LDB 85 */
export type IdDeManoeuvre = string;
/** Une attaque que le combattant actif peut armer (`availableAttacks`, `effetsDeManoeuvre.ts`), par son `id`. */
export type IdDAttaque = string;
/** Ce que le combattant actif peut ranger dans un emplacement rapide (`garnituresDe`, `emplacementsRapides.ts`), par la clé de
 *  son entrée. */
export type IdDeGarniture = string;
/** Un objet que le décor d'une entité de la scène courante donne à ramasser, par sa clé (`entityPickables`,
 *  `effets/butin.ts`). */
export type IdDObjetRamassable = string;
/** Un stade qu'un indice du carnet a franchi (`ClueState.historique`), son stade courant compris. */
export type IdDeStadeDIndice = string;
/** Un Trait psychologique porté par un héros du groupe, par sa clé d'instance (`traitsPsyChoisissables`,
 *  `verdictsDInterlude/cibles.ts`). */
export type IdDeTraitPsyPorte = string;
/** LDB 85 l.100-118 ; CRB 115 l.334-354 */
export type IdDeDisciplineDeDressage = string;
/** Une classe de passage d'un véhicule à passage payant (`VehicleData.travel.classes`). */
export type IdDeClasseDePassage = string;
/** Une propulsion du catalogue, à la voile ou aux avirons d'un navire mixte (`ConduiteDuDepart.propulsion`). MDG 60 l.7-9 */
export type IdDePropulsion = string;
/** Une option d'une étape « choix » de la séquence ouverte, par sa clé (`CascadeStep.options`). */
export type IdDOptionDEtape = string;

/** Le nom en mots du joueur de l'élément d'un id (`null` : l'élément n'a pas de nom). */
type Nommer = (id: string) => string | null;

export type JeuDesDesignations = Jeu & Partial<CatalogueDeLaPartie>;

/** Une désignation : son nom en mots, les ids valides qu'elle lit dans l'état, et le nommage de ses éléments sur un
 *  état, ce qu'il lit de l'état bâti une fois par lecture, chaque id ne faisant que le consulter. */
export interface Designation {
  mot: string;
  lire: (s: JeuDesDesignations) => readonly string[];
  nom: (s: JeuDesDesignations) => Nommer;
}

const ids = (xs: readonly { id: string }[]): string[] => xs.map((x) => x.id);
const sansDoublon = (xs: readonly string[]): string[] => [...new Set(xs)];
/** Le nommage des éléments de `xs` par leur clé, indexés une fois : le premier élément d'une clé la nomme. */
const indexe = <T>(xs: readonly T[], cle: (x: T) => string, nommer: (x: T) => string | null): Nommer => {
  const parCle = new Map<string, T>();
  for (const x of xs) if (!parCle.has(cle(x))) parCle.set(cle(x), x);
  return (id) => {
    const x = parCle.get(id);
    return x === undefined ? null : nommer(x);
  };
};
/** Les emplacements du corps de la garde-robe. */
const emplacementsDuCorps = (s: JeuDesDesignations) => collectionDuCatalogue('gardeRobe', catalogueDu(s)).filter((l) => l.kind === 'emplacement');
/** Les échoppes des lieux où se tient chaque compagnie (`echoppesDuLieu`). MyEdO/game#5214 */
const echoppesDesCompagnies = (s: Jeu): ReturnType<typeof echoppesDuLieu> => s.compagnies.flatMap((c) => echoppesDuLieu(s, c.id));
/** Le nommage des éléments de `xs` par leur `label`. */
const parLabel = (xs: readonly { id: string; label?: string }[]): Nommer => indexe(xs, (x) => x.id, (x) => x.label ?? null);
const designationDeCollection = (cle: 'pregens' | 'spells' | 'petitsProdiges' | 'domains' | 'etats' | 'activities' | 'talents' | 'traits' | 'careers' | 'careerLevels' | 'plansDeCarriere' | 'skills' |
  'tavernGames' | 'stations' | 'navalTraits' | 'maneuvers' | 'massBattleHazards' | 'tablesDeSites' | 'lieuxServices' | 'contacts' | 'vehicles' | 'gods' | 'motivations' | 'generateurs' | 'groups' | 'affairesDeVille' | 'accords' | 'factions' | 'propulsions'): Pick<Designation, 'lire' | 'nom'> => ({
  lire: (s) => ids(collectionDuCatalogue(cle, catalogueDu(s))),
  nom: (s) => parLabel(collectionDuCatalogue(cle, catalogueDu(s))),
});
const nomDeLEntree = (cle: 'trappings' | 'seaShanties' | 'creatures' | 'qualities'): Designation['nom'] => (s) => {
  const cat = catalogueDu(s);
  return (id) => entreeDe(cle, id, cat)?.label ?? null;
};
const sansNom: Nommer = () => null;
const atoutsDeLattaque = (s: Jeu) => (fenetreDAttaque(s)?.choixDAtout?.options ?? []).flatMap((o) =>
  o.valeur === null ? [] : [{ id: o.valeur, label: o.libelle }]);
const defensesSubstituees = (s: Jeu) => (fenetreDeDefense(s)?.substituees ?? []).map((o) => ({ id: o.valeur, label: o.libelle }));
/** Les Ambitions de la partie (`ambitionsDeLaPartie`). */
const lesCibles = (s: JeuDesDesignations) => herosDeLInterlude(s).flatMap((h) => ciblesDesignables(s, h.id, natureDeCibleSchema.options))
  .map((c) => ({ id: cleDeLaCible(c.designee), label: c.nom }));
const lesAmbitions = (s: JeuDesDesignations) => [...ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).values()];

/** Les combattants ; hors combat, le groupe et les bêtes qui y agissent (`betesActrices`). VDM 12 l.151 */
const lesCombattants = (s: Jeu) => avecLaBataille(s, s.battle ? s.party : [...s.party, ...betesActrices(s)]);
/** Le nom de ce que teste une clé (`testeDeLaCle`), `null` quand le catalogue ignore sa Compétence. */
const nomDuTeste = (cat: Catalogue): Nommer => (cle) => {
  const teste = testeDeLaCle(cle);
  return 'skill' in teste && teste.skill && !entreeDe('skills', teste.skill.id, cat) ? null : libelleDuTeste(teste, cat);
};
/** Les porteurs des objets et des panoplies : les combattants, et hors combat la réserve de la compagnie du groupe
 *  (`herosHorsScene`). */
const lesPorteurs = (s: Jeu) => avecLaBataille(s, herosHorsScene(s));
const lesCiblesDeSort = (s: JeuDesDesignations) => [...lesCombattants(s), ...betesHorsRencontre(s), ...pnjsEnVue(s)];
const combattants = (s: Jeu): string[] => ids(lesCombattants(s));
const nomDeCombattant = (s: Jeu): Nommer => parLabel(lesCombattants(s));
/** Le nom d'une créature vaincue (`pendingVictory.defeated`) : celui de son groupe en vue s'il en a un, sinon celui de
 *  son groupe hors de vue, le nom neutre (#4017). */
const nomDuVaincu = (s: Jeu): Nommer => {
  const groupes = (s.pendingVictory?.defeated ?? []).flatMap((d) => (d.creatureId === undefined ? [] : [{ ...d, id: d.creatureId }]));
  return indexe([...groupes.filter((d) => d.enVue), ...groupes.filter((d) => !d.enVue)], (d) => d.id, (d) => d.nom);
};
const lesObjets = (s: Jeu) => [
  ...lesPorteurs(s).flatMap((c) => [...(c.items ?? []), ...(c.postes ?? []).flatMap((p) => p.ammo ?? [])]),
  ...s.possessions.flatMap(exemplairesDeLaPossession),
];
const lesPostes = (s: Jeu) => lesCombattants(s).flatMap((c) => c.postes ?? []);
const lesArmes = (s: Jeu) => lesPorteurs(s).flatMap((c) => c.weapons ?? []);
const lesPanoplies = (s: Jeu) => lesPorteurs(s).flatMap((c) => c.loadouts ?? []);
const lesEntites = (s: Jeu) => s.scene?.entities ?? [];
/** Les établissements des lieux de la carte de l'état (`MapPlace.services`). MyEdO/game#5474 */
const lesEtablissements = (s: Jeu) => (s.worldMap?.places ?? []).flatMap((p) => p.services ?? []);
const lesNoeudsDEtablissement = (s: Jeu) => (s.worldMap?.places ?? []).flatMap((p) => (p.services ?? []).map((sv) => ({ ...sv, id: cleDuNoeud({ lieu: p.id, etablissement: sv.id }) })));
const lesActionsDEntite = (s: Jeu) => (s.scene ? lesEntites(s).flatMap((e) => actionsDe(s.scene!, e, s)) : []);
const lesModesDeVoyage = () => Object.entries(travelModeLabels()).map(([id, label]) => ({ id, label }));
const lesEntrainements = (s: JeuDesDesignations) => {
  const cat = catalogueDu(s);
  return porteursDAvancement(s).flatMap((h) => entrainementOptions(h, cat));
};
/** Les ouvrages en cours des membres et des détenus du groupe. LDB 23 l.100 */
const lesChantiers = (s: JeuDesDesignations): OuvrageEnCours[] => membresEtDetenusDuGroupe(s).flatMap((h) => h.ouvrages ?? []);
/** Les options des ouvrages du catalogue (`travailAOptions`), nommées. LSS 42 l.17-41, l.50-73 ; VDM 75 l.238-255 */
const lesOptionsDOuvrage = (s: JeuDesDesignations): { cle: string; nom: string }[] => {
  const cat = catalogueDu(s);
  return collectionDuCatalogue('activities', cat).flatMap((def) => {
    const o = travailAOptions(def, cat);
    return o ? (o.options ?? []).flatMap((g) => g.valeurs.map((v) => ({ cle: cleDeLOption(g, v), nom: nomDeLOption(o, v, cat) }))) : [];
  });
};
/** Les créanciers que suggèrent les sortes d'établissement du catalogue. ADE3 07 l.7 */
const lesCreanciers = (s: JeuDesDesignations): string[] => sansDoublon(collectionDuCatalogue('lieuxServices', catalogueDu(s)).flatMap((sorte) => (sorte.creanciers ?? []).map((c) => c.nom)));
/** Les Compétences que peuvent servir les ateliers qu'ouvrent les niveaux des sortes d'établissement du catalogue.
 *  ADE3 11 l.19 */
const lesCompetencesDAtelier = (s: JeuDesDesignations): string[] => {
  const cat = catalogueDu(s);
  return sansDoublon(collectionDuCatalogue('lieuxServices', cat).flatMap((sorte) => (sorte.niveaux ?? []).flatMap((n) => competencesDeLAtelier(n.apporte?.atelier, cat).map((x) => refKey(x.id, x.spec)))));
};
/** Les Sources de revenu que déclarent les niveaux des sortes d'établissement du catalogue. ADE3 06 l.40 */
const lesSources = (s: JeuDesDesignations) => sourcesDuCatalogue(catalogueDu(s));
/** Les porteurs d'avancement (`IdDePorteurDAvancement`) : les membres et les détenus, puis leurs bêtes nées en Personnage que résout
 *  `porteurParId`. */
const porteursDAvancement = (s: JeuDesDesignations): Combatant[] => {
  const membres = membresEtDetenusDuGroupe(s);
  const maitres = new Set(ids(membres));
  return [...membres, ...s.possessions.flatMap((p) => (p.nature === 'bete' && estNeeEnPersonnage(p) && !p.destroyed && maitres.has(p.ownerId) ? porteurParId(s, p.uid) ?? [] : []))];
};
const nomDePossession = (s: Jeu): Nommer => indexe(s.possessions, (p) => p.uid, (p) => p.label ?? null);
const lignesDuButin = (s: Jeu) => [...(s.pendingLoot?.gear ?? []), ...(s.pendingVictory?.gear ?? [])];
const lesAttaques = (s: JeuDesDesignations) => {
  const actif = s.battle ? activeCombatant(s.battle) : undefined;
  return actif && s.battle ? availableAttacks(s.scene, actif, s.battle, catalogueDu(s)) : [];
};
const lesGarnitures = (s: JeuDesDesignations) => {
  const actif = s.battle && activeCombatant(s.battle);
  const porteurs = s.battle ? (actif ? [actif] : []) : membresEtDetenusDuGroupe(s);
  return [...new Map(porteurs.flatMap((h) => garnituresDe(s, h)).map((g) => [g.id, g])).values()];
};
const lesRamassables = (s: JeuDesDesignations) => {
  const cat = catalogueDu(s);
  const objetDe = objetDuNarratif(s.campaignNarratif, cat);
  return (s.scene?.entities ?? []).flatMap((e) => entityPickables(s.scene, e, s.flags, objetDe, s.objetsAuSol, cat));
};
const nomDArticle = (id: string): string | null => catalogEntryOf(id)?.label ?? null;
const lesTraitsPsyPortes = (s: Jeu) => s.party.flatMap(traitsPsyChoisissables);
const lesClassesDePassage = (): string[] => sansDoublon(travelVehicles().flatMap((v) => (vehicleTravel(v.id)?.classes ?? []).map((c) => c.id)));
const lesOptionsDEtape = (s: Jeu) => (s.pendingCascade?.participants ?? []).flatMap((st) => st.options ?? []);
/** Les gestes offerts du brouillon de la création en cours (`gestesOfferts`). #6048 */
const lesGestesDeCreation = (s: JeuDesDesignations) => (s.creation ? gestesOfferts(s.creation.brouillon, catalogueDu(s)) : []);
const FLUX_A_RANGEES = Object.keys(FLOW_VERBS) as FlowKey[];

const lesPatients = (s: JeuDesDesignations) => [...porteursDuGroupe(s), ...[porteurParId(s, roundOuvertAuxSoins(s.pendingCascade)?.patientId ?? '')].filter((c) => c !== undefined)];

/** Les désignations, par NOM d'alias. `mot` est un littéral : le générateur des
 *  verbes le lit au source. */
export const DESIGNATIONS = {
  IdDeCombattant: { mot: 'id de combattant', lire: combattants, nom: nomDeCombattant },
  IdDeHeros: { mot: 'id de héros', lire: (s) => ids(s.party), nom: (s) => parLabel(s.party) },
  IdDeMembre: { mot: 'id de membre', lire: (s) => ids(membresEtDetenusDuGroupe(s)), nom: (s) => parLabel(membresEtDetenusDuGroupe(s)) },
  IdDePorteurDAvancement: { mot: 'id de porteur d’avancement', lire: (s) => ids(porteursDAvancement(s)), nom: (s) => parLabel(porteursDAvancement(s)) },
  IdDePatient: { mot: 'id de patient', lire: (s) => sansDoublon(ids(lesPatients(s))), nom: (s) => parLabel(lesPatients(s)) },
  IdDeCibleDeSort: { mot: 'id de cible de sort', lire: (s) => ids(lesCiblesDeSort(s)), nom: (s) => parLabel(lesCiblesDeSort(s)) },
  IdDeHerosPlace: { mot: 'id de héros placé', lire: (s) => ids(herosPlaces(s)), nom: (s) => parLabel(herosPlaces(s)) },
  IdDeCompagnie: { mot: 'id de compagnie', lire: (s) => ids(s.compagnies), nom: (s) => parLabel(s.compagnies) },
  IdDeDeliberation: { mot: 'id de délibération', lire: (s) => sansDoublon(ids(lesDeliberations(s))), nom: (s) => parLabel(lesDeliberations(s)) },
  IdDeVoix: { mot: 'id de voix', lire: (s) => sansDoublon(ids(lesVoix(s))), nom: (s) => parLabel(lesVoix(s)) },
  IdDIssue: { mot: 'id d’issue', lire: (s) => sansDoublon(ids(lesIssues(s))), nom: (s) => parLabel(lesIssues(s)) },
  IdDeCaptif: { mot: 'id de captif', lire: (s) => ids(lesCaptifs(s)), nom: (s) => parLabel(lesCaptifs(s)) },
  IdDeChef: { mot: 'id de chef', lire: (s) => sansDoublon(ids(lesChefsEnJeu(s))), nom: (s) => parLabel(lesChefsEnJeu(s)) },
  IdDeSiege: { mot: 'id de siège', lire: (s) => sansDoublon(ids(lesSieges(s))), nom: (s) => parLabel(lesSieges(s)) },
  IdDAffaireDeVille: { mot: 'id d’affaire de ville', ...designationDeCollection('affairesDeVille') },
  IdDAccord: { mot: 'id d’accord', ...designationDeCollection('accords') },
  IdDeFaction: { mot: 'id de faction', ...designationDeCollection('factions') },
  IdDeProfil: { mot: 'id de profil', lire: (s) => Object.keys(s.profilsDeCompagnie), nom: (_s) => sansNom },
  IdDeLieu: { mot: 'id de lieu', lire: (s) => ids(s.worldMap?.places ?? []), nom: (s) => parLabel(s.worldMap?.places ?? []) },
  IdDeRegion: { mot: 'id de région', lire: (s) => ids(s.worldMap?.regions ?? []), nom: (s) => parLabel(s.worldMap?.regions ?? []) },
  IdDEtablissement: { mot: 'id d’établissement', lire: (s) => sansDoublon(ids(lesEtablissements(s))), nom: (s) => parLabel(lesEtablissements(s)) },
  CleDEtablissement: { mot: 'clé d’établissement', lire: (s) => ids(lesNoeudsDEtablissement(s)), nom: (s) => parLabel(lesNoeudsDEtablissement(s)) },
  IdDePorteur: {
    mot: 'id de porteur',
    lire: (s) => [...ids(herosHorsScene(s)), ...s.possessions.map((p) => p.uid)],
    nom: (s) => {
      const heros = parLabel(herosHorsScene(s));
      const possession = nomDePossession(s);
      return (id) => heros(id) ?? possession(id);
    },
  },
  IdDePossession: { mot: 'id de possession', lire: (s) => s.possessions.map((p) => p.uid), nom: nomDePossession },
  IdDuNavire: { mot: 'id du navire du groupe', lire: (s) => (s.vessel ? [s.vessel.uid] : []), nom: (s) => indexe(s.vessel ? [s.vessel] : [], (p) => p.uid, (v) => nomDuNavire(v, catalogueDu(s))) },
  IdDUsage: {
    mot: 'id d’usage',
    lire: (s) => { const objetDe = objetDuNarratif(s.campaignNarratif, catalogueDu(s)); return sansDoublon(lesObjets(s).flatMap((i) => usagesAuChoix(i, objetDe, catalogueDu(s)))); },
    nom: (s) => { const cat = catalogueDu(s); return (id) => libelleDeLUsage(id, cat); },
  },
  IdDObjet: { mot: 'id d’objet', lire: (s) => lesObjets(s).map((i) => i.uid), nom: (s) => indexe(lesObjets(s), (i) => i.uid, itemLabel) },
  IdDArme: { mot: 'id d’arme', lire: (s) => sansDoublon([...lesObjets(s).map((i) => i.uid), ...lesArmes(s).flatMap((w) => w.uid ?? [])]), nom: (s) => { const objet = indexe(lesObjets(s), (i) => i.uid, itemLabel), arme = new Map(lesArmes(s).map((w) => [w.uid, w.label])); return (id) => objet(id) ?? arme.get(id) ?? null; } },
  IdDEntiteDeScene: { mot: 'id d’entité de scène', lire: (s) => ids(s.scene?.entities ?? []), nom: (s) => parLabel(s.scene?.entities ?? []) },
  IdDuClic: {
    mot: 'id de combattant ou d’entité de scène',
    lire: (s) => (s.battle ? combattants(s) : ids(s.scene?.entities ?? [])),
    nom: (s) => (s.battle ? nomDeCombattant(s) : parLabel(s.scene?.entities ?? [])),
  },
  IdDeCombattantPromouvable: { mot: 'id de combattant promouvable', lire: actFirstIds, nom: nomDeCombattant },
  IdDeCombattantAPlacer: { mot: 'id de combattant à placer', lire: combattantsAPlacer, nom: nomDeCombattant },
  IdDuPredecesseur: { mot: 'id de combattant qui joue avant', lire: actAfterIds, nom: nomDeCombattant },
  IdDeSorteDePiege: { mot: 'id de sorte de piège', lire: (s) => ids(sortesAPoser(s)), nom: (s) => parLabel(sortesAPoser(s)) },
  IdDeTireurRapide: { mot: 'id de tireur rapide', lire: (s) => preemptShooterIds(() => s), nom: nomDeCombattant },
  IdDeChanson: { mot: 'id de chanson', lire: chansonsDuChanteur, nom: nomDeLEntree('seaShanties') },
  IdDeFormeConjuree: {
    mot: 'id de forme au choix',
    lire: (s) => ids(formesEnAttente(s)),
    nom: (s) => { const noms = new Map(formesEnAttente(s).map((f) => [f.id, nomDeLEntree(f.de)(s)(f.id)])); return (id) => noms.get(id) ?? null; },
  },
  IdDeChoixDeCibles: {
    mot: 'id de choix de cibles',
    lire: (s) => ids(choixDeCiblesEnAttente(s)),
    nom: (s) => parLabel(choixDeCiblesEnAttente(s)),
  },
  IdDOptionDuSort: {
    mot: 'id d’option du sort',
    lire: (s) => ids(optionsDuSortEnAttente(s)),
    nom: (s) => parLabel(optionsDuSortEnAttente(s)),
  },
  IdDeDomaineDuLancement: {
    mot: 'id de Domaine du lancement',
    lire: (s) => ids(domainesEnAttente(s)),
    nom: (s) => parLabel(domainesEnAttente(s)),
  },
  IdDeCapDePoussee: {
    mot: 'id de cap de poussée',
    lire: (s) => ids(capsDePousseeEnAttente(s)),
    nom: (s) => parLabel(capsDePousseeEnAttente(s)),
  },
  IdDOptionDeSurincantation: {
    mot: 'clé d’option de Surincantation',
    lire: (s) => optionsDeSurincantationEnAttente(s).flatMap((g) => g.options.map((o) => o.cle)),
    nom: (s) => indexe(optionsDeSurincantationEnAttente(s).flatMap((g) => g.options), (o) => o.cle, (o) => o.label),
  },
  IdDeChoixDePaie: { mot: 'id de choix de paie', lire: choixDePaieOuverts, nom: (s) => parLabel(jaugeDuMoral(catalogueDu(s)).facteurs) },
  IdDeCreatureADepecer: { mot: 'id de créature à dépecer', lire: creaturesADepecer, nom: nomDuVaincu },
  IdDuCoupleMonte: { mot: 'id du couple monté', lire: idsDuCoupleMonte, nom: nomDeCombattant },
  IdDActiviteEnMer: { mot: 'id d’Activité en mer', lire: (s) => ids(seaActivitiesCatalog(undefined, catalogueDu(s))), nom: (s) => parLabel(seaActivitiesCatalog(undefined, catalogueDu(s))) },
  IdDeReponseDeDialogue: { mot: 'id de réponse de dialogue', lire: (s) => ids(reponsesDuNoeud(s)), nom: (s) => parLabel(reponsesDuNoeud(s)) },
  IdDeGesteDeCreation: { mot: 'id de geste de création', lire: (s) => lesGestesDeCreation(s).map((g) => g.cle), nom: (_s) => sansNom },
  IdDePlaieDeLOperation: {
    mot: 'id de plaie de l’opération',
    lire: (s) => plaiesDeLOperation(s).map((p) => p.uid),
    nom: (s) => indexe(plaiesDeLOperation(s), (p) => p.uid, (p) => p.label),
  },
  IdDePorte: { mot: 'id de porte', lire: (s) => ids(portesDuMobile(s)), nom: (_s) => sansNom },
  IdDePretire: { mot: 'id de pré-tiré', ...designationDeCollection('pregens') },
  IdDIntention: {
    mot: 'id d’intention',
    lire: (s) => ids((catalogueDu(s)[fichierActions] ?? []).filter((a) => a.run === 'armerLIntention')),
    nom: (s) => parLabel(catalogueDu(s)[fichierActions] ?? []),
  },
  IdDIntimidation: {
    mot: 'id d’intimidation',
    lire: (s) => ids((catalogueDu(s)[fichierActions] ?? []).filter((a) => a.run === 'tenterDIntimider')),
    nom: (s) => parLabel(catalogueDu(s)[fichierActions] ?? []),
  },
  IdDuCoupDAvantage: {
    mot: 'id de coup payé en Avantage',
    lire: (s) => ids((catalogueDu(s)[fichierActions] ?? []).filter((a) => a.run === 'tenterUnCoup')),
    nom: (s) => parLabel(catalogueDu(s)[fichierActions] ?? []),
  },
  IdDeRuse: {
    mot: 'id de ruse',
    lire: (s) => ids((catalogueDu(s)[fichierActions] ?? []).filter((a) => a.run === 'tenterUneRuse')),
    nom: (s) => parLabel(catalogueDu(s)[fichierActions] ?? []),
  },
  IdDArticle: { mot: 'id d’article', lire: (s) => [...ids(s.merchant?.stock ?? []), ...(s.interlude ? herosDeLInterlude(s).flatMap((h) => ids(articlesACommander(h, catalogueDu(s)))) : []), ...s.party.flatMap((h) => ids(objetsPrevus(h, catalogueDu(s))))], nom: (_s) => nomDArticle },
  IdDArticleAAcheter: {
    mot: 'id d’article à acheter',
    lire: (s) => s.merchant ? ids(lignesDAchat(s, s.merchant)) : [],
    nom: (_s) => nomDArticle,
  },
  IdDeLigneDeButin: { mot: 'id de ligne de butin', lire: (s) => lignesDuButin(s).map((g) => g.uid), nom: (s) => indexe(lignesDuButin(s), (g) => g.uid, (g) => g.label) },
  IdDeLigneDeRepartition: {
    mot: 'id de ligne de répartition',
    lire: (s) => (s.merchant?.pendingDistribution ?? []).map((d) => d.uid),
    nom: (s) => indexe(s.merchant?.pendingDistribution ?? [], (d) => d.uid, libelleDeLaRepartition),
  },
  IdDePorteurDeCargaison: { mot: 'id de porteur de cargaison', lire: (s) => ids(bulkCarriers(s)), nom: (s) => parLabel(bulkCarriers(s)) },
  IdDeCargaison: {
    mot: 'id de cargaison',
    lire: (s) => bulkCarriers(s).flatMap((c) => c.cargo.map((l) => l.uid)),
    nom: (s) => {
      const cat = catalogueDu(s);
      return indexe(bulkCarriers(s).flatMap((c) => c.cargo), (l) => l.uid, (l) => findCargoById(l.cargoId, cat)?.label ?? null);
    },
  },
  IdDOffreDeCargaison: {
    mot: 'id d’offre de cargaison',
    lire: (s) => offresDeCargaison(s).map((o) => o.id),
    nom: (s) => indexe(offresDeCargaison(s), (o) => o.id, (o) => o.label),
  },
  IdDeDepot: {
    mot: 'id de dépôt',
    lire: (s) => s.bank.map((d) => d.uid),
    nom: (s) => indexe(
      s.bank.map((d) => ({ d, nom: nomEnVue(s, d.heroId) })),
      ({ d }) => d.uid,
      ({ d, nom }) => libelleDuDepot(presentationDuDepot(d, nom)),
    ),
  },
  IdDeSort: { mot: 'id de sort', ...designationDeCollection('spells') },
  IdDeDomaine: { mot: 'id de Domaine', ...designationDeCollection('domains') },
  IdDePetitProdige: { mot: 'id de petit prodige', ...designationDeCollection('petitsProdiges') },
  IdDeSortAApprendre: {
    mot: 'clé de sort à apprendre',
    lire: (s) => sansDoublon([...ids(collectionDuCatalogue('spells', catalogueDu(s))), ...porteursDAvancement(s).flatMap((h) => learnableSpells(h, catalogueDu(s), maitreDuPorteur(s, h.id)).map(cleDuSortAApprendre))]),
    nom: (s) => { const cat = catalogueDu(s); return (cle) => { const ref = parseRefKey(cle); return entreeDe('spells', ref.id, cat) ? refLabel('spells', ref, undefined, cat) : null; }; },
  },
  IdDePanoplie: { mot: 'id de panoplie', lire: (s) => sansDoublon(ids(lesPanoplies(s))), nom: (s) => parLabel(lesPanoplies(s)) },
  IdDeCondition: { mot: 'id d’État', ...designationDeCollection('etats') },
  IdDeGesteOffert: {
    mot: 'id de geste offert',
    lire: (s) => sansDoublon(lesCombattants(s).flatMap((c) => ids(gestesAuGreDe(s, c, catalogueDu(s))))),
    nom: (s) => parLabel(lesCombattants(s).flatMap((c) => gestesAuGreDe(s, c, catalogueDu(s))).map((r) => ({ id: r.id, label: r.effet.label }))),
  },
  IdDeRuneDormante: {
    mot: 'id de rune à réveiller',
    lire: (s) => sansDoublon(lesCombattants(s).flatMap((c) => runesDormantesDe(c).map((r) => r.rune))),
    nom: nomDeLEntree('qualities'),
  },
  IdDAffliction: {
    mot: 'id d’État ou de Critique de coque',
    lire: (s) => [...ids(collectionDuCatalogue('etats', catalogueDu(s))), ...sansDoublon(lesCombattants(s).flatMap((c) => critiquesReparables(c, catalogueDu(s))))],
    nom: (s) => parLabel([...collectionDuCatalogue('etats', catalogueDu(s)), ...lesCombattants(s).flatMap((c) => critiquesReparables(c, catalogueDu(s)))
      .map((id) => ({ id, label: entreeDuCritiqueDeNavire(id, catalogueDu(s)).entree.label }))]),
  },
  IdDActeDeSoin: {
    mot: 'id d’acte de soin',
    lire: (s) => actesDeSoinOfferts(catalogueDu(s)),
    nom: (s) => {
      const cat = catalogueDu(s);
      return (id) => {
        const acte = actesDeSoin(cat).find((a) => a === id);
        return acte === undefined ? null : libelleDeLActe(acte, cat);
      };
    },
  },
  IdDeFaveur: { mot: 'id de Faveur', lire: (s) => ids(s.favors), nom: (_s) => sansNom },
  IdDePreparatif: {
    mot: 'id de préparatif', lire: (s) => idsAAcheter({ ...s, catalogue: catalogueDu(s) }),
    nom: (s) => indexe(preparatifsAAcheter({ ...s, catalogue: catalogueDu(s) }), (p) => p.id, (p) => p.objets[0] ?? null),
  },
  IdDeModeDuDepart: {
    mot: 'id de mode du départ', lire: (s) => ids(modesDuDepart({ ...s, catalogue: catalogueDu(s) })),
    nom: (s) => indexe(modesDuDepart({ ...s, catalogue: catalogueDu(s) }), (m) => m.id, (m) => m.mode.nom),
  },
  IdDAffiche: {
    mot: 'id d’affiche', lire: (s) => ids(affichesLues(s)),
    nom: (s) => indexe(affichesLues(s), (a) => a.id, (a) => a.compagnie),
  },
  IdDeRumeurACeder: {
    mot: 'id de rumeur à céder', lire: (s) => rumeursACeder({ ...s, catalogue: catalogueDu(s) }).map((g) => g.valeur),
    nom: (s) => indexe(rumeursACeder({ ...s, catalogue: catalogueDu(s) }), (g) => g.valeur, (g) => compagnieParId(s, g.compagnie)?.label ?? null),
  },
  IdDeCandidat: {
    mot: 'id de candidat', lire: (s) => ids(candidatsDuDepart({ ...s, catalogue: catalogueDu(s) })),
    nom: (s) => indexe(candidatsDuDepart({ ...s, catalogue: catalogueDu(s) }), (c) => c.id, (c) => c.heros.label),
  },
  IdDActivite: { mot: 'id d’Activité', ...designationDeCollection('activities') },
  IdDeRangeeDeSite: {
    mot: 'id de rangée de site',
    lire: (s) => rangeesDesSites(catalogueDu(s)).map(({ rangee }) => rangee.id),
    nom: (s) => parLabel(rangeesDesSites(catalogueDu(s)).map(({ rangee }) => rangee)),
  },
  IdDeTableDeSites: { mot: 'id de table de sites', ...designationDeCollection('tablesDeSites') },
  IdDeFouille: {
    mot: 'id de fouille',
    lire: (s) => sansDoublon(rangeesDesSites(catalogueDu(s)).flatMap(({ rangee }) => rangee.fouilles)),
    nom: (s) => parLabel(collectionDuCatalogue('activities', catalogueDu(s))),
  },
  IdDeSorteDEtablissement: { mot: 'id de sorte d’établissement', ...designationDeCollection('lieuxServices') },
  IdDeSorteDeContact: { mot: 'id de sorte de Contact', ...designationDeCollection('contacts') },
  CleDeCible: { mot: 'clé de cible', lire: (s) => sansDoublon(ids(lesCibles(s))), nom: (s) => parLabel(lesCibles(s)) },
  IdDeNiveauDeCarriere: { mot: 'id de Niveau de Carrière', ...designationDeCollection('careerLevels') },
  IdDePossessionDuCatalogue: {
    mot: 'id de possession du catalogue',
    lire: (s) => [...ids(collectionDuCatalogue('creatures', catalogueDu(s))), ...ids(collectionDuCatalogue('vehicles', catalogueDu(s)))],
    nom: (s) => { const cat = catalogueDu(s); return (id) => (entreeDe('creatures', id, cat) ?? entreeDe('vehicles', id, cat))?.label ?? null; },
  },
  IdDeMotivation: { mot: 'id de Motivation', ...designationDeCollection('motivations') },
  IdDeGenerateur: { mot: 'id de générateur', ...designationDeCollection('generateurs') },
  IdDeDieu: { mot: 'id de dieu', ...designationDeCollection('gods') },
  IdDeGroupe: { mot: 'id de groupe', ...designationDeCollection('groups') },
  IdDeCreancier: { mot: 'nom de créancier', lire: lesCreanciers, nom: (s) => { const creanciers = lesCreanciers(s); return (id) => (creanciers.includes(id) ? id : null); } },
  IdDeCompetenceDAtelier: {
    mot: 'clé de Compétence d’atelier',
    lire: lesCompetencesDAtelier,
    nom: (s) => {
      const cat = catalogueDu(s);
      return nomDuTeste(cat);
    },
  },
  IdDeSourceDeRevenu: { mot: 'id de Source de revenu', lire: (s) => sansDoublon(ids(lesSources(s))), nom: (s) => parLabel(lesSources(s)) },
  IdDObjetDuCatalogue: {
    mot: 'id d’objet du catalogue',
    lire: (s) => ids(trappingsInstanciables(catalogueDu(s))),
    nom: nomDeLEntree('trappings'),
  },
  IdDeQualiteDArtisanat: {
    mot: 'id de qualité d’Artisanat',
    lire: (s) => {
      const { atouts, defauts } = qualitesDArtisanat(catalogueDu(s));
      return [...atouts, ...defauts, ...capacitesMagiques(catalogueDu(s)), ...matieresDOuvrage(catalogueDu(s)), ...runesGravables(catalogueDu(s))];
    },
    nom: (_s) => sansNom,
  },
  IdDeChantier: {
    mot: 'id d’ouvrage en cours',
    lire: (s) => [NOUVEAU_CHANTIER, ...lesChantiers(s).map((o) => o.uid)],
    nom: (s) => {
      const cat = catalogueDu(s);
      const ouvrage = indexe(lesChantiers(s), (o) => o.uid, (o) => nomDeLOuvrage(o, cat));
      return (uid) => (uid === NOUVEAU_CHANTIER ? t('valeur.chantier.nouveau') : ouvrage(uid));
    },
  },
  IdDOptionDOuvrage: {
    mot: 'option d’ouvrage',
    lire: (s) => sansDoublon(lesOptionsDOuvrage(s).map((x) => x.cle)),
    nom: (s) => indexe(lesOptionsDOuvrage(s), (x) => x.cle, (x) => x.nom),
  },
  IdDAtoutOptionnel: { mot: 'id d’Atout au choix', lire: (s) => ids(atoutsDeLattaque(s)), nom: (s) => parLabel(atoutsDeLattaque(s)) },
  IdDeDefenseSubstituee: { mot: 'défense substituée offerte', lire: (s) => ids(defensesSubstituees(s)), nom: (s) => parLabel(defensesSubstituees(s)) },
  IdDeLieuVisable: { mot: 'id de lieu visable', lire: (s) => ids(lieuxDeLattaque(s)), nom: (s) => parLabel(lieuxDeLattaque(s)) },
  IdDApparence: {
    mot: 'id d’apparence',
    lire: (s) => {
      const cat = catalogueDu(s);
      return sansDoublon([...ids(collectionDuCatalogue('apparences', cat)), ...trappingsInstanciables(cat).flatMap((t) => (t.shape ? [t.shape.id] : []))]);
    },
    nom: (s) => parLabel(collectionDuCatalogue('apparences', catalogueDu(s))),
  },
  IdDEmplacementDuCorps: { mot: 'id d’emplacement du corps', lire: (s) => ids(emplacementsDuCorps(s)), nom: (s) => parLabel(emplacementsDuCorps(s)) },
  IdDeTalent: { mot: 'id de Talent', ...designationDeCollection('talents') },
  IdDeTrait: { mot: 'id de Trait', ...designationDeCollection('traits') },
  IdDeCarriere: { mot: 'id de Carrière', ...designationDeCollection('careers') },
  IdDeNiveau: { mot: 'id de Niveau de Carrière', ...designationDeCollection('careerLevels') },
  IdDePlanDeCarriere: { mot: 'id de plan de carrière', ...designationDeCollection('plansDeCarriere') },
  IdDeCreneau: { mot: 'id d’emplacement de carrière', lire: (s) => sansDoublon(porteursDAvancement(s).flatMap((h) => creneauxDuHeros(h, catalogueDu(s)))), nom: (_s) => sansNom },
  IdDeCompetenceOuDeTalent: {
    mot: 'id de Compétence ou de Talent',
    lire: (s) => {
      const cat = catalogueDu(s);
      return sansDoublon([...ids(collectionDuCatalogue('skills', cat)), ...ids(collectionDuCatalogue('talents', cat))]);
    },
    nom: (s) => {
      const cat = catalogueDu(s);
      const competence = parLabel(collectionDuCatalogue('skills', cat));
      const talent = parLabel(collectionDuCatalogue('talents', cat));
      return (id) => competence(id) ?? talent(id);
    },
  },
  IdDeTalentAApprendre: {
    mot: 'Talent à apprendre',
    lire: (s) => {
      const cat = catalogueDu(s);
      return collectionDuCatalogue('talents', cat).flatMap((t) => specsAApprendre(t, cat).map((spec) => cleDuTalentAApprendre({ id: t.id, spec })));
    },
    nom: (s) => {
      const cat = catalogueDu(s);
      return (cle) => { const ref = parseRefKey(cle); return entreeDe('talents', ref.id, cat) ? refLabel('talents', ref, undefined, cat) : null; };
    },
  },
  IdDEntrainement: {
    mot: 'id d’Entraînement',
    lire: (s) => sansDoublon(lesEntrainements(s).map(cleDEntrainement)),
    nom: (s) => {
      const cat = catalogueDu(s);
      return nomDuTeste(cat);
    },
  },
  IdDeTravail: {
    mot: 'id de travail',
    lire: (s) => lesObjets(s).flatMap((i) => [cleDuTravail(i.uid, false), ...(i.kind === 'armor' ? [cleDuTravail(i.uid, true)] : [])]),
    nom: (s) => {
      const objet = indexe(lesObjets(s), (i) => i.uid, itemLabel);
      return (cle) => {
        const { id, spec } = parseRefKey(cle);
        const nom = objet(id);
        return nom === null || spec === undefined ? nom : t('ajustement.titre', { objet: nom });
      };
    },
  },
  IdDeVoie: {
    mot: 'id de voie de Test',
    lire: (s) => {
      const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
      return sansDoublon([etape, ...(etape?.participants ?? [])].flatMap((porteur) => Object.keys(porteur?.voies ?? {})));
    },
    nom: (s) => {
      const cat = catalogueDu(s);
      return nomDuTeste(cat);
    },
  },
  IdDActionDEntite: { mot: 'id d’offre d’entité', lire: (s) => sansDoublon(ids(lesActionsDEntite(s))), nom: (s) => parLabel(lesActionsDEntite(s)) },
  IdDEchoppeDuLieu: { mot: 'id d’échoppe du lieu', lire: (s) => sansDoublon(ids(echoppesDesCompagnies(s))), nom: (s) => parLabel(echoppesDesCompagnies(s)) },
  IdDHebergementDuLieu: { mot: 'id d’hébergement du lieu', lire: (s) => ids(hebergementsDuLieu(s)), nom: (s) => parLabel(hebergementsDuLieu(s)) },
  IdDeServiceDuLieu: { mot: 'id de service du lieu', lire: (s) => ids(servicesDuLieu(s)), nom: (s) => parLabel(servicesDuLieu(s)) },
  IdDOffreDuService: {
    mot: 'id d’offre de service du lieu',
    lire: (s) => sansDoublon(servicesDuLieu(s).flatMap((svc) => ids(svc.offres))),
    nom: (s) => indexe(servicesDuLieu(s).flatMap((svc) => svc.offres), (o) => o.id, libelleDAction),
  },
  IdDeCouchage: {
    mot: 'id de couchage',
    lire: (s) => (s.pendingRest ? ids(couchagesDeLaNuit(s.pendingRest, s.party)) : []),
    nom: (s) => {
      const couchages = s.pendingRest ? indexe(couchagesDeLaNuit(s.pendingRest, s.party), (c) => c.id, (c) => c.libelle) : sansNom;
      return (id) => couchages(id) ?? libelleDuLitteral(id, 'couchage');
    },
  },
  IdDAleaDeBataille: { mot: 'id d’aléa de bataille', ...designationDeCollection('massBattleHazards') },
  IdDeSceneDeBataille: {
    mot: 'id de Scène de bataille',
    lire: (s) => s.massBattle?.situation ?? [],
    nom: (s) => {
      const cat = catalogueDu(s);
      return (id) => battleSceneById(id, cat)?.label ?? null;
    },
  },
  IdDePosteDeBataille: {
    mot: 'id de poste de bataille',
    lire: (s) => (s.massBattle ? ids(postesDeBataille(s.massBattle, catalogueDu(s))) : []),
    nom: (s) => parLabel(collectionDuCatalogue('activities', catalogueDu(s))),
  },
  IdDePointDInteret: { mot: 'id de point d’intérêt du lieu', lire: (s) => ids(entreesDuLieu(s)), nom: (s) => parLabel(entreesDuLieu(s)) },
  IdDeJeuDeTaverne: { mot: 'id de jeu de taverne', ...designationDeCollection('tavernGames') },
  IdDeProfilStandard: {
    mot: 'id de profil standard',
    lire: (s) => profilsStandardDe(collectionDuCatalogue('species', catalogueDu(s))),
    nom: nomDeLEntree('creatures'),
  },
  IdDeRoute: { mot: 'id de route', lire: (s) => ids(s.worldMap?.routes ?? []), nom: (s) => parLabel(s.worldMap?.routes ?? []) },
  IdDeModeDeVoyage: { mot: 'id de mode de voyage', lire: () => ids(lesModesDeVoyage()), nom: (_s) => parLabel(lesModesDeVoyage()) },
  IdDeRoleABord: {
    mot: 'id de rôle à bord',
    lire: (s) => [...ids(collectionDuCatalogue('crewRoles', catalogueDu(s))), BENCHED],
    nom: (s) => parLabel(collectionDuCatalogue('crewRoles', catalogueDu(s))),
  },
  IdDeStation: { mot: 'id de station', ...designationDeCollection('stations') },
  IdDePoste: { mot: 'id de poste', lire: (s) => lesPostes(s).map((p) => p.item.uid), nom: (s) => indexe(lesPostes(s), (p) => p.item.uid, (p) => itemLabel(p.item)) },
  IdDePosteAArmer: { mot: 'id de poste à armer', lire: (s) => postesAArmer(s, catalogueDu(s)).map((p) => p.piece.item.uid), nom: (s) => indexe(postesAArmer(s, catalogueDu(s)), (p) => p.piece.item.uid, (p) => itemLabel(p.piece.item)) },
  IdDeTraitNaval: { mot: 'id de trait naval', ...designationDeCollection('navalTraits') },
  IdDeVehicule: { mot: 'id de véhicule', ...designationDeCollection('vehicles') },
  IdDeRangee: { mot: 'id de rangée', lire: (s) => sansDoublon([...FLUX_A_RANGEES.flatMap((flux) => FLOWS[flux].rangees(() => s)), ...ids(herosDeLInterlude(s))]), nom: (s) => parLabel([...lesCombattants(s), ...herosDeLInterlude(s)]) },
  IdDeCompetence: { mot: 'id de Compétence', ...designationDeCollection('skills') },
  IdDeCompetenceDeDefense: {
    mot: 'clé de Compétence de défense', lire: clesDeDefenseDeLActif, nom: (s) => { const cat = catalogueDu(s); return (cle) => { const ref = parseRefKey(cle); return entreeDe('skills', ref.id, cat) ? refLabel('skills', ref, undefined, cat) : null; }; },
  },
  IdDeManoeuvre: { mot: 'id de Manœuvre', ...designationDeCollection('maneuvers') },
  IdDeGarniture: { mot: 'id de garniture', lire: (s) => ids(lesGarnitures(s)), nom: (s) => parLabel(lesGarnitures(s)) },
  IdDAttaque: { mot: 'id d’attaque', lire: (s) => ids(lesAttaques(s)), nom: (s) => parLabel(lesAttaques(s)) },
  IdDObjetRamassable: {
    mot: 'id d’objet à ramasser',
    lire: (s) => lesRamassables(s).map((p) => p.key),
    nom: (s) => indexe(lesRamassables(s), (p) => p.key, (p) => p.label),
  },
  IdDeStadeDIndice: {
    mot: 'id de stade d’indice',
    lire: (s) => sansDoublon(Object.values(s.clues).flatMap((c) => [c.stadeCourant, ...c.historique.map((h) => h.stade)])),
    nom: (_s) => sansNom,
  },
  IdDeDisciplineDeDressage: { mot: 'id de discipline de dressage', lire: (s) => ids(disciplinesDeDressage(catalogueDu(s))), nom: (s) => parLabel(disciplinesDeDressage(catalogueDu(s))) },
  IdDeTraitPsyPorte: {
    mot: 'id de Trait psychologique porté',
    lire: (s) => sansDoublon(lesTraitsPsyPortes(s).map((x) => x.cle)),
    nom: (s) => {
      const cat = catalogueDu(s);
      return indexe(lesTraitsPsyPortes(s), (x) => x.cle, (x) => libelleDePsy(x.trait.type, x.trait.cible, undefined, cat));
    },
  },
  IdDePropulsion: { mot: 'id de propulsion', ...designationDeCollection('propulsions') },
  IdDeClasseDePassage: { mot: 'id de classe de passage', lire: lesClassesDePassage, nom: (_s) => sansNom },
  IdDOptionDEtape: {
    mot: 'id d’option d’étape',
    lire: (s) => sansDoublon(lesOptionsDEtape(s).map((o) => o.key)),
    nom: (s) => indexe(lesOptionsDEtape(s), (o) => o.key, (o) => o.label),
  },
  IdDObjectif: { mot: 'id d’objectif', lire: (s) => objectifsDeLaPartie(s.objectives).map((o) => o.id), nom: (s) => indexe(objectifsDeLaPartie(s.objectives), (o) => o.id, (o) => o.titre) },
  IdDIndice: { mot: 'id d’indice', lire: (s) => Object.keys(s.clues), nom: (s) => indexe(s.campaignNarratif?.indices ?? [], (i) => i.id, (i) => i.titre) },
  IdDOrigine: { mot: 'id d’origine', lire: (s) => (s.campaignNarratif?.origines ?? []).map((o) => o.id), nom: (s) => indexe(s.campaignNarratif?.origines ?? [], (o) => o.id, (o) => o.titre) },
  IdDAmbition: { mot: 'id d’Ambition', lire: (s) => lesAmbitions(s).map((a) => a.id), nom: (s) => indexe(lesAmbitions(s), (a) => a.id, (a) => a.titre) },
  IdDEtapeDAmbition: {
    mot: 'id d’étape d’Ambition',
    lire: (s) => lesAmbitions(s).flatMap((a) => a.etapes.map((e) => e.id)),
    nom: (s) => indexe(lesAmbitions(s).flatMap((a) => a.etapes), (e) => e.id, (e) => e.desc ?? e.id),
  },
  IdDeSorteDAmbition: { mot: 'id de sorte d’Ambition', lire: (s) => ids(collectionDuCatalogue('sortesDAmbition', catalogueDu(s))), nom: (s) => parLabel(collectionDuCatalogue('sortesDAmbition', catalogueDu(s))) },
} satisfies Record<string, Designation>;
