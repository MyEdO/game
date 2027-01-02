/**
 * LES OPS DU MONDE DE LA TENUE (MyEdO/game#5473, #5474, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4, § 3.6) :
 * ce que `changerDeTenant`, `presenceDeFaction`, `poserAttitude` et `changerDeFaction` écrivent dans l'état
 * (`Jeu.tenants`, les présences de `Jeu.worldMap`, `Jeu.ententes`, la faction d'une compagnie dans `Jeu.compagnies`,
 * celle du groupe par défaut, #5753), jamais dans le document d'auteur, et leur refus pur. Joué par le canal des ops du
 * monde (`noyau/opsDuMonde.ts`). Les biens d'un héros (`poserLesBiensDuHeros`, MyEdO/game#5484) passent par la même
 * écriture de `Jeu.tenants` (`avecLeTenant`) ; son Entreprise de départ (`poserLEntrepriseDeDepart`, MyEdO/game#5481) se
 * pose aux mêmes points, par `batir`.
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import {
  carteAvecLeNoeud,
  placeById,
  refusDuNoeud,
  type WorldMap,
  lieuDuHeros,
  lignee,
  regionDe,
} from './worldMap';
import { majLieu } from './worldMapEdit';
import { avecLesHommes } from '../engine/effectifs';
import type { OpDeFamille } from '../engine/famillesDOps';
import { cleDuNoeud, refDeLieuDe, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { REGION_DU_PORTEUR } from '../data/schemas/grammaire/sourcesDeSpecs';
import type { Tenant } from '../data/schemas/grammaire/faction';
import type { Id } from '../data/schemas/grammaire/ref';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { etablissementsBatis } from '../engine/croissances';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ententePosee } from '../engine/entente';
import { memeTenant, refusDeLaBande, tenantDe, tenantDesigne, type TenantsPoses } from '../engine/factions';
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { avecLaCompagnie, compagnieDeLOp, effectifDeLaCompagnie, refusDeLaCompagnieDeLOp } from './compagnies';
import { batir } from './developpement';
import { mettreAuTravail } from './garde';
import { refusDuTravailAuLieu } from './recoltes';
import { entrepriseDuHeros } from './entreprises';
import { ecrireActeur } from './monde/combatants';
import { garanti } from '../lib/garanti';

type ChangerDeTenant = Extract<OpDeFamille<'tenue'>, { op: 'changerDeTenant' }>;
type EtatDeLaTenue = Pick<Jeu, 'worldMap' | 'tenants' | 'ententes' | 'etats' | 'party' | 'compagnies' | 'compagnieDuGroupe' | 'gameTime'> & Partial<CatalogueDeLaPartie>;
type EcritDeLaTenue = Pick<Jeu, 'worldMap' | 'tenants' | 'ententes' | 'compagnies'>;
type Presences = readonly Id<'faction'>[];

/** Le porteur `p` dont les présences deviennent `ecrire(les siennes)`, retirées si vides. */
function avecLesPresences<P extends { presences?: Id<'faction'>[] }>(p: P, ecrire: (presences: Presences) => Id<'faction'>[]): P {
  const { presences: _presences, ...sans } = p;
  const presences = ecrire(p.presences ?? []);
  return { ...sans, ...(presences.length ? { presences } : {}) } as P;
}

/** La carte `carte` où les présences du nœud `ref` deviennent `ecrire(les siennes)`. */
const carteRepeuplee = (carte: WorldMap, ref: RefDeLieu, ecrire: (presences: Presences) => Id<'faction'>[]): WorldMap =>
  carteAvecLeNoeud(carte, ref, (noeud) => avecLesPresences(noeud, ecrire));

/** Le refus d'une op qui désigne la faction `id` : le catalogue de la partie (`catalogueDu`) ne la porte pas. */
const refusDeLaFaction = (s: Partial<CatalogueDeLaPartie>, id: Id<'faction'>): RaisonDuRefus | null =>
  (entreeDe('factions', id, catalogueDu(s)) ? null : { motif: 'factionInconnue', id });

