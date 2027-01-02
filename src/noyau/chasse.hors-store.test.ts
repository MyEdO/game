/**
 * LA CHASSE À L'HOMME (MyEdO/game#7467) : le mandat d'un recherché s'affiche au tableau d'annonces le plus proche, s'y prend
 * en contrat, et à la clôture du tour la compagnie au lieu de sa cible la somme : elle se rend, fuit ou se bat ; prise ou
 * tuée, la prime due se touche au lieu du mandat. Cachée, il faut d'abord se renseigner au lieu du mandat, puis la pister à
 * sa cachette ; la levée d'un tribunal fait naître de tels recherchés. DSLF 102 ; DSLF 104 l.7-29, l.67-90 ; LDB 12 l.160.
 *
 * Carte (`tourDeCampagne.testkit.ts`), sorte d'établissement et factions DÉCLARÉES ; l'issue des Tests posée par le
 * modulateur des jets, qui fixe le d100 de chacun.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auSiege } from '../hote/geste.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { PASSE } from './laissezPasser.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { factionDeTest } from '../engine/factionsDeTest.testkit';
import { setCadence } from '../engine/cadence';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fluxDerive, tirerUn } from '../engine/dice';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { fromBrass, toBrass } from '../engine/money';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { poserLesDes, rendreLesDes } from '../engine/desDesTests.testkit';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { chasserLeTour, jugerLaTraque, remplirAuCombat } from './chasse';
import { applyEffects, relireLesConditionsDEtat } from './effets/effets';
import { battleRng, seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { applyCast } from './combat/resolutionDuSort';
import { effectiveSpellOf } from './combat/surincantation';
import { optionsAdmises } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import { jet } from './sortsJoues.testkit';
import { avecLaPosition, compagnieParId, effectifDeLaCompagnie, enLice, ID_DE_LA_COMPAGNIE_DU_GROUPE, placeDuHeros, refusAutreLieu } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { contratsOuverts, lieuxDesContrats, refusDeLOffreDuService } from './lieuFlow';
import { avecLesValeursDeLaPoursuite } from './pursuit.testkit';
import { pursuitOf } from './pursuitFlow';
import { MINUTES_PER_DAY, rangDuMois } from '../engine/clock';
import { compagniesQuiRefusent, lieuxDeLaCible, mandatsOuverts, offresDesMandats } from './mandats';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { partieDeLaRencontre, rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { premierTour } from './tourDeCampagne/reglage';
import {
  A,
  B,
  BATAILLE_DE_FIXTURE,
  C,
  CONQUERANTS,
  E,
  ENTREES,
  LIEUX,
  REGLAGE,
  carte,
  enVilleSur,
  faitsDuTour,
  jeu,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { FaitDuTour } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { Gravite } from '../data/schemas/grammaire/justice';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { WorldMap } from './worldMap';

const TABLEAU = 'panneau-de-fixture';
const GUILDE = 'guilde-de-fixture';
const REFUS_DE_LA_GUILDE = 'Avis réservés à la guilde.';
const [LARRONS, LIMIERS, PAYEURS] = ['larrons-de-fixture', 'limiers-de-fixture', 'payeurs-de-fixture'].map(factionDeTest);
const SOURCE = { book: 'livre-de-base', page: 1 };
const LIVRE = {
  'lieux-services.json': [{ id: TABLEAU, type: 'lieux-services', label: 'Panneau', affiche: true }, {
    id: GUILDE, type: 'lieux-services', label: 'Guilde', quotaParNiveau: 1, niveaux: [{ price: { montant: { brass: 0 }, payeur: 'heros' }, maison: 'fixture' }],
    avisSous: { kind: 'etablissements', sortes: [GUILDE], min: 1, adhesion: 'membre' }, refusDesAvis: { texte: REFUS_DE_LA_GUILDE, maison: 'fixture' },
  }],
  'factions.json': [LARRONS, LIMIERS, PAYEURS].map((id) => ({ type: 'factions', id, label: id, source: SOURCE })),
};
const CATALOGUE = catalogueAvec(LIVRE as never);
const PANNEAU = etablissementDeTest('panneau');
const PRIME = 480;
/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;
const DATE = '2026-12-22T00:00:00.000Z';

/** La chaîne A-B-C-D-E, un panneau aux lieux `panneaux`. */
const carteAPanneaux = (...panneaux: readonly IdDeLieu[]): WorldMap => {
  const c = carte();
  const services = [{ id: PANNEAU, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', TABLEAU, undefined, CATALOGUE) }, label: 'Panneau' }];
  return { ...c, places: c.places.map(({ tenant: _tenant, ...p }) => (panneaux.includes(p.id) ? { ...p, services } : p)) };
};

type Troupe = readonly [faction: string, lieu: IdDeLieu, ...membres: string[]];

/** Un banc au premier tour, et, par ligne de `troupes`, une compagnie de l'IA. */
function ouvrir(worldMap: WorldMap, ...troupes: readonly Troupe[]): { banc: Banc; ids: IdDeCompagnie[] } {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'auto', etat: {
    tailleDuGroupe: 4, worldMap, profilsDeCompagnie: { troupe: CONQUERANTS }, reglageDuTour: { ...REGLAGE, rencontres: 'resumees' },
  } });
  banc.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 7467) }));
  const ids = troupes.map(([faction, lieu, ...membres]) => {
    banc.getState().creerLaCompagnie(faction, 'troupe');
    const { id } = banc.getState().compagnies.slice(-1)[0];
    for (const m of membres) banc.getState().recruterLeHeros(engage(m), id);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, faction: factionDeTest(faction), position: { lieu } } : c)) }));
    return id;
  });
  return { banc, ids };
}
const jouer = (banc: Banc, heroId: string, ...ops: GameOp[]) =>
  applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId, ops }], undefined, undefined, { heroId });
const placer = (banc: Banc, id: IdDeCompagnie, lieu: IdDeLieu) =>
  banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, position: { lieu } } : c)) }));
const heros = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros;
const chasses = (banc: Banc, id: IdDeCompagnie) => banc.getState().objectives.filter((o) => o.porteur && 'compagnie' in o.porteur && o.porteur.compagnie === id);
/** L'offre du mandat contre `cible`, prise par `compagnie` au panneau de `lieu`. */
const prendre = (banc: Banc, compagnie: IdDeCompagnie, lieu: IdDeLieu, cible: string) => {
  placer(banc, compagnie, lieu);
  banc.getState().prendreLOffre(PANNEAU, `mandat-${lieu}-${cible}`, compagnie);
};

