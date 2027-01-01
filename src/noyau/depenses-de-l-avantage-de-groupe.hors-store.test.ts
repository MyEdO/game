/**
 * Les dépenses de la réserve d'Avantage du camp (AA 84 l.29-39), par le joueur et par l'IA : Battre et Coup tordu, Tests opposés
 * payés d'un Avantage ; l'Effort supplémentaire sur un Test ; l'Action supplémentaire. Sans l'option, aucune ne s'offre.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi, MELEE, reluDans, verserLesReserves } from './combatDeTest.testkit';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { fenetreDeLEffort } from './combat/effort';
import { buildAiInput } from './combat/vueIA';
import { offresNotees } from './gestesDeLIA';
import { decisionNotee } from './monde/ai';
import { hasCondition } from '../engine/conditions';
import { engage } from '../engine/engagement';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { declarerLaCharge } from './combat/gratuites';
import { fenetreADessiner } from '../hote/gestes';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

const OPTION = 'combat-aa-avantage-groupe';
const DEPENSES = ['battre', 'coup-tordu', 'action-supplementaire'];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
afterEach(() => { vi.restoreAllMocks(); retablirLaPartie(OPTION); });
const g = () => banc.getState();
const vif = (c: Combatant) => reluDans(g, c);
const reserves = () => ({ ...g().battle!.advantagePools! });
const porte = (c: Combatant, etat: string): boolean => hasCondition(vif(c), etat, g().catalogue);
const depenses = () => faitsDe(g().battle!.log.map((e) => e.entree)).flatMap((f) => (f.genre === 'avantage' && f.valeur < 0 ? [f.valeur] : []));
const etape = (kind: string) => g().pendingCascade?.participants.find((x) => x.kind === kind);
const offre = (id: string) => offresDeLActif({ scene: g().scene, active: g().battle!.combatants.find((c) => c.id === g().battle!.order[g().battle!.turn])!, battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g() }).find((o) => o.actionId === id);

/** H et E au contact, à la lame, H au tour, la réserve des alliés à `allies`, celle des adversaires à `adversaires`. */
function duel(allies: number, adversaires = 0): { H: Combatant; E: Combatant } {
  reglerLaPartie(OPTION, true);
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  for (const c of [H, E]) Object.assign(vif(c), { wounds: { ...vif(c).wounds, current: 30, max: 30 }, conditions: [], weapons: [{ ...MELEE, uid: `lame-${c.id}` }] });
  engage(vif(H), vif(E));
  verser(allies, adversaires);
  return { H, E };
}
const verser = (allies: number, adversaires: number): void => verserLesReserves(banc, allies, adversaires);

describe('l’option et ses offres (AA 84 l.5, l.29)', () => {
  it('sans l’option, aucune dépense n’a lieu d’être', () => {
    duel(6);
    retablirLaPartie(OPTION);
    expect(DEPENSES.map((id) => offre(id)?.gate.ok ?? 'absente')).toEqual(['absente', 'absente', 'absente']);
  });

  it('la réserve vide ferme Battre et Coup tordu, en disant ce qui manque', () => {
    const { H } = duel(0);
    for (const id of ['battre', 'coup-tordu']) expect(offre(id)?.gate).toMatchObject({ ok: false, reason: { motif: 'elanInsuffisant', cout: 1, avantage: 0 } });
    g().tenterUnCoup('battre');
    expect([g().pendingCascade, vif(H).id]).toEqual([null, H.id]);
  });
});

describe('Battre (AA 84 l.33)', () => {
  it('gagné : l’adversaire est À Terre, son camp perd 1 Avantage, le vainqueur n’en gagne pas, l’Action est prise', () => {
    const { E } = duel(2, 3);
    expect(offre('battre')?.gate).toEqual({ ok: true });
    imposerLesD100(99, 1);
    g().tenterUnCoup('battre', E.id);
    expect(reserves(), 'rien n’est payé avant le jet').toEqual({ groupe: 2, ennemis: 3 });
    draineCascade(g, 5);
    expect([reserves(), porte(E, 'a-terre'), g().battle!.acted]).toEqual([{ groupe: 1, ennemis: 2 }, true, true]);
  });

  it('perdu : l’adversaire gagne 1 Avantage et reste debout', () => {
    const { E } = duel(2, 0);
    imposerLesD100(1, 99);
    g().tenterUnCoup('battre', E.id);
    draineCascade(g, 5);
    expect([reserves(), porte(E, 'a-terre'), g().battle!.acted]).toEqual([{ groupe: 1, ennemis: 1 }, false, true]);
  });
});

