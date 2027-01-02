/**
 * LES ÉTAPES D'UN TRAJET JOUÉ AU TOUR (MyEdO/game#7127) : une seule chaîne d'Étape, keyée par ses voyageurs (`'groupe'` ou
 * `{ compagnie }`), sert le trajet hors tour (`travelPlan`) et chaque trajet du tour de campagne
 * (`TourDeCampagne.trajets`). Le départ au tour pose toujours l'état d'Étape ; au pas, l'Étape dont le seuil est passé
 * s'ouvre à sa minute et se joue, à l'écran quand un siège tient la compagnie, d'office et sans écran sinon ;
 * l'arrivée joue la fin de la dernière Étape puis la Phase d'arrivée, avant le fait `arrivee` et la visite.
 * EDOC 048 l.9, EDOC 050 l.5, EDOC 052 l.5, l.41, EDOC 053 l.5, EDOC 054 l.3 ; EDOC 055 l.13 ; Lustria 83 l.131.
 *
 * Carte et scènes CONSTRUITES, banc de l'expédition (`bancDeLExpedition.testkit.ts`) : la route de 4 km du comptoir aux
 * ruines en deux Étapes, dans une région au profil de voyage de fixture, sans Test d'Orientation ; la Pluie à chaque
 * saison, sous « Attraper froid » ; la table d'Étape du mal, dont la rangée unique tire une fois sur la table des maux,
 * qui donne la maladie de fixture à chaque porteur ; le tour d'une demi-heure, que la marche d'une heure traverse.
 */
import { kmDeLaRoute } from './mesureDesRoutes';
import { etapesDuJour } from './etapesDuJour';
import type { SaisonDeMeteo } from '../engine/travelStages';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { Combatant } from '../engine/types';
import type { Possession } from '../engine/possession';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { engage } from './creation/engagement.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { initialNet, type Jeu } from './etat';
import { betesALEntretien, betesHorsRencontre } from './monde/combatants';
import { noyauDe, ouvrirLeBanc } from './banc.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { draineCascade } from './cascade.testkit';
import { fenetreDuJeu } from './combatAuto';
import { surfaceDesEtapes } from './surfaceDesJets';
import { MINUTES_PER_DAY } from '../engine/clock';
import { epreuvesDeFaimDeLEtape } from './travelPostes';
import { rationCount } from '../engine/provisions';
import { jetSurfaced } from './sieges';
import { lireSave, snapshotSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';
import { COMPTOIR, RANGEES, ROUTE, RUINES, carteAuSite } from './sites.testkit';
import { REGLAGE, poserSous } from './tourDeCampagne.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { WorldMap } from './worldMap';
import type { PartieAuGroupe } from '../hote/partie';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import {
  defricheurs,
  espionnerLesEtapes,
  jeuAccompagne,
  lancer,
  leFait,
  poserLeBancDeLExpedition,
  resoudreLeTour,
  rouverte,
  type EtapeRelevee,
} from '../bancDeLExpedition.testkit';

const VIDE = catalogueDeTest({});
const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 31 };
/** Les profils de fixture : la table du mal seule, au choix avec la table calme, la table du détour seule, celle
 *  des vivres gâtés seule, ou la table calme seule, l'Étape jouant ses journées ou les résumant. */
const [AU_TIRAGE, AU_CHOIX, AU_DETOUR, AUX_VIVRES, AU_JOUR, AU_RESUME, A_L_ORIENTATION, A_L_ARRIVEE] = ['tirage-de-fixture', 'choix-de-fixture', 'detour-de-fixture', 'vivres-de-fixture', 'jour-de-fixture', 'resume-de-fixture', 'orientation-de-fixture', 'arrivee-de-fixture'].map((id) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE));
const [MAL, CALME, DETOUR, VIVRES, MAUX] = ['mal-de-fixture', 'calme-de-fixture', 'detour-de-fixture', 'vivres-de-fixture', 'maux-de-fixture'].map((id) => idDeFixtureSousCatalogue('table', id, undefined, VIDE));
const MALADIE = idDeFixtureSousCatalogue('maladie', 'maladie-d-etape-de-fixture', undefined, VIDE);
const REGION = regionDeTest('region-des-etapes-au-tour');
const JOURS = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;

/** La feuille qui donne la maladie de fixture au héros qui porte sa branche. */
const CONTAGION = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'contractDisease', disease: { id: MALADIE } }] } };

/** Une table d'Étape de fixture, sans catégorie : elle vaut à chaque Étape. */
const tableDEtape = (id: string, ops: readonly unknown[], consequence?: object) => ({
  type: 'tables', kind: 'tiree', id, label: id, source, die: { n: 1, sides: 100 }, nature: 'rencontre',
  stake: { key: { dataset: 'voyage', kind: 'etape-rencontre' } }, entries: [{ id: `${id}-rangee`, label: id, min: 1, max: 100, ops, ...(consequence ? { consequence } : {}) }],
});

/** La suite de la Pluie : la bête en selle de chaque voyageur s'enfuit au Test de son cavalier, manqué d'avance (`drRequis`). */
const EFFROI = {
  kind: 'test', test: { characteristic: 'force', chacun: 'pourSoi', drRequis: 90, when: { kind: 'beteAuTrait', trait: { id: 'dresse-monture' } } },
  reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'montureEnFuite', auTrait: { id: 'dresse-monture' } }] } },
};

/** Le Test au départ du profil qui en porte un, sans suite. */
const ORIENTATION = { kind: 'test', test: { characteristic: 'intelligence' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } };

