/** La partie distincte d'un groupe sur la carte initiale d'une campagne. */
import {
  actorStatus,
  admisParLOrigine,
  careerLabelFor,
  departVers,
  entreeDe,
  ficheDuPorteur,
  flowFromEffects,
  fxDuLieu,
  libelleDuStatut,
  lieuDuGroupe,
  meteoDuLieu,
  MINUTES_PER_DAY,
  refusDeLancer,
  refusDuRepos,
  type Catalogue,
  type Coeur,
  type FxDuLieu,
  type MeteoDuLieu,
  fenetreDuJeu,
  gesteDeResoudreLeTour,
  rencontreAuxDesDuMonde,
  tourADerouler,
  surfaceDesEtapes,
  stepInteraction,
  employeurDuGroupe,
  hebergementsDuLieu,
  humanizeRefus,
  originesDuGroupe,
  type Combatant,
  type CreatorDraft,
  type Jeu,
} from '../noyau/index';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { PanneauDeLHote } from './elements';
import { jouerLAppel } from './geste';
import {
  jouerLeJeu,
  jouerLeResultat,
  lignesSuivantes,
  refusDesResultats,
  resultatParReprise,
  type CoupJoue,
  type PartieDeLHote,
} from './jouerLeJeu';
import { accroche, apresLeChoix, brouillonAuxChoix, choixDuPersonnage, leverLeHeros, type ChoixDuPersonnage, type HerosPret } from './herosPrets';
import type { PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus, rencontreParReprise, type RencontreClose } from './rencontre';
import { sauvegardable } from './sauvegardes';
import { departEnScene } from './enScene';
import { fenetreADessiner } from './gestes';
import { NOM_DE_VERBE } from './verbes.generated';
import { affaireEnAttente, ouvrirLaRencontre, rencontreDuMonde, rendreLeRapport } from './tour';

/** Une affaire du tour ouverte dans sa partie dérivée, et les résultats de son ouverture : une rencontre, ou la visite du
 *  site `visite`. MyEdO/game#7024 */
export type AffaireOuverte = { derivee: PartieDeLHote; recus: CoupJoue['resultats'] } & (
  | { visite: null; rendre(issue: RencontreClose['issue'], panneau: PanneauDeLHote): CoupJoue }
  | { visite: IdDeLieu; rendre(panneau: PanneauDeLHote): CoupJoue }
);

/** Un début de la campagne : son récit, à qui il est réservé (`null` : à chacun), les héros prêts qui peuvent le vivre, et la
 *  scène du lieu où il commence. MyEdO/game#7883 */
export interface OrigineAChoisir { id: string; titre: string; sousTitre: string; desc: string; reserve: string | null; prets: readonly string[]; scene: string }

/** Un personnage devant l'origine choisie : ce qui la lui ferme, et ce qu'il y change (`selonLui`). MyEdO/game#7883 */
export interface PersonnageDevantLOrigine { refus: string | null; selonLui: string | null }

/** Les étapes d'une route dont le tirage se lit sans arrêter le groupe, un dé nu excepté : le temps qu'il y fait. */
const LUES_EN_CHEMIN: ReadonlySet<string> = new Set(['etape-meteo']);

/** La fenêtre qui tient la main sur la route demande-t-elle le joueur : un choix, une rencontre ou un coup à lire, un État que
 *  sa Détermination retire, un Test raté qu'il peut relancer ? PUR. MyEdO/game#7827 */
