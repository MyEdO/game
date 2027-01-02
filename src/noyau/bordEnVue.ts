/** Les postes épinglés, distincts des affectations automatiques au moment du Test ; un aéronef n'a que ses stations.
 *  MDG 59-81 ; EER 014 l.7, MyEdO/game#5236. */
import { shipboardSouls } from './registresDuBord';
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { ActivityDef } from '../engine/equipageDEtape';
import { testDeclare, travailDeMer } from '../engine/resolutionDActivite';
import { estUnAeronef } from '../engine/airNavigation';
import { catalogueDu } from '../engine/catalogueDu';
import { commerceDOpportunite } from '../engine/seaVoyage';
import { scoreDuMoral } from '../engine/crewMorale';
import { plongeurEnMer, refusDePlongerEnMer } from './plongee';
import { etatDeLaJauge, jaugesTenues, palierDeLaJauge, sureteDe } from '../engine/jauges';
import { vesselNavalTraits } from '../engine/navalTraits';
import { rationsDeCale } from '../engine/provisions';
import { stationOuverte, tireLaCoque } from '../engine/shipCritical';
import { encLibreNominale, nomDuNavire } from './carriers';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { reposAsPoste } from './poste';
import { seaActivitiesCatalog } from './seaActivities';
import { avarieImmobilisante, blessuresDeCoqueARestaurer } from './voyageEnMer/croisiere';
import { coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import { equipageApte, laBeteEnJeu } from './monde/combatants';
import { isOutOfAction } from '../engine/poseDesEtats';
import { possessionLaOuEstLeGroupe } from './compagnies';
import { possessionLabel } from '../engine/possession';
import { nomDe } from '../engine/nom';
import { navigationDuNavire, shipDefaultRoles } from './shipCrew';

/** Les Tests d'équipage que la journée de mer jouera, chacun sous son enjeu. MDG 73 l.9, l.33, l.43-49, l.61-69 */
const testsDeLaJournee = (infestation: { crewTestType: string } | undefined, coqueEntamee: boolean, immobile: boolean) => [
  ...(immobile ? [] : [{ test: 'progression', enjeu: 'equipage-progression' }, { test: 'orientation', enjeu: 'equipage-orientation' }]),
  ...(infestation ? [{ test: infestation.crewTestType, enjeu: 'equipage-extermination' }] : []),
  ...(coqueEntamee ? [{ test: 'entretien', enjeu: 'equipage-entretien' }] : []),
];

/** Ce que demande et rapporte une Activité : son Test, ou, celle dont le total des DR fixe un pourcentage de la mise, ce
 *  total et ses paliers. MDG 80 l.11-29 */
const testDeLActivite = (def: ActivityDef, cat: Catalogue) => {
  const test = testDeclare(def);
  const opportunite = travailDeMer(def)?.type === 'commerceDOpportunite' ? commerceDOpportunite(cat) : undefined;
  return {
    test: test?.skill && { competence: refLabel('skills', test.skill, undefined, cat), difficulte: test.difficulty },
    etendu: opportunite && {
      drCible: opportunite.drCible, tentatives: opportunite.tentativesMax,
      paliers: [...opportunite.issues].sort((a, b) => b.pct - a.pct).map((o) => ({ reussite: o.on === 'reussite', ecart: o.drSupplementaireMin ?? o.manquantMin ?? null, pct: o.pct })),
    },
  };
};

export function bordEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, semaine: boolean) {
  const cat = catalogueDu(s);
  const v = s.vessel;
  if (!v) return null;
  const traits = vesselNavalTraits(v, cat);
  const ouvertes = collectionDuCatalogue('stations', cat).filter((x) => stationOuverte(v.vehicleId, traits, x.id, cat));
  const stations = ouvertes.filter((x) => !x.posee);
  const attelages = ouvertes.filter((x) => tireLaCoque({ station: x.id }, cat));
  const essentiels = (id: string) => collectionDuCatalogue('crewTestTypes', cat).filter((x) => x.essential.id === id).map((x) => dataLabel(x.label, x.id));
  const enVol = estUnAeronef(v.vehicleId, cat);
  const roles = enVol ? [] : collectionDuCatalogue('crewRoles', cat).map((r) => ({
    id: r.id, label: r.label, desc: r.desc, icone: r.icon, essentiel: essentiels(r.id),
    competence: r.skills.map((c) => refLabel('skills', c, undefined, cat)).join(' / '),
  }));
  const coque = blessuresDeCoqueARestaurer(v, cat);
  const vehicule = coqueDuNavireDeCampagne(s.travelPlan, v), plongeur = plongeurEnMer(s);
  const navigation = () => ({ ...s, vessel: v, catalogue: cat });
  const immobile = vehicule ? avarieImmobilisante(navigation, vehicule) : null;
  const journee = semaine || !vehicule ? [] : testsDeLaJournee(v.infestation, coque.missing > 0, immobile !== null).flatMap(({ test, enjeu }) => {
    const role = roles.find((r) => r.id === entreeDe('crewTestTypes', test, cat)?.essential.id);
    if (!role) return [];
    const tenus = shipDefaultRoles(equipageApte(s.party, cat), test, navigationDuNavire(navigation, vehicule), cat);
    return [{ id: test, nom: refLabel('stakes', { id: enjeu }, undefined, cat), icone: role.icone, competence: role.competence, role: role.label, tenants: s.party.filter((h) => tenus.get(h.id) === role.id).map((h) => h.label) }];
  });
  const activites = semaine ? seaActivitiesCatalog(s.pendingSeaActivities?.escale, cat) : [];
  const jauge = jaugesTenues({ creatureId: v.vehicleId }, cat).find((j) => j.surete);
  const surete = jauge && (vehicule ? sureteDe(vehicule, jauge, cat) : jauge.surete);
  const { crew: marins, troupe } = shipboardSouls(s);
  return {
    catalogue: cat, nom: nomDuNavire(v, cat), marins, troupe,
    coque, immobile, journee, encLibre: encLibreNominale(s, cat), moral: enVol ? null : scoreDuMoral(v.jauges, cat), eau: v.waterLitres,
    // DPG 30 l.117
    reserve: surete ? { libelle: jauge.label, score: etatDeLaJauge(v.jauges, jauge).score, surete, bas: palierDeLaJauge(jauge, surete.min - 1)?.label } : null,
    // DPG 30 l.107-119
    plongee: plongeur ? { coque: 'embarque' in plongeur ? dataLabel(possessionLabel(plongeur.embarque, cat)) : plongeur.coque === s.travelPlan?.vehicle ? null : nomDe(plongeur.coque), altitude: 'coque' in plongeur ? plongeur.coque.altitude ?? 0 : 0, refus: refusDePlongerEnMer(s) } : null,
    vivres: v.provisions == null ? null : rationsDeCale(v.provisions),
    roles, stations, attelages, repos: reposAsPoste(),
    // TOS 24 l.9-11 ; MSRC 28 l.22
    betes: attelages.length ? s.possessions.flatMap((p) => {
      const morte = !!p.destroyed;
      if (p.nature !== 'bete' || (morte && !p.corps?.dead) || !possessionLaOuEstLeGroupe(s, { ...p, destroyed: undefined })) return [];
      const c = laBeteEnJeu(s, p);
      return [{ id: p.uid, nom: dataLabel(possessionLabel(p, cat)), station: c.station, tire: attelages.some((x) => x.id === c.station), morte, enEtat: !isOutOfAction(c, cat), blessures: c.wounds }];
    }) : [],
    heros: s.party.filter((h) => !h.dead && !h.outOfRencontre).map((h) => {
      const regler = (axe: 'activite' | 'investir' | 'cacher') => reglageDuChoixDeFenetre(s, 'activitesEnMer', axe, h.id, cat);
      const choix = semaine ? regler('activite') : null;
      return {
        id: h.id, nom: h.label, role: h.shipRole, station: h.station,
        activites: (choix?.valeurs ?? []).map((a) => {
          const def = activites.find((x) => x.id === a.valeur);
          return { ...a, presse: choix?.courant === a.valeur, icone: def?.icon, desc: def?.stake ? texteDesIssues(def.stake) : def?.desc, ...(def ? testDeLActivite(def, cat) : {}) };
        }),
        quantites: semaine ? (['investir', 'cacher'] as const).flatMap((axe) => {
          const { bornes, courant, libelle } = regler(axe);
          return bornes && libelle !== null && typeof courant === 'number' ? [{ axe, bornes, courant, libelle }] : [];
        }) : [],
      };
    }),
  };
}
