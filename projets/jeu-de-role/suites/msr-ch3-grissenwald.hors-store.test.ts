/**
 * « Mort sur le Reik », chapitre 3 : le fleuve, Grissenwald, Khazid Slumbol et les fermes (MSR, pages 39 à 45), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre,
  agir,
  aller,
  apprend,
  banc,
  cachee,
  contre,
  depuis,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  heros,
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
  sonner,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { FLEUVE_PASSE } from './rencontresDuReik.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, QUAIS = 'kemperbad-les-quais', REIK = 'le-reik-sous-wittgenstein', GRIS = 'grissenwald', KHAZID = 'khazid-slumbol', BRULEE = 'ferme-brulee', AULNES = 'ferme-des-aulnes', SENTIER = 'sentier-des-cretes';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, 'msr-ch1-peage-paye': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true };
const IVRES = ['nain-ivre-1', 'nain-ivre-2'], CHEZ_GORIM = { 'msr-khazid-audience': true };
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const avecUnNain = () => [heros('Un', 1, 'voleur', 'nains'), heros('Deux', 2, 'soldat')], avecUnElfe = () => [heros('Un', 1, 'voleur', 'hauts-elfes'), heros('Deux', 2, 'soldat')];
/** Une partie avancée jusqu'à la scène `scene`, à midi, dix couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}, membres = duo()): void {
  lancer(membres, scene, { ...EN_ROUTE, ...FLEUVE_PASSE, ...flags });
  sonner(12);
  for (const h of get().party) creditBourse(get, banc.setState, h.id, { gold: 5, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}
/** Un geste qui passe minuit : l'entretien du jour se règle, puis la page s'ouvre. */
const veiller = (id: string, geste: string) => { toucher(id, geste); jouerLesTests(1); };
const laBarre = () => get().scene!.entities.find((e) => e.decor?.id === 'barre-de-navire')!.id;
const dormir = () => { toucher('la-cabine', 'dormir'); passerLaNuit(); };

describe('le Reik, de Kemperbad à Grissenwald (MSR, page 39)', () => {
  it('le château se voit et ne se rejoint pas ; le corps, les cris, et deux cavaliers', () => {
    a(QUAIS, { 'msr-port-denonces': true }); depuis(QUAIS); naviguer('route-kemperbad-wittgenstein', REIK); unPas(); expect(dialogue()).toBe('msr-reik-chateau');
    suivre('suite', 'repecher'); repondre('suite', 1); expect(dialogue()).toBe('msr-reik-repeche'); suivre('garder', 'suite', 'suite'); repondre('voir', 1); expect(dialogue()).toBe('msr-reik-reconnu'); repondre('fin');
    expect([su('ch3-heidlemann-alerte'), su('ch3-etelka-apercue')]).toEqual([true, true]);
    contre(laBarre()); agir(laBarre(), 'partir'); expect(get().worldMapOpen).toBe(true); get().fenetreFermer('carteDuMonde'); naviguer('route-wittgenstein-grissenwald', GRIS); expect(ou()).toBe(GRIS);
  });

  it('qui se penche sans tenir son estomac le paie ; qui ne voit rien ne reconnaît personne', () => {
    a(REIK); unPas(); suivre('suite', 'regarder'); repondre('suite', RATE); expect(get().party.every((h) => h.conditions?.some((x) => x.id === 'extenue'))).toBe(true);
    repondre('suite'); repondre('suite'); repondre('voir', RATE); expect([dialogue(), su('ch3-heidlemann-alerte')]).toEqual(['msr-reik-inconnus', false]);
  });
});

describe('le Charbonnier (MSR, pages 41 et 42)', () => {
  const accuse = (ouvre: string, membres = duo()) => { a(GRIS, {}, membres); unPas(); lire(); voir('charbonnier'); repondre('mine'); repondre('nains', 1); repondre('qui', 1); expect(dialogue()).toBe('msr-gris-etelka'); repondre('fin'); expect(dialogue()).toBe('msr-gris-deux-nains'); repondre(ouvre); };

  it('à mains nues, la Garde emmène les nains, et la salle accuse', () => {
    accuse('quel-elfe'); repondre('poings'); abattre(...IVRES); expect([dialogue(), su('gris-bagarre-finie'), su('vendetta')]).toEqual(['msr-gris-la-garde', true, false]);
    repondre('suite'); suivre('pourquoi', 'vus', 'ou'); expect(objectifs()).toContain('msr-ch3-raids'); lire(); expect(entite(IVRES[0])).toBeUndefined();
  });

  it('à l’acier, un mort suffit : la rancune, et la nuit, trois nains sur le quai', () => {
    accuse('rien'); repondre('lames'); abattre(...IVRES); expect([dialogue(), su('vendetta')]).toEqual(['msr-gris-le-sergent', true]); lire();
    voir('charbonnier'); repondre('dormir-non'); expect(dialogue()).toBe('msr-gris-patron'); lire();
    veiller('la-cabine', 'dormir'); expect(dialogue()).toBe('msr-gris-la-nuit'); repondre('lever'); tomber(); expect(dialogue()).toBe('msr-gris-laisses'); repondre('fin'); passerLaNuit(); lire(); expect(su('gris-chasse-une')).toBe(false);
    veiller('la-cabine', 'dormir'); expect(dialogue()).toBe('msr-gris-la-nuit'); repondre('lever'); abattre('nain-de-la-nuit-1', 'nain-de-la-nuit-2', 'nain-de-la-nuit-3'); repondre('fin'); passerLaNuit();
    expect([su('gris-chasse-une'), su('ferme-quatre')]).toEqual([true, true]);
  });

  it('battus au Charbonnier, ils se réveillent sous la table, sans rancune', () => {
    accuse('rien'); repondre('lames'); tomber(); expect([dialogue(), su('vendetta')]).toEqual(['msr-gris-sous-la-table', false]);
  });

  it('un nain dans le groupe est un cousin', () => {
    accuse('cousin', avecUnNain()); expect(dialogue()).toBe('msr-gris-cousin'); lire(); expect(entite(IVRES[0])).toBeUndefined();
  });
});

