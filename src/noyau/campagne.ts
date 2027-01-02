/** Mémoire de campagne : carnet d'indices, documents remis, héros désignés. */
import { affichageDe, estNouveauPour, poserLEpingle, marquerVus } from './monde/clues';
import { ambitionsDeLaPartie, documentDuNarratif } from './monde/resolveursDuNarratif';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { decidingSeat } from './netOwnership';
import { coupleDIdentite } from './monde/identites';
import { contexteDuPorteur, designeLePorteur, poserLesEtapes, quitterLesEtapes } from './effets/objectifs';
import { refuserUnSecondGeste } from './effets/gesteHorsCascade';
import { jouerLesClotures } from './effets/suites';
import { solderLesObjectifs } from './effets/effets';
import { fenetreDuJeu, type FenetreDuJeu } from './combatAuto';
import type { Get, Set } from './flowTypes';
import { memeCleDObjectif, objectifsDeLaPartie, type Objective, type PorteurDObjectif } from './etatDeBataille';
import { objectifEnTete, type Jeu } from './etat';
import { ambitionsDuPorteur, duPorteur, objectifsDesHeros, objectifsHorsEtape, placeDe, placesExclusives, sorteDe, sorteOuverte } from './partyFlow';
import { recoitEnPropre } from './progressionDuHeros';
import { objectifsEnVue } from './objectifsSecrets';
import { recompensesDeLAmbition } from './paieDesAmbitions';
import { compagnieTenante, designeLaCompagnie, membresDeLaCompagnieDuGroupe, placeDuHeros } from './compagnies';
import { refusDuBackground, refuseSi } from './verrousDeFiche';
import { dayIndex } from '../engine/clock';
import { evalCondition } from '../engine/conditionsDuFlux';
import { jaugesDeCampagneDites } from '../engine/jauges';
import { conditionGating } from '../engine/porteeDUnTest';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { coeurDeLaPartie, collectionDuCatalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { nomDe } from '../engine/nom';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import { garanti } from '../lib/garanti';
import { refuserGesteDuSiege } from './refusVisible';
import type { SourceRef } from '../data/schemas/grammaire/valeurs/source';
import type { DocumentDeNaufrage } from './shipwreck';
import type { Designe } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDeLaCargaison } from '../engine/cargo';
import { rangeeDeRumeur } from '../engine/landCargo';
import { cleDeLaRumeur, rumeursDe } from './rumeurs';
import { sujetDe } from './rumeursFlow';
import { designeLeLieu, nomDuLieu, placeById } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { intrigueEnVue } from './intrigueFlow';
import { refermer } from './stateFields';
import type { IdDAmbition, IdDEtapeDAmbition, IdDIndice, IdDObjectif, IdDeMembre, IdDeSorteDAmbition } from './designations';
import type { IndiceAffiché } from './monde/clues';
import type { GestesDe, RegleDeSiege } from './classesDesActions';
import { seatOwns, worldSeat, idArg } from './sieges';

/** Le document d'auteur remis (Effet `document`) : `text` = Markdown, un paragraphe par bloc séparé d'une ligne vide ;
 *  `documentId` = l'entrée de `narratif.documents` remise, dont le texte est la prose du paquet. */
export interface DocumentDAuteur { genre: 'auteur'; title: string; text: string; source?: SourceRef; documentId?: string }

/** Le document remis : celui d'un auteur, ou les faits d'un naufrage que l'hôte rédige. */
export type DocumentRemis = DocumentDAuteur | DocumentDeNaufrage;

/** Pourquoi la désignation d'un héros (`ouvrirLaDesignation`) ne s'ouvre pas : aucun héros vivant ; `null` sinon. PUR. */
export const refusDeLaDesignation = (s: Pick<Jeu, 'party'>): RaisonDuRefus | null => (s.party.some((h) => !h.dead) ? null : { motif: 'sansHerosVivant' });

/** Un emplacement d'Ambition de la compagnie du groupe, d'un héros ou du groupe : la sorte dont il est la place
 *  (`placeDe`) et si son porteur n'en a pas d'autre (`seule`), les Ambitions qu'il tient, ce qui garde celle qu'une autre
 *  remplacerait (`refus` : elle a avancé depuis la dernière séance, ou elle est tenace), et celles qu'il offre, chacune à sa
 *  sorte ou comme l'une d'`autresSortes` (`deLaSorte`). Un emplacement qui en tient plusieurs (`places`) les garde toutes :
 *  `prochaine`, ce que la suivante coûte de Points de Chance (0 : rien). `recue` : la place reçue en jeu que prend l'Ambition
 *  choisie, de plus que celles de l'emplacement. LDB 22 l.60 ; LSS 41 l.73 ; MyEdO/game#7315 ; MyEdO/game#7318 */
interface EmplacementDAmbition {
  place: EntreeDuDataset<'sortesDAmbition'>;
  seule: boolean;
  heros?: Combatant;
  porteur: PorteurDObjectif | undefined;
  tenues: ReturnType<typeof ambitionsDuPorteur>;
  refus: RaisonDuRefus | null;
  offertes: Ambition[];
  autresSortes: { de: string; sorte: EntreeDuDataset<'sortesDAmbition'> }[];
  prochaine?: number;
  recue?: Jeu['placesDAmbition'][number];
}

