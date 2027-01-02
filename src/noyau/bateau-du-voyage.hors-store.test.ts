/**
 * LE BATEAU D'UNE COMPAGNIE SUR LA RIVIÈRE (MyEdO/game#6516) ET EN MER (MyEdO/game#8024) : à quai, il s'offre comme un mode de la route, sans prix ; il compte les
 * Étapes à son Mouvement et à sa voile, porte la compagnie, l'attend où elle arrive, prend les Dégâts et les avaries, coule, et se répare
 * en route. Lustria 83 l.15-16, l.96, l.131-158 ; Lustria 86 l.72 ; Lustria 88 l.35.
 *
 * Carte et scènes CONSTRUITES, banc de l'expédition (`bancDeLExpedition.testkit.ts`) ; bateaux, tables et profil de voyage de fixture.
 */
import { laisserPartirLeHeros } from './compositionDuGroupe';
import { travelActivitySpec } from '../engine/equipageDEtape';
import { evalCondition } from '../engine/conditionsDuFlux';
import { describe, expect, it } from 'vitest';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { resolution } from '../engine/resolution.testkit';
import type { Possession } from '../engine/possession';
import type { Condition } from '../engine/flowCore';
import { activitesDeVoyage } from '../engine/postesDEtape';
import { issue } from '../engine/tests.testkit';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from '../hote/tour';
import { espionnerLesEtapes, jeuAccompagne, lancer, poserLeBancDeLExpedition, resoudreLeTour, rouverte } from '../bancDeLExpedition.testkit';
import { bateauArrete, bateauDeLaCompagnie, passifsDuBateau, refusDeNaviguer, repareEnRoute, type BateauPossede } from './bateauDuVoyage';
import { membreParId } from './compagnies';
import { appliquerIssueActivite } from './activityIssue';
import { ouvrirLeBanc } from './banc.testkit';
import { refusDArmer } from './navireDeCampagne';
import { millesDeCroisiere } from './voyageEnMer/traversee';
import { conditionCtxDe } from './bourseFlow';
import { trajetsDepuis } from './carteEnVue';
import { departEnVue } from './preparerLeDepart';
import { departVers } from './tourDeCampagne/gestes';
import { engage } from './creation/engagement.testkit';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { COMPTOIR, RANGEES, ROUTE, RUINES, carteAuSite } from './sites.testkit';
import { poserSous, REGLAGE } from './tourDeCampagne.testkit';
import { placeById, type WorldMap } from './worldMap';
import { lireSave, snapshotSave } from './persistance/save';

const VIDE = catalogueDeTest({});
const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 31 };
const [CALME, CHOC, AVARIE, DEBRIS, NAUFRAGE] = ['calme-du-fleuve', 'choc-du-fleuve', 'avarie-du-fleuve', 'debris-du-fleuve', 'naufrage-du-fleuve'].map((id) => idDeFixtureSousCatalogue('table', id, undefined, VIDE));
const [AU_CALME, AU_CHOC, A_L_AVARIE, AUX_DEBRIS, SANS_CHARPENTIER, AU_NAUFRAGE] = ['fleuve-calme', 'fleuve-au-choc', 'fleuve-a-l-avarie', 'fleuve-aux-debris', 'fleuve-sans-charpentier', 'fleuve-au-naufrage'].map((id) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE));
const [COQUE, AVARIES] = ['reparer-la-coque-de-fixture', 'reparer-les-avaries-de-fixture'].map((id) => idDeFixtureSousCatalogue('activity', id, undefined, VIDE));
const REGION = regionDeTest('region-du-fleuve');
const [CANOT, VOILIER, GALERE, NEF] = ['canot-de-fixture', 'voilier-de-fixture', 'galere-de-fixture', 'nef-de-fixture'];

const bateau = (id: string, manoeuvre: number, propulsions: readonly { propulsion: { id: string }; m: number; crew: number; spec?: string }[]) => ({
  id, type: 'vehicles', label: id, source, enc: 1, voies: [{ voie: { id: 'fluvial' } }], hull: { char: { endurance: 30, B: 10 }, bodyShape: 'vehicule' },
  manoeuvre, ship: { crew: 2, longueurM: 5, capacity: 20, traits: [] }, propulsions,
});
const rames = (m: number, crew: number) => ({ propulsion: { id: 'avirons' }, m, crew });

