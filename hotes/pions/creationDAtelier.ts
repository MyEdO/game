/** La création pas à pas d'un personnage dans l'atelier, un outil sans partie : la création hors du groupe d'une partie jetable, en scène (`creationDeScene`), le dé
 *  qu'elle jette devant elle, fermée avec elle. MyEdO/game#7427, MyEdO/game#7945 */
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import type { Jeu, PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { PROJECTION_SANS_BORNE, projeter } from '../../src/hote/projection';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { dessinsDeLaPage, VIE_DE_LA_PAGE, type installerLaPage } from './page';
import { brancherLesElements } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLEcran, poserLesCouches } from '../kit/pose';
import { monterLaGestion } from './pageDeGestion';
import { gesteALaTouche, lacherALaSouris, nomDeLaTouche, presserDevant, repondAEntree } from './touches';

/** Le brouillon d'une création en cours, tel que l'état d'une partie le porte. */
type Brouillon = NonNullable<ReturnType<PartieDeLHote['partie']['etat']>['creation']>['brouillon'];

/** La création à mener : la partie jetable qui la porte, le brouillon où elle s'ouvre, le `panneau` où elle avait été
 *  laissée, et ce qui reçoit son brouillon et son panneau à sa fin : engagée, laissée en route, ou intacte depuis son ouverture. */
export type FinDeLaCreation = 'engagee' | 'laissee' | 'intacte';
export interface CreationAMener { partie: PartieDeLHote; brouillon: Brouillon; panneau?: PanneauDeLHote; sortir: (brouillon: Brouillon, fin: FinDeLaCreation, panneau: PanneauDeLHote) => void }

/** Les créations menées sous `conteneur`, l'une après l'autre, sur une seule page dont chaque vue est posée par
 *  `poserLaVue`. Rend ce qui en ouvre une et dit le refus de son ouverture, sa partie fermée ; `null` ouverte. */
export function creationDAtelier(conteneur: HTMLElement, poserLaVue: ReturnType<typeof installerLaPage>): (c: CreationAMener) => string | null {
  let menee: CreationAMener | undefined;
  let intact = '';
  let panneau: PanneauDeLHote = null;
  // Ce que le joueur regarde à l'étape ; vide, ce qu'elle a retenu.
  let regarde = '', refus: string | null = null;
  const dessins = dessinsDeLaPage(() => menee!.partie.partie.etat());
  const { etape, devant } = poserLesCouches(conteneur, { etape: { classes: 'grande-scene' }, devant: { classes: 'devant' } });
  const page = monterLaGestion(devant, dessins, VIE_DE_LA_PAGE, poserLaVue);

  const rendre = (): void => {
    const { partie: o } = menee!;
    const etat = o.partie.etat();
    const zones = zonesDeLEcran(etat, projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE), fenetreADessiner(etat), panneau, null, []);
    page.afficher(zones['fenetre.titre'].length ? { type: 'panneau', zones: { ...zones, 'creation.titre': [], 'journal.lignes': [] }, refus: null, monde: null, scene: { rencontre: null } } : { type: 'repos', refus: null });
    poserLEcran(etape, monterLeGabarit('creationDeScene', { zones, regarde, refus, seule: true }, dessins), { apres: poserLaVue });
    etape.querySelector('.gs-etapes > .tenu')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  };
  const fermer = (brouillon: Brouillon, fin: FinDeLaCreation, laisse: PanneauDeLHote): void => {
    const { partie: o, sortir } = menee!;
    menee = undefined;
    page.afficher({ type: 'repos', refus: null });
    etape.replaceChildren();
    conteneur.hidden = true;
    o.partie.fermer();
    sortir(brouillon, fin, laisse);
  };
  const jouer = (jeu: Jeu): void => {
    if (!menee) return;
    const { partie: o } = menee;
    const brouillon = o.partie.etat().creation!.brouillon, laisse = panneau;
    try {
      const coup = jouerLeJeu(o, jeu, panneau);
      refus = refusDesResultats(o, coup.resultats);
      panneau = coup.panneau;
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    if (o.partie.etat().creation) return rendre();
    fermer(brouillon, 'creation' in jeu && jeu.creation?.geste === 'engager' ? 'engagee' : jsonCanonique(brouillon) === intact ? 'intacte' : 'laissee', laisse);
  };
  page.brancher(jouer);
  brancherLesElements(etape, jouer);
  lacherALaSouris(etape);
  etape.addEventListener('click', (e) => { regarde = (e.target as Element).closest<HTMLElement>('[data-detail]')?.dataset.detail ?? regarde; }, { capture: true });
  etape.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-detail]:not([data-jeu], [aria-disabled])')) rendre(); });
  addEventListener('keydown', (e) => {
    if (!menee || presserDevant(devant, e) || e.defaultPrevented || devant.querySelector('.vue')!.childElementCount || (e.target as Element | null)?.closest?.('input, textarea, select')) return;
    const touche = nomDeLaTouche(e);
    if (touche === 'Entrée' && repondAEntree(etape)) return;
    const geste = gesteALaTouche(etape, touche);
    if (!geste || geste.matches('[aria-disabled="true"]')) return;
    e.preventDefault();
    geste.click();
  }, { signal: VIE_DE_LA_PAGE });

  return (c) => {
    const { partie: o, brouillon } = c;
    refus = null;
    regarde = '';
    try {
      const ouverture = jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ horsGroupe: true }, brouillon] }, null);
      refus = refusDesResultats(o, ouverture.resultats);
      if (refus === null) panneau = c.panneau ?? jouerLeJeu(o, { creation: { geste: 'ouvrir', args: [] } }, null).panneau;
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    if (refus !== null) {
      o.partie.fermer();
      return refus;
    }
    menee = c;
    intact = jsonCanonique(o.partie.etat().creation!.brouillon);
    conteneur.hidden = false;
    rendre();
    return null;
  };
}
