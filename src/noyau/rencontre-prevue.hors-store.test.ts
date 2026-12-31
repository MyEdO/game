/**
 * LA RENCONTRE PRÉVUE HORS DES ROUTES (MyEdO/game#8014), jouée par le groupe et par une compagnie du tour de campagne : l'éclaireur qui
 * en prévient, le détour, la relance gagnée à la planification, et la réserve que celle-ci partage avec les Tests d'Activité.
 * DSLF 113 ; DSLF 115 l.17-35 ; DSLF 118 l.61
 */
import { emptyScene } from './monde/sceneNeuve';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { rouverte } from '../bancDeLExpedition.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { setCadence } from '../engine/cadence';
import { campaignStart } from '../engine/clock';
import type { EntreeDuJournal } from '../engine/journal';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, SkillInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { X, XY, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, poserLaBibliothequeDuTour, rouvertAvec, sachant } from '../tourDeCampagneAuBanc.testkit';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade, poseSansEffet, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { effectifDeLaCompagnie, type VoyageursDuTrajet } from './compagnies';
import { initialNet, type Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import { lireSave, snapshotSave } from './persistance/save';
import { JEU_D_UN_JOUR, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { etapeDePlanification } from './planificationDuVoyage';
import { trajetDEtape } from './voyageursDuTrajet';
import { carteEcrite, type WorldMap } from './worldMap';

poserLaBibliothequeDuTour();
beforeEach(() => { setCadence('manuel'); setDesFixes(true); onTestFinished(resetDesFixes); });

const [TERRAIN, MONTAGNE] = ['rencontres-en-pays-decouvert', 'rencontres-en-montagne'];
const [NEUTRE, SOUFFRANT, SOURCE, BETES] = [4, 5, 8, 9];

/** Un jour au banc : les d100 d'Éclairer (`eclaire`) et de la planification du premier marcheur (`planifie`), ratés d'office, les dés de ses
 *  tirages de rencontre dans leur ordre (`tirages`), le choix à la fenêtre (`choix`, celui d'office sans lui) ; `relancerLePoste` relance l'éclaireur, qui a raté. */
interface Jour { eclaire?: number; planifie?: number; tirages?: readonly number[]; choix?: string; relancerLePoste?: boolean }
interface Depart { carte?: boolean; savoir?: string; milieu?: string; horsPiste?: boolean }
interface Banc { jour: (j?: Jour) => void; etat: () => Jeu & CatalogueDeLaPartie; membres: () => readonly Combatant[]; etapes: () => number | undefined; fermee: () => boolean; vu: Vu }
/** Ce qu'un trajet a montré : les options de chaque fenêtre, la fenêtre telle que la sauvegarde la relit, les rencontres jouées, les bandes de planification. */
interface Vu { fenetres: string[][]; libelles: string[]; relues: boolean[]; jouees: string[]; planifications: number }
const aucunVu = (): Vu => ({ fenetres: [], libelles: [], relues: [], jouees: [], planifications: 0 });

const estPlanification = (e: Pick<CascadeStep, 'kind'> & { meta?: unknown }) => JSON.stringify(e.meta ?? {}).includes('planification-du-voyage') && e.kind === 'testDeChacun';
const RENCONTRES = new Set(collectionDuCatalogue('effectTables', catalogueAvec({})).filter((x) => x.id.startsWith('rencontres-en-')).flatMap((x) => x.entries.map((e) => e.id)));
const jouees = (journal: readonly EntreeDuJournal[]) => journal.flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'effectTableRows' && e.detail?.nature === 'rangeeCommune' && RENCONTRES.has(String(e.cible.id)) ? [String(e.cible.id)] : []));

