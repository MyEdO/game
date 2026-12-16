/**
 * LES SITES À FOUILLER — l'entrée du groupe sur un site, la visite d'une compagnie de l'IA en expédition, la rangée de la
 * table des sites (`sites.json`) que désigne son dé ou sa destination connue, les fouilles que la rangée offre (des
 * Activités, issue par `appliquerIssueActivite`) et les conséquences qu'emporte la prise d'un objet (`trappings.json`,
 * `consequences`). Lustria 84 l.9-51 ; Lustria 85 l.23-51 ; MyEdO/game#7014.
 */
import { categorieDeLaNiche, activityStakeRef, dataLabel, deDesSites, findTrappingById, flowStakeRef, rangeesDesSites, tableDesSites } from '../data';
import { DATASET_DE_LA_CATEGORIE, type CleDeDataset } from '../data/schemas/_cles-de-dataset.generated';
import { memoParVersion } from '../data/versionDataset';
import { activityById, travelActivitySpec, type ActivityDef, type TravelActivitySpec } from '../engine/activities';
import { MINUTES_PER_DAY } from '../engine/clock';
import { estUnGain, faitsDe, type Applique } from '../engine/faits';
import { entreeDeDonnee } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { findTableEntry, tableOuverte } from '../engine/tables';
import type { EchecSansJet } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { appliquerIssueActivite } from './activityIssue';
import type { TableStepDef } from './cascade';
import { cloturer, comptePorteursDeSuite, ecrireLeDrapeau, MAIN_RENDUE } from './combatEffects';
import type { EtatDeJeu, Jeu } from './etat';
import type { IdDeCompagnie } from './designations';
import type { CascadeStepMeta } from './pendings';
import type { VoyageursDuTrajet } from './travelFlow';
import { avecLaCompagnie, membresDebout, porteurDuFlow } from './compagnies';
import { conditionCtxDe } from './bourseFlow';
import { touchActors } from './combatOrParty';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { flowFromEffects } from './monde/flow';
import type { IdDeLieu } from '../lib/idDeLieu';
import { lieuDuGroupe, type EtatDuLieuDuGroupe, type MapPlace } from './worldMap';
import type { Get, Set } from './flowTypes';
import type { GesteFermable } from './actionsDuNoyau';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { recapDe } from './recapLine';
import { refuserGeste } from './refusVisible';
import { composeRollLabel, monoStep, openSequence, tableStep } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Le site où se tient le groupe : sa rangée de la table des sites, la piste d'une autre expédition déclarée à l'entrée
 *  (Lustria 84 l.44) et les fouilles non répétables déjà soldées. */
export interface EtatDuSite {
  /** Absent pour un site ouvert par le scénario sans destination cartographiée. */
  lieu?: IdDeLieu;
  rangee: string;
  surPiste: boolean;
  closes: string[];
  /** Défenses de cette visite et poursuites qui commenceront à la prochaine entrée. */
  vague?: number;
  voieLibre?: boolean;
  differees?: string[];
}

const FICHIER_DES_SITES = 'sites.json';

/** Les datasets du seam qui portent les rangées de `sites.json`, témoin de la famille tirable. */
const DATASETS_DES_SITES: readonly CleDeDataset[] = Object.values(DATASET_DE_LA_CATEGORIE)
  .filter((d) => d.fichier === FICHIER_DES_SITES)
  .map((d) => d.cle);

type RangeeDeSite = (typeof rangeesDesSites)[number];

const TABLE_DES_SITES = 'sites';
const rangeeParId = (id: string): RangeeDeSite | undefined => rangeesDesSites.find((r) => r.id === id);
/** La catégorie Codex des rangées de la table des sites. */
const categorieDesRangees = (): string => garanti(categorieDeLaNiche(FICHIER_DES_SITES, 'entries'), FICHIER_DES_SITES, 'catégorie des rangées des sites');

/** La table des sites, tirable, sa dernière rangée ouverte (Lustria 84 l.11). */
const tablesDesSites = memoParVersion(DATASETS_DES_SITES, () => {
  const rows = tableOuverte(rangeesDesSites);
  return new Map<string, TableStepDef>([[TABLE_DES_SITES, {
    label: tableDesSites.label,
    die: deDesSites(),
    rows: rows.map((r) => ({ min: r.min, max: r.max, id: r.id, label: r.label })),
    lines: (die) => [findTableEntry(rows, die).label],
    entryCategory: categorieDesRangees(),
  }]]);
});

