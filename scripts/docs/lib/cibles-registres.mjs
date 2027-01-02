/** Dossier des catalogues dont les schémas composent SCHEMA_DEFS. */
export const RACINE_DES_CATALOGUES = 'src/data';

/**
 * `importDir` : chemin (relatif au fichier `out`) d'où importer chaque entrée. Défaut `./defs`
 * (les entrées vivent dans un sous-dossier `defs/`). Mettre `.` quand les fichiers sont à plat
 * dans le même dossier que l'index (cas des scénarios).
 * `idUnion` (option PAR registre) : émet AUSSI une union de littéraux `export type <typeName> =`
 * extraite des champs `<field>` littéraux des defs (`champsLitteraux`) — typage RÉEL des ids côté
 * consommateurs TS. Avec `idUnion.out`, l'union s'écrit dans ce module à part (chemin depuis la racine),
 * et le registre des définitions ne la porte plus : un consommateur lit les ids sans importer les defs.
 * Avec `idUnion.par`, émet AUSSI `export type <par.typeName> = { <valeur>: <ids> }` : les ids rangés par la valeur
 * littérale du champ `par.field` de leur entrée (`idsParChamp`), le typage d'un id par sorte (la nature d'un motif).
 * `fields` (option PAR registre) : quand un module de def exporte PLUSIEURS noms (pas 1 seul via
 * `exportName`), liste ces noms → chaque entrée du tableau généré devient `{ champ1, champ2, … }`
 * (ex. `src/data/schemas/defs/` : `file` + `schema`).
 * `constFields` (option PAR registre, avec `fields`) : champs de VALEUR LITTÉRALE ajoutés à chaque
 * entrée générée — ce que le def ne déclare pas parce que c'est une propriété du REGISTRE (la
 * racine `root` d'un dataset : le def dit son fichier, le registre dit d'où il vient).
 * `vocabulaire` (option PAR registre, #2968 P-art) : la table `id → libellé` de ses defs, lue aux champs
 * littéraux `id` et `libelle` (`vocabulaireDuRegistre`, `scripts/gen-registry.mjs`), s'écrit sous `nom` dans
 * `SORTIE_VOCABULAIRES_D_ART` : un VOCABULAIRE (`src/data/schemas/grammaire/vocabulaires.ts`), donc l'espace
 * `vocabulaire:<nom>` de l'index des ids, que `TYPES` (`src/data/schemas/grammaire/ref.ts`) peut déclarer.
 * @type {{ dir:string, out:string, exportName?:string, arrayName:string, type?:string, typeFrom?:string, importDir?:string, idUnion?:{ typeName:string, field:string, out?:string, par?:{ field:string, typeName:string } }, vocabulaire?:{ nom:string, id:string, libelle:string }, fields?:string[], constFields?:Record<string,string> }[]}
 */
