/** La mort héroïque : le compagnon qui l'a vue garde un bonus aux Tests de Psychologie face aux Groupes des adversaires
 *  présents. GMB 23 l.23 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { combatReduit } from './combatDeTest.testkit';
import { approachFearTrigger } from './combat/tourPilote';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { openRoundEndCascade } from './combat/passageDuTour';
import { openRoundStartPsych } from './combat/psychologie';
import { resolveFreeAttacks } from './combat/gratuites';
import { retenuParLaPeur } from './combat/deplacement';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effetDeclencheHorsSourcesSchema } from '../data/schemas/grammaire/mecanique/usages';
import { flowSchema, triggeredEffectSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { DECLENCHEURS_HORS_COMBAT } from '../engine/flowCore';
import type { ActiveEffect } from '../engine/types';
import { constaterDeces } from '../engine/fortune';
import { carryOverState } from '../engine/persistence';
import { testValueParts } from '../engine/skills';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/scene.testkit';
import { actorIn } from './monde/combatants';
import type { Combatant } from '../engine/types';

const REGLE = 'mort-heroique';
const CAT = catalogueDuBanc({ ...SANS_DEROUTE, [REGLE]: true });

/** Un groupe de trois héros face à un mutant, tous en vue, sous le catalogue `cat`. */
function scene(cat = CAT): { banc: Banc; mort: string; temoin: string; absent: string; ennemi: string } {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const { H, E } = combatReduit(banc, testScene(), [herosDeScenario(idsDeTest, 'soldat'), herosDeScenario(idsDeTest, 'pretre'), herosDeScenario(idsDeTest, 'voleur')], 1);
  banc.setState({ pendingCascade: null });
  return { banc, mort: H[0].id, temoin: H[1].id, absent: H[2].id, ennemi: E[0].id };
}
const lu = (banc: Banc, id: string): Combatant => actorIn(banc.getState(), id)!;
/** `id` meurt ; son joueur déclare sa mort héroïque (`declare`). */
function mourir(banc: Banc, id: string, declare: 'oui' | 'non' = 'oui'): string[] {
  const c = lu(banc, id);
  constaterDeces(c, { genre: 'coup' }, null, [], CAT);
  constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
  const questions = (banc.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === 'choixDeclenche').map((e) => e.actorId!);
  draineCascade(banc.getState, undefined, undefined, () => declare);
  return questions;
}
/** Les lignes du souvenir au Test de Calme de `c` face aux Groupes `psychGroups` ; hors du contexte `psych` si `ailleurs`. */
const souvenirs = (c: Combatant, psychGroups: readonly string[], ailleurs = false) =>
  testValueParts(c, { skill: { id: 'calme' }, ...(ailleurs ? {} : { contexte: 'psych' }), psychGroups }, undefined, CAT).filter((l) => l.label.includes('Mort héroïque'));

/** Le souvenir d'un fait, aux témoins, que sa seule donnée écrit. */
const AUX_TEMOINS = { kind: 'effet', effet: { type: 'ops', on: 'compagnonsTemoins', ops: [{ op: 'testMod', amount: -20, contexte: 'psych', groupesAdverses: true }] } };
/** Le catalogue du banc où la règle « Chute qui ébranle » joue `flow` à `trigger`. */
function avecSouvenir(trigger: string, flow: object): Catalogue {
  const livre = livreDe(CAT);
  const regles = livre['reglesOptionnelles.json']!;
  const regle = { ...garanti(regles.find((r) => r.id === REGLE), REGLE, 'règle'), id: 'chute-qui-ebranle', label: 'Chute qui ébranle', default: true, effects: [{ trigger, on: 'soi', flow }] };
  return catalogueDeTest({ ...livre, 'reglesOptionnelles.json': [...regles, regle as (typeof regles)[number]] });
}
const souvenirsDeFixture = (banc: Banc, id: string) =>
  testValueParts(lu(banc, id), { skill: { id: 'calme' }, contexte: 'psych', psychGroups: ['cultiste'] }, undefined, banc.getState().catalogue).filter((l) => l.label.includes('Chute'));
/** Les Tests de Peur de la fin du Round, en texte. */
function peursDeFinDeRound(banc: Banc): string {
  openRoundStartPsych(banc.getState, banc.setState);
  banc.setState({ battle: { ...banc.getState().battle!, round: banc.getState().battle!.round + 1 }, pendingCascade: null });
  openRoundEndCascade(banc.getState, banc.setState);
  return JSON.stringify((banc.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === 'psychologieDeCombat'));
}

const SOUVENIR_DES_PEAUX_VERTES: ActiveEffect = { label: fixtureText('Mort héroïque : Soldat'), bonus: 0, duration: { scale: 'permanent' }, testMod: 20, testModContexte: 'psych', testModGroupes: ['peau-verte'] };