/** Combien d'Ambitions une place en tient (`places`, `ambitionDUnCoeurSchema`). */
type PlacesDAmbition = NonNullable<NonNullable<EntreeDuDataset<'sortesDAmbition'>['coeurs'][Coeur]>['places']>;

/** Ce que coûte à son porteur, en Points de Chance (`chance`), une Ambition de plus dans une place qui en tient plusieurs
 *  (`places`) : rien au départ (`auDepart` : il n'y en a pris aucune avant la dernière fin de séance) jusqu'à `auDepart`, puis à
 *  chaque séance jusqu'à `parSeance` ; rien non plus dans une place reçue en jeu (`recue`, `Jeu.placesDAmbition`), prise après
 *  celles-là ; au-delà, `auDela`, si la Chance que `heros` a encore paie toutes celles-là ; `undefined` : plus aucune.
 *  DPG 22 l.33, l.39, l.45, l.61-63 ; LSS 41 l.73 ; LSS 42 l.118 */
function coutDeLaProchaine(places: PlacesDAmbition, auDepart: boolean, prises: Jeu['ambitionsPrises'], recue: Jeu['placesDAmbition'][number] | undefined, heros: Combatant | undefined): { chance: number; recue?: Jeu['placesDAmbition'][number] } | undefined {
  if (prises.length < (auDepart ? places.auDepart : places.parSeance ?? 0)) return { chance: 0 };
  if (recue) return { chance: 0, recue };
  const engagee = prises.reduce((n, p) => n + (p.chance ?? 0), 0);
  return places.auDela !== undefined && engagee + places.auDela <= (heros?.fortune ?? 0) ? { chance: places.auDela } : undefined;
}

/** Les emplacements d'Ambition de la compagnie du groupe, un par place des sortes de sa portée que le cœur de la partie
 *  connaît et que son `when`, et celui de sa place, lui ouvrent (`placeDe`) : ceux de chaque héros vivant, réserve comprise, hors Homme de main et
 *  hors membre que tient l'IA (`compagnieTenante`), et, si le siège mène la compagnie, ceux du groupe : d'un héros seul,
 *  ceux qui tiennent déjà une Ambition. Chacun offre les
 *  Ambitions de sa place qu'il n'a ni portées, ni accomplies, ni perdues (une étape archivée `echoue`), qu'un indice révélé fait connaître si un indice les révèle
 *  (`indiceSchema.ambitionId`), et dont aucune étape à franchir n'est déjà vraie à son porteur (`contexteDuPorteur`) ;
 *  aucune d'une sorte que lui ferme un effet (`conditionGating`) ;
 *  aucune tant que court une Ambition d'une place qui exclut la sienne (`exclusiveDe`), ni quand ses `places` sont prises
 *  (`coutDeLaProchaine`), ni, au départ, au-delà des `places` propres à sa sorte. Sans `places`, chaque Ambition tenue a son
 *  emplacement, et une de plus (`recue`) s'ouvre à côté d'une Ambition en cours. Accomplie, une Ambition garde sa place
 *  jusqu'à la fin de la séance si son cœur le veut (`suivanteALaSeance`). PUR.
 *  EDOC 104 l.151 ; LDB 06 l.416, l.477-481, l.494, l.519-523 ; LDB 22 l.60 ; CRB 017 l.13, l.23, l.68 ; CRB 101 l.17 ; DPG 22 l.7, l.33, l.41, l.59 ;
 *  MyEdO/game#7312 ; MyEdO/game#7315 ; MyEdO/game#7318 */
