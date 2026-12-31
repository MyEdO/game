/**
 * L'ÉCRAN DE COMBAT DE L'HÔTE 2D (#5200, #5220), le seul (#6036), depuis les relevés de l'hôte (`IssueDuCombat`,
 * `src/hote/combat.ts`) : chaque pas posé sur le plateau des pions (`poserLePas`), chaque pion à sa case avec son
 * apparence projetée, gisant s'il est tombé hors de combat (`horsDAction`), estompé s'il est sorti de la rencontre, le
 * plateau redessiné quand le terrain du pas change d'objet (`Pas.terrain`) ; et l'écran qui le joue au kit commun
 * (`ouvrirLeCombat`) : ce que chaque pas donne à voir (`Pas.effets`), peint
 * par les effets du kit (`hotes/kit/effets.ts`), la traînée d'un déplacement le long de son chemin pendant que le pion le
 * parcourt, le son de chaque effet et de chaque phase et celui de chaque marque en boucle tant qu'elle dure, joués par le
 * lecteur du kit (`hotes/kit/sons.ts`, #5792), la coupure du son et ses réglages (`./son`, #6000), le plateau ouvert sur
 * l'emprise de ses pions, que le joueur rapproche, éloigne et glisse (`reconnaitreLesGestes`, #6549), le chrome du combat du
 * kit (`chromeDuCombat` : le round, l'ordre du tour, le journal) dans sa scène fixe, la vitesse, les annonces et l'issue. Sa file de pas a deux sources (`CombatDuProjet`) : figée, l'`IssueDuCombat`
 * d'un combat déjà joué, close par le récit de son issue (`recitDeLIssue`) ; vivante, la rencontre ouverte d'une partie,
 * ses pas relevés à mesure que chaque résultat tombe (`releveDuCombat`, écoute de `jouerLeJeu`), un pas d'avance sur l'écran (`menerLaPartie`), la queue qu'un résultat fusionne dans le pas déjà posé
 * jouée à sa suite, la main du joueur posée quand la file est rattrapée (`poserLaMain`), la cadence au menu, la main
 * rendue au projet avec l'issue du combat à la sortie de l'écran de fin du noyau (`temoinDeLaRencontre`), ou sans elle
 * quand le joueur quitte le combat (`SourceVivante.quitter`). Le projet lui donne ses mots, le
 * stockage de ses préférences et sa fin. Aucune règle n'y entre.
 */
import { combatOuvert } from './combatALEcran';
import { offreDePasser, recitDeLIssue, releveDuCombat, type Pas, offreDeRejouer } from '../../src/hote/combat';
import { bouton, choix, type Appel, type Choix, type Entite } from '../../src/hote/elements';
import { jouerLAppel } from '../../src/hote/geste';
import { jouerLeJeu, resultatParReprise, type CoupJoue } from '../../src/hote/jouerLeJeu';
import { temoinDeLaRencontre } from '../../src/hote/rencontre';
import { brancherLesElements, dessinerLesElements, joue, type DessinsDeLHote } from '../kit/elements';
import { ajusterLaScene, place } from '../kit/ecran';
import { monterLeGabarit } from '../kit/gabarits';
import { teteDeScene, tourDeScene } from '../kit/combatDeScene';
import { chromeDuCombat, tourDeCombat } from '../kit/tour';
import { defilerAuPied } from '../kit/listes';
import { poserLesInsecables } from '../kit/survols';
import { combatAutomatique } from './cadence';
import { tenirLeCombat } from './combatALEcran';
import { FICHE_NEUVE, idDuRang, montrerLaZone, pageAuClic, porteurDuClicDroit, poserLaMain, RANGS_A_JOUER, retirerLaMain } from './mainDuJoueur';
import { offrirLesAretes, offrirLesPortes, porterLesOffresDuChamp } from './offresDuChamp';
import { auDoigt, encore, montrerLaCase } from './toucherDesCases';
import { cleDuJeu } from '../../src/hote/fenetreDeCombat';
import { texteDeLaMarque } from '../../src/hote/journal';
import { deploiementEnVue, solDuTourEnVue, type SolDuTourEnVue, type ViseeDuSol } from '../../src/hote/projection';
import { esc, jauge, plaque, portrait, rondsDuZoom } from '../kit/kit';
import { reconnaitreLesGestes, zoomDuChamp } from '../kit/gestes';
import { poserLeDialogue } from '../kit/pose';
import { type Boite } from '../kit/effets';
import { ecarterLesNoms, poserLesMarques, voilerLesNomsCoupes } from '../kit/etats';
import { glose } from '../kit/textes';
import { OUVRIR_LE_MENU, rondDuMenu } from '../kit/ouverture';
import { bornesDuZoom, PIED_DU_PION, PLUS_PRES, poserALEchelle, type SolDuCombat } from './plateau';
import { dureeDesEffets } from './tempsDesEffets';
import { buste } from './figures';
import { dessinsDeLaPage, gloserLeLivre, STOCKAGE_DE_LA_PAGE } from './page';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { ErreurDeGeste } from '../../src/hote/partie';
import { jouerUnReglage } from '../../src/hote/reglages';
import { type Son } from '../kit/sons';
import { musique } from './musique';
import { clicAuxOptions, menuDeLaPage, poserLeMenu, poserLesOptions, refermeLeMenu, repriseDuMenu } from './pause';
import { ouvrirLaPauseDeScene } from './pauseDeScene';
import { t } from '../../src/i18n';
import { gesteALaTouche, nomDeLaTouche, presserDevant } from './touches';
import { type CombatDuProjet, type EcranDuReflet, pionsDu, plateau, sons, type SourceVivante, tenirLePlateau } from './figurinesDuCombat';
import {
  $,
  amenerEnVue,
  cadrerLePlateau,
  type CoupEnTrain,
  DESSINS_DU_ZOOM,
  differer,
  echelleDuCadre,
  enCours,
  garderLActifEnVue,
  gesteArme,
  lacherLaVue,
  mettreALEchelle,
  montrerLeChamp,
  piedDe,
  type PionDuPlateau,
  pionsDuPlateau,
  PLACE_DU_ZOOM,
  poserLeChampSousLOrdre,
  recitPose,
  scene,
  suivreLaMain,
  type Vivant,
  type Vus,
  zoom,
  poserLEcranEnCours,
  poserLeZoom,
  tenirLaScene,
} from './cadreDuCombat';
import {
  annoncerLesCoupsSurUnAllie,
  figureDe,
  finesseDesMarques,
  finesseDuCalque,
  impactDe,
  jouerLesEffets,
  piedEtTete,
  poserLePas,
  relancer,
  SUITE_DES_EFFETS_MS,
} from './animationDuCoup';

/** Les défauts de l'écran de combat : le glossaire du livre (`gloserLeLivre`), le stockage de la page. */
const DEFAUTS_DE_L_ECRAN: Required<Pick<CombatDuProjet, 'gloser' | 'stockage'>> = {
  gloser: gloserLeLivre,
  stockage: STOCKAGE_DE_LA_PAGE,
};

/** Rien n'est encore posé. */
const RIEN_DE_VU: Vus = { pas: null, journal: 0, coups: 0, effets: 0 };

