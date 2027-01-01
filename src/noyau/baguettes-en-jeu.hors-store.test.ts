/** Les pouvoirs à recharge des baguettes en jeu : l'Imparfaite Mineure ignorée, les Vents défavorables ignorés, les Blessures
 *  perdues contre des DR. ADE II 21 l.440, l.448-450 ; MyEdO/game#741 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { issueDuJetDIncantation } from '../engine/testDeMagie';
import { type SpellLike } from '../engine/canauxDeMagie';
import type { ActiveEffect, Combatant, ItemInstance } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { applyMiscast } from './combat/contrecoupDuSort';
import { libelleDuLancement } from './combat/apercu';
import { ventsAnnonces, ventsSubis } from './combatOrParty';
import { fenetreDIncantation } from './fenetreDIncantation';
import { jetsEnVue } from './jetsEnVue';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const objet = (id: string, champs: object) => ({
  id, type: 'trappings', accord: 'feminin', availability: null, price: null, label: id, categorie: 'melee', subType: { id: 'base' }, enc: 0,
  damage: { plusBF: true, flat: 1 }, qualities: [], source: SOURCE, enMainPrincipale: true, recharge: { heures: 24 }, ...champs,
}) as never;
const EFFET = 'vents-defavorables-ignores';
const NI = 4;
const SORT = 'sort-sur-soi-de-test';
const objetsAuCoeur = (coeur: Coeur) => catalogueAvec({
  'spells.json': [{ ...SORT_COMMUN, id: SORT, label: 'Sort sur soi', cn: NI, range: { kind: 'self' }, target: { kind: 'self' }, effects: { kind: 'sequence', etapes: [] } } as never],
  'trappings.json': [
    objet('tellurique', { passive: [{ op: 'imparfaiteMineureIgnoree' }] }),
    objet('baton', { passive: [{ op: 'castingNumberMod', modificateur: { delta: -1, min: 0, scope: { commun: true }, source: SOURCE } }] }),
    objet('interdit', { passive: [{ op: 'blessuresContreDR', plafond: 3 }] }),
    objet('des-vents', { consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'effetDurable', effet: EFFET, durationRounds: { dice: { n: 1, sides: 10 } } }] } } }),
  ],
}, { regles: {}, coeur });
const CAT = objetsAuCoeur('4e');

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); banc.getState().ensemencerLeTirage(21); });
afterEach(() => vi.restoreAllMocks());

/** Un héros lanceur d'Intelligence 30 et de Langue (Magick) 60, qui tient `id` dans la main `main`. */
function lanceur(id: string, main: 'main' | 'secondaire' = 'main', blessures = 12): Combatant {
  const cat = banc.getState().catalogue;
  const item: ItemInstance = { ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: id };
  const c = combattantDeTest({
    id: 'l', label: 'Lanceur', camp: 'groupe', items: [item], loadouts: [{ [main]: id }] as unknown as Combatant['loadouts'], wounds: blessuresDeBase(12, blessures),
    talents: [{ talentId: 'magie-des-arcanes', times: 1 }, { talentId: 'magie-mineure', times: 1 }], spells: [SORT],
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }],
  });
  recomputeLoadout(c, cat);
  banc.setState({ party: [c] });
  return heros();
}
const heros = (): Combatant => banc.getState().party[0];
const etapes = () => (banc.getState().pendingCascade?.participants ?? []).map((e) => e.kind);