/** Des larrons `membres` en A, `r1` recherché sous l'op `mandat`, et des limiers en A qui portent sa chasse, prise au panneau de B. */
function traque(mandat: Partial<Extract<GameOp, { op: 'mandat' }>> = {}, gravite: 'modere' | 'odieux' = 'modere', ...compagnons: string[]) {
  const { banc, ids: [larrons, limiers, payeurs] } = ouvrir(carteAPanneaux(B), [LARRONS, A, 'r1', ...compagnons], [LIMIERS, B, 'l1'], [PAYEURS, B, 'p1']);
  jouer(banc, 'r1', { op: 'delit', gravite }, { op: 'mandat', vivant: { brass: PRIME }, ...mandat });
  prendre(banc, limiers, B, 'r1');
  placer(banc, limiers, A);
  const entrees = capterLesEntrees(banc);
  const issues = () => entrees.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'chasse' ? [e.fait] : [])).map((f: Extract<FaitDuTour, { genre: 'chasse' }>) => f.issue);
  return { banc, larrons, limiers, payeurs, issues };
}
const drainer = (banc: Banc) => draineCascade(banc.getState, 200, undefined, () => 'oui');
/** Les chasses d'un tour, jouées jusqu'au dernier dé, un « oui » à chaque choix. */
const jouerLeTour = (banc: Banc) => {
  chasserLeTour(banc.getState, banc.setState);
  drainer(banc);
};

describe('parler au loin à qui l’on chasse', () => {
  it('l’esprit du recherché, connu de nom seulement, se tait sous son nom (HEPG 47 l.199)', () => {
    const { banc } = traque();
    const auteur = heros(banc, 'l1');
    const connus = faitsDuLieu(banc.getState).entreesDuMonde(auteur)({ de: 'personnesConnues', recherches: true } as never);
    expect(connus.map((c) => c.id)).toEqual(['r1']);
    const entrees = capterLesEntrees(banc);
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'l1', ops: [{ op: 'reveler', quoi: 'parole', connu: 'r1' }] }], undefined, undefined, { heroId: 'l1' });
    expect(entrees.flatMap((e) => (e.sorte === 'revelation' ? [e.revele] : []))).toEqual([{ quoi: 'parole', nom: 'Héros r1', muette: true }]);
  });
});

describe('le mandat et son affiche', () => {
  it('s’affiche au tableau le plus proche du recherché, à la gravité de son délit ; un seul par lieu, le mieux payé', () => {
    const { banc } = ouvrir(carteAPanneaux(B, C), [LARRONS, A, 'r1']);
    jouer(banc, 'r1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: 240 } }, { op: 'mandat', vivant: { brass: PRIME }, mort: { brass: 120 } }, { op: 'mandat', vivant: { brass: 12 } });
    expect(heros(banc, 'r1').casier?.mandats).toEqual([{ lieu: B, vivant: PRIME, mort: 120, gravite: 'grave' }]);
  });

  it('sans tableau sur la carte, n’est posé nulle part', () => {
    const { banc } = ouvrir(carteAPanneaux(), [LARRONS, A, 'r1']);
    jouer(banc, 'r1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME } });
    expect(mandatsOuverts(banc.getState())).toEqual([]);
  });

  it('sans délit ni poseur, nul ne le recherche', () => {
    const { banc } = ouvrir(carteAPanneaux(B), [LARRONS, A, 'r1']);
    jouer(banc, 'r1', { op: 'mandat', vivant: { brass: PRIME } });
    expect(mandatsOuverts(banc.getState())).toEqual([]);
  });

  it('mis en geôle, le tribunal ne le recherche plus ; évadé après son jugement, il l’est de nouveau, pour le délit qui l’y tenait', () => {
    const { banc, ids: [larrons] } = ouvrir(carteAPanneaux(B, C), [LARRONS, A, 'r1'], [PAYEURS, B, 'p1']);
    const casier = () => placeDuHeros(banc.getState(), 'r1')?.heros.casier;
    jouer(banc, 'r1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME } });
    placer(banc, larrons, C);
    jouer(banc, 'r1', { op: 'mandat', vivant: { brass: 60 }, poseur: { id: PAYEURS } });
    jouer(banc, 'r1', { op: 'emprisonner', geole: 'prison', terme: { jours: 9, puis: [] } });
    expect(casier()?.mandats).toEqual([{ lieu: C, vivant: 60, poseur: PAYEURS }]);
    jouer(banc, 'r1', { op: 'delitSolde', issue: 'coupable' });
    expect(casier()?.gravite).toBeUndefined();
    jouer(banc, 'r1', { op: 'delit' }, { op: 'mandat', vivant: { brass: 240 }, mort: { brass: 240 } }, { op: 'liberer' });
    expect(casier()?.mandats).toEqual([{ lieu: C, vivant: 240, mort: 240, gravite: 'grave' }]);
  });

  it('est un contrat de son lieu pour tous, hors la compagnie du recherché et la faction qui paie', () => {
    const { banc, ids: [larrons, limiers, payeurs] } = ouvrir(carteAPanneaux(B), [LARRONS, A, 'r1'], [LIMIERS, A, 'l1'], [PAYEURS, B, 'p1']);
    expect(lieuxDesContrats(banc.getState())).toEqual([]);
    jouer(banc, 'r1', { op: 'mandat', vivant: { brass: PRIME }, poseur: { id: PAYEURS } });
    expect(lieuxDesContrats(banc.getState())).toEqual([B]);
    expect([larrons, limiers, payeurs].map((c) => contratsOuverts(banc.getState(), B, c).length)).toEqual([0, 1, 0]);
  });

  it('placardé dans une ville à guilde, ne se prend que par ses membres à jour de quota et par la faction qui la tient ; remis au chasseur, par tous', () => {
    const { banc, ids: [, limiers, payeurs] } = ouvrir(carteAPanneaux(B), [LARRONS, A, 'r1', 'r2'], [LIMIERS, B, 'l1'], [PAYEURS, B, 'p1']);
    jouer(banc, 'r1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME }, placarde: true });
    jouer(banc, 'r2', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME } });
    const ouverts = (c: IdDeCompagnie) => contratsOuverts(banc.getState(), B, c).map((o) => o.offre.id);
    const [placarde, remis] = ['r1', 'r2'].map((r) => `mandat-${B}-${r}`);
    expect(ouverts(payeurs), 'sans guilde').toEqual([placarde, remis]);
    const guilde = (membres: { id: string; quota: number }[]) => banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id !== B ? p : {
      ...p, services: [...p.services!.filter((x) => x.id === PANNEAU), {
        id: etablissementDeTest('guilde'), kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', GUILDE, undefined, CATALOGUE) }, niveau: 1, tenant: { faction: { id: LIMIERS } }, membres,
      }],
    })) } }));
    const mois = rangDuMois(banc.getState().gameTime, CATALOGUE);
    guilde([]);
    expect([ouverts(limiers), ouverts(payeurs)]).toEqual([[placarde, remis], [remis]]);
    expect(refusDeLOffreDuService(banc.getState(), PANNEAU, placarde, payeurs)).toEqual({ motif: 'accesReserve', texte: REFUS_DE_LA_GUILDE });
    guilde([{ id: 'p1', quota: mois }]);
    expect(ouverts(payeurs), 'membre').toEqual([placarde, remis]);
    guilde([{ id: 'p1', quota: mois - 1 }]);
    expect(ouverts(payeurs), 'son quota dû').toEqual([remis]);
  });

  it('dont la prime est sous le contrat minimal du profil, n’attire pas l’IA', () => {
    const but = (contratMin: number) => {
      const { banc, ids: [, limiers] } = ouvrir(carteAPanneaux(B), [LARRONS, A, 'r1'], [LIMIERS, A, 'l1']);
      jouer(banc, 'r1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME } });
      banc.setState({ profilsDeCompagnie: { troupe: { ...CONQUERANTS, ordres: { buts: { servir: 1 }, portee: 10, contratMin } } } });
      return ordreDeLIA(banc.getState() as never, limiers).motif?.but;
    };
    expect([but(PRIME), but(PRIME + 1)]).toEqual(['servir', undefined]);
  });

  it('pris, pose la chasse chez son preneur ; ses rivaux la prennent aussi ; close quand le mandat tombe', () => {
    const { banc, ids: [, limiers, payeurs] } = ouvrir(carteAPanneaux(B), [LARRONS, A, 'r1'], [LIMIERS, B, 'l1'], [PAYEURS, B, 'p1']);
    jouer(banc, 'r1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME } });
    for (const c of [limiers, payeurs]) prendre(banc, c, B, 'r1');
    for (const c of [limiers, payeurs]) expect(chasses(banc, c)).toMatchObject([{ mandat: { target: 'r1', lieu: B }, montantAuSolde: PRIME }]);
    expect(lieuxDeLaCible(banc.getState(), chasses(banc, limiers)[0])).toEqual([A]);
    relireLesConditionsDEtat(banc.getState, banc.setState);
    expect(chasses(banc, limiers), 'ouverte tant que court le mandat').toHaveLength(1);
    banc.setState((s) => ecrireActeur(s, 'r1', ({ casier: _casier, ...h }) => h));
    relireLesConditionsDEtat(banc.getState, banc.setState);
    expect([...chasses(banc, limiers), ...chasses(banc, payeurs)]).toEqual([]);
  });

  it('se garde à la sauvegarde, avec la chasse', () => {
    const { banc } = traque({}, 'odieux');
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), DATE)), null, CATALOGUE);
    expect(typeof lue === 'string' ? lue : (lue as { data: { objectives: unknown[] } }).data.objectives).toMatchObject([{ mandat: { target: 'r1', lieu: B } }]);
  });
});

