/**
 * Chapitre 6 (EDO 41 à EDO 46) sur le paquet RÉEL, joué de la porte Est à l’auberge : le Tribunal des Fêtes, la Zoocopée, le ring,
 * les étals, les lices et la foule. Aucune donnée de fixture. #690
 */
import { afterEach, describe, expect, it } from 'vitest';
import { resetDesFixes, setDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import { catalogueDuBanc } from '../../../src/noyau/banc.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import {
  agir, aller, banc, cachee, combattant, dialogue, duo, entite, gagnes, get, heros, jouerLaCampagne, lancer, objectifs, offertes, parler, px,
  repondre, sous, suivre, tomber, vaincre,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { finishCombatEnd } from '../../../src/noyau/combat/victoire';
import { poserLesBlessures } from '../../../src/engine/characteristics';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(resetDesFixes);
const FOIRE = 'schaffenfest';
const pris = (id: string) => get().flags[`edo-ch6-${id}`] === true;

/** Le groupe à la porte Est, le pilori déjà vu ou non. */
function aLaFoire(flags: Record<string, true> = {}, membres = duo()): void {
  lancer(membres, FOIRE, { 'edo-ch5-clos': true, ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 5, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}
type DesDuMeneur = Record<string, number>;
/** Joue `geste` sous « Dés fixés » : chaque dé du meneur tombe à la valeur de `des` qui porte son nom, à 1 sans elle. */
function sousLesDes(des: DesDuMeneur, geste: () => void): void {
  const vus = new Set<string>();
  setDesFixes(true);
  geste();
  for (let i = 0; i < 20 && get().pendingCascade; i++) {
    const p = get().pendingCascade!, etape = p.participants[p.cursor], nom = Object.keys(des).find((n) => String(etape.meta?.opsDeCle).includes(n));
    if (etape.kind !== 'valeurLieeDe') break;
    if (nom) vus.add(nom);
    get().jetImposerLeResultat('cascadeTirage', nom ? des[nom] : 1, etape.id);
    get().jetValider('cascade');
  }
  resetDesFixes();
  expect([...vus].sort(), 'dés tirés').toEqual(Object.keys(des).sort());
}
const pasTire = (x: number, y: number, des: DesDuMeneur) => sousLesDes(des, () => aller(x, y));
/** Le carrefour de l'ouest, la foule tirée sur `des`. */
const foule = (des: DesDuMeneur) => { aLaFoire({ 'edo-ch6-pilori-vu': true }); pasTire(16, 20, des); };

describe('la porte Est (EDO 42)', () => {
  it('un passant montre le chemin, la foire ouvre son objectif, et la ville reste au bout de la rue', () => {
    lancer(duo(), 'bogenhafen-quais', { 'edo-ch5-clos': true });
    aller(43, 15);
    expect(get().scene?.id).toBe(FOIRE);
    aller(6, 20); expect(dialogue()).toBe('edo-ch6-arrivee');
    repondre('fin');
    expect(objectifs()).toContain('edo-ch6-foire');
    aller(1, 20);
    expect(get().scene?.id).toBe('bogenhafen-quais');
  });
});

describe('le Tribunal des Fêtes (EDO 44 l.55-87)', () => {
  it('Gottri libéré pour deux pistoles, 10 PX ; il boit, et il y retourne', () => {
    aLaFoire(); aller(25, 21);
    expect(dialogue()).toBe('edo-ch6-pilori');
    const avant = px(), argent = sous();
    suivre('approcher', 'pourquoi', 'payer');
    expect([gagnes(avant), argent - sous()]).toEqual([[10, 10], 24]);
    suivre('boire', 'quoi', 'argent', 'fin');
    expect(entite('gottri-au-pilori')).toBeUndefined();
    aller(29, 32);
    pasTire(24, 21, { pilori: 10 });
    expect([dialogue(), pris('gottri-revenu')]).toEqual(['edo-ch6-gottri-de-nouveau', true]);
    repondre('fin');
    aller(22, 23); parler('gottri-de-retour');
    expect(get().dialogue?.nodeId).toBe('encore');
    repondre('payer');
    expect(get().dialogue?.nodeId).toBe('encore-libre');
  });

  it('« Innocent » passe, un soldat est dans la boue ; rattrapé ou non, il finit sa phrase', () => {
    aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(29, 20);
    expect(dialogue()).toBe('edo-ch6-fuite');
    repondre('courir');
    expect(dialogue()).toBe('edo-ch6-innocent-rattrape');
    const argent = sous(); suivre('rendre', 'fin');
    expect([sous() - argent, entite('innocent-havrebas')]).toEqual([12, undefined]);
  });

  it('les gamins s’arment, et vendent leurs armes un sou', () => {
    aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(22, 22); repondre('fin'); parler('gamine-au-chou');
    const argent = sous();
    suivre('non', 'donner', 'acheter', 'fin');
    expect(argent - sous()).toBe(1);
  });
});

describe('le juge Richter (EDO 44 l.59-69)', () => {
  /** Devant le juge, les regrets aux lèvres : une vexation de jeunes nobles suffit. */
  function auJuge(): void {
    aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(31, 36);
    if (dialogue() === 'edo-ch6-lices') repondre('fin');
    parler('jeune-debauche'); suivre('repondre', 'fin');
    expect(dialogue()).toBe('edo-ch6-interpellation');
    repondre('suivre');
    expect(dialogue()).toBe('edo-ch6-proces-coupable');
  }

  it('l’aveu coûte cinq pistoles, ou le pilori ; condamné, douze', () => {
    auJuge();
    const argent = sous();
    suivre('avouer', 'payer');
    expect(argent - sous()).toBe(60);
    auJuge();
    repondre('charme', 99);
    expect(dialogue()).toBe('edo-ch6-condamnes');
    const avant = sous(); repondre('payer');
    expect(avant - sous()).toBe(144);
  });

  it('une heure de carcan après l’autre : le jour passe, et l’on en sort plus sale que mort', () => {
    auJuge(); suivre('avouer', 'pilori');
    const temps = get().gameTime;
    setDesFixes(true); get().fenetreChoisir('dialogue', 'reponse', 'tenir'); resetDesFixes();
    const etape = get().pendingCascade!.participants[0];
    get().jetImposerLeResultat('cascadeTirage', 3, etape.id); get().jetValider('cascade');
    draineCascade(banc.getState, 40, () => 99);
    expect(dialogue()).toBe('edo-ch6-apres-le-carcan');
    expect(get().gameTime - temps).toBe(180);
    expect(get().party.map((h) => [h.wounds.max - h.wounds.current, h.conditions.find((c) => c.id === 'extenue')?.value])).toEqual([[2, 1], [2, 1]]);
  });

  it('le Guet battu en appelle d’autres : semé, il ne retrouve personne', () => {
    aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(31, 36);
    if (dialogue() === 'edo-ch6-lices') repondre('fin');
    parler('jeune-debauche'); suivre('repondre', 'fin', 'resister');
    vaincre('guet-1', 'guet-2', 'guet-3', 'guet-4'); get().fenetreFermer('victoire');
    expect(dialogue()).toBe('edo-ch6-renforts');
    repondre('fuir', 1);
    expect([dialogue(), entite('guet-1')]).toEqual(['edo-ch6-guet-seme', undefined]);
  });
});

describe('la Zoocopée (EDO 44 l.89-122)', () => {
  it('fermée d’abord : Grunni paie une pistole la pancarte', () => {
    aLaFoire(); aller(8, 25);
    expect(dialogue()).toBe('edo-ch6-grunni');
    const argent = sous();
    suivre('travail', 'porter', 'fin');
    expect(sous() - argent).toBe(12);
  });

  it('le gobelin attrapé (10 PX), le spectacle, le trou dans le mur, le témoignage, puis les égouts (10 PX) et l’auberge', () => {
    aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(9, 24);
    expect(dialogue()).toBe('edo-ch6-boniment');
    const avant = px();
    suivre('fin', 'fin'); repondre('attraper', 1);
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch6-attrape', [10, 10]]);
    suivre('fin', 'entrer', 'suite', 'suite', 'suite', 'courir', 'fin');
    expect([dialogue(), entite('gobelin-a-trois-pattes')]).toEqual(['edo-ch6-patrouille-au-zoo', undefined]);
    suivre('jambe', 'suite', 'fin');
    expect(dialogue()).toBe('edo-ch6-temoignage');
    suivre('suite', 'suite', 'attrape', 'accepter');
    expect([gagnes(avant), get().scene?.id, objectifs(), pris('clos')]).toEqual([[20, 20], 'fin-du-voyage', ['edo-ch6-gobelin'], true]);
  });

  it('manqué, on entre quand même ; refusée, la mission reste ouverte chez le juge', () => {
    aLaFoire({ 'edo-ch6-pilori-vu': true, 'edo-ch6-enquete': true }); aller(9, 24);
    suivre('fin', 'fin'); repondre('attraper', 99);
    expect(dialogue()).toBe('edo-ch6-manque');
    suivre('fin', 'entrer', 'suite', 'vrai', 'suite', 'suite', 'voir', 'fin', 'taire', 'fin', 'suite', 'suite', 'egouts', 'fin');
    expect([get().scene?.id, pris('clos')]).toEqual([FOIRE, false]);
    aller(17, 25); parler('alprecht-kassel');
    const argent = sous();
    suivre('chien', 'fin');
    expect(sous() - argent).toBe(240);
    aller(27, 25); if (dialogue()) repondre('fin'); parler('heinz-richter'); repondre('accepter');
    expect([get().scene?.id, pris('clos')]).toEqual(['fin-du-voyage', true]);
  });
});

describe('le ring (EDO 44 l.9-26)', () => {
  const auRing = () => { aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(41, 22); parler('klaus-schattiger'); };

  it('le premier du groupe monte seul, les mains nues ; perdu, 5 PX, et l’on se relève', () => {
    auRing();
    const avant = px(), argent = sous();
    suivre('monter');
    expect(argent - sous()).toBe(24);
    expect(get().battle!.combatants.filter((c) => c.camp === 'groupe').map((c) => c.id)).toEqual([get().party[0].id]);
    expect(get().battle!.combatants.find((c) => c.id === 'braugen')).toBeTruthy();
    poserLesBlessures(combattant(get().party[0].id), { ...combattant(get().party[0].id).wounds, current: 0 });
    finishCombatEnd(banc.getState, banc.setState, { groupe: 'defaite', ennemis: 'victoire' });
    get().fenetreFermer('defaite'); draineCascade(banc.getState);
    expect([dialogue(), gagnes(avant), entite('braugen')]).toEqual(['edo-ch6-ring-perdu', [5, 5], undefined]);
    repondre('fin');
    expect([cachee('braugen-chez-rosa'), get().party[0].wounds.current > 0]).toEqual([false, true]);
  });

  it('le remplaçant prend cinq combats, puis boit un seau d’eau', () => {
    auRing(); suivre('attendre', 'fin', 'fin');
    parler('klaus-schattiger'); expect(get().dialogue?.nodeId).toBe('cheville');
    repondre('oui'); repondre('combattre', 1);
    expect([dialogue(), pris('remplacant')]).toEqual(['edo-ch6-journee-finie', true]);
  });

  it('Rosa demande de l’aide, Braugen a une rose : on la porte', () => {
    auRing(); suivre('attendre', 'fin', 'fin');
    aller(43, 17); parler('rosa-blatt'); suivre('table', 'oui');
    aller(38, 18); parler('braugen-chez-rosa'); suivre('ecouter', 'aider', 'dire', 'fin');
    aller(43, 17); parler('rosa-blatt');
    expect(get().dialogue?.nodeId).toBe('fleur');
  });
});

describe('les étals (EDO 43 l.5-76)', () => {
  it('Megret garde ses présages un par un : 5 PX au premier', () => {
    aLaFoire(); aller(10, 20); parler('megret-la-mystique');
    const avant = px();
    suivre('payer', 'fin');
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch6-presage-1', [5, 5]]);
    repondre('fin'); parler('megret-la-mystique'); suivre('payer', 'fin');
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch6-presage-2', [5, 5]]);
  });

  it('le jeu des trois gobelets : le tour percé, il partage', () => {
    aLaFoire(); aller(31, 19); if (dialogue()) repondre('fin'); parler('manipulateur');
    repondre('regarder', 1);
    expect(dialogue()).toBe('edo-ch6-gobelets-perces');
    const argent = sous(); repondre('part');
    expect(sous() - argent).toBe(24);
  });

  it('le crieur ouvre chaque jeu de la foire', () => {
    const auxJeux = catalogueDuBanc({ 'jeux-de-taverne': true });
    for (const jeu of ['course-a-pied', 'retournement-d-ancre', 'poteau-graisse', 'lancer-de-marteau', 'tir-a-la-corde']) {
      aLaFoire({ 'edo-ch6-pilori-vu': true }); banc.recomposer(auxJeux);
      aller(33, 26); parler('crieur-des-jeux'); repondre(jeu);
      expect(get().tavernGames?.jeu?.id, jeu).toBe(jeu);
    }
  });

  it('Alberich tué, Nanci porte le deuil et Talya compte ses dettes ; prévenue, le mouton vit', () => {
    aLaFoire(); aller(10, 8); parler('talya-schwering'); suivre('accepter', 'fin');
    aller(14, 7); parler('alberich-le-mouton'); suivre('tuer'); repondre('tuer', 1);
    expect([dialogue(), entite('alberich-le-mouton')]).toEqual(['edo-ch6-regicide', undefined]);
    repondre('fin');
    parler('nanci-alschwartz'); expect(get().dialogue?.nodeId).toBe('deuil'); repondre('fin');
    const argent = sous();
    aller(10, 8); parler('talya-schwering'); suivre('quarante', 'fin');
    expect(sous() - argent).toBe(40);
  });

  it('l’hippogriffe se calme, ou mord', () => {
    for (const [de, attendu] of [[1, 'edo-ch6-hippogriffe-parle'], [99, 'edo-ch6-hippogriffe-mord']] as const) {
      aLaFoire(); aller(58, 3); if (dialogue()) repondre('fin'); agir('cage-de-l-hippogriffe', 'regarder');
      repondre('dresser', de);
      expect(dialogue()).toBe(attendu);
    }
  });
});

describe('les lices (EDO 45)', () => {
  it('Primus paie trois couronnes son remplaçant, et le punch se règle', () => {
    aLaFoire({ 'edo-ch6-pilori-vu': true }); aller(47, 36);
    if (dialogue()) repondre('fin');
    parler('servante-de-primus');
    const argent = sous();
    suivre('suite', 'courage', 'fin'); parler('servante-de-primus');
    repondre('suite'); repondre('oui', 1);
    expect([sous() - argent, ['edo-ch6-joute-gagnee', 'edo-ch6-joute-perdue'].includes(dialogue()!)]).toEqual([720, true]);
    repondre('fin');
    aller(37, 37); parler('serviteur-au-punch'); suivre('crier', 'fin');
    expect(sous() - argent).toBe(960);
  });
});

describe('la foule (EDO 43 l.78-199)', () => {
  it.each([
    [1, 'edo-ch6-accusation', {}], [5, 'edo-ch6-animosite', {}], [10, 'edo-ch6-arrestation', {}],
    [14, 'edo-ch6-bagarre-des-guildes', { camps: 5 }], [14, 'edo-ch6-bagarre-des-fermiers', { camps: 7 }], [14, 'edo-ch6-bagarre-de-l-elfe', { camps: 9 }], [14, 'edo-ch6-bagarre-des-mercenaires', { camps: 10 }],
    [21, 'edo-ch6-fuite-du-mouton', { bete: 1 }], [21, 'edo-ch6-fuite-du-vache', { bete: 7 }], [21, 'edo-ch6-fuite-du-chevre', { bete: 8 }], [21, 'edo-ch6-fuite-du-cochon', { bete: 10 }],
    [24, 'edo-ch6-vers-la-buvette', {}], [29, 'edo-ch6-bousculade', {}], [32, 'edo-ch6-jeux', {}], [38, 'edo-ch6-anneaux', {}], [41, 'edo-ch6-mendiant', {}],
    [46, 'edo-ch6-mercenaires', {}], [49, 'edo-ch6-patrouille-qui-passe', {}], [54, 'edo-ch6-evasion', {}], [61, 'edo-ch6-vendeuse', {}], [96, 'edo-ch6-coupeur-vu', { victime: 1 }],
  ] as const)('d100 à %i : %s', (de, attendu, suite) => {
    foule({ foule: de, ...suite });
    expect(dialogue()).toBe(attendu);
    const presents = get().scene!.entities.filter((e) => e.pos.x >= 19 && e.pos.x <= 22 && e.pos.y >= 19 && e.pos.y <= 21 && !e.combat?.hiddenUntilCombat);
    expect(new Set(presents.map((e) => `${e.pos.x},${e.pos.y}`)).size).toBe(presents.length);
  });

  it('un même événement ne revient pas, et le chapitre clos la foule se tait', () => {
    foule({ foule: 24 }); suivre('fin');
    aller(20, 21); if (dialogue()) repondre('fin');
    pasTire(16, 21, { foule: 26 });
    expect(dialogue()).toBeUndefined();
    banc.setState({ flags: { ...get().flags, 'edo-ch6-clos': true } });
    aller(20, 20); pasTire(16, 22, {});
  });

  it('un mendiant payé en envoie un autre, une fois sur deux', () => {
    foule({ foule: 41 });
    sousLesDes({ confrere: 50 }, () => get().fenetreChoisir('dialogue', 'reponse', 'donner'));
    if (dialogue()) repondre('fin');
    banc.setState((s) => ({ flags: { ...s.flags, 'edo-ch6-gobelin-perdu': true } }));
    pasTire(32, 20, {});
    expect([dialogue(), cachee('autre-mendiant')]).toEqual(['edo-ch6-mendiant', false]);
  });

  it('la rixe gagnée calme la foule (5 PX) ; perdue, le Guet ramasse tout le monde', () => {
    foule({ foule: 14, camps: 5 });
    const avant = px();
    repondre('separer', 1);
    expect([dialogue(), gagnes(avant)]).toEqual(['edo-ch6-bagarre-calmee', [5, 5]]);
    foule({ foule: 14, camps: 5 }); repondre('battre');
    tomber();
    expect([dialogue(), pris('coupable')]).toEqual(['edo-ch6-interpellation', true]);
    expect(offertes()).toContain('payer');
  });

  it('la bête abattue se paie, ou se plaide', () => {
    foule({ foule: 21, bete: 1 }); repondre('abattre');
    vaincre('mouton-en-fuite'); get().fenetreFermer('victoire');
    expect(dialogue()).toBe('edo-ch6-mouton-abattu');
    const argent = sous(); repondre('payer');
    expect(argent - sous()).toBe(120);
  });

  it('le coupeur de bourses coupe vingt sous au plus, et l’on s’en aperçoit après', () => {
    foule({ foule: 96, victime: 2 });
    const argent = sous();
    for (let i = 0; i < 5 && get().pendingCascade; i++) draineCascade(banc.getState, 1, () => 99);
    if (dialogue() === 'edo-ch6-bourse-coupee') { repondre('fin'); draineCascade(banc.getState); }
    expect(argent - sous()).toBeGreaterThanOrEqual(0);
    expect(argent - sous()).toBeLessThanOrEqual(20);
  });
});

describe('À la Fin du Voyage (EDO 45 l.3)', () => {
  it('la salle parle du gobelin, et la recrue garde la plaque', () => {
    lancer([heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')], 'fin-du-voyage', { 'edo-ch6-clos': true, 'edo-ch6-egouts': true });
    aller(16, 12); expect(dialogue()).toBe('edo-ch6-chambres');
    suivre('egouts', 'fin');
    aller(28, 14); parler('recrue-a-la-plaque'); repondre('fin');
  });
});
