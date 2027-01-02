/** L'échange, à quai, de la pièce d'un poste de navire contre un engin possédé. DPG 27 l.96 ; MyEdO/game#7899 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import type { CorpsDuNavire } from '../engine/corpsDuNavire';
import { chargeLArme } from '../engine/items/munitions';
import { recevoirLesObjets } from '../engine/items/reception';
import { entreeDeGeste, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { surpoidsDesPieces } from '../engine/piecesDuBord';
import { possessionCapacity, possessionLabel, possessionLoadEnc, type NavirePossede, type PieceGardee, type Possession } from '../engine/possession';
import type { FireArc } from '../engine/types';
import { garanti } from '../lib/garanti';
import { possessionLaOuEstLeGroupe } from './compagnies';
import { nomDuNavire } from './carriers';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { ecrireActeur, rencontreEngagee } from './monde/combatants';
import { piecesDeSerie } from './monde/coqueDeCampagne';
import { refusAQuai } from './portFlow';
import { inscrireLaPossession, refusDAcces, refusDeDetention } from './possessionsFlow';
import { refuserGeste } from './refusVisible';
import type { IdDePossession, IdDePosteAArmer } from './designations';
import type { GestesDe } from './classesDesActions';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;
type Navire = CorpsDuNavire & { uid: string; label?: string };
type EnginPossede = Extract<Possession, { nature: 'engin' }>;

/** Un poste de série d'un navire que le groupe a sous la main, et la pièce qu'il tient. */
export interface PosteAArmer { navire: Navire; piece: PieceGardee; serie: string; bord?: FireArc }

/** Les navires du groupe là où il est : celui qu'il mène, puis ceux du registre. */
const naviresSurPlace = (s: Partie): Navire[] =>
  [...(s.vessel ? [s.vessel] : []), ...s.possessions.filter((p): p is NavirePossede => p.nature === 'navire' && !p.destroyed && possessionLaOuEstLeGroupe(s, p))];

/** Les postes des navires que le groupe a sous la main. PUR. */
export const postesAArmer = (s: Partie, cat: Catalogue): PosteAArmer[] =>
  naviresSurPlace(s).flatMap((navire) => piecesDeSerie(navire, cat).map((poste) => ({ navire, ...poste })));

/** `navire`, la pièce `piece` au poste qu'elle nomme. */
const avecLaPiece = <N extends Navire>(navire: N, piece: PieceGardee): N =>
  ({ ...navire, pieces: [...(navire.pieces ?? []).filter((p) => p.item.uid !== piece.item.uid), piece] });

/** La pièce que devient l'engin `p` au poste `poste` : le coffre garde les munitions qu'elle charge. MDG 57 l.45-59 */
function pieceMontee(p: EnginPossede, { piece }: PosteAArmer, cat: Catalogue): { neuve: PieceGardee; rendues: NonNullable<PieceGardee['ammo']> } {
  const charge = (m: NonNullable<PieceGardee['ammo']>[number]) => chargeLArme((id) => entreeDe('trappings', id, cat), m, p.exemplaire, cat);
  const coffre = piece.item.destroyed ? [] : piece.ammo ?? [];
  return { neuve: { item: { ...p.exemplaire, uid: piece.item.uid }, ammo: coffre.filter(charge) }, rendues: coffre.filter((m) => !charge(m)) };
}

/** Ce qui empêche de monter l'engin possédé `uid` au poste `poste` : il n'est pas au groupe ni sous sa main, ne se monte sur aucun navire, le
 *  navire n'est pas à quai, la pièce qui y est ne tire plus, ou un navire du registre ne porte pas ce poids : à bord de celui qu'on mène, l'engin pèse déjà
 *  (`aBordDuNavire`). PUR. */