describe('la sommation', () => {
  it('gagnée, le recherché est pris : la prime se touche au lieu du mandat, il répond de son délit, plus aucun mandat ne court', () => {
    const { banc, limiers, issues } = traque();
    jouer(banc, 'r1', { op: 'delitSolde', issue: 'ignore' });
    const jets = poserLesDes({ intimidation: [1], calme: [99] });
    jouerLeTour(banc);
    expect([jets, issues()]).toEqual([['intimidation', 'calme'], ['pris']]);
    expect(heros(banc, 'r1').casier).toEqual({ gravite: 'modere' });
    expect(chasses(banc, limiers)).toMatchObject([{ montantAuSolde: PRIME, when: { kind: 'position', lieu: { lieu: { id: B } } } }]);
    expect(chasses(banc, limiers)[0]).not.toHaveProperty('mandat');
    banc.setState((s) => ecrireActeur(s, 'l1', (h) => withBourseMoney(h, fromBrass(0), idsDeTest)));
    relireLesConditionsDEtat(banc.getState, banc.setState);
    expect(toBrass(bourseOf(heros(banc, 'l1'))), 'pas encore au tableau').toBe(0);
    placer(banc, limiers, B);
    relireLesConditionsDEtat(banc.getState, banc.setState);
    expect(toBrass(bourseOf(heros(banc, 'l1')))).toBe(PRIME);
  });

  it('perdue à charge légère, il fuit : rattrapé, il est pris ; semé, sa compagnie de l’IA gagne un lieu voisin', () => {
    const rattrape = traque();
    poserLesDes({ intimidation: [99], calme: [1], athletisme: [1, 99] });
    jouerLeTour(rattrape.banc);
    expect(rattrape.issues()).toEqual(['pris']);
    const seme = traque();
    poserLesDes({ intimidation: [99], calme: [1], athletisme: [99, 1] });
    jouerLeTour(seme.banc);
    expect(seme.issues()).toEqual(['fuite']);
    expect(chasses(seme.banc, seme.limiers)[0].mandat, 'la chasse continue').toEqual({ target: 'r1', lieu: B });
  });

  it.each([[1, 'pris'], [99, 'fuite']] as const)('sous les Vapeurs, le poursuivant passe un Calme au dé %i, le fuyard aucun : %s (VDM 75 l.211)', (calme, issue) => {
    const { banc, issues } = traque();
    for (const id of ['l1', 'r1']) jouer(banc, id, VAPEURS);
    const jets = poserLesDes({ intimidation: [99], calme: [1, calme], athletisme: [1, 11] });
    jouerLeTour(banc);
    expect([jets, issues()]).toEqual([['intimidation', 'calme', 'athletisme', 'calme', 'athletisme'], [issue]]);
  });

  it('perdue à charge lourde, il refuse et se battra ; il n’est plus sommé tant que sa compagnie est en lice', () => {
    const { banc, larrons, limiers, issues } = traque({}, 'odieux');
    const jets = poserLesDes({ intimidation: [99, 1], calme: [1, 99] });
    jouerLeTour(banc);
    expect(issues()).toEqual(['refus']);
    expect(compagniesQuiRefusent(banc.getState(), limiers)).toEqual([larrons]);
    jouerLeTour(banc);
    expect([jets.length, issues()]).toEqual([2, ['refus']]);
  });

  it('à terre sans compagnon debout, il est pris sans jet ; ses compagnons debout, eux, se battent', () => {
    for (const compagnons of [[], ['r2']]) {
      const { banc, issues } = traque({}, 'modere', ...compagnons);
      banc.setState((s) => ecrireActeur(s, 'r1', (h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] })));
      const jets = poserLesDes({ intimidation: [1], calme: [99] });
      jouerLeTour(banc);
      expect([jets, issues()]).toEqual([[], [compagnons.length ? 'refus' : 'pris']]);
    }
  });

  it('sous un poseur, le captif lui est remis et ne répond d’aucun délit', () => {
    const { banc, payeurs } = traque({ poseur: { id: PAYEURS } });
    jouer(banc, 'r1', { op: 'delitSolde', issue: 'ignore' });
    poserLesDes({ intimidation: [1], calme: [99] });
    jouerLeTour(banc);
    expect(placeDuHeros(banc.getState(), 'r1')).toMatchObject({ ou: 'reserve', compagnie: payeurs });
    expect(heros(banc, 'r1').casier?.gravite).toBeUndefined();
  });

  it('hors du lieu de sa cible, nulle sommation', () => {
    const { banc, limiers, issues } = traque();
    placer(banc, limiers, C);
    jouerLeTour(banc);
    expect(issues()).toEqual([]);
  });

  it.each([['une compagnie qui paie', { poseur: { id: PAYEURS } }, false], ['la justice', {}, true]] as const)('le dernier héros vivant du groupe, pris pour %s (MyEdO/game#7658)', (_qui, mandat, pris) => {
    const { banc, ids: [limiers] } = ouvrir(carteAPanneaux(B), [LIMIERS, B, 'l1'], [PAYEURS, B, 'p1']);
    banc.getState().recruterLeHeros(engage('g1'));
    placer(banc, ID_DE_LA_COMPAGNIE_DU_GROUPE, A);
    jouer(banc, 'g1', { op: 'delit', gravite: 'grave' }, { op: 'mandat', vivant: { brass: PRIME }, ...mandat });
    prendre(banc, limiers, B, 'g1');
    placer(banc, limiers, A);
    remplirAuCombat(banc.getState, banc.setState, [limiers], [ID_DE_LA_COMPAGNIE_DU_GROUPE], new Set());
    expect(chasses(banc, limiers).some((o) => o.mandat?.target === 'g1')).toBe(!pris);
    expect(heros(banc, 'g1').casier?.mandats?.length ?? 0).toBe(pris ? 0 : 1);
  });
});

