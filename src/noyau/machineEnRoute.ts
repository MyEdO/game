/**
 * LA MACHINE EN ROUTE : le véhicule possédé que sert un machiniste (`propulsions.json › machiniste`) avance d'une épreuve à la
 * suivante, chaque heure quand on le pousse, sinon au bout de sa période de travail. Une épreuve manquée lui donne un incident
 * de sa table de coque, à la porte du combat (`ouvrirLesCritiques`). EW 16 l.35-41 ; EW 17
 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { fichePossedee } from '../engine/navalTraits';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { retirerLEtat } from '../engine/poseDesEtats';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { equipeDeLaMachine, machineDeRoute, propulsionDeRoute, rythmesDeRoute, vehiculeDuGroupeEnRoute, type VehiculePossede } from './attelage';
import { pushStep } from './cascade';
import { stationDeConduite } from './effetsDeManoeuvre';
import { revealPurpose } from './effets/journal';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { cielSubiPar } from './meteoDuLieu';
import type { CascadeStep } from './pendings/cascade';
import type { Cloture } from './pendings/cloture';
import { vehiculeHorsDUsage } from './problemeDeVehicule';
import { monoStep } from './rollSeam';
import { testeurPrevu } from './jetDeGroupe';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { hoursTravelledToday, travelDayBudget } from './routeDuJour';
import { finirLaChaine } from './avanceeDuTrajet';
import { vitesseDuTrajet } from './meteoDuTrajet';
import { entrepris } from './gardesDuTest';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['rythmeForceATerreMachine', 'rythmeForceATerreRattrapage'] as const;

/** Ce qu'il reste de route ce jour, ses km et ses heures déjà faits. */
export interface MarcheALaMachine { kmLeft: number; km: number; hours: number }

/** Le rythme forcé que le véhicule du trajet tient avec l'équipe présente, au plus celui du départ ; `undefined` : sa marche. EW 16 l.37-39 */
export const rythmeDuTrajet = (s: Pick<Jeu, 'party' | 'travelPlan' | 'possessions'>, cat: Catalogue): ReturnType<typeof rythmesDeRoute>[number] | undefined => {
  const possede = vehiculeDuGroupeEnRoute(s), voulu = s.travelPlan?.rythme;
  return possede && voulu ? rythmesDeRoute(s, possede.vehicleId, cat).filter((r) => r.bonusM <= voulu).pop() : undefined;
};

/** L'État dont le conducteur reprend `coque` par un Test avant d'avancer (`etats.json › recover`). EW 17 l.20 */
const etatAReprendre = (coque: Combatant, cat: Catalogue) =>
  coque.conditions.flatMap(({ id }) => {
    const { recover } = entreeDe('etats', id, cat) ?? {};
    return recover?.stations && 'skill' in recover && recover.skill ? [{ id, recover: { ...recover, skill: recover.skill } }] : [];
  })[0];

/** Le véhicule du trajet avance depuis `marche` jusqu'à sa prochaine épreuve, l'`etape` rendue, ou jusqu'au bout du jour. EW 16 l.35-39 */
export function marcherALaMachine(get: Get, set: Set, marche: MarcheALaMachine): { etape?: BuiltCascadeStep; marche: MarcheALaMachine } {
  const s = get(), { travelPlan: plan, catalogue: cat } = s;
  const possede = vehiculeDuGroupeEnRoute(s), machine = possede && machineDeRoute(possede.vehicleId, cat);
  const { kmLeft, km, hours } = marche;
  const resteDuJour = plan ? travelDayBudget(plan.hoursPerDay, hoursTravelledToday(s)) - hours : 0;
  if (!plan?.vehicle || !possede || !machine || resteDuJour < 1e-9 || kmLeft - km < 1e-9 || vehiculeHorsDUsage(plan.vehicle, cat)) return { marche };
  const { machinistes, conducteurs } = equipeDeLaMachine(s, machine, cat);
  const ciel = (h: Combatant) => cielSubiPar(get(), h.id);
  const emporte = etatAReprendre(plan.vehicle, cat);
  if (emporte) {
    return { marche, etape: monoStep({
      id: `machine-reprise-${Math.round(hours * 60)}`, kind: 'rythmeForceATerreRattrapage', icon: 'voyage/charrette', label: t('step.reprendreControle'),
      difficulty: emporte.recover.difficulty ?? DIFFICULTE_PAR_DEFAUT, stake: stakeRef('voyage', 'route-machine-reprise', undefined, cat),
      groupe: { membres: conducteurs }, test: { skill: emporte.recover.skill }, ligne: { ciel }, meta: { ...marche },
    }, cat) };
  }
  const kmh = vitesseDuTrajet(s);
  if (kmh <= 0) return { marche };
  const pousse = rythmeDuTrajet(s, cat);
  const faites = possede.heuresDeMarche ?? 0;
  const avantLEpreuve = pousse ? 1 : garanti(machine.periodeDeTravail, machine.id, 'période de travail de la machine') - faites;
  const duree = Math.min(avantLEpreuve, resteDuJour, (kmLeft - km) / kmh);
  const eprouvee = avantLEpreuve - duree < 1e-9;
  if (!pousse) set({ possessions: s.possessions.map((p) => (p.uid === possede.uid ? { ...p, heuresDeMarche: eprouvee ? undefined : faites + duree } : p)) });
  const suivante = { kmLeft, km: Math.min(kmLeft, km + duree * kmh), hours: hours + duree };
  return { marche: suivante, ...(eprouvee ? { etape: monoStep({
    id: `machine-${Math.round(suivante.hours * 60)}`, kind: 'rythmeForceATerreMachine', icon: 'feu/flamme', label: t('step.machineEnRoute'),
    difficulty: pousse?.difficulty ?? machine.machiniste.difficulty, stake: stakeRef('voyage', 'route-machine', undefined, cat),
    groupe: { membres: machinistes }, test: { skill: machine.machiniste.skill }, ligne: { ciel }, meta: { ...suivante },
  }, cat) } : {}) };
}

