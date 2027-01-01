/** Les chambres et les pitances du repos, et ce qu’elles coûtent. */
import { type LieuDuRepos } from './lieuDuRepos';
import type { z } from 'zod';
import type { restPlacesSchema } from '../data/schemas/defs-scenes/scene';
import type { Combatant } from '../engine/types';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { reposDeLaScene } from './monde/sceneDeLaPartie';
import { toBrass, fromBrass, priceToMoney, toMoney, type Money } from '../engine/money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
import type { Jeu } from './etat';
import type { PendingBase } from './fluxDeJet/contrat';
import { type MsgKey } from '../i18n';
import { type CouchageDuRepos } from './worldMap';
import { garanti } from '../lib/garanti';

export type SceneRestPlaces = z.output<typeof restPlacesSchema>;
/** Un couchage en chambre d'auberge. */
export type CouchageEnChambre = 'chambre' | 'grande' | 'belle';
/** Une chambre d'auberge de la nuit, `<couchage>-<numéro>` (`lireLaChambre`). */
export type IdDeChambre = string;
/** Un couchage sans chambre. */
export type CouchageSansChambre = 'commune' | 'maison' | 'dehors' | 'bord';
/** Un couchage : une chambre d'auberge, ou un couchage sans chambre. */
export type RestLodging = CouchageSansChambre | IdDeChambre;
export type RestFood = 'repas' | 'ration' | 'maison' | 'rien';

/** Lieux de repos OFFERTS par le contexte (scène, effet, halte de voyage) — combinables :
 *  un village peut offrir l'auberge ET le camp ; chaque héros choisit ENSUITE le sien. */
export interface RestPlaces extends SceneRestPlaces {
  /** MDG 15 l.9 · MDG 40 l.33 */
  bord?: boolean;
}

export interface PendingRest extends PendingBase {
  /** Le camp déjà joué avant d'avancer à l'aube en cas de péril mortel : les campeurs qu'il abrite, et les testeurs
   *  dont le Test de Résistance attend l'aube. CRB 037 l.57-59 ; LDB 09 l.552 */
  campAuCoucher?: { abrites: string[]; aResister: string[]; extenues: string[] };
  places: RestPlaces;
  /** Les couchages d'auberge de la nuit, résolus à l'ouverture (`ouvrirLeRepos`) ; aucun hors d'une auberge. */
  couchages: readonly CouchageDuRepos[];
  /** OÙ le groupe passe la nuit, dit par l'APPELANT d'`ouvrirLeRepos` (route de la halte, navire, scène courante,
   *  établissement). */
  lieu: LieuDuRepos;
  /** Qualité de la chambre et du repas (`QUALITE_DU_REPOS`). */
  quality: QualiteDeRepos;
  jours: number;
  perHero: Record<string, { lodging: RestLodging; food: RestFood }>;
  phase: 'setup';
  /** COOP : ✓ par siège avant de dormir (l'hôte dort à l'unanimité). */
  readyBySeat?: Record<number, boolean>;
  /** Halte de NUIT d'un voyage (travelFlow) : portée par la DERNIÈRE cascade de nuit du séjour
   *  (`openRestNight`) — sa clôture reprend la route (`dispatchCascadeDone`, `combat/clotureDeLaCascade.ts`). */
  travelHalt?: boolean;
  /** HALTE de voyage À PIED au-delà des heures RAW : héros à tester en MARCHE FORCÉE (LDB 51 l.195) — leurs
   *  jets ouvrent la cascade de la nuit (influençables), avant l'abri/la récupération. */
  travelMarch?: string[];
}

/** LDB 66 l.12-16 */
export function serviceBrass(id: string, cat: Catalogue): number {
  const service = entreeDe('trappings', id, cat);
  if (!service) throw new Error(`restCost : tarif de service introuvable au catalogue "${id}" (trappings.json).`);
  return toBrass(priceToMoney(service.price));
}

/** La qualité d'une chambre et d'un repas : facteur des prix listés, risque (en %) d'exposition à la
 *  Courante galopante du repas consommé. LDB 66 l.5 */
export const QUALITE_DU_REPOS = {
  pietre: { prix: 0.5, courante: 10 },
  normale: { prix: 1, courante: 0 },
  grande: { prix: 2, courante: 0 },
} as const satisfies Record<QualiteDeRepos, { prix: number; courante: number }>;

/** Les lits et le prix (en chambres privées) de chaque couchage en chambre. LDB 66 l.28 ; TAV 18 l.29-31 */
export const CHAMBRES = { chambre: { lits: 2, prix: 1 }, grande: { lits: 4, prix: 2 }, belle: { lits: 2, prix: 2 } } as const satisfies Record<CouchageEnChambre, { lits: number; prix: number }>;

