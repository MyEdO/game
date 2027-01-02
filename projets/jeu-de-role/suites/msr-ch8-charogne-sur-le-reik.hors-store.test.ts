/**
 * « Mort sur le Reik », chapitre 8, « Charogne sur le Reik » (MSR, pages 125 à 138), et la barge à la Tour du Roc, sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { moralDeTest } from '../../../src/engine/moralDeTest.testkit';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  aller,
  banc,
  cachee,
  dialogue,
  duo,
  entite,
  gagner,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  lire,
  objectifs,
  offertes,
  passer,
  passerLaNuit,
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

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, COURONNE = 240;
const QUAI = 'quai-numero-sept', BUREAU = 'bureau-des-blucher', COL = 'le-col-du-cygne', RUE = 'rue-des-tailleurs', MANOIR = 'manoir-des-blucher', KEMPERBAD = 'kemperbad-les-quais', TOUR = 'pdt-tour-du-roc';
const ICI = { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, 'msr-ch5-clos': true, 'msr-ch6-clos': true, 'msr-ch7-clos': true };
const PARTIS = { 'msr-ch8-depart': true, 'msr-ch8-accoste': true, 'msr-ch8-matthias-vu': true }, SIGNE = { ...PARTIS, 'msr-ch8-max-vu': true, 'msr-ch8-contrat': true };
const LAISSES = { ...SIGNE, 'msr-ch8-jour-2': true, 'msr-ch8-laisses': true, 'msr-ch8-invitation': true };
const BRULEE = { ...LAISSES, 'msr-ch8-fete-passee': true, 'msr-ch8-feu-vu': true, 'msr-ch8-barge-brulee': true, 'msr-ch8-nuit-2': true }, SAUVEE = { ...LAISSES, 'msr-ch8-fete-passee': true, 'msr-ch8-feu-vu': true, 'msr-ch8-barge-sauvee': true, 'msr-ch8-nuit-2': true };
const su = (id: string) => get().flags[`msr-ch8-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
const aBord = () => banc.setState({ vessel: { uid: 'la-barge', vehicleId: 'barge-fluviale', label: 'Le Bérébéli', jauges: moralDeTest() } });
/** `scene`, une partie avancée jusqu'aux drapeaux `flags`, le groupe et sa barge, `or` couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}, heure = 12, or = 0): void {
  lancer(duo(), scene, { ...ICI, ...flags });
  aBord();
  if (or) creditBourse(get, banc.setState, get().party[0].id, { gold: or, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  sonner(heure);
}
/** L'arrivée se déroule page à page, jusqu'à la page `page`. */
function jusqua(page: string): void {
  for (let i = 0; i < 12 && dialogue() !== page; i++) if (get().dialogue) repondre(offertes().slice(-1)[0]); else unPas();
  expect(dialogue()).toBe(page);
}
const dormir = () => { passerLaNuit(); for (let i = 0; i < 8 && get().pendingRest; i++) get().fenetreFermer('repos'); };

describe('quitter Wittgendorf (MSR, pages 125 et 126)', () => {
  it('les torches, puis l’amont ou l’aval ; deux jours plus tard, des soldats', () => {
    a('wittgendorf', { 'msr-ch6-captifs': true }); jusqua('msr-dep-torches'); expect(su('depart')).toBe(true); suivre('captifs', 'suite'); expect(dialogue()).toBe('msr-dep-ou'); suivre('aval', 'retour', 'amont-bis', 'retour', 'fin'); expect(objectifs()).toContain('msr-ch8-escale');
    passer(72); expect(su('enquete')).toBe(true); jusqua('msr-dep-enquete'); repondre('fin'); expect(ou()).toBe('le-reik-sous-wittgenstein');
  });

  it('les amis portent une soupe, et Hilda a gardé le vin', () => { a('wittgendorf', { 'msr-ch7-allies-fideles': true, 'msr-ch6-hilda-monte': true }); jusqua('msr-dep-amis'); repondre('suite'); expect(dialogue()).toBe('msr-dep-hilda'); repondre('fin'); expect(dialogue()).toBe('msr-dep-ou'); });

  it('de la barge, on voit les torches ; un village ami agite les bras', () => {
    a('le-reik-sous-wittgenstein'); jusqua('msr-dep-du-pont');
    a('le-reik-sous-wittgenstein', { 'msr-ch7-sigrid-vient': true }); jusqua('msr-dep-du-pont-amis');
  });
});

