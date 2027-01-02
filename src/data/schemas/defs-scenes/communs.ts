import { nommerChamps, nommerNoeud } from '../grammaire/meta';
/**
 * Vocabulaire FEUILLE partagé par les schémas d'une racine `src/scenes` — les formes que la SCÈNE
 * (`./scene.ts`) et les EFFETS (`./effets.ts`) posent l'une comme l'autre. Un concept = une
 * définition : ce module existe pour qu'aucune des deux ne recopie l'autre (et pour que le cycle
 * `scene ⇄ effets` n'ait pas lieu — la scène porte des Flows, les effets portent des cases).
 */
import { objetDonneSchema } from '../grammaire/valeurs/objets';
import { z } from 'zod';
import { listeDeDotations, possessionDeCreatureSchema, specialisationDeDressageSchema, talentRefSchema, traitPoseDeSceneSchema } from '../grammaire/reference';
import { ref, refOuSpec, refs, type PorteeLocale, type RefDesignee } from '../grammaire/ref';
import { cell2Schema } from '../grammaire/valeurs/plan';
import { DECLARABLE_PAR_UN_PORTEUR } from '../grammaire/sousListes';
import { META_DES_MARQUES, marquesPorteesSchema } from '../grammaire/mecanique/rangees';
import { listeCle } from '../grammaire/collection-cle';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { profilChiffreSchema, sizeCategorySchema, valeurDeProfilSchema } from '../grammaire/valeurs/profil';
import { ID_D_ENTREE } from '../source/dossier';

/** Les scènes du projet, que désignent un lieu de la carte, son point d'intérêt, l'embuscade d'une route et
 *  l'effet `transition`. */
export const SCENES_DU_PROJET = { collection: 'scenes', catalogue: 'scènes du projet' } as const satisfies PorteeLocale;
/** Les dialogues de la scène, que désignent `entities[].dialogueId` et l'effet `startDialogue`. */
export const DIALOGUES_DE_LA_SCENE = { collection: 'dialogues', catalogue: 'dialogues de la scène' } as const satisfies PorteeLocale;
/** Un personnage, parmi les entités de la scène. */
const PERSONNAGE = { champ: 'kind', vaut: 'personnage' } as const;
/** Les personnages de la scène, que désignent le locuteur de l'effet `startDialogue`, le soigneur de l'effet
 *  `medicalAid`, un membre de rencontre et un acteur de la scène (`acteurDeSceneSchema`). */
export const PERSONNAGES_DE_LA_SCENE = { collection: 'entities', catalogue: 'personnages de la scène', retient: [PERSONNAGE] } as const satisfies PorteeLocale;
/** Un emplacement du groupe, par son RANG : la seule désignation d'un héros dans une donnée d'auteur. #5403 */
export const emplacementDuGroupeSchema = nommerNoeud(nommerChamps(z.strictObject({ kind: z.literal('groupe'), rang: z.number().int().min(1) }), { kind: { label: "type"  }, rang: { label: "rang" } }), { label: 'un personnage du groupe, à son rang' });
export type EmplacementDuGroupe = z.infer<typeof emplacementDuGroupeSchema>;
/** Un acteur de la scène, que désignent une place assise, l'équipage d'une coque, les servants d'un poste, le lanceur et la
 *  cible de l'effet `castSpell` : un emplacement du groupe ou un personnage de la scène. */
export const acteurDeSceneSchema = z.discriminatedUnion('kind', [
  emplacementDuGroupeSchema,
  nommerNoeud(nommerChamps(z.strictObject({ kind: z.literal('entite'), entityId: ref(PERSONNAGES_DE_LA_SCENE) }), { kind: { label: "type"  }, entityId: { label: "entité" , texte: { regime: "technique"} } }), { label: 'un personnage de la scène' }),
]);
export type ActeurDeScene = z.infer<typeof acteurDeSceneSchema>;
/** Les entités de la scène, de tout genre, que désigne l'effet `moveEntity`. */
export const ENTITES_DE_LA_SCENE = { collection: 'entities', catalogue: 'entités de la scène' } as const satisfies PorteeLocale;
/** Les marchands de la scène, les personnages qui portent `merchant`, que désigne l'effet `openMerchant`. */
export const MARCHANDS_DE_LA_SCENE = { collection: 'entities', catalogue: 'marchands de la scène', retient: [PERSONNAGE, { champ: 'merchant' }] } as const satisfies PorteeLocale;
/** Les rencontres de la scène, que désignent les effets `startCombat`, `startPursuit` et `startMassBattle`. */
export const RENCONTRES_DE_LA_SCENE = { collection: 'encounters', catalogue: 'rencontres de la scène' } as const satisfies PorteeLocale;
/** Les portées locales qu'ouvre la scène (`sceneSchema`). */
export const PORTEES_DE_LA_SCENE: readonly PorteeLocale[] = [DIALOGUES_DE_LA_SCENE, ENTITES_DE_LA_SCENE, PERSONNAGES_DE_LA_SCENE, MARCHANDS_DE_LA_SCENE, RENCONTRES_DE_LA_SCENE];

/** `Pt` (`noyau/monde/path.ts`) — case, `z` = couche d'empilement (absent = base). */
export const ptSchema = nommerChamps(z.strictObject({ ...cell2Schema.shape, z: z.number().optional() }), { x: { label: "abscisse" }, y: { label: "ordonnée" }, z: { label: "étage" } });
/** `SkillRef` d'un porteur qui DÉSIGNE (`competenceChiffreeSchema`) : la scène
 *  et le `CustomStatblock` ne portent aucun emplacement (`choix`). */
