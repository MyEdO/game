/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { graineDEntropie } from '../../src/hote/entropie';
import type { FicheOuverte } from '../../src/hote/elements';
import type { OngletDeFiche } from '../kit/ficheDeScene';
import { poserLesCouches } from '../kit/pose';
import { creationDAtelier } from './creationDAtelier';
import { brancherLesGestesDAtelier } from './gestesDAtelier';
import { monterLaSceneDesRencontres } from './sceneDesRencontres';
import { dessinsSansPartie, installerLaPage, racineDeLaPage } from './page';
import { tenirLOuvrage } from './signalement';
import { type ProjetDAtelier, type PageOuverte, type Etape, SANS_SAISIE } from './pageDAtelier/tenue';
import { unDialogueEstOuvert, afficher, fermerLeDialogue, revenirA, montrer, etape, dire, dessiner } from './pageDAtelier/vue';
import { brancherImpression, fiches } from './pageDAtelier/sorties';
import { charger, montrerLaLecture, jouerUnGeste } from './pageDAtelier/gestes';
import { menerLesRencontres } from './pageDAtelier/rencontres';

export { motsDuFiltre, pourLeFiltre } from '../kit/saisies';
export { texteDuCatalogue } from './ficheDePnj';
export type { FicheDuCatalogue, FaitDuCatalogue, SectionsDuCatalogue } from './ficheDePnj';
export type { BaseDuPersonnage, ListeDAtelier } from './saisieDAtelier';
export type { BilanDeLaRencontre } from './rencontresDAtelier';
export type { SaisieDAtelier, SourceDeListe } from './gestesDAtelier';
export type {
  CreationLaissee,
  DonneesDuCatalogue,
  EncadreDAtelier,
  FicheLue,
  LieuDAtelier,
  MembreRegarde,
  OngletDAtelier,
  SorteDeCreation,
} from './vueDAtelier';
export type { ProjetDAtelier } from './pageDAtelier/tenue';

export function pageDAtelier(configurer: (tirerUneGraine: () => number) => ProjetDAtelier) {
  return (racine = racineDeLaPage(), tirerUneGraine = graineDEntropie) => monterLAtelier(racine, configurer(tirerUneGraine));
}

/** Le choix d'un fichier du disque à importer. */
function champDeFichier(): HTMLInputElement {
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = '.json,application/json';
  champ.dataset.a = 'importer';
  return champ;
}

/** Montre ce qu'un autre onglet a gardé, quand la page se regarde et que rien ne la couvre. MyEdO/game#7794 */
const suivreLesAutresOnglets = (p: PageOuverte) => {
  if (!p.racine.isConnected || document.hidden || p.couverte || unDialogueEstOuvert(p) || !p.projet.reprendre()) return;
  p.projet.message('');
  afficher(p);
};

/** L'état de l'atelier, sa vue posée par le gabarit du kit, et les couches qui le couvrent. */
function monterLAtelier(racine: HTMLElement, projet: ProjetDAtelier) {
  const { fichiers, message, ...couches } = poserLesCouches(racine, {
    vue: { classes: 'vue atelier grande-scene en-scene' }, scene: { classes: 'grande-scene en-scene rencontres-en-scene', cachee: true }, message: { classes: 'message', cachee: true }, fichiers: { classes: 'fichiers', cachee: true },
    combat: { classes: 'combat en-scene', cachee: true }, creation: { classes: 'creation en-scene', cachee: true },
    impression: { classes: 'impression atelier parchemin' }, dialogues: { classes: 'dialogues atelier en-scene' },
  });
  message.id = 'toast';
  message.role = 'status';
  fichiers.append(champDeFichier());
  const poserLaVue = installerLaPage('empire');
  tenirLOuvrage(() => projet.exporter('tout'));
  const p: PageOuverte = {
    racine, projet, message, ...couches, poserLaVue, dessins: dessinsSansPartie(), ouvrirLaCreation: creationDAtelier(couches.creation, poserLaVue),
    enScene: monterLaSceneDesRencontres(couches.scene, { donnees: projet.pageDesRencontres.donnees, rencontre: projet.rencontre, apres: poserLaVue }),
    lieu: 'personnages', vueOuverte: 'fiche', regard: { onglet: 'combat' }, ongletDesReglages: projet.onglets[0][0], couverte: false, reserves: new Set(),
    laissees: projet.laissees.lire(),
  };
  /** « Retour » et « Suivant » du navigateur : ils ferment le dialogue ouvert, laissent un combat ou une
   *  création en cours, sinon mènent à l'étape `voulue`. */
  addEventListener('popstate', ({ state }) => {
    const voulue = (state as { atelier?: Etape } | null)?.atelier;
    if (!voulue || !p.posee || !p.racine.isConnected) return;
    if (p.couverte || p.dialogueOuvert || p.projet.pageDesRencontres.dialogue()) {
      history.pushState({ atelier: p.posee }, '');
      if (p.couverte) p.dialogueOuvert = undefined;
      else fermerLeDialogue(p);
      return;
    }
    revenirA(p, voulue);
    montrer(p);
    p.posee = etape(p);
  });
  brancherImpression(p, () => fiches(p, false));
  document.addEventListener('visibilitychange', () => suivreLesAutresOnglets(p));
  addEventListener('storage', () => suivreLesAutresOnglets(p));

  brancherLesGestesDAtelier(p.racine, {
    fiche: p.projet.fiche, erreur: (texte) => dire(p, texte),
    importer: (texte) => void charger(p, p.projet.importer(texte), (entree) => montrerLaLecture(p, entree)),
    dialogueOuvert: () => unDialogueEstOuvert(p),
    regarder(jeu) {
      if (!('fiche' in jeu) || !jeu.fiche) return;
      p.regard = { ...p.regard, objet: (jeu.fiche as FicheOuverte).objet };
      dessiner(p);
    },
    tourner(onglet) {
      p.regard = { ...p.regard, onglet: onglet as OngletDeFiche, objet: undefined };
      dessiner(p);
    },
    revenir() { if (p.membreRegarde !== undefined) menerLesRencontres(p, 'quitterLaFiche', SANS_SAISIE); },
    reserve(liste, ouvert) { if (ouvert) p.reserves.add(liste); else p.reserves.delete(liste); },
    saisir: (action, saisie) => jouerUnGeste(p, action, saisie),
  });
  // Rechargée, la page se rouvre à la rencontre où le navigateur la garde ; un personnage en cours se rouvre de lui-même.
  const gardee = (history.state as { atelier?: Etape } | null)?.atelier;
  if (gardee?.lieu === 'rencontres') revenirA(p, gardee);
  afficher(p);
}
