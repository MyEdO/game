import type { Get, Set } from '../flowTypes';
import { lancerLaBandeDeLaRoute } from './assaillants';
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
import { issueOpposee, jetDeLOpposition } from '../jetDeLEtape';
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
  etapeDuRound,
  faceAFace,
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
import { refusDOrdonner, marcheOrdonnee, prendLeTour } from './ordres';
import { franchirLEntree } from '../entree';
import { parLesEaux } from '../travelFlow';
import { marcheursDe } from '../voyageursDuTrajet';
import { avecLeTour, journaliserLesMorts, journaliser, direLeRapport } from './journal';
import { refusDeResoudreLeTour } from './sieges';
import { absorber } from './compagnies';
import { campsDeLaRencontre, campsDeLEmbuscade } from './croisements';
import { OCCUPER_LE_TOUR } from './reglage';
import { suivreLaPiste, finirLeTrajet } from './pistes';
import { forcesHostiles } from './forces';
import { entrepris } from '../gardesDuTest';
import type { OrdreDeCampagne } from './etat';
import type { GesteEnversUneFranche } from '../compagniesFranches';
import type { GestesDe } from '../classesDesActions';

/** Le tour part : les candidats renvoyés, les bandes de l'IA rangées (`rangerLesBandes`), le camp de chacune établi où elle se tient si elle n'en a pas (`Compagnie.camp`), celles qui sont passées chez elles rentrées à lui, les ordres de l'IA donnés, chacun en route, jusqu'à sa première attente. */
function lancerLeTour(get: Get, set: Set): void {
  renvoyerLesCandidats(get, set);
  rangerLesBandes(get, set);
  set((s: Jeu) => bandesVuesNotees(s));
  set((s: Jeu) => (s.reglageDuTour?.depuisLeCamp ? { compagnies: s.compagnies.map(aSonCamp) } : {}));
  for (const c of get().compagnies) if (c.position && campDe(get(), c) !== undefined && campDe(get(), c) !== c.position.lieu) gagner(get, set, c.id, campDe(get(), c)!);
  parReprise(get, donnerLesOrdresDeLIA(get, set), () => parReprise(get, revelerEtPartir(get, set), () => reprendreLeTour(get, set)));
}

