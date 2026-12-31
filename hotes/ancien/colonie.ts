/** Gestion d'un comptoir et de ses expéditions avec l'hôte local. MyEdO/game#6497, #5236 */
import { domainesDeLaPartie } from '../../src/hote/domaines';
import type { Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import { graineDEntropie } from '../../src/hote/entropie';
import { COEURS_DE_REGLES } from '../../src/hote/partie';
import type { OptionsDUneNeuve } from '../../src/hote/partieDeCampagne';
import { chargerLesPreferences } from '../../src/hote/preferences';
import { jouerUnReglage } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, jouerLeReglage, jouerLeResultat, journalRelu, lignesSuivantes, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { quandDuMonde } from '../../src/hote/projection';
import { AUTO_SLOT, avisDeRemplacement, ecrireLaSauvegarde, lireLaSauvegarde, refusDeGarder, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { TitreDuJeu } from '../../src/hote/accueil';
import { t } from '../../src/i18n';
import { avecLaMemoire, type Stockage } from '../../src/lib/stockage';
import { joue, lieuDesigne } from '../kit/elements';
import { pagesDuComptoir } from './comptoir';
import { monterEnPanneaux } from './gabarits';
import { esc } from '../kit/kit';
import { plaque } from './primitives';
import { poserLEcran } from '../kit/pose';
import { carteFigee, viewBoxDeLaVue, VUE_D_ENSEMBLE, type MondeAMontrer } from '../pions/carte';
import { combatOuvert } from '../pions/combatALEcran';
import { COMBAT_EN_PANNEAUX } from './combat';
import { ouvrirLeCombat } from '../pions/ecranDeCombat';
import { sortieDeLaVille } from '../pions/ecranDeLaCarte/panneaux';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE, VIE_DE_LA_PAGE, apresLaPeinture } from '../pions/page';
import { uneFois } from './primitives';
import { gardeDeLaPartie } from '../pions/gardeDeLaPartie';
import { monterLaGestion, vueDeLAccueil } from '../pions/pageDeGestion';
import type { Cadre } from '../pions/pageDeGestion/cadre';
import type { Etape } from '../pions/pageDeGestion/vue';
import { menuDeLaPage, type PartieEnPause } from '../pions/pauseDeScene';
import { vueDeGestion } from '../pions/partieDeGestion';
import { feuillesDeLaPage } from './feuilles';

type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
type Resultat = Parameters<typeof jouerLeResultat>[1];
interface Commande {
  id: string;
  titre: string;
  destination?: string;
  choix?: { activite: string; membre: string };
  refus: string | null;
  jouer: () => Jeu | Resultat;
}
type Sauvegarde = NonNullable<ReturnType<typeof lireLaSauvegarde>>;
/** Ce que la page attend du projet qu'elle joue : sa partie, neuve ou reprise, sa garde, son titre, et le cycle de ses semaines. */
export interface Colonie {
  ouvrir: (graine: number, options?: Pick<OptionsDUneNeuve, 'regles' | 'coeur'>) => PartieDeLHote;
  recharger: (save: Sauvegarde) => PartieDeLHote;
  sauver: (o: PartieDeLHote, date: string) => Sauvegarde;
  jeu: JeuQuiRelitSesSauvegardes;
  /** Le titre du jeu à son écran titre. */
  accueil: TitreDuJeu;
  titre: string;
  introduction: string;
  cycle(o: PartieDeLHote): { objectif: string; aide: string; issue: 'victoire' | 'defaite' | null; commandes: Commande[] };
  apres(o: PartieDeLHote, jeu?: Jeu, avant?: Etat): { journal: Ligne[]; refus?: string };
}

/** La carte de la partie `monde` à sa vue d'ensemble, par le dessin commun, le lieu `choisi` cerclé, et le geste qui sort
 *  du plan qu'elle montre. Un clic choisit un lieu, sur une sortie celui où elle mène (`lieuDesigne`) ; son départ se joue au
 *  comptoir, jamais au premier clic. MyEdO/game#7024, MyEdO/game#7300 */
function carteDeLaPartie(monde: MondeAMontrer, choisi?: string): string {
  const [, , largeur, hauteur] = viewBoxDeLaVue(monde, VUE_D_ENSEMBLE).split(' ');
  const sortie = sortieDeLaVille(monde);
  return `<div class="carte-de-la-partie" style="aspect-ratio:${largeur} / ${hauteur}">${carteFigee(monde, VUE_D_ENSEMBLE, { choisi })}</div>${sortie ? `<div class="gestes">${plaque(esc(sortie.nom), sortie.attrs, { taille: 'petite' })}</div>` : ''}`;
}

/** La page d'une colonie : sa carte, son comptoir et le cycle des expéditions. MyEdO/game#6497 */
export const pageDeColonie = (config: Colonie) => (racine = racineDeLaPage(), stockage: Stockage | null = STOCKAGE_DE_LA_PAGE, graine = graineDEntropie()): Promise<void> => demarrerLaColonie(racine, stockage, graine, config);

function demarrerLaColonie(racine: HTMLElement, stockage: Stockage | null, graine: number, config: Colonie): Promise<void> {
  chargerLesPreferences(stockage);
  let o: PartieDeLHote;
  let fondee = false;
  // L'écran titre, montré d'abord et quand la partie se quitte : « Jouer » le quitte pour la fondation, une sauvegarde
  // chargée pour sa partie.
  let titre = true;
  let depart = graine;
  /** Le cœur de règles de la partie neuve que le joueur fonde, celui de la partie ouverte tant qu'il n'en choisit pas
   *  d'autre. MyEdO/game#7000 */
  let coeur: (typeof COEURS_DE_REGLES)[number] | undefined;
  /** Un réglage de l'écran titre a changé ce que prend la partie neuve, déjà ouverte derrière lui. MyEdO/game#8053 */
  let aRouvrir = false;
  let panneau: PanneauDeLHote = null;
  let lignes: Ligne[] = [];
  let page = 'jeu';
  let destination: string | undefined;
  let batiment: string | undefined;
  let refus: string | null = null;
  const ouvrirLaPartie = uneFois(() => {
    o = config.ouvrir(graine, { regles: reglesDuStockage(stockage, config.jeu) });
    coeur = o.partie.etat().catalogue.composition.coeur;
  });
  const dessins = dessinsDeLaPage(() => { ouvrirLaPartie(); return o.partie.etat(); });
  const { afficher, brancher, combat } = monterLaGestion(racine, dessins, VIE_DE_LA_PAGE, installerLaPage('bois'));
  const feuilles = feuillesDeLaPage(racine, dessins, () => rendre(), (jeu) => tenter(() => agir(() => jeu)));
  const barre = document.createElement('header');
  barre.className = 'navigation-colonie';
  const tableau = document.createElement('section');
  tableau.className = 'tableau-colonie';
  racine.prepend(barre, tableau);
  /** Les pages du comptoir, que son en-tête ou le menu de la partie offrent. */
  const pages = pagesDuComptoir();
  const racineDeLaVue = racine.querySelector<HTMLElement>('.vue')!;

  function rendre() {
    if (titre) {
      tableau.replaceChildren();
      tableau.hidden = true;
      barre.replaceChildren();
      return afficher({ ...vueDeLAccueil(stockage, config.jeu, config.accueil), refus });
    }
    const etat = o.partie.etat();
    const { objectif, aide, issue, commandes } = config.cycle(o);
    const fin = issue === 'defaite';
    const jouer = aJouer();
    const vueDuJeu = jouer && page === 'jeu' && fondee && !fin;
    const accueil = !fondee || page === 'nouvelle';
    // Un écran plein couvre l'en-tête : le menu de la partie porte alors les pages du comptoir.
    const menuDe = (couvert: boolean) => menuDeLaPage(stockage, config.jeu, etat, enPause(etat), couvert ? pages : []);
    const enTete = (etape: boolean) => {
      if (etape && racineDeLaVue.querySelector('.ecran-plein, .en-scene, .grande-scene')) return barre.replaceChildren();
      poserLEcran(barre, monterEnPanneaux('enTeteDuComptoir', {
        titre: config.titre, fondee, accueil, journal: page === 'journal', objectif, etape,
        regles: COEURS_DE_REGLES.map((valeur) => ({ valeur, presse: valeur === coeur })),
      }, dessins));
    };
    if (vueDuJeu) tableau.replaceChildren();
    else enTete(false);
    tableau.hidden = vueDuJeu;
    if (vueDuJeu) {
      const { lieu, zones, disposition, monde, commerce, comptoir, depart: preparatifs, duJet } = vueDeGestion(o, panneau, () => null);
      // La partie continue au comptoir après une déroute : la fenêtre dit la suite, jamais une fin.
      const deroute = etat.partyWiped ? {
        'fenetre.titre': zones['fenetre.titre'].map((l) => ({ ...l, texte: objectif })),
        'fenetre.gestes': zones['fenetre.gestes'].map((g) => ({ ...g, libelle: 'Continuer' })),
      } : {};
      const contenu = { ...zones, 'journal.lignes': lieu ? lignes : [], 'groupe.gestes': [], ...deroute };
      const fond = etat.interlude && !panneau ? domainesDeLaPartie(etat).find((d) => d.ici && d.colonie) : undefined;
      const commun = { menu: menuDe(true), refus }, feuille = feuilles.ouvrir(contenu, duJet) ?? (lieu ? feuilles.lieu(contenu, { objectif, aide }, fond) : null);
      if (feuille) afficher({ type: 'propre', ...commun, dessiner: feuille }, () => enTete(true));
      else {
        const etape = { objectif, aide, dessiner: (z: Parameters<Etape['dessiner']>[0], c: Cadre) => c.poser(monterEnPanneaux('etape', z, dessins, { etape: { fond, aide }, disposition, dessus: c.message }), undefined, { sansCoin: true }) };
        afficher({ type: 'panneau', ...commun, commerce, comptoir, depart: preparatifs, duJet, disposition, zones: contenu, etape, monde }, () => enTete(true));
      }
      return;
    }
    const { zones, monde } = vueDeGestion(o, panneau, () => null, true);
    afficher({ type: 'repos', refus: null, ...(fondee && !accueil ? { menu: menuDe(false) } : {}) });
    const domaines = domainesDeLaPartie(etat);
    const base = domaines.find((d) => d.colonie);
    const ici = domaines.find((d) => d.ici);
    const carte = !accueil && (page === 'carte' || (page === 'jeu' && ici && ici !== base));
    const vise = destination !== undefined && monde ? lieuDesigne(monde.lieux, destination) : destination;
    const lieu = carte ? domaines.find((d) => d.id === vise) ?? ici : base;
    const plan = carte && monde ? carteDeLaPartie(monde, lieu?.id) : undefined;
    poserLEcran(tableau, monterEnPanneaux('comptoir', {
      nom: config.titre, introduction: config.introduction, avis: accueil ? avisDeRemplacement(stockage, config.jeu) : null, aide, accueil, fondee, fin, jouer, page, depart,
      plan, base, ici, lieu, lieux: carte ? domaines : [], carte: !!carte, batiment, commandes, lignes, heros: zones['groupe.heros'], refus,
    }, dessins));
  }

  /** Ce que la partie `etat` dit au menu qui la suspend. */
  function enPause(etat: Etat): PartieEnPause {
    const refusee = refusDeGarder(etat);
    return {
      sous: quandDuMonde(etat.gameTime), niveau: null, bourse: null, reglesDuJeu: config.jeu.composition.regles,
      garde: gardeDeLaPartie(avecLaMemoire(stockage), config.jeu, {
        refus: refusee, aJour: refusee === null, auJourLeJour: true, catalogue: etat.catalogue, sauver: () => config.sauver(o, new Date().toISOString()),
        reprendre: (save) => tenter(() => { const chargee = config.recharger(save); remplacer(chargee, journalRelu(chargee)); }),
      }),
      sortie: { nom: t('ecran.partie.quitter'), touche: 'Q', attrs: joue({ quitter: true }), precision: null },
    };
  }

  function enregistrer() {
    const etat = o.partie.etat();
    if (refusDeGarder(etat) === null && !ecrireLaSauvegarde(stockage, config.jeu, AUTO_SLOT, config.sauver(o, new Date().toISOString()))) refus = t('saveload.error.save');
  }

  function agir(commande: () => Jeu | Resultat) {
    const avant = o.partie.etat();
    const r = commande();
    const jeu = 'issue' in r ? undefined : r;
    const coup = 'issue' in r ? jouerLeResultat(o, r, panneau) : jouerLeJeu(o, r, panneau);
    panneau = coup.panneau;
    lignes.push(...coup.journal);
    refus = refusDesResultats(o, coup.resultats);
    page = 'jeu';
    destination = batiment = undefined;
    if (refus) return;
    const suite = config.apres(o, jeu, avant);
    lignes.push(...suite.journal);
    refus = suite.refus ?? null;
    if (o.partie.etat().battle) {
      ouvrirLeCombat(combat, { vie: VIE_DE_LA_PAGE, habit: COMBAT_EN_PANNEAUX, partie: o, dessins, stockage, recus: [], fin: ({ journal }) => tenter(() => {
        lignes.push(...lignesSuivantes(o, journal));
        enregistrer();
      }) });
    } else enregistrer();
  }

  function tenter(faire: () => void) {
    if (combatOuvert()) return;
    ouvrirLaPartie();
    refus = null;
    try { faire(); } catch (e) { refus = e instanceof Error ? e.message : String(e); }
    rendre();
  }

  brancher((jeu) => tenter(() => {
    if ('quitter' in jeu) { titre = true; page = 'jeu'; destination = batiment = undefined; return; }
    if ('accueil' in jeu) {
      titre = false;
      if (fondee) { depart = graineDEntropie(); page = 'nouvelle'; }
      return;
    }
    if ('charger' in jeu) {
      const save = lireLaSauvegarde(stockage, config.jeu, jeu.charger);
      if (!save) throw new Error(t('ecran.accueil.reprendre.aucune'));
      const chargee = config.recharger(save);
      remplacer(chargee, journalRelu(chargee));
      return;
    }
    if (fondee && page !== 'nouvelle') {
      // Un geste de la page qui n'ouvre rien à jouer la laisse où elle est ; pendant une étape, seule la carte en porte
      // (le symbole d'un plan, sa sortie), les cartes des héros n'en offrant pas.
      const [ouverte, enJeu] = [page, aJouer()];
      agir(() => jeu);
      if (enJeu || !aJouer()) page = ouverte;
    }
  }), (reglage) => tenter(() => {
    if (titre) {
      jouerUnReglage(stockage, config.jeu, reglage, null);
      aRouvrir = true;
    } else lignes.push(...(jouerLeReglage(o, stockage, reglage, panneau)?.journal ?? []));
  }));

  /** La partie ouvre-t-elle quelque chose à jouer : une fenêtre, un panneau de l'hôte ou la création d'un héros. */
  function aJouer() {
    const etat = o.partie.etat();
    return !!(fenetreADessiner(etat) || panneau || etat.creation);
  }

  function remplacer(nouvelle: PartieDeLHote, journal: Ligne[] = []) {
    o.partie.fermer();
    o = nouvelle;
    panneau = null;
    lignes = journal;
    destination = batiment = undefined;
    page = 'jeu';
    fondee = true;
    aRouvrir = false;
    titre = false;
    enregistrer();
  }

  racine.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-colonie],[data-geste],[data-commande],[data-batiment],.carte-de-la-partie [data-lieu]:not([data-jeu])');
    if (!el || el.matches(':disabled') || (el.dataset.geste && !pages.some((g) => g.id === el.dataset.geste))) return;
    const saisie = tableau.querySelector<HTMLInputElement>('[data-graine]');
    if (saisie?.validity.valid) depart = saisie.valueAsNumber;
    const { colonie = el.dataset.geste, commande, lieu: choisi, batiment: id } = el.dataset;
    tenter(() => {
      if (commande) {
        const c = config.cycle(o).commandes.find((x) => x.id === commande);
        if (!c || c.refus) { refus = c?.refus ?? null; return; }
        agir(c.jouer);
      } else if (colonie === 'fonder') {
        const champ = tableau.querySelector<HTMLInputElement>('[data-graine]')!;
        if (!champ.reportValidity()) return;
        depart = champ.valueAsNumber;
        if (fondee || aRouvrir || depart !== graine || coeur !== o.partie.etat().catalogue.composition.coeur) remplacer(config.ouvrir(depart, { regles: reglesDuStockage(stockage, config.jeu), coeur }));
        else { fondee = true; enregistrer(); }
      } else if (colonie === 'coeur') {
        coeur = COEURS_DE_REGLES.find((c) => c === el.dataset.coeur) ?? coeur;
      } else if (choisi) {
        destination = choisi;
        page = 'carte';
      } else if (id || colonie === 'retour') {
        batiment = id;
        if (colonie === 'colonie') page = colonie;
      }
      else if (colonie) { if (colonie === 'nouvelle') depart = graineDEntropie(); if (!fondee) titre = true; page = colonie; destination = batiment = undefined; }
    });
  });
  rendre();
  return apresLaPeinture(ouvrirLaPartie);
}
