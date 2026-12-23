/** Mémoire de campagne : carnet d'indices, documents remis, héros désignés. */
import { affichageDe, estNouveauPour, poserLEpingle, marquerVus } from './monde/clues';
import { ambitionDuNarratif, documentDuNarratif } from './monde/resolveursDuNarratif';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { IdDeHeros } from './designations';
import { decidingSeat } from './netOwnership';
import { coupleDIdentite } from './monde/identites';
import { contexteDuPorteur, designeLePorteur, jouerLesClotures, poserLesEtapes, refuserUnSecondGeste } from './combatEffects';
import { fenetreDuJeu, type FenetreDuJeu } from './combatAuto';
import type { Get, Set } from './flowTypes';
import { memeCleDObjectif, objectifsDeLaPartie, type Jeu, type Objective, type PorteurDObjectif } from './etat';
import { ambitionsDuPorteur } from './partyFlow';
import { compagnieTenante, designeLaCompagnie, membresDeLaCompagnieDuGroupe } from './compagnies';
import { refusDuBackground, refuseSi } from './verrousDeFiche';
import { dayIndex } from '../engine/clock';
import { evalCondition } from '../engine/flowCore';
import { MODELES_DE_PROGRESSION, modeleDe, pxDuBareme, type AxeDuGroupe, type RecompenseDeSeance } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { nomDe } from '../engine/nom';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import { garanti } from '../lib/garanti';
import { refuserGesteDuSiege } from './refusVisible';
import type { SourceRef } from '../data/schemas/grammaire/valeurs';
import type { DocumentDeNaufrage } from './shipwreck';
import type { Designe, RaisonDuRefus } from '../engine/journal';
import { findCargoById } from '../engine/cargo';
import { rangeeDeRumeur } from '../engine/landCargo';
import { nomDuLieu, placeById } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { intrigueEnVue } from './intrigueFlow';

/** Le document d'auteur remis (Effet `document`) : `text` = Markdown, un paragraphe par bloc séparé d'une ligne vide ;
 *  `documentId` = l'entrée de `narratif.documents` remise, dont le texte est la prose du paquet. */
export interface DocumentDAuteur { genre: 'auteur'; title: string; text: string; source?: SourceRef; documentId?: string }

/** Le document remis : celui d'un auteur, ou les faits d'un naufrage que l'hôte rédige. */
export type DocumentRemis = DocumentDAuteur | DocumentDeNaufrage;

/** Pourquoi la désignation d'un héros (`ouvrirLaDesignation`) ne s'ouvre pas : aucun héros vivant ; `null` sinon. PUR. */
export const refusDeLaDesignation = (s: Pick<Jeu, 'party'>): RaisonDuRefus | null => (s.party.some((h) => !h.dead) ? null : { motif: 'sansHerosVivant' });

/** Un emplacement d'Ambition de la compagnie du groupe : celui d'un héros, à son id, ou celui du groupe à une case de son
 *  modèle (`caseDuTermeDeGroupe`) ; les Ambitions qu'il tient, si l'une a avancé depuis la dernière séance (`entamee`), et
 *  celles qu'il offre. MyEdO/game#7315 */
interface EmplacementDAmbition {
  id: IdDeHeros | AxeDuGroupe;
  heros?: Combatant;
  porteur: PorteurDObjectif | undefined;
  tenues: ReturnType<typeof ambitionsDuPorteur>;
  entamee: boolean;
  offertes: Ambition[];
}

/** Les emplacements d'Ambition de la compagnie du groupe : un par héros vivant, réserve comprise, hors Homme de main et
 *  hors membre que tient l'IA (`compagnieTenante`), et, si le siège mène la compagnie, un du groupe par case de l'édition de la partie. Chacun offre les Ambitions de son genre qu'il n'a ni portées ni
 *  accomplies, qu'un indice révélé fait connaître si un indice les révèle (`indiceSchema.ambitionId`), et dont aucune étape
 *  à franchir n'est déjà vraie à son porteur (`contexteDuPorteur`). PUR.
 *  CRB 017 l.13, l.23, l.68 ; CRB 101 l.17 ; MyEdO/game#7312 ; MyEdO/game#7315 */
