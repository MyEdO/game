/** Le banc des recettes de la contrebande : un groupe achète, transporte et répond d'une cargaison par les gestes que joue l'hôte
 *  (MyEdO/game#7473). */
import { expect, vi } from 'vitest';
import { lieuDuGroupe, type Jeu } from './noyau';
import { withBourseMoney } from './engine/bourse';
import { resetDesFixes, setDesFixes } from './engine/fixedDie';
import { idsDeTest } from './engine/idsDeTest.testkit';
import { changer } from './noyau/bandesDeJoueurs.testkit';
import { imposerLesD100 } from './noyau/battleRng.testkit';
import { naitreDOffice } from './noyau/cascade.testkit';
import { acheterAuMarche, etapeCourante } from './noyau/cargaison.testkit';
import { tousLesHerosDeScenario } from './scenes/test-scenarios/_heros';
import { ouvrirAuDepartRetenu } from './hote/departsRetenus.testkit';
import { jouerLeJeu } from './hote/jouerLeJeu';
import { ouvrirLaPartieJoueur } from './hote/joueurDeCampagne';
import type { PartieDeCampagne } from './hote/partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from './hote/rencontre';
import { jusquAuBout } from './lib/jusquAuBout';

/** Le lot que les contrebandiers achètent, en points d'Encombrement. */
export const ENC = 20;
/** Présence, statut taxé courant, du métal, une quantité au plus bas. */
const DU_METAL = [10, 10, 60, 5] as const;

/** La partie joueur de `campagne` au lieu `depart`, sans compagnie de l'IA, quatre héros, une charrette et 500 CO à leur premier, et ses gestes, chacun
 *  joué comme l'hôte le joue, les dés fixés. MyEdO/game#7473 */
function contrebandiers(campagne: PartieDeCampagne, depart: string) {
  const joueur = ouvrirLaPartieJoueur({ ...campagne, ouvrir: ouvrirAuDepartRetenu(campagne) }, { depart, graine: 1 });
  changer(joueur.o.partie, ({ compagnies }) => ({ compagnies: compagnies.filter((c) => !c.pilotage) }));
  const etat = joueur.o.partie.etat;
  const geste = (type: string, ...args: unknown[]) => { jouerLeJeu(joueur.o, { type, args }, null); };
  const groupe = tousLesHerosDeScenario(idsDeTest).slice(0, 4);
  const [contrebandier] = groupe;
  etat().fixerLeGroupe(groupe.map((h) => (h === contrebandier ? withBourseMoney(h, { gold: 500, silver: 0, brass: 0 }, idsDeTest) : h)));
  const convoi = etat().ajouterLaPossession({ ownerId: contrebandier.id, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: 'charrette' });
  joueur.commencer(() => {});
  naitreDOffice(etat);
  /** Joue `type` sous les d100 `des`. */
  const sousLesDes = (des: readonly number[], type: string, ...args: unknown[]) => {
    imposerLesD100(...des);
    geste(type, ...args);
    vi.restoreAllMocks();
  };
  /** Joue le Test courant au d100 `d100`, `des` tombant à ce que sa validation tire. */
  const jeter = (d100: number, ...des: number[]) => {
    const { id } = etapeCourante(etat);
    geste('jetLancer', 'cascade', id);
    geste('jetImposerLeResultat', 'cascade', d100, id);
    sousLesDes(des, 'jetValider', 'cascade');
  };
  const trancher = (cle: string) => {
    geste('jetRegler', 'cascade', 'choix', cle, etapeCourante(etat).id);
    geste('jetValider', 'cascade');
  };
  /** Entre à la halle du lieu, son étal tiré aux d100 `des`, sans rumeur. */
  const entrerALaHalle = (...des: number[]) => {
    sousLesDes(des, 'prendreLOffre', 'marche', 'entrer');
    geste('jetValider', 'cascade');
    jeter(100);
  };
  const acheter = (offre: string) => {
    expect(acheterAuMarche(etat, 'marcheDeTerre', convoi, offre, ENC, (args) => geste('fenetreChoisir', ...args), () => geste('jetValider', 'cascade'))).toBeNull();
    trancher('acheter');
  };
  const acheterAuMilieu = () => {
    geste('chercherLaContrebande');
    jeter(1, ...DU_METAL);
    geste('jetValider', 'cascade');
    jeter(100);
    acheter('taxee-courante:metal');
  };
  /** Le contrôle du lieu attend son dé. */
  const auControle = (e: Jeu) => (lieuDuGroupe(e)?.controle && e.pendingCascade?.participants[e.pendingCascade.cursor]?.kind === 'operationsDuMondeDe') || null;
  /** Joue les fenêtres et les rencontres du tour jusqu'au repos, ou jusqu'au contrôle : rend si un contrôle attend. */
  const reposer = (): boolean => {
    for (;;) {
      if ('fin' in jouerLesGestesAttendus(joueur.o, [], { choisir: choisirSansJoueur }, auControle)) return true;
      const affaire = joueur.affaire(null);
      if (!affaire) return false;
      if (!('sansJoueur' in affaire)) throw new Error('une rencontre du groupe sur sa route');
      jusquAuBout(affaire.sansJoueur);
    }
  };
  /** Le trajet du groupe par la route `route` au lieu `lieu`, dès son ordre en ville, tour après tour ailleurs : rend si un contrôle l'y attend. */
  const voyager = (route: string, lieu: string, mode: string): boolean => {
    if (etat().landMarket) geste('fenetreFermer', 'marcheDeTerre');
    geste('ordonner', etat().compagnieDuGroupe, { verbe: 'deplacer', route, vers: { lieu }, mode });
    for (let tour = 0; tour < 10; tour++) {
      const controle = reposer();
      if (controle || joueur.lieu() === lieu) return controle;
      jusquAuBout(joueur.tourSuivant(null));
    }
    throw new Error(`le groupe n’arrive pas à ${lieu}`);
  };
  /** Le contrôle tiré à une fouille, ses gardes nés, la cargaison cachée au d100 `d100`. */
  const etreFouille = (d100: number) => {
    geste('jetImposerLeResultat', 'cascadeTirage', 6, etapeCourante(etat).id);
    geste('jetValider', 'cascade');
    naitreDOffice(etat);
    expect(etapeCourante(etat)).toMatchObject({ kind: 'testOppose', actorId: contrebandier.id });
    jeter(d100);
  };
  const marche = () => campagne.projeterLaPartie(joueur.o).marche!;
  return { joueur, etat, geste, jeter, trancher, entrerALaHalle, acheter, acheterAuMilieu, voyager, etreFouille, reposer, marche };
}

export type Contrebandiers = ReturnType<typeof contrebandiers>;

/** Joue `jouer` sur les contrebandiers de `campagne` partis de `depart`, les dés fixés, leur partie fermée ensuite. */
export function enContrebande(campagne: PartieDeCampagne, depart: string, jouer: (c: Contrebandiers) => void): void {
  setDesFixes(true);
  const c = contrebandiers(campagne, depart);
  try {
    jouer(c);
  } finally {
    c.joueur.o.partie.fermer();
    resetDesFixes();
  }
}
