/** Le monde que tient l'hôte : servir chaque siège, reprendre le tour, mener ses batailles, l'ouvrir et le clore. */
import { type Partie, type PartieEnLigne, attendu, factionDuSiege, net, semaineDuMonde } from './etat';
import { t } from '../../../src/i18n';
import { montrerLaSession, montrerLaTable, rendre } from './rendu';
import {
  bandesReprises,
  coeurDuMonde,
  donnerLaBande,
  hoteFini,
  mondeAuRepos,
  mondeDuParticipant,
  semaineOrdonnee,
  siegesAttendus,
} from '../../../src/hote/bandesEnLigne';
import { type Sauvegarde, garderLaCampagne } from './garde';
import type { TableDeLaSession } from '../joueurDeCampagne/seance';
import type { CoupJoue } from '../../../src/hote/jouerLeJeu';
import type { MondeGarde, PartieRendue, SorteDePartie } from '../../../src/hote/coop/protocol';
import { tenirLaBataille } from '../../../src/hote/bataillePartagee';
import { garanti } from '../../../src/lib/garanti';
import { relireLaPartie } from '../../../src/hote/sauvegardes';
import { jouerLIntentionRecue } from '../../../src/hote/geste';
import type { Jeu } from '../../../src/hote/elements';

/** Suit les écritures de la partie `partie`, qui porte le réseau : un siège qui change se sert et se redit, la
 *  session finie rend le salon. */
export const suivreLeReseau = (ligne: PartieEnLigne, partie: Partie): void => {
  ligne.desabonner?.();
  ligne.courante = partie;
  let tenu = partie.etat().net;
  ligne.desabonner = partie.abonner((etat) => {
    if (etat.net === tenu) return;
    const finie = tenu.mode !== 'local' && etat.net.mode === 'local';
    tenu = etat.net;
    queueMicrotask(() => {
      if (!ligne.desabonner || partie !== ligne.courante) return;
      if (finie) finir(ligne, ligne.avis ?? t('ecran.table.finie'));
      else if (ligne.monde) {
        ligne.bataille?.poserLeReseau(etat.net);
        suivreLeMonde(ligne);
      } else if (ligne.table) rendre(ligne);
    });
  });
};

/** Garde, au début de chaque semaine, le monde au repos (`mondeAuRepos`), et dit à chacun le garder à son tour. */
const garderLeMonde = (ligne: PartieEnLigne): void => {
  if (!ligne.enCite || !ligne.monde || ligne.mondeDeLaSemaine?.semaine === semaineDuMonde(ligne) || !mondeAuRepos(ligne.courante)) return;
  ligne.mondeDeLaSemaine = { semaine: semaineDuMonde(ligne), save: ligne.campagne.sauver(ligne.monde.partie, new Date().toISOString()) };
  ligne.gardiens.clear();
  garderLaCampagne(ligne.duGroupe.garde, ligne.jeu, { save: ligne.mondeDeLaSemaine.save, participant: 0 });
};
/** Rend à son participant chaque siège assis et lui envoie la partie que le monde attend de lui, puis redit la table ;
 *  une partie que le monde refuse se redemande au geste suivant. */
const servir = (ligne: PartieEnLigne): void => {
  if (!ligne.monde || ligne.enService || !ligne.table) return;
  ligne.enService = true;
  try {
    garderLeMonde(ligne);
    for (const { siege, faction, etat } of ligne.table.places) {
      const bande = faction === undefined ? undefined : ligne.bandes.get(faction);
      if (siege === 0 && attendu(ligne, 0, faction) === 'bataille') ligne.salon.envoyerLaPartie(0, 'bataille');
      if (siege === 0 || etat === 'absent' || etat === 'attendu' || etat === 'parti' || !bande) continue;
      if (net(ligne).participantParSiege[siege] !== bande.participant) ligne.courante.envoyer({ type: 'affecterLeParticipantAuSiege', args: [bande.participant, siege] });
      ligne.attendusEncore.delete(bande.participant);
      const cle = `${siege}/${bande.participant}`;
      if (ligne.mondeDeLaSemaine && !ligne.gardiens.has(cle)) {
        ligne.gardiens.add(cle);
        ligne.salon.donnerLeMonde(siege, { save: ligne.mondeDeLaSemaine.save, participant: bande.participant });
      }
      const sorte = attendu(ligne, siege, faction);
      if (ligne.chez?.siege === siege) ligne.chez.envoyee ||= ligne.salon.envoyerLaPartie(siege, ligne.chez.sorte) === null;
      else if (sorte && sorte !== 'fini') ligne.salon.envoyerLaPartie(siege, sorte);
    }
    ligne.salon.direLaTable();
  } finally {
    ligne.enService = false;
  }
};
/** Sert les sièges, puis, quand rien du monde n'est chez un autre siège, y envoie la fin que la semaine rendue lui vaut, ou
 *  résout le tour quand chacun a donné ses ordres : l'hôte sans semaine à jouer (`hoteFini`), dès qu'un autre joueur a donné
 *  les siens, et sans quitter la table. */