/** Les pilotes d'un jour `j`, qui tiennent `vu` : le ciel et le dé du terrain, une rencontre s'il a des `tirages`, posés ; tout autre Test réussi. */
function pilotes(j: Jour, vu: Vu, etat: () => Jeu & CatalogueDeLaPartie): { poser: PoseDe; choisir: ChoisitCle } {
  const tirages = [...j.tirages ?? []];
  return {
    poser: (etape, rangee) => {
      const table = etape.table?.tableId;
      const second = rangee && etape.participants?.findIndex((x) => x.id === rangee.id) === 1;
      if (etape.kind === 'etapePosteEnBande') {
        if (!second) return 10;
        if (!j.relancerLePoste) return j.eclaire ?? 90;
        etat().jetImposerLeResultat('cascadeEnBande', 90, rangee.id);
        etat().jetRelancer('cascadeEnBande', rangee.id);
        return undefined;
      }
      if (estPlanification(etape)) {
        if (!second) vu.planifications += 1;
        return second ? 90 : j.planifie ?? 90;
      }
      if (rangee || etape.target != null) return 1;
      if (etape.kind === 'etape-meteo') return 45;
      if (table?.startsWith('rencontre-en-pleine-nature')) return tirages.length ? 8 : 1;
      return table === TERRAIN || table === MONTAGNE ? garanti(tirages.shift(), table, 'dé du tirage') : poseSansEffet(etape);
    },
    choisir: (etape) => {
      if (etape.kind !== 'rencontrePrevue') return etape.options?.find((o) => o.key === 'non')?.key;
      vu.fenetres.push(etape.options!.map((o) => o.key));
      vu.libelles.push([etape.label, ...etape.options!.map((o) => o.label)].join(' | '));
      const lue = lireSave(JSON.stringify(snapshotSave(etat(), '2026-12-30T00:00:00.000Z')), null, etat().catalogue);
      const p = typeof lue === 'object' ? lue?.data.pendingCascade : undefined;
      vu.relues.push(JSON.stringify(p?.participants[p.cursor]?.options) === JSON.stringify(etape.options) && JSON.stringify(p?.participants[p.cursor]?.meta) === JSON.stringify(etape.meta));
      return etape.options!.some((o) => o.key === j.choix) ? j.choix : undefined;
    },
  };
}
const relances = (b: Banc) => b.membres().map((h) => h.activeEffects?.find((e) => e.effectId === 'voyage-planifie' && e.freeReroll)?.regimeDeRelance?.restantes);
const prevenus = (b: Banc) => b.membres().some((h) => h.activeEffects?.some((e) => e.effectId === 'route-eclairee'));
/** Les rencontres que l'éclaireur a vues venir sans qu'un détour les évite, dites au journal. */
const inevitables = (b: Banc) => b.etat().journal.flatMap((e) => (e.sorte === 'jalon' && e.jalon.moment === 'rencontreInevitable' ? [e.jalon.rencontre.id] : []));
const REGIONS = [{ id: 'pays-du-moot', label: 'Pays du Moot', savoir: 'le-moot', provenanceDuSavoir: { maison: 'Banc de la rencontre prévue.' } }];
const decor = (milieu: string) => ({ poses: [], traces: [], zones: [], milieu: { id: milieu }, provenanceDuMilieu: { maison: 'Banc de la rencontre prévue.' } });

/** Le groupe : Hilda navigue, Karl éclaire, cinq jours de marche. */
function auGroupe({ carte = false, savoir, milieu = 'colline', horsPiste = true }: Depart = {}): Banc {
  const skills = savoir ? [{ id: 'savoir', spec: savoir, characteristic: 'intelligence', advances: 1 } as SkillInstance] : [];
  const items = (id: string) => (carte ? [{ ...itemFromTrappingById('carte', idsDeTest)!, spec: 'r1', uid: `carte-${id}` }] : []);
  const banc = ouvrirLeBanc({ catalogue: catalogueAvec({}, { regles: { 'voyage-en-pleine-nature': true, 'voyage-etapes': true } }), desFixes: true });
  banc.setState({ party: ['h', 'k'].map((id) => combattantDeTest({ id, camp: 'groupe', label: id.toUpperCase(), skills, items: items(id) })), gameTime: campaignStart() });
  const get = () => banc.getState();
  get().chargerLeProjet({
    scenes: ['scene-pa', 'scene-pb'].map((id) => ({ ...emptyScene(id, 24, 16), id, label: id })), entryId: 'scene-pa', projet: null,
    worldMap: carteEcrite({
      id: 'c', label: 'c', places: ['pa', 'pb'].map((id, i) => ({ id, label: id, pos: { x: 100 * i, y: 20 }, scene: { id: `scene-${id}` } })),
      routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 120, modes: ['pied'], ...(horsPiste ? { horsPiste } : {}), region: { id: 'pays-du-moot' } }],
      regions: REGIONS, decor: decor(milieu),
    } as never),
  });
  banc.setState({ gameTime: campaignStart() });
  if (horsPiste) for (const [id, activityId] of [['h', 'naviguer'], ['k', 'eclairer']]) get().affecterAuRoleDeMarche(id as never, { activityId } as never);
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  const vu = aucunVu();
  return {
    vu, etat: get, membres: () => get().party, etapes: () => get().travelPlan?.etapes, fermee: () => !get().travelPlan,
    jour: (j = {}) => {
      const { poser, choisir } = pilotes(j, vu, get);
      const index = (get().travelPlan?.stage?.index ?? -1) + 1;
      for (let i = 0; i < 90 && (get().pendingCascade || (get().travelPlan && get().travelPlan?.stage?.index !== index)); i++) {
        if (get().pendingCascade) avanceEtapeCascade(get, poser, choisir);
        else if (get().pendingRest) get().fenetreValider('repos');
        else banc.reprendreTout();
      }
      vu.jouees = jouees(get().journal);
    },
  };
}