describe('deux hommes sur un quai (MSR, pages 127 et 128)', () => {
  it('à Kemperbad comme à Grissenwald, Matthias pose des questions et montre l’escalier', () => {
    a(KEMPERBAD, { 'msr-ch8-depart': true, 'msr-port-suiveurs-finis': true }); jusqua('msr-esc-deux-hommes'); suivre('filature', 'suite'); expect(dialogue()).toBe('msr-esc-matthias'); suivre('altdorf', 'qui', 'monter'); expect([ou(), su('matthias-vu')]).toEqual([BUREAU, true]);
    a('grissenwald', { 'msr-ch8-depart': true }); jusqua('msr-esc-deux-hommes'); expect(su('a-grissenwald')).toBe(true); repondre('suite'); repondre('nuln'); repondre('qui'); repondre('blucher', RATE); expect(dialogue()).toBe('msr-esc-un-nom'); lire(); voir('matthias-a-grissenwald'); repondre('monter'); expect(ou()).toBe(BUREAU);
    unPas(); lire(); toucher('l-escalier-vers-le-quai', 'descendre'); expect(ou()).toBe('grissenwald');
  });

  it('la laine se vend, le contrat se lit, et se signe', () => {
    a(BUREAU, { ...PARTIS, 'msr-ch1-laine-a-bord': true }); unPas(); expect(dialogue()).toBe('msr-bur-entree'); repondre('envoyes'); const avant = sous(); suivre('laine', 'vendre'); expect([sous() > avant, su('laine-blucher'), dialogue()]).toEqual([true, true, 'msr-bur-marienburg']);
    repondre('observer', 1); expect(dialogue()).toBe('msr-bur-les-mains'); repondre('suite'); repondre('avance', 1); expect([dialogue(), su('avance')]).toEqual(['msr-bur-avance', true]); repondre('suite'); suivre('quand', 'retour', 'contrat'); const xp = px(); repondre('lire'); expect(gagnes(xp)).toEqual(tous(15)); get().fenetreFermer('document'); if (dialogue() === 'msr-bur-contrat-lu') { repondre('suite'); } repondre('signer'); expect([dialogue(), su('contrat'), objectifs().includes('msr-ch8-escale')]).toEqual(['msr-bur-signe', true, false]); repondre('fin'); expect([ou(), dialogue()]).toEqual([QUAI, undefined]);
    unPas(); expect(dialogue()).toBe('msr-quai-sept');
  });

  it('les mains de Max ne disent rien à qui regarde ailleurs', () => { a(BUREAU, { ...PARTIS, 'msr-ch8-max-vu': true, 'msr-ch8-marienburg-propose': true }); voir('max-wagner'); repondre('suite'); repondre('observer', RATE); expect(dialogue()).toBe('msr-bur-rien-vu'); repondre('suite'); repondre('avance', RATE); expect([dialogue(), su('avance')]).toEqual(['msr-bur-pas-d-avance', false]); });
});

describe('le quai numéro sept (MSR, pages 128 à 130 et 133)', () => {
  it('une nuit à bord, et la Guilde au réveil', () => {
    a(QUAI, SIGNE, 20, 1); unPas(); lire(); toucher('la-barre-au-quai-sept', 'dormir'); dormir(); expect([dialogue(), su('jour-2'), cachee('klaus-du-quai')]).toEqual(['msr-quai-reveil', true, false]); repondre('suite'); expect(dialogue()).toBe('msr-quai-klaus');
    const xp = px(); repondre('laisser'); expect([dialogue(), su('laisses'), gagnes(xp)]).toEqual(['msr-quai-invitation', true, tous(10)]); suivre('pourquoi', 'fin'); expect(objectifs()).toContain('msr-ch8-fete');
    voir('klaus-du-quai'); repondre('saucisses'); expect([dialogue(), su('klaus-ami')]).toEqual(['msr-quai-klaus-mange', true]); lire(); voir('klaus-du-quai'); repondre('attendre'); expect(dialogue()).toBe('msr-quai-cathay'); lire();
    toucher('caisse-de-cathay', 'ouvrir'); repondre('soulever', 1); expect(dialogue()).toBe('msr-quai-cathay-dedans');
  });

  it('la Guilde cède, ou l’on charge soi-même, et la barge brûle quand même', () => {
    const reveiller = () => { a(QUAI, SIGNE, 20); unPas(); lire(); toucher('la-barre-au-quai-sept', 'dormir'); dormir(); repondre('suite'); };
    reveiller(); suivre('menacer', 'nous', 'refuser'); expect(dialogue()).toBe('msr-quai-max-la-menace'); suivre('suite', 'ceder'); expect(dialogue()).toBe('msr-quai-invitation');
    reveiller(); suivre('nous', 'refuser', 'suite', 'tenir', 'charger'); expect([dialogue(), su('chargent')]).toEqual(['msr-quai-les-bras', true]); repondre('porter', 1); expect(dialogue()).toBe('msr-quai-porter-encore'); repondre('tomber'); expect(dialogue()).toBe('msr-quai-la-casse'); repondre('charger', RATE); expect(get().party.every((h) => h.conditions.some((c) => c.id === 'extenue'))).toBe(true);
    repondre('veiller', RATE); expect(dialogue()).toBe('msr-quai-fumee'); repondre('seaux'); expect([dialogue(), su('barge-brulee')]).toEqual(['msr-quai-eteint', true]);
  });

  it('qui ne va pas à la fête veille, et voit la lampe', () => { a(QUAI, LAISSES, 20); toucher('la-barre-au-quai-sept', 'veiller'); expect(dialogue()).toBe('msr-quai-ne-pas-y-aller'); repondre('veiller', 1); expect(dialogue()).toBe('msr-quai-silhouette'); });
});