/** Une table de rivière de fixture à la seule rangée `op`, `fois` fois au bateau de la compagnie. */
const table = (id: string, op?: object, fois = 1) => ({
  type: 'tables', kind: 'tiree', id, label: id, source, die: { n: 1, sides: 10 }, nature: 'rencontre', lieu: { id: 'riviere' }, stake: { key: { dataset: 'voyage', kind: 'etape-rencontre' } },
  entries: [{ id: `${id}-rangee`, label: id, min: 1, max: 10, ops: [], ...(op ? { consequence: { kind: 'repeter', fois, faire: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [op] } } } } : {}) }],
});
const profil = (id: string, tableDuFleuve: string, activites: readonly string[] = [COQUE, AVARIES]) => ({
  type: 'profils-de-voyage', id, label: id, source, saisons: saisonSchema.options, kmParEtape: 50, tablesDEtape: [tableDuFleuve], agresseurs: { id: 'agresseurs-des-routes' }, milieuxDesRoutes: ['route'],
  activites,
  modificateurs: [
    { when: { kind: 'mouvementDuGroupe', op: '<=', value: 3 }, effet: { ajoute: 1 } },
    { when: { kind: 'all', of: [{ kind: 'bateau' }, { kind: 'not', of: { kind: 'bateau', voile: true } }] }, effet: { ajoute: 1 } },
  ],
});

const reparation = (id: string, repare: 'coque' | 'avaries', ...reussite: GameOp[]) => ({
  id, type: 'activities', label: id, icon: 'voyage/reparer', contexts: ['voyage'], source, resolution: resolution({ characteristic: 'force', difficulty: 'intermediaire' }, [{ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: reussite } }]), repare,
});

const COUP = { op: 'wounds', amount: 40, ignoreTB: true, ignoreAP: true, min: 1 };
/** La rangée qui coule le bateau, puis demande un Test à chaque voyageur. */
const [rangeeDuNaufrage] = table(NAUFRAGE, COUP).entries;
const naufrage = { ...table(NAUFRAGE), entries: [{ ...rangeeDuNaufrage, consequence: { kind: 'sequence', etapes: [rangeeDuNaufrage.consequence, {
  kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', chacun: 'pourSoi', stake: { key: { dataset: 'voyage', kind: 'etape-rencontre' } } }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] },
}] } }] };

poserLeDataset('activities', (livre) => [...livre, reparation(COQUE, 'coque', { op: 'heal', amount: 4 }), reparation(AVARIES, 'avaries', { op: 'removeCondition', id: { id: 'gouvernail-brise' } }, { op: 'removeCondition', id: { id: 'greement-arrache' } })] as typeof livre);
poserLeBancDeLExpedition({
  'vehicles.json': [
    bateau(CANOT, 2, [rames(3, 1)]),
    bateau(VOILIER, 0, [{ propulsion: { id: 'voile' }, m: 4, crew: 1, spec: 'esquif' }, rames(3, 1)]),
    bateau(GALERE, 0, [rames(4, 6)]),
    { ...bateau(NEF, 0, [{ propulsion: { id: 'voile' }, m: 4, crew: 1, spec: 'drakkar' }, rames(6, 5)]), voies: [{ voie: { id: 'maritime' } }] },
  ],
  'tables.json': [table(CALME), table(CHOC, COUP), naufrage, table(AVARIE, { op: 'condition', id: { id: 'gouvernail-brise' }, value: 1 }),
    table(DEBRIS, { op: 'wounds', amount: 5, ignoreTB: false, ignoreAP: true, min: 1 }, 2)],
  'profils-de-voyage.json': [profil(AU_CALME, CALME), profil(AU_CHOC, CHOC), profil(A_L_AVARIE, AVARIE), profil(AUX_DEBRIS, DEBRIS), profil(SANS_CHARPENTIER, CALME, [COQUE]), profil(AU_NAUFRAGE, NAUFRAGE)],
});

/** Le tour d'une demi-heure, que la descente d'une Étape traverse. */
const JEU = jeuAccompagne({ ...REGLAGE, duree: 30 });

/** La route du comptoir aux ruines faite sur la rivière, à pied sinon, dans la région au profil `profilDuFleuve`. */
function carteDuFleuve(profilDuFleuve: string, habitees = false, modes?: readonly string[]): WorldMap {
  const carte = carteAuSite({ rangee: RANGEES.profanee }, 1);
  return {
    ...carte,
    places: carte.places.map((p) => (habitees && p.id === RUINES ? { ...p, site: undefined, taille: 1 } : p)),
    regions: [{ id: REGION, label: 'Le fleuve', profilDeVoyage: { id: profilDuFleuve as never }, provenanceDuProfilDeVoyage: { maison: 'Banc du bateau.' } }],
    routes: carte.routes.map((r) => ({ ...r, km: 8, voie: { id: 'fluvial' as const }, sansCourant: true as const, provenances: { ...r.provenances, courant: { maison: 'Eau morte de fixture' } }, region: { id: REGION }, ...(modes ? { modes: [...modes] as never } : {}) })),
  };
}

const coqueDe = (vehicleId: string, uid: string, extra: Partial<BateauPossede> = {}): Possession =>
  ({ uid, nature: 'navire', vehicleId, ownerId: 'g1', location: { kind: 'au-lieu', ref: { lieu: COMPTOIR } }, items: [], jauges: {}, ...extra }) as Possession;