/** La compagnie de Ga et de Gb, à la table d'un joueur ou à l'IA (`ia`), sur le même chemin. */
function auTour({ carte = false, savoir, milieu = 'colline', horsPiste = true, ia = false }: Depart & { ia?: boolean } = {}): Banc {
  const chemin = carteDuChemin(160);
  const o = lancerSur({
    ...chemin, regions: REGIONS, decor: decor(milieu),
    routes: chemin.routes.map((x) => ({ ...x, region: { id: 'pays-du-moot' }, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': true, 'voyage-etapes': true });
  const id = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, undefined);
  const equiper = (h: Combatant): Combatant => ({ ...(savoir ? sachant('savoir', savoir, 1)(h) : h), items: [...h.items ?? [], ...(carte ? [{ ...itemFromTrappingById('carte', idsDeTest)!, spec: XY, uid: `carte-${h.id}` }] : [])] });
  let r = rouvertAvec(avecLesMouvements(o, { ga: 4, gb: 4 }, {}, ['ga', 'gb'], JEU_D_UN_JOUR), equiper, JEU_D_UN_JOUR);
  const s = r.partie.etat();
  if (horsPiste) for (const [h, activityId] of [['ga', 'naviguer'], ['gb', 'eclairer']]) s.affecterAuRoleDeMarche(h as never, { activityId } as never);
  expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
  s.poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', 1: 'Anna' }, presence: { 1: 'present' } });
  s.affecterLaCompagnieAuSiege(id, 1);
  if (ia) r = rouverte(r, JEU_D_UN_JOUR, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === id ? { ...c, pilotage: { profil: 'conquerants', dernierTour: 0 } } : c)) as never }));
  setCadence('manuel');
  onTestFinished(() => r.partie.fermer());
  const etat = () => r.partie.etat() as Jeu & CatalogueDeLaPartie;
  const vu = aucunVu();
  const trajet = () => trajetDEtape(etat(), { compagnie: id } as VoyageursDuTrajet);
  return {
    vu, etat, membres: () => effectifDeLaCompagnie(etat(), id), etapes: () => trajet()?.etapes, fermee: () => !trajet(),
    jour: (j = {}) => {
      const { poser, choisir } = pilotes(j, vu, etat);
      resoudreAuSiege(r);
      draineLeTour(r, 200, poser, choisir);
      vu.jouees = jouees(etat().journal);
    },
  };
}

