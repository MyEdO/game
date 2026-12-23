/**
 * Les options de Surincantation que les Sorts des Vents de Magie et des petits livres écrivent, jouées par les verbes du
 * jeu : la fenêtre les offre, le lanceur les reprend, le Sort joue chaque prise ; le moteur les prend sans se tromper de cible.
 * LDB 47 l.17 ; LDB 48 l.134 ; LRCC 23 l.195, l.385 ; VDM 05 l.411 ; VDM 06 l.347, l.518 ; VDM 07 l.412 ; VDM 08 l.374 ;
 * VDM 09 l.254, l.362 ; VDM 10 l.398, l.413, l.427, l.528 ; VDM 11 l.459-475
 */
import { describe, expect, it } from 'vitest';
import { effectiveChar } from '../engine/characteristics';
import { stacks } from '../engine/conditions';
import { weaponFromItem } from '../engine/items';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant, ItemInstance } from '../engine/types';
import { castCommitZone, effectiveSpellOf } from './combatFlow';
import { fenetreDIncantation } from './fenetreDIncantation';
import {
  auCombat,
  capacite,
  CAT,
  compte,
  cote,
  dits,
  jeter,
  plan,
  pose,
  prendre,
  repondre,
  sort,
  valider,
  verifierLOffre,
} from './optionsDeSurincantation.testkit';

const EPEE: ItemInstance = { uid: 'epee', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [{ id: 'lente' }, { id: 'laid' }, { id: 'volumineux' }], enc: 1, equipped: true };
/** Une épée lente, laide et volumineuse en main, neuve à chaque appel. */
const armee = (): Partial<Combatant> => {
  const objet = structuredClone(EPEE);
  return { items: [objet], loadouts: [{ id: 'set', main: objet.uid }], activeLoadoutId: 'set', weapons: [weaponFromItem(objet)] };
};
const BETE = { traits: [{ id: 'bestial' }] } as Partial<Combatant>;
/** Le niveau du Talent `id` (`spec`) chez `c`, 0 sans lui. */
const niveau = (c: Combatant, id: string, spec?: string) => effectiveTalents(c).find((t) => t.talentId === id && t.spec === spec)?.times ?? 0;

describe('La fenêtre offre les options du texte, et leur prix', () => {
  it.each<[string, [string, number, number?][], Partial<Combatant>?]>([
    ['arme-enchantee', [['qualite', 3]], armee()],
    ['forge-de-chamon', [['qualite', 2]], armee()],
    ['horreurs-noires', [['peur-2', 2, 1], ['peur-3', 4, 1], ['peur-4', 6, 1]]],
    ['amarante', [['niveau', 2]]],
    ['etreinte-d-iyrtu', [['force', 1]]],
    ['haleine-fetide', [['largeur', 2]]],
    ['transformation-de-kadon', [['trait', 4]]],
    ['flamme-inextinguible', [['jours', 2, 1], ['semaines', 4, 1], ['mois', 6, 1]]],
    ['flamme-fascinante', [['foyer', 2, 1], ['grand-feu', 4, 1]]],
    ['tempete-de-flammes', [['taille', 2]]],
    ['epees-sanguines', [['epee', 2, 5]]],
    ['malediction-de-la-rouille', [['encombrement', 2], ['non-metallique', 4, 1]]],
    ['croissance-vitale', [['doubler', 2, 1], ['tripler', 4, 1], ['quadrupler', 6, 1]]],
    ['allie-de-wyssan', [['trait', 1]], BETE],
    ['appel-fissurant', [['largeur', 4, 1]]],
  ])('%s', (id, options, plus) => {
    verifierLOffre(id, options, plus ? { plus } : {});
  });
});

