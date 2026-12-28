import { entreeDe } from '../entrees';
import { type OuvertureDuSalon, lireUnGesteDuSalon, zonesDuSalon } from '../../../../src/hote/salon';
import { garanti } from '../../../../src/lib/garanti';
import { chargerLesPreferences } from '../../../../src/hote/preferences';
import { entreesDuJeu, ouvrirAuGroupe } from '../../../../src/hote/partie';
import { graineDEntropie } from '../../../../src/hote/entropie';
import { aviserA, clore, hoteDe, tenir } from '../tenue';
import { type MethodesDuPont, demarree, poserLOuverture } from '../etat';
import { panneauApres } from '../../../../src/hote/jouerLeJeu';
import { jouerLIntentionRecue } from '../../../../src/hote/geste';

/** La méthode du salon. */
export const METHODES_DU_SALON = {
  /**
   * aucune, ou un geste que les zones du salon offrent (`ZonesDuSalon`, `src/hote/salon.ts`) : le formulaire
   * `{ type: 'heberger', args: [nom] }`, le formulaire `{ type: 'rejoindre', args: [code, nom] }`, le `jeu`
   * `{ salon: 'quitter' }` de « Quitter le salon », ou le `jeu` `{ type, args }` d'une valeur de `salon.sieges`
   *
   * @returns `{ zones }` : les zones du salon d'après le geste, avec ou sans partie ouverte. Le geste se lit dans les
   * zones d'avant lui (`lireUnGesteDuSalon`) : héberger pose l'ouverture en cours, qui finit quand la room répond,
   * en session ou sur le texte de son échec ; quitter achève la session ou l'ouverture ; une valeur de siège joue
   * son intention comme `jouer`. Rejoindre, sans partie, pose l'ouverture en cours et tient une partie neuve sans
   * l'ouvrir (la jonction : `jouer` et les autres méthodes de jeu répondent « aucune partie », `ouvrir`, `charger`
   * et `demarrer` se refusent) ; assis, elle devient la partie ouverte, le miroir de celle de l'hôte, que nourrit
   * chaque instantané reçu, qui compose son catalogue sous les règles maison de l'hôte. Toute fin d'un miroir ou
   * d'une jonction (son échec, quitter le salon, la session finie
   * par le réseau, `quitter`) ferme sa partie sans rien sauvegarder ni garder de point de reprise, et repose les
   * préférences du joueur. Ce que le réseau change ensuite se lit par `nouvelles` ; Godot relit `salon` après
   * chaque `Suite`. Un message illisible du réseau est ignoré sans être dit. Refusé (`validation`) sur un geste que
   * les zones n'offrent pas ou que la lecture ne connaît pas (`{ salon: <booléen> }`, qui ouvre ou ferme le panneau
   * de l'hôte), ou des arguments mal formés ; refusé (`regle`) avec le refus du formulaire offert (sans
   * réseau, sans partie). Un refus n'écrit ni l'état ni l'ouverture.
   */
  salon(pont, json) {
    const e = entreeDe('salon', json, (e) => ('salon' in e ? ['salon'] : ['type', 'args']));
    const zones = () => zonesDuSalon(pont.ouverte?.partie.etat() ?? null, pont.ouverture, pont.salon !== null);
    if (json == null) return { zones: zones() };
    const geste = lireUnGesteDuSalon(zones(), e);
    const leSalon = garanti(pont.salon, 'salon', 'salon du pont');
    if (geste.sorte === 'rejoindre') {
      chargerLesPreferences(pont.stockage);
      const entrees = entreesDuJeu(graineDEntropie(), pont.regles);
      const j = (pont.jonction = tenir(pont, ouvrirAuGroupe(entrees, pont.contenu, pont.persisterLeHeros, pont.premierJeton)));
      const enCours: OuvertureDuSalon = { enCours: 'rejoindre' };
      poserLOuverture(pont, enCours);
      void leSalon.rejoindre(
        j.partie.etat, (data) => { j.partie.recevoir(data); }, geste.code, geste.nom, aviserA(j), (texte) => { j.refusRecus.push(texte); },
      ).then((issue) => {
        if (pont.ouverture !== enCours) return;
        poserLOuverture(pont, null);
        if (issue === null) {
          pont.jonction = null;
          j.miroir = true;
          j.aDire = true;
          pont.ouverte = j;
          return;
        }
        j.avis.push(issue);
        clore(pont, j, true);
      });
      return { zones: zones() };
    }
    if (geste.sorte === 'quitter' && pont.jonction) {
      const j = pont.jonction;
      poserLOuverture(pont, null);
      leSalon.quitter(j.partie.etat);
      clore(pont, j, true);
      return { zones: zones() };
    }
    const o = demarree(pont);
    if (geste.sorte === 'siege') o.panneau = panneauApres(o, geste.intention, o.panneau, hoteDe(pont, o));
    else if (geste.sorte === 'quitter') {
      poserLOuverture(pont, null);
      leSalon.quitter(o.partie.etat);
      if (o.miroir) clore(pont, o, true);
    } else {
      const enCours: OuvertureDuSalon = { enCours: 'heberger' };
      poserLOuverture(pont, enCours);
      void leSalon.heberger(
        o.partie.etat, (action, args, siege) => jouerLIntentionRecue(o.partie, action, args, siege), geste.nom,
        aviserA(o),
      ).then((issue) => {
        if (pont.ouverture === enCours) poserLOuverture(pont, issue === null ? null : { echec: issue });
      });
    }
    return { zones: zones() };
  },
} satisfies MethodesDuPont;
