/**
 * LE ROUND D'UN RITUEL D'INTERLUDE se joue au contexte et par l'applier de toute Focalisation (`jetNaturelDeFocalisation`,
 * `appliquerLaFocalisation`). VDM 02 l.139, l.145-149, l.157, l.163-165, l.777 ; LDB 46 l.89, l.130-140, l.173 ;
 * MDG 02 l.180-186 ; LDB 22 l.5
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { tirerSansEffet } from './interlude.testkit';
import { openRitualFocus, type PendingActivity } from './interludeFlow';
import type { ModificateurDIntermede } from './opsDIntermede';
import { preJetDActivite } from './verdictsDInterlude';
import { activityById } from '../engine/activities';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A } from '../engine/ventsDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/scene';
import { jetNaturelDeFocalisation } from './combatFlow';

const RITUEL = {
  ...SORT_A, id: 'rituel-au-contexte-de-test', label: 'Rituel de test', ecole: 'Rituel', cn: 40, isRitual: true as const,
  ritual: { type: 'Domaine A', domains: [], xp: 0, components: 'Aucun.', conditions: 'Aucune.', sacrifices: 'Aucun.', consequences: 'Aucune.' },
};
/** La moitié du NI du Rituel. VDM 02 l.777 */
const CIBLE = 20;
const HARMONIE: NonNullable<LivreDeTest['talents.json']>[number] = {
  id: 'harmonie-de-test', type: 'talents', label: 'Harmonie de test', max: 1, test: { raw: 'Focalisation', matches: [{ skill: { id: 'focalisation' } }] }, desc: 'Talent de test.', specs: [],
  source: { book: 'livre-de-base', page: 1 }, combat: { focusNoMiscastOnDouble: true },
};
const NUE = 60;
const VDM = { 'magie-vdm-incantation': true } as const;

/** Le catalogue du banc, le Rituel et le Talent de fixture, le Domaine A modifié par la mer. MDG 02 l.180-186 */
function catalogueDuRituel(fond: Catalogue, regles: Catalogue['composition']['regles']): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, regles, RITUEL));
  return catalogueDeTest({
    ...livre,
    'domains.json': (livre['domains.json'] ?? []).map((d) => (d.id === DOMAINE_A.id ? { ...d, seaModifier: { focalisationDR: -2, critFumbleOnTens: true } } : d)),
    'talents.json': [...(livre['talents.json'] ?? []), HARMONIE],
  });
}

interface Mise { regles?: Catalogue['composition']['regles']; enMer?: boolean; corrompu?: boolean; talents?: string[]; items?: ItemInstance[]; modificateurs?: ModificateurDIntermede[]; drDone?: number }

/** Le Round du Rituel de fixture au dé `de`, son attente montée comme `openCatalogActivity` la monte (Activité `blocked`,
 *  #879) : la cible annoncée, celle du jet, son DR, le héros après, et les Imparfaites tirées. */
function roundAu(de: number, m: Mise = {}) {
  const banc: Banc = ouvrirLeBanc({ desFixes: false });
  const g = () => banc.getState();
  banc.recomposer(catalogueDuRituel(g().catalogue, m.regles ?? {}));
  const h = combattantDeTest({
    id: 'mage', label: 'Mage', kind: 'heros', characteristics: { 'force-mentale': 45 }, spells: [RITUEL.id], items: m.items ?? [],
    skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 15 }] as never,
    talents: (m.talents ?? []).map((talentId) => ({ talentId, times: 1 })),
  });
  banc.setState({
    battle: null, party: [h], journal: [], ...(m.corrompu ? { flags: { corruption: true } } : {}),
    ...(m.enMer ? { travelPlan: { mode: 'mer', sea: { weather: { vent: 'bonne-brise' } } } as never } : {}),
  });
  g().ouvrirLInterlude(1);
  tirerSansEffet(g);
  const itl = garanti(g().interlude, h.id, 'interlude ouvert');
  banc.setState({ interlude: { ...itl, modificateurs: undefined, perHero: { ...itl.perHero, [h.id]: { ...itl.perHero[h.id], modificateurs: m.modificateurs, left: 3 } } } });
  const lu = (): Combatant => g().party[0];
  const engage = garanti(openRitualFocus(g, banc.setState, lu(), RITUEL.id), h.id, 'Rituel engagé');
  if (m.drDone) lu().ritual = { ...garanti(lu().ritual, h.id, 'Rituel'), drDone: m.drDone };
  const avant = garanti(preJetDActivite(g(), h.id, garanti(activityById('accomplir-un-rituel', g().catalogue), h.id, 'Activité du Rituel')), h.id, 'pré-jet du Rituel');
  banc.setState({
    pendingActivity: {
      teste: TESTE_DE_TEST, heroId: h.id, kind: 'catalog', activityId: 'accomplir-un-rituel', skillLabel: 'Focalisation', skillValue: avant.value,
      difficulty: avant.difficulty, ligne: avant.ligne, roll: null, target: 0, sl: 0, success: false, ...engage,
    } as PendingActivity,
  });
  imposerLesD100(de);
  g().jetLancer('activite');
  const jet = garanti(g().pendingActivity, h.id, 'Round jeté');
  g().jetValider('activite');
  return {
    annonce: avant.ligne.target, drAnnonce: avant.ligne.modsDR ?? [], cible: jet.target, sl: jet.sl, heros: lu(), journal: g().journal,
    imparfaites: (g().pendingCascade?.participants ?? []).flatMap((p) => (p.incantationImparfaite ? [p.incantationImparfaite.severity] : [])),
  };
}

