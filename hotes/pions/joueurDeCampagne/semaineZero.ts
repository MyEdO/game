/** LA SEMAINE 0 D'UNE PARTIE NEUVE (MyEdO/game#5215) : la faction choisie, le joueur mène d'abord la troupe qu'on lui prête, dans une partie à part que rien ne garde (`Prologue`),
 *  puis choisit son niveau et fonde sa bande dans la vraie. */
import { factionARouvrir } from '../../../src/hote/groupe';
import type { LancementDePartie } from '../../../src/hote/joueurDeCampagne';
import { momentsDeLaSemaine } from '../../../src/hote/momentsDeLaSemaine';
import { laisserLeCombat } from '../ecranDeCombat';
import { semaineZeroDue, vecue } from '../guide';
import { etat, etatDeDepart, type Seance } from './seance';
import { poserLeCoup } from './tour';


/** Ferme la partie de la séance et y ouvre `lancement` à neuf, ce qu'elle tenait du guide gardé. */
function remettreANeuf(seance: Seance, lancement: LancementDePartie): void {
  seance.balade?.controle.fermer();
  seance.semaine?.page.fermer();
  seance.carte?.controle.abort();
  seance.o.partie.fermer();
  const { semaineZero, regardee } = seance;
  Object.assign(seance, etatDeDepart(seance, lancement, seance.retour, seance.sortie), { semaineZero, regardee, balade: undefined, chapitreLu: undefined, sceneVue: undefined });
}

/** Le lancement de la vraie partie, au niveau `niveau`, les hommes de sa semaine 0 parmi ses premières recrues. */
const laVraie = ({ depart, semaineZero }: Seance, niveau?: string): LancementDePartie => {
  const { graine, coeur, faction, pretes } = semaineZero!;
  return { depart, graine, coeur, factions: [faction], niveau, pretes };
};

/** Le joueur a choisi la faction `faction` : sa semaine 0, ou, l'ayant déjà vécue ou n'en voulant pas, le choix de son niveau. À la table d'une partie en ligne, dont l'hôte tient le
 *  niveau, la semaine 0 finie rend la main par `aLaTable`. */
export function choisirLaFaction(seance: Seance, faction: string, aLaTable?: () => void): void {
  const demande = factionARouvrir(etat(seance), faction);
  if (!demande) return;
  if ('refus' in demande) throw new Error(demande.refus);
  const { campagne, roster, fond } = seance;
  seance.semaineZero = { campagne, roster, fond, faction, graine: demande.graine, coeur: seance.joueur.coeur(), pretes: undefined, enCours: null, issue: null, aLaTable };
  if (!semaineZeroDue()) {
    remettreANeuf(seance, laVraie(seance));
    seance.niveauTenu = seance.campagne.guide!.conseiller(null).niveau;
  } else vivreLaSemaineZero(seance);
}

/** Ouvre la semaine 0 de la faction choisie, la troupe prêtée levée, devant la carte. */
export function vivreLaSemaineZero(seance: Seance): void {
  const tenue = seance.semaineZero!;
  const { partie, troupe } = tenue.campagne.guide!.prologue(tenue.faction);
  Object.assign(seance, { campagne: partie, roster: undefined, fond: undefined });
  remettreANeuf(seance, { graine: tenue.graine, coeur: tenue.coeur, factions: [tenue.faction] });
  tenue.enCours = { restes: seance.joueur.preter(troupe), finir: () => finirLaSemaineZero(seance) };
  seance.joueur.commencer((c) => poserLeCoup(seance, c));
  seance.ouvert = 'carte';
}

/** La semaine 0 s'arrête, jouée ou passée : au joueur de choisir son niveau, conseillé. */
export function finirLaSemaineZero(seance: Seance, passee = false): void {
  const tenue = seance.semaineZero!;
  laisserLeCombat();
  if (!passee) {
    tenue.pretes = tenue.enCours!.restes();
    tenue.issue = { pris: momentsDeLaSemaine(etat(seance), seance.vecue).some((m) => m.genre === 'prise'), morts: tenue.pretes.filter((p) => !p.engagement).length };
  }
  tenue.enCours = null;
  vecue.choisir('faite');
  if (tenue.aLaTable) return queueMicrotask(tenue.aLaTable);
  seance.niveauTenu = tenue.campagne.guide!.conseiller(tenue.issue).niveau;
}

/** Rend à la séance `seance` la vraie campagne, à neuf sous `lancement`, la semaine 0 quittée. */
function rendreLaVraie(seance: Seance, lancement: LancementDePartie): void {
  const { campagne, roster, fond } = seance.semaineZero!;
  Object.assign(seance, { campagne, roster, fond });
  remettreANeuf(seance, lancement);
  seance.semaineZero = null;
}

/** Revient au choix de la faction. */
export function revenirAuxFactions(seance: Seance): void {
  const { graine, coeur } = seance.semaineZero!;
  rendreLaVraie(seance, { depart: seance.depart, graine, coeur });
}

/** Ouvre la vraie partie au niveau que tient le choix : la bande s'y fonde. */
export function jouerAuNiveau(seance: Seance): void {
  rendreLaVraie(seance, laVraie(seance, seance.niveauTenu!));
}

/** Reprend la partie en cours, telle qu'elle en est, au niveau que tient le choix. */
export function changerDeNiveau(seance: Seance): void {
  const reprise = seance.campagne.sauver(seance.o, new Date().toISOString());
  remettreANeuf(seance, { depart: seance.depart, reprise, niveau: seance.niveauTenu! });
}
