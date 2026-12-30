/**
 * Les options de Surincantation que les Sorts des Vents de Magie et des petits livres écrivent, jouées par les verbes du
 * jeu : la fenêtre les offre, le lanceur les reprend, le Sort joue chaque prise ; le moteur les prend sans se tromper de cible.
 * LDB 47 l.17 ; LDB 48 l.134 ; LRCC 23 l.195, l.385 ; VDM 05 l.424 ; VDM 06 l.347, l.518 ; VDM 07 l.425 ; VDM 08 l.374 ;
 * VDM 09 l.253, l.361 ; VDM 10 l.391, l.406, l.420, l.521 ; VDM 11 l.459-475
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from '../engine/characteristics';
import { stacks } from '../engine/conditions';
import { weaponFromItem } from '../engine/items/lots';
import { liveMorphRef } from '../engine/formeDEmprunt';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant, ItemInstance } from '../engine/types';
import { castCommitZone } from './combat/lancement';
import { effectiveSpellOf } from './combat/surincantation';
import { fenetreDIncantation } from './fenetreDIncantation';
import { runCombatHooks } from './combatHooks';
import {
  auCombat,
  capacite,
  CAT,
  compte,
  cote,
  IA,
  incanter,
  jeter,
  plan,
  pose,
  poserUnDecor,
  prendre,
  prendreLaForme,
  repondre,
  sort,
  valider,
  verifierLOffre,
} from './optionsDeSurincantation.testkit';
import { rangeeOpposee } from './oppositionAuSort.testkit';
import { mettreLeMJ } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const EPEE: ItemInstance = { uid: 'epee', label: 'Épée', kind: 'melee', matiere: 'metal', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [{ id: 'lente' }, { id: 'laid' }, { id: 'volumineux' }], enc: 1, equipped: true };
/** Une épée lente, laide et volumineuse en main, neuve à chaque appel. */
const armee = (): Partial<Combatant> => {
  const objet = structuredClone(EPEE);
  return { items: [objet], loadouts: [{ id: 'set', main: objet.uid }], activeLoadoutId: 'set', weapons: [weaponFromItem(objet)] };
};
const BETE = { traits: [{ id: 'bestial' }] } as Partial<Combatant>;
/** Le niveau du Talent `id` (`spec`) chez `c`, 0 sans lui. */
const niveau = (c: Combatant, id: string, spec?: string) => effectiveTalents(c).find((t) => t.talentId === id && t.spec === spec)?.times ?? 0;

const morphe = (c: Combatant) => liveMorphRef(c);
/** Le Trait que tout Sort du Domaine de la Bête vaut à son lanceur. LDB 48 l.9-11 */
const DU_DOMAINE = 'peur';
/** Les Traits que `c` a reçus au-delà de ceux de sa forme. */
const acquis = (c: Combatant) => {
  const deLaForme = entreeDe('creatures', morphe(c) ?? '', CAT)?.traits?.map((t) => t.id) ?? [];
  return (c.activeEffects ?? []).flatMap((e) => e.grantedTrait?.id ?? []).filter((id) => !deLaForme.includes(id));
};

describe('La fenêtre offre les options du texte, et leur prix', () => {
  it.each<[string, [string, number, number?][], Partial<Combatant>?, string?]>([
    ['arme-enchantee', [['qualite', 3]], armee()],
    ['forge-de-chamon', [['qualite', 2]], armee()],
    ['amarante', [['niveau', 2]]],
    ['etreinte-d-iyrtu', [['force', 1]]],
    ['haleine-fetide', [['largeur', 2]]],
    ['transformation-de-kadon', [['autrui', 4, 1], ...['dresse-dompte', 'dresse-garde', 'dresse-guerre', 'dresse-monture', 'dresse-trait'].map((o): [string, number, number] => [o, 4, 1])]],
    ['flamme-fascinante', [['foyer', 2, 1], ['grand-feu', 4, 1]], undefined, 'torche-plantee'],
    ['tempete-de-flammes', [['taille', 2]]],
    ['epees-sanguines', [['epee', 2, 5]]],
    ['croissance-vitale', [['doubler', 2, 1], ['tripler', 4, 1], ['quadrupler', 6, 1]], undefined, 'buisson'],
    ['allie-de-wyssan', [['trait', 1]], BETE],
    ['appel-fissurant', [['largeur', 4, 1]]],
  ])('%s', (id, options, plus, decor) => {
    verifierLOffre(id, options, { ...(plus ? { plus } : {}), ...(decor ? { decor } : {}) });
  });
});

