/**
 * Chapitre 8 (EDO, pages 81 à 97) sur le paquet RÉEL, le jour : le tribunal, l’hôtel de ville, la Guilde, les dieux, la Fosse et le Fort.
 * Aucune donnée de fixture. #692
 */
import { describe, expect, it } from 'vitest';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  aller, apprend, banc, cachee, dialogue, duo, entite, ferme, gagnes, get, jouerLaCampagne, lancer, objectifs, offertes, parler, passer, passerLaNuit,
  px, repondre, sonner, sous, suivre, toucher, unPas, voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
const PLACE = 'bogenhafen-dreieckeplatz', FORT = 'bogenhafen-les-piques', EGOUTS = 'egouts-de-bogenhafen', HOTEL = 'bogenhafen-hotel-de-ville', GUILDE = 'bogenhafen-guilde-des-marchands';
const TRUITE = 'cercle-de-la-truite-d-or', VERENA = 'temple-de-verena', DIEUX = 'bogenhafen-gottenplatz', FOSSE = 'bogenhafen-la-fosse', FOIRE = 'schaffenfest';
const JUGE = 'appartements-de-richter';
const RATE = 99;
const su = (id: string) => get().flags[`edo-ch8-${id}`] === true;
const noeud = () => get().dialogue?.nodeId;
const ou = () => get().scene?.id;
const tient = (objet: string) => get().party.some((h) => h.items?.some((i) => i.trappingId === objet));
const stade = (indice: string) => get().clues[`edo-ch8-indice-${indice}`]?.stadeCourant;