export function emplacementsDAmbition(s: Jeu & Partial<CatalogueDeLaPartie>): EmplacementDAmbition[] {
  const cat = catalogueDu(s);
  const ambitions = [...ambitionsDeLaPartie(s.campaignNarratif, cat).values()];
  const indices = s.campaignNarratif?.indices ?? [];
  const connue = (a: Ambition) => {
    const revelateurs = indices.filter((i) => i.ambitionId === a.id);
    return !revelateurs.length || revelateurs.some((i) => s.clues[i.id]);
  };
  const coeur = coeurDeLaPartie(cat);
  const sortes = collectionDuCatalogue('sortesDAmbition', cat);
  const emplacements = (portee: 'heros' | 'groupe', porteur: PorteurDObjectif | undefined, heros?: Combatant): EmplacementDAmbition[] => {
    const cc = contexteDuPorteur(s, porteur);
    const vraie = (quand: Ambition['etapes'][number]['when']) => !!quand && !!cc && evalCondition(quand, cc, cat);
    const place = (a: Ambition) => placeDe(sorteDe(a, s, porteur), coeur);
    const ouvertes = sortes.filter((x) => x.portee === portee && sorteOuverte(x, coeur, cc, cat));
    const fermees = heros && conditionGating(heros, cat).ambitions;
    const placesOuvertes = ouvertes.filter((p) => ouvertes.some((x) => placeDe(x, coeur) === p.id));
    const toutes = ambitionsDuPorteur(s, porteur);
    const prises = s.ambitionsPrises.filter(duPorteur(porteur));
    const prisesDe = (critere: (a: Ambition) => boolean) => prises.filter((p) => ambitions.some((a) => a.id === p.ambition && critere(a)));
    const enCours = new Set(toutes.filter(({ enPile }) => enPile.length > 0).map(({ ambition }) => place(ambition)));
    const perdue = (a: Ambition) => a.etapes.some((e) => s.objectifsSoldes.some((o) => o.issue === 'echoue' && memeCleDObjectif(o, { id: e.id, porteur })));
    const franchie = (e: Ambition['etapes'][number]) => s.etapesFranchies.some((f) => memeCleDObjectif(f, { id: e.id, porteur }));
    return placesOuvertes.flatMap((p): EmplacementDAmbition[] => {
      const portees = toutes.filter(({ ambition }) => place(ambition) === p.id);
      const tenues = portees.filter(({ sorte, enPile, soldees }) => enPile.length > 0 || (soldees.length > 0 && sorte.coeurs[coeur]?.suivanteALaSeance));
      const { places } = p.coeurs[coeur] ?? {};
      const exclue = placesOuvertes.some((q) => enCours.has(q.id) && placesExclusives(p, q, coeur));
      const auDepart = !prisesDe((a) => place(a) === p.id).some((x) => x.fin !== undefined);
      const prisesIci = prisesDe((a) => place(a) === p.id).filter((x) => x.fin === undefined);
      const reste = s.placesDAmbition.find((x) => duPorteur(porteur)(x) && ouvertes.some((o) => placeDe(o, coeur) === p.id && x.sortes.includes(o.id)));
      const cout = places && coutDeLaProchaine(places, auDepart, prisesIci, reste, heros);
      const resteDeLaSorte = (a: Ambition) => {
        const propres = auDepart && a.sorte.id !== p.id ? sorteDe(a, s, porteur).coeurs[coeur]?.places : undefined;
        return !propres || prisesDe((x) => sorteDe(x, s, porteur).id === a.sorte.id).length < propres.auDepart;
      };
      const offertes = exclue || (places && !cout) ? [] : ambitions.filter((a) => ouvertes.some((x) => x.id === a.sorte.id) && place(a) === p.id
        && !fermees?.has(a.sorte.id) && connue(a) && !perdue(a) && !portees.some(({ ambition }) => ambition.id === a.id) && resteDeLaSorte(a) && a.etapes.every((e) => franchie(e) || !vraie(e.when)));
      const autresSortes = ouvertes.flatMap((x) => {
        const { deLaSorte } = x.coeurs[coeur] ?? {};
        return deLaSorte && placeDe(x, coeur) === p.id ? [{ de: deLaSorte.id, sorte: x }] : [];
      });
      const refusDe = (tenue: (typeof tenues)[number] | undefined): RaisonDuRefus | null => {
        if (places || !tenue) return null;
        if (tenue.enPile.length > 0 && tenue.sorte.coeurs[coeur]?.tenace) return { motif: 'ambitionTenace' };
        return tenue.soldees.length ? { motif: 'ambitionEntamee' } : null;
      };
      const emplacement = (siennes: typeof tenues, recue = cout?.recue): EmplacementDAmbition => ({
        place: p, seule: placesOuvertes.length === 1, porteur, tenues: siennes, refus: refusDe(siennes[0]),
        offertes: recue ? offertes.filter((a) => recue.sortes.includes(a.sorte.id)) : offertes,
        autresSortes: recue ? autresSortes.filter(({ sorte }) => recue.sortes.includes(sorte.id)) : autresSortes,
        ...(heros ? { heros } : {}), ...(cout ? { prochaine: cout.chance } : {}), ...(recue ? { recue } : {}),
      });
      if (places || !tenues.length) return [emplacement(tenues)];
      return [...tenues.map((tenue) => emplacement([tenue])), ...(reste && tenues.some(({ enPile }) => enPile.length > 0) ? [emplacement([], reste)] : [])];
    });
  };
  const heros = membresDeLaCompagnieDuGroupe(s).filter((h) => h.camp === 'groupe' && recoitEnPropre(h));
  return [
    ...heros.filter((h) => !compagnieTenante(s, h.id)).flatMap((h) => emplacements('heros', { heros: h.id }, h)),
    ...(compagnieTenante(s, s.compagnieDuGroupe) ? [] : emplacements('groupe', undefined).filter((e) => heros.length > 1 || e.tenues.length > 0)),
  ];
}

/** L'emplacement de `heroId` (absent : du groupe) qui offre l'Ambition `ambitionId` : celui qui tient `quittee`, sinon le
 *  libre avant le tenu. */
function emplacementDe(s: Jeu & Partial<CatalogueDeLaPartie>, ambitionId: string, heroId: string | undefined, quittee: string | undefined): EmplacementDAmbition | undefined {
  const siens = emplacementsDAmbition(s).filter((e) => e.heros?.id === heroId && e.offertes.some((a) => a.id === ambitionId));
  return quittee === undefined ? siens.find((e) => !e.tenues.length) ?? siens[0] : siens.find((e) => e.tenues.some(({ ambition }) => ambition.id === quittee));
}