/** Laisse la vue au joueur jusqu'à ce que l'actif change ou bouge. */
function menerLaVue() {
  lacherLaVue();
  enCours!.regarde = true;
  enCours!.amenee = null;
}

/** Recadre le plateau dont la fenêtre était `avant`, sans bouger ce que le champ montre ; le calque des effets renaît à la
 *  fenêtre neuve. */
function suivreLaFenetre(avant: Boite) {
  const [champ, k, { x, y }] = [$('.champ-de-bataille'), echelleDuCadre(), plateau!.cadrage];
  poserALEchelle($('.plateau-cadre'), $('.plateau'), plateau!.cadrage, k);
  champ.scrollLeft += (avant.x - x) * k;
  champ.scrollTop += (avant.y - y) * k;
  enCours!.calque?.toile.remove();
}

/** Dresse le sol `sol` derrière le champ s'il ne se dessine pas d'un coup (`SolDuCombat.monter`) : la file attend sous l'avis
 *  de la part faite, puis le pas posé joue ses effets et la file repart ; un sol qui échoue laisse le combat se jouer, et le dit. */
function dresserLeSol(sol: SolDuCombat) {
  const r = enCours!;
  const avis = document.createElement('div');
  const dressee = sol.monter?.($('.champ-de-bataille'), (part) => {
    avis.innerHTML = glose({ texte: 'Chargement de la ville…' }) + jauge(part, { teinte: 'or', taille: 'forte' });
  });
  if (!dressee) return;
  avis.className = 'avis-du-sol';
  avis.setAttribute('role', 'status');
  avis.innerHTML = glose({ texte: 'Chargement de la ville…' });
  r.attente?.remove();
  r.attente = avis;
  $('.combat-ecran').append(avis);
  void dressee.then(() => avis.remove(), (erreur: unknown) => {
    console.error('Impossible de montrer la ville en 3D.', erreur);
    avis.setAttribute('role', 'alert');
    avis.innerHTML = glose({ texte: 'Impossible de montrer la ville en 3D. Le combat se joue sans elle.', variante: 'avertissement' });
  }).then(() => {
    if (enCours !== r || r.attente !== avis) return;
    r.attente = null;
    r.vus = RIEN_DE_VU;
    poserDeLaFile();
    planifier();
  });
}

/** Ce qu'il faut au joueur pour voir la main qui vient de se poser (ms). */
const TEMPS_DE_VOIR_MS = 350;

/** Les éléments où l'écran de combat a branché ses clics (`brancherLesClics`). */
const branches = new WeakSet<HTMLElement>();

/** Branche une fois sur `ecran` les clics de l'écran de combat qui s'y ouvre : ses commandes (`cliquer`), le jeu de chaque
 *  élément de la main, du récit et de la pause (`brancherLesElements`) : les options que le menu ouvre et que leur croix
 *  referme, la demande de quitter le combat (`demanderDeQuitter`), un réglage pressé dans les options (`regler`), la fin du combat qui le ferme ou le passe (`fermerLeCombat`), tout autre
 *  joué dans la partie de la source vivante ; aucun clic ni changement n'en remonte. Au redimensionnement, les scènes fixes
 *  suivent (`ajusterLaScene`), le récit posé avec elles (`ajusterLeRecit`), jusqu'à la fin de `vie`, qui retire l'écran et
 *  oublie sa scène. */
function brancherLesClics(ecran: HTMLElement, vie: AbortSignal) {
  if (branches.has(ecran)) return;
  branches.add(ecran);
  // Un second toucher parti trop vite ne joue pas ce que la main vient de poser sous le doigt.
  ecran.addEventListener('click', (ev) => {
    if (ev.detail > 0 && enCours?.scene === ecran && (ev.target as Element).closest(':is(.main, .pastilles-entite) [data-jeu]') && performance.now() - enCours.mainPosee < TEMPS_DE_VOIR_MS) ev.stopPropagation();
  }, { capture: true });
  ecran.addEventListener('click', (ev) => {
    if (enCours?.scene === ecran) cliquer(ev);
  });
  ecran.addEventListener('contextmenu', (ev) => {
    if (enCours?.scene !== ecran || enCours.pause !== null) return;
    const rapide = (ev.target as Element).closest<HTMLElement>('.main [data-menu]')?.dataset.menu;
    const porteur = porteurDuClicDroit(ev.target as Element), v = enCours.vivant;
    if (rapide) garnir(rapide);
    else if (porteur && v && !v.enTrain && enScene()) jouerDansLaPartie(() => jouerLeJeu(v.partie, { fiche: { porteur } }, v.panneau, v.releve.relever));
    else return;
    ev.preventDefault();
  });
  addEventListener('keydown', (ev) => { if (enCours?.scene === ecran && combatOuvert()) auClavier(ev); }, { signal: vie });
  brancherLesElements(ecran, (jeu) => {
    if (enCours?.scene !== ecran) return;
    if ('reglages' in jeu) return tenirLaPause(jeu.reglages ? { rangs: [0] } : null);
    if ('quitter' in jeu) return demanderDeQuitter(true);
    if (enCours.pause !== null) return 'type' in jeu ? regler(jeu) : undefined;
    if ('finDuCombat' in jeu) return fermerLeCombat();
    const v = enCours.vivant;
    if ('rejouerLeCombat' in jeu) {
      retirerLEcran();
      return v?.rejouer?.();
    }
    if ('table' in jeu) return v?.aLaTable?.(jeu);
    if (v?.aRetenir.has(cleDuJeu(jeu)) && v.retenue !== cleDuJeu(jeu)) {
      v.retenue = cleDuJeu(jeu);
      return rattraper();
    }
    if (v) jouerDansLaPartie(() => ('type' in jeu && !v.panneau ? suivreLeResultat(v, jouerLAppel(v.partie.partie, jeu)) : jouerLeJeu(v.partie, jeu, v.panneau, v.releve.relever)));
  });
  for (const type of ['click', 'change']) ecran.addEventListener(type, (ev) => ev.stopPropagation());
  addEventListener('resize', () => {
    // Retiré, l'écran laisse son échelle à celui qui le remplace.
    if (!ecran.isConnected) return;
    if (scene === ecran) mettreALEchelle();
    if (enCours?.scene !== ecran) return;
    ajusterLaScene(HAUTEUR_DE_LA_SCENE);
    defilerAuPied(ecran);
    ajusterLeRecit();
  }, { signal: vie });
  vie.addEventListener('abort', () => {
    if (scene !== ecran) return;
    if (enCours) retirerLEcran();
    tenirLaScene(null);
    tenirLePlateau(null);
    poserLeZoom(null);
  }, { once: true });
}

/** Ouvre dans `ecran` l'écran de combat que le projet donne (`CombatDuProjet`), à la place de l'écran de combat encore ouvert ;
 *  rend, d'une source vivante, ce qui la met à jour du dehors. */
