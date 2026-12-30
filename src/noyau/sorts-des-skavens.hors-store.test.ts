/**
 * Les Sorts des Skavens du Compagnon, joués tels que la donnée les livre, leur Niveau d'Incantation ramené à 2 : la forme de skaven et
 * son rachat au Destin, la horde de rats, les étoiles imprégnées, le vêtement souillé, la putréfaction. LRCC 23
 */
import { deplacerLesZones } from './combat/poseDuSort';
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import { rangerLesObjets } from '../engine/items/reception';
import { requiredTerrains } from '../engine/ops/passifs';
import { gestesDesEffets } from '../engine/gesteOffert';
import { liveMorphRef } from '../engine/formeDEmprunt';
import { competencesDeBase, testValue } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { toucherQuiEntre } from './combat/vortex';
import { emettreLeDeplacement } from './combatPlacement';
import { incanterEnCombat, ouvrirLeCombatDeSorts } from './incantationEnCombat.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { PROJECTILE_DE_ZONE, sortDeTest } from './sortDeTest.testkit';

const IDS = ['malediction-du-rat-cornu', 'musc-terrifiant', 'vermintide', 'pluie-toxique', 'putrefaction-skaven', 'voile-de-contagion',
  'etoiles-impregnees-de-malepierre', 'fourrure-assassine', 'tourbillon-noir', 'trepas-invisible', 'servitude-du-rat', 'plaie-suintante', 'passage-flottant',
  'signe-de-la-bete', 'langue-bestiale-de-tzeentch'] as const;
type Id = (typeof IDS)[number];
const FOUDRE = sortDeTest('foudre', { missile: true, damage: 60, cn: 2, range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 } });
poserLeDataset('spells', (livre) => [...livre.map((s) => (IDS.some((id) => id === s.id) ? { ...s, cn: 2 } : s)), PROJECTILE_DE_ZONE, FOUDRE]);

const sort = (id: Id) => garanti(entreeDe('spells', id, catalogueDuProcessus()), id, 'Sort skaven');
type Geste = NonNullable<Parameters<typeof incanterEnCombat>[2]>;
/** Le combat où le lanceur vient d'incanter le Sort `id`. */
function apres(id: Id, { cible, autres, lanceur, ...geste }: Geste & { cible?: SurchargeDeCombattant; autres?: Combatant[]; lanceur?: SurchargeDeCombattant } = {}) {
  const monde = ouvrirLeCombatDeSorts([...IDS.map(sort), PROJECTILE_DE_ZONE, FOUDRE], cible, autres, { lanceur });
  const vues = incanterEnCombat(monde.banc, sort(id), geste);
  return { ...monde, vues };
}
const pion = (id: string, champs: SurchargeDeCombattant = {}) => combattantDeTest({ id, label: id, camp: 'ennemis', wounds: blessuresDeBase(60), ...champs });
const LOIN = () => pion('loin', { pos: { x: 1, y: 1 } });
const pertes = (c: Combatant) => c.wounds.max - c.wounds.current;
const genres = (vues: { kind?: string }[]) => vues.map((v) => v.kind);
const horde = (banc: Banc) => banc.getState().battle?.zones?.find((z) => z.vortex);
const lesEtats = (c: Combatant) => c.conditions.map((e) => e.id);
const aLEffet = (c: Combatant, id: string) => (c.activeEffects ?? []).some((e) => e.effectId === id);
const RATER: Geste['poser'] = (e) => (e.kind === 'testDeclenche' ? 99 : undefined);

