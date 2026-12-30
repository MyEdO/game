import { CADRE, EMPRISE_ENTIERE, libelleDeDistance, formatMoney, humanizeRefus, allureLabel } from '../../noyau/index';
import type { Catalogue, ExpeditionEnVue, LieuDuPlan, LieuMisEnPage, PlanDeLaCarte, PlanMisEnPage, Jeu, TrajetEnVue } from '../../noyau/index';
import { pluriel, t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { etiquetteAuNiveau, LARGEUR_DU_PION, marqueAuNiveau, piedsDesPions, resteDuTrajet, teintesDesFactions, teinteDeLEcu } from '../projection';
import type { Projection } from '../projection';
import { domainesDeLaPartie } from '../domaines';
import type { DomaineEnVue } from '../domaines';
import { epreuveDeRoute } from '../fiche';
import { puce, boutonDeGeste } from '../elements';
import type { Choix, Element, Entite, Plan, PionDuPlan, PointDuPlan, Ton } from '../elements';

/** Le nom du mode `m` d'un trajet, et l'allure de l'attelage qui le fait, la machine ou la rame qu'on pousse. */
export const nomDuMode = (m: TrajetEnVue['modes'][number]): string => {
  const allure = m.allure === null ? m.rythme && t(m.kmh === null ? 'ecran.carte.rameForcee' : 'ecran.bien.vapeurForcee') : allureLabel(m.allure);
  return allure ? t('ecran.carte.allure', { mode: m.mode.nom, allure: allure.toLowerCase() }) : m.mode.nom;
};

/** Ce que le mode `m` ajoute à l'id de son véhicule, pour un hôte qui nomme chaque choix : l'allure ou le rythme forcé. */
export const conduiteDuMode = ({ allure, rythme, kmh }: TrajetEnVue['modes'][number]): string | null => allure ?? (rythme ? `${kmh === null ? 'rame' : 'vapeur'}-${rythme}` : null);

/** Le mode `m` d'un trajet en clair : son nom (`nomDuMode`), la vitesse d'un véhicule possédé et le Test de sa machine, ses jours de route, les vivres qui y manquent et le prix de son passage. */
export const libelleDuMode = (m: TrajetEnVue['modes'][number], cat: Catalogue): string =>
  [m.jours === null ? nomDuMode(m) : t('ecran.carte.mode', { mode: nomDuMode(m), jours: m.jours }), ...(m.kmh ? [t('ecran.bien.kmh', { kmh: m.kmh.toLocaleString('fr') })] : []), ...(m.epreuve ? [epreuveDeRoute(m.epreuve, cat)] : []), ...(m.jours !== null && m.vivres !== null ? [t('wm.vivres', { dispo: m.vivres, requis: m.jours })] : []), ...(m.prix ? [formatMoney(m.prix)] : []), ...(m.contourne ? [t('ecran.carte.contourne')] : [])].join(' · ');

const DESSIN_DE_L_ORDRE = { embusquer: 'scenario/embuscade', reperer: 'action/viser', infiltrer: 'interface/cle' } as const satisfies Record<TrajetEnVue['ordres'][number]['ordre'], string>;

/** Le départ d'un trajet, un choix (`id` : la route) titré de sa longueur : chacun de ses modes (`libelleDuMode`), pressé
 *  quand son ordre est déjà donné, fermé avec sa raison (`trajetEnEntite`), puis les ordres qui s'y donnent sans partir (`TrajetEnVue.ordres`) ; au kit, le lieu où
 *  il mène, son dessin, sa durée et les classes de place qui s'y achètent. */
const departDuTrajet = (tr: TrajetEnVue, cat: Catalogue): Choix => ({
  type: 'choix', id: tr.route, ton: 'neutre', focus: false, refus: null, libelle: libelleDeDistance(tr.distance),
  valeurs: [...tr.modes.map((m) => ({
    ...boutonDeGeste(m.allure === 'pas' || !conduiteDuMode(m) ? m.mode.id : `${m.mode.id}/${conduiteDuMode(m)}`, libelleDuMode(m, cat), m.geste, humanizeRefus(m.refus, cat), m.donne),
    sur: tr.destination, dessin: m.mode.icone, couple: { rubrique: nomDuMode(m), valeur: [dureeDuMode(tr, m), ...(m.epreuve && m.kmh ? [t('ecran.bien.kmh', { kmh: m.kmh.toLocaleString('fr') }), epreuveDeRoute(m.epreuve, cat)] : [])].filter(Boolean).join(' · ') },
    ...(m.prix && { prix: formatMoney(m.prix) }),
    ...(m.classes.length && { classes: m.classes.map((c) => ({ ...boutonDeGeste(c.id, c.nom, c.geste, humanizeRefus(c.refus, cat)), prix: formatMoney(c.prix) })) }),
  })), ...tr.ordres.map((o) => ({ ...boutonDeGeste(o.ordre, t(`ecran.carte.${o.ordre}`), o.geste, humanizeRefus(o.refus, cat), o.donne), sur: tr.destination, dessin: DESSIN_DE_L_ORDRE[o.ordre] }))],
});
/** Les jours de route du mode `m` et les nuits qu'ils laissent en chemin, à l'auberge ou dehors ; vide sans devis. */
function dureeDuMode(tr: TrajetEnVue, { jours }: TrajetEnVue['modes'][number]): string {
  if (jours === null) return '';
  const nuits = jours - 1;
  return [t('ecran.carte.jours', { n: jours, s: pluriel(jours) }), ...(nuits ? [t(tr.auberges ? 'ecran.carte.nuitsALAuberge' : 'ecran.carte.nuitsEnRoute', { n: nuits, s: pluriel(nuits) })] : [])].join(' · ');
}

/** Le lieu `l` du plan `plan` en point du plan, sous l'`id` et le `nom` de son plan, à son `ton`, `elements` sous lui :
 *  sa position, son symbole ou sa sortie, et le rang du cartouche de son nom quand il porte un nom ; mis en page, à chaque niveau, son
 *  symbole à son échelle (`marqueAuNiveau`) et son nom posé (`etiquetteAuNiveau`, quand il porte un nom), son emblème et
 *  la teinte de l'écu de sa marque (`teinteDeLEcu`). */
export const pointDuLieu = (plan: PlanDeLaCarte | PlanMisEnPage, l: LieuDuPlan | LieuMisEnPage, id: string, nom: string, ton: Ton, elements: Element[]): PointDuPlan => {
  const ecu = 'echelleSansNom' in plan && 'apparition' in l ? teinteDeLEcu(plan, l) : null;
  return {
    type: 'point', id, nom, x: l.x, y: l.y, ton, elements,
    ...(l.symbole && { symbole: l.symbole }),
    ...(l.bandeau && nom && { bandeau: l.bandeau }),
    ...(l.embleme && { embleme: l.embleme }),
    ...(l.sortie && { sortie: l.sortie }),
    ...('etablissements' in l && { ...(l.icone && { dessin: l.icone }), nature: l.taille ?? l.etablissements[0] ?? '' }),
    ...('echelleSansNom' in plan && 'apparition' in l && {
      auNiveau: plan.niveaux.map((_, n) => ({ echelle: marqueAuNiveau(plan, l, n)?.echelle ?? 1, etiquette: nom ? etiquetteAuNiveau(l, n) : null })),
    }),
    ...(ecu && { tenant: ecu }),
  };
};

/** Le pion de chaque compagnie du plan mis en page `plan` (`piedsDesPions`, les noms au corps que le plan leur donne) :
 *  sa teinte, son effectif, son emblème, sa pointe à chaque niveau et le tracé qui lui reste en marche. */
const pionsDuPlan = (plan: PlanMisEnPage): PionDuPlan[] => {
  const teinte = teintesDesFactions(plan);
  const pieds = plan.niveaux.map((_, n) => piedsDesPions(plan, n, 1));
  const auPlan = (p: { x: number; y: number }) => ({ x: p.x / plan.cadre.w, y: p.y / plan.cadre.h });
  return plan.compagnies.map((c) => ({
    id: c.id, nom: c.nom, teinte: teinte(c.faction), effectif: c.effectif,
    ...(c.faction?.embleme && { embleme: c.faction.embleme }),
    largeur: plan.symbole * LARGEUR_DU_PION,
    auNiveau: pieds.map((p) => auPlan(garanti(p.get(c.id), c.id, 'pion de compagnie'))),
    reste: [...resteDuTrajet(plan, c)],
  }));
};

/** Le cadre d'un plan de la carte du monde (`CADRE`), ce qu'il en montre, la typographie de ses noms, la boîte où
 *  il se montre, ses niveaux de zoom et ses pions : ceux que le noyau met en page (`PlanMisEnPage`), sinon le cadre
 *  entier, chaque nom sous son point, sans boîte, un seul niveau, aucun pion. */
export const miseEnPageDeLaCarte = (plan: PlanDeLaCarte | PlanMisEnPage): Pick<Plan, 'cadre' | 'emprise' | 'noms' | 'ecran' | 'niveaux' | 'pions'> => ('emprise' in plan
  ? { cadre: plan.cadre, emprise: plan.emprise, noms: { corps: plan.corps, interligne: plan.interligne, halo: plan.halo }, ecran: plan.ecran, niveaux: plan.niveaux, pions: pionsDuPlan(plan) }
  : { cadre: { w: CADRE.w, h: CADRE.h }, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [] });

/** Le plan de la carte en élément : chaque lieu à sa place (`pointDuLieu`), celui du groupe en `alerte`, chaque route
 *  qui part d'ici en `reussite`, et son décor, à sa mise en page (`miseEnPageDeLaCarte`). */
export const planDeLaCarte = (id: string, plan: PlanDeLaCarte | PlanMisEnPage): Plan => ({
  type: 'plan', id,
  points: plan.lieux.map((l) => pointDuLieu(plan, l, l.id, l.nom, l.ici ? 'alerte' : 'neutre', [])),
  traits: plan.routes.map((r) => ({ id: r.route, de: r.de, vers: r.vers, trace: r.trace, ...(r.voie && { voie: r.voie }), ton: r.depuisIci ? 'reussite' : 'neutre' })),
  ...miseEnPageDeLaCarte(plan),
  symbole: plan.symbole,
  decor: plan.decor,
  esquisse: null,
  surligne: null,
});

/** Un trajet qui part d'ici en entité `trajet/<route>` : sa destination et son départ (`departDuTrajet`). Le même
 *  élément part du lieu (`ecranDuLieu`) et de la carte (`trajetsDeLaCarte`). */
export const trajetEnEntite = (tr: TrajetEnVue, cat: Catalogue): Entite => ({ type: 'entite', id: `trajet/${tr.route}`, ton: 'neutre', nom: tr.vers, elements: [departDuTrajet(tr, cat)] });

/** Une expédition vers un lieu lointain en entité `trajet/<lieu>` : sa distance et le bouton de ses préparatifs. */
export const expeditionEnEntite = ({ lieu, vers, distance, jours, geste, refus }: ExpeditionEnVue, cat: Catalogue): Entite => ({ type: 'entite', id: `trajet/${lieu}`, ton: 'neutre', nom: vers, elements: [{
  type: 'choix', id: lieu, ton: 'neutre', focus: false, refus: null, libelle: libelleDeDistance(distance),
  valeurs: [boutonDeGeste('preparatifs', t('ecran.carte.expedition', { jours }), geste, humanizeRefus(refus, cat))],
}] });

/** La carte du monde ouverte (`Projection.carte`) : son plan (`planDeLaCarte`), hors de lui chaque trajet qui part
 *  d'ici (`trajetEnEntite`) ; puis la reprise d'un voyage interrompu. */
export function trajetsDeLaCarte(p: Projection, cat: Catalogue): Element[] {
  const c = p.carte;
  if (!c) return [];
  return [
    { ...planDeLaCarte('carte/plan', c.plan), nom: c.nom },
    ...c.trajets.map((tr) => trajetEnEntite(tr, cat)),
    ...(c.reprendre ? [boutonDeGeste('carte/reprendre', t('ecran.carte.reprendre'), c.reprendre, null)] : []),
  ];
}

/**
 * La colonie où le groupe se trouve, ou ses Entreprises et les biens de ses héros sur place. La vue du lieu et l'interlude
 * présentent les mêmes comptes, à côté des actes réellement ouverts par le noyau. MyEdO/game#5236 ; MyEdO/game#7472
 */
export function domaineSurPlace(etat: Jeu): Entite[] {
  const ici = domainesDeLaPartie(etat).find((d) => d.ici);
  if (!ici) return [];
  const etablissements = ici.etablissements.filter((e) => ici.colonie || e.entreprise || e.duGroupe);
  if (!ici.colonie && !etablissements.length) return [];
  const faits = (liste: DomaineEnVue['faits']) => liste.map((f, i) => puce(`fait/${i}`, f.libelle, f.valeur));
  return [{
    type: 'entite', id: `domaine/${ici.id}`, nom: ici.nom, ton: 'neutre',
    elements: [
      ...faits(ici.faits),
      ...etablissements.map((e): Entite => ({
        type: 'entite', id: `etablissement/${e.id}`, nom: e.nom, ton: 'neutre',
        elements: [puce('sorte', e.sorte, null), ...faits(e.faits)],
      })),
    ],
  }];
}
