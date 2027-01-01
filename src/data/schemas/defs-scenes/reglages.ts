/**
 * LES RÉGLAGES D'UNE CAMPAGNE (`projets/<jeu>/reglages.json`, MyEdO/game#5215) : son tour, ses scénarios de bataille, ses niveaux de difficulté,
 * son ouverture et son guide. Une seule forme pour tous les jeux, lue par `reglagesDuJeu` (`src/hote/jeuDeCampagne.ts`). Module de FORME, sans `file` :
 * chaque projet a le sien.
 */
import { z } from 'zod';
import { CADENCE_MODES } from '../../../engine/cadence';
import { caractereDeChefSchema } from '../grammaire/jauge';
import { conduiteSchema } from '../grammaire/campagne';
import { reglageDuCoffreSchema } from '../grammaire/coffre';
import { listeCle } from '../grammaire/collection-cle';
import { conditionSchema } from '../grammaire/mecanique/conditions';
import { metaDesChamps, nommerChamps } from '../grammaire/meta';
import { idDe, recordDIds, refs, ref } from '../grammaire/ref';
import { sexeSchema } from '../grammaire/valeurs/apparence';
import { offreDiteSchema } from '../grammaire/repriseDeDialogue';
import { dureeEnJoursSchema } from '../grammaire/valeurs/durees';
import { enumNomme, exposureLevelSchema } from '../grammaire/valeurs/enums';
import { termeDeBaremeSchema } from '../grammaire/valeurs/formules';
import { moneySchema } from '../grammaire/valeurs/monnaie';
import { lotDObjetSchema } from '../grammaire/valeurs/objets';
import { annonceDEvenementSchema } from '../grammaire/evenementDeRound';
import { idDeLieuSchema } from '../grammaire/lieu';
import { sceneFlowSchema, type Flow } from './effets';
import type { GameOp } from '../grammaire/mecanique/typesDesOps';
import { DE_SCENE } from '../grammaire/mecanique/declarationsRecursives';
import { opsExecutees } from '../grammaire/mecanique/opsExecutees';

const oui = z.literal(true);
/** L'Effet d'un document de scène, sous le type que joue le noyau. */
const flowDuNoyau = sceneFlowSchema as unknown as z.ZodType<Flow>;
const texte = z.string().min(1);
const compte = z.int().min(1);
/** L'id d'un objet du catalogue de la partie. */
const objet = idDe('trapping', undefined, { nue: true });

/** Un nombre à tirer, du plus petit au plus grand compris. */
const fourchetteSchema = z.tuple([z.int().min(0), z.int().min(0)]).refine(([min, max]) => min <= max, 'fourchette à l’envers').readonly();

/** Où en est le lieu d'une rencontre : une menace l'occupe (`gardee`, `menaceDe`), une bande y rentre le défendre (`rentre`, `estRentreeDefendre`), quelqu'un le tient (`tenu`), personne
 *  (`libre`), ou elle est sur une route (`chemin`). */
export const situationDeBatailleSchema = enumNomme({ gardee: 'gardé par une menace', rentre: 'défendu au retour', tenu: 'tenu', libre: 'libre', chemin: 'en chemin' });

/** La fin d'un scénario, en plus de l'élimination et de la déroute : `bords`, un camp gagne quand `count` de ses membres
 *  debout sont au bord à atteindre (`bordsDuDeploiement`) : chaque attaquant à celui du défenseur, ou chaque camp à celui d'en face (`pour`) ; `lieux`, à la fin du Round
 *  `auRound`, gagne le camp qui tient le plus de lieux du plateau (`lieuxDuPlateau`), un seul tiré au sort ou tous
 *  (`combien`), le défenseur à égalité ; `rapporter`, le camp dont un porteur d'un objet du scénario est à son propre bord ;
 *  `butin`, à la fin du Round `auRound`, le camp qui porte le plus d'objets du scénario, le défenseur à égalité ; `ramener`, le camp
 *  qui mène à son propre bord la personne du scénario. */
export const finDeScenarioSchema = z.discriminatedUnion('genre', [
  nommerChamps(z.strictObject({ genre: z.literal('bords'), pour: z.enum(['attaquant', 'tous']), count: compte }), { genre: { label: 'genre' }, pour: { label: 'pour qui' }, count: { label: 'nombre' } }),
  nommerChamps(z.strictObject({ genre: z.literal('lieux'), combien: z.enum(['un', 'tous']), auRound: compte }), { genre: { label: 'genre' }, combien: { label: 'combien de lieux' }, auRound: { label: 'au Round' } }),
  nommerChamps(z.strictObject({ genre: z.literal('rapporter') }), { genre: { label: 'genre' } }),
  nommerChamps(z.strictObject({ genre: z.literal('butin'), auRound: compte }), { genre: { label: 'genre' }, auRound: { label: 'au Round' } }),
  nommerChamps(z.strictObject({ genre: z.literal('ramener') }), { genre: { label: 'genre' } }),
]);

/** Des exemplaires d'un objet, en nombre à tirer. */
const lotTireSchema = lotDObjetSchema(objet, fourchetteSchema);

/** Les objets qu'un scénario met en jeu : `count` exemplaires de l'objet `objet` au sol entre les deux bords (`sol`),
 *  `count` par camp, un par porteur (`porteurs`), `count` répartis entre les membres du défenseur (`convoi`), cachés dans un des lieux du
 *  plateau (`cache`), ou au fond de l'eau d'un des lieux `lieux` (`fond`) ; ce que chacun contient, l'Influence corruptrice à laquelle il
 *  expose qui le porte, et si le fuyard lâche les siens (`lachesEnFuite`). */
