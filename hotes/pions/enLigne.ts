/**
 * LA PARTIE EN LIGNE D'UNE CAMPAGNE À BANDES (MyEdO/game#5325), chaque joueur sur son propre écran : le salon, la faction de
 * chacun, la fondation des bandes, la semaine et son attente. L'hôte ouvre le monde, seul à le tenir, quand chacun a sa
 * faction ; il joue sa bande dessus, envoie à chaque siège la partie de la sienne et résout le tour quand tous ont donné
 * leurs ordres ; une affaire ou une fenêtre du tour qui est à la bande d'un invité se joue chez lui, et la bataille que des
 * joueurs se livrent, tenue par l'hôte, sur l'écran de chacun (`reflet.ts`). L'invité joue la partie
 * qu'il reçoit, gardée au stockage de sa session, et la rend. Les écrans de la table se lisent à une partie neutre, sans
 * joueur : aucun ne sait rien de la bande d'un autre. Au début de chaque semaine, chacun garde le monde, qu'il peut rouvrir
 * en hôte un autre soir.
 */
import { t } from '../../src/i18n';
import {
  bandeFinie,
  bandesReprises,
  coeurDuMonde,
  mondeDuParticipant,
  donnerLaBande,
  hoteFini,
  partieDeLaBande,
  mondeAuRepos,
  refusDeRendre,
  semaineOrdonnee,
  siegesAttendus,
  type BandeDuMonde,
} from '../../src/hote/bandesEnLigne';
import { tenirLaBataille, type BataillePartagee } from '../../src/hote/bataillePartagee';
import type { Jeu } from '../../src/hote/elements';
import { jouerLIntentionRecue } from '../../src/hote/geste';
import type { EtatDeLaTable, MondeGarde, PartieEnvoyee, PartieRendue, SorteDePartie } from '../../src/hote/coop/protocol';
import { creerLeSalon, type PortsDuSalon } from '../../src/hote/coop/salon';
import type { CoupJoue, PartieDeLHote } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { lireUnGesteDuSalon, zonesDuSalon, type GesteDuSalon, type OuvertureDuSalon } from '../../src/hote/salon';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, relireLaPartie, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { etatDeLaBataille, factionsEnLigne, zonesDeLaTable, type TableVue } from '../../src/hote/table';
import { enListe } from '../../src/lib/enListe';
import { garanti } from '../../src/lib/garanti';
import { ecrireLeTexte, lireDictionnaire, type Stockage } from '../../src/lib/stockage';
import { gestesDuClic } from './gestesDuClic';
import type { joueurDeCampagne, TableDeLaSession } from './joueurDeCampagne';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { monterLaGestion } from './pageDeGestion';
import { ouvrirLeReflet, type Reflet } from './reflet';

/** Ce que la page demande au navigateur pour le salon. */
export type ReseauDeLaPage = Omit<PortsDuSalon, 'abonner' | 'bandes'>;

type Sauvegarde = PartieEnvoyee['save'];
type Session = ReturnType<ReturnType<typeof joueurDeCampagne>['enLigne']>;

/** L'emplacement de la campagne en ligne du jeu `jeu`, distinct de celui de la partie seule. */
const enLigneDe = (jeu: JeuQuiRelitSesSauvegardes): JeuQuiRelitSesSauvegardes => ({ ...jeu, id: jeu.id + '-en-ligne' });
/** La clé du participant que ce joueur est dans la campagne en ligne gardée, à la date de sa sauvegarde. */
const cleDuParticipant = (jeu: JeuQuiRelitSesSauvegardes): string => `wfrp4.en-ligne.${jeu.id}.participant`;
/** Garde le monde `monde` de la campagne en ligne du jeu `jeu`, à la place du précédent. */
function garderLaCampagne(stockage: Stockage, jeu: JeuQuiRelitSesSauvegardes, { save, participant }: MondeGarde): void {
  ecrireLaSauvegarde(stockage, enLigneDe(jeu), AUTO_SLOT, save);
  ecrireLeTexte(stockage, cleDuParticipant(jeu), JSON.stringify({ date: save.savedAt, participant }));
}
/** Le monde de la dernière campagne en ligne du jeu `jeu`, que son joueur peut rouvrir en hôte, et ce que l'écran titre en
 *  dit : ses joueurs, le sien d'abord, et sa semaine ; `null` : aucun. MyEdO/game#5325 */
