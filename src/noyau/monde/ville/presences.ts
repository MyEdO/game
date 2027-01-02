/** LES PRÉSENCES D'UNE VILLE : la place ou le trajet de chaque habitant à chaque minute d'un jour, de 5 h à 5 h. PUR. MyEdO/game#8168 */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { estUneSortie, MINUTE_DE_BASCULE, type Sortie } from '../../../data/schemas/grammaire/journee-type';
import { MINUTES_PER_DAY } from '../../../engine/clock';
import { hash32 } from '../../../lib/hash';
import { jusquAuBout } from '../../../lib/jusquAuBout';
import type { HabitantDeVille, LocalDeVille, MomentTenu, Ou, PointDeVille, RefDeTenue } from './gens';
import { ECART_MAX, estDeReleve, journeeTypeDe, lireLeJour, momentsDuType, type MomentDHabitant } from './journees';

/** Un événement de tous les jours, aux minutes du jour `debut` à `fin` exclue, à son `adresse` ou le long de sa `tournee`, et ceux qui y prennent part, par id : la tournée qu'y va chacun, quand il en a une à lui.
 *  Les autres vont celle de l'événement, le premier en tête. */
export interface EvenementTenu { id: string; adresse: string; debut: number; fin: number; tournee?: readonly RefDeTenue[]; gens: ReadonlyMap<string, readonly RefDeTenue[] | undefined> }

/** Une ville et ceux qui y vivent : ses locaux par id, le point du relevé d'un lieu. */
export interface VilleHabitee {
  gens: readonly HabitantDeVille[];
  locaux: ReadonlyMap<string, LocalDeVille>;
  point: (ref: RefDeTenue) => PointDeVille | undefined;
  /** Les étals d'un marché, par son adresse. */
  etals: (adresse: string) => readonly RefDeTenue[];
  evenements: readonly EvenementTenu[];
  cat: Catalogue;
}

/** L'allure d'un passant (m/s), et ce que les rues ajoutent à la ligne droite. */
const ALLURE_M_S = 1.28, DETOUR = 1.3;
/** Un arrêt de tournée (min), au moins et au plus. */
const ARRET_MIN = 1, ARRET_MAX = 4;
/** Les sorties qui se font dehors, devant les lieux où l'on va ; `enRoute`, on y va de l'un à l'autre, d'un arrêt au suivant. */
const DEHORS: Partial<Record<Sortie, { enRoute: boolean }>> = { marche: { enRoute: true }, promenade: { enRoute: true }, jeu: { enRoute: false } };
/** Ceux qui se voient devant une porte, sur une adresse qu'aucune maison ne sert, devant un logis ou un étal ; les suivants sont dedans. */
const DEVANT_UNE_PORTE = 12, EN_PLEIN_AIR = 60, DEVANT_UN_LOGIS = 5;

/** Combien se voient devant un lieu de la ville aux `locaux` donnés. */
export function placesDevant(locaux: Iterable<LocalDeVille>): (ref: RefDeTenue) => number {
  const servies = new Set([...locaux].map((l) => l.adresse));
  return (ref) => ('adresse' in ref ? servies.has(ref.adresse) ? DEVANT_UNE_PORTE : EN_PLEIN_AIR : DEVANT_UN_LOGIS);
}

/** Un lieu tenu, et ceux qui l'occupent d'office : ses habitants, ses postes, ceux qui y passent en tournée. Ceux qui y sortent prennent les
 *  `places` qui restent, à partir de `premiere`. */
interface Site {
  ref: RefDeTenue;
  /** L'on s'y tient devant, et non dedans. */
  dehors?: boolean;
  point?: PointDeVille;
  local?: LocalDeVille;
  habitants: string[];
  postes: Set<string>[];
  passants: string[];
  premiere: number;
  places: number;
}
/** Un lieu, et la place qu'un habitant y tient d'office. */
interface Tenue { site: Site; ou: Ou }
interface Part { debut: number; fin: number; id: string; tournee?: Tenue[]; tenue: Tenue }
/** Ce que les liens d'un habitant lui donnent chaque jour. */
interface Liens {
  habitant: HabitantDeVille;
  releve: boolean;
  lit: Tenue;
  table: Tenue;
  postes: readonly Tenue[];
  tournee: readonly Tenue[];
  hors: boolean;
  sorties: Partial<Record<Sortie, readonly Site[]>>;
  parts: readonly Part[];
}