describe('Coup tordu (AA 84 l.34)', () => {
  const jouer = (E: Combatant, cle?: string) => {
    imposerLesD100(99, 1);
    g().tenterUnCoup('coup-tordu', E.id);
    avanceEtapeCascade(g);
    const options = etape('choixDeclenche')?.options?.map((o) => o.key);
    draineCascade(g, 5, undefined, (e) => (e.kind === 'choixDeclenche' ? cle : undefined));
    return options;
  };

  it('gagné : +1 Avantage, et l’État choisi parmi ceux que ses objets permettent', () => {
    const { H, E } = duel(2);
    poserLInventaire(vif(H), [itemFromTrappingById('corde', idsDeTest, undefined, undefined, g().catalogue)!]);
    expect(jouer(E, 'empetre')).toEqual(['aveugle', 'empetre', 'aucun']);
    expect([reserves().groupe, porte(E, 'empetre'), porte(E, 'aveugle')]).toEqual([2, true, false]);
  });

  it('le même État ne s’inflige pas deux fois au même adversaire', () => {
    const { H, E } = duel(3);
    poserLInventaire(vif(H), []);
    expect(jouer(E, 'aveugle')).toEqual(['aveugle', 'aucun']);
    expect(porte(E, 'aveugle')).toBe(true);
    banc.setState({ battle: { ...g().battle!, acted: false } });
    expect(jouer(E), 'plus aucun État à infliger').toBeUndefined();
  });

  it('l’État qu’un autre a infligé reste au choix : le refus porte sur son auteur', () => {
    const { H, E } = duel(3);
    Object.assign(vif(H), { items: [] });
    jouer(E, 'aveugle');
    for (const e of vif(E).activeEffects ?? []) if (e.auteurId) e.auteurId = 'un-allie';
    banc.setState({ battle: { ...g().battle!, acted: false } });
    expect(jouer(E)).toEqual(['aveugle', 'aucun']);
  });

  it('sans réponse, l’État le plus dur pour l’adversaire, sous la règle de l’action', () => {
    const { H, E } = duel(2);
    Object.assign(vif(H), { items: [itemFromTrappingById('corde', idsDeTest, undefined, undefined, g().catalogue)!] });
    imposerLesD100(99, 1);
    g().tenterUnCoup('coup-tordu', E.id);
    avanceEtapeCascade(g);
    expect(etape('choixDeclenche')).toMatchObject({ defaultChoice: 'empetre', stakeRule: { category: 'regles', id: 'depenses-d-avantage' } });
  });

  it('perdu : l’adversaire gagne 1 Avantage', () => {
    const { E } = duel(1);
    imposerLesD100(1, 99);
    g().tenterUnCoup('coup-tordu', E.id);
    draineCascade(g, 5);
    expect(reserves()).toEqual({ groupe: 0, ennemis: 1 });
  });
});