describe('Malédiction du Rat Cornu (LRCC 23 l.143-155)', () => {
  const HUMAIN: SurchargeDeCombattant = { camp: 'groupe', fate: 2, characteristics: { force: 31, sociabilite: 42 } };
  const maudire = (cle: string, cible = HUMAIN) => apres('malediction-du-rat-cornu', { cible, autres: [LOIN()], poser: RATER, choisir: (e) => (e.kind === 'choixDeclenche' ? cle : undefined) });

  it('un point de Destin garde sa forme à qui rate son Test', () => {
    const { acteur } = maudire('destin');
    expect([acteur('cible').fate, liveMorphRef(acteur('cible'))]).toEqual([1, undefined]);
  });

  it('sinon la victime prend un corps de skaven, que mène le lanceur, et se rachète au Round suivant, marquée', () => {
    const { banc, acteur } = maudire('subir');
    expect([!!liveMorphRef(acteur('cible')), acteur('cible').fate]).toEqual([true, 2]);
    franchirLeRound(banc, ['lanceur', 'cible']);
    draineEtapes(banc.getState, 40, undefined, (e) => (e.kind === 'choixDeclenche' ? 'destin' : undefined));
    expect([!!liveMorphRef(acteur('cible')), acteur('cible').fate, aLEffet(acteur('cible'), 'stigmates-du-rat-cornu')]).toEqual([false, 1, true]);
  });

  it('sans Destin, rien ne lui est demandé à chaque Round', () => {
    const { banc, acteur } = maudire('subir', { ...HUMAIN, fate: 0 });
    franchirLeRound(banc, ['lanceur', 'cible']);
    const vues = draineEtapes(banc.getState, 40);
    expect([genres(vues).filter((k) => k === 'choixDeclenche'), !!liveMorphRef(acteur('cible'))]).toEqual([[], true]);
  });
});

describe('Vermintide (LRCC 23 l.171-177)', () => {
  const lancer = (g: Parameters<typeof apres>[1] = {}) => apres('vermintide', { vise: 'lanceur', ...g });
  const capAuTour = (banc: Banc, cap: string, des: Record<string, number> = {}) =>
    draineEtapes(banc.getState, 40, (e) => des[String(e.kind)], (e) => (e.kind === 'vortexCap' ? cap : undefined));

  it('menée vers sa cible, elle blesse ses deux jambes', () => {
    const { banc, acteur } = lancer();
    franchirLeRound(banc, ['lanceur', 'cible']);
    const vues = capAuTour(banc, 'E');
    expect([genres(vues).includes('vortexCap'), pertes(acteur('cible')) > 0]).toEqual([true, true]);
  });

  it('libre au terme de sa conduite, elle court au hasard et épargne qui brandit une torche tant qu’une autre proie est là', () => {
    const torche = () => ({ ...garanti(itemFromTrappingById('torche', idsDeTest), 'torche', 'objet'), equipped: true });
    const courir = (autres: Combatant[]) => {
      const { banc, acteur } = lancer({ cible: { items: [torche()] }, autres });
      garanti(horde(banc)?.vortex, 'vermintide', 'horde').libreAu = 0;
      franchirLeRound(banc, ['lanceur', 'cible']);
      const vues = draineEtapes(banc.getState, 40, (e) => ({ vortexDirection: 3, vortexDistance: 6 })[String(e.kind)]);
      return [genres(vues).filter((k) => String(k).startsWith('vortex')), pertes(acteur('cible')) > 0, autres.length > 0 && pertes(acteur('autre')) > 0];
    };
    const tirages = ['vortexDirection', 'vortexDistance'];
    expect([courir([pion('autre', { pos: { x: 9, y: 7 } })]), courir([])]).toEqual([[tirages, false, true], [tirages, true, false]]);
  });

  it.each([['menée', true], ['libre', false]])('%s, elle évite qui est En flammes', (_nom, menee) => {
    const { banc, acteur } = lancer({ cible: { conditions: [{ id: 'en-flammes', value: 1 }] } });
    if (!menee) garanti(horde(banc)?.vortex, 'vermintide', 'horde').libreAu = 0;
    const jambes = () => ['jambeG', 'jambeD'].some((j) => JSON.stringify(banc.getState().journal).includes(`"localisation":"${j}"`));
    franchirLeRound(banc, ['lanceur', 'cible']);
    capAuTour(banc, 'E', { vortexDirection: 3, vortexDistance: 6 });
    expect([!!acteur('cible'), jambes()]).toEqual([true, false]);
  });

  it('une zone offensive menée sur elle la détruit', () => {
    const { banc } = lancer({ cible: { pos: { x: 14, y: 6 } } });
    incanterEnCombat(banc, sort('pluie-toxique'));
    const reste = !!horde(banc);
    deplacerLesZones(banc.getState, banc.setState, { spellId: 'pluie-toxique', casterId: 'lanceur' }, garanti(horde(banc), 'vermintide', 'horde').vortex!.centre);
    expect([reste, !!horde(banc)]).toEqual([true, false]);
  });

  it('un Sort offensif dont l’aire la couvre la détruit', () => {
    const { banc } = lancer({ cible: { pos: { x: 8, y: 6 } } });
    incanterEnCombat(banc, sort('putrefaction-skaven'), { vise: 'lanceur' });
    const reste = !!horde(banc);
    incanterEnCombat(banc, PROJECTILE_DE_ZONE);
    expect([reste, !!horde(banc)]).toEqual([true, false]);
  });
});