const cleDe = (ref: RefDeTenue): string => 'local' in ref ? 'l' + ref.local : 'adresse' in ref ? 'a' + ref.adresse : 'p' + ref.place;

/** La place du `rang`-ième debout d'un lieu. */
function debout(ref: RefDeTenue, rang: number): Ou {
  if ('local' in ref) return { local: ref.local, usage: 'debout', rang };
  return 'adresse' in ref ? { devant: ref, rang } : { place: ref.place };
}

/** La place du `rang`-ième à table ou au repos d'un lieu : un siège, puis debout. */
const aTable = ({ ref, local }: Site, rang: number): Ou => 'local' in ref && rang < (local?.assises ?? 0) ? { local: ref.local, usage: 'asseoir', rang } : debout(ref, rang);

/** Deux journées types tiennent-elles jamais leur poste à la même minute ? Hors relève, chacune à l'écart de ses habitants. */
function croisementsDesEmplois(cat: Catalogue) {
  const emplois = new Map<string, Uint8Array>();
  const minutesDe = (cle: string) => {
    let minutes = emplois.get(cle);
    if (!minutes) {
      emplois.set(cle, minutes = new Uint8Array(MINUTES_PER_DAY));
      const ecart = cle[0] === 'r' ? 0 : ECART_MAX;
      for (const { debut, minutes: duree, role } of momentsDuType(cle.slice(1), cat)) {
        if (role !== 'emploi' && role !== 'repasALEmploi') continue;
        for (let m = debut - ecart; m < debut + duree + ecart; m++) minutes[(m + MINUTES_PER_DAY) % MINUTES_PER_DAY] = 1;
      }
    }
    return minutes;
  };
  const connus = new Map<string, boolean>();
  return (a: string, b: string): boolean => {
    const cle = a + '|' + b;
    let croise = connus.get(cle);
    if (croise === undefined) {
      const autre = minutesDe(b);
      connus.set(cle, croise = a === b || minutesDe(a).some((prise, m) => prise === 1 && autre[m] === 1));
    }
    return croise;
  };
}

