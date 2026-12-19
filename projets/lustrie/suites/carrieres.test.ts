/** Les six carrières de la tranche de Skeggi et Pahuax : un héros du joueur, créé sous le cœur 5e, prend la place qu'une
 *  compagnie de sa faction lui offre à son lieu, payé de ses gages par elle, et y fait son affaire ; ou il mène le groupe,
 *  payé de ses Revenus au travail. L'annonce de l'Ambition « Find a map » au tableau de la tour d'Eriksson.
 *  Lustria 81 l.11-27 ; LDB 75 ; CRB 048 l.143 ; MyEdO/game#7021 */
import { afterAll, describe, expect, it } from 'vitest';
import {
  bourseDeLaCompagnie, brouillonDeLaPartie, careersForSpecies, carriereSousLEdition, especesOffertes, paquetDuJeu, rencontreAuxDesDuMonde,
  siteEnVue, toBrass, withCareer, withSpecies,
} from '../../../src/noyau';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { bus, EVT } from '../../../src/noyau/bus';
import { compagnieParId, effectifDeLaCompagnie, placeDuHeros, positionDuGroupe } from '../../../src/noyau/compagnies';
import { placesOffertes } from '../../../src/noyau/creation/engagement';
import { activityById, aggregateActivityOutcomes, travelActivitySpec } from '../../../src/engine/activities';
import { bourseOf } from '../../../src/engine/bourse';
import { faitsDe } from '../../../src/engine/faits';
import type { EntreeDuJournal } from '../../../src/engine/journal';
import { gagesHebdo } from '../../../src/engine/gages';
import { t } from '../../../src/i18n';
import { ouvrirLaRencontre } from '../../../src/hote/tour';
import { RATION } from '../colons';
import { contenu, partie } from '../skeggi';

/** La graine de la partie, et celle des brouillons de ses héros. */
const GRAINE = 2;
const GRAINE_DES_HEROS = 7;
/** Le paquet de la partie. */
const PAQUET = paquetDuJeu(contenu.campagnes[0]);

/** L'affaire d'une carrière : les rencontres de la garnison, l'escorte de l'expédition jusqu'à son site, la carte de
 *  la route (`etablir-cartes`), la fouille du site, le camp de chaque Étape (`monter-camp`), le travail du groupe. */
type Affaire = 'rencontres' | 'escorte' | 'carte' | 'fouille' | 'camp' | 'travail';
/** Un cas : la carrière (`carriereSousLEdition`), la faction qui l'embauche, ou `null` quand il mène le groupe, et son
 *  affaire. */
interface Cas { carriere: string; employeur: string | null; affaire: Affaire }
const CAS = {
  soldat: { carriere: 'soldat', employeur: 'dodvakt', affaire: 'rencontres' },
  garde: { carriere: 'garde', employeur: 'defricheurs-du-cap', affaire: 'escorte' },
  eclaireur: { carriere: 'eclaireur', employeur: 'defricheurs-du-cap', affaire: 'carte' },
  pilleur: { carriere: 'pilleur-de-tombes', employeur: 'defricheurs-du-cap', affaire: 'fouille' },
  medecin: { carriere: 'medecin', employeur: 'defricheurs-du-cap', affaire: 'camp' },
  defricheur: { carriere: 'defricheur', employeur: null, affaire: 'travail' },
} as const satisfies Record<string, Cas>;
/** Le poste de marche de chaque affaire qui en tient un. */
const ROLE: Partial<Record<Affaire, string>> = { carte: 'etablir-cartes', camp: 'monter-camp' };

type Partie = ReturnType<typeof partie.ouvrir>;
const ouvertes: Partie[] = [];
afterAll(() => ouvertes.forEach((x) => x.partie.fermer()));
/** Une partie de Skeggi ouverte, fermée après la suite. */
function ouvrir(): Partie {
  const x = partie.ouvrir(GRAINE);
  ouvertes.push(x);
  return x;
}

