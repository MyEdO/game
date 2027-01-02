/**
 * LE BILAN DE LA ROUTE (MyEdO/game#7967) : au bout d'un voyage qui se joue au jour le jour, d'où le groupe est parti, combien de jours il a
 * marché et ce qu'il a rencontré en chemin.
 */
import { conditionLabel, lieuDuGroupe, MINUTES_PER_DAY, libelleDeLaCible, type EntreeDuJournal } from '../noyau/index';
import { garanti } from '../lib/garanti';
import { listeEt, t } from '../i18n';
import { libelleDeLObjetPossede, redigerLEntree } from './journal';
import type { PartieDeLHote } from './jouerLeJeu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;

/** Une route prise : le lieu quitté, et l'heure du départ. */
export interface RoutePrise { lieu: string | undefined; minute: number }

/** La route `route` a-t-elle pris plus d'une demi-journée : un voyage, et non une course en ville. PUR. */
export const estUnVoyage = (s: Partie, route: RoutePrise): boolean => s.gameTime - route.minute > MINUTES_PER_DAY / 2;

/** Un événement de la route, et ce qu'il a coûté, une phrase par voyageur. */
export interface EpreuveDeLaRoute { nom: string; dit: string }

export interface BilanDeLaRoute { titre: string; sous: string; depart: string; epreuves: readonly EpreuveDeLaRoute[] }

/** Une rangée tirée en chemin, ou la météo d'une Étape (`meteo`), et ce que le journal en a écrit jusqu'à la suivante ; une rangée tirée par la précédente se lit avec elle. */
interface EtapeDuChemin { noms: string[]; meteo: boolean; suites: EntreeDuJournal[] }

function etapesDuChemin(entrees: readonly EntreeDuJournal[]): EtapeDuChemin[] {
  const etapes: EtapeDuChemin[] = [];
  for (const e of entrees) {
    const meteo = e.sorte === 'donnee' && e.cible.category === 'weatherConditions';
    const rangee = e.sorte !== 'donnee' ? undefined : meteo ? libelleDeLaCible(e.cible) : e.detail?.nature === 'rangeeCommune' ? e.detail.libelle : undefined;
    const ouverte = etapes[etapes.length - 1];
    if (rangee === undefined) { if (ouverte && e.sorte !== 'tirages') ouverte.suites.push(e); }
    else if (ouverte && !meteo && !ouverte.meteo && !ouverte.suites.length) ouverte.noms.push(rangee);
    else etapes.push({ noms: [rangee], meteo, suites: [] });
  }
  return etapes;
}

/** Ce que l'étape a coûté : les Blessures et les pertes de chacun, puis les autres faits et les récits qui les accompagnent, dans les mots du journal ; `null` : rien. */
function coutDeLEtape({ noms, suites }: EtapeDuChemin, cat: Catalogue = catalogueDuProcessus()): string | null {
  const siens = suites.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle !== undefined && noms.includes(e.source.libelle) ? [e] : []));
  const recits = suites.slice(0, suites.lastIndexOf(siens[siens.length - 1])).flatMap((e) => (e.sorte === 'narration' && !e.acteur ? [e.texte] : []));
  const comptes = siens.filter(({ fait }) => (fait.genre === 'blessures' || fait.genre === 'possession') && fait.valeur < 0);
  const dits = [...new Set(comptes.map((e) => e.nom))].flatMap((qui) => {
    const faits = comptes.flatMap((e) => (e.nom === qui ? [e.fait] : []));
    const n = -faits.reduce((somme, f) => somme + (f.genre === 'blessures' ? f.valeur : 0), 0);
    const perdus = faits.flatMap((f) => (f.genre === 'possession' ? [libelleDeLObjetPossede(f.objet)] : []));
    return [
      ...(n ? [t('ecran.depart.blessures', { nom: qui, n })] : []),
      ...(perdus.length ? [t('ecran.depart.perd', { nom: qui, quoi: listeEt(perdus) })] : []),
    ];
  });
  const autres = siens.filter((e) => !comptes.includes(e)).flatMap((e) => (e.fait.genre === 'etat' && e.fait.valeur > 0 && !e.fait.porte ? t('ecran.depart.etat', { nom: e.nom, etat: conditionLabel(e.fait.id) }) : redigerLEntree({ ...e, source: undefined }, cat) ?? []));
  return [...dits, ...autres, ...recits].join(' · ') || null;
}

/** Le bilan de la route `route` que le groupe de `s` vient de finir, d'après ce que le journal en a écrit (`entrees`). PUR. */
export function bilanDeLaRoute(s: Partie, route: RoutePrise, entrees: readonly EntreeDuJournal[]): BilanDeLaRoute {
  const jours = Math.ceil((s.gameTime - route.minute) / MINUTES_PER_DAY), vues = entrees.filter((e) => !e.ailleurs);
  return {
    titre: t('ecran.depart.arrivee', { lieu: garanti(lieuDuGroupe(s), 'groupe', 'lieu d’arrivée').label }), sous: t(jours > 1 ? 'ecran.depart.duree' : 'ecran.depart.dureePourUn', { jours }),
    depart: t('ecran.depart.bourseAuDepart'), epreuves: etapesDuChemin(vues).flatMap((e) => {
      const dit = coutDeLEtape(e, s.catalogue);
      return dit === null && e.meteo ? [] : [{ nom: e.noms[0], dit: dit ?? t('ecran.depart.sansMal') }];
    }),
  };
}
