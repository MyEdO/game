/**
 * LE LIEU EN VUE (#3534) — ce qu'un hôte montre de l'écran du lieu qui tient la main : le nom du lieu, sa description
 * dite aux identités en vigueur (`nommer`), sa place sur le plan de la carte (`planDepuis`) et le geste qui l'ouvre,
 * chacun de ses services (`servicesDuLieu`), son icône, son fond,
 * le boniment de son hôte et ce qu'on y fait, écrit en verbe du noyau avec ce qui le ferme maintenant, les points
 * d'intérêt de son plan qui mènent à une scène et le choix d'y entrer (`entreesDuLieu`, #3611), puis les trajets qui en partent
 * (`trajetsDepuis`) ; et la tenue du lieu où se tient le groupe (`tenueDuLieuEnVue`). Lecteur PUR, lu par les hôtes du noyau
 * (`hote/ecran.ts`, `hotes/texte/vue.ts`).
 */
import type { Jeu } from './etat';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { lieuDuGroupe, serviceIcon, type ResolvedPlaceService } from './worldMap';
import { planDepuis, trajetsDepuis, type PlanDeLaCarte, type TrajetEnVue } from './carteEnVue';
import { refusAQuai } from './portFlow';
import { offresDeLaCaleSeche } from './seaVoyageFlow';
import { entreesDuLieu, refusDEntrerAuPoint, refusDuService, servicesDuLieu } from './lieuFlow';
import { identitesResolues, nommer } from './monde/identites';
import { fenetreDuJeu } from './combatAuto';
import { VERBE_DE_CHOIX } from './choixDesFenetres';
import { t } from '../i18n';
import { factionsPresentes, tenantDe } from '../engine/factions';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Id } from '../data/schemas/grammaire/ref';

/** Ce qu'on fait à un service : son nom, son verbe, pourquoi il ne se joue pas maintenant (`null` : il se joue). */
export interface GesteDuService { id: string; libelle: string; geste: GesteDuNoyau; refus: string | null }

/** Un service du lieu et ce qu'on y fait ; l'id de son icône (`serviceIcon`), celui de son fond d'ambiance et le
 *  boniment de son hôte, quand il en a. */
export interface ServiceEnVue { id: string; nom: string; icone: string; fond: string | null; accueil: string | null; gestes: GesteDuService[] }

/** Un point d'intérêt du plan du lieu qui mène à une scène, et le geste d'y entrer. */
export interface PointDInteretEnVue { id: string; nom: string; geste: GesteDuService }

/** L'écran du lieu : son nom, sa description, quand il en a une, le plan de la carte vu d'ici et le geste qui ouvre
 *  la carte, ses services, ses points d'intérêt, ses trajets. */
export interface LieuEnVue { nom: string; prose: string | null; plan: PlanDeLaCarte; carte: GesteDuService; services: ServiceEnVue[]; pointsDInteret: PointDInteretEnVue[]; trajets: TrajetEnVue[] }

/** Ce qu'on fait au service `svc` du lieu (`gestesOfferts`), chaque geste refusé par la raison de sa fermeture tant que
 *  son accès réservé le ferme (`refusDuService`). */
function gestesDuService(s: Jeu, svc: ResolvedPlaceService): GesteDuService[] {
  const ferme = refusDuService(s, svc);
  return gestesOfferts(s, svc).map((g) => ({ ...g, refus: ferme ?? g.refus }));
}

/** Ce qu'on fait au service `svc` du lieu : y dormir et y recueillir des informations à l'auberge, y entrer
 *  ailleurs (le port, le marché, l'échoppe de son marchand) ; rien pour un service sans écran. */
function gestesOfferts(s: Jeu, svc: ResolvedPlaceService): GesteDuService[] {
  const entrer = (geste: GesteDuNoyau, refus: string | null = null): GesteDuService[] => [{ id: 'entrer', libelle: svc.enterLabel ?? t('lieu.entrer'), geste, refus }];
  if (svc.category === 'auberge') {
    return [{ id: 'dormir', libelle: t('lieu.dormir'), geste: { verbe: 'ouvrirLeRepos', args: [svc.id] }, refus: null }, { id: 'informations', libelle: t('lieu.informations'), geste: { verbe: 'recueillirLesRumeurs', args: [svc.id] }, refus: null }];
  }
  if (svc.category === 'port' || svc.opensScreen === 'port') return entrer({ verbe: 'ouvrirLePort', args: [] }, refusAQuai(s));
  if (svc.category === 'marche') return entrer({ verbe: 'ouvrirLeMarche', args: [] });
  if (svc.merchantArchetype) return entrer({ verbe: 'ouvrirLaBoutique', args: [svc.id] });
  return [];
}