/** Le verbe `type` envoyé à `x`, exigé appliqué. */
function jouer(x: Partie, type: string, ...args: unknown[]): void {
  const r = x.partie.envoyer({ type, args } as never);
  expect([r.issue, x.partie.etat().refus?.texte ?? null], type).toEqual(['appliquee', null]);
}

/** Le brouillon de rang `rang` d'un héros de la carrière `carriere` de `x`, sous l'édition de la partie, d'une espèce
 *  qui l'offre. */
function brouillon(x: Partie, carriere: string, rang = 0) {
  const cat = x.partie.etat().catalogue;
  const depart = brouillonDeLaPartie(GRAINE_DES_HEROS, rang, cat);
  const id = carriereSousLEdition(carriere as never, cat)!;
  const espece = especesOffertes(depart, cat).find((e) => careersForSpecies(e, false, cat).some((c) => c.id === id))!;
  const d = x.partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id), id), 'presentation');
  if ('refus' in d) throw new Error(`${carriere} : ${d.refus}`);
  return d;
}

/** Le héros de la carrière `carriere` recruté au groupe de `x`, quatre rations au sac (`InitialisationDuRecrute`) : son
 *  id. MyEdO/game#7221 */
function leverLeHeros(x: Partie, carriere: string): string {
  jouer(x, 'recruterLeHeros', { brouillon: brouillon(x, carriere), initialisation: { designations: [], dotations: [{ ref: { id: RATION }, n: 4 }] } });
  const { party } = x.partie.etat();
  return party[party.length - 1].id;
}

/** Un tour de `x` (`partie.jouerLeTour`) ; la séquence qui l'arrête, l'Étape d'un trajet ou l'Entretien d'un jour, drainée,
 *  chaque dé de table d'effets posé sur sa rangée sans effet (`poseSansEffet`), les Tests tirés. MyEdO/game#7221 */
function jouerUnTour(x: Partie): void {
  try {
    partie.jouerLeTour(x);
  } catch (erreur) {
    if (!x.partie.etat().pendingCascade) throw erreur;
    draineCascade(() => x.partie.etat(), 200, poseSansEffet);
  }
}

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
  PAQUET.worldMap!.places.filter((p) => (p.compagnies ?? []).some((c) => c.faction.id === faction) || (p.presences ?? []).some((f) => f === faction)).map((p) => p.id);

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

/** La bourse du héros `h` de `x`, et celle de la compagnie `cie` sans la sienne, en sous de cuivre. */
function bourses(x: Partie, h: string, cie: string): [number, number] {
  const s = x.partie.etat();
  const heros = toBrass(bourseOf(placeDuHeros(s, h)!.heros));
  return [heros, toBrass(bourseDeLaCompagnie(s, cie)) - heros];
}

/** Un tour de `x` qui paie au héros `h` ses gages de la semaine (`gagesHebdo`), débités de la compagnie `cie` ; chaque
 *  bourse ne bouge en outre que des notes de logement que le journal du tour dit (`faitDeLogement`), chacune payée par
 *  son logé. LDB 75 l.5 ; LDB 66 l.12-16 */
function unTourAuxGages(x: Partie, h: string, cie: string): void {
  const gages = toBrass(gagesHebdo(placeDuHeros(x.partie.etat(), h)!.heros, x.partie.etat().catalogue));
  const [heros, employeur] = bourses(x, h, cie);
  const entrees: EntreeDuJournal[] = [];
  const desabonner = bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree }) => entrees.push(entree));
  try {
    jouerUnTour(x);
  } finally {
    desabonner();
  }
  const membres = new Set(effectifDeLaCompagnie(x.partie.etat(), cie).map((m) => m.id));
  const logement = (loge: (id: string) => boolean) => faitsDe(entrees).reduce((n, f) => n + (f.genre === 'logement' && loge(f.cible) ? f.valeur : 0), 0);
  expect(bourses(x, h, cie), 'les gages de la semaine, payés par l’employeur, et les notes de logement du tour')
    .toEqual([heros + gages + logement((id) => id === h), employeur - gages + logement((id) => id !== h && membres.has(id))]);
}