function decisionEnRoute(s: Jeu): boolean {
  const f = fenetreDuJeu(s);
  if (!f || s.battle || f.cle !== 'cascade') return true;
  const { etape } = f;
  if (!etape) return false;
  const offre = (verbe: string) => fenetreADessiner(s)!.gestes.some((g) => g.verbe === verbe && g.ouvert && !g.raison);
  const interaction = stepInteraction(etape);
  if (offre(NOM_DE_VERBE.depenserLaDetermination)) return true;
  const verdicts = etape.jet !== 'test' ? (etape.participants ?? [etape]).flatMap((x) => (x.result ? [x.result.success] : []))
    : s.pendingTest && s.pendingTest.roll !== null ? [s.pendingTest.success] : [];
  if (verdicts.length) return verdicts.some((v) => !v) && offre(NOM_DE_VERBE.jetRelancer);
  return etape.jet !== 'test' && !etape.de && !LUES_EN_CHEMIN.has(etape.kind) && (interaction === 'choix' || interaction === 'quantite' || interaction === 'affichage');
}

/** La fenêtre qui tient la main dans un lieu ne demande-t-elle rien au joueur : des dés nus, ou ce qu'on vient de lui
 *  remettre, que son sac reçoit ? PUR. MyEdO/game#7827 */
function sansDecisionDansUnLieu(s: Jeu): boolean {
  const f = fenetreDuJeu(s);
  if (s.battle) return false;
  return f?.cle === 'butin' || (f?.cle === 'cascade' && (f.etape ? !!f.etape.de : garanti(s.pendingCascade, 'pendingCascade', 'cascade au bilan').participants.every((p) => p.de)));
}

/** Le groupe à la table `o` : le nom du lieu où il se tient (`ici`, absent en route), et la compagnie qui l'emploie. */
export function groupeALaTable(o: PartieDeLHote) {
  const s = o.partie.etat();
  return { ici: lieuDuGroupe(s)?.label, employeur: employeurDuGroupe(s) };
}

