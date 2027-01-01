/**
 * « Bénédiction sanglante » (AU2 24 à 37) sur le paquet RÉEL : des affiches de la Marktplatz à chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { checkBattleOver } from '../../../src/noyau/combat/finDeCombat';
import { lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { benedictionSanglanteCampaign } from '../campagnes';

let p: ReturnType<typeof ouvrirLAventure>;
const scene = () => p.get().scene!.id;
const drapeaux = (...f: string[]) => f.filter(p.drapeau);
const fins = () => drapeaux(...['justice', 'marteau', 'milice', 'diligence', 'evadee', 'championne'].map((f) => `bs-fin-${f}`));
const PREUVES = ['ruelle', 'quais', 'yan', 'relais', 'alibi', 'chien', 'chiffon', 'fete', 'stirland'];
const temoin = (id: string, ...r: string[]): void => { p.parler(id); p.suivre(...r); };
const rate = (...ids: string[]): void => ids.forEach((id) => p.repondre(id, 99));
/** Prend chaque réponse, puis revient au sujet. */
const demander = (...q: string[]): void => q.forEach((id) => p.suivre(id, 'suite'));

afterEach(() => { vi.restoreAllMocks(); });

function arriver(): void {
  p = ouvrirLAventure(benedictionSanglanteCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat'), heros('Trois', 3, 'apothicaire')]);
  p.aller(30, 29);
  expect(p.dialogue()).toBe('bs-le-matin');
  p.suivre('lire', 'affiche', 'fin');
}
const versLieu = (lieu: 'parc' | 'quais' | 'bastion' | 'pont'): void => {
  p.aller(30, 24);
  expect(p.dialogue(), 'la place est calme').toBeUndefined();
  p.agir('bs-plan', 'regarder');
  p.repondre(lieu);
  expect(scene()).toBe(`bs-${lieu}`);
};
const surLaPlace = (dialogue?: string): void => { expect(scene()).toBe('bs-marktplatz'); expect(p.dialogue()).toBe(dialogue); };
/** La mort de Katherine apprise sur la place, Wanda qui accourt, puis le chien noir au pas suivant. */
const laNouvelle = (): void => {
  surLaPlace('bs-le-corps-ailleurs');
  p.suivre('fin', 'non', 'fin');
  p.aller(30, 24);
  surLaPlace('bs-derriere-vous');
  p.repondre('fin');
};
const leSoir = (): void => { p.aller(30, 24); p.agir('bs-plan', 'regarder'); p.repondre('soir'); };

const ottokar = (): void => {
  temoin('bs-ottokar', 'trakt'); demander('drachenfels', 'fleur', 'katherine', 'argent', 'sorciers');
  p.repondre('meurtres'); demander('patti', 'yan', 'klein', 'ranald', 'preuves', 'wurtbad', 'recompense');
  p.suivre('promettre', 'fin');
};
const wanda = (engagement: 'accepter' | 'refuser'): void => {
  temoin('bs-wanda', engagement); demander('nous', 'protection');
  p.suivre('reve', 'cinq', 'suite'); demander('peur', 'elle'); p.suivre('autre', 'reves', 'suite');
  p.repondre('fin');
};
const shallya = (): void => {
  temoin('bs-soignant', 'danger', 'entrer', 'corps', 'suite', 'armoire', 'suite', 'commode', 'suite', 'lit', 'suite', 'fenetre', 'suite', 'sortir', 'attendre', 'et', 'fin');
  p.aller(16, 6); p.agir('bs-gouttes', 'regarder'); p.repondre('fin');
};
const mohren = (): void => {
  p.parler('bs-mohren'); p.suivre('recompense', 'oui'); demander('klein', 'mort', 'lien', 'yan', 'severe', 'bandeau');
  p.suivre('penitent', 'dire', 'suite'); demander('soigner'); p.repondre('fin');
};

/** L'ennemi `id` presque à terre : le combat s'arrête là. */
function aTerre(id: string): void {
  const battle = p.get().battle!;
  p.banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === id ? { ...c, wounds: { ...c.wounds, current: 1 } } : c)) } } as never);
  checkBattleOver(p.banc.getState, p.banc.setState);
  lancerLeRoundDu(p.banc);
  p.get().fenetreFermer('victoire');
}
const laNuitPasse = (): void => {
  p.get().fenetreValider('repos');
  draineCascade(p.banc.getState);
  for (let i = 0; i < 4 && p.get().pendingRest; i++) p.get().fenetreFermer('repos');
  expect(p.dialogue()).toBe('bs-demain');
};
/** Le premier soir passé au Loup, sans rien faire d'autre. */
const auLoup = (): void => { leSoir(); expect(p.dialogue()).toBe('bs-le-soir'); p.repondre('dormir'); laNuitPasse(); p.repondre('fin'); };
const leParc = (): void => {
  versLieu('parc'); p.aller(22, 29); p.suivre('enquete', 'fin');
  temoin('bs-keller', 'jour'); demander('qui', 'pourquoi', 'employes'); p.repondre('musiciens'); demander('ou', 'noms', 'allure');
  p.suivre('suite', 'klein', 'secouer', 'suite', 'lieu', 'etrange', 'chambre', 'fin');
  temoin('bs-keller', 'enfants', 'persuader', 'fin');
  temoin('bs-jochen', 'parler', 'bien', 'soeurs', 'fin');
};
const lesQuais = (): void => {
  versLieu('quais'); p.aller(33, 7);
  temoin('bs-lune', 'reveiller', 'ottokar', 'patti', 'suite'); demander('quand', 'autres', 'fille', 'dou', 'ou'); p.repondre('fin');
  temoin('bs-riverain', 'insister', 'suite', 'suite', 'fin');
  temoin('bs-gert', 'normal', 'suivre', 'regarder', 'laisser', 'alcove'); demander('comment', 'quand', 'ennemis', 'chien', 'objets', 'traces', 'vers', 'qui'); p.repondre('fin');
};
const lePont = (): void => { versLieu('pont'); temoin('bs-schtupp', 'dame', 'fin'); temoin('bs-gertie', 'fete', 'noix', 'fin'); };
const versLaPlace = (x: number, y: number): void => { p.aller(x, y); expect(scene()).toBe('bs-marktplatz'); };

