/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie } from '../../src/hote/domaines';
import type { Bouton, Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import type { ServiceDeVisite } from '../immersion/immersion';
import type { Visite } from './immersion';
import { jouerLeJeu, type CoupJoue } from '../../src/hote/jouerLeJeu';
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

interface Promenade {
  destination(lieu: string): Visite | undefined;
  ouvrir(visite: Visite, retour: () => void): { suspendre(pause: boolean): void; fermer(): void };
}

export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>, promenade?: Promenade) {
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
    let destination: Visite | undefined;
    let visite: { controle: ReturnType<Promenade['ouvrir']>; lieu: string; marchand: boolean } | undefined;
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
      const lieuActuel = joueur.lieu();
      if (visite && !section.hidden) {
        if (refus !== null || lieuActuel !== visite.lieu) visite.controle.fermer();
        else if (disposition === 'marchand') visite.marchand = true;
        else if (visite.marchand && disposition === 'ecranDuLieu') {
          visite.marchand = false;
          section.hidden = true;
          visite.controle.suspendre(false);
        } else if (!visite.marchand || !s.merchant) visite.controle.fermer();
      }
      destination = commencee && disposition === 'ecranDuLieu' && lieuActuel ? promenade?.destination(lieuActuel) : undefined;
      const attendre = (o: Parameters<typeof plaque>[2]) => (semaine ? plaque('Une semaine d’interlude', 'data-interlude', o) : '');
      const observer = plaque('Retour à la carte', 'data-observer', { taille: 'petite', fermee: !joueur.sauvegardable() });
      const parcourir = destination ? plaque('Parcourir à pied', 'data-parcourir', { taille: 'petite' }) : '';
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
      afficher({ type: 'panneau', zones, disposition, refus, monde, auLieu: { sortie: observer + parcourir, appel: attendre({ taille: 'appel' }), avis: avertissement } });
    };
    const poserLeCoup = (c: CoupJoue) => {
      panneau = c.panneau;
      journal.push(...c.journal);
      for (const r of c.resultats) if (r.refus) throw new Error(r.refus);
    };
    const tenter = (agir: () => void) => {
      if (combatOuvert()) return;
      refus = null;
      try {
        agir();
        if (etat().battle) {
          visite?.controle.fermer();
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
    const consulter: ServiceDeVisite = (lieu, service) => {
      const active = visite;
      if (!active || active.lieu !== lieu || joueur.lieu() !== lieu) return { refus: 'Cet établissement est dans un autre quartier. Rejoignez-le avec le groupe depuis la carte.' };
      const { disposition, zones } = vueDeGestion(o, panneau, () => null);
      const entite = zones['fenetre.corps'].find((e) => e.id === 'service/' + service);
      if (disposition !== 'ecranDuLieu' || entite?.type !== 'entite') {
        return { refus: 'Cet établissement ne propose aucun service au groupe pour le moment.' };
      }
      const offres = entite.elements
        .filter((b): b is Bouton => b.type === 'bouton' && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.prendreLOffre)
        .map(({ id, libelle, refus, jeu }) => ({
          id, libelle, refus,
          prendre: () => {
            if (refus !== null || visite !== active || !section.hidden) return;
            tenter(() => {
              active.controle.suspendre(true);
              section.hidden = false;
              if (joueur.lieu() !== lieu) throw new Error('Le groupe a quitté ce quartier.');
              poserLeCoup(jouerLeJeu(o, jeu, panneau));
            });
          },
        }));
      return offres.length ? { offres } : { refus: 'Aucune offre n’est disponible dans cet établissement.' };
    };
    brancher((jeu) => tenter(() => {
      if (!('coeur' in jeu)) return poserLeCoup(jouerLeJeu(o, jeu, panneau));
      const demande = coeurARouvrir(etat(), jeu.coeur);
      if (!demande) return;
      if ('refus' in demande) throw new Error(demande.refus);
      visite?.controle.fermer();
      o.partie.fermer();
      joueur = ouvrirLaPartieJoueur(campagne, depart, null, jeu.coeur);
      ({ o } = joueur);
      panneau = null;
      journal.length = 0;
    }));
    section.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-parcourir]') && destination && promenade && !visite && !combatOuvert()) {
        const lieu = joueur.lieu();
        if (!lieu) return;
        section.hidden = true;
        const controle = promenade.ouvrir({ ...destination, climat: joueur.climat, service: consulter }, () => {
          visite = undefined;
          section.hidden = false;
          section.querySelector<HTMLElement>('[data-parcourir]')?.focus();
        });
        visite = { controle, lieu, marchand: false };
        return;
      }
      if (cible.closest('[data-continuer]')) return rendre();
      if (cible.closest('[data-observer]:enabled') && !commencee && (etat().party.length || etat().creation)) {
        barre.innerHTML = glose({ texte: 'Abandonner la préparation du groupe ?' })
          + plaque('Continuer la préparation', 'data-continuer') + plaque('Abandonner', 'data-abandonner');
        return;
      }
      if (cible.closest('[data-observer]:enabled, [data-abandonner]')) {
        visite?.controle.fermer();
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
