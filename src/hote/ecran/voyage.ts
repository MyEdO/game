import {
  couperLeTrajet,
  LARGEUR_DU_SYMBOLE,
  DECOR_DU_PLAN_VIDE,
  EMPRISE_ENTIERE,
  jourImperial,
  formatMoney,
  scoreDuMoral,
  semainesDuConseil,
  catalogueDu,
  entreeDe,
  premiereVoie,
  voieSansVehicule,
  COUCHES_DE_PAYSAGE,
  fromBrass,
  codexLookupById,
  porteurEnVue,
  refusDuMontant,
} from '../../noyau/index';
import type { EntreeDuDataset, Catalogue, IconId, IdDeCouche, Jeu, DayPhaseId } from '../../noyau/index';
import { avecSigne, enScore } from '../../lib/avecSigne';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import type { Projection } from '../projection';
import { redigerSansRattache } from '../journal';
import { interpolerLEnjeu, texteDeLEnjeu } from '../../data/schemas/catalogue/enjeux';
import { sensDeLaDate, sensDuCalendrier } from '../ficheDePnj';
import { ligne, partsDeBourse, puce, boutonDeGeste } from '../elements';
import type { Choix, Element, Icone, Paysage, Plan, Ton } from '../elements';
import type { Repos } from './repos';
import { pointDuLieu, miseEnPageDeLaCarte } from './carte';
import { evenementsDeRoute, navigationDuJour } from './recit';

export type Voyage = NonNullable<Projection['voyage']>;

/** La teinte de chaque moment du jour : celle de son ciel (`ciel-…`) et de sa brume (`brume-…`). */
const TEINTE_DU_MOMENT = { aube: 'aube', matin: 'jour', midi: 'jour', apresmidi: 'jour', crepuscule: 'soir', soir: 'nuit', nuit: 'nuit' } as const satisfies Record<DayPhaseId, string>;
type Teinte = (typeof TEINTE_DU_MOMENT)[DayPhaseId];

/** La lumière des plans de terre à la teinte `t` : leurs couleurs au jour, leurs silhouettes sinon. */
const lumiere = (t: Teinte) => (t === 'jour' ? 'jour' : 'ombre');

type Voie = EntreeDuDataset<'voiesDeDeplacement'>;

/** La voie d'id `id`, que le catalogue de la partie porte. */
export const voieDe = (id: string | undefined, cat: Catalogue): Voie => garanti(entreeDe('voiesDeDeplacement', id, cat), id, 'voie de déplacement');

/** Les couches des plans `plans` d'un décor de voie : chacun à la teinte `t`, sinon à sa lumière, sinon seul. */
const couchesDesPlans = (plans: readonly string[], t: Teinte): IdDeCouche[] => plans.map((plan) =>
  garanti([`${plan}-${t}`, `${plan}-${lumiere(t)}`, plan].find((id) => id in COUCHES_DE_PAYSAGE), plan, 'couche du paysage') as IdDeCouche);

/** Ce que la météo `meteo` du jour pose au paysage, puis la vignette. */
const fermeture = (meteo: Voyage['meteo'] | undefined): IdDeCouche[] => [...(meteo?.couche ? [meteo.couche] : []), 'voile-coins'];

/** Ce qui ferme un paysage sur la voie `voie` à la teinte `t` : son premier plan, la météo `meteo` du jour, la vignette. */
const avantDuPaysage = (voie: Voie, t: Teinte, meteo: Voyage['meteo'] | undefined): IdDeCouche[] => {
  return [...couchesDesPlans(voie.decor.avant, t), ...fermeture(meteo)];
};

/** L'équipage `e` d'un paysage : sa couche, et celle de sa lanterne quand `lanterne` ; `null`, aucune. */
const couchesDeLEquipage = (e: string | null, lanterne: boolean) => (e === null ? [] : [`equipage-${e}`, ...(lanterne ? [`lanterne-${e}`] : [])]) as IdDeCouche[];