poserLeBancDeLExpedition({
  ...LIVRE_DE_LA_BETE,
  'profils-de-voyage.json': Object.entries({ [AU_TIRAGE]: [MAL], [AU_CHOIX]: [MAL, CALME], [AU_DETOUR]: [DETOUR], [AUX_VIVRES]: [VIVRES], [AU_JOUR]: [CALME], [AU_RESUME]: [CALME], [A_L_ORIENTATION]: [CALME], [A_L_ARRIVEE]: [CALME] }).map(([id, tablesDEtape]) => ({
    type: 'profils-de-voyage', id, label: id, source, saisons: saisonSchema.options, kmParEtape: 50, modificateurs: [], tablesDEtape, ...(id === AU_RESUME ? { journeesResumees: true } : {}), ...(id === A_L_ORIENTATION ? { orientation: ORIENTATION } : {}), ...(id === A_L_ARRIVEE ? { arrivee: CONTAGION } : {}),
  })),
  'tables.json': [
    tableDEtape(MAL, [{ op: 'tirageCommun', table: { id: MAUX } }]),
    tableDEtape(CALME, []),
    tableDEtape(VIVRES, [{ op: 'vivresGates' }]),
    tableDEtape(DETOUR, [], { kind: 'sequence', etapes: [
      { kind: 'test', test: { characteristic: 'force', chacun: 'pourSoi' }, reussite: CONTAGION, echec: CONTAGION },
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'etapes', n: 1 }] } },
    ] }),
    { type: 'tables', kind: 'tiree', id: MAUX, label: 'Maux', source, die: { n: 1, sides: 100 }, entries: [{ id: `${MAUX}-rangee`, label: 'Maux', min: 1, max: 100, ops: [{ op: 'contractDisease', disease: { id: MALADIE } }] }] },
  ],
  'maladies.json': [{ id: MALADIE, type: 'maladies', label: 'Maladie d’Étape', source, contractDifficulty: 'intermediaire', incubation: JOURS, duration: JOURS, symptoms: [] }],
}, { changer: (documents) => {
  const meteo = documents['weather.json'] as { saisons: readonly SaisonDeMeteo[]; conditions: readonly { id: string }[] };
  return { ...documents, 'weather.json': { ...meteo, conditions: meteo.conditions.map((c) => (c.id === 'pluie' ? { ...c, consequence: EFFROI } : c)), saisons: meteo.saisons.map((saison) => (saison.entries[0].temps ? { ...saison, froide: true, entries: [{ min: 1, max: null, temps: { id: 'pluie' } }] } : saison)) } };
} });

/** Le catalogue de la partie `o`. */
const cat = (o: PartieAuGroupe) => catalogueDu(o.partie.etat() as Jeu & CatalogueDeLaPartie);

/** Le tour d'une demi-heure : la marche d'une heure en traverse deux. */
const JEU = jeuAccompagne({ ...REGLAGE, duree: 30 });
const REGLES = { 'voyage-etapes': true, 'voyage-attraper-froid': true };

/** La carte de l'expédition en `etapes` Étapes, sa route de `km` dans la région au profil `profil`. */
function carteDesEtapes(profil: string, km?: number, etapes = 2): WorldMap {
  const carte = carteAuSite({ rangee: RANGEES.profanee }, etapes);
  return {
    ...carte,
    regions: [{ id: REGION, label: 'Région des Étapes', profilDeVoyage: { id: profil as never }, provenanceDuProfilDeVoyage: { maison: 'Banc des Étapes au tour.' } }],
    routes: carte.routes.map((r) => ({ ...r, region: { id: REGION }, ...(km === undefined ? {} : { km }) })),
  };
}

const lancerAuxEtapes = (profil = AU_TIRAGE): PartieAuGroupe => lancer(carteDesEtapes(profil), JEU, REGLES);

/** Le héros `id` de la save `data`, où qu'il se tienne, changé par `changer`. */
function avecLeHeros(data: SaveGame['data'], id: string, changer: (h: Combatant) => Combatant): SaveGame['data'] {
  const sur = (h: Combatant) => (h.id === id ? changer(h) : h);
  return {
    ...data,
    party: data.party.map(sur),
    compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: sur(m.heros) })) })),
  };
}

/** La bête `uid` de `ownerId`, qui le suit. */
const bete = (uid: string, ownerId: string): Possession => ({
  uid, nature: 'bete', ownerId, label: uid, location: { kind: 'avec-son-proprietaire' }, items: [],
  ref: { custom: { type: 'statblock', label: `Bête ${uid}`, char: { M: 4, force: 30, endurance: 30, B: 12 }, traits: [{ id: 'dresse-dompte' }] } },
} as Possession);

/** La compagnie `c` marche sur les ruines, ordonnée par le siège de l'hôte. */
function ordonnerLaMarche(o: PartieAuGroupe, c: string): void {
  const issue = o.partie.envoyer({ type: 'ordonner', args: [c, { verbe: 'deplacer', route: ROUTE, vers: { lieu: RUINES }, mode: 'pied' }], siege: o.partie.etat().net.mySeat } as never).issue;
  expect(issue, 'la marche ordonnée').toBe('appliquee');
}

const trajetDe = (o: PartieAuGroupe, c: string) => o.partie.etat().tourDeCampagne!.trajets[c];
/** Les Étapes relevées du genre `kind`, à l'index de leur `meta.etape`. */
const indexDes = <R>(relevees: readonly EtapeRelevee<R>[], kind: string) => relevees.filter((r) => r.kind === kind).map((r) => Number(r.meta.etape));
/** Les maladies du porteur `h`. */
const maladiesDe = (h: { diseases?: readonly { id: string; phase?: string }[] } | undefined) => (h?.diseases ?? []).map((d) => [d.id, d.phase]);
const maladieDeLaBete = (s: Jeu, uid: string) => {
  const p = s.possessions.find((x) => x.uid === uid);
  return maladiesDe(p?.nature === 'bete' ? p.corps : undefined);
};

