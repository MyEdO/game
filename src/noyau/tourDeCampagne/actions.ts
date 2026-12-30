import type { Get, Set } from '../flowTypes';
import type { Compagnie, Jeu } from '../etat';
import type { FabriqueDuNoyau } from '../machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { changerLaCompagnie, compagnieParId, designeLaCompagnie } from '../compagnies';
import { parReprise } from '../reprises';
import { tenuParUnHumain } from '../sieges';
import { designeLeLieu } from '../worldMap';
import { estJete } from '../../engine/tests';
import { garanti } from '../../lib/garanti';
import { cloturer, confierLaSuite, sequenceEnAttente } from '../effets/suites';
import { issueOpposee, jetDeLOpposition } from '../cascade';
import { jugerLeTour } from '../justiceDuTour';
import { applyOpsDuTour } from '../opsDuTour';
import { chasserLeTour, jugerLaChasse, jugerLaTraque } from '../chasse';
import { jugerLEmbuscade } from '../embuscade';
import { allerAuxNouvelles } from '../innFlow';
import { passerLesRumeurs } from '../passageDesRumeurs';
import { refuserGeste } from '../refusVisible';
import { catalogueDu } from '../../engine/catalogueDu';
import { gardeDuLieu } from '../garde';
import { suivreLesChefs } from '../chefs';
import { DEFIER, jugerLeCommandement, jugerLeDefi, PRENDRE, suivreLesFranches, traiterAvecUneFranche } from '../compagniesFranches';
import { compterLHumeur, suivreLHumeur } from '../humeurDesLieux';
import { suivreLesRefugies } from '../refugies';
import { campDe } from '../camps';
import { suivreLesAccords } from '../accords';
import { menerLaDiplomatie } from '../diplomatieDeLIA';
import { compterLesEntentes } from '../ententes';
import { choixDeLEtape, litLaReponse, reponsesALAlliance, croisementAuLieu } from '../croisement';
import { bandesVuesNotees } from '../vueDesBandes';
import { partirEnEclaireur } from '../eclaireurs';
import { rangerLesBandes } from '../lieutenants';
import { jugerLaPiste } from '../pistage';
import { tenirLesConseils } from '../affairesDeVille';
import { deciderLesConstructions } from '../chantierDuLieu';
import { retenirLaGarnison, tenirLaRegie } from '../regieDesLieux';
import { retenirLaTroupe, solderLesTroupes } from '../soldeDesTroupes';
import { ordonnerLesTravaux } from '../travauxDuLieu';
import { battleOutcome, clampMight, mightReduction } from '../../engine/massBattle';
import { renvoyerLesCandidats, donnerLesOrdresDeLIA, revelerEtPartir, traverserLaVille } from './executionDesOrdres';
import { aSonCamp, poserLesRencontres, denouerLeCroisement, unLieuAttend, rapporterLeLieu, choixDuCroisement } from './deroule';
import { gagner, refusDePasserChezSoi, refusDEnvoyerUnEclaireur, cederLaPlace, fuirAuLieuVoisin, cloreLeTour, passerAuTourSuivant } from './cloture';
import {
  reprendreLeTour,
  avantLaRencontre,
  subirLesPertes,
  roundsDeLaRencontre,
  hommesParCamp,
  ouvrirLeRound,
  suivreLIssue,
  ISSUES_DE_LA_BATAILLE,
  REGLE_DE_L_ESCARMOUCHE,
  cloreApresLesRixes,
  reprendreApresLeLieu,
  denouerLesLieux,
  chefAdverse,
} from './bataille';
import { jugerLaDefense } from './defense';
import { poserLesCompagniesDeDepart, CACHETTE, leverDesCompagnies, cachettes } from './levees';
import { refusDOrdonner, marcheOrdonnee } from './ordres';
import { marcheSurLeChamp } from './marche';
import { avecLeTour, journaliserLesMorts, journaliser, direLeRapport } from './journal';
import { refusDeResoudreLeTour } from './sieges';
import { absorber } from './compagnies';
import { campsDe } from './croisements';
import { suivreLaPiste, finirLeTrajet } from './pistes';
import { forcesHostiles } from './forces';