/** L'équipage du trajet : le bateau de sa voie ; sans lui, sur la route, celui que le paysage dessine pour son mode, l'attelage sinon ;
 *  `null`, hors d'elle, à une voie qui n'en dessine aucun. */
const equipage = (v: Voyage, voie: Voie): string | null =>
  voie.decor.equipage ?? (voie.procedure !== 'route' ? null : `equipage-${v.mode.id}` in COUCHES_DE_PAYSAGE ? v.mode.id : 'attelage');

/** L'objet du temps d'une scène : `ciel`, la couche du ciel de son arche ; `moment`, ce qui se dit du moment ; `meteo`,
 *  le pictogramme de la météo du jour (`null` : sans) ; `jourDeRoute`, le jour du trajet (`null` : hors d'un trajet). */
type Temps = { ciel: IdDeCouche; moment: string; meteo: IconId | null; jourDeRoute: number | null };

/** Ce qu'une scène montre du monde : ses couches, de la plus lointaine à la plus proche, et la procédure de sa voie. */
type Vue = Pick<Paysage, 'paysage' | 'voie'>;

/** La tête d'une scène du monde à l'heure `heure` (`Projection.temps`) : son paysage `paysage` ; puis son objet du temps : le ciel du moment dans son arche, le jour de la semaine (hors d'un
 *  intercalaire), la date impériale et le jour de route, le pictogramme de la météo et ce qui se dit du moment. */
export function scene(heure: Projection['temps'], paysage: Vue, temps: Temps, cat: Catalogue): Element[] {
  const semaine = heure.date.semaine;
  const date = jourImperial(heure.date);
  const route = temps.jourDeRoute === null ? null : temps.jourDeRoute === 1 ? t('ecran.voyage.premierJour') : t('ecran.voyage.jourDeRoute', { jour: temps.jourDeRoute });
  return [
    { type: 'paysage', id: 'scene/paysage', ...paysage } satisfies Paysage,
    { type: 'paysage', id: 'scene/ciel', paysage: [temps.ciel] } satisfies Paysage,
    ...(semaine ? [{ ...ligne('scene/jour', semaine.nom), ...sensDuCalendrier('calendarWeekdays', semaine, cat) }] : []),
    { ...ligne('scene/date', route ? t('ecran.voyage.date', { date, route }) : date), ...sensDeLaDate(heure.date, cat) },
    ...(temps.meteo ? [{ type: 'icone', id: 'scene/meteo', icone: temps.meteo } satisfies Icone] : []),
    ligne('scene/moment', temps.moment),
  ];
}

/** Le paysage du trajet au moment `moment` : le relief de son profil et la lanterne de l'équipage, sinon le ciel du moment, le relief de la voie, l'équipage, sa lanterne quand le jour baisse, puis ce
 *  qui ferme le paysage. */
function paysageDuVoyage(v: Voyage, moment: DayPhaseId, cat: Catalogue): Vue {
  const t = TEINTE_DU_MOMENT[moment];
  const voie = voieDe(v.voie, cat);
  const e = equipage(v, voie);
  return {
    voie: voie.procedure,
    paysage: v.relief ? [v.relief, ...couchesDeLEquipage(e, true), ...fermeture(v.meteo)]
      : [`ciel-${t}`, ...couchesDesPlans(voie.decor.relief, t), ...couchesDeLEquipage(e, t === 'soir' || t === 'nuit'), ...avantDuPaysage(voie, t, v.meteo)],
  };
}

/** Le paysage d'une halte : au campement, la halte que donne le profil de voyage du pays (`halte`) ; sinon la nuit sur son
 *  relief, le toit de la nuit (le feu du campement, les fenêtres d'un logis, le bord et ses lanternes sur la voie du trajet `v`, hors d'un trajet celle du navire du groupe `navire`), puis ce qui
 *  ferme le paysage. */