export const REGISTRIES = [
  {
    // Scénarios de test : fichiers À PLAT dans le dossier (pas de sous-dossier defs/).
    dir: 'src/scenes/test-scenarios',
    out: 'src/scenes/test-scenarios/_registry.generated.ts',
    exportName: 'scenario',
    arrayName: 'SCENARIOS',
    type: 'TestScenario',
    typeFrom: './_shared',
    importDir: '.',
  },
  {
    // Icônes UI SVG maison (24×24, currentColor — remplacent les emojis) : 1 famille = 1 fichier defs/.
    // + union `IconIdGenerated` des ids déclarés, à part dans `src/data/schemas/` → `IconId` (types.ts) est un VRAI type fermé.
    dir: 'src/data/schemas/icons/defs',
    out: 'src/data/schemas/icons/_registry.generated.ts',
    exportName: 'icons',
    arrayName: 'ICON_FAMILIES',
    type: 'IconFamily',
    typeFrom: './types',
    idUnion: { typeName: 'IconIdGenerated', field: 'id', out: 'src/data/schemas/icones.generated.ts' },
  },
  {
    // Fonds d'ambiance (dessin SVG que chaque hôte trace à ses couleurs) : 1 illustration stylisée = 1 fichier defs/.
    dir: 'src/data/schemas/fonds/defs',
    out: 'src/data/schemas/fonds/_registry.generated.ts',
    exportName: 'fond',
    arrayName: 'FOND_DEFS',
    type: 'FondDef',
    typeFrom: './types',
    vocabulaire: { nom: 'fonds', id: 'id', libelle: 'label' },
  },
  {
    // Façades composées (mur, ouvertures et décors ancrés) : 1 façade = 1 fichier defs/.
    dir: 'src/noyau/monde/facades/defs',
    out: 'src/noyau/monde/facades/_registry.generated.ts',
    exportName: 'facade',
    arrayName: 'FACADE_DEFS',
    type: 'FacadeAppearanceDef',
    typeFrom: '.',
    vocabulaire: { nom: 'facades', id: 'id', libelle: 'label' },
  },
  {
    // Couches de paysage (dessin SVG que l'hôte trace à ses couleurs, empilées en un paysage) : 1 famille = 1 fichier defs/.
    dir: 'src/data/schemas/paysages/defs',
    out: 'src/data/schemas/paysages/_registry.generated.ts',
    exportName: 'couches',
    arrayName: 'FAMILLES_DE_COUCHES',
    type: 'FamilleDeCouches',
    typeFrom: './types',
    idUnion: { typeName: 'IdDeCoucheGenere', field: 'id', out: 'src/data/schemas/paysages.generated.ts' },
  },
  {
    // Motifs de carte (symboles semés ou posés, en variantes figées que l'hôte trace aux teintes du thème) : 1 famille = 1 fichier defs/.
    dir: 'src/data/schemas/motifs/defs',
    out: 'src/data/schemas/motifs/_registry.generated.ts',
    exportName: 'motifs',
    arrayName: 'FAMILLES_DE_MOTIFS',
    type: 'FamilleDeMotifs',
    typeFrom: './types',
    idUnion: { typeName: 'IdDeMotifGenere', field: 'id', out: 'src/data/schemas/motifs.generated.ts', par: { field: 'nature', typeName: 'IdsDeMotifParNature' } },
  },
  {
    // Sons (assets CC0) : 1 son (avec variantes) = 1 fichier defs/ ; vocabulaire `sons`, que désigne un effet.
    dir: 'src/data/schemas/sons/defs',
    out: 'src/data/schemas/sons/_registry.generated.ts',
    exportName: 'sound',
    arrayName: 'SOUND_DEFS',
    type: 'SoundDef',
    typeFrom: './types',
    vocabulaire: { nom: 'sons', id: 'id', libelle: 'label' },
  },
  {
    // Schémas zod du contrat de donnée : 1 dataset `src/data/*.json` = 1 fichier defs/,
    // exportant `file` (nom du .json) + `schema` (zod). `fields` (2 exports par module, pas 1
    // seul) → entrées `{ file, schema }` plutôt qu'un tableau plat d'un seul type.
    dir: 'src/data/schemas/defs',
    out: 'src/data/schemas/_registry.generated.ts',
    arrayName: 'SCHEMA_DEFS',
    type: 'SchemaDef',
    typeFrom: './types',
    fields: ['file', 'schema', 'famille', 'exposition'],
    optionalFields: ['meta'],
    constFields: { root: `'${RACINE_DES_CATALOGUES}'` },
  },
  {
    // Schémas zod des documents de la 2ᵉ racine (`src/scenes`) : 1 projet de campagne = 1 fichier
    // defs-scenes/, exportant `file` (chemin RELATIF à la racine, pas un basename), `schema` et
    // `famille`. Les modules de FORME du même dossier (scene/worldmap/narratif/projet) n'exportent
    // pas `file` : le collecteur les saute (cf. `genOne`, registres à champ `file`).
    dir: 'src/data/schemas/defs-scenes',
    out: 'src/data/schemas/_registry-scenes.generated.ts',
    importDir: './defs-scenes',
    arrayName: 'SCHEMA_DEFS_SCENES',
    type: 'SchemaDef',
    typeFrom: './types',
    fields: ['file', 'schema', 'famille', 'exposition'],
    optionalFields: ['meta'],
    constFields: { root: "'src/scenes'" },
  },
];