const ETAPE_DE_DECOUVERTE = 'entreeAuSite';
const ETAPE_DE_FOUILLE = 'fouilleDuSite';
/** Les genres d'étape que ce module déclare (`GenreDEtape`, `tablesPosees.ts`). */
export const GENRES_D_ETAPE = [ETAPE_DE_DECOUVERTE, ETAPE_DE_FOUILLE] as const;

/** Refus d'entrer sur un site : rangée hors de la table des sites, modificateur du dé qui n'est pas un entier positif ou
 *  nul (Lustria 84 l.11) ; `null` : le groupe entre. PUR. */
export function refusDEntrerAuSite(rangee?: string, modificateur = 0): string | null {
  if (rangee !== undefined && !rangeeParId(rangee)) return t('site.refus.rangeeInconnue', { id: rangee });
  return Number.isInteger(modificateur) && modificateur >= 0 ? null : t('site.refus.modificateur');
}

/** Refus de changer le site où se tient le groupe (y entrer, le quitter) : une fouille du site en cours de jet dans la
 *  cascade (`ETAPE_DE_FOUILLE` au curseur ou après) ; `null` : il change. PUR. */
function refusDeChangerDeSite(s: Jeu): string | null {
  if (poursuivants(s).length) return t('site.refus.poursuite');
  const c = s.pendingCascade;
  return c?.participants.slice(c.cursor).some((p) => p.kind === ETAPE_DE_FOUILLE || p.kind === ETAPE_DE_DECOUVERTE) ? t('site.refus.fouilleEnCours') : null;
}

// Le maître vaincu laisse passer le groupe pour cette fouille. Les vagues suivantes reviennent
// à la défense déclarée par la rangée. MyEdO/game#6505
const MAITRE_VAINCU = '__maitreDuSiteVaincu';
type EtatDeFouille = Pick<Jeu, 'site' | 'party' | 'poursuites' | 'flags' | 'sitesVisites'> & EtatDuLieuDuGroupe;

/** Le site du lieu `ici`, par défaut celui du groupe (`lieuDuGroupe`) : sa rangée, connue par l'auteur (`MapPlace.site`)
 *  ou découverte au cours d'une visite antérieure du groupe ou d'une compagnie (`sitesVisites`), sa piste et ses fouilles
 *  closes ; `null` hors de tout site. */
function siteIci(s: Pick<EtatDeJeu, 'sitesVisites'> & EtatDuLieuDuGroupe, ici: MapPlace | undefined = lieuDuGroupe(s)) {
  if (!ici?.site) return null;
  const visite = Object.prototype.hasOwnProperty.call(s.sitesVisites, ici.id) ? s.sitesVisites[ici.id] : undefined;
  return { lieu: ici, rangee: visite?.rangee ?? ici.site.rangee, surPiste: visite?.surPiste ?? ici.site.surPiste ?? false, closes: visite?.closes ?? [] };
}

/** Le site des `voyageurs` et sa rangée : pour le groupe, le site où il se tient (`EtatDeJeu.site`) ; pour une compagnie,
 *  le site connu de son lieu (`siteIci`) ; `null` hors de tout site, ou à rangée inconnue. */
function rangeeEnCours(s: EtatDeFouille, voyageurs: VoyageursDuTrajet = 'groupe'): { etat: EtatDuSite; rangee: RangeeDeSite } | null {
  const ici = voyageurs === 'groupe' ? null : siteIci(s, lieuDuGroupe(s, voyageurs.compagnie));
  const etat = voyageurs === 'groupe' ? s.site : ici?.rangee ? { lieu: ici.lieu.id, rangee: ici.rangee, surPiste: ici.surPiste, closes: ici.closes } : null;
  if (!etat) return null;
  return { etat, rangee: garanti(rangeeParId(etat.rangee), etat.rangee, 'rangée du site en cours') };
}

/** Les fouilles que la rangée `rangee` offre encore au site `etat` : ni défense ni poursuite, non closes, et de piste
 *  sur une piste déclarée seulement. Lustria 84 l.44 ; #5274 A11 */