/** Les rations du sac de `h`, par uid. */
const rationsDuSac = (h: Combatant): string[] => (h.items ?? []).filter((i) => i.trappingId === 'ration').map((i) => i.uid);

/** Les Défricheurs en marche à la table `table` : avec `r1` détaché au siège présent, avec `r1` détaché d'une origine au
 *  siège 1 absent au départ puis revenu, sans détaché ; ou la compagnie du groupe, `g1` engagé. La partie rouverte par sa
 *  save n'en change rien. */
type Porteur = 'groupe' | 'detache' | 'detache-absent-puis-revenu' | 'ia-seule';
function enMarche(porteur: Porteur, profil = AU_TIRAGE): { o: PartieAuGroupe; c: string } {
  const o = lancerAuxEtapes(profil);
  if (porteur === 'groupe') {
    o.partie.etat().recruterLeHeros(engage('g1'));
    o.partie.etat().ouvrirLeLieu();
    const c = o.partie.etat().compagnieDuGroupe;
    ordonnerLaMarche(o, c);
    return { o, c };
  }
  const c = defricheurs(o, porteur !== 'ia-seule');
  if (porteur !== 'detache-absent-puis-revenu') return { o, c };
  const origine = o.partie.etat().compagnieDuGroupe;
  const releve = poserSous(o, 'Relève', ['v1'], COMPTOIR, GUILDE, undefined);
  o.partie.etat().ouvrirLeLieu();
  o.partie.etat().fenetreChoisir('ecranDuLieu', 'jouer', releve);
  o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', 1: 'Anna' }, ownership: { r1: 1 } });
  o.partie.etat().affecterLaCompagnieAuSiege(origine, 1);
  o.partie.etat().poserLeReseau({ ...o.partie.etat().net, presence: { 1: 'absent' } });
  return { o, c };
}

const revenir = (o: PartieAuGroupe) => o.partie.etat().poserLeReseau({ ...o.partie.etat().net, presence: { 1: 'present' } });

/** Le tour résolu par le siège de l'hôte puis joué jusqu'au repos, chaque verbe envoyé par le siège qui le peut : une
 *  fenêtre s'est-elle montrée pour l'Étape, hors le camp du groupe à l'aube ? Les genres montrés vont à `montrees`. */
function ecranDuTour(o: PartieAuGroupe, montrees: string[] = []): boolean {
  const avant = fenetreDuJeu(o.partie.etat() as Jeu)?.cle ?? null;
  resoudreAuSiege(o);
  const apres = fenetreDuJeu(o.partie.etat() as Jeu)?.cle ?? null;
  expect([avant, 'cascade'], 'le tour n’ouvre pas d’autre fenêtre qu’une séquence').toContain(apres);
  const vues = draineCascade(() => new Proxy(o.partie.etat() as Jeu, {
    get: (etat, cle: keyof Jeu) => (typeof etat[cle] === 'function' ? (...args: unknown[]) => [0, 1].some((siege) => {
      const cascade = o.partie.etat().pendingCascade;
      return !avecSesReprises(o, o.partie.envoyer({ type: cle, args, siege } as never)).refus && o.partie.etat().pendingCascade !== cascade;
    }) : etat[cle]),
  }));
  montrees.push(...vues);
  return vues.some((kind) => !kind.startsWith('campement'));
}

