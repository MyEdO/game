/**
 * REJOUE UN SIGNALEMENT (MyEdO/game#7765) : `npm run signalement:rejouer -- <fichier> [<module du jeu> <export>]`, par exemple
 * `projets/lustrie/skeggi.ts contenu`, le jeu que la page du signalement ouvre (`Signalement.page`), attendu dès que le
 * fichier porte une partie. Chaque partie retenue se refait appel par appel (`refaireLaPartie`) ; la sortie dit le message,
 * l'écran, les réglages, les derniers éléments pressés, la console et les erreurs de la page, et pour chaque partie ses
 * derniers appels, les lents, son premier écart et la pile de l'erreur que son dernier appel lève. L'état atteint s'écrit à
 * côté du fichier, en sauvegarde, une par partie, avec l'image de l'écran, le document affiché et l'ouvrage d'un atelier
 * (`Signalement.ouvrage`), que cet atelier rouvre. Code de sortie 1 sur un écart.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { valider } from '../../src/hote/partie';
import { lireLeSignalement, refaireLaPartie, type Signalement } from '../../src/hote/signalement';
import { snapshotSave } from '../../src/noyau/index';

const DERNIERS = 5;
const PRESSIONS = 12;
/** La durée, en millisecondes, d'un appel que le joueur sent passer. */
const LENT = 500;
const dire = (ligne: string): void => { process.stdout.write(`${ligne}\n`); };
const pileDe = (erreur: unknown): string => (erreur instanceof Error ? erreur.stack ?? erreur.message : String(erreur));

const [fichier, module, nom] = process.argv.slice(2);
valider(fichier, 'usage : npm run signalement:rejouer -- <fichier> [<module du jeu> <export>]');
const s = lireLeSignalement(readFileSync(fichier, 'utf8'));

dire(`${s.page}, version ${s.version ?? 'inconnue'}, le ${s.quand}, ${s.navigateur}\n« ${s.message} »`);
dire(`écran ${s.ecran.largeur} × ${s.ecran.hauteur}, densité ${s.ecran.densite}${s.ecran.tactile ? ', tactile' : ''} ; stockage : ${JSON.stringify(s.stockage)}`);
for (const p of s.pressions.slice(-PRESSIONS)) dire(`${p.quand} pressé « ${p.texte} » ${JSON.stringify(p.attributs)}`);
for (const l of s.console) dire(`${l.quand} console.${l.niveau} : ${l.texte}`);
for (const e of s.erreurs) dire(`erreur de la page : ${e.pile ?? `${e.message} (${e.source ?? 'sans source'})`}`);
writeFileSync(`${fichier}.html`, s.document);
if (s.image) {
  const [, type, contenu] = /^data:image\/(\w+);base64,(.*)$/.exec(s.image) ?? [];
  if (contenu) writeFileSync(`${fichier}.${type}`, Buffer.from(contenu, 'base64'));
}
if (s.ouvrage) {
  const ouvrage = `${fichier}.ouvrage.json`;
  writeFileSync(ouvrage, s.ouvrage.contenu);
  dire(`ouvrage « ${s.ouvrage.nom} » : ${ouvrage}`);
}
if (s.parties.length) await rejouer(s.parties);

async function rejouer(parties: Signalement['parties']): Promise<void> {
  valider(module && nom, 'ce signalement porte une partie : son module du jeu et son export attendus');
  const jeu = ((await import(pathToFileURL(resolve(module)).href)) as Record<string, Parameters<typeof refaireLaPartie>[1]>)[nom];
  valider(jeu, `aucun jeu ${nom} dans ${module}`);
  parties.forEach((retenue, i) => {
    const { partie, erreur, ecart } = refaireLaPartie(retenue, jeu);
    dire(`\npartie ${i + 1} : ${retenue.appels.length} appels depuis « ${retenue.depart.sceneLabel} »`);
    for (const a of retenue.appels.slice(-DERNIERS)) dire(`  ${a.geste} ${JSON.stringify(a.args).slice(0, 200)}${a.erreur ? ` : ${a.erreur}` : ''}`);
    for (const [rang, a] of retenue.appels.entries()) if (a.ms >= LENT) dire(`  lent : appel ${rang + 1}, ${a.geste}, ${a.ms} ms chez le joueur`);
    if (ecart) {
      dire(`  écart à l’appel ${ecart.rang + 1}, ${ecart.geste} : attendu ${ecart.attendu}, obtenu ${ecart.obtenu}`);
      process.exitCode = 1;
    }
    if (erreur !== null) dire(`  ${pileDe(erreur)}`);
    const atteint = `${fichier}.partie-${i + 1}.json`;
    writeFileSync(atteint, JSON.stringify(snapshotSave(partie.etat(), retenue.arrivee.savedAt)));
    dire(`  état atteint : ${atteint}`);
    partie.fermer();
  });
}
