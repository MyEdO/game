/** La journée d'un corps : repas, maladies, soins de sa bête, camp. */
import {
  type GardeManger,
  type LotDeVivres,
  dailyFoodUpkeep,
  dailyWaterUpkeep,
  fourrageDeLEtape,
  lassitudeDuJour,
  rationCount,
  rationsDuSac,
} from '../../engine/provisions';
import { type CycleDeFiche } from '../../engine/cycleDesMaladies';
import { tempsALEntretien } from '../../engine/disease';
import type { Compagnie, Jeu } from '../etat';
import type { MembreDeLaReserve } from '../etatDesCompagnies';
import type { Get } from '../flowTypes';
import { heuresDuJour, trajetDEtape, voyageursDuHeros } from '../voyageursDuTrajet';
import { type Catalogue, regle } from '../../data/schemas/catalogue/catalogue';
import type { StageContext } from '../travelPostes';
import { estEnMer, etapeResumee, ouSeTient } from '../worldMap';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { Combatant, UpkeepDeferTest } from '../../engine/types';
import { compagnieAuMonde, compagnieParId } from '../compagnies';
import { nourrisAuSite } from '../milieuxDeLaCarte';
import { heuresDeRoute } from '../routeDuJour';
import { baseHoursPerDay } from '../devisDeTrajet';
import { type PlaceDeLaBete, lieuALaBorne } from '../lieuDeLaReserve';
import { peutTenter, testValue } from '../../engine/skills';
import { SOIN_AUX_ANIMAUX } from '../../engine/healing';
import type { OpsCtx } from '../../engine/ops/contexte';
import { type LigneDEntretien, lignesDEntretien } from './lignes';
import { RESISTANCE } from './tests';
import type { EntreeDuJournal } from '../../engine/journal';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { aDessouler, modificateursDuDessoulage } from '../../engine/drunkenness';
import { t } from '../../i18n';
import { tempsSuspendu } from '../../engine/suspension';
import { tickTraumaRecovery } from '../../engine/evolutionDesTraumas';
import { MINUTES_PER_DAY, aubeApresNuits, dayIndex } from '../../engine/clock';
import { dailyDiseaseUpkeep } from '../../engine/rest';
import { type DeDuRecalcul, desDuRecalcul } from '../jaugesALaPorte';
import { type Jauge, jaugesTenues, reglerLesJauges } from '../../engine/jauges';
import { faitsDuRecalcul } from '../../engine/faitsDeJauge';
import { attendSonDestin } from '../combat/hitModifiers';
import { garanti } from '../../lib/garanti';


/** Le couvert d'un jour d'entretien du groupe : `offert` le nourrit, `paye` le nourrit si sa compagnie
 *  (`cotisationDeLaCompagnie`) paie le coût d'un jour de son Statut tenu (`coutDUnJour`), à l'entretien ordinaire sinon. LDB 23 l.15-17 ; LDB 58 l.36 ; MyEdO/game#5225 ;
 *  MyEdO/game#7129 */
export type CouvertDuJour = 'offert' | 'paye';

/** Ce qu'une journée d'entretien sert à un héros (`journeeDuHeros`) : son garde-manger, l'eau, ses soins du jour. */
interface ServiceDuJour {
  gardeManger: GardeManger;
  hasWater: boolean;
  soigne: boolean;
  joursEntreLesTestsDeFaim?: number;
  peutDeclarer?: CycleDeFiche['peutDeclarer'];
}

/** La cale où mange le groupe : celle du navire à bord en mer, `undefined` hors d'elle. MDG 76 l.5 */
export function caleDuGroupe(s: Pick<Jeu, 'travelPlan' | 'vessel'>): { lots: LotDeVivres[] } | undefined {
  const provisions = s.travelPlan?.sea != null ? s.vessel?.provisions : undefined;
  return provisions && { lots: provisions };
}

/** Le voyageur `heroId` est-il sur un trajet aux vivres gâtés (`vivresGates`) ? Lustria 83 l.119 */
const vivresGatesPour = (get: Get, heroId: string): boolean => !!trajetDEtape(get(), voyageursDuHeros(get(), heroId))?.vivresGates;

