/**
 * LA TABLE DE TEST DE L'HÔTE TEXTE (#2898 lot D) : l'hôte (`creerHote`) sur un disque en mémoire et sur le
 * seul catalogue commun des scénarios, et ses trois outils
 * appelés comme le serveur MCP les appelle, entrées validées comprises. Une partie par contexte JS : une table neuve
 * ferme la précédente, et `fermerLaTable` ferme la dernière.
 */
import { creerHote, type Disque, type EntreesDeLire, type EntreesDeNouvelle, type GesteDeLAgent, type Reponse } from './serveur';
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import type { JeuOuvert } from '../../src/hote/partie';
import { jouerUnGeste, type PartieRejouee } from './partieTexte';
import { choisirSansJoueur } from '../../src/hote/rencontre';
import { fenetreADessiner } from '../../src/hote/gestes';
import { appelDuGeste } from '../../src/hote/elements';
import type { Geste } from '../../src/hote/geste';
import { fenetreDuJeu } from '../../src/noyau';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';

/** Le nom de la partie d'une table. */
export const PARTIE = 'p';

let derniere: ReturnType<typeof creerHote> | null = null;

/** Ferme la partie de la dernière table. */
export function fermerLaTable(): void {
  derniere?.fermer();
  derniere = null;
}

/** Une réponse et ses lignes. */
const avecLignes = (r: Reponse) => ({ ...r, lignes: r.texte.split('\n') });

/** Une table : la partie `PARTIE` posée à `texte` (aucune sans lui), les trois outils, le fichier et ses verrous ;
 *  l'hôte joue le catalogue commun et les scénarios `scenarios` que remet un jeu, sous ce que ce jeu déclare (`jeu`, le
 *  contenu du commun à défaut, `creerHote`). */
export function table(texte?: string, scenarios: ContenuDUnJeu['scenarios'] = [], jeu: Partial<JeuOuvert> = {}) {
  fermerLaTable();
  const fichiers = new Map<string, string>(texte === undefined ? [] : [[PARTIE, texte]]);
  const tenues = new Set<string>();
  const disque: Disque = {
    lire: (nom) => fichiers.get(nom) ?? null,
    ecrire: (nom, t) => void fichiers.set(nom, t),
    ajouter: (nom, t) => void fichiers.set(nom, (fichiers.get(nom) ?? '') + t),
    prendre: (nom) => (tenues.add(nom), null),
    rendre: (nom) => void tenues.delete(nom),
  };
  const hote = creerHote(disque, { ...contenuDuCommun, scenarios, ...jeu });
  derniere = hote;
  return {
    hote,
    disque,
    nouvelle: (scenario: string, options: Omit<EntreesDeNouvelle, 'partie' | 'scenario'> = {}) => avecLignes(hote.nouvelle({ partie: PARTIE, scenario, ...options })),
    lire: (quoi: EntreesDeLire['quoi'], options: Omit<EntreesDeLire, 'quoi'> = {}) => avecLignes(hote.lire({ quoi, partie: PARTIE, ...options })),
    jouer: (...gestes: GesteDeLAgent[]) => avecLignes(hote.jouer({ gestes, partie: PARTIE })),
    fichier: () => fichiers.get(PARTIE) ?? '',
    tenues,
  };
}

/** Joue sur `t` le départage de l'Initiative qui ouvre le combat, s'il tient la main : chaque dé à jeter que dit la vue,
 *  puis l'étape ; `lue` reçoit chaque réponse. */
export function departagerLInitiative(t: ReturnType<typeof table>, lue: (nom: string, r: Reponse) => void = reussie): void {
  for (let vue = t.lire('vue').texte; /étape \S+ departageDAgilite/.test(vue); vue = t.lire('vue').texte) {
    for (const [, id] of vue.matchAll(/(\S+) Agilité à\s+jeter/g)) lue('jetLancer', t.jouer(verbe('jetLancer', 'cascadeEnBande', id)));
    lue('jetValider', t.jouer(verbe('jetValider', 'cascade')));
  }
}

function reussie(nom: string, r: Reponse): void {
  if (r.erreur) throw new Error(`${nom} : ${r.texte}`);
}

/** Une partie neuve de `scenario` (graine 7), l'Initiative départagée, ses `gestes` joués un par un, chacun appliqué. */
export function partie(scenario: string, ...gestes: GesteDeLAgent[]) {
  const t = table();
  reussie(scenario, t.nouvelle(scenario, { graine: 7 }));
  departagerLInitiative(t);
  for (const g of gestes) reussie(JSON.stringify(g), t.jouer(g));
  return t;
}

/** Un verbe du noyau, ses arguments. */
export const verbe = (nom: string, ...args: unknown[]): GesteDeLAgent => ({ verbe: nom, args });

/** Ferme la carte d'entrée de la première scène, qui tient la main à l'ouverture d'un scénario d'exploration. #4123 */
export const ENTRER = verbe('jetValider', 'cascade');

/** Joue sur `r` le geste attendu de chaque fenêtre, ou son choix sans joueur, ou son premier geste ouvert, jusqu'au repos ;
 *  un Point de Destin s'y dépense pour survivre, ou pour éviter le coup d'avant les Dégâts. LDB 17 l.29-32 */
export function fermerLesFenetres(r: PartieRejouee): void {
  for (;;) {
    const e = r.partie.etat();
    const tenue = fenetreDuJeu(e);
    if (!tenue) return;
    if (e.pendingFateSave && tenue.cle === 'destin') {
      jouerUnGeste(r, { type: 'fenetreChoisir', args: ['destin', 'issue', e.pendingFateSave.source === 'avantLesDegats' ? 'eviter' : 'survivre'] });
      continue;
    }
    const gestes = fenetreADessiner(e)?.gestes ?? [];
    const attendu = gestes.find((g) => g.attendu);
    const suite = attendu ? appelDuGeste(attendu) : choisirSansJoueur(tenue, e) ?? gestes.filter((g) => g.ouvert && !g.reglage && !g.aChoisir).map(appelDuGeste)[0];
    if (!suite) throw new Error(`la fenêtre ${tenue.cle} n’offre aucun geste`);
    jouerUnGeste(r, suite as Geste);
  }
}