describe('des affiches aux fins (AU2 24 à 37)', () => {
  it('toute l’enquête, les neuf éléments, la loge, et Lena devant le Grand Temple : cinq, et pas six', () => {
    arriver(); ottokar(); wanda('accepter'); shallya(); mohren();
    p.aller(30, 24);
    surLaPlace('bs-derriere-vous');
    p.repondre('fin');
    leParc();
    versLaPlace(22, 33);
    surLaPlace('bs-le-soir');
    p.repondre('garder');
    expect(p.dialogue()).toBe('bs-la-pension-la-nuit');
    p.suivre('deux', 'suivre', 'ecouter', 'fin', 'fin');
    laNuitPasse();
    surLaPlace('bs-demain');
    p.repondre('fin');
    lesQuais();
    versLaPlace(25, 1);
    lePont(); versLaPlace(29, 1);
    temoin('bs-sabrina', 'lena', 'voir', 'accuser', 'preuves', ...PREUVES.filter((id) => id !== 'yan'), 'conclure', 'suivre', 'table', 'fin');
    expect(p.drapeau('bs-loge')).toBe(true);
    versLieu('bastion'); p.aller(16, 18);
    p.suivre('yan', 'ecouter', 'tenir', 'non', 'suite');
    p.repondre('fin');
    expect(PREUVES.filter((id) => !p.drapeau(`bs-p-${id}`))).toEqual([]);
    versLaPlace(16, 27);
    expect(p.dialogue()).toBe('bs-le-dernier-soir');
    p.suivre('fautes', 'suite', 'temple', 'attendre', 'compter', 'combattre');
    aTerre('bs-lena-place');
    p.suivre('cistre', 'bruler', 'fin');
    expect(fins()).toEqual(['bs-fin-justice']);
  });
  it('rien fait, rien vu : elle est en tournée', () => {
    arriver(); temoin('bs-ottokar', 'trakt', 'fin'); auLoup(); leSoir();
    p.suivre('rien', 'fin');
    expect(fins()).toEqual(['bs-fin-evadee']);
  });
  it('Möhren sous bonne garde : la onzième corde', () => {
    arriver(); mohren(); auLoup(); leSoir();
    p.suivre('mohren', 'suite', 'fin');
    expect(fins()).toEqual(['bs-fin-championne']);
  });
  it('la première diligence : elle a les six, et elle ne part pas', () => {
    arriver(); ottokar(); lesQuais(); versLaPlace(25, 1); versLieu('pont'); temoin('bs-schtupp', 'dame', 'fin'); versLaPlace(29, 1); laNouvelle(); auLoup(); leSoir();
    p.suivre('shallya', 'diligence');
    expect(p.dialogue()).toBe('bs-la-premiere-diligence');
    p.repondre('non');
    aTerre('bs-lena-diligence');
    expect(p.dialogue()).toBe('bs-lena-ne-part-pas');
    p.repondre('fin');
    expect(fins()).toEqual(['bs-fin-diligence']);
  });
  it('le Trio abattu à la pension : la milice la trouve assise', () => {
    arriver(); wanda('accepter'); versLieu('quais'); versLaPlace(25, 1); leSoir();
    p.suivre('garder', 'tous', 'rester', 'combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('bs-les-bateliers-s-en-vont');
    p.suivre('fin', 'suivre', 'attaquer');
    p.vaincre();
    p.suivre('fin', 'fin');
    laNuitPasse();
    p.repondre('fin');
    p.aller(30, 24);
    surLaPlace('bs-le-corps-ailleurs');
    p.suivre('fin', 'oui', 'fin');
    leSoir(); p.suivre('wanda', 'fin');
    expect(fins()).toEqual(['bs-fin-milice']);
  });
  it('le chat, la dame et le chien rattrapés un par un : il s’est retourné, et il avait un marteau', () => {
    arriver(); ottokar(); wanda('refuser');
    versLieu('parc'); p.aller(22, 29); p.suivre('enquete', 'fin');
    p.parler('bs-keller'); p.suivre('jour', 'klein'); rate('secouer'); p.suivre('miaulement', 'courir');
    p.vaincre();
    expect(p.dialogue()).toBe('bs-ingwer-est-mort');
    p.repondre('fin');
    versLaPlace(22, 33);
    versLieu('quais');
    temoin('bs-gert', 'normal', 'suivre', 'regarder', 'coincer', 'bloquer');
    p.vaincre();
    expect(p.dialogue()).toBe('bs-beatrice-est-morte');
    p.repondre('fin');
    versLaPlace(25, 1);
    laNouvelle();
    versLieu('bastion'); p.aller(16, 18);
    p.suivre('yan', 'guetter');
    expect(p.dialogue()).toBe('bs-le-chien-incante');
    p.suivre('courir');
    p.vaincre();
    expect(p.dialogue()).toBe('bs-blixa-est-morte-ici');
    p.repondre('fin');
    versLaPlace(16, 27);
    surLaPlace('bs-le-soir');
    p.repondre('dormir'); laNuitPasse(); p.repondre('fin');
    leSoir();
    p.suivre('rien', 'fin');
    expect(fins()).toEqual(['bs-fin-marteau']);
  });
});