describe('le Col du Cygne (MSR, pages 129 et 130)', () => {
  it('Alex, Otto, Ruairi, Ostend, Frida : chacun sa page, et son indice', () => {
    a(COL, LAISSES, 20, 1); unPas(); expect(dialogue()).toBe('msr-col-la-salle'); lire(); const xp = px();
    voir('alex-au-col'); repondre('suite'); lire(); voir('otto-gerber'); repondre('blucher'); lire(); voir('ruairi-roddy'); repondre('oui'); lire(); voir('thierry-ostend'); repondre('mutants'); lire(); voir('frida-bismarck'); repondre('blucher'); lire(); expect(gagnes(xp)).toEqual(tous(25));
    voir('otto-gerber'); expect(offertes()).not.toContain('blucher');
  });

  it('la cabine aux rideaux tirés : dehors, ou les poings', () => {
    a(COL, LAISSES, 20); unPas(); lire(); toucher('le-box-aux-rideaux-tires', 'ouvrir'); suivre('tirer', 'dehors'); expect(ou()).toBe(QUAI);
    a(COL, LAISSES, 20); unPas(); lire(); toucher('le-box-aux-rideaux-tires', 'ouvrir'); suivre('tirer', 'cogner'); gagner(); expect(dialogue()).toBe('msr-col-la-garde-arrive'); repondre('filer'); expect(ou()).toBe(QUAI);
    a(COL, { ...LAISSES, 'msr-ch7-monstre-detruit': true }, 20); unPas(); lire(); toucher('le-bout-de-banc', 'raconter'); suivre('monstre', 'insister', 'cogner'); tomber(); expect(dialogue()).toBe('msr-col-jetes-pour-de-bon'); repondre('fin'); expect(ou()).toBe(QUAI);
  });

  it('la seconde nuit, Ostend parle à qui lui fait peur', () => { a(COL, BRULEE, 20); unPas(); expect(dialogue()).toBe('msr-col-apres-le-feu'); lire(); voir('thierry-ostend'); repondre('peur', 1); expect([dialogue(), su('ostend-avoue')]).toEqual(['msr-col-ostend-avoue', true]); const xp = px(); repondre('piege'); expect([gagnes(xp), su('piege-compris')]).toEqual([tous(20), true]); lire(); toucher('les-chambres-du-col', 'dormir'); dormir(); expect([dialogue(), su('jour-3')]).toEqual(['msr-col-au-matin', true]); });

  it('un client raconte le cousu qui a dit pardon', () => { a(COL, { ...LAISSES, 'msr-ch7-monstre-echappe': true }, 20); unPas(); lire(); voir('client-du-col-1'); expect(get().dialogue?.nodeId).toBe('porte'); });
});