export function ouvrirLeCombat(ecran: HTMLElement, projet: CombatDuProjet & SourceVivante): EcranDuReflet;
export function ouvrirLeCombat(ecran: HTMLElement, projet: CombatDuProjet): void;
export function ouvrirLeCombat(ecran: HTMLElement, projet: CombatDuProjet): EcranDuReflet | void {
  const { gloser, stockage, vie, ...source } = { ...DEFAUTS_DE_L_ECRAN, ...projet };
  if (enCours) retirerLEcran();
  tenirLaScene(ecran);
  brancherLesClics(ecran, vie);
  ecran.hidden = false;
  const vivante = 'partie' in source;
  ecran.innerHTML = `<div class="combat-ecran">
    <header class="combat-tete"></header>
    <div class="annonce-du-coup" aria-live="polite"></div>
    <div class="champ-de-bataille"><div class="plateau-cadre"><div class="plateau"></div></div></div>
    <div class="zoom-du-combat"><div class="scene-fixe"><div ${place(PLACE_DU_ZOOM)}>${rondsDuZoom(DESSINS_DU_ZOOM)}</div></div></div>
    <div class="chrome-du-combat"></div>
    ${vivante ? '<div class="main"></div><div class="attente-du-tour"></div>' : ''}
    <div class="avis-de-la-table" role="status" hidden></div>
    <div class="pause" hidden></div>
    <div class="dialogues"></div>
  </div>`;
  const champ = ecran.querySelector<HTMLElement>('.champ-de-bataille')!;
  const cadrePlateau = champ.querySelector<HTMLElement>('.plateau-cadre')!;
  // Chaque pose (`poserALEchelle`, `--k`) repeint le calque des effets et les marques du pas posé à la finesse de l'échelle neuve (`finesseDuCalque`, `finesseDesMarques`).
  const leZoom = zoomDuChamp(champ, {
    bornes: { get loin() { return bornesDuZoom(plateau!.recul).loin; }, pres: PLUS_PRES },
    ronds: DESSINS_DU_ZOOM,
    poser: (k) => {
      cadrePlateau.style.setProperty('--k', String(k));
      poserALEchelle(cadrePlateau, cadrePlateau.querySelector<HTMLElement>('.plateau')!, plateau!.cadrage, k);
      montrerLeChamp();
      const r = enCours;
      if (r?.scene !== scene) return;
      r.amenee = null;
      if (!r.vus.pas) return;
      if (r.calque) r.calque.finesse = finesseDuCalque();
      poserLesMarquesDuPas(r.vus.pas, pionsDuPlateau(r.vus.pas));
    },
  });
  poserLeZoom(leZoom);
  champ.addEventListener('scroll', montrerLeChamp);
  // Un doigt qui glisse : le navigateur défile et reprend le pointeur.
  champ.addEventListener('pointercancel', menerLaVue);
  suivreLeCurseur(champ);
  reconnaitreLesGestes(champ, {
    glisser: (dx, dy) => {
      menerLaVue();
      champ.scrollLeft -= dx;
      champ.scrollTop -= dy;
    },
    zoomer: leZoom.zoomer,
  });
  const etat = { scene: ecran, gloser, stockage, i: 0, vus: RIEN_DE_VU, journalOuvert: false, pause: null, pauseDeScene: null, minuteur: 0, impact: 0, minuteurs: new Set<number>(), attente: null, calque: null, figees: [], boucles: new Map(), travaux: new Map(), tour: null, vise: null, regarde: false, amenee: null, mainPosee: -Infinity };
  if (!vivante) {
    poserLEcranEnCours({ ...etat, pas: source.issue.pas, fige: source, vivant: null });
    tenirLeCombat(ecran);
    poserLeRondDuMenu();
    poserDeLaFile();
    mettreALEchelle();
    return planifier();
  }
  const releve = releveDuCombat(source.partie);
  const v: Vivant = { ...source, enTrain: null, releve, clore: temoinDeLaRencontre(source.partie.partie.etat()), close: null, panneau: null, page: FICHE_NEUVE, refus: null, retenue: null, tenu: null, aRetenir: new Set(), barre: { actif: null, onglet: null, liste: null, garnie: null } };
  poserLEcranEnCours({ ...etat, i: -1, pas: releve.pas, fige: null, vivant: v });
  tenirLeCombat(ecran);
  poserLeRondDuMenu();
  for (const r of source.recus.length ? source.recus : [v.partie.partie.relever()]) jouerDansLaPartie(() => suivreLeResultat(v, r));
  mettreALEchelle();
  const siMontre = (agir: () => void): void => { if (enCours?.vivant === v) agir(); };
  return {
    recevoir: (r) => siMontre(() => jouerDansLaPartie(() => suivreLeResultat(v, r))),
    refuser: (texte) => siMontre(() => jouerDansLaPartie(() => { throw new Error(texte); })),
    aviser: (texte, gestes) => siMontre(() => {
      const avis = $('.avis-de-la-table');
      avis.hidden = texte === null;
      avis.innerHTML = texte === null ? '' : glose({ texte: esc(texte) }) + dessinerLesElements(gestes, v.dessins);
    }),
    fermer: () => siMontre(retirerLEcran),
  };
}

/** Le résultat `r` d'un appel joué dans la partie de `v` et ses reprises de l'horloge ; ses
 *  résultats relevés à mesure qu'ils tombent (`releveDuCombat`). */
function* suivreLeResultat(v: Vivant, r: CoupJoue['resultats'][number]): CoupEnTrain {
  return yield* resultatParReprise(v.partie, r, v.panneau, v.releve.relever);
}

/** Le coup `avant` de la partie de `v`, puis `coup`. */
function* aLaSuite(v: Vivant, avant: CoupEnTrain, coup: CoupEnTrain): CoupEnTrain {
  v.panneau = (yield* avant).panneau;
  return yield* coup;
}

/** Mène d'une reprise le coup en train : à sa fin, son panneau tenu et le témoin de la rencontre nourri ; sa faute, retenue
 *  pour la main. */
function reprendreLeCoup(v: Vivant) {
  try {
    const { done, value } = v.enTrain!.next();
    if (!done) return;
    v.panneau = value.panneau;
  } catch (e) {
    v.refus = e instanceof Error ? e.message : String(e);
  }
  v.enTrain = null;
  v.close = v.clore(v.partie.partie.etat());
}

/** Mène le coup en train jusqu'au pas qui suit celui posé, ou à sa fin : la partie n'a qu'un pas d'avance sur l'écran, ce que
 *  le joueur y règle vaut dès le pas suivant ; la queue que le relevé a fusionnée dans le pas posé se joue. MyEdO/game#7945 */
function menerLaPartie() {
  const r = enCours!, v = r.vivant;
  while (v?.enTrain && r.i >= r.pas.length - 1) reprendreLeCoup(v);
  const p = r.pas[r.i];
  if (p && r.vus.pas === p && (p['journal.lignes'].length > r.vus.journal || p.coups.length > r.vus.coups || p.effets.length > r.vus.effets)) poserDeLaFile();
}

/** Joue `coup` dans la partie de la source vivante, sauf rencontre close, à la suite de celui qui s'y joue encore : mené
 *  jusqu'au premier pas neuf (`menerLaPartie`), le refus d'un geste retenu pour la main, la main retirée ; ce pas posé si la
 *  file était rattrapée, et la file reprise. */
