/** Les six carrières de la tranche de Skeggi et Pahuax : un héros du joueur, créé sous le cœur 5e, prend la place qu'une
 *  compagnie de sa faction lui offre à son lieu, payé de ses gages par elle, et y fait son affaire ; ou il mène le groupe,
 *  payé de ses Revenus au travail. Les contrats du tableau d'annonces de la tour d'Eriksson.
 *  Lustria 81 l.11-27 ; LDB 75 ; CRB 048 l.143 ; MyEdO/game#7021 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { degreDuCiel } from '../../../src/engine/ciel';
import { afterAll, describe, expect, it } from 'vitest';
import {
  bourseDeLaCompagnie,
  brouillonDeLaPartie,
  carriereSousLEdition,
  especesOffertes,
  paquetDuJeu,
  rencontreAuxDesDuMonde,
  siteEnVue,
  toBrass,
  withCareer,
  withSpecies,
} from '../../../src/noyau';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { bus, EVT } from '../../../src/noyau/bus';
import { compagnieParId, effectifDeLaCompagnie, placeDuHeros, positionDuGroupe } from '../../../src/noyau/compagnies';
import { refusHorsDEtatDAgir } from '../../../src/noyau/refusDuTour';
import { placesOffertes } from '../../../src/noyau/creation/engagement';
import { kmDeLaRoute } from '../../../src/noyau/mesureDesRoutes';
import { activityById } from '../../../src/engine/activities';
import { travelActivitySpec } from '../../../src/engine/equipageDEtape';
import { aggregateActivityOutcomes } from '../../../src/engine/postesDEtape';
import { bourseOf } from '../../../src/engine/bourse';
import { faitsDe } from '../../../src/engine/faits';
import { type Weather } from '../../../src/engine/travelStages';
import type { EntreeDuJournal } from '../../../src/engine/journal';
import { gagesHebdo } from '../../../src/engine/gages';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { ouvrirLaRencontre } from '../../../src/hote/tour';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { contenu, partie } from '../skeggi';
import { actorStatus } from '../../../src/engine/social';
import { t } from '../../../src/i18n';
import { detenteur } from '../../../src/lib/detenteur.testkit';
import { tableTotale } from '../../../src/lib/tableTotale';
import { neLeverQue, seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { RATION, verserALaCompagnie, verserAuGroupe } from './skeggi.testkit';
import { enTexte } from '../../../src/lib/enTexte';

/** La graine de la partie, et celle des brouillons de ses héros. */
const GRAINE = 5;
const GRAINE_DES_HEROS = 7;
/** Le paquet de la partie. */
const PAQUET = paquetDuJeu(contenu.campagnes[0]);

/** L'employeur des deux expéditions, et ceux qui suivent chacune à ses gages : la carrière de chacun, et le poste de marche qu'il tient sur la route. */
const EMPLOYEUR = 'defricheurs-du-cap';
const SUR_LA_ROUTE = {
  eclaireur: { carriere: 'eclaireur', role: 'cartographier-la-route' },
  medecin: { carriere: 'medecin', role: 'soigner-au-camp-en-jungle' },
} as const;
const AU_SITE = { garde: { carriere: 'garde' }, pilleur: { carriere: 'pilleur-de-tombes' } } as const;
/** Les Étapes d'un même trajet qui font lire une progression d'Étape en Étape. */
const ETAPES = 2;

type Partie = ReturnType<typeof partie.ouvrir>;
const ouvertes: Partie[] = [];
afterAll(() => ouvertes.forEach((x) => x.partie.fermer()));
/** Les graines essayées au plus par une expédition. */
const GRAINES = 10;
/** Une partie de Skeggi ouverte à la graine `graine`, fermée après la suite. */
function ouvrir(graine = GRAINE): Partie {
  const x = ouvrirAuDepartRetenu(partie)(graine);
  ouvertes.push(x);
  return x;
}

/** Le verbe `type` envoyé à `x`, exigé appliqué. */
function jouer(x: Partie, type: string, ...args: unknown[]): void {
  const r = x.partie.envoyer({ type, args } as never);
  expect([r.issue, x.partie.etat().refus?.raison ?? null], type).toEqual(['appliquee', null]);
}

