/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie, presenceAuPoste } from '../../src/hote/domaines';
import { t } from '../../src/i18n';
import { motifsDesPlans, type Bouton, type Entite, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import { dessinDeLIcone } from '../../src/hote/icones';
import { quandDuMonde } from '../../src/hote/projection';
import type { ServiceDeVisite } from '../immersion/immersion';
import type { Visite } from './immersion';
import { jouerLeJeu, journalRelu, lignesSuivantes, refusDesResultats, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { gainsDuGroupe } from '../../src/hote/ecran';
import { coeurARouvrir, factionARouvrir } from '../../src/hote/groupe';
import { groupeALaTable, ouvrirLaPartieJoueur, type AffaireOuverte, type DebutDePartie } from '../../src/hote/joueurDeCampagne';
import { recitDeLaFenetre } from '../../src/hote/recit';
import type { PartieEnvoyee, SorteDePartie } from '../../src/hote/coop/protocol';
import type { IssueDeRencontre, RencontreClose } from '../../src/hote/rencontre';
import { affaireEnAttente, refusDeRendreLaVisite, visiteFinie } from '../../src/hote/tour';
import { AUTO_SLOT, avisDesRetraits, ecrireLaSauvegarde, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { avecLaMemoire, type Stockage } from '../../src/lib/stockage';
import { dessinerLesElements, journalAuPied } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { esc, plaque, type GesteEnRond } from '../kit/kit';
import { cartesDesHeros } from '../kit/lieuOuvert';
import { poserLEcran } from '../kit/pose';
import { glose, nom as nomDuKit } from '../kit/textes';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { ICONES_DE_LA_CARTE, ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type EcranDeLaCarteOuvert } from './ecranDeLaCarte';
import { monterLaGestion, noteDuLieu } from './pageDeGestion';
import { vueDeGestion } from './partieDeGestion';

/** La partie n'a pas pu s'écrire au stockage de la page. */
const EN_MEMOIRE = 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.';

/** Ce que dure au moins (ms) un à-coup d'un calcul long du tour : entre deux images de la page à l'écran, ou d'une page
 *  cachée, que le navigateur ne réveille qu'une fois par seconde. */
const A_COUP_MS = { visible: 40, hidden: 1000 };

/** Joue `calcul` une fois peint ce que la page montre, ou aussitôt d'une page cachée, que le navigateur ne peint pas ; sans `Worker` (jsdom), sur-le-champ. MyEdO/game#7392 */
function apresLaPeinture(calcul: () => void): void {
  if (typeof Worker === 'undefined') return calcul();
  if (document.visibilityState === 'hidden') return void setTimeout(calcul, 0);
  requestAnimationFrame(() => setTimeout(calcul, 0));
}

/** D'où la page ouvre la partie du groupe, et où sa sortie ramène : son libellé, et ce que la composition du groupe en dit. */
const SORTIES = {
  carte: { libelle: 'Retour à la carte', aide: 'Réunissez jusqu’à quatre héros. Cette partie distincte commence sur la carte initiale et conserve votre observation.' },
  titre: { libelle: 'Écran titre', aide: 'Réunissez jusqu’à quatre héros : créez-les, ou recrutez-les parmi les voyageurs de la salle.' },
  enLigne: { libelle: t('ecran.table.retour'), aide: '' },
};

interface Promenade {
  destination(lieu: string): Visite | undefined;
  ouvrir(visite: Visite, retour: () => void): { suspendre(pause: boolean): void; fermer(): void };
}

/** La table d'une partie en ligne, vue de la session d'un de ses joueurs : ce que sa session lui dit. MyEdO/game#5325 */
export interface TableDeLaSession {
  /** Ce que joue sa partie ; `null` : c'est le monde de l'hôte. */
  sorte: SorteDePartie | null;
  /** Montre la table. */
  montrer(): void;
  /** Le joueur dit sa bande prête. */
  fondee(): void;
  /** Le joueur a donné ses ordres de la semaine. */
  ordonnee(): void;
  /** Un geste vient de se jouer dans la partie `o`. */
  jouee(o: PartieDeLHote): void;
  /** HÔTE : l'affaire du tour, ou la fenêtre ouverte au monde, est au joueur du siège `siege`. */
  ailleurs?(siege: number, sorte: 'affaire' | 'jet'): void;
  /** HÔTE : la rencontre que se livrent plusieurs joueurs s'ouvre ; la table la mène, puis `poursuivre` reçoit le travail que
   *  `rendre` en rend. MyEdO/game#6358 */
  partagee?(affaire: Pick<AffaireOuverte, 'derivee' | 'recus'> & { rendre(issue: IssueDeRencontre['issue']): CoupJoue }): void;
  /** INVITÉ : l'affaire reçue est jouée dans `derivee`, sur l'`issue` de sa rencontre, d'une visite sans issue. */
  rendue?(derivee: PartieDeLHote, issue?: RencontreClose['issue']): void;
}

/** La partie du groupe d'un jeu de campagne : son jeu (`jeu`) et sa garde, que lit l'écran titre ; `lancer`, qui l'ouvre
 *  de cet écran, neuve à une graine de `graine` ou de sa `reprise`, `decor` derrière sa fondation, le temps de la `page` ; `depuisLaCarte`, qui l'offre au lieu choisi sur la carte. MyEdO/game#7541 */
export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>, graine: () => number, decor: readonly string[], page: AbortSignal, promenade?: Promenade) {
  const projet = { ...jeu, id: jeu.id + '-joueur' };
  const garde = avecLaMemoire(stockage);
  /** La partie que `debut` ouvre, sous `section`, sa sortie `sortie` vers `retour`, ou, en ligne, vers sa `table` ; ce que
   *  la table commande à la session. */
  const session = (section: HTMLElement, debut: DebutDePartie, retour: () => void, sortie: typeof SORTIES[keyof typeof SORTIES], tableEnLigne?: TableDeLaSession) => {
    const { depart, reprise } = debut;
    const controle = new AbortController();
    const vie = AbortSignal.any([page, controle.signal]);
    let joueur = ouvrirLaPartieJoueur(campagne, debut);
    let { o } = joueur;
    // La visite du site où le groupe est arrivé avec son employeur, jouée dans sa partie dérivée.
    let visite: Extract<AffaireOuverte, { visite: string }> | null = null;
    /** La partie que la page montre et joue : la visite en cours, sinon le monde. */
    const table = () => visite?.derivee ?? o;
    const etat = () => table().partie.etat();
    const dessins = dessinsDeLaPage(etat, (id) => joueur.chef(id));
    const { afficher, brancher, combat } = monterLaGestion(section, dessins, vie, poser);
    const barre = document.createElement('header');
    section.prepend(barre);
    // La carte du tour en cours, montée sur la compagnie qu'elle suit.
    let route = document.createElement('div');
    section.append(route);
    let carte: { suivie: string; ecran: EcranDeLaCarteOuvert; controle: AbortController } | null = null;
    let modele: EcranDeLaCarte | null = null;
    const montrerLaCarte = (suivie: string): void => {
      if (carte?.suivie === suivie) return carte.ecran.redessiner({ anime: true });
      carte?.controle.abort();
      const sienne = new AbortController();
      const neuve = document.createElement('div');
      neuve.className = 'carte-du-tour';
      route.replaceWith(neuve);
      route = neuve;
      carte = { suivie, ecran: ouvrirLEcranDeLaCarte(route, () => modele!, AbortSignal.any([vie, sienne.signal]), suivie), controle: sienne };
    };
    let panneau: PanneauDeLHote = null;
    let refus: string | null = null;
    const journal: Ligne[] = reprise ? journalRelu(o) : [];
    // Les lignes de la visite en cours, que le rapport rendu au monde redonne (`repartir`). MyEdO/game#7558
    const enVisite: Ligne[] = [];
    const dire = (lignes: readonly Ligne[]) => { (visite ? enVisite : journal).push(...lignes); };
    // Ce que la séquence en cours donne au groupe, dit à l'écran du lieu où elle le rend. MyEdO/game#7459
    let recus: CoupJoue['resultats'] = [];
    let recusDits = false;
    /** La partie est-elle entrée dans sa campagne, son groupe fondé. */
    const commencee = () => joueur.avancement() === 'enCampagne' || (!!tableEnLigne && !!reprise && tableEnLigne.sorte !== 'fondation');
    // La partie se garde dès son départ ; sous une faction, dès la création de son chef commencée ou son premier membre.
    let engagee = !!reprise;
    /** Le groupe de la partie est-il entamé : un membre, ou une création commencée. */
    const entamee = () => joueur.avancement() !== 'sansMembre' || !!etat().creation;
    // La faction regardée à l'écran du choix (`factionAChoisir`), l'id de son entité.
    let regardee: string | undefined;
    // Vrai tant que quitter perdrait un groupe entamé, hors de toute sauvegarde : la page demande une réponse.
    let abandon = false;
    // En ligne, ses ordres donnés : la carte ou sa bande, que le joueur relit sans plus rien y jouer.
    let lecture: 'carte' | 'bande' | null = null;
    const refusDuGeste = (jeu: Jeu): string | null => (lecture && ('type' in jeu || 'suite' in jeu || 'creation' in jeu) ? t('ecran.table.donnes') : joueur.refusDuJeu(jeu));
    const retirees = avisDesRetraits(stockage, projet);
    let fermerLeLieu: Jeu | null = null;
    // La ville où le groupe peut marcher, et sa promenade en cours.
    let destination: Visite | undefined;
    let balade: { controle: ReturnType<Promenade['ouvrir']>; lieu: string; marchand: boolean } | undefined;
    // Un calcul du tour attend que la page ait peint : aucun geste ne part. MyEdO/game#7392
    let calculDu = false;
    // En ligne, un autre joueur tient l'affaire ou la fenêtre du monde : la suite l'attend (`poursuivre`).
    let ailleurs = false;
    /** Le tour en cours sur la carte du monde `monde`, sur la compagnie `suivie` : en route, ou le lieu qu'elle tient, les
     *  héros `heros` au socle, le journal, le geste `quitter` de l'employeur qu'elle est, et le tour suivant, fermé tant
     *  que la `sequence` du tour se joue. */
    const surLaCarte = (monde: EcranDeLaCarte['monde'], suivie: string, heros: readonly Entite[], sequence: boolean, quitter: Entite | undefined): EcranDeLaCarte => {
      const ou = monde.compagnies.find((c) => c.id === suivie)?.ou;
      const { employeur } = groupeALaTable(o);
      const nomDe = (id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? '';
      return {
        titre: {
          nom: ou && 'lieu' in ou ? nomDe(ou.lieu) : 'En route',
          sous: quandDuMonde(etat().gameTime), marque: 'Tour ' + etat().tourDeCampagne!.numero, icone: dessinDeLIcone('expedition/cartographie'),
        },
        monde, motifs: motifsDesPlans(), rencontres: [], socle: cartesDesHeros(heros, dessins),
        panneaux: [...(employeur ? [{
          id: 'employeur', nom: employeur.label, icone: dessinDeLIcone('expedition/cartographie'),
          contenu: quitter ? dessinerLesElements(quitter.elements, dessins) : glose({ texte: 'Vous pourrez la quitter à son prochain arrêt.' }),
        }] : []), { id: 'journal', nom: 'Journal', icone: dessinDeLIcone('navigation/journal'), contenu: journalAuPied(journal, dessins) }],
        ...(lecture ? {} : { sortie: observer() }),
        appel: lecture ? { ...observer(), fermee: false }
          : { libelle: calculDu ? 'Le tour se joue…' : 'Tour suivant', attrs: 'data-tour', icone: dessinDeLIcone('interface/fin-du-tour'), fermee: sequence },
        avertissement: refus ?? (garde.enMemoire() ? EN_MEMOIRE : null),
        icones: ICONES_DE_LA_CARTE,
      };
    };
    const observer = (): GesteEnRond => ({ libelle: sortie.libelle, attrs: 'data-observer', icone: dessinDeLIcone('interface/revenir'), fermee: calculDu || !!visite || (!tableEnLigne && !joueur.sauvegardable()) });
    /** Pourquoi la visite ne se quitte pas : le site ouvert, ou dont la rangée ne se connaît qu'à l'entrée. */
    const refusDeRepartir = (): string | null => (visite ? refusDeRendreLaVisite(etat(), visite.visite) : null);
    const rendre = () => {
      section.setAttribute('aria-busy', String(calculDu));
      const s = etat();
      const { lieu, disposition, monde, commerce, pagesDuLieu, duJet, zones: vue } = vueDeGestion(table(), panneau, (_, jeu) => refusDuGeste(jeu));
      const { ici, employeur } = groupeALaTable(table());
      const lieuActuel = joueur.lieu();
      if (balade && !section.hidden) {
        if (refus !== null || lieuActuel !== balade.lieu) balade.controle.fermer();
        else if (disposition === 'marchand') balade.marchand = true;
        else if (balade.marchand && disposition === 'ecranDuLieu') {
          balade.marchand = false;
          section.hidden = true;
          balade.controle.suspendre(false);
        } else if (!balade.marchand || !s.merchant) balade.controle.fermer();
      }
      // En route, avec l'employeur du groupe, ou tant qu'une séquence ou un Test d'Activité se joue, la carte du monde, la
      // fenêtre qui tient la main posée dessus ; pendant l'interlude, c'est lui qu'elle garde derrière elle.
      const recit = recitDeLaFenetre(s);
      const sequence = calculDu || !!(s.pendingCascade || s.pendingActivity || recit);
      const enMarche = employeur ? !disposition || disposition === 'ecranDuLieu' : !ici && !disposition;
      const enInterlude = !!s.interlude && sequence && !calculDu && !recit && !panneau;
      route.hidden = !(commencee() && monde && (lecture ? lecture === 'carte' : !panneau && !enInterlude && (sequence || enMarche)));
      const fenetre = {
        type: 'panneau' as const, refus, disposition, duJet, monde: null,
        zones: { ...vue, 'journal.lignes': [], 'groupe.heros': vue['groupe.heros'].filter((h) => h.elements.some((e) => e.type === 'jet')), 'groupe.gestes': [], 'exploration.gestes': [], 'carnet.titre': [], 'carnet.affaires': [], 'carnet.documents': [] },
      };
      if (enInterlude) {
        barre.replaceChildren();
        return afficher(fenetre);
      }
      if (!route.hidden) {
        barre.replaceChildren();
        const suivie = employeur?.id ?? s.compagnieDuGroupe;
        modele = surLaCarte(monde!, suivie, vue['groupe.heros'], sequence, vue['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === `compagnie/${suivie}`));
        montrerLaCarte(suivie);
        recusDits ||= !sequence;
        return afficher(recit ? { type: 'recit', refus, zones: recit, surLaCarte: true } : sequence && !calculDu ? { ...fenetre, surLaCarte: true } : { type: 'repos', refus: null });
      }
      const enCampagne = commencee(), faction = enCampagne ? undefined : joueur.faction();
      const aide = garde.enMemoire() ? EN_MEMOIRE : 'Sauvegarde automatique.';
      barre.hidden = faction !== undefined && !panneau;
      if (faction !== undefined && !panneau) return afficher({
        type: 'fondation', decor, zones: { 'groupe.factions': vue['groupe.factions'], 'groupe.coeur': vue['groupe.coeur'], ...joueur.fondation() },
        refus: [refus, garde.enMemoire() ? EN_MEMOIRE : null, ...retirees.map((l) => l.texte)].filter(Boolean).join(' ') || null,
        ...(faction === null ? { gabarit: 'faction', pressee: regardee, retour: { id: 'titre', libelle: sortie.libelle, refus: null } } : {
          gabarit: 'fondation', geste: { id: 'commencer', libelle: t(tableEnLigne ? 'ecran.table.maBandeEstPrete' : 'ecran.fondation.entrer'), refus: joueur.refusDuDepart() },
          retour: tableEnLigne ? { id: 'titre', libelle: sortie.libelle, refus: null } : joueur.avancement() === 'sansMembre' ? { id: 'factions', libelle: t('ecran.groupe.factions.changer'), refus: null } : { id: 'titre', libelle: sortie.libelle, refus: null },
        }),
      });
      const fermer = disposition === 'ecranDuLieu' && vue['fenetre.gestes'].find((b) =>
        b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      fermerLeLieu = fermer && fermer.type === 'bouton' ? fermer.jeu : null;
      const semaine = enCampagne && !lecture && !visite && !s.interlude && !panneau && (!disposition || fermerLeLieu) && ici;
      const interlude = semaine ? { nom: 'Une semaine d’interlude', attrs: 'data-interlude' } : undefined;
      const appel = disposition !== 'ecranDuLieu' ? '' : visite ? plaque('Reprendre la route', 'data-repartir', { taille: 'appel', armee: !refusDeRepartir(), fermee: !!refusDeRepartir(), icone: dessinDeLIcone('voyage/boussole') }) : lecture ? plaque(sortie.libelle, 'data-observer', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/revenir') }) : plaque('Tour suivant', 'data-tour', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/fin-du-tour') });
      destination = enCampagne && !visite && disposition === 'ecranDuLieu' && lieuActuel ? promenade?.destination(lieuActuel) : undefined;
      const parcourir = destination ? plaque('Parcourir à pied', 'data-parcourir') : '';
      const avertissement = garde.enMemoire() ? glose({ texte: aide, variante: 'avertissement' }) : '';
      const auLieu = enCampagne && !panneau && disposition === 'ecranDuLieu';
      // La composition du groupe et sa création tiennent l'écran : leur croix en sort.
      if (!enCampagne) barre.replaceChildren();
      else {
        poserLEcran(barre, monterLeGabarit('enTeteDuGroupe', {
          texte: 'Partie joueur · ' + (ici ?? 'En route') + ' · ' + aide,
          ...(interlude && !auLieu ? { interlude } : {}), ...(lieu ? {} : { sortie: observer() }),
        }, dessins));
      }
      // La page se tient toujours à l'écran du lieu : elle ne montre pas la scène où « Explorer » mène.
      const zones = { ...vue, 'journal.lignes': [...journal, ...enVisite], ...(disposition === 'ecranDuLieu' ? { 'fenetre.gestes': vue['fenetre.gestes'].filter((b) => b !== fermer) } : {}) };
      const recu = auLieu ? gainsDuGroupe(s, recus.flatMap((r) => r.journal)).map((e) =>
        noteDuLieu(dessins, 'Reçu', nomDuKit({ texte: esc(e.nom), taille: 'petit' }) + dessinerLesElements(e.elements, dessins))).join('') : '';
      recusDits ||= auLieu || !sequence;
      // Les dés d'un héros qui vient d'entrer au groupe tiennent la main, devant la page qui le compose (#7589).
      if (!enCampagne && !panneau && !sequence) {
        return afficher({
          type: 'gestion', refus, zones: { ...zones, 'groupe.avis': [...retirees, ...zones['groupe.avis']] },
          depart: abandon ? { nom: joueur.depart(), desc: 'Abandonner la préparation du groupe ?', attend: true, gestes: [{ id: 'continuer', libelle: 'Continuer', refus: null }, { id: 'abandonner', libelle: 'Abandonner', refus: null, icone: 'interface/sortir' }] }
            : { nom: joueur.depart(), desc: sortie.aide, gestes: [{ id: 'commencer', libelle: 'Commencer', refus: joueur.refusDuDepart() }] },
        });
      }
      if (lieu) return afficher({
        type: 'lieu', zones, refus, colonie: domainesDeLaPartie(s).find((d) => d.ici && d.colonie),
        sortie: observer(), avis: avertissement,
      });
      afficher({ type: 'panneau', zones, disposition, refus, monde, commerce, pagesDuLieu, duJet, auLieu: { sortie: observer(), gestes: parcourir + (interlude ? plaque(interlude.nom, interlude.attrs) : ''), appel, avis: recu + avertissement } });
    };
    const recevoir = (resultats: CoupJoue['resultats']) => {
      const raison = refusDesResultats(table(), resultats);
      if (raison) throw new Error(raison);
    };
    /** Rend au monde la visite en cours, dont le tour reprend. */
    const repartir = () => {
      const close = visite!;
      visite = null;
      enVisite.length = 0;
      if (tableEnLigne?.rendue) {
        ailleurs = true;
        return tableEnLigne.rendue(close.derivee);
      }
      poserLeCoup(close.rendre(panneau));
    };
    /** Rouvre l'écran du lieu où se tient le groupe quand rien ne tient la main. */
    const seTenirAuLieu = () => {
      const s = etat();
      if (!commencee() || s.partyWiped || panneau || s.interlude || s.travelPlan || !groupeALaTable(table()).ici || vueDeGestion(table(), panneau, (_, jeu) => joueur.refusDuJeu(jeu)).disposition) return;
      poserLeCoup(jouerLeJeu(table(), { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau));
    };
    const poserLeCoup = (c: CoupJoue) => {
      panneau = c.panneau;
      dire(c.journal);
      if (recusDits) { recus = []; recusDits = false; }
      recus.push(...c.resultats);
      recevoir(c.resultats);
    };
    /** Joue la première affaire du tour en attente : une rencontre aux dés du monde ou, le groupe s'y battant, dans l'écran
     *  de combat, qui en rend l'issue au monde ; ou la visite de site que la page ouvre. MyEdO/game#7024 */
    const jouerLAffaire = function* (): Generator<void, void> {
      const r = joueur.affaire(panneau)!;
      if ('siege' in r) return laisserA(r.siege, 'affaire');
      if ('sansJoueur' in r) return poserLeCoup(yield* r.sansJoueur);
      if (r.visite !== null) {
        visite = r;
        return recevoir(r.recus);
      }
      const { derivee, recus, joueurs, rendre: clore } = r;
      if (tableEnLigne?.partagee && joueurs.length > 1) {
        ailleurs = true;
        return tableEnLigne.partagee({ derivee, recus, rendre: (issue) => clore(issue, panneau) });
      }
      ouvrirLeCombat(combat, { vie, partie: derivee, dessins: dessinsDeLaPage(() => derivee.partie.etat()), stockage, recus, fin: ({ issue }) => tenter(() => {
        if (!tableEnLigne?.rendue) return poserLeCoup(clore(issue, panneau));
        ailleurs = true;
        tableEnLigne.rendue(derivee, issue);
      }) });
    };
    /** L'affaire ou la fenêtre du monde se joue chez le joueur du siège `siege`. */
    const laisserA = (siege: number, sorte: 'affaire' | 'jet') => {
      ailleurs = true;
      tableEnLigne!.ailleurs!(siege, sorte);
    };
    /** Ferme la partie joueur et rend la page à l'observation. */
    const quitter = () => {
      if (tableEnLigne) return tableEnLigne.montrer();
      fermer();
      retour();
    };
    const fermer = () => {
      balade?.controle.fermer();
      afficher({ type: 'repos', refus: null });
      controle.abort();
      o.partie.fermer();
    };
    /** Joue `agir` et ce qui le suit sans le joueur : les fenêtres que personne ne tient, le combat ouvert, la visite rendue,
     *  l'affaire due (`calculer`, puis de nouveau cette suite), puis sauve et dessine. MyEdO/game#7392 */
    const jouer = (agir: () => void) => {
      try {
        agir();
        if (ailleurs) return;
        if (tableEnLigne?.sorte === 'jet') return rendre();
        if (visite && visiteFinie(etat())) return jouer(repartir);
        if (commencee() && etat().screen === 'menu') return quitter();
        poserLeCoup(joueur.sansJoueur(panneau, table()));
        if (etat().battle) {
          balade?.controle.fermer();
          ouvrirLeCombat(combat, { vie, partie: table(), dessins, stockage, recus: [], fin: (f) => tenter(() => dire(lignesSuivantes(table(), f.journal))) });
        }
        if (combatOuvert()) return;
        const siege = tableEnLigne?.ailleurs && !visite ? joueur.siegeDeLaFenetre() : null;
        if (siege !== null) return laisserA(siege, 'jet');
        if (!visite && affaireEnAttente(etat())) return calculer(jouerLAffaire);
        seTenirAuLieu();
        tableEnLigne?.jouee(o);
        engagee ||= commencee() || (joueur.faction() !== undefined && entamee());
        if (!tableEnLigne && engagee && !visite && joueur.sauvegardable()) {
          ecrireLaSauvegarde(garde, projet, AUTO_SLOT, campagne.sauver(o, new Date().toISOString()));
        }
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      rendre();
    };
    /** Joue `agir`, un calcul long du tour, une fois peinte la carte qui l'annonce : par à-coups, entre lesquels la page
     *  reste vivante, d'une traite sans `Worker` (jsdom). MyEdO/game#7392 ; MyEdO/game#7689 */
    const calculer = (agir: () => Iterator<void, void> | void) => {
      let travail: Iterator<void, void> | void;
      calculDu = true;
      if (section.getAttribute('aria-busy') !== 'true') rendre();
      const suivre = () => {
        const fin = typeof Worker === 'undefined' ? Infinity : performance.now() + A_COUP_MS[document.visibilityState];
        let suite: (() => void) | null = null;
        calculDu = false;
        try {
          travail ??= agir();
          do if (!travail || travail.next().done) suite = () => {};
          while (!suite && performance.now() < fin);
        } catch (e) {
          suite = () => { throw e; };
        }
        if (suite) return jouer(suite);
        calculDu = true;
        setTimeout(suivre);
      };
      apresLaPeinture(suivre);
    };
    /** Mène le geste `geste` du joueur quand il a la main. */
    const prendre = (geste: () => void) => {
      if (combatOuvert() || calculDu) return;
      refus = null;
      geste();
    };
    const tenter = (agir: () => void) => prendre(() => jouer(agir));
    const consulter: ServiceDeVisite = (lieu, service) => {
      const active = balade;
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
            if (refus !== null || balade !== active || !section.hidden) return;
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
    const resoudre = () => prendre(() => calculer(() => poserLeCoup(joueur.tourSuivant(panneau))));
    /** Donne les ordres de la semaine à la table `t` : tenir, à qui n'en a pas reçu ; rien si la partie n'a pas la main. */
    const ordonner = (t: TableDeLaSession) => {
      if (combatOuvert() || calculDu) return;
      tenter(() => {
        joueur.tenirLesAutres(panneau).forEach(poserLeCoup);
        const raison = joueur.refusDOrdonner();
        if (raison) throw new Error(raison);
      });
      if (refus === null) t.ordonnee();
    };
    /** Quitte la composition du groupe, une fois l'abandon confirmé quand le groupe entamé n'est pas gardé. */
    const laisser = () => {
      abandon = !engagee && entamee();
      if (abandon) rendre();
      else quitter();
    };
    /** Rouvre la partie neuve sous le cœur `coeur` pour la faction `faction`, à la graine que rend `demande`, dont le refus
     *  se dit ; rien si elle l'a déjà. */
    const rouvrir = (demande: ReturnType<typeof coeurARouvrir>, coeur: ReturnType<typeof joueur.coeur>, faction: string | undefined) => {
      if (!demande) return;
      if ('refus' in demande) throw new Error(demande.refus);
      balade?.controle.fermer();
      o.partie.fermer();
      joueur = ouvrirLaPartieJoueur(campagne, { depart, graine: demande.graine, coeur, factions: faction === undefined ? undefined : [faction] });
      ({ o } = joueur);
      panneau = null;
      journal.length = enVisite.length = 0;
    };
    brancher((jeu) => ('quitter' in jeu ? laisser() : tenter(() => {
      if ('coeur' in jeu) return rouvrir(coeurARouvrir(etat(), jeu.coeur), jeu.coeur, joueur.faction() ?? undefined);
      if ('faction' in jeu) {
        regardee = `faction/${jeu.faction}`;
        return rouvrir(factionARouvrir(etat(), jeu.faction), joueur.coeur(), jeu.faction);
      }
      const raison = refusDuGeste(jeu);
      if (raison) throw new Error(raison);
      if ('creation' in jeu && jeu.creation?.geste === 'ouvrir') joueur.ouvrirLaCreation(panneau).forEach(poserLeCoup);
      poserLeCoup(jouerLeJeu(table(), jeu, panneau));
      if (!visite) refus = joueur.suivre(jeu, panneau, poserLeCoup);
    })));
    section.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-parcourir]') && destination && promenade && !balade && !combatOuvert()) {
        const lieu = joueur.lieu();
        if (!lieu) return;
        section.hidden = true;
        const controle = promenade.ouvrir({ ...destination, climat: joueur.climat, service: consulter, auPoste: presenceAuPoste(etat) }, () => {
          balade = undefined;
          section.hidden = false;
          section.querySelector<HTMLElement>('[data-parcourir]')?.focus();
        });
        balade = { controle, lieu, marchand: false };
        return;
      }
      if (cible.closest('[data-geste="continuer"]')) {
        abandon = false;
        return rendre();
      }
      if (cible.closest('[data-observer]:enabled, [data-geste="abandonner"]')) return quitter();
      if (cible.closest('[data-geste="commencer"]:enabled')) return tableEnLigne ? tableEnLigne.fondee() : tenter(() => joueur.commencer(poserLeCoup));
      if (cible.closest('[data-geste="titre"]')) return quitter();
      if (cible.closest('[data-geste="factions"]')) return tenter(() => rouvrir({ graine: etat().suiteDesBrouillons.graine }, joueur.coeur(), undefined));
      const ecu = cible.closest<HTMLElement>('.rang-des-ecus [data-a="presse"]');
      if (ecu) {
        regardee = ecu.dataset.id;
        return rendre();
      }
      if (cible.closest('[data-tour]')) return tableEnLigne ? ordonner(tableEnLigne) : resoudre();
      if (cible.closest('[data-repartir]:enabled')) return tenter(repartir);
      if (cible.closest('[data-interlude]')) tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau));
        poserLeCoup(joueur.semaine(panneau));
      });
    });
    tenter(() => { if (tableEnLigne && reprise && (tableEnLigne.sorte ?? 'semaine') === 'semaine' && joueur.avancement() !== 'enCampagne' && joueur.lieu()) joueur.entrer(poserLeCoup); });
    return {
      partie: o,
      /** Montre la session, ouverte à `quoi` une fois ses ordres donnés, et ce que la table lui refuse. */
      montrer(quoi: typeof lecture, refusDeLaTable: string | null = null) {
        lecture = quoi;
        refus = refusDeLaTable;
        section.hidden = false;
        if (!combatOuvert()) rendre();
      },
      /** Laisse l'écran à la table. */
      cacher() {
        afficher({ type: 'repos', refus: null });
        section.hidden = true;
      },
      entrer: () => tenter(() => joueur.commencer(poserLeCoup)),
      resoudre,
      finAilleurs: () => joueur.finAilleurs(),
      /** Joue au monde le geste `type` du siège `siege` ; ce qu'il a joué, que `poursuivre` suit. */
      auSiege: (siege: number, type: string, args: readonly unknown[]): CoupJoue => joueur.auSiege(siege, type, args, panneau),
      /** Rend au monde l'affaire que porte la partie `save`, jouée par un autre joueur ; ce qu'elle y a joué. */
      rendreLAffaire: (save: PartieEnvoyee['save'], issue?: RencontreClose['issue']): CoupJoue => joueur.rendreLAffaire(save, issue, panneau),
      /** Joue la suite, que rien ne retient plus ailleurs, après le coup `coup` ou celui que rend un travail long. */
      poursuivre(coup?: CoupJoue | Generator<void, CoupJoue>) {
        ailleurs = false;
        if (coup && 'next' in coup) return prendre(() => calculer(function* () { poserLeCoup(yield* coup); }));
        tenter(() => { if (coup) poserLeCoup(coup); });
      },
      fermer() {
        fermer();
        section.remove();
      },
    };
  };
  const depuisLaCarte = (section: HTMLElement, depart: string, nom: string, retour: () => void) => {
    const reprise = lireLaSauvegarde(garde, projet, AUTO_SLOT);
    const ouvrir = (debut: DebutDePartie) => { session(section, debut, retour, SORTIES.carte); };
    if (!reprise) return ouvrir({ depart, graine: graine() });
    const accueil = document.createElement('div');
    section.append(accueil);
    poserLEcran(accueil, monterLeGabarit('annonce', {
      titre: 'Partie joueur', texte: 'La partie joueur est distincte de votre observation. Un nouveau départ remplacera sa sauvegarde.',
      reponses: [{ nom: 'Reprendre', attrs: 'data-reprendre' }, { nom: 'Nouvelle partie à ' + nom, attrs: 'data-nouvelle' }, { nom: 'Retour à la carte', attrs: 'data-observer' }],
    }, dessinsDeLaPage(() => { throw new Error('annonce : aucune partie'); })));
    accueil.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-observer]')) retour();
      if (cible.closest('[data-reprendre]')) ouvrir({ depart, reprise });
      if (cible.closest('[data-nouvelle]')) ouvrir({ depart, graine: graine() });
    });
  };
  return {
    jeu: projet, garde, depuisLaCarte,
    lancer: (section: HTMLElement, depart: string | undefined, reprise: ReturnType<PartieDeCampagne['sauver']> | null, retour: () => void) => { session(section, reprise ? { depart, reprise } : { depart, graine: graine() }, retour, SORTIES.titre); },
    /** Ouvre sous `section` la partie `debut` d'un joueur à la table `table`. MyEdO/game#5325 */
    enLigne: (section: HTMLElement, debut: DebutDePartie, table: TableDeLaSession) => session(section, debut, () => {}, SORTIES.enLigne, table),
  };
}
