/** La partie distincte d'un groupe sur la carte initiale d'une campagne : son groupe qui se fonde, puis son tour. */
import {
  coeurDeLaPartie,
  compagnieParId,
  creationDuSiege,
  effectifDeLaCompagnie,
  apercuDeLEngagement,
  engagementDeLaRecrue,
  entreeDe,
  estFrancTireur,
  fabriqueLocale,
  flowFromEffects,
  fxDuLieu,
  hashSeed,
  intentionDAffectationAuPatron,
  lieuDuGroupe,
  membresDeLaCompagnieDuGroupe,
  meteoDuLieu,
  MINUTES_PER_DAY,
  PARTICIPANT_LOCAL,
  partieEnCours,
  refusDeLancer,
  refusDePrendreLOffre,
  refusDeRecruter,
  type Catalogue,
  type Coeur,
  type Combatant,
  type EntreeDeLEngagement,
  type FxDuLieu,
  type HerosEngage,
  type Jeu as Partie,
  type SaveGame,
  type MeteoDuLieu,
  fenetreDuJeu,
  gesteDeResoudreLeTour,
  joueursDeLaRencontre,
  rencontreAuxDesDuMonde,
  ordresDuSiege,
  siegeDe,
  siegesDeLaRencontre,
  compagniesDe,
  refusDeLaRencontreDistante,
  surfaceDesEtapes,
  employeurDuGroupe,
  groupeSansBande,
  humanizeRefus,
  siegeDuParticipant,
  termeDUneBande,
  VERBE_DE_SORTIE,
  VERBE_DE_VALIDATION,
  type FenetreDuJeu,
  type Intention,
} from '../noyau/index';
import type { IdDeLieu } from '../lib/idDeLieu';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bouton, type Jeu, type PanneauDeLHote } from './elements';
import { chefPretALaTete, zonesDeLaFondation, type ZonesDeLaFondation } from './fondation';
import { jouerLAppel } from './geste';
import { jouerLeJeu, jouerLeResultat, lignesSuivantes, resultatParReprise, type CoupJoue, type PartieDeLHote } from './jouerLeJeu';
import type { OffreDuRepaire, PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus, rencontreParReprise, type IssueDeRencontre, type RencontreClose } from './rencontre';
import { sauvegardable } from './sauvegardes';
import { redigerLEntree } from './journal';
import { NOM_DE_VERBE } from './verbes.generated';
import { affaireEnAttente, ouvrirLaRencontre, rencontreDuMonde, rendreLeRapport } from './tour';

/** Une affaire du tour ouverte dans sa partie dérivée, et les résultats de son ouverture : une rencontre, et les
 *  sièges présents qui s'y battent (`joueurs`), ou la visite du site `visite`. MyEdO/game#7024 ; MyEdO/game#6358 */
export type AffaireOuverte = { derivee: PartieDeLHote; recus: CoupJoue['resultats'] } & (
  | { visite: null; joueurs: readonly number[]; rendre(issue: IssueDeRencontre['issue'], panneau: PanneauDeLHote): CoupJoue }
  | { visite: IdDeLieu; rendre(panneau: PanneauDeLHote): CoupJoue }
);

/** Le groupe à la table `o` : le nom du lieu où il se tient (`ici`, absent en route), et la compagnie qui l'emploie. */
export function groupeALaTable(o: PartieDeLHote) {
  const s = o.partie.etat();
  return { ici: lieuDuGroupe(s)?.label, employeur: employeurDuGroupe(s) };
}

/** Lie au chef de la compagnie `compagnie` de `o`, son premier membre vivant sans patron, chacun de ses autres membres
 *  vivants sans patron (`affecterAuPatron`) ; rend ce que chaque lien joue. MyEdO/game#5201 § 1 */
export function lierAuChef(o: PartieDeLHote, compagnie: Partie['compagnieDuGroupe'], panneau: PanneauDeLHote): CoupJoue[] {
  const [chef, ...suivants] = effectifDeLaCompagnie(o.partie.etat(), compagnie).filter((h) => h.patron === undefined && !h.dead);
  return chef ? suivants.map((h) => jouerLeJeu(o, intentionDAffectationAuPatron(h.id, chef.id), panneau)) : [];
}