/** Ce qui refuse de choisir l'Ambition `ambitionId` pour `heroId` (absent : pour le groupe), à la place de `quittee` : aucun emplacement ne la lui
 *  offre, un effet lui en ferme la sorte, ou pas sous la sorte `sorteId`, ou celle qu'il tient se garde (`EmplacementDAmbition.refus`) ; `null` sinon. CRB 017 l.13 ;
 *  HEPG 17 l.46 ; MyEdO/game#7315 */
function refusDeChoisirLAmbition(s: Jeu & Partial<CatalogueDeLaPartie>, ambitionId: string, heroId: string | undefined, sorteId: string | undefined, quittee: string | undefined): RaisonDuRefus | null {
  const e = emplacementDe(s, ambitionId, heroId, quittee);
  const ambition = e?.offertes.find((a) => a.id === ambitionId);
  if (!e || !ambition || (sorteId !== undefined && sorteId !== ambition.sorte.id && !sortesDePrise(e, ambition).some((x) => x.id === sorteId))) {
    const cat = catalogueDu(s);
    const heros = heroId === undefined ? undefined : placeDuHeros(s, heroId)?.heros;
    const sorte = ambitionsDeLaPartie(s.campaignNarratif, cat).get(ambitionId)?.sorte;
    return heros && sorte && conditionGating(heros, cat).ambitions.has(sorte.id) ? { motif: 'sorteDAmbitionFermee', sorte } : { motif: 'ambitionNonOfferte' };
  }
  return e.refus;
}

/** Les autres sortes sous lesquelles l'emplacement `e` laisse prendre l'Ambition `a` qu'il offre (`deLaSorte`). HEPG 17 l.11 */
const sortesDePrise = (e: EmplacementDAmbition, a: Ambition): EntreeDuDataset<'sortesDAmbition'>[] =>
  e.autresSortes.flatMap(({ de, sorte }) => (de === a.sorte.id ? [sorte] : []));

/** L'étape `etapeId` que `heroId` (absent : le groupe) porte et que le joueur déclare (`declaree`), à la pile ; `undefined` sinon. */
function etapeADeclarer(s: Jeu & Partial<CatalogueDeLaPartie>, etapeId: string, heroId: string | undefined): Objective | undefined {
  const porteur = heroId === undefined ? undefined : { heros: heroId };
  return ambitionsDuPorteur(s, porteur).some(({ enPile }) => enPile.some((e) => e.id === etapeId && e.declaree))
    ? s.objectives.find((o) => memeCleDObjectif(o, { id: etapeId, porteur })) : undefined;
}

/** Les actions que `creerActionsDeCampagne` joue. */
export interface ActionsDeCampagne {
  /** Épingle (`epingle`) ou désépingle un indice du carnet (suivi joueur) ; refusé, et dit, si l'indice est encore
   *  caché (`indiceInconnu`). */
  epinglerLIndice: (indiceId: IdDIndice, epingle: boolean) => void;
  /** Suit (`epingle`) l'objectif `objectifId` de la partie à la place d'un autre, ou n'en suit plus ; refusé, et dit, hors de la pile
   *  (`rangeeInconnue`). MyEdO/game#7898 */
  epinglerLObjectif: (objectifId: IdDObjectif, epingle: boolean) => void;
  /** Donne à `membreId`, ou au groupe sans membre, l'Ambition `ambitionId` parmi celles de son emplacement
   *  (`emplacementsDAmbition`), sous sa sorte ou `sorteId`, à la place de celle qu'il porte, ou de `quittee` s'il en porte plusieurs ; refusé, et dit, en combat, d'une Ambition que
   *  l'emplacement n'offre pas, ou à la place d'une qui a avancé depuis la dernière séance ou qui est tenace. CRB 017 l.13, l.68 ; HEPG 17 l.11, l.46 ; MyEdO/game#7315 */
  fixerLAmbition: (ambitionId: IdDAmbition, membreId?: IdDeMembre, sorteId?: IdDeSorteDAmbition, quittee?: IdDAmbition) => void;
  /** Déclare accomplie l'étape `etapeId` d'une Ambition que porte `membreId`, ou le groupe sans membre ; admis aussi en
   *  combat, refusé, et dit, d'une étape qui n'est pas en cours ou qui ne se déclare pas (`declaree`). HEPG 18 l.11 */
  declarerLEtape: (etapeId: IdDEtapeDAmbition, membreId?: IdDeMembre) => void;
  /** Marque VUS par son siège les indices affichés au Carnet, tels qu'affichés (`marquerVus`, #2415). */
  marquerLesIndices: (affiches: readonly IndiceAffiché[]) => void;
}

/** L'Ambition d'un héros (2ᵉ argument) se choisit, et son étape se déclare, au siège qui le tient, celles du groupe au siège du monde.
 *  MyEdO/game#7315 */