describe('la poursuite du recherché qui fuit (DSLF 104 l.17-19 ; LDB 15 l.88-108 ; #511)', () => {
  /** Le groupe `g1`, `g2` en A et la compagnie `r1` ou `l1` de l'IA : le groupe la chasse, ou `g1` en est chassé. */
  function traqueDuGroupe(chasse: 'groupe' | 'limiers') {
    const { banc, ids: [ia] } = ouvrir(carteAPanneaux(B), chasse === 'groupe' ? [LARRONS, A, 'r1'] : [LIMIERS, B, 'l1']);
    for (const id of ['g1', 'g2']) banc.getState().recruterLeHeros(engage(id));
    placer(banc, ID_DE_LA_COMPAGNIE_DU_GROUPE, A);
    const cible = chasse === 'groupe' ? 'r1' : 'g1';
    const chasseur = chasse === 'groupe' ? ID_DE_LA_COMPAGNIE_DU_GROUPE : ia;
    jouer(banc, cible, { op: 'delit', gravite: 'modere' }, { op: 'mandat', vivant: { brass: PRIME } });
    prendre(banc, chasseur, B, cible);
    placer(banc, chasseur, A);
    const entrees = capterLesEntrees(banc);
    const issues = () => entrees.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'chasse' ? [e.fait.issue] : []));
    return { banc, chasseur, issues };
  }
  const jouerJusqua = (banc: Banc, choix: string) => {
    chasserLeTour(banc.getState, banc.setState);
    draineCascade(banc.getState, 200, undefined, () => choix);
  };

  it('s’ouvre entre les chasseurs debout et la cible, à l’avance confortable', () => {
    const { banc } = traqueDuGroupe('groupe');
    setCadence('manuel');
    poserLesDes({ intimidation: [99], calme: [1] });
    chasserLeTour(banc.getState, banc.setState);
    avanceJusquAuGenre(banc.getState, 'mouvementDePoursuite');
    expect(pursuitOf(banc.getState())).toMatchObject({ fuyards: [{ id: 'r1' }], poursuivants: [{ id: 'g1' }, { id: 'g2' }], distance: 4, skill: 'athletisme' });
  });

  it('l’avance confortable se règle (LDB 15 l.90)', () => {
    const { banc } = traqueDuGroupe('groupe');
    banc.recomposer(avecLesValeursDeLaPoursuite(banc.getState().catalogue, { avanceConfortable: 6 }));
    setCadence('manuel');
    poserLesDes({ intimidation: [99], calme: [1] });
    chasserLeTour(banc.getState, banc.setState);
    avanceJusquAuGenre(banc.getState, 'mouvementDePoursuite');
    expect(pursuitOf(banc.getState())!.distance).toBe(6);
  });

  it('le chasseur qui porte une arme d’entraves y court à Projectiles (Entraves) quand il y vaut mieux', () => {
    for (const [athletisme, entraves] of [[60, 0], [0, 60]]) {
      const { banc } = traqueDuGroupe('groupe');
      banc.setState((s) => ecrireActeur(s, 'g1', (h) => ({ ...h, weapons: [armeDeTest('lasso')], skills: [
        { id: 'athletisme', characteristic: 'agilite', advances: athletisme }, { id: 'projectiles', spec: 'entraves', characteristic: 'capacite-de-tir', advances: entraves },
      ] })));
      poserLesDes({ intimidation: [99], calme: [1] });
      setCadence('manuel');
      chasserLeTour(banc.getState, banc.setState);
      avanceJusquAuGenre(banc.getState, 'mouvementDePoursuite');
      expect(pursuitOf(banc.getState())!.poursuivants.map((c) => c.teste?.skill?.spec)).toEqual([entraves ? 'entraves' : undefined, undefined]);
    }
  });

  it('gagnée par le groupe, la cible de l’IA se bat ; semée, elle gagne un lieu voisin', () => {
    for (const [athletisme, issue] of [[[99, 1, 1], 'refus'], [[1, 99, 99], 'fuite']] as const) {
      const { banc, issues } = traqueDuGroupe('groupe');
      poserLesDes({ intimidation: [99], calme: [1], athletisme: Array.from({ length: 8 }, () => athletisme).flat() });
      jouerJusqua(banc, 'oui');
      expect(issues()).toEqual([issue]);
    }
  });

  it('rejoint, le héros d’un joueur se rend ou se bat, à son choix', () => {
    for (const [choix, issue] of [['seRendre', 'pris'], ['seBattre', 'refus']] as const) {
      const { banc, issues } = traqueDuGroupe('limiers');
      poserLesDes({ intimidation: [99], calme: [1], athletisme: Array.from({ length: 8 }, () => [99, 1]).flat() });
      jouerJusqua(banc, choix);
      expect(issues()).toEqual([issue]);
    }
  });

  it('semé, chaque chasseur qui a continué seul a une occasion de le prendre (CRB 032 l.126)', () => {
    for (const [athletisme, issue] of [[[1, 99], 'pris'], [[99, 1, 1, 99], 'pris'], [[99, 1, 99, 1], 'fuite']] as const) {
      const { banc, chasseur, issues } = traqueDuGroupe('groupe');
      const objectif = banc.getState().objectives.find((o) => o.mandat?.target === 'r1')!.id;
      poserLesDes({ athletisme: [...athletisme] });
      const verdict = { rejoints: false, fuyards: [], poursuivants: [], abandonnes: [{ id: 'r1', face: 'g1' }, { id: 'r1', face: 'g2' }] };
      jugerLaTraque(banc.getState, banc.setState, { verbe: 'jugerLaTraque', chasseur, objectif, verdict }, () => undefined);
      draineCascade(banc.getState, 200);
      expect(issues()).toEqual([issue]);
    }
  });

  it('retient les chasses suivantes du tour jusqu’à son issue', () => {
    const { banc, issues } = traqueDuGroupe('groupe');
    banc.getState().creerLaCompagnie(LIMIERS, 'troupe');
    const { id } = banc.getState().compagnies.slice(-1)[0];
    banc.getState().recruterLeHeros(engage('l1'), id);
    prendre(banc, id, B, 'r1');
    placer(banc, id, A);
    poserLesDes({ intimidation: [99, 1], calme: [1, 99], athletisme: Array.from({ length: 8 }, () => [99, 1, 1]).flat() });
    jouerJusqua(banc, 'oui');
    expect(issues()).toEqual(['refus', 'pris']);
  });
});

