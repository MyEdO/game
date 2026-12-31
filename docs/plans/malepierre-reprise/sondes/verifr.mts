import { readFileSync } from 'node:fs';
import { composerLeJeu } from '/tmp/wt-r/src/hote/catalogue';
import { COMPOSITION } from '/tmp/wt-r/projets/malepierre/livre';
import { parseProject } from '/tmp/wt-r/src/noyau/worldMap';
const cat = composerLeJeu(COMPOSITION); console.log('composition ok');
parseProject(JSON.parse(readFileSync('/tmp/wt-r/projets/malepierre/malepierre-projet.json', 'utf8')), cat); console.log('projet ok');
await import('/tmp/wt-r/projets/malepierre/partie'); console.log('jeu ok');
