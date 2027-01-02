/**
 * « Mort sur le Reik », chapitre 2 : la tour à signaux, l'observatoire de Dagmar et Kemperbad (MSR, pages 27 à 38), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import { naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import {
  resteDeBlessures,
  abattre,
  agir,
  aller,
  apprend,
  banc,
  combattant,
  contre,
  depuis,
  derniere,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
  naviguer,
  objectifs,
  offertes,
  passerLaNuit,
  portes,
  px,
  repondre,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { documentDAuteur } from '../../../src/noyau/banc.testkit';
import { diligenceCampaign } from '../campagnes';
import { FLEUVE_PASSE } from './rencontresDuReik.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, TOUR = 'chantier-de-la-tour', CHAMBRE = 'chambre-de-la-tour', OBS = 'observatoire-de-dagmar', SECRETE = 'bibliotheque-secrete', QUAIS = 'kemperbad-les-quais', VILLE = 'kemperbad-la-ville';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, 'msr-ch1-peage-paye': true, 'msr-ch1-clos': true }, EMBAUCHES = { 'msr-tour-arretes': true, 'msr-tour-embauche': true };
const ZOMBIES = [1, 2, 3, 4, 5].map((i) => `zombie-de-dagmar-${i}`), GOULE = 'goule-de-la-tour', ELLE = 'goule-de-l-observatoire';
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const refus = () => JSON.stringify(get().refus);
/** Une partie avancée jusqu'à la scène `scene`, dix couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, { ...EN_ROUTE, ...FLEUVE_PASSE, ...flags });
  for (const h of get().party) creditBourse(get, banc.setState, h.id, { gold: 5, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}
const laBarre = () => get().scene!.entities.find((e) => e.decor?.id === 'barre-de-navire')!.id;

/** Tombée à deux Blessures, elle quitte le combat au Round suivant. */
function elleFuit(): void {
  naitreDOffice(banc.getState); resteDeBlessures(GOULE, 2);
  for (let i = 0; i < 3 && !get().battle!.over; i++) { lancerLeRoundDu(banc); if (!get().battle!.over) franchirLeRound(banc, []); }
  get().fenetreFermer('victoire');
}

describe('le chantier de la tour à signaux (MSR, pages 27 à 29)', () => {
  it('du port d’Altdorf à la tour, puis à Kemperbad, par le Reik', () => {
    a('altdorf-le-port', { 'msr-port-denonces': true }); depuis('altdorf-le-port'); naviguer('route-altdorf-tour', TOUR); expect(ou()).toBe(TOUR);
    unPas(); expect(dialogue()).toBe('msr-tour-chateau'); suivre('suite', 'passer', 'partir'); expect([su('tour-passe'), get().worldMapOpen]).toEqual([true, true]);
    get().fenetreFermer('carteDuMonde'); unPas(); expect(dialogue()).toBe('msr-tour-encore'); lire();
    naviguer('route-tour-kemperbad', QUAIS); expect(ou()).toBe(QUAIS);
  });

  it('deux nains à bord, une naine furieuse, et une embauche à six pistoles', () => {
    a(TOUR); unPas(); suivre('suite', 'arreter'); repondre('prix', 1); expect(dialogue()).toBe('msr-tour-quatre'); suivre('suite', 'suite'); expect(dialogue()).toBe('msr-tour-aynjulls');
    suivre('equipe', 'signaux', 'suite', 'suite', 'ou', 'aide'); repondre('six', 1); expect([dialogue(), su('tour-embauche'), su('tour-six'), objectifs()]).toEqual(['msr-tour-six-pistoles', true, true, expect.arrayContaining(['msr-ch2-tour'])]); lire();
    voir('aynjulls-au-chantier'); const avant = sous(); repondre('travailler'); expect([dialogue(), sous() - avant]).toEqual(['msr-tour-journee', get().party.length * 72]); lire();
    voir('aynjulls-au-chantier'); repondre('haut'); lire(); toucher('echelle-du-chantier', 'monter'); expect(ou()).toBe(CHAMBRE);
  });

  it('qui refuse d’embaucher ne monte pas ; qui dort en bas perd Minak', () => {
    a(TOUR, { 'msr-tour-arretes': true }); contre('echelle-du-chantier'); get().jouerAction('echelle-du-chantier', 'monter'); expect([ou(), refus()]).toEqual([TOUR, expect.stringContaining('chantier')]);
    a(TOUR, { ...EMBAUCHES, 'msr-tour-journee-faite': true }); toucher('feu-du-chantier', 'dormir'); expect(dialogue()).toBe('msr-tour-minak-manque'); passerLaNuit(); repondre('fin');
    expect([su('tour-minak-disparu'), entite('minak')]).toEqual([true, undefined]);
  });

  it('le mur noir reste un mur, sauf pour qui insiste deux heures, ou tient la clef', () => {
    a(TOUR, { 'msr-tour-arretes': true }); toucher('le-mur-noir', 'toucher'); lire();
    voir('aynjulls-au-chantier'); const avant = get().gameTime; suivre('mur', 'breche', 'savoir'); expect([su('tour-breche'), get().gameTime - avant]).toEqual([true, 120]);
    repondre('entrer'); expect(ou()).toBe(OBS);
  });

  it('la tour finie : six jours de paie, cinq couronnes et dix Points d’Expérience', () => {
    a(TOUR, { ...EMBAUCHES, 'msr-ch2-goule-vaincue': true }); voir('aynjulls-au-chantier'); const avant = sous(), xp = px(); repondre('prime'); expect(sous() - avant).toBe(1200); repondre('finir'); passerLaNuit(); expect(dialogue()).toBe('msr-tour-finie'); repondre('fin');
    expect([su('ch2-tour-finie'), sous() - avant - get().party.length * 6 * 48 >= 2400, gagnes(xp)]).toEqual([true, true, get().party.map(() => 10)]);
  });
});