describe('Pluie toxique (LRCC 23 l.347-349)', () => {
  it('elle tombe au Round qui suit, brûle qui rate son Test, puis lui ôte connaissance', () => {
    const { banc, acteur } = apres('pluie-toxique', { cible: { camp: 'groupe' }, autres: [LOIN()] });
    const auRound = () => { franchirLeRound(banc, ['lanceur', 'cible']); draineEtapes(banc.getState, 40, RATER); lancerLeRoundDu(banc); return [pertes(acteur('cible')), lesEtats(acteur('cible')).includes('inconscient')]; };
    expect([auRound(), auRound(), auRound()]).toEqual([[0, false], [3, false], [6, true]]);
  });
});

describe('Tourbillon noir et plaie suintante (LRCC 23 l.335, l.497)', () => {
  it('la cendre aveugle à demi qui rate son Test', () => {
    const { acteur } = apres('tourbillon-noir', { poser: RATER });
    expect(aLEffet(acteur('cible'), 'yeux-pleins-de-cendres')).toBe(true);
  });

  it('menée, elle éprouve une fois qui elle croise et qui y entre', () => {
    const { banc, acteur } = apres('tourbillon-noir', { vise: 'lanceur', cible: { pos: { x: 12, y: 6 } }, autres: [pion('tard', { pos: { x: 18, y: 6 } })] });
    const aveugles = () => ['cible', 'tard'].map((id) => aLEffet(acteur(id), 'yeux-pleins-de-cendres'));
    const avant = aveugles();
    franchirLeRound(banc, ['lanceur', 'cible', 'tard']);
    draineEtapes(banc.getState, 40, RATER, (e) => (e.kind === 'vortexCap' ? 'E' : undefined));
    const croisee = aveugles(), { x, y } = garanti(horde(banc)?.vortex, 'tourbillon-noir', 'zone').centre;
    toucherQuiEntre(banc.getState, banc.setState, acteur('tard'), [{ x: 18, y: 6 }, { x, y }]);
    draineEtapes(banc.getState, 40, RATER);
    expect([avant, croisee, aveugles()]).toEqual([[false, false], [true, false], [true, true]]);
  });

  it('chaque Hémorragique y compte double', () => {
    const { banc, acteur } = apres('plaie-suintante');
    applyOps(acteur('cible'), [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }], { idNeuf: idsDeTest, auteurId: null, catalogue: banc.getState().catalogue });
    expect(acteur('cible').conditions.find((e) => e.id === 'hemorragique')?.value).toBe(2);
  });
});

describe('Étoiles imprégnées de malepierre (LRCC 23 l.449)', () => {
  const etoile = () => garanti(itemFromTrappingById('etoiles-dechirantes', idsDeTest), 'etoile', 'étoile de lancer');
  const couteau = () => garanti(itemFromTrappingById('couteau-de-lancer', idsDeTest), 'couteau', 'couteau de lancer');
  const armer = (n: number): SurchargeDeCombattant => { const items = [couteau(), ...Array.from({ length: n }, etoile), couteau()]; return { items, equippedWeaponUids: [items[0].uid] } as never; };

  it('les étoiles seules s’imprègnent, jamais les couteaux', () => {
    const { acteur } = apres('etoiles-impregnees-de-malepierre', { vise: 'lanceur', lanceur: armer(2) });
    expect(acteur('lanceur').items!.map((i) => !!i.enchants?.length)).toEqual([false, true, true, false]);
  });

  it('autant d’étoiles que son Bonus de Force Mentale, qui ne valent qu’entre ses mains', () => {
    const { acteur } = apres('etoiles-impregnees-de-malepierre', { vise: 'lanceur', lanceur: armer(6) });
    const impregnees = acteur('lanceur').items!.filter((i) => i.enchants?.length);
    expect(impregnees).toHaveLength(4);
    const cible = acteur('cible');
    rangerLesObjets(cible, [structuredClone(impregnees[1])]);
    expect(cible.items!.flatMap((i) => i.enchants ?? [])).toEqual([]);
  });
});

