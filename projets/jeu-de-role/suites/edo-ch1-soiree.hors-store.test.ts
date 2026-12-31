/**
 * Chapitre 1 (EDO 06 à EDO 12) sur le paquet RÉEL, joué du portail de La Diligence à la croisée des chemins : la soirée, la
 * partie de cartes, la poursuite, le matin et la route sous la pluie. #685
 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { stacks } from '../../../src/engine/pionsDEtat';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withBourseMoney } from '../../../src/engine/bourse';
import type { Weapon } from '../../../src/engine/types';
import { toBrass } from '../../../src/engine/money';
import { garanti } from '../../../src/lib/garanti';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { MELEE } from '../../../src/noyau/combatDeTest.testkit';
import { frapper } from '../../../src/noyau/coupHorsBataille.testkit';
import { reponsesDuNoeud } from '../../../src/noyau/dialogue';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { createHero, idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { diligenceCampaign } from '../campagnes';
import { COND } from '../../../src/engine/etatsNommes';

const paquet = paquetDuJeu(diligenceCampaign);
const AUBERGE = 'la-diligence';
const CROISEE = 'croisee-des-chemins';

let banc: Banc;
const get = () => banc.getState();
const heros = (label: string, seed: number, careerId: string) => withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed }), id: `h-${seed}` }, { gold: 2, silver: 0, brass: 0 }, idsDeTest);
const aller = (x: number, y: number) => expect(poserLeGroupe(banc.getState, banc.setState, { x, y }), `case ${x},${y}`).toBe(true);
const dialogue = () => get().dialogue?.dialogue.id;
const noeud = () => get().dialogue?.nodeId;
const offertes = () => reponsesDuNoeud(get()).map((r) => r.id as string);
/** Choisit la réponse `id` ; chaque Test qu'elle ouvre reçoit le dé suivant de `des`, le dernier valant pour la suite. */
function repondre(id: string, ...des: number[]): void {
  expect(offertes(), `« ${dialogue()} › ${noeud()} »`).toContain(id);
  get().fenetreChoisir('dialogue', 'reponse', id);
  for (let i = 0; i < 20 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => des[Math.min(i, des.length - 1)] ?? 1);
  for (let i = 0; i < 3 && get().pendingLoot; i++) get().fenetreFermer('butin');
}
const suivre = (...ids: string[]) => ids.forEach((id) => repondre(id));
const parler = (id: string) => { get().jouerAction(id, 'parler'); expect(get().refus, id).toBeFalsy(); };
const agir = (id: string, action: string) => { get().jouerAction(id, action); };
const entite = (id: string) => get().scene!.entities.find((e) => e.id === id);
const objectifs = () => get().objectives.map((o) => o.id);
const bourse = () => toBrass(partyMoneyTotal(banc.getState));
const blessures = () => get().party.map((h) => h.wounds.current);

