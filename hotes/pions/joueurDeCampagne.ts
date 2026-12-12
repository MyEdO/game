/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie, type DomaineEnVue } from '../../src/hote/domaines';
import type { Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import { jouerLeJeu, type CoupJoue } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { ouvrirLaPartieJoueur } from '../../src/hote/joueurDeCampagne';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, zonesDesSauvegardes, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { t } from '../../src/i18n';
import type { Stockage } from '../../src/lib/stockage';
import { filtrerLesDomaines, registreDesDomaines, type Consultation, type Registre } from '../kit/domaines';
import { bouton } from '../kit/elements';
import { menuDePartie } from '../kit/menuDePartie';
import { segments } from '../kit/saisies';
import { cadre, esc, plaque } from '../kit/kit';
import { glose } from '../kit/textes';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { monterLaGestion } from './pageDeGestion';
import { vueDeGestion } from './partieDeGestion';

// La carte d’observation conserve son propre monde. Consulter ici les comptes de la partie jouée.
function registreDuJoueur(domaines: DomaineEnVue[], fermer: () => void) {
  const cadreDuRegistre = document.createElement('section');
  cadreDuRegistre.className = 'registre-du-joueur';
  let entree: Registre['entree'] = 'lieux';
  let filtre = '';
  const montrer = (choix?: Consultation) => {
    const navigation = segments([['lieux', 'Lieux et colonies'], ['etablissements', 'Établissements et entreprises']], entree, 'data-livre');
    const retour = plaque('Reprendre', 'data-fermer-registre', { taille: 'petite' });
    cadreDuRegistre.innerHTML = cadre(`<div class="gestes">${retour}${navigation}</div>`
      + registreDesDomaines({ domaines, entree, carte: false }, choix, filtre), { ruban: 'Registres du groupe', fond: 'parchemin' });
    filtrerLesDomaines(cadreDuRegistre, filtre);
    cadreDuRegistre.querySelector<HTMLElement>('[data-registre], [data-recherche-domaine]')?.focus();
  };
  cadreDuRegistre.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    filtre = e.target.value;
    filtrerLesDomaines(cadreDuRegistre, filtre);
  });
  cadreDuRegistre.addEventListener('click', (e) => {
    const cible = (e.target as Element).closest<HTMLElement>('[data-fermer-registre], [data-livre], [data-domaine], [data-registre]');
    if (!cible) return;
    if (cible.hasAttribute('data-fermer-registre')) return fermer();
    const { k, domaine, etablissement } = cible.dataset;
    if (k === 'lieux' || k === 'etablissements') { entree = k; filtre = ''; }
    montrer(domaine ? { lieu: domaine, etablissement } : undefined);
  });
  montrer();
  return cadreDuRegistre;
}