describe('Putréfaction et voile de contagion (LRCC 23 l.375, l.399)', () => {
  const objet = (id: string) => garanti(itemFromTrappingById(id, idsDeTest), id, 'objet');

  it('toute la nourriture se gâte, et rien d’autre', () => {
    const { acteur } = apres('putrefaction-skaven', { cible: { items: [objet('ration'), objet('corde')] } });
    expect(acteur('cible').items!.map((i) => i.etat?.id)).toEqual(['putrefie', undefined]);
  });

  it('le vêtement touché se souille, et rien d’autre', () => {
    const { acteur } = apres('voile-de-contagion', { cible: { camp: 'groupe', pos: { x: 7, y: 6 }, items: [objet('corde'), objet('manteau')] } });
    expect(acteur('cible').items!.map((i) => [i.etat?.id, i.qualities?.map((q) => q.id)])).toEqual([[undefined, []], ['infecte-par-la-peste-noire', ['voile-de-contagion']]]);
  });

  it('porté une minute, il expose à la Peste noire une fois par jour ; rangé, jamais', () => {
    const jours = (equipped: boolean) => {
      const manteau = { ...objet('manteau'), equipped, qualities: [{ id: 'voile-de-contagion' as const }] };
      const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [combattantDeTest({ id: 'porteur', label: 'Porteur', camp: 'groupe', wounds: blessuresDeBase(40), items: [manteau] })] } });
      const passer = (minutes: number) => { banc.getState().avancerLHorloge(minutes); return genres(draineEtapes(banc.getState, 40, () => 1)).length; };
      return [passer(2), passer(30), passer(24 * 60)];
    };
    expect([jours(true), jours(false)]).toEqual([[1, 0, 1], [0, 0, 0]]);
  });
});

describe('Fourrure assassine, passage flottant et trépas invisible (LRCC 23 l.457-509)', () => {
  it('se figer donne 40 en Discrétion, perdus au premier pas', () => {
    const { banc, acteur } = apres('fourrure-assassine', { vise: 'lanceur' });
    banc.actions.jouerLeGesteOffert('lanceur', 'spells/fourrure-assassine');
    draineEtapes(banc.getState);
    const fige = aLEffet(acteur('lanceur'), 'fige-dans-sa-fourrure');
    acteur('lanceur').pos = { x: 6, y: 7 };
    emettreLeDeplacement(banc.getState, banc.setState, acteur('lanceur'));
    draineEtapes(banc.getState);
    expect([fige, aLEffet(acteur('lanceur'), 'fige-dans-sa-fourrure')]).toEqual([true, false]);
  });

  it('le mort que ronge l’acide ne laisse rien de ce qu’il portait', () => {
    const manteau = garanti(itemFromTrappingById('manteau', idsDeTest), 'manteau', 'objet');
    const { banc, acteur } = apres('trepas-invisible', { cible: { pos: { x: 7, y: 6 }, items: [manteau] }, autres: [LOIN()] });
    applyOps(acteur('cible'), [{ op: 'kill' }], { idNeuf: idsDeTest, auteurId: null, catalogue: banc.getState().catalogue });
    franchirLeRound(banc, ['lanceur', 'loin']);
    draineEtapes(banc.getState, 40);
    expect(acteur('cible').items!.map((i) => i.destroyed)).toEqual([true]);
  });

  it('qui tombe sans mourir garde ce qu’il porte', () => {
    const manteau = garanti(itemFromTrappingById('manteau', idsDeTest), 'manteau', 'objet');
    const { banc, acteur } = apres('trepas-invisible', { cible: { camp: 'groupe', pos: { x: 7, y: 6 }, items: [manteau] }, autres: [LOIN()] });
    applyOps(acteur('cible'), [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }], { idNeuf: idsDeTest, auteurId: null, catalogue: banc.getState().catalogue });
    franchirLeRound(banc, ['lanceur', 'cible']);
    draineEtapes(banc.getState, 40);
    expect([lesEtats(acteur('cible')).includes('inconscient'), acteur('cible').items!.map((i) => !!i.destroyed)]).toEqual([true, [false]]);
  });

  it('l’eau se foule comme la terre, sans laisser de trace', () => {
    const { banc, acteur } = apres('passage-flottant', { vise: 'lanceur' });
    expect([requiredTerrains(acteur('lanceur'), banc.getState().catalogue).sort(), aLEffet(acteur('lanceur'), 'sans-trace')]).toEqual([['eau', 'eau-noire', 'eau-peu-profonde'], true]);
  });
});

