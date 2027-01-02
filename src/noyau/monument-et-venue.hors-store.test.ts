/**
 * LE MONUMENT, LE LIEU DE DIVERTISSEMENT ET LA COMMUNION (MyEdO/game#5480, lot E-a) : toute op « pour la prochaine aventure »
 * jouée pendant un interlude attend sa clôture (`closeOps`) ; le séjour au Monument fait de la Prière une Compétence de
 * base et ouvre sa Bénédiction, +20 à qui la connaît ; celui au Lieu de divertissement fait retirer tous les pions
 * d'Exténué par la Détermination ; la Communion inverse les Tests de Prière de la Bénédiction d'un Monument ; la Faveur des
 * cieux donne +20 à tout le groupe sur les Bénédictions ouvertes ; la Construction choisit la divinité, puis une
 * Bénédiction des siennes ; la porte de sauvegarde.
 * Lustria 86 l.82, l.90 ; Lustria 87 l.143 ; Lustria 88 l.23, l.27 ; #6733
 *
 * Sortes, Activités, divinités et rangée DÉCLARÉES par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { MAIN_RENDUE } from './effets/marche';
import { applyLeafOps } from './effets/ops';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { clore, pratiquer } from './interlude.testkit';
import { nourri } from '../engine/privation.testkit';
import { jouerLaRangee } from './rangeesDeTable';
import { possesses } from '../engine/skills';
import { castPenaltyMod, prayerTalentMissing } from '../engine/canauxDeMagie';
import { sortsDisponibles } from '../engine/sortsDuPnj';
import { reverseAvailable } from '../engine/reverseToken';
import { cibleDuTest } from '../engine/tests';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import type { BattleState } from './etatDeBataille';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { MapPlace, PlaceService } from './worldMap';

const source = { book: 'lustria', page: 212 };
const MONUMENT = 'monument-de-fixture';
const VENUE = 'venue-de-fixture';
const CHANTIER = 'chantier-de-fixture';
const COMMUNION = 'communion-de-fixture';
/** Deux Bénédictions de la base, et deux divinités de fixture : `DIEU` les donne toutes deux, `AILLEURS` la première. */
const [BENI, AUTRE] = collectionDuCatalogue('spells', catalogueDuProcessus()).filter((sp) => sp.famille === 'beni').map((sp) => sp.id);
const DIEU = 'dieu-de-fixture';
const AILLEURS = 'autre-dieu-de-fixture';
const niveau = (ops: object[]) => ({ price: { montant: { brass: 0 }, payeur: 'groupe' }, apporte: { auSejour: { ops } }, source });
const LIVRE = {
  'lieux-services.json': [
    { id: MONUMENT, type: 'lieux-services', label: 'Monument de fixture', niveaux: [niveau([
      { op: 'competenceDeBase', skill: { id: 'priere' }, pourLaProchaineAventure: 'pendant' },
      { op: 'sortOuvert', mod: 20, pourLaProchaineAventure: 'pendant' },
    ])] },
    { id: VENUE, type: 'lieux-services', label: 'Venue de fixture', niveaux: [niveau([{ op: 'retraitParDetermination', etat: { id: 'extenue' }, pourLaProchaineAventure: 'pendant' }])] },
  ],
  'gods.json': [
    { id: DIEU, type: 'gods', label: 'Dieu de fixture', blessings: [BENI, AUTRE], miracles: [], associatedSkills: ['priere'] },
    { id: AILLEURS, type: 'gods', label: 'Autre dieu de fixture', blessings: [BENI], miracles: [], associatedSkills: ['priere'] },
  ],
  'activities.json': [
    {
      type: 'activities', id: CHANTIER, label: 'Chantier de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'effet', effet: { type: 'batir', sortes: [MONUMENT] } },
    },
    {
      type: 'activities', id: COMMUNION, label: 'Communion de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'grantReverseToken', skill: { id: 'priere' }, deLaBenediction: true, illimite: true, pourLaProchaineAventure: 'pendant' }] } },
      when: { kind: 'etablissements', sortes: [MONUMENT], min: 1, enFonction: true }, refus: { texte: 'Fixture : sans Monument.' },
    },
  ],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const CAT = catalogueAvec(LIVRE);
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CAT);
/** La Faveur des cieux : +20 aux Prières des Bénédictions ouvertes, pour le groupe. Lustria 87 l.143 */
const FAVEUR = {
  id: 'faveur-de-fixture', label: 'Faveur de fixture', ops: [] as GameOp[],
  consequence: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'castPenalty', skill: { id: 'priere' }, mod: 20, spell: 'ouvert', pourLaProchaineAventure: 'pendant' }] } },
} as never;