export function refusDeMonterLaPiece(s: Partie, uid: string, poste: PosteAArmer | undefined): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const p = s.possessions.find((x) => x.uid === uid);
  const refus: RaisonDuRefus | null = refusDeDetention(s, p) ?? (rencontreEngagee(s) ? { motif: 'batailleEnCours' } : refusDAcces(s, p, undefined, cat));
  if (refus) return refus;
  if (p?.nature !== 'engin' || !poste) return { motif: 'aucunPosteAArmer' };
  if (p.items.length) return { motif: 'possessionChargee', chose: dataLabel(possessionLabel(p, cat)) };
  const fiche = entreeDe('siegeEngines', p.exemplaire.trappingId, cat);
  if (p.exemplaire.trappingId !== poste.serie && (fiche?.categorie !== 'distance' || fiche.surSonVehicule || typeof fiche.enc !== 'number')) return { motif: 'pieceSansAffut', piece: dataLabel(possessionLabel(p, cat)) };
  if (poste.piece.horsService) return { motif: 'pieceHorsService', arme: dataLabel(poste.piece.item.label) };
  if (poste.navire.uid === s.vessel?.uid) return refusAQuai(s);
  const hote = garanti(s.possessions.find((x) => x.uid === poste.navire.uid), poste.navire.uid, 'navire du poste');
  const enPlus = surpoidsDesPieces(avecLaPiece(poste.navire, pieceMontee(p, poste, cat).neuve), cat) - surpoidsDesPieces(poste.navire, cat);
  return enPlus > Math.max(0, (possessionCapacity(hote, cat) ?? 0) - possessionLoadEnc(hote, s.possessions, cat)) ? { motif: 'calePleine' } : null;
}

/** Monte l'engin possédé `uid` au poste `posteUid` d'un navire du groupe. La pièce qu'il remplace, si elle n'est pas détruite, devient
 *  l'engin de son propriétaire, qui reçoit les munitions que la neuve ne charge pas. DPG 27 l.96 */
export function monterLaPiece(get: Get, set: Set, uid: string, posteUid: string): void {
  const s = get(), cat = s.catalogue;
  const poste = postesAArmer(s, cat).find((x) => x.piece.item.uid === posteUid);
  const refus = refusDeMonterLaPiece(s, uid, poste);
  if (refus) return void refuserGeste(get, set, refus);
  const { navire, piece } = garanti(poste, posteUid, 'poste à armer');
  const engin = s.possessions.find((p) => p.uid === uid) as EnginPossede;
  const { neuve, rendues } = pieceMontee(engin, { navire, piece } as PosteAArmer, cat);
  set((x) => ({
    ...(x.vessel?.uid === navire.uid ? { vessel: avecLaPiece(x.vessel, neuve) } : {}),
    possessions: x.possessions.flatMap((p) => (p.uid === uid ? [] : p.uid === navire.uid && p.nature === 'navire' ? [avecLaPiece(p, neuve)] : [p])),
  }));
  if (!piece.item.destroyed && piece.item.trappingId) {
    const rendu = inscrireLaPossession(get, set, { nature: 'engin', trappingId: piece.item.trappingId, ownerId: engin.ownerId, location: engin.location, items: [] });
    set((x) => ({ possessions: x.possessions.map((p) => (p.uid === rendu && p.nature === 'engin' ? { ...p, exemplaire: { ...piece.item, uid: p.exemplaire.uid } } : p)) }));
  }
  const recues: EntreeDuJournal[] = [];
  if (rendues.length) set((x) => ecrireActeur(x, engin.ownerId, (c) => {
    const porteur = structuredClone(c);
    recevoirLesObjets(porteur, rendues.map((m) => ({ ...m, uid: get().forgerUnId('it') })), recues, undefined, cat);
    return porteur;
  }));
  get().ecrireAuJournal([entreeDeGeste(null, { verbe: 'armerLePoste', piece: dataLabel(possessionLabel(engin, cat)), navire: { id: navire.uid, nom: nomDuNavire(navire, cat) } }), ...recues]);
}

/** Les actions que `creerActionsDeLEchangeDePiece` joue. */
export interface ActionsDeLEchangeDePiece {
  /** Monte à quai l'engin possédé au poste d'un navire du groupe ; la pièce qui y était devient l'engin de son propriétaire. DPG 27 l.96 */
  monterLaPiece: (possessionUid: IdDePossession, posteAArmer: IdDePosteAArmer) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  monterLaPiece: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDeLEchangeDePiece>;

export const creerActionsDeLEchangeDePiece = (get: Get, set: Set) => ({
  monterLaPiece: (possessionUid, posteAArmer) => monterLaPiece(get, set, possessionUid, posteAArmer),
} satisfies FabriqueDuNoyau);