export const suivreLeMonde = (ligne: PartieEnLigne): void => {
  if (!ligne.monde || ligne.enService) return;
  if (ligne.chez && net(ligne).participantParSiege[ligne.chez.siege] === undefined) return suivre(ligne);
  servir(ligne);
  const semaine = semaineDuMonde(ligne);
  const fini = hoteFini(ligne.courante);
  const ordres = fini ? semaineOrdonnee(ligne.courante) : ligne.ordonnee === semaine;
  if (ligne.enCite && !ligne.chez && ligne.monde.finAilleurs()) ligne.monde.poursuivre();
  else if (ligne.enCite && !ligne.chez && ordres && ligne.resolue !== semaine && !siegesAttendus(ligne.courante).length && !ligne.attendusEncore.size) {
    ligne.resolue = semaine;
    if (!fini) montrerLaSession(ligne);
    ligne.monde.resoudre();
  }
  rendre(ligne);
};

/** La table vue de la session de l'hôte. */
const tableDeLHote = (ligne: PartieEnLigne): TableDeLaSession => ({
  sorte: null,
  montrer: () => montrerLaTable(ligne),
  fondee() {
    ligne.pretes.add(factionDuSiege(ligne, 0));
    montrerLaTable(ligne);
    suivreLeMonde(ligne);
  },
  ordonnee() {
    ligne.ordonnee = semaineDuMonde(ligne);
    ligne.resolue = 0;
    montrerLaTable(ligne);
    suivreLeMonde(ligne);
  },
  jouee() {
    servir(ligne);
    if (!hoteFini(ligne.courante)) return;
    if (ligne.ecran === 'session') montrerLaTable(ligne);
    queueMicrotask(() => suivreLeMonde(ligne));
  },
  partagee: (affaire) => menerLaBataille(ligne, affaire),
  ailleurs(siege, sorte) {
    ligne.chez = { siege, sorte, envoyee: false };
    servir(ligne);
    montrerLaTable(ligne);
  },
});
/** Reprend le tour que l'affaire ou la fenêtre d'un autre siège retenait, après le coup `coup` qu'il y a joué. */
const suivre = (ligne: PartieEnLigne, coup?: CoupJoue): void => {
  if (!ligne.monde || !ligne.chez) return;
  const { siege } = ligne.chez;
  ligne.chez = null;
  const attend = ligne.ordonnee === semaineDuMonde(ligne) && ligne.resolue !== ligne.ordonnee;
  if (!hoteFini(ligne.courante) && !attend) montrerLaSession(ligne);
  ligne.monde.poursuivre(coup);
  const suite = ligne.chez as { siege: number; sorte: SorteDePartie } | null;
  if (suite?.siege !== siege || suite.sorte !== 'jet') ligne.salon.cloreLaFenetre(siege);
  suivreLeMonde(ligne);
};
/** Tient la bataille que des joueurs se livrent, chacun à son écran, puis en rend l'issue au monde, dont le tour reprend. */
const menerLaBataille = (ligne: PartieEnLigne, { derivee, recus, rendre: rendreAuMonde }: Parameters<NonNullable<TableDeLaSession['partagee']>>[0]): void => {
  ligne.bataille = tenirLaBataille({
    derivee, recus, net: net(ligne), changee: () => ligne.salon.diffuser(),
    finie: (issue) => queueMicrotask(() => {
      if (!ligne.monde || !ligne.bataille) return;
      ligne.bataille = null;
      for (const { siege } of garanti(ligne.table, 'table', 'table de la bataille').places) ligne.salon.cloreLaFenetre(siege);
      montrerLaSession(ligne);
      ligne.monde.poursuivre((function* () { return rendreAuMonde(yield* issue()); })());
      servir(ligne);
    }),
  });
  montrerLaTable(ligne);
  servir(ligne);
  rendre(ligne);
};
/** Rend au monde l'affaire `save` d'un invité, sur l'`issue` de sa rencontre, puis reprend le tour ; ou dit le refus. */
export const rendreLAffaire = (ligne: PartieEnLigne, save: Sauvegarde, issue: PartieRendue['issue']): string | null => {
  const lue = relireLaPartie(save, ligne.jeu);
  if (!lue) return t('refus.partieIllisible');
  try {
    const coup = garanti(ligne.monde, 'monde', 'monde de l’hôte').rendreLAffaire(lue, issue);
    queueMicrotask(() => suivre(ligne, coup));
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
};
/** Joue le geste d'un siège dans la bataille où il se bat, ou au monde dans la fenêtre qu'il tient, dont le tour reprend ; ou
 *  dit le refus. */
export const jouerAuSiege = (ligne: PartieEnLigne, action: string, args: unknown[], siege: number): string | undefined => {
  if (ligne.bataille) {
    const refus = ligne.bataille.jouer(siege, action, args);
    if (refus !== null) return refus;
    ligne.salon.diffuser(siege);
    return;
  }
  if (!ligne.monde || ligne.chez?.siege !== siege) return;
  const { partie: { partie }, auSiege } = ligne.monde;
  const coups: CoupJoue[] = [];
  const refus = jouerLIntentionRecue({ etat: partie.etat, envoyer: (lue) => {
    const coup = auSiege(siege, lue.type, lue.args);
    coups.push(coup);
    return coup.resultats.find((r) => r.refus) ?? coup.resultats[0];
  } }, action, args, siege);
  if (refus === undefined) queueMicrotask(() => suivre(ligne, coups[0]));
  return refus;
};
/** Rouvre en hôte le monde `reprise`, ce joueur au participant local (`mondeOuvertPar`), chaque autre joueur attendu à sa
 *  bande. */
export const rouvrirLeMonde = (ligne: PartieEnLigne, { save, participant }: MondeGarde): void => {
  const reseauDuSalon = net(ligne);
  const session = ligne.duGroupe.enLigne(ligne.nouvelleSection(), { reprise: mondeDuParticipant(ligne.campagne, save, participant) }, tableDeLHote(ligne));
  const { partie } = session.partie;
  partie.etat().poserLeReseau(reseauDuSalon);
  [ligne.coeur, ligne.niveau] = [coeurDuMonde(partie), partie.etat().niveau ?? niveauDeLaTable(ligne.campagne)];
  ligne.enCite = true;
  ligne.monde = session;
  suivreLeReseau(ligne, partie);
  for (const [faction, bande] of bandesReprises(partie)) {
    ligne.bandes.set(faction, bande);
    if (bande.participant === 0) ligne.salon.choisirLaFaction(faction);
    else ligne.attendusEncore.add(bande.participant);
  }
  montrerLaTable(ligne);
  suivreLeMonde(ligne);
};
/** Ouvre le monde, chaque bande des factions choisies à son joueur, la sienne à l'hôte. */
const ouvrirLeMonde = (ligne: PartieEnLigne): void => {
  const { places } = garanti(ligne.table, 'table', 'table du salon');
  const reseauDuSalon = net(ligne);
  const session = ligne.duGroupe.enLigne(ligne.nouvelleSection(), { graine: ligne.graine(), coeur: ligne.coeur, niveau: ligne.niveau ?? undefined, factions: places.map((p) => garanti(p.faction, p.nom, 'faction du joueur')) }, tableDeLHote(ligne));
  const { partie } = session.partie;
  partie.etat().poserLeReseau(reseauDuSalon);
  for (const { siege, faction } of places) ligne.bandes.set(faction!, donnerLaBande(partie, faction!, siege));
  ligne.monde = session;
  suivreLeReseau(ligne, partie);
  montrerLaSession(ligne);
  suivreLeMonde(ligne);
};

/** Le niveau d'une table neuve : celui que le guide du jeu conseille d'abord ; `null` d'un jeu sans guide. */
export const niveauDeLaTable = ({ guide }: PartieEnLigne['campagne']): string | null => guide?.conseiller(null).niveau ?? null;

/** Ce joueur joue chez lui la semaine 0 de sa faction, dite à la table, et y revient ; la partie reçue entre-temps l'y attend. MyEdO/game#5215 */
const vivreLaSemaineZero = (ligne: PartieEnLigne): void => {
  const faction = factionDuSiege(ligne, net(ligne).mySeat);
  ligne.sienne?.session.cacher();
  ligne.ecran = 'session';
  ligne.afficher({ type: 'repos', refus: null });
  ligne.salle.hidden = true;
  ligne.salon.direLaSemaineZero(true);
  ligne.semaineZero = ligne.duGroupe.semaineZero(ligne.nouvelleSection(), faction, () => {
    ligne.semaineZero?.fermer();
    ligne.semaineZero = null;
    ligne.salon.direLaSemaineZero(false);
    montrerLaTable(ligne);
  });
};

/** Quitte le salon ; oublie la table et ce qui s'y jouait. */
export const oublier = (ligne: PartieEnLigne): void => {
  ligne.desabonner?.();
  ligne.desabonner = null;
  ligne.salon.quitter(ligne.courante.etat);
  ligne.bataille?.fermer();
  ligne.reflet?.fermer();
  [ligne.bataille, ligne.reflet] = [null, null];
  (ligne.monde ?? ligne.sienne?.session)?.fermer();
  ligne.semaineZero?.fermer();
  [ligne.semaineZero, ligne.niveau, ligne.monde, ligne.sienne, ligne.table, ligne.courante, ligne.avis, ligne.enCite, ligne.ordonnee, ligne.resolue, ligne.coeur, ligne.regardee, ligne.chez, ligne.mondeDeLaSemaine] = [null, niveauDeLaTable(ligne.campagne), null, null, null, ligne.neutre, null, false, 0, 0, coeurDuMonde(ligne.neutre), undefined, null, null];
  ligne.attendusEncore.clear();
  ligne.gardiens.clear();
  ligne.bandes.clear();
  ligne.pretes.clear();
  ligne.tropGrosses.clear();
};
/** La session a fini : le salon, et ce qui l'a finie. */
export function finir(ligne: PartieEnLigne, texte: string): void {
  oublier(ligne);
  ligne.ouverture = { echec: texte };
  ligne.ecran = 'salon';
  ligne.salle.hidden = false;
  rendre(ligne);
}
/** Quitte la partie en ligne pour l'écran titre. */
export const quitter = (ligne: PartieEnLigne): void => {
  oublier(ligne);
  ligne.afficher({ type: 'repos', refus: null });
  ligne.neutre.fermer();
  ligne.controle.abort();
  ligne.retour();
};

export const aLaTable = (ligne: PartieEnLigne, { table: geste, siege }: Extract<Jeu, { table: unknown }>): void => {
  switch (geste) {
    case 'factions': ligne.ecran = 'factions'; return rendre(ligne);
    case 'semaineZero': return vivreLaSemaineZero(ligne);
    case 'fonder': return ouvrirLeMonde(ligne);
    case 'reprendre':
      montrerLaSession(ligne);
      if (ligne.sienne?.sorte === 'affaire') ligne.sienne.session.poursuivre();
      return;
    case 'retoucher':
      if (!ligne.monde) return void ligne.salon.choisirLaFaction(factionDuSiege(ligne, net(ligne).mySeat));
      ligne.pretes.delete(factionDuSiege(ligne, 0));
      montrerLaSession(ligne);
      return servir(ligne);
    case 'entrer':
      ligne.enCite = true;
      montrerLaSession(ligne);
      return garanti(ligne.monde, 'monde', 'monde de l’hôte').entrer();
    case 'carte': case 'bande': return montrerLaSession(ligne, geste);
    case 'confier':
      if (ligne.attendusEncore.delete(-siege!)) return suivreLeMonde(ligne);
      ligne.tropGrosses.delete(garanti(siege, 'siege', 'siège confié'));
      return ligne.salon.fermerLeSiege(siege!);
  }
};