function fouillesOffertes(etat: Pick<EtatDuSite, 'closes' | 'surPiste'>, rangee: RangeeDeSite): ActivityDef[] {
  if (rangee.surPiste && !etat.surPiste) return [];
  return rangee.fouilles.flatMap((id) => {
    const def = activityById(id);
    return def && !def.poursuite && !def.defense && !etat.closes.includes(id) ? [def] : [];
  });
}

/** Le lieu `lieu` porte-t-il un site qui offre encore une fouille : de rangée inconnue, ou dont la rangée connue
 *  (`siteIci`) en offre une (`fouillesOffertes`). Lu par le but `explorer` (`CANDIDATS`, `tourDeCampagne.ts`). PUR.
 *  MyEdO/game#7014 */
export function siteAFouiller(s: Pick<EtatDeJeu, 'sitesVisites'> & EtatDuLieuDuGroupe, lieu: MapPlace): boolean {
  const ici = siteIci(s, lieu);
  if (!ici) return false;
  return ici.rangee === undefined || fouillesOffertes(ici, garanti(rangeeParId(ici.rangee), ici.rangee, 'rangée du site')).length > 0;
}

/** Une poursuite immédiate reste sur le site. Les autres suivent la compagnie jusqu'à une nouvelle
 *  expédition ou une colonie, même après une traversée. Lustria 85 l.27-51 */
function poursuivants(s: EtatDeFouille): ActivityDef[] {
  return s.poursuites.flatMap((id) => {
    const def = activityById(id);
    const cible = def?.poursuite?.croissance;
    return def?.poursuite && (cible ? lieuDuGroupe(s)?.croissance?.id === cible.id : !!s.site) ? [def] : [];
  });
}

/** Plusieurs approches d'une même vague sont des alternatives. La dernière vague tient le site ensuite. */
function defenses(s: EtatDeFouille, etat: EtatDuSite, rangee: RangeeDeSite, voyageurs: VoyageursDuTrajet = 'groupe'): ActivityDef[] {
  if (etat.voieLibre || (voyageurs === 'groupe' && s.flags[MAITRE_VAINCU])) return [];
  const defs = rangee.fouilles.flatMap((id) => {
    const def = activityById(id);
    return def?.defense ? [def] : [];
  });
  const rangs = defs.map((d) => d.defense ?? 1);
  const vague = Math.min(...rangs.filter((n) => n >= (etat.vague ?? 1)));
  return defs.filter((d) => d.defense === (Number.isFinite(vague) ? vague : Math.max(...rangs)));
}

/** Refus de la fouille `fouille` par le héros `heros` : hors de tout site, fouille que la rangée n'offre pas, fouille
 *  de piste hors piste (Lustria 84 l.44), fouille close (#5274 A11), héros hors du groupe, mort ou absent de la
 *  scène ; `null` : il fouille. PUR. */
export function refusDeFouillerLeSite(s: EtatDeFouille, heros: string, fouille: string): string | null {
  const poursuites = poursuivants(s);
  if (poursuites.length) {
    if (!poursuites.some((d) => d.id === fouille)) return t('site.refus.poursuite');
  } else {
    const enCours = rangeeEnCours(s);
    if (!enCours) return t('site.refus.horsSite');
    const { etat, rangee } = enCours;
    if (etat.lieu && etat.lieu !== lieuDuGroupe(s)?.id) return t('site.refus.autreLieu');
    const def = activityById(fouille);
    if (!def || def.poursuite || !rangee.fouilles.some((id) => id === fouille)) return t('site.refus.fouilleAbsente', { rangee: rangee.label });
    if (rangee.surPiste && !etat.surPiste) return t('site.refus.horsPiste');
    if (etat.closes.includes(fouille)) return t('site.refus.close');
    const gardes = defenses(s, etat, rangee);
    if ((gardes.length || def.defense) && !gardes.some((d) => d.id === fouille)) return t('site.refus.defense');
  }
  const h = s.party.find((x) => x.id === heros);
  if (!h) return t('pf.horsDuGroupe');
  return h.dead || h.outOfRencontre ? t('site.refus.horsDEtat', { name: nomDe(h) }) : null;
}

/** Pose le site, sa rangée et la piste déclarée ; l'entrée qui désigne la rangée. Lustria 84 l.9-11 */
function poserLeSite(get: Get, set: Set, rangee: string, surPiste: boolean): Applique {
  const ici = lieuDuGroupe(get());
  const lieu = ici?.site && ici.id;
  const visite = lieu && Object.prototype.hasOwnProperty.call(get().sitesVisites, lieu) ? get().sitesVisites[lieu] : undefined;
  set({ site: visite ?? { ...(lieu ? { lieu } : {}), rangee, surPiste, closes: [] } });
  return [entreeDeDonnee({ category: categorieDesRangees(), id: rangee })];
}