export type SkillRefDesignee = RefDesignee & { value: number };
/** `SkillRefDesignee` — la réf de la grammaire au régime qui DÉSIGNE (`{ id }` ou
 *  `{ id, spec }`, `refOuSpec`) + la valeur de Test IMPRIMÉE ; le statbloc du bestiaire
 *  (`defs/creatures/creatures.ts`) porte, lui, des emplacements (`choix`). */
export const competenceChiffreeSchema: z.ZodType<SkillRefDesignee> = refOuSpec('skill', { value: nommerNoeud(z.number(), { nom: 'valeur' }) });

/** Identifiant GLOBAL d'une entrée de fiche de dossier de chapitre (#2290) : format `ID_D_ENTREE`
 *  (`src/data/schemas/source/dossier.ts`). Feuille de `couvre` et de `narratif.ecartes[].entree`. */
export const entreeDeFicheSchema = z.string().regex(ID_D_ENTREE, 'entrée de fiche : « <ABBR>-<NN>#<id> » attendu.');

/** `couvre` (#2290) — les entrées de fiche de dossier de chapitre qu'un élément du paquet de campagne
 *  couvre, sans doublon. Posé par l'éditeur. */
export const couvreSchema = listeCle(entreeDeFicheSchema, { nom: 'entrée de fiche', scalaire: true });

/** `CustomStatblock.spells` — ids de `spells.json` : la porte est la fabrique canonique (`refs('spell')`),
 *  la FORME DE SORTIE est DÉCLARÉE nue (patron `couvertureSchema`, `./scene.ts`) — le type moteur
 *  `CustomStatblock` porte des ids nus (`byId`, `src/data/index.ts`), l'éditeur les saisit au `<select>`. */
const sortsConnusSchema: z.ZodType<string[], string[]> = refs('spell');

/** `CustomStatblock.groups` — ids de `groups.json` qu'un PORTEUR déclare (`DECLARABLE_PAR_UN_PORTEUR`) : même
 *  FORME DE SORTIE nue que `sortsConnusSchema`, le type moteur `CustomStatblock` porte des ids nus. #3045 */
const groupesDuStatblocSchema: z.ZodType<string[], string[]> = refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR });

/** `CustomStatblock.char` — `Partial<Record<CharKey | 'M' | 'B', number | null>>`, `null` pour « – ». MyEdO/game#5912 */
export const charStatsSchema = profilChiffreSchema(valeurDeProfilSchema.nullable());

/**
 * `CustomStatblock` (`engine/statblock.ts`, sa forme de sortie) — profil PNJ/bête custom d'éditeur, DOCUMENT EMBARQUÉ du
 * document de scène : il porte son `type` comme tout document (#1467 L1b) ; les clés de `char` sont FERMÉES sur
 * `charStatKeySchema`.
 */
export const customStatblockSchema = nommerChamps(z.strictObject({
  type: z.literal('statblock'),
  label: z.string(),
  char: charStatsSchema,
  traits: listeSansCle(z.array(traitPoseDeSceneSchema)).optional(),
  /** LDB 85 ; absente, dérivée du Trait « Taille (X) ». */
  size: sizeCategorySchema.optional(),
  /** LDB 21. */
  groupes: groupesDuStatblocSchema.optional(),
  spells: sortsConnusSchema.optional(),
  skills: listeSansCle(z.array(competenceChiffreeSchema)).optional(),
  talents: listeSansCle(z.array(talentRefSchema)).optional(),
  /** LDB 77 l.7 ; la dotation d'un profil du Bestiaire (`defs/creatures/creatures.ts`). */
  trappings: listeSansCle(listeDeDotations(possessionDeCreatureSchema)).optional(),
  /** AA/MDG 54-58 : un affût servi, sans réaction de combat ni tour propre (`isInanimate`). */
  inert: z.boolean().optional(),
  specialisationDeDressage: specialisationDeDressageSchema.optional(),
  /** #143 : propagé au spawn (`Combatant.followsCharacterRules`, `engine/relations.ts`). */
  followsCharacterRules: z.boolean().optional(),
  /** LDB 77 l.83 ; `isNamed` (`catalogue/porteurs.ts`). MyEdO/game#7378 */
  named: z.boolean().optional(),
  marques: marquesPorteesSchema.optional(),
}), { type: { label: "type"  }, label: { label: "libellé" , texte: { regime: "designation"} }, char: { label: "caractéristiques" }, traits: { label: "Traits" }, size: { label: "Taille"  }, groupes: { label: "groupes" , texte: { regime: "technique"} }, spells: { label: "sorts" , texte: { regime: "technique"} }, skills: { label: "Compétences" }, talents: { label: "Talents" }, trappings: { label: "Possessions" }, inert: { label: "inerte" }, specialisationDeDressage: { label: "Spécialisation du dresseur", texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, followsCharacterRules: { label: "règles de personnage" }, named: { label: "Individu nommé", hint: "Source unique de la nommé-ité (vs créature générique) — éditable au Codex" }, marques: META_DES_MARQUES });

/** Un jeu de taverne offert, par un joueur de la scène (`NADJ 14 l.82`, `SceneEntity.tavernGame`) ou par l'Effet
 *  `openTavernGames` : `id` du jeu de `tavernGames.json`, mise de DÉPART en sous,
 *  entière et jamais négative (invariant d'ingénierie), et ce qu'un héros vainqueur y reçoit. EDO 43 l.153 */
export const offreDeTaverneSchema = ref('tavernGame', { stakeBrass: nommerNoeud(z.number().int().min(0).optional(), { nom: 'mise en cuivre' }), lot: nommerNoeud(objetDonneSchema.optional(), { nom: 'lot du vainqueur' }) });