export function paysageDeLaHalte({ toit, halte: duPays }: Pick<Repos, 'toit' | 'halte'>, v: Voyage | null, navire: string | undefined, cat: Catalogue): Vue {
  const voie = toit === 'bord' ? voieDe(v?.voie ?? premiereVoie(navire, cat), cat)
    : garanti(voieSansVehicule(cat), toit, 'voie de la route');
  const halte = toit === 'bord' ? couchesDeLEquipage(voie.decor.equipage ?? null, true)
    : [toit === 'campement' ? 'halte-feu' : 'halte-toit'] satisfies IdDeCouche[];
  if (toit === 'campement' && (v?.relief || duPays)) return { voie: voie.procedure, paysage: [v?.relief ?? 'ciel-nuit', duPays ?? 'halte-feu', ...fermeture(v?.meteo)] };
  return { voie: voie.procedure, paysage: ['ciel-nuit', ...couchesDesPlans(voie.decor.relief, 'nuit'), ...halte, ...avantDuPaysage(voie, 'nuit', v?.meteo)] };
}

/** La frise du trajet, en plan d'une seule ligne : le départ nommé, chaque nuit passée en route à sa distance, sans nom,
 *  qui porte le croissant de la nuit passée, là où est le groupe (`ici`, en `reussite`, sans nom), l'arrivée nommée ; la
 *  route faite en `alerte`, celle qui reste en `neutre` ; sans décor (`DECOR_DU_PLAN_VIDE`), et la coque `navire` qui le porte. */
function friseDuVoyage(v: Voyage, navire: Plan['navire']): Plan {
  const point = (id: string, nom: string, km: number, ton: Ton, elements: Element[] = []): Plan['points'][number] => ({ type: 'point', id, nom, x: v.km > 0 ? km / v.km : 1, y: 0, ton, elements });
  const nuit: Icone = { type: 'icone', id: 'nuit', icone: 'voyage/nuit-passee' };
  const faits = [point('depart', v.de, 0, 'neutre'), ...v.journees.map((j, i) => point(`nuit/${i}`, '', j.jusqua, 'neutre', [nuit])), point('ici', '', v.fait, 'reussite')];
  const points = [...faits, point('arrivee', v.vers, v.km, 'neutre')];
  return { type: 'plan', id: 'voyage/frise', ...(navire && { navire }), cadre: null, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [], symbole: LARGEUR_DU_SYMBOLE, decor: DECOR_DU_PLAN_VIDE, esquisse: null, surligne: null, points, traits: points.slice(1).map((p, i) => ({ id: p.id, de: points[i].id, vers: p.id, trace: [points[i], p].map(({ x, y }) => ({ x, y })), ton: i < faits.length - 1 ? 'alerte' : 'neutre' })) };
}

/** La carte du trajet, en plan mis en page sur ses deux bouts : chaque lieu que la carte montre, nommé s'il est le
 *  départ ou l'arrivée du trajet, l'arrivée en `reussite`, chaque route
 *  en `neutre` ; quand elle montre les deux bouts du trajet, là où est le groupe sur sa route (`ici`, en `alerte`) et
 *  la part faite de cette route en `alerte` ; le décor de la carte. */