/** Applique au héros l'issue de sa fouille (`appliquerIssueActivite`) et retouche ses voyageurs (`touchActors`), close une
 *  fouille non répétable à sa première trouvaille (#5274 A11) et dit chaque conséquence qu'un objet reçu déclenche
 *  (`consequences` de l'objet), une fois chez le porteur du héros (`ecrireLeDrapeau`) (Lustria 85 l.23-51 ; #5274 A3).
 *  Les voyageurs sont ceux du héros (`porteurDuFlow`) : le groupe, dont le site ouvert, la vague et les poursuites
 *  avancent ; ou une compagnie de l'IA en visite, dont la défense franchie mène à une fouille (`tenterAuSite`) et la
 *  fouille ou la défense manquée finissent la visite (`finirLaVisite`), sans poursuite (MyEdO/game#7014).
 *  Rend ce qu'elle a appliqué. */
function resoudreLaFouille(
  get: Get, set: Set, hero: Combatant, def: ActivityDef, spec: TravelActivitySpec,
  roll: { roll: number; target: number; sl: number; success: boolean } | EchecSansJet | null,
): Applique {
  const { applique } = appliquerIssueActivite(get, hero, def, spec, roll);
  set(touchActors(get()));
  const voyageurs: VoyageursDuTrajet = porteurDuFlow(get(), hero.id) ?? 'groupe';
  if (def.poursuite) {
    // L'échec est payé par l'issue de l'Activité. La compagnie n'est jamais bloquée sur un Test impossible.
    set({ poursuites: get().poursuites.filter((id) => id !== def.id) });
    return applique;
  }
  const { etat, rangee } = garanti(rangeeEnCours(get(), voyageurs), def.id, 'site de la fouille');
  if (def.defense) {
    if (voyageurs !== 'groupe') {
      if (roll?.success) tenterAuSite(get, set, voyageurs.compagnie, fouillesOffertes(etat, rangee), etat);
      else finirLaVisite(set, voyageurs.compagnie, etat);
    } else if (roll?.success) set({ site: { ...etat, voieLibre: true, vague: def.defense } });
    return applique;
  }
  const faits = faitsDe(applique);
  const site = { ...etat };
  if (!rangee.repetable && faits.some(estUnGain)) site.closes = [...etat.closes, def.id];
  const prises = new Set(faits.flatMap((f) => f.genre === 'possession' && f.valeur > 0 && 'trapping' in f.objet ? [f.objet.trapping] : []));
  if (voyageurs === 'groupe') {
    if (rangee.repetable && (etat.voieLibre || get().flags[MAITRE_VAINCU])) {
      if (get().flags[MAITRE_VAINCU]) set({ flags: { ...get().flags, [MAITRE_VAINCU]: false } });
      delete site.voieLibre;
      site.vague = (etat.vague ?? 1) + 1;
    }
    const poursuites = new Set(get().poursuites);
    for (const id of rangee.fouilles) {
      const poursuite = activityById(id)?.poursuite;
      if (!poursuite?.prises.some((objet) => prises.has(objet))) continue;
      if (poursuite.expedition) site.differees = [...new Set([...(site.differees ?? []), id])];
      else poursuites.add(id);
    }
    set({ site, poursuites: [...poursuites] });
  }
  const { flags } = conditionCtxDe(get(), voyageurs === 'groupe' ? get().compagnieDuGroupe : voyageurs.compagnie);
  const declenchees = [...new Set([...prises].flatMap((id) => findTrappingById(id)?.consequences ?? []))].filter((id) => !flags[id]);
  for (const id of declenchees) ecrireLeDrapeau(get, set, hero.id, id, true);
  if (voyageurs !== 'groupe') finirLaVisite(set, voyageurs.compagnie, site);
  return [...applique, ...declenchees.map((id) => entreeDeDonnee({ category: 'regles', id }))];
}

/** La fouille `def` tentée par le héros : un Test par la porte des Tests, sinon (Activité sans Test, ou Test que le héros
 *  ne peut pas tenter) l'issue directe (`resoudreLaFouille`). Lustria 84 l.44-51 ; #5274 A12 */
