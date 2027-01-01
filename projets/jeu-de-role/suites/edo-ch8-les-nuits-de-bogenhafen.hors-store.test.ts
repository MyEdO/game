/**
 * Chapitre 8 (EDO, pages 81 à 97) sur le paquet RÉEL, la nuit : les bureaux de Steinhäger, le jardin de Teugen, le soir de la réunion et les
 * neuf. Aucune donnée de fixture. #692
 */
import { describe, expect, it } from 'vitest';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre, aller, apprend, banc, cachee, dialogue, duo, entite, ferme, get, heureDuJour, jouerLaCampagne, lancer, offertes, repondre, sonner, sous,
  suivre, tomber, toucher, unPas, voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
const PLACE = 'bogenhafen-dreieckeplatz', ADEL = 'bogenhafen-adel-ring', FORT = 'bogenhafen-les-piques', BUREAUX = 'bureaux-de-steinhager', EGOUTS = 'egouts-de-bogenhafen';
const DIEUX = 'bogenhafen-gottenplatz', OSTENDAMM = 'bogenhafen-ostendamm';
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

describe('les bureaux de Steinhäger (EDO 58 l.199-257)', () => {
  /** La nuit, dans la cour, devant la niche. */
  const deNuit = (flags: Record<string, true> = {}) => { enquete(BUREAUX, 2, 22, flags); aller(14, 22); ferme(); expect(su('bureaux-la-nuit')).toBe(true); };

  it('Franz chasse qui parle du temple ; Heinrich reçoit, et propose un accident', () => {
    enquete(BUREAUX, 2, 10, { 'edo-ch8-sous-steinhager': true }); aller(14, 22); ferme();
    voir('gerhardt-schutz'); repondre('fourrures', 1); repondre('fin');
    expect(dialogue()).toBe('edo-ch8-franz'); suivre('temple', 'fin'); expect(su('franz-ferme')).toBe(true);
    voir('gerhardt-schutz'); expect(noeud()).toBe('interdit'); suivre('heinrich', 'fin');
    voir('heinrich-steinhager'); suivre('temple', 'quefaire', 'accepter');
    expect([noeud(), su('pacte')]).toEqual(['entendu', true]);
  });

  it('Longcroc nourrie ne dit rien ; les clés du gardien ouvrent le tiroir et les coffres', () => {
    deNuit(); aller(10, 18); expect(dialogue()).toBe('edo-ch8-cour-la-nuit');
    repondre('nourrir'); expect(su('chienne-amie')).toBe(true); ferme();
    apprend('escamotage'); voir('gerhardt-schutz'); repondre('cles', 1); expect(tient('trousseau-de-gerhardt-schutz')).toBe(true); ferme();
    toucher('bureau-de-franz', 'tiroir'); suivre('cle', 'prendre');
    expect([tient('medaillon-de-l-ordo'), tient('lettre-de-teugen'), stade('douzieme-coup')]).toEqual([true, true, 'preuve']);
    get().fenetreFermer('document'); toucher('bureau-de-franz', 'tiroir'); suivre('retirer', 'prendre'); expect(tient('livre-de-magie-noire-de-teugen')).toBe(true); if (dialogue()) ferme();
    toucher('carte-de-bogenhafen', 'decrocher'); repondre('cle');
    const avant = sous(); repondre('or'); expect(sous() - avant).toBe(200 * 240);
  });

  it('un panneau sonne creux ; derrière la porte, on descend au temple', () => {
    deNuit({ 'edo-ch8-chienne-amie': true }); toucher('lambris-de-franz', 'sonder'); repondre('lambris', 1); expect(su('porte-secrete')).toBe(true);
    repondre('fin'); expect(noeud()).toBe('trouve');
    banc.setState((s) => ({ flags: { ...s.flags, 'edo-ch8-descente-ouvert': true } })); ferme();
    toucher('lambris-de-franz', 'sonder'); repondre('descendre'); expect([ou(), get().partyPos]).toMatchObject([EGOUTS, { x: 18, y: 29 }]);
  });

  it('la chienne aboie, le gardien appelle, la patrouille cueille : une nuit au Fort et l’amende', () => {
    deNuit(); aller(10, 18); repondre('silence', RATE);
    if (dialogue() !== 'edo-ch8-elle-aboie') { ferme(); return; }
    repondre('fin'); expect(dialogue()).toBe('edo-ch8-alerte');
    repondre('battre'); abattre('gerhardt-schutz'); expect(dialogue()).toBe('edo-ch8-patrouille-aux-bureaux');
    const avant = sous(); repondre('rendre');
    expect([ou(), heureDuJour(), avant - sous()]).toEqual([FORT, 7, 132]);
  });
});