/** Le groupe `g1` au comptoir, ses bateaux `siens` à quai. */
function aQuai(siens: readonly Possession[], profilDuFleuve = AU_CALME, habitees = false, modes?: readonly string[], regles: object = {}, jeu = JEU): { o: PartieAuGroupe; c: string } {
  return surLaCarte(carteDuFleuve(profilDuFleuve, habitees, modes), siens, regles, jeu);
}
/** Le même quai, la route du comptoir aux ruines faite en mer. */
function auPort(siens: readonly Possession[]): { o: PartieAuGroupe; c: string } {
  const carte = carteAuSite({ rangee: RANGEES.profanee }, 1);
  return surLaCarte({ ...carte, routes: carte.routes.map((r) => ({ ...r, km: 200, voie: { id: 'maritime' as const }, modes: ['mer'] as never })) }, siens);
}
function surLaCarte(carte: WorldMap, siens: readonly Possession[], regles: object = {}, jeu = JEU): { o: PartieAuGroupe; c: string } {
  const o = lancer(carte, jeu, { 'voyage-etapes': true, ...regles });
  o.partie.etat().recruterLeHeros(engage('g1'));
  const avec = rouverte(o, jeu, (data) => ({ ...data, possessions: [...(data.possessions ?? []), ...siens] as never }));
  avec.partie.etat().ouvrirLeLieu();
  return { o: avec, c: avec.partie.etat().compagnieDuGroupe };
}
const etat = (o: PartieAuGroupe) => o.partie.etat() as Jeu & CatalogueDeLaPartie;
const sien = (o: PartieAuGroupe, uid: string) => garanti(etat(o).possessions.find((p) => p.uid === uid), uid, 'bateau') as BateauPossede;
const partir = (o: PartieAuGroupe, c: string, mode: string, uid?: string) =>
  o.partie.envoyer({ type: 'ordonner', args: [c, { verbe: 'deplacer', route: ROUTE, vers: { lieu: RUINES }, mode, ...(uid ? { bateau: uid } : {}) }], siege: etat(o).net.mySeat } as never).issue;
const trajet = (o: PartieAuGroupe, c: string) => etat(o).tourDeCampagne!.trajets[c];
const modesOfferts = (o: PartieAuGroupe) => {
  const s = etat(o);
  return trajetsDepuis(s, s.worldMap!, garanti(placeById(s.worldMap!, COMPTOIR), COMPTOIR, 'comptoir')).flatMap((t) => t.modes);
};
/** La save de `o` se relit. */
const lisible = (o: PartieAuGroupe) => typeof lireSave(JSON.stringify(snapshotSave(etat(o), '2026-12-29T00:00:00.000Z')), null) !== 'string';
/** Une Condition lue de la compagnie `c`. */
const lue = (o: PartieAuGroupe, c: string, cond: Condition) => evalCondition(cond, conditionCtxDe(etat(o), c), catalogueDu(etat(o)));

describe('un bateau à quai est un mode de la route (Lustria 86 l.72 ; Lustria 88 l.35)', () => {
  it('il s’offre à sa compagnie, à elle et sans prix ; sans lui, la route ne se fait qu’à pied', () => {
    expect(modesOfferts(aQuai([]).o).map((m) => m.mode.id)).toEqual(['pied']);
    const offerts = modesOfferts(aQuai([coqueDe(CANOT, 'canot')]).o);
    expect(offerts.map((m) => [m.mode.id, m.aSoi, m.prix, m.refus])).toEqual([['pied', false, null, null], [CANOT, true, null, null]]);
  });

  it('là où la route vend un passage, le sien s’offre à côté de lui (Lustria 86 l.72)', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'canot')], AU_CALME, false, ['pied', CANOT]);
    expect(modesOfferts(o).map((m) => [m.mode.id, m.aSoi])).toEqual([['pied', false], [CANOT, false], [CANOT, true]]);
    partir(o, c, CANOT, 'canot');
    resoudreLeTour(o);
    expect(trajet(o, c)?.bateau).toBe('canot');
  });

  it('il ne part pas d’un autre lieu que celui où il attend, ni sans les bras qu’il lui faut', () => {
    expect(modesOfferts(aQuai([coqueDe(CANOT, 'canot', { location: { kind: 'au-lieu', ref: { lieu: RUINES } } } as never)]).o).map((m) => m.mode.id)).toEqual(['pied']);
    const { o, c } = aQuai([coqueDe(GALERE, 'galere')]);
    expect(refusDeNaviguer(etat(o), c, sien(o, 'galere'))).toEqual({ motif: 'equipageSousLeMinimum', n: 1, minimum: 6 });
    partir(o, c, GALERE, 'galere');
    expect([etat(o).refus?.raison, etat(o).tourDeCampagne!.ordres[c]]).toEqual([{ motif: 'equipageSousLeMinimum', n: 1, minimum: 6 }, undefined]);
  });

  it('les préparatifs du départ laissent choisir le sien, ferment de sa raison celui qui manque de bras, et partent sur le choisi (MyEdO/game#6516)', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'canot'), coqueDe(GALERE, 'galere')]);
    auSiege(o, 'ouvrirLesPreparatifs', [ROUTE, 'pied']);
    const voyage = () => garanti(departEnVue(etat(o)), ROUTE, 'départ en préparation').voyage;
    expect(voyage().modes.map((m) => [m.id, m.refus])).toEqual([['pied', null], [`${CANOT}/canot`, null], [`${GALERE}/galere`, { motif: 'equipageSousLeMinimum', n: 1, minimum: 6 }]]);
    expect(voyage().choisi?.id).toBe('pied');
    auSiege(o, 'fenetreChoisir', ['preparatifs', 'mode', `${CANOT}/canot`]);
    expect([voyage().choisi?.id, voyage().jusqua]).toEqual([`${CANOT}/canot`, null]);
    auSiege(o, 'fenetreValider', ['preparatifs']);
    resoudreLeTour(o);
    expect(trajet(o, c)?.bateau).toBe('canot');
  });
});