function tenterLaFouille(get: Get, set: Set, hero: Combatant, def: ActivityDef): void {
  const spec = garanti(travelActivitySpec(hero, def), def.id, 'spec de fouille');
  if (spec.target == null || spec.refus != null) {
    for (const l of recapDe(resoudreLaFouille(get, set, hero, def, spec, null))) get().ecrireAuJournal(l.entree);
    return;
  }
  const etape = monoStep({
    id: `${ETAPE_DE_FOUILLE}-${hero.id}-${def.id}`, kind: ETAPE_DE_FOUILLE, actor: hero,
    label: composeRollLabel(hero, def.label, spec.test), difficulty: spec.difficulty, rollLabel: def.label,
    stake: activityStakeRef(def.id),
    ligne: { test: spec.test, surLaCible: spec.mods },
    meta: { activityId: def.id, differeLaSuite: true },
  });
  if (etape) openSequence(get, set, { title: def.label, icon: 'interface/rechercher', purpose: 'test', steps: [etape] });
}

/** La fouille `fouille` ouverte au héros du groupe (`tenterLaFouille`), puis ses jours passent au groupe.
 *  Lustria 84 l.44-51 ; #5274 A12 */
function fouiller(get: Get, set: Set, hero: Combatant, fouille: string): void {
  const def = garanti(activityById(fouille), fouille, 'Activité de fouille');
  const avant = comptePorteursDeSuite(get());
  tenterLaFouille(get, set, hero, def);
  if (def.jours) {
    cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes: def.jours * MINUTES_PER_DAY }]);
  }
}

/** La table des sites ouverte au dé du monde, à l'étape `id` : sa rangée tirée, au modificateur `modificateur`, s'applique
 *  sous `meta` (`TABLES.appliers`). Lustria 84 l.11 */
function ouvrirLaDecouverte(get: Get, set: Set, id: string, meta: CascadeStepMeta, modificateur = 0): void {
  const etape = tableStep({
    id, kind: ETAPE_DE_DECOUVERTE, label: dataLabel(tableDesSites.label), icon: 'navigation/des', worldOwner: true,
    table: { tableId: TABLE_DES_SITES, ...(modificateur ? { mod: modificateur } : {}) },
    stake: flowStakeRef('site-decouverte'),
    meta,
  });
  if (etape) openSequence(get, set, { title: tableDesSites.label, icon: 'navigation/des', purpose: 'test', steps: [etape] });
}

/** La visite de son site par la compagnie `compagnie` de l'IA, à son arrivée en expédition : sa rangée inconnue se
 *  découvre au dé de la table (`ouvrirLaDecouverte`), dont l'applier écrit la rangée au lieu (`sitesVisites`) et reprend
 *  la visite ; sa rangée connue, la défense en cours (`defenses`, sans le maître vaincu du groupe) si une fouille reste
 *  offerte, sinon une fouille offerte (`fouillesOffertes`), tentée par le meilleur membre debout (`tenterAuSite`). Ni
 *  l'horloge du monde, ni le site ouvert du groupe. Lustria 84 l.9-51 ; MyEdO/game#7014 */
export function visiterLeSite(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const voyageurs = { compagnie };
  const enCours = rangeeEnCours(get(), voyageurs);
  if (!enCours) {
    const ici = garanti(siteIci(get(), lieuDuGroupe(get(), compagnie)), compagnie, 'site de la visite');
    return ouvrirLaDecouverte(get, set, `${ETAPE_DE_DECOUVERTE}-${compagnie}`, { surPiste: ici.surPiste, compagnie });
  }
  const { etat, rangee } = enCours;
  const offertes = fouillesOffertes(etat, rangee);
  const gardes = offertes.length ? defenses(get(), etat, rangee, voyageurs) : [];
  tenterAuSite(get, set, compagnie, gardes.length ? gardes : offertes, etat);
}

/** Une des Activités `defs` du site `etat` tentée par le membre debout de la compagnie `compagnie` à la meilleure cible
 *  (`travelActivitySpec`), valeur maison du tour (`tenterLaFouille`) ; sans tentative possible, la fin de la visite
 *  (`finirLaVisite`). MyEdO/game#7014 */