export const objetsDeScenarioSchema = nommerChamps(z.strictObject({
  objet, ou: z.enum(['sol', 'porteurs', 'convoi', 'cache', 'fond']), count: fourchetteSchema,
  lieux: z.array(texte).min(1).readonly().optional(),
  contenu: z.array(lotTireSchema).readonly().optional(),
  exposition: exposureLevelSchema.optional(),
  lachesEnFuite: oui.optional(),
}).refine((o) => (o.ou === 'fond') === (o.lieux !== undefined), 'les lieux nomment le fond de l’eau, et lui seul'), { objet: { label: 'objet', texte: { regime: 'technique' } }, ou: { label: 'où' }, count: { label: 'nombre' }, lieux: { label: 'lieux d’eau', texte: { regime: 'technique' } }, contenu: { label: 'contenu' }, exposition: { label: 'Influence corruptrice' }, lachesEnFuite: { label: 'lâchés en fuyant' } });

/** La personne qu'un scénario met en jeu : le PNJ de campagne `preset` (`narratif.presetsPnj`), la prime que vaut son retour. Elle erre d'un lieu à l'autre
 *  et suit qui la rejoint ; ou, sous `liee`, elle est attachée au pied du décor `decor`, sur le décor `aSesPieds`, jusqu'à ce qu'on la délivre, et meurt à la fin du Round
 *  `auRound`, le défenseur vainqueur recevant `offrande`. */
export const personneDeScenarioSchema = nommerChamps(z.strictObject({
  preset: texte,
  prime: z.array(lotTireSchema).readonly().optional(),
  liee: nommerChamps(z.strictObject({ decor: idDe('prop'), aSesPieds: idDe('prop').optional(), auRound: compte, offrande: termeDeBaremeSchema.optional() }), { decor: { label: 'décor' }, aSesPieds: { label: 'décor à ses pieds' }, auRound: { label: 'au Round' }, offrande: { label: 'PX du défenseur' } }).optional(),
}), { preset: { label: 'personnage', texte: { regime: 'technique' } }, prime: { label: 'prime' }, liee: { label: 'attachée' } });

/** Un scénario de bataille du jeu : son nom, la phrase dite à chaque camp selon qu'il attaque ou défend (`{nombre}` : le nombre des
 *  arrivées, `ScenarioTire.nombres`), ses situations, les factions qui y défendent seules (`defenseurs`),
 *  son poids au tirage, et sa fin propre ; absente, la bataille garde l'objectif de sa rencontre. Ses objets, sa personne, le Round
 *  où entre la moitié du défenseur, tirée au sort et laissée hors du plateau (`reserve`), et le défenseur au milieu du plateau, l'attaquant
 *  seul aux deux bords (`encercle`). */
export const scenarioDeBatailleSchema = nommerChamps(z.strictObject({
  id: texte, label: texte,
  annonce: nommerChamps(z.strictObject({ attaque: texte, defense: texte }), { attaque: { label: 'à l’attaquant', texte: { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/hote/jeuDeCampagne.ts' } } }, defense: { label: 'au défenseur', texte: { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/hote/jeuDeCampagne.ts' } } } }),
  situations: z.array(situationDeBatailleSchema).min(1).readonly(),
  defenseurs: z.array(idDe('faction')).min(1).readonly().optional(),
  poids: compte,
  fin: finDeScenarioSchema.optional(),
  objets: objetsDeScenarioSchema.optional(),
  personne: personneDeScenarioSchema.optional(),
  reserve: nommerChamps(z.strictObject({ auRound: compte }), { auRound: { label: 'au Round' } }).optional(),
  encercle: oui.optional(),
  piegeurs: enumNomme({ defense: 'le défenseur', attaque: 'l’attaquant' }).optional(),
}).refine((s) => (s.fin?.genre === 'ramener') === (s.personne !== undefined), 'la personne se ramène, et ramener veut une personne'), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, annonce: { label: 'annonce' }, situations: { label: 'situations' }, defenseurs: { label: 'factions qui y défendent' }, poids: { label: 'poids au tirage' }, fin: { label: 'fin' }, objets: { label: 'objets' }, personne: { label: 'personne' }, reserve: { label: 'réserve du défenseur' }, encercle: { label: 'défenseur au milieu' }, piegeurs: { label: 'camp qui a pu poser des pièges', hint: 'Le défenseur, seulement au lieu que l’on tient ou garde' } });

/** Ce qui peut survenir pendant une bataille, un évènement au plus : ses chances sur cent, le Round où il survient, et ceux du jeu, chacun à son poids, avec ce
 *  qu'il annonce (`EvenementDeRound.annonce`) et ce qu'il fait (`flow`, `EncounterDef.auRound`). Valeur d'adaptation MyEdO/game#5215 */
export const evenementsDeBatailleSchema = nommerChamps(z.strictObject({
  chance: z.int().min(1).max(100), auRound: fourchetteSchema,
  liste: z.array(nommerChamps(z.strictObject({ id: texte, poids: compte, annonce: annonceDEvenementSchema, flow: sceneFlowSchema }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, poids: { label: 'poids au tirage' }, annonce: { label: 'annonce' }, flow: { label: 'effets' } })).min(1).readonly(),
}), { chance: { label: 'chances sur cent' }, auRound: { label: 'au Round' }, liste: { label: 'évènements' } });

/** Ce que fait le chef d'une bande de l'IA devant des hostiles. Il attaque au-delà de `rapport`, ses hommes sur les leurs ; un lieu
 *  qu'il prendrait ou tient (`lieuAPrendre`), ou seulement qu'il tient (`sien`) ; l'ennemie en guerre avec sa faction (`guerre`). Sinon il propose l'alliance contre une
 *  troisième bande plus forte que lui (`allie`), ou laisse passer. Avant tout, il propose l'alliance (`front`) contre une compagnie plus forte que lui qui garde
 *  son lieu, à qui n'est pas en guerre avec sa faction. */
