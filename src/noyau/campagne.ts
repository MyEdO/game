/** Mémoire de campagne : carnet d'indices, documents remis, héros désignés. */
import { affichageDe, estNouveauPour, poserLEpingle, marquerVus } from './monde/clues';
import { documentDuNarratif } from './monde/resolveursDuNarratif';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { decidingSeat } from './netOwnership';
import { coupleDIdentite } from './monde/identites';
import { designeLePorteur, jouerLesClotures, refuserUnSecondGeste } from './combatEffects';
import { fenetreDuJeu, type FenetreDuJeu } from './combatAuto';
import type { Get, Set } from './flowTypes';
import { objectifsDeLaPartie, type Jeu, type Objective, type PorteurDObjectif } from './etat';
import { ambitionsDuPorteur } from './partyFlow';
import { designeLaCompagnie, membresDeLaCompagnieDuGroupe } from './compagnies';
import { dayIndex } from '../engine/clock';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import { garanti } from '../lib/garanti';
import { refuserGesteDuSiege } from './refusVisible';
import { t } from '../i18n';
import type { SourceRef } from '../data/schemas/grammaire/valeurs';
import type { DocumentDeNaufrage } from './shipwreck';
import type { Designe, RaisonDuRefus } from '../engine/journal';
import { findCargoById } from '../engine/cargo';
import { rangeeDeRumeur } from '../engine/landCargo';
import { nomDuLieu, placeById } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Le document d'auteur remis (Effet `document`) : `text` = Markdown, un paragraphe par bloc séparé d'une ligne vide ;
 *  `documentId` = l'entrée de `narratif.documents` remise, dont le texte est la prose du paquet. */
export interface DocumentDAuteur { genre: 'auteur'; title: string; text: string; source?: SourceRef; documentId?: string }

/** Le document remis : celui d'un auteur, ou les faits d'un naufrage que l'hôte rédige. */
export type DocumentRemis = DocumentDAuteur | DocumentDeNaufrage;

/** Pourquoi la désignation d'un héros (`ouvrirLaDesignation`) ne s'ouvre pas : aucun héros vivant ; `null` sinon. PUR. */
export const refusDeLaDesignation = (s: Pick<Jeu, 'party'>): RaisonDuRefus | null => (s.party.some((h) => !h.dead) ? null : { motif: 'sansHerosVivant' });

export function creerActionsDeCampagne(get: Get, set: Set) {
  return {
    epinglerLIndice: (indiceId, epingle) => {
      if (!get().clues[indiceId]) { refuserGesteDuSiege(get, set, t('carnet.refus.indiceInconnu', { id: indiceId })); return; }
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

/**
 * Carnet d'enquête (#4411) : ses affaires (`affairesDuCarnet`), les rumeurs commerciales que la compagnie du groupe a
 * entendues (`TradeRumour.porteur`), chacune son Lieu et ses biens désignés, son texte et le jour où elle l'a entendue, et
 * les objectifs que porte le groupe. Un objectif de la partie hors étape d'Ambition (contrat pris au tableau, que son
 * poseur distingue, ou objectif de scène), à la pile (`en-cours`) ou à l'archive (`rempli`, `echoue` sous `issue`), désigné
 * par son titre, son récit (`texte`), son poseur désigné, son échéance au jour et, en cours, les jours qui restent avant
 * elle (`restant`), son montant au solde, et le lieu que sa condition de solde vise (`position`). Une Ambition de la partie ou d'un membre de la compagnie du groupe (`ambitionsDuPorteur`), son porteur
 * désigné (`designeLePorteur`), chaque étape franchie hors de la pile, toutes posées d'un coup (`poserAmbition`).
 * MSRC 13 l.180 ; MyEdO/game#7023 ; MyEdO/game#7231
 */
export function carnetEnVue(s: Pick<Jeu, 'gameTime' | 'campaignNarratif' | 'clues' | 'net' | 'tradeRumours' | 'compagnieDuGroupe' | 'worldMap' | 'objectives' | 'objectifsSoldes' | 'party' | 'compagnies'> & Partial<CatalogueDeLaPartie>) {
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
    etat,
  });
  const objectifs = [
    ...objectifsDeLaPartie(s.objectives).filter((o) => !etapes.has(o.id)).map((o) => objectif(o, 'en-cours')),
    ...objectifsDeLaPartie(s.objectifsSoldes).filter((o) => !etapes.has(o.id)).map((o) => objectif(o, o.issue === 'echoue' ? 'echoue' : 'rempli')),
  ];
  const porteurs: (PorteurDObjectif | undefined)[] = [undefined, ...membresDeLaCompagnieDuGroupe(s).map((h) => ({ heros: h.id }))];
  const ambitions = porteurs.flatMap((porteur) => ambitionsDuPorteur(s, porteur).map(({ ambition, enPile }) => ({
    nature: 'ambition' as const,
    ambition: { id: ambition.id, nom: ambition.desc ?? ambition.id } satisfies Designe,
    ...(porteur ? { porteur: designeLePorteur(s, porteur) } : {}),
    etapes: ambition.etapes.map((e) => ({ etape: { id: e.id, nom: e.desc ?? e.id } satisfies Designe, franchie: !enPile.includes(e) })),
  })));
  const rumeurs = s.tradeRumours.filter((r) => r.porteur === s.compagnieDuGroupe).map((r) => ({
    lieu: { id: r.placeId, nom: (s.worldMap && placeById(s.worldMap, r.placeId)?.label) ?? r.placeId } satisfies Designe,
    biens: r.biens.map((id): Designe => ({ id, nom: findCargoById(id, cat)?.label ?? id })),
    texte: garanti(rangeeDeRumeur(r.rangee, cat), r.rangee, 'rangée du Tableau des rumeurs').desc,
    jour: r.heardDay,
  }));
  return { affaires: affairesDuCarnet(s), rumeurs, objectifs: [...objectifs, ...ambitions] };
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