/** LDB 66 l.12-16, l.28 */
export const SERVICES_DU_REPOS: Record<CouchageDuRepos['id'], { id: string; multiplicateur: number; lits?: number; risqueDuRepas?: boolean }> = {
  commune: { id: 'chambre-commune-nuit', multiplicateur: 1 },
  chambre: { id: 'chambre-privee-nuit', multiplicateur: CHAMBRES.chambre.prix, lits: CHAMBRES.chambre.lits },
  grande: { id: 'chambre-privee-nuit', multiplicateur: CHAMBRES.grande.prix, lits: CHAMBRES.grande.lits },
  belle: { id: 'chambre-privee-nuit', multiplicateur: CHAMBRES.belle.prix, lits: CHAMBRES.belle.lits },
  repas: { id: 'repas-auberge', multiplicateur: 1, risqueDuRepas: true },
};

/** LDB 66 l.5 */
export function prixDuCouchage(couchage: CouchageDuRepos, qualite: QualiteDeRepos, facteur = 1, cat: Catalogue = catalogueDuProcessus()): Money {
  if (couchage.price) return fromBrass(toBrass(toMoney(couchage.price)) * facteur);
  const service = SERVICES_DU_REPOS[couchage.id];
  const prix = serviceBrass(service.id, cat) * service.multiplicateur;
  return fromBrass(Math.ceil(prix * QUALITE_DU_REPOS[qualite].prix * facteur));
}

/** Le couchage `id` de la nuit `p`, `undefined` s'il n'y est pas offert. */
export const couchageDuRepos = (p: Pick<PendingRest, 'couchages'>, id: CouchageDuRepos['id']): CouchageDuRepos | undefined => p.couchages.find((o) => o.id === id);
export const COUCHAGES_EN_CHAMBRE = Object.keys(CHAMBRES) as CouchageEnChambre[];
/** Le libellé d'une chambre prise et d'une chambre neuve, par couchage. */
export const LIBELLES_DE_CHAMBRE = {
  chambre: { prise: 'rf.chambre', neuve: 'rf.chambreNeuve' },
  grande: { prise: 'rf.grandeChambre', neuve: 'rf.grandeChambreNeuve' },
  belle: { prise: 'rf.belleChambre', neuve: 'rf.belleChambreNeuve' },
} as const satisfies Record<CouchageEnChambre, { prise: MsgKey; neuve: MsgKey }>;
const ID_DE_CHAMBRE = new RegExp(`^(${COUCHAGES_EN_CHAMBRE.join('|')})-([1-9]\\d*)$`);

/** Le couchage et le numéro de la chambre `id` ; `null` : `id` n'est pas une chambre. */
export function lireLaChambre(id: string): { couchage: CouchageEnChambre; numero: number } | null {
  const m = ID_DE_CHAMBRE.exec(id);
  return m ? { couchage: m[1] as CouchageEnChambre, numero: Number(m[2]) } : null;
}
export const idDeChambre = (couchage: CouchageEnChambre, numero: number): IdDeChambre => `${couchage}-${numero}`;

/** Une chambre de la nuit : son id, son couchage, son numéro et ses occupants. */
export interface ChambreDuRepos { id: IdDeChambre; couchage: CouchageEnChambre; numero: number; occupants: string[] }

/** Les chambres de la nuit, dérivées du couchage de chaque héros vivant réglé, par couchage puis par numéro. PUR. */
export function chambresDuRepos(p: Pick<PendingRest, 'perHero'>, party: Combatant[]): ChambreDuRepos[] {
  const parId = new Map<string, ChambreDuRepos>();
  for (const h of party) {
    const id = !h.dead ? p.perHero[h.id]?.lodging : undefined;
    const lue = id === undefined ? null : lireLaChambre(id);
    if (!id || !lue) continue;
    const c = parId.get(id) ?? { id, ...lue, occupants: [] };
    c.occupants.push(h.id);
    parId.set(id, c);
  }
  return [...parId.values()].sort((a, b) => COUCHAGES_EN_CHAMBRE.indexOf(a.couchage) - COUCHAGES_EN_CHAMBRE.indexOf(b.couchage) || a.numero - b.numero);
}

/** Une chambre offerte au dormeur : son couchage, son numéro, ses lits, ceux qui y dorment, et si elle est pleine sans lui. */
interface ChambreOfferte { couchage: CouchageEnChambre; numero: number; lits: number; occupants: string[]; pleine: boolean }

