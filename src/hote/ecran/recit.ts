import {
  formatDice,
  toDate,
  libelleDeDistance,
  clockLabel,
  heureImperiale,
  accueilDeLArrivee,
  refLabel,
  humanizeRefus,
  codexLookupById,
} from '../../noyau/index';
import type { Jeu } from '../../noyau/index';
import { avecSigne } from '../../lib/avecSigne';
import { deElide, t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import type { Projection } from '../formesDeLaProjection';
import { texteAuSiege } from '../journal';
import { texteDeLaMeteoEnMer, texteDuVentDuFleuve, tonDeLEntree } from '../recitDuCoup';
import { ligne, puce } from '../elements';
import type { Element, Entite, Ligne, Ton } from '../elements';
import type { Voyage } from './voyage';
import { proseDeLaRangee } from './etape';
import { planDeLaCarte } from './carte';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

type Recit = NonNullable<Projection['recit']>;

/** Le ton de chaque issue d'un récit de voyage. */
const TON_DU_RECIT = { arrivee: 'reussite', interruption: 'alerte', arret: 'alerte', embuscade: 'echec' } as const satisfies Record<Recit['issue'], Ton>;
const TITRE_DU_RECIT = { arrivee: 'trm.titreArrivee', interruption: 'trm.titreInterrompu', arret: 'trm.titreArret', embuscade: 'trm.titreEmbuscade' } as const satisfies Record<Recit['issue'], string>;
const SUITE_DU_RECIT = { arrivee: null, interruption: 'trm.piedInterrompu', arret: 'trm.piedSurcharge', embuscade: 'trm.piedEmbuscade' } as const satisfies Record<Recit['issue'], string | null>;

/** La route d'un récit : d'où, vers où, sa longueur et son mode, puis hors d'une arrivée ce qui reste, ou les portes
 *  de l'arrivée quand il en reste moins d'une unité. */
function routeDuRecit(r: Recit): string {
  const route = t('trm.route', { de: deElide(r.de), vers: r.vers, distance: libelleDeDistance(r.distance), mode: r.mode.nom.toLowerCase() });
  const reste = r.reste && (Math.round(r.reste.valeur) > 0 ? t('trm.restants', { distance: libelleDeDistance(r.reste) }) : t('trm.auxPortes', { lieu: r.vers }));
  return [route, ...(reste ? [reste] : [])].join(t('ecran.separateur'));
}

/** La prose `desc` d'une rangée, sans le titre `label` qu'elle porte en gras à sa tête. */
const sansSonTitre = (desc: string, label: string): string => {
  const tete = /^\*\*(.+?)\*\*\s*/.exec(desc);
  return tete?.[1].startsWith(label) ? desc.slice(tete[0].length) : desc;
};

/** Le titre et la prose d'un événement, lus à la fiche de sa rangée, distincts des lignes de routine du journal ; une rencontre ne dit que son
 *  titre. Les valeurs du dé viennent de l'événement, y compris si un modificateur a changé le résultat retenu. */
export function evenementsDeRoute(evenements: Voyage['evenements']): Ligne[] {
  return evenements.flatMap((e, i) => {
    const id = `evenement/${i}`;
    const { label: titre, desc } = garanti(codexLookupById(e.rangee.category, e.rangee.id), e.rangee.id, 'fiche de l’événement');
    const tirage = e.jet && t(e.jet.naturel === e.jet.effectif ? 'ecran.voyage.tirage' : 'ecran.voyage.tirageModifie', { de: formatDice(e.de), ...e.jet });
    return [{ ...ligne(id, tirage ? [titre, tirage].join(t('ecran.separateur')) : titre, e.tone), evenement: { titre, de: e.jet ? String(e.jet.effectif) : null } }, ...(e.deBord && desc ? [{ ...ligne(`${id}/texte`, sansSonTitre(desc, titre)), markdown: true as const }] : [])];
  });
}

/** Instantané de la journée close. La variation de coque est celle de cette journée, indépendamment de toute
 *  réparation ultérieure. Une ligne réservée à un siège ne se lit qu'à lui (`texteAuSiege`). */
function detailsDeLaJournee(etat: Jeu, j: Recit['journees'][number], cat: Catalogue = catalogueDuProcessus()): Ligne[] {
  const lignes = j.lignes.flatMap((l, k) => {
    const texte = texteAuSiege(l.entree, etat, cat);
    return texte === null ? [] : [ligne(String(k), texte, tonDeLEntree(l.entree), proseDeLaRangee(l.entree))];
  });
  return [...navigationDuJour(j, undefined, cat), ...evenementsDeRoute(j.evenements), ...lignes];
}

/** La tranche de vol `tr` : son vent, ce que la propulsion y a parcouru ou son temps au sol, la tempête tenue ou fuie. EER 014 l.11-29 */
function ligneDeLaTranche(tr: NonNullable<Recit['journees'][number]['air']>['tranches'][number], id: string, cat: Catalogue = catalogueDuProcessus()): Ligne[] {
  const duree = garanti(clockLabel(tr.minutes, { exact: true }), id, 'durée de la tranche de vol');
  const vol = tr.propulsion === undefined ? tr.km > 0 ? t('recap.air.remorque', { km: Math.round(tr.km), duree }) : t('recap.air.auSol', { duree })
    : t(tr.km < 0 ? 'recap.air.recul' : 'recap.air.vol', { propulsion: refLabel('propulsions', { id: tr.propulsion }), km: Math.round(Math.abs(tr.km)), duree });
  return [
    ligne(`${id}/vent`, t('recap.air.vent', { heure: heureImperiale(toDate(tr.debut, cat)), vent: texteDuVentDuFleuve(tr.vent, cat) })),
    ligne(`${id}/vol`, vol, tr.km < 0 ? 'alerte' : 'neutre'),
    ...(tr.tempete ? [ligne(`${id}/tempete`, t(`recap.air.tempete.${tr.tempete}`), 'alerte')] : []),
  ];
}

/** Le dernier vent consigné, lisible aussi en cours de traversée. */
export function navigationDuJour(j: Recit['journees'][number], meteoSeule = false, cat: Catalogue = catalogueDuProcessus()): Ligne[] {
  const { mer, fleuve, air } = j;
  const navigation: Ligne[] = [];
  if (mer) {
    navigation.push(
      ligne('mer/temps', texteDeLaMeteoEnMer({ meteo: mer.meteo, ventDe: mer.windFrom, cap: mer.heading }, cat)),
    );
    if (meteoSeule) return navigation;
    const p = mer.progression;
    if (p) {
      const cause = p.cause === 'encalmine'
        ? ('ancre' in p ? t('recap.mer.cause.encalmine.ancre') : t('recap.mer.cause.encalmine.derive', { derive: p.derive }))
        : p.cause === 'affale'
          ? ('ancre' in p ? t('recap.mer.cause.affale.ancre')
            : t(p.vent === 1 ? 'recap.mer.cause.affale.arriere' : p.vent === 0 ? 'recap.mer.cause.affale.lateral' : 'recap.mer.cause.affale.face', { derive: p.derive }))
          : t(p.cause === 'test' ? 'recap.mer.cause.test' : p.cause === 'remorque' ? 'recap.mer.cause.remorque' : p.cause === 'manqueDeBras' ? 'recap.mer.cause.manqueDeBras' : p.cause === 'avaries' ? 'recap.mer.cause.avaries' : 'recap.mer.cause.echoue');
      navigation.push(ligne('mer/progression', cause, p.cause === 'avaries' || p.cause === 'echoue' ? 'alerte' : 'neutre'));
      if ('deJour' in p && p.deJour) navigation.push(ligne('mer/de-jour', t('recap.mer.deJour'), 'alerte'));
    }
    if (mer.panne) navigation.push(ligne('mer/panne', t('recap.mer.panne', mer.panne), 'alerte'));
    navigation.push(
      ligne('mer/bord', t('ecran.voyage.bord', { variation: avecSigne(mer.hullDelta), moral: mer.morale, humeur: mer.humeur })),
      ligne('mer/restant', t('ecran.voyage.restant', { jours: mer.daysLeft })),
    );
    if (mer.waterLitres !== undefined) navigation.push(ligne('mer/eau', t('ecran.voyage.eau', { litres: mer.waterLitres })));
  }
  if (fleuve) {
    navigation.push(ligne('fleuve/vent', texteDuVentDuFleuve(fleuve.vent, cat)),
      ligne('fleuve/effet', t('ecran.voyage.effetDuVent', { effet: avecSigne(fleuve.pourcentageDuVent) })));
    if (fleuve.derive) navigation.push(ligne('fleuve/derive', t('fleuve.modificateurDeDerive'), 'alerte'));
    if (fleuve.echoue) navigation.push(ligne('fleuve/echoue', t('recap.fleuve.echoue'), 'alerte'));
    if (fleuve.panne) navigation.push(ligne('fleuve/panne', t('recap.fleuve.panne', fleuve.panne), 'alerte'));
    if (fleuve.sansBarreur) navigation.push(ligne('fleuve/barre', t('fleuve.sansBarreur'), 'alerte'));
    if (fleuve.sansReparateur) navigation.push(ligne('fleuve/reparation', humanizeRefus({ motif: 'sansReparateur' }, cat), 'alerte'));
  }
  if (air) {
    const premiere = meteoSeule ? Math.max(0, air.tranches.length - 1) : 0;
    air.tranches.slice(premiere).forEach((tr, i) => navigation.push(...ligneDeLaTranche(tr, `air/${premiere + i}`, cat)));
    const { carburant, altitude } = air;
    if (carburant) navigation.push(ligne('air/carburant', t('recap.air.carburant', { cargaison: refLabel('cargoes', { id: carburant.cargaison }), brule: carburant.brule, reste: carburant.reste })));
    navigation.push(ligne('air/altitude', altitude ? t('recap.air.altitude', { altitude }) : t('recap.air.altitude.sol')));
  }
  return navigation;
}

/** Le récit du trajet que le groupe vient de faire (`Projection.recit`) : son issue au ton de l'issue, la route faite,
 *  puis la durée du voyage arrivé, ou chaque journée en entité (sa longueur, ses heures de route, ses lignes à leur
 *  ton), et ce qui permet de repartir. */
export function recitDuVoyage(etat: Jeu, p: Projection, cat: Catalogue = catalogueDuProcessus()): Element[] {
  const r = p.recit;
  if (!r) return [];
  const accueil = accueilDeLArrivee(etat, r);
  const duree = r.dureeMin ? clockLabel(r.dureeMin, { exact: true }) : undefined;
  const suite = SUITE_DU_RECIT[r.issue];
  return [
    ligne('recit/issue', t(TITRE_DU_RECIT[r.issue], { lieu: r.vers }), TON_DU_RECIT[r.issue]),
    ligne('recit/route', routeDuRecit(r)),
    ...(duree ? [ligne('recit/duree', t('trm.dureeVoyage', { duree }))] : []),
    ...r.journees.flatMap((j, i): Entite[] => {
      if (r.issue === 'arrivee' && !j.mer && !j.fleuve && !j.air && !j.evenements.length) return [];
      return [{
        type: 'entite', id: `recit/jour/${i}`, ton: 'neutre',
        nom: t('trm.jour', { n: i + 1, distance: libelleDeDistance({ valeur: j.jusqua - j.depuis, unite: r.distance.unite }), heures: Math.round(j.heures) }),
        elements: detailsDeLaJournee(etat, j, cat),
      }];
    }),
    ...(suite ? [ligne('recit/suite', t(suite))] : []),
    ...(accueil ? [
      { type: 'entite', id: 'arrivee/' + accueil.enceinte, nom: r.vers, ton: 'neutre', elements: [
        ...(accueil.prose ? [ligne('description', accueil.prose)] : []),
        ...accueil.services.map((svc): Entite => ({
          type: 'entite', id: 'service/' + svc.id, nom: svc.nom, ton: 'neutre',
          elements: [{ type: 'icone', id: 'icone', icone: svc.icone }, ...(svc.accueil ? [ligne('accueil', svc.accueil)] : [])],
        })),
        ...accueil.routes.map((route) => puce('depart/' + route.id, route.vers, libelleDeDistance(route.distance))),
      ] } satisfies Entite,
      planDeLaCarte('arrivee/plan', accueil.plan),
    ] : []),
  ];
}