describe('le recherché caché', () => {
  const cacher = (banc: Banc, id: IdDeCompagnie) => banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, cachee: true as const } : c)) }));
  /** La traque d'un `r1` caché en A, son mandat affiché en B, où attendent les limiers. */
  const traqueCachee = () => {
    const cachee = traque();
    cacher(cachee.banc, cachee.larrons);
    placer(cachee.banc, cachee.limiers, B);
    return cachee;
  };

  it('n’est pas en lice, nul ne le rejoint, il ne reçoit aucun ordre ; son avis tait sa compagnie et son lieu ; il se montre en marchant', () => {
    const { banc, larrons, payeurs } = traqueCachee();
    const s = banc.getState();
    placer(banc, payeurs, A);
    expect([enLice(s, compagnieParId(s, larrons)!), refusAutreLieu(banc.getState(), payeurs, larrons)?.motif]).toEqual([false, 'compagnieAilleurs']);
    expect(ordreDeLIA(s as never, larrons)).toEqual({ ordre: { verbe: 'tenir' } });
    const avis = () => JSON.stringify(offresDesMandats(banc.getState(), B, payeurs));
    const cache = avis();
    banc.setState((etat) => avecLaPosition(etat, { lieu: A }, larrons));
    expect(compagnieParId(banc.getState(), larrons)).not.toHaveProperty('cachee');
    expect(avis().length, 'l’avis d’un recherché en vue en dit plus').toBeGreaterThan(cache.length);
  });

  it('sans piste, se cherche au lieu du mandat ; pistée, à sa cachette ; débusqué, il est sommé au tour suivant', () => {
    const { banc, larrons, limiers, issues } = traqueCachee();
    const lieux = () => lieuxDeLaCible(banc.getState(), chasses(banc, limiers)[0]);
    const jets = poserLesDes({ ragot: [99, 1], perception: [99, 1], intimidation: [1], calme: [99] });
    expect(lieux()).toEqual([B]);
    jouerLeTour(banc);
    expect([[...jets], issues()]).toEqual([['ragot'], []]);
    jouerLeTour(banc);
    expect([issues(), lieux()]).toEqual([['piste'], [A]]);
    const recit = () => banc.getState().objectives.find((o) => o.mandat)!.texte;
    expect(recit()).toContain('Se cache à');
    jouerLeTour(banc);
    expect(jets, 'plus rien à apprendre en B').toHaveLength(2);
    placer(banc, limiers, A);
    jouerLeTour(banc);
    expect(compagnieParId(banc.getState(), larrons)?.cachee, 'piste perdue').toBe(true);
    jouerLeTour(banc);
    expect([issues(), compagnieParId(banc.getState(), larrons)?.cachee]).toEqual([['piste', 'debusque'], undefined]);
    expect(recit()).toContain(' Vu à');
    expect(recit()).not.toContain('Se cache à');
    jouerLeTour(banc);
    expect(issues()).toEqual(['piste', 'debusque', 'pris']);
  });

  // VDM 39 l.275
  it('qui ne laisse aucune trace ne se piste pas, tant que l’effet dure', () => {
    const { banc, larrons, issues } = traqueCachee();
    const porter = (effectId?: 'sans-trace') => banc.setState((s) => ecrireActeur(s, 'r1', (h) => ({ ...h, activeEffects: effectId ? [{ label: fixtureText('Sort'), bonus: 0, duration: { scale: 'permanent' }, effectId }] : [] })));
    porter('sans-trace');
    poserLesDes({ ragot: [1, 1] });
    jouerLeTour(banc);
    expect([issues(), compagnieParId(banc.getState(), larrons)?.cachee]).toEqual([['sansTrace'], true]);
    porter();
    jouerLeTour(banc);
    expect(issues()).toEqual(['sansTrace', 'piste']);
  });

  // RM 48 l.419
  it('« Chemin égaré » : qui suit le lanceur perd sa trace', () => {
    const { banc, larrons, issues } = traqueCachee();
    const r1 = heros(banc, 'r1');
    applyCast(banc.getState, banc.setState, PASSE, r1, [r1], garanti(effectiveSpellOf({ spellId: 'chemin-egare' } as Parameters<typeof effectiveSpellOf>[0], r1, banc.getState().catalogue), 'sort', 'Chemin égaré'), jet(0), false, undefined, {});
    poserLesDes({ ragot: [1] });
    jouerLeTour(banc);
    expect([issues(), compagnieParId(banc.getState(), larrons)?.cachee]).toEqual([['sansTrace'], true]);
  });

  // ISS 11 l.61 ; MDG 53 l.34
  it('la piste d’un blessé se suit au contexte qui l’aide, et finit le Sort de qui débusque sa proie', () => {
    const debusquer = (blessures: number, de: number) => {
      const { banc, limiers, issues } = traqueCachee();
      const sort = (id: string, op: GameOp) => banc.setState((s) => ecrireActeur(s, 'l1', (h) => {
        const l1 = { ...structuredClone(h), skills: [{ id: 'pistage', characteristic: 'initiative' as const, advances: 10 }] };
        applyOps(l1, [op], { idNeuf: idsDeTest, auteurId: 'l1', caster: l1, sourceSpellId: id, sourceSpell: { spellId: id, casterId: 'l1', label: id }, catalogue: CATALOGUE } as never);
        return l1;
      }));
      sort('flair', { op: 'testMod', amount: 40, skills: [{ id: 'pistage' }], contexte: 'pisteDeBlesse' } as GameOp);
      sort('piste', { op: 'effetsDeclenches', effects: [{ trigger: 'onProieTrouvee', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'leverLEffetDurable', spell: { id: 'piste' } }] } } }] } as unknown as GameOp);
      banc.setState((s) => ecrireActeur(s, 'r1', (h) => ({ ...h, wounds: { ...h.wounds, current: h.wounds.max - blessures } })));
      poserLesDes({ ragot: [1] });
      jouerLeTour(banc);
      placer(banc, limiers, A);
      poserLesDes({ pistage: [de], perception: [99] });
      jouerLeTour(banc);
      return [issues(), (heros(banc, 'l1').activeEffects ?? []).some((e) => e.effects)];
    };
    expect([debusquer(0, 1), debusquer(0, 60), debusquer(1, 60)]).toEqual([[['piste', 'debusque'], false], [['piste'], true], [['piste', 'debusque'], false]]);
  });

  it.each([[undefined, undefined, false], ['chasser/r1', undefined, true], ['chasser/r1', 3, false]] as const)('Seigneur de la chasse, la proie désignée « %s », en un lieu de Taille %s : un Pistage à 90 trouve sa trace : %s (LDB 43 l.204)', (proie, taille, trouve) => {
    const { banc, limiers, issues } = traqueCachee();
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === A && taille ? { ...p, taille } : p)) } }));
    banc.setState((s) => ecrireActeur(s, 'l1', (h) => ({ ...h, skills: [{ id: 'pistage', characteristic: 'initiative' as const, advances: 10 }] })));
    poserLesDes({ ragot: [1] });
    jouerLeTour(banc);
    placer(banc, limiers, A);
    if (proie) {
      const l1 = heros(banc, 'l1'), cat = banc.getState().catalogue;
      const { effects } = garanti(entreeDe('spells', 'seigneur-de-la-chasse', cat), 'sort', 'Seigneur de la chasse');
      const offertes = effects?.kind === 'choix' ? optionsAdmises(effects.options, l1, l1, cat, faitsDuLieu(banc.getState)) : [];
      expect(offertes.map((o) => o.id)).toContain(proie);
      const spell = garanti(effectiveSpellOf({ spellId: 'seigneur-de-la-chasse', effetAuChoix: proie } as Parameters<typeof effectiveSpellOf>[0], l1, cat), 'sort', 'Seigneur de la chasse');
      applyCast(banc.getState, banc.setState, PASSE, l1, [l1], spell, jet(0), false, undefined, {});
    }
    rendreLesDes();
    lesDesA(9, 90, () => jouerLeTour(banc));
    expect(issues()).toEqual(trouve ? ['piste', 'debusque'] : ['piste']);
  });

  it('se garde caché à la sauvegarde, avec sa piste', () => {
    const { banc, larrons } = traqueCachee();
    poserLesDes({ ragot: [1] });
    jouerLeTour(banc);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), DATE)), null, CATALOGUE);
    const { data } = lue as { data: { objectives: unknown[]; compagnies: { id: string }[] } };
    expect(data.objectives).toMatchObject([{ mandat: { piste: true } }]);
    expect(data.compagnies.find((c) => c.id === larrons)).toMatchObject({ cachee: true });
  });

  it('la fenêtre du renseignement ouverte se reprend à la sauvegarde', () => {
    const { banc } = traqueCachee();
    banc.getState().recruterLeHeros(engage('g1'));
    prendre(banc, ID_DE_LA_COMPAGNIE_DU_GROUPE, B, 'r1');
    poserLesDes({ ragot: [1] });
    chasserLeTour(banc.getState, banc.setState, [ID_DE_LA_COMPAGNIE_DU_GROUPE]);
    draineCascade(banc.getState, 1);
    expect(banc.getState().pendingCascade, 'le pot-de-vin s’offre').not.toBeNull();
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), DATE)), null, CATALOGUE);
    if (typeof lue === 'string') throw new Error(lue);
    banc.setState({ ...chargerLaSave(lue, CATALOGUE).etat } as never);
    expect(banc.getState().pendingCascade, 'rouverte').not.toBeNull();
    drainer(banc);
    expect(banc.getState().objectives.filter((o) => o.mandat?.piste).map((o) => o.porteur)).toEqual([undefined]);
  });

  it('se lève sous un plafond, caché à l’entour du tableau, sous un mandat tiré, sans un fait', () => {
    const { banc } = ouvrir(carteAPanneaux(B));
    banc.getState().recruterLeHeros(engage('g1'));
    placer(banc, ID_DE_LA_COMPAGNIE_DU_GROUPE, A);
    const levees = { [LARRONS]: { profil: 'troupe', label: 'Recherché', rythme: 1, plafond: 2, cachee: true, puis: [{ op: 'tirageCommun', table: { id: 'mandat-du-tribunal' }, target: 'heros' }] } };
    banc.setState((s) => ({ reglageDuTour: { ...s.reglageDuTour!, levees: levees as never } }));
    const entrees = capterLesEntrees(banc);
    jouer(banc, 'g1', { op: 'leverDesCompagnies', faction: { id: LARRONS }, count: 3 });
    drainer(banc);
    const leves = banc.getState().compagnies.filter((c) => c.faction === LARRONS);
    expect(leves.map((c) => c.cachee)).toEqual([true, true]);
    expect(mandatsOuverts(banc.getState()).map((m) => [m.compagnie, m.mandat.lieu])).toEqual(leves.map((c) => [c.id, B]));
    expect(entrees.filter((e) => e.sorte === 'tour')).toEqual([]);
    jouer(banc, 'g1', { op: 'leverDesCompagnies', faction: { id: LARRONS }, count: 1 });
    expect(entrees.slice(-1), 'au plafond').toEqual([{ sorte: 'refus', raison: { motif: 'leveeAuPlafond', faction: { id: LARRONS } } }]);
  });

  it('un transfuge sort des rangs qui le recherchent : nul ne s’engage, et une compagnie d’un seul n’en perd aucun', () => {
    const { banc, ids: [payeurs] } = ouvrir(carteAPanneaux(B), [PAYEURS, B, 'p1', 'p2', 'p3']);
    const levees = { [LARRONS]: { profil: 'troupe', label: 'Déserteur', rythme: 1, plafond: 9, cachee: true, transfugeDe: PAYEURS } };
    banc.setState((s) => ({ reglageDuTour: { ...s.reglageDuTour!, levees: levees as never } }));
    jouer(banc, 'p1', { op: 'leverDesCompagnies', faction: { id: LARRONS }, count: 3 });
    drainer(banc);
    const { compagnies } = banc.getState();
    const rangs = compagnies.map((c) => effectifDeLaCompagnie(banc.getState(), c.id).map((h) => h.id));
    expect(compagnies.filter((c) => c.id === payeurs || c.faction === LARRONS).map((c) => rangs[compagnies.indexOf(c)])).toEqual([['p1'], ['p3'], ['p2']]);
    expect(rangs.flat().sort()).toEqual(['p1', 'p2', 'p3']);
  });

  describe('le dé de la cachette (#7589)', () => {
    /** Un banc dont chaque lieu a le tableau de B pour plus proche, et une levée cachée par clôture sous `plafond`. */
    const aLever = (plafond: number): Banc => {
      const { banc } = ouvrir(carteAPanneaux(B));
      banc.getState().recruterLeHeros(engage('g1'));
      placer(banc, ID_DE_LA_COMPAGNIE_DU_GROUPE, A);
      const levees = { [LARRONS]: { profil: 'troupe', label: 'Recherché', rythme: 1, plafond, cachee: true, puis: [] } };
      banc.setState((s) => ({ reglageDuTour: { ...s.reglageDuTour!, levees: levees as never } }));
      return banc;
    };
    const lever = (banc: Banc, count: number) => jouer(banc, 'g1', { op: 'leverDesCompagnies', faction: { id: LARRONS }, count });
    const caches = (banc: Banc) => banc.getState().compagnies.filter((c) => c.faction === LARRONS).map((c) => c.position);
    /** Chaque entrée du journal qui dit un dé de cachette : sa sorte, hors de la vue du groupe ou non, et combien elle en dit. */
    const desDeCachette = (banc: Banc) => banc.getState().journal.flatMap((e): [string, boolean, number][] => {
      const des = (e.sorte === 'tirages' ? e.entrees : [e]).filter((d) => d.sorte === 'de' && !!d.libelle?.startsWith(t('tour.cachette')));
      return des.length ? [[e.sorte, e.ailleurs === true, des.length]] : [];
    });
    const tireeDuFlux = (banc: Banc) => tirerUn(LIEUX, fluxDerive(battleRng().graine(), 'cachette', banc.getState().compagnies.length));
    const aDesFixes = (corps: () => void) => {
      const avant = desFixes();
      setDesFixes(true);
      setCadence('manuel');
      try { corps(); } finally { setDesFixes(avant); setCadence('auto'); }
    };

    it('dés fixés éteints, aucune fenêtre : la face du flux dérivé de l’état du tirage, que l’étape ne consomme pas', () => {
      const banc = aLever(1);
      const temoin = aLever(1);
      const attendu = [{ lieu: tireeDuFlux(temoin) }];
      temoin.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.filter((p) => p.id === B), routes: [] } }));
      placer(temoin, ID_DE_LA_COMPAGNIE_DU_GROUPE, B);
      const graine = battleRng().graine();
      const graineApres = (b: Banc) => { seedBattleRng(graine); lever(b, 1); return battleRng().graine(); };
      const sansDe = graineApres(temoin);
      expect(graineApres(banc), 'témoin : à un seul lieu, aucun dé, le même tirage').toBe(sansDe);
      expect(banc.getState().pendingCascade).toBeNull();
      expect(caches(banc)).toEqual(attendu);
      expect(desDeCachette(banc)).toEqual([['tirages', true, 1]]);
    });

    it('dés fixés, le siège du monde pose la face ; elle ne vaut que pour la première levée, la suivante a son dé', () => {
      const banc = aLever(2);
      aDesFixes(() => {
        lever(banc, 2);
        for (const [rang, face] of [[0, 5], [1, 2]] as const) {
          const de = avanceJusquAuGenre(banc.getState, 'cacherLaLevee');
          expect([de.worldOwner, de.de?.spec, caches(banc)], `levée ${rang + 1}`).toEqual([true, { n: 1, sides: LIEUX.length }, [E, B].slice(0, rang).map((lieu) => ({ lieu }))]);
          avanceEtapeCascade(banc.getState, () => face);
        }
        drainer(banc);
        expect(caches(banc)).toEqual([{ lieu: E }, { lieu: B }]);
        expect(desDeCachette(banc).reduce((n, [, , des]) => n + des, 0)).toBe(2);
        expect(desDeCachette(banc).every(([sorte, ailleurs]) => sorte === 'tirages' && ailleurs)).toBe(true);
      });
    });

    it('à la clôture du tour, le tour suivant ne s’ouvre qu’après elle', () => {
      const banc = aLever(1);
      aDesFixes(() => {
        banc.setState((s) => ({ reglageDuTour: { ...s.reglageDuTour!, duree: MINUTES_PER_DAY } }));
        const { numero } = banc.getState().tourDeCampagne!;
        banc.getState().ouvrirLeLieu();
        banc.getState().resoudreLeTour();
        banc.reprendreTout();
        expect(banc.getState().refus).toBeNull();
        avanceJusquAuGenre(banc.getState, 'cacherLaLevee');
        expect([banc.getState().tourDeCampagne!.numero, caches(banc)]).toEqual([numero, []]);
        draineCascade(banc.getState, 200, () => 3, () => 'oui');
        expect([banc.getState().tourDeCampagne!.numero, caches(banc).length]).toEqual([numero + 1, 1]);
      });
    });
  });
});