function tenterAuSite(get: Get, set: Set, compagnie: IdDeCompagnie, defs: readonly ActivityDef[], etat: EtatDuSite): void {
  let meilleur: { hero: Combatant; def: ActivityDef; cible: number } | undefined;
  for (const def of defs) {
    for (const hero of membresDebout(get(), compagnie)) {
      const cible = travelActivitySpec(hero, def)?.target ?? -Infinity;
      if (!meilleur || cible > meilleur.cible) meilleur = { hero, def, cible };
    }
  }
  if (meilleur) tenterLaFouille(get, set, meilleur.hero, meilleur.def);
  else finirLaVisite(set, compagnie, etat);
}

/** La fin de la visite de la compagnie `compagnie` au site `site` : sa rangée, sa piste et ses fouilles closes écrites à
 *  son lieu (`sitesVisites`), et son expédition visitée (`Compagnie.pilotage.expedition`). MyEdO/game#7014 */
function finirLaVisite(set: Set, compagnie: IdDeCompagnie, { lieu, rangee, surPiste, closes }: EtatDuSite): void {
  const ici = garanti(lieu, compagnie, 'lieu du site visité');
  set((s: Jeu) => ({
    sitesVisites: { ...s.sitesVisites, [ici]: { lieu: ici, rangee, surPiste, closes } },
    compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => (c.pilotage?.expedition ? { ...c, pilotage: { ...c.pilotage, expedition: { ...c.pilotage.expedition, visitee: true } } } : c)),
  }));
}

/** L'entrée offerte sur place, ou la sortie du site ouvert, avec le même verrou que le verbe. MyEdO/game#6500 */
export function siteDuLieuEnVue(s: Jeu): (GesteFermable & { nom: string }) | null {
  if (s.site) return { nom: t('site.sortir'), geste: { verbe: 'quitterLeSite', args: [] }, refus: refusDeChangerDeSite(s) };
  const site = siteIci(s);
  if (!site) return null;
  return {
    nom: t('site.entrer', { lieu: site.rangee ? rangeeParId(site.rangee)?.label ?? site.lieu.label : site.lieu.label }),
    geste: { verbe: 'entrerAuSite', args: [] },
    refus: refusDeChangerDeSite(s) ?? refusDEntrerAuSite(site.rangee),
  };
}

export function creerActionsDesSites(get: Get, set: Set) {
  return {
    entrerAuSite: (rangee, modificateur = 0, surPiste = false) => {
      const ici = siteIci(get());
      if (get().site?.lieu) return void refuserGeste(get, set, t('site.refus.dejaOuvert'));
      if (ici) {
        if (rangee !== undefined && rangee !== ici.rangee) return void refuserGeste(get, set, t('site.refus.autreLieu'));
        rangee = ici.rangee;
        surPiste = ici.surPiste;
      }
      const refus = refusDeChangerDeSite(get()) ?? refusDEntrerAuSite(rangee, modificateur);
      if (refus) return void refuserGeste(get, set, refus);
      if (rangee !== undefined) {
        for (const entree of poserLeSite(get, set, rangee, surPiste)) get().ecrireAuJournal(entree);
        return;
      }
      ouvrirLaDecouverte(get, set, ETAPE_DE_DECOUVERTE, { surPiste }, modificateur);
    },
    quitterLeSite: () => {
      const refus = refusDeChangerDeSite(get()) ?? (get().site ? null : t('site.refus.horsSite'));
      if (refus) return void refuserGeste(get, set, refus);
      const { site, sitesVisites } = get();
      if (!site) return;
      const { lieu, rangee, surPiste, closes, differees } = site;
      set({
        ...(get().flags[MAITRE_VAINCU] ? { flags: { ...get().flags, [MAITRE_VAINCU]: false } } : {}),
        site: null, poursuites: [...new Set([...get().poursuites, ...(differees ?? [])])],
        ...(lieu ? { sitesVisites: { ...sitesVisites, [lieu]: { lieu, rangee, surPiste, closes } } } : {}),
      });
    },
    fouillerLeSite: (heros, fouille) => {
      const refus = refusDeFouillerLeSite(get(), heros, fouille);
      if (refus) return void refuserGeste(get, set, refus);
      fouiller(get, set, garanti(get().party.find((h) => h.id === heros), heros, 'héros qui fouille'), fouille);
    },
  } satisfies FabriqueDuNoyau;
}

/** Une fouille de la rangée en vue : son Activité, ses jours, sa répétition, sa piste, si elle est close, et son geste
 *  par héros du groupe avec son refus. */
