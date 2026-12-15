// Les options de vite de toute construction du dépôt : les pages du kit (`construire-une-page.mjs`) et le pont de Godot
// (`hotes/godot/construire.mjs`). Un module sans écriture, que le pont lit sans acquérir le constructeur de pages. #5192

/** Les options de vite depuis le dossier `racine`, sans configuration de projet ni dossier public. */
export const optionsDeVite = (racine) => ({ root: racine, configFile: false, publicDir: false, logLevel: 'warn' });
/** La sortie de toute construction du dépôt : elle laisse le reste de son dossier, sans mesure de compression. */
export const SORTIE_DE_VITE = { emptyOutDir: false, reportCompressedSize: false };