const ICI = lieuDeTest('colonie');
let rang = 0;
const etablissement = (id: string, benediction?: string): PlaceService =>
  ({ id: etablissementDeTest(`${id}-${rang++}`), kind: { id: sorte(id) }, niveau: 1, ...(benediction ? { benediction: { id: benediction }, dieu: { id: DIEU } } : {}) } as PlaceService);
const lieu = (services: PlaceService[]): MapPlace => ({ id: ICI, label: ICI, pos: { x: 0, y: 0 }, scene: { id: ICI }, services });
const heros = (id: string, sur: Partial<Combatant> = {}): Combatant => ({ ...combattantDeTest({ id, label: id, camp: 'groupe' }), ...sur });

/** Le banc des héros `party` au lieu fait de `services`. */
function monter(services: PlaceService[], party: Combatant[] = [heros('a')]): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 11, desFixes: true, etat: { party: party.map(nourri) } });
  banc.setState((s) => ({ worldMap: { id: 'w', label: 'W', routes: [], places: [lieu(services)] }, ...avecLaPosition(s, { lieu: ICI }) }));
  return banc;
}
/** L'interlude ouvert, le tirage dénoué sur les rangées sans effet. */
function ouvrir(banc: Banc): Banc {
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  draineCascade(banc.getState, 80, poseSansEffet);
  return banc;
}
const h = (banc: Banc, id = 'a') => banc.getState().party.find((x) => x.id === id)!;
const differees = (banc: Banc, id = 'a') => (banc.getState().interlude?.perHero[id].closeOps ?? []).flatMap((l) => l.ops.map((o) => o.op));
const benie = (spell: string) => entreeDe('spells', spell, CAT)!;
const PRIERE = { id: 'priere' };

describe('le séjour au Monument (Lustria 86 l.82)', () => {
  it('pendant l’interlude, rien n’agit ; après la clôture, Prière de base et Bénédiction lançable sans Béni, sans +20 qui ne la connaît pas', () => {
    const banc = ouvrir(monter([etablissement(MONUMENT, BENI)]));
    const pendant = [possesses(h(banc), PRIERE, CAT), prayerTalentMissing(h(banc), benie(BENI), CAT), differees(banc)];
    clore(banc);
    expect([pendant, possesses(h(banc), PRIERE, CAT), prayerTalentMissing(h(banc), benie(BENI), CAT), prayerTalentMissing(h(banc), benie(AUTRE), CAT),
      sortsDisponibles(h(banc), CAT).includes(BENI), castPenaltyMod(h(banc), 'priere', BENI, CAT)])
      .toEqual([[false, 'beni', ['competenceDeBase', 'sortOuvert']], true, null, 'beni', true, 0]);
  });

  it('+20 à qui connaît la Bénédiction, l’eût-il apprise pendant l’interlude ; rien sur un autre sort', () => {
    const banc = ouvrir(monter([etablissement(MONUMENT, BENI)], [heros('a', { spells: [BENI, AUTRE] }), heros('b')]));
    banc.setState((s) => ({ party: s.party.map((x) => (x.id === 'b' ? { ...x, spells: [BENI] } : x)) }));
    clore(banc);
    expect([castPenaltyMod(h(banc), 'priere', BENI, CAT), castPenaltyMod(h(banc, 'b'), 'priere', BENI, CAT), castPenaltyMod(h(banc), 'priere', AUTRE, CAT)]).toEqual([20, 20, 0]);
  });
});