describe('Chaque prise joue la clause', () => {
  it.each([
    ['arme-enchantee', ['incassable', 'magique'], ['atout/percutante', 'defaut/lente'], 'percutante', ['lente']],
    ['forge-de-chamon', [], ['atout/pratique', 'defaut/volumineux'], 'pratique', ['laid', 'volumineux']],
  ])('%s : un Atout de plus, puis un Défaut de moins', (id, base, reponses, atout, defauts) => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: armee() });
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
      if (option) banc.getState().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(banc.getState()));
      expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0).toBe(option);
      prendre(banc, 'la-voie-de-paranoth', ...prises);
      valider(banc);
      return [niveau(qui('l'), 'bon-marcheur', 'regions-boisees'), qui('l').activeEffects?.some((e) => e.effectId === 'sans-trace') ?? false];
    };
    const marcheur = { talents: [{ talentId: 'bon-marcheur', spec: 'regions-boisees', times: 1 }] } as Partial<Combatant>;
    expect([avec(0, {}), avec(0, {}, 'sans-trace'), avec(0, marcheur), avec(2, marcheur), avec(4, marcheur), avec(2, marcheur, 'sans-trace')]).toEqual([[1, false], [1, true], [2, false], [3, false], [4, false], [3, true]]);
  });

  it('Horreurs noires : Peur 1 à qui la voit, l’indice du palier pris', () => {
    const peur = (option: number) => {
      const { banc, qui } = auCombat({ id: 'c', x: 6 }, { id: 'loin', x: 12 });
      jeter({ banc, qui }, 'horreurs-noires', 'c');
      if (option) banc.getState().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(banc.getState()));
      expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0).toBe(option);
      castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
      expect(['c', 'loin'].flatMap((id) => qui(id).psychState ?? [])).toEqual([]);
      runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} });
      return ['c', 'loin'].map((id) => qui(id).psychState?.map((p) => [p.type, p.indice]) ?? []);
    };
    expect([peur(0), peur(2), peur(6)]).toEqual([1, 2, 4].map((indice) => [[['peur', indice]], [['peur', indice]]]));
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
      if (option) banc.getState().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(banc.getState()));
      expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0).toBe(option);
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
    expect([meters(), meters('largeur', 'largeur')]).toEqual([expect.objectContaining({ metres: 2 }), expect.objectContaining({ metres: { sum: [2, 1, 1] } })]);
  });

  it('Transformation de Kadon : les bêtes que le livre cite pour le lanceur', () => {
    const offertes = (traits: Partial<Combatant>) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      Object.assign(qui('l'), traits);
      jeter({ banc, qui }, 'transformation-de-kadon');
      return fenetreDIncantation(banc.getState())!.forme!.options.map((o) => o.valeur);
    };
    expect(offertes({})).toEqual(['demigriffon', 'dragon', 'hyppogriffe', 'grand-aigle', 'griffon']);
    expect(offertes({ groups: ['homme-bete'] })).toEqual(['manticore', 'hydre', 'jabberslythe', 'vouivre']);
  });

  it('Transformation de Kadon : un Trait optionnel de la bête par prise', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    jeter({ banc, qui }, 'transformation-de-kadon');
    prendreLaForme(banc, 'grand-aigle');
    prendre(banc, 'transformation-de-kadon', 'regeneration');
    valider(banc);
    expect(acquis(qui('l'))).toEqual(['regeneration', DU_DOMAINE]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('Transformation de Kadon : le lanceur seul, sauf à payer l’option, qui ouvre un autre au Contact', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe' }, { id: 'e', x: 1 }, { id: 'loin', x: 9, camp: 'groupe' });
    jeter({ banc, qui }, 'transformation-de-kadon');
    expect(incantationEnCours(banc.getState())?.targetId).toBe('l');
    const designer = (...ids: string[]) => { banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ids, idDeLIncantation(banc.getState())); return incantationEnCours(banc.getState())?.extraTargetIds ?? []; };
    expect([capacite(banc), designer('c')]).toEqual([0, []]);
    prendre(banc, 'transformation-de-kadon', 'autrui');
    expect(fenetreDIncantation(banc.getState())!.surincantation!.cibles).toMatchObject({ capacite: 1, candidats: ['c', 'e'] });
    expect([designer('loin'), designer('c', 'e'), designer('c')]).toEqual([[], [], ['c']]);
    prendreLaForme(banc, 'griffon');
    prendre(banc, 'transformation-de-kadon', 'autrui');
    designer('c');
    valider(banc);
    expect([morphe(qui('c')), morphe(qui('l'))]).toEqual(['griffon', undefined]);
  });

  it('Transformation de Kadon : l’option rendue rend la cible, et sans personne de désigné le lanceur se transforme', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe' });
    jeter({ banc, qui }, 'transformation-de-kadon');
    prendreLaForme(banc, 'griffon');
    prendre(banc, 'transformation-de-kadon', 'autrui');
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ['c'], idDeLIncantation(banc.getState()));
    prendre(banc, 'transformation-de-kadon');
    expect(incantationEnCours(banc.getState())?.extraTargetIds).toEqual([]);
    prendre(banc, 'transformation-de-kadon', 'autrui');
    valider(banc);
    expect([morphe(qui('c')), morphe(qui('l'))]).toEqual([undefined, 'griffon']);
  });

  it('Transformation de Kadon : un autre et un Trait se paient ensemble, le Trait à cet autre', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe' });
    // 01 : 8 DR et plus à dépenser.
    expect(incanter({ banc, qui }, 'transformation-de-kadon', 'l', undefined, 1)).toBeGreaterThanOrEqual(8);
    prendreLaForme(banc, 'grand-aigle');
    prendre(banc, 'transformation-de-kadon', 'rage', 'autrui');
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ['c'], idDeLIncantation(banc.getState()));
    valider(banc);
    expect([acquis(qui('c')), acquis(qui('l'))]).toEqual([['rage'], [DU_DOMAINE]]);
  });

  it.each([[true, undefined], [false, 'griffon']])('Transformation de Kadon : le réticent oppose sa Force Mentale (résiste : %s)', (resiste, forme) => {
    const { banc, qui } = auCombat({ id: 'e', x: 3, plus: { characteristics: { 'force-mentale': resiste ? 95 : 1 } } as Partial<Combatant> });
    jeter({ banc, qui }, 'transformation-de-kadon');
    prendreLaForme(banc, 'griffon');
    prendre(banc, 'transformation-de-kadon', 'autrui');
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ['e'], idDeLIncantation(banc.getState()));
    mettreLeMJ(banc);
    valider(banc);
    expect(rangeeOpposee(banc.getState(), 'e').teste).toEqual({ characteristic: 'force-mentale' });
    banc.getState().jetLancer('cascadeEnBande', 'e');
    banc.getState().jetImposerLeResultat('cascadeEnBande', resiste ? 1 : 100, 'e');
    expect(rangeeOpposee(banc.getState(), 'e').result?.success).toBe(resiste);
    draineCascade(banc.getState);
    expect([morphe(qui('e')), morphe(qui('l'))]).toEqual([forme, undefined]);
  });

  it('Flamme inextinguible : heures, jours, semaines ou mois', () => {
    const { qui } = auCombat();
    const duree = (...o: string[]) => effectiveSpellOf({ spellId: 'flamme-inextinguible', optionsDeSurincantation: o.map((x) => `spells:flamme-inextinguible:${x}` as const) }, qui('l'), CAT)!.duration;
    const bfm = { bonusOf: 'force-mentale' };
    expect(sort('flamme-inextinguible').surincantation![0]!.options!.map((o) => [o.id, o.dr, o.chaque])).toEqual([['jours', 2, undefined], ['semaines', 4, undefined], ['mois', 6, undefined]]);
    expect([duree(), duree('jours'), duree('semaines'), duree('mois')]).toEqual([
      { kind: 'clock', value: bfm, unite: 'hours' }, { kind: 'clock', value: bfm, unite: 'days' },
      { kind: 'clock', value: { times: { of: bfm, facteur: 8 } }, unite: 'days' }, { kind: 'clock', value: { times: { of: bfm, facteur: 33 } }, unite: 'days' },
    ]);
  });

  it('Flamme fascinante : deux observateurs au foyer, tous devant le grand feu', () => {
    const { banc, qui } = auCombat({ id: 'a', x: 4 }, { id: 'b', x: 5 }, { id: 'c', x: 6 });
    poserUnDecor(banc, 'feu', 'torche-plantee');
    jeter({ banc, qui }, 'flamme-fascinante', 'a');
    expect(capacite(banc)).toBe(0);
    prendre(banc, 'flamme-fascinante', 'foyer');
    expect(capacite(banc)).toBe(1);
    prendre(banc, 'flamme-fascinante', 'grand-feu');
    expect(capacite(banc)).toBeGreaterThanOrEqual(2);
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ['b', 'c'], idDeLIncantation(banc.getState()));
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
    const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: BETE });
    jeter({ banc, qui }, 'allie-de-wyssan', 'c');
    prendre(banc, 'allie-de-wyssan', 'trait', 'trait');
    valider(banc);
    repondre(banc, 'peur', 'grand', 'rapide');
    expect(qui('c').activeEffects?.flatMap((e) => e.grantedTrait?.id ?? [])).toEqual(expect.arrayContaining(['peur', 'grand', 'rapide']));
    const humain = auCombat({ id: 'c', x: 3, camp: 'groupe' });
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
      return banc.getState().pendingCascade?.participants.some((e) => e.actorId === 'c' && e.kind === 'testDeclenche') ?? false;
    };
    expect([tombe(), tombe('largeur')]).toEqual([false, true]);
  });

  it('Nettoyage impeccable : Astronomie à 2 DR, la vue de Seconde vue en plus à 4 DR', () => {
    const mods = (option: number, voyant = true) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      if (voyant) qui('l').talents!.push({ talentId: 'seconde-vue', times: 1 });
      jeter({ banc, qui }, 'nettoyage-impeccable', 'c');
      if (option) banc.getState().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(banc.getState()));
      valider(banc);
      return (qui('l').activeEffects ?? []).flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'skillMod' ? [o.skill.id] : [])));
    };
    expect([mods(0), mods(2), mods(4), mods(4, false)]).toEqual([[], ['savoir'], ['savoir', 'perception'], ['savoir']]);
  });

  it('Épées sanguines : une épée, une de plus par prise', () => {
    const epees = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3, camp: 'groupe' });
      jeter({ banc, qui }, 'epees-sanguines');
      prendre(banc, 'epees-sanguines', ...options);
      valider(banc);
      return banc.getState().battle!.combatants.filter((c) => c.creatureId === 'epee-sanguine').length;
    };
    expect([epees(), epees('epee'), epees('epee', 'epee')]).toEqual([1, 2, 3]);
  });
});

