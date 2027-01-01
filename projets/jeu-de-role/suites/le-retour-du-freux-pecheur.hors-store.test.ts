/**
 * « Le Retour du Freux-pêcheur » (AU2 07 à 13) sur le paquet RÉEL : de l'invitation à chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { checkBattleOver } from '../../../src/noyau/combat/finDeCombat';
import { lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { leRetourDuFreuxPecheurCampaign } from '../campagnes';

let p: ReturnType<typeof ouvrirLAventure>;
const scene = () => p.get().scene!.id;
const drapeaux = (...f: string[]) => f.filter(p.drapeau);
const FINS = ['duel', 'amie', 'famille', 'congedies', 'affiche', 'pendu', 'deux-fois-pendu', 'morte'].map((f) => `fp-fin-${f}`);
const fins = () => drapeaux(...FINS);

/** Où l'on se tient pour toucher chaque chose. */
const DEVANT = {
  'fp-herbe': [35, 19], 'fp-trou': [31, 13], 'fp-lierre': [28, 10], 'fp-gibet': [23, 35],
  'fp-lanterne-au-clou': [8, 3], 'fp-grand-tonneau': [13, 10], 'fp-echelle': [4, 4], 'fp-feu': [46, 9], 'fp-epouvantail-du-champ': [30, 34], 'fp-statue-de-sigmar': [9, 13],
} as const;
const toucher = (id: keyof typeof DEVANT, de = 1): void => { const [x, y] = DEVANT[id]; p.aller(x, y); p.agir(id, 'regarder', de); };