/** Le brouillon de rang `rang` d'un héros de la carrière `carriere` de `x`, sous l'édition de la partie, d'une espèce
 *  qui l'offre. */
function brouillon(x: Partie, carriere: string, rang = 0) {
  const cat = x.partie.etat().catalogue;
  const depart = brouillonDeLaPartie(GRAINE_DES_HEROS, rang, cat);
  const id = carriereSousLEdition(carriere as never, cat)!;
  const espece = especesOffertes(depart, cat).find((e) => careersForSpecies(e, false, cat).some((c) => c.id === id))!;
  const d = x.partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id), id), 'presentation');
  if ('refus' in d) throw new Error(`${carriere} : ${enTexte(d.refus)}`);
  return d;
}

/** Le héros de la carrière `carriere` recruté au groupe de `x`, quatre rations, un sac de couchage et de quoi écrire au sac (`InitialisationDuRecrute`) : son
 *  id. MyEdO/game#7221 */
function leverLeHeros(x: Partie, carriere: string, rang = 0): string {
  jouer(x, 'recruterLeHeros', { brouillon: brouillon(x, carriere, rang), initialisation: { designations: [], dotations: [{ ref: { id: RATION }, n: 4 }, { ref: { id: 'sac-de-couchage' }, n: 1 }, { ref: { id: 'necessaire-d-ecriture' }, n: 1 }] } });
  const { party } = x.partie.etat();
  return party[party.length - 1].id;
}

/** Un tour de `x` (`partie.jouerLeTour`), sa séquence qui l'arrête drainée (`drainerCeQuiArrete`). MyEdO/game#7221 */
const jouerUnTour = (x: Partie): void => drainerCeQuiArrete(x, () => partie.jouerLeTour(x));

/** Le groupe de `x` mené à `lieu` par la route qui l'y relie, à l'écran de son lieu, en un tour. */
function allerA(x: Partie, lieu: string): void {
  const s = x.partie.etat();
  const ici = positionDuGroupe(s)!.lieu;
  const route = s.worldMap!.routes.find((r) => [r.a.id, r.b.id].sort().join() === [ici, lieu].sort().join())!;
  jouer(x, 'ordonner', s.compagnieDuGroupe, { verbe: 'deplacer', route: route.id, vers: { lieu }, mode: route.modes[0] });
  if (!x.partie.etat().lieuOuvert) jouer(x, 'ouvrirLeLieu');
  jouerUnTour(x);
  expect(positionDuGroupe(x.partie.etat())?.lieu).toBe(lieu);
}

/** Les lieux du paquet où la faction `faction` pose une compagnie ou se tient. */
const lieuxDeLaFaction = (faction: string): string[] =>
  PAQUET.worldMap!.places.filter((p) => (p.compagnies ?? []).some((c) => c.faction?.id === faction) || (p.presences ?? []).some((f) => f === faction)).map((p) => p.id);

/** Le héros `h` de `x`, en réserve du groupe, engagé à la place que lui offre la compagnie de la faction `faction` au
 *  lieu du groupe (`placesOffertes`) : cette compagnie, à un lieu de sa faction au paquet. */
function prendreLaPlace(x: Partie, h: string, faction: string): string {
  const s = x.partie.etat();
  const place = placesOffertes(s).find((p) => p.id === h && compagnieParId(s, p.engagement.args[1])?.faction === faction)!;
  expect(place.refus, 'la place offerte').toBeNull();
  const cie = place.engagement.args[1];
  expect(lieuxDeLaFaction(faction), 'la place au lieu de la compagnie').toContain(compagnieParId(s, cie)!.position!.lieu);
  expect(place.engagement.args[2]).toEqual({ aGages: true });
  x.partie.envoyer(place.engagement);
  expect(placeDuHeros(x.partie.etat(), h), 'le héros dans la réserve de son employeur').toMatchObject({ ou: 'reserve', compagnie: cie });
  return cie;
}