/** La marche que porte l'étape `step`. */
const marcheDeLEtape = ({ id, meta }: CascadeStep): MarcheALaMachine => ({
  kmLeft: Number(garanti(meta?.kmLeft, id, 'km à faire')), km: Number(garanti(meta?.km, id, 'km du jour')), hours: Number(garanti(meta?.hours, id, 'heures du jour')),
});

/** Le jour continue depuis `marche` : l'épreuve suivante, sinon sa fin (`finirLaChaine`). */
function suivre(get: Get, set: Set, marche: MarcheALaMachine) {
  const { etape, marche: { km, hours } } = marcherALaMachine(get, set, marche);
  return etape ? { applique: [], insert: [etape] } : finirLaChaine(get, set, { km, hours }, []);
}

/** Le jour continue une fois tombés les dés d'un incident. EW 17 */
function poursuivreLaMarche(get: Get, set: Set, { marche }: Extract<Cloture, { verbe: 'poursuivreLaMarche' }>): void {
  const { applique, insert } = suivre(get, set, marche);
  get().ecrireAuJournal(applique.flatMap((l) => l));
  insert?.forEach((etape) => pushStep(set, etape, revealPurpose('travelDay', false)));
}

/** Chacun du groupe prend sa station à bord du véhicule possédé `p` : le meilleur machiniste à la machine, le meilleur conducteur à la
 *  conduite, les autres aux places qui restent, bord fermé d'abord ; sans place, on va à pied. EW 16 l.11-31 ; SWC 05 l.99, l.165 ; EDOC 044 l.9-42 */
export function prendreLesStations(s: Jeu & CatalogueDeLaPartie, p: VehiculePossede): Jeu['party'] {
  const { party, catalogue: cat } = s;
  const fiche = fichePossedee(p, cat), propulsion = propulsionDeRoute(p.vehicleId, cat), machine = machineDeRoute(p.vehicleId, cat);
  if (!propulsion || !fiche?.stations) return party;
  const vivants = party.filter((h) => !h.dead && !h.outOfRencontre);
  const meilleur = (membres: readonly Combatant[], skill: typeof propulsion.skill) => testeurPrevu({ membres, sansSoutien: true }, { skill }, cat)?.id;
  const aLaMachine = machine && meilleur(equipeDeLaMachine(s, machine, cat).machinistes, machine.machiniste.skill);
  const conduite = stationDeConduite(p.vehicleId, cat);
  const aLaConduite = conduite && meilleur(vivants.filter((h) => h.id !== aLaMachine), propulsion.skill);
  const tenues: Record<string, string | undefined> = {
    ...(machine && aLaMachine ? { [aLaMachine]: machine.machiniste.station.id } : {}), ...(aLaConduite ? { [aLaConduite]: conduite } : {}),
  };
  const bordDe = (station: string | undefined) => fiche.stations?.find((x) => x.station.id === station)?.bord?.id;
  const places = !fiche.bords ? fiche.stations.flatMap(({ station: { id }, count }) => (id === conduite || entreeDe('stations', id, cat)?.posee ? [] : Array.from({ length: count ?? party.length }, () => id)))
    : [...fiche.bords].sort((a, b) => Number(!!b.closed) - Number(!!a.closed)).flatMap(({ id, places: n }) => {
    const libre = fiche.stations?.find((x) => x.bord?.id === id && !x.unParRound && !x.count)?.station.id;
    return libre ? Array.from({ length: Math.max(0, n - Object.values(tenues).filter((x) => bordDe(x) === id).length) }, () => libre) : [];
  });
  return party.map((h) => ({ ...h, station: tenues[h.id] ?? (h.dead || h.outOfRencontre ? undefined : places.shift()) }));
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** EW 16 l.35-39 */
    rythmeForceATerreMachine: entrepris((get, set, step) => {
      if (!step.result) return;
      const marche = marcheDeLEtape(step);
      if (step.result.success) return suivre(get, set, marche);
      const applique = ouvrirLesCritiques(get, set, { coqueId: garanti(get().travelPlan?.vehicle, step.id, 'véhicule du trajet').id, file: ['aTirer'] });
      return { applique, suite: [{ verbe: 'poursuivreLaMarche', marche }, ...(step.meta?.apresSuite ?? [])] };
    }),
    /** EW 17 l.20 */
    rythmeForceATerreRattrapage: (get, set, step) => {
      if (!step.result) return;
      const marche = marcheDeLEtape(step), { catalogue: cat, travelPlan } = get();
      if (!step.result.success) return suivre(get, set, { ...marche, hours: marche.hours + 1 });
      const coque = garanti(travelPlan?.vehicle, step.id, 'véhicule du trajet'), emporte = etatAReprendre(coque, cat);
      const reprise = emporte ? retirerLEtat(coque, emporte.id, 'tous', cat) : [];
      const { applique, insert } = suivre(get, set, marche);
      return { applique: [...reprise, ...applique], insert };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { poursuivreLaMarche },
} satisfies FragmentDeTables;