/** L'invitation, le salon, le contrat. */
function leContrat(...offre: string[]): void {
  p = ouvrirLAventure(leRetourDuFreuxPecheurCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat'), heros('Trois', 3, 'apothicaire')]);
  p.aller(11, 28);
  expect(p.dialogue()).toBe('fp-moritz');
  p.suivre('quoi', 'suivre', 'fin', 'lire', 'suite', 'offre', ...offre, 'accepter', 'partir', 'fin');
  expect(p.drapeau('fp-contrat')).toBe(true);
}
const temoin = (id: string, ...r: string[]): void => { p.parler(id); p.suivre(...r); };
/** Le relais dit où sont les croix, et le nom de l'auberge. */
const lesCroix = (): void => { temoin('fp-cocher', 'ou', 'virage', 'retour', 'fin'); expect(drapeaux('fp-village-connu', 'fp-ruines-connues')).toHaveLength(2); };
const sortir = (par: string): void => { p.aller(0, 18); p.repondre(par); };
const dormir = (): void => {
  temoin('fp-aubergiste', 'dormir');
  p.get().fenetreValider('repos');
  draineCascade(p.banc.getState);
  for (let i = 0; i < 4 && p.get().pendingRest; i++) p.get().fenetreFermer('repos');
};

/** De la route de nuit au masque ôté. */
function enHautDeLaCote(): void {
  sortir('patrouille');
  expect(scene()).toBe('fp-route');
  p.repondre('fin');
  p.aller(15, 16);
  expect(p.dialogue()).toBe('fp-encercles-route');
  p.repondre('gronder');
  p.repondre('fin');
  p.aller(27, 16);
  p.suivre('admirer', 'couper', 'fin');
  expect(p.dialogue()).toBe('fp-prise-route');
}
/** De nuit, dans la diligence rouge, deux couronnes plus tard. */
function enDiligence(): void {
  temoin('fp-cocher', 'ou', 'virage', 'retour', 'louer', 'charmer', 'fin');
  sortir('appat');
  expect(p.dialogue()).toBe('fp-la-bourse-ou-la-vie');
}
/** Le Freux-pêcheur démasqué, ses Corbillats rentrés chez eux. */
const demasquer = (...suite: string[]): void => p.suivre('masque', 'suite', 'fin', ...suite);
/** Le Guet, le conseil, l'avocate : de quoi arriver au verdict. */
function leConseil(...plaidoirie: string[]): void {
  expect(scene()).toBe('fp-ubersreik');
  temoin('fp-sergent', 'insister', 'fin');
  temoin('fp-peri', 'conseils', 'fin');
  temoin('fp-maler', 'nacht', 'parler', ...plaidoirie);
}

afterEach(() => { vi.restoreAllMocks(); });

describe('les récits (AU2 08 à 11)', () => {
  it('le contrat marchandé, le roman, les sept récits, et la cochère : la ruine a un nom', () => {
    leContrat('marchander', 'fin', 'ou', 'retour', 'temoins', 'retour', 'pourquoi', 'retour');
    expect(p.drapeau('fp-deux-couronnes')).toBe(true);
    temoin('fp-charles', 'raconter', 'ramasser', 'retour', 'fin');
    temoin('fp-petite', 'fin');
    temoin('fp-willie', 'fantome', 'max', 'percer', 'taire', 'fin');
    p.aller(36, 24);
    expect(p.dialogue()).toBe('fp-cochere');
    p.suivre('ou', 'fin');
    expect(p.drapeau('fp-ruines-connues')).toBe(true);
    temoin('fp-libraire', 'discuter', 'payer', 'page', 'fin', 'fin');
    temoin('fp-halstrom', 'valise', 'roman', 'fin');
    temoin('fp-gretchen', 'raconter', 'details', 'fin');
    temoin('fp-erasmus', 'comment', 'fantome', 'bande', 'ou', 'fin');
    temoin('fp-moritz', 'elle', 'fin');
    expect(drapeaux('fp-roman-lu', 'fp-faux-roman', 'fp-parfum', 'fp-moritz-lu')).toHaveLength(4);
  });

  it('Sigmartempel : cinq portes, deux noms de trop, et les sacs rentrent se coucher', () => {
    leContrat('ou', 'retour');
    sortir('village');
    expect(scene()).toBe('fp-sigmartempel');
    temoin('fp-jeune-hans', 'sac', 'nom', 'fin');
    temoin('fp-jeune-liesl', 'metier', 'fin');
    p.aller(24, 16);
    expect(p.dialogue()).toBe('fp-encercles-village');
    p.suivre('nommer', 'fin');
    temoin('fp-laboureur', 'jeunes', 'fin');
    temoin('fp-bucheronne', 'bandit', 'fin');
    temoin('fp-aieule', 'souris', 'fin');
    toucher('fp-statue-de-sigmar');
    p.repondre('fin');
    toucher('fp-epouvantail-du-champ');
    p.repondre('fin');
    p.aller(0, 15);
    p.repondre('ruines');
    expect(scene()).toBe('fp-griffon');
    expect(drapeaux('fp-corbillats-vus', 'fp-corbillats-battus', 'fp-epouvantail')).toEqual(['fp-corbillats-vus', 'fp-epouvantail']);
  });
});

describe('le Griffon et le Marteau (AU2 12 l.62 à l.124)', () => {
  it('les ardoises, les sangliers, l’herbe, la trappe, le manteau à la violette, et l’attente dans la cave : une amie', () => {
    leContrat();
    lesCroix();
    sortir('ruines');
    p.aller(25, 31);
    p.repondre('fin');
    p.aller(12, 20);
    p.repondre('reculer');
    toucher('fp-herbe');
    p.suivre('connaitre', 'cueillir');
    p.aller(30, 17);
    p.repondre('passer', 99);
    expect(p.dialogue()).toBe('fp-a-travers');
    p.repondre('fin');
    expect(scene()).toBe('fp-cave');
    toucher('fp-lanterne-au-clou');
    p.repondre('allumer');
    toucher('fp-grand-tonneau');
    p.repondre('chercher');
    expect(p.dialogue()).toBe('fp-les-vetements');
    p.repondre('fin');
    toucher('fp-grand-tonneau');
    p.repondre('attendre');
    expect(p.dialogue()).toBe('fp-il-descend');
    p.repondre('fin');
    expect(scene()).toBe('fp-griffon');
    p.aller(26, 25);
    expect(p.dialogue()).toBe('fp-prise-griffon');
    p.suivre('deviner', 'suite', 'ici', 'prix', 'fin', 'combattre');
    p.vaincre();
    p.suivre('fin', 'liberer', 'non', 'fin');
    expect(fins()).toEqual(['fp-fin-amie']);
    expect(p.px()[0]).toBe(25);
  });

  it('une nuit plus tard : le costume, le mercier, les traces, l’affût, une dame ; prisonniers, puis dame Kisaiya', () => {
    leContrat();
    lesCroix();
    dormir();
    expect(p.drapeau('fp-tard')).toBe(true);
    sortir('ruines');
    p.aller(30, 17);
    p.repondre('passer');
    p.repondre('descendre');
    toucher('fp-grand-tonneau');
    p.suivre('chercher', 'bottes', 'fin');
    expect(p.drapeau('fp-costume')).toBe(true);
    toucher('fp-echelle');
    p.repondre('monter');
    p.aller(25, 44);
    p.repondre('ville');
    temoin('fp-moritz', 'montrer', 'fin');
    sortir('ruines');
    p.aller(30, 8);
    expect(p.dialogue()).toBe('fp-les-traces');
    p.repondre('suivre');
    p.repondre('partir');
    toucher('fp-lierre');
    p.repondre('attendre');
    expect(p.dialogue()).toBe('fp-une-dame-arrive');
    p.suivre('sortir', 'nommer', 'suite', 'fin', 'poser', 'prix', 'aider', 'fin', 'famille', 'oui');
    expect(p.dialogue()).toBe('fp-kisaiya');
    p.suivre('deference', 'fin', 'fin');
    expect(fins()).toEqual(['fp-fin-famille']);
  });

  it('on fait du bruit : il file, et il n’y a plus qu’un dessin derrière le tonneau', () => {
    leContrat();
    lesCroix();
    sortir('ruines');
    p.aller(30, 17);
    p.suivre('passer', 'descendre');
    toucher('fp-grand-tonneau');
    p.suivre('chercher', 'fin');
    toucher('fp-echelle');
    p.repondre('monter');
    p.aller(28, 10);
    p.repondre('fin');
    toucher('fp-lierre');
    p.repondre('attendre', 99);
    expect(p.dialogue()).toBe('fp-elle-file-griffon');
    p.repondre('fin');
    expect(scene()).toBe('fp-ubersreik');
    sortir('ruines');
    toucher('fp-trou');
    p.repondre('descendre');
    toucher('fp-grand-tonneau');
    p.repondre('fin');
    expect(drapeaux('fp-eventee', 'fp-tard')).toHaveLength(2);
  });
});

describe('la route de nuit (AU2 12 l.128 à l.152)', () => {
  it('la pose devant la lune, les sacs qui tombent, et le duel sur le pont', () => {
    leContrat();
    enHautDeLaCote();
    demasquer('montrer', 'fin', 'liberer', 'duel');
    expect(scene()).toBe('fp-ubersreik');
    expect(p.dialogue()).toBe('fp-le-pont');
    p.suivre('comedie', 'fantome', 'fantome', 'fin');
    expect(fins()).toEqual(['fp-fin-duel']);
  });

  it('l’appât, le pistolet sous la diligence ; les sacs se fâchent, et une question de trop à dame Kisaiya', () => {
    leContrat();
    enDiligence();
    p.suivre('trembler', 'fin');
    p.suivre('masque', 'suite', 'fin');
    p.repondre('montrer', 99);
    p.repondre('combattre');
    p.vaincre();
    p.suivre('fin', 'famille', 'oui', 'pression', 'fin');
    expect(fins()).toEqual(['fp-fin-congedies']);
  });

  it('une balle : il n’y a plus de patronne', () => {
    leContrat();
    enDiligence();
    p.suivre('tirer', 'masque', 'fin');
    expect(fins()).toEqual(['fp-fin-morte']);
    expect(p.px()[0]).toBe(10);
  });

  it('la diligence versée, puis la même côte la nuit d’après', () => {
    leContrat();
    enDiligence();
    p.repondre('fouetter', 99);
    p.repondre('fin');
    expect(scene()).toBe('fp-ubersreik');
    enHautDeLaCoteEncore();
    expect(p.dialogue()).toBe('fp-prise-route');
  });
});
/** Il a répété depuis hier. */
function enHautDeLaCoteEncore(): void {
  sortir('patrouille');
  p.aller(5, 17);
  if (p.dialogue() === 'fp-la-nuit-sur-la-route') p.repondre('fin');
  p.aller(27, 16);
  p.suivre('couper', 'fin');
}

describe('la justice (AU2 12 l.158-202 ; AU2 13)', () => {
  it('le butin rendu, un verdict, deux jumeaux, et un innocent au bout d’une corde', () => {
    leContrat();
    enDiligence();
    p.suivre('fouetter', 'fin');
    demasquer('montrer', 'fin', 'butin', 'rendre', 'justice');
    temoin('fp-halstrom', 'fin');
    temoin('fp-charles', 'fin');
    expect(p.drapeau('fp-duchamp-remercies')).toBe(true);
    leConseil('avocate', 'objection', 'verdict', 'vol', 'fin');
    p.suivre('ecouter', 'attraper', 'fin', 'fin', 'comment', 'hesiter', 'partir');
    expect(scene()).toBe('fp-griffon');
    p.aller(26, 38);
    p.suivre('pendre', 'fin');
    expect(fins()).toEqual(['fp-fin-pendu']);
  });

  it('relaxée faute de preuve ; Boniel vivant, et de la paille dans la cape', () => {
    leContrat();
    enHautDeLaCote();
    demasquer('montrer', 'fin', 'justice');
    temoin('fp-sergent', 'insister', 'fin');
    temoin('fp-maler', 'parler');
    p.repondre('raconter', 99);
    p.suivre('fin', 'ecouter', 'degainer');
    const battle = p.get().battle!;
    p.banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === 'fp-boniel-masque' ? { ...c, wounds: { ...c.wounds, current: 3 } } : c)) } } as never);
    checkBattleOver(p.banc.getState, p.banc.setState);
    lancerLeRoundDu(p.banc);
    p.get().fenetreFermer('victoire');
    expect(p.dialogue()).toBe('fp-les-deux-jumeaux');
    p.suivre('fin', 'fin', 'comment', 'partir');
    p.aller(26, 38);
    p.suivre('foin', 'crier');
    expect(fins()).toEqual(['fp-fin-deux-fois-pendu']);
    expect(p.drapeau('fp-boniel-mort')).toBe(false);
  });

  it.each([
    ['au salon', ['hesiter', 'refuser', 'fin']],
    ['à la potence', ['partir', 'delier', 'fin']],
  ])('Boniel mort dans ses plumes ; on ne pend personne, dit %s : recherchés', (_, refus) => {
    leContrat();
    enDiligence();
    p.suivre('fouetter', 'fin');
    demasquer('montrer', 'fin', 'justice');
    leConseil('discours', 'verdict', 'fin');
    p.suivre('ecouter', 'degainer');
    p.vaincre();
    expect(p.dialogue()).toBe('fp-boniel-tombe');
    p.suivre('fin', 'fin', 'comment', refus[0]);
    if (refus[0] === 'partir') p.aller(26, 38);
    p.suivre(...refus.slice(1));
    expect(fins()).toEqual(['fp-fin-affiche']);
    expect(p.px()[0]).toBe(60);
  });
});
