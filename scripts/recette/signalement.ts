/**
 * REJOUE UN SIGNALEMENT (MyEdO/game#7765), le fichier d'un joueur ou le texte qu'il a collé, enregistré dans un fichier, au
 * commit de sa version (`Signalement.version`) : `npm run signalement:rejouer -- <fichier> [<jeu>]`, le nom d'un des `JEUX`,
 * celui que la page du signalement ouvre (`Signalement.page`), attendu dès que le fichier porte une partie. Chaque partie retenue se refait appel par appel (`refaireLaPartie`) ; la sortie dit le message,
 * l'écran, les réglages, les derniers éléments pressés, la console et les erreurs de la page, et pour chaque partie ses
 * derniers appels, les lents, son premier écart et la pile de l'erreur que son dernier appel lève. L'état atteint s'écrit à
 * côté du fichier, en sauvegarde, une par partie, avec l'image de l'écran, le document affiché et l'ouvrage d'un atelier
 * (`Signalement.ouvrage`), que cet atelier rouvre. Code de sortie 1 sur un écart.
 */
import { readFileSync } from 'node:fs';
import { valider } from '../../src/hote/partie';
import { rejouerLeSignalement } from './rejeuDuSignalement';

const [fichier, nom] = process.argv.slice(2);
valider(fichier, 'usage : npm run signalement:rejouer -- <fichier> [<jeu>]');
process.exitCode = await rejouerLeSignalement(readFileSync(fichier, 'utf8'), fichier, nom, (ligne) => process.stdout.write(`${ligne}\n`));
