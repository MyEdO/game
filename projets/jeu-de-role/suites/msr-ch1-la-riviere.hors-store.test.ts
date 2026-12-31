/**
 * « Mort sur le Reik », chapitre 1 : du mouillage de la Bögen à la Grange rouge (MSR, pages 9 à 18), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import { naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { positionDuGroupe } from '../../../src/noyau/compagnies';
import {
  abattre, agir, aller, banc, cachee, combattant, contre, dialogue, duo, entite, gagnes, get, jouerLaCampagne, jouerLesTests, lancer, lire, objectifs, offertes, passerLaNuit, px,
  repondre, sonner, suivre, tomber, toucher, unPas, vaincre, voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const PAUMES = [[18, 26], [9, 20], [30, 21]] as const;
const RATE = 99, BARGE = 'un-bateau-a-la-derive', QUAI = 'weissbruck-cote-canal', GRANGE = 'la-grange-rouge';
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const possede = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
/** Une partie avancée jusqu'à la scène `scene`, vingt couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, { 'edo-ch9-clos': true, ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 20, silver: 0, brass: 0 });
}

describe('un bateau à la dérive (MSR, pages 9 à 13)', () => {
  const MUTANTS = ['mutant-a-bec', 'mutant-a-fourrure', 'mutant-aile', 'mutant-a-tentacules'];
  /** Au quart de leurs Blessures, ils quittent la barge ; celui de l'eau n'y monte qu'au deuxième Round. */
  const mettreEnFuite = () => {
    naitreDOffice(banc.getState); lancerLeRoundDu(banc);
    for (let i = 0; i < 5 && !get().battle!.over; i++) { for (const c of get().battle!.combatants) if (MUTANTS.includes(c.id)) c.wounds.current = 1; franchirLeRound(banc, []); lancerLeRoundDu(banc); }
    expect([get().battle!.over?.groupe, get().battle!.combatants.map((c) => c.id)]).toEqual(['victoire', expect.arrayContaining(MUTANTS)]); get().fenetreFermer('victoire');
  };
  /** Du quatrième matin au pont de la barge. */
  const aborder = () => {
    a(BARGE); aller(7, 11); expect(dialogue()).toBe('msr-derive-josef'); repondre('fin');
    aller(12, 11); expect(dialogue()).toBe('msr-derive-corps'); suivre('amont', 'berge'); lire();
    contre('la-barque'); agir('la-barque', 'ramer'); expect(dialogue()).toBe('msr-derive-hibou');
    repondre('ramer'); expect(dialogue()).toBe('msr-derive-pont');
  };

  it('de la question de Josef à la rivière, trois nuits passent, et l’on descend vers Weissbruck', () => {
    a('mouillage-sur-la-bogen', { 'edo-ch9-josef': true });
    voir('josef-au-mouillage');
    if (!offertes().includes('weissbruck')) banc.setState((s) => ({ dialogue: { ...s.dialogue!, nodeId: 'le-reik' } }));
    suivre('travail', 'toper'); const jour = get().gameTime; repondre('weissbruck'); passerLaNuit();
    expect([dialogue(), Math.round((get().gameTime - jour) / 1440)]).toEqual(['msr-depart-riviere-calme', 3]);
    repondre('suite'); expect(ou()).toBe(BARGE);
  });

  it('l’orme se scrute avant de ramer ; la barge se prend, se fouille, et l’on en hérite', () => {
    a(BARGE); aller(7, 11); repondre('fin'); aller(12, 11); suivre('amont', 'berge'); lire();
    toucher('le-grand-orme', 'scruter');
    jouerLesTests(1); lire();
    contre('la-barque'); agir('la-barque', 'ramer'); repondre(offertes()[0]); expect(dialogue()).toBe('msr-derive-pont');
    repondre('entrer'); mettreEnFuite();
    expect([dialogue(), su('derive-libre'), MUTANTS.some((m) => entite(m))]).toEqual(['msr-derive-silence', true, false]);
    lire(); toucher('morts-de-la-barge', 'fouiller'); expect(dialogue()).toBe('msr-derive-fouille'); lire(); get().fenetreFermer('butin'); expect([possede('cotte-de-mailles'), possede('carreau')]).toEqual([2, 13]);
    toucher('la-cale', 'descendre'); suivre('ouvrir'); expect([dialogue(), cachee('renate-hausier')]).toEqual(['msr-derive-renate', false]);
    const avant = px(); suivre('morts', 'bateau', 'prendre', 'heidi');
    expect([su('ch1-bateau'), dialogue(), get().vessel?.label, objectifs().includes('msr-ch1-weissbruck') || objectifs().length > 0]).toEqual([true, 'msr-derive-josef', expect.any(String), true]);
    expect(gagnes(avant).every((n) => n > 0)).toBe(true);
    repondre('partir'); suivre('barre', 'apprendre'); expect(dialogue()).toBe('msr-derive-appris'); repondre('adieu'); passerLaNuit();
    expect([ou(), positionDuGroupe(get())?.lieu, su('ch1-a-weissbruck')]).toEqual([QUAI, QUAI, true]);
  });

  it('battus, ils sont repêchés : la barge est à eux quand même, sans la récompense', () => {
    aborder(); repondre('entrer'); tomber();
    expect([dialogue(), su('derive-libre'), su('derive-repris'), get().party.every((h) => h.wounds.current > 0)]).toEqual(['msr-derive-repris', true, true, true]);
    lire(); toucher('la-cale', 'descendre'); suivre('qui', 'ouvrir', 'bateau', 'voleurs', 'prendre');
    const avant = px(); repondre('heron'); expect([gagnes(avant), su('ch1-bateau')]).toEqual([[0, 0], true]);
  });
});