describe('Chaque prise joue la clause', () => {
  it.each([
    ['arme-enchantee', ['incassable', 'magique'], ['atout/percutante', 'defaut/lente'], 'percutante', ['lente']],
    ['forge-de-chamon', [], ['atout/pratique', 'defaut/volumineux'], 'pratique', ['laid', 'volumineux']],
  ])('%s : un Atout de plus, puis un Défaut de moins', (id, base, reponses, atout, defauts) => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, kind: 'heros', plus: armee() });
    jeter({ banc, qui }, id, 'c');
    prendre(banc, id, 'qualite', 'qualite');
    valider(banc);
    repondre(banc, ...reponses);
    const arme = qui('c').weapons![0];
    expect(arme.qualities!.map((q) => q.id)).toEqual(expect.arrayContaining([...base, atout]));
    expect(arme.removedQualities).toEqual(expect.arrayContaining(defauts));
  });

  it('La Voie de Paranoth : le Talent, un niveau de plus à qui l’a déjà, un autre tous les 2 DR ; sans trace, à 4 DR', () => {
    const avec = (option: number, plus: Partial<Combatant>, ...prises: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      Object.assign(qui('l'), plus);
      jeter({ banc, qui }, 'la-voie-de-paranoth');
      expect(fenetreDIncantation(banc.getState())!.surincantation!.axes.map((a) => a.axe)).toContain('option');
      if (option) banc.getState().jetRegler('incantation', 'surincantationOption', option);
      expect(banc.getState().pendingCast?.overcast?.option ?? 0).toBe(option);
      prendre(banc, 'la-voie-de-paranoth', ...prises);
      valider(banc);
      return [niveau(qui('l'), 'bon-marcheur', 'regions-boisees'), dits(banc).includes('sans laisser de trace')];
    };
    const marcheur = { talents: [{ talentId: 'bon-marcheur', spec: 'regions-boisees', times: 1 }] } as Partial<Combatant>;
    expect([avec(0, {}), avec(0, {}, 'sans-trace'), avec(0, marcheur), avec(2, marcheur), avec(4, marcheur), avec(2, marcheur, 'sans-trace')]).toEqual([[1, false], [1, true], [2, false], [3, false], [4, false], [3, true]]);
  });

  it('Horreurs noires : Peur 1 à qui s’y trouve, l’indice du palier pris', () => {
    const peur = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 6 }, { id: 'loin', x: 12 });
      jeter({ banc, qui }, 'horreurs-noires', 'c');
      prendre(banc, 'horreurs-noires', ...options);
      castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
      return ['c', 'loin'].map((id) => qui(id).psychState?.map((p) => [p.type, p.indice]) ?? []);
    };
    expect([peur(), peur('peur-2'), peur('peur-4')]).toEqual([[[['peur', 1]], []], [[['peur', 2]], []], [[['peur', 4]], []]]);
  });

  it('Amarante : les trois Résistances, un niveau de plus par prise à celles qu’il avait', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    qui('l').talents!.push({ talentId: 'resistance', spec: 'maladie', times: 1 });
    jeter({ banc, qui }, 'amarante');
    prendre(banc, 'amarante', 'niveau', 'niveau');
    valider(banc);
    expect(['poison', 'maladie', 'chaos'].map((s) => niveau(qui('l'), 'resistance', s))).toEqual([1, 3, 1]);
  });

  it('Étreinte d’Iyrtu : +10 en Force par prise', () => {
    const force = (n: number) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      const avant = effectiveChar(qui('l'), 'force', CAT);
      jeter({ banc, qui }, 'etreinte-d-iyrtu');
      prendre(banc, 'etreinte-d-iyrtu', ...Array.from({ length: n }, () => 'force'));
      valider(banc);
      return effectiveChar(qui('l'), 'force', CAT) - avant;
    };
    expect([force(0), force(1), force(5)]).toEqual([0, 10, 50]);
  });

  it('Traversée rapide : Grimpeur et Bon marcheur au terrain choisi, +1 à qui les a déjà et +1 tous les 2 DR', () => {
    const niveaux = (option: number, ...talents: Combatant['talents'] & object) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      qui('l').talents!.push(...talents);
      jeter({ banc, qui }, 'traversee-rapide', 'l', 'terrain/marecages');
      if (option) banc.getState().jetRegler('incantation', 'surincantationOption', option);
      expect(banc.getState().pendingCast?.overcast?.option ?? 0).toBe(option);
      valider(banc);
      return [niveau(qui('l'), 'grimpeur'), niveau(qui('l'), 'bon-marcheur', 'marecages'), niveau(qui('l'), 'bon-marcheur', 'regions-boisees')];
    };
    const grimpeur = { talentId: 'grimpeur', times: 1 }, marcheur = (spec: string) => ({ talentId: 'bon-marcheur', spec, times: 1 });
    expect(niveaux(0)).toEqual([1, 1, 0]);
    expect(niveaux(4)).toEqual([1, 1, 0]);
    expect(niveaux(0, grimpeur, marcheur('marecages'))).toEqual([2, 2, 0]);
    expect(niveaux(4, grimpeur, marcheur('marecages'))).toEqual([4, 4, 0]);
    expect(niveaux(4, marcheur('regions-boisees')), 'un autre terrain').toEqual([1, 1, 1]);
  });

  it('Souffle pestilentiel : la ligne s’élargit d’un mètre par prise', () => {
    const meters = (...o: string[]) => effectiveSpellOf({ spellId: 'haleine-fetide', optionsDeSurincantation: o.map((x) => `spells:haleine-fetide:${x}` as const) }, auCombat().qui('l'), CAT)!.target;
    expect([meters(), meters('largeur', 'largeur')]).toEqual([expect.objectContaining({ meters: 2 }), expect.objectContaining({ meters: { sum: [2, 1, 1] } })]);
  });

  it('Transformation de Kadon : les bêtes que le livre cite pour le lanceur', () => {
    const offertes = (traits: Partial<Combatant>) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      Object.assign(qui('l'), traits);
      jeter({ banc, qui }, 'transformation-de-kadon');
      valider(banc);
      const c = banc.getState().pendingCascade!;
      return c.participants[c.cursor].options!.map((o) => o.key);
    };
    expect(offertes({})).toEqual(['demigriffon', 'dragon', 'hyppogriffe', 'grand-aigle', 'griffon']);
    expect(offertes({ groups: ['homme-bete'] })).toEqual(['manticore', 'hydre', 'jabberslythe', 'vouivre']);
  });

  it('Flamme inextinguible : heures, jours, semaines ou mois', () => {
    const { qui } = auCombat();
    const duree = (...o: string[]) => effectiveSpellOf({ spellId: 'flamme-inextinguible', optionsDeSurincantation: o.map((x) => `spells:flamme-inextinguible:${x}` as const) }, qui('l'), CAT)!.duration;
    const bfm = { bonusOf: 'force-mentale' };
    expect([duree(), duree('jours'), duree('semaines'), duree('mois')]).toEqual([
      { kind: 'clock', value: bfm, unit: 'hours' }, { kind: 'clock', value: bfm, unit: 'days' },
      { kind: 'clock', value: { times: { of: bfm, factor: 8 } }, unit: 'days' }, { kind: 'clock', value: { times: { of: bfm, factor: 33 } }, unit: 'days' },
    ]);
  });

  it('Flamme fascinante : deux observateurs au foyer, tous devant le grand feu', () => {
    const { banc, qui } = auCombat({ id: 'a', x: 4 }, { id: 'b', x: 5 }, { id: 'c', x: 6 });
    jeter({ banc, qui }, 'flamme-fascinante', 'a');
    expect(capacite(banc)).toBe(0);
    prendre(banc, 'flamme-fascinante', 'foyer');
    expect(capacite(banc)).toBe(1);
    prendre(banc, 'flamme-fascinante', 'grand-feu');
    expect(capacite(banc)).toBeGreaterThanOrEqual(2);
    banc.getState().jetRegler('incantation', 'ciblesSupplementaires', ['b', 'c']);
    valider(banc);
    expect(banc.getState().pendingCascade!.participants.filter((p) => ['a', 'b', 'c'].includes(p.actorId ?? '')).map((p) => p.actorId)).toEqual(['a', 'b', 'c']);
  });

  it('Tempête de flammes : la colonne s’élargit, et frappe tous ceux qu’elle couvre', () => {
    const { banc, qui } = auCombat({ id: 'a', x: 6 }, { id: 'b', x: 7 }, { id: 'loin', x: 12 });
    jeter({ banc, qui }, 'tempete-de-flammes', 'a');
    const imprimee = cote(banc);
    prendre(banc, 'tempete-de-flammes', 'taille', 'taille', 'taille');
    expect(cote(banc)).toBeGreaterThan(imprimee);
    castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
    expect(['a', 'b', 'loin'].map((id) => stacks(qui(id), 'en-flammes') > 0)).toEqual([true, true, false]);
  });

  it('Allié de Wyssan : un autre Trait par prise, à une créature Bestiale', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, kind: 'heros', plus: BETE });
    jeter({ banc, qui }, 'allie-de-wyssan', 'c');
    prendre(banc, 'allie-de-wyssan', 'trait', 'trait');
    valider(banc);
    repondre(banc, 'peur', 'grand', 'rapide');
    expect(qui('c').activeEffects?.flatMap((e) => e.grantedTrait?.id ?? [])).toEqual(expect.arrayContaining(['peur', 'grand', 'rapide']));
    const humain = auCombat({ id: 'c', x: 3, kind: 'heros' });
    jeter(humain, 'allie-de-wyssan', 'c');
    valider(humain.banc);
    expect(humain.banc.getState().pendingCascade).toBeNull();
  });

  it('Appel fissurant : à 2 mètres, la créature Grande teste son Esquive et tombe', () => {
    const tombe = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 4, plus: { size: 'grande' } });
      jeter({ banc, qui }, 'appel-fissurant');
      prendre(banc, 'appel-fissurant', ...options);
      castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
      return banc.getState().pendingCascade !== null;
    };
    expect([tombe(), tombe('largeur')]).toEqual([false, true]);
  });

  it('Nettoyage impeccable : Astronomie à 2 DR, la vue de Seconde vue en plus à 4 DR', () => {
    const mods = (option: number, voyant = true) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      if (voyant) qui('l').talents!.push({ talentId: 'seconde-vue', times: 1 });
      jeter({ banc, qui }, 'nettoyage-impeccable', 'c');
      if (option) banc.getState().jetRegler('incantation', 'surincantationOption', option);
      valider(banc);
      return (qui('l').activeEffects ?? []).flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'skillMod' ? [o.skill.id] : [])));
    };
    expect([mods(0), mods(2), mods(4), mods(4, false)]).toEqual([[], ['savoir'], ['savoir', 'perception'], ['savoir']]);
  });

  it.each([
    ['transformation-de-kadon', 'trait', 'Trait de créature optionnel'],
    ['epees-sanguines', 'epee', 'en invoquer une supplémentaire'],
    ['malediction-de-la-rouille', 'encombrement', 'plus 1 Point d\'Encombrement'],
    ['malediction-de-la-rouille', 'non-metallique', 'altérer un objet non métallique'],
    ['croissance-vitale', 'tripler', 'la tripler avec deux Rounds'],
  ])('%s, %s : la clause se dit une fois par prise, jamais sans prise', (id, option, clause) => {
    const fois = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3, kind: 'heros' });
      jeter({ banc, qui }, id, sort(id).range?.kind === 'self' ? 'l' : 'c');
      prendre(banc, id, ...options);
      valider(banc);
      if (id === 'transformation-de-kadon') repondre(banc, 'griffon');
      return dits(banc).split(clause).length - 1;
    };
    expect([fois(), fois(option)]).toEqual([0, 1]);
  });
});