function jouerDansLaPartie(coup: () => CoupEnTrain | CoupJoue) {
  const r = enCours!;
  const v = r.vivant!;
  if (v.close) return;
  const avant = v.enTrain;
  const rattrapee = !avant && r.i >= r.pas.length - 1;
  v.refus = null;
  v.retenue = null;
  v.barre.liste = null;
  v.barre.garnie = null;
  try {
    const c = coup();
    if ('panneau' in c) {
      if (c.panneau !== v.panneau) v.page = { ...v.page, deroule: '' };
      v.panneau = c.panneau;
      v.close = v.clore(v.partie.partie.etat());
    } else v.enTrain = avant ? aLaSuite(v, avant, c) : c;
  } catch (e) {
    v.refus = e instanceof Error ? e.message : String(e);
  }
  menerLaPartie();
  retirerLaMain($('.plateau'), $('.chrome-du-combat'), $('.main'));
  if (r.tour) porterLeTour(null);
  ajusterLeRecit();
  if (rattrapee && r.i < r.pas.length - 1) {
    r.i++;
    poserDeLaFile();
  }
  planifier();
}

/** Les dessins de la pause : ceux de la main de la source vivante, ceux de la page pour une issue figée. */
const dessinsDeLaPause = (): DessinsDeLHote => enCours!.vivant?.dessins ?? DESSINS_DE_L_ISSUE;

/** Le menu de la partie pendant le combat ouvert (`menuDeLaPage`) : les options seules, aucune sauvegarde ne s'y lit ;
 *  l'instant de la partie de la source vivante sous « Reprendre », rien pour un combat rejoué hors d'elle ; « Quitter le
 *  combat » quand la source l'offre (`SourceVivante.quitter`). */
const menuDuCombat = () => {
  const { stockage, vivant } = enCours!;
  const etat = vivant?.partie.partie.etat() ?? null;
  const menu = menuDeLaPage(stockage, null, etat, (jeu) => 'quitter' in jeu && !!vivant?.quitter, [], etat && vivant?.enScene ? {
    sous: t('ecran.combat.enCours'), niveau: null, bourse: null, garde: null, reglesDuJeu: vivant.enScene, catalogue: etat.catalogue,
    sortie: vivant.quitter ? { nom: t('ecran.combat.quitter'), precision: null, touche: 'Q', attrs: joue({ quitter: true }) } : null,
  } : undefined);
  return { ...menu, zones: { ...menu.zones, 'partie.gestes': menu.zones['partie.gestes']?.map((b) => ('quitter' in b.jeu ? { ...b, libelle: t('ecran.combat.quitter') } : b)) } };
};

/** Pose à la tête de l'écran de combat le rond qui ouvre le menu de la partie (`rondDuMenu`). */
function poserLeRondDuMenu() {
  $('.combat-tete').innerHTML = rondDuMenu(menuDuCombat().zones, dessinsDeLaPause());
}

/** Tient la pause de l'écran de combat ouvert à `pause` et la pose sur lui : le menu de la partie, « Reprendre » en
 *  focus, ou les options qu'il ouvre ; `null` la retire. Tant qu'elle est posée, le reste de l'écran est inerte et la
 *  file n'avance pas ; retirée, la file reprend (`planifier`). */
function tenirLaPause(pause: NonNullable<typeof enCours>['pause']) {
  const r = enCours!;
  r.pause = pause;
  const place = $('.pause');
  place.hidden = pause === null;
  for (const el of $('.combat-ecran').children) if (el !== place && el !== $('.dialogues')) (el as HTMLElement).inert = pause !== null;
  if (pause === null) {
    r.pauseDeScene?.clore();
    r.pauseDeScene = null;
    place.replaceChildren();
  }
  planifier();
  if (pause === null) return;
  if (r.pauseDeScene) return r.pauseDeScene.rendre();
  if (r.vivant?.enScene) {
    r.pauseDeScene = ouvrirLaPauseDeScene(place, 'menu', { menu: () => menuDuCombat().enScene!, dessins: dessinsDeLaPause(), regler, fermer: () => tenirLaPause(null) });
    return;
  }
  const ajuster = () => ajusterLaScene(HAUTEUR_DE_LA_SCENE);
  if (pause !== 'menu') return poserLesOptions(place, menuDuCombat(), pause, dessinsDeLaPause(), ajuster);
  poserLeMenu(place, menuDuCombat(), dessinsDeLaPause());
  ajuster();
  repriseDuMenu(place)?.focus();
}

/** Les gestes de la confirmation : rester au combat, le quitter. */
const RESTER = 'rester', QUITTER = 'quitterLeCombat';

/** Demande devant la pause s'il faut quitter le combat, ou, `ouverte` fausse, referme la demande. */
function demanderDeQuitter(ouverte: boolean) {
  const rester = `data-geste="${RESTER}"`;
  poserLeDialogue($('.dialogues'), ouverte ? {
    titre: t('ecran.combat.quitter.titre'), fermer: rester, corps: `<p>${t('ecran.combat.quitter.perte')}</p>`,
    pied: plaque(t('verbe.annuler'), rester) + plaque(t('ecran.combat.quitter'), `data-geste="${QUITTER}"`, { armee: true }),
  } : undefined, $('.pause'));
}

/** Joue le réglage `reglage` pressé dans les options de la pause, une préférence persistée au stockage de l'écran (`jouerUnReglage`), un
 *  geste refusé restant sans effet : la cadence changée reprend la rencontre de la source vivante, sa reprise jouée dans
 *  la partie ; le mixage et la vitesse du calque suivent, les options se redessinent. */
function regler(reglage: Appel) {
  const r = enCours!;
  const v = r.vivant;
  try {
    const reprise = jouerUnReglage(r.stockage, null, reglage, v?.partie.partie ?? null);
    if (v && reprise) jouerDansLaPartie(() => suivreLeResultat(v, reprise));
  } catch (e) {
    if (!(e instanceof ErreurDeGeste)) throw e;
  }
  if (enCours !== r) return;
  sons.reaccorder();
  musique.reaccorder();
  if (r.calque) r.calque.vitesse = vitesseDuCombat();
  tenirLaPause(r.pause);
}

/** La durée d'un pas : le temps de ses effets, un mouvement, ou un battement bref. */
function dureeDuPas(p: Pas, avant: Pas | null): number {
  const bouge = !!avant && pionsDuPlateau(p).some((q) => { const a = pionsDuPlateau(avant).find((x) => x.id === q.id); return a && (a.x !== q.x || a.y !== q.y || a.z !== q.z); });
  const effets = dureeDesEffets(p.effets, !!p.terrain.libre);
  const base = effets ? SUITE_DES_EFFETS_MS + effets : bouge ? 520 : p.actif !== avant?.actif ? 420 : 160;
  return base / vitesseDuCombat();
}

/** Pose le pas suivant de la file à la fin de la durée du pas posé ; la file rattrapée, la rattrape (`rattraper`) ; rien
 *  tant que la pause est posée ou que le sol se dresse. */
function planifier() {
  const r = enCours!;
  clearTimeout(r.minuteur);
  r.minuteurs.delete(r.minuteur);
  if (r.pause !== null || r.attente) return;
  menerLaPartie();
  if (r.i >= r.pas.length - 1) return rattraper();
  const p = r.pas[r.i];
  r.minuteur = differer(() => {
    r.i++;
    poserDeLaFile();
    planifier();
  }, dureeDuPas(p, r.pas[r.i - 1] ?? null));
}

/** Ce que dure au moins (ms) un à-coup d'un dessin fait par parts ; la moitié de l'attente qui le précède, si l'image fut plus
 *  longue. */