/** L'Étape en cours du voyageur `heroId` qui résume ses journées (`etapeResumee`) ; `undefined` : ses journées se jouent. Lustria 83 l.17 */
export const etapeResumeePour = (s: Jeu & { catalogue: Catalogue }, heroId: string): StageContext | undefined => {
  const trajet = trajetDEtape(s, voyageursDuHeros(s, heroId));
  return trajet?.stage?.livingIds.includes(heroId) && etapeResumee(s.worldMap, trajet.routeId, s.catalogue) ? trajet.stage : undefined;
};

/** Les jours entre deux Tests de Faim du voyageur `heroId` : aucun Test du jour sur un trajet aux vivres gâtés ni dans une
 *  Étape qui résume ses journées, que la fin de l'Étape éprouve (`epreuvesDeFaimDeLEtape`, `noyau/travelPostes.ts`) ;
 *  `undefined` : le rythme de la règle. Lustria 83 l.17, l.119 */
export const joursEntreLesTestsDeFaim = (get: Get, heroId: string): number | undefined =>
  (vivresGatesPour(get, heroId) || etapeResumeePour(get(), heroId) ? Infinity : undefined);

/** Ceux de `bouches`, des `membres` de la compagnie `compagnie`, que nourrit le jour `jour` le Talent d'un des membres
 *  (`nourrisAuSite`) où elle se tient (`ouSeTient`) ou sur une route qu'elle a finie ce jour-là ou après
 *  (`Compagnie.routesFinies`) ; marche forcée : ses heures de route du jour passent la base (`baseHoursPerDay`).
 *  LDB 10 l.860, l.911 ; CRB 021 l.270, l.324 ; LDB 51 l.195 */
export function nourrisDuJour(s: Jeu & CatalogueDeLaPartie, compagnie: IdDeCompagnie, membres: readonly Combatant[], jour: number, bouches: readonly Combatant[] = membres): Map<string, Combatant> {
  const trajet = s.tourDeCampagne?.trajets[compagnie];
  const finies = (compagnieParId(s, compagnie)?.routesFinies ?? []).filter((finie) => jour <= finie.jour);
  const heures = Math.max(
    trajet ? heuresDuJour(trajet, jour, s.catalogue) : 0,
    ...finies.map((finie) => finie.heures ?? 0),
    compagnie === s.compagnieDuGroupe && s.travelDayHours.day === jour ? heuresDeRoute(s.travelDayHours) : 0,
  );
  const sites = [ouSeTient(s, compagnie), ...finies.map(({ route }) => ({ route }))].filter((ou) => ou !== undefined);
  return nourrisAuSite(s.worldMap, sites, membres, { marcheForcee: heures > baseHoursPerDay(s.worldMap) + 1e-9, bouches }, s.catalogue);
}

/** Le garde-manger de qui ne prend rien. */
export const AUCUNS_VIVRES: GardeManger = () => null;

/** Le sac du voyageur `h`, puis ce que chacun de sa table (`table`) a de trop, sa part du jour (`due`) gardée, ou le fourrage qui l'a ravitaillé dans une Étape
 *  qui résume ses journées ; `auCru` : ce que fait un repas cru (`rationsDuSac`). LDB 66 l.20 ; Lustria 83 l.76 ; MyEdO/game#7827 */
export const vivresDuVoyageur = (get: Get, h: Combatant, table: readonly { autre: Combatant; due: number }[], cat: Catalogue, auCru?: () => void): GardeManger => {
  const fourrage = etapeResumeePour(get(), h.id)?.ravitailles[h.id];
  if (fourrage) return fourrageDeLEtape(h, fourrage, cat);
  return (besoin, a) => {
    const repas = rationsDuSac(h, cat, undefined, auCru)(besoin, a);
    if (repas !== null) return repas;
    const garni = table.find(({ autre, due }) => rationCount(autre) - due >= besoin);
    return garni ? rationsDuSac(garni.autre, cat, undefined, auCru)(besoin, a) : null;
  };
};

/** Les bêtes `betes`, réparties entre ceux qui sont auprès d'elles (`aupres`) et les soignent (`peutTenter` Soin aux animaux), au plus
 *  la `capacite` qu'il a pour chacune : ses propres bêtes d'abord, puis les autres dans leur ordre. Rend ce que couvre chaque
 *  soigneur et les bêtes négligées. LDB 09 l.521 ; AA 66 l.9 */