/** La bourse de chacun des héros `heros` de `x`, puis celle de la compagnie `cie` sans les leurs, en sous de cuivre. */
function bourses(x: Partie, heros: readonly string[], cie: string): number[] {
  const s = x.partie.etat();
  const siennes = heros.map((h) => toBrass(bourseOf(placeDuHeros(s, h)!.heros)));
  return [...siennes, toBrass(bourseDeLaCompagnie(s, cie)) - siennes.reduce((n, b) => n + b, 0)];
}

/** Un tour de `x` qui paie aux héros `heros` leurs gages de la semaine (`gagesHebdo`), débités de la compagnie `cie` ; chaque
 *  bourse ne bouge que des notes de logement que le journal du tour dit (`faitDeLogement`), chacune payée par son logé, et
 *  des faits d'argent, chacun à sa source : les gages, l'étal, le prix d'un contrat. LDB 75 l.5 ; LDB 66 l.12-16 */
function unTourAuxGages(x: Partie, heros: readonly string[], cie: string): void {
  const s = x.partie.etat();
  const gages = heros.map((h) => toBrass(gagesHebdo(actorStatus(placeDuHeros(s, h)!.heros, s.catalogue), s.catalogue)));
  const avant = bourses(x, heros, cie);
  const entrees: EntreeDuJournal[] = [];
  const desabonner = bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree }) => entrees.push(entree));
  try {
    jouerUnTour(x);
  } finally {
    desabonner();
  }
  const membres = new Set(effectifDeLaCompagnie(x.partie.etat(), cie).map((m) => m.id));
  const mouvements = (de: (id: string) => boolean, motif?: string) => entrees.reduce((n, e) =>
    n + (e.sorte === 'fait' && ((e.fait.genre === 'logement' && !motif) || (e.fait.genre === 'argent' && e.source && (!motif || e.source.libelle === motif))) && de(e.fait.cible) ? e.fait.valeur : 0), 0);
  const porteurs = [...heros.map((h) => (id: string) => id === h), (id: string) => !heros.includes(id) && membres.has(id)];
  expect(porteurs.map((de) => mouvements(de, t('ecran.gages'))), 'les gages de la semaine, payés par l’employeur').toEqual([...gages, -gages.reduce((n, g) => n + g, 0)]);
  expect(bourses(x, heros, cie), 'les bourses, du seul montant des faits du tour').toEqual(porteurs.map((de, i) => avant[i] + mouvements(de)));
}

/** Le temps `temps` d'une Étape de `x` laisse tenir l'Activité `role`. Lustria 83 l.60 */
const tenable = (x: Partie, temps: Weather, role: string): boolean => {
  const seules: readonly string[] | undefined = degreDuCiel('temps', temps, x.partie.etat().catalogue).activitesSeules;
  return !seules || seules.includes(role);
};

/** Une partie à la graine `graine` où chacun des `suivants` est aux gages d'une compagnie que leur faction pose au départ à la
 *  Playa (MyEdO/game#7007), à son poste de marche s'il en a un, leur première semaine payée, sans autre compagnie ni levée que les siennes (`seulsAuPays`). */
function embaucher<K extends string>(graine: number, suivants: Readonly<Record<K, { carriere: string; role?: string }>>) {
  const x = ouvrir(graine);
  seulsAuPays(x.partie, [EMPLOYEUR]);
  const quis = Object.keys(suivants) as K[];
  const heros = tableTotale(quis, (qui, rang) => leverLeHeros(x, suivants[qui].carriere, rang));
  const cies = quis.map((qui) => {
    jouer(x, 'mettreEnReserve', heros[qui]);
    const cie = prendreLaPlace(x, heros[qui], EMPLOYEUR);
    const { role } = suivants[qui];
    if (role) jouer(x, 'affecterAuRoleDeMarche', heros[qui], { activityId: role });
    return cie;
  });
  expect(new Set(cies).size, 'un seul employeur').toBe(1);
  return { x, heros, ids: quis.map((qui) => heros[qui]), cie: cies[0] };
}