describe('une compagnie, tenue ou non, joue la même chaîne d’Étape ; sans siège, d’office et sans écran (MyEdO/game#7127, MyEdO/game#7138)', () => {
  /** Un siège tient-il la compagnie au premier tour, puis au second. */
  const TENUE: Record<Porteur, readonly [boolean, boolean]> = {
    groupe: [true, true],
    detache: [true, true],
    'detache-absent-puis-revenu': [false, true],
    'ia-seule': [false, false],
  };
  const PORTEURS = Object.keys(TENUE) as Porteur[];

  it.each(PORTEURS)('%s : chaque Étape jouée une fois, à l’écran au seul tour où un siège tient la compagnie', (porteur) => {
    const { o, c } = enMarche(porteur);
    const relevees = espionnerLesEtapes(o);
    const montrees: string[] = [];
    const premier = ecranDuTour(o, montrees);
    const meteoDuDepart = montrees.includes('etape-meteo');
    const trajet = trajetDe(o, c);
    expect({ etapes: trajet?.etapes, ouvertes: trajet?.etapesOuvertes, postes: trajet?.postes !== undefined, maladies: trajet?.diseasesAtStart !== undefined, stage: trajet?.stage?.index },
      'au premier tour, la première Étape jouée').toEqual({ etapes: 2, ouvertes: 1, postes: true, maladies: true, stage: 0 });
    if (porteur === 'detache-absent-puis-revenu') revenir(o);
    const second = ecranDuTour(o, montrees);
    expect(meteoDuDepart, 'la Météo du départ, à l’écran d’une compagnie tenue').toBe(TENUE[porteur][0]);
    expect(montrees, 'la fin d’une Étape passe sans fenêtre (MyEdO/game#7557)').not.toContain('etapeFinDEtape');
    expect(trajetDe(o, c), 'arrivée au second tour').toBeUndefined();
    expect({ meteos: indexDes(relevees, 'etape-meteo'), fins: indexDes(relevees, 'etapeFinDEtape') }).toEqual({ meteos: [0, 1], fins: [0, 1] });
    expect(relevees.filter((r) => r.kind === 'operationsDuMondeDe').map((r) => r.meta.compagnie), 'le dé de monde de chaque Rencontre (`tirageCommun`) nomme ses voyageurs').toEqual([c, c]);
    const effectif = effectifDeLaCompagnie(o.partie.etat() as Jeu, c);
    expect(effectif.map((h) => maladiesDe(h).flatMap(([id]) => (id === MALADIE ? [id] : []))), 'la rangée tirée joue sur chaque voyageur').toEqual(effectif.map(() => [MALADIE]));
    expect(leFait(o, 'arrivee'), 'une seule arrivée').toHaveLength(1);
    expect([premier, second], 'l’écran de chaque tour').toEqual([...TENUE[porteur]]);
  }, 120_000);

  it.each(PORTEURS)('%s : à son lieu, un seul de ses voyageurs joue l’arrivée de son profil de voyage (EDOC 055 l.15, MyEdO/game#4155)', (porteur) => {
    const { o, c } = enMarche(porteur, A_L_ARRIVEE);
    const malades = () => effectifDeLaCompagnie(o.partie.etat() as Jeu, c).filter((h) => maladiesDe(h).some(([id]) => id === MALADIE)).length;
    ecranDuTour(o);
    expect(malades(), 'en route, rien').toBe(0);
    if (porteur === 'detache-absent-puis-revenu') revenir(o);
    ecranDuTour(o);
    expect([trajetDe(o, c), malades()]).toEqual([undefined, 1]);
  }, 120_000);

  it.each(PORTEURS)('%s : la rangée qui ajoute une Étape allonge son trajet d’autant, et sa branche `pourSoi` touche chacun de ses voyageurs (Lustria 83 l.114-127)', (porteur) => {
    const { o, c } = enMarche(porteur, AU_DETOUR);
    const relevees = espionnerLesEtapes(o);
    ecranDuTour(o);
    const fins = indexDes(relevees, 'etapeFinDEtape');
    expect(fins, 'le tour finit pile au seuil de l’Étape suivante : aucune fin d’Étape ne se rejoue').toEqual([...new Set(fins)]);
    expect(o.partie.etat().pendingCascade, 'le tour rend la main').toBeNull();
    const { etapes, etapesOuvertes, heures, depart, arrivee } = trajetDe(o, c)!;
    expect(etapesOuvertes, 'prémisse : une Étape ouverte').toBeGreaterThan(0);
    expect({ etapes, heures, minutes: arrivee - depart }, 'deux Étapes d’une demi-heure, et une de plus par Étape ouverte')
      .toEqual({ etapes: 2 + etapesOuvertes!, heures: etapes! / 2, minutes: etapes! * 30 });
    const effectif = effectifDeLaCompagnie(o.partie.etat() as Jeu, c);
    expect(effectif.map((h) => maladiesDe(h).flatMap(([id]) => (id === MALADIE ? [id] : []))), 'la branche de chacun jouée sur lui').toEqual(effectif.map(() => [MALADIE]));
  }, 120_000);

  it.each(PORTEURS)('%s : la rangée des vivres gâtés posée, chaque Étape finit par un Test de Faim de chaque voyageur au sac vide (Lustria 83 l.119)', (porteur) => {
    const { o, c } = enMarche(porteur, AUX_VIVRES);
    const effectif = () => effectifDeLaCompagnie(o.partie.etat() as Jeu, c);
    const relevees = espionnerLesEtapes(o, () => effectif().filter((h) => !rationCount(h)).map((h) => h.id));
    ecranDuTour(o);
    expect(trajetDe(o, c)?.vivresGates).toBe(true);
    ecranDuTour(o);
    expect(trajetDe(o, c), 'arrivée au second tour').toBeUndefined();
    const affames = relevees.filter((r) => r.kind === 'etapeFinDEtape').map((r) => r.releve);
    expect(affames.length, 'prémisse : une fin par Étape').toBe(2);
    expect(affames.flat(), 'prémisse : des sacs vides').not.toHaveLength(0);
    expect(relevees.filter((r) => r.kind === 'faim').map((r) => r.participants), 'chaque Étape, la dernière comprise').toEqual(affames.filter((ids) => ids.length));
  }, 120_000);

  it.each(PORTEURS)('%s : l’Étape ouverte de son trajet se lit aux Conditions, sa saison et l’issue de ses Activités (EDOC 052 l.43 ; Lustria 83 l.72)', (porteur) => {
    const { o, c } = enMarche(porteur);
    resoudreLeTour(o);
    expect(trajetDe(o, c)?.stage?.index, 'prémisse : une Étape ouverte').toBe(0);
    const lues = () => [{ kind: 'etapeEnSaisonFroide' }, { kind: 'issueDEtape', issue: 'abri' }].map((cond) => evalCondition(cond as Condition, conditionCtxDe(o.partie.etat() as Jeu, c), cat(o)));
    expect(lues()).toEqual([true, false]);
    const tourDeCampagne = structuredClone(o.partie.etat().tourDeCampagne!);
    tourDeCampagne.trajets[c]!.stage!.results.push({ activityId: 'abri', actorId: 'x', success: true, sl: 1, ops: [], extenue: false, stageOutcome: 'abri' } as never);
    expect(evalCondition({ kind: 'issueDEtape', issue: 'abri' }, conditionCtxDe({ ...(o.partie.etat() as Jeu), tourDeCampagne }, c), cat(o))).toBe(true);
  }, 120_000);

  it.each(PORTEURS)('%s : la surface de la chaîne suit la tenue de sa compagnie', (porteur) => {
    const { o, c } = enMarche(porteur);
    try {
      resoudreLeTour(o);
      const get = () => noyauDe(o.partie);
      const km = kmDeLaRoute(get().worldMap, get().worldMap!.routes.find((r) => r.id === trajetDe(o, c)!.route)!);
      const etapes = etapesDuJour(get, { compagnie: c }, km);
      expect(etapes.length, 'prémisse : une Étape à ouvrir').toBeGreaterThan(0);
      expect(surfaceDesEtapes(get, etapes)).toBe(TENUE[porteur][0] ? 'M' : 'I');
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la reprise après une Étape muette ne lève pas : la première Étape jouée sans écran, siège absent, la suite à l’écran au retour du siège', () => {
    const { o, c } = enMarche('detache-absent-puis-revenu');
    const relevees = espionnerLesEtapes(o);
    expect(ecranDuTour(o), 'siège absent : la première Étape muette').toBe(false);
    expect(trajetDe(o, c)?.stage?.index, 'la première Étape jouée').toBe(0);
    const muettes = relevees.length;
    revenir(o);
    let ecran: boolean | undefined;
    expect(() => { ecran = ecranDuTour(o); }).not.toThrow();
    expect(ecran, 'siège revenu : la suite à l’écran').toBe(true);
    expect(relevees.slice(muettes).filter((r) => r.kind === 'etape-meteo' || r.kind === 'etapeFinDEtape').map((r) => [r.kind, Number(r.meta.etape)]))
      .toEqual([['etapeFinDEtape', 0], ['etape-meteo', 1], ['etapeFinDEtape', 1]]);
  }, 120_000);
});

describe('l’Étape s’ouvre à la minute de son seuil, une fois, et finit avant l’arrivée (MyEdO/game#7127)', () => {
  it('l’Étape 2 s’ouvre à la première minute passé son seuil ; la save rouverte au milieu n’ouvre aucune Étape deux fois', () => {
    const o = defricheursEnMarche();
    resoudreLeTour(o);
    const { depart, arrivee, etapesOuvertes } = trajetDe(o, 'compagnie-1')!;
    expect(etapesOuvertes, 'au premier tour, la première Étape').toBe(1);
    const r = rouverte(o, JEU, (data) => data);
    const relevees = espionnerLesEtapes(r);
    resoudreLeTour(r);
    const seuil = depart + Math.floor((arrivee - depart) / 2) + 1;
    expect(relevees.filter((x) => x.kind === 'etape-meteo').map((x) => [Number(x.meta.etape), x.minute]), 'la seconde Étape, une fois, à la minute de son seuil').toEqual([[1, seuil]]);
    expect(indexDes(relevees, 'etapeFinDEtape')).toEqual([0, 1]);
  }, 120_000);

  it('l’Exposition de la dernière Étape précède le fait `arrivee` et la visite, une fois', () => {
    const o = defricheursEnMarche();
    const relevees = espionnerLesEtapes(o);
    resoudreLeTour(o);
    resoudreLeTour(o);
    const expositions = relevees.filter((r) => r.kind === 'etapeExposition');
    expect(expositions.map((r) => r.participants), 'une Exposition par Étape, chacune de la compagnie').toEqual([['d1', 'r1'], ['d1', 'r1']]);
    const derniere = expositions[1];
    expect({ arrivee: derniere.faits.includes('arrivee'), affaires: derniere.affaires }, 'avant l’arrivée et la visite').toEqual({ arrivee: false, affaires: 0 });
    expect(leFait(o, 'arrivee'), 'une seule arrivée').toHaveLength(1);
    expect(o.partie.etat().tourDeCampagne!.rencontres, 'la visite attend, après').toHaveLength(1);
  }, 120_000);

  it('un seul fait `arrivee`, après la dernière Exposition : l’ouvreur ne rejoue pas l’Étape d’un trajet arrivé', () => {
    const o = defricheursEnMarche();
    const relevees = espionnerLesEtapes(o);
    resoudreLeTour(o);
    resoudreLeTour(o);
    const arrivees = leFait(o, 'arrivee');
    expect(arrivees).toHaveLength(1);
    const apres = relevees.filter((r) => r.faits.includes('arrivee')).map((r) => r.kind);
    expect(apres.filter((k) => k === 'etape-meteo' || k === 'etapeFinDEtape' || k === 'etapeExposition'), 'aucune Étape après l’arrivée').toEqual([]);
  }, 120_000);
});

it('une compagnie morte tout entière en route avant son Test au départ finit son trajet sans le jouer, le tour rendu (MyEdO/game#7770)', () => {
  const { o, c } = enMarche('ia-seule', A_L_ORIENTATION);
  resoudreLeTour(o);
  const ids = effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id);
  const r = rouverte(o, JEU, (data) => {
    const { etapesOuvertes: _ouvertes, stage: _enCours, ...trajet } = data.tourDeCampagne!.trajets[c]!;
    const auDepart = { ...data, tourDeCampagne: { ...data.tourDeCampagne!, trajets: { ...data.tourDeCampagne!.trajets, [c]: trajet } } };
    return ids.reduce((d, id) => avecLeHeros(d, id, (h) => ({ ...h, dead: true })), auDepart as SaveGame['data']);
  });
  const relevees = espionnerLesEtapes(r);
  resoudreLeTour(r);
  expect(relevees.filter((x) => x.kind === 'etapeOrientation'), 'le Test au départ, une fois').toHaveLength(1);
  expect(trajetDe(r, c), 'le trajet fini').toBeUndefined();
}, 120_000);