const pierre = (niReserve: number): ItemInstance => ({ uid: 'p', label: 'Pierre de test', kind: 'misc', qualities: [], enc: 0, equipped: false, niReserve } as unknown as ItemInstance);

describe('l’aperçu et le jet du Round ont le même contexte', () => {
  it('le modificateur de la période entre dans la cible jetée comme dans la cible annoncée (LDB 22 l.5)', () => {
    const r = roundAu(41, { modificateurs: [{ op: 'modificateurDActivite', mod: -10 } as ModificateurDIntermede] });
    expect([r.annonce, r.cible]).toEqual([NUE - 10, NUE - 10]);
    expect(r.sl).toBe(1);
  });

  it('la mer entre au DR annoncé et jeté, et s’applique une fois (MDG 02 l.182)', () => {
    const r = roundAu(41, { enMer: true });
    expect(r.drAnnonce.map((l) => l.dr)).toEqual([-2]);
    expect([roundAu(41).sl, r.sl]).toEqual([2, 0]);
    expect([roundAu(41).heros.ritual?.drDone, r.heros.ritual?.drDone]).toEqual([2, 0]);
  });
});

describe('le Rituel lu au grimoire (VDM 12 l.646-647 ; VDM 02 l.777)', () => {
  /** La cible du Rituel de fixture engagé par un mage qui l'a appris ou non, et qui porte ou non le livre `sortsEcrits`. */
  function engage(appris: boolean, sortsEcrits?: string[], domaine: string = DOMAINE_A.id) {
    const banc = ouvrirLeBanc({ desFixes: false });
    banc.recomposer(catalogueDuRituel(banc.getState().catalogue, {}));
    const livre = { uid: 'g', label: 'Livre', kind: 'misc', capabilities: { isGrimoire: true }, qualities: [], enc: 0, equipped: false, sortsEcrits } as unknown as ItemInstance;
    const h = combattantDeTest({
      id: 'mage', label: 'Mage', kind: 'heros', characteristics: { 'force-mentale': 45 }, spells: appris ? [RITUEL.id] : [], items: sortsEcrits ? [livre] : [],
      skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 15 }] as never,
      talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }],
    });
    banc.setState({ battle: null, party: [h] });
    return { cible: openRitualFocus(banc.getState, banc.setState, h, RITUEL.id)?.drTarget, refus: banc.getState().refus?.raison };
  }

  it('non appris mais contenu : NI ×4 puis ÷2 ; appris : NI ÷2, grimoire porté ou non', () => {
    expect([engage(false, [RITUEL.id]).cible, engage(true).cible, engage(true, [RITUEL.id]).cible]).toEqual([2 * RITUEL.cn, CIBLE, CIBLE]);
  });

  it('non appris et absent du livre : refusé', () => {
    for (const r of [engage(false), engage(false, [SORT_A.id])]) expect(r).toEqual({ cible: undefined, refus: { motif: 'rituelNonAppris', sort: { id: RITUEL.id } } });
  });
});