describe('la fête des Blucher (MSR, pages 131 à 133)', () => {
  it('le tailleur, le cadeau, Hans, puis l’allée', () => {
    a(RUE, LAISSES, 14, 20); unPas(); expect(dialogue()).toBe('msr-rue-la-rue'); lire(); voir('maitre-tailleur'); const avant = sous(); expect(offertes()).not.toContain('cour'); repondre('propre'); expect([su('habilles'), avant - sous() > 0]).toEqual([true, true]); lire();
    voir('marchande-des-arts-de-la-table'); repondre('estimer', 1); expect(dialogue()).toBe('msr-rue-le-bon-prix'); repondre('retour'); repondre('mouchettes'); expect([su('cadeau'), su('cadeau-juste')]).toEqual([true, true]); lire();
    voir('hans-bach'); repondre('verres'); expect(su('hans-raconte')).toBe(true); lire(); toucher('l-allee-du-manoir', 'monter'); expect(ou()).toBe(MANOIR);
  });

  const AU_BAL = { ...LAISSES, 'msr-ch8-habilles': true, 'msr-ch8-cadeau': true, 'msr-ch8-cadeau-juste': true };
  const entrer = () => { a(MANOIR, AU_BAL, 19); aller(22, 27); expect(dialogue()).toBe('msr-man-valets'); const xp = px(); repondre('entrer'); expect(gagnes(xp)).toEqual(tous(10)); repondre('fin'); aller(22, 15); expect(dialogue()).toBe('msr-man-annonce'); };

  it('en habits de route, on ne passe pas la porte', () => { a(MANOIR, LAISSES, 19); aller(22, 27); expect(offertes()).not.toContain('entrer'); repondre('sales'); repondre('fin'); expect(su('entres')).toBe(false); });

  it('on est annoncé, présenté, et Rudolf Meier se trompe de gens', () => {
    entrer(); repondre('visage', 1); expect(dialogue()).toBe('msr-man-le-menton'); repondre('fin'); unPas(); expect(dialogue()).toBe('msr-man-max'); lire(); unPas(); expect(dialogue()).toBe('msr-man-rudolf'); repondre('quoi'); expect(dialogue()).toBe('msr-man-rudolf-gronde'); repondre('teugen'); expect([dialogue(), su('teugen-su')]).toEqual(['msr-man-teugen', true]); lire();
    voir('matthias-en-fete'); repondre('juste'); expect(dialogue()).toBe('msr-man-cadeau-juste'); lire(); toucher('la-sortie-du-manoir', 'partir'); repondre('minuit'); expect([dialogue(), su('fete-passee')]).toEqual(['msr-man-le-toast', true]); repondre('fin'); expect(ou()).toBe(QUAI);
    unPas(); expect([dialogue(), cachee('feu-1')]).toEqual(['msr-quai-lueur', false]); repondre('seaux'); expect(dialogue()).toBe('msr-quai-eteint'); repondre('qui'); repondre('suite'); expect([dialogue(), cachee('matthias-au-quai')]).toEqual(['msr-quai-tragedie', false]); repondre('fin'); expect([ou(), get().vessel?.wounds?.current, objectifs().includes('msr-ch8-bureau')]).toEqual([COL, 1, true]);
  });

  it('partis tôt, on arrive avant la lampe : on court, ou on marche dessus', () => {
    entrer(); repondre('fin'); unPas(); lire(); unPas(); lire(); toucher('la-sortie-du-manoir', 'partir'); suivre('tot', 'partir'); expect([ou(), su('parti-tot')]).toEqual([QUAI, true]); unPas(); expect(dialogue()).toBe('msr-quai-silhouette'); repondre('eteindre'); expect([dialogue(), su('barge-sauvee')]).toEqual(['msr-quai-marche-dessus', true]); repondre('suite'); expect(dialogue()).toBe('msr-quai-la-garde'); repondre('fin'); expect(entite('sergent-du-port')).toBeUndefined();
    toucher('la-barre-au-quai-sept', 'dormir'); dormir(); expect([dialogue(), su('jour-3')]).toEqual(['msr-quai-matin-calme', true]);
  });
});

