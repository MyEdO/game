/** Le rendu de la page de la séance : l'histoire en scène, la carte, le lieu. */
import { type Bouton, type Entite, type Ligne, type Puce, ligne } from '../../../src/hote/elements';
import {
  EN_MEMOIRE,
  REPARTIR,
  type Seance,
  auDevant,
  auJourLeJour,
  commencee,
  enHistoire,
  etat,
  fermer,
  niveauDe,
  refusDeRepartir,
  refusDuGeste,
  seJoueEnScene,
  table,
} from './seance';
import { vueDeGestion } from '../partieDeGestion';
import { garanti } from '../../../src/lib/garanti';
import { apparenceDuGuide } from '../../../src/hote/guide';
import { portraitDePnj } from '../page';
import { groupeALaTable } from '../../../src/hote/joueurDeCampagne';
import { finDeCampagneEnScene, recitDeLaFenetre, recitEnScene } from '../../../src/hote/recit';
import { HALTE_SLOT, lireLaSauvegarde, refusDeGarder } from '../../../src/hote/sauvegardes';
import { t } from '../../../src/i18n';
import { batailleLivree, momentsDeLaSemaine } from '../../../src/hote/momentsDeLaSemaine';
import { montrerLaCarte, observer, rendreLaCite, sansRepetition, surLaCarte } from './carte';
import { alleger, auPied, laSemaineEnVue, montrerLaCreation, montrerLaFiche } from './compagnie';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { type GesteEnRond, esc, plaque } from '../../kit/kit';
import { dessinDeLIcone } from '../../../src/hote/icones';
import { glose, nom as nomDuKit } from '../../kit/textes';
import { poserLEcran } from '../../kit/pose';
import { monterLeGabarit } from '../../kit/gabarits';
import { gainsDuGroupe } from '../../../src/hote/ecran/fenetreDeJet';
import { noteDuLieu } from '../pageDeGestion/nouvelles';
import { captifsEnScene } from '../../../src/hote/captifsEnScene';
import { reserveEnScene } from '../../../src/hote/reserveEnScene';
import { PLAQUES_DU_LIEU, type PageDuLieu } from '../pageDeGestion/vue';
import { dessinerLesElements, elementDe, joue } from '../../kit/elements';
import { domainesDeLaPartie } from '../../../src/hote/domaines';
import { COMMANDES, TOUCHES_DU_LIEU } from '../../kit/commandes';
import {
  bandeEnScene,
  conversationParSujet,
  departEnScene,
  enScene,
  bourseDeLaBande,
  groupeEnScene,
  joursDeVivres,
  SITE_DU_LIEU,
  offresDuLieu,
  precisionsDuDepart,
} from '../../../src/hote/enScene';
import { ditUnBien, fouilleEnScene, trouvailleEnScene } from '../../../src/hote/gainsEnScene';
import { GRAVURE_DU_CHOIX, GRAVURE_DU_MOMENT } from '../../kit/momentDeScene';
import { bilanDeLaRoute } from '../../../src/hote/bilanDeLaRoute';
import { metierEnScene, passagesDuMeneur } from '../../../src/hote/metierEnScene';
import { preparatifsEnScene } from '../../../src/hote/preparatifsEnScene';
import { bilanDeLaSemaine, semaineQuiPasse } from '../../../src/hote/bilanDeLaSemaine';
import { campEnScene } from '../../../src/hote/citeEnScene';
import { REGARD_NEUF, comptoirEnScene } from '../../../src/hote/comptoirEnScene';
import { marcheEnScene } from '../../../src/hote/marcheEnScene';
import { troupesDe } from '../../kit/compagnieDeScene';
import { enLettres } from '../../kit/enLettres';
import { zonesDeLaFiche } from '../../../src/hote/fiche';
import { enCommun } from '../../../src/hote/ficheEnScene';
import { musiqueDeLaTable } from '../../../src/hote/musique';
import { musique } from '../musique';
import { menuDeLaPage } from '../pause';
import { lignesDuJournal } from '../../../src/hote/ecran/ensemble';
import { OUVRIR_LE_MENU } from '../../kit/ouverture';
import { decorDuLieu } from '../../../src/hote/rencontreEnScene';
import type { PartieEnPause } from '../pauseDeScene';
import { gardeDeLaPartie } from '../gardeDeLaPartie';