describe('la nuit dans la chambre (MSR, page 29)', () => {
  const nuit = (veille: string, flags: Record<string, boolean> = {}) => { a(CHAMBRE, { ...EMBAUCHES, ...flags }); unPas(); lire(); toucher('le-feu-de-la-tour', 'dormir'); repondre(veille); passerLaNuit(); };

  it('la dalle se trouve à quatre pattes ; qui la veille n’est pas surpris', () => {
    a(CHAMBRE, EMBAUCHES); unPas(); lire(); contre('la-dalle-noire'); agir('la-dalle-noire', 'sonder'); jouerLesTests(RATE); expect(dialogue()).toBe('msr-chambre-sol'); lire();
    agir('la-dalle-noire', 'sonder'); jouerLesTests(1); expect([dialogue(), su('chambre-dalle')]).toEqual(['msr-chambre-dalle', true]); lire();
    nuit('dalle', { 'msr-chambre-dalle': true }); expect(dialogue()).toBe('msr-chambre-aube-veillee'); const xp = px(); repondre('armes'); abattre(GOULE);
    expect([dialogue(), su('ch2-goule-vaincue'), portes('msr-clef-a-cinq-branches'), gagnes(xp)]).toEqual(['msr-chambre-morte', true, 1, get().party.map(() => 15)]);
    lire(); contre('la-dalle-noire'); agir('la-dalle-noire', 'descendre'); repondre('entrer'); expect(ou()).toBe(OBS);
  });

  it('qui surveille l’échelle l’a dans le dos, et Minak y laisse la vie si tous tombent', () => {
    nuit('echelle'); expect(dialogue()).toBe('msr-chambre-aube'); repondre('armes'); tomber(); expect([dialogue(), su('ch2-goule-vaincue')]).toEqual(['msr-chambre-sauves-minak', false]);
    repondre('fin'); expect(su('tour-minak-disparu')).toBe(true); toucher('le-feu-de-la-tour', 'dormir'); expect(offertes()).toContain('dalle');
  });

  it('à deux Blessures, elle fuit : on la coince, on la suit, ou elle revient', () => {
    const fuit = () => { nuit('echelle'); repondre('armes'); elleFuit(); expect(dialogue()).toBe('msr-chambre-fuite'); };
    fuit(); repondre('bloquer', 1); expect([dialogue(), su('ch2-goule-vaincue'), portes('msr-clef-a-cinq-branches')]).toEqual(['msr-chambre-coincee', true, 1]);
    fuit(); repondre('bloquer', RATE); expect([dialogue(), su('ch2-goule-vaincue')]).toEqual(['msr-chambre-refermee', false]); repondre('fin');
    toucher('le-feu-de-la-tour', 'dormir'); repondre('echelle'); passerLaNuit(); repondre('armes'); expect(combattant(`${GOULE}-revenue`).wounds.current).toBe(8); abattre(`${GOULE}-revenue`); expect([dialogue(), su('ch2-goule-vaincue')]).toEqual(['msr-chambre-morte', true]);
    fuit(); repondre('entrer'); expect(ou()).toBe(OBS); unPas(); lire(); unPas(); expect(dialogue()).toBe('msr-obs-elle-attend'); lire(); expect(combattant(ELLE).wounds.current).toBeLessThanOrEqual(2);
  });
});