describe('les Étapes comptent le bateau (Lustria 83 l.15-16)', () => {
  it.each([[CANOT, 3, 'lent et sans voile : deux Étapes de plus'], [VOILIER, 1, 'à la voile, au Mouvement 4 : aucune']])('%s : %i Étape(s), %s', (vehicleId, etapes) => {
    const { o, c } = aQuai([coqueDe(vehicleId, 'b')]);
    expect(partir(o, c, vehicleId, 'b')).toBe('appliquee');
    resoudreLeTour(o);
    expect({ etapes: trajet(o, c)?.etapes, bateau: trajet(o, c)?.bateau, ou: sien(o, 'b').location.kind }).toEqual({ etapes, bateau: 'b', ou: 'avec-son-proprietaire' });
  });
});

/** Joue des tours jusqu'à l'arrivée de `c`. */
function arriver(o: PartieAuGroupe, c: string): void {
  for (let i = 0; i < 40 && (trajet(o, c) || i === 0); i += 1) resoudreLeTour(o);
  expect(trajet(o, c), 'prémisse : arrivée').toBeUndefined();
}

describe('le bateau attend où il a mené sa compagnie (Lustria 86 l.72)', () => {
  it('amarré aux ruines à l’arrivée, et la save de la descente se relit', () => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b')]);
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    const relue = rouverte(o, JEU, (data) => data);
    expect(trajet(relue, c)).toEqual(trajet(o, c));
    arriver(relue, c);
    expect(sien(relue, 'b').location).toEqual({ kind: 'au-lieu', ref: { lieu: RUINES } });
  });

  it('qui part à pied laisse à quai celui qu’il avait repris avec lui', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b', { location: { kind: 'avec-son-proprietaire' } } as never)]);
    partir(o, c, 'pied');
    resoudreLeTour(o);
    expect(sien(o, 'b').location).toEqual({ kind: 'au-lieu', ref: { lieu: COMPTOIR } });
  });

  it('son propriétaire parti en route, il reste à ceux qu’il porte', () => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b')]);
    etat(o).recruterLeHeros(engage('g2'));
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    const banc = ouvrirLeBanc({ catalogue: catalogueDu(etat(o)) });
    const { party, possessions, compagnies, tourDeCampagne, worldMap, detenus, gameTime } = etat(o);
    banc.setState({ party, possessions, compagnies, compagnieDuGroupe: c, tourDeCampagne, worldMap, detenus, gameTime });
    laisserPartirLeHeros(banc.getState, banc.setState, 'g1');
    expect(banc.getState().possessions.map((p) => [p.uid, p.ownerId])).toEqual([['b', 'g2']]);
  });

  it('une save dont la descente a perdu son bateau est refusée', () => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b')]);
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    expect(() => rouverte(o, JEU, (data) => ({ ...data, possessions: [] }))).toThrow('sceneInvalide');
  });
});