describe('le séjour au Lieu de divertissement (Lustria 86 l.90)', () => {
  const mkBattle = (c: Combatant): BattleState => ({
    combatants: [c], order: [c.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as BattleState);
  const extenuesApres = (services: PlaceService[]) => {
    const banc = ouvrir(monter(services));
    clore(banc);
    banc.setState({ mode: 'battle', battle: mkBattle({ ...h(banc), resolve: 1, conditions: [{ id: 'extenue', value: 3 }] }) });
    banc.getState().depenserLaDetermination('a', 'retirerUnEtat', 'extenue');
    const c = banc.getState().battle!.combatants[0];
    return [c.conditions.find((x) => x.id === 'extenue')?.value ?? 0, c.resolve];
  };

  it('la Détermination retire tous les Exténués après un séjour, un seul sans lui', () => {
    expect([extenuesApres([etablissement(VENUE)]), extenuesApres([])]).toEqual([[0, 0], [2, 0]]);
  });
});

describe('la Communion avec les Anciens (Lustria 88 l.23, l.27)', () => {
  const ECHEC = 71;
  const inversible = (c: Combatant, sort: string, horsAventure?: true) => reverseAvailable(c, { skill: PRIERE, sort, ...(horsAventure ? { horsAventure } : {}) }, ECHEC, cibleDuTest(50), undefined, undefined, CAT);

  it('un seul Monument : pris d’office ; le jeton vaut en aventure, sur sa Bénédiction seulement, après la clôture', () => {
    const banc = ouvrir(monter([etablissement(MONUMENT, BENI)]));
    pratiquer(banc.getState, 'a', COMMUNION);
    const pendant = inversible(h(banc), BENI);
    clore(banc);
    expect([pendant, inversible(h(banc), BENI), inversible(h(banc), AUTRE), inversible(h(banc), BENI, true)]).toEqual([false, true, false, false]);
  });

  it('deux Monuments : l’établissement se choisit, sinon rien ; sans Monument, l’Activité est refusée', () => {
    const [premier, second] = [etablissement(MONUMENT, BENI), etablissement(MONUMENT, AUTRE)];
    const sansChoix = ouvrir(monter([premier, second]));
    pratiquer(sansChoix.getState, 'a', COMMUNION);
    const choisi = ouvrir(monter([premier, second]));
    pratiquer(choisi.getState, 'a', COMMUNION, { etablissement: cleDuNoeud({ lieu: ICI, etablissement: second.id }) });
    const sansMonument = ouvrir(monter([]));
    const avant = sansMonument.getState().interlude!.perHero.a.left;
    pratiquer(sansMonument.getState, 'a', COMMUNION);
    clore(choisi);
    expect([differees(sansChoix).includes('grantReverseToken'), inversible(h(choisi), AUTRE), inversible(h(choisi), BENI), sansMonument.getState().interlude!.perHero.a.left - avant])
      .toEqual([false, true, false, 0]);
  });
});

describe('la Faveur des cieux (Lustria 87 l.143)', () => {
  it('tout le groupe gagne +20 aux Prières des Bénédictions ouvertes, après la clôture ; rien sur un sort qu’aucun séjour n’ouvre', () => {
    const banc = ouvrir(monter([etablissement(MONUMENT, BENI)], [heros('a'), heros('b')]));
    jouerLaRangee(banc.getState, banc.setState, FAVEUR, [h(banc)], 'chaqueHeros');
    const pendant = [differees(banc), differees(banc, 'b')];
    clore(banc);
    const mods = ['a', 'b'].map((id) => [castPenaltyMod(h(banc, id), 'priere', BENI, CAT), castPenaltyMod(h(banc, id), 'priere', AUTRE, CAT)]);
    expect([pendant, mods]).toEqual([[['competenceDeBase', 'sortOuvert', 'castPenalty'], ['competenceDeBase', 'sortOuvert', 'castPenalty']], [[20, 0], [20, 0]]]);
  });
});

describe('la Construction d’un Monument choisit sa divinité, puis une Bénédiction des siennes (Lustria 86 l.82 ; #6733)', () => {
  const bati = (banc: Banc) => (banc.getState().worldMap!.places[0].services ?? []).map((sv) => [sv.dieu?.id, sv.benediction?.id]);
  const construire = (choix: { dieu?: string; benediction?: string }) => {
    const banc = ouvrir(monter([]));
    pratiquer(banc.getState, 'a', CHANTIER, { batiment: sorte(MONUMENT), ...choix });
    return bati(banc);
  };

  it('bâti avec la divinité et la Bénédiction choisies ; sans l’une, ou une Bénédiction hors de sa divinité, la composition est refusée', () => {
    expect([
      construire({ dieu: DIEU, benediction: AUTRE }),
      construire({ benediction: AUTRE }),
      construire({ dieu: DIEU }),
      construire({ dieu: AILLEURS, benediction: AUTRE }),
    ]).toEqual([[[DIEU, AUTRE]], [], [], []]);
  });
});

describe('la porte de sauvegarde (Lustria 86 l.82, l.90)', () => {
  it('garde la Bénédiction d’un établissement, sa divinité et les effets neufs ; refuse un Monument sans Bénédiction, sans divinité ou d’une Bénédiction hors de sa divinité, et l’une ou l’autre sur une sorte qui ne la lit pas', () => {
    const banc = ouvrir(monter([etablissement(MONUMENT, BENI), etablissement(VENUE)]));
    clore(banc);
    type Lue = { data: { party: Combatant[]; worldMap: { places: { services: { benediction?: { id: string }; dieu?: { id: string } }[] }[] } } };
    const sauvee = () => JSON.parse(sauverLeBanc(banc)) as Lue;
    const lue = (save: Lue) => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
    const aller = sauvee();
    const relue = lue(aller) as unknown as Lue;
    const effets = (s: Lue) => s.data.party[0].activeEffects?.filter((e) => !e.vivresAssures).map((e) => [e.passive, e.sortOuvert, e.retraitParDetermination]);
    const fautes = [
      (s: Lue) => { delete s.data.worldMap.places[0].services[0].benediction; },
      (s: Lue) => { delete s.data.worldMap.places[0].services[0].dieu; },
      (s: Lue) => { s.data.worldMap.places[0].services[0].benediction = { id: AUTRE }; s.data.worldMap.places[0].services[0].dieu = { id: AILLEURS }; },
      (s: Lue) => { s.data.worldMap.places[0].services[1].benediction = { id: BENI }; },
      (s: Lue) => { s.data.worldMap.places[0].services[1].dieu = { id: DIEU }; },
    ].map((faute) => {
      const save = sauvee();
      faute(save);
      return lue(save);
    });
    expect([relue.data.worldMap.places[0].services.map((sv) => [sv.benediction?.id, sv.dieu?.id]), effets(relue), fautes])
      .toEqual([[[BENI, DIEU], [undefined, undefined]], effets(aller), Array(5).fill('sceneInvalide')]);
    expect(effets(aller)).toEqual([[[{ op: 'competenceDeBase', skill: { id: 'priere' }, pourLaProchaineAventure: 'pendant' }], undefined, undefined], [undefined, { spell: BENI, mod: 20, dieu: DIEU }, undefined], [undefined, undefined, 'extenue']]);
  });
});

describe('le report « pendant la prochaine aventure » (Lustria 86 l.82 ; LDB 23 l.207, l.122)', () => {
  /** Chaque op de la base vivante au `pourLaProchaineAventure` `sens`, où qu'elle vive (rangée, conséquence, Activité, séjour). */
  const opsDeLaBase = (sens: 'pendant' | 'jusquALaFin'): GameOp[] => {
    const ops: GameOp[] = [];
    const visiter = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(visiter);
      else if (v && typeof v === 'object') {
        if (typeof (v as { op?: unknown }).op === 'string' && (v as { pourLaProchaineAventure?: unknown }).pourLaProchaineAventure === sens) ops.push(v as GameOp);
        Object.values(v).forEach(visiter);
      }
    };
    visiter(Object.values(catalogueDuProcessus()));
    return ops;
  };

  it('pendant un interlude, chacune part aux issues différées du héros, et sa fiche ne change pas', () => {
    const ops = opsDeLaBase('pendant');
    const fuites = ops.flatMap((op) => {
      const banc = ouvrir(monter([]));
      const avant = JSON.stringify(h(banc));
      const rendu = applyLeafOps(banc.getState, banc.setState, h(banc), { type: 'ops', ops: [op] }, { idNeuf: banc.getState().forgerUnId, auteurId: null, label: 'Fixture' });
      const lots = banc.getState().interlude!.perHero.a.closeOps ?? [];
      return JSON.stringify(h(banc)) === avant && rendu !== MAIN_RENDUE && lots.length === 1 && JSON.stringify(lots[0].ops) === JSON.stringify([op]) ? [] : [op];
    });
    expect(ops.length, 'témoin : la base porte des ops « pendant la prochaine aventure »').toBeGreaterThan(0);
    expect(fuites).toEqual([]);
  });

  it('« jusqu’à la fin de la prochaine aventure », chacune agit dès l’interlude, sans issue différée', () => {
    const ops = opsDeLaBase('jusquALaFin');
    const reportees = ops.filter((op) => {
      const banc = ouvrir(monter([]));
      applyLeafOps(banc.getState, banc.setState, h(banc), { type: 'ops', ops: [op] }, { idNeuf: banc.getState().forgerUnId, auteurId: null, label: 'Fixture' });
      return (banc.getState().interlude!.perHero.a.closeOps ?? []).length > 0;
    });
    expect(ops.length, 'témoin : la base porte des ops « jusqu’à la fin de la prochaine aventure »').toBeGreaterThan(0);
    expect(reportees).toEqual([]);
  });
});