function carteDuVoyage(v: Voyage): Plan {
  const lieu = (id: string) => v.carte.lieux.find((l) => l.id === id);
  const [de, vers] = [lieu(v.depart), lieu(v.arrivee)];
  const part = v.km > 0 ? v.fait / v.km : 1;
  const nom = (id: string) => (id === v.depart ? v.de : id === v.arrivee ? v.vers : '');
  const lieux = v.carte.lieux.map((l) => pointDuLieu(v.carte, l, `lieu/${l.id}`, nom(l.id), l.id === v.arrivee ? 'reussite' : 'neutre', []));
  const routes = v.carte.routes.filter((r) => r.route !== v.route).map((r) => ({ id: r.route, de: `lieu/${r.de}`, vers: `lieu/${r.vers}`, trace: r.trace, ...(r.voie && { voie: r.voie }), ton: 'neutre' as const }));
  const voie = v.carte.routes.find((r) => r.route === v.route)?.voie;
  if (!de || !vers) return { type: 'plan', id: 'voyage/carte', points: lieux, traits: routes, ...miseEnPageDeLaCarte(v.carte), symbole: v.carte.symbole, decor: v.carte.decor, esquisse: null, surligne: null };
  const { fait, reste } = couperLeTrajet(v.carte, { route: v.route, de: v.depart, vers: v.arrivee }, part);
  return {
    type: 'plan', id: 'voyage/carte',
    points: [...lieux, { type: 'point', id: 'ici', nom: '', ...reste[0], ton: 'alerte', elements: [] }],
    traits: [...routes, { id: 'reste', de: 'ici', vers: `lieu/${v.arrivee}`, trace: reste, ...(voie && { voie }), ton: 'neutre' }, { id: 'fait', de: `lieu/${v.depart}`, vers: 'ici', trace: fait, ...(voie && { voie }), ton: 'alerte' }],
    ...miseEnPageDeLaCarte(v.carte),
    symbole: v.carte.symbole,
    decor: v.carte.decor,
    esquisse: null,
    surligne: null,
  };
}

/** Les décisions du bord se présentent aussi à quai, après clôture du trajet. Seule
 *  la fenêtre qui tient la main reçoit ses éléments, sans anticiper la suivante. */
export function incidentDeNavigation(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string): Element[] {
  if (cle === 'relacheATerre' && etat.pendingShoreLeave) {
    return [ligne('relache/port', etat.pendingShoreLeave.to.label)];
  }
  if (cle === 'depart' && etat.pendingDeparture) return [ligne('depart/cause', t(`ecran.depart.${etat.pendingDeparture.cause}`))];
  const conseil = etat.pendingCouncil;
  if (cle === 'conseil' && conseil) {
    if (conseil.phase === 'choix') {
      const n = semainesDuConseil(etat), solde = fromBrass(n * conseil.wageBrass);
      return [puce('conseil/solde', t('crew.soldeDue', { n }), formatMoney(solde)), ...partsDeBourse(etat, 'gages', solde, !!refusDuMontant(etat, solde))];
    }
    const { before } = conseil;
    const after = scoreDuMoral(etat.vessel?.jauges, catalogueDu(etat));
    return [
      ...(before === undefined ? [] : [ligne('conseil/moral', t('crew.moraleDelta', { delta: avecSigne(after - before), before: enScore(before), after: enScore(after) }))]),
      ...(conseil.results ?? []).map((r, i) => ligne(`conseil/facteur/${i}`,
        (r.issue ?? []).map((l) => (l.sorte === 'fait' && l.fait.genre === 'jauge' ? t('crew.moraleFacteur', { facteur: r.label, delta: avecSigne(l.fait.valeur), total: enScore(l.fait.total) }) : redigerSansRattache(l))).join(t('ecran.separateur')) || r.label, r.tone)),
    ];
  }
  return [];
}

/** Un seul enjeu pour toute la bande, sauf si ses postes le détaillent déjà ; une fois tirée, la rangée du Critique d'un
 *  navire dit sa prose (AGENTS.md règle 5). Le choix sans jet a lui
 *  aussi un porteur dont il faut respecter la visibilité avant de lire les valeurs du catalogue. */