/** Les actions que `creerActionsDuTourDeCampagne` joue. */
export interface ActionsDuTourDeCampagne {
  /** Donne à la compagnie `compagnie` son ordre du tour de campagne (noyau/tourDeCampagne) ; il se change jusqu'à la
   *  révélation. Une marche dans sa ville se fait sur-le-champ, sans prendre le tour (MyEdO/game#7024). Le siège qui la tient le donne (`siegeDeLaCompagnie`). Refus DIT (`refusDOrdonner`). MyEdO/game#5753 ;
   *  MyEdO/game#5221 */
  ordonner: (compagnie: IdDeCompagnie, ordre: OrdreDeCampagne) => void;
  /** Passe sans prendre le tour la compagnie `compagnie` à son camp ou à un lieu qu'elle tient (`lieuxChezSoi`, `noyau/camps.ts`), refusé
   *  par `refusDePasserChezSoi`. MyEdO/game#7875 */
  passerChezSoi: (compagnie: IdDeCompagnie, lieu: IdDeLieu) => void;
  /** Le meilleur éclaireur de la compagnie `compagnie` part au lieu `lieu`, qu'elle ne voit pas, jusqu'à la fin du tour (`noyau/eclaireurs.ts`), refusé
   *  par `refusDEnvoyerUnEclaireur`. MyEdO/game#7875 */
  envoyerUnEclaireur: (compagnie: IdDeCompagnie, lieu: IdDeLieu) => void;
  /** La compagnie `compagnie` engage la compagnie franche `franche`, ou, le groupe à son service, en prend la tête (noyau/compagniesFranches). Refus DIT (`refusEnversUneFranche`). AA 21 l.5 ; MyEdO/game#7860 */
  traiterAvecUneFranche: (compagnie: IdDeCompagnie, franche: IdDeCompagnie, geste: GesteEnversUneFranche) => void;
  /** Révèle et résout le tour de campagne (noyau/tourDeCampagne) : ordres de l'IA, départs, temps du tour, arrivées,
   *  rencontres, clôture. Refus DIT (`refusDeResoudreLeTour`) ; l'offre : `gesteDeResoudreLeTour`. MyEdO/game#5753 */
  resoudreLeTour: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ordonner: { classe: 'invité', qui: 'compagnieArg0' },
  passerChezSoi: { classe: 'invité', qui: 'compagnieArg0' },
  envoyerUnEclaireur: { classe: 'invité', qui: 'compagnieArg0' },
  traiterAvecUneFranche: { classe: 'invité', qui: 'compagnieArg0' },
  resoudreLeTour: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDuTourDeCampagne>;

export function creerActionsDuTourDeCampagne(get: Get, set: Set) {
  return {
    poserLesCompagniesDeDepart: (humaines) => poserLesCompagniesDeDepart(get, set, humaines),
    ordonner: (compagnie, ordre) => {
      const refus = refusDOrdonner(get(), compagnie, ordre);
      if (refus) return void refuserGeste(get, set, refus);
      const marche = marcheOrdonnee(get(), compagnie, ordre);
      if (ordre.verbe === 'deplacer' && marche && parLesEaux(marche.route, ordre.mode, get().catalogue)
        && !franchirLEntree(get, set, 'eaux', { verbe: 'ordonner', args: [compagnie, { ...ordre }] }, marcheursDe(get(), { compagnie }))) return;
      if (ordre.verbe === 'deplacer' && marche && !prendLeTour(get(), compagnie, ordre)) return traverserLaVille(get, set, compagnie, ordre, marche);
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
     *  (`battleOutcome`), puis la suite de l'issue (`suivreLIssue`). ADE II 29 l.11, l.15 ; MyEdO/game#7010 ; MyEdO/game#7672 */
    escarmoucheDeRencontre: (get, set, step, _hero, ctx) => {
      const enTete = get().tourDeCampagne!.rencontres[0];
      const round = garanti(step.meta?.roundDeBataille, step.id, 'Round de l’escarmouche');
      if ('visite' in enTete) return;
      const rencontre = faceAFace(enTete);
      if (step.id !== etapeDuRound(rencontre, round, 1)) return;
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
    /** Le Test d'un camp d'un bras de fer (`cloreApresLesBrasDeFer`) : à l'étape du dernier camp de son lieu, les Tests opposés (`issueOpposee`) de tous,
     *  l'initiateur à l'attaque ; chaque camp que le meilleur bat cède la place à ceux qui restent (`cederLaPlace`), et le fait `bras-de-fer` va au journal. Quand un joueur
     *  (`tenuParUnHumain`) est des camps au plus haut DR à égalité, aucun de ceux-là ne cède : une rixe entre eux (`campsDeLaRencontre`). LDB 12 l.160 ; CRB 024 l.83 ; MyEdO/game#7191 ; MyEdO/game#5210 */
    brasDeFer: entrepris((get, set, step, _hero, ctx) => {
      const lieu = garanti(step.meta?.lieu, step.id, 'lieu du bras de fer');
      const duLieu = (e: typeof step) => e.kind === 'brasDeFer' && e.meta?.lieu === lieu;
      if (ctx.steps.slice(ctx.index + 1).some(duLieu)) return undefined;
      const s = get();
      const tests = [...ctx.steps.slice(0, ctx.index).filter(duLieu), step];
      const camps = tests.map((etape) => garanti(etape.meta?.compagnies, etape.id, 'camp du bras de fer'));
      const [initiateur, ...autres] = tests;
      const dr: number[] = [];
      let meilleurs = [initiateur];
      for (const etape of autres) {
        const { winner, a, d } = issueOpposee(meilleurs[0], etape, catalogueDu(s), meilleurs[0] === initiateur ? 'attaquant' : null);
        dr.push(...(etape === autres[0] ? [a.sl] : []), d.sl);
        if (winner !== 'attaquant') meilleurs = winner === 'egalite' ? [...meilleurs, etape] : [etape];
      }
      const enTete = camps.filter((_, rang) => dr[rang] === Math.max(...dr));
      const rixe = enTete.length > 1 && enTete.flat().some((id) => tenuParUnHumain(s, id));
      const restent = rixe ? enTete : camps.filter((_, rang) => meilleurs.includes(tests[rang]));
      const cedent = camps.filter((camp) => !restent.includes(camp));
      if (cedent.length) cederLaPlace(get, set, restent.flat(), cedent.flat());
      const designe = (camp: readonly IdDeCompagnie[]) => camp.map((id) => designeLaCompagnie(s, id));
      journaliser(get, {
        genre: 'bras-de-fer', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu),
        camps: camps.map(designe), dr, vainqueurs: cedent.length ? designe(restent.flat()) : null,
      });
      if (rixe) {
        const rang = new Map(enTete.flatMap((camp, i) => camp.map((id) => [id, i] as const)));
        const auxMains = enTete.flat().map((id) => garanti(compagnieParId(s, id), id, 'compagnie de la rixe'));
        const enLigne = garanti(campsDeLaRencontre(s, { lieu: { lieu } }, auxMains, (a, b) => rang.get(a.id) !== rang.get(b.id)), lieu, 'camps de la rixe');
        poserLesRencontres(get, set, [{ lieu: { lieu }, rixe: true, camps: enLigne }]);
      }
      return undefined;
    }),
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
    /** Le Test qui retient la troupe impayée d'une compagnie (`retenirLaTroupe`), ou la garnison d'un lieu (`retenirLaGarnison`). ADE II 27 l.42 ; MyEdO/game#7672 */
    solde: entrepris((get, set, step) => (step.meta?.lieu === undefined ? retenirLaTroupe(get, set, step) : retenirLaGarnison(get, set, step.meta.lieu, step))),
    /** Un acte d'une chasse du tour (`chasserLeTour`), son fuyard à un lieu voisin (`fuirAuLieuVoisin`). MyEdO/game#7467 */
    traque: entrepris((get, set, step, _hero, ctx) => jugerLaChasse(get, set, step, ctx, (id) => fuirAuLieuVoisin(get, set, id))),
    /** Un acte d'une embuscade du tour (`tomberDansLEmbuscade`), son combat une rencontre sur sa route (`campsDeLEmbuscade`), où chaque bande embusquée joue son tour
     *  (`OCCUPER_LE_TOUR`). MyEdO/game#7467 ; MyEdO/game#5210 */
    embuscade: entrepris((get, set, step, _hero, ctx) => jugerLEmbuscade(get, set, step, ctx, ({ bande, proie, route }) => {
      const camps = campsDeLEmbuscade(get(), bande, proie);
      const engagees = camps.flat();
      avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, ...Object.fromEntries(engagees.flatMap((id) => (tour.ordres[id]?.verbe === 'embusquer' ? [[id, OCCUPER_LE_TOUR]] : []))) } }));
      poserLesRencontres(get, set, [{ route, minute: get().gameTime, camps }]);
    })),
    /** Le Test d'une compagnie qui en piste une autre (`prendreLaPiste`). MyEdO/game#7875 */
    pistage: entrepris((get, set, step) => {
      const { compagnie, proie } = garanti(step.meta?.pistage, step.id, 'piste jugée');
      if (jugerLaPiste(get, compagnie, proie, estJete(step.result) ? jetDeLOpposition(step, step.result, catalogueDu(get())) : undefined)) suivreLaPiste(get, set, compagnie, proie);
    }),
    /** Les ops d'un héros au tour (`jouerLesOpsDuTour`). MyEdO/game#7420 */
    opsDuTour: (get, set, step) => applyOpsDuTour(get, set, step),
    /** La levée de l'étape reprend à la cachette de rang tombé (`tirerLaCachette`). MyEdO/game#7467 ; #7589 */
    [CACHETTE]: (get, set, step) => {
      const [levee] = garanti(step.meta?.leveeCachee, step.id, 'levée à cacher');
      leverDesCompagnies(get, set, { ...levee, lieu: cachettes(get(), levee.entour)[garanti(step.de?.result, step.id, 'dé tombé').total - 1] });
    },
    [PRENDRE]: entrepris((get, set, step) => jugerLeCommandement(get, set, step, absorber(get, set))),
    [DEFIER]: entrepris((get, set, step, _hero, ctx) => jugerLeDefi(get, set, step, ctx.steps[ctx.index - 1], absorber(get, set))),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** L'attaque d'une compagnie en marche, sa bande tirée (`lancerLaBandeDeLaRoute`). MyEdO/game#7134 */
    lancerLesAssaillants: lancerLaBandeDeLaRoute,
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
     *  CLÔTURE (#1508). ADE II 29 l.15 ; MyEdO/game#7672 */
    suivreLaBataille: (get, set, { issue, puissances, generalAbattu, aTenu, retour, morts, valeurs, debout, idsDebout, chefs }) => {
      const enTete = get().tourDeCampagne!.rencontres[0];
      if ('visite' in enTete) return;
      const rencontre = faceAFace(enTete);
      if (retour !== undefined) get().quitterLaScene(retour);
      subirLesPertes(get, set, rencontre, [{ ...puissances.allie, detruit: aTenu }, puissances.ennemi], generalAbattu ? chefAdverse(get(), rencontre)?.heros : undefined);
      suivreLIssue(get, set, rencontre, ISSUES_DE_LA_BATAILLE[issue], { morts: new Set(morts), valeurs, debout, idsDebout, chefs }, []);
    },
    /** La fin d'un trajet du tour après la fin de sa dernière Étape — verbe de CLÔTURE (#1508) : tant qu'une séquence
     *  attend, elle s'y confie, comme `reprendreLeTour`. MyEdO/game#7127 */
    finirLeTrajet: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : finirLeTrajet(get, set, fin.compagnie)),
  },
} satisfies FragmentDeTables;
