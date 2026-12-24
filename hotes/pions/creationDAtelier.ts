/** La création pas à pas d'un personnage dans l'atelier, pendant de `demarrerLaGestion` (`partieDeGestion.ts`) pour un
 *  outil sans partie : la création hors du groupe d'une partie jetable, montrée par la page de gestion des jeux et
 *  fermée avec elle. MyEdO/game#7427 */
import { zonesDeLEcran } from '../../src/hote/ecran';
import type { Jeu, PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { PROJECTION_SANS_BORNE, projeter } from '../../src/hote/projection';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { monterLaGestion } from './pageDeGestion';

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
  const page = monterLaGestion(conteneur, dessinsDeLaPage(() => menee!.partie.partie.etat()), poserLaVue);

  const rendre = (refus: string | null): void => {
    const { partie: o } = menee!;
    const etat = o.partie.etat();
    page.afficher({ type: 'panneau', garde: true, refus, monde: null, zones: zonesDeLEcran(etat, projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE), fenetreADessiner(etat), panneau, null, []) });
  };
  const fermer = (brouillon: Brouillon, fin: FinDeLaCreation, laisse: PanneauDeLHote): void => {
    const { partie: o, sortir } = menee!;
    menee = undefined;
    page.afficher({ type: 'repos', refus: null });
    conteneur.hidden = true;
    o.partie.fermer();
    sortir(brouillon, fin, laisse);
  };
  page.brancher((jeu: Jeu): void => {
    if (!menee) return;
    const { partie: o } = menee;
    const brouillon = o.partie.etat().creation!.brouillon, laisse = panneau;
    let refus: string | null;
    try {
      const coup = jouerLeJeu(o, jeu, panneau);
      refus = refusDesResultats(o, coup.resultats);
      panneau = coup.panneau;
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    if (o.partie.etat().creation) return rendre(refus);
    fermer(brouillon, 'creation' in jeu && jeu.creation?.geste === 'engager' ? 'engagee' : jsonCanonique(brouillon) === intact ? 'intacte' : 'laissee', laisse);
  });

  return (c) => {
    const { partie: o, brouillon } = c;
    let refus: string | null;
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
    rendre(null);
    return null;
  };
}
