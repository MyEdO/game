/** CE QU'UNE PARTIE CHANGE AUX GENS D'UNE VILLE : une mort, un départ, un nouvel ouvrage, un autre logis. Les liens publiés ne bougent pas ; un écart n'agit que sur les minutes qui le suivent, et ce qu'il rompt chez les autres se refait seul. PUR. MyEdO/game#8169 */
import type { z } from 'zod';
import type { Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import { MINUTE_DE_BASCULE } from '../../../data/schemas/grammaire/journee-type';
import type { ecartDHabitantSchema } from '../../../data/schemas/grammaire/mecanique/habitant';
import { MINUTES_PER_DAY } from '../../../engine/clock';
import type { Emploi, HabitantDeVille, LocalDeVille, MomentTenu, RefDeTenue } from './gens';
import { deroulerLaJournee, PAR_ETAPE, type VilleHabitee } from './presences';

/** Ce qui a changé pour un habitant, chaque chose à la minute (depuis l'époque) où elle a eu lieu : il n'est plus de la ville, mort ou parti ; il est à une autre `vie` du peuplement, avec ou sans `emploi` ; il loge ailleurs. */
export type EcartDHabitant = z.output<typeof ecartDHabitantSchema>;
/** Les écarts d'une ville, par id d'habitant. Un id, une vie ou un lieu que la ville n'a plus s'ignore. */
export type EcartsDHabitants = Readonly<Record<string, EcartDHabitant>>;
/** Une ville habitée et le peuplement dont elle vient. */
export interface VillePeuplee extends VilleHabitee { peuplement?: Peuplement }

const memeLieu = (a: RefDeTenue, b: RefDeTenue) => JSON.stringify(a) === JSON.stringify(b);
const existe = ({ locaux, point }: VilleHabitee, ref: RefDeTenue) => ('local' in ref ? locaux.has(ref.local) : !!point(ref));
const lieuxDe = (emploi: Emploi | undefined): readonly RefDeTenue[] => (!emploi || 'hors' in emploi ? [] : 'ou' in emploi ? emploi.ou : emploi.tournee);

/** La ville telle que les `ecarts` déjà venus à la `minute` la laissent. Des enfants restés seuls suivent le parent qui a déménagé, sinon vont au plus proche foyer de leur quartier qui a les lits, sinon là où la ville recueille les siens. */
export function villeA(ville: VillePeuplee, ecarts: EcartsDHabitants, minute: number): VillePeuplee {
  const { gens, locaux, point, peuplement, evenements } = ville, venu = <T extends { depuis: number }>(quoi: T | undefined) => (quoi && quoi.depuis <= minute ? quoi : undefined);
  const vies = new Map([...peuplement?.metiers ?? [], ...peuplement?.situations ?? []].map((v) => [v.id, v])), duMenage = (...places: string[]) => new Set(peuplement?.situations.flatMap((s) => (s.menage && places.includes(s.menage) ? [s.id] : []))), enfants = duMenage('enfant'), mineurs = duMenage('enfant', 'apprenti');
  const lits = new Map<string, number>(), presents = new Map(gens.map((h) => [h.id, h]));
  const compter = ({ logis }: HabitantDeVille, n: number) => { if ('local' in logis) lits.set(logis.local, (lits.get(logis.local) ?? 0) + n); };
  for (const h of gens) compter(h, 1);
  const libres = (l: LocalDeVille) => l.personnes - (lits.get(l.id) ?? 0);
  const mettre = (h: HabitantDeVille, avec: Partial<HabitantDeVille>) => {
    compter(h, -1);
    const neuf = { ...h, ...avec };
    compter(neuf, 1);
    presents.set(h.id, neuf);
    return neuf;
  };
  /** Le local le plus proche de `ref` qui ait `places` lits libres, parmi ceux que `retient`. */
  const pres = (ref: RefDeTenue, places: number, retient: (l: LocalDeVille) => boolean) => {
    const la = point(ref);
    return [...locaux.values()].filter((l) => libres(l) >= places && retient(l)).map((l) => ({ l, loin: la ? Math.hypot(l.acces.x - la.x, l.acces.z - la.z) : 0 })).sort((a, b) => a.loin - b.loin || (a.l.id < b.l.id ? -1 : 1))[0]?.l;
  };
  /** Par ménage qui perd quelqu'un, celui qui l'a quitté pour un autre logis, ou nul. */
  const quittes = new Map<string, string | undefined>();
  for (const h of gens) {
    if (!venu(ecarts[h.id]?.fin)) continue;
    compter(h, -1);
    presents.delete(h.id);
    quittes.set(h.menage, undefined);
  }
  for (const h of [...presents.values()]) {
    const { ouvrage, logis } = ecarts[h.id] ?? {}, neuf = venu(ouvrage), vie = neuf && vies.get(neuf.vie), demenage = venu(logis);
    if (neuf && vie && lieuxDe(neuf.emploi).every((ref) => existe(ville, ref))) {
      const { emploi: _emploi, niveau: _niveau, ...reste } = h, pairs = [...presents.values()].filter((p) => p.id !== h.id && p.vie === vie.id && JSON.stringify(p.emploi) === JSON.stringify(neuf.emploi)).length;
      presents.set(h.id, { ...reste, vie: vie.id, journees: vie.journees, equipe: pairs % vie.journees.length, ...(neuf.niveau !== undefined && { niveau: neuf.niveau }), ...(neuf.emploi && { emploi: neuf.emploi }) });
    }
    if (!demenage || !existe(ville, demenage.ou) || memeLieu(demenage.ou, h.logis)) continue;
    const voulu = 'local' in demenage.ou ? locaux.get(demenage.ou.local) : undefined, trouve = voulu && libres(voulu) < 1 ? pres(demenage.ou, 1, (l) => l.train !== 'garde' && !lits.get(l.id)) : voulu;
    if (voulu && !trouve) continue;
    mettre(presents.get(h.id)!, { logis: trouve ? { local: trouve.id } : demenage.ou, menage: h.id });
    quittes.set(h.menage, h.id);
  }
  const foyers = new Map<string, HabitantDeVille[]>();
  for (const h of presents.values()) foyers.set(h.menage, [...foyers.get(h.menage) ?? [], h]);
  for (const [menage, parti] of quittes) {
    const restes = foyers.get(menage) ?? [], seuls = restes.filter((h) => enfants.has(h.vie));
    if (!seuls.length || restes.some((h) => !mineurs.has(h.vie))) continue;
    const parent = parti === undefined ? undefined : presents.get(parti), { quartier, logis } = seuls[0];
    const chezParent = parent && 'local' in parent.logis ? locaux.get(parent.logis.local) : undefined;
    const proches = new Map([...foyers].flatMap(([id, [premier, ...autres]]) => ('local' in premier.logis && premier.quartier === quartier && [premier, ...autres].some((h) => !mineurs.has(h.vie)) ? [[premier.logis.local, id] as const] : [])));
    const accueil = chezParent && libres(chezParent) >= seuls.length ? chezParent : pres(logis, seuls.length, (l) => proches.has(l.id));
    const recueil = peuplement?.situations.find((s) => s.age === 'enfant' && s.loge === 'sur-place'), la = recueil?.ou?.flatMap((l) => ('adresses' in l ? l.adresses : []))[0];
    for (const h of seuls) {
      if (accueil) mettre(h, { logis: { local: accueil.id }, menage: accueil === chezParent ? parent!.menage : proches.get(accueil.id)! });
      else if (recueil && la !== undefined) mettre(h, { vie: recueil.id, journees: recueil.journees, equipe: 0, logis: { adresse: la }, emploi: { ou: [{ adresse: la }] }, menage: h.id });
    }
  }
  return { ...ville, gens: [...presents.values()], evenements: evenements.map((e) => ({ ...e, gens: new Map([...e.gens].filter(([id]) => presents.has(id))) })) };
}

/** Un jour d'une ville changée, et la ville telle qu'il la laisse. */
export interface JourneeChangee { ville: VillePeuplee; journees: ReadonlyMap<string, readonly MomentTenu[]> }

/** Le jour `jour` de la ville, de 5 h à 5 h, tel que ses `ecarts` le changent, chacun à sa minute, aux pauses de `deroulerLaJournee`. */
export function* deroulerLaJourneeChangee(ville: VillePeuplee, ecarts: EcartsDHabitants, jour: number): Generator<void, JourneeChangee> {
  const bascule = jour * MINUTES_PER_DAY + MINUTE_DE_BASCULE, fin = bascule + MINUTES_PER_DAY, tous = Object.values(ecarts).flatMap((e) => Object.values(e) as { depuis: number }[]);
  if (!tous.some(({ depuis }) => depuis < fin)) return { ville, journees: yield* deroulerLaJournee(ville, jour) };
  const coupes = [bascule, ...new Set(tous.flatMap(({ depuis }) => (depuis > bascule && depuis < fin ? [depuis] : [])))].sort((a, b) => a - b), tenus = new Map<string, { moment: MomentTenu; de: number; a: number }[]>();
  let laissee = ville;
  for (const [i, debut] of coupes.entries()) {
    const suite = coupes[i + 1] ?? fin;
    laissee = villeA(ville, ecarts, debut);
    for (const [rang, [id, moments]] of [...yield* deroulerLaJournee(laissee, jour)].entries()) {
      if (rang % PAR_ETAPE === 0) yield;
      const deja = tenus.get(id) ?? [], [premier, ...autres] = moments.flatMap((moment) => (moment.fin > debut && moment.debut < suite ? [{ moment, de: Math.max(moment.debut, debut), a: Math.min(moment.fin, suite) }] : [])), dernier = deja[deja.length - 1];
      if (dernier && premier && JSON.stringify(dernier.moment) === JSON.stringify(premier.moment)) dernier.a = premier.a;
      else if (premier) deja.push(premier);
      tenus.set(id, [...deja, ...autres]);
    }
  }
  const coupe = ({ moment, de, a }: { moment: MomentTenu; de: number; a: number }): MomentTenu => (de === moment.debut && a === moment.fin ? moment : { ...moment, debut: de, fin: a });
  const journees = new Map<string, readonly MomentTenu[]>();
  for (const [id, siens] of tenus) {
    if (journees.size % PAR_ETAPE === 0) yield;
    journees.set(id, siens.map(coupe));
  }
  return { ville: laissee, journees };
}