/** L'écran du lieu qui tient la main (`fenetreDuJeu`) ; `null` : il ne tient pas la main. PUR. */
export function lieuEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): LieuEnVue | null {
  const ici = fenetreDuJeu(s)?.cle === 'ecranDuLieu' ? lieuDuGroupe(s) : undefined;
  if (!s.worldMap || !ici) return null;
  const services = servicesDuLieu(s)
    .map((svc): ServiceEnVue => ({
      id: svc.id, nom: svc.label, icone: serviceIcon(svc), fond: svc.backdrop ?? null, accueil: svc.hostLine ?? null,
      gestes: gestesDuService(s, svc),
    }))
    .filter((svc) => svc.gestes.length > 0);
  const offres = offresDeLaCaleSeche(s, catalogueDu(s));
  if (offres.length) services.push({
    id: 'cale-seche', nom: t('fleuve.caleSeche'), icone: 'voyage/reparer', fond: null, accueil: null,
    gestes: offres.map(({ voie, refus }): GesteDuService => (voie === 'constructeur'
      ? { id: voie, libelle: t('fleuve.reparerParLeConstructeur'), geste: { verbe: 'reparerLeNavire', args: [] }, refus }
      : { id: voie, libelle: t('fleuve.reparerParLeGroupe'), geste: { verbe: 'reparerParLeGroupe', args: [] }, refus })),
  });
  const pointsDInteret = entreesDuLieu(s).map((p): PointDInteretEnVue => ({
    id: p.id, nom: p.label,
    geste: { id: 'entrer', libelle: t('lieu.entrer'), geste: { verbe: VERBE_DE_CHOIX, args: ['ecranDuLieu', 'entrer', p.id] }, refus: refusDEntrerAuPoint(s, p) },
  }));
  const carte: GesteDuService = { id: 'carte', libelle: t('lieu.carte'), geste: { verbe: 'ouvrirLaCarte', args: [] }, refus: null };
  const trajets = trajetsDepuis(s, s.worldMap, ici);
  const prose = ici.prose ? nommer(ici.prose, identitesResolues(s)) : null;
  return { nom: ici.label, prose, plan: planDepuis(s, s.worldMap, ici, trajets), carte, services, pointsDInteret, trajets };
}

/** Le tenant d'un lieu en vue : sa sorte, son id et, d'une faction, son libellé au catalogue de la partie. */
export interface TenantEnVue { genre: 'faction' | 'compagnie' | 'pnj' | 'heros'; id: string; nom: string | null }

/** La tenue du lieu où se tient le groupe : son tenant, et les factions qui y sont présentes (`factionsPresentes`). */
export interface TenueEnVue { tenant: TenantEnVue | null; presentes: { id: Id<'faction'>; nom: string | null }[] }

/** La tenue du lieu où se tient le groupe (`lieuDuGroupe`), lue par `tenantDe` et `factionsPresentes` et le catalogue de la partie (`catalogueDu`) ;
 *  `null` hors d'un lieu. PUR. #5473 */
export function tenueDuLieuEnVue(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap' | 'tenants'> & Partial<CatalogueDeLaPartie>): TenueEnVue | null {
  const ici = lieuDuGroupe(s);
  if (!ici) return null;
  const nomDeLaFaction = (id: Id<'faction'>): string | null => entreeDe('factions', id, catalogueDu(s))?.label ?? null;
  const tenant = tenantDe(s, { lieu: ici.id });
  const enVue = (): TenantEnVue | null => {
    if (!tenant) return null;
    if ('faction' in tenant) return { genre: 'faction', id: tenant.faction.id, nom: nomDeLaFaction(tenant.faction.id) };
    if ('compagnie' in tenant) return { genre: 'compagnie', id: tenant.compagnie.id, nom: null };
    if ('pnj' in tenant) return { genre: 'pnj', id: tenant.pnj.id, nom: null };
    return { genre: 'heros', id: tenant.heros.id, nom: null };
  };
  return { tenant: enVue(), presentes: factionsPresentes(s, { lieu: ici.id }).map((id) => ({ id, nom: nomDeLaFaction(id) })) };
}