describe('ignorer une Incantation Imparfaite Mineure', () => {
  const imparfaite = (opts?: Parameters<typeof applyMiscast>[4], gravite: 'mineure' | 'majeure' = 'mineure') => applyMiscast(banc.getState, banc.setState, heros(), gravite, opts);

  it('au choix : ignorée, rien ne se tire, et l’objet attend 24 heures', () => {
    lanceur('tellurique');
    imparfaite();
    expect(etapes()).toEqual(['imparfaiteAIgnorer']);
    draineCascade(banc.getState, 5, undefined, () => 'ignorer');
    expect(heros().items![0].usagesDePouvoir).toBeDefined();
    imparfaite();
    expect(etapes()).toEqual(['tableDIncantationImparfaite']);
  });
  it('subie, elle se tire et l’objet reste chargé', () => {
    lanceur('tellurique');
    imparfaite();
    expect(draineCascade(banc.getState, 9, undefined, () => 'subir').slice(0, 2)).toEqual(['imparfaiteAIgnorer', 'tableDIncantationImparfaite']);
    expect(heros().items![0].usagesDePouvoir).toBeUndefined();
  });
  it('aucune offre en main secondaire, sur une Majeure, ni hors d’un Test d’Incantation ou de Focalisation', () => {
    lanceur('tellurique');
    imparfaite(undefined, 'majeure');
    expect(etapes()).toEqual(['tableDIncantationImparfaite']);
    banc.setState({ pendingCascade: null });
    imparfaite({ horsDuTest: true });
    expect(etapes()).toEqual(['tableDIncantationImparfaite']);
    banc.setState({ pendingCascade: null });
    lanceur('tellurique', 'secondaire');
    imparfaite();
    expect(etapes()).toEqual(['tableDIncantationImparfaite']);
  });
});

describe('ignorer les Vents défavorables', () => {
  const effet = { label: 'Vents', bonus: 0, duration: { scale: 'rounds', left: 3 }, effectId: EFFET, source: { kind: 'objet', id: 'des-vents' } } as unknown as ActiveEffect;
  const vents = (mod: number) => ({ roll: 1, mod, connusDe: ['groupe' as const, 'ennemis' as const] });
  const SORTILEGE = { ...SORT_COMMUN, famille: 'arcane' } as SpellLike;
  const mods = (c: Combatant, sort = SORTILEGE) => [-30, 10].map((m) => (ventsSubis(vents(m), c, sort)?.mod ?? 0));

  it('l’usage pose l’effet et décharge l’objet', () => {
    lanceur('des-vents');
    banc.getState().utiliserLObjet('des-vents');
    draineCascade(banc.getState);
    expect(heros().activeEffects?.map((e) => e.effectId)).toEqual([EFFET]);
    expect(heros().items![0].usagesDePouvoir).toBeDefined();
  });
  it('le malus tombe pour le seul porteur, jamais le bonus', () => {
    const c = lanceur('des-vents');
    expect(mods(c)).toEqual([-30, 10]);
    c.activeEffects = [effet];
    expect(mods(c)).toEqual([0, 10]);
    expect(ventsAnnonces(vents(-30), c, SORTILEGE, true)).toBeNull();
  });
  it('sans effet quand l’objet quitte la main principale', () => {
    const c = lanceur('des-vents', 'secondaire');
    c.activeEffects = [effet];
    expect(mods(c)).toEqual([-30, 10]);
  });
  it('une Prière n’est ni gênée ni portée par les Vents (LDB 46 l.184)', () => {
    expect(mods(lanceur('interdit'), { ...SORTILEGE, famille: 'invocation' })).toEqual([0, 0]);
  });
});

describe('le NI que réduit un bâton (VDM 73 l.11)', () => {
  it('se dit sur la ligne du jet, avant comme après le dé', () => {
    lanceur('baton');
    const dite = libelleDuLancement(entreeDe('spells', SORT, CAT)!, NI - 1);
    const lignes = () => [fenetreDIncantation(banc.getState())!.ligne!.label, jetsEnVue(banc.getState())[0].lignes[0]];
    banc.getState().incanterLeSort('l', SORT, 'l');
    expect(lignes()).toMatchObject([dite, { genre: 'test', test: dite }]);
    jeterLIncantation(banc.getState());
    expect(lignes()).toMatchObject([dite, { genre: 'test', test: dite }]);
  });
});