describe('un coup que seule la donnée déclare (#8125)', () => {
  it('se paie, se teste et joue l’issue de son `coup`', () => {
    const actions = collectionDuCatalogue('actions', g().catalogue), battre = actions.find((a) => a.id === 'battre')!;
    const bousculer = { ...battre, id: 'bousculer', coutEnAvantage: 2, coup: { ...battre.coup!, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' } }] } } } };
    banc = ouvrirLeBanc({ catalogue: composer({ ...BIBLIOTHEQUE, 'actions.json': [...actions, bousculer] }, { regles: SANS_DEROUTE }) });
    const { H, E } = duel(3);
    imposerLesD100(99, 1);
    g().tenterUnCoup('bousculer' as never, E.id);
    draineCascade(g, 5);
    expect([reserves().groupe, porte(E, 'assourdi'), porte(E, 'a-terre'), vif(H).id]).toEqual([1, true, false, H.id]);
  });
});

describe('l’Effort supplémentaire (AA 84 l.35)', () => {
  /** Ouvre la frappe de H sur E, l'étape de son Test courante. */
  const frapper = (E: Combatant) => {
    g().armerLAttaque('arme');
    g().cliquerLaCase({ ...vif(E).pos! }, E.id, { confirm: true });
    return g().pendingCascade!.participants[g().pendingCascade!.cursor];
  };
  const cibleDuJet = () => g().pendingCascade?.participants.flatMap((e) => (e.meta?.coup?.result?.attackerDetail ? [e.meta.coup.result.attackerDetail.target] : []))[0];

  it('la fenêtre offre +10 pour 2 Avantages, puis +10 par Avantage de plus', () => {
    const { E } = duel(4);
    const e = frapper(E);
    expect(fenetreDeLEffort(g())?.effort.options.map((o) => o.valeur)).toEqual([0, 2, 3, 4]);
    expect(JSON.stringify(fenetreADessiner(g())), 'l’hôte la montre').toContain('Effort supplémentaire');
    g().jetRegler('cascade', 'effort', 5, e.id);
    expect(fenetreDeLEffort(g())?.effort.choisie, 'plus que la réserve : aucun').toBe(0);
  });

  it('payé au jet, il rend la cible plus haute de 20 pour 3 Avantages, et le Test gagné n’en rapporte pas', () => {
    const cible = (effort: number) => {
      vi.restoreAllMocks();
      const { E } = duel(3);
      imposerLesD100(20, 99);
      const e = frapper(E);
      if (effort) g().jetRegler('cascade', 'effort', effort, e.id);
      expect(reserves().groupe, 'réglé, rien n’est payé').toBe(3);
      g().jetLancer('cascade', e.id);
      const lue = cibleDuJet();
      draineCascade(g, 8);
      return { lue: lue!, reste: reserves().groupe, depense: depenses() };
    };
    const [sans, avec] = [cible(0), cible(3)];
    expect(avec.lue - sans.lue).toBe(20);
    expect([sans.reste, avec.reste], 'le Test gagné sans Effort rapporte 1').toEqual([4, 0]);
    expect([sans.depense, avec.depense], 'la dépense est au journal du combat').toEqual([[], [-3]]);
  });

  it('sans 2 Avantages, ou sans l’option, il ne s’offre pas', () => {
    frapper(duel(1).E);
    expect(fenetreDeLEffort(g())).toBeNull();
    verser(5, 0);
    expect(fenetreDeLEffort(g())).not.toBeNull();
    retablirLaPartie(OPTION);
    expect(fenetreDeLEffort(g())).toBeNull();
  });
});

describe('l’Action supplémentaire (AA 84 l.37)', () => {
  it('s’achète une fois par Tour, l’Action prise, et ne rapporte aucun Avantage de ce Tour', () => {
    const { H, E } = duel(9);
    expect(offre('action-supplementaire')?.gate).toMatchObject({ reason: { motif: 'actionIntacte' } });
    g().acheterUneAction();
    expect(reserves().groupe, 'l’Action du Tour d’abord').toBe(9);
    banc.setState({ battle: { ...g().battle!, acted: true } });
    g().acheterUneAction();
    expect([reserves().groupe, g().battle!.acted]).toEqual([5, false]);
    imposerLesD100(99, 1);
    g().tenterUnCoup('coup-tordu', E.id);
    draineCascade(g, 6);
    expect(reserves().groupe, 'le Coup tordu gagné ne rend rien').toBe(4);
    expect(offre('action-supplementaire')?.gate).toMatchObject({ reason: { motif: 'actionDejaAchetee' } });
    g().terminerLeTour();
    if (g().battle!.order[g().battle!.turn] === H.id) g().terminerLeTour();
    expect(vif(H).sansGainDElan, 'le Tour fini, il regagne').toBeUndefined();
  });
});

describe('gagner un Avantage (AA 84 l.17-25, l.89-91)', () => {
  /** Joue le tour de H, la frappe de sa lame sur E, aux dés `des`, et rend la réserve des deux camps. */
  const frapper = (des: number[]) => {
    const { E } = duel(0);
    imposerLesD100(...des);
    g().armerLAttaque('arme');
    g().cliquerLaCase({ ...vif(E).pos! }, E.id, { confirm: true });
    draineCascade(g, 8);
    return reserves();
  };

  it('le Test opposé gagné en rapporte à qui l’a déclenché, jamais au défenseur', () => {
    expect(frapper([20, 99])).toEqual({ groupe: 1, ennemis: 0 });
    vi.restoreAllMocks();
    expect(frapper([98, 2])).toEqual({ groupe: 0, ennemis: 0 });
  });

  it('une Compétence en rapporte 2, 3 avec 6 DR, sans plafond de réserve', () => {
    const observer = (de: number, reserve: number): number => {
      vi.restoreAllMocks();
      const { H } = duel(reserve);
      Object.assign(vif(H).characteristics, { initiative: 70, intelligence: 30 });
      imposerLesD100(de);
      g().gagnerLAvantage('intuition');
      draineCascade(g, 5);
      return reserves().groupe! - reserve;
    };
    expect([observer(60, 0), observer(5, 0), observer(60, 8), observer(99, 0)]).toEqual([2, 3, 2, 0]);
  });

  it('la Charge n’en rapporte pas : elle aide de 10 le premier Test de Corps à corps, une fois', () => {
    const { H, E } = duel(0);
    const arme = vif(H).weapons[0];
    const lignes = () => attackModifiers(vif(H), vif(E), arme, { kind: 'melee' }, g().catalogue).mods.filter((m) => m.ref?.id === 'charge-en-avantage-de-groupe').map((m) => m.value);
    expect(lignes()).toEqual([]);
    declarerLaCharge(banc.getState, banc.setState, vif(H), vif(E), 1);
    expect([reserves().groupe, lignes()]).toEqual([0, [10]]);
    imposerLesD100(20, 99);
    g().armerLAttaque('arme');
    g().cliquerLaCase({ ...vif(E).pos! }, E.id, { confirm: true });
    draineCascade(g, 8);
    expect(lignes(), 'le premier Test joué, l’aide est prise').toEqual([]);
  });
});

describe('l’IA (#7952)', () => {
  it('note le Coup tordu à l’État qu’elle infligera : ses objets comptent', () => {
    const { H } = duel(2);
    const note = (): number => {
      const input = buildAiInput(vif(H), g);
      return offresNotees({ get: g, moi: vif(H), input, decision: decisionNotee(input) }).find(({ offre: o }) => o.actionId === 'coup-tordu')?.gain ?? 0;
    };
    Object.assign(vif(H), { items: [] });
    const aMainsNues = note();
    Object.assign(vif(H), { items: [itemFromTrappingById('corde', idsDeTest, undefined, undefined, g().catalogue)!] });
    expect(note()).toBeGreaterThan(aMainsNues);
  });

  it('achète une Action quand la réserve la paie', () => {
    const { H, E } = duel(0, 4);
    imposerLesD100(...Array.from({ length: 60 }, () => 50));
    jouerLeTourDeLIA(banc, H.id, E.id);
    draineCascade(g, 20);
    banc.jusquA(() => (g().battle?.actionAchetee ?? false) || depenses().includes(-4));
    expect(depenses()).toContain(-4);
  });

  it('met la réserve qui ne paie pas d’Action dans l’Effort de sa frappe', () => {
    const { H, E } = duel(0, 3);
    Object.assign(vif(H).characteristics, { force: 90, 'force-mentale': 90 });
    Object.assign(vif(E).characteristics, { 'capacite-de-combat': 35 });
    vif(E).weapons = [{ ...MELEE, uid: `lame-${E.id}`, damage: { plusBF: true, flat: 9 } }];
    jouerLeTourDeLIA(banc, H.id, E.id);
    draineCascade(g, 20);
    expect(depenses()).toEqual([-3]);
  });

  it('sans l’option, elle ne dépense rien', () => {
    const { H, E } = duel(0, 4);
    retablirLaPartie(OPTION);
    jouerLeTourDeLIA(banc, H.id, E.id);
    draineCascade(g, 20);
    expect(g().battle!.actionAchetee).toBeUndefined();
    expect(vif(E).sansGainDElan).toBeUndefined();
  });
});