describe('Le moteur prend l’option sans se tromper de cible', () => {
  it('Tempête de flammes : la colonne ne s’élargit jamais sur les siens', () => {
    const zone = { x: 6, y: 0 };
    expect(compte(plan('tempete-de-flammes', 'h1', [pose('h1', 'heros', 6), pose('a1', 'ennemi', 7), pose('a2', 'ennemi', 5)], zone)).taille).toBeUndefined();
  });

  it('Allié de Wyssan : un Trait de plus à l’allié Bestial', () => {
    expect(compte(plan('allie-de-wyssan', 'b', [pose('b', 'ennemi', 1, BETE)])).trait).toBeGreaterThan(0);
  });

  it('Flamme fascinante : le foyer pour deux héros, le grand feu pour quatre, jamais un allié', () => {
    const allie = pose('allie', 'ennemi', 1);
    const p = (...heros: string[]) => { const r = plan('flamme-fascinante', 'h1', [allie, ...heros.map((h, i) => pose(h, 'heros', i + 2))]); return [compte(r), r.extraTargetIds]; };
    expect([p('h1', 'h2'), p('h1', 'h2', 'h3', 'h4')]).toEqual([[{ foyer: 1 }, ['h2']], [{ 'grand-feu': 1 }, ['h2', 'h3', 'h4']]]);
  });
});