function arriver(carriere = 'voleur'): void {
  banc = ouvrirLeBanc({ desFixes: false });
  get().fixerLeGroupe([heros('Un', 1, carriere), heros('Deux', 2, 'soldat')]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(diligenceCampaign), paquet.scenes[0].id)).toBeNull();
  get().fenetreValider('ouverture');
  aller(25, 9);
}
/** Du portail à la table : la voiture est passée, le groupe a mangé, Phillipe s'approche. */
function aTable(carriere?: string): void {
  arriver(carriere);
  suivre('ecarter', 'fin');
  aller(21, 18);
  suivre('suite', 'asseoir', 'rien');
}
describe('l’arrivée à La Diligence (EDO 09 l.7-21)', () => {
  beforeEach(() => arriver());

  it('la voiture des Quatre Saisons manque d’écraser le groupe, puis s’en va', () => {
    expect(get().scene?.id).toBe(AUBERGE);
    expect(dialogue()).toBe('edo-ch1-portail');
    const avant = blessures();
    suivre('ecarter', 'fin');
    expect(entite('voiture-qui-part')).toBeUndefined();
    expect(entite('garde-des-quatre-saisons')).toBeUndefined();
    expect(blessures()).toEqual(avant);
  });

  it('qui barre la route essuie le tromblon et les roues (l.79)', () => {
    const avant = blessures();
    repondre('barrer');
    repondre('tenir', 99);
    expect(dialogue()).toBe('edo-ch1-ecrases');
    expect(blessures().every((b, i) => b < avant[i]), `${avant} → ${blessures()}`).toBe(true);
    repondre('fin');
    expect(entite('voiture-qui-part')).toBeUndefined();
  });

  it('la salle accueille le groupe ; le repas se paie et Phillipe vient s’asseoir', () => {
    suivre('ecarter', 'fin');
    aller(21, 18);
    expect(dialogue()).toBe('edo-ch1-accueil');
    suivre('suite', 'asseoir');
    const avant = bourse();
    repondre('soupe');
    expect(bourse()).toBe(avant - 12);
    expect(dialogue()).toBe('edo-ch1-phillipe');
  });

  it('la voiture des Lignes du Rochet cache son bois pourri (l.87) et ne part que le lendemain', () => {
    suivre('ecarter', 'fin');
    aller(23, 30);
    agir('diligence-cour-diligence', 'monter-a-bord');
    expect(JSON.stringify(get().refus)).toMatch(/demain matin/);
    agir('diligence-cour-diligence', 'examiner');
    for (let i = 0; i < 9 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => 1);
    expect(dialogue()).toBe('edo-ch1-bois-pourri');
  });

  it('chaque client a sa voix : rumeurs de Gustav et des cochers, Isolde qui se retire si l’on insiste (l.186)', () => {
    aTable();
    repondre('fin');
    aller(21, 18);
    parler('gustav');
    suivre('nouvelles', 'encore', 'encore', 'encore', 'encore', 'douter', 'retour', 'fin');
    aller(19, 26);
    parler('gunnar-a-la-diligence');
    suivre('biere', 'zoo', 'encore', 'encore', 'retour', 'parler', 'route', 'encore', 'encore', 'retour', 'fin');
    aller(21, 13);
    parler('isolde-a-la-diligence');
    suivre('insister', 'insister', 'fin');
    for (const id of ['isolde-a-la-diligence', 'janna-a-la-diligence', 'marie-a-la-diligence']) expect(entite(id), id).toBeUndefined();
  });
});