export function campagneAReprendre(stockage: Stockage, jeu: JeuQuiRelitSesSauvegardes): { monde: MondeGarde; noms: string; semaine: number } | null {
  const save = lireLaSauvegarde(stockage, enLigneDe(jeu), AUTO_SLOT);
  const { date, participant } = lireDictionnaire(stockage, cleDuParticipant(jeu)) ?? {};
  if (!save || date !== save.savedAt || typeof participant !== 'number') return null;
  const { joueurLocal, participantsDeCampagne, tourDeCampagne } = save.data;
  const joueurs = [{ id: 0, nom: joueurLocal ?? t('coop.participant.local') }, ...participantsDeCampagne];
  return { monde: { save, participant }, noms: enListe([...joueurs.filter((p) => p.id === participant), ...joueurs.filter((p) => p.id !== participant)].map((p) => p.nom)), semaine: garanti(tourDeCampagne, 'tourDeCampagne', 'tour de la campagne gardée').numero };
}

/** La partie en ligne de la campagne `campagne`, sous `salle`, l'élément de la page qui la montre le temps de `vie` ; `duGroupe` y ouvre la
 *  session de chaque joueur, sous une section que `nouvelleSection` ajoute. L'hôte y rouvre le monde `reprise`, s'il en
 *  reprend un. Rend l'écran titre par `retour`. */