/** La partie du joueur au lieu `depart` : neuve à la graine `de`, au cœur `coeur`, ou reprise de la sauvegarde `de`. */
export function ouvrirLaPartieJoueur(campagne: PartieDeCampagne, depart: string, de: number | ReturnType<PartieDeCampagne['sauver']>, coeur?: Coeur) {
  const neuve = typeof de === 'number';
  const o: PartieDeLHote = { ...(neuve ? campagne.ouvrir(de, coeur) : campagne.recharger(de)), lignes: 0, jour: null };
  // Comme au premier tour de la carte, solder les jets des compagnies initiales avant tout recrutement.
  if (neuve) jouerLesGestesAttendus(o, [], {}, () => null);
  const etat = o.partie.etat;
  let ciel: { catalogue: Catalogue; meteo: MeteoDuLieu; instant: { minute: number; fx: FxDuLieu; libelle?: string } } | undefined;
  const jouerLeFlow = (flow: Parameters<typeof o.partie.jouerLeFlowDeScene>[0]['flow'], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow }), panneau);
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) => jouerLeFlow(flowFromEffects(effets), panneau);
  /** La rencontre en attente, aux dés du monde, que personne ne voit : ses pas non relevés, elle cède à chaque reprise
   *  (`rencontreParReprise`), puis rend le coup du monde. MyEdO/game#7689 */
  function* rencontreSansJoueur(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
    const { resultat } = yield* rencontreDuMonde(o, campagne.contenu, (derivee, recus) => rencontreParReprise(derivee, recus, { choisir: choisirSansJoueur }));
    return yield* resultatParReprise(o, resultat, panneau);
  }
  /** Un individu de l'Espèce `id` : sa race au singulier, et sa lignée. */
  const nomDeLEspece = (id: string) => {
    const sp = garanti(entreeDe('species', id, etat().catalogue), id, 'espèce d’un personnage');
    const { individu } = garanti(entreeDe('races', sp.refChar, etat().catalogue), sp.refChar, 'race d’une espèce');
    return sp.variant ? `${individu} (${sp.variant})` : individu;
  };
  /** Met à la tête du groupe le héros du brouillon `d`, à la place de qui s'y tenait. */
  const menerPar = (d: CreatorDraft, panneau: PanneauDeLHote): CoupJoue => {
    const brouillon = leverLeHeros(o.partie, d);
    for (const h of etat().party) jouerLeJeu(o, { type: NOM_DE_VERBE.renvoyerLeHeros, args: [h.id] }, panneau);
    return jouerLeResultat(o, o.partie.envoyer({ type: NOM_DE_VERBE.recruterLeHeros, args: [{ brouillon }] } as never), panneau);
  };
  return {
    o,
    depart: etat().worldMap!.places.find((x) => x.id === depart)!.label,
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
    refusDuDepart: () => humanizeRefus(refusDeLancer(etat()), etat().catalogue),
    sauvegardable: () => sauvegardable(etat()),
    /** Met à la tête du groupe le héros prêt `id` de la campagne, à la place de qui s'y tenait. MyEdO/game#7827 */
    prendre(id: string, panneau: PanneauDeLHote): CoupJoue {
      const pret = campagne.prets.find((p) => p.id === id)!;
      return menerPar(brouillonAuxChoix(pret, etat().suiteDesBrouillons.graine, campagne.prets.indexOf(pret) + 1, etat().catalogue), panneau);
    },
    /** Le personnage que le joueur compose, que l'origine `origine` admet, parti de l'Espèce et de la Carrière du héros prêt
     *  `depuis`. */
    aComposer: (origine: string, depuis: HerosPret): CreatorDraft => ({
      ...brouillonAuxChoix({ ...depuis, nom: '' }, etat().suiteDesBrouillons.graine, campagne.prets.length + 1, etat().catalogue), admis: admisParLOrigine(etat(), origine),
    }),
    menerPar,
    /** Le brouillon `d` sous le nom que tire une autre graine, la `rang`-ième après la sienne : seul son nom change. */
    sousUnAutreNom: (d: CreatorDraft, rang: number): CreatorDraft => ({ ...d, label: leverLeHeros(o.partie, { ...d, label: '', seed: d.seed + rang }).label }),
    apresLeChoix: (d: CreatorDraft, choix: ChoixDuPersonnage, id: string) => apresLeChoix(d, choix, id, etat().catalogue),
    choixDuPersonnage: (d: CreatorDraft) => choixDuPersonnage(d, etat().catalogue),
    /** Ce qu'il faut savoir du héros `h` avant de le jouer : son peuple et son métier, ce qu'il sait le mieux faire, ce qu'il
     *  porte. */
    presentation(h: Combatant) {
      const cat = etat().catalogue;
      const fiche = garanti(ficheDuPorteur(etat(), h.id), h.id, 'fiche du héros composé');
      return {
        peuple: { nom: nomDeLEspece(h.species!), texte: accroche(entreeDe('species', h.species!, cat)?.desc ?? '') },
        metier: { nom: careerLabelFor(h), texte: accroche(entreeDe('careers', h.career!, cat)?.desc ?? '') },
        forts: fiche.competences.filter((c) => c.avances > 0).sort((a, b) => b.avances - a.avances || b.valeur - a.valeur).slice(0, 5).map((c) => c.libelle),
        porte: fiche.possessions.map((x) => x.libelle),
      };
    },
    /** Ce qu'est le héros prêt `p` en une ligne : son Espèce et sa Carrière. */
    quiEstPret: (p: HerosPret) => [nomDeLEspece(p.espece), careerLabelFor({ career: p.carriere, appearance: { sex: p.sexe } })].join(' · '),
    origines(): OrigineAChoisir[] {
      const s = etat();
      const devant = campagne.prets.map((p) => ({ nom: p.nom, origines: originesDuGroupe(s, { species: p.espece, career: p.carriere }) }));
      return originesDuGroupe(s).map(({ origine }, k) => ({
        id: origine.id, titre: origine.titre, sousTitre: origine.sousTitre?.texte ?? '', desc: origine.desc ?? '',
        reserve: origine.refus?.texte ?? null, prets: devant.filter((p) => !p.origines[k].refus).map((p) => p.nom),
        scene: s.worldMap!.places.find((x) => x.id === (origine.lieu?.id ?? depart))!.scene.id,
      }));
    },
    /** Le héros prêt `pret`, ou le groupe composé sans lui, devant l'origine `id`. */
    devantLOrigine(id: string, pret?: HerosPret): PersonnageDevantLOrigine {
      const s = etat();
      const { refus, selonLui } = originesDuGroupe(s, pret && { species: pret.espece, career: pret.carriere }).find((x) => x.origine.id === id)!;
      return { refus: humanizeRefus(refus, s.catalogue), selonLui };
    },
    /** Commence la partie au lieu de l'origine `id` de la campagne, qui y pose ce qu'elle donne (`flow`) ; sans origine, au
     *  départ de la page. MyEdO/game#7827 */
    commencer(poser: (coup: CoupJoue) => void, id?: string) {
      const origine = originesDuGroupe(etat()).find((x) => x.origine.id === id)?.origine;
      const lieu = etat().worldMap!.places.find((x) => x.id === (origine?.lieu?.id ?? depart))!;
      const scene = etat().campaignDoc!.scenes.find((x) => x.id === lieu.scene.id)!;
      const entree = jouerLeResultat(o, o.partie.entrer({ scene }), null);
      poser(entree);
      const arrivee = flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }] }]);
      poser(jouerLeFlow({ kind: 'sequence', etapes: [arrivee, ...(origine?.flow ? [origine.flow] : [])] }, entree.panneau));
    },
    /** Ce qu'est le héros en une ligne : son Espèce, sa Carrière, son Statut. MyEdO/game#7827 */
    quiEst: (h: Combatant) => [h.species && nomDeLEspece(h.species), careerLabelFor(h), libelleDuStatut(actorStatus(h, etat().catalogue))].filter(Boolean).join(' · '),
    /** Mène le groupe vers le lieu `lieu` (`departVers`) jusqu'à y être dans sa ville, ou ordonne son départ ; vers le sien,
     *  il sort de l'établissement où il est. MyEdO/game#7827 */
    partir(lieu: string, panneau: PanneauDeLHote): CoupJoue {
      if (lieu === lieuDuGroupe(etat())?.id) return jouerLeJeu(o, departEnScene(etat(), lieu)!.jeu, panneau);
      const cible = etat().worldMap!.places.find((x) => x.id === lieu)!.id;
      const total: CoupJoue = { panneau, journal: [], resultats: [] };
      for (let d = departVers(etat(), cible); d; d = d.surLeChamp ? departVers(etat(), cible) : null) {
        if (d.refus) throw new Error(humanizeRefus(d.refus, etat().catalogue));
        const avant = lieuDuGroupe(etat())?.id;
        const coup = jouerLeJeu(o, { type: d.geste.verbe, args: [...d.geste.args] }, total.panneau);
        total.panneau = coup.panneau;
        total.journal.push(...coup.journal);
        total.resultats.push(...coup.resultats);
        if (d.surLeChamp && lieuDuGroupe(etat())?.id === avant) break;
      }
      return total;
    },
    /** Ouvre la nuit du groupe : le lit de l'hébergement du lieu qui en vend un, sinon le bivouac. MyEdO/game#7827 */
    nuit(panneau: PanneauDeLHote): CoupJoue {
      const s = etat();
      const auberge = hebergementsDuLieu(s).find((h) => refusDuRepos(s, h.id) === null);
      return auberge ? jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLeRepos, args: [auberge.id] }, panneau) : jouer([{ type: 'rest', lodging: 'camp', days: 1 }], panneau);
    },
    semaine: (panneau: PanneauDeLHote) => jouer([{ type: 'interlude', weeks: 1 }], panneau),
    /** Le tour se déroule-t-il de lui-même (`tourADerouler`), rien n'attendant le joueur. MyEdO/game#7827 */
    tourDu: () => tourADerouler(etat()) && !etat().battle && !fenetreDuJeu(etat()),
    /** Résout le tour de campagne (`gesteDeResoudreLeTour`) de l'écran du lieu du groupe, ses fenêtres laissées au joueur, et cède
     *  à chaque reprise de l'horloge (`resultatParReprise`) ; lève son refus. MyEdO/game#7024 ; MyEdO/game#5982 */
    *tourSuivant(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
      if (lieuDuGroupe(etat()) && !etat().lieuOuvert) {
        const ouverture = jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau);
        if (refusDesResultats(o, ouverture.resultats)) return ouverture;
      }
      const { geste, refus } = gesteDeResoudreLeTour(etat());
      if (refus) throw new Error(humanizeRefus(refus, etat().catalogue));
      return yield* resultatParReprise(o, jouerLAppel(o.partie, { type: geste.verbe, args: [...geste.args] }), panneau);
    },
    /** Joue les fenêtres de cascade qu'aucun siège humain ne tient à la table `t`, le monde ou une visite (`surfaceDesEtapes` :
     *  l'étape au curseur, au bilan toutes), jusqu'à la première autre fenêtre ou au repos, jamais en combat ; un coup vide
     *  quand aucune n'attend. MyEdO/game#7392 */
    sansJoueur(panneau: PanneauDeLHote, t = o): CoupJoue {
      const resultats: CoupJoue['resultats'] = [];
      jouerLesGestesAttendus(t, [], { ecouter: (r) => { resultats.push(r); }, choisir: choisirSansJoueur }, (s) => {
        const f = s.battle ? null : fenetreDuJeu(s);
        if (f?.cle !== 'cascade') return true;
        return surfaceDesEtapes(t.partie.etat, f.etape ? [f.etape] : s.pendingCascade!.participants) === 'I' ? null : true;
      });
      return { panneau, journal: lignesSuivantes(t, resultats.flatMap((r) => r.journal)), resultats };
    },
    /** Joue ce qui se présente sans décision du joueur : sur la route, ses dés du monde, ses Tests, leur clôture
     *  (`decisionEnRoute`) ; dans un lieu, les dés nus et les objets
     *  remis (`sansDecisionDansUnLieu`). MyEdO/game#7827 */
    sansDecision(panneau: PanneauDeLHote): CoupJoue {
      const resultats: CoupJoue['resultats'] = [];
      jouerLesGestesAttendus(o, [], { ecouter: (r) => { resultats.push(r); } }, (s) => ((lieuDuGroupe(s) ? !sansDecisionDansUnLieu(s) : decisionEnRoute(s)) ? true : null));
      return { panneau, journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)), resultats };
    },
    /** Joue la première affaire du tour en attente (`affaireEnAttente`) : une rencontre aux dés du monde
     *  (`rencontreAuxDesDuMonde`), le travail qui la joue sans joueur et rend le coup du monde ; sinon ouverte dans sa partie dérivée, que
     *  `rendre` clôt : une rencontre, sur l'issue de son combat, la visite d'un site, sans issue. `null` : aucune n'attend.
     *  MyEdO/game#7024 */
    affaire(panneau: PanneauDeLHote): { sansJoueur: Generator<void, CoupJoue> } | AffaireOuverte | null {
      const affaire = affaireEnAttente(etat());
      if (!affaire) return null;
      if ('visite' in affaire) {
        const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
        return { visite: affaire.lieu.lieu, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement], rendre: (alors) => jouerLeResultat(o, rendreLeRapport(o, derivee).resultat, alors) };
      }
      if (rencontreAuxDesDuMonde(etat())) return { sansJoueur: rencontreSansJoueur(panneau) };
      const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
      return {
        visite: null, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement],
        rendre: (issue, alors) => jouerLeResultat(o, rendreLeRapport(o, derivee, issue).resultat, alors),
      };
    },
  };
}
