/**
 * LES OUTILS DE L'HÔTE TEXTE (#2898 lot D) : le serveur MCP de l'hôte (`scripts/hote-texte.mjs`) en sert trois,
 * `nouvelle`, `lire` et `jouer`, décrits ici une seule fois : les instructions du serveur, la description de chaque outil
 * et le schéma de ses entrées. Module feuille (zod seul) : le lanceur les inscrit, le doc (`npm run docs:hote-texte`) les
 * écrit, et les valeurs que le noyau énumère (scénarios, campagnes, cadences, cœurs de règles) y entrent par `outils`, jamais recopiées. Ses refus
 * de schéma parlent français (`src/lib/zodEnFrancais.ts`).
 */
import { z } from 'zod';
import '../../src/lib/zodEnFrancais.ts';

/** Ce que `lire` sait rendre, une lecture par valeur de `quoi`. */
export const LECTURES = ['vue', 'choix', 'offres', 'carte', 'cases', 'fiche', 'journal', 'carnet', 'verbes'] as const;
export type Lecture = (typeof LECTURES)[number];

/** Les gestes d'un appel de `jouer`, au plus. */
export const GESTES_PAR_APPEL = 40;

/** Le geste de l'hôte qui rend au tour de campagne la visite de site ouverte. MyEdO/game#7230 */
export const RENDRE_LA_VISITE = 'rendreLaVisite';

/** Le dossier des parties, à la racine du dépôt (ignoré de git) : une partie est un fichier `<nom>.jsonl`. */
export const DOSSIER_DES_PARTIES = '.hote-texte';

/** Le nom d'une partie : son fichier dans `DOSSIER_DES_PARTIES`, sans extension. */
export const NOM_DE_PARTIE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** Les noms des trois outils. */
export type NomDOutil = 'nouvelle' | 'lire' | 'jouer';