describe('Khazid Slumbol (MSR, page 42)', () => {
  it('on attend, on se baisse, on tousse, et l’on repart ami, avec cinq nains', () => {
    a(KHAZID); unPas(); suivre('suite', 'fin'); voir('portier-de-gorim'); repondre('charme', 1); expect(dialogue()).toBe('msr-khazid-la-porte'); repondre('entrer'); unPas(); expect(dialogue()).toBe('msr-khazid-fumee'); repondre('suite', 1);
    suivre('suite', 'mine', 'prix', 'retour'); const xp = px(); repondre('enquete'); expect([dialogue(), su('ch3-nains-allies'), gagnes(xp)]).toEqual(['msr-khazid-allies', true, get().party.map(() => 25)]);
    repondre('suite'); repondre('escorte', RATE); expect(dialogue()).toBe('msr-khazid-pas-aujourd-hui'); lire(); voir('gorim-grandmarteau'); repondre('escorte', 1); const avant = sous(); repondre('baisser'); expect(dialogue()).toBe('msr-khazid-six-sous'); repondre('payer'); expect([avant - sous(), su('escorte-naine')]).toEqual([30, true]);
  });

  it('un elfe y reçoit un chou, puis un coup de pied', () => {
    a(KHAZID, CHEZ_GORIM, avecUnElfe()); unPas(); repondre('suite'); expect(dialogue()).toBe('msr-khazid-navet'); lire(); voir('portier-de-gorim'); repondre('entrer'); expect(offertes()).toEqual(['elfe']); repondre('elfe'); unPas(); expect(dialogue()).toBe('msr-khazid-coup-de-pied');
  });

  it('qui les accuse finit à la porte', () => {
    a(KHAZID, CHEZ_GORIM); unPas(); lire(); voir('gorim-grandmarteau'); repondre('accuser'); repondre('sortir'); expect(ou()).toBe(GRIS); unPas(); expect(dialogue()).toBe('msr-khazid-a-la-porte'); expect(su('khazid-audience')).toBe(false);
  });

  it('la rancune : trois sorties, dont la bonne', () => {
    a(KHAZID, { 'msr-vendetta': true, 'msr-ch3-traces-vues': true }); unPas(); expect(dialogue()).toBe('msr-khazid-nonchalants'); repondre('parler', 1); expect([dialogue(), su('vendetta'), su('ch3-nains-disculpes')]).toEqual(['msr-khazid-rancune-rayee', false, false]);
    a(KHAZID, { 'msr-vendetta': true }); unPas(); expect(offertes()).not.toContain('parler'); repondre('partir'); expect(ou()).toBe(GRIS);
    a(KHAZID, { 'msr-vendetta': true }); unPas(); repondre('rester'); tomber(); expect([ou(), su('vendetta')]).toEqual([GRIS, true]);
  });

  it('entrer sans être annoncé, c’est ressortir', () => {
    a(KHAZID); unPas(); lire(); aller(21, 11); expect(dialogue()).toBe('msr-khazid-dehors-vous');
  });
});