const A_COUP_MS = 10;

/** Mène le dessin `travail` par à-coups, à la place de celui de même `nom`. */
function dessinerParACoups(nom: string, travail: Iterator<void, void>) {
  const r = enCours!;
  r.travaux.set(nom, travail);
  let repos = performance.now();
  const suivre = () => {
    if (enCours !== r || r.travaux.get(nom) !== travail) return;
    const debut = performance.now(), fin = debut + Math.max(A_COUP_MS, (debut - repos) / 2);
    do if (travail.next().done) return void r.travaux.delete(nom);
    while (performance.now() < fin);
    repos = performance.now();
    setTimeout(suivre);
  };
  suivre();
}

/** Porte au sol d'un combat sans cases ce que l'actif du joueur peut en faire ; `null` l'efface. */
function porterLeTour(tour: SolDuTourEnVue | null) {
  if (!plateau!.libre) return;
  enCours!.tour = tour;
  viserLeSol(null);
  dessinerParACoups('portees', plateau!.libre.porter($('.plateau'), tour));
}

/** Le point du sol sous l'événement `ev`, au plan de la scène. */
function pointSous(ev: MouseEvent): { x: number; y: number } {
  const { left, top } = $('.plateau-cadre').getBoundingClientRect(), k = echelleDuCadre(), { x, y } = plateau!.cadrage;
  return plateau!.libre!.point(x + (ev.clientX - left) / k, y + (ev.clientY - top) / k);
}

/** Montre ce que vise `ev` au sol du tour : le chemin, la zone, ou l'approche de l'adversaire sous lui ; son clic le joue. */
function viserLeSol(ev: MouseEvent | null) {
  const r = enCours!, champ = $('.champ-de-bataille'), libre = plateau!.libre!;
  const pion = ev && (ev.target as Element).closest<HTMLElement>('.pion.camp-ennemis:not(.gisant)');
  let visee: ViseeDuSol | null = null;
  r.vise = ev && pointSous(ev);
  if (r.tour && r.vise && !(ev!.target as Element).closest('.porte-du-tour, .pastilles-entite')) visee = r.tour.viser(r.vise, libre.coupe());
  if (pion && visee?.genre !== 'zone') visee = r.tour?.approcher(pion.dataset.id!) ?? null;
  libre.viser($('.plateau'), visee?.genre === 'chemin' && visee.jeu && !pion && ev && auDoigt(ev) ? { ...visee, mots: encore(visee.mots) } : visee);
  if (visee?.jeu && !pion) champ.dataset.jeu = JSON.stringify(visee.jeu);
  else delete champ.dataset.jeu;
}

/** À combien d'unités du plan du point déjà montré un toucher le joue. */
const PRES_DU_POINT = 0.4;

/** Suit au champ `champ` le curseur sur le sol du tour, une visée par image ; un toucher montre ce qu'il vise, le suivant au
 *  même point le joue. Sur un sol en cases, la case se dit au survol, la zone en pose s'y montre
 *  (`montrerLaZone`), et le clic la joue ; un premier toucher la montre (`montrerLaCase`), le second la joue, et celui d'une case hors d'atteinte le dit. */
function suivreLeCurseur(champ: HTMLElement) {
  let dernier: PointerEvent | null = null, touchee: Element | null = null, doigt = false;
  const auSol = () => enCours?.scene === scene && !!enCours?.tour && !!plateau?.libre;
  champ.addEventListener('pointermove', (ev) => {
    if (auDoigt(ev) || ev.buttons || !auSol()) return;
    if (!dernier) requestAnimationFrame(() => {
      const ici = dernier;
      dernier = null;
      if (ici && auSol()) viserLeSol(ici);
    });
    dernier = ev;
  });
  // Un doigt fait naître un survol après son toucher : il n'efface pas ce que le toucher montre.
  champ.addEventListener('pointerdown', (ev) => { doigt = auDoigt(ev); });
  champ.addEventListener('mouseover', (ev) => {
    const partie = !doigt && enCours?.scene === scene && !plateau?.libre ? enCours.vivant?.partie : undefined;
    if (partie) montrerLaZone($('.plateau'), partie.partie.etat(), (ev.target as Element).closest<HTMLElement | SVGElement>('.plateau [data-jeu]'));
  });
  champ.addEventListener('pointerleave', (ev) => {
    dernier = null;
    if (auSol() && !auDoigt(ev)) viserLeSol(null);
  });
  // un combattant qui ne se vise pas laisse le clic à la cible qu'il recouvre
  champ.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('.pion:not(.ciblable)') || !champ.querySelector('.pion.ciblable')) return;
    const recouverte = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.closest('.pion.ciblable'));
    if (!recouverte) return;
    ev.stopPropagation();
    recouverte.dispatchEvent(new MouseEvent('click', ev));
  }, { capture: true });
  champ.addEventListener('click', (ev) => {
    const enCases = auDoigt(ev) && enCours?.scene === scene && !plateau?.libre, dejaTouchee = touchee;
    const laCase = enCases ? (ev.target as Element).closest<SVGElement>('.plateau .case') : null, jouable = !!laCase?.dataset.jeu;
    touchee = laCase;
    if (enCases && (!jouable || laCase !== dejaTouchee || !laCase!.classList.contains('touchee'))) {
      const auTour = !!$('.plateau').querySelector('.case.jouable');
      montrerLaCase(enCours!.vivant?.partie, $('.plateau'), plateau!, echelleDuCadre(), auTour ? laCase : null, jouable ? encore(laCase!.dataset.bulle ?? '') : t('ecran.sol.impossible'));
      if (jouable) ev.stopPropagation();
      return;
    }
    if (!auSol() || (ev.target as Element).closest('.plateau [data-jeu]')) return;
    const [avant, ici] = [enCours!.vise, pointSous(ev)];
    const montre = !!avant && Math.hypot(avant.x - ici.x, avant.y - ici.y) <= PRES_DU_POINT;
    if (!auDoigt(ev) || !montre) viserLeSol(ev);
    if (auDoigt(ev) && !montre) ev.stopPropagation();
  });
}

/** Offre au clic du plateau, le temps du déploiement (`deploiementEnVue`), ceux que le joueur place et les cases de celui qu'il tient. */
function offrirLeDeploiement(v: Vivant) {
  const enVue = deploiementEnVue(v.partie.partie.etat(), v.tenu);
  v.tenu = enVue?.tenu ?? null;
  if (!enVue) return;
  for (const el of $('.pions').querySelectorAll<HTMLElement>('.pion')) {
    el.classList.toggle('a-placer', enVue.siens.includes(el.dataset.id!));
    el.classList.toggle('en-main', el.dataset.id === enVue.tenu);
  }
  for (const el of $('.plateau').querySelectorAll<SVGElement>('.case')) {
    const geste = enVue.cases.get(el.dataset.cle!);
    el.classList.toggle('jouable', !!geste);
    if (geste) el.dataset.jeu = JSON.stringify({ type: geste.verbe, args: geste.args });
    else delete el.dataset.jeu;
  }
}

/** Le temps laissé à l'issue d'un jet que rien ne suit : au moins `LECTURE_MS`, plus `PAR_SIGNE_MS` par signe écrit, `LECTURE_MAX_MS` au plus. */
const LECTURE_MS = 900, PAR_SIGNE_MS = 14, LECTURE_MAX_MS = 4000;

