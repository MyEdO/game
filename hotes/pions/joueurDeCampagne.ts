/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import {
  type Campagne,
  type EtatDeSeance,
  type Promenade,
  type Retour,
  SORTIES,
  type Seance,
  type Sortie,
  type TableDeLaSession,
  etat,
  etatDeDepart,
  fermer,
} from './joueurDeCampagne/seance';
import type { LancementDePartie } from '../../src/hote/joueurDeCampagne';
import { suivreLeGuide } from './guide';
import { choisirLaFaction, finirLaSemaineZero } from './joueurDeCampagne/semaineZero';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { figurantDId } from '../../src/hote/figurants';
import { combattantDeLEcran } from '../../src/hote/projection';
import { monterLaGestion } from './pageDeGestion';
import { monterLeVoile } from './voile';
import { monterLEcranDeScene } from './ecranDeScene';
import { marcher } from './joueurDeCampagne/route';
import { brancherLaSeance } from './joueurDeCampagne/gestes';
import { calculer, poserLeCoup, prendre, resoudre, tenter } from './joueurDeCampagne/tour';
import { combatOuvert } from './combatALEcran';
import { rendre } from './joueurDeCampagne/rendu';
import type { CoupJoue } from '../../src/hote/jouerLeJeu';
import type { PartieEnvoyee } from '../../src/hote/coop/protocol';
import type { RencontreClose } from '../../src/hote/rencontre';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { AUTO_SLOT, type JeuQuiRelitSesSauvegardes, lireLaSauvegarde } from '../../src/hote/sauvegardes';
import { type Stockage, avecLaMemoire } from '../../src/lib/stockage';
import { chargerLeRoster, type RosterDuJeu } from '../../src/hote/roster';
import type { BataillesEnFond } from '../../src/hote/bataillesEnFond';
import type { MotsDesCommandes } from '../kit/commandes';
import { t } from '../../src/i18n';
import { poserLEcran } from '../kit/pose';
import { monterLeGabarit } from '../kit/gabarits';


/** La partie que `lancement` ouvre au jeu `jeu`, sous `section`, sa sortie `sortie` vers `retour`, ou, en ligne, vers sa
 *  `table` ; ce que la table commande à la séance. */
function ouvrirLaSeance(jeu: Campagne, section: HTMLElement, lancement: LancementDePartie, retour: Retour, sortie: Sortie, tableEnLigne?: TableDeLaSession) {
  const controle = new AbortController();
  const vie = AbortSignal.any([jeu.page, controle.signal]);
  const tenue: Campagne & EtatDeSeance = { ...jeu, ...etatDeDepart(jeu, lancement, retour, sortie, tableEnLigne) };
  const figurants = new Map<string, ReturnType<typeof figurantDId>>();
  const figurantDe = (id: string) => {
    if (!figurants.has(id)) figurants.set(id, figurantDId(id, etat(tenue)));
    return figurants.get(id);
  };
  const horsPartie = (id: string) => tenue.joueur.chef(id) ?? figurantDe(id) ?? (combattantDeLEcran(etat(tenue), id) ? undefined
    : tenue.bandeDeLaSemaine.get(id) ?? chargerLeRoster(tenue.roster ?? null, etat(tenue).catalogue).find((e) => e.hero.id === id)?.hero);
  const dessins = dessinsDeLaPage(() => etat(tenue), horsPartie);
  const { afficher, brancher, combat } = monterLaGestion(section, dessins, vie, jeu.poser);
  const barre = document.createElement('header');
  section.prepend(barre);
  const route = document.createElement('div');
  section.append(route);
  const scene = document.createElement('div');
  section.prepend(scene);
  const voile = monterLeVoile(section);
  const seance: Seance = Object.assign(tenue, {
    section, controle, vie, dessins, horsPartie, afficher, brancher, combat, barre, route, voile,
    grandeScene: monterLEcranDeScene(scene, dessins, { cliquer: (cible, id) => marcher(seance, cible, id), vie }),
  });
  brancherLaSeance(seance);
  const { guide } = jeu.campagne;
  if (guide) suivreLeGuide(guide, { stockage: jeu.stockage, dessins, vie, tu: () => !!tableEnLigne && !!section.hidden, semaineZero: () => !!seance.semaineZero?.enCours, enCombat: combatOuvert, passer: () => { finirLaSemaineZero(seance, true); rendre(seance); } });
  const { joueur, reprise } = seance;
  tenter(seance, () => { if (tableEnLigne && reprise && (tableEnLigne.sorte ?? 'semaine') === 'semaine' && joueur.avancement() !== 'enCampagne' && joueur.lieu()) joueur.entrer((c) => poserLeCoup(seance, c)); });
  return {
    partie: seance.o,
    /** Montre la session, ouverte à `quoi` une fois ses ordres donnés, et ce que la table lui refuse. */
    montrer(quoi: Seance['lecture'], refusDeLaTable: string | null = null) {
      seance.lecture = quoi;
      seance.refus = refusDeLaTable;
      section.hidden = false;
      if (!combatOuvert()) rendre(seance);
    },
    /** Laisse l'écran à la table. */
    cacher() {
      afficher({ type: 'repos', refus: null });
      section.hidden = true;
    },
    vivreLaSemaineZero: (faction: string, aLaTable: () => void) => tenter(seance, () => choisirLaFaction(seance, faction, aLaTable)),
    entrer: () => tenter(seance, () => seance.joueur.commencer((c) => poserLeCoup(seance, c))),
    resoudre: () => resoudre(seance),
    finAilleurs: () => seance.joueur.finAilleurs(),
    /** Joue au monde le geste `type` du siège `siege` ; ce qu'il a joué, que `poursuivre` suit. */
    auSiege: (siege: number, type: string, args: readonly unknown[]): CoupJoue => seance.joueur.auSiege(siege, type, args, seance.panneau),
    /** Rend au monde l'affaire que porte la partie `save`, jouée par un autre joueur ; ce qu'elle y a joué. */
    rendreLAffaire: (save: PartieEnvoyee['save'], issue?: RencontreClose['issue']): CoupJoue => seance.joueur.rendreLAffaire(save, issue, seance.panneau),
    /** Joue la suite, que rien ne retient plus ailleurs, après le coup `coup` ou celui que rend un travail long. */
    poursuivre(coup?: CoupJoue | Generator<void, CoupJoue>) {
      seance.ailleurs = false;
      if (coup && 'next' in coup) return prendre(seance, () => calculer(seance, function* () { poserLeCoup(seance, yield* coup); }));
      tenter(seance, () => { if (coup) poserLeCoup(seance, coup); });
    },
    fermer() {
      fermer(seance);
      section.remove();
    },
  };
}