/** Combien d'habitants se traitent d'un trait, d'une pause à l'autre d'un calcul. */
export const PAR_ETAPE = 100;
const liensRetenus = new WeakMap<VilleHabitee, readonly Liens[]>();
/** Les liens de chaque habitant, par id, les places d'office réparties : elles ne dépendent pas du jour. Une pause tous les `PAR_ETAPE` habitants. */
function* lierLaVille(ville: VilleHabitee): Generator<void, readonly Liens[]> {
  const retenus = liensRetenus.get(ville);
  if (retenus) return retenus;
  const { gens, locaux, point, etals, evenements, cat } = ville;
  const sites = new Map<string, Site>();
  const siteDe = (ref: RefDeTenue): Site => {
    const cle = cleDe(ref);
    let site = sites.get(cle);
    if (!site) sites.set(cle, site = { ref, point: point(ref), ...('local' in ref && { local: locaux.get(ref.local) }), habitants: [], postes: [], passants: [], premiere: 0, places: 0 });
    return site;
  };
  /** Devant un local ou une place, un site à part de celui de qui le tient. */
  const devant = (ref: RefDeTenue): Site => {
    if ('adresse' in ref) return siteDe(ref);
    const cle = 'd' + cleDe(ref);
    let site = sites.get(cle);
    if (!site) sites.set(cle, site = { ref, point: point(ref), dehors: true, habitants: [], postes: [], passants: [], premiere: 0, places: 0 });
    return site;
  };
  const combienDevant = placesDevant(locaux.values());
  /** Par adresse, le local qui la sert et offre le plus de `places`. */
  const aLAdresse = (places: 'personnes' | 'postes' | 'assises') => {
    const meilleurs = new Map<string, LocalDeVille>();
    for (const local of locaux.values()) if (local.adresse && local[places] > (meilleurs.get(local.adresse)?.[places] ?? 0)) meilleurs.set(local.adresse, local);
    return (ref: RefDeTenue): Site => {
      const local = 'adresse' in ref ? meilleurs.get(ref.adresse) : undefined;
      return siteDe(local ? { local: local.id } : ref);
    };
  };
  const ouDormir = aLAdresse('personnes'), ouTravailler = aLAdresse('postes'), sAsseoir = aLAdresse('assises');
  /** Les lieux d'une sortie : au marché, ses étals, chacun commençant par le sien. */
  const ouSortir = (id: string, sortie: Sortie, refs: readonly RefDeTenue[]): readonly Site[] => {
    if (!DEHORS[sortie]) return refs.map(sAsseoir);
    const etalages = sortie === 'marche' ? refs.flatMap((ref) => ('adresse' in ref ? etals(ref.adresse) : [])) : [], premier = hash32('etal', id) % (etalages.length || 1);
    return [...etalages.slice(premier), ...etalages.slice(0, premier), ...refs].map(devant);
  };
  const tries = [...gens].sort((a, b) => (a.id < b.id ? -1 : 1));
  const passer = (site: Site, id: string) => { if (!site.passants.includes(id)) site.passants.push(id); };
  const partsDe = new Map<string, { evenement: EvenementTenu; allee: readonly RefDeTenue[] | Extract<Ou, { derriere: string }> }[]>();
  for (const evenement of evenements) {
    const { tournee = [] } = evenement, suite = [...evenement.gens].flatMap(([id, sienne]) => (sienne ? [] : [id])).sort();
    for (const [id, sienne] of evenement.gens) {
      const rang = suite.indexOf(id);
      partsDe.set(id, [...partsDe.get(id) ?? [], { evenement, allee: sienne ?? (tournee.length && rang ? { derriere: suite[0], rang: rang - 1 } : tournee) }]);
    }
  }
  const lieuxDe = new Map(tries.map((h) => {
    const { emploi } = h;
    return [h.id, { postes: emploi && 'ou' in emploi ? emploi.ou.map(ouTravailler) : [], tournee: emploi && 'tournee' in emploi ? emploi.tournee.map(siteDe) : [] }] as const;
  }));
  const rangDuPoste = new Map<string, Map<Site, number>>(), seCroisent = croisementsDesEmplois(cat);
  for (const [i, h] of tries.entries()) {
    if (i % PAR_ETAPE === 0) yield;
    ouDormir(h.logis).habitants.push(h.id);
    for (const [sortie, refs] of Object.entries(h.habitudes)) ouSortir(h.id, sortie as Sortie, refs);
    for (const site of lieuxDe.get(h.id)!.tournee) passer(site, h.id);
    for (const { evenement, allee } of partsDe.get(h.id) ?? []) for (const ref of 'derriere' in allee ? [] : allee.length ? allee : [{ adresse: evenement.adresse }]) passer(siteDe(ref), h.id);
  }
  for (const [i, h] of [...tries].sort((a, b) => a.equipe - b.equipe).entries()) {
    if (i % PAR_ETAPE === 0) yield;
    const type = (estDeReleve(h) ? 'r' : 'd') + journeeTypeDe(h), rangs = new Map<Site, number>();
    rangDuPoste.set(h.id, rangs);
    for (const site of new Set(lieuxDe.get(h.id)!.postes)) {
      const libre = site.postes.findIndex((tenu) => ![...tenu].some((autre) => seCroisent(type, autre)));
      const rang = libre < 0 ? site.postes.push(new Set()) - 1 : libre;
      site.postes[rang].add(type);
      rangs.set(site, rang);
    }
  }
  for (const site of sites.values()) {
    const { ref, local, habitants, postes, passants } = site;
    if (site.dehors) {
      site.places = combienDevant(ref);
      continue;
    }
    site.premiere = 'local' in ref ? Math.min(habitants.length, local?.assises ?? 0) : habitants.length + postes.length + passants.length;
    site.places = ('local' in ref ? local?.assises ?? 0 : combienDevant(ref)) - site.premiere;
  }
  const auPoste = (site: Site, rang: number): Ou => {
    const { ref, habitants } = site, postes = site.local?.postes ?? 0;
    return 'local' in ref && rang < postes ? { local: ref.local, usage: 'travailler', rang } : debout(ref, habitants.length + rang - postes);
  };
  const auPassage = (site: Site, id: string): Tenue => ({ site, ou: debout(site.ref, site.habitants.length + Math.max(0, site.postes.length - (site.local?.postes ?? 0)) + site.passants.indexOf(id)) });
  const rangs = new Map([...sites.values()].flatMap(({ habitants }) => habitants.map((id, rang) => [id, rang] as const)));
  const liens: Liens[] = [];
  for (const [i, habitant] of tries.entries()) {
    if (i % PAR_ETAPE === 0) yield;
    const { id, emploi } = habitant, logis = ouDormir(habitant.logis), rang = rangs.get(id)!, { postes, tournee } = lieuxDe.get(id)!;
    liens.push({
      habitant,
      releve: estDeReleve(habitant),
      lit: { site: logis, ou: 'local' in logis.ref ? { local: logis.ref.local, usage: 'dormir', rang } : debout(logis.ref, rang) },
      table: { site: logis, ou: aTable(logis, rang) },
      postes: postes.map((site) => ({ site, ou: auPoste(site, rangDuPoste.get(id)!.get(site)!) })),
      tournee: tournee.map((site) => auPassage(site, id)),
      hors: emploi !== undefined && 'hors' in emploi,
      sorties: Object.fromEntries(Object.entries(habitant.habitudes).map(([sortie, refs]) => [sortie, ouSortir(id, sortie as Sortie, refs)])),
      parts: (partsDe.get(id) ?? []).map(({ evenement: { id: evenement, adresse, debut, fin }, allee }): Part => {
        const site = siteDe({ adresse });
        if ('derriere' in allee) return { id: evenement, debut, fin, tenue: { site, ou: allee } };
        return { id: evenement, debut, fin, tenue: auPassage(site, id), ...(allee.length > 0 && { tournee: allee.map((ref) => auPassage(siteDe(ref), id)) }) };
      }),
    });
  }
  liensRetenus.set(ville, liens);
  return liens;
}