/** Les tenants `tenants` où le nœud `ref` est tenu par `tenant` (`null` : personne) : l'unique écriture de `Jeu.tenants`. */
export const avecLeTenant = (tenants: TenantsPoses, ref: RefDeLieu, tenant: Tenant | null): TenantsPoses => ({ ...tenants, [cleDuNoeud(ref)]: tenant });

/** Les établissements du lieu `lieu` que tenait en son nom le tenant du lieu : ils n'ont plus de tenant à eux et suivent le lieu (`etablissementDuGroupe`). PUR. */
function etablissementsDeLAncien({ worldMap, tenants }: Pick<EtatDeLaTenue, 'worldMap' | 'tenants'>, lieu: IdDeLieu): TenantsPoses {
  const monde = { worldMap, tenants };
  const ancien = tenantDe(monde, { lieu });
  const siens = ancien === null ? [] : (worldMap ? placeById(worldMap, lieu)?.services ?? [] : []).filter((sv) => memeTenant(tenantDe(monde, { lieu, etablissement: sv.id }), ancien));
  return Object.fromEntries(siens.map((sv) => [cleDuNoeud({ lieu, etablissement: sv.id }), null]));
}

/** L'état où le nœud `ref` change de tenant pour `tenant` : un lieu emmène les établissements de l'ancien (`etablissementsDeLAncien`), et perdu, ne l'est plus pour personne (`Compagnie.lieuxPerdus`). PUR. */
export const apresLeChangement = ({ worldMap, tenants, compagnies }: Pick<EtatDeLaTenue, 'worldMap' | 'tenants' | 'compagnies'>, ref: RefDeLieu, tenant: Tenant | null): Pick<EcritDeLaTenue, 'tenants' | 'compagnies'> => ({
  tenants: avecLeTenant(ref.etablissement ? tenants : { ...tenants, ...etablissementsDeLAncien({ worldMap, tenants }, ref.lieu) }, ref, tenant),
  compagnies: ref.etablissement ? compagnies : compagnies.map((c) => (c.lieuxPerdus?.includes(ref.lieu) ? { ...c, lieuxPerdus: c.lieuxPerdus.filter((l) => l !== ref.lieu) } : c)),
});

/** Le tenant que pose `o` sur l'état `s` ; `null` : il retire le tenant ; `undefined` : la désignation ne résout pas. */
const tenantPose = (o: ChangerDeTenant, s: Pick<Jeu, 'etats' | 'compagnies' | 'compagnieDuGroupe'>): Tenant | null | undefined =>
  (o.tenant === null ? null : tenantDesigne(o.tenant, s));

/** Les nœuds dont `o` change le tenant : le sien, ou les établissements bâtis de sa sorte ; aucun : le lieu n'en a pas. */
const noeudsDuChangement = (o: ChangerDeTenant, s: Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>): RefDeLieu[] => {
  const ref = refDeLieuDe(o.lieu);
  const lieu = o.sorte && s.worldMap && placeById(s.worldMap, ref.lieu);
  return o.sorte ? (lieu ? etablissementsBatis(lieu, [o.sorte.id], catalogueDu(s)).map(({ id }) => ({ lieu: ref.lieu, etablissement: id })) : []) : [ref];
};

/** La carte `carte` où les hommes de `o` rejoignent leur poste, le lieu dans sa scène peuplée. */
function cartePeuplee(carte: WorldMap, { lieu, poste, profil, count }: Extract<OpDeFamille<'tenue'>, { op: 'peuplerLeLieu' }>): WorldMap {
  const { effectif = {}, scenesSelonSesHabitants } = placeById(carte, lieu.id)!;
  return majLieu(carte, lieu.id, { effectif: avecLesHommes(effectif, { poste, id: profil.id }, count), ...(scenesSelonSesHabitants && { scene: scenesSelonSesHabitants.peuple }) });
}

/** Le refus pur de l'op de la tenue `o` sur l'état `s` : un nœud absent de la carte de l'état, une faction inconnue du
 *  catalogue de la partie ou qui n'admet pas les membres de la compagnie qui s'y rallie (`refusDeLaBande`,
 *  MyEdO/game#5215), un héros ou une compagnie que l'état ne désigne pas ; `null` : elle se joue. */
