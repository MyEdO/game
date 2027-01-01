/**
 * « L'enfer déferle sur Hallt » (EDSH 05 à EDSH 09) sur le paquet RÉEL : de la grand-route au lendemain de Hexensnacht, par chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { checkBattleOver } from '../../../src/noyau/combat/finDeCombat';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { lEnferDeferleSurHalltCampaign } from '../campagnes';

let p: ReturnType<typeof ouvrirLAventure>;
const scene = () => p.get().scene!.id;
const fins = () => ['eds-fin-cavalier', 'eds-fin-livre', 'eds-fin-seuls', 'eds-fin-perdue'].filter(p.drapeau);

/** Où l'on se tient pour toucher chaque chose. */
const DEVANT = {
  'eds-corps-goswin': [30, 7], 'eds-souche-foret': [13, 18],
  'eds-lit-3': [14, 23, 1], 'eds-corps-markolf': [24, 32], 'eds-statue-magnus': [24, 8], 'eds-ute-tombe': [42, 9], 'eds-chasseur-tombe': [49, 9], 'eds-sacs-2': [11, 9],
  'eds-lit-mauss': [23, 10], 'eds-tapisserie': [16, 9],
  'eds-cadenas': [20, 16], 'eds-meules': [20, 11], 'eds-la-trappe': [22, 13],
  'eds-echelle': [4, 12], 'eds-marmite': [16, 16], 'eds-tetes-etagere': [27, 8],
} as const;
const toucher = (id: keyof typeof DEVANT, action = 'regarder'): void => { const [x, y, z] = DEVANT[id] as readonly [number, number, number?]; p.aller(x, y, z); p.agir(id, action); };

