/**
 * LES GRIEFS DU MONDE (MyEdO/game#6501) : ce qu'on prend à un site porte son grief sur l'instance de l'objet
 * (`ItemInstance.grief`), sans registre à côté ; ce module en est la seule lecture : qui le détient,
 * la puissance qu'un site lèse, si le grief est dans sa portée, qui il fait réclamer, et ce qu'un changement de détenteur
 * en dit au journal. Lustria 85 l.23-51. Le grief qu'un peuple tient d'une Qualité de l'objet se lit de même
 * (`griefsDeLObjet`), sans copie sur l'instance : `visitesDesGriefs`. ADE II 21 l.160.
 */
import type { Combatant, GriefDeLObjet, ItemInstance } from '../engine/types';
import { griefsDeLObjet } from '../engine/qualities/dispatch';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal } from '../engine/journal';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { activityById } from '../engine/activities';
import { catalogueDu } from '../engine/catalogueDu';
import { tenantDe } from '../engine/factions';
import { compagnieDeLaPlace, compagnieDeLaPossession, compagnieParId, designeLaCompagnie, herosPlaces, placeDuHeros } from './compagnies';
import { dansLaRegion, ouSeTient, regionDe } from './worldMap';

/** Ce que parcourt la lecture des griefs : les porteurs du monde et les compagnies de leurs places. */
type EtatDesPorteurs = Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'possessions' | 'compagnieDuGroupe'>;

/** Un objet du monde : l'instance, l'id de son porteur (combattant ou possession) et la compagnie qui le détient. */
interface ObjetDuMonde { objet: ItemInstance; porteur: string; compagnie?: IdDeCompagnie }

/** Un grief détenu : l'objet qui le porte, son grief, son porteur et la compagnie qui le détient (absente : personne). */
export type GriefDetenu = ObjetDuMonde & { grief: GriefDeLObjet };

/** Chaque objet porté dans `s`, une fois par uid, dans l'ordre de priorité de `porteurDeLObjet` : les combattants de la
 *  bataille, les héros placés (`herosPlaces`, morts compris), puis les possessions. La compagnie qui le DÉTIENT : celle de
 *  la place du héros (`compagnieDeLaPlace`), ou celle du propriétaire d'une possession, où qu'elle se trouve
 *  (`compagnieDeLaPossession`), charrette remisée comprise, cherchée pour les seuls objets que `retenu` garde.
 *  Lustria 85 l.51 */
function objetsDuMonde(s: EtatDesPorteurs, retenu: (objet: ItemInstance) => boolean): ObjetDuMonde[] {
  /** Les uids qu'une copie au moins fait retenir. */
  const cherches = new Set<string>();
  const vus = new Set<string>();
  const objets: ObjetDuMonde[] = [];
  const parcourir = (porteur: string, items: readonly ItemInstance[] | undefined, detenteur: () => IdDeCompagnie | undefined) => {
    if (!items?.some((objet) => cherches.has(objet.uid))) return;
    const gardes = items.filter((objet) => cherches.has(objet.uid) && !vus.has(objet.uid) && vus.add(objet.uid) && retenu(objet));
    if (!gardes.length) return;
    const compagnie = detenteur();
    for (const objet of gardes) objets.push({ objet, porteur, ...(compagnie === undefined ? {} : { compagnie }) });
  };
  const combattants = [...(s.battle?.combatants ?? []), ...herosPlaces(s)];
  for (const { items } of [...combattants, ...s.possessions]) for (const objet of items ?? []) if (retenu(objet)) cherches.add(objet.uid);
  if (!cherches.size) return [];
  for (const c of combattants) {
    parcourir(c.id, c.items, () => {
      const place = placeDuHeros(s, c.id);
      return place && compagnieDeLaPlace(s, place);
    });
  }
  for (const p of s.possessions) parcourir(p.uid, p.items, () => compagnieDeLaPossession(s, p));
  return objets;
}

/** Les griefs du monde `s` : chaque objet porté (`objetsDuMonde`) qui en a un. Un objet au sol n'en est pas : son grief
 *  dort jusqu'à ce qu'on le ramasse. PUR. */
export function griefsDuMonde(s: EtatDesPorteurs): GriefDetenu[] {
  return objetsDuMonde(s, (objet) => objet.grief !== undefined).flatMap((o) => (o.objet.grief ? [{ ...o, grief: o.objet.grief }] : []));
}

/** Les compagnies qui détiennent un objet dont le grief lèse la faction `faction` (`griefsDuMonde`), portée non lue ; lu
 *  par la Condition `grief` (`MondeEnLecture.detenteursDuGrief`). PUR. Lustria 84 l.29 ; MyEdO/game#7115 */
export function detenteursDuGrief(s: EtatDesPorteurs, faction: Id<'faction'>): IdDeCompagnie[] {
  return griefsDuMonde(s).flatMap((g) => (g.grief.lese === faction && g.compagnie !== undefined ? [g.compagnie] : []));
}

/** La puissance lésée par une prise au lieu `lieu` : la première faction présente dans la région du lieu (`regionDe`,
 *  `Region.presences`), sinon la faction qui tient le lieu (`tenantDe`) ; `undefined` sans l'une ni l'autre. PUR.
 *  Lustria 85 l.5, l.27 */
export function leseDuSite(s: Pick<Jeu, 'worldMap' | 'tenants'>, lieu: IdDeLieu): Id<'faction'> | undefined {
  const tenant = tenantDe(s, { lieu });
  return regionDe(s.worldMap, { lieu })?.presences?.[0] ?? (tenant && 'faction' in tenant ? tenant.faction.id : undefined);
}