export function refusDeLOpDeLaTenue(o: OpDeFamille<'tenue'>, s: EtatDeLaTenue): RaisonDuRefus | null {
  switch (o.op) {
    case 'changerDeTenant': {
      const tenant = tenantPose(o, s);
      if (tenant === undefined) return refusDuNoeud(s, refDeLieuDe(o.lieu)) ?? { motif: 'tenantIndesigne' };
      return refusDuNoeud(s, refDeLieuDe(o.lieu)) ?? (o.sorte && !noeudsDuChangement(o, s).length ? { motif: 'etablissementInconnu', id: o.sorte.id } : null)
        ?? (tenant !== null && 'faction' in tenant ? refusDeLaFaction(s, tenant.faction.id) : null);
    }
    case 'presenceDeFaction': return refusDuNoeud(s, refDeLieuDe(o.lieu)) ?? refusDeLaFaction(s, o.faction.id);
    case 'peuplerLeLieu': return refusDuNoeud(s, { lieu: o.lieu.id }) ?? (o.travail ? refusDuTravailAuLieu({ ...s, worldMap: cartePeuplee(s.worldMap!, o) }, o.lieu.id, garanti(entreeDe('massBattleTravaux', o.travail.id, catalogueDu(s)), o.travail.id, 'travail')) : null);
    case 'poserAttitude': return refusDeLaFaction(s, o.faction.id) ?? refusDeLaFaction(s, o.relation.faction.id);
    case 'changerDeFaction': return refusDeLaCompagnieDeLOp(s, compagnieDeLOp(o, s)) ?? (o.faction === null ? null
      : refusDeLaFaction(s, o.faction.id) ?? refusDeLaBande(o.faction.id, effectifDeLaCompagnie(s, compagnieDeLOp(o, s)), catalogueDu(s)));
  }
}

/** L'état où l'op de la tenue `o` s'est jouée ; une op refusée (`refusDeLOpDeLaTenue`) le laisse tel quel. PUR. */
export function apresLOpDeLaTenue(o: OpDeFamille<'tenue'>, s: EtatDeLaTenue): EcritDeLaTenue {
  const { worldMap, tenants, ententes, compagnies } = s;
  const tel: EcritDeLaTenue = { worldMap, tenants, ententes, compagnies };
  if (refusDeLOpDeLaTenue(o, s) !== null) return tel;
  switch (o.op) {
    case 'changerDeTenant':
      return noeudsDuChangement(o, s).reduce((avant, ref) => ({ ...avant, ...apresLeChangement(avant, ref, tenantPose(o, s) ?? null) }), tel);
    case 'presenceDeFaction': {
      const id = o.faction.id;
      return { ...tel, worldMap: carteRepeuplee(worldMap!, refDeLieuDe(o.lieu), (presences) => {
        const autres = presences.filter((f) => f !== id);
        return o.presente ? [...autres, id] : autres;
      }) };
    }
    case 'peuplerLeLieu': return { ...tel, worldMap: cartePeuplee(worldMap!, o) };
    case 'poserAttitude':
      return { ...tel, ententes: { ...ententes, [o.faction.id]: { ...ententes[o.faction.id], [o.relation.faction.id]: ententePosee(o.relation.attitude, s.gameTime, catalogueDu(s)) } } };
    case 'changerDeFaction': {
      const faction = o.faction;
      return { ...tel, compagnies: avecLaCompagnie(compagnies, compagnieDeLOp(o, s), ({ faction: _faction, ...sans }) => (faction === null ? sans : { ...sans, faction: faction.id })) };
    }
  }
}

/** Joue l'op de la tenue `o` sur l'état de la partie. */
export function jouerLOpDeLaTenue(get: Get, set: Set, o: OpDeFamille<'tenue'>): [] {
  const refusee = refusDeLOpDeLaTenue(o, get()) !== null;
  set(apresLOpDeLaTenue(o, get()));
  if (o.op === 'peuplerLeLieu' && o.travail && !refusee) mettreAuTravail(get, set, o.lieu.id, o.travail.id, { poste: o.poste, id: o.profil.id }, o.count);
  return [];
}