export function annoncesDeLEtape(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string, jets: Projection['jets']): Element[] {
  const pc = etat.pendingCascade;
  const e = pc?.participants[pc.cursor];
  if (cle !== 'cascade' || !e) return [];
  // À une conversation, l'enjeu que l'auteur a écrit se lit sous le jet.
  if (e.stake && 'authored' in e.stake && etat.scene && !etat.battle && (!e.actorId || porteurEnVue(etat, e.actorId))) return [ligne('cascade/enjeu', e.stake.authored, 'alerte')];
  const navigation = e.kind === 'fleuveChoixDObstacle' || e.kind === 'fleuvePerilNavigation' || e.kind === 'fleuveDetectionDePeril' || e.kind === 'fleuveEvitementDEcueil' || e.kind === 'fleuveManoeuvreDEcluse';
  const ref = e.stake && 'key' in e.stake ? e.stake : undefined;
  const enjeu = ref && (navigation || ref.key.dataset === 'flux')
    && (!e.actorId || porteurEnVue(etat, e.actorId))
    && !e.participants?.some((p) => !porteurEnVue(etat, p.id))
    && !jets.some((j) => j.lignes.some((l) => l.etat === 'masque' || l.porteurHorsDeVue || (l.genre === 'test' && l.poste?.enjeux?.length)))
    ? interpolerLEnjeu(ref, texteDeLEnjeu(ref.key, catalogueDu(etat))?.texte) : undefined;
  if (navigation) {
    return [
      { type: 'icone', id: 'voyage/peril', icone: 'nautique/bois-flottant' },
      ...(enjeu ? [ligne('voyage/enjeu', enjeu, 'alerte')] : []),
    ];
  }
  const tiree = (e.kind === 'critiqueDeNavire' || e.kind === 'critiqueDeStructure') && e.table?.result && (!e.actorId || porteurEnVue(etat, e.actorId)) ? ref?.key : undefined;
  if (tiree?.entryCategory && tiree.entryId) {
    return [ligne('critique/rangee', garanti(codexLookupById(tiree.entryCategory, tiree.entryId)?.desc, tiree.entryId, 'prose de la rangée de Critique au Codex'))];
  }
  return enjeu ? [ligne('cascade/enjeu', enjeu, 'alerte')] : [];
}

/** Le trajet en cours (`Projection.voyage`) : hors d'une halte, qui tient la sienne (`nuitDuRepos`), la tête de sa scène
 *  (`scene` : son paysage, le ciel du moment, le jour de route, la météo et le moment du jour, un jour de route par
 *  nuit passée en route) ; puis le titre de sa carte et sa carte (`carteDuVoyage`), la distance qui reste avant l'arrivée dans son unité,
 *  le choix de sa cadence, celle qu'il joue pressée, et sa frise (`friseDuVoyage`). */
export function voyage(p: Projection, navire: Plan['navire'], cat: Catalogue): Element[] {
  const v = p.voyage;
  if (!v) return [];
  const dernier = v.journees[v.journees.length - 1];
  const m = p.temps.moment;
  const moment = v.meteo ? t('ecran.voyage.moment', { moment: m.nom, meteo: v.meteo.nom.toLocaleLowerCase('fr') }) : m.nom;
  const temps: Temps = { ciel: `arche-${m.id}`, moment, meteo: v.meteo && v.meteo.icone, jourDeRoute: v.journees.length + 1 };
  return [
    ...(p.repos ? [] : scene(p.temps, paysageDuVoyage(v, m.id, cat), temps, cat)),
    ligne('voyage/titre', t('ecran.voyage.titre', { arrivee: v.vers })),
    carteDuVoyage(v),
    ...evenementsDeRoute(v.evenements),
    ...(dernier ? navigationDuJour(dernier, true) : []),
    puce('voyage/reste', t(`distance.${v.unite}`), String(Math.round(v.km - v.fait))),
    ...(v.cadences.length ? [{
      type: 'choix', id: 'voyage/cadence', ton: 'neutre', libelle: t('ecran.voyage.cadence'), focus: false, refus: null,
      valeurs: v.cadences.map((c) => boutonDeGeste(c.cadence, t(`ecran.cadence.${c.cadence}`), c.geste, null, c.cadence === v.cadence)),
    } satisfies Choix] : []),
    friseDuVoyage(v, navire),
  ];
}