/** Une partie où le héros du cas `cas` est aux gages d'une compagnie que sa faction pose au départ à la Playa
 *  (MyEdO/game#7007), posté au rôle de marche de son affaire, puis suit l'expédition de son employeur jusqu'à la visite de son
 *  site ; `apres` lit chaque tour. */
function aLExpedition(cas: Cas & { employeur: string }, apres: (x: Partie, cie: string, h: string) => void = () => {}) {
  const x = ouvrir();
  const h = leverLeHeros(x, cas.carriere);
  jouer(x, 'mettreEnReserve', h);
  const cie = prendreLaPlace(x, h, cas.employeur);
  const role = ROLE[cas.affaire];
  if (role) jouer(x, 'affecterAuRoleDeMarche', h, { activityId: role });
  unTourAuxGages(x, h, cie);
  apres(x, cie, h);
  for (let n = 0; n < 8 && !x.partie.etat().tourDeCampagne!.rencontres.length; n++) {
    jouerUnTour(x);
    apres(x, cie, h);
  }
  const [visite] = x.partie.etat().tourDeCampagne!.rencontres;
  if (!visite || !('visite' in visite)) throw new Error(`aucune visite en attente : ${JSON.stringify(visite)}`);
  expect(visite.visite, 'la visite du site par l’expédition').toBe(cie);
  expect(PAQUET.worldMap!.places.find((p) => p.id === visite.lieu.lieu)?.site, 'un site au lieu visité').toBeDefined();
  return { x, h, cie };
}

