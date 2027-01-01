/**
 * « Troubles en double » (AU2 15 à 21) sur le paquet RÉEL : de la lettre de Lucius à chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { checkBattleOver } from '../../../src/noyau/combat/finDeCombat';
import { lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { troublesEnDoubleCampaign } from '../campagnes';

let p: ReturnType<typeof ouvrirLAventure>;
const scene = () => p.get().scene!.id;
const drapeaux = (...f: string[]) => f.filter(p.drapeau);
const fins = () => drapeaux(...['sauves', 'majordome', 'heritier', 'remplacee', 'evades', 'refus'].map((f) => `td-fin-${f}`));
const temoin = (id: string, ...r: string[]): void => { p.parler(id); p.suivre(...r); };

/** Où l'on se tient pour toucher chaque chose. */
const DEVANT = {
  'td-descendre-ouest': [3, 9], 'td-echelle': [27, 3], 'td-rayons-1': [25, 4], 'td-porte-du-bureau': [23, 9], 'td-lit-b': [26, 13], 'td-lit-1': [4, 4], 'td-couloir-1': [13, 10],
  'td-monter-ouest': [19, 28], 'td-monter-est': [42, 33], 'td-abri': [7, 12], 'td-haie-abimee': [14, 5], 'td-shallya': [30, 11], 'td-sigmar': [53, 11], 'td-chat': [49, 32], 'td-linge-1': [48, 47], 'td-etang-1': [24, 46],
  'td-autel-noir': [6, 11], 'td-trappe-ouverte': [28, 4], 'td-cheval': [29, 9],
} as const;
const toucher = (id: keyof typeof DEVANT, de = 1): void => { const [x, y] = DEVANT[id]; p.aller(x, y, undefined, 99); p.agir(id, 'regarder', de); };
/** Prend la réponse `id` avec de mauvais dés. */
const rate = (id: string): void => p.repondre(id, 99);

/** La lettre, la grille, la porte de côté, huit pistoles, le repas. */
function chezLucius(...offre: string[]): void { arriver([heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat'), heros('Trois', 3, 'apothicaire')], offre); }
function arriver(groupe: ReturnType<typeof heros>[], offre: string[] = []): void {
  p = ouvrirLAventure(troublesEnDoubleCampaign, groupe);
  p.aller(9, 10);
  expect(p.dialogue()).toBe('td-jurgen-et-la-lettre');
  p.suivre('lire', 'partir', 'fin');
  expect(scene()).toBe('td-domaine');
  expect(p.dialogue()).toBe('td-les-portes');
  p.repondre('fin');
  expect(scene()).toBe('td-etage');
  p.suivre('offre', ...offre, 'accepter', 'fin', 'merci', 'fin');
  expect(p.drapeau('td-libre')).toBe(true);
}
const enBas = (): void => { toucher('td-descendre-ouest'); p.repondre('descendre'); expect(scene()).toBe('td-domaine'); };
/** Le fond du labyrinthe, jusqu'à la manche. */
function etti(): void {
  toucher('td-haie-abimee');
  p.repondre('regarder');
  if (p.dialogue() === 'td-des-lambeaux') p.suivre('encore', 'regarder');
  expect(p.dialogue()).toBe('td-le-bras');
  p.repondre('fin');
}
/** L'invitation, puis la table de Hellin. */
function leDiner(): void { p.aller(30, 36, undefined, 99); expect(p.dialogue()).toBe('td-l-invitation'); p.repondre('diner'); expect(p.dialogue()).toBe('td-a-table'); }
/** Du fromage à la nuit, puis au matin, sans descendre. */
function laNuit(): void {
  expect(scene()).toBe('td-etage');
  p.suivre('vrai', 'coucher', 'fin');
}
/** Le matin, la chambre, les ordres de Hellin, l'aveu de Lucius. */
function onCherche(...chambre: string[]): void {
  p.suivre('aller', ...chambre, 'insister', 'fin');
  expect(p.drapeau('td-cherche')).toBe(true);
}
/** Le compte rendu, dans la grande salle. */
function leProces(): void {
  enBas();
  p.aller(30, 32, undefined, 99);
  p.suivre('fin');
  temoin('td-hellin-b', 'rendre', 'repondre');
  expect(p.dialogue()).toBe('td-le-proces');
}

afterEach(() => { vi.restoreAllMocks(); });

/** L'ennemi `id` à la moitié de ses Blessures : le combat s'arrête là. */
function moitie(id: string): void {
  const battle = p.get().battle!;
  p.banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === id ? { ...c, wounds: { ...c.wounds, current: 3 } } : c)) } } as never);
  checkBattleOver(p.banc.getState, p.banc.setState);
  lancerLeRoundDu(p.banc);
  p.get().fenetreFermer('victoire');
}