/** Les sorties de la PHASE 2 (`scripts/gen-espaces.mts`, qui les lit ici). */
export const SORTIES_DES_ESPACES = {
  ids: 'src/data/_ids.generated.ts',
  typesDesIds: 'src/data/schemas/_ids.generated.ts',
  cles: 'src/data/schemas/_cles-de-dataset.generated.ts',
  racines: 'src/data/_racines-vivantes.generated.ts',
  catalogue: 'src/data/schemas/_catalogue.generated.ts',
  atelier: 'src/data/schemas/_fichiers-de-l-atelier.generated.json',
};

/** La sortie des VOCABULAIRES D'ART (option `vocabulaire`), écrite par la phase 1, que lisent
 *  `grammaire/vocabulaires.ts` et `grammaire/ref.ts`. */
export const SORTIE_VOCABULAIRES_D_ART = 'src/data/schemas/_vocabulaires-d-art.generated.ts';

/** Tous les fichiers que ce générateur écrit EN ENTIER, phase 2 comprise — ses cibles dans `GENERATORS` (build-all.mjs). */
export const SORTIES = [...REGISTRIES.flatMap((r) => [r.out, ...(r.idUnion?.out ? [r.idUnion.out] : [])]), SORTIE_VOCABULAIRES_D_ART, ...Object.values(SORTIES_DES_ESPACES)];

export const SORTIE_FORMATS = 'src/noyau/persistance/formats.generated.ts'

/** La seconde cible de `scripts/gen-formats.mjs` : la forme de la sauvegarde et des contenus de projet, que `relecture.ts` lit. */
export const SORTIE_FORMES = 'src/noyau/persistance/formes.generated.ts'

/** La cible de `scripts/gen-verbes.mjs` : les paramètres des verbes de la partie, que les hôtes du noyau lisent. */
export const SORTIE_VERBES = 'src/hote/verbes.generated.ts'

/** La seconde cible de `scripts/gen-verbes.mjs` : les noms de paramètre que les libellés `parametre.*` typent. */
export const SORTIE_NOMS_DE_PARAMETRE = 'src/i18n/nomsDeParametre.generated.ts'

/** La cible de `scripts/gen-combattants-de-l-etat.mjs` : les chemins des combattants de l'état, que `transitionDuJeu` lit. */
export const SORTIE_COMBATTANTS_DE_L_ETAT = 'src/noyau/combattantsDeLEtat.generated.ts'

/** Le texte que lit à la place de chaque cible tirée des types le programme qui la tire (`recouvrement` de `repoProgram`) :
 *  les modules que ces types importent la citent, et son contenu ne change rien à ce qu'on y lit (#5436). */
export const AMORCES_DES_TYPES = Object.freeze({
  [SORTIE_FORMATS]: "export const FORMAT_SAVE: string = '', FORMAT_ROSTER: string = '', FORMAT_EXPORT_HEROS: string = '', FORMAT_CALQUES: string = '';\nexport const FORMAT_DES_CONTENUS_DE_PROJET: Readonly<Record<string, string>> = {};\n",
  [SORTIE_FORMES]: "export const FORMES_PERSISTEES: string = '';\n",
  [SORTIE_NOMS_DE_PARAMETRE]: 'export type NomDeParametre = string;\n',
  [SORTIE_COMBATTANTS_DE_L_ETAT]: "import type { EtatDeJeu } from './etat';\nexport const CHEMINS_DES_COMBATTANTS: readonly (readonly [keyof EtatDeJeu, ...string[]])[] = [];\n",
})

/** La cible de `scripts/gen-etats-a-auteur.mjs` : les États dont la pose nomme son auteur, que `conditions.ts` type. */
export const SORTIE_ETATS_A_AUTEUR = 'src/engine/etatsAAuteur.generated.ts'