export function emplacementsDAmbition(s: Jeu & Partial<CatalogueDeLaPartie>): EmplacementDAmbition[] {
  const cat = catalogueDu(s);
  const { ambitions = [], indices = [] } = s.campaignNarratif ?? {};
  if (!ambitions.length) return [];
  const connue = (a: Ambition) => {
    const revelateurs = indices.filter((i) => i.ambitionId === a.id);
    return !revelateurs.length || revelateurs.some((i) => s.clues[i.id]);
  };
  const emplacement = (id: EmplacementDAmbition['id'], porteur: PorteurDObjectif | undefined, duGenre: (a: Ambition) => boolean, heros?: Combatant): EmplacementDAmbition => {
    const portees = ambitionsDuPorteur(s, porteur).filter(({ ambition }) => duGenre(ambition));
    const tenues = portees.filter(({ enPile }) => enPile.length > 0);
    const cc = contexteDuPorteur(s, porteur);
    const franchie = (e: Ambition['etapes'][number]) => s.etapesFranchies.some((f) => memeCleDObjectif(f, { id: e.id, porteur }));
    return {
      id, porteur, tenues, entamee: tenues.some(({ soldees }) => soldees.length > 0), ...(heros ? { heros } : {}),
      offertes: ambitions.filter((a) => duGenre(a) && connue(a) && !portees.some(({ ambition }) => ambition.id === a.id)
        && a.etapes.every((e) => franchie(e) || !(cc && evalCondition(e.quand, cc, cat)))),
    };
  };
  const { caseDuTermeDeGroupe } = MODELES_DE_PROGRESSION[coeurDeLaPartie(cat)];
  return [
    ...membresDeLaCompagnieDuGroupe(s).filter((h) => h.kind === 'heros' && !h.dead && h.patron === undefined && !compagnieTenante(s, h.id))
      .map((h) => emplacement(h.id, { heros: h.id }, (a) => a.groupe === undefined, h)),
    ...(compagnieTenante(s, s.compagnieDuGroupe) ? [] : [...new Set(Object.values(caseDuTermeDeGroupe))]).map((axe) => emplacement(axe, undefined, (a) => a.groupe !== undefined && caseDuTermeDeGroupe[a.groupe] === axe)),
  ];
}

/** L'emplacement de `heroId` (absent : du groupe) qui offre l'Ambition `ambitionId`. */
const emplacementDe = (s: Jeu & Partial<CatalogueDeLaPartie>, ambitionId: string, heroId: string | undefined) =>
  emplacementsDAmbition(s).find((e) => e.heros?.id === heroId && e.offertes.some((a) => a.id === ambitionId));

/** Ce qui refuse de choisir l'Ambition `ambitionId` pour `heroId` (absent : pour le groupe) : aucun emplacement ne la lui
 *  offre, ou celle qu'il tient a avancé depuis la dernière séance ; `null` sinon. CRB 017 l.13 ; MyEdO/game#7315 */
function refusDeChoisirLAmbition(s: Jeu & Partial<CatalogueDeLaPartie>, ambitionId: string, heroId: string | undefined): RaisonDuRefus | null {
  const e = emplacementDe(s, ambitionId, heroId);
  if (!e) return { motif: 'ambitionNonOfferte' };
  return e.entamee ? { motif: 'ambitionEntamee' } : null;
}

/** Un gain d'Ambition : des PX, ou des Points de Destin. */
export type GainDAmbition = { px: number } | { destin: number };

/** Ce que rapporte une Ambition à son porteur, sous le modèle de `h` : à chaque séance où elle avance (`progres`, personnelle),
 *  puis accomplie (`accomplissement`), payée au solde (`auSolde`) ou à la fenêtre de fin de séance.
 *  CRB 017 l.23, l.25, l.70 ; LDB 05 l.799, l.837, l.841 */
function recompensesDeLAmbition(h: Pick<Combatant, 'progression'>, groupe: AxeDuGroupe | undefined) {
  const m = modeleDe(h);
  const gain = (r: RecompenseDeSeance | undefined): GainDAmbition | undefined => (r === undefined ? undefined : 'bareme' in r ? { px: pxDuBareme(h, r) } : 'destin' in r ? { destin: r.destin } : undefined);
  return {
    progres: groupe === undefined ? gain(m.finDeSeance.ambitionPersonnelleProgres) : undefined,
    accomplissement: gain(m.accomplissement?.[groupe === undefined ? 'personnelle' : 'groupe']
      ?? m.finDeSeance[groupe === undefined ? 'ambitionPersonnelleLongue' : m.caseDuTermeDeGroupe[groupe]]),
    auSolde: m.accomplissement !== undefined,
  };
}