export const temperamentAuCroisementSchema = nommerChamps(z.strictObject({
  rapport: z.number().optional(), lieuAPrendre: oui.optional(), sien: oui.optional(), guerre: oui.optional(), allie: oui.optional(), front: oui.optional(),
}), { rapport: { label: 'rapport de force' }, lieuAPrendre: { label: 'pour un lieu à prendre' }, sien: { label: 'pour son lieu' }, guerre: { label: 'contre qui est en guerre avec elle' }, allie: { label: 'alliance contre plus fort' }, front: { label: 'alliance avec plus fort' } });

/** Les règles des lieutenants d'un jeu : combien au plus, et le niveau de sa carrière dès lequel un homme le devient ;
 *  `destin` : les Points de Destin que le chef et les lieutenants d'une bande de joueur gardent toujours (`destinDesGrades`) ;
 *  `chance` : ceux de Chance que le chef et les lieutenants de toute bande ont (`chanceDesGrades`) ;
 *  `talentDuChef` : le Talent que reçoit qui mène une bande (`talentsDeLaBande`, `noyau/transitionDuJeu.ts`). */
export const reglageDesLieutenantsSchema = nommerChamps(z.strictObject({
  max: compte, niveau: compte, destin: compte.optional(), chance: compte.optional(), talentDuChef: idDe('talent').optional(),
}), { max: { label: 'au plus' }, niveau: { label: 'dès le niveau de carrière' }, destin: { label: 'Points de Destin gardés' }, chance: { label: 'Points de Chance' }, talentDuChef: { label: 'Talent du chef' } });

/** La levée d'une faction : le profil (`profil`) et le libellé (`label`) de la compagnie qu'elle lève, son rythme, en jours ou
 *  en semaines du calendrier (`rythme`, `DureeEnJours`), et le plafond des compagnies de la faction (`plafond`) ; `puis`, les ops jouées sur son premier
 *  membre ; `cachee`, elle se cache (`Compagnie.cachee`), là où le sort la pose ; `transfugeDe`, elle n'engage personne :
 *  un membre d'une compagnie de cette faction la forme (`transfuge`) ; `when`, elle ne lève que sous cette Condition, et la politique de
 *  sa faction se suit sans bande (`suivreLesPolitiques`). MyEdO/game#5959 ; MyEdO/game#7467 ; MyEdO/game#8124 */
export const leveeDeFactionSchema = nommerChamps(z.strictObject({
  profil: texte, label: texte, rythme: dureeEnJoursSchema, plafond: compte, when: conditionSchema.optional(),
  puis: z.array(DE_SCENE.gameOp as unknown as z.ZodType<GameOp>).readonly().optional(), cachee: oui.optional(), transfugeDe: idDe('faction').optional(),
}), { profil: { label: 'profil', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, rythme: { label: 'rythme' }, plafond: { label: 'plafond' }, when: { label: 'quand' }, puis: { label: 'ops du premier membre' }, cachee: { label: 'cachée' }, transfugeDe: { label: 'transfuge de' } });

/** La réponse à un grief : le profil (`profil`) et le libellé (`label`) de la compagnie que lève sa puissance lésée.
 *  MyEdO/game#6501 */
export const reponseAuGriefSchema = nommerChamps(z.strictObject({ profil: texte, label: texte }), { profil: { label: 'profil', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } } });

/** L'équipe qu'envoie une sorte de repaire : le poste où elle prend ses hommes, et le profil, le nom et la faction de sa
 *  compagnie ; `enVille` : elle ne quitte pas la ville de son repaire. */
export const equipeDeRepaireSchema = nommerChamps(z.strictObject({ poste: texte, profil: texte, label: texte, faction: idDe('faction'), enVille: oui.optional() }), { poste: { label: 'poste', texte: { regime: 'technique' } }, profil: { label: 'profil', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, faction: { label: 'faction' }, enVille: { label: 'reste en ville' } });

/** Un prétendant à la colonie d'un joueur qui n'en tient plus le siège : la faction rivale, le profil et le libellé de la compagnie qu'elle lève (`leverLesPretendants`). MyEdO/game#7026 */
const pretendantSchema = nommerChamps(z.strictObject({ faction: idDe('faction'), profil: texte, label: texte }), { faction: { label: 'faction' }, profil: { label: 'profil', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } } });

/** La bande des déserteurs : la faction qui les recueille, le profil et le libellé de la bande qu'ils forment, et les factions dont les soldats désertent (`de`).
 *  AA 09 l.11 ; MyEdO/game#7713 */