/** La partie du groupe d'un jeu de campagne : son jeu (`jeu`) et sa garde, que lit l'écran titre ; `lancer`, qui l'ouvre
 *  de cet écran ou de celui où mène sa `sortie`, neuve à une graine de `graine` ou de sa `reprise`, `decor` derrière sa fondation, le temps de la `page`, en scène sous les
 *  mots `commandes` qu'elle donne à ses commandes, ses personnages gardés au `roster`, ses batailles sans joueur jouées par `fond` ; `depuisLaCarte`, qui l'offre au lieu choisi sur la carte. MyEdO/game#7541 */
export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>, graine: () => number, decor: readonly string[], page: AbortSignal, commandes: MotsDesCommandes = {}, promenade?: Promenade, roster?: RosterDuJeu, fond?: BataillesEnFond) {
  const projet = { ...jeu, id: jeu.id + '-joueur' };
  const garde = avecLaMemoire(stockage);
  const contexte: Campagne = {
    campagne, projet, garde, stockage, poser, decor, page, commandes, promenade, roster, fond, motDuRetour: commandes.carte?.revenir ?? t('ecran.enScene.revenir'),
  };
  const depuisLaCarte = (section: HTMLElement, depart: string, nom: string, retour: Retour, autre?: LancementDePartie['reprise']) => {
    const ouvrir = (lancement: LancementDePartie) => { ouvrirLaSeance(contexte, section, lancement, retour, SORTIES.carte); };
    if (autre) return ouvrir({ depart, reprise: autre });
    const reprise = lireLaSauvegarde(garde, projet, AUTO_SLOT);
    if (!reprise) return ouvrir({ depart, graine: graine() });
    const accueil = document.createElement('div');
    section.append(accueil);
    poserLEcran(accueil, monterLeGabarit('annonceDeScene', {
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
    lancer: (section: HTMLElement, depart: string | undefined, reprise: ReturnType<PartieDeCampagne['sauver']> | null, retour: Retour, sortie: Sortie = SORTIES.titre) => { ouvrirLaSeance(contexte, section, reprise ? { depart, reprise } : { depart, graine: graine() }, retour, sortie); },
    /** Ouvre sous `section` la partie `lancement` d'un joueur à la table `table`. MyEdO/game#5325 */
    enLigne: (section: HTMLElement, lancement: LancementDePartie, table: TableDeLaSession) => ouvrirLaSeance(contexte, section, lancement, () => {}, SORTIES.enLigne, table),
    /** Ouvre sous `section` la semaine 0 de la faction `faction`, qu'un joueur vit seul avant de rejoindre la table par `retour`. MyEdO/game#5215 */
    semaineZero(section: HTMLElement, faction: string, retour: () => void) {
      const session = ouvrirLaSeance(contexte, section, { graine: graine() }, retour, SORTIES.enLigne);
      session.vivreLaSemaineZero(faction, retour);
      return session;
    },
  };
}