/** Les Défricheurs en marche, `r1` détaché auprès d'eux. */
function defricheursEnMarche(profil = AU_TIRAGE): PartieAuGroupe {
  const o = lancerAuxEtapes(profil);
  defricheurs(o);
  return o;
}

describe('la chaîne d’Étape sert les voyageurs du trajet (MyEdO/game#7127)', () => {
  it('le détaché posté à l’Approvisionnement reçoit ses rations au bilan', () => {
    const o = defricheursEnMarche();
    const r = rouverte(o, JEU, (data) => avecLeHeros(data, 'r1', (h) => ({
      ...h, travelRole: { activityId: 'approvisionnement' }, skills: [...(h.skills ?? []), { id: 'survie-en-exterieur', advances: 90 } as never],
    })));
    const rations = (s: Jeu) => effectifDeLaCompagnie(s, 'compagnie-1').map((h) => [h.id, (h.items ?? []).filter((i) => i.trappingId === 'ration').length]);
    const avant = rations(r.partie.etat() as Jeu);
    const relevees = espionnerLesEtapes(r, rations);
    resoudreLeTour(r);
    const bilan = relevees.find((x) => x.kind === 'etapeBilan');
    expect(bilan, 'le bilan de la première Étape').toBeDefined();
    const recues = (bilan!.releve as [string, number][]).reduce((n, [, k]) => n + k, 0) - avant.reduce((n, [, k]) => n + (k as number), 0);
    expect(recues, 'les rations du fourrage de r1, données aux voyageurs').toBeGreaterThan(0);
  }, 120_000);

  it('le fourrage de l’Étape échappe aux vivres gâtés, et ceux qu’il ravitaille au Test de Faim de l’Étape ; le rationnement n’en dispense pas (Lustria 83 l.119)', () => {
    const EMPORTEE = 'ration-du-depart';
    const o = defricheursEnMarche(AUX_VIVRES);
    const r = rouverte(o, JEU, (data) => avecLeHeros(data, 'r1', (h) => ({
      ...h, items: [...(h.items ?? []), objetDeTest('ration', { uid: EMPORTEE })],
      activeEffects: [...(h.activeEffects ?? []), { label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: {} }],
      travelRole: { activityId: 'approvisionnement' }, skills: [...(h.skills ?? []), { id: 'survie-en-exterieur', advances: 90 } as never],
    })));
    onTestFinished(() => r.partie.fermer());
    resoudreLeTour(r);
    const { ravitailles } = trajetDe(r, 'compagnie-1')!.stage!;
    const effectif = effectifDeLaCompagnie(r.partie.etat() as Jeu, 'compagnie-1');
    expect(Object.keys(ravitailles), 'prémisse : le fourrage ravitaille').not.toHaveLength(0);
    const restantes = effectif.flatMap(rationsDuSac);
    expect(restantes, 'la ration du départ se perd').not.toContain(EMPORTEE);
    expect(restantes, 'celles du fourrage restent').toEqual(expect.arrayContaining(Object.values(ravitailles).flat()));
    const testes = epreuvesDeFaimDeLEtape(() => r.partie.etat() as never, { compagnie: 'compagnie-1' as never }).flatMap((e) => (e.participants ?? []).map((p) => p.id));
    expect(testes).toEqual(effectif.filter((h) => !ravitailles[h.id] && !rationCount(h)).map((h) => h.id));
  }, 120_000);

  it.each([['vide', false], ['non vide', true]] as const)('la Rencontre de l’Étape tire une fois sur la table des maux, sur chaque porteur de la compagnie, la compagnie du groupe %s', (_, garnie) => {
    const o = defricheursEnMarche();
    if (garnie) {
      o.partie.etat().recruterLeHeros(engage('g1'));
      o.partie.etat().ouvrirLeLieu();
    }
    const relevees = espionnerLesEtapes(o);
    resoudreLeTour(o);
    expect(relevees.filter((r) => r.kind === 'rencontreDeVoyage'), 'la Rencontre de la première Étape').toHaveLength(1);
    const s = o.partie.etat() as Jeu;
    const malades = [...effectifDeLaCompagnie(s, 'compagnie-1'), ...s.party].map((h) => [h.id, maladiesDe(h).map(([id]) => id)]);
    expect(malades).toEqual([['d1', [MALADIE]], ['r1', [MALADIE]], ...(garnie ? [['g1', []]] : [])]);
  }, 120_000);

  it('le choix de table va au détaché ; le membre de l’IA tient son rôle inféré, ses jets silencieux', () => {
    const o = defricheursEnMarche(AU_CHOIX);
    const relevees = espionnerLesEtapes(o);
    resoudreLeTour(o);
    const s = o.partie.etat() as Jeu;
    expect(relevees.filter((r) => r.kind === 'rencontreDeVoyageAuChoix').map((r) => r.actorId), 'le choix, au détaché').toEqual(['r1']);
    expect(Object.keys(trajetDe(o, 'compagnie-1')!.postes ?? {}).sort(), 'chaque voyageur tient un poste').toEqual(['d1', 'r1']);
    const [d1] = effectifDeLaCompagnie(s, 'compagnie-1');
    expect([d1.id, jetSurfaced(s, d1)], 'les jets de d1 restent silencieux').toEqual(['d1', false]);
  }, 120_000);

  it('un réserviste logé de la compagnie du groupe ne reçoit aucune Étape', () => {
    const o = lancerAuxEtapes();
    o.partie.etat().recruterLeHeros(engage('g1'));
    o.partie.etat().recruterLeHeros(engage('r2'));
    o.partie.etat().mettreEnReserve('r2');
    const c = o.partie.etat().compagnieDuGroupe;
    const r = rouverte(o, JEU, (data) => ({
      ...data,
      compagnies: data.compagnies!.map((x) => (x.id === c ? { ...x, reserve: x.reserve.map((m) => ({ ...m, lieu: { noeud: { lieu: COMPTOIR }, depuis: data.gameTime } })) } : x)),
    }));
    try {
      r.partie.etat().ouvrirLeLieu();
      ordonnerLaMarche(r, c);
      resoudreLeTour(r);
      const trajet = trajetDe(r, c)!;
      expect({ postes: Object.keys(trajet.postes ?? {}), vivants: trajet.stage?.livingIds }, 'g1 seul marche').toEqual({ postes: ['g1'], vivants: ['g1'] });
      expect(compagnieParId(r.partie.etat(), c)!.reserve.map((m) => [m.heros.id, m.lieu?.noeud.lieu]), 'r2 reste logé').toEqual([['r2', COMPTOIR]]);
    } finally {
      r.partie.fermer();
    }
  }, 120_000);
});