/** Les options d'un membre levé dans la compagnie `compagnie` de `o` : à gages quand elle a déjà son chef. */
export const optionsDuMembre = (o: PartieDeLHote, compagnie: Partie['compagnieDuGroupe']): Extract<EntreeDeLEngagement, { compagnie: string }>['options'] =>
  (effectifDeLaCompagnie(o.partie.etat(), compagnie).some((h) => h.patron === undefined && !h.dead) ? { aGages: true } : {});

/** La fenêtre `f` montre-t-elle la fin d'une bande : son récap, ou son anéantissement. */
const estUneFin = (f: FenetreDuJeu): boolean => f.cle === 'finDeChapitre' || f.cle === 'aneantissement';
/** Le geste qui clôt la fin d'une bande que montre la fenêtre `f` ; `null` hors d'elle. */
const fermerLaFin = (f: FenetreDuJeu): Intention | null =>
  (estUneFin(f) ? { type: f.cle === 'aneantissement' ? VERBE_DE_SORTIE : VERBE_DE_VALIDATION, args: [f.cle] } as Intention : null);

/** Un chef prêt à mener la compagnie : ce qui l'engage, et le héros qu'il sera, sous l'id que l'écran lui donne. */
interface ChefPret { engagement: HerosEngage; heros: Combatant }

/** Combien de chefs prêts une compagnie sans membre se voit offrir. Valeur d'adaptation MyEdO/game#5215 */
const CHEFS_PRETS = 3;

/** Les chefs prêts de la compagnie du groupe de `o` : `CHEFS_PRETS` recrues de l'offre `recrues` de son lieu, hors les francs-tireurs, un de chaque
 *  métier avant un second du même, chacun de la graine de la partie et de son rang ; aucun hors du lieu qui la porte.
 *  MyEdO/game#5215 */
function chefsPrets(o: PartieDeLHote, recrues: OffreDuRepaire): ChefPret[] {
  const s = o.partie.etat();
  const flow = lieuDuGroupe(s)?.services?.find((x) => x.id === recrues.etablissement)?.offres?.find((x) => x.id === recrues.offre)?.flow;
  const profil = flow?.kind === 'effet' && flow.effet.type === 'offrirDesRecrues' ? s.profilsDeCompagnie[flow.effet.profil] : undefined;
  const liste = (profil?.recrues ?? []).filter((r) => !estFrancTireur(r, s.catalogue));
  const metier = (r: (typeof liste)[number]) => ('fiche' in r ? r.fiche.ref : r.carriere);
  const premier = (r: (typeof liste)[number], i: number) => liste.findIndex((x) => metier(x) === metier(r)) === i;
  return [...liste.filter(premier), ...liste.filter((r, i) => !premier(r, i))].slice(0, CHEFS_PRETS).flatMap((r) => {
    const graine = hashSeed(`chef/${s.suiteDesBrouillons.graine}/${liste.indexOf(r)}`);
    const engagement = o.partie.leverUneRecrue(() => engagementDeLaRecrue(o.partie, s, r, graine, compagnieParId(s, s.compagnieDuGroupe)?.faction));
    return engagement ? [{ engagement, heros: { ...apercuDeLEngagement(engagement, s, fabriqueLocale(`chef-${liste.indexOf(r)}`)), id: `chef-pret/${liste.indexOf(r)}` } }] : [];
  });
}

/** Les verbes qui changent l'effectif de la compagnie qui se fonde : engager, recruter, renvoyer. #6048 */
const VERBES_DE_L_EFFECTIF: ReadonlySet<string> = new Set([NOM_DE_VERBE.renvoyerLeHeros, NOM_DE_VERBE.changerDeCompagnie, NOM_DE_VERBE.recruterLeHeros]);

/** Le début d'une partie joueur : le lieu d'où elle part (`depart`, absent : celui de la compagnie de sa faction), et la
 *  sauvegarde qu'elle reprend, ou la graine, le cœur de règles et les factions à des joueurs d'une partie neuve, la sienne
 *  en tête. */
export type DebutDePartie = { depart?: string } & (
  | { reprise: ReturnType<PartieDeCampagne['sauver']> }
  | { reprise?: undefined; graine: number; coeur?: Coeur; factions?: readonly string[] }
);

