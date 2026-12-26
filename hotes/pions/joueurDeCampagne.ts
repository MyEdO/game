/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie, presenceAuPoste } from '../../src/hote/domaines';
import { ligne, motifsDesPlans, type Bouton, type Entite, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import { dessinDeLIcone } from '../../src/hote/icones';
import { fenetreADessiner } from '../../src/hote/gestes';
import { quandDuMonde } from '../../src/hote/projection';
import type { ServiceDeVisite } from '../immersion/immersion';
import type { Visite } from './immersion';
import { jouerLeJeu, journalRelu, lignesSuivantes, refusDesResultats, type CoupJoue } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { gainsDuGroupe } from '../../src/hote/ecran';
import { coeurARouvrir } from '../../src/hote/groupe';
import {
  conversationParSujet,
  departEnScene,
  enScene,
  groupeEnScene,
  jourDeRoute,
  joursDeVivres,
  marcheEnScene,
  precisionsDuDepart,
  sansChemin,
  type SujetDeConversation,
} from '../../src/hote/enScene';
import type { ChoixDuPersonnage } from '../../src/hote/herosPrets';
import { groupeALaTable, ouvrirLaPartieJoueur, type AffaireOuverte } from '../../src/hote/joueurDeCampagne';
import { recitDeLaFenetre } from '../../src/hote/recit';
import { affaireEnAttente, refusDeRendreLaVisite, visiteFinie } from '../../src/hote/tour';
import { AUTO_SLOT, avisDesRetraits, ecrireLaSauvegarde, HALTE_SLOT, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { t } from '../../src/i18n';
import { avecLaMemoire, type Stockage } from '../../src/lib/stockage';
import { COMMANDES } from '../kit/commandes';
import { dessinerLesElements, elementDe, joue, journalAuPied } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { esc, plaque, type GesteEnRond } from '../kit/kit';
import { OUVRIR_LE_MENU } from '../kit/ouverture';
import { cartesDesHeros } from '../kit/lieuOuvert';
import { poserLEcran } from '../kit/pose';
import { glose, nom as nomDuKit } from '../kit/textes';
import { apresLaPeinture, dessinsDeLaPage, type installerLaPage } from './page';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { jeuDuClicDeScene, monterLEcranDeScene } from './ecranDeScene';
import { ICONES_DE_LA_CARTE, ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type EcranDeLaCarteOuvert } from './ecranDeLaCarte';
import { monterLaGestion, noteDuLieu, PLAQUES_DU_LIEU, type PageDuLieu } from './pageDeGestion';
import { vueDeGestion } from './partieDeGestion';
import { menuDeLaPage } from './pause';
import { monterLeVoile } from './voile';

/** La partie n'a pas pu s'écrire au stockage de la page. */
const EN_MEMOIRE = 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.';

/** Ce que dure au moins (ms) un à-coup d'un calcul long du tour : entre deux images de la page à l'écran, ou d'une page
 *  cachée, que le navigateur ne réveille qu'une fois par seconde. */
const A_COUP_MS = { visible: 40, hidden: 1000 };

/** D'où la page ouvre la partie du groupe, et où sa sortie ramène : son libellé, et ce que la composition du groupe en dit. */
const SORTIES = {
  carte: { libelle: 'Retour à la carte', aide: 'Réunissez jusqu’à quatre héros. Cette partie distincte commence sur la carte initiale et conserve votre observation.' },
  titre: { libelle: 'Écran titre', aide: 'Réunissez jusqu’à quatre héros : créez-les, ou recrutez-les parmi les voyageurs de la salle.' },
};

interface Promenade {
  destination(lieu: string): Visite | undefined;
  ouvrir(visite: Visite, retour: () => void): { suspendre(pause: boolean): void; fermer(): void };
}

/** Une ligne du journal que la scène du groupe dit : ni la date d'un jour, ni ce que son récit tait. */
const deScene = (l: Ligne): boolean => !l.horsRecit && !l.id.startsWith('journal/jour/');

/** Les lignes `lignes`, une ligne redite d'affilée dite une fois, avec son compte. */
const sansRepetition = (lignes: readonly Ligne[]): Ligne[] => lignes
  .reduce<{ ligne: Ligne; n: number }[]>((dites, ligne) => {
    const derniere = dites[dites.length - 1];
    if (derniere?.ligne.texte === ligne.texte) derniere.n++;
    else dites.push({ ligne, n: 1 });
    return dites;
  }, [])
  .map(({ ligne, n }) => (n > 1 ? { ...ligne, texte: `${ligne.texte} (×${n})` } : ligne));

/** La partie du groupe d'un jeu de campagne : son jeu (`jeu`) et sa garde, que lit l'écran titre ; `lancer`, qui l'ouvre
 *  de cet écran, neuve à la graine que `tirerUneGraine` rend, ou de sa `reprise` ; `depuisLaCarte`, qui l'offre au lieu choisi sur la carte. MyEdO/game#7541 */
export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>, tirerUneGraine: () => number, promenade?: Promenade) {
  const projet = { ...jeu, id: jeu.id + '-joueur' };
  const garde = avecLaMemoire(stockage);
  const session = (section: HTMLElement, depart: string, retour: () => void, reprise: ReturnType<PartieDeCampagne['sauver']> | null, sortie: typeof SORTIES[keyof typeof SORTIES]) => {
    let joueur = ouvrirLaPartieJoueur(campagne, depart, reprise ?? tirerUneGraine());
    let { o } = joueur;
    // La visite du site où le groupe est arrivé avec son employeur, jouée dans sa partie dérivée.
    let visite: Extract<AffaireOuverte, { visite: string }> | null = null;
    /** La partie que la page montre et joue : la visite en cours, sinon le monde. */
    const table = () => visite?.derivee ?? o;
    const etat = () => table().partie.etat();
    const dessins = dessinsDeLaPage(etat);
    const { afficher, brancher, combat } = monterLaGestion(section, dessins, poser);
    const barre = document.createElement('header');
    section.prepend(barre);
    // La carte du tour en cours, montée sur la compagnie qu'elle suit.
    let route = document.createElement('div');
    section.append(route);
    let carte: { suivie: string; ecran: EcranDeLaCarteOuvert } | null = null;
    let modele: EcranDeLaCarte | null = null;
    const montrerLaCarte = (suivie: string, consultee = false): void => {
      const cle = `${suivie}/${consultee}`;
      if (carte?.suivie === cle) return carte.ecran.redessiner({ anime: true });
      const neuve = document.createElement('div');
      neuve.className = 'carte-du-tour';
      route.replaceWith(neuve);
      route = neuve;
      carte = { suivie: cle, ecran: ouvrirLEcranDeLaCarte(route, () => modele!, suivie, { centree: consultee }) };
    };
    // Une campagne qui a des origines se joue en scène : le lieu en plein écran, d'où s'ouvrent la carte, le
    // carnet et la compagnie, un seul à la fois. MyEdO/game#7827
    const enHistoire = () => !!etat().campaignNarratif?.origines.length;
    const scene = document.createElement('div');
    section.prepend(scene);
    const voile = monterLeVoile(section);
    // Les cases que le groupe vient de parcourir, que la scène montre pas à pas, et la scène que la page montre.
    let chemin: ReturnType<typeof marcheEnScene> = [];
    let sceneVue: string | undefined;
    // À qui le groupe parle quand s'ouvre l'écran de son lieu : le meneur d'une compagnie de passage, ou ce qui tient un
    // établissement.
    let aborde: string | null = null;
    // Le sujet qu'il aborde avec qui traite ; tout geste joué en revient.
    let sujet: SujetDeConversation | null = null;
    // Le chapitre clos que le joueur a lu : `undefined` tant que la page n'a montré aucune scène, qui tient pour lu celui qu'elle trouve.
    let chapitreLu: string | null | undefined;
    /** Le groupe est-il arrivé à la case `pos`, sans que rien ne l'ait retenu en chemin ? */
    const arrive = (pos: { x: number; y: number }): boolean => {
      const s = etat();
      return s.partyPos.x === pos.x && s.partyPos.y === pos.y && !s.dialogue && !s.battle && !vueDeGestion(table(), panneau, () => null).disposition;
    };
    const marcher = (cible: { x: number; y: number; z: number }, id?: string) => tenter(() => {
      const passant = id === undefined ? undefined : enScene(etat())?.porteurs.find((p) => p.id === id && p.devant);
      const [ou, qui] = passant ? [passant.devant!, undefined] : [cible, id];
      const surPlace = !!passant && arrive(ou);
      if (!surPlace && sansChemin(etat(), ou, qui)) throw new Error(t('ecran.enScene.sansChemin'));
      aborde = id ?? null;
      if (!surPlace) poserLeCoup(jouerLeJeu(table(), jeuDuClicDeScene(NOM_DE_VERBE.cliquerLaCase)(ou, qui), panneau));
      if (passant && arrive(ou)) poserLeCoup(jouerLeJeu(table(), passant.jeu, panneau));
    });
    const grandeScene = monterLEcranDeScene(scene, dessins, { cliquer: marcher });
    // `lieuTenu` : une page du lieu où le groupe commande (`PLAQUES_DU_LIEU`) ; `roles` : ceux de la route qui se prépare.
    let ouvert: 'carte' | 'carnet' | 'compagnie' | 'roles' | 'lieuTenu' | null = null;
    // Le membre du groupe que montre la page de sa compagnie.
    let membre: string | null = null;
    // Le lieu dont le groupe a rejoint la scène : l'écran d'un lieu où il vient d'arriver, ou que le tour a rouvert, y mène.
    let enPlace: string | undefined = reprise && etat().scene ? joueur.lieu() : undefined;
    let origine: string | null = null;
    // Le joueur a dit où son histoire commence, et choisit qui la vit ; le héros prêt qu'il y a pris.
    let origineDite = false;
    let pret: string | null = null;
    type Brouillon = ReturnType<typeof joueur.aComposer>;
    /** Le personnage que le joueur compose : son brouillon, le héros qu'il a donné, le volet montré ; `ouvert` : il tient l'écran. */
    let enComposition: { brouillon: Brouillon; heros: ReturnType<typeof etat>['party'][number]; volet: 'peuple' | 'metier'; ouvert: boolean; noms: number } | null = null;
    // Ce que le journal a dit depuis le dernier geste du joueur, que la scène montre.
    let depuis = 0;
    // Où commence au journal le voyage en cours, que la carte raconte.
    let voyageDepuis = 0;
    let panneau: PanneauDeLHote = null;
    let refus: string | null = null;
    const journal: Ligne[] = reprise ? journalRelu(o) : [];
    // Les lignes de la visite en cours, que le rapport rendu au monde redonne (`repartir`). MyEdO/game#7558
    const enVisite: Ligne[] = [];
    const dire = (lignes: readonly Ligne[]) => { (visite ? enVisite : journal).push(...lignes); };
    // Ce que la séquence en cours donne au groupe, dit à l'écran du lieu où elle le rend. MyEdO/game#7459
    let recus: CoupJoue['resultats'] = [];
    let recusDits = false;
    let commencee = !!reprise;
    // Quitter la composition d'un groupe entamé attend une réponse.
    let abandon = false;
    const retirees = avisDesRetraits(stockage, projet);
    let fermerLeLieu: Jeu | null = null;
    // La ville où le groupe peut marcher, et sa promenade en cours.
    let destination: Visite | undefined;
    let balade: { controle: ReturnType<Promenade['ouvrir']>; lieu: string; marchand: boolean } | undefined;
    // Un calcul du tour attend que la page ait peint : aucun geste ne part. MyEdO/game#7392
    let calculDu = false;
    /** Le tour en cours sur la carte du monde `monde`, sur la compagnie `suivie` : en route, ou le lieu qu'elle tient, les
     *  héros `heros` au socle, le journal, le geste `quitter` de l'employeur qu'elle est, et le tour suivant, fermé tant
     *  que la `sequence` du tour se joue. En route dans une histoire, seules les compagnies en marche s'y voient. */
    const surLaCarte = (monde: EcranDeLaCarte['monde'], suivie: string, heros: readonly Entite[], sequence: boolean, quitter: Entite | undefined): EcranDeLaCarte => {
      const ou = monde.compagnies.find((c) => c.id === suivie)?.ou;
      const nomDe = (id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? '';
      const lieuEnVue = ou && 'lieu' in ou ? nomDe(ou.lieu) : undefined;
      const voyage = enHistoire() && ou && 'marche' in ou ? ou.marche : null;
      const { employeur } = groupeALaTable(o);
      return {
        titre: {
          nom: lieuEnVue ?? (voyage ? t('ecran.enScene.enRoute', { lieu: nomDe(voyage.vers) }) : 'En route'),
          sous: quandDuMonde(etat().gameTime), marque: voyage ? t('ecran.enScene.jourDeRoute', jourDeRoute(etat(), voyage)) : `${enHistoire() ? 'Semaine' : 'Tour'} ${etat().tourDeCampagne!.numero}`, icone: dessinDeLIcone('expedition/cartographie'),
        },
        monde: voyage ? { ...monde, compagnies: monde.compagnies.filter((c) => 'marche' in c.ou) } : monde, motifs: motifsDesPlans(), rencontres: [], socle: cartesDesHeros(heros, dessins),
        panneaux: [...(employeur ? [{
          id: 'employeur', nom: employeur.label, icone: dessinDeLIcone('expedition/cartographie'),
          contenu: quitter ? dessinerLesElements(quitter.elements, dessins) : glose({ texte: 'Vous pourrez la quitter à son prochain arrêt.' }),
        }] : []), ...(voyage ? [{ id: 'route', nom: 'En chemin', icone: dessinDeLIcone('voyage/boussole'), contenu: journalAuPied(sansRepetition(journal.slice(voyageDepuis).filter((l) => !l.horsRecit)), dessins), aGauche: true as const }] : [{ id: 'journal', nom: 'Journal', icone: dessinDeLIcone('navigation/journal'), contenu: journalAuPied(journal, dessins) }])],
        sortie: observer(),
        appel: voyage && sequence ? undefined : { libelle: calculDu ? 'Le tour se joue…' : employeur ? 'Rester avec eux' : voyage ? 'Reprendre la route' : 'Tour suivant', attrs: 'data-tour', icone: dessinDeLIcone('interface/fin-du-tour'), fermee: sequence },
        avertissement: refus ?? (garde.enMemoire() ? EN_MEMOIRE : null),
        icones: ICONES_DE_LA_CARTE,
      };
    };
    const observer = (): GesteEnRond => ({ libelle: sortie.libelle, attrs: 'data-observer', icone: dessinDeLIcone('interface/revenir'), fermee: calculDu || !!visite || !joueur.sauvegardable() });
    /** Pourquoi la visite ne se quitte pas : le site ouvert, ou dont la rangée ne se connaît qu'à l'entrée. */
    const refusDeRepartir = (): string | null => (visite ? refusDeRendreLaVisite(etat(), visite.visite) : null);
    const rendre = () => {
      section.setAttribute('aria-busy', String(calculDu));
      const s = etat();
      const { lieu, disposition, monde, commerce, pagesDuLieu, duJet, zones: vue } = vueDeGestion(table(), panneau, () => null);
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
      const dit = recitDeLaFenetre(s);
      const recit = dit && s.partyWiped && lireLaSauvegarde(garde, projet, HALTE_SLOT)
        ? { ...dit, 'recit.titre': dit['recit.titre'].map((e) => ({ ...e, elements: [...e.elements, ligne('suite/halte', t('ecran.enScene.halte'))] })) } : dit;
      const sequence = calculDu || !!(s.pendingCascade || s.pendingActivity || recit);
      const enMarche = employeur ? !disposition || disposition === 'ecranDuLieu' : !ici && !disposition;
      const enInterlude = !!s.interlude && sequence && !calculDu && !recit && !panneau;
      route.hidden = !(commencee && monde && !panneau && !enInterlude && (sequence || enMarche));
      fermerLeLieu = null;
      section.classList.toggle('en-scene', enHistoire() && (commencee || !!panneau) && !visite);
      if (enHistoire() && !visite && rendreLHistoire({ s, disposition, monde, duJet, vue, ici, suivie: employeur?.id, pagesDuLieu })) return;
      // La fenêtre qui n'est à aucun lieu, la fiche d'un héros surtout, garde la scène derrière elle.
      if (enHistoire() && !visite && panneau && (ici || !commencee)) {
        grandeScene.enFond({ heros: 'fiche' in panneau ? panneau.fiche.porteur : null });
        barre.replaceChildren();
        route.hidden = true;
        return afficher({ type: 'panneau', zones: { ...vue, 'journal.lignes': [] }, disposition, refus, monde: null, duJet });
      }
      grandeScene.cacher();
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
        montrerLaCarte(suivie, enHistoire() && !employeur);
        recusDits ||= !sequence;
        return afficher(recit ? { type: 'recit', refus, zones: recit, surLaCarte: true } : sequence && !calculDu ? { ...fenetre, surLaCarte: true } : { type: 'repos', refus: null });
      }
      const aide = garde.enMemoire() ? EN_MEMOIRE : 'Sauvegarde automatique.';
      const fermer = disposition === 'ecranDuLieu' && vue['fenetre.gestes'].find((b) =>
        b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      fermerLeLieu = fermer && fermer.type === 'bouton' ? fermer.jeu : null;
      const semaine = !enHistoire() && commencee && !visite && !s.interlude && !panneau && (!disposition || fermerLeLieu) && ici;
      const interlude = semaine ? { nom: 'Une semaine d’interlude', attrs: 'data-interlude' } : undefined;
      const appel = disposition !== 'ecranDuLieu' ? '' : visite ? plaque('Reprendre la route', 'data-repartir', { taille: 'appel', armee: !refusDeRepartir(), fermee: !!refusDeRepartir(), icone: dessinDeLIcone('voyage/boussole') }) : enHistoire() ? plaque('Revenir à la scène', 'data-geste="scene"', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/revenir') }) : plaque('Tour suivant', 'data-tour', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/fin-du-tour') });
      destination = commencee && !visite && disposition === 'ecranDuLieu' && lieuActuel ? promenade?.destination(lieuActuel) : undefined;
      const parcourir = destination ? plaque('Parcourir à pied', 'data-parcourir') : '';
      const avertissement = garde.enMemoire() ? glose({ texte: aide, variante: 'avertissement' }) : '';
      const auLieu = commencee && !panneau && disposition === 'ecranDuLieu';
      // La composition du groupe et sa création tiennent l'écran : leur croix en sort.
      if (!commencee) barre.replaceChildren();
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
      if (!commencee && !panneau && !sequence) return afficher({
        type: 'gestion', refus, zones: { ...zones, 'groupe.avis': [...retirees, ...zones['groupe.avis']] },
        depart: abandon ? { nom: joueur.depart, desc: 'Abandonner la préparation du groupe ?', attend: true, gestes: [{ id: 'continuer', libelle: 'Continuer', refus: null }, { id: 'abandonner', libelle: 'Abandonner', refus: null, icone: 'interface/sortir' }] }
          : { nom: joueur.depart, desc: sortie.aide, gestes: [{ id: 'commencer', libelle: 'Commencer', refus: joueur.refusDuDepart() }] },
      });
      if (lieu) return afficher({
        type: 'lieu', zones, refus, colonie: domainesDeLaPartie(s).find((d) => d.ici && d.colonie),
        sortie: observer(), avis: avertissement,
      });
      afficher({ type: 'panneau', zones, disposition, refus, monde, commerce, pagesDuLieu, duJet, auLieu: { sortie: observer(), gestes: parcourir + (interlude ? plaque(interlude.nom, interlude.attrs) : ''), appel, avis: recu + avertissement } });
    };
    /** L'écran de l'histoire du groupe : le choix de son origine puis de qui la vit, sa scène, puis la carte ou le carnet qu'il ouvre d'elle ;
     *  `false` : ce qui tient la main a son propre écran. MyEdO/game#7827 */
    const rendreLHistoire = ({ s, disposition, monde, duJet, vue, ici, suivie, pagesDuLieu }: Pick<ReturnType<typeof vueDeGestion>, 'disposition' | 'monde' | 'duJet' | 'pagesDuLieu'> & {
      s: ReturnType<typeof etat>; vue: ReturnType<typeof vueDeGestion>['zones']; ici: string | undefined; suivie: string | undefined;
    }): boolean => {
      const posee = (v: Parameters<typeof afficher>[0]) => { barre.replaceChildren(); route.hidden = true; afficher(v); };
      if (!commencee) {
        const { prets } = campagne;
        if (!prets.length || s.creation || panneau) return false;
        const toutes = joueur.origines();
        const choisie = toutes.find((x) => x.id === origine) ?? toutes[0];
        posee({ type: 'repos', refus: null });
        if (!origineDite) {
          grandeScene.montrerLeDepart(s, { origines: { origines: toutes, choisie: choisie.id, refus } }, choisie.scene);
          return true;
        }
        const compose = s.party[0];
        const devant = compose && joueur.devantLOrigine(choisie.id);
        // Un personnage composé pour une autre origine ne tient plus la scène si celle-ci lui est fermée.
        const heros = devant && !devant.refus ? compose : undefined;
        const cree = heros && pret === null;
        // L'assistant complet a refait le héros : le brouillon ne le dit plus.
        if (enComposition && enComposition.heros !== s.party[0]) enComposition = null;
        const retoucher = cree ? joue({ creation: { geste: 'ouvrir', args: [heros.id, choisie.id] } }) : null;
        if (enComposition?.ouvert && cree) {
          const { brouillon, volet } = enComposition;
          const { peuples, lignees, classes, metiers } = joueur.choixDuPersonnage(brouillon);
          const { peuple, metier, forts, porte } = joueur.presentation(heros);
          const { nom, texte } = volet === 'peuple' ? peuple : metier;
          grandeScene.montrerLeDepart(s, { composition: {
            volet, ...(volet === 'peuple' ? { entrees: peuples, sous: lignees } : { entrees: classes, sous: metiers }),
            heros: { id: heros.id, nom: heros.label, qui: joueur.quiEst(heros) }, sexe: brouillon.apparence.sex ?? 'M',
            recit: { titre: nom, texte }, forts, porte, selonLui: devant!.selonLui, commencer: choisie.id, retoucher: retoucher!, refus,
          } }, choisie.scene);
          return true;
        }
        const montre = prets.find((p) => heros && p.id === pret);
        const perd = compose && pret === null ? `${compose.label} sera perdu : cliquez encore pour le remplacer.` : undefined;
        const ouvrant = (p: { refus: string | null }) => (p.refus ? { refus: p.refus } : perd ? { perd } : {});
        grandeScene.montrerLeDepart(s, { personnages: {
          personnages: [
            cree ? { nom: heros.label, sous: joueur.quiEst(heros), attrs: enComposition ? 'data-geste="composer"' : '', choisi: true }
              : { nom: 'Créer un personnage', sous: choisie.reserve ?? 'Son peuple, son métier, son nom', attrs: 'data-geste="creer"', choisi: false, ...(perd ? { perd } : {}) },
            ...prets.map((p) => ({ nom: p.nom, sous: joueur.quiEstPret(p), attrs: `data-pret="${esc(p.id)}"`, choisi: p === montre, ...ouvrant(joueur.devantLOrigine(choisie.id, p)) })),
          ],
          heros: heros ? { id: heros.id, nom: heros.label, qui: joueur.quiEst(heros) } : null,
          recit: montre ? { titre: montre.nom, texte: montre.desc } : cree ? { titre: heros.label, texte: joueur.quiEst(heros) } : { titre: choisie.titre, texte: choisie.desc },
          selonLui: heros ? devant!.selonLui : null,
          commencer: choisie.id, retoucher, refus,
        } }, choisie.scene);
        return true;
      }
      const v = !calculDu && !s.interlude && (ici || s.dialogue) ? enScene(s, aborde) : null;
      if (!v || (disposition === 'ecranDuLieu' && !v.conversation) || (panneau && !s.dialogue)) return false;
      if (ouvert === 'carte' && monde) {
        grandeScene.cacher();
        barre.replaceChildren();
        route.hidden = false;
        const compagnie = suivie ?? s.compagnieDuGroupe;
        const carte = surLaCarte(monde, compagnie, vue['groupe.heros'], false, undefined);
        modele = {
          ...carte, sortie: undefined, socle: [], titre: { ...carte.titre, marque: undefined },
          appel: { libelle: 'Revenir à la scène', attrs: 'data-geste="scene"', icone: dessinDeLIcone('interface/revenir'), fermee: false },
          partir: (lieu) => {
            const d = departEnScene(s, lieu);
            return d ? plaque(esc(d.geste), `data-partir="${esc(lieu)}"`, { armee: true, fermee: d.refus !== null, titre: esc(d.refus ?? '') })
              + glose({ texte: esc(d.refus ?? [...(d.surLeChamp ? ['Dans la ville'] : []), ...precisionsDuDepart({ ...d, vivres: null })].join(' · ')) }) : '';
          },
        };
        montrerLaCarte(compagnie, true);
        afficher({ type: 'repos', refus: null });
        return true;
      }
      if (ouvert === 'carnet' && vue['carnet.titre'].length && !disposition) {
        grandeScene.enFond({ heros: null });
        posee({ type: 'panneau', zones: vue, monde: null, refus, auCarnet: () => { ouvert = null; rendre(); } });
        return true;
      }
      const fermer = { ...COMMANDES.menu, nom: 'Fermer', attrs: 'data-geste="scene"' };
      const nuit = { ...COMMANDES.nuit, attrs: 'data-geste="nuit"' };
      if (ouvert === 'compagnie' ? !disposition : ouvert === 'roles' && disposition === 'preparatifs') {
        const { membres, bourse, vivres } = groupeEnScene(s);
        const choisi = membres.find((m) => m.id === membre) ?? membres[0];
        if (choisi) {
          posee({ type: 'repos', refus: null });
          grandeScene.enFond({ compagnie: {
            membres, choisi: choisi.id, route: ouvert === 'roles', refus, outils: [ouvert === 'roles' ? { ...fermer, nom: 'Retour au départ' } : fermer],
            bagages: [bourse, ...(vivres === null ? [] : [joursDeVivres(vivres)])],
            gestes: ouvert === 'roles' ? [] : [...(v.captif ? [] : [nuit]), { ...COMMANDES.fiche, nom: 'Sa fiche', attrs: joue({ fiche: { porteur: choisi.id } }) }],
          } });
          return true;
        }
      }
      if (ouvert === 'lieuTenu' && !disposition) {
        grandeScene.enFond({ heros: null });
        posee({ type: 'panneau', disposition: 'ecranDuLieu', zones: { ...vue, 'journal.lignes': [] }, monde: null, refus, pagesDuLieu, duJet, quitterLeLieu: () => { ouvert = null; rendre(); } });
        return true;
      }
      const offre = vue['fenetre.corps'].filter((e) => /^(recrutement|candidat)\/|^(affiche|retour)$/.test(e.id));
      if (disposition === 'preparatifs' && elementDe(offre, 'ligne', 'recrutement/poste')) {
        const { membres, bourse, places } = groupeEnScene(s);
        posee({ type: 'repos', refus: null });
        grandeScene.enFond({ recrutement: { offre, membres, refus, bagages: [bourse, places] } });
        return true;
      }
      const dialogue = !!v.conversation;
      if (dialogue || !disposition) posee({ type: 'repos', refus: null, menu: menuDeLaPage(stockage, projet, s, (jeu) => 'quitter' in jeu) });
      else posee({ type: 'panneau', refus, disposition, duJet, monde: null, zones: { ...vue, 'journal.lignes': [] }, surLaCarte: true, rolesDeRoute: groupeEnScene(s).membres.some((m) => m.roles.length) ? 'data-ouvrir="roles"' : undefined });
      const { depart, aborder } = v.but ?? {};
      const clos = v.chapitre?.id ?? null;
      if (chapitreLu === undefined || clos === null) chapitreLu = clos;
      grandeScene.montrer(s, {
        chapitre: clos !== chapitreLu && !dialogue && !disposition ? { titre: t('ecran.enScene.chapitre'), faites: v.chapitre!.faites, suite: { ...COMMANDES.agir, nom: t('ecran.enScene.poursuivre'), attrs: `data-chapitre-lu="${esc(clos!)}"` } } : null,
        scene: { ...v, conversation: v.conversation && conversationParSujet(v.conversation, sujet) },
        outils: [
          ...(v.captif ? [] : [{ ...COMMANDES.carte, attrs: 'data-ouvrir="carte"' }]),
          { ...COMMANDES.journal, attrs: 'data-ouvrir="carnet"', fermee: vue['carnet.titre'].length ? null : 'Rien au journal pour le moment.' },
          { ...COMMANDES.compagnie, attrs: 'data-ouvrir="compagnie"' },
          { ...COMMANDES.menu, attrs: `data-geste="${OUVRIR_LE_MENU}"` },
        ],
        equipe: v.equipe.map((h, i) => ({ ...h, attrs: joue({ fiche: { porteur: h.id } }) + (i === 0 ? ` data-touche="${COMMANDES.fiche.touche}"` : '') })),
        pied: [
          { ...COMMANDES.noms, attrs: 'data-noms' },
          ...(Object.keys(PLAQUES_DU_LIEU) as PageDuLieu[]).flatMap((p, i) => ((p === 'garder' || v.commande) && pagesDuLieu[p]({}) ? [{ touche: 'TGO'[i], nom: t(PLAQUES_DU_LIEU[p]), attrs: `data-page-du-lieu="${p}"` }] : [])),
          ...(!v.captif && v.sommeil ? [nuit] : []),
        ],
        mener: depart ? { ...COMMANDES.agir, nom: depart.geste, attrs: `data-partir="${esc(depart.lieu)}"`, fermee: depart.refus, precisions: precisionsDuDepart(depart) }
          : aborder ? { ...COMMANDES.agir, nom: aborder.geste, attrs: joue(aborder.jeu), precisions: [] }
            : v.captif ? { ...COMMANDES.agir, nom: t('ecran.enScene.captivite'), attrs: 'data-interlude', precisions: [] } : null,
        nouvelles: sansRepetition(journal.slice(depuis).filter(deScene)).map((l) => l.texte).filter((texte) => !v.but || !texte.endsWith(v.but.titre)).slice(-3),
        fenetre: !dialogue && !!disposition,
        refus: disposition && !dialogue ? null : refus,
      }, chemin);
      chemin = [];
      if (s.scene!.id !== sceneVue) voile.lever(v.lieu === null ? undefined : { titre: v.lieu, sous: v.quand });
      sceneVue = s.scene!.id;
      return true;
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
      poserLeCoup(close.rendre(panneau));
    };
    /** Joue la fermeture de la fenêtre qui tient la main ; `false` si elle n'en offre aucune. */
    const fermerLaFenetre = (): boolean => {
      const fermer = vueDeGestion(table(), panneau, () => null).zones['fenetre.gestes'].find((b) => b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      if (fermer?.type !== 'bouton') return false;
      poserLeCoup(jouerLeJeu(table(), fermer.jeu, panneau));
      return true;
    };
    /** Rouvre l'écran du lieu où se tient le groupe quand rien ne tient la main. */
    const seTenirAuLieu = () => {
      const s = etat();
      if (!commencee || s.partyWiped || panneau || s.interlude || s.travelPlan || !groupeALaTable(table()).ici) return;
      const disposition = fenetreADessiner(s)?.disposition;
      if (enHistoire() && !visite) {
        const lieu = joueur.lieu();
        if (lieu === enPlace) {
          // L'écran du lieu ne s'ouvre que sur qui le groupe aborde.
          if (disposition === 'ecranDuLieu' && !enScene(s, aborde)?.conversation) fermerLaFenetre();
          return;
        }
        if (disposition && disposition !== 'ecranDuLieu') return;
        // Une partie sauvée hors de toute scène la rejoint par l'écran de son lieu, que rien n'a ouvert.
        if (!disposition && !s.scene) poserLeCoup(jouerLeJeu(table(), { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau));
        if ((disposition || !s.scene) && !fermerLaFenetre()) return;
        enPlace = lieu;
        if (joueur.sauvegardable()) ecrireLaSauvegarde(garde, projet, HALTE_SLOT, campagne.sauver(o, new Date().toISOString()));
        return;
      }
      if (disposition) return;
      poserLeCoup(jouerLeJeu(table(), { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau));
    };
    const poserLeCoup = (c: CoupJoue) => {
      panneau = c.panneau;
      sujet = null;
      dire(c.journal);
      if (recusDits) { recus = []; recusDits = false; }
      recus.push(...c.resultats);
      chemin.push(...marcheEnScene(etat(), c.resultats));
      recevoir(c.resultats);
    };
    /** Joue le tour du monde, par à-coups ; le groupe en histoire en regagne sa scène. MyEdO/game#5982 ; MyEdO/game#7827 */
    const jouerLeTour = function* (): Generator<void, void> {
      enPlace = undefined;
      poserLeCoup(yield* joueur.tourSuivant(panneau));
    };
    /** Joue la première affaire du tour en attente : une rencontre aux dés du monde ou, le groupe s'y battant, dans l'écran
     *  de combat, qui en rend l'issue au monde ; ou la visite de site que la page ouvre. MyEdO/game#7024 */
    const jouerLAffaire = function* (): Generator<void, void> {
      const r = joueur.affaire(panneau)!;
      if ('sansJoueur' in r) return poserLeCoup(yield* r.sansJoueur);
      if (r.visite !== null) {
        visite = r;
        return recevoir(r.recus);
      }
      const { derivee, recus, rendre: clore } = r;
      grandeScene.cacher();
      voile.lever();
      ouvrirLeCombat(combat, { partie: derivee, dessins: dessinsDeLaPage(() => derivee.partie.etat()), stockage, recus, fin: ({ issue }) => voile.couvrir(() => tenter(() => poserLeCoup(clore(issue, panneau)))) });
    };
    /** Ferme la partie joueur et rend la page à l'observation. */
    const quitter = () => {
      balade?.controle.fermer();
      afficher({ type: 'repos', refus: null });
      o.partie.fermer();
      retour();
    };
    /** Joue `agir` et ce qui le suit sans le joueur : les fenêtres que personne ne tient, le combat ouvert, la visite rendue,
     *  l'affaire due (`calculer`, puis de nouveau cette suite), puis sauve et dessine. MyEdO/game#7392 */
    const jouer = (agir: () => void) => {
      try {
        agir();
        if (visite && visiteFinie(etat())) return jouer(repartir);
        if (commencee && etat().screen === 'menu') {
          const halte = lireLaSauvegarde(garde, projet, HALTE_SLOT);
          if (halte) ecrireLaSauvegarde(garde, projet, AUTO_SLOT, halte);
          return quitter();
        }
        poserLeCoup(joueur.sansJoueur(panneau, table()));
        // Un dé lancé depuis la fiche se lance devant elle, pas derrière.
        if (panneau && 'fiche' in panneau && etat().pendingCascade) panneau = null;
        if (enHistoire() && commencee && !visite && !panneau) poserLeCoup(joueur.sansDecision(panneau));
        if (etat().battle) {
          balade?.controle.fermer();
          grandeScene.cacher();
          voile.lever();
          ouvrirLeCombat(combat, { partie: table(), dessins, stockage, recus: [], fin: (f) => voile.couvrir(() => tenter(() => dire(lignesSuivantes(table(), f.journal)))) });
        }
        if (combatOuvert()) return;
        if (!visite && affaireEnAttente(etat())) return calculer(jouerLAffaire);
        if (enHistoire() && commencee && !visite && !panneau && joueur.tourDu()) return calculer(jouerLeTour);
        // En histoire, le groupe prend ce qu'on lui remet : la scène le dit, la fiche le passe d'un héros à l'autre.
        if (enHistoire() && !visite && !panneau && etat().pendingLoot) fermerLaFenetre();
        seTenirAuLieu();
        if (commencee && !visite && joueur.sauvegardable()) {
          ecrireLaSauvegarde(garde, projet, AUTO_SLOT, campagne.sauver(o, new Date().toISOString()));
        }
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      rendre();
    };
    /** Joue `agir`, un calcul long du tour, une fois peinte la carte qui l'annonce : par à-coups, entre lesquels la page
     *  reste vivante, d'une traite sans `Worker` (jsdom). MyEdO/game#7392 ; MyEdO/game#7689 */
    const calculer = (agir: () => Iterator<void, void>) => {
      let travail: Iterator<void, void> | undefined;
      calculDu = true;
      if (section.getAttribute('aria-busy') !== 'true') rendre();
      const suivre = () => {
        const fin = typeof Worker === 'undefined' ? Infinity : performance.now() + A_COUP_MS[document.visibilityState];
        let suite: (() => void) | null = null;
        calculDu = false;
        try {
          travail ??= agir();
          do if (travail.next().done) suite = () => {};
          while (!suite && performance.now() < fin);
        } catch (e) {
          suite = () => { throw e; };
        }
        if (suite) return jouer(suite);
        calculDu = true;
        setTimeout(suivre);
      };
      void apresLaPeinture(suivre);
    };
    /** Mène le geste `geste` du joueur quand il a la main. */
    const prendre = (geste: () => void) => {
      if (combatOuvert() || calculDu || voile.tenu()) return;
      refus = null;
      depuis = journal.length;
      chemin = [];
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
    /** Joue `agir`, le départ du groupe, sous le voile, puis résout le tour ; un départ qui se prépare ouvre d'abord ses
     *  préparatifs, dont la validation repasse ici. MyEdO/game#7827 */
    const prendreLaRoute = (agir: () => void) => voile.passer(() => {
      ouvert = null;
      prendre(() => calculer(function* () {
        voyageDepuis = journal.length;
        agir();
        if (!etat().preparation) yield* jouerLeTour();
      }));
    });
    /** Mène le groupe vers le lieu `lieu`, sous le voile : dans sa ville sur-le-champ, ailleurs en prenant la route
     *  (`prendreLaRoute`). MyEdO/game#7827 */
    const partir = (lieu: string) => {
      const d = departEnScene(etat(), lieu);
      if (!d || voile.tenu()) return;
      const { refus } = d;
      if (refus !== null) return tenter(() => { throw new Error(refus); });
      const mener = () => poserLeCoup(joueur.partir(lieu, panneau));
      if (!d.surLeChamp) return prendreLaRoute(mener);
      voile.passer(() => {
        ouvert = null;
        // Dans la ville, l'arrivée se voit : la scène montre le nouveau lieu, pas les pas du groupe.
        tenter(() => {
          mener();
          depuis = journal.length;
        });
      });
    };
    const prendreLePret = (id: string) => tenter(() => {
      poserLeCoup(joueur.prendre(id, panneau));
      pret = id;
      enComposition = null;
    });
    /** Le héros du brouillon `brouillon` tient la scène, au volet `volet` de sa composition ; un nom que le joueur n'écrit
     *  pas se tire, le `noms`-ième. */
    const composer = (brouillon: Brouillon, volet: 'peuple' | 'metier', noms = enComposition?.noms ?? 0) => {
      poserLeCoup(joueur.menerPar(brouillon.label || !noms ? brouillon : joueur.sousUnAutreNom(brouillon, noms), panneau));
      enComposition = { brouillon, heros: etat().party[0], volet, ouvert: true, noms };
    };
    /** Mène le groupe hors de sa scène vers le lieu `lieu` : à pied jusqu'à la sortie qui y mène, d'où il part (`partir`)
     *  si rien ne l'a retenu en chemin ; sur-le-champ depuis la carte. MyEdO/game#7827 */
    const sortir = (lieu: string) => {
      const d = departEnScene(etat(), lieu);
      const seuil = ouvert || !d || d.refus !== null ? undefined : enScene(etat())?.sorties.find((x) => x.depart.lieu === d.par);
      if (!seuil || sansChemin(etat(), seuil.pos)) return partir(lieu);
      marcher(seuil.pos);
      if (combatOuvert() || calculDu || !arrive(seuil.pos)) return;
      grandeScene.aLArrivee(() => partir(lieu));
    };
    /** Quitte la composition du groupe, une fois l'abandon confirmé si elle est entamée. */
    const laisser = () => {
      abandon = etat().party.length > 0 || !!etat().creation;
      if (abandon) rendre();
      else quitter();
    };
    brancher((jeu) => ('quitter' in jeu ? commencee ? quitter() : laisser() : 'type' in jeu && jeu.type === NOM_DE_VERBE.cliquerLaCase ? marcher(...(jeu.args as Parameters<typeof marcher>))
      : enHistoire() && 'type' in jeu && jeu.type === NOM_DE_VERBE.fenetreValider && etat().preparation ? prendreLaRoute(() => poserLeCoup(jouerLeJeu(table(), jeu, panneau))) : tenter(() => {
      if (!('coeur' in jeu)) return poserLeCoup(jouerLeJeu(table(), jeu, panneau));
      const demande = coeurARouvrir(etat(), jeu.coeur);
      if (!demande) return;
      if ('refus' in demande) throw new Error(demande.refus);
      balade?.controle.fermer();
      o.partie.fermer();
      joueur = ouvrirLaPartieJoueur(campagne, depart, tirerUneGraine(), jeu.coeur);
      ({ o } = joueur);
      panneau = null;
      journal.length = enVisite.length = 0;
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
      if (cible.closest('[data-geste="commencer"]:enabled')) return tenter(() => {
        if (enHistoire()) return;
        joueur.commencer(poserLeCoup);
        commencee = true;
      });
      const debut = cible.closest<HTMLElement>('[data-origine]')?.dataset.origine;
      if (debut) {
        origine = debut;
        return rendre();
      }
      const commence = cible.closest<HTMLElement>('[data-commencer]')?.dataset.commencer;
      if (commence) return tenter(() => {
        const non = joueur.refusDuDepart();
        if (non) throw new Error(non);
        joueur.commencer(poserLeCoup, commence);
        commencee = true;
      });
      if (cible.closest('[data-geste="scene"]')) {
        ouvert = null;
        return tenter(() => { if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau)); });
      }
      const dit = cible.closest<HTMLElement>('[data-sujet]');
      if (dit) {
        sujet = (dit.dataset.sujet || null) as SujetDeConversation | null;
        return rendre();
      }
      const lu = cible.closest<HTMLElement>('[data-chapitre-lu]')?.dataset.chapitreLu;
      if (lu !== undefined) {
        chapitreLu = lu;
        return rendre();
      }
      const aOuvrir = cible.closest<HTMLElement>('[data-ouvrir]')?.dataset.ouvrir;
      const choisi = cible.closest<HTMLElement>('[data-membre-en-scene]')?.dataset.membreEnScene;
      if (choisi) return tenter(() => { membre = choisi; });
      if (cible.closest('[data-page-du-lieu]')) return tenter(() => { ouvert = 'lieuTenu'; });
      if (aOuvrir) return tenter(() => {
        ouvert = aOuvrir as typeof ouvert;
      });
      if (cible.closest('[data-geste="nuit"]')) return tenter(() => poserLeCoup(joueur.nuit(panneau)));
      const dite = cible.closest<HTMLElement>('[data-origine-dite]')?.dataset.origineDite;
      if (dite !== undefined) {
        origine = dite || origine;
        origineDite = dite !== '';
        if (enComposition) enComposition = { ...enComposition, ouvert: false };
        const tenue = o.partie.etat().party.length > 0 && !joueur.devantLOrigine(origine!).refus;
        const premier = origineDite && !tenue && campagne.prets.find((p) => !joueur.devantLOrigine(origine!, p).refus);
        return premier ? prendreLePret(premier.id) : rendre();
      }
      if (cible.closest('[data-geste="creer"]')) return tenter(() => {
        const depuis = campagne.prets.find((p) => p.id === pret) ?? campagne.prets.find((p) => !joueur.devantLOrigine(origine!, p).refus)!;
        pret = null;
        composer(joueur.aComposer(origine!, depuis), 'metier');
      });
      const volet = cible.closest<HTMLElement>('[data-volet-du-heros]')?.dataset.voletDuHeros;
      if (enComposition && (volet || cible.closest('[data-geste="composer"]'))) {
        enComposition = { ...enComposition, ouvert: true, volet: (volet ?? enComposition.volet) as 'peuple' | 'metier' };
        return rendre();
      }
      if (enComposition && cible.closest('[data-geste="autre-nom"]')) {
        const { brouillon, volet: montre, noms } = enComposition;
        return tenter(() => composer({ ...brouillon, label: '' }, montre, noms + 1));
      }
      const auChoix = cible.closest<HTMLElement>('[data-choix]')?.dataset;
      if (auChoix && enComposition) {
        const { brouillon, volet: montre } = enComposition;
        const choix = auChoix.choix as ChoixDuPersonnage;
        const suivant = joueur.apresLeChoix(brouillon, choix, auChoix.choisi!);
        if (choix !== 'classe') return tenter(() => composer(suivant, montre));
        enComposition = { ...enComposition, brouillon: suivant };
        return rendre();
      }
      const pris = cible.closest<HTMLElement>('[data-pret]')?.dataset.pret;
      if (pris) return prendreLePret(pris);
      const vers = cible.closest<HTMLElement>('[data-partir]:not(:disabled)')?.dataset.partir;
      if (vers) return sortir(vers);
      if (cible.closest('[data-tour]')) return prendre(() => calculer(jouerLeTour));
      if (cible.closest('[data-repartir]:enabled')) return tenter(repartir);
      if (cible.closest('[data-interlude]')) tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau));
        poserLeCoup(joueur.semaine(panneau));
      });
    });
    // Un nom proposé se remplace d'une frappe.
    section.addEventListener('focusin', (e) => (e.target as Element).closest<HTMLInputElement>('[data-champ="nom-du-heros"]')?.select());
    section.addEventListener('change', (e) => {
      const nom = (e.target as Element).closest<HTMLInputElement>('[data-champ="nom-du-heros"]');
      if (!nom || !enComposition) return;
      const { brouillon, volet } = enComposition;
      tenter(() => composer({ ...brouillon, label: nom.value.trim() }, volet));
    });
    tenter(() => {});
  };
  const depuisLaCarte = (section: HTMLElement, depart: string, nom: string, retour: () => void) => {
    const reprise = lireLaSauvegarde(garde, projet, AUTO_SLOT);
    if (!reprise) return session(section, depart, retour, null, SORTIES.carte);
    const accueil = document.createElement('div');
    section.append(accueil);
    poserLEcran(accueil, monterLeGabarit('annonce', {
      titre: 'Partie joueur', texte: 'La partie joueur est distincte de votre observation. Un nouveau départ remplacera sa sauvegarde au lancement du groupe.',
      reponses: [{ nom: 'Reprendre', attrs: 'data-reprendre' }, { nom: 'Nouvelle partie à ' + nom, attrs: 'data-nouvelle' }, { nom: 'Retour à la carte', attrs: 'data-observer' }],
    }, dessinsDeLaPage(() => { throw new Error('annonce : aucune partie'); })));
    accueil.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-observer]')) retour();
      if (cible.closest('[data-reprendre]')) session(section, depart, retour, reprise, SORTIES.carte);
      if (cible.closest('[data-nouvelle]')) session(section, depart, retour, null, SORTIES.carte);
    });
  };
  return {
    jeu: projet, garde, depuisLaCarte,
    lancer: (section: HTMLElement, depart: string, reprise: ReturnType<PartieDeCampagne['sauver']> | null, retour: () => void) => session(section, depart, retour, reprise, SORTIES.titre),
  };
}
