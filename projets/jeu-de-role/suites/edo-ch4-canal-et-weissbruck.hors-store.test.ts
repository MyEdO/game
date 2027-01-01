/**
 * Chapitre 4 (EDO 29 à EDO 34) sur le paquet RÉEL, joué du matin d’Altdorf au départ de Weissbruck : la nouvelle du meurtre, le
 * canal et sa patrouille, l’homme trapu, l’attaque du Bérébéli dans ses issues. Aucune donnée de fixture. #688
 */
import { describe, expect, it } from 'vitest';
import { documentDAuteur } from '../../../src/noyau/banc.testkit';
import { withBourseMoney } from '../../../src/engine/bourse';
import { draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { donnerUnTourNeuf } from '../../../src/noyau/combatDeTest.testkit';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import {
  abattre, aller, banc, combattant, depuis, dialogue, duo, entite, gagnes, get, heureDuJour, jouerLaCampagne, lancer,
  naviguer, objectifs, offertes, parler, passerLaNuit, px, repondre, suivre, tomber,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { offresDeLActif } from '../../../src/noyau/verbesDeLaBarre';

jouerLaCampagne(diligenceCampaign);
/** Ce qu’est devenu Adolphus Kuftsos. */
const sort = () => get().etats['campagne-sort-d-adolphus'];

const QUAIS = 'altdorf-quais', CANAL = 'canal-de-weissbruck', WEISSBRUCK = 'weissbruck', MOUILLAGE = 'mouillage-sur-la-bogen';

const arriver = (scene: string, flags: Record<string, true> = {}, membres = duo()) => lancer(membres, scene, flags);

/** Les Rounds passent jusqu'à la fin du combat ou au Round `rang` ; le choix d'un Round s'y tranche par `option`. */
function jouerLesRounds(rang: number, option?: string): void {
  naitreDOffice(banc.getState);
  for (let i = 0; i < 30 && !get().battle!.over && get().battle!.round < rang; i++) {
    lancerLeRoundDu(banc);
    if (get().battle!.over) return;
    franchirLeRound(banc, []);
    draineCascade(banc.getState, 200, undefined, (e) => e.options?.find((o) => o.key === option)?.key);
  }
}
describe('d’Altdorf au canal (EDO 29 et EDO 30)', () => {
  const lever = (flags: Record<string, true> = {}) => {
    arriver(QUAIS, { 'edo-ch3-filature-finie': true, ...flags }); depuis('altdorf');
    aller(13, 10); repondre('fin'); parler('josef-au-batelier'); repondre('dormir'); passerLaNuit();
    expect(dialogue()).toBe('edo-ch3-aube');
    repondre('fin');
  };

  it('la compagnie s’éveille à bord, apprend le meurtre, renonce au procès et part sans payer sa place (EDO 29 l.11-15 ; EDO 30 l.5-15)', () => {
    lever();
    expect([dialogue(), get().dialogue?.nodeId, get().partyPos.y >= 22]).toEqual(['edo-ch4-meurtre', 'n', true]);
    suivre('laquelle', 'nous', 'juge');
    expect(dialogue()).toMatch(/^edo-ch4-proces/);
    suivre('partir', 'flotte', 'prisons');
    expect(get().worldMapOpen).toBe(false);
    repondre('sud');
    expect([get().worldMapOpen, objectifs()]).toEqual([true, ['edo-ch4-bogenhafen']]);
    // L'octroi de la ville, et rien pour le bateau. EDOC 027 l.7
    banc.setState({ party: get().party.map((h, i) => withBourseMoney(h, { gold: 0, silver: 0, brass: i ? 0 : 3 }, idsDeTest)) });
    const trajet = naviguer('route-altdorf-canal', 'canal-de-weissbruck');
    expect([trajet.sous, trajet.nuits, get().scene?.id]).toEqual([3, [], CANAL]);
  });

  it('qui a couché les quatre armoires est recherché ; un juge n’y peut rien, dit Josef', () => {
    lever({ 'edo-ch3-nobles-attaques': true });
    expect(get().dialogue?.nodeId).toBe('armoires');
    repondre('juge', 100);
    expect(dialogue()).toBe('edo-ch4-proces-josef');
  });

  it('la ville quittée, la passerelle ramène à bord', () => {
    arriver(QUAIS, { 'edo-ch4-depart': true });
    aller(28, 20); aller(28, 21);
    expect([dialogue(), get().partyPos.y >= 22]).toEqual(['edo-ch4-a-bord', true]);
    repondre('partir');
    expect(get().worldMapOpen).toBe(true);
  });
});

describe('l’écluse de Lethov et la patrouille (EDO 31)', () => {
  const aLEcluse = () => { arriver(CANAL, { 'edo-ch4-depart': true }); depuis('canal-de-weissbruck'); aller(16, 11); };
  const auMatin = () => {
    aLEcluse();
    suivre('avancer', 'fin', 'fin');
    aller(32, 2); parler('aubergiste-de-l-ecluse');
    repondre('dormir'); passerLaNuit();
    expect(dialogue()).toBe('edo-ch4-patrouille');
  };

  it('le soir, le canal se raconte ; la nuit passe à l’auberge, et la patrouille arrive au matin (EDO 31 l.5-33)', () => {
    aLEcluse();
    expect([dialogue(), heureDuJour()]).toEqual(['edo-ch4-ecluse', 18]);
    suivre('avancer', 'dieu', 'jeter', 'retour', 'canal', 'retour', 'fin', 'fin');
    expect(objectifs()).toEqual(['edo-ch4-ecluse']);
    aller(32, 2); parler('aubergiste-de-l-ecluse');
    repondre('dormir'); passerLaNuit();
    expect([dialogue(), heureDuJour() < 9, objectifs(), entite('sergent-glucker')?.pos]).toEqual(['edo-ch4-patrouille', true, [], { x: 14, y: 8 }]);
  });

  it.each([
    ['saluer', 1, ['attendre', 'saluer'], 'edo-ch4-patrouille-passee'],
    ['se cacher', 1, ['cacher', 'fin'], 'edo-ch4-patrouille-passee'],
    ['mal se cacher, bien mentir', 100, ['cacher'], 'edo-ch4-patrouille-trouves'],
    ['se trahir', 100, ['attendre', 'trembler'], 'edo-ch4-patrouille-fouille'],
    ['se rattraper', 1, ['attendre', 'trembler'], 'edo-ch4-patrouille-personne'],
  ] as const)('%s', (_, de, choix, suite) => {
    auMatin();
    for (const id of choix) repondre(id, de);
    expect(dialogue()).toBe(suite);
    if (suite === 'edo-ch4-patrouille-trouves') repondre('vin');
    if (dialogue() !== 'edo-ch4-patrouille-passee') repondre('fin');
    expect([dialogue(), entite('sergent-glucker')]).toEqual(['edo-ch4-patrouille-passee', undefined]);
  });

  it('trois jours de pluie jusqu’à Weissbruck, une couchette à bord chaque nuit (EDO 31 l.9, l.33)', () => {
    auMatin();
    suivre('attendre', 'saluer', 'partir');
    expect([get().worldMapOpen, objectifs()]).toEqual([true, ['edo-ch4-weissbruck']]);
    const trajet = naviguer('route-canal-weissbruck', 'weissbruck');
    expect([trajet.heures > 48 && trajet.heures < 72, trajet.nuits, get().scene?.id]).toEqual([true, ['bord', 'bord'], WEISSBRUCK]);
  });

  it('attaquée, la patrouille rompt au sixième Round et le groupe est recherché (EDO 31 l.19-21)', () => {
    auMatin();
    suivre('attaquer', 'charger');
    jouerLesRounds(9);
    expect([get().battle!.round, get().battle!.over]).toEqual([6, { groupe: 'victoire', ennemis: 'fuite' }]);
    get().fenetreFermer('victoire'); draineCascade(banc.getState);
    expect([dialogue(), get().flags['edo-ch4-pourchasses'], entite('sergent-glucker')]).toEqual(['edo-ch4-patrouille-echappee', true, undefined]);
  });

  it('battus par la patrouille, les Personnages se relèvent à bord', () => {
    auMatin();
    suivre('attaquer', 'charger');
    tomber();
    expect([dialogue(), get().party.every((h) => h.wounds.current > 0)]).toEqual(['edo-ch4-patrouille-perdue', true]);
  });
});

const GAILLARDS = ['bengt', 'gurt', 'willie'].map((id) => `${id}-a-weissbruck`);
/** Le Bérébéli à quai à Weissbruck, l'homme trapu vu. */
const accoster = (flags: Record<string, true> = {}, de = 1) => {
  arriver(WEISSBRUCK, { 'edo-ch4-depart': true, ...flags }); depuis('weissbruck');
  aller(28, 25);
  repondre('amarrer'); repondre('regarder', de);
};
const josef = () => { aller(33, 25); parler('josef-a-weissbruck'); };

describe('Weissbruck (EDO 32)', () => {
  it('l’homme à l’arbalète se reconnaît d’Altdorf, par la mémoire ou par un Test (EDO 32 l.11)', () => {
    accoster();
    expect([dialogue(), heureDuJour()]).toEqual(['edo-ch4-reconnu', 20]);
    accoster({}, 100);
    expect(dialogue()).toBe('edo-ch4-inconnu');
    accoster({ 'edo-ch3-adolphus-devisage': true }, 100);
    expect(dialogue()).toBe('edo-ch4-reconnu');
  });

  it('de l’Or noir à la Trompette, qui s’approche entend le plan : 10 PX et trois hommes à leurs postes (EDO 32 l.13-43)', () => {
    accoster(); repondre('fin');
    expect([objectifs(), entite('adolphus-a-la-porte')]).toEqual([['edo-ch4-homme-trapu'], undefined]);
    aller(21, 8); parler('tavernier-de-l-or-noir'); suivre('salle', 'fin');
    expect(get().flags['edo-ch4-logis-connu']).toBe(true);
    const avant = px();
    aller(8, 13); suivre('approcher');
    expect(dialogue()).toBe('edo-ch4-plan');
    repondre('fin');
    expect([gagnes(avant), objectifs(), entite('adolphus-a-table'), entite('willie-au-guet')?.pos]).toEqual([[10, 10], ['edo-ch4-nuit'], undefined, { x: 22, y: 22 }]);
  });

  it('vu, l’homme trapu sort par-derrière ; qui le suit le voit préparer ses pots (EDO 32 l.41, l.59)', () => {
    accoster(); repondre('fin');
    aller(8, 13); repondre('approcher', 100);
    expect(dialogue()).toBe('edo-ch4-regard');
    suivre('reculer', 'guetter', 'suivre');
    expect(dialogue()).toBe('edo-ch4-homme-heureux');
    repondre('fin');
    expect(get().flags['edo-ch4-plan-connu']).toBe(true);
  });

  it('attaqué à sa table, il se bat ; battus, les Personnages se réveillent à bord', () => {
    accoster(); repondre('fin');
    aller(8, 13); suivre('marcher', 'attaquer');
    tomber();
    expect([dialogue(), sort(), get().flags['edo-ch4-attaque-finie']]).toEqual(['edo-ch4-trompette-perdue', 'fugitif', true]);
  });

  it('Gurt parle trop, Willie aussi (EDO 32 l.43 ; EDO 36 l.27)', () => {
    accoster(); repondre('fin');
    aller(8, 13); suivre('attendre', 'fin');
    aller(27, 12); parler('gurt-a-l-or-noir'); repondre('menacer');
    expect(dialogue()).toBe('edo-ch4-gaillards-parlent');
    accoster(); repondre('fin');
    aller(8, 13); suivre('attendre', 'fin');
    aller(23, 22); parler('willie-au-guet'); suivre('bonsoir', 'fin');
    expect(get().flags['edo-ch4-plan-connu']).toBe(true);
  });
});

const surpris = () => get().party.map((h) => (combattant(h.id).conditions ?? []).some((c) => c.id === 'surpris'));

describe('l’attaque du Bérébéli (EDO 32 l.87-105, EDO 33)', () => {
  const nuit = (choix: string, plan = false) => {
    accoster(plan ? { 'edo-ch4-plan-connu': true } : {}); repondre('fin');
    josef(); repondre(choix);
    expect(heureDuJour()).toBe(2);
  };

  it('endormis, ils sortent de la fumée ; l’amarre tranchée, le bateau est au large au sixième Round (EDO 32 l.89, l.97)', () => {
    nuit('dormir');
    expect(dialogue()).toBe('edo-ch4-nuit-dormir');
    repondre('sortir');
    expect(combattant('bengt-a-weissbruck').items?.some((i) => i.trappingId === 'pot-d-huile-enflammee')).toBe(true);
    const avant = px();
    jouerLesRounds(30, 'trancher');
    expect([get().battle!.round, get().battle!.over?.groupe]).toEqual([6, 'victoire']);
    expect(get().party.some((h) => (combattant(h.id).conditions ?? []).some((c) => c.id === 'extenue')), 'la fumée épuise').toBe(true);
    get().fenetreFermer('victoire'); draineCascade(banc.getState);
    expect([dialogue(), sort(), gagnes(avant)]).toEqual(['edo-ch4-largue', 'fugitif', [15, 15]]);
    repondre('fin');
    expect(entite('homme-de-main-a-weissbruck')?.pos).toEqual({ x: 26, y: 25 });
  });

  it('dénouée, l’amarre laisse le temps d’abattre l’homme trapu : pansé, il parle ; achevé, sa lettre se lit (EDO 33 l.5-18 ; EDO 36 l.9)', () => {
    nuit('veiller');
    repondre('couvrir', 100);
    expect(surpris()).toEqual([true, true]);
    jouerLesRounds(8, 'denouer');
    expect([get().battle!.round, get().battle!.over]).toEqual([8, null]);
    abattre('adolphus-a-weissbruck'); draineCascade(banc.getState);
    expect(dialogue()).toBe('edo-ch4-tombe');
    repondre('panser');
    expect([dialogue(), sort()]).toEqual(['edo-ch4-captif', 'captif']);
    suivre('qui', 'retour', 'heritage', 'retour', 'fouiller', 'retour', 'achever', 'fin');
    expect([dialogue(), sort()]).toEqual(['edo-ch4-mort', 'mort']);
    repondre('papier');
    expect(documentDAuteur(get())?.documentId).toBe('edo-document-7-lettre-q-f');
    get().fenetreFermer('document');
    repondre('reflechir');
    expect([dialogue(), offertes()]).toEqual(['edo-ch4-deduction', ['suite', 'fin']]);
    suivre('suite');
    expect(get().dialogue?.nodeId).toBe('societe');
  });

  it('attendus de pied ferme, ils ne surprennent personne ; livré à Josef, le chasseur de primes s’en va (EDO 34 l.11)', () => {
    nuit('attendre', true);
    repondre('attaquer');
    expect(surpris()).toEqual([false, false]);
    abattre('adolphus-a-weissbruck'); draineCascade(banc.getState);
    suivre('panser', 'livrer', 'fin');
    expect([sort(), entite('adolphus-a-weissbruck')]).toEqual(['captif', undefined]);
  });

  it('les gaillards lancent leur pot d’huile, puis sortent leur massue (EDO 32 l.91)', () => {
    nuit('attendre', true); repondre('attaquer'); naitreDOffice(banc.getState);
    for (let round = 0; round < 4 && !get().battle!.over; round++) for (const h of GAILLARDS) {
      lancerLeRoundDu(banc);
      jouerLeTourDeLIA(banc, get().party[0].id, h); draineCascade(banc.getState);
    }
    expect(GAILLARDS.map((h) => [combattant(h).items?.some((i) => i.trappingId === 'pot-d-huile-enflammee'), combattant(h).weapons[0].trappingId])).toEqual(GAILLARDS.map(() => [false, 'massue']));
  });

  it('qui étouffe se débarrasse de sa toux en y passant son Action (EDO 32 l.89)', () => {
    nuit('dormir'); repondre('sortir'); naitreDOffice(banc.getState);
    const h = get().party[1].id;
    const extenue = () => combattant(h).conditions.find((c) => c.id === 'extenue')?.value ?? 0;
    lancerLeRoundDu(banc);
    franchirLeRound(banc, []); draineCascade(banc.getState, 200, (e) => (e.de?.spec.sides === 100 ? 100 : null));
    lancerLeRoundDu(banc);
    const toux = extenue();
    donnerUnTourNeuf(banc, h);
    const offre = offresDeLActif({ active: combattant(h), battle: get().battle!, scene: get().scene, gameTime: get().gameTime, state: get() }).find((o) => o.args.gesteOffertId);
    banc.actions.jouerLeGesteOffert(h, offre!.args.gesteOffertId!);
    expect([toux > 0, extenue(), get().battle!.acted]).toEqual([true, toux - 1, true]);
  });

  it('battus, ils dérivent avec Josef', () => {
    nuit('dormir'); repondre('sortir'); tomber();
    expect([dialogue(), sort(), get().party.every((h) => h.wounds.current > 0)]).toEqual(['edo-ch4-defaite', 'fugitif', true]);
  });

  it('partis le soir même, ils sont rejoints au mouillage (EDO 32 l.65-93)', () => {
    accoster(); repondre('fin'); josef(); repondre('partir');
    expect([get().scene?.id, heureDuJour()]).toEqual([MOUILLAGE, 23]);
    aller(18, 11);
    expect(dialogue()).toBe('edo-ch4-josef-au-mouillage');
    suivre('veiller', 'couvrir');
    jouerLesRounds(30, 'trancher');
    get().fenetreFermer('victoire'); draineCascade(banc.getState);
    expect(dialogue()).toBe('edo-ch4-largue');
  });

  it('un gaillard pris dit le nom de Kuftsos ; au matin, le chapitre se clôt et le Bérébéli remonte la Bögen jusqu’au soir (EDO 36 l.27 ; EDO 34 l.5-13 ; EDOC, page 49)', () => {
    accoster({ 'edo-ch3-tatouage-vu': true }); repondre('fin'); josef(); suivre('dormir', 'sortir');
    jouerLesRounds(30, 'trancher');
    get().fenetreFermer('victoire'); draineCascade(banc.getState);
    repondre('fin');
    aller(27, 25); parler('homme-de-main-a-weissbruck'); suivre('menacer', 'fin');
    expect([get().flags['edo-ch4-aveux'], entite('homme-de-main-a-weissbruck')]).toEqual([true, undefined]);
    josef();
    suivre('fugitif', 'retour', 'demi-tour', 'retour', 'main', 'retour', 'partir');
    passerLaNuit(); expect(heureDuJour()).toBeLessThan(9); repondre('soir');
    expect([get().flags['edo-ch4-clos'], get().scene?.id, heureDuJour(), objectifs()]).toEqual([true, 'la-bogen-au-soir', 21, ['edo-ch4-bogenhafen']]);
  });
});
