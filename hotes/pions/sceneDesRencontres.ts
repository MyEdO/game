/** La page Rencontres de l'atelier en scène : le terrain de la rencontre ouverte et ses pions, qui s'y glissent, sous ce que le kit en
 *  dit (`rencontreDeScene`). MyEdO/game#7945 */
import { jouerDansLEdition } from '../../src/hote/editeur/gestes';
import { pionsDuPlacement } from '../../src/hote/editeur/placement';
import { ErreurDeGeste } from '../../src/hote/partie';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLEcran, poserLesCouches, type OptionsDePose } from '../kit/pose';
import { dessinsSansPartie } from './page';
import { dessinsDesRencontres, rencontresEnScene, type PageDesRencontres } from './rencontresDAtelier';
import { monterLaSceneDEdition } from './sceneDEdition';

type Session = Parameters<typeof jouerDansLEdition>[0];
/** La scène d'une rencontre, à placer : le combat qu'elle lance, sa session (`tenue` si elle montre encore cette scène, une neuve
 *  sinon), et ce que ses gestes en écrivent. */
export interface RencontreAPlacer {
  combat: string | null;
  edition: (tenue?: Session) => Session;
  editer: (session: Session) => void;
}

export function monterLaSceneDesRencontres(racine: HTMLElement, { donnees, rencontre, apres }: {
  donnees: () => PageDesRencontres; rencontre: (nom: string) => RencontreAPlacer; apres: OptionsDePose['apres'];
}) {
  const { surface, pose } = poserLesCouches(racine, { surface: { classes: 'surface-de-l-ecran' }, ombre: { classes: 'gs-ombre' }, pose: { classes: 'gs-pose' } });
  const dessins = dessinsSansPartie();
  let ouverte: { nom: string; session: Session; scene: ReturnType<typeof monterLaSceneDEdition> } | undefined;
  let refus: string | null = null;
  /** L'état où le geste du pointeur en cours a pris son personnage. */
  let prise: Session['historique']['present'] | undefined;

  /** Ce que la page laisse libre au terrain. */
  const libre = () => {
    const { left, top, width, height } = (pose.querySelector('.gs-libre') ?? surface).getBoundingClientRect();
    return width && height ? { x: left, y: top + (pose.firstElementChild?.scrollTop ?? 0), largeur: width, hauteur: height } : { x: 0, y: 0, largeur: innerWidth, hauteur: innerHeight };
  };
  const jouer = (jeu: object): void => {
    if (!ouverte) return;
    const { nom, session } = ouverte;
    const geste = 'edition' in jeu ? (jeu.edition as { geste?: unknown }).geste : undefined;
    if (geste === 'appui') prise = session.historique.present;
    // Le refus d'une case se lit encore une fois relâché le personnage qui n'a pas bougé.
    if (geste !== 'relache' || session.historique.present !== prise) refus = null;
    try {
      ouverte.session = jouerDansLEdition(session, jeu);
      rencontre(nom).editer(ouverte.session);
    } catch (e) {
      if (!(e instanceof ErreurDeGeste) || e.categorie !== 'regle') throw e;
      refus = e.message;
    }
    rendre();
  };

  function fermer(): void {
    ouverte?.scene.fermer();
    ouverte = undefined;
    refus = null;
  }
  function rendre(): void {
    racine.hidden = false;
    const page = donnees();
    const nom = page.ouverte?.nom;
    if (ouverte?.nom !== nom) fermer();
    if (nom !== undefined) {
      const session = rencontre(nom).edition(ouverte?.session);
      ouverte = { nom, session, scene: ouverte?.scene ?? monterLaSceneDEdition(surface, dessins, jouer, { pions: (s) => pionsDuPlacement(s, rencontre(nom).combat), libre }) };
    }
    const { sel, historique } = ouverte?.session ?? {};
    const vue = rencontresEnScene(page, {
      refus, choisi: sel?.type === 'entity' ? sel.id : null, defait: { annuler: !!historique?.passe.length, retablir: !!historique?.futur.length },
    });
    poserLEcran(pose, monterLeGabarit('rencontreDeScene', vue, dessinsDesRencontres(page, dessins)), { forcer: true, apres });
    ouverte?.scene.rendre(ouverte.session);
  }

  /** Cache la couche, vidée : un dégradé se nomme par id, et celui d'une couche cachée ne peint rien. */
  function cacher(): void {
    racine.hidden = true;
    pose.replaceChildren();
  }

  return {
    rendre, cacher,
    fermer(): void {
      fermer();
      cacher();
    },
    /** Joue le geste `a` du terrain ; faux s'il n'en est pas un. */
    jouer(a: string): boolean {
      switch (a) {
        case 'annulerLePlacement': jouer({ edition: { geste: 'annuler' } }); return true;
        case 'retablirLePlacement': jouer({ edition: { geste: 'retablir' } }); return true;
        default: return false;
      }
    },
  };
}