export const bandeDeDeserteursSchema = nommerChamps(z.strictObject({ faction: idDe('faction'), profil: texte, label: texte, de: z.array(idDe('faction')).readonly() }), { faction: { label: 'faction' }, profil: { label: 'profil', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, de: { label: 'factions désertées' } });

/** La politique d'une faction : ses choix dans leur ordre de préférence, le dernier toujours recevable ; un état de campagne la garde (`etatDePolitique`). Un choix : sa valeur de
 *  l'état, quand il se prend (`siMenacee`, un hostile à l'un des lieux de la faction ou en marche vers lui ; `when`), s'il se prend dès qu'il le peut sans attendre le mois
 *  (`urgent`), et les buts qu'il donne aux profils de la faction (`buts` ; un profil qu'il ne nomme pas garde les siens) ; `conduite`, ce que ses
 *  compagnies visent d'abord, comme par un objectif. MyEdO/game#8011 ; MyEdO/game#8124 */
export const politiqueDeFactionSchema = z.array(nommerChamps(z.strictObject({
  valeur: texte, urgent: oui.optional(), siMenacee: oui.optional(), when: conditionSchema.optional(),
  buts: z.record(texte, z.partialRecord(conduiteSchema.shape.but, z.number().min(0))).optional(), conduite: conduiteSchema.optional(),
}), { valeur: { label: 'valeur de l’état', texte: { regime: 'technique' } }, urgent: { label: 'sans attendre le mois' }, siMenacee: { label: 'sous une menace' }, when: { label: 'quand' }, buts: { label: 'buts par profil', texte: { regime: 'technique' } }, conduite: { label: 'ce que ses compagnies visent' } })).readonly();

/** Où un groupe à terre se réveille : `jours` jours plus tard, au lieu `lieu`, dans la scène `scene`, devant le personnage `personne` qui lui parle
 *  (`dialogue`), le drapeau `drapeau` posé. */
const abriSchema = nommerChamps(z.strictObject({ jours: compte, lieu: idDeLieuSchema, scene: texte, personne: texte, dialogue: texte, drapeau: texte }), {
  jours: { label: 'jours' }, lieu: { label: 'lieu du réveil', texte: { regime: 'technique' } }, scene: { label: 'scène', texte: { regime: 'technique' } }, personne: { label: 'qui parle', texte: { regime: 'technique' } },
  dialogue: { label: 'conversation', texte: { regime: 'technique' } }, drapeau: { label: 'drapeau posé', texte: { regime: 'technique' } },
});

/** Les secours au groupe dont plus personne ne tient debout (`noyau/secours.ts`) : ce qu'il reçoit sur place (`soins`), chaque jour passé chez qui l'abrite (`chaqueJour`) et à son réveil
 *  (`reveil`) ; son abri, selon le lieu où il est tombé (`lieux`, leurs lieux sous `pour`), et celui de tout autre (`ailleurs`). MyEdO/game#7967 */
export const secoursSchema = nommerChamps(z.strictObject({
  soins: flowDuNoyau, chaqueJour: flowDuNoyau, reveil: flowDuNoyau,
  lieux: z.array(nommerChamps(z.strictObject({ pour: z.array(idDeLieuSchema).min(1).readonly(), ...abriSchema.shape }), { pour: { label: 'tombé à', texte: { regime: 'technique' } }, ...metaDesChamps(abriSchema, { exigees: true }) })).readonly(),
  ailleurs: abriSchema,
}), { soins: { label: 'soins sur place' }, chaqueJour: { label: 'chaque jour' }, reveil: { label: 'au réveil' }, lieux: { label: 'abris par lieu' }, ailleurs: { label: 'abri d’ailleurs' } });

/** Ce que le jeu déclare du tour : sa durée, en minutes ou en semaines du calendrier (`dureeDuTour`), l'id de la
 *  rencontre, à ancre `adversaire`, que porte la scène de chaque lieu de la carte (`MapPlace.scene`) ; l'assaut d'un lieu
 *  clos a les siennes (`MapPlace.assaut`, `rencontreDAssaut`, MyEdO/game#7566) ; la levée de
 *  chaque faction qui en a une (`levees`, MyEdO/game#5959) et la réponse que lève la puissance lésée par un grief, par
 *  activité de poursuite (`reponses`, MyEdO/game#6501), et l'équipe qu'envoie le repaire d'un héros, par sorte (`equipes`,
 *  `noyau/equipes.ts`, MyEdO/game#7728), la bande que forment les déserteurs (`deserteurs`, MyEdO/game#7713), et les rivaux qui viennent prendre la colonie déchue d'un joueur, dans leur ordre de préférence (`pretendants`, MyEdO/game#7026). Une rencontre en chemin se joue au combat de sa
 *  route (`MapRoute.ambush`, `plateauDeLaRencontre`). `rencontres` : une rencontre aux dés du monde
 *  (`rencontreAuxDesDuMonde`) se joue en combat (`jouees`) ou se résume sans combat (`resumees`, `resumerLaRencontre`).
 *  MyEdO/game#7010. `victoire` : les PX que vaut une rencontre gagnée aux membres vivants du camp vainqueur, par paliers de
 *  `rapport` croissant, le premier à 0 (`palierDeVictoire`) ; absent, aucun. MyEdO/game#7430. `combat` : les PX de chaque
 *  chef adverse mis hors de combat (`payerLeCombat`) ; absent, aucun. MyEdO/game#5204. `progression` : ce par quoi se multiplie toute récompense en PX d'une compagnie (`recompenserLaCompagnie`), qui n'y a pas de carrière n'apprenant rien ; absent, un, et chacun apprend. `survie` : les PX que chaque tour vaut à une bande de joueur, battue ou non, ses morts
 *  exceptés (`payerLaSurvie`), celles de l'IA recevant ceux de leur profil (`toursDesCompagnies`) ; `prise` : ceux d'un lieu pris (`passerAuPreneur`) ; absents, aucun. MyEdO/game#5215. `oubli` : le délai, en
 *  jours ou en semaines du calendrier, au bout duquel une compagnie de l'IA qui ne tient rien sort de l'état
 *  (`dissoudreLesCompagnies`) ; absent, aucune n'en sort. MyEdO/game#7022. `fouille` : le site d'un lieu ne
 *  se fouille qu'après une bataille à ce lieu, chacun de ses camps y ayant une fouille neuve (`ouvrirLaFouille`), au
 *  modificateur du dé `vainqueur` pour le vainqueur (Lustria 84 l.11), une trouvaille valant à la bande les PX `trouvaille` ; absent, il se fouille en tout temps. MyEdO/game#5274. `scenarios` : les scénarios de bataille du
 *  jeu, tirés à chaque rencontre `jouees` (`scenarioDeLaRencontre`) et ignorés aux rencontres `resumees`, qui se jugent
 *  sans plateau ; absent, chaque rencontre garde l'objectif de sa scène. MyEdO/game#5215. `evenementsDeBataille` : ce qui y survient (`evenementDeLaRencontre`) ; absent, rien. `giteEtCouvert` : chaque compagnie paie de sa
 *  bourse, chaque jour que ses sacs ne tiennent pas (`joursSurLesSacs`), ceux de ses membres que rien ne loge (`CouvertDuJour`, `Combatant.gitePaye`) ; absent, ils mangent leur sac et campent. LDB 58 l.36.
 *  `trajets` : `locaux`, la carte tient dans la région de ses mercenaires, aucun ne quitte sa compagnie en route (`sedentairesParmi`). AA 74 l.197.
 *  `rendLaMain` : le tour s'arrête où le groupe arrive, avant sa fin, et lui rend la main (`TourDeCampagne.mainRendue`). MyEdO/game#7827.
 *  `croisement` : à la clôture, les bandes hostiles d'un même lieu choisissent de se battre ou non, celles de l'IA au tempérament du
 *  caractère de leur chef (`noyau/croisement.ts`) ; absent, elles se battent. `defense`, sous `croisement` : la bande dont on envahit un lieu tenu, elle ailleurs, rentre le défendre ou non (`tourDeCampagne/defense.ts`, MyEdO/game#5215) ; absent, elle l'apprend perdu. `vue` : `voisins`, une bande ne voit des autres que
 *  celles de son lieu et des lieux qu'une route y joint (`noyau/vueDesBandes.ts`) ; absent, toutes. `eclaireurs`, sous `vue` : une bande envoie un membre par tour à un lieu qu'elle ne voit pas (`noyau/eclaireurs.ts`) ; absent, aucune.
 *  `pistage`, sous `vue` : une bande en suit une autre par son ordre (`noyau/pistage.ts`) ; absent, aucune. `lieutenants` : le chef d'une bande nomme des lieutenants (`noyau/lieutenants.ts`) ; absent, aucun.
 *  `repit` : pendant les `tours` premiers tours, nulle bande de l'IA ne va où un joueur se tient ou règne, ni ne l'attaque (`enRepit`) ; absent, aucun. MyEdO/game#5215.
 *  `planDOffice` : à la clôture de la semaine, les membres réglés ainsi dépensent leurs PX selon leur plan (`noyau/progressionDOffice.ts`) ; absent, nul ne le fait.
 *  `sansLouage` : la bande d'un joueur ne part à gages avec nulle autre (`noyau/compagnieRejointe.ts`) ; absent, elle le peut. `sansEvenements` : l'intermède ne tire
 *  aucun Événement (`noyau/interlude/`) ; absent, il en tire. `entretienDOffice` : l'entretien quotidien se joue sans fenêtre, dit au journal (`openSequence`) ; `desDuMondeDOffice` : un dé qui n'est à aucun personnage tombe sans fenêtre (`deDuMondeDOffice`), et en bataille toute table ou tout dé nu (`deNuDOffice`) ; `reperageDOffice` : le Test qui repère un adversaire inaperçu se joue sans fenêtre, dit au journal (`reperageDOffice`) ; `fondSelonLaCadence` : ces jets-là suivent la cadence du joueur, redemandés en Manuel, rendus en « L'essentiel » quand ils se perdent et se rattrapent (`noyau/netOwnership.fondDOffice`) ; `chancesAdverses` : contre qui la fenêtre d'un Test opposé dit les chances de l'emporter, et non de réussir son seul jet (`noyau/chancesEnVue.ts`) ; absent, toujours ;
 *  absent, chaque Test d'un héros tenu s'ouvre. `premiersSoins` : ce que les membres debout d'une bande font, sitôt la bataille finie, à chacun des leurs encore en vie (`tourDeCampagne/rendu.ts`) ; absent, rien. MyEdO/game#7875. `depuisLeCamp` : chaque bande vit à son camp (`Compagnie.camp`), en sort au plus une fois par tour, pour un lieu à
 *  sa portée, et y rentre à la clôture (`noyau/camps.ts`) ; absent, elle reste où elle marche. MyEdO/game#7875. `secours` : ce que les gens font pour le groupe dont plus personne ne tient debout
 *  (`secoursSchema`) ; absent, nul ne vient. MyEdO/game#7967.
 *  `succession` : la bande d'un joueur seul anéantie, un autre héros prend sa suite dans le même monde (`noyau/suiteDeLaPartie.ts`) ; absent, la partie finit. MyEdO/game#7026.
 *  `compagniesAuPlus` : les compagnies pilotées que le jeu compte au plus ; au complet, une levée, une réponse, une équipe ou une bande attend (`compagniesAuComplet`) ; absent, sans borne. MyEdO/game#8005.
 *  `politiques` : ce que chaque faction poursuit de mois en mois (`noyau/politiques.ts`) ; absente, une faction garde les buts de ses profils. MyEdO/game#8011 */
export const reglageDuTourSchema = nommerChamps(z.strictObject({
  duree: z.union([z.number(), dureeEnJoursSchema.options[1]]),
  rencontre: texte,
  compagniesAuPlus: compte.optional(),
  politiques: recordDIds('faction', politiqueDeFactionSchema).optional(),
  levees: recordDIds('faction', leveeDeFactionSchema).optional(),
  reponses: recordDIds('activity', reponseAuGriefSchema).optional(),
  equipes: recordDIds('serviceDeLieu', equipeDeRepaireSchema).optional(),
  deserteurs: bandeDeDeserteursSchema.optional(),
  pretendants: z.array(pretendantSchema).readonly().optional(),
  rencontres: z.enum(['jouees', 'resumees']),
  victoire: z.array(nommerChamps(z.strictObject({ rapport: z.number().min(0), px: termeDeBaremeSchema }), { rapport: { label: 'rapport de force' }, px: { label: 'PX' } })).readonly().optional(),
  combat: nommerChamps(z.strictObject({ antagoniste: termeDeBaremeSchema }), { antagoniste: { label: 'par chef abattu' } }).optional(),
  survie: termeDeBaremeSchema.optional(),
  progression: compte.optional(),
  prise: termeDeBaremeSchema.optional(),
  oubli: dureeEnJoursSchema.optional(),
  fouille: nommerChamps(z.strictObject({ vainqueur: z.number(), trouvaille: termeDeBaremeSchema.optional() }), { vainqueur: { label: 'modificateur du vainqueur' }, trouvaille: { label: 'PX d’une trouvaille' } }).optional(),
  scenarios: z.array(scenarioDeBatailleSchema).readonly().optional(),
  evenementsDeBataille: evenementsDeBatailleSchema.optional(),
  giteEtCouvert: z.literal('payes').optional(),
  trajets: z.literal('locaux').optional(),
  rendLaMain: oui.optional(),
  croisement: z.record(caractereDeChefSchema, temperamentAuCroisementSchema).optional(),
  defense: oui.optional(),
  coffre: reglageDuCoffreSchema.optional(),
  vue: z.enum({ voisins: 'voisins', 'sur-place': 'sur-place' }).optional(),
  eclaireurs: oui.optional(),
  pistage: oui.optional(),
  lieutenants: reglageDesLieutenantsSchema.optional(),
  repit: nommerChamps(z.strictObject({ tours: compte }), { tours: { label: 'tours' } }).optional(),
  planDOffice: oui.optional(),
  sansLouage: oui.optional(),
  sansEvenements: oui.optional(),
  entretienDOffice: oui.optional(),
  premiersSoins: opsExecutees().optional(),
  desDuMondeDOffice: oui.optional(),
  reperageDOffice: oui.optional(),
  fondSelonLaCadence: oui.optional(),
  chancesAdverses: enumNomme({ toujours: 'toujours', dejaVu: 'contre qui la bande a déjà vu se battre', jamais: 'jamais' }).optional(),
  depuisLeCamp: oui.optional(),
  succession: oui.optional(),
  secours: secoursSchema.optional(),
}), { duree: { label: 'durée du tour' }, rencontre: { label: 'rencontre des plateaux', texte: { regime: 'technique' } }, compagniesAuPlus: { label: 'compagnies au plus' }, politiques: { label: 'politiques des factions' }, levees: { label: 'levées des factions' }, reponses: { label: 'réponses aux griefs' }, equipes: { label: 'équipes des repaires' }, deserteurs: { label: 'bande des déserteurs' }, pretendants: { label: 'prétendants à une colonie déchue' }, rencontres: { label: 'jeu des rencontres' }, victoire: { label: 'PX d’une victoire' }, combat: { label: 'PX d’un combat' }, survie: { label: 'PX de survie' }, progression: { label: 'PX multipliés par' }, prise: { label: 'PX d’un lieu pris' }, oubli: { label: 'délai d’oubli' }, fouille: { label: 'fouille après bataille' }, scenarios: { label: 'scénarios de bataille' }, evenementsDeBataille: { label: 'évènements de bataille' }, giteEtCouvert: { label: 'gîte et couvert' }, trajets: { label: 'trajets' }, rendLaMain: { label: 'rend la main à l’arrivée' }, croisement: { label: 'croisement des bandes' }, defense: { label: 'défense des lieux tenus' }, coffre: { label: 'réserve de la bande' }, vue: { label: 'vue des bandes' }, eclaireurs: { label: 'éclaireurs' }, pistage: { label: 'pistage' }, lieutenants: { label: 'lieutenants' }, repit: { label: 'répit du joueur' }, planDOffice: { label: 'progression d’office' }, sansLouage: { label: 'sans louage' }, sansEvenements: { label: 'sans Événements' }, entretienDOffice: { label: 'entretien d’office' }, premiersSoins: { label: 'premiers soins après une bataille' }, desDuMondeDOffice: { label: 'dés du monde d’office' }, reperageDOffice: { label: 'repérage d’office' }, fondSelonLaCadence: { label: 'jets de fond selon la cadence' }, chancesAdverses: { label: 'chances de l’emporter montrées' }, depuisLeCamp: { label: 'vie au camp' }, succession: { label: 'suite d’une bande anéantie' }, secours: { label: 'secours' } });

/** Ce qu'un niveau de difficulté change : sa gravure, ce qu'il en dit au joueur (`change`, un nom et sa valeur, `auDepart` : seulement pour une bande qui se fonde), et ce qu'il
 *  règle : les bandes que mène l'IA (`rivaux` : combien de rangs de leur liste elles engagent au départ et à combien d'hommes elles s'arrêtent, tous payés de leur bourse, `troupiers` seulement, ceux qui naissent au premier rang, ou leur élite et leurs francs-tireurs avec), les réglages du tour
 *  qu'il remplace (`tour`, un objet complété champ à champ), et la bourse de départ (`richesseDeDepart`). MyEdO/game#5215 */
export const niveauDeDifficulteSchema = nommerChamps(z.strictObject({
  id: texte, nom: texte, gravure: texte,
  change: z.array(nommerChamps(z.strictObject({ nom: texte, valeur: texte, auDepart: oui.optional() }), { nom: { label: 'nom', texte: { regime: 'designation' } }, valeur: { label: 'valeur', texte: { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/hote/jeuDeCampagne.ts' } } }, auDepart: { label: 'au départ seulement' } })).readonly(),
  rivaux: nommerChamps(z.strictObject({ rangs: compte, effectif: compte, troupiers: oui.optional() }), { rangs: { label: 'rangs engagés au départ' }, effectif: { label: 'effectif au plus' }, troupiers: { label: 'troupiers seulement' } }).optional(),
  tour: nommerChamps(z.strictObject({ ...reglageDuTourSchema.partial().shape, lieutenants: nommerChamps(reglageDesLieutenantsSchema.partial(), metaDesChamps(reglageDesLieutenantsSchema, { exigees: true })).optional() }), metaDesChamps(reglageDuTourSchema, { exigees: true })).optional(),
  richesseDeDepart: moneySchema.optional(),
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, nom: { label: 'nom', texte: { regime: 'designation' } }, gravure: { label: 'gravure', texte: { regime: 'technique' } }, change: { label: 'ce qu’il change' }, rivaux: { label: 'bandes rivales' }, tour: { label: 'réglages du tour' }, richesseDeDepart: { label: 'richesse de départ' } });

/** Ce que le guide dit devant `cible`, le sélecteur de ce qu'il montre, la première fois qu'il est à l'écran ; un passage entre `**` ressort.
 *  `serie` : la suite de bulles où elle se compte à son tour de lecture ; `quand` : pendant la semaine 0 seulement, ou jamais pendant elle. */
export const bulleSchema = nommerChamps(z.strictObject({ id: texte, cible: texte, texte, serie: texte.optional(), quand: z.enum(['semaineZero', 'ensuite']).optional() }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, cible: { label: 'cible', texte: { regime: 'technique' } }, texte: { label: 'texte', texte: { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/hote/jeuDeCampagne.ts' } } }, serie: { label: 'série', texte: { regime: 'technique' } }, quand: { label: 'quand' } });

/** Comment la semaine 0 a fini : passée sans être jouée, le quartier manqué et personne de revenu, manqué, pris avec un mort, avec plusieurs, ou sans perte. */
export const issueDeLaSemaineZeroSchema = enumNomme({ passee: 'semaine 0 passée', aucunRevenu: 'personne de revenu', manquee: 'quartier manqué', unMort: 'un mort', desMorts: 'des morts', sansPerte: 'sans perte' });

/** Le guide : le personnage `personnage` de la scène `scene`, ses bulles, le niveau qu'il conseille et ce qu'il en dit après chaque fin de la semaine 0 (`{morts}` : combien de ses
 *  gens y sont restés). */
const guideSchema = nommerChamps(z.strictObject({
  qui: nommerChamps(z.strictObject({ scene: texte, personnage: texte }), { scene: { label: 'scène', texte: { regime: 'technique' } }, personnage: { label: 'personnage', texte: { regime: 'technique' } } }),
  bulles: listeCle(bulleSchema, 'id').readonly(),
  conseils: z.record(issueDeLaSemaineZeroSchema, nommerChamps(z.strictObject({ niveau: texte, dit: texte }), { niveau: { label: 'niveau conseillé', texte: { regime: 'technique' } }, dit: { label: 'ce qu’il en dit', texte: { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/hote/jeuDeCampagne.ts' } } } })),
}), { qui: { label: 'qui parle' }, bulles: { label: 'bulles' }, conseils: { label: 'conseils' } });

/** La cadence des jets que le jeu propose au joueur qui n'en a choisi aucune. MyEdO/game#7875 */
const cadenceSchema = z.enum(CADENCE_MODES);

/** La semaine 0 : combien d'hommes on prête au joueur, les premiers de la liste de sa bande derrière son chef, sauf ceux des métiers `jamais` ; leur bourse ; le scénario qu'ils jouent ; la
 *  compagnie qui tient le quartier, son profil et sa faction, et à combien de cases de leur départ elle part, en vue (`ecart`). */
const semaineZeroSchema = nommerChamps(z.strictObject({
  pretes: compte, jamais: z.array(texte).readonly(), richesse: moneySchema, scenario: texte, ecart: compte, cadence: cadenceSchema.optional(),
  adversaire: nommerChamps(z.strictObject({ label: texte, profil: texte, faction: idDe('faction') }), { label: { label: 'libellé', texte: { regime: 'designation' } }, profil: { label: 'profil', texte: { regime: 'technique' } }, faction: { label: 'faction' } }),
}), { pretes: { label: 'hommes prêtés' }, jamais: { label: 'métiers jamais prêtés', texte: { regime: 'technique' } }, richesse: { label: 'bourse' }, scenario: { label: 'scénario', texte: { regime: 'technique' } }, ecart: { label: 'cases entre les deux camps' }, cadence: { label: 'cadence des jets' }, adversaire: { label: 'adversaire' } });

/** Le déclencheur `declencheur` de la scène `scene` du paquet. */
const declencheurSchema = nommerChamps(z.strictObject({ scene: texte, declencheur: texte }), { scene: { label: 'scène', texte: { regime: 'technique' } }, declencheur: { label: 'déclencheur', texte: { regime: 'technique' } } });

/** Le début de la campagne : ses jours après celui du calendrier (`campaignStart`), les déclencheurs que joue l'ouverture, celui qu'elle rejoue au début de chacune des semaines
 *  suivantes (`chaqueSemaine`), et l'offre où une bande recrute les siens chez elle. */
const ouvertureSchema = nommerChamps(z.strictObject({
  jour: z.int().min(0), joue: z.array(declencheurSchema).readonly(),
  chaqueSemaine: nommerChamps(z.strictObject({ ...declencheurSchema.shape, pendant: dureeEnJoursSchema.options[1] }), { scene: { label: 'scène', texte: { regime: 'technique' } }, declencheur: { label: 'déclencheur', texte: { regime: 'technique' } }, pendant: { label: 'pendant' } }).optional(),
  recrues: offreDiteSchema.optional(),
}), { jour: { label: 'jours après le calendrier' }, joue: { label: 'déclencheurs joués' }, chaqueSemaine: { label: 'chaque semaine' }, recrues: { label: 'offre des recrues' } });

/** Les films de la campagne, chacun par son dossier de la page construite (`films/`) : celui qu'on montre avant une partie neuve, et celui de chaque faction, une fois choisie. */
const filmsSchema = nommerChamps(z.strictObject({ ouverture: texte.optional(), factions: z.record(texte, texte) }), { ouverture: { label: 'ouverture', texte: { regime: 'technique' } }, factions: { label: 'factions', texte: { regime: 'technique' } } });

/** Les réglages de tout jeu de campagne : d'où viennent ses valeurs (`maison`) ; combien de héros engage son groupe ; son tour. */
const reglagesCommunsSchema = nommerChamps(z.strictObject({ maison: texte, tailleDuGroupe: compte, tour: reglageDuTourSchema }), {
  maison: { label: 'arbitrage maison', texte: { regime: 'atelier' } }, tailleDuGroupe: { label: 'taille du groupe' }, tour: { label: 'tour' },
});

/** Un héros prêt (`HerosPret`, `src/hote/herosPrets.ts`) : son nom, son sexe, son espèce, sa carrière, et qui il est. MyEdO/game#7827 */
const herosPretSchema = nommerChamps(z.strictObject({ id: texte, nom: texte, sexe: sexeSchema, espece: idDe('species', undefined, { nue: true }), carriere: idDe('career', undefined, { nue: true }), desc: texte }), {
  id: { label: 'identifiant', texte: { regime: 'technique' } }, nom: { label: 'nom', texte: { regime: 'designation' } }, sexe: { label: 'sexe' }, espece: { label: 'espèce', texte: { regime: 'technique' } }, carriere: { label: 'carrière', texte: { regime: 'technique' } },
  desc: { label: 'qui il est', texte: { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/hote/mondeOuvert.ts' } } },
});

/** Les réglages d'un monde ouvert, sans base à fonder ni semaine 0 : la bourse de départ de chaque compagnie (absente : aucune), ce que chaque membre fait d'office de sa semaine, dans
 *  l'ordre (absent : rien), ses héros prêts (absents : le joueur compose le sien), et si le joueur seul y rejoue un combat fini (`JeuOuvert.rejeu`). MyEdO/game#8129 */
export const reglagesDuMondeOuvertSchema = nommerChamps(z.strictObject({
  ...reglagesCommunsSchema.shape, richesseDeDepart: moneySchema.optional(), semaine: refs('activity').optional(), prets: listeCle(herosPretSchema, 'id').readonly().optional(), rejeu: oui.optional(),
}), { ...metaDesChamps(reglagesCommunsSchema, { exigees: true }), richesseDeDepart: { label: 'richesse de départ' }, semaine: { label: 'semaine d’office' }, prets: { label: 'héros prêts' }, rejeu: { label: 'rejoue un combat fini' } });

/** Les réglages d'une campagne : ceux de tout jeu ; la Compétence qui désigne le successeur d'un patron mort ; la bourse
 *  de départ d'une compagnie ; son ouverture ; ce que chaque membre fait d'office de sa semaine, dans l'ordre ; son tour ; ses niveaux de difficulté, dans l'ordre où ils s'offrent ;
 *  sa semaine 0, son guide et ses films. */
export const reglagesDeCampagneSchema = nommerChamps(z.strictObject({
  ...reglagesCommunsSchema.shape,
  successeur: ref('skill').optional(),
  richesseDeDepart: moneySchema,
  ouverture: ouvertureSchema,
  semaine: refs('activity'),
  cadence: cadenceSchema.optional(),
  niveaux: listeCle(niveauDeDifficulteSchema, 'id').readonly(),
  semaineZero: semaineZeroSchema,
  guide: guideSchema,
  films: filmsSchema.optional(),
}), { ...metaDesChamps(reglagesCommunsSchema, { exigees: true }), successeur: { label: 'Compétence du successeur' }, richesseDeDepart: { label: 'richesse de départ' }, ouverture: { label: 'ouverture' }, semaine: { label: 'semaine d’office' }, cadence: { label: 'cadence des jets' }, niveaux: { label: 'niveaux de difficulté' }, semaineZero: { label: 'semaine 0' }, guide: { label: 'guide' }, films: { label: 'films' } }).superRefine((r, ctx) => {
  const niveaux = r.niveaux.map((n) => n.id);
  for (const [issue, { niveau }] of Object.entries(r.guide.conseils)) {
    if (!niveaux.includes(niveau)) ctx.addIssue({ code: 'custom', path: ['guide', 'conseils', issue, 'niveau'], message: `« ${niveau} » n’est pas un niveau de la campagne : ${niveaux.join(', ')}` });
  }
  if (!r.tour.scenarios?.some((s) => s.id === r.semaineZero.scenario)) ctx.addIssue({ code: 'custom', path: ['semaineZero', 'scenario'], message: `« ${r.semaineZero.scenario} » n’est pas un scénario du tour` });
});
export type ReglagesDeCampagne = z.output<typeof reglagesDeCampagneSchema>;