describe('les bêtes des voyageurs (MyEdO/game#7127)', () => {
  it('la bête d’un détaché est comptée aux maladies d’arrivée, et sa maladie se relit après sauvegarde', () => {
    const o = defricheursEnMarche();
    const r = rouverte(o, JEU, (data) => ({ ...data, possessions: [...data.possessions, bete('mule', 'r1')] }));
    const relevees = espionnerLesEtapes(r);
    resoudreLeTour(r);
    expect(maladieDeLaBete(r.partie.etat() as Jeu, 'mule'), 'la mule contracte la maladie en route').toEqual([[MALADIE, 'incubation']]);
    resoudreLeTour(r);
    expect(relevees.length, 'prémisse : les Étapes jouées').toBeGreaterThan(0);
    const declaree = maladieDeLaBete(r.partie.etat() as Jeu, 'mule');
    expect(declaree.map(([id]) => id), 'déclarée à l’arrivée').toEqual([MALADIE]);
    expect(declaree[0][1], 'hors incubation').not.toBe('incubation');
    const relue = lireSave(JSON.stringify(snapshotSave(r.partie.etat(), '2026-12-17T00:00:00.000Z')), null);
    if (typeof relue === 'string') throw new Error(`save refusée : ${relue}`);
    const p = relue.data.possessions.find((x) => x.uid === 'mule');
    expect(maladiesDe(p?.nature === 'bete' ? p.corps : undefined), 'relue').toEqual(declaree);
  }, 120_000);

  it('sous un temps qui l’effraie, la bête en selle d’un détaché s’enfuit du trajet de sa compagnie, et la fuite se relit après sauvegarde (Lustria 83 l.56)', () => {
    const o = defricheursEnMarche();
    const monture = { uid: 'm1', ownerId: 'r1', nature: 'bete', ref: { id: BETE_DE_FIXTURE }, learnedTraits: ['dresse-monture'], location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession;
    const r = rouverte(o, JEU, (data) => ({ ...data, possessions: [...data.possessions, monture] }));
    resoudreLeTour(r);
    const enFuite = { possessionUid: 'm1', cause: { category: 'weatherConditions', id: 'pluie' } };
    expect([trajetDe(r, 'compagnie-1')?.montureEnFuite, r.partie.etat().travelPlan]).toEqual([enFuite, null]);
    const relue = lireSave(JSON.stringify(snapshotSave(r.partie.etat(), '2026-12-17T00:00:00.000Z')), null);
    if (typeof relue === 'string') throw new Error(`save refusée : ${relue}`);
    expect(relue.data.tourDeCampagne?.trajets['compagnie-1']?.montureEnFuite, 'relue').toEqual(enFuite);
  }, 120_000);

  it('hors tour, aucune bête d’un réserviste du groupe, logé ou non, n’entre au repos ni à l’entretien', () => {
    const heros = (id: string) => combattantDeTest({ id, camp: 'groupe', label: id });
    const banc = ouvrirLeBanc({ etat: { party: [heros('h1')], possessions: [bete('mule', 'h1'), bete('ane', 'r2'), bete('bouc', 'r3')] as never } });
    banc.setState((s: Jeu) => ({
      compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe
        ? { ...c, reserve: [{ heros: heros('r2'), lieu: { noeud: { lieu: COMPTOIR }, depuis: 0 } }, { heros: heros('r3'), lieu: null }] }
        : c)),
    }) as never);
    const s = banc.getState();
    expect({ repos: betesHorsRencontre(s).map((b) => b.id), entretien: betesALEntretien(s).map((b) => b.id) }).toEqual({ repos: ['mule'], entretien: ['mule'] });
  });
});