describe('de la lettre aux fins (AU2 15 à 21)', () => {
  it('Etti, le campement, le gloussement, la course et la grâce : tout le monde se remet à dormir', () => {
    chezLucius('marchander', 'fin', 'observer', 'fin');
    enBas();
    temoin('td-valet', 'ragot', 'etti', 'fin');
    temoin('td-garde-g', 'ragot', 'fin');
    temoin('td-palefrenier-g', 'ragot', 'fin');
    p.aller(6, 14);
    p.repondre('fouiller');
    p.suivre('fin');
    p.aller(30, 17, undefined, 99);
    p.repondre('fin');
    etti();
    leDiner();
    p.suivre('plaire', 'fin', 'boire', 'observer', 'fin', 'fin');
    laNuit();
    p.suivre('veiller', 'voix', 'fin', 'courir');
    expect(p.dialogue()).toBe('td-faux-dietgar');
    p.suivre('scruter', 'fin');
    onCherche('fouiller', 'dater', 'fin', 'regarder', 'savoir', 'fin');
    leProces();
    p.suivre('bonnet', 'fin', 'lucius', 'fin', 'incidents', 'fin', 'bras', 'fin', 'verdict', 'fin');
    p.repondre('semer');
    p.aller(30, 21);
    expect(p.dialogue()).toBe('td-elle-fait-signe');
    p.suivre('fin', 'ensemble');
    expect(p.dialogue()).toBe('td-deux-dietgar');
    p.repondre('haricots');
    p.suivre('comprendre', 'grimper');
    moitie('td-faux-e');
    expect(p.dialogue()).toBe('td-lucius-a-terre');
    p.suivre('preuve', 'croire', 'fin', 'combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('td-supplier');
    p.suivre('seul', 'epargner', 'fin');
    expect(p.dialogue()).toBe('td-tout-raconter');
    p.suivre('fin', 'epargne', 'fin', 'fin', 'non', 'fin', 'fin');
    expect(fins()).toEqual(['td-fin-sauves']);
    expect(p.px()).toEqual([155, 155, 155]);
  });
  it('Brunhilde accusée au dîner, et Dietgar trop tard : il manque un couvert', () => {
    chezLucius();
    enBas();
    temoin('td-valet', 'ragot', 'etti', 'fin');
    p.aller(30, 17, undefined, 99);
    p.repondre('fin');
    etti();
    leDiner();
    p.suivre('manger', 'attention', 'accuser', 'suite', 'fin');
    rate('ensemble'); rate('separer'); rate('ensemble');
    expect(p.dialogue()).toBe('td-le-corps');
    rate('fin');
    expect(p.dialogue()).toBe('td-il-s-echappe');
    p.repondre('fin');
    expect(p.dialogue()).toBe('td-devant-la-porte');
    p.suivre('dire', 'enfoncer');
    expect(p.dialogue()).toBe('td-le-bureau-ouvert');
    p.repondre('combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('td-tout-raconter');
    p.repondre('fin');
    p.suivre('fin', 'non', 'fin', 'fin');
    expect(fins()).toEqual(['td-fin-majordome']);
  });
  it('confinés, délivrés, le vrai Dietgar frappé, Hellin sauvée, et Josef qui revient pour sa dague', () => {
    chezLucius();
    enBas();
    leDiner();
    p.suivre('manger', 'attention', 'manger', 'fin', 'beau', 'coucher', 'fin', 'dormir', 'rester');
    onCherche('rester', 'laisser', 'fin');
    toucher('td-echelle');
    p.repondre('monter');
    p.repondre('fin');
    toucher('td-autel-noir');
    p.suivre('dague', 'garder', 'fin');
    toucher('td-trappe-ouverte');
    p.repondre('descendre');
    leProces();
    p.repondre('autel', 97);
    p.suivre('fin', 'verdict');
    expect(p.dialogue()).toBe('td-verdict-confines');
    p.repondre('fin');
    expect(p.dialogue()).toBe('td-enfermes');
    p.suivre('quoi', 'fin');
    expect(p.dialogue()).toBe('td-ronces-1');
    p.suivre('separer');
    if (p.dialogue()?.startsWith('td-ronces')) p.repondre('ensemble');
    if (p.dialogue()?.startsWith('td-ronces')) p.repondre('ensemble');
    p.suivre('gauche', 'fin');
    p.repondre('courir', 99);
    expect(p.dialogue()).toBeUndefined();
    p.aller(30, 14);
    expect(p.dialogue()).toBe('td-il-s-echappe');
    p.suivre('fin', 'combattre');
    p.vaincre();
    p.suivre('enfoncer', 'combattre');
    p.vaincre();
    p.suivre('fin', 'fin', 'mentir', 'fin', 'fin');
    expect(scene()).toBe('td-auberge');
    expect(p.dialogue()).toBe('td-josef-revient');
    p.repondre('combattre');
    moitie('td-josef');
    p.repondre('fin');
    expect(fins()).toEqual(['td-fin-majordome']);
    expect(p.get().party.some((h) => h.items?.some((i) => i.trappingId === 'lame-sans-nom'))).toBe(true);
  });
  it('consignés, trop tard au bureau, et on la croit : Madame va très bien', () => {
    chezLucius();
    enBas();
    leDiner();
    p.suivre('manger', 'attention', 'manger', 'fin', 'beau', 'coucher', 'fin', 'dormir', 'rester');
    onCherche('rester', 'laisser', 'fin');
    leProces();
    rate('lucius');
    p.suivre('fin', 'verdict');
    expect(p.dialogue()).toBe('td-verdict-consignes');
    p.suivre('fin', 'quoi', 'fin');
    rate('separer'); rate('separer'); rate('separer');
    rate('fin');
    p.repondre('fin');
    p.repondre('dire', 99);
    p.vaincre();
    expect(p.dialogue()).toBe('td-la-serrure');
    rate('enfoncer');
    expect(p.dialogue()).toBe('td-tout-va-bien');
    p.suivre('partir', 'fin');
    expect(fins()).toEqual(['td-fin-remplacee']);
  });
  it('trop tard au bureau, elle sourit : Lucius hérite', () => {
    chezLucius();
    enBas();
    temoin('td-valet', 'ragot', 'etti', 'fin');
    p.aller(30, 17, undefined, 99);
    p.repondre('fin');
    etti();
    leDiner();
    p.suivre('manger', 'attention', 'accuser', 'suite', 'fin');
    rate('ensemble'); rate('ensemble'); rate('ensemble'); rate('fin');
    p.suivre('fin', 'dire');
    rate('enfoncer');
    p.suivre('savoir', 'combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('td-tout-raconter');
    p.suivre('fin', 'fin', 'non', 'fin', 'fin');
    expect(fins()).toEqual(['td-fin-heritier']);
  });
  it('Hellin les croit : Josef à la galerie, son pouce, et une lanterne', () => {
    // Reposés, et l'un d'eux a l'œil : de quoi remarquer Josef Specht.
    const vigie = heros('Un', 1, 'voleur');
    arriver([{ ...vigie, skills: [...vigie.skills.filter((s) => s.id !== 'perception'), { id: 'perception', characteristic: 'initiative', advances: 60 }] }, heros('Deux', 2, 'soldat'), heros('Trois', 3, 'apothicaire')]);
    enBas();
    temoin('td-valet', 'ragot', 'etti', 'fin');
    leDiner();
    p.suivre('manger', 'attention', 'manger', 'fin', 'beau', 'coucher', 'fin');
    rate('dormir');
    p.repondre('fin');
    onCherche('fouiller', 'dater', 'fin', 'laisser', 'fin');
    p.aller(8, 9);
    expect(p.dialogue()).toBe('td-josef-passe');
    p.suivre('empecher', 'fin');
    enBas();
    p.aller(30, 32, undefined, 99);
    p.suivre('surveiller', 'fin', 'suivre', 'fin');
    temoin('td-dietgar-b', 'fin');
    temoin('td-hellin-b', 'rendre', 'josef', 'fin', 'bonnet', 'fin', 'josef', 'fin', 'lucius', 'fin', 'incidents', 'fin', 'verdict');
    expect(p.dialogue()).toBe('td-verdict-crus');
    p.suivre('fin', 'fin');
    p.aller(30, 45);
    expect(p.dialogue()).toBe('td-lucius-accourt');
    p.suivre('fin', 'ensemble', 'juron', 'comprendre', 'grimper');
    expect(p.get().battle).toBeTruthy();
  });
  it('pas de rimes', () => {
    p = ouvrirLAventure(troublesEnDoubleCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
    p.aller(9, 10);
    p.suivre('lire', 'refuser', 'fin');
    expect(fins()).toEqual(['td-fin-refus']);
  });
  it('les gardes par terre : un avis de recherche', () => {
    chezLucius();
    enBas();
    leDiner();
    p.suivre('manger', 'attention', 'manger', 'fin', 'beau', 'coucher', 'fin', 'dormir', 'rester');
    onCherche('rester', 'laisser', 'fin');
    leProces();
    p.repondre('combattre');
    p.vaincre();
    p.repondre('fin');
    expect(fins()).toEqual(['td-fin-evades']);
  });
  it('le grenier, la dague et l’autel renversé', () => {
    chezLucius();
    enBas();
    leDiner();
    p.suivre('manger', 'attention', 'manger', 'fin', 'beau', 'coucher', 'fin', 'dormir', 'rester');
    onCherche('rester', 'laisser', 'fin');
    toucher('td-echelle');
    p.repondre('monter');
    expect(p.dialogue()).toBe('td-sous-les-tuiles');
    p.suivre('traces', 'fin');
    toucher('td-autel-noir');
    p.repondre('dieu');
    toucher('td-autel-noir');
    p.suivre('pouces', 'fin', 'dague', 'garder', 'detruire', 'fin');
    expect(drapeaux('td-lame', 'td-autel', 'td-autel-detruit')).toHaveLength(3);
    toucher('td-trappe-ouverte');
    p.repondre('descendre');
    expect(scene()).toBe('td-etage');
  });
});