export function soinsDesBetes(betes: readonly PlaceDeLaBete[], aupres: (bete: PlaceDeLaBete) => readonly Combatant[], capacite: (bete: PlaceDeLaBete) => number, cat: Catalogue): { soins: Map<Combatant, PlaceDeLaBete[]>; negligees: PlaceDeLaBete[] } {
  const presents = new Map(betes.map((b) => [b, new Set(aupres(b))]));
  const soins = new Map([...new Set([...presents.values()].flatMap((p) => [...p]))].filter((h) => peutTenter(h, { skill: { id: SOIN_AUX_ANIMAUX } }, cat)).map((h) => [h, [] as PlaceDeLaBete[]]));
  let negligees = [...betes];
  for (const siennes of [true, false]) {
    for (const [soigneur, couvertes] of soins) {
      for (const b of negligees) {
        if (presents.get(b)!.has(soigneur) && (!siennes || b.possession.ownerId === soigneur.id) && couvertes.length < capacite(b)) couvertes.push(b);
      }
      negligees = negligees.filter((b) => !couvertes.includes(b));
    }
  }
  return { soins, negligees };
}

/** UNE journée d'entretien du héros vivant `h` (#T3 — cascade RAW), Tests différés par `defer` : nourriture, eau,
 *  dessoûlage, et ce que le jour fait à son corps (`journeeDuCorps`). Rend ses lignes. */