/** Du JSON dont les éléments d'un tableau se séparent par une espace : une sortie le replie entre deux éléments. */
const jsonAere = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(jsonAere).join(', ')}]`
    : v !== null && typeof v === 'object'
      ? `{${Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${JSON.stringify(k)}:${jsonAere(x)}`).join(',')}}`
      : JSON.stringify(v);

/** Un appel écrit tel qu'un agent le passe : `lire {"quoi":"journal","depuis":40}`. Les pistes de lecture des sorties l'emploient. */
export const appelEcrit = (outil: NomDOutil, args: Record<string, unknown> = {}): string => {
  const presents = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
  return `\`${outil}${Object.keys(presents).length ? ` ${jsonAere(presents)}` : ''}\``;
};

/** Les instructions du serveur, données une fois à l'ouverture de la session MCP. */
export const INSTRUCTIONS = [
  'Hôte texte du jeu (noyau de règles Warhammer, sans écran) : une partie d’un scénario de test, ou de la campagne du jeu, se joue par trois outils.',
  `\`nouvelle\` commence une partie et la nomme ; \`lire\` la regarde sans la changer ; \`jouer\` y applique une suite de gestes. Chaque réponse finit par la vue : ce qui tient la main, ses verbes avec leur signature, les offres de l’actif.`,
  `Une partie est un fichier JSONL, ${DOSSIER_DES_PARTIES}/<nom>.jsonl à la racine du dépôt : son en-tête, puis un geste appliqué par ligne. Le fichier est la vérité ; un geste refusé ne s’y écrit pas. Il se copie et se tronque à la main, la partie est ce qu’il rejoue.`,
  'Une erreur dit sa catégorie : validation (un argument faux), permission (un siège qui ne tient pas la main, une partie tenue par un autre serveur), regle (un geste que le jeu refuse ou qui ne change rien).',
].join('\n');

/** Les valeurs énumérées que le noyau fournit : les ids de scénario et de campagne (`null` : une chaîne, pour le doc), les
 *  cadences et les cœurs de règles (`coeurSchema`). */
export interface Enumerations {
  scenarios: readonly string[] | null;
  campagnes: readonly string[] | null;
  cadences: readonly string[];
  coeurs: readonly string[];
}

const enumere = (valeurs: readonly string[] | null) => (valeurs?.length ? z.enum(valeurs as [string, ...string[]]) : z.string());

const nomDePartie = (description: string) => z.string().regex(NOM_DE_PARTIE).describe(description);
const PARTIE_LUE = nomDePartie('le nom de la partie ; par défaut, la dernière ouverte par ce serveur').optional();

/** Les trois outils : la description (but, entrées, exemple, limites, frontière avec les deux autres) et le schéma. */
export function outils({ scenarios, campagnes, cadences, coeurs }: Enumerations) {
  return {
    nouvelle: {
      description: [
        `Commence une partie neuve d’un scénario de test ou d’une campagne du jeu, nommée \`partie\` : écrit l’en-tête de ${DOSSIER_DES_PARTIES}/<partie>.jsonl (il remplace une partie de ce nom) et rend la vue.`,
        '`scenario` : un id de sa liste, la partie lancée sur le scénario ; ou `campagne` : un id de sa liste, la partie ouverte à l’écran de campagne ; exactement l’un des deux. `graine` : la graine des dés (1 par défaut). `cadence` : manuel par défaut, chaque jet attend son verbe.',
        '`desFixes` : chaque dé se pose à la main, APRÈS le jet, par le verbe de pose que la ligne « verbes » de la vue nomme. `regles` : les règles maison, {id: valeur}. `coeur` : le cœur de règles de la partie, celui du jeu par défaut ; un héros d’une autre édition qu’il refuse ferme le lancement.',
        'Exemples : {"partie":"essai-1","scenario":"<id de scénario>","graine":7} ; {"partie":"campagne-1","campagne":"<id de campagne>"}.',
        'Ne sert pas à reprendre une partie : une partie existante se lit par `lire` et se joue par `jouer`, qui la rejouent depuis son fichier.',
      ].join('\n'),
      schema: {
        partie: nomDePartie('le nom de la partie : minuscules, chiffres, - et _'),
        scenario: enumere(scenarios).optional().describe('id du scénario de test ; ou `campagne`'),
        campagne: enumere(campagnes).optional().describe('id de la campagne du jeu ; ou `scenario`'),
        graine: z.number().int().optional().describe('graine des dés, 1 par défaut'),
        cadence: enumere(cadences).optional().describe('cadence des jets, manuel par défaut'),
        desFixes: z.boolean().optional().describe('vrai : chaque dé se pose à la main après le jet'),
        regles: z.record(z.string(), z.unknown()).optional().describe('règles maison {id: valeur}'),
        coeur: enumere(coeurs).optional().describe('cœur de règles de la partie, celui du jeu par défaut'),
      },
    },
    lire: {
      description: [
        'Lit la partie sans la changer : rien ne s’écrit. `quoi` choisit la lecture :',
        'vue (l’actif, la fenêtre qui tient la main et la signature de ses verbes, le jet en attente, les offres, les cibles ; en exploration, le groupe, son étage, son cap et ses gestes prêts à jouer) ;',
        'choix (les options nommées de la fenêtre courante, chacune avec sa clé de sélection ; à l’interlude, ce que compose chaque héros, une valeur fermée avec sa raison) ;',
        'offres (les offres ouvertes de l’actif ; `toutes` : les fermées avec leur raison ; `id` : les candidats d’une action ; chaque offre avec le geste qui la joue ; en exploration, tous les gestes du groupe ; à l’interlude, les Activités de chaque héros ; à l’écran d’un lieu, les offres de ses services) ;',
        'carte (les combattants, l’actif d’abord ; hors combat, les trajets depuis le lieu du groupe avec leurs modes, durées, gestes ou refus et les cadences offertes ; les héros du groupe et leur id, puis les entités de la scène) ;',
        'cases (les cases atteignables au tour de l’actif, avec leur coût) ;',
        'fiche (la fiche du combattant `id`, ses objets par leur id, un * sur ceux qu’il tient ou porte) ; journal (ses dernières lignes ; `depuis` k ; `ligne` m pour une entrée longue) ;',
        'carnet (les affaires et leurs indices, les rumeurs entendues, les objectifs du groupe avec leur poseur, leur échéance, leur montant et leur état, les Ambitions et leurs étapes franchies ou à faire) ;',
        'verbes (la signature du verbe `id`, ou les verbes dont le nom contient `id` ; sans partie).',
        'Toute liste se lit par pages, `depuis` k ; une sortie dit l’appel qui donne la suite.',
        'Exemples : {"quoi":"vue"} ; {"quoi":"offres","id":"<id d’offre>"} ; {"quoi":"verbes","id":"Roll"}.',
        'Pour agir, `jouer` ; pour commencer, `nouvelle`.',
      ].join('\n'),
      schema: {
        quoi: z.enum(LECTURES).describe('la lecture'),
        partie: PARTIE_LUE,
        id: z.string().optional().describe('offres : une action ; fiche : un combattant ; verbes : un verbe, ou un morceau de nom'),
        depuis: z.number().int().min(0).optional().describe('le rang du premier élément de la page'),
        ligne: z.number().int().min(0).optional().describe('journal : la première ligne d’une entrée plus haute que la page'),
        toutes: z.boolean().optional().describe('offres : les fermées aussi, avec leur raison'),
      },
    },
    jouer: {
      description: [
        'Joue une SUITE de gestes sur la partie, dans l’ordre ; chaque geste appliqué s’écrit au fichier. Un geste est',
        'un verbe du noyau, {"verbe":"<nom>","args":[…],"siege":0} : une offre de la barre de l’actif se joue par le verbe qu’elle déclare (`lire` {"quoi":"offres"} donne le geste de chacune, `lire` {"quoi":"offres","id":…} ceux de ses candidats) ; la ligne « verbes » de la vue donne la signature de ceux de la fenêtre qui tient la main, et l’id d’étape (pid) qu’ils attendent ; tout autre verbe du noyau se joue aussi (`lire` {"quoi":"verbes","id":"<morceau>"}).',
        '`args` est le tableau des arguments, contrôlé contre le type du verbe : un point s’écrit {"x":3,"y":6}, `null` saute un argument optionnel, une porte se désigne par son id. `siege` joue un verbe au nom d’un siège.',
        `Une affaire du tour de campagne s’ouvre d’elle-même et se joue par les mêmes gestes : une rencontre se rend au tour à la fin du combat, une visite par le geste de l’hôte {"verbe":"${RENDRE_LA_VISITE}"}, une fois le site quitté.`,
        `Le premier geste refusé arrête la suite : rien de lui ne s’écrit, la réponse dit combien sont passés, et pourquoi. Une seule vue à la fin. Au plus ${GESTES_PAR_APPEL} gestes.`,
        'Une offre qui vise arme une intention : le clic du champ la commet sur sa cible (ligne « champ » de la vue, un id de la ligne « cibles » ou une case). Le premier clic d’une case montre l’aperçu, le même clic le confirme.',
        'Exemple, une offre qui vise, sa cible, le jet de la fenêtre, son dé posé à 11, et sa confirmation : {"gestes":[{"verbe":"<verbe de l’offre qui vise>","args":[…]},{"verbe":"<clic du champ>","args":["<cible>"]},{"verbe":"<jet>"},{"verbe":"<pose du dé>","args":[11]},{"verbe":"<confirmation>"}]}, chaque nom lu à `lire` {"quoi":"offres"} et aux lignes « champ », « cibles » et « verbes ».',
        'Pour lire sans agir, `lire`.',
      ].join('\n'),
      schema: {
        gestes: z.array(
          z.object({ verbe: z.string().min(1), args: z.array(z.unknown()).optional(), siege: z.number().int().optional() }).strict(),
        ).min(1).max(GESTES_PAR_APPEL).describe('les gestes, joués dans l’ordre'),
        partie: PARTIE_LUE,
      },
    },
  } as const satisfies Record<NomDOutil, { description: string; schema: z.ZodRawShape }>;
}