/** La durée (min) du `pas`-ième arrêt d'une tournée ou d'une promenade commencée à `debut`. */
const unArret = (id: string, debut: number, pas: number) => ARRET_MIN + hash32(id, debut, pas) % (ARRET_MAX - ARRET_MIN + 1);

/** La durée (min) du chemin d'un lieu à l'autre. */
function trajet(de: Site | undefined, vers: Site): number {
  if (!de?.point || !vers.point || de === vers) return 0;
  return Math.ceil(Math.hypot(vers.point.x - de.point.x, vers.point.z - de.point.z) * DETOUR / ALLURE_M_S / 60);
}

/** Un habitant au fil du jour : où il en est de ses moments, d'où il part et à quelle minute, et son rang dans les habitudes de la sortie en cours. */
interface Marche { liens: Liens; moments: readonly MomentDHabitant[]; i: number; ici?: Site; libre: number; choix: number; tenus: MomentTenu[] }

/** La place ou le trajet de chaque habitant, par id, à chaque minute du jour `jour` (rang de `dayIndex`) de la ville, de 5 h à 5 h, sans trou. Un lieu
 *  compté se remplit dans l'ordre des arrivées, l'id départageant les ex æquo ; qui le trouve plein va à son habitude suivante, puis chez soi. @internal */
export const journeeDeLaVille = (ville: VilleHabitee, jour: number): ReadonlyMap<string, readonly MomentTenu[]> => jusquAuBout(deroulerLaJournee(ville, jour));