/** Le héros `h` peut agir. */
const enEtatDAgir = (s: ReturnType<Partie['partie']['etat']>, h: string): boolean => !refusHorsDEtatDAgir(placeDuHeros(s, h)!.heros, s.catalogue);

/** Joue le tour, 16 fois au plus, sans levée, jusqu'à `fini` ; lève dès qu'un des `ids` quitte la compagnie `cie`. */
function suivreLEmployeur(x: Partie, ids: readonly string[], cie: string, fini: () => boolean): void {
  neLeverQue(x.partie, []);
  for (let n = 0; n < 16 && !fini(); n++) {
    jouerUnTour(x);
    const gens = new Set(effectifDeLaCompagnie(x.partie.etat(), cie).map((h) => h.id));
    if (!ids.every((h) => gens.has(h))) throw new Error('un héros quitte son employeur');
  }
}

/** L'expédition de l'employeur suivie par `SUR_LA_ROUTE` jusqu'à la `ETAPES`-ième Étape d'un trajet ; `etapes` : l'état à la
 *  fin de chacune de ses Étapes (`Partie.abonner`). */
function suivreLaRoute(graine: number) {
  const { x, heros, ids, cie } = embaucher(graine, SUR_LA_ROUTE);
  const trajetDe = (s: ReturnType<Partie['partie']['etat']>) => s.tourDeCampagne?.trajets[cie];
  const etapes = new Map<string, ReturnType<Partie['partie']['etat']>>();
  x.partie.abonner(() => {
    const s = x.partie.etat();
    const trajet = trajetDe(s);
    if (trajet?.stage) etapes.set(`${trajet.route}/${trajet.stage.index}`, s);
  });
  unTourAuxGages(x, ids, cie);
  const assez = () => [...etapes.values()].some((s) => trajetDe(s)!.stage!.index === ETAPES - 1);
  suivreLEmployeur(x, ids, cie, assez);
  if (!assez()) throw new Error('trop peu d’Étapes sur chaque route de l’employeur');
  const suivies = [...etapes.values()];
  const postes = { [heros.eclaireur]: SUR_LA_ROUTE.eclaireur.role, [heros.medecin]: SUR_LA_ROUTE.medecin.role };
  if (!suivies.every((s) => ids.every((h) => trajetDe(s)!.postes?.[h]?.activityId === postes[h]))) throw new Error('un héros laisse son poste');
  if (!Object.values(postes).every((role) => suivies.some((s) => tenable(x, trajetDe(s)!.stage!.weather, role) && trajetDe(s)!.stage!.results.some((r) => r.activityId === role && r.roll !== undefined)))) throw new Error('un poste sans un seul jet');
  return { x, heros, cie, etapes: suivies };
}

/** Les fouilles qu'offre au héros `heros` le site de la visite en attente de `x`, le groupe entré : défense ou non, et ce qui la refuse. */
function fouillesDuSite(x: Partie, heros: string) {
  const d = ouvrirLaRencontre(x, contenu);
  try {
    jouer(d, 'entrerAuSite');
    draineCascade(() => d.partie.etat(), 200, poseSansEffet);
    return siteEnVue(d.partie.etat())!.fouilles.map((f) => ({ defense: !!activityById(f.activite)?.defense, refus: f.gestes.find((g) => g.heros === heros)!.refus }));
  } finally {
    d.partie.fermer();
  }
}

/** L'expédition de l'employeur, muni de quoi payer ses gens jusqu'au site, suivie par `AU_SITE` jusqu'à la visite d'un site qui a ses
 *  défenses, ses `fouilles` lues du Pilleur. LDB 75 l.5 */