describe('le terrain du dernier lieu ne pèse pas sur l’intermède (LDB 23 l.5)', () => {
  it('le bonus d’environnement du Domaine vaut en scène, et ni en intermède ni en route', () => {
    const banc = ouvrirLeBanc({ desFixes: false });
    const livre = livreDe(catalogueDuRituel(banc.getState().catalogue, {}));
    banc.recomposer(catalogueDeTest({ ...livre, 'domains.json': livre['domains.json']!.map((d) => (d.id === DOMAINE_A.id ? { ...d, environmentBonus: { environments: ['foret'], mod: 10 } } : d)) } as never));
    const h = combattantDeTest({ id: 'mage', label: 'Mage', kind: 'heros' });
    const scene = { ...emptyScene('s'), environment: 'foret' } as never;
    const extra = () => jetNaturelDeFocalisation(banc.getState(), h, SORT_A, banc.getState().catalogue).extraMod;
    banc.setState({ battle: null, party: [h], scene, enSceneDepuis: 0, interlude: null });
    expect(extra()).toBe(10);
    banc.setState({ enSceneDepuis: null });
    expect(extra()).toBe(0);
    banc.setState({ enSceneDepuis: 0, interlude: { perHero: {} } as never });
    expect(extra()).toBe(0);
  });
});

describe('le DR d’une réussite', () => {
  it('le Talent lié à la Focalisation ajoute son DR au Round réussi, jamais au Round raté (LDB 10 l.19)', () => {
    const talents = [HARMONIE.id];
    expect([roundAu(41).sl, roundAu(41, { talents }).sl]).toEqual([2, 3]);
    expect(roundAu(75, { talents }).sl).toBe(roundAu(75).sl);
  });
});

describe('l’issue du Round est celle d’une Focalisation', () => {
  it('Critique : le Rituel s’achève sur une Imparfaite Mineure (LDB 46 l.136)', () => {
    const r = roundAu(11);
    expect(r.heros.ritual).toBeUndefined();
    expect(r.imparfaites).toEqual(['mineure']);
  });

  it('Critique, option VDM : le Bonus de Force Mentale s’ajoute, le Rituel continue (VDM 02 l.145)', () => {
    const r = roundAu(11, { regles: VDM });
    expect(r.heros.ritual).toMatchObject({ drDone: 5 + 4, drTarget: CIBLE });
    expect(r.imparfaites).toEqual(['mineure']);
  });

  it('Critique du Talent qui l’en garde : aucune Imparfaite (LDB 10 l.562)', () => {
    expect(roundAu(11, { talents: [HARMONIE.id] }).imparfaites).toEqual([]);
  });

  it('Critique en mer sur un dé fini par 0 (MDG 02 l.180)', () => {
    expect(roundAu(20).imparfaites).toEqual([]);
    expect(roundAu(20, { enMer: true }).imparfaites).toEqual(['mineure']);
  });

  it('Maladresse : Imparfaite Majeure, Mineure sous l’option VDM (LDB 46 l.140 ; VDM 02 l.149)', () => {
    expect(roundAu(88).imparfaites).toEqual(['majeure']);
    expect(roundAu(88, { regles: VDM }).imparfaites).toEqual(['mineure']);
  });

  it('Influence corruptrice : un dé fini par 8 tire une Imparfaite Mineure (LDB 46 l.89)', () => {
    expect(roundAu(28).imparfaites).toEqual([]);
    expect(roundAu(28, { corrompu: true }).imparfaites).toEqual(['mineure']);
  });

  it('la malepierre double le DR du Round, sa réserve entamée d’autant (LDB 46 l.173 ; VDM 02 l.163-165)', () => {
    const r = roundAu(21, { regles: VDM, items: [pierre(20)] });
    expect(r.heros.ritual?.drDone).toBe(8);
    expect(r.heros.items?.[0].niReserve).toBe(16);
  });

  it('le Round s’ajoute au cumul du Rituel et laisse la réserve de combat intacte (LDB 46 l.130)', () => {
    const r = roundAu(41, { drDone: 7 });
    expect(r.heros.ritual?.drDone).toBe(9);
    expect(r.heros.focus).toBeUndefined();
    expect(r.journal.filter((e) => e.sorte === 'etendu')).toMatchObject([{ test: 'rituel', cumul: 9, cible: CIBLE }]);
  });
});
