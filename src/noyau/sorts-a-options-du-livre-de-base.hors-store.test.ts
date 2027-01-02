/**
 * Les options de Surincantation que les Sorts et Miracles du catalogue écrivent, jouées par les verbes du jeu : la fenêtre
 * les offre, le lanceur les reprend, le Sort joue chaque prise ; le moteur les prend sans se tromper de cible.
 * LDB 42 l.13 ; LDB 43 l.9-178 ; LDB 47 l.17, l.338 ; LDB 48 l.23, l.195 ; LDB 50 l.81-106 ; VDM 27 l.65 ; EDOC 103 l.56
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { contractDisease } from '../engine/disease';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetsAPrix } from '../engine/items/inventaire';
import { castInfo, castPenaltyLines, castPenaltyMod, castingValue, focalisationValue } from '../engine/canauxDeMagie';
import { priereFeraitPecher, type CastResult } from '../engine/magic';
import { liveMorphRef } from '../engine/formeDEmprunt';
import { tailleCourante } from '../engine/size';
import { actorStatus } from '../engine/social';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { draineCascade } from './cascade.testkit';
import { aiOvercastPlan } from './combat/incantation';
import { castCommitZone } from './combat/lancement';
import { finalizeBattle } from './combat/victoire';
import { fenetreDIncantation, refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import {
  auCombat,
  capacite,
  CAT,
  compte,
  cote,
  dits,
  IA,
  incanter,
  jeter,
  MORT_VIVANT,
  plan,
  pose,
  prendre,
  prendreLaForme,
  repondre,
  sort,
  valider,
  verifierLOffre,
} from './optionsDeSurincantation.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

/** Une maladie contractée et déclarée, neuve à chaque appel. */
const malade = (): Partial<Combatant> => ({ diseases: [contractDisease('fievre-de-test', { incubation: 'instant' })!] });

/** Les Traits facultatifs imprimés de la créature `id`, en options. */
const FACULTATIFS = (id: string) => entreeDe('creatures', id, CAT)!.optionals.flatMap((o) => ('id' in o ? [[o.id, o.arg].filter(Boolean).join('-')] : []));

describe('La fenêtre offre les options du texte, et leur prix', () => {
  it.each<[string, [string, number, number?][]]>([
    ['forme-bestiale', FACULTATIFS('ours').map((o) => [o, 2, 1])],
    ['couronne-de-flammes', [['peur', 2], ['seigneur-de-guerre', 2]]],
    ['l-appel-de-vanhel', [['cibles', 2]]],
    ['aneantir-les-morts-vivants', [['zone', 2]]],
    ['feu-de-l-ame', [['zone', 2], ['degats', 2]]],
    ['enfants-de-rhya', [['zone', 2]]],
    ['enchevetrement-2', [['zone', 2], ['empetre', 2]]],
    ['abri-de-rhya', [['individu', 2]]],
    ['riche-pauvre-mendiant-voleur', [['effet', 2]]],
    ['caresse-de-rhya', [['effet', 2]]],
    ['amere-catharsis', [['purge', 2]]],
    ['collet-d-abulla', [['empetre', 1], ['lever', 1, 4]]],
    ['reanimation', [['corps', 2]]],
    ['relever-les-morts', [['squelettes', 2]]],
  ])('%s', (id, options) => {
    verifierLOffre(id, options);
  });
});

