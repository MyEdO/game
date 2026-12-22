/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie } from '../../src/hote/domaines';
import type { Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import { jouerLeJeu, refusDesResultats, type CoupJoue } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { coeurARouvrir } from '../../src/hote/groupe';
import { ouvrirLaPartieJoueur } from '../../src/hote/joueurDeCampagne';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import type { Stockage } from '../../src/lib/stockage';
import { cadre, esc, plaque } from '../kit/kit';
import { glose } from '../kit/textes';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { monterLaGestion } from './pageDeGestion';
import { vueDeGestion } from './partieDeGestion';

export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>) {
  const projet = { ...jeu, id: jeu.id + '-joueur' };
  type Sauvegarde = ReturnType<PartieDeCampagne['sauver']>;
  let memoire: Sauvegarde | null = null;
  const session = (section: HTMLElement, depart: string, retour: () => void, reprise: Sauvegarde | null) => {
    let joueur = ouvrirLaPartieJoueur(campagne, depart, reprise);
    let { o } = joueur;
    const etat = () => o.partie.etat();
    const dessins = dessinsDeLaPage(etat);
    const { afficher, brancher, combat } = monterLaGestion(section, dessins, poser);
    const barre = document.createElement('header');
    section.prepend(barre);
    let panneau: PanneauDeLHote = null;
    let refus: string | null = null;
    const journal: Ligne[] = [];
    let commencee = !!reprise;
    let fermerLeLieu: Jeu | null = null;
    const rendre = () => {
      const s = etat();
      const { lieu, disposition, monde, zones: vue } = vueDeGestion(o, panneau, () => null);
      const ici = joueur.ici();
      const ou = commencee ? ici ?? 'En route' : joueur.depart;
      const aide = commencee ? (memoire ? 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.' : 'Sauvegarde automatique.')
        : 'Choisissez votre groupe. Cette partie distincte commence sur la carte initiale et conserve votre observation.';
      const fermer = disposition === 'ecranDuLieu' && vue['fenetre.gestes'].find((b) =>
        b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      fermerLeLieu = fermer && fermer.type === 'bouton' ? fermer.jeu : null;
      const semaine = commencee && !s.interlude && !panneau && (!disposition || fermerLeLieu) && ici;
      const attendre = (o: Parameters<typeof plaque>[2]) => (semaine ? plaque('Une semaine d’interlude', 'data-interlude', o) : '');
      const observer = plaque('Retour à la carte', 'data-observer', { taille: 'petite', fermee: !joueur.sauvegardable() });
      const avertissement = memoire ? glose({ texte: aide, variante: 'avertissement' }) : '';
      barre.innerHTML = (lieu ? '' : observer)
        + glose({ texte: esc('Partie joueur · ' + ou + ' · ' + aide) })
        + attendre({ armee: true });
      const zones = { ...vue, 'journal.lignes': journal };
      if (!commencee && !panneau) return afficher({
        type: 'gestion', zones, refus, titre: 'Votre groupe', aide: 'Créez un héros ou recrutez un personnage dans le registre.',
        geste: { id: 'commencer', libelle: 'Commencer à ' + joueur.depart, refus: joueur.refusDuDepart() }, raccourcis: [],
      });
      if (lieu) return afficher({
        type: 'lieu', zones, refus, colonie: domainesDeLaPartie(s).find((d) => d.ici && d.colonie),
        retour: observer + avertissement,
      });
      afficher({ type: 'panneau', zones, disposition, refus, monde, auLieu: { sortie: observer, appel: attendre({ taille: 'appel' }), avis: avertissement } });
    };
    const poserLeCoup = (c: CoupJoue) => {
      panneau = c.panneau;
      journal.push(...c.journal);
      const raison = refusDesResultats(o, c.resultats);
      if (raison) throw new Error(raison);
    };
    const tenter = (agir: () => void) => {
      if (combatOuvert()) return;
      refus = null;
      try {
        agir();
        if (etat().battle) {
          ouvrirLeCombat(combat, { partie: o, dessins, stockage, recus: [], fin: () => tenter(() => {}) });
          return;
        }
        if (commencee && joueur.sauvegardable()) {
          const save = campagne.sauver(o, new Date().toISOString());
          memoire = ecrireLaSauvegarde(stockage, projet, AUTO_SLOT, save) ? null : save;
        }
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      rendre();
    };
    brancher((jeu) => tenter(() => {
      if (!('coeur' in jeu)) return poserLeCoup(jouerLeJeu(o, jeu, panneau));
      const demande = coeurARouvrir(etat(), jeu.coeur);
      if (!demande) return;
      if ('refus' in demande) throw new Error(demande.refus);
      o.partie.fermer();
      joueur = ouvrirLaPartieJoueur(campagne, depart, null, jeu.coeur);
      ({ o } = joueur);
      panneau = null;
      journal.length = 0;
    }));
    section.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-continuer]')) return rendre();
      if (cible.closest('[data-observer]:enabled') && !commencee && (etat().party.length || etat().creation)) {
        barre.innerHTML = glose({ texte: 'Abandonner la préparation du groupe ?' })
          + plaque('Continuer la préparation', 'data-continuer') + plaque('Abandonner', 'data-abandonner');
        return;
      }
      if (cible.closest('[data-observer]:enabled, [data-abandonner]')) {
        afficher({ type: 'repos', refus: null });
        o.partie.fermer();
        return retour();
      }
      if (cible.closest('[data-geste="commencer"]:enabled')) return tenter(() => {
        joueur.commencer(poserLeCoup);
        commencee = true;
      });
      if (cible.closest('[data-interlude]')) tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau));
        poserLeCoup(joueur.semaine(panneau));
      });
    });
    rendre();
  };
  return (section: HTMLElement, depart: string, nom: string, retour: () => void) => {
    const reprise = memoire ?? lireLaSauvegarde(stockage, projet, AUTO_SLOT);
    if (!reprise) return session(section, depart, retour, null);
    const accueil = document.createElement('div');
    accueil.innerHTML = cadre(glose({ texte: 'La partie joueur est distincte de votre observation. Un nouveau départ remplacera sa sauvegarde au lancement du groupe.' })
      + '<div class="gestes">' + plaque('Reprendre', 'data-reprendre', { armee: true })
      + plaque(esc('Nouvelle partie à ' + nom), 'data-nouvelle') + plaque('Retour à la carte', 'data-observer') + '</div>',
    { ruban: 'Partie joueur', fond: 'parchemin' });
    section.append(accueil);
    accueil.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-observer]')) retour();
      if (cible.closest('[data-reprendre]')) session(section, depart, retour, reprise);
      if (cible.closest('[data-nouvelle]')) session(section, depart, retour, null);
    });
  };
}