export function journeeDuHeros(
  h: Combatant, service: ServiceDuJour, d: number, maintenant: number, defer: UpkeepDeferTest, cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): LigneDEntretien[] {
  // LDB 18 l.335-341
  const r = dailyFoodUpkeep(
    h, service.gardeManger, testValue(h, RESISTANCE, undefined, cat), defer, cat, service.joursEntreLesTestsDeFaim, d,
  );
  const lignes: EntreeDuJournal[] = [...r.log];
  const lassitude = regle('maladie-mode', cat) !== 'off' ? lassitudeDuJour(h, cat) : undefined;
  if (lassitude) defer({ kind: 'risque-de-maladie', label: refLabel('maladies', lassitude.disease, undefined, cat), pourcent: lassitude.chance, meta: { diseaseName: lassitude.disease.id } });
  // LDB 18 l.338
  const w = dailyWaterUpkeep(
    h, service.hasWater, testValue(h, RESISTANCE, undefined, cat), defer, cat,
  );
  lignes.push(...w.log);
  // LDB 09 l.483
  if (aDessouler(h)) {
    const alcool = { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' } as const;
    const mods = modificateursDuDessoulage(h, cat);
    defer({ kind: 'dessoulage', label: t('upkeep.sobering'), base: testValue(h, alcool, undefined, cat), test: alcool, difficulty: 'intermediaire', ...(mods.length ? { mods } : {}) });
  }
  lignes.push(...journeeDuCorps(h, d, maintenant, defer, service.soigne, service.peutDeclarer, cat, perdre));
  return [...r.vivres.map((entree) => ({ entree, actorId: h.id, repas: true as const })), ...lignesDEntretien(lignes, h.id)];
}

/** La journée `d` du corps de `c`, héros, bête, détenu ou PNJ gardé : ses protections des jours passés levées, ses doses de la
 *  veille oubliées, ses maladies (`maladiesDuJour`), sa convalescence et le recalcul de ses jauges à cadence. LDB 20 l.10-14 ;
 *  LDB 18 ; CRB 039 l.29, l.201 */
export function journeeDuCorps(
  c: Combatant, d: number, maintenant: number, defer: UpkeepDeferTest, soin: boolean, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  if (tempsSuspendu(c)) return []; // ADE3 47 l.57
  delete c.dosesDuJour;
  if (c.protectionsDeMaladie) c.protectionsDeMaladie = c.protectionsDeMaladie.filter((p) => p.jour >= d - 1);
  const lignes = [
    ...maladiesDuJour(c, d, maintenant, defer, soin, peutDeclarer, cat, perdre),
    ...tickTraumaRecovery(c, 1, defer, cat),
  ];
  return [...lignes, ...reglerLesJaugesDe(c, d * MINUTES_PER_DAY, defer, cat)];
}

/** Le minuit `d` des maladies de `c`, puis leur vie jusqu'au minuit suivant ou à la minute `maintenant` (`dailyDiseaseUpkeep`) ;
 *  une maladie sans `vecueJusqua` est née `maintenant`. LDB 20 l.10-14, l.206 */
export function maladiesDuJour(
  c: Combatant, d: number, maintenant: number, defer: UpkeepDeferTest, soin: boolean, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  if (regle('maladie-mode', cat) === 'off') return [];
  for (const dz of c.diseases ?? []) dz.vecueJusqua ??= maintenant;
  const minuit = d * MINUTES_PER_DAY;
  return dailyDiseaseUpkeep(c, { minuit, jusqua: Math.min(maintenant, minuit + MINUTES_PER_DAY) }, tempsALEntretien(defer, cat), defer, soin, peutDeclarer, cat, perdre);
}

/** Ouvre le recalcul des jauges posées que tient `c` à leurs échéances franchies jusqu'à `now`, ou, à la borne `borne`, une
 *  fois à `now` celles qui s'y revoient (`revueA`), leurs dés à `defer` ; rend leurs faits. HEPG 16 l.15 */
export function reglerLesJaugesDe(c: Combatant, now: number, defer: (de: DeDuRecalcul) => void, cat: Catalogue, borne?: Jauge['revueA']): EntreeDuJournal[] {
  if (!c.jauges) return [];
  const tenues = jaugesTenues(c, cat).filter((j) => !borne || j.revueA === borne);
  const { portees, recalculs } = reglerLesJauges(tenues, c.jauges, now, cat, borne && (() => [now]));
  c.jauges = portees;
  recalculs.flatMap(desDuRecalcul).forEach(defer);
  return recalculs.flatMap((r) => faitsDuRecalcul(c, r));
}

/** Le gîte de la nuit qui finit le jour `jour` est-il payé à `h` par sa compagnie (`Combatant.gitePaye`) ? LDB 58 l.36 */
export const auGite = (h: Readonly<Combatant>, jour: number): boolean => h.gitePaye === jour;

/** Le membre `membre` de la réserve d'une compagnie au monde, vivant, sans logement ni gîte payé (`auGite`) à l'aube `aube`, campe. LDB 09 l.552 */
export const campe = (s: Jeu, membre: MembreDeLaReserve, aube: number): boolean => !membre.heros.dead && !attendSonDestin(s, membre.heros) && !lieuALaBorne(membre, aube)
  && !auGite(membre.heros, dayIndex(aube));

const compagnieDuGroupe = (s: Jeu): Compagnie => garanti(compagnieParId(s, s.compagnieDuGroupe), s.compagnieDuGroupe, 'compagnie du groupe');

/** Le groupe engagé dort-il où sa compagnie se tient, sous un tour de campagne ou passager d'un navire (`estEnMer`) ? Plan
 *  `docs/plans/2026-12-03-tour-de-campagne.md` § 3.15 ; LDB 18 l.294 ; MDG 15 l.9 ; MyEdO/game#7163 */
export const groupeDortAuMonde = (s: Jeu & CatalogueDeLaPartie): boolean => (!!s.tourDeCampagne || (!s.travelPlan?.sea && estEnMer(s, s.compagnieDuGroupe, s.catalogue))) && compagnieAuMonde(s, compagnieDuGroupe(s)) && s.party.some((h) => !h.dead);

/** Les réservistes de la compagnie du groupe qui campent à l'aube `aube` (`campe`) ; aucun hors du monde
 *  (`compagnieAuMonde`) ni en mer. LDB 09 l.552 ; MyEdO/game#5859 */
export function reservistesAuCamp(s: Jeu & CatalogueDeLaPartie, aube: number): Combatant[] {
  const compagnie = compagnieDuGroupe(s);
  return compagnieAuMonde(s, compagnie) && !estEnMer(s, compagnie.id, s.catalogue) ? compagnie.reserve.flatMap((m) => (campe(s, m, aube) ? [m.heros] : [])) : [];
}

/** La prochaine aube si un membre de la compagnie du groupe y campe au pas d'horloge (`onCamp`). LDB 09 l.552 ; MyEdO/game#5859 */
export function prochaineAubeDuCamp(s: Jeu & CatalogueDeLaPartie): number | undefined {
  if (estEnMer(s, s.compagnieDuGroupe, s.catalogue)) return undefined;
  const groupe = groupeDortAuMonde(s);
  if (!groupe && !compagnieDuGroupe(s).reserve.length) return undefined;
  const aube = aubeApresNuits(s.gameTime, 1, s.catalogue);
  return groupe || reservistesAuCamp(s, aube).length ? aube : undefined;
}