describe('l’observatoire de Dagmar (MSR, pages 30 à 32)', () => {
  const dedans = (flags: Record<string, boolean> = {}) => { a(OBS, { 'msr-ch2-goule-vaincue': true, 'msr-tour-breche': true, ...flags }); unPas(); for (let i = 0; i < 4 && dialogue(); i++) { derniere(); jouerLesTests(1); } };

  it('cinq zombies, un par Round ; vaincus, cinq clefs et vingt-cinq Points d’Expérience', () => {
    dedans(); const xp = px(); aller(8, 20); expect(dialogue()).toBe('msr-obs-un-au-labo'); repondre('armes'); abattre(...ZOMBIES);
    expect([dialogue(), su('ch2-clefs-prises'), portes('msr-clef-a-six-branches'), gagnes(xp)]).toEqual(['msr-obs-vaincus', true, 5, get().party.map(() => 25)]);
  });

  it('le bâton en main, chacun tend sa clef', () => {
    dedans(); aller(27, 20); expect(dialogue()).toBe('msr-obs-un-au-bureau'); repondre('courir', 1); expect(dialogue()).toBe('msr-obs-baton-pris'); repondre('suite'); const xp = px();
    for (const id of ZOMBIES) { voir(id); repondre('prendre'); }
    expect([su('ch2-clefs-prises'), portes('msr-clef-a-six-branches'), gagnes(xp)]).toEqual([true, 5, get().party.map(() => 25)]);
  });

  it('battus, ils se réveillent dehors, contre le mur', () => {
    dedans(); aller(17, 5); repondre('armes'); tomber(); expect(ou()).toBe(TOUR); unPas(); expect([dialogue(), su('tour-tires-dehors')]).toEqual(['msr-tour-repeches', false]);
  });

  it('le grimoire, le carnet, les cartes et les livres qui se vendent', () => {
    dedans({ 'msr-ch2-clefs-prises': true }); apprend('savoir', 'magie');
    contre('bureau-aux-tiroirs'); agir('bureau-aux-tiroirs', 'forcer'); jouerLesTests(1); expect(dialogue()).toBe('msr-obs-encre'); suivre('attendre', 'lire'); lire();
    contre('armoire-aux-cartes'); agir('armoire-aux-cartes', 'ouvrir'); repondre('comparer', 1); expect([dialogue(), su('obs-triangle')]).toEqual(['msr-obs-triangle', true]); lire();
    contre('rayonnages-de-dagmar'); agir('rayonnages-de-dagmar', 'chercher'); jouerLesTests(1); expect([dialogue(), portes('msr-livre-moisi') >= 2]).toEqual(['msr-obs-beaux-livres', true]); lire();
    apprend('langue', 'classique'); apprend('recherche'); contre('pupitre-a-la-gargouille'); agir('pupitre-a-la-gargouille', 'lire'); repondre('lire', 1); expect(dialogue()).toBe('msr-obs-malepierre'); repondre('prendre'); expect(portes('msr-grimoire-de-dagmar')).toBe(1);
  });

  it('les deux barres tournent le mur ; sans la clef des collines, l’étoile attend', () => {
    dedans({ 'msr-ch2-clefs-prises': true }); contre('barre-de-l-ouest'); agir('barre-de-l-ouest', 'pousser'); repondre('ensemble'); expect(su('obs-mur-pivote')).toBe(true); lire();
    contre('l-hexagramme'); agir('l-hexagramme', 'regarder'); jouerLesTests(1); expect([dialogue(), su('obs-trous')]).toEqual(['msr-obs-trous', true]); lire();
    get().jouerAction('l-hexagramme', 'clefs'); expect([dialogue(), refus()]).toEqual([undefined, expect.stringContaining('six clefs')]);
  });

  it('la bibliothèque secrète : cinquante Points d’Expérience, et le journal que seul le magick ouvre', () => {
    a(SECRETE); const xp = px(); unPas(); expect([dialogue(), gagnes(xp)]).toEqual(['msr-secret-salle', get().party.map(() => 50)]); lire();
    contre('la-table-aux-trois-livres'); agir('la-table-aux-trois-livres', 'archives'); expect(documentDAuteur(get())?.title).toBe('Archives astronomiques'); get().fenetreFermer('document'); lire();
    agir('la-table-aux-trois-livres', 'journal'); expect([dialogue(), su('ch2-bibliotheque-lue')]).toEqual(['msr-secret-illisible', false]); lire();
    apprend('langue', 'magick'); agir('la-table-aux-trois-livres', 'journal'); expect([dialogue(), su('ch2-bibliotheque-lue'), objectifs()]).toEqual(['msr-secret-journal', true, expect.arrayContaining(['msr-ch2-wittgenstein'])]); lire();
    contre('les-rayonnages'); for (let i = 0; i < 40 && !su('secret-armure'); i++) { agir('les-rayonnages', 'fouiller'); lire(); get().fenetreFermer('butin'); }
    expect([portes('grimoire'), portes('msr-potion-verte')]).toEqual([2, 1]);
  });
});