/** Joue le seul geste d'une pause que rien n'occupe (`.fenetre-nue`, `.gs-fenetre.nue`) quand nul autre siège ne l'attend ; celui d'une
 *  issue à lire (`.gs-fenetre.lue`), une fois lue et sans pointeur dessus. MyEdO/game#7827 ; MyEdO/game#7875 */
function passerLaPauseNue() {
  const seul = scene?.querySelector<HTMLButtonElement>('.main :is(.fenetre-nue [data-jeu], .gs-fenetre:is(.nue, .lue) .gs-appel[data-jeu]):enabled');
  if (!seul || enCours!.vivant!.partie.partie.etat().net.mode !== 'local') return;
  const issue = seul.closest<HTMLElement>('.gs-fenetre.lue'), jouer = () => { if (seul.isConnected) seul.click(); };
  if (!issue) return void differer(jouer, 0);
  const lecture = Math.min(LECTURE_MAX_MS, LECTURE_MS + PAR_SIGNE_MS * issue.textContent!.trim().length) / vitesseDuCombat();
  issue.style.setProperty('--lecture', `${lecture}ms`);
  const passer = () => { if (issue.matches(':hover')) differer(passer, LECTURE_MS); else jouer(); };
  differer(passer, lecture);
}

/** La file rattrapée : la source figée termine (`terminerLeCombat`) ; la vivante pose la main du joueur tant que la
 *  rencontre est ouverte, et close, cache l'écran et rend au projet l'issue du combat (`releveDuCombat`). */
function rattraper() {
  const r = enCours!;
  const v = r.vivant;
  if (!v) return terminerLeCombat();
  if (!v.close) {
    $('.attente-du-tour').replaceChildren();
    const actif = r.pas[r.i]?.actif ?? null;
    if (v.barre.actif !== actif) v.barre = { actif, onglet: null, liste: null, garnie: null };
    if (!$('.main').querySelector('[data-jeu]')) r.mainPosee = performance.now();
    const { jeteurs, aRetenir } = poserLaMain($('.plateau'), $('.chrome-du-combat'), $('.main'), v.partie, v.panneau, v.refus, v.dessins, v.retenue, v.barre.liste ?? v.barre.onglet ?? undefined, v.barre.garnie, v.page, v.rejouer ? [offreDeRejouer()] : []);
    v.aRetenir = aRetenir;
    offrirLesPortes($('.pions'), plateau!, v.partie.partie.etat());
    offrirLesAretes($('.pions'), plateau!, v.partie.partie.etat(), v.dessins);
    porterLesOffresDuChamp($('.main'), $('.pions'), plateau!, v.partie.partie.etat(), pionsDu(r.vus.pas!));
    offrirLeDeploiement(v);
    if (plateau!.libre) porterLeTour(solDuTourEnVue(v.partie.partie.etat()));
    // Lors d'une réaction, le héros qui se défend n'est pas le personnage qui joue son tour.
    for (const rang of $('.chrome-du-combat').querySelectorAll<HTMLElement>(RANGS_A_JOUER)) {
      rang.classList.toggle('au-jet', jeteurs.includes(idDuRang(rang)));
    }
    poserLesInsecables($('.main'));
    ajusterLaScene(HAUTEUR_DE_LA_SCENE);
    if ($('.plateau').querySelector('.pion.actif')) suivreLaMain(false, jeteurs);
    else cadrerLePlateau($('.plateau-cadre'), plateau!, zoom!);
    passerLaPauseNue();
    return ajusterLeRecit();
  }
  retirerLEcran();
  v.fin(v.releve.issue(v.close));
}

/** Pose le pas de rang `i` de la file (`poserLePasALEcran`), ou, déjà posé, la queue de coups et d'effets que le relevé y a
 *  fusionnée depuis (`releveDesPas`) ; `anime` faux le pose sans jouer ses effets ni ses sons. */
function poserDeLaFile(anime = true) {
  const r = enCours!;
  const p = r.pas[r.i];
  const v = r.vus;
  poserLePasALEcran(v.pas === p ? { ...p, coups: p.coups.slice(v.coups), effets: p.effets.slice(v.effets) } : p, anime);
  r.vus = { pas: p, journal: p['journal.lignes'].length, coups: p.coups.length, effets: p.effets.length };
}
/** La graine stable des marques d'un pion, tirée de son id. */
const grainePar = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Joue en boucle le son de chaque marque des pions `pions` du pas `p` tant qu'elle dure : celui d'une marque neuve
 *  part, celui d'une marque perdue s'arrête. */
function bouclerLesMarques(p: Pas, pions: readonly PionDuPlateau[]) {
  const boucles = enCours!.boucles;
  const voulues = new Map<string, Son>(pions.flatMap((q) => p.marques[q.id].flatMap((m) => (m.son ? [[`${q.id}/${m.id.kind}/${m.id.id}/${m.perte ?? ''}`, m.son] as const] : []))));
  for (const [cle, arreter] of boucles) {
    if (voulues.has(cle)) continue;
    arreter();
    boucles.delete(cle);
  }
  for (const [cle, son] of voulues) if (!boucles.has(cle)) boucles.set(cle, sons.boucler(son));
}

/** Pose sur chaque pion `pions` du pas `p` ses marques durables, chacune nommée (`texteDeLaMarque`), à leur finesse
 *  (`finesseDesMarques`), les noms d'un pion écartés de ceux des autres (`ecarterLesNoms`) à la place où il va, voilés quand le champ les coupe
 *  (`voilerLesNomsCoupes`). */
function poserLesMarquesDuPas(p: Pas, pions: readonly PionDuPlateau[]) {
  for (const q of pions) poserLesMarques(figureDe(q.id)!, p.marques[q.id].map((m) => ({ texte: texteDeLaMarque(m), couleur: m.couleur, visuel: m.visuel })), { ...piedEtTete(q), echelle: q.forme?.echelle ?? 1, graine: grainePar(q.id), finesse: finesseDesMarques() });
  ecarterLesNoms(pions.map((q) => {
    const hote = figureDe(q.id)!;
    const echelle = Number(hote.style.getPropertyValue('--s'));
    return { hote, echelle, tete: piedEtTete(q).tete, origine: [Number(hote.dataset.px) - PIED_DU_PION[0] * echelle, Number(hote.dataset.py) - PIED_DU_PION[1] * echelle] };
  }));
  voilerLesNomsCoupes($('.champ-de-bataille'));
}

/** L'actif du pas `p` et sa case. */
const placeDeLActif = (p: Pas | null): string => `${p?.actif}@${p?.plateau.find((c) => c.id === p.actif)?.pos}`;

/** Pose un pas de l'écran de combat ouvert (`poserLePas`), les marques durables de chaque pion (`poserLesMarquesDuPas`) et
 *  le chrome du combat (`poserLeChrome`), l'actif amené en vue quand il change ou change de case, l'impact à sa place (`montrerLImpact`) ; `anime` faux le pose sans jouer ses effets ni ses sons (« Passer »). */