describe('l’Impératrice Écarlate (EDO 09 l.123-163)', () => {
  beforeEach(() => aTable());

  it('Phillipe perd exprès deux mains ; la troisième se gagne au Pari, et l’on peut s’arrêter là', () => {
    const avant = bourse();
    suivre('jouer', 'suite');
    expect(bourse()).toBe(avant + 24);
    repondre('jouer', 1);
    expect(dialogue()).toBe('edo-ch1-main-gagnee');
    expect(bourse()).toBe(avant + 24 + 24 + 48);
    suivre('arreter', 'fin');
    expect(entite('phillipe')).toBeUndefined();
  });

  it('perdre deux fois, c’est sa mise en moins et un Phillipe ravi (l.220)', () => {
    const avant = bourse();
    suivre('jouer', 'suite');
    repondre('jouer', 99);
    expect(dialogue()).toBe('edo-ch1-main-perdue');
    repondre('jouer', 99);
    expect(dialogue()).toBe('edo-ch1-phillipe-gagne');
    expect(bourse()).toBe(avant + 48 - 48 - 96);
  });

  const triche = () => { suivre('jouer', 'suite'); repondre('jouer', 1); repondre('jouer', 1); };

  it('qui voit le cinquième as peut se taire et reprendre sa mise', () => {
    const avant = bourse();
    triche();
    expect(dialogue()).toBe('edo-ch1-cinquieme-as');
    suivre('taire', 'fin');
    expect(bourse()).toBe(avant + 96);
    expect(entite('phillipe')).toBeUndefined();
  });

  it('accusé et fouillé, il tire et s’enfuit ; le sauter par la fenêtre l’accule dans la cour (l.222-231)', () => {
    triche();
    const avant = blessures();
    suivre('accuser');
    repondre('fouiller', 1);
    expect(blessures().some((b, i) => b < avant[i]), 'la balle ou la poutre (l.222)').toBe(noeud() === 'touche');
    expect(dialogue()).toBe('edo-ch1-coup-de-feu');
    repondre('escalier');
    repondre('foncer', 99);
    expect(dialogue()).toBe('edo-ch1-fenetre');
    repondre('sauter', 1);
    draineCascade(banc.getState);
    expect(get().battle?.combatants.some((c) => c.id === 'phillipe')).toBe(true);
    naitreDOffice(banc.getState);
    lancerLeRoundDu(banc);
    const argent = bourse();
    const COUP: Weapon = { ...MELEE, damage: { plusBF: false, flat: 11 } };
    for (let i = 0; i < 6 && !get().battle!.over; i++) {
      frapper(banc, garanti(get().battle!.combatants.find((c) => c.id === 'h-2'), 'h-2', 'combattant'), garanti(get().battle!.combatants.find((c) => c.id === 'phillipe'), 'phillipe', 'combattant'), [31, 99], COUP);
      draineCascade(banc.getState); vi.restoreAllMocks();
      if (!get().battle!.over) { franchirLeRound(banc, []); lancerLeRoundDu(banc); }
    }
    expect(get().battle!.over?.groupe).toBe('victoire');
    get().fenetreFermer('victoire');
    expect(dialogue()).toBe('edo-ch1-phillipe-pris');
    expect(bourse()).toBe(argent + 96);
    suivre('poches', 'relacher', 'fin');
    expect(entite('phillipe')).toBeUndefined();
  });

  it('contourné par la cour, il est déjà en selle si l’on court mal (l.233)', () => {
    triche();
    suivre('accuser');
    repondre('fouiller', 1);
    repondre('cour', 99);
    expect(dialogue()).toBe('edo-ch1-phillipe-perdu');
    expect(entite('phillipe')).toBeUndefined();
  });

  it('laissé filer, il emporte un cheval et la mise (l.233)', () => {
    triche();
    suivre('accuser');
    repondre('fouiller', 99);
    suivre('laisser', 'fin');
    expect(entite('phillipe')).toBeUndefined();
    expect(entite('diligence-cour-cheval-4')).toBeUndefined();
  });
});

/** De la table au matin : le groupe dort à l'auberge. */
function auMatin(carriere?: string): void {
  aTable(carriere);
  repondre('fin');
  aller(21, 18);
  parler('gustav');
  suivre('chambre', 'dormir');
  expect(get().pendingRest, 'la nuit s’ouvre').toBeTruthy();
  get().fenetreValider('repos');
  draineCascade(banc.getState);
  for (let i = 0; i < 4 && get().pendingRest; i++) get().fenetreFermer('repos');
}

describe('le matin et la route sous la pluie (EDO 10 l.5-94)', () => {
  it('neuf heures, rien d’attelé : les cochers se réveillent, Dame Isolde refuse, la voiture part', () => {
    auMatin();
    expect(dialogue()).toBe('edo-ch1-matin');
    repondre('fin');
    expect(get().party.map((h) => stacks(h, COND.extenue)), 'la nuit a été dormie').toEqual(get().party.map(() => 0));
    expect(entite('phillipe')).toBeUndefined();
    expect(objectifs()).toContain('edo-ch1-cochers');
    aller(31, 19);
    parler('gunnar-a-la-diligence');
    expect(noeud()).toBe('reveil');
    suivre('secouer', 'suite');
    expect(dialogue()).toBe('edo-ch1-places');
    repondre('charme', 99);
    expect(dialogue()).toBe('edo-ch1-isolde-refuse');
    repondre('fin');
    aller(23, 30);
    agir('diligence-cour-diligence', 'monter-a-bord');
    suivre('attendre');
    expect(offertes(), 'de quoi payer quatre places').not.toContain('sans-argent');
    get().fenetreChoisir('dialogue', 'reponse', 'partir');
    expect(objectifs()).toContain('edo-ch1-route');
  });

  it('sans de quoi payer sa place (l.142), le groupe la gagne en chargeant les malles', () => {
    auMatin();
    repondre('fin');
    aller(31, 19);
    parler('gunnar-a-la-diligence');
    suivre('secouer', 'suite', 'toit');
    banc.setState({ party: get().party.map((h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)) });
    aller(23, 30);
    agir('diligence-cour-diligence', 'monter-a-bord');
    suivre('attendre', 'sans-argent', 'malles');
    expect(bourse()).toBe(192);
    suivre('partir');
    expect(get().flags['edo-ch1-depart']).toBe(true);
  });
});

