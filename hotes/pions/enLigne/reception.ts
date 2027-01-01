/** Ce que ce joueur reçoit de l'hôte : sa partie, ou la bataille où il se bat. */
import { type PartieEnLigne, garder, net } from './etat';
import { aviser, montrerLaSession, montrerLaTable, rendre } from './rendu';
import type { PartieEnvoyee, PartieRendue } from '../../../src/hote/coop/protocol';
import { ouvrirLeReflet } from '../reflet';
import { aLaTable, jouerAuSiege } from './monde';
import { t } from '../../../src/i18n';
import { relireLaPartie } from '../../../src/hote/sauvegardes';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { garanti } from '../../../src/lib/garanti';

/** Retire l'écran de la bataille, close ou quittée, et rend la table. */
export function quitterLaBataille(ligne: PartieEnLigne): void {
  if (!ligne.reflet) return;
  ligne.reflet.fermer();
  ligne.reflet = null;
  montrerLaTable(ligne);
}
/** Ouvre l'écran de la bataille reçue, ou la remet où elle en est. */
const ouvrirLaBataille = (ligne: PartieEnLigne, envoyee: PartieEnvoyee): void => {
  if (ligne.reflet?.id === envoyee.id) return ligne.reflet.recevoir(envoyee.save.data as unknown as Record<string, unknown>);
  ligne.reflet?.fermer();
  montrerLaTable(ligne);
  const section = ligne.nouvelleSection();
  ligne.reflet = ouvrirLeReflet({
    campagne: ligne.campagne, jeu: ligne.jeu, envoyee, siege: net(ligne).mySeat, section, vie: AbortSignal.any([ligne.page, ligne.controle.signal]), stockage: ligne.duGroupe.garde, enScene: ligne.jeu.composition.regles, aLaTable: (geste) => aLaTable(ligne, geste),
    envoyer: (action, args) => (ligne.monde ? queueMicrotask(() => {
      const refus = jouerAuSiege(ligne, action, args, 0);
      if (refus !== undefined) ligne.reflet?.refuser(refus);
    }) : ligne.salon.jouerAuMonde(action, args)),
    reprendreLaCadence: () => queueMicrotask(() => ligne.bataille?.reprendreLaCadence()),
  });
  if (!ligne.reflet) {
    section.remove();
    return aviser(ligne, t('refus.partieIllisible'));
  }
  ligne.avis = null;
  ligne.ecran = 'session';
  ligne.afficher({ type: 'repos', refus: null });
  ligne.salle.hidden = true;
  rendre(ligne);
};

/** Ouvre la bataille reçue ; chez un invité, la partie reçue, à la copie gardée si c'est la même ; celle déjà ouverte se poursuit, ou se rend de
 *  nouveau si l'hôte ne l'a pas reçue. */
export function recevoirLaPartie(ligne: PartieEnLigne, envoyee: PartieEnvoyee): void {
  const { id, sorte, save } = envoyee;
  if (sorte === 'bataille') return ouvrirLaBataille(ligne, envoyee);
  if (ligne.sienne?.id === id) {
    if (ligne.sienne.rendue) ligne.salon.rendreLaPartie({ id, ...ligne.sienne.rendue });
    return;
  }
  const copie = ligne.garde.id === id && ligne.garde.save ? relireLaPartie(ligne.garde.save, ligne.jeu) : null;
  const reprise = copie ?? relireLaPartie(save, ligne.jeu);
  if (reprise === null) {
    ligne.avis = t('refus.partieIllisible');
    return rendre(ligne);
  }
  ligne.sienne?.session.fermer();
  ligne.sienne = null;
  const rendreLaMienne = (o?: PartieDeLHote, issue?: PartieRendue['issue']): void => {
    const { session } = garanti(ligne.sienne, 'sienne', 'partie de l’invité');
    const rendue = { save: ligne.campagne.sauver(o ?? session.partie, new Date().toISOString()), issue };
    o?.partie.fermer();
    ligne.sienne = { id, sorte, session, rendue, close: false };
    montrerLaTable(ligne);
    ligne.salon.rendreLaPartie({ id, ...rendue });
  };
  const session = ligne.duGroupe.enLigne(ligne.nouvelleSection(), { reprise }, {
    sorte,
    montrer: () => montrerLaTable(ligne),
    fondee: () => rendreLaMienne(),
    ordonnee: () => rendreLaMienne(),
    rendue: rendreLaMienne,
    jouee: (o: PartieDeLHote) => garder(ligne, { id, save: ligne.campagne.sauver(o, new Date().toISOString()) }),
  });
  if (sorte === 'jet') {
    // Le reflet du monde : rien ne s'y joue tout seul, ses gestes partent à l'hôte.
    const { etat } = session.partie.partie;
    etat().poserLeReseau({ ...etat().net, mode: 'invite' });
    etat().transmettreLesIntentions(ligne.demandes.demander);
  }
  ligne.sienne = { id, sorte, session, rendue: null, close: false };
  if (ligne.semaineZero) return session.cacher();
  montrerLaSession(ligne);
}
