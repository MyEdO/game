/** QUI HABITE OÙ, QUI TIENT QUOI : les gens d'une ville déduits de son peuplement, de ses fiches et de ses maisons. PUR. MyEdO/game#8166 */
import type { LieuDExercice, Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import type { Sortie } from '../../../data/schemas/grammaire/journee-type';
import type { PosteDuLieu } from '../../../engine/effectifs';
import { hash32 } from '../../../lib/hash';
import type { Emploi, HabitantDeVille, LocalDeVille, PointDeVille, RefDeTenue } from './gens';

/** Ce qu'une fiche dit des liens de son habitant ; le reste s'attribue. `vie` est son métier ou sa situation au peuplement, où elle compte pour un dans son quartier. */
export interface LiensDeFiche {
  id: string;
  vie: string;
  quartier: string;
  logis?: RefDeTenue;
  emploi?: Emploi;
  journees?: readonly string[];
  habitudes?: HabitantDeVille['habitudes'];
}
export interface VilleAPeupler {
  peuplement: Peuplement;
  locaux: readonly LocalDeVille[];
  adresses: ReadonlyMap<string, PointDeVille & { quartier: string }>;
  /** Les hommes en armes que compte la carte. */
  effectifs: readonly { lieu: string; poste: PosteDuLieu; count: number }[];
  fiches: readonly LiensDeFiche[];
}

type Vie = Peuplement['metiers'][number] | Peuplement['situations'][number];
interface Personne { id: string; quartier: string; vie: Vie; fiche?: LiensDeFiche; emploi?: Emploi; journees?: readonly string[]; maitre?: LocalDeVille }
interface Menage { id: string; quartier: string; gens: Personne[]; logis?: RefDeTenue }

/** Parmi les solitaires, un sur `COUPLES_SUR` cherche un conjoint, et un sur `CHAMBREES_SUR` garde sa chambre, que les autres partagent. */
const COUPLES_SUR = 3, CHAMBREES_SUR = 3, ENFANTS_AU_PLUS = 4, ENFANTS_D_UN_PARENT_SEUL = 2;
const SERVITEURS_PAR_MAITRE = 5, APPRENTIS_PAR_MAITRE = 2, LOCATAIRES = 2, CHAMBREE = 4, TAVERNES_DU_COIN = 2;
/** Les lieux d'une promenade, au plus ; un enfant sur `JEUX_AU_LOIN_SUR` joue devant chez un autre, à `VOISINAGE_M` mètres au plus. */
const FLANERIE = 5, JEUX_AU_LOIN_SUR = 2, VOISINAGE_M = 80;
/** Un ménage aisé veut tant de fois la place de ses gens. Le coût d'un logis, en places perdues, tenu pour `TAUDIS` là où l'on s'entasse : hors de son quartier, dans l'atelier d'un autre, au-dessus ou au-dessous de son rang, à l'étage d'une maison qui n'est pas un taudis, au-delà de tant de mètres de son ouvrage ; où l'on travaille, il passe avant tout autre. */
const AISANCE = 3, AILLEURS = 6, ATELIER_D_AUTRUI = 8, RANG_MANQUE = 12, TAUDIS = 8, ETAGE_MONTE = 4, METRES_PAR_PLACE = 150, CHEZ_SOI = -40;

const parId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const lieuxDe = (vie: Vie): readonly LieuDExercice[] => vie.ou ?? [];
const placeAuMenage = ({ vie }: Personne) => ('menage' in vie ? vie.menage : undefined);
const sert = ({ vie }: Personne) => lieuxDe(vie).some((l) => 'maitre' in l);
const enArmes = ({ emploi }: Personne) => !!emploi && 'armes' in emploi;
const premierLieu = ({ emploi }: Personne) => (emploi && 'ou' in emploi ? emploi.ou[0] : undefined);
const atelierDe = (p: Personne) => { const ou = premierLieu(p); return ou && 'local' in ou ? ou.local : undefined; };
const adresseDe = (p: Personne) => { const ou = premierLieu(p); return ou && 'adresse' in ou ? ou.adresse : undefined; };
/** Où sert un emploi, à demeure ou en tournée. */
const lieuxDOuvrage = (emploi: Emploi | undefined) => (!emploi || 'hors' in emploi ? undefined : 'ou' in emploi ? emploi.ou : emploi.tournee);
/** Le poste que tient un emploi : ses lieux, ou l'effectif dont il fait la ronde. */
const posteDe = (emploi: Emploi | undefined) => JSON.stringify(!emploi ? null : 'ou' in emploi ? emploi.ou : 'armes' in emploi ? emploi.armes : emploi);
/** Une fiche dont le poste se tient à toute heure : son métier a plusieurs journées, et elle n'en dit aucune à elle. */
const enReleve = ({ journees, emploi }: LiensDeFiche, vie: Vie) => !journees && vie.journees.length > 1 && !!emploi && 'ou' in emploi;
/** Qui manque au poste des fiches `tenants`, d'un métier à plusieurs `journees` : une personne pour chacune que nul ne tient. Dite d'une seule journée, le poste ne se tient que là. */
function equipiersDe(tenants: readonly LiensDeFiche[], journees: readonly string[]): Pick<Personne, 'emploi' | 'journees'>[] {
  const { armes, ...lieux } = tenants[0].emploi as Exclude<Emploi, { hors: unknown }>, emploi = { ...lieux, ...(armes && { armes: { lieu: armes.lieu, poste: armes.poste } }) } as Emploi;
  const libres = tenants.filter((f) => !f.journees).length, dites = new Set(tenants.flatMap((f) => f.journees ?? []).filter((j) => journees.includes(j)));
  if (libres) return Array.from({ length: Math.max(0, journees.length - libres) }, () => ({ emploi }));
  return dites.size < 2 ? [] : journees.filter((j) => !dites.has(j)).map((j) => ({ emploi, journees: [j] }));
}

function grouper<T, K>(liste: Iterable<T>, cle: (t: T) => K | undefined) {
  const groupes = new Map<K, T[]>();
  for (const t of liste) {
    const k = cle(t);
    if (k === undefined) continue;
    const groupe = groupes.get(k);
    if (groupe) groupe.push(t);
    else groupes.set(k, [t]);
  }
  return groupes;
}

/** Chaque `g` reçoit un `d` : les couples permis, du moins cher au plus cher puis au hachage de leurs ids, pris tant que `g` est libre et que `d` a la place. Le retrait d'un `d` ne déplace que les siens
 *  et ceux qu'ils délogent. */
function apparier<G extends { id: string }, D extends { id: string }>(gs: readonly G[], ds: readonly D[], cout: (g: G, d: D) => number | undefined, places: (d: D) => number, prend: (g: G, d: D) => number = () => 1) {
  const couples: { g: G; d: D; c: number; h: number }[] = [], restes = new Map<D, number>(), faits = new Map<G, D>();
  for (const g of gs) for (const d of ds) {
    const c = cout(g, d);
    if (c !== undefined) couples.push({ g, d, c, h: hash32(g.id, d.id) });
  }
  couples.sort((a, b) => a.c - b.c || a.h - b.h || parId(a.g, b.g) || parId(a.d, b.d));
  for (const { g, d } of couples) {
    const reste = restes.get(d) ?? places(d), part = prend(g, d);
    if (faits.has(g) || reste < part) continue;
    faits.set(g, d);
    restes.set(d, reste - part);
  }
  return faits;
}

/** Les personnes de la ville : ses fiches, puis autant d'anonymes que le peuplement ou la carte en comptent encore, à l'id stable `<quartier>/<vie>/<rang>`. Les premiers relèvent les fiches à leur poste, une personne par journée
 *  du métier, et le compte s'allonge s'il n'y suffit pas. */
function personnesDe({ peuplement: { quartiers, metiers, situations }, effectifs, fiches, adresses }: VilleAPeupler): Personne[] {
  const vies = new Map<string, Vie>([...metiers, ...situations].map((v) => [v.id, v]));
  const compteDe = ({ emploi, quartier, vie }: LiensDeFiche) => `${(emploi && 'armes' in emploi && emploi.armes?.lieu) || quartier}/${vie}`, nommes = grouper(fiches, compteDe);
  const gens = fiches.map((fiche): Personne => {
    const vie = vies.get(fiche.vie);
    if (!vie) throw new Error(`Vie inconnue pour ${fiche.id} : ${fiche.vie}`);
    return { id: fiche.id, quartier: fiche.quartier, vie, fiche, emploi: fiche.emploi };
  });
  /** Par compte, l'emploi de chaque équipier qui manque à une fiche. */
  const relevees = fiches.filter((f) => enReleve(f, vies.get(f.vie)!) || (f.journees && lieuxDOuvrage(f.emploi)));
  const equipiers = new Map([...grouper(relevees, compteDe)].map(([compte, siennes]) => [compte, [...grouper(siennes, (f) => JSON.stringify(lieuxDOuvrage(f.emploi)))].sort(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([, tenants]) => equipiersDe(tenants, vies.get(tenants[0].vie)!.journees))]));
  const ajouter = (vie: Vie, quartier: string, count: number, emploiDe?: (id: string) => Emploi) => {
    const compte = `${quartier}/${vie.id}`, releve = equipiers.get(compte) ?? [], anonymes = Math.max(releve.length, count - (nommes.get(compte)?.length ?? 0));
    equipiers.delete(compte);
    for (let rang = 0; rang < anonymes; rang++) { const id = `${compte}/${rang}`; gens.push({ id, quartier, vie, ...(releve[rang] ?? { emploi: emploiDe?.(id) }) }); }
  };
  for (const vie of vies.values()) for (const { quartier, count } of vie.habitants) ajouter(vie, quartier, count);
  for (const { lieu, poste, count } of effectifs) {
    const postes = quartiers.find((q) => q.id === lieu)?.postes?.[poste], rondes = [...adresses].flatMap(([id, a]) => (a.quartier === lieu ? [id] : []));
    /** Un poste du quartier, chacun à son tour, sinon une ronde de ses adresses. */
    const servir = (id: string): Emploi => ({ armes: { lieu, poste }, ...(postes ? { ou: [{ adresse: postes[hommes++ % postes.length] }] } : { tournee: melanger(id, rondes).map((adresse) => ({ adresse })) }) });
    let avant = 0, part = 0, hommes = 0;
    for (const vie of metiers) for (const l of vie.ou) {
      if (!('armes' in l) || l.armes !== poste) continue;
      const jusque = Math.round(count * Math.min(1, (part += l.part)));
      ajouter(vie, lieu, jusque - avant, servir);
      avant = jusque;
    }
  }
  for (const compte of [...equipiers.keys()]) { const [quartier, vie] = compte.split('/'); ajouter(vies.get(vie)!, quartier, 0); }
  return gens.sort(parId);
}

/** Donne à chacun son ouvrage, ses lieux d'exercice essayés dans l'ordre : l'atelier de son quartier que nul ne tient, puis tant qu'il y reste un poste, de son quartier d'abord, l'apprenti après les autres et là où il y a un maître ; l'adresse la moins chargée, de son quartier s'il en a. */
function embaucher(personnes: readonly Personne[], { locaux, adresses }: VilleAPeupler) {
  const ateliers = grouper(locaux.filter((l) => l.postes > 0), (l) => l.metier), postes = new Map(locaux.map((l) => [l, l.postes])), tenus = new Set<LocalDeVille>();
  const aptes = [...personnes.filter((p) => !placeAuMenage(p)), ...personnes.filter(placeAuMenage)];
  const rangs = Math.max(0, ...personnes.map(({ vie }) => lieuxDe(vie).length));
  for (let i = 0; i < rangs; i++) for (const [vie, tous] of grouper(aptes.filter((p) => !p.emploi && lieuxDe(p.vie)[i]), (p) => p.vie)) {
    const lieu = lieuxDe(vie)[i], equipes = vie.journees.length;
    if ('ateliers' in lieu) {
      const ouverts = lieu.ateliers.flatMap((m) => ateliers.get(m) ?? []), tenir = (faits: ReadonlyMap<Personne, LocalDeVille>) => {
        for (const [l, siens] of grouper(faits.keys(), (p) => faits.get(p))) {
          postes.set(l, postes.get(l)! - Math.ceil(siens.length / equipes));
          for (const p of siens) p.emploi = { ou: [{ local: l.id }] };
          if (placeAuMenage(siens[0]) || tenus.has(l)) continue;
          tenus.add(l);
          siens.sort(parId)[0].maitre = l;
        }
      };
      if (!placeAuMenage(tous[0])) tenir(apparier(tous, ouverts.filter((l) => !tenus.has(l)), (p, l) => (l.quartier === p.quartier ? 0 : undefined), () => equipes));
      tenir(apparier(tous.filter((p) => !p.emploi), ouverts, (p, l) => (l.quartier === p.quartier ? 0 : 1) + (placeAuMenage(p) && !tenus.has(l) ? 2 : 0), (l) => postes.get(l)! * equipes));
    } else if ('adresses' in lieu) for (const [quartier, siens] of grouper(tous, (p) => p.quartier)) {
      const proches = lieu.adresses.filter((a) => adresses.get(a)?.quartier === quartier), la = (proches.length ? proches : lieu.adresses).map((id) => ({ id }));
      for (const [p, a] of apparier(siens, la, () => 0, () => Math.ceil(siens.length / la.length))) p.emploi = { ou: [{ adresse: a.id }] };
    } else if ('tournee' in lieu) for (const p of tous) p.emploi = { tournee: melanger(p.id, lieu.tournee).map((adresse) => ({ adresse })) };
    else if ('hors' in lieu) for (const p of tous) p.emploi = { hors: true };
  }
}
/** `ids` dans l'ordre de leur hachage avec `graine`. */
const melanger = (graine: string, ids: readonly string[]) => ids.map((id) => ({ id, h: hash32(graine, id) })).sort((a, b) => a.h - b.h || parId(a, b)).map(({ id }) => id);

/** Les ménages d'un quartier : un chef, son conjoint, leurs enfants, un ancien, l'apprenti chez son maître, et des solitaires qui partagent une chambre. */
function menagesDe(quartier: string, gens: readonly Personne[]): Menage[] {
  const seul = (p: Personne): Menage => ({ id: p.id, quartier, gens: [p] }), surUn = (m: Menage, n: number, tirage: string) => hash32(m.id, tirage) % n;
  const place = grouper(gens, (p): NonNullable<ReturnType<typeof placeAuMenage>> | 'chef' => placeAuMenage(p) ?? 'chef'), de = (r: NonNullable<ReturnType<typeof placeAuMenage>> | 'chef') => (place.get(r) ?? []).map(seul);
  /** Ceux de `qui` que nul de `chez` n'a pris. */
  const entrer = (qui: readonly Menage[], chez: readonly Menage[], cout: (g: Menage, d: Menage) => number | undefined, places: (d: Menage) => number) => {
    const faits = apparier(qui, chez, cout, places);
    for (const [g, d] of faits) d.gens.push(...g.gens);
    return qui.filter((g) => !faits.has(g));
  };
  const chefs = de('chef'), solitaires = entrer(de('conjoint'), chefs, () => 0, () => 1), celibataires = chefs.filter((m) => m.gens.length === 1);
  const [demandeurs, autres] = [celibataires.filter((m) => !surUn(m, COUPLES_SUR, 'couple')), celibataires.filter((m) => surUn(m, COUPLES_SUR, 'couple'))];
  const foyers = [...chefs.filter((m) => m.gens.length > 1), ...autres, ...entrer(demandeurs, autres, () => 0, () => 1), ...solitaires], couples = foyers.filter((m) => m.gens.length > 1);
  const orphelins = entrer(de('enfant'), couples, () => 0, (m) => 1 + surUn(m, ENFANTS_AU_PLUS, 'enfants'));
  entrer(entrer(orphelins, foyers.filter((m) => m.gens.length === 1), () => 0, () => ENFANTS_D_UN_PARENT_SEUL), foyers, () => 0, () => gens.length);
  foyers.push(...entrer(de('ancien'), couples, () => 0, () => 1));
  foyers.push(...entrer(de('apprenti'), foyers, (g, d) => (d.gens.some((p) => p.maitre && p.maitre.id === atelierDe(g.gens[0])) ? 0 : d.gens.some((p) => p.maitre) ? 1 : undefined), () => APPRENTIS_PAR_MAITRE));
  const [hotes, locataires] = [foyers.filter((m) => m.gens.length === 1 && !surUn(m, CHAMBREES_SUR, 'chambree')), foyers.filter((m) => m.gens.length === 1 && surUn(m, CHAMBREES_SUR, 'chambree'))];
  return [...foyers.filter((m) => m.gens.length > 1), ...hotes, ...entrer(locataires, hotes, () => 0, () => LOCATAIRES)];
}

/** `gens` par chambrées de `CHAMBREE` au plus, ceux d'un même ouvrage ensemble. */
const chambrees = (gens: readonly Personne[]): Menage[] => [...grouper(gens, (p) => `${p.quartier}|${adresseDe(p) ?? atelierDe(p) ?? ''}`).values()].flatMap((siens) =>
  siens.flatMap((p, i) => (i % CHAMBREE ? [] : [{ id: p.id, quartier: p.quartier, gens: siens.slice(i, i + CHAMBREE) }])));

/** Le registre des places où dormir : un logis est à un seul ménage, un dortoir, un taudis, le gîte d'un logeur et le logis que disent des fiches se partagent. Un corps de garde ne couche que des hommes en armes, un bâtiment à adresse que ses gens. */
function registreDesLogis({ locaux, adresses }: VilleAPeupler) {
  const parLocal = new Map(locaux.map((l) => [l.id, l])), libres = new Map(locaux.filter((l) => l.personnes > 0).map((l) => [l, l.personnes]));
  const estDortoir = (l: LocalDeVille) => l.train === 'garde' || l.adresse !== undefined, sePartage = (l: LocalDeVille) => estDortoir(l) || l.train === 'misere';
  const ouvrageDe = (p: Personne) => { const a = adresseDe(p), l = atelierDe(p); return a ? adresses.get(a) : l ? parLocal.get(l)?.acces : undefined; };
  const prendre = (m: Menage, l: LocalDeVille, partage = sePartage(l)) => {
    m.logis = { local: l.id };
    libres.set(l, partage ? libres.get(l)! - m.gens.length : 0);
  };
  /** Loge d'abord les ménages où leur fiche le dit, les plus petits avant, au local qui a encore un lit pour chacun ; les autres se logeront comme tout le monde. */
  const logerOuLaFicheDit = (menages: readonly Menage[]) => {
    const pris = new Set<LocalDeVille>();
    for (const m of [...menages].sort((a, b) => a.gens.length - b.gens.length || parId(a, b))) {
      const dit = m.gens.map((p) => p.fiche?.logis).find(Boolean);
      const [la] = [...libres].filter(([l, lits]) => dit && lits >= m.gens.length && ('local' in dit ? l.id === dit.local : 'adresse' in dit && l.adresse === dit.adresse)).sort(([a, x], [b, y]) => y - x || parId(a, b));
      if (!la) continue;
      prendre(m, la[0], true);
      pris.add(la[0]);
    }
    for (const l of pris) if (!sePartage(l)) libres.set(l, 0);
  };
  const loger = (menages: readonly Menage[], ou: 'dortoirs' | 'auberges' | 'quartier' | 'ville', maitres?: ReadonlyMap<Menage, LocalDeVille>) => {
    const sans = menages.filter((m) => !m.logis), la = [...libres.keys()].filter((l) => libres.get(l)! > 0 && estDortoir(l) === (ou === 'dortoirs') && (ou !== 'auberges' || l.metier === 'logeur'));
    const groupes = ou === 'quartier' ? grouper(la, (l) => l.quartier) : undefined;
    for (const [quartier, siens] of ou === 'quartier' ? grouper(sans, (m) => m.quartier) : [['', sans] as const]) {
      const liens = new Map(siens.map((m) => {
        const maitre = maitres?.get(m), tenus = m.gens.flatMap((p) => p.maitre ?? []);
        return [m, {
          riche: m.gens.some((p) => p.vie.gens), noms: new Set(tenus.flatMap((l) => l.tenant ?? [])), ouvrage: maitre?.acces ?? m.gens.map(ouvrageDe).find(Boolean),
          maisons: new Set([...(maitre ? [maitre.maison] : []), ...m.gens.flatMap((p) => { const l = atelierDe(p); return (l && parLocal.get(l)?.maison) ?? []; })]),
        }];
      }));
      const faits = apparier(siens, groupes ? groupes.get(quartier) ?? [] : la, (m, l) => {
        if (l.personnes < m.gens.length) return undefined;
        if (ou === 'dortoirs') return l.adresse ? (m.gens.some((p) => adresseDe(p) === l.adresse) ? 0 : undefined) : m.gens.some(enArmes) ? (l.quartier === m.quartier ? 1 : 2) : undefined;
        if (ou === 'auberges') return l.quartier === m.quartier ? 0 : 1;
        const { riche, noms, ouvrage, maisons } = liens.get(m)!, chezSoi = maisons.has(l.maison) || (l.tenant !== undefined && noms.has(l.tenant));
        return (riche ? Math.abs(l.personnes - AISANCE * m.gens.length) : l.train === 'misere' ? TAUDIS : l.personnes - m.gens.length) + (chezSoi ? CHEZ_SOI : l.postes > 0 ? ATELIER_D_AUTRUI : 0) + (riche === (l.train === 'aise') ? 0 : RANG_MANQUE) + (l.train === 'misere' ? 0 : l.niveau * ETAGE_MONTE) + (l.quartier === m.quartier ? 0 : AILLEURS)
          + (ouvrage ? Math.hypot(ouvrage.x - l.acces.x, ouvrage.z - l.acces.z) / METRES_PAR_PLACE : 0);
      }, (l) => libres.get(l)!, (m, l) => (ou === 'auberges' || sePartage(l) ? m.gens.length : l.personnes));
      for (const [m, l] of faits) prendre(m, l, ou === 'auberges' || sePartage(l));
    }
  };
  return { parLocal, loger, logerOuLaFicheDit };
}

/** Les gens de la ville et leurs liens ; un ménage trop grand pour toute maison libre laisse partir ses anciens et ses apprentis ; `sansToit`, ceux qu'aucune maison n'a pu loger, `sansAtelier`, ceux qui exercent chez eux faute d'un poste. */
export function peupler(ville: VilleAPeupler): { gens: HabitantDeVille[]; sansToit: string[]; sansAtelier: string[] } {
  const personnes = personnesDe(ville), { peuplement: { quartiers } } = ville, parQuartier = new Map(quartiers.map((q) => [q.id, q]));
  embaucher(personnes, ville);
  const { parLocal, loger, logerOuLaFicheDit } = registreDesLogis(ville), dehors = personnes.filter((p) => p.vie.loge === 'dehors');
  const surPlace = personnes.filter((p) => p.vie.loge === 'sur-place' || enArmes(p)), serviteurs = personnes.filter(sert), voyageurs = personnes.filter((p) => p.vie.loge === 'auberge');
  const aPart = new Set([...dehors, ...surPlace, ...serviteurs, ...voyageurs]), foyers = [...grouper(personnes.filter((p) => !aPart.has(p)), (p) => p.quartier)].flatMap(([q, gens]) => menagesDe(q, gens));
  const deSeul = (p: Personne): Menage => ({ id: p.id, quartier: p.quartier, gens: [p] }), internes = surPlace.map(deSeul), hotes = voyageurs.map(deSeul), attitres = serviteurs.filter((p) => p.fiche?.logis).map(deSeul);
  logerOuLaFicheDit([...foyers, ...internes, ...hotes, ...attitres]);
  loger(internes, 'dortoirs');
  const externes = chambrees(internes.filter((m) => !m.logis).flatMap((m) => m.gens)), logeables = [...foyers, ...externes];
  loger(logeables, 'quartier');
  loger(logeables, 'ville');
  const aEssaimer = logeables.filter((m) => !m.logis);
  for (const m of aEssaimer) for (const p of m.gens.filter((g) => ['ancien', 'apprenti'].includes(placeAuMenage(g) ?? '')).filter((g) => g !== m.gens[0])) {
    m.gens.splice(m.gens.indexOf(p), 1);
    logeables.push({ id: p.id, quartier: p.quartier, gens: [p] });
  }
  if (aEssaimer.length) loger(logeables, 'ville');
  for (const ou of ['auberges', 'quartier', 'ville'] as const) loger(hotes, ou);
  logeables.push(...hotes);
  const logisDe = (p: Personne) => [...logeables, ...internes].find((m) => m.logis && m.gens.includes(p))?.logis, suites = attitres.filter((m) => m.logis), dejaLoges = new Set(suites.flatMap((m) => m.gens)), maitres = new Map<Menage, LocalDeVille>();
  for (const [quartier, siens] of grouper(serviteurs, (p) => p.quartier)) {
    const tenus = personnes.filter((p) => p.quartier === quartier && p.vie.gens).map((p) => ({ id: p.id, p })), faits = apparier(siens, tenus, () => 0, () => Math.max(SERVITEURS_PAR_MAITRE, Math.ceil(siens.length / tenus.length)));
    for (const [maitre, servent] of grouper(faits.keys(), (s) => faits.get(s))) {
      const chez = logisDe(maitre.p), local = chez && 'local' in chez ? parLocal.get(chez.local) : undefined;
      for (const s of servent) s.emploi ??= chez && { ou: [chez] };
      for (const m of chambrees(servent.filter((s) => !dejaLoges.has(s)))) {
        suites.push(m);
        if (local) maitres.set(m, local);
      }
    }
    const residence = parQuartier.get(quartier)?.residence, sans = siens.filter((s) => !faits.has(s));
    if (residence) for (const s of sans) s.emploi ??= { ou: [{ adresse: residence }] };
    suites.push(...chambrees(sans.filter((s) => !dejaLoges.has(s))));
  }
  loger(suites, 'dortoirs');
  loger(suites, 'quartier', maitres);
  loger(suites, 'ville', maitres);

  const menages: Menage[] = [...logeables, ...internes.filter((m) => m.logis), ...suites, ...dehors.map((p): Menage => ({ id: p.id, quartier: p.quartier, gens: [p], logis: p.fiche?.logis ?? premierLieu(p) }))];
  const foyersDEnfants = [...new Set(menages.flatMap(({ logis, gens: siens }) => (logis && 'local' in logis && siens.some((p) => placeAuMenage(p) === 'enfant') ? parLocal.get(logis.local)! : [])))];
  /** La porte d'un autre enfant du voisinage de `logis` ; aucune s'il est seul. */
  const chezUnAutre = (id: string, logis: RefDeTenue): RefDeTenue[] => {
    const sien = 'local' in logis ? parLocal.get(logis.local)! : undefined;
    return sien ? melanger(id, foyersDEnfants.filter((l) => l !== sien && Math.hypot(l.acces.x - sien.acces.x, l.acces.z - sien.acces.z) <= VOISINAGE_M).map((l) => l.id)).slice(0, 1).map((local) => ({ local })) : [];
  };
  const tables = grouper(ville.locaux.filter((l) => l.assises > 0 && (l.metier === 'traiteur' || l.metier === 'logeur')), (l) => l.quartier);
  const adressesDe = grouper(ville.adresses, ([, a]) => a.quartier), portesDe = grouper(ville.locaux, (l) => l.quartier);
  /** Il flâne des promenades de son quartier à ses adresses, de porte en porte s'il n'en a aucune ; l'enfant joue devant chez lui ou devant chez un autre du voisinage, et où l'on joue quand leurs portes sont prises. */
  const habitudesDe = ({ id, quartier, fiche }: Personne, logis: RefDeTenue): HabitantDeVille['habitudes'] => {
    const { sorties } = parQuartier.get(quartier)!, coin = melanger(id, (tables.get(quartier) ?? []).map((l) => l.id)).slice(0, TAVERNES_DU_COIN).map((local) => ({ local }));
    const sortie = (s: Sortie): RefDeTenue[] => melanger(id, sorties[s]).map((adresse) => ({ adresse }));
    const dites = [...new Set([...sorties.promenade, ...(adressesDe.get(quartier) ?? []).map(([adresse]) => adresse)])];
    const flaner = (ids: readonly string[]) => melanger(id, ids).slice(0, FLANERIE);
    return {
      taverne: [...coin, ...sortie('taverne')], temple: sortie('temple'), marche: sortie('marche'), promenade: dites.length ? flaner(dites).map((adresse) => ({ adresse })) : flaner((portesDe.get(quartier) ?? []).map((l) => l.id)).map((local) => ({ local })),
      jeu: [...(hash32('jeu', id) % JEUX_AU_LOIN_SUR ? [logis, ...chezUnAutre(id, logis)] : [...chezUnAutre(id, logis), logis]), ...sortie('jeu')], aumone: sortie('aumone'), ...fiche?.habitudes,
    };
  };
  const gens: HabitantDeVille[] = [], sansToit: string[] = [], sansAtelier: string[] = [];
  for (const { id: menage, logis, gens: siens } of menages) for (const p of siens) {
    if (!logis) {
      sansToit.push(p.id);
      continue;
    }
    if (!p.emploi && lieuxDe(p.vie).length) {
      p.emploi = { ou: [logis] };
      if (!lieuxDe(p.vie).some((l) => 'domicile' in l)) sansAtelier.push(p.id);
    }
    gens.push({
      id: p.id, quartier: p.quartier, vie: p.vie.id, ...(!placeAuMenage(p) && 'career' in p.vie && { niveau: p.maitre ? 3 : 2 }), logis, menage, ...(p.emploi && { emploi: p.emploi }),
      journees: p.fiche?.journees ?? p.journees ?? p.vie.journees, equipe: 0, habitudes: habitudesDe(p, logis),
    });
  }
  gens.sort(parId);
  for (const equipiers of grouper(gens.filter((g) => g.journees.length > 1), (g) => `${g.vie}|${posteDe(g.emploi)}`).values()) equipiers.forEach((g, i) => { g.equipe = i % g.journees.length; });
  return { gens, sansToit: sansToit.sort(), sansAtelier: sansAtelier.sort() };
}

/** Ce qui manque à une ville peuplée, une ligne par défaut, ses ids nommés : l'adresse citée que la ville n'a pas, qui n'a pas de toit, qui n'a pas de lit sans dormir dehors, le local qui couche plus de gens qu'il n'a de lits, et le poste de relève d'une fiche que
 *  nul ne tient le temps d'une des journées de son métier. MyEdO/game#8166 */
export function defautsDesGens({ peuplement: { quartiers, metiers, situations }, locaux, fiches, adresses }: VilleAPeupler, { gens, sansToit }: Pick<ReturnType<typeof peupler>, 'gens' | 'sansToit'>): string[] {
  const vies = new Map<string, Vie>([...metiers, ...situations].map((v) => [v.id, v])), lits = new Map(locaux.map((l) => [l.id, l.personnes]));
  const dormeurs = grouper(gens, ({ logis }) => ('local' in logis ? logis.local : undefined)), equipes = grouper(gens.filter((g) => g.journees.length > 1), (g) => `${g.vie}|${posteDe(g.emploi)}`);
  const citees = [...quartiers.flatMap(({ sorties }) => Object.values(sorties).flat()), ...metiers.flatMap(({ ou }) => ou.flatMap((la) => ('adresses' in la ? la.adresses : 'tournee' in la ? la.tournee : [])))];
  return [
    ...[...new Set(citees)].filter((id) => !adresses.has(id)).map((id) => `adresse inconnue : ${id}`),
    ...sansToit.map((id) => `sans toit : ${id}`),
    ...gens.flatMap((g) => ('local' in g.logis || vies.get(g.vie)!.loge === 'dehors' ? [] : [`sans lit : ${g.id}`])),
    ...[...dormeurs].flatMap(([local, siens]) => (siens.length <= (lits.get(local) ?? 0) ? [] : [`${siens.length} dormeurs pour ${lits.get(local) ?? 0} lits à ${local} : ${siens.map(({ id }) => id).join(', ')}`])),
    ...fiches.flatMap((f) => {
      const { journees } = vies.get(f.vie)!, tenues = new Set(equipes.get(`${f.vie}|${posteDe(f.emploi)}`)?.map(({ equipe }) => equipe));
      return enReleve(f, vies.get(f.vie)!) ? journees.flatMap((j, equipe) => (tenues.has(equipe) ? [] : [`poste sans relève : ${f.id}, ${j}`])) : [];
    }),
  ];
}