describe('les carrières de la tranche : la place, la paie et l’affaire', () => {
  it('Soldat : la place de la garnison à son lieu, ses gages payés par elle ; ses rencontres se jouent en scène', () => {
    const { carriere, employeur } = CAS.soldat;
    const x = ouvrir();
    const h = leverLeHeros(x, carriere);
    allerA(x, lieuxDeLaFaction(employeur)[0]);
    jouer(x, 'mettreEnReserve', h);
    const cie = prendreLaPlace(x, h, employeur);
    unTourAuxGages(x, h, cie);
    expect(rencontreAuxDesDuMonde(x.partie.etat(), [cie]), 'jouées en scène, pas aux dés du monde').toBe(false);
  }, 60_000);

  it('Garde : aux gages des Défricheurs, il escorte leur expédition jusqu’à la visite de son site, où il entre avec eux', () => {
    const { x, h, cie } = aLExpedition(CAS.garde);
    const d = ouvrirLaRencontre(x, contenu);
    try {
      const e = d.partie.etat();
      expect(e.compagnieDuGroupe, 'la compagnie en visite').toBe(cie);
      expect(e.party.map((m) => m.id), 'l’escorte dans la visite').toContain(h);
    } finally {
      d.partie.fermer();
    }
  }, 60_000);

  it('Éclaireur : aux gages des Défricheurs, posté à établir les cartes, il jette son Test étendu à chaque Étape tant que la carte n’est pas achevée, la progression cumulée d’Étape en Étape', () => {
    const role = ROLE[CAS.eclaireur.affaire]!;
    const etapes: { route: string; index: number; jets: { auteur: string; success: boolean; sl: number }[]; cible: number; progres: number }[] = [];
    let eclaireur = '';
    aLExpedition(CAS.eclaireur, (x, cie, h) => {
      eclaireur = h;
      const s = x.partie.etat();
      const tr = s.tourDeCampagne!.trajets[cie];
      if (!tr?.stage) return;
      const jets = tr.stage.results.filter((r) => r.activityId === role).map((r) => ({ auteur: r.actorId, success: r.success, sl: r.sl }));
      const heros = effectifDeLaCompagnie(s, cie).find((m) => m.id === h)!;
      const cible = travelActivitySpec(heros, activityById(role, s.catalogue)!, { stages: tr.etapes }, s.catalogue)?.drTarget;
      if (cible == null) throw new Error(`aucune cible de la carte sur ${tr.route}`);
      etapes.push({ route: tr.route, index: tr.stage.index, jets, cible, progres: tr.extendedProgress ?? 0 });
    });
    const trace = JSON.stringify(etapes);
    // CRB 076 l.111-113
    const avantDe = ({ route, index }: { route: string; index: number }): number => {
      if (index === 0) return 0;
      const avant = etapes.find((e) => e.route === route && e.index === index - 1);
      if (!avant) throw new Error(`l’Étape ${index - 1} de ${route} non relevée : ${trace}`);
      return avant.progres;
    };
    const aJete = etapes.map((e) => e.jets.some((j) => j.auteur === eclaireur));
    expect(aJete, `son jet de la carte à chaque Étape d’avant l’achèvement : ${trace}`).toEqual(etapes.map((e) => avantDe(e) < e.cible));
    expect(aJete, `au moins une Étape avec son jet de la carte : ${trace}`).toContain(true);
    // CRB 076 l.111-113 ; `solderLeBilan` (src/noyau/travelPostes.ts)
    const dr = ({ success, sl }: { success: boolean; sl: number }) => (success ? Math.max(1, sl) : Math.min(-1, sl));
    const longue = etapes.filter((e) => e.route === etapes[etapes.length - 1].route);
    const cumul = ({ avant, jets, cible }: { avant: number; jets: { success: boolean; sl: number }[]; cible: number }): number => {
      let p = avant;
      for (const j of jets) if (p >= 0 && p < cible) p += dr(j);
      return p >= cible ? cible : Math.max(0, p);
    };
    const suites = longue.slice(1).map((e, i) => ({ avant: longue[i].progres, jets: e.jets, cible: e.cible, apres: e.progres }));
    expect(suites.length, `des Étapes qui se suivent sur le trajet : ${trace}`).toBeGreaterThan(0);
    expect(suites.map((s) => s.apres), `la progression de l’Étape d’avant, plus le DR de chaque jet de la carte jusqu’à la cible : ${trace}`)
      .toEqual(suites.map(cumul));
  }, 60_000);

  it('Pilleur de tombes : aux gages des Défricheurs, il entre au site visité ; seules ses défenses s’offrent avant la fouille', () => {
    const { x, h } = aLExpedition(CAS.pilleur);
    const d = ouvrirLaRencontre(x, contenu);
    try {
      jouer(d, 'entrerAuSite');
      const fouilles = siteEnVue(d.partie.etat())!.fouilles.map((f) => ({ defense: !!activityById(f.activite)?.defense, refus: f.gestes.find((g) => g.heros === h)!.refus }));
      expect(fouilles.some((f) => f.defense), 'le site a ses défenses').toBe(true);
      expect(fouilles).toEqual(fouilles.map(({ defense }) => ({ defense, refus: defense ? null : t('site.refus.defense') })));
    } finally {
      d.partie.fermer();
    }
  }, 60_000);

  it('Médecin : aux gages des Défricheurs, posté à monter le camp, chaque Étape où il réussit ouvre au bilan son camp, dont chaque DR peut relever un compagnon', () => {
    const role = ROLE[CAS.medecin.affaire]!;
    const camps: { jets: { success: boolean; sl: number }[]; aDepenser: { actorId: string; sl: number }[]; bilan: { sl: number }[]; releves: number }[] = [];
    aLExpedition(CAS.medecin, (x, cie, h) => {
      const stage = x.partie.etat().tourDeCampagne!.trajets[cie]?.stage;
      if (!stage) return;
      const siens = stage.results.filter((r) => r.actorId === h && r.activityId === role);
      camps.push({
        // CRB 024 l.26 ; `aggregateActivityOutcomes` (src/engine/activities.ts)
        jets: siens.map(({ success, sl }) => ({ success, sl })), aDepenser: siens.filter((r) => r.success && r.sl > 0).map(({ actorId, sl }) => ({ actorId, sl })),
        bilan: aggregateActivityOutcomes(stage.results).aRepartir.campCare ?? [], releves: stage.relevesDuCamp.length,
      });
    });
    const trace = JSON.stringify(camps);
    expect(camps.length, `des Étapes : ${trace}`).toBeGreaterThan(0);
    expect(camps.map((c) => c.jets.length), `un jet par Étape : ${trace}`).toEqual(camps.map(() => 1));
    expect(camps.map((c) => c.bilan), `le bilan ouvre le camp de chaque jet réussi à DR : ${trace}`).toEqual(camps.map((c) => c.aDepenser));
    const drDuCamp = (c: (typeof camps)[number]) => c.bilan.reduce((n, { sl }) => n + sl, 0);
    expect(camps.map((c) => Math.min(c.releves, drDuCamp(c))), `les compagnons relevés, au plus un par DR du camp : ${trace}`)
      .toEqual(camps.map((c) => c.releves));
  }, 60_000);

  it('Défricheur : il mène le groupe, engage une recrue à gages dans sa réserve et l’ordonne en route', () => {
    const x = ouvrir();
    const h = leverLeHeros(x, CAS.defricheur.carriere);
    const g = x.partie.etat().compagnieDuGroupe;
    jouer(x, 'recruterLeHeros', { brouillon: brouillon(x, CAS.garde.carriere, 1) }, g, { aGages: true });
    const s = x.partie.etat();
    expect(s.party.map((m) => m.id), 'il mène le groupe').toEqual([h]);
    expect(compagnieParId(s, g)!.reserve.map((m) => m.heros.gages?.payeeJusqua), 'la recrue à gages').toEqual([expect.any(Number)]);
    const route = s.worldMap!.routes.find((r) => r.a.id === positionDuGroupe(s)!.lieu)!;
    const ordre = { verbe: 'deplacer', route: route.id, vers: { lieu: route.b.id }, mode: route.modes[0] };
    jouer(x, 'ordonner', g, ordre);
    expect(x.partie.etat().tourDeCampagne!.ordres[g]).toEqual(ordre);
  }, 60_000);

  it('Défricheur : au travail à la Playa, sans employeur, le groupe prend ses Revenus de la semaine', () => {
    const x = ouvrir();
    const h = leverLeHeros(x, CAS.defricheur.carriere);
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
  }, 60_000);
});