describe('Chaque prise joue la clause', () => {
  it('Attaques en chaîne : Bonus de Force Mentale rebonds, un de plus par +2 DR', () => {
    const abattus = (dr: number) => {
      const { banc, qui } = auCombat(...Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, x: 3 + i, plus: { wounds: blessuresDeBase(1) } })));
      jeter({ banc, qui }, 'attaques-en-chaine', 'e0');
      if (dr) banc.getState().jetRegler('cascade', 'surincantationOption', dr, idDeLIncantation(banc.getState()));
      expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0).toBe(dr);
      valider(banc);
      draineCascade(banc.getState);
      return Array.from({ length: 8 }, (_, i) => qui(`e${i}`)).filter((c) => c.wounds.current <= 0).length;
    };
    expect([abattus(0), abattus(2), abattus(6)]).toEqual([1 + 3, 1 + 4, 1 + 6]);
  });

  describe('Forme bestiale', () => {
    const enForme = (forme: string, ...traits: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 12 });
      jeter({ banc, qui }, 'forme-bestiale');
      prendreLaForme(banc, forme);
      prendre(banc, 'forme-bestiale', ...traits);
      return { banc, qui };
    };

    it('chaque prise ajoute un Trait facultatif de la forme, et finit avec elle', () => {
      const { banc, qui } = enForme('loup', 'frenesie', 'taille-grande');
      valider(banc);
      expect(liveMorphRef(qui('l'))).toBe('loup');
      expect(qui('l').traits!.map((t) => t.id)).toEqual(expect.arrayContaining(['foulee', 'pisteur', 'frenesie', 'taille']));
      expect(tailleCourante(qui('l'))).toBe('grande');
      const effets = qui('l').activeEffects!.filter((e) => e.label === 'Forme bestiale');
      expect(effets.some((e) => e.grantedTrait?.id === 'frenesie')).toBe(true);
      expect(new Set(effets.map((e) => JSON.stringify(e.duration))).size, 'une seule échéance').toBe(1);
    });

    it('la forme prise offre ses Traits facultatifs, jamais deux fois le même', () => {
      const { banc } = enForme('pigeon');
      const offertes = fenetreDIncantation(banc.getState())!.options!.options.map((o) => o.valeur);
      expect(offertes).toEqual(FACULTATIFS('pigeon').map((o) => [`spells:forme-bestiale:${o}`]));
      const [premier] = FACULTATIFS('pigeon');
      const deux = [premier, premier].map((o) => `spells:forme-bestiale:${o}` as const);
      expect(refusDesOptionsDeSurincantation(banc.getState(), deux)).toMatchObject({ motif: 'choixHorsBornes' });
    });
  });

  it('Couronne de Flammes : Peur 1, Peur +1 par prise, Seigneur de guerre de nouveau', () => {
    const peurEtTalent = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      jeter({ banc, qui }, 'couronne-de-flammes');
      prendre(banc, 'couronne-de-flammes', ...options);
      valider(banc);
      return [qui('l').traits!.filter((t) => t.id === 'peur').map((t) => t.value), effectiveTalents(qui('l')).find((t) => t.talentId === 'seigneur-de-guerre')?.times ?? 1];
    };
    expect([peurEtTalent(), peurEtTalent('peur', 'peur', 'seigneur-de-guerre')]).toEqual([[[1], 1], [[3], 2]]);
  });

  it('Couronne de Flammes : +10 pour Focaliser et Incanter avec Aqshy, rien avec un autre Vent ni au Contre-sort', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    const valeurs = () => [
      ...['cauteriser', 'comete-de-cassandora'].map((id) => castingValue(qui('l'), castInfo(sort(id)), CAT)),
      ...['feu', 'cieux'].map((spec) => focalisationValue(qui('l'), { id: 'focalisation', spec }, CAT)),
    ];
    const avant = valeurs();
    jeter({ banc, qui }, 'couronne-de-flammes');
    valider(banc);
    expect(valeurs().map((v, i) => v - avant[i])).toEqual([10, 0, 10, 0]);
    expect([castPenaltyMod(qui('l'), 'langue', undefined, CAT), castPenaltyLines(qui('l'), 'langue', undefined, CAT)]).toEqual([0, []]);
    expect(castPenaltyLines(qui('l'), 'focalisation', undefined, CAT, 'feu')).toMatchObject([{ value: 10, ref: { category: 'spells', id: 'couronne-de-flammes' } }]);
    qui('l').talents = [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
    expect(castPenaltyMod(qui('l'), 'langue', 'carreau', CAT), 'un Sort commun se lance avec le Vent du lanceur').toBe(10);
  });

  it('L’appel de Vanhel : Bonus d’Intelligence cibles, autant de plus par prise', () => {
    const { banc, qui } = auCombat(...Array.from({ length: 9 }, (_, i) => ({ id: `z${i}`, x: 3 + i, camp: 'groupe' as const, plus: MORT_VIVANT })));
    jeter({ banc, qui }, 'l-appel-de-vanhel', 'z0');
    expect(capacite(banc), 'quatre cibles, dont la première').toBe(3);
    prendre(banc, 'l-appel-de-vanhel', 'cibles');
    expect(capacite(banc)).toBe(7);
  });

  it.each([
    ['aneantir-les-morts-vivants', 'mètres de rayon : 4, puis 8', 5, 9],
    ['feu-de-l-ame', 'mètres de rayon : 4, puis 8', 5, 9],
    ['enchevetrement-2', 'mètres de rayon : 4, puis 8', 5, 9],
    ['enfants-de-rhya', 'mètres de rayon : 40, puis 80', 41, 81],
  ])('%s, %s', (id, _mesure, avant, apres) => {
    const { banc, qui } = auCombat({ id: 'c', x: 4 });
    jeter({ banc, qui }, id, sort(id).range?.kind === 'self' ? 'l' : 'c');
    const imprimee = cote(banc);
    prendre(banc, id, 'zone');
    expect([imprimee, cote(banc)]).toEqual([avant, apres]);
  });

  it('Anéantir les morts-vivants : la zone élargie ne frappe que les morts-vivants', () => {
    const { banc, qui } = auCombat({ id: 'pres', x: 4, plus: MORT_VIVANT }, { id: 'loin', x: 6, plus: MORT_VIVANT }, { id: 'vivant', x: 5 });
    jeter({ banc, qui }, 'aneantir-les-morts-vivants');
    prendre(banc, 'aneantir-les-morts-vivants', 'zone');
    valider(banc);
    expect(['pres', 'loin', 'vivant'].map((id) => qui(id).wounds.current < 60)).toEqual([true, true, false]);
  });

  it('Feu de l’âme : +2 Dégâts par prise aux seuls morts-vivants, peaux-vertes et serviteurs du Chaos', () => {
    const perdues = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'mort', x: 4, plus: MORT_VIVANT }, { id: 'vivant', x: 3 });
      banc.getState().ensemencerLeTirage(7);
      jeter({ banc, qui }, 'feu-de-l-ame');
      prendre(banc, 'feu-de-l-ame', ...options);
      valider(banc);
      return ['mort', 'vivant'].map((id) => 60 - qui(id).wounds.current);
    };
    const [mort, vivant] = perdues();
    expect(vivant).toBeGreaterThan(0);
    expect(perdues('degats', 'degats')).toEqual([mort + 4, vivant]);
  });

  it('Enchevêtrement : toutes les cibles de la zone, un État Empêtré de plus par prise', () => {
    const { banc, qui } = auCombat({ id: 'a', x: 6 }, { id: 'b', x: 7 }, { id: 'loin', x: 12 });
    jeter({ banc, qui }, 'enchevetrement-2', 'a');
    prendre(banc, 'enchevetrement-2', 'empetre', 'empetre');
    castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
    expect(['a', 'b', 'loin'].map((id) => stacks(qui(id), 'empetre'))).toEqual([3, 3, 0]);
  });

  it('Collet d’Abulla : deux États Empêtré, un de plus par prise, et la hauteur au choix', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 4 });
    jeter({ banc, qui }, 'collet-d-abulla', 'c');
    prendre(banc, 'collet-d-abulla', 'empetre', 'empetre', 'empetre', 'lever', 'lever');
    valider(banc);
    expect(stacks(qui('c'), 'empetre')).toBe(5);
    expect(qui('c').activeEffects!.flatMap((e) => e.souleveDe ?? [])).toEqual([6]);
  });

  it('Caresse de Rhya : le même effet de nouveau, ou l’autre', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { wounds: { ...blessuresDeBase(60), current: 10 }, ...malade() } });
    jeter({ banc, qui }, 'caresse-de-rhya', 'c', 'blessures');
    prendre(banc, 'caresse-de-rhya', 'effet', 'effet');
    valider(banc);
    repondre(banc, 'blessures', 'maladie');
    expect([qui('c').wounds.current, qui('c').diseases?.length]).toEqual([10, 1]);
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null, mode: 'exploration' });
    banc.getState().avancerLeTemps(10); // LDB 43 l.20
    const c = banc.getState().party.find((h) => h.id === 'c')!;
    expect([c.wounds.current, c.diseases]).toEqual([18, []]);
  });

  describe('Amère catharsis', () => {
    const purger = (plus: Partial<Combatant>, options: string[], reponses: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe', plus });
      qui('l').characteristics.sociabilite = 9; // Bonus 0 : chaque purge coûte 1d10
      banc.getState().ensemencerLeTirage(3);
      const s = qui('l').skills!.find((k) => k.id === 'priere')!;
      s.advances = 76;
      jeter({ banc, qui }, 'amere-catharsis', 'c');
      prendre(banc, 'amere-catharsis', ...options);
      valider(banc);
      repondre(banc, ...reponses);
      return { empoisonne: stacks(qui('c'), 'empoisonne'), maladies: qui('c').diseases?.length ?? 0, subies: 40 - qui('l').wounds.current };
    };
    const empoisonnee = () => ({ conditions: [{ id: 'empoisonne', value: 2 }] }) as Partial<Combatant>;

    it('un poison puis une maladie, et les Blessures de chacune', () => {
      const une = purger({ ...empoisonnee(), ...malade() }, [], ['poison']);
      const deux = purger({ ...empoisonnee(), ...malade() }, ['purge'], ['poison', 'maladie']);
      expect([une.empoisonne, une.maladies, deux.empoisonne, deux.maladies]).toEqual([0, 1, 0, 0]);
      expect(une.subies).toBeGreaterThan(0);
      expect(deux.subies).toBeGreaterThan(une.subies);
    });

    it('le poison ne s’offre qu’à une cible empoisonnée, la maladie qu’à une malade ; ne rien purger ne coûte rien', () => {
      expect(() => purger(malade(), [], ['poison'])).toThrow();
      expect(() => purger(empoisonnee(), [], ['maladie'])).toThrow();
      expect(purger(malade(), [], ['aucune'])).toMatchObject({ maladies: 1, subies: 0 });
      expect(purger({}, ['purge'], []).subies).toBe(0);
    });
  });

  it('Riche, pauvre, mendiant, voleur : un effet de plus par prise, choisi à part, une fois pour tout le lancer', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, plus: { items: [{ ...itemFromTrappingById('dague', idsDeTest)!, uid: 'dague' }] } });
    // LDB 42 l.189 : 1 mètre
    qui('c').pos = { x: 2, y: 4 };
    jeter({ banc, qui }, 'riche-pauvre-mendiant-voleur', 'c');
    prendre(banc, 'riche-pauvre-mendiant-voleur', 'effet', 'effet');
    valider(banc);
    repondre(banc, 'bourse-vide', 'tenue-riche', 'objet-cache');
    expect([skillDRBonus(qui('c'), { id: 'marchandage' }, {}, CAT), objetsAPrix(qui('c'), CAT).length === 0]).toEqual([1, true]);
    expect(['c', 'l'].map((id) => actorStatus(qui(id), CAT).tier)).toEqual(['or', 'bronze']);
  });

  it.each([
    ['reanimation', 'corps', 'zombie', 3 + 7, 3 + 7],
    ['relever-les-morts', 'squelettes', 'squelette', 1 + 7, 7],
  ])('%s : le même compte de nouveau par prise, tous À Terre', (id, option, creature, base, parPrise) => {
    const compte = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 12 }, ...Array.from({ length: 24 }, (_, i) => ({ id: `mort${i}`, x: 6, plus: { dead: true, pos: { x: 6, y: 4 } } })));
      jeter({ banc, qui }, id);
      prendre(banc, id, ...options);
      castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
      draineCascade(banc.getState);
      const venus = banc.getState().battle!.combatants.filter((c) => c.summon && c.id.startsWith('summon-'));
      expect(venus.every((c) => stacks(c, 'a-terre') === 1)).toBe(true);
      expect(dits(banc)).not.toContain('en jeu avec l');
      return venus.length;
    };
    expect(entreeDe('creatures', creature, CAT)).toBeTruthy();
    expect([compte(), compte(option)]).toEqual([base, base + parPrise]);
  });
});