interface FouilleEnVue {
  activite: string;
  nom: string;
  jours: number;
  repetable: boolean;
  surPiste: boolean;
  close: boolean;
  gestes: (GesteFermable & { heros: string })[];
}

/** Le site où se tient le groupe : sa rangée, les règles que ses fouilles désignent (défenses et butin, #5274 A2), la
 *  piste déclarée et les fouilles de la rangée. */
export interface SiteEnVue {
  rangee: { id: string; nom: string };
  regles: string[];
  surPiste: boolean;
  fouilles: FouilleEnVue[];
  /** Suite de la victoire tactique sur le maître. Absente lorsque la voie est déjà libre. */
  victoire?: FlowDeScene;
}

function actionEnVue(s: Jeu, def: ActivityDef, rangee?: RangeeDeSite): FouilleEnVue {
  return {
    activite: def.id, nom: def.label, jours: def.jours ?? 0, repetable: !!rangee?.repetable, surPiste: !!rangee?.surPiste,
    close: !!s.site?.closes.includes(def.id),
    gestes: s.party.map((h) => ({ heros: h.id, geste: { verbe: 'fouillerLeSite', args: [h.id, def.id] }, refus: refusDeFouillerLeSite(s, h.id, def.id) })),
  };
}

/** Les conséquences actuellement jouables, y compris au retour dans une colonie sans site. */
export function poursuitesEnVue(s: Jeu): FouilleEnVue[] {
  return poursuivants(s).map((def) => actionEnVue(s, def));
}

/** Le site où se tient le groupe (`EtatDeJeu.site`) ; `null` hors de tout site. PUR. */
export function siteEnVue(s: Jeu): SiteEnVue | null {
  const enCours = rangeeEnCours(s);
  if (!enCours) return null;
  const { etat, rangee } = enCours;
  const defs = rangee.fouilles.map((id) => garanti(activityById(id), id, 'Activité de fouille'));
  const fouilles = defs.filter((d) => !d.poursuite && !d.defense);
  const gardes = fouilles.some((d) => !etat.closes.includes(d.id)) ? defenses(s, etat, rangee) : [];
  return {
    rangee: { id: rangee.id, nom: rangee.label },
    regles: [...new Set(defs.flatMap((d) => (d.rule ? [d.rule.id] : [])))],
    surPiste: etat.surPiste,
    ...(gardes.length && etat.lieu && s.scene && !poursuivants(s).length ? {
      victoire: flowFromEffects([
        { type: 'setFlag', flag: MAITRE_VAINCU, value: true },
        { type: 'transition', scene: { id: s.scene.id } },
      ]),
    } : {}),
    fouilles: [...gardes, ...fouilles].map((def) => actionEnVue(s, def, rangee)),
  };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Lustria 84 l.11 ; la découverte d'une compagnie en visite (`visiterLeSite`, `meta.compagnie`) écrit sa rangée à
     *  son lieu (`sitesVisites`) et reprend la visite. MyEdO/game#7014 */
    [ETAPE_DE_DECOUVERTE]: (get, set, step) => {
      const rangee = step.table?.result?.id;
      if (!rangee) return;
      const surPiste = step.meta?.surPiste === true;
      const compagnie = step.meta?.compagnie;
      if (typeof compagnie !== 'string') return { applique: poserLeSite(get, set, rangee, surPiste) };
      const lieu = garanti(lieuDuGroupe(get(), compagnie), compagnie, 'lieu de la compagnie en visite').id;
      set((s: Jeu) => ({ sitesVisites: { ...s.sitesVisites, [lieu]: { lieu, rangee, surPiste, closes: [] } } }));
      visiterLeSite(get, set, compagnie);
      return { applique: [entreeDeDonnee({ category: categorieDesRangees(), id: rangee })] };
    },
    /** Lustria 84 l.44-51 */
    [ETAPE_DE_FOUILLE]: (get, set, step, hero) => {
      if (!step.result || !hero) return;
      const def = typeof step.meta?.activityId === 'string' ? activityById(step.meta.activityId) : undefined;
      const spec = def ? travelActivitySpec(hero, def) : null;
      if (!def || !spec) return;
      return { applique: resoudreLaFouille(get, set, hero, def, spec, step.result) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDesSites],
} satisfies FragmentDeTables;