function suivreAuSite(graine: number) {
  const { x: embauchee, heros, ids, cie } = embaucher(graine, AU_SITE);
  unTourAuxGages(embauchee, ids, cie);
  const x = verserALaCompagnie(embauchee, cie, 100);
  ouvertes.splice(ouvertes.indexOf(embauchee), 1, x);
  suivreLEmployeur(x, ids, cie, () => x.partie.etat().tourDeCampagne!.rencontres.length > 0);
  const [visite] = x.partie.etat().tourDeCampagne!.rencontres;
  if (!visite || !('visite' in visite)) throw new Error(`aucune visite en attente : ${JSON.stringify(visite)}`);
  expect(visite.visite, 'la visite du site par l’expédition').toBe(cie);
  expect(PAQUET.worldMap!.places.find((p) => p.id === visite.lieu.lieu)?.site, 'un site au lieu visité').toBeDefined();
  if (!ids.every((h) => enEtatDAgir(x.partie.etat(), h))) throw new Error('un héros arrive hors d’état au site');
  const fouilles = fouillesDuSite(x, heros.pilleur);
  if (!fouilles.some((f) => f.defense)) throw new Error('un site sans défense');
  return { x, heros, cie, fouilles };
}

/** La première expédition `suivre`, de `premiere` en montant, qui va au bout sans que la jungle l'anéantisse, chacun en état
 *  d'agir. MyEdO/game#7188 */
const laPremiere = <T>(suivre: (graine: number) => T, premiere: number) => (): T => {
  let cause: unknown;
  for (let graine = premiere; graine < premiere + GRAINES; graine++) {
    try { return suivre(graine); } catch (e) { cause = e; }
  }
  throw new Error(`Aucune des ${GRAINES} graines ne mène l’expédition à son terme.`, { cause });
};
const surLaRoute = detenteur(laPremiere(suivreLaRoute, 53));
const auSite = detenteur(laPremiere(suivreAuSite, 12));

/** La première partie, de `GRAINE` en montant, où le Défricheur, muni de quoi payer, engage un Garde qui reste : une recrue
 *  dont la conscience tire « escroc » part avec sa première paie. */
function uneRecrueResteAuGroupe(): { h: string; x: Partie } {
  for (let graine = GRAINE; graine < GRAINE + GRAINES; graine++) {
    const depart = ouvrir(graine);
    const h = leverLeHeros(depart, 'defricheur');
    const x = verserAuGroupe(depart, 5);
    ouvertes.splice(ouvertes.indexOf(depart), 1, x);
    jouer(x, 'recruterLeHeros', { brouillon: brouillon(x, 'garde', 1) }, x.partie.etat().compagnieDuGroupe, { aGages: true });
    draineCascade(() => x.partie.etat(), 200, poseSansEffet);
    if (x.partie.etat().party.length === 2) return { h, x };
  }
  throw new Error(`Aucune graine de ${GRAINE} à ${GRAINE + GRAINES - 1} ne garde la recrue au groupe.`);
}