describe('Le moteur prend l’option sans se tromper de cible', () => {
  it('Tempête de flammes : la colonne ne s’élargit jamais sur les siens', () => {
    const zone = { x: 6, y: 0 };
    expect(compte(plan('tempete-de-flammes', 'h1', [pose('h1', 'groupe', 6), pose('a1', 'ennemis', 7), pose('a2', 'ennemis', 5)], zone)).taille).toBeUndefined();
  });

  it('Allié de Wyssan : un Trait de plus à l’allié Bestial', () => {
    expect(compte(plan('allie-de-wyssan', 'b', [pose('b', 'ennemis', 1, BETE)])).trait).toBeGreaterThan(0);
  });

  it('Transformation de Kadon : l’option ne se paie que pour un allié, jamais pour un adversaire', () => {
    /** Mieux armé que la bête, le lanceur ne gagne rien à sa forme ; sa Capacité de Combat est la chance de son contact. LDB 46 l.105 */
    const ia = { ...IA(), characteristics: { ...IA().characteristics, 'capacite-de-combat': 95 }, weapons: [{ label: 'Arme', type: 'melee', damage: { plusBF: true, flat: 60 }, qualities: [] }] } as Combatant;
    const p = (cible: Combatant, lanceur = ia) => { const r = plan('transformation-de-kadon', 'ia', [cible], undefined, lanceur); return [compte(r).autrui, r.extraTargetIds ?? []]; };
    const bretteur = { characteristics: { 'capacite-de-combat': 90 } } as Partial<Combatant>;
    expect(p(pose('h', 'groupe', 1, bretteur))).toEqual([undefined, []]);
    expect(p(pose('a', 'ennemis', 1, bretteur))).toEqual([1, ['a']]);
    expect(p(pose('a', 'ennemis', 1, { characteristics: { 'capacite-de-combat': 5 } } as Partial<Combatant>), IA()), 'un allié qui y gagne moins que le lanceur').toEqual([undefined, []]);
  });

  it('Flamme fascinante : le foyer pour deux héros, le grand feu pour quatre, jamais un allié', () => {
    const allie = pose('allie', 'ennemis', 1);
    const p = (...heros: string[]) => { const r = plan('flamme-fascinante', 'h1', [allie, ...heros.map((h, i) => pose(h, 'groupe', i + 2))]); return [compte(r), r.extraTargetIds]; };
    expect([p('h1', 'h2'), p('h1', 'h2', 'h3', 'h4')]).toEqual([[{ foyer: 1 }, ['h2']], [{ 'grand-feu': 1 }, ['h2', 'h3', 'h4']]]);
  });
});