export function ouvrirLaPartieJoueur(campagne: PartieDeCampagne, debut: DebutDePartie) {
  const ouverte = debut.reprise ? campagne.recharger(debut.reprise) : campagne.ouvrir(debut.graine, debut.coeur, debut.factions);
  const o: PartieDeLHote = { ...ouverte, lignes: 0, jour: null };
  // Comme au premier tour de la carte, solder les jets des compagnies initiales avant tout recrutement.
  if (!debut.reprise) jouerLesGestesAttendus(o, [], {}, () => null);
  const etat = o.partie.etat;
  const { depart } = debut;
  /** Le participant dont la fenêtre `f` du monde montre la fin (`termeDUneBande`), autre que celui de cette partie ; `null`
   *  sinon. MyEdO/game#5325 */
  const finDUnAutre = (f: FenetreDuJeu | null): number | null => {
    const terme = f && estUneFin(f) ? termeDUneBande(etat()) : undefined;
    return terme && terme.bande.participant !== PARTICIPANT_LOCAL ? terme.bande.participant : null;
  };
  /** Personne ne joue la fenêtre `f` du monde : la fin d'un joueur sans siège, l'étape de cascade qu'aucun siège ne surface
   *  (`surfaceDesEtapes`), et, d'un groupe sans bande (`groupeSansBande`), celle qu'aucun autre siège ne tient. */
  const sansPersonne = (t: PartieDeLHote, f: FenetreDuJeu): boolean => {
    const s = t.partie.etat(), fin = finDUnAutre(f);
    if (fin !== null) return siegeDuParticipant(s.net, fin) === undefined;
    return f.cle === 'cascade' && (surfaceDesEtapes(t.partie.etat, f.etape ? [f.etape] : s.pendingCascade!.participants) === 'I' || (groupeSansBande(s) && siegeDeLaFenetre() === null));
  };
  /** Le siège d'un autre joueur qui lit la fin de sa bande, présent ou en reconnexion, ou le siège présent d'un autre joueur qui tient seul la fenêtre ouverte au monde, hors combat : celui de son porteur, de
   *  chaque rangée d'une étape à rangées, au bilan de chaque étape qui a un porteur ; `null` sinon. MyEdO/game#6356 */
  const siegeDeLaFenetre = (): number | null => {
    const s = etat(), f = s.battle ? null : fenetreDuJeu(s);
    if (!f) return null;
    const fin = finDUnAutre(f);
    if (fin !== null) return siegeDuParticipant(s.net, fin) ?? null;
    const porteurs = (f.etape ? [f.etape] : f.cle === 'cascade' ? s.pendingCascade!.participants : [])
      .flatMap((etape) => etape.participants?.map((r) => r.id) ?? (etape.actorId === undefined && !f.etape ? [] : [etape.actorId]));
    const sieges = new Set((porteurs.length ? porteurs : [f.proprietaire]).map((id) => siegeDe(s, id)));
    const [siege] = sieges;
    return sieges.has(s.net.mySeat) || s.net.presence[siege] === 'absent' ? null : siege;
  };
  /** Entre dans la scène du lieu de départ ; rend l'entrée. */
  const entrer = (poser: (coup: CoupJoue) => void): CoupJoue => {
    const { scene: { id: entreeDuLieu } } = origine();
    const scene = etat().campaignDoc!.scenes.find((x) => x.id === entreeDuLieu)!;
    const entree = jouerLeResultat(o, o.partie.entrer({ scene }), null);
    poser(entree);
    return entree;
  };
  const origine = () => garanti(depart === undefined ? lieuDuGroupe(etat()) : etat().worldMap!.places.find((x) => x.id === depart), depart ?? 'groupe', 'lieu de départ');
  const aUnPatron = () => etat().successionDuPatron !== null;
  let prets: ChefPret[] | undefined;
  let ciel: { catalogue: Catalogue; meteo: MeteoDuLieu; instant: { minute: number; fx: FxDuLieu; libelle?: string } } | undefined;
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }), panneau);
  /** La rencontre en attente, aux dés du monde, que personne ne voit : ses pas non relevés, elle cède à chaque reprise
   *  (`rencontreParReprise`), puis rend le coup du monde. MyEdO/game#7689 */
  function* rencontreSansJoueur(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
    const { resultat } = yield* rencontreDuMonde(o, campagne.contenu, (derivee, recus) => rencontreParReprise(derivee, recus, { choisir: choisirSansJoueur }));
    return yield* resultatParReprise(o, resultat, panneau);
  }
  return {
    o,
    depart: () => origine().label,
    /** La faction de la compagnie du groupe, ou `null` tant qu'elle reste à choisir ; `undefined` : le départ est fixe. */
    faction: () => (depart === undefined ? compagnieParId(etat(), etat().compagnieDuGroupe)?.faction ?? null : undefined),
    /** Le cœur de règles de la partie. */
    coeur: () => coeurDeLaPartie(etat().catalogue),
    /** Où en est le groupe : sans aucun membre, sa compagnie qui se fonde, ou entré dans sa campagne (`partieEnCours`).
     *  MyEdO/game#5215 */
    avancement: () => (partieEnCours(etat()) ? 'enCampagne' : membresDeLaCompagnieDuGroupe(etat()).length ? 'fondation' : 'sansMembre'),
    lieu: () => lieuDuGroupe(etat())?.id,
    climat() {
      const jeu = etat(), meteo = meteoDuLieu(jeu);
      const minute = jeu.gameTime % MINUTES_PER_DAY;
      if (!ciel || ciel.catalogue !== jeu.catalogue || ciel.meteo.temps !== meteo.temps || ciel.meteo.visibilite !== meteo.visibilite) {
        const fx = fxDuLieu(meteo, jeu.catalogue);
        const temps = entreeDe('weatherConditions', meteo.temps, jeu.catalogue)?.label;
        const visibilite = jeu.catalogue['sea-weather.json']?.visibilites.find((v) => v.id === meteo.visibilite)?.label;
        const libelle = [temps, visibilite].filter(Boolean).join(' · ') || undefined;
        ciel = { catalogue: jeu.catalogue, meteo, instant: { minute, fx, libelle } };
      } else if (ciel.instant.minute !== minute) ciel.instant = { ...ciel.instant, minute };
      return ciel.instant;
    },
    /** Pourquoi la partie ne commence pas : le groupe ne se lance pas (`refusDeLancer`), ou une fin perdue de la campagne
     *  l'attend déjà (`Jeu.finsTenues`). MyEdO/game#5215 */
    refusDuDepart(): string | null {
      const s = etat(), tenues = s.finsTenues[PARTICIPANT_LOCAL] ?? {};
      const fin = s.campaignNarratif?.clotures?.find((c) => c.perdue && c.id in tenues);
      return humanizeRefus(refusDeLancer(s), s.catalogue) ?? (fin ? t('ecran.groupe.depart.refus', { raison: fin.sousTitre?.texte ?? fin.titre }) : null);
    },
    /** Le chef prêt que l'écran désigne par `id` (`chefs`). */
    chef: (id: string): Combatant | undefined => prets?.find((c) => c.heros.id === id)?.heros,
    /** Les zones de la compagnie qui se fonde (`zonesDeLaFondation`), ses chefs prêts (`chefsPrets`) devant celui que le
     *  joueur crée. */
    fondation(): ZonesDeLaFondation {
      const s = etat(), { recrues } = campagne, zones = zonesDeLaFondation(s);
      if (!recrues || !zones['fondation.chefs'].length) return zones;
      prets ??= chefsPrets(o, recrues);
      const chefs = prets.map(({ engagement, heros }) => chefPretALaTete(heros, bouton(
        `recruter/${heros.id}`, t('ecran.fondation.prendreLaTete'), { type: NOM_DE_VERBE.recruterLeHeros, args: [engagement] }, false, humanizeRefus(refusDeRecruter(s, engagement), s.catalogue),
      ), s.catalogue));
      return { ...zones, 'fondation.chefs': [...chefs, ...zones['fondation.chefs']] };
    },
    /** Le refus d'un geste qui changerait l'effectif d'une compagnie à chef pendant la création d'un membre, dont l'entrée,
     *  en chef ou à gages, se fixe à l'ouverture (`ouvrirLaCreation`) ; `null` sinon. #6048 */
    refusDuJeu: (jeu: Jeu): string | null =>
      (aUnPatron() && etat().creation && 'type' in jeu && VERBES_DE_L_EFFECTIF.has(jeu.type) ? t('ecran.groupe.refus.creationEnCours') : null),
    /** Ouvre la création d'un membre dans la compagnie à chef, à gages s'il n'en est pas le chef (`optionsDuMembre`), avant
     *  que l'écran ne la montre ; rien ailleurs, ou sur une création en cours. */
    ouvrirLaCreation(panneau: PanneauDeLHote): CoupJoue[] {
      const compagnie = etat().compagnieDuGroupe;
      return aUnPatron() && !creationDuSiege(etat()) ? [jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options: optionsDuMembre(o, compagnie) }] }, panneau)] : [];
    },
    /** Ce qui suit le geste `jeu` : dans une compagnie à chef, chaque membre lié à son chef (`lierAuChef`), et le candidat
     *  engagé à gages, au groupe (`engagerLeHeros`) ; avant le départ, les recrues de la faction présentées au chef
     *  (`PartieDeCampagne.recrues`) dès que l'offre se prend. Rend la phrase du journal sur le candidat engagé qui part
     *  aussitôt, `null` sans. AA 09 l.465 ; MyEdO/game#5215 */
    suivre(jeu: Jeu, panneau: PanneauDeLHote, poser: (coup: CoupJoue) => void): string | null {
      const { recrues } = campagne, compagnie = etat().compagnieDuGroupe;
      const engage = 'type' in jeu && jeu.type === NOM_DE_VERBE.changerDeCompagnie && jeu.args[1] === compagnie;
      if (aUnPatron() && (engage || ('type' in jeu && jeu.type === NOM_DE_VERBE.recruterLeHeros) || ('creation' in jeu && jeu.creation?.geste === 'engager'))) lierAuChef(o, compagnie, panneau).forEach(poser);
      const venu = engage && membresDeLaCompagnieDuGroupe(etat()).some((h) => h.id === jeu.args[0]);
      const parti = engage && !venu ? etat().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.cible === jeu.args[0]).pop() : undefined;
      if (aUnPatron() && venu) poser(jouerLeJeu(o, { type: NOM_DE_VERBE.engagerLeHeros, args: [jeu.args[0]] }, panneau));
      if (recrues && !partieEnCours(etat()) && !refusDePrendreLOffre(etat(), recrues.etablissement, recrues.offre)) {
        poser(jouerLeJeu(o, { type: NOM_DE_VERBE.prendreLOffre, args: [recrues.etablissement, recrues.offre] }, panneau));
      }
      return parti ? redigerLEntree(parti) : null;
    },
    sauvegardable: () => sauvegardable(etat()),
    entrer,
    commencer(poser: (coup: CoupJoue) => void) {
      const entree = entrer(poser);
      campagne.jouerLOuverture(o);
      if (depart !== undefined) poser(jouer([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: origine().id } } }] }], entree.panneau));
    },
    /** Donne l'ordre de tenir à chaque compagnie de ce joueur qui en attend un, hors de celles d'un joueur absent, que l'IA
     *  mène. MyEdO/game#5325 */
    tenirLesAutres: (panneau: PanneauDeLHote): CoupJoue[] => ordresDuSiege(etat(), etat().net.mySeat)
      .filter((x) => !x.ordre && x.offre.length && compagnieParId(etat(), x.compagnie)!.participant === undefined)
      .map(({ compagnie }) => jouerLeJeu(o, { type: NOM_DE_VERBE.ordonner, args: [compagnie, { verbe: 'tenir' }] }, panneau)),
    semaine: (panneau: PanneauDeLHote) => jouer([{ type: 'interlude', weeks: 1 }], panneau),
    /** Résout le tour de campagne (`gesteDeResoudreLeTour`), ses fenêtres laissées au joueur, et cède à chaque
     *  reprise de l'horloge (`resultatParReprise`) ; lève son refus. MyEdO/game#7024 ; MyEdO/game#5982 */
    *tourSuivant(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
      const { geste, refus } = gesteDeResoudreLeTour(etat());
      if (refus) throw new Error(humanizeRefus(refus, etat().catalogue));
      return yield* resultatParReprise(o, jouerLAppel(o.partie, { type: geste.verbe, args: [...geste.args] }), panneau);
    },
    /** Pourquoi les ordres de la semaine ne se donnent pas encore, hors l'attente des autres sièges et la fin de la campagne,
     *  que le monde dit à cette bande ; `null` : ils se donnent. */
    refusDOrdonner(): string | null {
      const { refus } = gesteDeResoudreLeTour(etat());
      return refus?.motif === 'ordresAttendus' || refus?.motif === 'campagneFinie' ? null : humanizeRefus(refus, etat().catalogue);
    },
    /** Joue les fenêtres qu'aucun joueur ne tient à la table `t`, le monde ou une visite (`sansPersonne`) ; jusqu'à la première autre fenêtre ou au repos, jamais en combat ; un coup vide
     *  quand aucune n'attend. MyEdO/game#7392 */
    sansJoueur(panneau: PanneauDeLHote, t = o): CoupJoue {
      const resultats: CoupJoue['resultats'] = [];
      const ecouter = (r: CoupJoue['resultats'][number]) => { resultats.push(r); };
      jouerLesGestesAttendus(t, [], { ecouter, choisir: (f, s) => fermerLaFin(f) ?? choisirSansJoueur(f, s) }, (s) => {
        const f = s.battle ? null : fenetreDuJeu(s);
        return f && sansPersonne(t, f) ? null : true;
      });
      return { panneau, journal: lignesSuivantes(t, resultats.flatMap((r) => r.journal)), resultats };
    },
    siegeDeLaFenetre,
    /** La fenêtre ouverte au monde est-elle la fin d'un autre joueur ? MyEdO/game#5325 */
    finAilleurs: () => finDUnAutre(fenetreDuJeu(etat())) !== null,
    /** Joue au monde le geste `type` du siège `siege`, sous l'autorité de ce siège ; le bilan qu'il tient, dont les étapes
     *  sans porteur sont au monde, et la fin de sa bande se closent sous celle du monde. MyEdO/game#6356 ; MyEdO/game#5325 */
    auSiege(siege: number, type: string, args: readonly unknown[], panneau: PanneauDeLHote): CoupJoue {
      const f = siegeDeLaFenetre() === siege ? fenetreDuJeu(etat())! : null;
      const cloture = f && (finDUnAutre(f) !== null ? type === fermerLaFin(f)!.type : type === NOM_DE_VERBE.fenetreFermer && !f.etape);
      return jouerLeResultat(o, o.partie.envoyer({ type, args, ...(cloture ? {} : { siege }) } as Parameters<typeof o.partie.envoyer>[0]), panneau);
    },
    /** Joue la première affaire du tour en attente (`affaireEnAttente`) : une rencontre aux dés du monde
     *  (`rencontreAuxDesDuMonde`), le travail qui la joue sans joueur et rend le coup du monde ; sinon ouverte dans sa partie dérivée, que
     *  `rendre` clôt : une rencontre, sur l'issue de son combat, la visite d'un site, sans issue. Celle d'un autre joueur
     *  (`refusDeLaRencontreDistante`) se joue chez lui : son `siege`. `null` : aucune n'attend. MyEdO/game#7024 ;
     *  MyEdO/game#6359 */
    affaire(panneau: PanneauDeLHote): { siege: number } | { sansJoueur: Generator<void, CoupJoue> } | AffaireOuverte | null {
      const affaire = affaireEnAttente(etat());
      if (!affaire) return null;
      if (refusDeLaRencontreDistante(etat())) return { siege: siegesDeLaRencontre(etat(), compagniesDe(affaire)).find((siege) => siege !== 0)! };
      if ('visite' in affaire) {
        const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
        return { visite: affaire.lieu.lieu, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement], rendre: (alors) => jouerLeResultat(o, rendreLeRapport(o, derivee).resultat, alors) };
      }
      if (rencontreAuxDesDuMonde(etat())) return { sansJoueur: rencontreSansJoueur(panneau) };
      const joueurs = joueursDeLaRencontre(etat());
      const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
      return {
        visite: null, joueurs, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement],
        rendre: (issue, alors) => jouerLeResultat(o, rendreLeRapport(o, derivee, issue).resultat, alors),
      };
    },
    /** Rend au monde l'affaire que porte la partie `save`, jouée par un autre joueur, sur l'`issue` de sa rencontre, d'une
     *  visite sans issue ; lève le refus du monde. MyEdO/game#6359 */
    rendreLAffaire(save: SaveGame, issue: RencontreClose['issue'] | undefined, panneau: PanneauDeLHote): CoupJoue {
      const derivee = campagne.recharger(save);
      return jouerLeResultat(o, (issue === undefined ? rendreLeRapport(o, derivee) : rendreLeRapport(o, derivee, issue)).resultat, panneau);
    },
  };
}