const auSiegeDuHerosOuDuMonde: RegleDeSiege = (s, siege, [, heros]) =>
  (heros === undefined ? siege === worldSeat(s) : seatOwns(s, siege, idArg(heros)));

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  epinglerLIndice: { classe: 'invité', qui: 'toujours' },
  epinglerLObjectif: { classe: 'invité', qui: 'toujours' },
  fixerLAmbition: { classe: 'invité', qui: auSiegeDuHerosOuDuMonde, sujets: [1] },
  declarerLEtape: { classe: 'invité', qui: auSiegeDuHerosOuDuMonde, sujets: [1] },
  marquerLesIndices: { classe: 'invité', qui: 'toujours' },
} as const satisfies GestesDe<ActionsDeCampagne>;

export function creerActionsDeCampagne(get: Get, set: Set) {
  return {
    epinglerLIndice: (indiceId, epingle) => {
      if (!get().clues[indiceId]) { refuserGesteDuSiege(get, set, { motif: 'indiceInconnu', id: indiceId }); return; }
      set((s) => ({ clues: poserLEpingle(s.clues, indiceId, epingle) }));
    },
    epinglerLObjectif: (objectifId, epingle) => {
      if (!objectifsDeLaPartie(get().objectives).some((o) => o.id === objectifId)) { refuserGesteDuSiege(get, set, { motif: 'rangeeInconnue', id: objectifId }); return; }
      set((s) => ({
        objectives: s.objectives.map(({ epingle: _avant, ...o }) => (epingle && o.porteur === undefined && o.id === objectifId ? { ...o, epingle: true } : o)),
      }));
    },
    /** NOUVEAUTÉ VUE, MARQUÉE PAR SON SIÈGE : le siège vient de `decidingSeat` (le siège agissant quand
     *  l'hôte applique l'intent d'un invité, sinon le siège local), jamais d'un argument — un siège ne
     *  marque vu que pour lui-même. */
    marquerLesIndices: (affiches) => {
      const s = get();
      const clues = marquerVus(s.clues, affiches, decidingSeat(s));
      if (clues !== s.clues) set({ clues });
    },
    ouvrirLaDesignation: (p) => {
      if (refusDeLaDesignation(get())) return false;
      refuserUnSecondGeste(get(), 'pendingDesignationHeros');
      set({ pendingDesignationHeros: p });
      return true;
    },
    fixerLAmbition: (ambitionId, heroId, sorteId, quittee) => {
      const avant = get();
      if (refuseSi(get, set, () => refusDuBackground(avant) ?? refusDeChoisirLAmbition(avant, ambitionId, heroId, sorteId, quittee))) return;
      const ambition = garanti(ambitionsDeLaPartie(avant.campaignNarratif, catalogueDu(avant)).get(ambitionId), ambitionId, 'Ambition de la partie');
      const autreSorte = sorteId === undefined || sorteId === ambition.sorte.id ? {} : { sorte: sorteId };
      const { porteur, tenues, prochaine, recue } = garanti(emplacementDe(avant, ambitionId, heroId, quittee), ambitionId, 'emplacement de l’Ambition choisie');
      if (prochaine === undefined) quitterLesEtapes(set, tenues.flatMap(({ enPile }) => enPile), porteur);
      set((s) => ({
        ...(recue ? { placesDAmbition: s.placesDAmbition.filter((x) => x !== recue) } : {}),
        ambitionsPrises: [
          ...s.ambitionsPrises.filter((p) => !(p.sorte && p.ambition === ambitionId && duPorteur(porteur)(p))),
          ...(prochaine === undefined && !autreSorte.sorte ? [] : [{ ambition: ambitionId, ...autreSorte, ...(porteur ? { porteur } : {}), ...(prochaine ? { chance: prochaine } : {}) }]),
        ],
      }));
      poserLesEtapes(get, set, ambition, porteur);
    },
    declarerLEtape: (etapeId, heroId) => {
      const etape = etapeADeclarer(get(), etapeId, heroId);
      if (refuseSi(get, set, () => (etape ? null : { motif: 'etapeNonDeclarable' }))) return;
      solderLesObjectifs(get, set, [garanti(etape, etapeId, 'étape à la pile')]);
    },
    remettreLeDocument: (doc) => {
      refuserUnSecondGeste(get(), 'document');
      set((s) => ({ document: { ...doc, remise: s.remisesDeDocument + 1 }, remisesDeDocument: s.remisesDeDocument + 1 }));
    },
  } satisfies FabriqueDuNoyau;
}