describe('Kemperbad (MSR, pages 33 et 34)', () => {
  it('deux sous pour monter, le marché, une mèche en moins, et le départ', () => {
    a(QUAIS); unPas(); lire(); contre('monte-charge'); agir('monte-charge', 'monter'); const avant = sous(); suivre('sur', 'retour', 'monter'); expect(avant - sous()).toBe(2 * get().party.length); repondre('suite'); expect(ou()).toBe(VILLE);
    unPas(); lire(); contre('haut-des-marches'); agir('haut-des-marches', 'descendre'); expect(dialogue()).toBe('msr-kemp-haut-bousculade'); repondre('fin'); expect(su('kemp-meche')).toBe(true);
    agir('haut-des-marches', 'descendre'); expect(ou()).toBe(QUAIS); contre(laBarre()); agir(laBarre(), 'partir'); expect([su('ch2-clos'), get().worldMapOpen]).toEqual([true, true]);
  });

  it('chacun a sa nouvelle, et aucune n’est la même', () => {
    a(QUAIS); unPas(); lire(); for (const qui of ['passeur-du-bac', 'tenancier-du-contrepoids', 'pecheur-du-contrepoids']) { voir(qui); lire(); }
    a(VILLE); unPas(); lire(); for (const e of get().scene!.entities.filter((x) => x.dialogueId)) { voir(e.id); lire(); }
    expect(dialogue()).toBeUndefined();
  });

  it('au temple de Verena, on lit le journal que personne ne savait lire', () => {
    a(SECRETE); unPas(); lire(); contre('la-table-aux-trois-livres'); agir('la-table-aux-trois-livres', 'journal'); repondre('prendre'); get().quitterLaScene(VILLE); unPas(); lire();
    voir('soeur-greffiere'); repondre('journal'); repondre('fin'); expect([su('ch2-bibliotheque-lue'), portes('msr-journal-de-dagmar')]).toEqual([true, 1]);
  });
});