describe('le combat', () => {
  const tuer = (banc: Banc) => banc.setState((s) => ecrireActeur(s, 'r1', (h) => ({ ...h, dead: true })));

  it('mort, la prime du mort est due ; dû vivant, le mandat est perdu', () => {
    for (const [mort, issue] of [[{ brass: 240 }, 'mort'], [undefined, 'perdu']] as const) {
      const { banc, larrons, limiers, issues } = traque(mort ? { mort } : {}, 'odieux');
      tuer(banc);
      remplirAuCombat(banc.getState, banc.setState, [limiers], [larrons], new Set());
      expect(issues()).toEqual([issue]);
      if (mort) expect(chasses(banc, limiers)).toMatchObject([{ montantAuSolde: 240 }]);
      relireLesConditionsDEtat(banc.getState, banc.setState);
      expect(chasses(banc, limiers)).toHaveLength(mort ? 1 : 0);
    }
  });

  it('vivant, il est pris ; mort avant le combat, il ne compte pas ; le camp vaincu ne prend personne', () => {
    const { banc, larrons, limiers, issues } = traque({}, 'odieux');
    remplirAuCombat(banc.getState, banc.setState, [larrons], [limiers], new Set());
    expect(issues()).toEqual([]);
    remplirAuCombat(banc.getState, banc.setState, [limiers], [larrons], new Set(['r1']));
    expect(issues()).toEqual([]);
    remplirAuCombat(banc.getState, banc.setState, [limiers], [larrons], new Set());
    expect(issues()).toEqual(['pris']);
    expect(compagnieParId(banc.getState(), larrons)?.reserve.map((m) => m.heros.id)).toEqual(['r1']);
  });
});