describe('la save de l’état d’Étape (MyEdO/game#7127)', () => {
  it('une save dont un trajet ouvre plus d’Étapes qu’il n’en compte, ou dont l’Étape en cours n’est pas ouverte, ou poste un inconnu, est refusée', () => {
    const o = defricheursEnMarche();
    try {
      resoudreLeTour(o);
      const save = snapshotSave(o.partie.etat(), '2026-12-17T00:00:00.000Z');
      const trajet = save.data.tourDeCampagne!.trajets['compagnie-1']!;
      const avec = (changer: object) => JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...save.data.tourDeCampagne!, trajets: { 'compagnie-1': { ...trajet, ...changer } } } } });
      expect(typeof lireSave(avec({}), null), 'la même save').toBe('object');
      expect(lireSave(avec({ etapesOuvertes: 3 }), null), 'trois ouvertes sur deux').toBe('sceneInvalide');
      expect(lireSave(avec({ stage: { ...trajet.stage!, index: 1 } }), null), 'l’Étape en cours non ouverte').toBe('sceneInvalide');
      expect(lireSave(avec({ postes: { ...trajet.postes, inconnu: { activityId: 'approvisionnement' } } }), null), 'un poste hors de l’effectif').toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  }, 120_000);
});

describe('le camp d’une compagnie de l’IA seule (MyEdO/game#7138)', () => {
  it('le campeur qui réussit rend ses Blessures au blessé, d’office, au journal ; le tour continue', () => {
    const o = lancerAuxEtapes();
    const c = defricheurs(o, false);
    const r = rouverte(o, JEU, (data) => avecLeHeros(data, 'd1', (h) => ({
      ...h, travelRole: { activityId: 'monter-camp' }, wounds: { ...h.wounds, current: 3 }, skills: [...(h.skills ?? []), { id: 'survie-en-exterieur', advances: 90 } as never],
    })));
    const blessures = (x: Jeu) => effectifDeLaCompagnie(x, c)[0].wounds.current;
    const relevees = espionnerLesEtapes(r, blessures);
    const avant = r.partie.etat().journal.length;
    resoudreAuSiege(r);
    const s = r.partie.etat() as Jeu;
    expect({ sequence: s.pendingCascade, tour: s.tourDeCampagne?.numero }, 'aucune étape parquée, le tour suivant ouvert').toEqual({ sequence: null, tour: 2 });
    const camp = relevees.filter((x) => x.kind === 'etapePosteCamp');
    expect(camp.length, 'prémisse : le campeur réussit, son camp se joue').toBeGreaterThan(0);
    expect(camp[0].releve, 'le premier DR rend des Blessures à d1').toBeGreaterThan(3);
    expect(s.journal.slice(avant).some((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.cible === 'd1'), 'au journal').toBe(true);
  }, 120_000);
});

describe('le seuil d’une Étape au plus près de l’arrondi (EDOC 048 l.9)', () => {
  // À 4 km/h et 8 h par jour, les km faits au second seuil y dépassent 2·km/3 du seul arrondi, que l'aller-retour en Étapes efface.
  it.each([82, 85, 88])('une route de %i km en trois Étapes ouvre et clôt chacune une fois, puis la compagnie arrive', (km) => {
    const jeu = jeuAccompagne({ ...REGLAGE, duree: MINUTES_PER_DAY });
    const o = lancer(carteDesEtapes(AU_RESUME, km, 3), jeu, REGLES);
    const c = defricheurs(o, false);
    const relevees = espionnerLesEtapes(o);
    let n = 0;
    do resoudreLeTour(o); while (trajetDe(o, c) && ++n < 6);
    expect(trajetDe(o, c), 'arrivée').toBeUndefined();
    expect(indexDes(relevees, 'etapeFinDEtape')).toEqual([0, 1, 2]);
  }, 60_000);
});

describe('l’Étape qui résume ses journées (Lustria 83 l.17, l.76, l.119)', () => {
  /** Les Étapes d'une marche de six jours sans rations sous `profil`, `d1` portant les vivres `assures`, jouées jusqu'à
   *  l'arrivée par des tours d'un jour. */
  const marcheSansVivres = (profil: string, assures?: Combatant['activeEffects']) => {
    const jeu = jeuAccompagne({ ...REGLAGE, duree: MINUTES_PER_DAY });
    const depart = lancer(carteDesEtapes(profil, 200), jeu, REGLES);
    const c = defricheurs(depart, false);
    const o = rouverte(depart, jeu, (data) => avecLeHeros(data, 'd1', (h) => ({ ...h, activeEffects: [...(h.activeEffects ?? []), ...(assures ?? [])] })));
    const relevees = espionnerLesEtapes(o);
    let n = 0;
    do resoudreLeTour(o); while (trajetDe(o, c) && ++n < 12);
    expect(trajetDe(o, c), 'prémisse : la compagnie arrive').toBeUndefined();
    const fins = relevees.filter((r) => r.kind === 'etapeFinDEtape').map((r) => r.minute);
    const enRoute = (kind: string) => relevees.filter((r) => r.kind === kind && r.minute <= fins[fins.length - 1]).map((r) => r.minute);
    return { fins, camps: enRoute('campement'), faims: enRoute('faim') };
  };
  it('aucun Test de camp la nuit, et un Test de Faim à la fin de chaque Étape pour qui n’y a pas mangé', () => {
    const { fins, camps, faims } = marcheSansVivres(AU_RESUME);
    expect(fins, 'prémisse : deux Étapes').toHaveLength(2);
    expect({ camps, faims }).toEqual({ camps: [], faims: fins });
  }, 120_000);
  it('des vivres assurés pour une Étape la couvrent, pas la suivante (Lustria 88 l.68)', () => {
    const { fins, faims } = marcheSansVivres(AU_RESUME, [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: { etapes: 1 } }]);
    expect(faims).toEqual(fins.slice(1));
  }, 120_000);
  it('sans ce résumé, chaque nuit a son Test de camp et la Faim suit le rythme de ses jours', () => {
    const { fins, camps, faims } = marcheSansVivres(AU_JOUR);
    expect(camps.length).toBeGreaterThan(fins.length);
    expect(faims).not.toEqual(fins);
  }, 120_000);
});