export function partieEnLigne({ campagne, jeu, duGroupe, reseau, poser, graine, decor, salle, vie: page, nouvelleSection, reprise, retour }: {
  campagne: PartieDeCampagne; reprise: MondeGarde | null; jeu: JeuQuiRelitSesSauvegardes; duGroupe: ReturnType<typeof joueurDeCampagne>; reseau: ReseauDeLaPage;
  poser: ReturnType<typeof installerLaPage>; graine: () => number; decor: readonly string[]; salle: HTMLElement; vie: AbortSignal; nouvelleSection: () => HTMLElement; retour: () => void;
}): void {
  const neutre = campagne.ouvrir(graine(), undefined, []).partie;
  const controle = new AbortController();
  const { afficher, brancher } = monterLaGestion(salle, dessinsDeLaPage(neutre.etat), AbortSignal.any([page, controle.signal]), poser);
  const cle = `wfrp4.en-ligne.${jeu.id}`;
  /** La dernière table rejointe : son code, le nom que le joueur y porte, et la partie qu'il y joue. */
  const garde = { code: '', nom: '', id: '', save: null as Sauvegarde | null, ...lireDictionnaire(reseau.stockage(), cle) };
  const garder = (changement: Partial<typeof garde>): void => {
    Object.assign(garde, changement);
    ecrireLeTexte(reseau.stockage(), cle, JSON.stringify(garde));
  };

  let ecran: 'salon' | 'factions' | 'table' | 'session' = 'salon';
  let ouverture: OuvertureDuSalon = null;
  let table: EtatDeLaTable | null = null;
  let avis: string | null = null;
  let regardee: string | undefined;
  // La partie qui porte le réseau : la neutre, puis chez l'hôte le monde.
  let courante = neutre;
  let desabonner: (() => void) | null = null;
  // Ce que joue ce joueur : chez l'hôte, sa bande au monde ; chez un invité, la partie reçue, `rendue` une fois rendue,
  // `close` une fois au monde : elle se relit, elle ne se joue plus.
  let monde: Session | null = null;
  // Ce qu'un invité demande au monde dans la fenêtre qu'il y tient.
  const demandes = gestesDuClic((action, args) => salon.jouerAuMonde(action, args));
  let sienne: { id: string; sorte: SorteDePartie; session: Session; rendue: Omit<PartieRendue, 'id'> | null; close: boolean } | null = null;
  // Ce que l'hôte tient du monde : ses règles, ses bandes de joueurs par faction, celles que leur joueur dit prêtes, la
  // cité ouverte, les semaines où il a donné ses ordres et demandé la résolution, les parties trop grosses.
  let coeur = coeurDuMonde(neutre);
  const bandes = new Map<string, BandeDuMonde>();
  const pretes = new Set<string>();
  const tropGrosses = new Set<number>();
  let enCite = false;
  let ordonnee = 0;
  let resolue = 0;
  let enService = false;
  // L'affaire ou la fenêtre du monde que joue un autre siège, partie chez lui ou non encore ; les participants d'une
  // campagne reprise que l'hôte attend encore, ni revenus ni confiés ; le monde gardé cette semaine, et qui l'a reçu.
  let chez: { siege: number; sorte: 'affaire' | 'jet'; envoyee: boolean } | null = null;
  // La bataille que des joueurs se livrent, chez l'hôte qui la tient ; ce que ce joueur en voit, s'il s'y bat.
  let bataille: BataillePartagee | null = null;
  let reflet: Reflet | null = null;
  const attendusEncore = new Set<number>();
  let mondeDeLaSemaine: { semaine: number; save: Sauvegarde } | null = null;
  const gardiens = new Set<string>();

  const net = () => courante.etat().net;
  const semaineDuMonde = () => garanti(courante.etat().tourDeCampagne, 'tourDeCampagne', 'tour du monde').numero;
  const maPlace = () => table?.places.find((p) => p.siege === net().mySeat);

  /** La bande de la faction `faction` a-t-elle fini la campagne au monde de cet hôte ? */
  const finie = (faction: string | undefined): boolean => {
    const bande = faction === undefined ? undefined : bandes.get(faction);
    return !!bande && bandeFinie(courante, bande);
  };

  /** Ce que le monde attend du siège `siege`, sous la faction `faction` s'il en tient une ; `fini` : sa bande a fini. */
  const attendu = (siege: number, faction: string | undefined): SorteDePartie | 'fini' | null => {
    if (!monde) return null;
    if (chez?.siege === siege) return chez.sorte;
    if (bataille?.joueurs().includes(siege)) return 'bataille';
    if (siege === 0 ? hoteFini(courante) : finie(faction)) return 'fini';
    if (faction === undefined) return null;
    if (!enCite) return pretes.has(faction) ? null : 'fondation';
    return (siege === 0 ? ordonnee !== semaineDuMonde() : siegesAttendus(courante).includes(siege)) ? 'semaine' : null;
  };

  const salon = creerLeSalon({
    ...reseau,
    abonner: (ecouteur) => courante.abonner(ecouteur),
    bandes: {
      choisir(siege, faction) {
        if (!monde) return null;
        const places = garanti(table, 'table', 'table du monde').places;
        const libres = [...bandes].filter(([, bande]) => !bandeFinie(courante, bande)).map(([f]) => f).filter((f) => !places.some((p) => p.faction === f && p.siege !== siege && p.etat !== 'parti'));
        if (!libres.includes(faction)) {
          const noms = libres.map((f) => factions().find((x) => x.id === `faction/${f}`)!.nom);
          return noms.length ? t('ecran.table.factionSansJoueur', { factions: enListe(noms) }) : t('ecran.table.factionSansJoueur.aucune');
        }
        if (!enCite) pretes.delete(faction);
        return null;
      },
      attendu,
      dit: () => ({ coeur, moment: !monde ? 'factions' : enCite ? semaineDuMonde() : 'fondation' }),
      envoyer: (siege, sorte) => (sorte === 'bataille' ? enCours().partie(siege) : partieDeLaBande(courante, bandeDuSiege(siege), sorte)),
      vue: (siege) => enCours().vue(siege),
      rendre(siege, sorte, { save, issue }) {
        if (sorte === 'affaire') return rendreLAffaire(save, issue);
        const refus = refusDeRendre(courante, save);
        if (refus !== null) return refus;
        tropGrosses.delete(siege);
        if (sorte === 'fondation') pretes.add(factionDuSiege(siege));
        return null;
      },
      partieTropGrosse(siege) {
        tropGrosses.add(siege);
        avis = t('coop.table.partieTropGrosse', { nom: net().seatNames[siege] });
        rendre();
      },
      recevoirLaTable(recue) {
        const arrivee = table === null;
        const choisie = maPlace()?.faction;
        table = recue;
        if (monde) return suivreLeMonde();
        const moi = maPlace();
        if (!moi || moi.etat === 'parti') return finir(t('ecran.table.confie'));
        if (moi.etat !== 'bataille') quitterLaBataille();
        if (arrivee && ecran === 'salon') ecran = moi.faction === undefined && moi.siege !== 0 ? 'factions' : 'table';
        else if (ecran === 'factions' && moi.faction !== choisie) ecran = 'table';
        rendre();
      },
      recevoirLaPartie(envoyee) {
        recevoirLaPartie(envoyee);
        if (envoyee.sorte === 'jet') demandes.joue();
        else demandes.oublier();
      },
      recevoirLaVue: ({ id, data }) => { if (reflet?.id === id) reflet.recevoir(data); },
      cloreLaPartie(id) {
        if (reflet?.id === id) return quitterLaBataille();
        if (sienne?.id !== id) return;
        sienne = { ...sienne, rendue: null, close: true };
        if (sienne.sorte !== 'jet') return rendre();
        demandes.oublier();
        sienne.session.fermer();
        sienne = null;
        montrerLaTable();
      },
      garderLeMonde: (recu) => garderLaCampagne(duGroupe.garde, jeu, recu),
    },
  });

  const enCours = () => garanti(bataille, 'bataille', 'bataille de l’hôte');
  const factions = () => factionsEnLigne(neutre.etat(), tableVue())['groupe.factions'];
  const factionDuSiege = (siege: number) => garanti(table?.places.find((p) => p.siege === siege)?.faction, String(siege), 'faction du siège');
  const bandeDuSiege = (siege: number) => garanti(bandes.get(factionDuSiege(siege)), String(siege), 'bande du siège');

  /** La table telle que ce joueur la voit : sa partie rendue y est donnée, même avant que l'hôte le dise. */
  const tableVue = (): TableVue => {
    const { places, coeur: regles, moment } = garanti(table, 'table', 'table du salon');
    const { mySeat, roomCode, hoteAbsent, connection, mode } = net();
    // Un joueur que l'hôte attend encore n'a pas de siège : sa place porte l'opposé de son participant.
    const aRevenir = [...bandes].flatMap(([faction, { participant }]): EtatDeLaTable['places'] =>
      (attendusEncore.has(participant) ? [{ siege: -participant, nom: courante.etat().participantsDeCampagne.find((p) => p.id === participant)!.nom, faction, etat: 'absent' }] : []));
    return {
      places: [...places, ...aRevenir].map((p) => (p.siege === mySeat && sienne?.rendue ? { ...p, etat: 'pret' } : p)), coeur: regles, moment, siege: mySeat, code: roomCode ?? '',
      chezLui: monde !== null ? chez?.sorte !== 'jet' : sienne !== null && (!sienne.close || maPlace()?.etat === 'pret'),
      aConfier: mode === 'hote' ? [...places, ...aRevenir].filter((p) => p.siege !== 0 && p.etat !== 'parti' && !finie(p.faction) && (p.etat === 'absent' || p.etat === 'attendu' || tropGrosses.has(p.siege))).map((p) => p.siege) : [],
      lien: mode !== 'invite' ? null : hoteAbsent ? t('coop.invite.attente.hoteAbsent') : connection === 'reconnexion' ? t('coop.invite.attente.reconnexion') : null,
    };
  };

  /** Les zones du salon : chaque geste à la partie neutre qui l'admet, sinon sans elle, chaque saisie à sa dernière valeur. */
  const duSalon = () => {
    const [sans, avec] = [null, neutre.etat()].map((etat) => zonesDuSalon(etat, ouverture, true)) as [ReturnType<typeof zonesDuSalon>, ReturnType<typeof zonesDuSalon>];
    return {
      ...sans,
      'salon.gestes': sans['salon.gestes'].map((g) => {
        const lu = avec['salon.gestes'].find((x) => x.id === g.id && x.refus === null) ?? g;
        return lu.type === 'formulaire' ? { ...lu, champs: lu.champs.map((c) => (c.type === 'saisieTexte' ? { ...c, valeur: c.nom === 'code' ? garde.code : garde.nom } : c)) } : lu;
      }),
    };
  };

  /** Dit à qui se bat ce que sa bataille attend : le lien, un joueur parti, une partie qui n'a pas pu lui parvenir. */
  const direLAttente = (montre: Reflet): void => {
    const { places, lien, aConfier } = tableVue();
    const texte = lien ?? (places.some((p) => p.etat === 'attendu') ? etatDeLaBataille(places) : tropGrosses.size ? avis : null);
    montre.attendre(texte === null ? null : { texte, aConfier: places.filter((p) => aConfier.includes(p.siege) && p.etat !== 'absent') });
  };

  function rendre(): void {
    if (reflet) return direLAttente(reflet);
    if (ecran === 'session') return;
    if (ecran === 'salon' || !table) return afficher({ type: 'salon', zones: duSalon(), refus: avis, aide: t('ecran.table.aideDeLHote') });
    const vue = tableVue();
    if (ecran === 'factions') {
      return afficher({ type: 'faction', decor, pressee: regardee, refus: avis, zones: factionsEnLigne(neutre.etat(), vue), retour: { id: 'table', libelle: t('ecran.table.retour'), refus: null } });
    }
    afficher({ type: 'table', decor, refus: avis, zones: zonesDeLaTable(neutre.etat(), vue), retour: { id: 'quitter', libelle: t('ecran.table.quitter'), refus: null } });
  }
  const montrerLaTable = (): void => {
    ecran = 'table';
    (monde ?? sienne?.session)?.cacher();
    salle.hidden = false;
    rendre();
  };
  /** Laisse l'écran à la session de ce joueur, ouverte à `quoi`, sous le `refus` de la table. */
  const montrerLaSession = (quoi: Parameters<Session['montrer']>[0] = null, refus: string | null = null): void => {
    avis = null;
    ecran = 'session';
    afficher({ type: 'repos', refus: null });
    salle.hidden = true;
    garanti(monde ?? sienne?.session, 'session', 'partie de ce joueur').montrer(quoi, refus);
  };

  /** Suit les écritures de la partie `partie`, qui porte le réseau : un siège qui change se sert et se redit, la
   *  session finie rend le salon. */
  const suivreLeReseau = (partie: typeof neutre): void => {
    desabonner?.();
    courante = partie;
    let tenu = partie.etat().net;
    desabonner = partie.abonner((etat) => {
      if (etat.net === tenu) return;
      const finie = tenu.mode !== 'local' && etat.net.mode === 'local';
      tenu = etat.net;
      queueMicrotask(() => {
        if (!desabonner || partie !== courante) return;
        if (finie) finir(avis ?? t('ecran.table.finie'));
        else if (monde) {
          bataille?.poserLeReseau(etat.net);
          suivreLeMonde();
        } else if (table) rendre();
      });
    });
  };

  /** Garde, au début de chaque semaine, le monde au repos (`mondeAuRepos`), et dit à chacun le garder à son tour. */
  const garderLeMonde = (): void => {
    if (!enCite || !monde || mondeDeLaSemaine?.semaine === semaineDuMonde() || !mondeAuRepos(courante)) return;
    mondeDeLaSemaine = { semaine: semaineDuMonde(), save: campagne.sauver(monde.partie, new Date().toISOString()) };
    gardiens.clear();
    garderLaCampagne(duGroupe.garde, jeu, { save: mondeDeLaSemaine.save, participant: 0 });
  };
  /** Rend à son participant chaque siège assis et lui envoie la partie que le monde attend de lui, puis redit la table ;
   *  une partie que le monde refuse se redemande au geste suivant. */
  const servir = (): void => {
    if (!monde || enService || !table) return;
    enService = true;
    try {
      garderLeMonde();
      for (const { siege, faction, etat } of table.places) {
        const bande = faction === undefined ? undefined : bandes.get(faction);
        if (siege === 0 && attendu(0, faction) === 'bataille') salon.envoyerLaPartie(0, 'bataille');
        if (siege === 0 || etat === 'absent' || etat === 'attendu' || etat === 'parti' || !bande) continue;
        if (net().participantParSiege[siege] !== bande.participant) courante.envoyer({ type: 'affecterLeParticipantAuSiege', args: [bande.participant, siege] });
        attendusEncore.delete(bande.participant);
        const cle = `${siege}/${bande.participant}`;
        if (mondeDeLaSemaine && !gardiens.has(cle)) {
          gardiens.add(cle);
          salon.donnerLeMonde(siege, { save: mondeDeLaSemaine.save, participant: bande.participant });
        }
        const sorte = attendu(siege, faction);
        if (chez?.siege === siege) chez.envoyee ||= salon.envoyerLaPartie(siege, chez.sorte) === null;
        else if (sorte && sorte !== 'fini') salon.envoyerLaPartie(siege, sorte);
      }
      salon.direLaTable();
    } finally {
      enService = false;
    }
  };
  /** Sert les sièges, puis, quand rien du monde n'est chez un autre siège, y envoie la fin que la semaine rendue lui vaut, ou
   *  résout le tour quand chacun a donné ses ordres : l'hôte sans semaine à jouer (`hoteFini`), dès qu'un autre joueur a donné
   *  les siens, et sans quitter la table. */
  const suivreLeMonde = (): void => {
    if (!monde || enService) return;
    if (chez && net().participantParSiege[chez.siege] === undefined) return suivre();
    servir();
    const semaine = semaineDuMonde();
    const fini = hoteFini(courante);
    const ordres = fini ? semaineOrdonnee(courante) : ordonnee === semaine;
    if (enCite && !chez && monde.finAilleurs()) monde.poursuivre();
    else if (enCite && !chez && ordres && resolue !== semaine && !siegesAttendus(courante).length && !attendusEncore.size) {
      resolue = semaine;
      if (!fini) montrerLaSession();
      monde.resoudre();
    }
    rendre();
  };

  /** La table vue de la session de l'hôte. */
  const tableDeLHote: TableDeLaSession = {
    sorte: null,
    montrer: montrerLaTable,
    fondee() {
      pretes.add(factionDuSiege(0));
      montrerLaTable();
      suivreLeMonde();
    },
    ordonnee() {
      ordonnee = semaineDuMonde();
      resolue = 0;
      montrerLaTable();
      suivreLeMonde();
    },
    jouee() {
      servir();
      if (!hoteFini(courante)) return;
      if (ecran === 'session') montrerLaTable();
      queueMicrotask(suivreLeMonde);
    },
    partagee: (affaire) => menerLaBataille(affaire),
    ailleurs(siege, sorte) {
      chez = { siege, sorte, envoyee: false };
      servir();
      montrerLaTable();
    },
  };
  /** Reprend le tour que l'affaire ou la fenêtre d'un autre siège retenait, après le coup `coup` qu'il y a joué. */
  const suivre = (coup?: CoupJoue): void => {
    if (!monde || !chez) return;
    const { siege } = chez;
    chez = null;
    const attend = ordonnee === semaineDuMonde() && resolue !== ordonnee;
    if (!hoteFini(courante) && !attend) montrerLaSession();
    monde.poursuivre(coup);
    const suite = chez as { siege: number; sorte: SorteDePartie } | null;
    if (suite?.siege !== siege || suite.sorte !== 'jet') salon.cloreLaFenetre(siege);
    suivreLeMonde();
  };
  /** Tient la bataille que des joueurs se livrent, chacun à son écran, puis en rend l'issue au monde, dont le tour reprend. */
  const menerLaBataille: NonNullable<TableDeLaSession['partagee']> = ({ derivee, recus, rendre: rendreAuMonde }) => {
    bataille = tenirLaBataille({
      derivee, recus, net: net(), changee: () => salon.diffuser(),
      finie: (issue) => queueMicrotask(() => {
        if (!monde || !bataille) return;
        bataille = null;
        for (const { siege } of garanti(table, 'table', 'table de la bataille').places) salon.cloreLaFenetre(siege);
        montrerLaSession();
        monde.poursuivre((function* () { return rendreAuMonde(yield* issue()); })());
        servir();
      }),
    });
    montrerLaTable();
    servir();
    rendre();
  };
  /** Retire l'écran de la bataille, close ou quittée, et rend la table. */
  function quitterLaBataille(): void {
    if (!reflet) return;
    reflet.fermer();
    reflet = null;
    montrerLaTable();
  }
  /** Ouvre l'écran de la bataille reçue, ou la remet où elle en est. */
  const ouvrirLaBataille = (envoyee: PartieEnvoyee): void => {
    if (reflet?.id === envoyee.id) return reflet.recevoir(envoyee.save.data as unknown as Record<string, unknown>);
    reflet?.fermer();
    montrerLaTable();
    const section = nouvelleSection();
    reflet = ouvrirLeReflet({
      campagne, jeu, envoyee, siege: net().mySeat, section, vie: AbortSignal.any([page, controle.signal]), stockage: duGroupe.garde, enScene: duGroupe.reglesEnScene, aLaTable,
      envoyer: (action, args) => (monde ? queueMicrotask(() => {
        const refus = jouerAuSiege(action, args, 0);
        if (refus !== undefined) reflet?.refuser(refus);
      }) : salon.jouerAuMonde(action, args)),
      reprendreLaCadence: () => queueMicrotask(() => bataille?.reprendreLaCadence()),
    });
    if (!reflet) {
      section.remove();
      return aviser(t('refus.partieIllisible'));
    }
    avis = null;
    ecran = 'session';
    afficher({ type: 'repos', refus: null });
    salle.hidden = true;
    rendre();
  };
  /** Rend au monde l'affaire `save` d'un invité, sur l'`issue` de sa rencontre, puis reprend le tour ; ou dit le refus. */
  const rendreLAffaire = (save: Sauvegarde, issue: PartieRendue['issue']): string | null => {
    const lue = relireLaPartie(save, jeu);
    if (!lue) return t('refus.partieIllisible');
    try {
      const coup = garanti(monde, 'monde', 'monde de l’hôte').rendreLAffaire(lue, issue);
      queueMicrotask(() => suivre(coup));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };
  /** Joue le geste d'un siège dans la bataille où il se bat, ou au monde dans la fenêtre qu'il tient, dont le tour reprend ; ou
   *  dit le refus. */
  const jouerAuSiege = (action: string, args: unknown[], siege: number): string | undefined => {
    if (bataille) {
      const refus = bataille.jouer(siege, action, args);
      if (refus !== null) return refus;
      salon.diffuser(siege);
      return;
    }
    if (!monde || chez?.siege !== siege) return;
    const { partie: { partie }, auSiege } = monde;
    const coups: CoupJoue[] = [];
    const refus = jouerLIntentionRecue({ etat: partie.etat, envoyer: (lue) => {
      const coup = auSiege(siege, lue.type, lue.args);
      coups.push(coup);
      return coup.resultats.find((r) => r.refus) ?? coup.resultats[0];
    } }, action, args, siege);
    if (refus === undefined) queueMicrotask(() => suivre(coups[0]));
    return refus;
  };
  /** Rouvre en hôte le monde `reprise`, ce joueur au participant local (`mondeOuvertPar`), chaque autre joueur attendu à sa
   *  bande. */
  const rouvrirLeMonde = ({ save, participant }: MondeGarde): void => {
    const reseauDuSalon = net();
    const session = duGroupe.enLigne(nouvelleSection(), { reprise: mondeDuParticipant(campagne, save, participant) }, tableDeLHote);
    const { partie } = session.partie;
    partie.etat().poserLeReseau(reseauDuSalon);
    coeur = coeurDuMonde(partie);
    enCite = true;
    monde = session;
    suivreLeReseau(partie);
    for (const [faction, bande] of bandesReprises(partie)) {
      bandes.set(faction, bande);
      if (bande.participant === 0) salon.choisirLaFaction(faction);
      else attendusEncore.add(bande.participant);
    }
    montrerLaTable();
    suivreLeMonde();
  };
  /** Ouvre le monde, chaque bande des factions choisies à son joueur, la sienne à l'hôte. */
  const ouvrirLeMonde = (): void => {
    const { places } = garanti(table, 'table', 'table du salon');
    const reseauDuSalon = net();
    const session = duGroupe.enLigne(nouvelleSection(), { graine: graine(), coeur, factions: places.map((p) => garanti(p.faction, p.nom, 'faction du joueur')) }, tableDeLHote);
    const { partie } = session.partie;
    partie.etat().poserLeReseau(reseauDuSalon);
    for (const { siege, faction } of places) bandes.set(faction!, donnerLaBande(partie, faction!, siege));
    monde = session;
    suivreLeReseau(partie);
    montrerLaSession();
    suivreLeMonde();
  };

  /** Ouvre la bataille reçue ; chez un invité, la partie reçue, à la copie gardée si c'est la même ; celle déjà ouverte se poursuit, ou se rend de
   *  nouveau si l'hôte ne l'a pas reçue. */
  function recevoirLaPartie(envoyee: PartieEnvoyee): void {
    const { id, sorte, save } = envoyee;
    if (sorte === 'bataille') return ouvrirLaBataille(envoyee);
    if (sienne?.id === id) {
      if (sienne.rendue) salon.rendreLaPartie({ id, ...sienne.rendue });
      return;
    }
    const copie = garde.id === id && garde.save ? relireLaPartie(garde.save, jeu) : null;
    const reprise = copie ?? relireLaPartie(save, jeu);
    if (reprise === null) {
      avis = t('refus.partieIllisible');
      return rendre();
    }
    sienne?.session.fermer();
    sienne = null;
    const rendreLaMienne = (o?: PartieDeLHote, issue?: PartieRendue['issue']): void => {
      const { session } = garanti(sienne, 'sienne', 'partie de l’invité');
      const rendue = { save: campagne.sauver(o ?? session.partie, new Date().toISOString()), issue };
      o?.partie.fermer();
      sienne = { id, sorte, session, rendue, close: false };
      montrerLaTable();
      salon.rendreLaPartie({ id, ...rendue });
    };
    const session = duGroupe.enLigne(nouvelleSection(), { reprise }, {
      sorte,
      montrer: montrerLaTable,
      fondee: () => rendreLaMienne(),
      ordonnee: () => rendreLaMienne(),
      rendue: rendreLaMienne,
      jouee: (o: PartieDeLHote) => garder({ id, save: campagne.sauver(o, new Date().toISOString()) }),
    });
    if (sorte === 'jet') {
      // Le reflet du monde : rien ne s'y joue tout seul, ses gestes partent à l'hôte.
      const { etat } = session.partie.partie;
      etat().poserLeReseau({ ...etat().net, mode: 'invite' });
      etat().transmettreLesIntentions(demandes.demander);
    }
    sienne = { id, sorte, session, rendue: null, close: false };
    montrerLaSession();
  }

  /** Quitte le salon ; oublie la table et ce qui s'y jouait. */
  const oublier = (): void => {
    desabonner?.();
    desabonner = null;
    salon.quitter(courante.etat);
    bataille?.fermer();
    reflet?.fermer();
    [bataille, reflet] = [null, null];
    (monde ?? sienne?.session)?.fermer();
    [monde, sienne, table, courante, avis, enCite, ordonnee, resolue, coeur, regardee, chez, mondeDeLaSemaine] = [null, null, null, neutre, null, false, 0, 0, coeurDuMonde(neutre), undefined, null, null];
    attendusEncore.clear();
    gardiens.clear();
    bandes.clear();
    pretes.clear();
    tropGrosses.clear();
  };
  /** La session a fini : le salon, et ce qui l'a finie. */
  function finir(texte: string): void {
    oublier();
    ouverture = { echec: texte };
    ecran = 'salon';
    salle.hidden = false;
    rendre();
  }
  /** Quitte la partie en ligne pour l'écran titre. */
  const quitter = (): void => {
    oublier();
    afficher({ type: 'repos', refus: null });
    neutre.fermer();
    controle.abort();
    retour();
  };

  const aviser = (texte: string): void => {
    avis = texte;
    rendre();
  };
  /** Ouvre le salon par le geste `geste`, en cours jusqu'à ce que la table se dise ; ce qui l'en empêche se dit au salon. */
  const ouvrirLeSalon = (geste: Extract<GesteDuSalon, { nom: string }>): void => {
    garder({ nom: geste.nom, ...(geste.sorte === 'rejoindre' ? { code: geste.code.trim().toUpperCase() } : {}) });
    const enCours: OuvertureDuSalon = { enCours: geste.sorte };
    ouverture = enCours;
    suivreLeReseau(neutre);
    rendre();
    const get = () => courante.etat();
    void (geste.sorte === 'heberger' ? salon.heberger(get, jouerAuSiege, geste.nom, aviser)
      : salon.rejoindre(get, () => {}, geste.code, geste.nom, aviser, (texte) => {
        if (reflet) return reflet.refuser(texte);
        if (!sienne || (!sienne.rendue && sienne.sorte !== 'jet')) return aviser(texte);
        demandes.oublier();
        sienne.rendue = null;
        // Une affaire refusée se rejoue du début, au geste du joueur (`reprendre`) : son refus se lit à la table.
        if (sienne.sorte === 'affaire') return aviser(texte);
        montrerLaSession(null, texte);
      })).then((issue) => {
      if (ouverture !== enCours) return;
      if (issue !== null) ouverture = { echec: issue };
      else {
        garder({ code: net().roomCode ?? '' });
        if (reprise && geste.sorte === 'heberger') return rouvrirLeMonde(reprise);
      }
      rendre();
    });
  };

  const aLaTable = ({ table: geste, siege }: Extract<Jeu, { table: unknown }>): void => {
    switch (geste) {
      case 'factions': ecran = 'factions'; return rendre();
      case 'fonder': return ouvrirLeMonde();
      case 'reprendre':
        montrerLaSession();
        if (sienne?.sorte === 'affaire') sienne.session.poursuivre();
        return;
      case 'retoucher':
        if (!monde) return void salon.choisirLaFaction(factionDuSiege(net().mySeat));
        pretes.delete(factionDuSiege(0));
        montrerLaSession();
        return servir();
      case 'entrer':
        enCite = true;
        montrerLaSession();
        return garanti(monde, 'monde', 'monde de l’hôte').entrer();
      case 'carte': case 'bande': return montrerLaSession(geste);
      case 'confier':
        if (attendusEncore.delete(-siege!)) return suivreLeMonde();
        tropGrosses.delete(garanti(siege, 'siege', 'siège confié'));
        return salon.fermerLeSiege(siege!);
    }
  };
  brancher((jeuPresse) => {
    avis = null;
    if ('table' in jeuPresse) return aLaTable(jeuPresse);
    if ('coeur' in jeuPresse) {
      coeur = jeuPresse.coeur;
      return salon.direLaTable();
    }
    if ('faction' in jeuPresse) {
      if (maPlace()?.faction === jeuPresse.faction) return montrerLaTable();
      const refus = salon.choisirLaFaction(jeuPresse.faction);
      return refus === null ? undefined : aviser(refus);
    }
    if ('salon' in jeuPresse && jeuPresse.salon === false) return quitter();
    const geste = lireUnGesteDuSalon(duSalon(), jeuPresse);
    if (geste.sorte === 'quitter') {
      oublier();
      ouverture = null;
      return rendre();
    }
    if (geste.sorte !== 'siege') ouvrirLeSalon(geste);
  });
  salle.addEventListener('click', (e) => {
    const cible = e.target as Element;
    if (cible.closest('[data-geste="quitter"]')) return quitter();
    if (cible.closest('[data-geste="table"]')) return montrerLaTable();
    const ecu = cible.closest<HTMLElement>('.rang-des-ecus [data-a="presse"]');
    if (!ecu) return;
    regardee = ecu.dataset.id;
    rendre();
  });
  rendre();
}
