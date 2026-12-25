/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie, presenceAuPoste } from '../../src/hote/domaines';
import { ligne, motifsDesPlans, type Bouton, type Entite, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import { dessinDeLIcone } from '../../src/hote/icones';
import { quandDuMonde } from '../../src/hote/projection';
import type { ServiceDeVisite } from '../immersion/immersion';
import type { Visite } from './immersion';
import { jouerLeJeu, journalRelu, lignesSuivantes, refusDesResultats, type CoupJoue } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { gainsDuGroupe } from '../../src/hote/ecran';
import { coeurARouvrir } from '../../src/hote/groupe';
import { departEnScene, enScene, sansChemin } from '../../src/hote/enScene';
import { groupeALaTable, ouvrirLaPartieJoueur, type AffaireOuverte } from '../../src/hote/joueurDeCampagne';
import { recitDeLaFenetre } from '../../src/hote/recit';
import { affaireEnAttente, refusDeRendreLaVisite, visiteFinie } from '../../src/hote/tour';
import { AUTO_SLOT, avisDesRetraits, ecrireLaSauvegarde, HALTE_SLOT, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { t } from '../../src/i18n';
import { avecLaMemoire, type Stockage } from '../../src/lib/stockage';
import { dessinerLesElements, joue, journalAuPied } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { esc, plaque, type GesteEnRond } from '../kit/kit';
import { cartesDesHeros } from '../kit/lieuOuvert';
import { poserLEcran } from '../kit/pose';
import { glose, nom as nomDuKit } from '../kit/textes';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { jeuDuClicDeScene, monterLEcranDeScene } from './ecranDeScene';
import { ICONES_DE_LA_CARTE, ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type EcranDeLaCarteOuvert } from './ecranDeLaCarte';
import { monterLaGestion, noteDuLieu } from './pageDeGestion';
import { vueDeGestion } from './partieDeGestion';

/** La partie n'a pas pu s'écrire au stockage de la page. */
const EN_MEMOIRE = 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.';

const joursDeRoute = (n: number): string => (n > 1 ? `${n} jours de route` : 'Un jour de route');

/** Ce que dure au moins (ms) un à-coup d'un calcul long du tour : entre deux images de la page à l'écran, ou d'une page
 *  cachée, que le navigateur ne réveille qu'une fois par seconde. */
const A_COUP_MS = { visible: 40, hidden: 1000 };

/** Joue `calcul` une fois peint ce que la page montre ; sans `Worker` (jsdom), sur-le-champ. MyEdO/game#7392 */
function apresLaPeinture(calcul: () => void): void {
  if (typeof Worker === 'undefined') return calcul();
  requestAnimationFrame(() => setTimeout(calcul, 0));
}

/** D'où la page ouvre la partie du groupe, et où sa sortie ramène : son libellé, et ce que la composition du groupe en dit. */
const SORTIES = {
  carte: { libelle: 'Retour à la carte', aide: 'Réunissez jusqu’à quatre héros. Cette partie distincte commence sur la carte initiale et conserve votre observation.' },
  titre: { libelle: 'Écran titre', aide: 'Réunissez jusqu’à quatre héros : créez-les, ou recrutez-les parmi les voyageurs de la salle.' },
};

interface Promenade {
  destination(lieu: string): Visite | undefined;
  ouvrir(visite: Visite, retour: () => void): { suspendre(pause: boolean): void; fermer(): void };
}

/** Une ligne du journal que la scène du groupe dit : ni la date d'un jour, ni ce qui se joue au loin. */
const deScene = (l: Ligne): boolean => !l.auLoin && !l.id.startsWith('journal/jour/');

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
    const montrerLaCarte = (suivie: string): void => {
      if (carte?.suivie === suivie) return carte.ecran.redessiner({ anime: true });
      const neuve = document.createElement('div');
      neuve.className = 'carte-du-tour';
      route.replaceWith(neuve);
      route = neuve;
      carte = { suivie, ecran: ouvrirLEcranDeLaCarte(route, () => modele!, suivie) };
    };
    // Une campagne qui a des origines se joue en scène : le lieu en plein écran, d'où s'ouvrent le quartier, la carte et le
    // carnet, un seul à la fois. MyEdO/game#7827
    const enHistoire = () => !!etat().campaignNarratif?.origines.length;
    const scene = document.createElement('div');
    section.prepend(scene);
    const grandeScene = monterLEcranDeScene(scene, dessins, {
      cliquer: (cible, id) => tenter(() => {
        if (sansChemin(etat(), cible, id)) throw new Error(t('ecran.enScene.sansChemin'));
        poserLeCoup(jouerLeJeu(table(), jeuDuClicDeScene(NOM_DE_VERBE.cliquerLaCase)(cible, id), panneau));
      }),
    });
    let ouvert: 'carte' | 'carnet' | null = null;
    // Le lieu dont le groupe a rejoint la scène : l'écran d'un lieu où il vient d'arriver, ou que le tour a rouvert, y mène.
    let enPlace: string | undefined = reprise && etat().scene ? joueur.lieu() : undefined;
    let origine: string | null = null;
    // Le joueur revient au choix de son personnage avant de choisir où il commence ; le héros prêt qu'il y a pris.
    let revu = false;
    let pret: string | null = null;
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
     *  que la `sequence` du tour se joue. */
    const surLaCarte = (monde: EcranDeLaCarte['monde'], suivie: string, heros: readonly Entite[], sequence: boolean, quitter: Entite | undefined): EcranDeLaCarte => {
      const ou = monde.compagnies.find((c) => c.id === suivie)?.ou;
      const nomDe = (id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? '';
      const lieuEnVue = ou && 'lieu' in ou ? nomDe(ou.lieu) : undefined;
      const { employeur } = groupeALaTable(o);
      return {
        titre: {
          nom: lieuEnVue ?? 'En route',
          sous: quandDuMonde(etat().gameTime), marque: `${enHistoire() ? 'Semaine' : 'Tour'} ${etat().tourDeCampagne!.numero}`, icone: dessinDeLIcone('expedition/cartographie'),
        },
        monde, motifs: motifsDesPlans(), rencontres: [], socle: cartesDesHeros(heros, dessins),
        panneaux: [...(employeur ? [{
          id: 'employeur', nom: employeur.label, icone: dessinDeLIcone('expedition/cartographie'),
          contenu: quitter ? dessinerLesElements(quitter.elements, dessins) : glose({ texte: 'Vous pourrez la quitter à son prochain arrêt.' }),
        }] : []), ...(enHistoire() && !lieuEnVue ? [{ id: 'route', nom: 'En chemin', icone: dessinDeLIcone('voyage/boussole'), contenu: journalAuPied(sansRepetition(journal.slice(voyageDepuis).filter((l) => !l.auLoin)), dessins), aGauche: true as const }] : []), { id: 'journal', nom: 'Journal', icone: dessinDeLIcone('navigation/journal'), contenu: journalAuPied(journal, dessins) }],
        sortie: observer(),
        appel: { libelle: calculDu || (sequence && enHistoire()) ? enHistoire() ? 'Le groupe avance…' : 'Le tour se joue…' : employeur ? 'Rester avec eux' : 'Tour suivant', attrs: 'data-tour', icone: dessinDeLIcone('interface/fin-du-tour'), fermee: sequence },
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
      if (enHistoire() && !visite && rendreLHistoire({ s, disposition, monde, duJet, vue, ici, suivie: employeur?.id })) return;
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
        montrerLaCarte(suivie);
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
    /** L'écran de l'histoire du groupe : le choix de son origine, sa scène, puis la carte ou le carnet qu'il ouvre d'elle ;
     *  `false` : ce qui tient la main a son propre écran. MyEdO/game#7827 */
    const rendreLHistoire = ({ s, disposition, monde, duJet, vue, ici, suivie }: Pick<ReturnType<typeof vueDeGestion>, 'disposition' | 'monde' | 'duJet'> & {
      s: ReturnType<typeof etat>; vue: ReturnType<typeof vueDeGestion>['zones']; ici: string | undefined; suivie: string | undefined;
    }): boolean => {
      const posee = (v: Parameters<typeof afficher>[0]) => { barre.replaceChildren(); route.hidden = true; afficher(v); };
      if (!commencee) {
        const heros = s.party[0];
        const { debut } = campagne;
        if (s.creation || panneau) return false;
        const auDepart = heros ? { id: heros.id, nom: heros.label, qui: joueur.quiEst(heros) } : null;
        if (!heros || revu) {
          if (!debut) return false;
          const cree = heros && pret === null;
          const montre = debut.prets.find((p) => heros && p.id === pret);
          const perd = cree ? `${heros.label} sera perdu : cliquez encore pour le remplacer.` : undefined;
          posee({ type: 'repos', refus: null });
          grandeScene.montrerLeDepart(s, { personnages: {
            personnages: [
              cree ? { nom: heros.label, sous: joueur.quiEst(heros), attrs: 'data-geste="garder"', choisi: true } : { nom: 'Créer un personnage', sous: 'Race, carrière, tout ce qui fait le vôtre', attrs: 'data-geste="creer"', choisi: false },
              ...debut.prets.map((p) => ({ nom: p.nom, sous: joueur.quiEstPret(p), attrs: `data-pret="${esc(p.id)}"`, choisi: p === montre, ...(perd ? { perd } : {}) })),
            ],
            heros: auDepart,
            recit: montre ? { titre: montre.nom, texte: montre.desc } : cree ? { titre: heros.label, texte: joueur.quiEst(heros) } : { titre: debut.titre, texte: debut.desc },
            suite: 'data-geste="garder"', retoucher: cree ? joue({ creation: { geste: 'ouvrir', args: [heros.id] } }) : null, refus,
          } }, joueur.sceneDuDepart);
          return true;
        }
        const toutes = joueur.origines();
        const choisie = toutes.find((x) => x.refus === null && x.id === origine) ?? toutes.find((x) => x.refus === null);
        if (!choisie) return false;
        posee({ type: 'repos', refus: null });
        grandeScene.montrerLeDepart(s, { origines: { heros: auDepart!, origines: toutes, choisie: choisie.id, refus } }, choisie.scene);
        return true;
      }
      const v = !calculDu && !s.interlude && (ici || s.dialogue) ? enScene(s) : null;
      if (!v || disposition === 'ecranDuLieu' || (panneau && !s.dialogue)) return false;
      if (ouvert === 'carte' && monde) {
        grandeScene.cacher();
        barre.replaceChildren();
        route.hidden = false;
        const compagnie = suivie ?? s.compagnieDuGroupe;
        const carte = surLaCarte(monde, compagnie, vue['groupe.heros'], false, undefined);
        modele = {
          ...carte, sortie: undefined,
          appel: { libelle: 'Revenir à la scène', attrs: 'data-geste="scene"', icone: dessinDeLIcone('interface/revenir'), fermee: false },
          partir: (lieu) => {
            const d = departEnScene(s, lieu);
            return d ? plaque(esc(d.geste), `data-partir="${esc(lieu)}"`, { armee: true, fermee: d.refus !== null, titre: esc(d.refus ?? '') })
              + glose({ texte: esc(d.refus ?? [d.surLeChamp ? 'Dans la ville' : joursDeRoute(d.jours), ...(d.prix ? [d.prix] : [])].join(' · ')) }) : '';
          },
        };
        montrerLaCarte(compagnie);
        afficher({ type: 'repos', refus: null });
        return true;
      }
      if (ouvert === 'carnet' && vue['carnet.titre'].length && !disposition) {
        grandeScene.cacher();
        posee({ type: 'panneau', zones: vue, monde: null, refus, auCarnet: () => { ouvert = null; rendre(); } });
        return true;
      }
      const dialogue = !!v.conversation;
      if (dialogue || !disposition) posee({ type: 'repos', refus: null });
      else posee({ type: 'panneau', refus, disposition, duJet, monde: null, zones: { ...vue, 'journal.lignes': [] }, surLaCarte: true });
      const { depart, aborder } = v.but ?? {};
      grandeScene.montrer(s, {
        scene: v,
        outils: [
          ...(v.captif ? [] : [{ touche: 'C', nom: 'Carte', attrs: 'data-ouvrir="carte"' }]),
          { touche: 'J', nom: 'Journal', attrs: 'data-ouvrir="carnet"', fermee: vue['carnet.titre'].length ? null : 'Rien au journal pour le moment.' },
          { touche: 'I', nom: 'Personnage', attrs: v.equipe[0] ? joue({ fiche: { porteur: v.equipe[0].id } }) : '' },
        ],
        equipe: v.equipe.map((h) => ({ ...h, attrs: joue({ fiche: { porteur: h.id } }) })),
        pied: v.captif ? [] : [
          { touche: 'L', nom: v.enVille ? 'Le quartier' : 'Le lieu', attrs: 'data-ouvrir="quartier"' },
          { touche: 'N', nom: 'Passer la nuit', attrs: 'data-geste="nuit"' },
        ],
        mener: depart ? { touche: 'A', nom: depart.geste, attrs: `data-partir="${esc(depart.lieu)}"`, fermee: depart.refus, precisions: [depart.surLeChamp ? null : joursDeRoute(depart.jours), depart.surLeChamp || depart.vivres === null ? null : t('ecran.enScene.vivres', { jours: depart.vivres }), depart.prix].filter((x) => x !== null) }
          : aborder ? { touche: 'A', nom: aborder.geste, attrs: joue(aborder.jeu), precisions: [] }
            : v.captif ? { touche: 'A', nom: t('ecran.enScene.captivite'), attrs: 'data-interlude', precisions: [] } : null,
        nouvelles: sansRepetition(journal.slice(depuis).filter(deScene)).map((l) => l.texte).filter((texte) => !v.but || !texte.endsWith(v.but.titre)).slice(-3),
        fenetre: !dialogue && !!disposition,
        refus: disposition && !dialogue ? null : refus,
      });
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
      if (enHistoire() && !visite) {
        const lieu = joueur.lieu();
        if (lieu === enPlace) return;
        const { disposition } = vueDeGestion(table(), panneau, () => null);
        if (disposition && disposition !== 'ecranDuLieu') return;
        // Une partie sauvée hors de toute scène la rejoint par l'écran de son lieu, que rien n'a ouvert.
        if (!disposition && !s.scene) poserLeCoup(jouerLeJeu(table(), { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau));
        if ((disposition || !s.scene) && !fermerLaFenetre()) return;
        enPlace = lieu;
        if (joueur.sauvegardable()) ecrireLaSauvegarde(garde, projet, HALTE_SLOT, campagne.sauver(o, new Date().toISOString()));
        return;
      }
      const { disposition } = vueDeGestion(table(), panneau, () => null);
      if (disposition) return;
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
      if ('sansJoueur' in r) return poserLeCoup(yield* r.sansJoueur);
      if (r.visite !== null) {
        visite = r;
        return recevoir(r.recus);
      }
      const { derivee, recus, rendre: clore } = r;
      grandeScene.cacher();
      ouvrirLeCombat(combat, { partie: derivee, dessins: dessinsDeLaPage(() => derivee.partie.etat()), stockage, recus, fin: ({ issue }) => tenter(() => poserLeCoup(clore(issue, panneau))) });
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
        if (enHistoire() && commencee && !visite && !panneau) poserLeCoup(joueur.enRoute(panneau));
        if (etat().battle) {
          balade?.controle.fermer();
          grandeScene.cacher();
          ouvrirLeCombat(combat, { partie: table(), dessins, stockage, recus: [], fin: (f) => tenter(() => dire(lignesSuivantes(table(), f.journal))) });
        }
        if (combatOuvert()) return;
        if (!visite && affaireEnAttente(etat())) return calculer(jouerLAffaire);
        if (enHistoire() && commencee && !visite && !panneau && joueur.tourDu()) return calculer(resoudreLeTour);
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
    /** Joue le tour, d'où le groupe en histoire regagne sa scène. */
    const resoudreLeTour = () => {
      enPlace = undefined;
      poserLeCoup(joueur.tourSuivant(panneau));
    };
    /** Mène le geste `geste` du joueur quand il a la main. */
    const prendre = (geste: () => void) => {
      if (combatOuvert() || calculDu) return;
      refus = null;
      depuis = journal.length;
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
    /** Mène le groupe vers le lieu `lieu` : dans sa ville sur-le-champ, ailleurs en ordonnant son départ, puis en résolvant
     *  le tour. MyEdO/game#7827 */
    const partir = (lieu: string) => {
      const d = departEnScene(etat(), lieu);
      if (!d || d.refus !== null) return;
      ouvert = null;
      // Dans la ville, l'arrivée se voit : la scène montre le nouveau lieu, pas les pas du groupe.
      if (d.surLeChamp) return tenter(() => {
        poserLeCoup(joueur.partir(lieu, panneau));
        depuis = journal.length;
      });
      prendre(() => calculer(() => {
        voyageDepuis = journal.length;
        poserLeCoup(joueur.partir(lieu, panneau));
        resoudreLeTour();
      }));
    };
    /** Quitte la composition du groupe, une fois l'abandon confirmé si elle est entamée. */
    const laisser = () => {
      abandon = etat().party.length > 0 || !!etat().creation;
      if (abandon) rendre();
      else quitter();
    };
    brancher((jeu) => ('quitter' in jeu ? laisser() : tenter(() => {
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
        revu = false;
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
      const aOuvrir = cible.closest<HTMLElement>('[data-ouvrir]')?.dataset.ouvrir;
      if (aOuvrir === 'quartier') return tenter(() => poserLeCoup(jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau)));
      if (aOuvrir) return tenter(() => {
        ouvert = aOuvrir as typeof ouvert;
      });
      if (cible.closest('[data-geste="nuit"]')) return tenter(() => poserLeCoup(joueur.nuit(panneau)));
      if (cible.closest('[data-geste="revoir"]')) {
        revu = true;
        return rendre();
      }
      if (cible.closest('[data-geste="garder"]')) {
        revu = false;
        return rendre();
      }
      if (cible.closest('[data-geste="creer"]')) return tenter(() => {
        pret = null;
        revu = false;
        poserLeCoup(joueur.creer(panneau));
      });
      const pris = cible.closest<HTMLElement>('[data-pret]')?.dataset.pret;
      if (pris) return tenter(() => {
        poserLeCoup(joueur.prendre(pris, panneau));
        pret = pris;
        revu = true;
      });
      const vers = cible.closest<HTMLElement>('[data-partir]:not([aria-disabled="true"], :disabled)')?.dataset.partir;
      if (vers) return partir(vers);
      if (cible.closest('[data-tour]')) return prendre(() => calculer(resoudreLeTour));
      if (cible.closest('[data-repartir]:enabled')) return tenter(repartir);
      if (cible.closest('[data-interlude]')) tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau));
        poserLeCoup(joueur.semaine(panneau));
      });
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
