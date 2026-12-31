/**
 * REJOUE UN SIGNALEMENT (MyEdO/game#7765), le fichier d'un joueur ou le texte qu'il a collé, enregistré dans un fichier, au
 * commit de sa version (`Signalement.version`) : `npm run signalement:rejouer -- <fichier> [<jeu>]`, le nom d'un des `JEUX`,
 * celui que la page du signalement ouvre (`Signalement.page`), attendu dès que le fichier porte une partie. Chaque partie retenue se refait appel par appel (`refaireLaPartie`) ; la sortie dit le message,
 * l'écran, les réglages, les derniers éléments pressés, la console et les erreurs de la page, et pour chaque partie ses
 * derniers appels, les lents, son premier écart et la pile de l'erreur que son dernier appel lève. L'état atteint s'écrit à
 * côté du fichier, en sauvegarde, une par partie, avec l'image de l'écran, le document affiché et l'ouvrage d'un atelier
 * (`Signalement.ouvrage`), que cet atelier rouvre. Code de sortie 1 sur un écart.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ErreurDeGeste, valider } from '../../src/hote/partie';
import { lireLeSignalement, refaireLaPartie, type Signalement } from '../../src/hote/signalement';
import { snapshotSave } from '../../src/noyau/index';

/** Les jeux qui se rejouent, par le nom que la commande attend : le module et l'export de chacun. */
const JEUX = Object.freeze([
  { nom: 'skeggi', module: '../../projets/lustrie/skeggi.ts', jeu: 'contenu' },
  { nom: 'lustrie', module: '../../projets/lustrie/partie.ts', jeu: 'JEU' },
  { nom: 'ubersreik', module: '../../projets/ubersreik/contenu.ts', jeu: 'contenu' },
  { nom: 'chroniques', module: '../../projets/chroniques/contenu.ts', jeu: 'contenu' },
  { nom: 'malepierre', module: '../../projets/malepierre/partie.ts', jeu: 'JEU' },
  { nom: 'roguelite', module: '../../projets/roguelite/src/noyau/partie.ts', jeu: 'JEU_DU_ROGUELITE' },
  { nom: 'test', module: '../../src/noyau/banc.testkit.ts', jeu: 'JEU_DE_TEST' },
].map<Readonly<{ nom: string; module: string; jeu: string }>>(Object.freeze));
const NOMS_DES_JEUX = JEUX.map((j) => j.nom).join(', ');

const DERNIERS = 5;
const PRESSIONS = 12;
/** La durée, en millisecondes, d'un appel que le joueur sent passer. */
const LENT = 500;
const pileDe = (erreur: unknown): string => (erreur instanceof Error ? erreur.stack ?? erreur.message : String(erreur));

/** Rejoue le signalement du fichier `fichier` au jeu `nom`, chaque ligne dite par `dire`, et rend le code de sortie. */
export async function rejouerLeSignalement(fichier: string, nom: string | undefined, dire: (ligne: string) => void): Promise<0 | 1> {
  const s = await lireLeSignalement(readFileSync(fichier, 'utf8'));

  dire(`${s.page}, version ${s.version ?? 'inconnue'}, le ${s.quand}, ${s.navigateur}\n« ${s.message} »`);
  dire(`écran ${s.ecran.largeur} × ${s.ecran.hauteur}, densité ${s.ecran.densite}${s.ecran.tactile ? ', tactile' : ''} ; stockage : ${JSON.stringify(s.stockage)}`);
  for (const p of s.pressions.slice(-PRESSIONS)) dire(`${p.quand} pressé « ${p.texte} » ${JSON.stringify(p.attributs)}`);
  for (const l of s.console) dire(`${l.quand} console.${l.niveau} : ${l.texte}`);
  for (const e of s.erreurs) dire(`erreur de la page : ${e.pile ?? `${e.message} (${e.source ?? 'sans source'})`}`);
  if (s.document) writeFileSync(`${fichier}.html`, s.document);
  if (s.image) {
    const [, type, contenu] = /^data:image\/(\w+);base64,(.*)$/.exec(s.image) ?? [];
    if (contenu) writeFileSync(`${fichier}.${type}`, Buffer.from(contenu, 'base64'));
  }
  if (s.ouvrage) {
    const ouvrage = `${fichier}.ouvrage.json`;
    writeFileSync(ouvrage, s.ouvrage.contenu);
    dire(`ouvrage « ${s.ouvrage.nom} » : ${ouvrage}`);
  }
  return s.parties.length ? await rejouerLesParties(s, fichier, nom, dire) : 0;
}

/** Rejoue les parties du signalement `s`, l'état atteint de chacune écrit à côté de `fichier` : 1 sur un écart. */
async function rejouerLesParties(s: Signalement, fichier: string, nom: string | undefined, dire: (ligne: string) => void): Promise<0 | 1> {
  const choisi = JEUX.find((j) => j.nom === nom);
  if (!choisi) throw new ErreurDeGeste('validation', `ce signalement porte une partie : son jeu attendu, parmi ${NOMS_DES_JEUX}`);
  const jeu = ((await import(choisi.module)) as Record<string, Parameters<typeof refaireLaPartie>[1]>)[choisi.jeu];
  let code: 0 | 1 = 0;
  s.parties.forEach((retenue, i) => {
    const { partie, erreur, ecart } = refaireLaPartie(retenue, jeu);
    dire(`\npartie ${i + 1} : ${retenue.appels.length} appels depuis « ${retenue.depart.save.sceneLabel} »`);
    for (const a of retenue.appels.slice(-DERNIERS)) dire(`  ${a.geste} ${JSON.stringify(a.args).slice(0, 200)}${a.erreur ? ` : ${a.erreur}` : ''}`);
    for (const [rang, a] of retenue.appels.entries()) if (a.ms >= LENT) dire(`  lent : appel ${rang + 1}, ${a.geste}, ${a.ms} ms chez le joueur`);
    if (ecart) {
      dire(`  écart à l’appel ${ecart.rang + 1}, ${ecart.geste} : attendu ${ecart.attendu}, obtenu ${ecart.obtenu}`);
      code = 1;
    }
    if (erreur !== null) dire(`  ${pileDe(erreur)}`);
    const atteint = `${fichier}.partie-${i + 1}.json`;
    writeFileSync(atteint, JSON.stringify(snapshotSave(partie.etat(), s.quand)));
    dire(`  état atteint : ${atteint}`);
    partie.fermer();
  });
  return code;
}

if (import.meta.main) {
  const [fichier, nom] = process.argv.slice(2);
  valider(fichier, 'usage : npm run signalement:rejouer -- <fichier> [<jeu>]');
  process.exitCode = await rejouerLeSignalement(fichier, nom, (ligne) => process.stdout.write(`${ligne}\n`));
}