/** Un couchage que la nuit offre au dormeur `pid` (`undefined` : hors de toute rangée) : son id, son libellé, sa
 *  chambre (`null` hors chambre) et sa raison de fermeture (`refus`) ou `null`. */
export interface CouchageDeLaNuit { id: RestLodging; libelle: string; chambre: ChambreOfferte | null; refus: RaisonDuRefus | null }

/** L'appariement par défaut en chambres du couchage `couchage` : les héros vivants de `heros`, dans leur ordre, par lits
 *  de la chambre, vers l'id de leur chambre. LDB 66 l.28 PUR. */
export function appariementEnChambres(heros: Combatant[], couchage: CouchageEnChambre): Record<string, IdDeChambre> {
  return Object.fromEntries(heros.filter((h) => !h.dead).map((h, i) => [h.id, idDeChambre(couchage, Math.floor(i / CHAMBRES[couchage].lits) + 1)]));
}

/** Ce que la note d'une nuit lit d'elle. */
export type PartsDeLaNuit = Pick<PendingRest, 'couchages' | 'quality' | 'perHero' | 'jours'>;

/** Part de chaque héros vivant réglé dans la note du repos, par nuit × days, au prix de chaque couchage pris
 *  (`prixDuCouchage`) ; d'une chambre partagée, un sou du reste à chacun de ses premiers occupants (ingénierie). La somme
 *  des parts EST `restCost`. LDB 66 l.12-16, l.28 */
export function partsDuRepos(p: PartsDeLaNuit, party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Record<string, Money> {
  const prixDe = (id: CouchageDuRepos['id']) => toBrass(prixDuCouchage(garanti(couchageDuRepos(p, id), id, 'couchage de la nuit'), p.quality, 1, cat));
  const enChambre = new Map<string, number>();
  for (const c of chambresDuRepos(p, party)) {
    const prix = prixDe(c.couchage);
    c.occupants.forEach((id, i) => enChambre.set(id, Math.floor(prix / c.occupants.length) + (i < prix % c.occupants.length ? 1 : 0)));
  }
  const parts: Record<string, Money> = {};
  for (const h of party.filter((x) => !x.dead && p.perHero[x.id])) {
    const { lodging, food } = p.perHero[h.id];
    const brass = (lodging === 'commune' ? prixDe('commune') : 0) + (food === 'repas' ? prixDe('repas') : 0);
    parts[h.id] = fromBrass(((enChambre.get(h.id) ?? 0) + brass) * Math.max(1, p.jours));
  }
  return parts;
}

/** Coût total du repos : la somme des `partsDuRepos`. */
export function restCost(p: PartsDeLaNuit, party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Money {
  return fromBrass(Object.values(partsDuRepos(p, party, cat)).reduce((n, m) => n + toBrass(m), 0));
}

/** Offre de repos À LA POSITION DU GROUPE : la scène résolue (`reposDeLaScene`) à la zone de repos (rect d'auteur)
 *  qui l'y couvre, prioritaire, sinon à la scène entière. PARAMÉTRABLE SUR LA ZONE dans l'éditeur. */
export function restPlacesHere(st: Jeu): ReturnType<typeof reposDeLaScene> | null {
  const sc = st.scene;
  if (!sc) return null;
  const pos = st.partyPos;
  const zone = pos ? [...(sc.restZones ?? [])].reverse().find((z) =>
    pos.x >= z.rect.x && pos.x < z.rect.x + z.rect.w && pos.y >= z.rect.y && pos.y < z.rect.y + z.rect.h
    && (z.rect.z ?? 0) === (pos.z ?? 0)) : undefined;
  const repos = reposDeLaScene(sc, zone);
  const { places } = repos;
  return places.auberge || places.maison || places.camp ? repos : null;
}

/** Options d'`ouvrirLeRepos` : l'APPELANT dit où le groupe dort (`places` = l'offre, `lieu` = où). */
export interface OpenRestOpts {
  lieu: LieuDuRepos;
  places?: RestPlaces;
  quality?: QualiteDeRepos;
  /** Les couchages d'auberge de la nuit : ceux de l'établissement résolus par `placeServices`, ou ceux que la scène
   *  déclare (`Scene.rest.couchages`, `restPlacesHere`) ; absents : ceux d'une auberge de scène (`couchagesDeLAubergeDeScene`). */
  couchages?: readonly CouchageDuRepos[];
  jours?: number;
  travelHalt?: boolean;
  /** Le jour de voyage CLOS par cette halte — rejoint `travelPlan.log`, sa seule demeure. */
  travelDay?: import('./devisDeTrajet').TravelRecapDay;
  travelMarch?: string[];
}