describe('Musc terrifiant (LRCC 23 l.161)', () => {
  it('le nuage inspire la Terreur du lanceur, plus forte aux Skavens', () => {
    const { acteur } = apres('musc-terrifiant', { poser: () => 99, autres: [pion('rat', { pos: { x: 9, y: 7 }, groups: ['skaven'] })] });
    expect(['cible', 'rat', 'lanceur'].map((id) => [lesEtats(acteur(id)).includes('brise'), ...(acteur(id).psychState ?? []).map((p) => [p.type, p.indice, p.sourceId])])).toEqual([[true, ['peur', 1, 'lanceur']], [true, ['peur', 2, 'lanceur']], [false]]);
  });
});

describe('Servitude du rat (LRCC 23 l.91)', () => {
  const lier = () => apres('servitude-du-rat', { vise: 'lanceur', cible: { camp: 'groupe', conditions: [{ id: 'empetre', value: 1 }] }, autres: [LOIN()] });
  const rat = (banc: Banc) => garanti(banc.getState().battle?.combatants.find((c) => c.summon?.byId === 'lanceur'), 'rat', 'rat invoqué');

  it('le rat ronge les liens d’un compagnon', () => {
    const { banc, acteur } = lier();
    banc.setState((e) => ({ battle: { ...e.battle!, acted: false } }));
    banc.actions.jouerLeGesteOffert('lanceur', 'spells/servitude-du-rat', 'cible');
    draineEtapes(banc.getState);
    expect([rat(banc).creatureId, lesEtats(acteur('cible'))]).toEqual(['rat', []]);
  });

  it('le rat mort, son maître perd ses services', () => {
    const { banc, acteur } = lier();
    const gestes = () => gestesDesEffets(acteur('lanceur'), banc.getState().catalogue).map((g) => g.id);
    const avant = gestes();
    Object.assign(rat(banc), { pos: { x: 7, y: 6 } });
    incanterEnCombat(banc, FOUDRE, { vise: rat(banc).id });
    expect([avant, gestes()]).toEqual([['spells/servitude-du-rat'], []]);
  });
});

describe('Magie mineure de Tzeentch (MSRC 61 l.17, l.37)', () => {
  it('le signe plaît aux seuls hommes-bêtes de Tzeentch', () => {
    const { banc, acteur } = apres('signe-de-la-bete', { vise: 'lanceur' });
    const enCharme = (vsGroups: string[]) => testValue(acteur('lanceur'), { skill: { id: 'charme' }, vsGroups }, undefined, banc.getState().catalogue);
    expect([['homme-bete', 'tzeentch'], ['homme-bete'], ['tzeentch']].map((g) => enCharme(g) - enCharme([]))).toEqual([20, 0, 0]);
  });

  it('le lanceur parle la langue bestiale', () => {
    const { banc, acteur } = apres('langue-bestiale-de-tzeentch', { vise: 'lanceur' });
    const parle = (id: string) => competencesDeBase(acteur(id), { id: 'langue', spec: 'langue-bestiale' }, banc.getState().catalogue).length > 0;
    expect([parle('lanceur'), parle('cible')]).toEqual([true, false]);
  });
});