function poserLePasALEcran(p: Pas, anime = true) {
  const r = enCours!;
  const pions = pionsDuPlateau(p);
  const [avant, fenetre] = [plateau, plateau?.cadrage];
  const pose = tenirLePlateau(poserLePas($('.plateau'), p));
  if (pose !== avant) dresserLeSol(pose);
  else if (pose.cadrage !== fenetre) suivreLaFenetre(fenetre!);
  if (pose.libre) dessinerParACoups('sol', pose.libre.peindre($('.plateau')));
  poserLesMarquesDuPas(p, pions);
  const actif = pions.find((q) => q.id === p.actif);
  const joue = anime && !r.attente;
  lacherLaVue();
  const bouge = placeDeLActif(p) !== placeDeLActif(r.vus.pas);
  if (bouge) r.regarde = false;
  if (actif && bouge && !(joue && p.effets.some((e) => impactDe(e)))) garderLActifEnVue(anime);
  $('.annonce-du-coup').replaceChildren();
  if (r.vivant) {
    const rang = p['combat.ordre'].find((e): e is Entite => e.type === 'entite' && e.id === `ordre/${p.actif}`);
    const annonce = actif ? `${actif.camp === 'groupe' ? 'Au tour de' : 'Tour adverse :'} ${actif.label}` : '';
    const offres = offresDuDeroule();
    const zonesDuTour = {
      'combat.actif': rang ? [rang] : [],
      'combat.offres': offres.length ? offres : [choix('deroule', t('raccourci.finDeTour'), [{ ...bouton('fin-de-tour', t('raccourci.finDeTour'), { suite: [] }, false, annonce), icone: 'interface/attendre', place: 'fin' }])],
    };
    $('.attente-du-tour').innerHTML = !rang && !offres.length ? '' : enScene() ? tourDeScene(zonesDuTour, dessinsDuPas(p)) : `<div class="scene-fixe">${tourDeCombat(zonesDuTour, dessinsDuPas(p))}</div>`;
  }
  if (joue) {
    bouclerLesMarques(p, pions);
    jouerLesEffets(p.effets);
    annoncerLesCoupsSurUnAllie(p.coups);
  }
  poserLeChrome();
}

/** La hauteur de vue où se posent les scènes fixes de l'écran, le chrome du combat, le tour de l'actif et le récit de la
 *  fin : celle des maquettes (`ajusterLaScene`). */
const HAUTEUR_DE_LA_SCENE = 720;

/** Ce que le combat ouvert offre à la place de la fin du tour quand il se déroule sans que le joueur y joue, des pas
 *  restant à poser (l'issue figée d'un combat rejoué, la rencontre vivante en cadence automatique, `combatAutomatique`) :
 *  « Passer » (`offreDePasser`) ; rien sinon. */
const offresDuDeroule = (): Choix[] => {
  const r = enCours!;
  return (!r.vivant || combatAutomatique()) && (r.vivant?.enTrain || r.i < r.pas.length - 1) ? [offreDePasser()] : [];
};

/** Les dessins du pas `p` : ceux de la page, les portraits tirés de ses pions. */
function dessinsDuPas(p: Pas): DessinsDeLHote {
  const pions = new Map(pionsDuPlateau(p).map((q) => [q.id, q]));
  return {
    ...DESSINS_DE_L_ISSUE,
    portrait: (id, taille, choisi) => {
      const q = pions.get(id);
      return q ? portrait(buste(q, q.camp), q.camp, { taille, choisi, sien: q.sien }) : '';
    },
  };
}

/** Pose le chrome du combat (`chromeDuCombat` dans sa scène fixe, en scène `teteDeScene`) du pas posé : son round, son ordre du tour, le journal de
 *  la file jusqu'à lui, entier quand le joueur l'ouvre (`journalOuvert`), « Passer » à la place de la fin du tour tant que l'issue figée se déroule (`offresDuDeroule` ; la source vivante le porte au tour de l'actif qu'elle pose sans main), les portraits tirés des pions du pas (`dessinsDuPas`) ; chaque
 *  ligne du journal glosée (`gloser`), la scène ajustée (`ajusterLaScene`), le journal et l'ordre du tour lus de leur pied (`defilerAuPied`), le journal entier
 *  amené en vue là où le chrome défile (au téléphone). */
function poserLeChrome() {
  const r = enCours!;
  const p = r.pas[r.i];
  const lignes = r.pas.slice(0, r.i + 1).flatMap((q) => q['journal.lignes']);
  const chrome = $('.chrome-du-combat');
  const montage = [{ ...p, 'journal.lignes': lignes, 'combat.offres': r.vivant ? [] : offresDuDeroule() }, dessinsDuPas(p), { pressee: r.journalOuvert ? 'journal' : undefined }] as const;
  chrome.innerHTML = enScene() ? teteDeScene(...montage) : `<div class="scene-fixe">${chromeDuCombat(...montage)}</div>`;
  chrome.querySelectorAll<HTMLElement>('[data-piece^="journal"] p').forEach(r.gloser);
  ajusterLaScene(HAUTEUR_DE_LA_SCENE);
  poserLeChampSousLOrdre();
  defilerAuPied(chrome);
  if (r.journalOuvert) chrome.querySelector('[data-piece="journal-entier"]')?.scrollIntoView?.({ block: 'nearest' });
}

/** Le combat ouvert se joue-t-il à la section d'une grande scène (`.en-scene`) ? */
const enScene = (): boolean => !!scene!.closest('.en-scene');

/** Dit sur l'écran de combat ouvert si une page le tient (`recitPose`), par la classe `recit-pose` de
 *  `.combat-ecran` que lit `pions.css` (un `:has()` y ferait recalculer le style du plateau entier à chaque pas), et pose
 *  alors à l'écran la scène du récit (`ajusterLaScene`). */
function ajusterLeRecit() {
  const pose = recitPose();
  $('.combat-ecran').classList.toggle('recit-pose', pose);
  poserLeChampSousLOrdre();
  if (pose) ajusterLaScene(HAUTEUR_DE_LA_SCENE);
}

/** Les dessins du récit d'une issue figée : ceux de la page, sans partie dont tirer un portrait, que le récit d'une issue
 *  ne dessine pas (`recitDeLIssue`). */
const DESSINS_DE_L_ISSUE = dessinsDeLaPage(() => {
  throw new Error('issue figée : aucune partie dont tirer un portrait');
});

/** L'issue de la source figée : son récit (`recitDeLIssue`), sa suite sous la bannière, et le geste qui le ferme, en
 *  focus. */
function terminerLeCombat() {
  const f = enCours?.fige;
  if (!f || recitPose()) return;
  $('.combat-ecran').insertAdjacentHTML('beforeend', monterLeGabarit('recit', recitDeLIssue(f.issue, f.suite || null), DESSINS_DE_L_ISSUE));
  ajusterLeRecit();
  scene!.querySelector<HTMLElement>('.combat-ecran .ecran-plein [data-jeu]')!.focus();
}

/** Annule tous les minuteurs de l'écran de combat ouvert, pas suivant et effets, coupe ses sons, relance ce qu'il arrêtait sur
 *  image, retire ses flottants, la marque de ses cibles et son calque. */
