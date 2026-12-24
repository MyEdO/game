/**
 * LA PARTIE EN LIGNE D'UNE CAMPAGNE À BANDES (MyEdO/game#5325), chaque joueur sur son propre écran : le salon, la faction de
 * chacun, la fondation des bandes, la semaine et son attente. L'hôte ouvre le monde, seul à le tenir, quand chacun a sa
 * faction ; il joue sa bande dessus, envoie à chaque siège la partie de la sienne et résout le tour quand tous ont donné
 * leurs ordres. L'invité joue la partie qu'il reçoit, gardée au stockage de sa session, et la rend. Les écrans de la table
 * se lisent à une partie neutre, sans joueur : aucun ne sait rien de la bande d'un autre.
 */
import { t } from '../../src/i18n';
import { bandeAuMonde, coeurDuMonde, donnerLaBande, partieDeLaBande, refusDeRendre, siegesAttendus, type BandeDuMonde } from '../../src/hote/bandesEnLigne';
import type { Jeu } from '../../src/hote/elements';
import type { EtatDeLaTable, PartieEnvoyee, SorteDePartie } from '../../src/hote/coop/protocol';
import { creerLeSalon, type PortsDuSalon } from '../../src/hote/coop/salon';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { lireUnGesteDuSalon, zonesDuSalon, type GesteDuSalon, type OuvertureDuSalon } from '../../src/hote/salon';
import { relireLaPartie, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { factionsEnLigne, zonesDeLaTable, type TableVue } from '../../src/hote/table';
import { enListe } from '../../src/lib/enListe';
import { garanti } from '../../src/lib/garanti';
import { ecrireLeTexte, lireDictionnaire } from '../../src/lib/stockage';
import type { joueurDeCampagne, TableDeLaSession } from './joueurDeCampagne';
import { dessinsDeLaPage, type installerLaPage } from './page';
import { monterLaGestion } from './pageDeGestion';

/** Ce que la page demande au navigateur pour le salon. */
export type ReseauDeLaPage = Omit<PortsDuSalon, 'abonner' | 'bandes'>;

type Sauvegarde = PartieEnvoyee['save'];
type Session = ReturnType<ReturnType<typeof joueurDeCampagne>['enLigne']>;
/** La partie en ligne de la campagne `campagne`, sous `salle`, l'élément de la page qui la montre ; `duGroupe` y ouvre la
 *  session de chaque joueur, sous une section que `nouvelleSection` ajoute. Rend l'écran titre par `retour`. */
export function partieEnLigne({ campagne, jeu, duGroupe, reseau, poser, graine, decor, salle, nouvelleSection, retour }: {
  campagne: PartieDeCampagne; jeu: JeuQuiRelitSesSauvegardes; duGroupe: ReturnType<typeof joueurDeCampagne>; reseau: ReseauDeLaPage;
  poser: ReturnType<typeof installerLaPage>; graine: () => number; decor: readonly string[]; salle: HTMLElement; nouvelleSection: () => HTMLElement; retour: () => void;
}): void {
  const neutre = campagne.ouvrir(graine(), undefined, []).partie;
  const { afficher, brancher } = monterLaGestion(salle, dessinsDeLaPage(neutre.etat), poser);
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
  // Ce que joue ce joueur : chez l'hôte, sa bande au monde ; chez un invité, la partie reçue, `rendue` une fois rendue.
  let monde: Session | null = null;
  let sienne: { id: string; session: Session; rendue: Sauvegarde | null } | null = null;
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

  const net = () => courante.etat().net;
  const semaineDuMonde = () => garanti(courante.etat().tourDeCampagne, 'tourDeCampagne', 'tour du monde').numero;
  const maPlace = () => table?.places.find((p) => p.siege === net().mySeat);

  /** Ce que le monde attend du siège `siege`, qui tient la faction `faction`. */
  const attendu = (siege: number, faction: string): SorteDePartie | null => {
    if (!monde) return null;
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
        const libres = [...bandes.keys()].filter((f) => !places.some((p) => p.faction === f && p.siege !== siege && p.etat !== 'parti'));
        if (!libres.includes(faction)) {
          const noms = libres.map((f) => factions().find((x) => x.id === `faction/${f}`)!.nom);
          return noms.length ? t('ecran.table.factionSansJoueur', { factions: enListe(noms) }) : t('ecran.table.factionSansJoueur.aucune');
        }
        if (!enCite) pretes.delete(faction);
        return null;
      },
      attendu,
      dit: () => ({ coeur, moment: !monde ? 'factions' : enCite ? semaineDuMonde() : 'fondation' }),
      envoyer: (siege) => partieDeLaBande(courante, bandeDuSiege(siege)),
      rendre(siege, sorte, { save }) {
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
        if (arrivee && ecran === 'salon') ecran = moi.faction === undefined && moi.siege !== 0 ? 'factions' : 'table';
        else if (ecran === 'factions' && moi.faction !== choisie) ecran = 'table';
        rendre();
      },
      recevoirLaPartie,
      cloreLaPartie(id) {
        if (sienne?.id === id) sienne.rendue = null;
        rendre();
      },
    },
  });

  const factions = () => factionsEnLigne(neutre.etat(), tableVue())['groupe.factions'];
  const factionDuSiege = (siege: number) => garanti(table?.places.find((p) => p.siege === siege)?.faction, String(siege), 'faction du siège');
  const bandeDuSiege = (siege: number) => garanti(bandes.get(factionDuSiege(siege)), String(siege), 'bande du siège');

  /** La table telle que ce joueur la voit : sa partie rendue y est donnée, même avant que l'hôte le dise. */
  const tableVue = (): TableVue => {
    const { places, coeur: regles, moment } = garanti(table, 'table', 'table du salon');
    const { mySeat, roomCode, hoteAbsent, connection, mode } = net();
    return {
      places: places.map((p) => (p.siege === mySeat && sienne?.rendue ? { ...p, etat: 'pret' } : p)), coeur: regles, moment, siege: mySeat, code: roomCode ?? '',
      chezLui: monde !== null || sienne !== null,
      aConfier: mode === 'hote' ? places.filter((p) => p.siege !== 0 && p.etat !== 'parti' && (p.etat === 'absent' || tropGrosses.has(p.siege))).map((p) => p.siege) : [],
      lien: mode !== 'invite' ? null : hoteAbsent ? t('coop.invite.attente.hoteAbsent') : connection === 'reconnexion' ? t('coop.invite.attente.reconnexion') : null,
    };
  };

  /** Les zones du salon : héberger se lit à la partie neutre, rejoindre sans elle, chaque saisie à sa dernière valeur. */
  const duSalon = () => {
    const [sans, avec] = [null, neutre.etat()].map((etat) => zonesDuSalon(etat, ouverture, true)) as [ReturnType<typeof zonesDuSalon>, ReturnType<typeof zonesDuSalon>];
    return {
      ...sans,
      'salon.gestes': sans['salon.gestes'].map((g) => {
        const lu = g.id === 'heberger' ? avec['salon.gestes'].find((x) => x.id === g.id)! : g;
        return lu.type === 'formulaire' ? { ...lu, champs: lu.champs.map((c) => (c.type === 'saisieTexte' ? { ...c, valeur: c.nom === 'code' ? garde.code : garde.nom } : c)) } : lu;
      }),
    };
  };

  function rendre(): void {
    if (ecran === 'session') return;
    if (ecran === 'salon' || !table) return afficher({ type: 'salon', zones: duSalon(), refus: avis, aide: t('ecran.table.aideDeLHote') });
    const vue = tableVue();
    if (ecran === 'factions') {
      return afficher({ type: 'fondation', gabarit: 'faction', decor, pressee: regardee, refus: avis, zones: factionsEnLigne(neutre.etat(), vue), retour: { id: 'table', libelle: t('ecran.table.retour'), refus: null } });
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
        else if (monde) suivreLeMonde();
        else if (table) rendre();
      });
    });
  };

  /** Rend à son participant chaque siège assis et lui envoie la partie que le monde attend de lui, puis redit la table ;
   *  une partie que le monde refuse se redemande au geste suivant. */
  const servir = (): void => {
    if (!monde || enService || !table) return;
    enService = true;
    try {
      for (const { siege, faction, etat } of table.places) {
        const bande = faction === undefined ? undefined : bandes.get(faction);
        if (siege === 0 || etat === 'absent' || etat === 'parti' || !bande || !bandeAuMonde(courante, bande)) continue;
        if (net().participantParSiege[siege] !== bande.participant) courante.envoyer({ type: 'affecterLeParticipantAuSiege', args: [bande.participant, siege] });
        const sorte = attendu(siege, faction!);
        if (sorte) salon.envoyerLaPartie(siege, sorte);
      }
      salon.direLaTable();
    } finally {
      enService = false;
    }
  };
  /** Sert les sièges, puis résout le tour quand chacun a donné ses ordres. */
  const suivreLeMonde = (): void => {
    if (!monde || enService) return;
    servir();
    const semaine = semaineDuMonde();
    if (enCite && ordonnee === semaine && resolue !== semaine && !siegesAttendus(courante).length) {
      resolue = semaine;
      montrerLaSession();
      monde.resoudre();
    }
    rendre();
  };

  /** La table vue de la session de l'hôte. */
  const tableDeLHote: TableDeLaSession = {
    semaine: false,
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
    jouee: servir,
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

  /** INVITÉ : ouvre la partie reçue, à la copie gardée si c'est la même ; celle déjà ouverte se poursuit, ou se rend de
   *  nouveau si l'hôte ne l'a pas reçue. */
  function recevoirLaPartie({ id, sorte, save }: PartieEnvoyee): void {
    if (sienne?.id === id) {
      if (sienne.rendue) salon.rendreLaPartie({ id, save: sienne.rendue });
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
    const rendreLaMienne = (): void => {
      const { session } = garanti(sienne, 'sienne', 'partie de l’invité');
      const jouee = campagne.sauver(session.partie, new Date().toISOString());
      sienne = { id, session, rendue: jouee };
      montrerLaTable();
      salon.rendreLaPartie({ id, save: jouee });
    };
    const session = duGroupe.enLigne(nouvelleSection(), { reprise }, {
      semaine: sorte === 'semaine',
      montrer: montrerLaTable,
      fondee: rendreLaMienne,
      ordonnee: rendreLaMienne,
      jouee: (o: PartieDeLHote) => garder({ id, save: campagne.sauver(o, new Date().toISOString()) }),
    });
    sienne = { id, session, rendue: null };
    montrerLaSession();
  }

  /** Quitte le salon ; oublie la table et ce qui s'y jouait. */
  const oublier = (): void => {
    desabonner?.();
    desabonner = null;
    salon.quitter(courante.etat);
    (monde ?? sienne?.session)?.fermer();
    [monde, sienne, table, courante, avis, enCite, ordonnee, resolue, coeur, regardee] = [null, null, null, neutre, null, false, 0, 0, coeurDuMonde(neutre), undefined];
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
    void (geste.sorte === 'heberger' ? salon.heberger(get, () => {}, geste.nom, aviser)
      : salon.rejoindre(get, () => {}, geste.code, geste.nom, aviser, (texte) => {
        if (!sienne?.rendue) return aviser(texte);
        sienne.rendue = null;
        montrerLaSession(null, texte);
      })).then((issue) => {
      if (ouverture !== enCours) return;
      if (issue !== null) ouverture = { echec: issue };
      else garder({ code: net().roomCode ?? '' });
      rendre();
    });
  };

  const aLaTable = ({ table: geste, siege }: Extract<Jeu, { table: unknown }>): void => {
    switch (geste) {
      case 'factions': ecran = 'factions'; return rendre();
      case 'fonder': return ouvrirLeMonde();
      case 'reprendre': return montrerLaSession();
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