/** Sur la route, jusqu'au cavalier. */
function versLAttaque(): void {
  p = ouvrirLAventure(lEnferDeferleSurHalltCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  p.aller(16, 13);
  p.suivre('pourquoi', 'qui', 'tuer', 'presenter', 'lunes', 'attaque', 'chute');
  expect(p.dialogue()).toBe('eds-sur-la-route');
}
/** De la route à la salle de l'auberge, par la porte de la ville. */
function versLAuberge(...accueil: string[]): void {
  p.aller(41, 12);
  p.repondre('entrer');
  expect(scene()).toBe('eds-hallt');
  p.aller(30, 44);
  p.suivre(...accueil, 'cloche', 'huit', 'cavalier', 'suivre', 'fin', 'fin');
}
/** Le soir au Crapaud tranquille, puis le lit. */
function auLit(): void {
  p.parler('eds-buveur');
  p.suivre('tournee', 'remede', 'victimes', 'markolf', 'fin');
  expect(p.drapeau('eds-tablee')).toBe(true);
  p.parler('eds-markolf');
  p.suivre('bague', 'biere', 'retour', 'cavalier', 'mentir', 'retour', 'fin', 'question', 'dire', 'fin');
  toucher('eds-lit-3', 'dormir');
}
/** Au matin, la ville et ses secrets, jusqu'au carnet d'Ute. */
function laVille(): void {
  p.repondre('fin');
  p.aller(30, 21);
  p.suivre('couronnes', 'fin');
  p.parler('eds-lothar');
  p.suivre('ute', 'forgeron', 'presser', 'fin');
  toucher('eds-statue-magnus');
  p.suivre('chercher', 'forcer', 'suite', 'fin');
  expect([p.drapeau('eds-ute'), p.drapeau('eds-ferme-connue')]).toEqual([true, true]);
}
const partir = (ou: string): void => { p.aller(30, 48); p.repondre(ou); };
/** La ferme Mauss, son piège, et ce qu'Anselm portait. */
function laFerme(...issue: string[]): void {
  partir('ferme');
  p.aller(20, 26);
  p.suivre('champs', 'fin');
  p.aller(17, 12);
  toucher('eds-lit-mauss');
  p.suivre('chercher', p.drapeau('eds-carnet-markolf') ? 'lire' : 'ranger');
  if (p.dialogue() === 'eds-carnet-dechiffre') p.repondre('fin');
  p.aller(17, 14);
  expect(p.dialogue()).toBe('eds-porte-barree');
  p.suivre(...issue);
  p.vaincre();
  p.suivre('fouiller', ...(p.drapeau('eds-dechiffre') ? ['partir'] : ['lire', 'fin']));
  if (p.dialogue() !== 'eds-retour') p.aller(20, 30);
  p.repondre('rentrer');
  expect([scene(), p.drapeau('eds-dechiffre')]).toEqual(['eds-hallt', true]);
}
/** Le moulin de jour : la trappe, les potions, les quatre têtes. */
function sousLeMoulin(): void {
  partir('moulin');
  p.aller(20, 27);
  p.repondre('fin');
  toucher('eds-cadenas');
  p.repondre('pied');
  toucher('eds-meules');
  p.suivre('chercher', 'fin');
  toucher('eds-la-trappe', 'descendre');
  expect(scene()).toBe('eds-sanctuaire');
  p.repondre('fin');
  toucher('eds-marmite');
  p.suivre('vider');
  toucher('eds-tetes-etagere');
  p.suivre('blonde', 'suivante', 'sans-nez', 'suivante', 'sans-oreilles', 'suivante', 'friedwart', 'suivante', 'choeur', 'fin');
  toucher('eds-tetes-etagere');
  p.suivre('prendre', 'fin');
  toucher('eds-echelle');
  p.repondre('monter');
  p.aller(20, 33);
  p.repondre('descendre');
}
/** `n` Rounds passent, sans que personne ne tombe. */
const passer = (n: number): void => { for (let i = 0; i < n; i++) { franchirLeRound(p.banc, []); lancerLeRoundDu(p.banc); } };
/** La nuit vient ; on part tôt, ou trop tard. */
function laNuit(quand: 'avant' | 'attendre', ...suite: string[]): void {
  p.parler('eds-gerwine');
  p.suivre('soir', 'attendre', quand, ...suite);
}

afterEach(() => { vi.restoreAllMocks(); });

describe('la grand-route (EDSH 05)', () => {
  it('personne ne s’interpose : Goswin est mort, et son corps entre en ville avec le groupe', () => {
    versLAttaque();
    p.suivre('cacher', 'fin');
    toucher('eds-corps-goswin');
    p.suivre('fouiller', 'porter');
    toucher('eds-souche-foret');
    p.repondre('dormir', 99);
    p.repondre('combattre');
    p.vaincre();
    versLAuberge('corps');
    expect([p.drapeau('eds-goswin-mort'), p.drapeau('eds-recus'), p.drapeau('eds-capture')]).toEqual([true, true, false]);
  });
});

describe('la nuit de l’auberge et l’enquête (EDSH 06 à EDSH 08)', () => {
  it('Goswin et Markolf sauvés, le culte démasqué, les potions vidées : on boit à la santé du groupe', () => {
    versLAttaque();
    p.suivre('barrer', 'comprendre', 'refuser');
    p.vaincre();
    p.repondre('fin');
    versLAuberge('sauf');
    auLit();
    p.suivre('couloir', 'goswin', 'barrer');
    p.vaincre();
    p.suivre('calmer', 'porte', 'laisser');
    expect([p.drapeau('eds-markolf-sauf'), p.drapeau('eds-capture')]).toEqual([true, true]);
    laVille();
    p.parler('eds-ewald');
    p.suivre('main', 'fin');
    laFerme('cote', 'qui');
    p.parler('eds-bertille');
    p.suivre('oeil', 'ewald', 'fin');
    sousLeMoulin();
    p.parler('eds-bertille');
    p.suivre('mandat', 'fin');
    laNuit('avant', 'aller');
    p.aller(20, 27);
    p.suivre('approcher', 'parler', 'porte', 'descendre');
    p.aller(5, 11);
    p.suivre('attendre', 'combattre');
    p.vaincre();
    p.suivre('tonneaux', 'retour', 'monter');
    expect(fins()).toEqual(['eds-fin-seuls']);
  });
});

describe('la nuit des sorcières (EDSH 09)', () => {
  /** Jusqu'au soir : Markolf est mort, son carnet est pris, la foule n'a pas attendu. */
  function jusquAuSoir(): void {
    versLAttaque();
    p.suivre('courir', 'ruser', 'fin');
    versLAuberge('sauf');
    auLit();
    p.suivre('attendre', 'couloir', 'parler', 'qui', 'laisser', 'fin');
    toucher('eds-corps-markolf');
    p.suivre('carnet', 'milice', 'dire', 'coucher');
    laVille();
  }

  it('trop tard, mais avec le cavalier : la bête naît, le moulin lui tombe dessus, et Friedwart s’en va avec sa tête', () => {
    jusquAuSoir();
    laFerme('devant', 'combattre');
    p.parler('eds-diomira');
    p.suivre('main', 'fin');
    p.parler('eds-bertille');
    p.repondre('oeil');
    p.repondre('diomira', 99);
    p.repondre('fin');
    expect(p.drapeau('eds-emeute')).toBe(true);
    sousLeMoulin();
    laNuit('attendre', 'monter', 'aller');
    p.aller(20, 27);
    p.suivre('monter', 'allie', 'entrer', 'combattre');
    p.vaincre();
    p.repondre('descendre');
    p.aller(5, 11);
    p.repondre('surpris');
    p.vaincre();
    p.suivre('cavalier', 'tete', 'partir', 'hache', 'fin');
    expect(fins()).toEqual(['eds-fin-cavalier']);
  });

  it('on le livre à la justice, une fois la bête abattue sous les poutres', () => {
    jusquAuSoir();
    partir('moulin');
    p.aller(20, 27);
    p.repondre('fin');
    toucher('eds-cadenas');
    p.repondre('pied');
    toucher('eds-meules');
    p.suivre('chercher', 'fin');
    toucher('eds-la-trappe', 'descendre');
    p.repondre('fin');
    toucher('eds-tetes-etagere');
    p.suivre('blonde', 'suivante', 'sans-nez', 'suivante', 'sans-oreilles', 'suivante', 'friedwart', 'suivante', 'choeur', 'fin');
    toucher('eds-echelle');
    p.repondre('monter');
    p.aller(20, 33);
    p.repondre('descendre');
    laNuit('attendre', 'monter', 'aller');
    p.aller(20, 27);
    p.suivre('monter', 'allie', 'entrer', 'combattre');
    p.vaincre();
    p.repondre('descendre');
    p.aller(5, 11);
    p.suivre('moulin', 'poutre');
    p.vaincre();
    p.suivre('cavalier', 'livrer', 'fin');
    expect(fins()).toEqual(['eds-fin-livre']);
  });

  it('le cavalier abattu devant le moulin, la bête combattue sans lui', () => {
    jusquAuSoir();
    laNuit('attendre', 'monter', 'aller');
    p.aller(20, 27);
    p.suivre('monter', 'attaquer');
    p.vaincre();
    p.suivre('prendre', 'combattre');
    p.vaincre();
    p.repondre('descendre');
    p.aller(5, 11);
    p.repondre('combattre');
    p.vaincre();
    p.repondre('monter');
    expect(fins()).toEqual(['eds-fin-seuls']);
  });

  it('les volets fermés, Hallt est perdue', () => {
    jusquAuSoir();
    laNuit('attendre', 'barricader', 'tenir');
    p.vaincre();
    p.repondre('fin');
    expect(fins()).toEqual(['eds-fin-perdue']);
  });

  /** La descente de nuit, le guetteur de la porte abattu. */
  function descendreALaNuit(): void {
    jusquAuSoir();
    laFerme('devant', 'combattre');
    laNuit('avant', 'aller');
    p.aller(20, 27);
    p.suivre('approcher', 'combattre');
    p.vaincre();
    p.repondre('descendre');
    expect(p.dialogue()).toBe('eds-le-rituel');
  }
  function abattreLeCulte(): void {
    const battle = p.get().battle!;
    p.banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.camp === 'ennemis' ? { ...c, dead: true } : c)) } });
    checkBattleOver(p.banc.getState, p.banc.setState);
    lancerLeRoundDu(p.banc);
    expect(p.get().battle!.over?.groupe).toBe('victoire');
    p.get().fenetreFermer('victoire');
  }
  const presents = () => Object.fromEntries(p.get().battle!.combatants.filter((c) => c.id.startsWith('eds-')).map((c) => [c.id.replace('-sanctuaire', ''), c.camp]));

  it('le rituel interrompu : le cavalier arrive au troisième round, et la bête naît de ceux qui ont bu au cinquième', () => {
    descendreALaNuit();
    p.repondre('interrompre');
    expect(presents()).toEqual({ 'eds-elva': 'ennemis', 'eds-ewald': 'ennemis', 'eds-linde': 'ennemis' });
    passer(3);
    expect(presents()['eds-cavalier']).toBe('groupe');
    passer(2);
    abattreLeCulte();
    expect(p.dialogue()).toBe('eds-ils-avaient-bu');
    p.repondre('combattre');
    expect(presents()).toEqual({ 'eds-rejeton': 'ennemis', 'eds-cavalier': 'groupe' });
    p.vaincre();
    expect(p.dialogue()).toBe('eds-le-jour');
  });

  it('le rituel interrompu à temps : aucune bête ne naît', () => {
    descendreALaNuit();
    p.repondre('interrompre');
    passer(2);
    abattreLeCulte();
    expect([p.dialogue(), p.drapeau('eds-rejeton-ne')]).toEqual(['eds-le-jour', false]);
  });

  it('le carnet lu à voix haute : la préfète reste seule', () => {
    descendreALaNuit();
    p.suivre('lire', 'combattre');
    expect(presents()).toEqual({ 'eds-elva': 'ennemis' });
    p.vaincre();
    expect(p.dialogue()).toBe('eds-le-jour');
  });
});