describe('la mort héroïque', () => {
  it('déclarée par le joueur du mort : le témoin gagne +20 au nom du mort face au même Groupe, l’absent rien', () => {
    const { banc, mort, temoin, absent } = scene();
    lu(banc, absent).pos = undefined;
    expect(mourir(banc, mort)).toEqual([mort]);
    expect(souvenirs(lu(banc, temoin), ['cultiste'])).toMatchObject([{ label: 'Mort héroïque : Soldat', value: 20 }]);
    expect(souvenirs(lu(banc, temoin), ['peau-verte'])).toEqual([]);
    expect(souvenirs(lu(banc, temoin), ['cultiste'], true)).toEqual([]);
    expect(souvenirs(lu(banc, absent), ['cultiste'])).toEqual([]);
  });

  it('refusée, ou la règle désactivée : aucun souvenir', () => {
    const refusee = scene();
    mourir(refusee.banc, refusee.mort, 'non');
    expect(souvenirs(lu(refusee.banc, refusee.temoin), ['cultiste'])).toEqual([]);
    const coupee = scene(catalogueDuBanc(SANS_DEROUTE));
    expect(mourir(coupee.banc, coupee.mort)).toEqual([]);
    expect(souvenirs(lu(coupee.banc, coupee.temoin), ['cultiste'])).toEqual([]);
  });

  it('deux morts héroïques face au même ennemi ne s’ajoutent pas', () => {
    const { banc, mort, temoin, absent } = scene();
    mourir(banc, mort);
    mourir(banc, absent);
    expect(souvenirs(lu(banc, temoin), ['cultiste']).map((l) => l.value)).toEqual([20]);
  });

  it('sans témoin, aucune question', () => {
    const { banc, mort, temoin, absent } = scene();
    lu(banc, temoin).dead = true;
    lu(banc, absent).pos = undefined;
    expect(mourir(banc, mort)).toEqual([]);
  });

  it('au Test de Peur d’un mutant, la ligne pèse ; à la sortie de la bataille et à la sauvegarde, elle reste', () => {
    const { banc, mort, temoin, ennemi } = scene();
    mourir(banc, mort);
    lu(banc, ennemi).causesPeur = 2;
    lu(banc, temoin).psychState = [];
    expect(peursDeFinDeRound(banc)).toContain('Mort héroïque : Soldat');
    const garde = JSON.parse(JSON.stringify(carryOverState(lu(banc, temoin), [], CAT))) as Combatant;
    expect(souvenirs({ ...lu(banc, temoin), ...garde }, ['cultiste'])).toHaveLength(1);
  });

  it('la source de sa Peur se rapproche : le même bonus que s’il s’approche d’elle (LDB 21 l.27)', () => {
    const { banc, mort, temoin, ennemi } = scene();
    mourir(banc, mort);
    lu(banc, temoin).pos = { x: 10, y: 10 };
    lu(banc, temoin).psychState = [{ type: 'peur', sourceId: ennemi, indice: 2, calmeDR: 0 }];
    approachFearTrigger(banc.getState, banc.setState, lu(banc, ennemi), { x: 15, y: 10 }, { x: 12, y: 10 });
    expect(JSON.stringify(banc.getState().pendingCascade!.participants)).toContain('Mort héroïque : Soldat');
  });

  it('un pas vers deux ennemis craints : le souvenir pèse sur leur Test, que son ennemi soit la première ou la seconde Peur (LDB 21 l.27)', () => {
    for (const rang of [0, 1]) {
      const banc = ouvrirLeBanc({ catalogue: CAT });
      const { H, E } = combatReduit(banc, testScene(), [herosDeScenario(idsDeTest, 'soldat'), herosDeScenario(idsDeTest, 'pretre')], 2);
      banc.setState({ pendingCascade: null });
      E.forEach((e, i) => { lu(banc, e.id).groups = [i === rang ? 'peau-verte' : 'demon']; lu(banc, e.id).pos = { x: 15, y: 10 + i }; });
      const temoin = lu(banc, H[1].id);
      temoin.pos = { x: 10, y: 10 };
      temoin.psychState = E.map((e) => ({ type: 'peur', sourceId: e.id, indice: 2, calmeDR: 0 }));
      temoin.activeEffects = [SOUVENIR_DES_PEAUX_VERTES];
      expect(retenuParLaPeur(banc.getState, banc.setState, temoin, { x: 11, y: 10 }, { kind: 'tile', pt: { x: 11, y: 10 } })).toBe(true);
      expect(JSON.stringify(banc.getState().pendingCascade!.participants), `ennemi au rang ${rang}`).toContain('Mort héroïque : Soldat');
    }
  });

  it('un seul Test pour deux Peurs égales : le souvenir y pèse, que son ennemi soit le premier ou le second (CRB 041 l.23)', () => {
    for (const rang of [0, 1]) {
      const banc = ouvrirLeBanc({ catalogue: composer(BIBLIOTHEQUE, { coeur: '5e', regles: { ...SANS_DEROUTE, [REGLE]: true } }) });
      const { H, E } = combatReduit(banc, testScene(), [herosDeScenario(idsDeTest, 'soldat'), herosDeScenario(idsDeTest, 'pretre')], 2);
      banc.setState({ pendingCascade: null });
      E.forEach((e, i) => { lu(banc, e.id).groups = [i === rang ? 'peau-verte' : 'demon']; lu(banc, e.id).causesPeur = 2; });
      lu(banc, H[1].id).activeEffects = [SOUVENIR_DES_PEAUX_VERTES];
      expect(peursDeFinDeRound(banc), `ennemi au rang ${rang}`).toContain('Mort héroïque : Soldat');
    }
  });

  it('un autre souvenir, sur un autre fait, joue par sa seule donnée', () => {
    const { banc, mort, temoin } = scene(avecSouvenir('onSlain', AUX_TEMOINS));
    mourir(banc, mort, 'non');
    expect(souvenirsDeFixture(banc, temoin)).toMatchObject([{ label: 'Chute qui ébranle : Soldat', value: -20 }]);
  });

  it('le collecteur de fin de Round et l’attaque gratuite figent aussi leurs témoins', () => {
    const test = { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: AUX_TEMOINS, echec: AUX_TEMOINS };
    const round = scene(avecSouvenir('onRoundEnd', test));
    openRoundEndCascade(round.banc.getState, round.banc.setState);
    draineCascade(round.banc.getState);
    expect(souvenirsDeFixture(round.banc, round.temoin)).toHaveLength(1);
    expect(lu(round.banc, round.temoin).activeEffects!.map((e) => e.label)).toEqual(expect.arrayContaining(['Chute qui ébranle : Soldat', 'Chute qui ébranle : Voleur']));

    const gratuite = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } };
    const { banc, mort, temoin, ennemi } = scene(avecSouvenir('onCharged', { kind: 'sequence', etapes: [AUX_TEMOINS, gratuite] }));
    expect(resolveFreeAttacks(banc.getState, banc.setState, lu(banc, mort), 'onCharged', lu(banc, ennemi))).toBe(1);
    expect([souvenirsDeFixture(banc, mort), souvenirsDeFixture(banc, temoin)]).toMatchObject([[], [{ label: 'Chute qui ébranle : Soldat' }]]);

    const seul = scene(avecSouvenir('onCharged', { kind: 'sequence', etapes: [AUX_TEMOINS, gratuite] }));
    seul.banc.getState().battle!.combatants.filter((c) => c.id !== seul.mort && c.id !== seul.ennemi).forEach((c) => { c.dead = true; });
    expect(resolveFreeAttacks(seul.banc.getState, seul.banc.setState, lu(seul.banc, seul.mort), 'onCharged', lu(seul.banc, seul.ennemi)), 'sans témoin, le reste de l’effet se joue').toBe(1);
  });

  it('la grammaire refuse les témoins et les Groupes adverses hors d’un effet déclenché que son émetteur fige', () => {
    const declenche = { trigger: 'onHit', on: 'soi', flow: AUX_TEMOINS };
    const nomme = { trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'compagnonsTemoins', ops: [{ op: 'testMod', amount: 20 }] } } };
    expect(parserSousCatalogue(triggeredEffectSchema, declenche, CAT).success).toBe(true);
    for (const effet of [declenche, nomme]) expect(parserSousCatalogue(effetDeclencheHorsSourcesSchema, effet, CAT).success).toBe(false);
    for (const trigger of DECLENCHEURS_HORS_COMBAT) {
      const periode = trigger === 'onHorloge' ? { tousLes: { jours: 1 } } : trigger === 'onAvantDEntrer' ? { entree: 'batiment' } : {};
      expect(parserSousCatalogue(triggeredEffectSchema, { ...nomme, trigger, ...periode }, CAT).success, trigger).toBe(false);
      expect(parserSousCatalogue(triggeredEffectSchema, { ...nomme, trigger, ...periode, flow: { kind: 'effet', effet: { ...nomme.flow.effet, on: 'target' } } }, CAT).success, trigger).toBe(true);
    }
    for (const flow of [declenche.flow, nomme.flow]) expect(parserSousCatalogue(flowSchema, flow, CAT).success).toBe(false);
  });
});