export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>) {
  const projet = { ...jeu, id: jeu.id + '-joueur' };
  type Sauvegarde = ReturnType<PartieDeCampagne['sauver']>;
  let memoire: Sauvegarde | null = null;
  const session = (section: HTMLElement, depart: string, retour: () => void, reprise: Sauvegarde | null) => {
    let joueur = ouvrirLaPartieJoueur(campagne, depart, reprise);
    const etat = () => joueur.o.partie.etat();
    const dessins = dessinsDeLaPage(etat);
    const { afficher, brancher, combat } = monterLaGestion(section, dessins, poser);
    const barre = document.createElement('header');
    section.prepend(barre);
    let panneau: PanneauDeLHote = null;
    let refus: string | null = null;
    const journal: Ligne[] = [];
    let commencee = !!reprise;
    let sauvegardes = false;
    let confirmation = '';
    let fermerLeLieu: Jeu | null = null;
    const rendre = () => {
      const s = etat();
      if (sauvegardes) {
        barre.replaceChildren();
        const zones = zonesDesSauvegardes(stockage, projet, commencee ? s : null);
        return afficher({ type: 'sauvegardes', zones, confirmation, refus });
      }
      const { lieu, disposition, zones: vue } = vueDeGestion(joueur.o, panneau, () => null);
      const ici = joueur.ici();
      const ou = commencee ? ici ?? 'En route' : joueur.depart;
      const aide = commencee ? (memoire ? 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.' : 'Sauvegarde automatique.')
        : 'Choisissez votre groupe. Cette partie distincte commence sur la carte initiale et conserve votre observation.';
      const fermer = disposition === 'ecranDuLieu' && vue['fenetre.gestes'].find((b) =>
        b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      fermerLeLieu = fermer && fermer.type === 'bouton' ? fermer.jeu : null;
      const semaine = commencee && !s.interlude && !panneau && (!disposition || fermerLeLieu) && ici;
      const observer = plaque('Retour à la carte', 'data-observer', { taille: 'petite', fermee: !joueur.sauvegardable() });
      const sauvegarder = vue['partie.gestes'].find((b) => 'sauvegardes' in b.jeu)!;
      const registres = commencee ? plaque('Registres du groupe', 'data-registres-joueur') : '';
      const outils = menuDePartie(registres + bouton(sauvegarder, dessins), dessins);
      const navigation = `<div class="outils-du-joueur">${observer}${outils}</div>`;
      barre.innerHTML = (lieu ? '' : navigation)
        + glose({ texte: esc('Partie joueur · ' + ou + ' · ' + aide) })
        + (semaine ? plaque('Une semaine d’interlude', 'data-interlude', { armee: true }) : '');
      const zones = { ...vue, 'journal.lignes': journal };
      if (!commencee && !panneau) return afficher({
        type: 'gestion', zones, refus, titre: 'Votre groupe', aide: 'Créez un héros ou recrutez un personnage dans le registre.',
        geste: { id: 'commencer', libelle: 'Commencer à ' + joueur.depart, refus: joueur.refusDuDepart() }, raccourcis: [],
      });
      if (lieu) return afficher({
        type: 'lieu', zones, refus, colonie: domainesDeLaPartie(s).find((d) => d.ici && d.colonie),
        retour: navigation + (memoire ? glose({ texte: aide, variante: 'avertissement' }) : ''),
      });
      afficher({ type: 'panneau', zones, disposition, refus });
    };
    const poserLeCoup = (c: CoupJoue) => {
      panneau = c.panneau;
      journal.push(...c.journal);
      for (const r of c.resultats) if (r.refus) throw new Error(r.refus);
    };
    const tenter = (agir: () => void, automatique = true) => {
      if (combatOuvert()) return;
      refus = null;
      confirmation = '';
      try {
        agir();
        if (etat().battle) {
          ouvrirLeCombat(combat, { partie: joueur.o, dessins, stockage, recus: [], fin: () => tenter(() => {}) });
          return;
        }
        if (automatique && commencee && joueur.sauvegardable()) {
          const save = campagne.sauver(joueur.o, new Date().toISOString());
          memoire = ecrireLaSauvegarde(stockage, projet, AUTO_SLOT, save) ? null : save;
        }
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      rendre();
    };
    brancher((jeu) => {
      if ('sauvegardes' in jeu) return tenter(() => { sauvegardes = jeu.sauvegardes; }, false);
      if ('sauvegarder' in jeu) return tenter(() => {
        const save = campagne.sauver(joueur.o, new Date().toISOString());
        if (!ecrireLaSauvegarde(stockage, projet, jeu.sauvegarder, save)) throw new Error(t('saveload.error.save'));
        confirmation = t('store.saveOk', { slot: jeu.sauvegarder });
      }, false);
      if ('charger' in jeu) return tenter(() => {
        const save = lireLaSauvegarde(stockage, projet, jeu.charger);
        if (!save) throw new Error(t('ecran.accueil.reprendre.aucune'));
        const reprise = ouvrirLaPartieJoueur(campagne, depart, save);
        joueur.o.partie.fermer();
        joueur = reprise;
        panneau = null;
        journal.length = 0;
        sauvegardes = false;
        commencee = true;
      });
      tenter(() => poserLeCoup(jouerLeJeu(joueur.o, jeu, panneau)));
    });
    section.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-registres-joueur]')) {
        afficher({ type: 'repos', refus: null });
        barre.replaceChildren();
        const registre = registreDuJoueur(domainesDeLaPartie(etat()), () => {
          registre.remove();
          rendre();
          section.querySelector<HTMLElement>('.coin-de-partie [popovertarget]')?.focus();
        });
        section.prepend(registre);
        registre.querySelector<HTMLElement>('[data-recherche-domaine]')?.focus();
        return;
      }
      if (cible.closest('[data-continuer]')) return rendre();
      if (cible.closest('[data-observer]:enabled') && !commencee && (etat().party.length || etat().creation)) {
        barre.innerHTML = glose({ texte: 'Abandonner la préparation du groupe ?' })
          + plaque('Continuer la préparation', 'data-continuer') + plaque('Abandonner', 'data-abandonner');
        return;
      }
      if (cible.closest('[data-observer]:enabled, [data-abandonner]')) {
        afficher({ type: 'repos', refus: null });
        joueur.o.partie.fermer();
        return retour();
      }
      if (cible.closest('[data-geste="commencer"]:enabled')) return tenter(() => {
        joueur.commencer(poserLeCoup);
        commencee = true;
      });
      if (cible.closest('[data-interlude]')) tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(joueur.o, fermerLeLieu, panneau));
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
