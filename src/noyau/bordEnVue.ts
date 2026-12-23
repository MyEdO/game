/** Les postes épinglés, distincts des affectations automatiques au moment du Test. MDG 13 à 15, MyEdO/game#5236. */
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { scoreDuMoral } from '../engine/crewMorale';
import { vesselNavalTraits } from '../engine/navalTraits';
import { rationsDeCale } from '../engine/provisions';
import { shipStationOuverte } from '../engine/shipCritical';
import { nomDuNavire } from './carriers';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { reposAsPoste } from './poste';
import { seaActivitiesCatalog } from './seaActivities';
import { blessuresDeCoqueARestaurer } from './seaVoyageFlow';
import { shipboardSouls } from './shipCrew';

export function bordEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, semaine: boolean) {
  const cat = catalogueDu(s);
  const v = s.vessel;
  if (!v) return null;
  const traits = vesselNavalTraits(v, cat);
  const stations = collectionDuCatalogue('shipStations', cat).filter((x) => shipStationOuverte(traits, x.id, cat));
  const roles = collectionDuCatalogue('crewRoles', cat).map((r) => ({
    id: r.id, label: r.label, desc: r.desc, competence: r.skills.map((c) => refLabel('skills', c, undefined, cat)).join(' / '),
  }));
  const activites = semaine ? seaActivitiesCatalog(s.pendingSeaActivities?.escale, cat) : [];
  return {
    nom: nomDuNavire(v, cat), marins: shipboardSouls(s).crew,
    coque: blessuresDeCoqueARestaurer(v, cat), moral: scoreDuMoral(v.jauges, cat), eau: v.waterLitres,
    vivres: v.provisions == null ? null : rationsDeCale(v.provisions),
    roles, stations, repos: reposAsPoste(),
    heros: s.party.filter((h) => !h.dead && !h.outOfRencontre).map((h) => {
      const regler = (axe: 'activite' | 'investir' | 'cacher') => reglageDuChoixDeFenetre(s, 'activitesEnMer', axe, h.id, cat);
      const choix = semaine ? regler('activite') : null;
      return {
        id: h.id, nom: h.label, role: h.shipRole, station: h.shipStation,
        activites: (choix?.valeurs ?? []).map((a) => {
          const def = activites.find((x) => x.id === a.valeur);
          return { ...a, presse: choix?.courant === a.valeur, desc: def?.stake ? texteDesIssues(def.stake) : def?.desc };
        }),
        quantites: semaine ? (['investir', 'cacher'] as const).flatMap((axe) => {
          const { bornes, courant, libelle } = regler(axe);
          return bornes && libelle !== null && typeof courant === 'number' ? [{ axe, bornes, courant, libelle }] : [];
        }) : [],
      };
    }),
  };
}