describe('perdre des Blessures contre des DR', () => {
  /** Le Sort de NI 4 au dé `de` contre 90 : 81 rend DR 1, 61 rend DR 3. */
  const incanter = (de: number) => {
    banc.getState().incanterLeSort('l', SORT, 'l');
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', de, idDeLIncantation(banc.getState()));
  };
  const offre = () => fenetreDIncantation(banc.getState())!.blessures?.options.map((o) => o.valeur) ?? null;
  const jet = () => incantationEnCours(banc.getState())!.result!;

  it('le Sort échoué sous son NI passe, au prix de trois Blessures, une fois par 24 heures', () => {
    lanceur('interdit');
    incanter(81);
    expect([jet().sl, jet().cast, offre()]).toEqual([1, false, [1, 2, 3]]);
    banc.getState().jetRegler('cascade', 'blessuresContreDR', 3, idDeLIncantation(banc.getState()));
    expect([jet().sl, jet().cast, heros().wounds.current, offre()]).toEqual([4, true, 9, null]);
    expect(heros().items![0].usagesDePouvoir).toBeDefined();
  });
  it('se borne aux Blessures du lanceur et refuse au-delà', () => {
    lanceur('interdit', 'main', 2);
    incanter(81);
    expect(offre()).toEqual([1, 2]);
    banc.getState().jetRegler('cascade', 'blessuresContreDR', 3, idDeLIncantation(banc.getState()));
    expect([jet().sl, heros().wounds.current]).toEqual([1, 2]);
  });
  it('aucune offre sur un Sort lancé, un Test raté, ni en main secondaire', () => {
    lanceur('interdit');
    incanter(41);
    expect([jet().cast, offre()]).toEqual([true, null]);
    banc.getState().jetImposerLeResultat('cascade', 95, idDeLIncantation(banc.getState()));
    expect([jet().cast, offre()]).toEqual([false, null]);
    banc.setState({ pendingCascade: null });
    lanceur('interdit', 'secondaire');
    incanter(81);
    expect(offre()).toBeNull();
  });
  it('aucune offre sur un Sort dissipé, dont la fenêtre ne dit rien (LDB 46 l.159)', () => {
    lanceur('interdit');
    incanter(81);
    const pc = incantationEnCours(banc.getState())!;
    reglerLIncantation(banc.setState, { result: { ...pc.result!, dispelled: true } });
    expect([offre(), fenetreDIncantation(banc.getState())!.issue]).toEqual([null, null]);
  });
  it('au 5e, un Test raté se rattrape aussi : ses DR décident de sa réussite (CRB 024 l.39)', () => {
    banc = ouvrirLeBanc({ catalogue: objetsAuCoeur('5e') });
    lanceur('interdit');
    incanter(91);
    expect([issueDuJetDIncantation(SORT_COMMUN, jet(), undefined, banc.getState().catalogue).genre, offre()]).toEqual(['echec', [1, 2, 3]]);
    const { sl } = jet();
    banc.getState().jetRegler('cascade', 'blessuresContreDR', 3, idDeLIncantation(banc.getState()));
    expect([jet().sl - sl, issueDuJetDIncantation(SORT_COMMUN, jet(), undefined, banc.getState().catalogue).genre, heros().wounds.current]).toEqual([3, 'sousLeNi', 9]);
  });

  describe('le lanceur que le moteur conduit', () => {
    const moteur = (de: number, blessures = 12) => {
      banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
      lanceur('interdit', 'main', blessures);
      let dernier: ReturnType<typeof jet> | undefined;
      banc.subscribe((e) => { dernier = incantationEnCours(e)?.result ?? dernier; });
      imposerLesD100(de);
      banc.getState().incanterLeSort('l', SORT, 'l');
      banc.jusquA((e) => !incantationEnCours(e));
      return [dernier?.sl, dernier?.cast, heros().wounds.current];
    };
    it('perd le moins de Blessures qui font passer son Sort', () => expect(moteur(61)).toEqual([4, true, 11]));
    it('n’en perd aucune quand elles n’y suffisent pas, ou qu’il y tomberait', () => {
      expect(moteur(90)).toEqual([0, false, 12]);
      expect(moteur(71, 2)).toEqual([2, false, 2]);
    });
  });
});