describe.each([['le groupe', auGroupe], ['une compagnie du tour', auTour]] as const)('la rencontre prévue, %s', (_, partir) => {
  /** Un trajet dont le premier jour est `j`. */
  const apres = (j: Jour, depart?: Depart): Banc => { const b = partir(depart); b.jour(j); return b; };

  it.each([['neutre', NEUTRE, 'nature-ruine'], ['favorable', SOURCE, 'nature-source']])('une rangée %s se joue sans fenêtre, l’éclaireur gardé pour la suivante', (_nom, de, id) => {
    const b = apres({ eclaire: 1, planifie: 1, tirages: [de] }, { carte: true });
    expect([b.vu.fenetres, b.vu.jouees, prevenus(b)]).toEqual([[], [id], true]);
  });

  it('une rangée défavorable se joue sans fenêtre à qui n’a ni éclaireur ni relance', () => {
    const b = apres({ tirages: [BETES] });
    expect([b.vu.fenetres, b.vu.jouees]).toEqual([[], ['nature-betes-en-chasse']]);
  });

  it('éclairée, elle s’évite au prix de deux Étapes, sans rien jouer', () => {
    const [evitee, affrontee] = ['eviter', undefined].map((choix) => apres({ eclaire: 1, tirages: [BETES], choix }));
    expect([evitee.vu.fenetres, evitee.vu.jouees, evitee.vu.relues]).toEqual([[['affronter', 'eviter']], [], [true]]);
    expect(affrontee.vu.jouees).toEqual(['nature-betes-en-chasse']);
    expect(evitee.etapes()! - affrontee.etapes()!).toBe(2);
    expect([evitee, affrontee].map(prevenus)).toEqual([false, false]);
    expect(evitee.vu.libelles[0]).toMatch(/bêtes.*Affronter.*2 Étapes/i);
  });

  it('éclairée mais subie, elle ne s’évite pas', () => {
    const b = apres({ eclaire: 1, tirages: [SOUFFRANT] });
    expect([b.vu.fenetres, b.vu.jouees, prevenus(b)]).toEqual([[], ['nature-animal-souffrant'], false]);
    expect(inevitables(b)).toEqual(['nature-animal-souffrant']);
    expect([{ eclaire: 1, tirages: [BETES] }, { tirages: [SOUFFRANT] }].map((j) => inevitables(apres(j)))).toEqual([[], []]);
    expect(apres({ eclaire: 1, planifie: 1, tirages: [SOUFFRANT] }, { carte: true }).vu.fenetres).toEqual([['affronter', 'relancer']]);
  });

  it('relancée, le second tirage se joue, fût-il défavorable, contre une relance de la réserve', () => {
    const b = apres({ eclaire: 1, planifie: 1, tirages: [BETES, SOUFFRANT], choix: 'relancer' }, { carte: true });
    const [reserve] = relances(apres({ planifie: 1 }, { carte: true }));
    expect(reserve).toBeGreaterThan(1);
    expect([b.vu.fenetres, b.vu.jouees, relances(b)]).toEqual([[['affronter', 'eviter', 'relancer']], ['nature-animal-souffrant'], [reserve! - 1, undefined]]);
  });

  it('la même réserve relance un Test d’Activité', () => {
    const [reserve] = relances(apres({ planifie: 1 }, { carte: true }));
    expect(relances(apres({ planifie: 1, relancerLePoste: true }, { carte: true }))).toEqual([reserve! - 1, undefined]);
  });

  it('la rangée qui renvoie au pays découvert annonce la rencontre où elle mène, et sa relance reprend la table du terrain', () => {
    const b = apres({ eclaire: 1, planifie: 1, tirages: [3, BETES, 3, SOURCE], choix: 'relancer' }, { carte: true, milieu: 'montagne' });
    expect(b.vu.fenetres).toEqual([['affronter', 'eviter', 'relancer']]);
    expect(b.vu.jouees).toEqual(['montagne-evenement-commun', 'montagne-evenement-commun', 'nature-source']);
  });

  it.each<[string, number, Depart]>([['la carte du trajet', 1, { carte: true }], ['le Savoir du pays', 1, { savoir: 'le-moot' }], ['rien', 0, {}], ['le Savoir d’ailleurs', 0, { savoir: 'altdorf' }]])('avec %s, %i bande de planification, au départ seul', (_nom, bandes, depart) => {
    const b = partir(depart);
    b.jour({ planifie: 1 });
    b.jour({ planifie: 1 });
    expect([b.vu.planifications, relances(b).some((n) => n !== undefined)]).toEqual([bandes, bandes > 0]);
  });

  it('la réserve finit à l’arrivée', () => {
    const b = apres({ planifie: 1 }, { carte: true });
    expect(relances(b)[0]).toBeGreaterThan(0);
    for (let i = 0; i < 9 && !b.fermee(); i++) b.jour();
    expect([b.fermee(), relances(b)]).toEqual([true, [undefined, undefined]]);
  });

  it('par la route, ni planification, ni éclaireur, ni fenêtre', () => {
    const b = apres({ eclaire: 1, planifie: 1 }, { carte: true, savoir: 'le-moot', horsPiste: false });
    expect([b.vu.fenetres, b.vu.planifications, prevenus(b), relances(b)]).toEqual([[], 0, false, [undefined, undefined]]);
  });
});

it('la compagnie que l’IA pilote ne planifie ni ne rencontre rien', () => {
  const planifications = [false, true].map((ia) => {
    const b = auTour({ carte: true, ia });
    b.jour(ia ? { planifie: 1, eclaire: 1, tirages: [BETES] } : {});
    expect(b.etapes(), 'prémisse : elle marche').toBeGreaterThan(0);
    if (ia) expect([b.vu, relances(b)]).toEqual([aucunVu(), [undefined, undefined]]);
    return etapeDePlanification(() => b.etat() as never, { compagnie: garanti(b.etat().compagnies.find((c) => c.label === 'Guilde'), 'Guilde', 'compagnie au banc').id }).length;
  });
  expect(planifications).toEqual([1, 0]);
});