describe('les carrières de la tranche : la place, la paie et l’affaire', () => {
  it('Soldat : la place de la garnison à son lieu, ses gages payés par elle ; ses rencontres se jouent en scène', () => {
    const employeur = 'dodvakt';
    const x = ouvrir();
    seulsAuPays(x.partie, [employeur]);
    const h = leverLeHeros(x, 'soldat');
    allerA(x, lieuxDeLaFaction(employeur)[0]);
    jouer(x, 'mettreEnReserve', h);
    const cie = prendreLaPlace(x, h, employeur);
    unTourAuxGages(x, [h], cie);
    expect(rencontreAuxDesDuMonde(x.partie.etat(), [cie]), 'jouées en scène, pas aux dés du monde').toBe(false);
  }, 240_000);

  it('Garde : aux gages des Défricheurs, il escorte leur expédition jusqu’à la visite de son site, où il entre avec eux', () => {
    const { x, heros: { garde }, cie } = auSite();
    const d = ouvrirLaRencontre(x, contenu);
    try {
      const e = d.partie.etat();
      expect(e.compagnieDuGroupe, 'la compagnie en visite').toBe(cie);
      expect(e.party.map((m) => m.id), 'l’escorte dans la visite').toContain(garde);
    } finally {
      d.partie.fermer();
    }
  }, 240_000);

  it('Éclaireur : aux gages des Défricheurs, posté à établir les cartes, il jette son Test étendu à chaque Étape dont le temps le permet, tant que la carte n’est pas achevée, la progression cumulée d’Étape en Étape', () => {
    const { role } = SUR_LA_ROUTE.eclaireur;
    const { x, heros: { eclaireur }, cie, etapes: etats } = surLaRoute();
    const carte = activityById(role, etats[0].catalogue)!;
    const etapes = etats.map((s) => {
      const tr = s.tourDeCampagne!.trajets[cie]!;
      const stage = tr.stage!;
      const auPoste = stage.results.some((r) => r.activityId === role && r.actorId === eclaireur);
      const jets = stage.results.filter((r) => r.activityId === role && r.roll !== undefined).map((r) => ({ auteur: r.actorId, success: r.success, sl: r.sl }));
      const heros = effectifDeLaCompagnie(s, cie).find((m) => m.id === eclaireur)!;
      const cible = travelActivitySpec(heros, carte, { stages: tr.etapes }, s.catalogue)?.drTarget;
      if (cible == null) throw new Error(`aucune cible de la carte sur ${tr.route}`);
      return { route: tr.route, index: stage.index, auPoste, jets, tenable: tenable(x, stage.weather, role), cible, progres: tr.extendedProgress?.[role] ?? 0 };
    });
    const trace = JSON.stringify(etapes);
    // CRB 076 l.111-113
    const avantDe = ({ route, index }: { route: string; index: number }): number => {
      if (index === 0) return 0;
      const avant = etapes.find((e) => e.route === route && e.index === index - 1);
      if (!avant) throw new Error(`l’Étape ${index - 1} de ${route} non relevée : ${trace}`);
      return avant.progres;
    };
    expect(etapes.map((e) => e.auPoste), `son Test de la carte à chaque Étape d’avant l’achèvement : ${trace}`).toEqual(etapes.map((e) => e.tenable && avantDe(e) < e.cible));
    // CRB 076 l.111-113 ; `solderLeBilan` (src/noyau/travelPostes.ts)
    const dr = ({ success, sl }: { success: boolean; sl: number }) => (success ? Math.max(1, sl) : Math.min(-1, sl));
    const cumul = ({ avant, jets, cible }: { avant: number; jets: { success: boolean; sl: number }[]; cible: number }): number => {
      let p = avant;
      for (const j of jets) if (p >= 0 && p < cible) p += dr(j);
      return p >= cible ? cible : Math.max(0, p);
    };
    const suites = etapes.filter((e) => e.index > 0).map((e) => ({ avant: avantDe(e), jets: e.jets, cible: e.cible, apres: e.progres }));
    expect(suites.length, `des Étapes qui se suivent sur un trajet : ${trace}`).toBeGreaterThan(0);
    expect(suites.map((s) => s.apres), `la progression de l’Étape d’avant, plus le DR de chaque jet de la carte jusqu’à la cible : ${trace}`)
      .toEqual(suites.map(cumul));
  }, 240_000);

  it('Pilleur de tombes : aux gages des Défricheurs, il entre au site visité ; seules ses défenses s’offrent avant la fouille', () => {
    const { fouilles } = auSite();
    expect(fouilles).toEqual(fouilles.map(({ defense }) => ({ defense, refus: defense ? null : { motif: 'defensesAFranchir' } })));
  }, 240_000);

  it('Médecin : aux gages des Défricheurs, posté à monter le camp, chaque Étape dont le temps le permet et où il réussit ouvre au bilan son camp, qui peut relever un compagnon, et un de plus par DR', () => {
    const { role } = SUR_LA_ROUTE.medecin;
    const { x, heros: { medecin }, cie, etapes } = surLaRoute();
    const camps = etapes.map((s) => {
      const stage = s.tourDeCampagne!.trajets[cie]!.stage!;
      const siens = stage.results.filter((r) => r.actorId === medecin && r.activityId === role);
      return {
        tenable: tenable(x, stage.weather, role),
        // CRB 024 l.26 ; `aggregateActivityOutcomes` (src/engine/postesDEtape.ts)
        jets: siens.map(({ success, sl }) => ({ success, sl })), aDepenser: siens.filter((r) => r.success).map(({ actorId, sl }) => ({ actorId, sl })),
        bilan: (aggregateActivityOutcomes(stage.results).aRepartir.campCare ?? []).map(({ actorId, sl }) => ({ actorId, sl })), releves: stage.relevesDuCamp.length,
      };
    });
    const trace = JSON.stringify(camps);
    expect(camps.length, `des Étapes : ${trace}`).toBeGreaterThan(0);
    expect(camps.map((c) => c.jets.length), `un Test par Étape tenable : ${trace}`).toEqual(camps.map((c) => (c.tenable ? 1 : 0)));
    expect(camps.map((c) => c.bilan.filter((b) => b.actorId === medecin)), `le bilan ouvre le camp de chaque jet qu’il réussit : ${trace}`).toEqual(camps.map((c) => c.aDepenser));
    const drDuCamp = (c: (typeof camps)[number]) => c.bilan.reduce((n, { sl }) => n + 1 + sl, 0);
    expect(camps.map((c) => Math.min(c.releves, drDuCamp(c))), `les compagnons relevés, au plus un par camp, et un de plus par DR : ${trace}`)
      .toEqual(camps.map((c) => c.releves));
  }, 240_000);

  it('Défricheur : il mène le groupe, engage une recrue à gages à ses côtés et l’ordonne en route', () => {
    const { h, x } = uneRecrueResteAuGroupe();
    const g = x.partie.etat().compagnieDuGroupe;
    const s = x.partie.etat();
    expect(s.party.map((m) => [m.id === h, m.gages?.payeeJusqua]), 'il mène le groupe, la recrue à gages à ses côtés').toEqual([[true, undefined], [false, expect.any(Number)]]);
    const [route] = s.worldMap!.routes.filter((r) => r.a.id === positionDuGroupe(s)!.lieu && r.modes.some((m) => m === 'pied')).sort((a, b) => kmDeLaRoute(s.worldMap, b) - kmDeLaRoute(s.worldMap, a));
    const ordre = { verbe: 'deplacer', route: route.id, vers: { lieu: route.b.id }, mode: 'pied' };
    jouer(x, 'ordonner', g, ordre);
    expect(x.partie.etat().tourDeCampagne!.ordres[g]).toEqual(ordre);
  }, 240_000);

  it('Défricheur : au travail à la Playa, sans employeur, le groupe prend ses Revenus de la semaine', () => {
    const x = ouvrir();
    const h = leverLeHeros(x, 'defricheur');
    const g = x.partie.etat().compagnieDuGroupe;
    jouer(x, 'ordonner', g, { verbe: 'travailler' });
    jouer(x, 'ouvrirLeLieu');
    const avant = toBrass(bourseDeLaCompagnie(x.partie.etat(), g));
    const { journal } = partie.jouerLeTour(x);
    const s = x.partie.etat();
    const place = placeDuHeros(s, h)!;
    expect([place.ou, place.heros.gages], 'dans le groupe, sans gages').toEqual(['groupe', undefined]);
    const revenus = faitsDe(journal).flatMap((f) => (f.genre === 'argent' && f.cible === h ? [f.valeur] : []));
    expect(revenus, 'ses Revenus de la semaine, seul mouvement de sa bourse').toEqual([expect.any(Number)]);
    expect(revenus[0], 'ses Revenus de la semaine').toBeGreaterThan(0);
    expect(toBrass(bourseDeLaCompagnie(s, g)), 'la bourse accrue de ses Revenus').toBe(avant + revenus[0]);
  }, 240_000);
});

/** Le tableau d'annonces de la tour d'Eriksson : des contrats seuls (décision de Clément du 2026-12-20,
 *  https://github.com/MyEdO/game/issues/7025#issuecomment-7893575713). */
const TABLEAU = 'tableau-de-la-place';

describe('le tableau d’annonces de la tour d’Eriksson', () => {
  it('ne porte que des contrats : chaque annonce pose un objectif', () => {
    const tableau = PAQUET.worldMap!.places.flatMap((p) => p.services ?? []).find((sv) => sv.id === TABLEAU)!;
    expect(tableau.offres!.map((o) => (o.flow.kind === 'effet' ? o.flow.effet.type : o.flow.kind))).toEqual(tableau.offres!.map(() => 'setObjective'));
  });
});