/** Le document se ferme et rejoue sa `suite` ; sa sortie est au siège du monde (`SURFACES_HORS_PENDING`). */
export function sortiesDeCampagne(get: Get, set: Set) {
  return {
    document: () => {
      const doc = garanti(get().document, 'document', 'document ouvert');
      set(refermer('document'));
      jouerLesClotures(get, set, doc.suite ?? []);
    },
    // Plus aucun héros vivant à désigner (`MODAL_DEFS.designationHeros.sortieFermee`) : la suite du Flow se joue.
    designationHeros: () => {
      const p = garanti(get().pendingDesignationHeros, 'designationHeros', 'désignation ouverte');
      set(refermer('pendingDesignationHeros'));
      jouerLesClotures(get, set, p.suite ?? []);
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Le héros désigné pour l'état de campagne (`CorpsDesChoix`, EDO 16 l.17), parmi les vivants (`OUVERTS_DU_CHOIX`) :
 *  son identité se fige, la suite du Flow se joue. */
export function choixDeCampagne(get: Get, set: Set) {
  return {
    designationHeros: {
      heros: (heroId) => {
        const p = garanti(get().pendingDesignationHeros, heroId, 'désignation ouverte');
        set((st) => {
          const couple = coupleDIdentite(st.party.find((h) => h.id === heroId), get().catalogue);
          const { [p.etat]: _ancien, ...autres } = st.identitesFigees;
          return {
            etats: { ...st.etats, [p.etat]: heroId },
            identitesFigees: couple ? { ...autres, [p.etat]: couple } : autres,
            ...refermer('pendingDesignationHeros'),
          };
        });
        jouerLesClotures(get, set, p.suite ?? []);
      },
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** Un document en vue : celui d'un auteur, son titre et son texte, le Markdown verbatim de la donnée ; ou les faits
 *  d'un naufrage tels quels. */
export type DocumentEnVue = { genre: 'auteur'; titre: string; texte: string } | DocumentDeNaufrage;

/** Le document remis quand sa fenêtre tient la main (`DocumentEnVue`). */
export function documentEnVue(s: Jeu): DocumentEnVue | null {
  const doc = s.document;
  if (!doc || fenetreDuJeu(s)?.cle !== 'document') return null;
  if (doc.genre === 'naufrage') return { genre: doc.genre, navire: doc.navire, heros: doc.heros, rivage: doc.rivage };
  return { genre: 'auteur', titre: doc.title, texte: doc.text };
}

/** Le texte d'une rumeur au carnet : le libellé de sa rangée, à défaut sa prose. */
const texteDeLaRumeur = (r: NonNullable<ReturnType<typeof rangeeDeRumeur>>) => ('label' in r ? r.label : garanti(r.desc, r.id, 'texte de la rumeur matérialisé'));

/**
 * Carnet d'enquête (#4411) : ses affaires (`affairesDuCarnet`), les rumeurs que la compagnie du groupe tient encore pour vraies
 * (`rumeursDe`), chacune son `id`, son `sujet` et le jour de ce qu'elle rapporte : de prix, son Lieu et ses biens désignés, et son
 * texte ; de site et de détenteur, ce dont elle parle (`sujetDe`) et où elle est née (`neeA`, absent : en chemin), un site
 * que la compagnie a vu dit (`vue`), une rumeur fausse jamais ; et les objectifs que porte le groupe. Un objectif de la partie hors étape d'Ambition (contrat pris au tableau, que son
 * poseur distingue, ou objectif de scène), à la pile (`en-cours`, celui qu'on suit et le geste qui suit chacun dès qu'il y en a deux) ou à l'archive (`rempli`, `echoue` sous `issue`), désigné
 * par son titre, son récit (`texte`), son poseur désigné, son échéance au jour et, en cours, les jours qui restent avant
 * elle (`restant`), son montant au solde, le lieu que sa condition de solde vise (`position`), et son intrigue en cours
 * (`intrigueEnVue`) ; et, sous les mêmes traits et son porteur désigné, celui d'un membre de la compagnie du groupe que voit ce
 * siège (`objectifsEnVue`). Une Ambition de la partie ou d'un membre de la compagnie du groupe (`ambitionsDuPorteur`), son porteur
 * désigné (`designeLePorteur`), accomplie ou non, ce qu'elle rapporte (`recompensesDeLAmbition`), chaque étape franchie
 * hors de la pile, toutes posées d'un coup (`poserLesEtapes`), le geste qui déclare celle qui se déclare, et la sorte sous laquelle elle a été prise (`comme`). Les emplacements d'Ambition (`choix`,
 * `emplacementsDAmbition`) qui en tiennent ou en offrent, chacun à sa place, `seule` pour son porteur ou non : l'Ambition tenue, la raison qui la garde (`refus`), et chaque
 * offerte avec ce qu'elle rapporte, son récit, ses étapes et le geste qui la choisit, à sa sorte ou comme une autre (`comme`).
 * Les jauges de campagne de la compagnie du groupe qui se disent (`jaugesDeCampagneDites`), leur palier et ses effets.
 * MSRC 40 l.174 ; MyEdO/game#7023 ; MyEdO/game#7231 ; MyEdO/game#7315 ; MyEdO/game#7128
 */
export function carnetEnVue(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const cat = catalogueDu(s);
  const membres = membresDeLaCompagnieDuGroupe(s);
  const objectif = (o: Objective & { issue?: 'echoue' }, etat: 'en-cours' | 'rempli' | 'echoue', suivi?: boolean) => ({
    nature: 'objectif' as const,
    objectif: { id: o.id, nom: o.titre } satisfies Designe,
    texte: o.texte,
    ...(o.porteur ? { porteur: designeLePorteur(s, o.porteur) } : {}),
    ...(o.secret && o.porteur ? { secret: true as const } : {}),
    ...(o.poseur === undefined ? {} : { poseur: designeLaCompagnie(s, o.poseur) }),
    ...(o.deadline === undefined ? {} : { echeance: dayIndex(o.deadline) }),
    ...(o.deadline === undefined || etat !== 'en-cours' ? {} : { restant: dayIndex(o.deadline) - dayIndex(s.gameTime) }),
    ...(o.when?.kind === 'position' ? { lieu: { id: o.when.lieu.lieu.id, nom: nomDuLieu(s.worldMap, o.when.lieu.lieu.id) } satisfies Designe } : {}),
    ...(o.montantAuSolde === undefined ? {} : { montantAuSolde: o.montantAuSolde }),
    ...(o.intrigue && etat === 'en-cours' ? { intrigue: intrigueEnVue(s, o) } : {}),
    ...(suivi === undefined ? {} : { suivi, suivre: { verbe: 'epinglerLObjectif', args: [o.id, !o.epingle] } satisfies GesteDuNoyau }),
    etat,
  });
  const enCours = objectifsHorsEtape(s, objectifsDeLaPartie(s.objectives));
  const desHeros = <O extends Objective>(objectifs: readonly O[]): O[] => objectifsDesHeros(s, membres, objectifsEnVue(s, s.net.mySeat, objectifs));
  const suivi = enCours.length > 1 ? objectifEnTete(enCours) : undefined;
  const objectifs = [
    ...enCours.map((o) => objectif(o, 'en-cours', suivi && o === suivi)),
    ...desHeros(s.objectives).map((o) => objectif(o, 'en-cours')),
    ...[...objectifsHorsEtape(s, objectifsDeLaPartie(s.objectifsSoldes)), ...desHeros(s.objectifsSoldes)].map((o) => objectif(o, o.issue === 'echoue' ? 'echoue' : 'rempli')),
  ];
  const porteurs: (PorteurDObjectif | undefined)[] = [undefined, ...membres.map((h) => ({ heros: h.id }))];
  const duGroupe: Pick<Combatant, 'progression'> = coeurDeLaPartie(cat) === '5e' ? { progression: '5e' } : {};
  const ambitions = porteurs.flatMap((porteur) => ambitionsDuPorteur(s, porteur).map(({ ambition, sorte, enPile, accomplie }) => ({
    nature: 'ambition' as const,
    ambition: { id: ambition.id, nom: ambition.titre } satisfies Designe,
    ...(porteur ? { porteur: designeLePorteur(s, porteur) } : {}),
    accomplie,
    recompenses: recompensesDeLAmbition(porteur && 'heros' in porteur ? garanti(membres.find((h) => h.id === porteur.heros), porteur.heros, 'membre du groupe') : duGroupe, sorte, cat),
    comme: sorte.id === ambition.sorte.id ? null : { id: sorte.id, nom: sorte.label } satisfies Designe,
    etapes: ambition.etapes.map((e) => ({ etape: { id: e.id, nom: e.desc ?? e.id } satisfies Designe, franchie: !enPile.includes(e),
      declarer: e.declaree && enPile.includes(e) ? { verbe: 'declarerLEtape', args: [e.id, ...(porteur && 'heros' in porteur ? [porteur.heros] : [])] } satisfies GesteDuNoyau : null })),
  })));
  /** Le geste nomme la sorte prise et l'Ambition quittée quand son héros a plusieurs emplacements à cette place. */
  const argsDuChoix = (a: Ambition, { place, heros, tenues }: EmplacementDAmbition, sorteId?: string) => {
    if (!heros) return [a.id];
    const plusieurs = emplacements.filter((e) => e.heros?.id === heros.id && e.place.id === place.id).length > 1;
    const quittee = plusieurs ? tenues.map(({ ambition }) => ambition.id) : [];
    return [a.id, heros.id, ...(sorteId !== undefined || quittee.length ? [sorteId ?? a.sorte.id] : []), ...quittee];
  };
  const emplacements = emplacementsDAmbition(s).filter((e) => e.tenues.length || e.offertes.length);
  const choix = emplacements.map((emplacement) => {
    const { place, seule, heros, tenues, refus, offertes, prochaine } = emplacement;
    return {
      place: { id: place.id, nom: place.label } satisfies Designe,
      seule,
      ...(heros ? { heros: { id: heros.id, nom: nomDe(heros) } satisfies Designe } : {}),
      tenue: prochaine === undefined ? tenues[0]?.ambition.id ?? null : null,
      prochaine: prochaine ?? null,
      refus,
      offertes: offertes.map((a) => ({
        ambition: { id: a.id, nom: a.titre } satisfies Designe,
        recompenses: recompensesDeLAmbition(heros ?? duGroupe, sorteDe(a, s, emplacement.porteur), cat),
        recit: garanti(a.desc, a.id, 'récit de l’Ambition matérialisé'),
        etapes: a.etapes.map((e): Designe => ({ id: e.id, nom: e.desc ?? e.id })),
        choisir: { verbe: 'fixerLAmbition', args: argsDuChoix(a, emplacement) } satisfies GesteDuNoyau,
        comme: sortesDePrise(emplacement, a).map((x) => ({
          sorte: { id: x.id, nom: x.label } satisfies Designe,
          choisir: { verbe: 'fixerLAmbition', args: argsDuChoix(a, emplacement, x.id) } satisfies GesteDuNoyau,
        })),
      })),
    };
  });
  const rumeurs = rumeursDe(s, s.compagnieDuGroupe).filter((r) => r.genre !== 'garnison' || !r.vue).map((r) => (r.genre !== 'prix' ? {
    id: cleDeLaRumeur(r),
    genre: r.genre,
    sujet: sujetDe(s, r),
    ...(r.neeA === undefined ? {} : { neeA: designeLeLieu(s.worldMap, r.neeA) }),
    ...(r.genre === 'site' && r.vue ? { vue: r.vue } : {}),
    jour: r.jour,
  } : {
    id: ['prix', r.table, r.rangee, r.sens, r.placeId].join('/'),
    genre: r.genre,
    lieu: { id: r.placeId, nom: (s.worldMap && placeById(s.worldMap, r.placeId)?.label) ?? r.placeId } satisfies Designe,
    biens: r.biens.map((id): Designe => ({ id, nom: nomDeLaCargaison(id, cat) })),
    texte: texteDeLaRumeur(garanti(rangeeDeRumeur(r.rangee, r.table, cat), r.rangee, 'rangée de la table des rumeurs')),
    jour: r.jour,
  }));
  const jauges = jaugesDeCampagneDites(s.jauges, cat).map(({ jauge, palier, effets }) => ({
    jauge: { id: jauge.id, nom: jauge.label } satisfies Designe,
    palier: { id: palier.id, nom: palier.label } satisfies Designe,
    effets,
  }));
  return { affaires: affairesDuCarnet(s), rumeurs, objectifs: [...objectifs, ...ambitions], choix, jauges };
}

/**
 * Les affaires du carnet d'enquête (#4411). Seules les étapes effectivement franchies donnent accès à leur prose et au
 * document qu'elles croisent. Une lecture ne rejoue jamais la suite du document. La nouveauté appartient au siège.
 */
function affairesDuCarnet(s: Pick<Jeu, 'campaignNarratif' | 'clues' | 'worldMap'> & Parameters<typeof decidingSeat>[0]) {
  const n = s.campaignNarratif;
  if (!n || !Object.keys(s.clues).length) return [];
  const document = documentDuNarratif(n);
  const siege = decidingSeat(s);
  return n.affaires.flatMap((affaire) => {
    const indices = n.indices.flatMap((indice) => {
      const { id } = indice;
      const etat = s.clues[id];
      if (!etat || indice.affaireId !== affaire.id) return [];
      const lectures = [...etat.historique].reverse().map(({ stade }) => {
        const lu = garanti(indice.stades.find((e) => e.id === stade), stade, 'stade de l’indice révélé');
        const doc = lu.documentId ? document(lu.documentId) : null;
        return { stade, texte: lu.prose, document: doc && { id: doc.id, titre: doc.titre, texte: doc.prose } };
      });
      return [{
        id, titre: indice.titre, genre: indice.kind, ecarte: etat.statut === 'refute', epingle: !!etat.épinglé, lectures,
        mene: indice.mene ? designeLeLieu(s.worldMap, indice.mene.id) : null,
        epingler: { verbe: 'epinglerLIndice', args: [id, !etat.épinglé] } satisfies GesteDuNoyau,
        nouveau: estNouveauPour(etat, siege) ? affichageDe(id, etat) : null,
      }];
    }).sort((a, b) => Number(b.epingle) - Number(a.epingle));
    const nouveaux = indices.flatMap((i) => i.nouveau ? [i.nouveau] : []);
    const lire: GesteDuNoyau | null = nouveaux.length ? { verbe: 'marquerLesIndices', args: [nouveaux] } : null;
    return indices.length ? [{ id: affaire.id, titre: affaire.titre, indices, lire }] : [];
  });
}

/** Ne projette que la fenêtre arbitrée. L'invite de désignation ne révèle jamais la clé d'état de l'auteur. */
export function chapitreEnVue(s: Jeu, cle: FenetreDuJeu['cle']) {
  switch (cle) {
    case 'designationHeros': {
      const invite = s.pendingDesignationHeros?.invite;
      return invite ? { genre: 'invite' as const, texte: invite } : null;
    }
    case 'ouverture': {
      const o = s.pendingOuverture;
      return o && { genre: 'debut' as const, surtitre: o.surtitre, chapitre: o.chapitre, titre: o.titre, sousTitre: o.sousTitre?.texte, texte: o.pitch };
    }
    case 'finDeChapitre': {
      const r = s.pendingChapterRecap;
      return r && { genre: 'bilan' as const, titre: r.titre, sousTitre: r.sousTitre, px: r.px,
        objectifs: r.objectifs, tombes: r.tombes.map((h) => h.label), lieux: r.lieux, campagne: s.campaignNarratif?.ouverture ?? null };
    }
    default: return null;
  }
}