describe('Le moteur prend l’option sans se tromper de cible', () => {

  it('Feu de l’âme : la zone pour un héros de plus, les Dégâts pour un mort-vivant seul, rien pour ses alliés', () => {
    expect(compte(plan('feu-de-l-ame', 'ia', [pose('h1', 'groupe', 2), pose('h2', 'groupe', 4)], { x: 0, y: 0 }))).toEqual({ zone: 1 });
    expect(compte(plan('feu-de-l-ame', 'ia', [pose('h1', 'groupe', 1, MORT_VIVANT)], { x: 0, y: 0 }))).toEqual({ degats: 2 });
    expect(compte(plan('feu-de-l-ame', 'ia', [pose('h1', 'groupe', 1), pose('allie', 'ennemis', 4)], { x: 0, y: 0 }))).toEqual({});
  });

  it('Enchevêtrement : l’État de plus sur les héros couverts, sans élargir la zone sur les siens', () => {
    expect(compte(plan('enchevetrement-2', 'h1', [pose('h1', 'groupe', 6), pose('a1', 'ennemis', 9), pose('a2', 'ennemis', 9, { pos: { x: 9, y: 1 } })], { x: 6, y: 0 })).zone).toBeUndefined();
  });

  it('Caresse de Rhya : rien de plus pour un soin que le combat ne verra pas', () => {
    const blesse = pose('b', 'ennemis', 1, { wounds: { ...blessuresDeBase(20), current: 2 } });
    expect(priereFeraitPecher(IA(), 'caresse-de-rhya', 'b', CAT)).toBe(false);
    expect(compte(plan('caresse-de-rhya', 'b', [blesse]))).toEqual({}); // LDB 43 l.20
  });
});