describe('les fermes (MSR, pages 43 et 44)', () => {
  it('l’épée, la boue, le mort du bois : la ville écoute', () => {
    a(BRULEE); unPas(); lire(); toucher('les-decombres', 'fouiller'); get().fenetreFermer('butin'); repondre('regarder'); repondre('suite', 1); expect([su('ch3-lame-reconnue'), portes('msr-epee-courte-gobeline')]).toEqual([true, 1]); lire();
    apprend('pistage'); toucher('la-boue', 'lire'); repondre('pister', 1); expect(su('ch3-traces-vues')).toBe(true); lire(); contre('le-cadavre-du-bois'); agir('le-cadavre-du-bois', 'chercher'); jouerLesTests(1); expect(su('ch3-gobelin-trouve')).toBe(true); lire();
    toucher('le-chemin', 'rentrer'); expect(ou()).toBe(GRIS); unPas(); lire(); voir('bucheron-du-charbonnier'); repondre('sans-replique'); expect([dialogue(), su('ch3-nains-disculpes')]).toEqual(['msr-gris-convaincus', true]);
  });

  it('la nuit aux Aulnes : huit gobelins montés, la seconde vague, et vingt-cinq Points d’Expérience', () => {
    a(AULNES); unPas(); lire(); voir('fermier-des-aulnes'); repondre('rester'); repondre('fin'); const xp = px(); veiller('le-feu-de-veille', 'veiller'); expect(dialogue()).toBe('msr-aulnes-hurlements'); repondre('defendre');
    abattre(...[1, 2, 3, 4].flatMap((i) => [`gobelin-du-premier-rang-${i}`, `loup-du-premier-rang-${i}`]));
    expect([dialogue(), su('ch3-ferme-defendue'), su('nuit-sans-raid'), gagnes(xp)]).toEqual(['msr-aulnes-au-jour', true, true, get().party.map(() => 25)]); lire(); expect(entite('silhouette-en-rouge')).toBeUndefined();
  });

  it('battus, ils gardent la ferme quand même ; et une nuit sur deux, rien ne vient', () => {
    a(AULNES); unPas(); lire(); voir('fermier-des-aulnes'); repondre('rester'); repondre('fin'); veiller('le-feu-de-veille', 'veiller'); repondre('defendre'); tomber(); expect(dialogue()).toBe('msr-aulnes-cendre'); lire(); expect(su('ch3-ferme-defendue')).toBe(true);
    a(AULNES, { 'msr-nuit-sans-raid': true }); unPas(); lire(); voir('fermier-des-aulnes'); repondre('rester'); repondre('fin'); veiller('le-feu-de-veille', 'veiller'); expect(dialogue()).toBe('msr-aulnes-rien'); lire(); expect(su('nuit-sans-raid')).toBe(false);
  });

  it('un nain reçoit des flèches ; bien parler l’amène jusqu’au puits', () => {
    a(AULNES, {}, avecUnNain()); unPas(); expect(dialogue()).toBe('msr-aulnes-volee'); repondre('parler', 1); expect(dialogue()).toBe('msr-aulnes-au-puits'); lire();
    a(AULNES, {}, avecUnNain()); unPas(); repondre('parler', RATE); repondre('fin'); expect([ou(), su('aulnes-partis')]).toEqual([GRIS, true]);
    a(AULNES, { 'msr-ch3-nains-disculpes': true }, avecUnNain()); unPas(); expect(dialogue()).toBe('msr-aulnes-fourches');
  });
});

describe('les nuits, et le retour (MSR, pages 44 et 51)', () => {
  it('une nuit sur deux, une ferme de moins ; la piste fraîche mène au sentier', () => {
    a(GRIS); apprend('pistage'); unPas(); lire(); dormir(); repondre('lever'); expect(dialogue()).toBe('msr-gris-quatrieme'); repondre('voir'); repondre('suivre', 1); expect(dialogue()).toBe('msr-gris-au-bout'); repondre('fin');
    dormir(); repondre('lever'); expect(dialogue()).toBe('msr-gris-nuit-calme'); lire(); dormir(); repondre('lever'); expect(dialogue()).toBe('msr-gris-cinquieme'); repondre('fin'); expect(su('ferme-cinq')).toBe(true);
    toucher('panneau-des-chemins', 'sentier'); expect(ou()).toBe(SENTIER);
  });

  it('les gobelins finis, la ville se tait ; la barre attend de savoir où est Etelka', () => {
    a(GRIS, { 'msr-ch3-gobelins-finis': true, 'msr-mine-bouchee': true, 'msr-boulette-en-ville': true }); for (let i = 0; i < 4; i++) { unPas(); lire(); } expect([su('ch3-retour-raconte'), su('ch3-nains-disculpes'), cachee('boulette-en-ville')]).toEqual([true, true, false]);
    voir('boulette-en-ville'); suivre('kemperbad', 'oui'); expect(su('ch3-boulette-a-bord')).toBe(true); lire();
    contre(laBarre()); agir(laBarre(), 'partir'); expect(dialogue()).toBe('msr-gris-sans-savoir'); repondre('rester'); banc.setState({ flags: { ...get().flags, 'msr-ch3-piste-d-etelka': true } }); agir(laBarre(), 'partir'); expect([su('ch3-clos'), get().worldMapOpen]).toEqual([true, true]);
  });

  it('la dernière chasse : Gorim écoute qui a une preuve, et le clan s’éteint sinon', () => {
    a(GRIS, { 'msr-vendetta': true, 'msr-ch3-chasses-de-grissenwald': true, 'msr-gobelins-connus': true }); unPas(); lire(); veiller('la-cabine', 'dormir'); expect(dialogue()).toBe('msr-gris-ils-sont-tous-la'); repondre('parler'); expect([dialogue(), su('vendetta'), su('ch3-nains-disculpes')]).toEqual(['msr-gris-gorim-entend', false, false]);
    a(GRIS, { 'msr-vendetta': true, 'msr-ch3-chasses-de-grissenwald': true }); unPas(); lire(); veiller('la-cabine', 'dormir'); repondre('se-battre'); tomber(); expect([dialogue(), su('vendetta'), su('ch3-clan-tombe')]).toEqual(['msr-gris-rancune-close', false, true]);
  });
});
