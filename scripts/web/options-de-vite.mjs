// Les options de vite de toute construction du dépôt : les pages du kit (`construire-une-page.mjs`) et le pont de Godot
// (`hotes/godot/construire.mjs`). Un module sans écriture, que le pont lit sans acquérir le constructeur de pages. #5192

/** Les options de vite depuis le dossier `racine`, sans configuration de projet ni dossier public. Un JSON s'embarque en un
 *  texte que `JSON.parse` lit d'un bloc : aucun module du dépôt n'en importe un champ par son nom. */
export const optionsDeVite = (racine) => ({ root: racine, configFile: false, publicDir: false, logLevel: 'warn', json: { namedExports: false } });
/** La sortie de toute construction du dépôt : elle laisse le reste de son dossier, sans mesure de compression. */
export const SORTIE_DE_VITE = { emptyOutDir: false, reportCompressedSize: false };