describe('au tour de campagne', () => {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...Object.fromEntries(Object.entries(LIVRE).map(([f, ajouts]) => [f, [...(BIBLIOTHEQUE as Record<string, readonly unknown[]>)[f], ...ajouts]])), 'mass-battle.json': BATAILLE_DE_FIXTURE } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));

  /** Joue `corps` sur la partie lancée, un panneau en B, ses lieux tous en ville : les larrons, `r1` recherché en B pour le
   *  délit `gravite`, au lieu `cible`, les limiers au lieu `depart`, et, au lieu `mourant`, des errants sans pilote dont `b1` debout, sans Blessure ni Destin, perd son sang. */
  function surLaPartie(rencontres: 'jouees' | 'resumees', { gravite, cible, depart, mourant }: { gravite: Gravite; cible: IdDeLieu; depart: IdDeLieu; mourant?: IdDeLieu }, corps: (o: PartieAuGroupe, larrons: string, limiers: string) => void): void {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const profils = { servants: { ...CONQUERANTS, ordres: { buts: { servir: 1 }, portee: 10 } }, tapis: { ...CONQUERANTS, ordres: { buts: { defendre: 1 }, portee: 10 } } };
    const jeuDuBanc = { ...jeu({ ...REGLAGE, rencontres }), profilsDeCompagnie: profils };
    const o = ouvrirLeLancement(ENTREES, jeuDuBanc, () => lancementDuProjet({ scenes, worldMap: enVilleSur(carteAPanneaux(B)), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    const larrons = poser(o, 'tapis', LARRONS, cible, 'r1');
    const limiers = poser(o, 'servants', LIMIERS, depart, 'l1');
    if (mourant) poserSous(o, 'Errants', ['b1'], mourant, null, undefined, o.partie.etat().catalogue);
    const save = snapshotSave(o.partie.etat(), DATE);
    o.partie.fermer();
    const etats: Record<string, (h: Combatant) => Combatant> = {
      r1: (h) => ({ ...h, casier: { mandats: [{ lieu: B, vivant: PRIME, gravite }] } }),
      b1: (h) => ({ ...h, fate: 0, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'hemorragique', value: 5 }] as never }),
    };
    const compagnies = save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: etats[m.heros.id]?.(m.heros) ?? m.heros })) }));
    const p = rouvrirLaSauvegarde({ ...save, data: { ...save.data, compagnies } }, jeuDuBanc, () => {});
    try { corps(p, larrons, limiers); } finally { p.partie.fermer(); }
  }
  const poser = (o: PartieAuGroupe, profil: 'servants' | 'tapis', faction: string, lieu: string, ...membres: string[]) => poserSous(o, profil, membres, lieu, faction, profil, o.partie.etat().catalogue);
  const tour = (o: PartieAuGroupe) => resoudreAuSiege(o);
  const issues = (o: PartieAuGroupe) => faitsDuTour(o).flatMap((f) => (f.genre === 'chasse' ? [f.issue] : []));

  it('la compagnie de l’IA au but `servir` prend l’avis, gagne le lieu de sa cible, la prend et touche la prime', () => {
    surLaPartie('resumees', { gravite: 'modere', cible: C, depart: A }, (o, larrons, limiers) => {
      const primes = () => faitsDuTour(o).flatMap((f) => (f.genre === 'objectif-rempli' ? [{ porteur: f.porteur?.id, paye: f.paye, enEntier: f.enEntier }] : []));
      poserLesDes({ intimidation: [1], calme: [99] });
      for (let n = 0; n < 12 && !primes().length; n++) tour(o);
      expect(issues(o)).toEqual(['pris']);
      expect(primes()).toEqual([{ porteur: limiers, paye: PRIME, enEntier: true }]);
      expect(o.partie.etat().objectives.filter((x) => x.porteur && 'compagnie' in x.porteur && x.porteur.compagnie === limiers)).toEqual([]);
      expect(o.partie.etat().compagnies.some((c) => c.id === larrons), 'vidée, la compagnie du captif reste tant qu’il lui reviendra').toBe(o.partie.etat().detenus.length > 0);
    });
  });

  it('qui refuse de se rendre est combattu au tour suivant, au lieu qui n’en change pas de main ; le vainqueur le prend', () => {
    surLaPartie('jouees', { gravite: 'odieux', cible: B, depart: B }, (o, larrons, limiers) => {
      poserLesDes({ intimidation: [99], calme: [1] });
      for (let n = 0; n < 4 && !issues(o).length; n++) tour(o);
      expect(issues(o)).toEqual(['refus']);
      tour(o);
      const { rencontres } = o.partie.etat().tourDeCampagne!;
      expect(rencontres.map((x) => ('camps' in x ? x.camps.flat() : []).sort())).toEqual([[larrons, limiers].sort()]);
      const derivee = partieDeLaRencontre(snapshotSave(o.partie.etat(), DATE));
      expect(derivee.data.objectives, 'la chasse suit dans la partie de la rencontre').toMatchObject([{ mandat: { target: 'r1', refus: true } }]);
    });
  });

  it('battu, il est pris ; qui fuit le combat debout, ou dont le camp est battu après sa fuite, ne l’est pas : il est sommé de nouveau', () => {
    for (const [issue, enfuis, attendu] of [['defaite', [], ['refus', 'pris']], ['defaite', ['r1'], ['refus', 'refus']], ['fuite', [], ['refus', 'refus']]] as const) {
      surLaPartie('jouees', { gravite: 'odieux', cible: B, depart: B }, (o, larrons, limiers) => {
        poserLesDes({ intimidation: [99], calme: [1] });
        for (let n = 0; n < 4 && !issues(o).length; n++) tour(o);
        tour(o);
        const [rencontre] = o.partie.etat().tourDeCampagne!.rencontres;
        expect('camps' in rencontre && rencontre.camps).toEqual([[larrons], [limiers]]);
        poserLesDes({ intimidation: [99], calme: [1] });
        expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapportDeLaRencontre(o.partie.etat(), issue), enfuis, journal: [] })).issue).toBe('appliquee');
        expect(issues(o)).toEqual(attendu);
        expect(o.partie.etat().objectives.some((x) => x.mandat?.target === 'r1')).toBe(attendu[1] === 'refus');
      });
    }
  });

  it('le temps que prend un avis peut coucher le blessé d’une compagnie en ordre de marche : elle tient son lieu', () => {
    surLaPartie('resumees', { gravite: 'modere', cible: C, depart: B, mourant: C }, (o) => {
      const errants = garanti(o.partie.etat().compagnies.find((c) => c.label === 'Errants'), C, 'compagnie du mourant').id;
      const route = garanti(o.partie.etat().worldMap!.routes.find((r) => r.a.id === C || r.b.id === C), C, 'route du lieu');
      auSiege(o, 'ordonner', [errants, { verbe: 'deplacer', route: route.id, vers: { lieu: route.a.id === C ? route.b.id : route.a.id }, mode: 'pied' }]);
      expect(Object.keys(o.partie.etat().tourDeCampagne!.ordres)).toEqual([errants]);
      tour(o);
      expect(faitsDuTour(o).flatMap((f) => (f.genre === 'ordre' && f.compagnie.id === errants ? [f.vers] : []))).toEqual([null]);
      expect(faitsDuTour(o).filter((f) => f.genre === 'depart' && f.compagnie.id === errants)).toEqual([]);
    });
  });
});