function arreterLesEffets() {
  const r = enCours!;
  r.minuteurs.forEach(clearTimeout);
  r.minuteurs.clear();
  r.impact = 0;
  sons.couper();
  r.boucles.clear();
  relancer();
  r.scene.querySelectorAll('.flottant, .repere').forEach((el) => el.remove());
  r.scene.querySelectorAll('.pion.cible').forEach((el) => el.classList.remove('cible'));
  r.calque?.toile.remove();
  r.calque = null;
}

/** Pose le dernier pas de la file sans jouer les effets de ceux qu'il saute, puis la rattrape (`rattraper`) : l'issue de
 *  la source figée, la main de la vivante. */
function passer() {
  const r = enCours!;
  arreterLesEffets();
  while (r.vivant?.enTrain) reprendreLeCoup(r.vivant);
  if (r.i < r.pas.length - 1) {
    r.i = r.pas.length - 1;
    poserDeLaFile(false);
  }
  planifier();
}

/** Ferme l'écran de combat de source figée depuis son issue ; avant elle, ou en source vivante, passe (`passer`). */
export function fermerLeCombat() {
  if (!enCours) return;
  const f = enCours.fige;
  if (!f || !recitPose()) return passer();
  retirerLEcran();
  f.fin();
}

/** Retire l'écran de combat ouvert, laissé sans issue. */
export const laisserLeCombat = (): void => { if (enCours) retirerLEcran(); };

/** Le plateau reste disponible pour le recadrage, sa ville 3D démontée. Un seul écran doit porter le menu du combat. */
function retirerLEcran() {
  arreterLesEffets();
  enCours!.pauseDeScene?.clore();
  plateau?.demonter?.();
  const ecran = enCours!.scene;
  ecran.querySelector('.coin-de-partie')?.remove();
  ecran.hidden = true;
  poserLEcranEnCours(null);
  tenirLeCombat(null);
}

/** Les clics des commandes de l'écran de combat ouvert : le rond qui ouvre le menu de la partie, « Reprendre » qui le
 *  referme, la réponse à la demande de quitter (`demanderDeQuitter`), ce qu'un clic change aux options tenues (`clicAuxOptions`), le zoom, l'onglet et la liste de la barre de l'actif
 *  (`barre`), le combattant d'un rang de l'ordre du tour, amené en vue, l'emplacement rapide qu'on garnit (`garnir`), le journal ouvert en entier ou refermé (`poserLeChrome`). */
function cliquer(ev: MouseEvent) {
  const r = enCours!;
  const cible = ev.target as Element;
  const geste = cible.closest<HTMLButtonElement>('[data-geste]:enabled')?.dataset.geste;
  if (geste === OUVRIR_LE_MENU) return tenirLaPause('menu');
  if (refermeLeMenu(geste)) return tenirLaPause(null);
  if (geste === RESTER || cible.classList.contains('voile-du-dialogue')) return demanderDeQuitter(false);
  if (geste === QUITTER) {
    retirerLEcran();
    return r.vivant!.quitter!(r.vivant!.releve.faits);
  }
  if (r.pause !== null) {
    const suite = r.pause === 'menu' ? null : clicAuxOptions(r.pause, ev);
    if (suite) tenirLaPause(suite);
    return;
  }
  const rond = cible.closest<HTMLElement>('[data-zoom]');
  if (rond) return zoom!.zoomer(Number(rond.dataset.zoom));
  const enOrdre = cible.closest<HTMLElement>(RANGS_A_JOUER), sien = enOrdre && figureDe(idDuRang(enOrdre));
  if (sien) {
    menerLaVue();
    amenerEnVue([piedDe(sien)], !enOrdre.dataset.jeu);
  }
  const page = r.vivant && pageAuClic(cible, r.vivant.page);
  if (page) {
    r.vivant!.page = page;
    return rattraper();
  }
  const pris = cible.closest<HTMLElement>('.pion.a-placer')?.dataset.id;
  if (pris) {
    r.vivant!.tenu = pris;
    return offrirLeDeploiement(r.vivant!);
  }
  const presse = cible.closest<HTMLElement>(':is(.main :is([data-piece="socle"], [data-piece="liste"]), .pastilles-entite) :is([data-a="onglet"], [data-element="choix"], [data-element="liste"]):not([aria-disabled="true"])');
  if (presse) {
    const { barre } = r.vivant!;
    const { k, id } = presse.dataset;
    if (k) barre.onglet = `onglet/${k}`;
    barre.liste = k || barre.liste === id ? null : id!;
    barre.garnie = null;
    r.vivant!.refus = null;
    return montrerLaListe();
  }
  const rang = cible.closest<HTMLElement>('.main [data-a="garnir"]')?.dataset.id;
  if (rang) return garnir(r.vivant!.barre.garnie === rang ? null : rang);
  if (!cible.closest('.chrome-du-combat [data-element="entite"][data-id="journal"]')) return;
  r.journalOuvert = !r.journalOuvert;
  poserLeChrome();
}

/** « Échap » : referme ce qui est posé par-dessus le combat, la demande de quitter, la pause, puis la liste ouverte ; désarme le
 *  geste armé ; ferme l'issue lue ; sinon ouvre le menu. */
function echapper() {
  const r = enCours!, v = r.vivant;
  if ($('.dialogues').firstChild) return demanderDeQuitter(false);
  if (r.pause !== null) return tenirLaPause(null);
  if (v && !v.enTrain && v.panneau) return jouerDansLaPartie(() => jouerLeJeu(v.partie, { fiche: null }, v.panneau, v.releve.relever));
  if (v && (v.barre.liste !== null || v.barre.garnie !== null)) return garnir(null);
  if (v && !v.enTrain && gesteArme(v)) return jouerDansLaPartie(() => suivreLeResultat(v, jouerLAppel(v.partie.partie, { type: 'desarmerLeMode', args: [] })));
  return r.fige && recitPose() ? fermerLeCombat() : tenirLaPause('menu');
}

/** Les touches de l'écran de combat ouvert : Échap (`echapper`) ; 1 à 6 pressent la case de ce rang (`TOUCHES_RAPIDES`), à sa place au clavier quelle
 *  que soit la langue, une lettre le geste qui la porte (`data-touche`). MyEdO/game#7796 */
function auClavier(ev: KeyboardEvent) {
  const r = enCours!;
  if (ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  if (ev.key === 'Escape') return echapper();
  if ((ev.target as Element).closest?.('input, select, textarea')) return;
  if (r.pause === null && presserDevant($('.main'), ev)) return;
  const rang = r.pause === null ? /^(?:Digit|Numpad)([1-6])$/.exec(ev.code)?.[1] : undefined;
  if (rang) $('.main').querySelector<HTMLElement>(`.case-r:nth-child(${rang}) button`)?.click();
  else if (r.pause === null) gesteALaTouche($('.main'), nomDeLaTouche(ev))?.click();
}

/** Ouvre l'emplacement rapide `rapide` de l'actif sur ce qu'on y range, à la place de la liste ouverte, ou le referme (`null`). */
function garnir(rapide: string | null) {
  Object.assign(enCours!.vivant!.barre, { liste: null, garnie: rapide });
  montrerLaListe();
}

/** Pose la main, la liste ou la garniture qu'elle ouvre amenée en vue, là où la main défile (au téléphone). */
function montrerLaListe() {
  rattraper();
  $('.main').querySelector('[data-piece="liste"]')?.scrollIntoView?.({ block: 'nearest' });
}
