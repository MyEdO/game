/** Les petits prodiges des sorciers : ce qui les ouvre, leur prix, un seul par Round, et l'effet de chacun. ADE3 79 l.7-15 ; ADE3 80 à 87 ; MyEdO/game#5966 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { hasCondition, peutPrendrePourCible } from '../engine/conditions';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { detourneDe } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issuesOffertes } from '../engine/issueDeSeance';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { focalisationRompueParLeTour } from '../engine/magic';
import { apprendreLeProdige, prodigesAApprendre } from '../engine/petitsProdiges';
import { sequellesAgissantes, sourceSuspended } from '../engine/suspension';
import { traitsPortes } from '../engine/talentsPossedes';
import type { Combatant, Weapon } from '../engine/types';
import { woundsFromHit } from '../engine/woundsCalc';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { refusDeJouerLeGesteOffert } from './combat/gestes/offerts';
import { applyAttackResult } from './combat/toucheDuCoup';
import { heroFaceAUnEnnemi, MELEE, reluDans } from './combatDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { terrainsFermesA } from './monde/passages';
import { gestesAuGreDe } from './visee';
import type { AttackResult } from '../engine/modeDeCombat';
import { stacks } from '../engine/pionsDEtat';
import { testStatePenalty } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { naitreLaTouche } from '../engine/modeDeCombat';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
const cat = () => g().catalogue;
const sortsDe = (domaine: string, n: number) => collectionDuCatalogue('spells', cat()).filter((s) => s.domain?.id === domaine && !s.ritual).slice(0, n).map((s) => s.id);

/** Le héros au combat, sorcier du `domaine` et de ses trois petits prodiges, `dr` DR en réserve. */
function sorcier(domaine: string, dr = 5, regle = true): void {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'magie-vdm-incantation': regle }), cadence: 'manuel' });
  ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
  Object.assign(H, {
    talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }], spells: sortsDe(domaine, 6), traits: [], items: [], activeEffects: [],
    characteristics: { ...H.characteristics, 'force-mentale': 30 }, wounds: blessuresDeBase(50, 50, H),
    prodiges: collectionDuCatalogue('petitsProdiges', cat()).filter((p) => p.domain.id === domaine).map((p) => p.id), focus: { spell: sortsDe(domaine, 1)[0], dr, domaine },
  });
  Object.assign(E, { traits: [], items: [], wounds: blessuresDeBase(50, 50, E) });
  recomputeLoadout(H);
  banc.setState({ battle: { ...g().battle! } });
}
const relu = (c: Combatant) => reluDans(g, c);
const poser = (c: Combatant, id: string, n = 1) => poserLEtat(c, id, n, cat(), { auteur: null });
const offerts = () => gestesAuGreDe(g(), relu(H), cat()).filter((x) => x.ref.category === 'petitsProdiges').map((x) => x.ref.id);
const refus = (id: string, cible?: string) => refusDeJouerLeGesteOffert(g(), relu(H), `petitsProdiges/${id}`, cible)?.motif ?? null;
const revelees = () => [...g().journal, ...g().battle!.log.map((e) => e.entree)].flatMap((e) => (e.sorte === 'revelation' ? [e.revele.quoi] : []));
const jouer = (id: string, cible?: string) => { g().jouerLeGesteOffert(H.id, `petitsProdiges/${id}`, cible); draineCascade(g); };
const TOUCHE = naitreLaTouche({ attackerRoll: 30, netSL: 1, location: 'corps', damage: 1, woundsLost: 1, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
/** H touche E de `arme` ; le choix ouvert se répond par `option`. */
const frapper = (arme: Partial<Weapon>, option?: string) => {
  const avant = relu(E).wounds.current;
  applyAttackResult(g, banc.setState, relu(H), relu(E), { ...MELEE, ...arme }, TOUCHE, { suite: { passe: PASSE } });
  const offertes = g().pendingCascade?.participants.find((e) => e.kind === 'choixDeclenche')?.options?.map((o) => o.key) ?? [];
  draineCascade(g, 40, undefined, (e) => (e.kind === 'choixDeclenche' ? option : undefined));
  return { offertes, perdues: avant - relu(E).wounds.current };
};

describe('les petits prodiges qu’un sorcier apprend', () => {
  beforeEach(() => sorcier('bete'));
  const places = (sorts: number, prodiges: string[] = []) => prodigesAApprendre({ ...H, spells: sortsDe('bete', sorts), prodiges }, cat()).map((x) => x.places);

  it('un au premier Sort de son Domaine, un autre au troisième, un dernier au sixième', () => {
    expect([0, 1, 2, 3, 5, 6].map((n) => places(n)[0] ?? 0)).toEqual([0, 1, 1, 2, 2, 3]);
    expect([places(3, ['cuir-epais']), places(1, ['cuir-epais']), places(6, ['cuir-epais', 'griffes-de-ghur', 'visage-sauvage'])]).toEqual([[1], [], []]);
  });

  it('seulement de son Domaine, et là où sa réserve est celle d’un Vent', () => {
    const c: Combatant = { ...H, prodiges: [] };
    expect([apprendreLeProdige(c, 'renfort', cat()), apprendreLeProdige(c, 'cuir-epais', cat()), apprendreLeProdige(c, 'cuir-epais', cat()), c.prodiges]).toEqual([false, true, false, ['cuir-epais']]);
    sorcier('bete', 5, false);
    expect(prodigesAApprendre({ ...H, prodiges: [] }, cat())).toEqual([]);
  });
});

describe('payer un petit prodige', () => {
  it('les DR de la réserve le paient, un seul par Round, sans rien prendre de l’Action', () => {
    sorcier('bete', 5);
    expect(offerts()).toEqual(['visage-sauvage', 'cuir-epais']);
    jouer('visage-sauvage');
    expect([relu(H).focus?.dr, g().battle!.acted, refus('visage-sauvage')]).toEqual([4, false, 'prodigeDuRoundJoue']);
    H = relu(H); poserLInventaire(H, [{ ...itemFromTrappingById('plastron-de-cuir', idsDeTest)!, equipped: true }]); recomputeLoadout(H);
    expect(refus('cuir-epais')).toBe('prodigeDuRoundJoue');
  });

  it('sous une réserve trop courte, d’un autre Domaine ou vide, rien ne se joue', () => {
    sorcier('bete', 2);
    expect(refus('cuir-epais')).toBe('reserveDeFocalisationCourte');
    relu(H).focus = { ...relu(H).focus!, domaine: 'feu' };
    expect(offerts()).toEqual([]);
    sorcier('bete', 5, false);
    expect(offerts(), 'la réserve d’un seul Sort n’en paie pas').toEqual([]);
  });

  it('en payer un garde la réserve d’un Tour sans Focalisation', () => {
    sorcier('bete', 5);
    expect(focalisationRompueParLeTour(relu(H), true, undefined, cat())).toBe(true);
    jouer('visage-sauvage');
    expect(focalisationRompueParLeTour(relu(H), true, undefined, cat())).toBe(false);
  });

  it('ce qu’il pose finit au Tour suivant de son auteur', () => {
    sorcier('bete', 5);
    jouer('visage-sauvage');
    expect(relu(H).activeEffects?.find((e) => e.source?.id === 'visage-sauvage')?.duration).toEqual({ scale: 'tours', par: H.id, left: 1, auDebut: true });
    expect(traitsPortes(relu(H), cat()).find((x) => x.id === 'peur')?.value).toBe(1);
  });
});

describe('le petit prodige d’une touche', () => {
  it('les griffes : jusqu’à son Bonus de Force Mentale, à mains nues, puis aux coups suivants', () => {
    sorcier('bete', 5);
    expect(frapper({ matiere: 'metal' }).offertes, 'une arme de métal').toEqual([]);
    const sans = frapper({ unarmed: true }, 'non');
    expect(sans.offertes).toEqual(['1', '2', '3', 'non']);
    expect([frapper({ unarmed: true }, '3').perdues - sans.perdues, relu(H).focus?.dr]).toEqual([3, 2]);
    const suivant = frapper({ unarmed: true });
    expect([suivant.offertes, suivant.perdues - sans.perdues]).toEqual([[], 3]);
  });

  it('la lame : ce seul coup, d’une arme de métal', () => {
    sorcier('cieux', 2);
    const sans = frapper({ matiere: 'metal' }, 'non');
    expect([frapper({ matiere: 'metal' }, '2').perdues - sans.perdues, relu(H).focus?.dr]).toEqual([2, 0]);
    expect(frapper({ matiere: 'metal' }).perdues).toBe(sans.perdues);
  });

  it('le coup qui embrase', () => {
    sorcier('feu', 3);
    frapper({}, 'oui');
    expect([hasCondition(relu(E), 'en-flammes'), relu(H).focus?.dr]).toEqual([true, 1]);
  });
});

describe('les petits prodiges du Tour', () => {
  it('le cuir et le métal : +1 PA là où le sorcier en porte', () => {
    for (const [domaine, id, piece, autre] of [['bete', 'cuir-epais', 'plastron-de-cuir', 'cotte-de-mailles'], ['metal', 'renfort', 'cotte-de-mailles', 'plastron-de-cuir']]) {
      sorcier(domaine);
      const porter = (ref: string) => { poserLInventaire(relu(H), [{ ...itemFromTrappingById(ref, idsDeTest)!, equipped: true }]); recomputeLoadout(relu(H)); };
      porter(piece);
      jouer(id);
      const apAt = relu(H).activeEffects?.find((e) => e.source?.id === id)?.apAt;
      expect([apAt?.corps, apAt?.tete], id).toEqual([1, undefined]);
      sorcier(domaine);
      porter(autre);
      jouer(id);
      expect(relu(H).activeEffects?.some((e) => e.source?.id === id && e.apAt), `${id}, une autre matière`).toBe(false);
    }
  });

  it('étancher ôte tous ses États Exténué et Hémorragique', () => {
    sorcier('vie');
    poser(relu(H), 'extenue', 2); poser(relu(H), 'hemorragique', 3);
    jouer('etancher');
    expect([stacks(relu(H), 'extenue'), stacks(relu(H), 'hemorragique')]).toEqual([0, 0]);
  });

  it('la vigueur prend l’Action et touche un être à son contact', () => {
    sorcier('vie');
    jouer('vigueur', E.id);
    expect(g().battle!.acted).toBe(true);
    expect(relu(E).activeEffects?.filter((e) => e.source?.id === 'vigueur').length).toBe(3);
    const issues = (menace?: string) => issuesOffertes(relu(E), { skill: { id: 'resistance' }, ...(menace ? { menace } : {}) }, cat()).map((x) => x.issue);
    expect([issues('maladie'), issues('poison'), issues('corruption'), issues()]).toEqual([['reussite'], ['reussite'], [], []]);
  });

  it('le cri et la vision propice ne visent qu’un allié qui les entend', () => {
    sorcier('feu');
    expect([refus('cri-ardent', E.id), refus('cri-ardent', H.id)]).toEqual(['sansCandidatDuContexte', 'sansCandidatDuContexte']);
    const B = { ...structuredClone(relu(H)), id: 'bert', label: 'Bert', pos: { x: 10, y: 12 }, conditions: [] } as Combatant;
    poser(B, 'brise', 2);
    banc.setState({ battle: { ...g().battle!, combatants: [...g().battle!.combatants, B], order: [...g().battle!.order, B.id] } });
    jouer('cri-ardent', B.id);
    expect(stacks(relu(B), 'brise')).toBe(1);
    poser(relu(B), 'assourdi', 1);
    relu(H).freeAttacksThisRound = {};
    expect(refus('cri-ardent', B.id)).not.toBeNull();
  });

  it('les yeux brillants : ni nuit, ni aveuglement', () => {
    sorcier('lumiere');
    jouer('yeux-brillants');
    expect(traitsPortes(relu(H), cat()).some((x) => x.id === 'vision-nocturne')).toBe(true);
    poser(relu(H), 'aveugle', 1);
    expect(hasCondition(relu(H), 'aveugle')).toBe(false);
  });

  it('régénérer donne le Trait jusqu’au Tour suivant', () => {
    sorcier('vie');
    jouer('regenerer');
    expect(traitsPortes(relu(H), cat()).some((x) => x.id === 'regeneration')).toBe(true);
  });

});

describe('les petits prodiges qui lisent le combat', () => {
  it('attiser : un feu du décor en vue éclaire plus loin et brûle qui s’y tient ; la torche que l’on porte ne s’attise pas', () => {
    sorcier('feu');
    const scene = g().scene!;
    expect(refus('attiser')).toBe('sansCandidatDuContexte');
    banc.setState({ scene: { ...scene, entities: [...scene.entities, { id: 'feu', kind: 'prop', decor: { id: 'brasero' }, pos: { x: E.pos!.x + 1, y: E.pos!.y } }] } });
    const rayon = () => { const e = g().scene!.entities.find((x) => x.id === 'feu')!; return e.light?.radiusM ?? entreeDe('props', 'brasero', cat())!.light!.radiusM; };
    const avant = rayon();
    jouer('attiser', 'feu');
    expect([rayon() - avant, hasCondition(relu(E), 'en-flammes'), hasCondition(relu(H), 'en-flammes'), relu(H).focus?.dr]).toEqual([5, true, false, 4]);
  });

  it('les murmures funestes : la Destinée de qui a perdu une Blessure sous ses coups', () => {
    sorcier('mort');
    expect(refus('murmures-funestes', E.id)).toBe('sansCandidatDuContexte');
    frapper({});
    expect([relu(E).blessePar, refus('murmures-funestes', E.id)]).toEqual([[H.id], null]);
    jouer('murmures-funestes', E.id);
    expect(revelees()).toEqual(['destinee']);
  });

  it('les yeux de la mort : la santé d’un être en vue, lue au journal', () => {
    sorcier('mort');
    jouer('yeux-de-la-mort', E.id);
    expect([revelees(), relu(H).focus?.dr]).toEqual([['sante'], 4]);
  });

  it('le visage de la tombe : ni souffle, ni fatigue, ni poison, ni symptôme ; un Mort-vivant sans esprit l’épargne tant qu’il ne l’a pas frappé', () => {
    sorcier('mort');
    jouer('visage-de-la-tombe');
    const fosse = (sansEsprit: boolean) => ({ ...relu(E), id: 'mort', creatureId: sansEsprit ? 'squelette' : 'vampire', porteurDeFiche: undefined, groups: ['mort-vivant'], characteristics: { ...relu(E).characteristics, intelligence: sansEsprit ? 0 : 40 } }) as Combatant;
    expect([peutPrendrePourCible(fosse(true), relu(H), cat()), peutPrendrePourCible(fosse(false), relu(H), cat()), peutPrendrePourCible(relu(E), relu(H), cat())]).toEqual([false, true, true]);
    relu(H).attackedThisRound = ['mort'];
    expect(peutPrendrePourCible(fosse(true), relu(H), cat())).toBe(true);
    expect(sourceSuspended(relu(H), { category: 'symptoms', id: 'fievre' })).toBe(true);
    poser(relu(H), 'extenue', 2); poser(relu(H), 'empoisonne', 1);
    expect(testStatePenalty(relu(H), undefined, { characteristic: 'force' }, cat())).toBe(0);
  });

  it('la lame de vif-argent : une arme de métal magique, et les PA de métal qu’elle ignore s’ajoutent aux Dégâts', () => {
    sorcier('metal');
    const epee = { ...itemFromTrappingById('epee', idsDeTest)!, equipped: true };
    Object.assign(relu(H), { items: [epee], loadouts: [{ id: 'main', main: epee.uid }], activeLoadoutId: 'main' }); recomputeLoadout(relu(H));
    poserLInventaire(relu(E), [{ ...itemFromTrappingById('cotte-de-mailles', idsDeTest)!, equipped: true }]); recomputeLoadout(relu(E));
    const coup = () => woundsFromHit(relu(H).weapons[0], relu(E), 'corps', 20, 0, 1, relu(H), cat());
    const avant = coup();
    jouer('lame-de-vif-argent');
    const pa = relu(E).armour.corps;
    expect(pa).toBeGreaterThan(0);
    expect(relu(H).weapons[0].qualities.some((q) => q.id === 'magique')).toBe(true);
    expect(coup() - avant).toBe(2 * pa);
  });

  it('la perfection de soi : symptômes, séquelles et Mutations se taisent, le poison n’affaiblit plus', () => {
    sorcier('lumiere');
    relu(H).traumas = [{ id: 'jambe-perdue', label: 'Jambe', severity: 'majeur', healDays: 0, location: 'jambeG' } as never];
    expect(sequellesAgissantes(relu(H)).length).toBe(1);
    jouer('perfection-de-soi');
    expect([sequellesAgissantes(relu(H)).length, sourceSuspended(relu(H), { category: 'mutations', id: 'x' }), sourceSuspended(relu(H), { category: 'symptoms', id: 'x' })]).toEqual([0, true, true]);
  });

  it('pas ton affaire : l’adversaire se détourne tant qu’une autre cible est aussi près', () => {
    sorcier('ombres');
    jouer('pas-ton-affaire');
    const autre = (x: number) => ({ ...structuredClone(relu(H)), id: 'bert', pos: { x, y: H.pos!.y }, activeEffects: [], engagedWith: [] }) as Combatant;
    const detourne = (...autres: Combatant[]) => detourneDe({ ...relu(E), engagedWith: [] }, relu(H), [relu(H), relu(E), ...autres], cat());
    expect([detourne(), detourne(autre(E.pos!.x + 1)), detourne(autre(E.pos!.x + 4))]).toEqual([false, true, false]);
  });

  it('l’ombre qui passe : libre de ses Empêtrements, des sols difficiles et des passages étroits', () => {
    sorcier('ombres');
    poser(relu(H), 'empetre', 2);
    jouer('ombre-qui-passe');
    poser(relu(H), 'empetre', 1);
    expect([hasCondition(relu(H), 'empetre'), reglesIgnorees(relu(H), undefined, cat()).has('neige-eau-terrain-difficile'), terrainsFermesA({ ...relu(H), size: 'grande' } as Combatant, cat())]).toEqual([false, true, undefined]);
  });

  it('le cœur de fer : payé avant le dé du Tableau, le plus bas de deux jets ; refusé, un seul', () => {
    const critique: AttackResult = { ...TOUCHE, critLocation: 'corps', critical: true };
    const subir = (option: 'oui' | 'non', dr = 5) => {
      sorcier('metal', dr);
      const avant = battleRng();
      poserBattleRng(deDeLaPartie(desEnSuite([70, 30], { ensuite: 50 })));
      applyAttackResult(g, banc.setState, relu(E), relu(H), MELEE, critique, { suite: { passe: PASSE } });
      const etapes = draineEtapes(g, 50, undefined, (e) => (e.kind === 'reponseAuCritique' ? option : undefined));
      poserBattleRng(avant);
      return { genres: etapes.map((e) => e.kind).filter((k) => ['reponseAuCritique', 'deuxJets', 'deviation'].includes(k)), garde: etapes.find((e) => e.deuxJets)?.deuxJets?.jets.map((j) => j.roll), jet: etapes.find((e) => e.kind === 'deviation')?.table?.result?.roll, paye: !!relu(H).freeAttacksThisRound?.['petit-prodige'] };
    };
    expect(subir('oui')).toEqual({ genres: ['reponseAuCritique', 'deuxJets', 'deviation'], garde: [70, 30], jet: 30, paye: true });
    expect(subir('non')).toEqual({ genres: ['reponseAuCritique', 'deviation'], garde: undefined, jet: undefined, paye: false });
    expect(subir('oui', 1).genres).toEqual(['deviation']);
  });
});