/** Combien de pistes se proposent à la fois, les plus neuves ; le journal les a toutes. */
const PISTES_MONTREES = 4;
/** Une ligne du journal que la scène du groupe dit : ni la date d'un jour, ni ce que son récit tait. */
const deScene = (l: Ligne): boolean => !l.horsRecit && !l.id.startsWith('journal/jour/');
/** Ce que le dernier geste de la page ouverte a fait. */
const dernierDit = (seance: Seance): string | null => seance.journal.slice(seance.depuis).filter(deScene).pop()?.texte ?? null;
/** Le choix du niveau `choisi`, la semaine 0 finie ou passée, ce que le guide en conseille, ou en cours de partie. */
const rendreLeNiveau = (seance: Seance, s: ReturnType<typeof etat>, choisi: string) => {
  const neuve = seance.semaineZero, guide = (neuve ?? seance).campagne.guide!;
  seance.barre.replaceChildren();
  seance.route.hidden = true;
  seance.section.classList.add('en-scene');
  seance.afficher({ type: 'repos', refus: null });
  seance.grandeScene.montrerLeDepart(s, { niveau: {
    titre: t('ecran.niveau.titre'), niveaux: neuve ? guide.niveaux : guide.niveaux.map((n) => ({ ...n, change: n.change.filter((c) => !c.auDepart) })), choisi, refus: seance.refus,
    parole: neuve && { nom: guide.qui.label, portrait: portraitDePnj(apparenceDuGuide(guide)), texte: guide.conseiller(neuve.issue).dit },
    geste: { nom: t(neuve ? 'ecran.niveau.commencer' : 'ecran.niveau.reprendre'), touche: 'Entrée', attrs: 'data-geste="jouer-au-niveau"' },
    outils: neuve ? [
      { nom: t(neuve.issue ? 'ecran.niveau.rejouer' : 'ecran.niveau.semaineZero'), touche: 'S', attrs: 'data-geste="semaine-zero"' },
      { nom: t('ecran.groupe.factions.changer'), touche: 'Échap', attrs: 'data-geste="factions"' },
    ] : [{ nom: seance.motDuRetour, touche: 'Échap', attrs: 'data-geste="niveau"' }],
  } }, seance.joueur.sceneDuDepart());
};
export const rendre = (seance: Seance) => {
  seance.section.setAttribute('aria-busy', String(seance.calculDu));
  const s = etat(seance);
  musique.jouer(musiqueDeLaTable(table(seance)));
  if (seance.niveauTenu) return rendreLeNiveau(seance, s, seance.niveauTenu);
  const { lieu, disposition, monde, commerce, pagesDuLieu, duJet, zones: vue } = vueDeGestion(table(seance), seance.panneau, (_, jeu) => refusDuGeste(seance, jeu));
  const { ici, employeur } = groupeALaTable(table(seance));
  const lieuActuel = seance.joueur.lieu();
  if (seance.balade && !seance.section.hidden) {
    if (seance.refus !== null || lieuActuel !== seance.balade.lieu) seance.balade.controle.fermer();
    else if (disposition === 'marchand') seance.balade.marchand = true;
    else if (seance.balade.marchand && disposition === 'ecranDuLieu') {
      seance.balade.marchand = false;
      seance.section.hidden = true;
      seance.balade.controle.suspendre(false);
    } else if (!seance.balade.marchand || !s.merchant) seance.balade.controle.fermer();
  }
  // En route, avec l'employeur du groupe, ou tant qu'une séquence se joue, la carte du monde, la
  // fenêtre qui tient la main posée dessus ; pendant l'interlude, c'est lui qu'elle garde derrière elle.
  const dit = recitDeLaFenetre(s), aRepris = !!dit && s.partyWiped && !!lireLaSauvegarde(seance.garde, seance.projet, HALTE_SLOT);
  const recit = dit && aRepris
    ? { ...dit, 'recit.titre': dit['recit.titre'].map((e) => ({ ...e, elements: [...e.elements, ligne('suite/halte', t('ecran.enScene.halte'))] })) } : dit;
  const sequence = seance.calculDu || !!(s.pendingCascade || recit);
  const enMarche = employeur ? !disposition || disposition === 'ecranDuLieu' : !ici && !disposition;
  const enInterlude = !!s.interlude && sequence && !seance.calculDu && !recit && !seance.panneau;
  seance.route.hidden = !(commencee(seance) && monde && (seance.lecture ? seance.lecture === 'carte' : !seance.panneau && !enInterlude && (sequence || enMarche)));
  seance.fermerLeLieu = null;
  // Avant son départ, l'histoire se tient au choix de son origine ; un groupe qui se fonde à sa table n'a pas encore de scène.
  const auDepart = !commencee(seance) && enHistoire(seance) && seance.campagne.prets.length > 0;
  seance.section.classList.toggle('en-scene', seJoueEnScene(seance) || (!commencee(seance) && seance.commandes !== null && !!(seance.panneau || seance.joueur.faction())));
  // La semaine se joue, ou le joueur relit la carte, ses ordres donnés.
  // Entre la bataille et ce qu'elle laisse, son issue tient la page.
  const livree = seance.commandes && seance.calculDu && !seance.panneau && !seance.visite && seJoueEnScene(seance) ? batailleLivree(s, seance.vecue) : null;
  if (livree) {
    const issue = livree.victoire ? 'victoire' : 'defaite';
    seance.barre.replaceChildren();
    seance.route.hidden = true;
    seance.afficher({ type: 'repos', refus: null });
    return seance.grandeScene.enFond({ moment: { gravure: `moment-${issue}`, titre: t(`ecran.moment.${issue}`), sousTitre: livree.lieu, dits: [t(`ecran.moment.retour.${issue}`)], suite: null } });
  }
  if (seance.commandes && commencee(seance) && monde && !seance.visite && !auJourLeJour(seance) && (seance.calculDu ? !seance.panneau : seance.lecture === 'carte') && rendreLaCite(seance, s, monde)) return;
  if (seance.commandes && vue['creation.titre'].length) return montrerLaCreation(seance, s, vue, duJet);
  if ((commencee(seance) ? seJoueEnScene(seance) : enHistoire(seance)) && rendreLHistoire(seance, { s, disposition, monde, duJet, vue, ici, suivie: employeur?.id, pagesDuLieu })) return;
  if (seance.panneau && 'fiche' in seance.panneau && vue['fiche.porteur'].length && (seJoueEnScene(seance) || auDepart || (seance.commandes && !commencee(seance)))) return montrerLaFiche(seance, s, seance.panneau.fiche, vue);
  // La fenêtre qui n'est à aucun lieu garde la scène derrière elle.
  if (seance.panneau && (commencee(seance) ? seJoueEnScene(seance) && ici : auDepart)) {
    seance.grandeScene.enFond(null);
    seance.barre.replaceChildren();
    seance.route.hidden = true;
    return seance.afficher({ type: 'panneau', zones: { ...vue, 'journal.lignes': [] }, disposition, refus: seance.refus, monde: null, duJet, ...auDevant(seance, s) });
  }
  seance.grandeScene.cacher();
  const fenetre = {
    type: 'panneau' as const, refus: seance.refus, disposition, duJet, monde: null, ...auDevant(seance, s),
    zones: { ...vue, 'journal.lignes': [], 'groupe.heros': vue['groupe.heros'].filter((h) => h.elements.some((e) => e.type === 'jet')), 'groupe.gestes': [], 'exploration.gestes': [], 'carnet.titre': [], 'carnet.affaires': [], 'carnet.documents': [] },
  };
  if (enInterlude) {
    seance.barre.replaceChildren();
    return seance.afficher(fenetre);
  }
  if (!seance.route.hidden) {
    seance.barre.replaceChildren();
    const suivie = employeur?.id ?? s.compagnieDuGroupe;
    seance.modele = surLaCarte(seance, monde!, suivie, vue['groupe.heros'], sequence, vue['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === `compagnie/${suivie}`));
    montrerLaCarte(seance, suivie, seJoueEnScene(seance) && !employeur);
    seance.recusDits ||= !sequence;
    const enImages = seJoueEnScene(seance) ? recitEnScene(s) : null;
    if (enImages) return seance.afficher({ type: 'recitDeScene', refus: seance.refus, recit: aRepris ? { ...enImages, suite: [...enImages.suite, t('ecran.enScene.halte')] } : enImages });
    return seance.afficher(recit ? { type: 'recit', refus: seance.refus, zones: recit, surLaCarte: true } : sequence && !seance.calculDu ? { ...fenetre, surLaCarte: true } : { type: 'repos', refus: null });
  }
  const enCampagne = commencee(seance), faction = enCampagne ? undefined : seance.joueur.faction();
  const aide = seance.garde.enMemoire() ? EN_MEMOIRE : 'Sauvegarde automatique.';
  seance.barre.hidden = faction !== undefined && !seance.panneau;
  if (faction !== undefined && !seance.panneau) {
    const zones = seance.joueur.fondation(), quitter = { id: 'titre', libelle: seance.sortie.libelle, refus: null };
    const dits = [seance.refus, seance.garde.enMemoire() ? EN_MEMOIRE : null, ...seance.retirees.map((l) => l.texte)].filter(Boolean).join(' ') || null;
    if (faction === null) return seance.afficher({ type: 'faction', decor: seance.decor, zones: { 'groupe.factions': vue['groupe.factions'], 'groupe.coeur': vue['groupe.coeur'], ...zones }, refus: dits, pressee: seance.regardee, retour: quitter });
    seance.afficher({ type: 'repos', refus: null });
    seance.grandeScene.montrerLeDepart(s, { fondation: {
      zones, comptes: seance.joueur.comptes(), regardee: seance.regardee, refus: dits,
      geste: { id: 'commencer', libelle: t(seance.tableEnLigne ? 'ecran.table.maBandeEstPrete' : 'ecran.fondation.entrer'), refus: seance.joueur.refusDuDepart() },
      retour: !seance.tableEnLigne && seance.joueur.avancement() === 'sansMembre' ? { id: 'factions', libelle: t('ecran.groupe.factions.changer'), refus: null } : quitter,
    } }, seance.joueur.sceneDuDepart());
    return;
  }
  const fermer = disposition === 'ecranDuLieu' && vue['fenetre.gestes'].find((b) =>
    b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
  seance.fermerLeLieu = fermer && fermer.type === 'bouton' ? fermer.jeu : null;
  const semaine = !seance.commandes && enCampagne && !seance.lecture && !seance.visite && !s.interlude && !seance.panneau && (!disposition || seance.fermerLeLieu) && ici;
  const interlude = semaine ? { nom: 'Une semaine d’interlude', attrs: 'data-interlude' } : undefined;
  const appel = disposition !== 'ecranDuLieu' ? '' : seance.visite ? plaque(REPARTIR, 'data-repartir', { taille: 'appel', armee: !refusDeRepartir(seance), fermee: !!refusDeRepartir(seance), icone: dessinDeLIcone('voyage/boussole') }) : seance.lecture ? plaque(seance.sortie.libelle, 'data-observer', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/revenir') }) : plaque('Tour suivant', 'data-tour', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/fin-du-tour') });
  seance.destination = enCampagne && !seance.visite && disposition === 'ecranDuLieu' && lieuActuel ? seance.promenade?.destination(lieuActuel) : undefined;
  const parcourir = seance.destination ? plaque('Parcourir à pied', 'data-parcourir') : '';
  const avertissement = seance.garde.enMemoire() ? glose({ texte: aide, variante: 'avertissement' }) : '';
  const auLieu = enCampagne && !seance.panneau && disposition === 'ecranDuLieu';
  // La composition du groupe et sa création tiennent l'écran : leur croix en sort.
  if (!enCampagne) seance.barre.replaceChildren();
  else {
    poserLEcran(seance.barre, monterLeGabarit('enTeteDuGroupe', {
      texte: 'Partie joueur · ' + (ici ?? 'En route') + ' · ' + aide,
      ...(interlude && !auLieu ? { interlude } : {}), ...(lieu ? {} : { sortie: observer(seance) }),
    }, seance.dessins));
  }
  // La page se tient toujours à l'écran du lieu : elle ne montre pas la scène où « Explorer » mène.
  const zones = { ...vue, 'journal.lignes': [...seance.journal, ...seance.enVisite], ...(disposition === 'ecranDuLieu' ? { 'fenetre.gestes': vue['fenetre.gestes'].filter((b) => b !== fermer) } : {}) };
  const recu = auLieu ? gainsDuGroupe(s, seance.recus.flatMap((r) => r.journal)).map((e) =>
    noteDuLieu(seance.dessins, 'Reçu', nomDuKit({ texte: esc(e.nom), taille: 'petit' }) + dessinerLesElements(e.elements, seance.dessins))).join('') : '';
  seance.recusDits ||= auLieu || !sequence;
  // Les dés d'un héros qui vient d'entrer au groupe tiennent la main, devant la page qui le compose (#7589).
  if (!enCampagne && !seance.panneau && !sequence) {
    return seance.afficher({
      type: 'gestion', refus: seance.refus, zones: { ...zones, 'groupe.avis': [...seance.retirees, ...zones['groupe.avis']] },
      depart: seance.abandon ? { nom: seance.joueur.depart(), desc: 'Abandonner la préparation du groupe ?', attend: true, gestes: [{ id: 'continuer', libelle: 'Continuer', refus: null }, { id: 'abandonner', libelle: 'Abandonner', refus: null, icone: 'interface/sortir' }] }
        : { nom: seance.joueur.depart(), desc: seance.sortie.aide, gestes: [{ id: 'commencer', libelle: 'Commencer', refus: seance.joueur.refusDuDepart() }] },
    });
  }
  if (lieu) return seance.afficher({
    type: 'lieu', zones, refus: seance.refus, colonie: domainesDeLaPartie(s).find((d) => d.ici && d.colonie),
    sortie: observer(seance), avis: avertissement,
  });
  seance.afficher({ type: 'panneau', zones, disposition, refus: seance.refus, monde, commerce, pagesDuLieu, duJet, auLieu: { sortie: observer(seance), gestes: parcourir + (interlude ? plaque(interlude.nom, interlude.attrs) : ''), appel, avis: recu + avertissement } });
};
/** L'écran de l'histoire du groupe : le choix de son origine puis de qui la vit, sa scène, puis la carte ou le carnet qu'il ouvre d'elle ;
 *  `false` : ce qui tient la main a son propre écran. MyEdO/game#7827 */
const rendreLHistoire = (seance: Seance, { s, disposition, monde, duJet, vue, ici, suivie, pagesDuLieu }: Pick<ReturnType<typeof vueDeGestion>, 'disposition' | 'monde' | 'duJet' | 'pagesDuLieu'> & {
  s: ReturnType<typeof etat>; vue: ReturnType<typeof vueDeGestion>['zones']; ici: string | undefined; suivie: string | undefined;
}): boolean => {
  const posee = (v: Parameters<typeof seance.afficher>[0]) => { seance.barre.replaceChildren(); seance.route.hidden = true; seance.afficher(v); };
  const carnet = { ...COMMANDES.journal, attrs: 'data-ouvrir="carnet"', fermee: vue['carnet.titre'].length ? null : 'Rien au journal pour le moment.' };
  if (!commencee(seance)) {
    const { prets } = seance.campagne;
    if (!prets.length || s.creation || seance.panneau) return false;
    const toutes = seance.joueur.origines();
    const choisie = toutes.find((x) => x.id === seance.origine) ?? toutes[0];
    posee({ type: 'repos', refus: null });
    if (!seance.origineDite) {
      seance.grandeScene.montrerLeDepart(s, { origines: { origines: toutes, choisie: choisie.id, refus: seance.refus } }, choisie.scene);
      return true;
    }
    const compose = s.party[0];
    const devant = compose && seance.joueur.devantLOrigine(choisie.id);
    // Un personnage composé pour une autre origine ne tient plus la scène si celle-ci lui est fermée.
    const heros = devant && !devant.refus ? compose : undefined;
    const cree = heros && seance.pret === null;
    // L'assistant complet a refait le héros : le brouillon ne le dit plus.
    if (seance.enComposition && seance.enComposition.heros !== s.party[0]) seance.enComposition = null;
    const retoucher = cree ? joue({ creation: { geste: 'ouvrir', args: [heros.id, choisie.id] } }) : null;
    if (seance.enComposition?.ouvert && cree) {
      const { brouillon, volet } = seance.enComposition;
      const { peuples, lignees, classes, metiers } = seance.joueur.choixDuPersonnage(brouillon);
      const { peuple, metier, forts, porte } = seance.joueur.presentation(heros);
      const { nom, texte } = volet === 'peuple' ? peuple : metier;
      seance.grandeScene.montrerLeDepart(s, { composition: {
        volet, ...(volet === 'peuple' ? { entrees: peuples, sous: lignees } : { entrees: classes, sous: metiers }),
        heros: { id: heros.id, nom: heros.label, qui: seance.joueur.quiEst(heros) }, sexe: brouillon.apparence.sex ?? 'M',
        recit: { titre: nom, texte }, forts, porte, selonLui: devant!.selonLui, commencer: choisie.id, retoucher: retoucher!, refus: seance.refus,
      } }, choisie.scene);
      return true;
    }
    const montre = prets.find((p) => heros && p.id === seance.pret);
    const perd = compose && seance.pret === null && !seance.enComposition ? `${compose.label} sera perdu : cliquez encore pour le remplacer.` : undefined;
    const ouvrant = (p: { refus: string | null }) => (p.refus ? { refus: p.refus } : perd ? { perd } : {});
    seance.grandeScene.montrerLeDepart(s, { personnages: {
      personnages: [
        cree ? { nom: heros.label, sous: seance.joueur.quiEst(heros), attrs: seance.enComposition ? 'data-geste="composer"' : '', choisi: true }
          : { nom: 'Créer un personnage', sous: choisie.reserve ?? 'Son peuple, son métier, son nom', attrs: 'data-geste="creer"', choisi: false, ...(perd ? { perd } : {}) },
        ...prets.map((p) => ({ nom: p.nom, sous: seance.joueur.quiEstPret(p), attrs: `data-pret="${esc(p.id)}"`, choisi: p === montre, ...ouvrant(seance.joueur.devantLOrigine(choisie.id, p)) })),
      ],
      heros: heros ? { id: heros.id, nom: heros.label, qui: seance.joueur.quiEst(heros) } : null,
      recit: montre ? { titre: montre.nom, texte: montre.desc } : cree ? { titre: heros.label, texte: seance.joueur.quiEst(heros) } : { titre: choisie.titre, texte: choisie.desc },
      selonLui: heros ? devant!.selonLui : null,
      commencer: choisie.id, retoucher, refus: seance.refus,
    } }, choisie.scene);
    return true;
  }
  // Une fouille se tient jusqu'à ce qu'elle soit lue (`data-fouille-lue`), après le deuil des morts, avant le bilan.
  const v = !seance.calculDu && !s.interlude && (ici || s.dialogue) ? enScene(s, seance.aborde) : null;
  const recu = seance.recus.flatMap((r) => r.journal), fouille = !v || v.conversation || disposition ? null : fouilleEnScene(s, recu);
  const bilanDu = seance.bilanDu && !seance.auQuartierPris;
  const moments = bilanDu ? momentsDeLaSemaine(s, seance.vecue).slice(seance.momentsLus) : [];
  const suiteDuMoment = (reste: boolean): string => t(reste ? 'ecran.moment.suite' : bilanDu ? 'ecran.moment.suite.bilan' : 'ecran.enScene.poursuivre');
  if (bilanDu && (!fouille || moments[0]?.genre === 'mort') && !seance.calculDu && !seance.panneau && (!disposition || (seance.routeDepuis && v?.conversation)) && seance.ouvert !== 'carnet') {
    posee({ type: 'repos', refus: null });
    const [moment] = moments;
    if (moment) {
      seance.grandeScene.enFond({ moment: { ...moment, gravure: GRAVURE_DU_MOMENT[moment.genre], suite: { touche: 'Entrée', nom: moment.entrer ? t('ecran.moment.suite.entrer') : fouille ? t('ecran.moment.suite.fouille') : suiteDuMoment(moments.length > 1), attrs: `data-moment-lu${moment.entrer ? ` data-entrer="${esc(JSON.stringify(moment.entrer))}"` : ''}` } } });
      return true;
    }
    const route = seance.routeDepuis ? bilanDeLaRoute(s, seance.routeDepuis, seance.vecue.entrees) : undefined;
    seance.grandeScene.enFond({ bilan: { bilan: bilanDeLaSemaine(s, seance.vecue, route !== undefined), route, refus: seance.refus, journal: carnet, suite: { touche: 'Entrée', nom: route ? t('ecran.moment.suite') : 'Semaine suivante', attrs: 'data-bilan-lu' } } }, route && s.scene ? { decor: s.scene, catalogue: s.catalogue } : null);
    return true;
  }
  // En ligne, sa fin lue, le joueur tient encore la table.
  const fin = seance.calculDu || seance.panneau || seance.ouvert === 'carnet' || ((auJourLeJour(seance) || seance.tableEnLigne) && !disposition) ? null : finDeCampagneEnScene(s);
  if (fin) {
    seance.grandeScene.enFond(null);
    posee({ type: 'recitDeScene', refus: seance.refus, recit: fin });
    return true;
  }
  if (seance.semaine && !seance.semaine.page.lancee() && !seance.calculDu && !seance.panneau) {
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ semaine: laSemaineEnVue(seance, seance.semaine) });
    return true;
  }
  if (seance.semainePassee && seance.calculDu) {
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ semaine: { ...seance.semainePassee, attente: semaineQuiPasse(s) } });
    return true;
  }
  if (!v) return false;
  const auLieu = disposition === 'ecranDuLieu';
  if (seance.ouvert === 'carte' && monde && !seance.panneau && (!disposition || auLieu) && rendreLaCite(seance, s, monde)) return true;
  if (seance.ouvert === 'carte' && monde && !seance.panneau && (!disposition || auLieu)) {
    seance.grandeScene.cacher();
    seance.barre.replaceChildren();
    seance.route.hidden = false;
    const compagnie = suivie ?? s.compagnieDuGroupe;
    const carte = surLaCarte(seance, monde, compagnie, vue['groupe.heros'], false, undefined);
    const revenir: GesteEnRond = { libelle: seance.motDuRetour, attrs: 'data-geste="scene"', icone: dessinDeLIcone('interface/revenir') };
    seance.modele = {
      ...carte, socle: [], legende: t('ecran.enScene.legendeDeLaCarte'), titre: { ...carte.titre, marque: undefined }, ...(auJourLeJour(seance) || campEnScene(s) ? { sortie: undefined, appel: { ...revenir, fermee: false } } : { sortie: revenir }),
      partir: (lieu) => {
        const d = departEnScene(s, lieu);
        if (!d) return '';
        return (d.aAlleger ? plaque(esc(alleger(d.aAlleger).nom), alleger(d.aAlleger).attrs, { armee: true }) : plaque(esc(d.geste), `data-partir="${esc(lieu)}"`, { armee: true, fermee: d.refus !== null, titre: esc(d.refus ?? '') }))
          + glose({ texte: esc(d.refus ?? [...(d.surLeChamp ? ['Dans la ville'] : []), ...precisionsDuDepart({ ...d, vivres: null })].join(' · ')) });
      },
    };
    montrerLaCarte(seance, compagnie, true);
    seance.afficher({ type: 'repos', refus: null });
    return true;
  }
  if ((auLieu && !v.conversation) || (seance.panneau && !s.dialogue)) return false;
  if (!s.merchant && !s.landMarket) seance.regard = REGARD_NEUF;
  const comptoir = disposition === 'marchand' ? comptoirEnScene(s, seance.regard) : marcheEnScene(s, seance.regard);
  if (comptoir) {
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ comptoir: { comptoir, sortie: t(v.commande ? 'ecran.comptoir.revenirAuCamp' : 'ecran.comptoir.sortir'), refus: seance.refus } });
    return true;
  }
  const recrutement = seance.sujet === 'recrues' && v.conversation ? seance.joueur.fondation() : null;
  if (recrutement?.['fondation.titre'].length && recrutement['fondation.recrues'].length) {
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ fondation: { zones: recrutement, comptes: seance.joueur.comptes(), regardee: seance.regardee, refus: seance.refus, geste: null, retour: { id: 'recrues-vues', libelle: t('ecran.comptoir.revenirAuCamp'), refus: null } } });
    return true;
  }
  if (seance.ouvert === 'carnet' && vue['carnet.titre'].length && !disposition) {
    seance.grandeScene.enFond(null);
    posee({ type: 'panneau', zones: vue, monde: null, refus: seance.refus, auCarnet: () => { seance.ouvert = null; rendre(seance); } });
    return true;
  }
  const versLaCarte = { ...COMMANDES.carte, nom: seance.commandes?.carte?.nom ?? COMMANDES.carte.nom, attrs: 'data-ouvrir="carte"' };
  const fermer = { ...COMMANDES.menu, nom: 'Fermer', attrs: 'data-geste="scene"' };
  const nuit = { ...COMMANDES.nuit, attrs: 'data-geste="nuit"' };
  const plaquesDuLieu = () => (Object.keys(PLAQUES_DU_LIEU) as PageDuLieu[]).flatMap((p, i) => ((p === 'garder' || v.commande) && pagesDuLieu[p]({}) ? [{ touche: 'UWO'[i], nom: t(PLAQUES_DU_LIEU[p]), attrs: `data-page-du-lieu="${p}"` }] : []));
  if (seance.ouvert === 'compagnie' ? !disposition : seance.ouvert === 'roles' && disposition === 'preparatifs') {
    const { nom, membres, prets, vivres, nominations, repartir } = groupeEnScene(s);
    const choisi = membres.find((m) => m.id === seance.membre) ?? membres[0];
    if (choisi) {
      const enRoute = seance.ouvert === 'roles';
      const hommes = troupesDe(membres).find(([m]) => m.troupe === seance.troupe);
      const combattre = prets === membres.length ? '' : `, ${enLettres(prets)} prêt${prets > 1 ? 's' : ''} à se battre`;
      const placeDuChoisi = zonesDeLaFiche(s, { porteur: choisi.id })['fiche.porteur'][0]?.elements ?? [];
      const rangs = ([{ id: 'mener', commande: COMMANDES.chef, dite: COMMANDES.chef.nom }, { id: 'lieutenant', commande: COMMANDES.lieutenant, dite: null }] as const).flatMap(({ id, commande, dite }) => {
        const b = elementDe(placeDuChoisi, 'bouton', id);
        return b && !b.presse ? [{ ...commande, nom: dite ?? b.libelle, attrs: joue(b.jeu), fermee: b.refus }] : [];
      });
      posee({ type: 'repos', refus: null });
      seance.grandeScene.enFond({ compagnie: {
        nom, membres, choisi: choisi.id, troupe: hommes ? seance.troupe : null, renvoyer: seance.renvoyer, route: enRoute, refus: seance.refus, dit: enRoute ? null : dernierDit(seance), commun: enCommun(s, hommes?.map((m) => m.id) ?? [choisi.id]),
        rang: elementDe(placeDuChoisi, 'choix', 'rang'), rangDansLaBande: enRoute ? undefined : placeDuChoisi.find((e): e is Puce => e.type === 'puce' && e.id.startsWith('rang-de-bande/')),
        faits: [...(membres.length > 1 ? [`${enLettres(membres.length, true)} membres${combattre}`] : []), ...(vivres === null ? [] : [joursDeVivres(vivres)]), ...(nominations?.libres && !enRoute ? [t(nominations.libres > 1 ? 'ecran.bande.places' : 'ecran.bande.unePlace', { n: nominations.libres })] : [])],
        bourse: bourseDeLaBande(s),
        outils: enRoute ? [{ ...fermer, nom: 'Retour au départ' }] : [...(repartir ? [{ ...COMMANDES.repartir, attrs: joue(repartir.jeu), fermee: repartir.refus }] : []), ...(v.captif || !auJourLeJour(seance) ? [] : [nuit]), ...(auJourLeJour(seance) || seance.visite ? [] : [versLaCarte]), fermer],
        gestes: enRoute ? [] : [...rangs, { ...COMMANDES.donner, attrs: `data-donner="${esc(choisi.id)}"` }, { ...COMMANDES.renvoyer, attrs: 'data-renvoyer', fermee: choisi.renvoi.refus }],
        suite: enRoute ? null : { ...COMMANDES.fiche, nom: hommes ? 'Voir leurs fiches' : 'Voir sa fiche', attrs: joue({ fiche: { porteur: (hommes?.[0] ?? choisi).id } }) },
      } });
      return true;
    }
  }
  // Vue de son camp, la semaine se choisit sur la carte ; d'un quartier où la bande passe, on revient d'abord.
  const camp = seance.visite ? null : campEnScene(s);
  const reserve = disposition || !camp || v.captif ? null : reserveEnScene(s, seance.gesteDeReserve);
  if (seance.ouvert === 'reserve' && reserve) {
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ reserve: { reserve, bourse: bourseDeLaBande(s), outils: [fermer], refus: seance.refus, dit: dernierDit(seance) } });
    return true;
  }
  const page = (Object.keys(PLAQUES_DU_LIEU) as PageDuLieu[]).find((p) => p === seance.ouvert);
  if (page && !pagesDuLieu[page]({})) seance.ouvert = null;
  else if (page === 'garder' && !disposition) {
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ captifs: { captifs: captifsEnScene(s, seance.captif)!, bourse: bourseDeLaBande(s), outils: [fermer], refus: seance.refus, dit: dernierDit(seance) } });
    return true;
  } else if (page && !disposition) {
    seance.grandeScene.enFond(null);
    posee({ type: 'panneau', disposition: 'ecranDuLieu', zones: { ...vue, 'journal.lignes': [] }, monde: null, refus: seance.refus, pagesDuLieu, page, duJet, ...auDevant(seance, s), quitterLeLieu: () => { seance.ouvert = null; rendre(seance); } });
    return true;
  }
  const offre = vue['fenetre.corps'].filter((e) => /^(recrutement|candidat)\/|^(affiche|retour)$/.test(e.id));
  if (disposition === 'preparatifs' && elementDe(offre, 'ligne', 'recrutement/poste')) {
    const { membres, bourse, places } = groupeEnScene(s);
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ recrutement: { offre, membres, refus: seance.refus, bagages: [bourse, places] } });
    return true;
  }
  const preparatifs = disposition === 'preparatifs' ? preparatifsEnScene(s) : null;
  if (preparatifs) {
    const gestes = vue['fenetre.gestes'].filter((b): b is Bouton => b.type === 'bouton'), partir = gestes.find((b) => b.focus);
    posee({ type: 'repos', refus: null });
    seance.grandeScene.enFond({ depart: {
      depart: preparatifs, partir, rester: gestes.find((b) => b !== partir), refus: seance.refus,
      outils: groupeEnScene(s).membres.some((m) => m.roles.length) ? [{ touche: 'R', nom: t('ecran.preparatifs.postes'), attrs: 'data-ouvrir="roles"' }] : [],
    } });
    return true;
  }
  const dialogue = !!v.conversation;
  const quand = camp ? `${camp.semaine.titre} · ${camp.semaine.dates}` : v.quand;
  if (dialogue || !disposition) posee({ type: 'repos', refus: null, menu: menuDeLaPage(seance.stockage, seance.projet, s, (jeu) => 'quitter' in jeu, [], enPause(seance, s, [v.lieu, quand].filter(Boolean).join(' · '))) });
  else posee({ type: 'panneau', refus: seance.refus, disposition, duJet, monde: null, zones: { ...vue, 'journal.lignes': [] }, surLaCarte: true, ...auDevant(seance, s), rolesDeRoute: groupeEnScene(s).membres.some((m) => m.roles.length) ? 'data-ouvrir="roles"' : undefined });
  const apresLaBataille = fouille && batailleLivree(s, seance.vecue);
  const trouvaille = v.conversation?.site === undefined ? null : trouvailleEnScene(s, recu);
  const gagne = new Set((fouille?.trouvaille ?? trouvaille) && lignesDuJournal(s, 0, recu.filter(ditUnBien), null).lignes.map((l) => l.texte));
  seance.recusDits ||= dialogue || (!disposition && !fouille);
  const { depart, aborder } = seance.visite ? {} : v.but ?? {};
  // Au jour le jour, le joueur choisit entre ses affaires quand aucune ne suit ce qu'il fait. MyEdO/game#7967
  const plusieursPistes = auJourLeJour(seance) && !seance.visite && v.pistes.length > 1;
  const aChoisir = plusieursPistes && (seance.ouvert === 'pistes' || !v.pistes.some((p) => p.suivie));
  const aLaTable = seance.tableEnLigne ? [{ ...COMMANDES.table, attrs: 'data-observer' }] : [];
  const aRemedier = depart?.aAlleger ? null : v.sorties.find((x) => seance.refus !== null && x.depart.refus === seance.refus)?.depart.aAlleger;
  const clos = v.chapitre?.id ?? null;
  if (seance.chapitreLu === undefined || clos === null) seance.chapitreLu = clos;
  // Un métier s'offre quand on finit de parler à qui l'ouvre. MyEdO/game#7967
  if (v.conversation?.orateur) seance.parole = { ...v.conversation.orateur, dit: v.conversation.replique.match(/«[^»]*»/g)?.pop() ?? v.conversation.replique };
  seance.metiersVus ??= passagesDuMeneur(s);
  const ouvert = dialogue || disposition || !auJourLeJour(seance) ? undefined : passagesDuMeneur(s).find((cle) => !seance.metiersVus!.includes(cle));
  const metier = ouvert === undefined ? null : metierEnScene(s, ouvert);
  const debout = new Set(bandeEnScene(s).map((m) => m.id));
  // Au tour de campagne, une offre de lieu passe par qui la tient ; seul le site s'ouvre de lui-même.
  const offresSansTenancier = offresDuLieu(s).filter(({ id }) => !auJourLeJour(seance) || !s.tourDeCampagne || id === SITE_DU_LIEU).map(({ id, nom, refus }, i) => ({ touche: TOUCHES_DU_LIEU[i], nom, fermee: refus, attrs: `data-offre="${esc(id)}"` }));
  const auPlan = !camp || v.captif ? null : camp.revenir ? { ...COMMANDES.agir, nom: camp.revenir.nom, attrs: joue(camp.revenir.jeu), fermee: camp.revenir.refus }
    : versLaCarte;
  seance.grandeScene.montrer(s, {
    chapitre: clos !== seance.chapitreLu && !dialogue && !disposition ? { titre: t('ecran.enScene.chapitre'), faites: v.chapitre!.faites, suite: { ...COMMANDES.agir, nom: t('ecran.enScene.poursuivre'), attrs: `data-chapitre-lu="${esc(clos!)}"` } } : null,
    metier: metier && { metier, par: seance.parole, rester: { touche: '2', attrs: 'data-metier-lu' } },
    bourse: bourseDeLaBande(s),
    scene: { ...v, ...(aChoisir ? { but: null } : {}), quand, conversation: v.conversation && conversationParSujet(v.conversation, seance.sujet), ...(seance.visite ? { sorties: [] } : {}) },
    outils: [
      ...(v.captif || seance.visite || (camp && !camp.revenir) ? [] : [versLaCarte]),
      carnet,
      { ...COMMANDES.compagnie, ...seance.commandes?.compagnie, attrs: 'data-ouvrir="compagnie"' },
      { ...COMMANDES.menu, attrs: `data-geste="${OUVRIR_LE_MENU}"` },
    ],
    equipe: auPied(camp ? v.equipe.filter((h) => debout.has(h.id)) : v.equipe),
    pied: [
      { ...COMMANDES.noms, attrs: 'data-noms' },
      ...(auJourLeJour(seance) ? [
        ...plaquesDuLieu(),
        ...offresSansTenancier,
        ...(!v.captif && v.sommeil ? [nuit] : []),
      ] : v.captif ? aLaTable : [
        ...(seance.visite ? [{ ...COMMANDES.agir, nom: REPARTIR, attrs: 'data-repartir', fermee: refusDeRepartir(seance) }] : []),
        ...offresSansTenancier,
        ...(reserve ? [{ ...COMMANDES.reserve, nom: `${reserve.titre} (${reserve.n})`, attrs: 'data-ouvrir="reserve"' }] : []),
        ...(seance.visite ? [] : [...plaquesDuLieu(), ...aLaTable]),
      ]),
    ],
    choix: aChoisir ? { titre: t('ecran.enScene.pistes'), cartes: v.pistes.slice(0, PISTES_MONTREES).map((p, i) => ({ touche: String(i + 1), nom: p.titre, precision: p.texte, ou: p.ou, attrs: joue(p.jeu), designe: `data-piste="${esc(p.id)}"` })) } : !auPlan ? null : { cartes: [
      { ...auPlan, gravure: GRAVURE_DU_CHOIX[camp?.revenir ? 'camp' : 'cite'], designe: 'data-entree' },
      ...(camp?.quartiers && !camp.revenir ? [{ ...COMMANDES.quartiers, ...camp.quartiers, gravure: GRAVURE_DU_MOMENT.prise, attrs: `data-ouvrir="carte" data-quartier="${esc(camp.id)}"` }] : []),
      ...(seance.auQuartierPris ? [] : [{ ...COMMANDES.interlude, nom: t(camp?.revenir ? 'ecran.cite.resterIci' : 'ecran.cite.rester'), gravure: GRAVURE_DU_CHOIX.camp, attrs: 'data-interlude' }]),
    ] },
    changer: plusieursPistes && !aChoisir ? { ...COMMANDES.piste, attrs: 'data-ouvrir="pistes"' } : null,
    mener: auPlan || aChoisir ? null : depart?.aAlleger ? { ...COMMANDES.agir, ...alleger(depart.aAlleger), precisions: [depart.refus!] }
      : depart ? { ...COMMANDES.agir, nom: depart.geste, attrs: `data-partir="${esc(depart.lieu)}"`, fermee: depart.refus, precisions: precisionsDuDepart(depart) }
      : aborder ? { ...COMMANDES.agir, nom: aborder.geste, attrs: joue(aborder.jeu), precisions: [] }
        : v.captif ? { ...COMMANDES.agir, nom: t('ecran.enScene.captivite'), attrs: 'data-interlude', precisions: [] } : null,
    nouvelles: sansRepetition(seance.journal.slice(seance.depuis).filter(deScene)).map((l) => l.texte).filter((texte) => !gagne.has(texte) && texte !== v.conversation?.site && (!v.but || !texte.endsWith(v.but.titre))).slice(-3),
    trouvaille,
    fouille: fouille && { ...fouille, lieu: fouille.lieu.nom, apres: apresLaBataille && t(`ecran.moment.fouille.${apresLaBataille.victoire ? 'victoire' : 'defaite'}`), suite: { touche: 'Entrée', nom: suiteDuMoment(moments.length > 0), attrs: 'data-fouille-lue' } },
    fenetre: !dialogue && !!disposition,
    refus: disposition && !dialogue ? null : seance.refus,
    remede: aRemedier && alleger(aRemedier),
  }, seance.chemin, dialogue ? null : decorDuLieu(s, fouille?.lieu.id));
  seance.chemin = [];
  if (!fouille) {
    if (s.scene!.id !== seance.sceneVue) seance.voile.lever(v.lieu === null ? undefined : { titre: v.lieu, sous: v.quand });
    seance.sceneVue = s.scene!.id;
  }
  return true;
};
/** Ce que la partie `s`, arrêtée à `sous`, dit au menu qui la suspend. */
const enPause = (seance: Seance, s: ReturnType<typeof etat>, sous: string): PartieEnPause => {
  const { argent } = groupeEnScene(s);
  const refus = refusDeGarder(s), aJour = !seance.visite && refus === null;
  return {
    sous, reglesDuJeu: seance.projet.composition.regles, catalogue: s.catalogue, bourse: { argent },
    niveau: seance.campagne.guide && !seance.tableEnLigne ? { nom: t('ecran.niveau.entree'), touche: 'N', attrs: 'data-geste="niveau"', precision: garanti(seance.campagne.guide.niveaux.find((n) => n.id === niveauDe(seance)), 'niveau', 'niveau de la partie').nom, fermee: refus } : null,
    garde: seance.tableEnLigne || seance.semaineZero ? null : gardeDeLaPartie(seance.garde, seance.projet, {
      aJour, auJourLeJour: auJourLeJour(seance), refus: seance.visite ? 'Finissez votre visite d’abord.' : refus, sauver: () => seance.campagne.sauver(seance.o, new Date().toISOString()), reprendre: (autre) => { fermer(seance); seance.retour(autre); },
    }),
    sortie: { nom: seance.sortie.auMenu, touche: 'T', attrs: joue({ quitter: true }), precision: seance.tableEnLigne ? null : seance.semaineZero ? 'Le tutoriel ne se garde pas' : aJour ? 'La partie est déjà gardée' : 'Elle reprendra à sa dernière sauvegarde' },
  };
};