/** Le groupe dans `scene`, au jour `jour` de l’enquête, `heure` sonnée, dix couronnes en poche. Il a vu le temple, sauf avis contraire. */
function enquete(scene: string, jour: 1 | 2 | 3 | 4, heure: number, flags: Record<string, boolean> = {}): void {
  const jours = [2, 3, 4].filter((j) => j <= jour).map((j) => [`edo-ch8-jour-${j}`, true]);
  lancer(duo(), scene, { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, 'edo-ch7-demon-vu': true, 'edo-ch7-clos': true, ...Object.fromEntries(jours), ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 10, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  sonner(heure);
}

describe('le calendrier (EDO, pages 81 à 84)', () => {
  it('le chapitre 7 clos, trois aubes ouvrent les trois jours suivants', () => {
    lancer(duo(), 'fin-du-voyage', { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, 'edo-ch7-sorti': true });
    creditBourse(get, banc.setState, get().party[0].id, { gold: 5, silver: 0, brass: 0 }, SOURCE_DE_TEST);
    aller(18, 18); suivre('auberge', 'dormir'); passerLaNuit(); draineCascade(banc.getState);
    expect(get().flags['edo-ch7-clos']).toBe(true);
    const jours = () => [2, 3, 4].filter((j) => su(`jour-${j}`));
    expect(jours()).toEqual([]);
    passer(24); expect(jours()).toEqual([2]);
    passer(24); expect(jours()).toEqual([2, 3]);
    passer(24); expect([jours(), su('clos')]).toEqual([[2, 3, 4], true]);
  });

  it('le premier matin, la ville ne sait rien', () => {
    enquete(PLACE, 1, 9); aller(20, 20); expect(dialogue()).toBe('edo-ch8-premier-matin');
    enquete(PLACE, 1, 9, { 'edo-ch7-demon-vu': false }); aller(20, 20); expect(dialogue()).toBe('edo-ch8-premier-matin-sourd');
  });
});

describe('le juge Richter (EDO 58 l.9-73)', () => {
  /** Devant la tente, les pages du chapitre 6 refermées. */
  const auTribunal = () => { aller(28, 22); for (let i = 0; i < 3 && dialogue()?.startsWith('edo-ch6'); i++) { ferme(); unPas(); } };
  it('reçu après un quart d’heure ; averti du temple, il est malade le soir même', () => {
    enquete(FOIRE, 1, 10);
    const avant = px(), t = get().gameTime;
    auTribunal(); expect(dialogue()).toBe('edo-ch8-andrea');
    repondre('attendre'); expect([dialogue(), get().gameTime - t]).toEqual(['edo-ch8-richter', 15]);
    repondre('temple'); expect([noeud(), su('richter-informe'), gagnes(avant)]).toEqual(['temple', true, [5, 5]]);
    ferme(); passer(5); expect(su('richter-malade')).toBe(true);
  });

  it('malade, sa greffière accuse le capitaine ; sa gouvernante cède, et la fièvre reçoit un nom', () => {
    enquete(FOIRE, 2, 10, { 'edo-ch8-richter-informe': true, 'edo-ch8-richter-malade': true });
    auTribunal(); expect(noeud()).toBe('malade');
    repondre('avant', 1); expect([noeud(), stade('faux-capitaine')]).toEqual(['parle', 'visite']);
    enquete(JUGE, 2, 10, { 'edo-ch8-richter-malade': true });
    aller(4, 7); expect(dialogue()).toBe('edo-ch8-gertie');
    repondre('entrer', RATE); expect(su('gertie-ouvre')).toBe(false); ferme();
    parler('gertie'); repondre('entrer', 1); suivre('attendre', 'fin');
    voir('juge-malade'); expect(offertes()).not.toContain('examiner'); repondre('fin');
    apprend('savoir', 'medecine'); voir('juge-malade'); repondre('examiner', 1);
    expect([su('diagnostic'), stade('fievre')]).toEqual([true, 'nom']);
  });

  it('le remède porté au docteur Heichtdorn sauve le juge', () => {
    enquete(FORT, 2, 10, { 'edo-ch8-richter-malade': true, 'edo-ch8-diagnostic': true });
    voir('reinhold-heichtdorn'); repondre('diagnostic');
    expect([su('richter-soigne'), stade('karl')]).toEqual([true, 'medecin']);
  });
});

describe('l’hôtel de ville (EDO 58 l.75-147)', () => {
  it('le greffier cède dix pistoles par tête, à qui attend', () => {
    enquete(HOTEL, 1, 9); voir('greffier-arbeitwert');
    const avant = sous(), t = get().gameTime;
    suivre('payer', 'plaider', 'attendre');
    expect([dialogue(), sous() - avant, get().gameTime - t >= 20]).toEqual(['edo-ch8-dix-pistoles', 240, true]);
  });

  it('Teugen reçoit dans le noir ; bien regardé, il montre ses dents ; ensuite, on ne passe plus', () => {
    enquete(HOTEL, 1, 9); voir('greffier-arbeitwert');
    repondre('conseiller'); repondre('charme', 1); expect(su('teugen-consent')).toBe(true); ferme();
    voir('johannes-teugen'); repondre('regarder', 1);
    expect([dialogue(), stade('teugen')]).toEqual(['edo-ch8-dents', 'dents']);
    suivre('fin', 'ordo'); expect(stade('ordo')).toBe('teugen');
  });

  it('les archives sont gardées, et la nuit ferme les portes', () => {
    enquete(HOTEL, 2, 10); aller(3, 3); unPas(); expect([ou(), dialogue()]).toEqual([PLACE, 'edo-ch8-escorte-des-archives']);
    enquete(HOTEL, 2, 22, { 'edo-ch8-lune-2': true }); aller(5, 7); unPas(); expect([ou(), dialogue()]).toEqual([PLACE, 'edo-ch8-hotel-la-nuit']);
  });

  it('qui n’a pas trouvé le temple n’en parle à personne, et ne connaît pas l’Ordo (EDO, page 81)', () => {
    enquete(HOTEL, 1, 9, { 'edo-ch7-demon-vu': false }); voir('greffier-arbeitwert'); expect(offertes()).not.toContain('temple');
    enquete(GUILDE, 1, 11, { 'edo-ch7-demon-vu': false }); voir('employe-de-la-guilde'); expect(offertes()).not.toContain('ordo');
  });
});

describe('Magirius (EDO 58 l.404-448)', () => {
  it('offensé, puis excusé, il emmène dîner ; le dîner nomme les sept', () => {
    enquete(GUILDE, 1, 11); voir('employe-de-la-guilde'); repondre('ordo');
    expect(dialogue()).toBe('edo-ch8-magirius');
    suivre('peu', 'refuser'); expect(su('magirius-offense')).toBe(true);
    repondre('accepter'); expect([ou(), su('a-table'), su('magirius-offense')]).toEqual([TRUITE, true, false]);
  });
});

describe('la place des Dieux et la Fosse (EDO, pages 82 et 83)', () => {
  it('Ulthar désigne le groupe et se perd dans la foule ; le lendemain matin, il est mort chez lui', () => {
    enquete(DIEUX, 2, 10); aller(22, 20);
    expect([dialogue(), cachee('ulthar-sur-sa-caisse')]).toEqual(['edo-ch8-ulthar', false]);
    suivre('approcher'); repondre('suivre', 1); expect([entite('ulthar-sur-sa-caisse'), stade('ulthar')]).toEqual([undefined, 'vu']);
    enquete(FOSSE, 2, 15, { 'edo-ch8-ulthar-vu': true });
    voir('vieille-de-la-fosse'); repondre('ulthar', 1); expect(su('masure-montree')).toBe(true); ferme();
    aller(28, 7); expect([dialogue(), stade('ulthar')]).toEqual(['edo-ch8-masure', 'mort']);
    repondre('fouiller'); expect(tient('medaillon-des-teugen')).toBe(true);
  });

  it('un autel répond une fois par jour, et la première vision vaut 5 PX', () => {
    enquete(DIEUX, 1, 10);
    banc.setState((s) => ({ party: s.party.map((h, i) => (i ? h : { ...h, talents: [...h.talents, { talentId: 'visions-sacrees', times: 1 }] })) }));
    const avant = px();
    toucher('autel-de-sigmar-sur-la-place', 'prier'); repondre('vision');
    expect([dialogue(), gagnes(avant), su('vision')]).toEqual(['edo-ch8-message-sigmar', [5, 5], true]); ferme();
    toucher('autel-de-sigmar-sur-la-place', 'prier'); expect(offertes()).not.toContain('vision');
  });
});

describe('le Fort (EDO 58 l.307-321, EDO, page 102)', () => {
  it('la cellule a une dalle, et la dalle mène aux égouts', () => {
    enquete(FORT, 3, 22, { 'edo-ch8-recherche': true });
    aller(20, 9); expect([dialogue(), su('en-cellule')]).toEqual(['edo-ch8-cellule', true]);
    repondre('chercher', 1); expect(dialogue()).toBe('edo-ch8-dalle');
    suivre('pousser', 'ramper'); expect([ou(), su('en-cellule')]).toEqual([EGOUTS, false]);
  });

  it('le capitaine jure n’avoir pas quitté son bureau', () => {
    enquete(FORT, 2, 10, { 'edo-ch8-richter-malade': true, 'edo-ch8-andrea-parle': true });
    voir('sergent-de-permanence'); repondre('voir', 1); expect(dialogue()).toBe('edo-ch8-capitaine');
    repondre('emploi', 1); expect([dialogue(), stade('faux-capitaine')]).toEqual(['edo-ch8-capitaine-repond', 'bureau']);
  });

  it('le rapport au Guet n’a sa réponse que le lendemain (EDO 58 l.309-313)', () => {
    enquete(FORT, 2, 10); voir('sergent-de-permanence'); suivre('rapport', 'fin');
    voir('sergent-de-permanence'); expect(noeud()).toBe('rebonjour'); ferme();
    passer(24); voir('sergent-de-permanence'); expect(noeud()).toBe('demain');
  });
});

describe('le barème (EDO, page 97)', () => {
  it('un endroit ne vaut que deux informations, quoi qu’on y demande', () => {
    enquete(VERENA, 1, 10);
    const avant = px();
    voir('greta-harbokka'); repondre('ordo'); ferme(); parler('greta-harbokka'); repondre('ordo');
    expect(gagnes(avant)).toEqual([5, 5]);
    repondre('chercher'); repondre('don'); repondre('fin'); expect(gagnes(avant)).toEqual([10, 10]);
    expect(objectifs()).toContain('edo-ch8-ordo');
  });
});