describe('Les cibles imprimées se désignent toutes, sans surplus', () => {
  it.each([
    ['fortune-genereuse', 3],
    ['ruissellement', 3],
    ['lumiere-de-stase', 2],
    ['l-appel-de-vanhel', 3],
  ])('%s : %i au-delà de la première, par le joueur', (id, auDela) => {
    const ids = Array.from({ length: 5 }, (_, i) => `a${i}`);
    const combat = auCombat(...ids.map((i, k) => ({ id: i, x: 3, camp: (id === 'lumiere-de-stase' ? 'ennemis' : 'groupe') as Combatant['camp'], plus: { ...MORT_VIVANT, pos: { x: 3, y: 2 + k } } })));
    const { banc } = combat;
    const cn = sort(id).cn;
    expect(incanter(combat, id, 'a2', undefined, cn ? 13 : 80)).toBeLessThanOrEqual(cn ? 7 : 0);
    expect(fenetreDIncantation(banc.getState())!.surincantation?.cibles).toMatchObject({ capacite: auDela, designees: 0, surLaCarte: true });
    const autres = ids.filter((i) => i !== 'a2').slice(0, auDela);
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', autres, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())?.extraTargetIds).toEqual(autres);
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ids.filter((i) => i !== 'a2'), idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())?.extraTargetIds, 'jamais plus que la Cible imprimée').toEqual(autres);
  });

  it('un Sort à une seule cible n’ouvre rien sans surplus', () => {
    const combat = auCombat({ id: 'c', x: 3, camp: 'groupe' });
    incanter(combat, 'amere-catharsis', 'c', undefined, 80);
    expect(fenetreDIncantation(combat.banc.getState())!.surincantation?.cibles ?? null).toBeNull();
  });

  it('le moteur les désigne toutes, et aucune quand le Sort ne part pas', () => {
    const heros = ['h1', 'h2', 'h3', 'h4'].map((id, i) => combattantDeTest({ id, label: id, camp: 'groupe', pos: { x: 1, y: i }, wounds: blessuresDeBase(20) }));
    const ia = combattantDeTest({ id: 'ia', label: 'ia', camp: 'ennemis', pos: { x: 0, y: 0 }, characteristics: { sociabilite: 40 } } as Partial<Combatant>);
    const jet = (cast: boolean): CastResult => ({ cast, sl: drFixe(0), niRequired: 0, roll: 80, target: 85, isCritical: false, isFumble: false });
    const plan = (cast: boolean) => aiOvercastPlan({ ...emptyScene('ia'), metresPerTile: 1 }, ia, { targetId: 'h1' }, sort('lumiere-de-stase'), jet(cast), [ia, ...heros]);
    expect(plan(true).extraTargetIds).toEqual(['h2', 'h3']);
    expect(plan(false)).toEqual({});
  });
});
