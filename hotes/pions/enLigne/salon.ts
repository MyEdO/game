/** Le salon : ses ports au monde, son ouverture, et les gestes de ses écrans. */
import { type PartieEnLigne, attendu, bandeDuSiege, enCours, factionDuSiege, factions, garder, maPlace, net, semaineDuMonde } from './etat';
import { creerLeSalon } from '../../../src/hote/coop/salon';
import { garanti } from '../../../src/lib/garanti';
import { bandeFinie, partieDeLaBande, refusDeRendre } from '../../../src/hote/bandesEnLigne';
import { t } from '../../../src/i18n';
import { enListe } from '../../../src/lib/enListe';
import { aLaTable, finir, jouerAuSiege, oublier, quitter, rendreLAffaire, rouvrirLeMonde, suivreLeMonde, suivreLeReseau } from './monde';
import { aviser, duSalon, montrerLaSession, montrerLaTable, rendre } from './rendu';
import { quitterLaBataille, recevoirLaPartie } from './reception';
import { garderLaCampagne } from './garde';
import { type GesteDuSalon, type OuvertureDuSalon, lireUnGesteDuSalon } from '../../../src/hote/salon';
import type { Jeu } from '../../../src/hote/elements';

/** Le salon de cette partie : le réseau, et ce que ses bandes lui répondent. */
export const salonDe = (ligne: PartieEnLigne) => creerLeSalon({
  ...ligne.reseau,
  abonner: (ecouteur) => ligne.courante.abonner(ecouteur),
  bandes: {
    choisir(siege, faction) {
      if (!ligne.monde) return null;
      const places = garanti(ligne.table, 'table', 'table du monde').places;
      const libres = [...ligne.bandes].filter(([, bande]) => !bandeFinie(ligne.courante, bande)).map(([f]) => f).filter((f) => !places.some((p) => p.faction === f && p.siege !== siege && p.etat !== 'parti'));
      if (!libres.includes(faction)) {
        const noms = libres.map((f) => factions(ligne).find((x) => x.id === `faction/${f}`)!.nom);
        return noms.length ? t('ecran.table.factionSansJoueur', { factions: enListe(noms) }) : t('ecran.table.factionSansJoueur.aucune');
      }
      if (!ligne.enCite) ligne.pretes.delete(faction);
      return null;
    },
    attendu: (siege, faction) => attendu(ligne, siege, faction),
    dit: () => ({ coeur: ligne.coeur, niveau: ligne.niveau, moment: !ligne.monde ? 'factions' : ligne.enCite ? semaineDuMonde(ligne) : 'fondation' }),
    envoyer: (siege, sorte) => (sorte === 'bataille' ? enCours(ligne).partie(siege) : partieDeLaBande(ligne.courante, bandeDuSiege(ligne, siege), sorte)),
    vue: (siege) => enCours(ligne).vue(siege),
    rendre(siege, sorte, { save, issue }) {
      if (sorte === 'affaire') return rendreLAffaire(ligne, save, issue);
      const refus = refusDeRendre(ligne.courante, save);
      if (refus !== null) return refus;
      ligne.tropGrosses.delete(siege);
      if (sorte === 'fondation') ligne.pretes.add(factionDuSiege(ligne, siege));
      return null;
    },
    partieTropGrosse(siege) {
      ligne.tropGrosses.add(siege);
      ligne.avis = t('coop.table.partieTropGrosse', { nom: net(ligne).seatNames[siege] });
      rendre(ligne);
    },
    recevoirLaTable(recue) {
      const arrivee = ligne.table === null;
      const choisie = maPlace(ligne)?.faction;
      ligne.table = recue;
      if (ligne.monde) return suivreLeMonde(ligne);
      const moi = maPlace(ligne);
      if (!moi || moi.etat === 'parti') return finir(ligne, t('ecran.table.confie'));
      if (moi.etat !== 'bataille') quitterLaBataille(ligne);
      if (arrivee && ligne.ecran === 'salon') ligne.ecran = moi.faction === undefined && moi.siege !== 0 ? 'factions' : 'table';
      else if (ligne.ecran === 'factions' && moi.faction !== choisie) ligne.ecran = 'table';
      rendre(ligne);
    },
    recevoirLaPartie(envoyee) {
      recevoirLaPartie(ligne, envoyee);
      if (envoyee.sorte === 'jet') ligne.demandes.joue();
      else ligne.demandes.oublier();
    },
    recevoirLaVue: ({ id, data }) => { if (ligne.reflet?.id === id) ligne.reflet.recevoir(data); },
    cloreLaPartie(id) {
      if (ligne.reflet?.id === id) return quitterLaBataille(ligne);
      if (ligne.sienne?.id !== id) return;
      ligne.sienne = { ...ligne.sienne, rendue: null, close: true };
      if (ligne.sienne.sorte !== 'jet') return rendre(ligne);
      ligne.demandes.oublier();
      ligne.sienne.session.fermer();
      ligne.sienne = null;
      montrerLaTable(ligne);
    },
    garderLeMonde: (recu) => garderLaCampagne(ligne.duGroupe.garde, ligne.jeu, recu),
  },
});
/** Ouvre le salon par le geste `geste`, en cours jusqu'à ce que la table se dise ; ce qui l'en empêche se dit au salon. */
const ouvrirLeSalon = (ligne: PartieEnLigne, geste: Extract<GesteDuSalon, { nom: string }>): void => {
  garder(ligne, { nom: geste.nom, ...(geste.sorte === 'rejoindre' ? { code: geste.code.trim().toUpperCase() } : {}) });
  const enCours: OuvertureDuSalon = { enCours: geste.sorte };
  ligne.ouverture = enCours;
  suivreLeReseau(ligne, ligne.neutre);
  rendre(ligne);
  const get = () => ligne.courante.etat();
  void (geste.sorte === 'heberger' ? ligne.salon.heberger(get, (action, args, siege) => jouerAuSiege(ligne, action, args, siege), geste.nom, (texte) => aviser(ligne, texte))
    : ligne.salon.rejoindre(get, () => {}, geste.code, geste.nom, (texte) => aviser(ligne, texte), (texte) => {
      if (ligne.reflet) return ligne.reflet.refuser(texte);
      if (!ligne.sienne || (!ligne.sienne.rendue && ligne.sienne.sorte !== 'jet')) return aviser(ligne, texte);
      ligne.demandes.oublier();
      ligne.sienne.rendue = null;
      // Une affaire refusée se rejoue du début, au geste du joueur (`reprendre`) : son refus se lit à la table.
      if (ligne.sienne.sorte === 'affaire') return aviser(ligne, texte);
      montrerLaSession(ligne, null, texte);
    })).then((issue) => {
    if (ligne.ouverture !== enCours) return;
    if (issue !== null) ligne.ouverture = { echec: issue };
    else {
      garder(ligne, { code: net(ligne).roomCode ?? '' });
      if (ligne.reprise && geste.sorte === 'heberger') return rouvrirLeMonde(ligne, ligne.reprise);
    }
    rendre(ligne);
  });
};
/** Joue le geste pressé `jeuPresse` d'un écran de la table. */
export const jouerLeGeste = (ligne: PartieEnLigne, jeuPresse: Jeu) => {
  ligne.avis = null;
  if ('table' in jeuPresse) return aLaTable(ligne, jeuPresse);
  if ('coeur' in jeuPresse) {
    ligne.coeur = jeuPresse.coeur;
    return ligne.salon.direLaTable();
  }
  if ('niveau' in jeuPresse) {
    ligne.niveau = jeuPresse.niveau;
    return ligne.salon.direLaTable();
  }
  if ('faction' in jeuPresse) {
    if (maPlace(ligne)?.faction === jeuPresse.faction) return montrerLaTable(ligne);
    const refus = ligne.salon.choisirLaFaction(jeuPresse.faction);
    return refus === null ? undefined : aviser(ligne, refus);
  }
  if ('salon' in jeuPresse && jeuPresse.salon === false) return quitter(ligne);
  const geste = lireUnGesteDuSalon(duSalon(ligne), jeuPresse);
  if (geste.sorte === 'quitter') {
    oublier(ligne);
    ligne.ouverture = null;
    return rendre(ligne);
  }
  if (geste.sorte !== 'siege') ouvrirLeSalon(ligne, geste);
};