/** Pose les biens du héros `heros` sur la carte de l'état : chaque mention qui désigne une sorte d'établissement
 *  (`MentionDuPorteur.sorte`) tient, par bien qu'elle compte (`nombre`), un établissement de cette sorte que la carte réserve au bien d'un héros
 *  (`PlaceService.bienDeHeros`), le premier sans tenant (`tenantDe`) dans l'ordre des lieux ; ceux qu'il tient déjà
 *  comptent pour autant de ses mentions. Sans établissement libre, la mention reste une mention. Sa carte de la région
 *  (`REGION_DU_PORTEUR`) prend pour sujet la région où il entre en jeu, hors d'une ville (`Region.plan`) si elle en a une ; hors de
 *  toute région, elle l'attend jusqu'à la pose suivante. LDB 06 l.256 ; ADE I 40 l.98 (maison) ; MyEdO/game#5484 */
export function poserLesBiensDuHeros(get: Get, set: Set, heros: Pick<Combatant, 'id' | 'mentions'>): void {
  const { worldMap } = get();
  if (!worldMap) return;
  const lieu = lieuDuHeros(get(), heros.id)?.id;
  const regions = lieu ? lignee(worldMap, regionDe(worldMap, { lieu })) : [];
  const region = regions.find((r) => !r.plan) ?? regions[0];
  if (region) set(ecrireActeur(get(), heros.id, (h) => ({ ...h, items: h.items?.map((i) => (i.spec === REGION_DU_PORTEUR ? { ...i, spec: region.id } : i)) })));
  const sortes = (heros.mentions ?? []).flatMap((m) => (m.sorte ? Array<string>(m.nombre).fill(m.sorte.id) : []));
  const lui: Tenant = { heros: { id: heros.id } };
  let { tenants } = get();
  const tenuPar = (ref: RefDeLieu) => tenantDe({ worldMap, tenants }, ref);
  for (const sorte of new Set(sortes)) {
    const reserves = worldMap.places.flatMap((lieu) => (lieu.services ?? [])
      .filter((sv) => sv.bienDeHeros && sv.kind.id === sorte)
      .map((sv): RefDeLieu => ({ lieu: lieu.id, etablissement: sv.id })));
    const tenus = reserves.filter((ref) => { const tenant = tenuPar(ref); return tenant !== null && 'heros' in tenant && tenant.heros.id === heros.id; }).length;
    const dus = sortes.filter((autre) => autre === sorte).length - tenus;
    for (const ref of reserves.filter((r) => tenuPar(r) === null).slice(0, Math.max(dus, 0))) tenants = avecLeTenant(tenants, ref, lui);
  }
  set({ tenants });
}

/** Pose l'Entreprise de départ du héros `heros` (`Combatant.entrepriseDeDepart`) sur la carte de l'état : bâtie au lieu du
 *  groupe (`batir`), son apport investi, le reste dû au créancier, la Compétence de son atelier choisie, puis retirée de sa fiche ; s'il gère déjà une
 *  Entreprise, seulement retirée. Sans lieu où bâtir, elle reste sur sa fiche jusqu'à la pose suivante ; son apport,
 *  débité de sa richesse de départ (`richesseDeDepart`), ne se paie pas ici. ADE3 06 l.20, l.22, l.24 */
export function poserLEntrepriseDeDepart(get: Get, set: Set, heros: Pick<Combatant, 'id' | 'entrepriseDeDepart'>): void {
  const depart = heros.entrepriseDeDepart;
  if (!depart) return;
  if (!entrepriseDuHeros(get(), heros.id)) {
    const { sorte, apport, creancier, competence } = depart;
    const entrees = batir(get, set, sorte, 1, heros.id, {}, { apports: { [heros.id]: apport }, ...(creancier === undefined ? {} : { creancier }), ...(competence ? { competence } : {}) });
    if (!entrees.length) return;
    get().ecrireAuJournal(entrees);
  }
  set(ecrireActeur(get(), heros.id, ({ entrepriseDeDepart: _, ...sans }) => sans));
}