/** Le tour part : les candidats renvoyés, les bandes de l'IA rangées (`rangerLesBandes`), le camp de chacune établi où elle se tient si elle n'en a pas (`Compagnie.camp`), celles qui sont passées chez elles rentrées à lui, les ordres de l'IA donnés, chacun en route, jusqu'à sa première attente. */
function lancerLeTour(get: Get, set: Set): void {
  renvoyerLesCandidats(get, set);
  rangerLesBandes(get, set);
  set((s: Jeu) => bandesVuesNotees(s));
  set((s: Jeu) => (s.reglageDuTour?.depuisLeCamp ? { compagnies: s.compagnies.map(aSonCamp) } : {}));
  for (const c of get().compagnies) if (c.position && campDe(get(), c) !== undefined && campDe(get(), c) !== c.position.lieu) gagner(get, set, c.id, campDe(get(), c)!);
  parReprise(get, donnerLesOrdresDeLIA(get, set), () => parReprise(get, revelerEtPartir(get, set), () => reprendreLeTour(get, set)));
}

export function creerActionsDuTourDeCampagne(get: Get, set: Set) {
  return {
    poserLesCompagniesDeDepart: (humaines) => poserLesCompagniesDeDepart(get, set, humaines),
    ordonner: (compagnie, ordre) => {
      const refus = refusDOrdonner(get(), compagnie, ordre);
      if (refus) return void refuserGeste(get, set, refus);
      const marche = marcheOrdonnee(get(), compagnie, ordre);
      if (ordre.verbe === 'deplacer' && marche && marcheSurLeChamp(get(), compagnie, marche.route, ordre.vers.lieu)) return traverserLaVille(get, set, compagnie, ordre, marche);
      avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [compagnie]: ordre } }));
    },
    passerChezSoi: (compagnie, lieu) => {
      const refus = refusDePasserChezSoi(get(), compagnie, lieu);
      if (refus) return void refuserGeste(get, set, refus);
      changerLaCompagnie(set, compagnie, aSonCamp);
      gagner(get, set, compagnie, lieu);
      if (compagnie === get().compagnieDuGroupe) get().ouvrirLeLieu();
    },
    envoyerUnEclaireur: (compagnie, lieu) => {
      const refus = refusDEnvoyerUnEclaireur(get(), compagnie, lieu);
      if (refus) return void refuserGeste(get, set, refus);
      partirEnEclaireur(get, set, compagnie, lieu);
    },
    resoudreLeTour: () => {
      const refus = refusDeResoudreLeTour(get());
      if (refus) return void refuserGeste(get, set, refus);
      const { mainRendue, ...tour } = get().tourDeCampagne!;
      if (mainRendue) {
        set({ tourDeCampagne: tour });
        return parReprise(get, revelerEtPartir(get, set, [get().compagnieDuGroupe]), () => reprendreLeTour(get, set));
      }
      set((s: Jeu) => ({ compagnies: s.compagnies.map(({ sortie: _sortie, ...c }) => c) }));
      cloturer(get, set, undefined, [{ verbe: 'reglerLesCaptifs' }, { verbe: 'lancerLeTour' }]);
    },
    traiterAvecUneFranche: (compagnie, franche, geste) => traiterAvecUneFranche(get, set, compagnie, franche, geste, absorber(get, set)),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['escarmoucheDeRencontre', 'brasDeFer', 'croisement', 'defenseDuLieu', 'solde', 'traque', 'embuscade', 'pistage', 'opsDuTour', CACHETTE, PRENDRE, DEFIER] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test de Puissance d'un camp de la première rencontre en attente, résumée (`resumerLaRencontre`) : à l'étape du
     *  camp 1, avec sa paire, l'étape qui la précède, chaque camp perd 10 + le DR de l'autre, 5 au moins
     *  (`mightReduction`), de la Puissance de son Test (`base`), et ses hommes avec elle (`subirLesPertes`).
     *  Où les deux camps gardent de la Puissance et des hommes, le Round suivant
     *  (`ouvrirLeRound`), jusqu'au dernier (`roundsDeLaRencontre`) ; sinon la Puissance restante la plus haute l'emporte
     *  (`battleOutcome`), puis la suite de l'issue (`suivreLIssue`). ADE II 08 l.120, l.124 ; MyEdO/game#7010 ; MyEdO/game#7672 */
    escarmoucheDeRencontre: (get, set, step, _hero, ctx) => {
      const rencontre = get().tourDeCampagne!.rencontres[0];
      const round = garanti(step.meta?.roundDeBataille, step.id, 'Round de l’escarmouche');
      if ('visite' in rencontre || step.id !== `escarmouche-${rencontre.fait}-${round}-1`) return;
      const paire = ctx.steps[ctx.index - 1];
      const tests = [paire, step].map((etape) => ({
        base: garanti(etape.base, etape.id, 'Puissance du Test de l’escarmouche'),
        dr: garanti(etape.result, etape.id, 'Test de Puissance de l’escarmouche résolu').sl,
      }));
      const [allie, ennemi] = tests.map(({ base }, camp) => clampMight(base - mightReduction(tests[1 - camp].dr)));
      const avant = avantLaRencontre(get(), rencontre);
      const a = subirLesPertes(get, set, rencontre, [{ depart: tests[0].base, finale: allie }, { depart: tests[1].base, finale: ennemi }]);
      const applique = a.length ? { applique: a, dejaDites: true as const } : undefined;
      if (round < roundsDeLaRencontre(get(), rencontre) && allie > 0 && ennemi > 0 && hommesParCamp(get(), rencontre).every((n) => n > 0)) {
        journaliserLesMorts(get, avant.morts);
        ouvrirLeRound(get, set, rencontre, round + 1, [allie, ennemi]);
      } else suivreLIssue(get, set, rencontre, ISSUES_DE_LA_BATAILLE[battleOutcome(allie, ennemi)], avant, [], REGLE_DE_L_ESCARMOUCHE);
      return applique;
    },
    /** Le Test d'un camp d'un bras de fer (`cloreApresLesBrasDeFer`) : à l'étape du second camp, avec sa paire, l'étape
     *  du même lieu qui la précède, le Test opposé (`issueOpposee`), l'initiateur à l'attaque ; le camp perdant
     *  vaincu à son lieu et le vainqueur ne l'étant plus (`cederLaPlace`) ; puis le fait
     *  `bras-de-fer` au journal, et à DR égal, quand un joueur en est (`tenuParUnHumain`), nul ne cède : une rixe. LDB 12 l.160 ; CRB 024 l.83 ; MyEdO/game#7191 */
    brasDeFer: (get, set, step, _hero, ctx) => {
      const paire = ctx.steps[ctx.index - 1];
      if (paire?.kind !== 'brasDeFer' || paire.meta?.lieu !== step.meta?.lieu) return;
      const s = get();
      const { winner, a, d } = issueOpposee(paire, step, catalogueDu(s));
      const camps = [paire, step].map((etape) => garanti(etape.meta?.compagnies, etape.id, 'camp du bras de fer'));
      const designe = (camp: readonly IdDeCompagnie[]) => camp.map((id) => designeLaCompagnie(s, id));
      const rixe = a.sl === d.sl && camps.flat().some((id) => tenuParUnHumain(s, id));
      const gagnant = rixe || winner === 'egalite' ? null : winner === 'attaquant' ? 0 : 1;
      const vainqueur = gagnant === null ? null : camps[gagnant];
      if (gagnant !== null) {
        cederLaPlace(get, set, camps[gagnant], camps[1 - gagnant]);
      }
      journaliser(get, {
        genre: 'bras-de-fer', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, garanti(step.meta?.lieu, step.id, 'lieu du bras de fer')),
        camps: [designe(camps[0]), designe(camps[1])], dr: [a.sl, d.sl], vainqueurs: vainqueur && designe(vainqueur),
      });
      if (rixe) {
        poserLesRencontres(get, set, [{ lieu: { lieu: garanti(step.meta?.lieu, step.id, 'lieu de la rixe') }, rixe: true, camps: [[...camps[0]], [...camps[1]]] }]);
      }
      return undefined;
    },
    /** Le choix d'une bande à un croisement (`ouvrirLesCroisements`) : à la dernière étape de son lieu, tous connus, il se dénoue
     *  (`denouerLeCroisement`), une fois lue la réponse à chaque alliance proposée (`reponsesALAlliance`). MyEdO/game#7875 */
    croisement: (get, set, step, _hero, ctx) => {
      const lieu = garanti(step.meta?.lieu, step.id, 'lieu du croisement');
      const duLieu = (e: typeof step) => e.kind === 'croisement' && e.meta?.lieu === lieu;
      if (ctx.steps.slice(ctx.index + 1).some(duLieu)) return undefined;
      const choisis = new Map(ctx.steps.slice(0, ctx.index + 1).filter(duLieu).map((e) => [garanti(e.meta?.compagnies, e.id, 'bande du croisement')[0], choixDeLEtape(e)]));
      if (!litLaReponse(step)) {
        const x = garanti(croisementAuLieu(get(), lieu, step.meta?.allies), lieu, 'croisement du lieu');
        const reponses = reponsesALAlliance(get(), x, choixDuCroisement(get, set, x, choisis, step.meta?.allies !== undefined));
        if (reponses.length) return { insert: reponses };
      }
      denouerLeCroisement(get, set, lieu, choisis, step.meta?.allies);
      return undefined;
    },
    /** Le choix d'une bande dont on envahit un lieu (`defendreLesLieux`). MyEdO/game#5215 */
    defenseDuLieu: (get, set, step) => jugerLaDefense(get, set, step),
    /** Le Test qui retient la troupe impayée d'une compagnie (`retenirLaTroupe`), ou la garnison d'un lieu (`retenirLaGarnison`). ADE II 08 l.56 ; MyEdO/game#7672 */
    solde: (get, set, step) => (step.meta?.lieu === undefined ? retenirLaTroupe(get, set, step) : retenirLaGarnison(get, set, step.meta.lieu, step)),
    /** Un acte d'une chasse du tour (`chasserLeTour`), son fuyard à un lieu voisin (`fuirAuLieuVoisin`). MyEdO/game#7467 */
    traque: (get, set, step, _hero, ctx) => jugerLaChasse(get, set, step, ctx, (id) => fuirAuLieuVoisin(get, set, id)),
    /** Un acte d'une embuscade du tour (`tomberDansLEmbuscade`), son combat une rencontre sur sa route. MyEdO/game#7467 */
    embuscade: (get, set, step, _hero, ctx) => jugerLEmbuscade(get, set, step, ctx, ({ bande, proie, route }) =>
      poserLesRencontres(get, set, [{ route, minute: get().gameTime, camps: garanti(campsDe(get(), [bande, proie].map((id) => garanti(compagnieParId(get(), id), id, 'compagnie de l’embuscade')), () => true), route, 'camps de l’embuscade') }])),
    /** Le Test d'une compagnie qui en piste une autre (`prendreLaPiste`). MyEdO/game#7875 */
    pistage: (get, set, step) => {
      const { compagnie, proie } = garanti(step.meta?.pistage, step.id, 'piste jugée');
      if (jugerLaPiste(get, compagnie, proie, estJete(step.result) ? jetDeLOpposition(step, step.result, catalogueDu(get())) : undefined)) suivreLaPiste(get, set, compagnie, proie);
    },
    /** Les ops d'un héros au tour (`jouerLesOpsDuTour`). MyEdO/game#7420 */
    opsDuTour: (get, set, step) => applyOpsDuTour(get, set, step),
    /** La levée de l'étape reprend à la cachette de rang tombé (`tirerLaCachette`). MyEdO/game#7467 ; #7589 */
    [CACHETTE]: (get, set, step) => {
      const [levee] = garanti(step.meta?.leveeCachee, step.id, 'levée à cacher');
      leverDesCompagnies(get, set, { ...levee, lieu: cachettes(get(), levee.entour)[garanti(step.de?.result, step.id, 'dé tombé').total - 1] });
    },
    [PRENDRE]: (get, set, step) => jugerLeCommandement(get, set, step, absorber(get, set)),
    [DEFIER]: (get, set, step, _hero, ctx) => jugerLeDefi(get, set, step, ctx.steps[ctx.index - 1], absorber(get, set)),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** Le départ du tour (`lancerLeTour`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y confie. MyEdO/game#5325 */
    lancerLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : lancerLeTour(get, set)),
    /** Les lieux du tour après leur défense (`denouerLesLieux`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y confie. MyEdO/game#5215 */
    denouerLesLieux: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : denouerLesLieux(get, set)),
    /** Les rixes du tour, puis sa clôture (`cloreApresLesRixes`) — verbe de CLÔTURE (#1508). MyEdO/game#7194 */
    cloreApresLesRixes: (get, set, { morts }) => cloreApresLesRixes(get, set, morts),
    /** La clôture du tour après ses bras de fer (`cloreApresLesBrasDeFer`) et sa justice (`jugerLeTour`) — verbe de
     *  CLÔTURE (#1508) : tant qu'une séquence attend, elle s'y confie. MyEdO/game#7191 ; MyEdO/game#7420 */
    cloreLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : cloreLeTour(get, set)),
    /** La régie des lieux (`noyau/regieDesLieux.ts`), puis la solde des troupes du tour (`noyau/soldeDesTroupes.ts`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, elle
     *  s'y confie. MyEdO/game#7672 */
    solderLesTroupes: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : solderLesTroupes(get, set, get().tourDeCampagne!.debut, tenirLaRegie(get, set, get().tourDeCampagne!.debut))),
    /** Les rumeurs du tour : elles passent entre compagnies d'un même lieu (`passerLesRumeurs`), puis l'IA va aux nouvelles
     *  (`allerAuxNouvelles`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, elles s'y confient. MyEdO/game#7128 */
    prendreLesNouvelles: (get, set, fin) => {
      if (sequenceEnAttente(get())) return confierLaSuite(set, [fin]);
      if (!fin.compagnies) passerLesRumeurs(get, set);
      allerAuxNouvelles(get, set, fin.compagnies);
    },
    /** L'humeur des habitants des lieux au terme d'un tour (`noyau/humeurDesLieux.ts`) — verbe de CLÔTURE (#1508). MyEdO/game#7672 */
    compterLHumeur: (get, set) => compterLHumeur(get, set),
    /** Ce que l'humeur comptée fait au tour, les affaires des villes (`noyau/affairesDeVille.ts`), les réfugiés en marche (`noyau/refugies.ts`), les travaux que les factions ordonnent, les chefs qui servent encore ou s'en vont (`noyau/chefs.ts`), puis l'entente des factions (`noyau/ententes.ts`), leurs accords (`noyau/accords.ts`) et ce qu'elles proposent (`noyau/diplomatieDeLIA.ts`) — verbe de CLÔTURE (#1508). MyEdO/game#7672 */
    suivreLHumeur: (get, set) => {
      suivreLHumeur(get, set);
      const menacee = (garde: Compagnie, lieu: IdDeLieu) => forcesHostiles(get(), garde).compagnies.has(lieu);
      tenirLesConseils(get, set, get().tourDeCampagne!.debut, (lieu) => {
        const garde = gardeDuLieu(get(), lieu);
        return garde !== undefined && menacee(garde, lieu);
      });
      suivreLesRefugies(get, set);
      ordonnerLesTravaux(get, set, menacee);
      deciderLesConstructions(get, set, menacee);
      suivreLesChefs(get, set);
      suivreLesFranches(get, set);
      compterLesEntentes(get, set);
      suivreLesAccords(get, set);
      menerLaDiplomatie(get, set);
    },
    /** Des compagnies à lever, l'une après l'autre — verbe de CLÔTURE (#1508). MyEdO/game#7467 */
    leverDesCompagnies: (get, set, levee) => leverDesCompagnies(get, set, levee),
    /** Le tour suivant après les levées du tour — verbe de CLÔTURE (#1508). MyEdO/game#7467 */
    passerAuTourSuivant: (get, set) => passerAuTourSuivant(get, set),
    /** Les chasses du tour avant sa justice (`noyau/chasse.ts`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend,
     *  elles s'y confient. MyEdO/game#7467 */
    chasserLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : chasserLeTour(get, set, fin.chasseurs)),
    /** Le dénouement de la poursuite d'un recherché, son fuyard à un lieu voisin (`fuirAuLieuVoisin`) — verbe de CLÔTURE (#1508).
     *  MyEdO/game#511 */
    jugerLaTraque: (get, set, fin) => jugerLaTraque(get, set, fin, (id) => fuirAuLieuVoisin(get, set, id)),
    /** La justice du tour avant sa clôture (`noyau/justiceDuTour.ts`) — verbe de CLÔTURE (#1508) : tant qu'une séquence
     *  attend, elle s'y confie. MyEdO/game#7420 */
    jugerLeTour: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : jugerLeTour(get, set, fin.gestes)),
    /** La suite de la fouille du vainqueur, sa séquence jouée (`reprendreApresLeLieu`) — verbe de CLÔTURE (#1508). MyEdO/game#5274 */
    reprendreApresLeLieu: (get, set) => reprendreApresLeLieu(get, set),
    /** Ce que rapporte un lieu tenu, avant la justice du tour — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y
     *  confie (`unLieuAttend`). MyEdO/game#7431 */
    rapporterLeLieu: (get, set, fin) => (unLieuAttend(get()) ? confierLaSuite(set, [fin]) : rapporterLeLieu(get, set, fin.lieu)),
    /** Le rapport d'un lieu après ce qu'il vaut à sa bande — verbe de CLÔTURE (#1508). MyEdO/game#7431 */
    direLeRapport: (get, set, fin) => (unLieuAttend(get()) ? confierLaSuite(set, [fin]) : direLeRapport(get, set, fin)),
    /** Le pas du tour reprend APRÈS l'entretien de son temps — verbe de CLÔTURE (#1508). */
    reprendreLeTour: (get, set, { morts }) => reprendreLeTour(get, set, new Set(morts)),
    /** L'issue de la bataille où le groupe a joué la première rencontre en attente (`ouvrirLaBataille`) : le groupe
     *  rendu à sa scène, les pertes de chaque camp (`subirLesPertes`), puis la suite de son issue (`suivreLIssue`) — verbe de
     *  CLÔTURE (#1508). ADE II 08 l.124 ; MyEdO/game#7672 */
    suivreLaBataille: (get, set, { issue, puissances, generalAbattu, aTenu, retour, morts, valeurs, debout, idsDebout, chefs }) => {
      const rencontre = get().tourDeCampagne!.rencontres[0];
      if ('visite' in rencontre) return;
      if (retour !== undefined) get().quitterLaScene(retour);
      subirLesPertes(get, set, rencontre, [{ ...puissances.allie, detruit: aTenu }, puissances.ennemi], generalAbattu ? chefAdverse(get(), rencontre)?.heros : undefined);
      suivreLIssue(get, set, rencontre, ISSUES_DE_LA_BATAILLE[issue], { morts: new Set(morts), valeurs, debout, idsDebout, chefs }, []);
    },
    /** La fin d'un trajet du tour après la fin de sa dernière Étape — verbe de CLÔTURE (#1508) : tant qu'une séquence
     *  attend, elle s'y confie, comme `reprendreLeTour`. MyEdO/game#7127 */
    finirLeTrajet: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : finirLeTrajet(get, set, fin.compagnie)),
  },
} satisfies FragmentDeTables;