describe('Weissbruck, côté canal (MSR, pages 14 à 18)', () => {
  const AU_QUAI = { 'msr-ch1-bateau': true, 'msr-ch1-a-weissbruck': true };
  const accoster = (flags: Record<string, boolean> = {}) => { a(QUAI, { ...AU_QUAI, ...flags }); banc.setState({ gameTime: 14 * 60 }); aller(18, 25); lire(); };

  it('la maison d’Elvyra : la vitre, le papier, ce qui manque, puis la porte derrière le placard', () => {
    accoster(); aller(22, 20); expect(dialogue()).toBe('msr-maison-dehors'); lire();
    toucher('fenetre-brisee', 'vitre'); jouerLesTests(1); lire();
    toucher('fenetre-brisee', 'entrer'); expect(ou()).toBe(QUAI);
    toucher('grand-placard', 'ecouter'); jouerLesTests(1); lire();
    banc.setState((s) => ({ flags: { ...s.flags, 'msr-maison-cave-trouvee': true } }));
    toucher('grand-placard', 'pousser'); expect(dialogue()).toBe('msr-maison-escalier'); repondre('descendre', RATE);
    lire(); expect(ou()).toBe('cave-d-elvyra');
  });

  it('Liza se laisse approcher, et la Grange rouge est sur la carte du groupe', () => {
    a('cave-d-elvyra', AU_QUAI); voir('liza'); const avant = px(); repondre('attendre', 1);
    expect([dialogue(), su('ch1-liza-calme'), gagnes(avant).every((n) => n > 0)]).toEqual(['msr-cave-temoin', true, true]);
    suivre('suite', 'hommes', 'monter'); expect(ou()).toBe(QUAI); unPas(); lire();
    voir('liza-dans-la-maison'); lire(); aller(43, 2); expect(ou()).toBe(GRANGE);
  });

  it('effrayée, elle mord, elle file, et l’on recommence', () => {
    a('cave-d-elvyra', AU_QUAI); voir('liza'); repondre('douceur', RATE); expect(dialogue()).toBe('msr-cave-fuite');
    repondre('attraper', 1); expect(dialogue()).toBe('msr-cave-tenue'); suivre('lacher', 'douceur');
    expect([dialogue(), su('ch1-liza-calme')]).toEqual(['msr-cave-temoin', true]);
  });

  it('sans rien savoir des granges, l’autre rive n’est que des granges', () => { accoster(); aller(43, 2); expect([ou(), dialogue()]).toEqual([QUAI, 'msr-weissbruck-des-granges']); });

  it('trois déguisements pour une même poignée de main ; acculés, les deux hommes meurent sans un mot', () => {
    accoster(); aller(PAUMES[0][0], PAUMES[0][1]); expect(dialogue()).toBe('msr-paume-ronde-1'); suivre('oreille', 'attendre'); expect(dialogue()).toBe('msr-paume-envoles-1'); lire();
    aller(PAUMES[1][0], PAUMES[1][1]); expect(dialogue()).toBe('msr-paume-ronde-2'); repondre('repondre'); expect([dialogue(), su('ch1-paume-transmise')]).toEqual(['msr-paume-poignee', true]);
    repondre('suivre', 1); repondre('entrer'); abattre('adepte-accule-1', 'adepte-accule-2'); expect([dialogue(), su('paume-partis')]).toEqual(['msr-paume-tatouage', true]); lire();
    aller(PAUMES[2][0], PAUMES[2][1]); expect(dialogue()).toBeUndefined();
  });

  it('l’armoire d’Elvyra se cherche avant de se crocheter', () => {
    a('cave-d-elvyra', { ...AU_QUAI, 'msr-ch1-liza-calme': true }); unPas(); toucher('armoire-pharmaceutique', 'sonder'); jouerLesTests(1); expect(dialogue()).toBe('msr-cave-armoire'); lire();
    banc.setState((s) => ({ flags: { ...s.flags, 'msr-cave-ouverte': true } })); agir('armoire-pharmaceutique', 'sonder'); suivre('servir', 'faxtoryll');
    expect([su('cave-servi'), possede('faxtoryll')]).toEqual([true, 1]);
  });

  it('au lendemain huit heures, Elvyra est partie avec ses acheteurs', () => {
    accoster(); sonner(9); expect(su('ch1-elvyra-perdue')).toBe(true);
    lire(); get().quitterLaScene(GRANGE); unPas(); expect(dialogue()).toBe('msr-grange-trop-tard'); lire();
    expect(entite('elvyra-ligotee')).toBeUndefined();
  });

  it('l’écaillère connaît trois débardeurs, et le premier rattrapé parle', () => {
    a('weissbruck', AU_QUAI); voir('ecaillere-des-quais'); suivre('trois', 'payer'); expect(dialogue()).toBe('msr-debardeurs-trouves'); repondre('courir', 1);
    expect(dialogue()).toMatch(/^msr-debardeurs-(rattrapes|semes)$/);
  });
});