describe('la rivière abîme le bateau (Lustria 83 l.133-146)', () => {
  it('sans Blessure il coule : perdu, et la compagnie finit à pied, une Étape de plus', () => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b')], AU_CHOC);
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    expect(sien(o, 'b').destroyed).toBe(true);
    expect({ mode: trajet(o, c)?.mode, bateau: trajet(o, c)?.bateau, etapes: trajet(o, c)?.etapes }).toEqual({ mode: 'pied', bateau: undefined, etapes: 2 });
    arriver(o, c);
  });

  it('il coule sur une route sans chemin de terre : la compagnie suit la rive, et la save se relit', () => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b')], AU_CHOC, false, [CANOT]);
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    expect(trajet(o, c)?.mode, 'prémisse : naufrage en route').toBe('pied');
    expect(trajet(rouverte(o, JEU, (data) => data), c)).toEqual(trajet(o, c));
  });

  it('coulé par un dé d’office, il laisse une save lisible à l’appel même qui rend la main sur le Test suivant', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')], AU_NAUFRAGE, false, undefined, {}, jeuAccompagne({ ...REGLAGE, duree: 30, desDuMondeDOffice: true }));
    partir(o, c, CANOT, 'b');
    const file = [...o.jetons.programmes(auSiege(o, 'resoudreLeTour'))];
    const lues = [lisible(o)];
    while (file.length && !sien(o, 'b').destroyed) {
      file.push(...o.jetons.programmes(o.jetons.reprendre(file.shift()!.id)));
      lues.push(lisible(o));
    }
    expect([sien(o, 'b').destroyed, etat(o).pendingCascade?.participants !== undefined], 'prémisse : coulé, et un Test attend').toEqual([true, true]);
    expect(lues).not.toContain(false);
    expect(trajet(o, c)).toMatchObject({ mode: 'pied', etapes: 4 });
  });

  it('deux coups de la même rangée retranchent chacun le Bonus d’Endurance de la coque (Lustria 83 l.145)', () => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b')], AUX_DEBRIS);
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    expect(sien(o, 'b').wounds).toEqual({ current: 6, max: 10 });
  });

  it('un gouvernail brisé reste au bateau à quai, gêne ses Tests de Ramer et de Voile, et se lit aux Conditions', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')], A_L_AVARIE);
    partir(o, c, CANOT, 'b');
    arriver(o, c);
    expect(sien(o, 'b').conditions?.map((x) => x.id)).toEqual(['gouvernail-brise']);
    expect([lue(o, c, { kind: 'bateau', possede: true }), lue(o, c, { kind: 'bateau', abime: 'avaries' }), lue(o, c, { kind: 'bateau', abime: 'coque' })]).toEqual([true, true, false]);
    const passifs = passifsDuBateau(sien(o, 'b'), catalogueDu(etat(o))).map(({ op }) => (op.op === 'testMod' ? [op.amount, op.unite] : []));
    expect(passifs, 'la manœuvre en DR, puis l’avarie').toEqual([[2, 'dr'], [-30, undefined]]);
  });

  it('à quai, le bateau abîmé passe avant un neuf', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'neuf'), coqueDe(CANOT, 'abime', { wounds: { current: 3, max: 10 } })]);
    expect(bateauDeLaCompagnie(etat(o), c)?.uid).toBe('abime');
  });
});

describe('réparer le bateau en route (Lustria 83 l.96)', () => {
  it.each([[[], []], [['coque'], [COQUE]], [['avaries'], [AVARIES]], [['coque', 'avaries'], [COQUE, AVARIES]]] as const)('abîmé de %j : %j s’offrent', (abimes, offertes) => {
    const cat = catalogueDu(etat(aQuai([]).o));
    expect(activitesDeVoyage([{ activites: [COQUE, AVARIES] as never }], cat, undefined, abimes).map((a) => a.id)).toEqual(offertes);
  });

  it('la réussite soigne la coque ou retire l’avarie du bateau, pas du héros', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b', { wounds: { current: 3, max: 10 }, conditions: [{ id: 'gouvernail-brise', value: 1 }] as never })]);
    const cat = catalogueDu(etat(o));
    const { party, possessions, compagnies, tourDeCampagne, worldMap, detenus, gameTime } = etat(o);
    const banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({ party, possessions, compagnies, compagnieDuGroupe: c, tourDeCampagne, worldMap, detenus, gameTime });
    const hero = banc.getState().party[0];
    const avant = structuredClone(hero.wounds);
    for (const id of [COQUE, AVARIES]) {
      const def = garanti(activitesDeVoyage([{ activites: [id] as never }], cat, undefined, ['coque', 'avaries'])[0], id, 'Activité');
      appliquerIssueActivite(banc.getState, banc.setState, hero, def, garanti(travelActivitySpec(hero, def, {}, cat), id, 'pré-jet'), { roll: 10, target: 60, ...issue(5, true) });
    }
    const repare = garanti(banc.getState().possessions.find((p) => p.uid === 'b'), 'b', 'bateau') as BateauPossede;
    expect({ blessures: repare.wounds?.current, avaries: repare.conditions ?? [], heros: hero.wounds }).toEqual({ blessures: 7, avaries: [], heros: avant });
  });

  it.each([[false, { wounds: { current: 7, max: 10 }, avaries: [] }], [true, { wounds: { current: 3, max: 10 }, avaries: ['gouvernail-brise'] }]])('réparé en route, puis à quai d’un lieu habité (%s) : ce qui n’était réparé qu’en route est reperdu', (habite, attendu) => {
    const { o, c } = aQuai([coqueDe(VOILIER, 'b', { wounds: { current: 3, max: 10 }, conditions: [{ id: 'gouvernail-brise', value: 1 }] as never })], AU_CALME, habite);
    partir(o, c, VOILIER, 'b');
    resoudreLeTour(o);
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: 4 }, { op: 'removeCondition', id: { id: 'gouvernail-brise' } }] } } } as never);
    expect(sien(o, 'b')).toMatchObject({ wounds: { current: 7, max: 10 }, blessuresRafistolees: 4 });
    arriver(o, c);
    expect({ wounds: sien(o, 'b').wounds, avaries: (sien(o, 'b').conditions ?? []).map((x) => x.id) }).toEqual(attendu);
  });

  it('une avarie levée deux fois en route ne revient qu’une fois', () => {
    const b = coqueDe(VOILIER, 'b', { conditions: [{ id: 'gouvernail-brise', value: 1 }] as never }) as BateauPossede;
    const levee = repareEnRoute(b, { ...b, conditions: [] });
    const relevee = repareEnRoute({ ...levee, conditions: b.conditions }, { ...levee, conditions: [] });
    expect(relevee.avariesRafistolees?.map((x) => x.id)).toEqual(['gouvernail-brise']);
  });
});