/** `journeeDeLaVille`, une pause tous les `PAR_ETAPE` habitants. */
export function* deroulerLaJournee(ville: VilleHabitee, jour: number): Generator<void, ReadonlyMap<string, readonly MomentTenu[]>> {
  const bascule = jour * MINUTES_PER_DAY + MINUTE_DE_BASCULE, fin = bascule + MINUTES_PER_DAY;
  const momentsDe = lireLeJour(jour, ville.cat);
  const arrivees = Array.from({ length: MINUTES_PER_DAY }, (): number[] => []);
  /** Par lieu, la minute où chaque place prise se libère, et la première d'entre elles. */
  const departs = new Map<Site, { places: number[]; premier: number }>();

  const tenir = (m: Marche, de: number, a: number, ou: Ou) => {
    const debut = Math.max(de, bascule), limite = Math.min(a, fin), dernier = m.tenus[m.tenus.length - 1];
    if (limite <= debut) return;
    if (dernier?.ou === ou) dernier.fin = limite;
    else m.tenus.push({ debut, fin: limite, ou });
  };
  /** Mène `m` à `site` ; rend la minute d'arrivée, au plus tard `avant`. */
  const aller = (m: Marche, site: Site, avant: number): number => {
    const arrivee = Math.max(m.libre, Math.min(m.libre + trajet(m.ici, site), avant));
    if (arrivee > m.libre) tenir(m, m.libre, arrivee, { de: m.ici!.ref, vers: site.ref });
    m.ici = site;
    m.libre = arrivee;
    return arrivee;
  };
  const posteDe = ({ postes, tournee, table }: Liens, rang: number): Tenue => postes.length ? postes[rang % postes.length] : tournee[0] ?? table;
  /** La minute où `m` quitte `site` : un homme de relève part à temps pour prendre son poste à l'heure. */
  const departDe = (m: Marche, site: Site): number => {
    const moment = m.moments[m.i], suivant = m.moments[m.i + 1];
    if (!m.liens.releve || m.liens.hors || suivant?.role !== 'emploi') return moment.fin;
    return Math.max(m.libre, moment.fin - trajet(site, posteDe(m.liens, suivant.rang).site));
  };
  const seTenir = (m: Marche, { site, ou }: Tenue) => {
    const arrivee = aller(m, site, m.moments[m.i].fin), depart = departDe(m, site);
    tenir(m, arrivee, depart, ou);
    m.libre = depart;
  };
  const tourner = (m: Marche, tournee: readonly Tenue[]) => {
    const { id } = m.liens.habitant, moment = m.moments[m.i], premier = hash32('tournee', id);
    for (let pas = 0; m.libre < moment.fin; pas++) {
      const { site, ou } = tournee[(premier + pas) % tournee.length], arrivee = aller(m, site, moment.fin);
      const depart = tournee.length > 1 ? Math.min(moment.fin, arrivee + unArret(id, moment.debut, pas)) : moment.fin;
      tenir(m, arrivee, depart, ou);
      m.libre = depart;
    }
  };
  /** Va-t-on d'un de ces `sites` à l'autre, le temps de la sortie ? */
  const flaner = (sortie: Sortie, sites: readonly Site[]) => DEHORS[sortie]?.enRoute === true && sites.length > 1;
  /** Le moment en cours de `m`, s'il ne dépend de personne d'autre ; `false` : une sortie, dont l'arrivée s'attend. */
  const vivre = (m: Marche, rang: number): boolean => {
    const { liens } = m, moment = m.moments[m.i];
    if (moment.evenement !== undefined) {
      const { tournee, tenue } = liens.parts.find(({ id }) => id === moment.evenement)!;
      if (tournee) tourner(m, tournee);
      else seTenir(m, tenue);
    } else if (estUneSortie(moment.role)) {
      const sites = liens.sorties[moment.role] ?? [], flane = flaner(moment.role, sites), site = sites[flane ? m.choix % sites.length : m.choix];
      const arrivee = site && m.libre + trajet(m.ici, site);
      if (arrivee !== undefined && arrivee < Math.min(moment.fin, fin)) {
        arrivees[Math.max(0, arrivee - bascule)].push(rang);
        return false;
      }
      if (!flane || !m.choix) seTenir(m, liens.table);
    } else if (moment.role === 'dormir') seTenir(m, liens.lit);
    else if (moment.role === 'logis' || moment.role === 'repas') seTenir(m, liens.table);
    else if (liens.hors) {
      tenir(m, m.libre, moment.fin, { hors: true });
      m.libre = moment.fin;
      m.ici = undefined;
    } else if (moment.role === 'emploi' && liens.tournee.length) tourner(m, liens.tournee);
    else seTenir(m, posteDe(liens, moment.rang));
    m.i++;
    m.choix = 0;
    return true;
  };
  const poursuivre = (m: Marche, rang: number) => { while (m.i < m.moments.length && m.libre < fin && vivre(m, rang)); };
  /** Le lieu d'un moment, tel qu'il se sait sans le vivre : d'où l'on vient à la bascule. */
  const lieuDe = (liens: Liens, moment: MomentDHabitant): Site | undefined => {
    if (moment.evenement !== undefined) return liens.parts.find(({ id }) => id === moment.evenement)?.tenue.site;
    if (estUneSortie(moment.role)) return liens.sorties[moment.role]?.[0] ?? liens.table.site;
    if (moment.role !== 'emploi' && moment.role !== 'repasALEmploi') return liens.table.site;
    return liens.hors ? undefined : posteDe(liens, moment.rang).site;
  };

  const marches: Marche[] = [];
  for (const liens of yield* lierLaVille(ville)) {
    if (marches.length % PAR_ETAPE === 0) yield;
    const [veille, ...moments] = momentsDe(liens.habitant, liens.parts), ici = lieuDe(liens, veille), [premier] = moments;
    const enAvance = liens.releve && !liens.hors && ici && premier.role === 'emploi' ? trajet(ici, posteDe(liens, premier.rang).site) : 0;
    marches.push({ liens, moments, i: 0, ici, libre: premier.debut - enAvance, choix: 0, tenus: [] });
  }
  for (const [rang, m] of marches.entries()) {
    if (rang % PAR_ETAPE === 0) yield;
    poursuivre(m, rang);
  }
  for (const arrives of arrivees) {
    while (arrives.length) {
      yield;
      for (const rang of arrives.splice(0).sort((a, b) => a - b)) {
        const m = marches[rang], moment = m.moments[m.i], sites = m.liens.sorties[moment.role as Sortie]!, flane = flaner(moment.role as Sortie, sites), site = sites[flane ? m.choix % sites.length : m.choix];
        const arrivee = aller(m, site, moment.fin);
        let pris = departs.get(site);
        if (!pris) departs.set(site, pris = { places: [], premier: Infinity });
        let place = pris.places.length;
        if (pris.premier <= arrivee) {
          place = pris.places.findIndex((depart) => depart <= arrivee);
          pris.places[place] = Infinity;
          pris.premier = pris.places.reduce((a, b) => Math.min(a, b), Infinity);
        }
        if (flane || place < site.places) {
          const depart = pris.places[place] = flane ? Math.min(moment.fin, arrivee + unArret(m.liens.habitant.id, moment.debut, m.choix)) : departDe(m, site);
          pris.premier = Math.min(pris.premier, depart);
          tenir(m, arrivee, depart, 'local' in site.ref && !site.dehors ? { local: site.ref.local, usage: 'asseoir', rang: site.premiere + place } : { devant: site.ref, rang: site.premiere + place });
          m.libre = depart;
        }
        if (flane ? m.libre >= moment.fin : place < site.places) {
          m.i++;
          m.choix = 0;
        } else m.choix++;
        poursuivre(m, rang);
      }
    }
  }
  return new Map(marches.map(({ liens, tenus }) => [liens.habitant.id, tenus]));
}

/** Ce que tient à la `minute` celui dont la journée est `moments` ; `undefined` hors d'elle. */
export function tenuA(moments: readonly MomentTenu[], minute: number): MomentTenu | undefined {
  let bas = 0, haut = moments.length - 1;
  while (bas <= haut) {
    const milieu = (bas + haut) >> 1, moment = moments[milieu];
    if (minute < moment.debut) haut = milieu - 1;
    else if (minute >= moment.fin) bas = milieu + 1;
    else return moment;
  }
  return undefined;
}