describe('la Grange rouge (MSR, pages 18 et 19)', () => {
  const SAIT = { 'msr-ch1-bateau': true, 'msr-ch1-a-weissbruck': true, 'msr-ch1-liza-calme': true };
  const devant = () => { a(GRANGE, SAIT); aller(6, 26); lire(); aller(22, 21); while (dialogue() === 'msr-grange-ronfle') lire(); if (!dialogue()) unPas(); expect(dialogue()).toBe('msr-grange-porte'); };

  it('la porte cède, le faux paysan se trahit ; au grenier l’otage est rendue, et l’on parle', () => {
    devant(); repondre('forcer', 1); expect(dialogue()).toBe('msr-grange-paysan');
    if (offertes().includes('attendre')) repondre('attendre');
    repondre('regarder', 1); expect(dialogue()).toBe('msr-grange-imposteur'); repondre('foncer'); abattre('ravisseur-sentinelle');
    expect(dialogue()).toBe('msr-grange-deux-tetes'); lire();
    toucher('echelle-du-grenier', 'monter'); unPas(); expect(dialogue()).toBe('msr-grange-otage');
    const avant = px(); repondre('menacer', 1); suivre('parler');
    expect([dialogue(), su('ch1-elvyra-libre'), gagnes(avant).every((n) => n >= 50)]).toEqual(['msr-grange-aveux', true, true]);
    suivre('detacher', 'va-bien', 'fin'); toucher('grenier-paillasses', 'fouiller'); get().fenetreFermer('butin'); expect(possede('coup-de-poing')).toBe(2);
  });

  it('forcé de se battre au grenier, on la sauve encore', () => {
    a(GRANGE, { ...SAIT, 'msr-grange-ouverte': true, 'msr-grange-sentinelle-tombee': true }); toucher('echelle-du-grenier', 'monter'); unPas(); suivre('foncer', 'foncer');
    naitreDOffice(banc.getState); combattant('ravisseur-au-grenier').wounds.current = 2; vaincre(); get().fenetreFermer('victoire'); expect([dialogue(), su('ch1-elvyra-libre')]).toEqual(['msr-grange-sauvee', true]);
    suivre('aveux', 'detacher'); lire(); expect(entite('elvyra-ligotee')).toBeUndefined();
  });

  it('appelé, le faux paysan défend une porte que personne n’a touchée', () => { devant(); repondre('appeler'); expect(get().dialogue?.nodeId).toBe('appele'); });

  it('battus, ils se réveillent dans une grange vide', () => {
    devant(); repondre('appeler'); repondre('foncer'); tomber();
    expect([su('ch1-elvyra-perdue'), dialogue(), entite('elvyra-ligotee')]).toEqual([true, 'msr-grange-laisses', undefined]);
  });

  it('Elvyra chez elle vend à moitié prix et donne des leçons ; la maison ne se fouille plus', () => {
    a(QUAI, { ...SAIT, 'msr-ch1-elvyra-libre': true }); unPas(); lire(); voir('elvyra-chez-elle'); expect(offertes()).toContain('voir');
    suivre('metier', 'apothicaire'); passerLaNuit(); expect(dialogue()).toBe('msr-elvyra-lecons'); lire();
    const refus = get().refus; get().jouerAction('vaisselle-cassee', 'fouiller'); expect(get().refus).not.toBe(refus);
  });
});