describe('une avarie qui arrête le bateau (Lustria 83 l.139)', () => {
  const arrache = (extra: Partial<BateauPossede> = {}) => coqueDe(VOILIER, 'b', { conditions: [{ id: 'greement-arrache', value: 1 }], ...extra } as never);

  it('arrivé ainsi, il repart, et le réparer lui coûte une Étape, deux s’il échoue', () => {
    const { o, c } = aQuai([arrache()], AU_CALME);
    expect(refusDeNaviguer(etat(o), c, sien(o, 'b'))).toBeNull();
    partir(o, c, VOILIER, 'b');
    let etapes = 0;
    for (let i = 0; i < 90 && (i === 0 || trajet(o, c)); i += 1) { resoudreLeTour(o); etapes = Math.max(etapes, trajet(o, c)?.etapes ?? 0); }
    expect(trajet(o, c), 'il arrive').toBeUndefined();
    expect([2, 3], 'une seule Étape, neuf ; deux de perdues au plus').toContain(etapes);
    expect(sien(o, 'b').avariesRafistolees?.map((x) => x.id)).toEqual(['greement-arrache']);
  });

  /** Le voyage du canot dont le gréement lâche au premier tour, sous le profil `au` : le poste de chaque héros à chaque Étape ouverte ensuite. */
  function greementLacheEnRoute(au: Parameters<typeof aQuai>[1], habitees = false) {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')], au, habitees);
    partir(o, c, CANOT, 'b');
    resoudreLeTour(o);
    const avant = garanti(trajet(o, c)?.etapes, c, 'Étapes du trajet');
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'condition', id: { id: 'greement-arrache' }, value: 1 }] } } } as never);
    expect(bateauArrete(sien(o, 'b'), catalogueDu(etat(o))), 'prémisse : arrêté').toBe(true);
    const postes = espionnerLesEtapes(o, (s) => (s.tourDeCampagne?.trajets[c]?.stage?.results ?? []).map((x) => x.activityId));
    const etapes = new Set<number>();
    for (let i = 0; i < 60 && trajet(o, c); i += 1) { resoudreLeTour(o); etapes.add(trajet(o, c)?.etapes ?? 0); }
    return { o, c, avant, apres: Math.max(...etapes), reparations: postes.flatMap((x) => x.releve).filter((id) => id === AVARIES).length };
  }

  it('en route, l’Étape qui s’ouvre est perdue, et l’un des siens s’y met d’office', () => {
    const { avant, apres, reparations } = greementLacheEnRoute(AU_CALME);
    expect(apres).toBeGreaterThan(avant);
    expect(reparations).toBeGreaterThan(0);
  });

  it('sans personne qui sache la réparer, la compagnie perd une Étape à la bricoler ; au lieu habité, le gréement lâche de nouveau', () => {
    const { o, avant, apres, reparations } = greementLacheEnRoute(SANS_CHARPENTIER, true);
    expect([apres - avant, reparations]).toEqual([1, 0]);
    expect((sien(o, 'b').conditions ?? []).map((x) => x.id)).toEqual(['greement-arrache']);
  });
});

