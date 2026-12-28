/** La page Rencontres de l'atelier en scène : le terrain de la rencontre ouverte et ses pions, qui s'y glissent, sous ce que le kit en
 *  dit (`rencontreDeScene`). « Placer les pions » écarte les camps. MyEdO/game#7945 */
import { jouerDansLEdition, pionsDuPlacement } from '../../src/hote/editeur';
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
  combat: () => string | null;
  edition: (tenue?: Session) => Session;
  editer: (session: Session) => void;
}

export function monterLaSceneDesRencontres(racine: HTMLElement, { donnees, rencontre, apres }: {
  donnees: () => PageDesRencontres; rencontre: (nom: string) => RencontreAPlacer; apres: OptionsDePose['apres'];
}) {
  const { surface, pose } = poserLesCouches(racine, { surface: { classes: 'surface-de-l-ecran' }, ombre: { classes: 'gs-ombre' }, pose: { classes: 'gs-pose' } });
  const dessins = dessinsSansPartie();
  let ouverte: { nom: string; session: Session; scene: ReturnType<typeof monterLaSceneDEdition> } | undefined;
  let enPlacement = false;
  let refus: string | null = null;
  /** Le mode où le terrain est cadré : « Placer les pions » lui laisse plus de place. */
  let cadre = enPlacement;

  /** Ce que la page laisse libre au terrain. */
  const libre = () => {
    const { left, top, width, height } = (pose.querySelector('.gs-libre') ?? surface).getBoundingClientRect();
    return width && height ? { x: left, y: top + (pose.firstElementChild?.scrollTop ?? 0), largeur: width, hauteur: height } : { x: 0, y: 0, largeur: innerWidth, hauteur: innerHeight };
  };
  const jouer = (jeu: object): void => {
    if (!ouverte) return;
    const { nom, session } = ouverte;
    // Le refus d'une case se lit encore une fois le personnage relâché.
    if (!('edition' in jeu && (jeu.edition as { geste?: unknown }).geste === 'relache')) refus = null;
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
    enPlacement = false;
    refus = null;
  }
  function rendre(): void {
    const page = donnees();
    const nom = page.ouverte?.nom;
    if (ouverte?.nom !== nom) fermer();
    if (nom !== undefined) {
      const { combat, edition } = rencontre(nom);
      const session = edition(ouverte?.session);
      ouverte = { nom, session, scene: ouverte?.scene ?? monterLaSceneDEdition(surface, dessins, jouer, { pions: (s) => pionsDuPlacement(s, combat()), libre }) };
    }
    const { sel, historique } = ouverte?.session ?? {};
    const vue = rencontresEnScene(page, {
      enPlacement, refus, choisi: sel?.type === 'entity' ? sel.id : null, defait: { annuler: !!historique?.passe.length, retablir: !!historique?.futur.length },
    });
    poserLEcran(pose, monterLeGabarit('rencontreDeScene', vue, dessinsDesRencontres(page, dessins)), { forcer: true, apres });
    ouverte?.scene.rendre(ouverte.session);
    if (cadre !== enPlacement) ouverte?.scene.cadrer();
    cadre = enPlacement;
  }
  const placer = (oui: boolean): void => {
    enPlacement = oui;
    refus = null;
    rendre();
    pose.querySelector<HTMLElement>(`[data-a="${oui ? 'finirDePlacer' : 'placerSurLePlateau'}"]`)?.focus();
  };

  return {
    rendre, fermer,
    enPlacement: () => enPlacement,
    /** Joue le geste `a` du terrain ; faux s'il n'en est pas un, et tout autre geste rend les camps. */
    jouer(a: string): boolean {
      switch (a) {
        case 'placerSurLePlateau': placer(true); return true;
        case 'finirDePlacer': placer(false); return true;
        case 'annulerLePlacement': jouer({ edition: { geste: 'annuler' } }); return true;
        case 'retablirLePlacement': jouer({ edition: { geste: 'retablir' } }); return true;
        default: enPlacement = false; return false;
      }
    },
  };
}