describe('la place gagnée sur Dame Isolde (EDO 10 l.54)', () => {
  it('rester assis la rend furieuse, et la pluie s’écoute de l’intérieur', () => {
    auMatin();
    repondre('fin');
    aller(31, 19);
    parler('gunnar-a-la-diligence');
    suivre('secouer', 'suite');
    repondre('charme', 1);
    expect(dialogue()).toBe('edo-ch1-isolde-regrette');
    suivre('rester', 'fin');
    get().quitterLaScene(CROISEE);
    if (!get().dialogue) aller(23, 15);
    suivre('laisser', 'dedans', 'suite');
    expect(dialogue()).toBe('edo-ch1-eclaircie');
  });
});

describe('la croisée des chemins (EDO 10 l.64-94)', () => {
  beforeEach(() => { arriver(); suivre('ecarter', 'fin'); get().quitterLaScene(CROISEE); if (!get().dialogue) aller(23, 15); });

  it('rester sur le toit mène à l’éclaircie, puis à la borne et au Gîte des Cinq Frères', () => {
    expect(dialogue()).toBe('edo-ch1-au-pas');
    suivre('presser', 'laisser', 'toit', 'suite', 'fin');
    expect(dialogue()).toBeUndefined();
    aller(25, 11);
    agir('borne', 'lire');
    repondre('fin');
    aller(31, 10);
    parler('valet-des-quatre-saisons');
    suivre('diligence', 'fin');
  });

  it('les rênes mal tenues versent la voiture au fossé, et l’on s’en sort (l.311-315)', () => {
    suivre('renes');
    repondre('conduire', 99);
    expect(dialogue()).toBe('edo-ch1-fosse');
    const avant = blessures();
    repondre('redresser');
    expect(blessures()).toEqual(avant.map((b) => b - 1));
    repondre('pousser', 99);
    repondre('encore');
    repondre('pousser', 1);
    repondre('monter', 1);
    repondre('suite');
    expect(dialogue()).toBe('edo-ch1-pluie');
  });

  it('entrer de force : la portière, la semelle de Marie, la cabine (l.321-334)', () => {
    suivre('laisser', 'entrer');
    repondre('descendre', 1);
    expect(dialogue()).toBe('edo-ch1-portiere');
    repondre('esquiver', 1);
    expect(dialogue()).toBe('edo-ch1-cabine');
    repondre('tenir', 1);
    expect(dialogue()).toBe('edo-ch1-place-gagnee');
    suivre('suite', 'partir');
    expect(get().flags['edo-ch1-reparti']).toBe(true);
  });

  it('la semelle de Marie blesse qui la reçoit, et lui seul (l.323)', () => {
    suivre('laisser', 'entrer');
    repondre('descendre', 1);
    const avant = blessures();
    repondre('esquiver', 99);
    expect(dialogue()).toBe('edo-ch1-semelle');
    expect(blessures().map((b, i) => b < avant[i])).toEqual([true, false]);
  });

  it('tomber de la voiture blesse, sans fermer la route (l.321)', () => {
    suivre('laisser', 'entrer');
    const avant = blessures();
    repondre('descendre', 99, 4);
    expect(dialogue()).toBe('edo-ch1-tombe');
    expect(blessures()).not.toEqual(avant);
    suivre('renoncer', 'suite', 'fin');
  });
});