export function creerActionsDeCampagne(get: Get, set: Set) {
  return {
    epinglerLIndice: (indiceId, epingle) => {
      if (!get().clues[indiceId]) { refuserGesteDuSiege(get, set, { motif: 'indiceInconnu', id: indiceId }); return; }
      set((s) => ({ clues: poserLEpingle(s.clues, indiceId, epingle) }));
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
    fixerLAmbition: (ambitionId, heroId) => {
      const avant = get();
      if (refuseSi(get, set, () => refusDuBackground(avant) ?? refusDeChoisirLAmbition(avant, ambitionId, heroId))) return;
      const { porteur, tenues } = garanti(emplacementDe(avant, ambitionId, heroId), ambitionId, 'emplacement de l’Ambition choisie');
      const quittees = tenues.flatMap(({ enPile }) => enPile.map((e) => ({ id: e.id, porteur })));
      set((s) => ({ objectives: s.objectives.filter((o) => !quittees.some((q) => memeCleDObjectif(o, q))) }));
      poserLesEtapes(get, set, garanti(ambitionDuNarratif(avant.campaignNarratif)(ambitionId), ambitionId, 'Ambition du narratif'), porteur);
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
      set({ document: null });
      jouerLesClotures(get, set, doc.suite ?? []);
    },
    // Plus aucun héros vivant à désigner (`MODAL_DEFS.designationHeros.sortieFermee`) : la suite du Flow se joue.
    designationHeros: () => {
      const p = garanti(get().pendingDesignationHeros, 'designationHeros', 'désignation ouverte');
      set({ pendingDesignationHeros: null });
      jouerLesClotures(get, set, p.suite ?? []);
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Le héros désigné pour l'état de campagne (`CorpsDesChoix`, EDO 02 l.91), parmi les vivants (`OUVERTS_DU_CHOIX`) :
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
            pendingDesignationHeros: null,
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

/** Le texte d'une rumeur au carnet : la prose de sa rangée, à défaut son libellé. */
const texteDeLaRumeur = (r: NonNullable<ReturnType<typeof rangeeDeRumeur>>) => ('desc' in r ? r.desc : r.label);

/**
 * Carnet d'enquête (#4411) : ses affaires (`affairesDuCarnet`), les rumeurs commerciales que la compagnie du groupe a
 * entendues (`TradeRumour.porteur`), chacune son Lieu et ses biens désignés, son texte et le jour où elle l'a entendue, et
 * les objectifs que porte le groupe. Un objectif de la partie hors étape d'Ambition (contrat pris au tableau, que son
 * poseur distingue, ou objectif de scène), à la pile (`en-cours`) ou à l'archive (`rempli`, `echoue` sous `issue`), désigné
 * par son titre, son récit (`texte`), son poseur désigné, son échéance au jour et, en cours, les jours qui restent avant
 * elle (`restant`), son montant au solde, le lieu que sa condition de solde vise (`position`), et son intrigue en cours
 * (`intrigueEnVue`). Une Ambition de la partie ou d'un membre de la compagnie du groupe (`ambitionsDuPorteur`), son porteur
 * désigné (`designeLePorteur`), accomplie ou non, ce qu'elle rapporte (`recompensesDeLAmbition`), chaque étape franchie
 * hors de la pile, toutes posées d'un coup (`poserLesEtapes`). Les emplacements d'Ambition (`choix`,
 * `emplacementsDAmbition`) qui en tiennent ou en offrent : l'Ambition tenue, la raison qui la garde (`refus`), et chaque
 * offerte avec son récit, ses étapes et le geste qui la choisit.
 * MSRC 13 l.180 ; MyEdO/game#7023 ; MyEdO/game#7231 ; MyEdO/game#7315
 */
export function carnetEnVue(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const cat = catalogueDu(s);
  const etapes = new Set((s.campaignNarratif?.ambitions ?? []).flatMap((a) => a.etapes.map((e) => e.id)));
  const objectif = (o: Objective & { issue?: 'echoue' }, etat: 'en-cours' | 'rempli' | 'echoue') => ({
    nature: 'objectif' as const,
    objectif: { id: o.id, nom: o.titre } satisfies Designe,
    texte: o.text,
    ...(o.poseur === undefined ? {} : { poseur: designeLaCompagnie(s, o.poseur) }),
    ...(o.deadline === undefined ? {} : { echeance: dayIndex(o.deadline) }),
    ...(o.deadline === undefined || etat !== 'en-cours' ? {} : { restant: dayIndex(o.deadline) - dayIndex(s.gameTime) }),
    ...(o.quand?.kind === 'position' ? { lieu: { id: o.quand.lieu.lieu.id, nom: nomDuLieu(s.worldMap, o.quand.lieu.lieu.id) } satisfies Designe } : {}),
    ...(o.montantAuSolde === undefined ? {} : { montantAuSolde: o.montantAuSolde }),
    ...(o.intrigue && etat === 'en-cours' ? { intrigue: intrigueEnVue(s, o) } : {}),
    etat,
  });
  const objectifs = [
    ...objectifsDeLaPartie(s.objectives).filter((o) => !etapes.has(o.id)).map((o) => objectif(o, 'en-cours')),
    ...objectifsDeLaPartie(s.objectifsSoldes).filter((o) => !etapes.has(o.id)).map((o) => objectif(o, o.issue === 'echoue' ? 'echoue' : 'rempli')),
  ];
  const membres = membresDeLaCompagnieDuGroupe(s);
  const porteurs: (PorteurDObjectif | undefined)[] = [undefined, ...membres.map((h) => ({ heros: h.id }))];
  const duGroupe: Pick<Combatant, 'progression'> = coeurDeLaPartie(cat) === '5e' ? { progression: '5e' } : {};
  const ambitions = porteurs.flatMap((porteur) => ambitionsDuPorteur(s, porteur).map(({ ambition, enPile, accomplie }) => ({
    nature: 'ambition' as const,
    ambition: { id: ambition.id, nom: ambition.titre } satisfies Designe,
    ...(porteur ? { porteur: designeLePorteur(s, porteur) } : {}),
    accomplie,
    recompenses: recompensesDeLAmbition(porteur && 'heros' in porteur ? garanti(membres.find((h) => h.id === porteur.heros), porteur.heros, 'membre du groupe') : duGroupe, ambition.groupe),
    etapes: ambition.etapes.map((e) => ({ etape: { id: e.id, nom: e.desc ?? e.id } satisfies Designe, franchie: !enPile.includes(e) })),
  })));
  const choix = emplacementsDAmbition(s).filter((e) => e.tenues.length || e.offertes.length).map(({ id, heros, tenues, entamee, offertes }) => ({
    id,
    ...(heros ? { heros: { id: heros.id, nom: nomDe(heros) } satisfies Designe } : {}),
    tenue: tenues[0]?.ambition.id ?? null,
    refus: entamee ? { motif: 'ambitionEntamee' } satisfies RaisonDuRefus : null,
    recompenses: recompensesDeLAmbition(heros ?? duGroupe, heros ? undefined : id as AxeDuGroupe),
    offertes: offertes.map((a) => ({
      ambition: { id: a.id, nom: a.titre } satisfies Designe,
      recit: garanti(a.desc, a.id, 'récit de l’Ambition matérialisé'),
      etapes: a.etapes.map((e): Designe => ({ id: e.id, nom: e.desc ?? e.id })),
      choisir: { verbe: 'fixerLAmbition', args: heros ? [a.id, heros.id] : [a.id] } satisfies GesteDuNoyau,
    })),
  }));
  const rumeurs = s.tradeRumours.filter((r) => r.porteur === s.compagnieDuGroupe).map((r) => ({
    lieu: { id: r.placeId, nom: (s.worldMap && placeById(s.worldMap, r.placeId)?.label) ?? r.placeId } satisfies Designe,
    biens: r.biens.map((id): Designe => ({ id, nom: findCargoById(id, cat)?.label ?? id })),
    texte: texteDeLaRumeur(garanti(rangeeDeRumeur(r.rangee, r.table, cat), r.rangee, 'rangée de la table des rumeurs')),
    jour: r.heardDay,
  }));
  return { affaires: affairesDuCarnet(s), rumeurs, objectifs: [...objectifs, ...ambitions], choix };
}

/**
 * Les affaires du carnet d'enquête (#4411). Seules les étapes effectivement franchies donnent accès à leur prose et au
 * document qu'elles croisent. Une lecture ne rejoue jamais la suite du document. La nouveauté appartient au siège.
 */
function affairesDuCarnet(s: Pick<Jeu, 'campaignNarratif' | 'clues' | 'net'>) {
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