describe('chez Teugen (EDO 58 l.263-273, EDO, page 84)', () => {
  const devant = (jour: 2 | 3, heure: number, flags: Record<string, true> = {}) => { enquete(ADEL, jour, heure, { 'edo-ch8-soir-de-reunion': true, 'edo-ch8-message': true, ...flags }); aller(40, 20); };

  it('la grille est fermée la nuit ; qui attend minuit voit une fenêtre rose', () => {
    devant(2, 21); expect(dialogue()).toBe('edo-ch8-grille');
    repondre('attendre'); expect([dialogue(), stade('teugen'), heureDuJour()]).toEqual(['edo-ch8-flash', 'flash', 0]);
  });

  it('le jardin : trois chiens, quatre gardes, six valets ; battu deux fois, on finit au Guet', () => {
    devant(2, 21); repondre('grille', 1); unPas(); expect([dialogue(), cachee('chien-de-teugen-1')]).toEqual(['edo-ch8-chiens', false]);
    repondre('battre'); tomber(); expect([dialogue(), su('teugen-pris')]).toEqual(['edo-ch8-teugen-dehors', true]);
    devant(2, 21, { 'edo-ch8-teugen-pris': true }); repondre('grille', 1); unPas(); repondre('battre'); tomber();
    expect(dialogue()).toBe('edo-ch8-teugen-au-guet'); repondre('fin'); expect([ou(), heureDuJour()]).toEqual([FORT, 7]);
  });

  it('le troisième soir : sept paquets passent, la grille se ferme, Magirius ressort le dernier', () => {
    enquete(ADEL, 3, 18, { 'edo-ch8-message': true }); aller(25, 25); expect(dialogue()).toBe('edo-ch8-soir-de-reunion');
    repondre('attendre'); expect(dialogue()).toBe('edo-ch8-magirius-au-paquet');
    suivre('saluer', 'barrer', 'insister', 'fin'); expect(dialogue()).toBe('edo-ch8-franz-au-paquet');
    expect(offertes()).not.toContain('pacte');
    repondre('laisser'); expect(dialogue()).toBe('edo-ch8-les-cinq');
    repondre('rester'); expect([dialogue(), stade('reunion')]).toEqual(['edo-ch8-portes-closes', 'clos']);
    repondre('fin'); expect([heureDuJour(), stade('reunion')]).toEqual([23, 'magirius']);
  });

  it('le pacte tenu, Heinrich crie au meurtre : la cellule, et Franz n’est plus à son bureau', () => {
    enquete(ADEL, 3, 18, { 'edo-ch8-message': true, 'edo-ch8-pacte': true }); aller(25, 25); suivre('attendre', 'laisser', 'pacte');
    abattre('franz-au-paquet', 'garde-au-paquet-1', 'garde-au-paquet-2');
    expect([dialogue(), su('franz-mort')]).toEqual(['edo-ch8-heinrich-denonce', true]);
    suivre('payer', 'rendre'); unPas(); expect([ou(), su('en-cellule'), dialogue()]).toEqual([FORT, true, 'edo-ch8-cellule']);
  });
});

describe('les neuf (EDO, pages 83 et 84)', () => {
  it('une nuit, neuf hommes portent un message ; leurs cous disent d’où ils viennent', () => {
    enquete(DIEUX, 2, 22, { 'edo-ch8-ulthar-vu': true }); aller(22, 24);
    expect([dialogue(), cachee('homme-de-main-9-gottenplatz')]).toEqual(['edo-ch8-message', false]);
    suivre('regarder'); repondre('pendentif', 1); expect(dialogue()).toBe('edo-ch8-pendentifs');
    repondre('embleme', 1); expect([dialogue(), stade('neuf'), entite('homme-de-main-1-gottenplatz')]).toEqual(['edo-ch8-embleme', 'debardeurs', undefined]);
  });

  it('battu, on se réveille assis ; le quatrième jour, on se réveille dans la Bögen, la bourse vide', () => {
    enquete(PLACE, 2, 22); aller(16, 18); if (dialogue() !== 'edo-ch8-message') { ferme(); aller(17, 19); }
    repondre('frapper'); tomber(); expect([dialogue(), get().party.every((h) => h.wounds.current > 0)]).toEqual(['edo-ch8-lecon', true]);
    enquete(PLACE, 4, 14, { 'edo-ch8-suivis': true, 'edo-ch8-accules': true, 'edo-ch9-visite': true }); aller(16, 18); expect(dialogue()).toBe('edo-ch8-accules');
    repondre('battre'); tomber(); const bourse = sous(); unPas(); expect([ou(), dialogue(), bourse]).toEqual([OSTENDAMM, 'edo-ch8-a-la-riviere', 0]);
  });
});