describe('une caisse pour Middenheim (MSR, pages 134 à 138)', () => {
  const devant = (flags: Record<string, boolean>) => { a(BUREAU, { ...flags, 'msr-ch8-jour-3': true }, 9); unPas(); expect([dialogue(), su('matthias-assis')]).toEqual(['msr-bur-matthias', true]); };

  it('le contrat retourné paie la barge, et la caisse part pour Middenheim', () => {
    devant(BRULEE); repondre('bateau'); const xp = px(); repondre('memoire', 1); expect([dialogue(), su('reparations'), gagnes(xp)]).toEqual(['msr-bur-effectivement', true, tous(20)]); repondre('suite'); expect(offertes()).not.toContain('bateau'); const avant = sous(); suivre('offre', 'signer'); expect([dialogue(), sous() > avant, get().flags['pdt-caisse'], objectifs().includes('pdt-ch1-livrer')]).toEqual(['msr-bur-trois-choses', true, true, true]); repondre('fin'); expect(dialogue()).toBe('msr-bur-au-retour'); lire();
    toucher('l-escalier-vers-le-quai', 'descendre'); expect(ou()).toBe(QUAI); unPas(); voir('alex-au-quai'); repondre('monter'); expect([get().vessel, get().possessions.map((p) => p.uid)]).toEqual([null, ['la-barge']]); suivre('taxes', 'dormir', 'fin'); dormir(); expect([ou(), su('clos')]).toEqual([TOUR, true]);
  });

  it('la mémoire manque, la loi manque : la barge est perdue', () => {
    devant(BRULEE); repondre('bateau'); repondre('memoire', RATE); expect(dialogue()).toBe('msr-bur-rien-ne-revient'); repondre('suite'); suivre('offre', 'signer'); lire(); toucher('l-escalier-vers-le-quai', 'descendre'); unPas(); voir('alex-au-quai'); repondre('monter'); expect([get().vessel, get().possessions]).toEqual([null, []]);
  });

  it('la lettre du poêle nomme le piège ; refuser la caisse laisse partir, à ses frais', () => {
    devant(BRULEE); suivre('offre', 'fin'); toucher('le-poele', 'fouiller'); repondre('fouiller', 1); expect(su('lettre-lue')).toBe(true); get().fenetreFermer('document'); expect(dialogue()).toBe('msr-bur-la-lettre'); const xp = px(); repondre('piege'); expect(gagnes(xp)).toEqual(tous(20)); lire();
    voir('matthias-au-bureau'); suivre('offre', 'non', 'partir'); expect([dialogue(), su('regle'), get().flags['pdt-caisse']]).toEqual(['msr-bur-sans-caisse', true, undefined]); lire(); creditBourse(get, banc.setState, get().party[0].id, { gold: 9, silver: 0, brass: 0 }, SOURCE_DE_TEST); toucher('l-escalier-vers-le-quai', 'descendre'); unPas(); voir('alex-au-quai'); const avant = sous(); repondre('monter'); expect([sous() < avant, dialogue()]).toEqual([true, 'msr-quai-saumon-bleu']);
  });

  it('la barge sauvée : l’avance, la caisse, et l’on rentre sur son propre pont', () => {
    devant({ ...SAUVEE, 'msr-ch8-avance': true }); expect(get().dialogue?.nodeId).toBe('sauvee'); repondre('avance'); expect(['msr-bur-avance-payee', 'msr-bur-avance-mangee']).toContain(dialogue()); repondre('suite'); suivre('offre', 'signer'); lire(); toucher('l-escalier-vers-le-quai', 'descendre'); unPas(); voir('alex-au-quai'); expect(offertes()).toEqual(['fin']);
    a('altdorf-le-port', { ...SAUVEE, 'msr-ch8-regle': true }); jusqua('msr-port-terminus'); repondre('fin'); expect([ou(), su('clos'), get().vessel?.uid]).toEqual([TOUR, true, 'la-barge']);
  });
});

describe('la barge à la Tour du Roc (MSR, page 136 ; PDT, pages 9 et 10)', () => {
  const arrives = (or = 0) => { a(TOUR, { ...SAUVEE, 'msr-ch8-clos': true, 'msr-barge-a-altdorf': true }, 12, or); unPas(); lire(); };

  it('Josef la prend jusqu’au printemps', () => { arrives(); voir('josef-a-la-tour'); suivre('barge', 'oui'); expect([dialogue(), get().vessel, get().possessions.map((p) => p.uid)]).toEqual(['pdt-tour-josef-capitaine', null, ['la-barge']]); lire(); voir('josef-a-la-tour'); expect(get().dialogue?.nodeId).toBe('patron'); });

  it('la courtière l’achète cent quatre-vingt-onze couronnes et cinq pistoles', () => { arrives(); voir('courtiere-en-bateaux'); const avant = sous(); suivre('vendre', 'oui'); expect([dialogue(), sous() - avant, get().vessel, get().possessions]).toEqual(['pdt-tour-barge-vendue', 191 * COURONNE + 60, null, []]); });

  it('ou la met au sec pour huit semaines', () => { arrives(5); voir('courtiere-en-bateaux'); const avant = sous(); suivre('sec', 'oui'); expect([dialogue(), avant - sous(), get().possessions.map((p) => p.uid)]).toEqual(['pdt-tour-barge-au-sec', 288, ['la-barge']]); });

  it('qui part sans y penser la laisse à quai', () => { arrives(); banc.setState({ flags: { ...get().flags, 'pdt-tour-du-roc-billets': true } }); toucher('diligence-de-la-tour', 'partir'); expect(dialogue()).toBe('pdt-tour-la-barge-seule'); repondre('partir'); expect([get().vessel, get().possessions.map((p) => p.uid)]).toEqual([null, ['la-barge']]); });
});