/** Le grief `grief` est-il dans sa portée pour la compagnie `compagnie` : son activité de poursuite ne s'arrête pas au
 *  territoire (`poursuite.territoire`), ou `compagnie` se tient (`ouSeTient`) dans la région du site de la prise
 *  (`regionDe`, `dansLaRegion`). Hors de sa portée, le grief dort pour elle. PUR. Lustria 85 l.27, l.33 ; MyEdO/game#7023 */
export function dansSaPortee(s: Pick<Jeu, 'worldMap' | 'compagnies' | 'compagnieDuGroupe' | 'travelPlan' | 'tourDeCampagne'> & Partial<CatalogueDeLaPartie>, grief: GriefDeLObjet, compagnie: IdDeCompagnie): boolean {
  if (!activityById(grief.poursuite, catalogueDu(s))?.poursuite?.territoire) return true;
  const territoire = grief.site === undefined ? undefined : regionDe(s.worldMap, { lieu: grief.site });
  return territoire !== undefined && dansLaRegion(s.worldMap, territoire.id, regionDe(s.worldMap, ouSeTient(s, compagnie)));
}

/** Les compagnies que poursuit le grief détenu `g` : celle qui le détient et celle qui l'a pris (`GriefDeLObjet.auteur`),
 *  chacune présente dans `s` (`compagnieParId`) et dans sa portée (`dansSaPortee`) ; une compagnie dissoute n'est
 *  poursuivie par aucun grief. PUR. Lustria 85 l.27, l.39, l.45, l.51 ; MyEdO/game#7023 ; MyEdO/game#7224 */
export function ciblesDuGrief(s: Parameters<typeof dansSaPortee>[0], g: GriefDetenu): IdDeCompagnie[] {
  return [...new Set([g.compagnie, g.grief.auteur])]
    .filter((c): c is IdDeCompagnie => c !== undefined && compagnieParId(s, c) !== undefined && dansSaPortee(s, g.grief, c));
}

/** La réclamation du monde `s` : la faction `faction` réclame-t-elle à la compagnie `compagnie` un objet dont le grief la
 *  désigne lésée et la poursuit (`ciblesDuGrief`). Seule lecture de l'hostilité née d'un grief. Étendue : toute la
 *  faction lésée, valeur maison MyEdO/game#6501. PUR. */
export function reclame(s: EtatDesPorteurs & Parameters<typeof dansSaPortee>[0]): (faction: Id<'faction'>, compagnie: IdDeCompagnie) => boolean {
  const lesees = new Map<IdDeCompagnie, Set<Id<'faction'>>>();
  for (const g of griefsDuMonde(s)) {
    const { lese } = g.grief;
    if (lese === undefined) continue;
    for (const c of ciblesDuGrief(s, g)) lesees.set(c, new Set([...(lesees.get(c) ?? []), lese]));
  }
  return (faction, compagnie) => lesees.get(compagnie)?.has(faction) ?? false;
}

/** Les faits du tour qu'un changement de `avant` à `apres` dit des griefs, sous un tour en cours seulement : `grief-deplace`
 *  pour chaque objet dont le grief passe d'une compagnie qui le détient à une autre, `grief-eteint` pour chaque objet
 *  dont le grief s'est effacé (rendu à sa puissance lésée) ; rien pour un objet qui arrive du sol ou y part. Lu par le
 *  transfert (`patchDuTransfert`) et le passage d'un héros d'une compagnie à une autre (`transfererLeReserviste`). PUR. */
export function faitsDesGriefs(avant: EtatDesPorteurs & Pick<Jeu, 'tourDeCampagne'>, apres: EtatDesPorteurs): EntreeDuJournal[] {
  const numero = avant.tourDeCampagne?.numero;
  if (numero === undefined) return [];
  const detenus = griefsDuMonde(avant);
  if (!detenus.length) return [];
  const uids = new Set(detenus.map(({ objet }) => objet.uid));
  const ensuite = new Map(objetsDuMonde(apres, ({ uid }) => uids.has(uid)).map((o) => [o.objet.uid, o]));
  return detenus.flatMap(({ objet, compagnie: de }): EntreeDuJournal[] => {
    const suite = ensuite.get(objet.uid);
    if (de === undefined || suite?.compagnie === undefined) return [];
    const designe = { id: objet.uid, nom: objet.label };
    if (!suite.objet.grief) return [{ sorte: 'tour', fait: { genre: 'grief-eteint', numero, objet: designe, compagnie: designeLaCompagnie(apres, suite.compagnie) } }];
    return suite.compagnie === de ? [] : [{ sorte: 'tour', fait: { genre: 'grief-deplace', numero, objet: designe, de: designeLaCompagnie(avant, de), a: designeLaCompagnie(apres, suite.compagnie) } }];
  });
}

/** Les visites que valent aux héros `heros` les griefs des objets qu'ils portent (`griefsDeLObjet`), une seule par héros et
 *  par table (`grief.visite`). PUR. ADE II 21 l.160, l.359 */
export function visitesDesGriefs(heros: readonly Combatant[], cat: Catalogue): { hero: Combatant; visite: string }[] {
  return heros.flatMap((hero) => [...new Set((hero.items ?? []).flatMap((it) => griefsDeLObjet(it, cat).map((g) => g.visite.id)))]
    .map((visite) => ({ hero, visite })));
}