describe('un bateau perdu hors de l’eau', () => {
  const relue = (o: PartieAuGroupe) => rouverte(o, JEU, (data) => data);
  const jouer = (o: PartieAuGroupe, type: string, ...args: unknown[]) => expect(auSiege(o, type, args).issue).toBe('appliquee');
  const abandonner = (o: PartieAuGroupe, uid: string) => jouer(o, 'cederLaPossession', uid);

  /** La compagnie en route sur son canot, une rencontre en chemin l'arrête. */
  function arreteeEnChemin(tours = 1): { o: PartieAuGroupe; c: string } {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')], AU_CALME, false, [CANOT]);
    const ennemi = poserSous(o, 'Ennemis', ['e1'], COMPTOIR, null, undefined);
    partir(o, c, CANOT, 'b');
    for (let i = 0; i < tours; i++) resoudreLeTour(o);
    const arretee = rouverte(o, JEU, (data) => ({
      ...data,
      worldMap: { ...data.worldMap!, routes: data.worldMap!.routes.map((r) => ({ ...r, ambush: { scene: { id: 'scene-route' }, encounter: 'rencontre' } })) },
      tourDeCampagne: { ...data.tourDeCampagne!, rencontres: [{ camps: [[c], [ennemi]], route: ROUTE, minute: data.gameTime, fait: trajet(o, c)!.faitDuDepart }] },
    }) as never);
    return { o: arretee, c };
  }

  it('abandonné en route, il laisse la compagnie finir à pied, une Étape de plus, et la save se relit', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')], AU_CALME, false, [CANOT]);
    partir(o, c, CANOT, 'b');
    resoudreLeTour(o);
    const etapes = garanti(trajet(o, c)?.etapes, c, 'Étapes du trajet');
    abandonner(o, 'b');
    expect(trajet(o, c)).toMatchObject({ mode: 'pied', etapes: etapes + 1 });
    expect(trajet(o, c)?.bateau).toBeUndefined();
    const encore = relue(o);
    expect(trajet(encore, c)?.mode).toBe('pied');
    arriver(encore, c);
  });

  it('abandonné à quai, il emporte l’ordre de partir sur lui', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')]);
    partir(o, c, CANOT, 'b');
    expect(etat(o).tourDeCampagne!.ordres[c], 'prémisse : l’ordre donné').toBeDefined();
    abandonner(o, 'b');
    expect(etat(o).tourDeCampagne!.ordres[c]).toBeUndefined();
    expect(etat(relue(o)).tourDeCampagne!.ordres[c]).toBeUndefined();
  });

  it('abandonné pendant que le temps du tour s’écoule, il laisse une save lisible à chaque reprise', () => {
    const { o, c } = aQuai([coqueDe(CANOT, 'b')]);
    partir(o, c, CANOT, 'b');
    resoudreLeTour(o);
    const file = [...o.jetons.programmes(auSiege(o, 'resoudreLeTour'))];
    file.push(...o.jetons.programmes(o.jetons.reprendre(file.shift()!.id)));
    expect(file.length, 'prémisse : le temps s’écoule encore').toBeGreaterThan(0);
    file.push(...o.jetons.programmes(auSiege(o, 'cederLaPossession', ['b'])));
    const lues = [lisible(o)];
    while (file.length) {
      file.push(...o.jetons.programmes(o.jetons.reprendre(file.shift()!.id)));
      lues.push(lisible(o));
    }
    expect(lues).not.toContain(false);
    expect(trajet(o, c)).toMatchObject({ mode: 'pied', etapes: 4 });
  });

  it('abandonné en plein combat, il laisse la compagnie finir à pied, une Étape de plus', () => {
    const { o, c } = arreteeEnChemin();
    const etapes = garanti(trajet(o, c)?.etapes, c, 'Étapes du trajet');
    const derivee = ouvrirLaRencontre(o, JEU);
    abandonner(derivee, 'b');
    rendreLaRencontreJouee(o, derivee, 'victoire');
    expect(trajet(o, c)).toMatchObject({ mode: 'pied', etapes: etapes + 1 });
    expect(trajet(relue(o), c)?.bateau).toBeUndefined();
  });

  it('abandonné sur le chemin du retour, il retarde encore l’arrivée', () => {
    const { o, c } = arreteeEnChemin(4);
    const derivee = ouvrirLaRencontre(o, JEU);
    rendreLaRencontreJouee(o, derivee, 'defaite');
    const retour = garanti(trajet(o, c), c, 'trajet du retour');
    expect(retour.vers).toEqual({ lieu: COMPTOIR });
    abandonner(o, 'b');
    expect(trajet(o, c)!.arrivee).toBeGreaterThan(retour.arrivee);
  });

  it.each([['à quai', false], ['en route', true]])('emporté %s par son propriétaire à gages qu’on renvoie, il n’est plus ni à l’ordre ni au trajet', (_, enRoute) => {
    const depart = aQuai([coqueDe(CANOT, 'b', { ownerId: 'g2' })], AU_CALME, false, undefined, { 'solde-des-hommes-de-main': true });
    etat(depart.o).recruterLeHeros(engage('g2'));
    const { c } = depart;
    const o = rouverte(depart.o, JEU, (data) => ({ ...data, party: data.party.map((h) => (h.id === 'g2' ? { ...h, gages: { payeeJusqua: 1000 } } : h)) }) as never);
    etat(o).ouvrirLeLieu();
    partir(o, c, CANOT, 'b');
    if (enRoute) resoudreLeTour(o);
    expect(enRoute ? trajet(o, c)?.bateau : etat(o).tourDeCampagne!.ordres[c], 'prémisse : il compte sur le bateau').toBeDefined();
    jouer(o, 'renvoyerLeHeros', 'g2');
    expect(etat(o).possessions.some((p) => p.uid === 'b' && !p.destroyed && membreParId(etat(o), p.ownerId))).toBe(false);
    expect([etat(o).tourDeCampagne!.ordres[c], trajet(o, c)?.bateau]).toEqual([undefined, undefined]);
    relue(o);
  });
});