/** Le tableau d'annonces de la tour d'Eriksson et l'annonce de la carte. */
const TABLEAU = 'tableau-de-la-place';
const CARTE = 'carte';
const LIEU_DU_TABLEAU = PAQUET.worldMap!.places.find((p) => p.services?.some((sv) => sv.id === TABLEAU))!;
const ANNONCE = LIEU_DU_TABLEAU.services!.find((sv) => sv.id === TABLEAU)!.offres!.find((o) => o.id === CARTE)!;

describe('l’annonce de l’Ambition « Find a map » au tableau de la tour d’Eriksson (Lustria 81 l.20)', () => {
  it('le groupe, venu à la tour, la prend sans prix : l’Ambition posée à son compte ; reprise, rien ne double', () => {
    const effet = ANNONCE.flow.kind === 'effet' ? ANNONCE.flow.effet : null;
    const ambition = PAQUET.narratif.ambitions!.find((a) => effet?.type === 'poserAmbition' && a.id === effet.ambitionId)!;
    const x = ouvrir();
    leverLeHeros(x, CAS.defricheur.carriere);
    allerA(x, 'stockade');
    allerA(x, LIEU_DU_TABLEAU.id);
    const duGroupe = () => x.partie.etat().objectives.filter((o) => !o.porteur).map((o) => o.id);
    expect(duGroupe()).toEqual([]);
    const g = x.partie.etat().compagnieDuGroupe;
    const bourse = toBrass(bourseDeLaCompagnie(x.partie.etat(), g));
    jouer(x, 'prendreLOffre', TABLEAU, CARTE);
    expect(duGroupe(), 'la première étape de l’Ambition').toEqual([ambition.etapes[0].id]);
    expect(toBrass(bourseDeLaCompagnie(x.partie.etat(), g)), 'sans prix').toBe(bourse);
    jouer(x, 'prendreLOffre', TABLEAU, CARTE);
    expect(duGroupe(), 'reprise').toEqual([ambition.etapes[0].id]);
  }, 60_000);
});