describe('un navire à soi en mer (MyEdO/game#8024 ; MDG 78 l.75)', () => {
  it('il s’offre sans prix sur une route de mer, pas un bateau de rivière ; lui ne va pas sur la rivière', () => {
    expect(modesOfferts(auPort([coqueDe(NEF, 'nef'), coqueDe(CANOT, 'canot')]).o).map((m) => [m.mode.id, m.aSoi, m.prix, m.refus]).filter(([, aSoi]) => aSoi)).toEqual([[NEF, true, null, null]]);
    expect(modesOfferts(aQuai([coqueDe(NEF, 'nef')]).o).map((m) => m.mode.id)).toEqual(['pied']);
  });

  it('le départ vers l’autre rive se fait sur lui, sans prix ; sans lui, il se refuse', () => {
    const vers = (siens: readonly Possession[]) => garanti(departVers(etat(auPort(siens).o), RUINES), RUINES, 'départ');
    expect(vers([coqueDe(NEF, 'nef')])).toMatchObject({ refus: null, prix: 0, bateau: NEF, geste: { args: [ROUTE, NEF, RUINES, { bateau: 'nef' }] } });
    expect([vers([]).bateau, vers([]).refus === null]).toEqual([null, false]);
  });

  it('il vogue jour et nuit au Mouvement que ses bras lui donnent, sans Étape, et attend où il arrive', () => {
    const { o, c } = auPort([coqueDe(NEF, 'nef')]);
    expect(partir(o, c, NEF, 'nef')).toBe('appliquee');
    resoudreLeTour(o);
    const t = garanti(trajet(o, c), c, 'trajet');
    const devis = (m: number) => Math.ceil((200 / millesDeCroisiere(m, false, catalogueDu(etat(o)))) * 24 * 60);
    expect({ H: t.H, etapes: t.etapes, bateau: t.bateau }).toEqual({ H: 24, etapes: undefined, bateau: 'nef' });
    expect(Math.abs(t.arrivee - t.depart - devis(4)), 'à la voile, cinq rameurs manquent').toBeLessThanOrEqual(1);
    expect(lisible(o)).toBe(true);
    const relue = rouverte(o, JEU, (data) => ({ ...data, tourDeCampagne: { ...data.tourDeCampagne!, trajets: { [c]: { ...t, arrivee: data.gameTime + 1 } } } }) as never);
    arriver(relue, c);
    expect(sien(relue, 'nef').location).toEqual({ kind: 'au-lieu', ref: { lieu: RUINES } });
  });

  it('coulé en mer, la compagnie rebrousse chemin sans lui, son voyage finit, et la save se relit', () => {
    const { o, c } = auPort([coqueDe(NEF, 'nef')]);
    partir(o, c, NEF, 'nef');
    resoudreLeTour(o);
    const [duVoyage, jouer] = ['voyage-planifie', (on: string, ops: readonly object[]) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on, ops } } } as never)] as const;
    jouer('groupe', [{ op: 'effetsDeclenches', effet: duVoyage, pourLaProchaineAventure: 'jusquALaFin', effects: [{ trigger: 'onFinDuVoyage', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'leverLEffetDurable', effet: duVoyage }] } } }] }]);
    const effets = () => etat(o).party.map((h) => (h.activeEffects ?? []).length);
    expect(effets().every((n) => n > 0), 'prémisse : un effet jusqu’au bout du voyage').toBe(true);
    const parti = garanti(trajet(o, c), c, 'trajet');
    jouer('navire', [COUP]);
    expect(sien(o, 'nef').destroyed, 'prémisse : coulé').toBe(true);
    expect(effets()).toEqual(effets().map(() => 0));
    const t = garanti(trajet(o, c), c, 'retour');
    expect({ mode: t.mode, bateau: t.bateau, vers: t.vers, depuis: t.depuis }).toEqual({ mode: 'mer', bateau: undefined, vers: parti.depuis, depuis: parti.vers });
    expect(t.arrivee - t.depart).toBeLessThan(parti.arrivee - parti.depart);
    expect(lisible(o)).toBe(true);
  });

  it('sous un tour, il ne s’arme pas en navire de campagne : il part sur l’ordre de sa compagnie', () => {
    const { o } = auPort([coqueDe(NEF, 'nef')]);
    expect(refusDArmer(etat(o), 'nef')).toEqual({ motif: 'deplacementParOrdre' });
  });
});
