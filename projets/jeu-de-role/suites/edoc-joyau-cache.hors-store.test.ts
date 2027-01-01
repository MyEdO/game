/**
 * « L'Affaire du joyau caché » (EDOC, pages 90 à 100) sur le paquet RÉEL : l'avis, les Lances croisées, la bombe, le gouffre, le château, la cave.
 * Aucune donnée de fixture. #694
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre, aller, banc, combattant, dialogue, duo, entite, gagnes, get, heureDuJour, jouerLaCampagne, lancer, objectifs, offertes, px, repondre, sous, suivre, toucher, tomber, unPas, voir, derniere,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, COUR = 'auberge-des-sept-rayons', LANCES = 'lances-croisees', CAVE = 'cave-des-lances-croisees', GOUFFRE = 'le-gouffre', CHATEAU = 'chateau-des-fleches-noires', OUBLIETTES = 'oubliettes-des-fleches-noires', TOUR = 'tour-des-fleches';
const su = (id: string) => get().flags[`edoc-${id}`] === true;
const ou = () => get().scene?.id;
const vies = () => get().party.map((h) => h.wounds.current);
const possede = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).length;
/** `scene`, une partie avancée jusqu'aux drapeaux `flags`, dix couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, flags);
  creditBourse(get, banc.setState, get().party[0].id, { gold: 10, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}
/** Un pas, et la page que le lieu ouvre, par son nom. */
const ouvre = () => { if (!get().dialogue) unPas(); return dialogue(); };
const ENGAGE = { 'edoc-joyau-engage': true }, ACCEPTE = { ...ENGAGE, 'edoc-joyau-accepte': true, 'edoc-joyau-prime': true };

describe('l’avis et l’auberge (EDOC, pages 90 à 95)', () => {
  it('un homme tombe dans la cour, deux papiers sur la lame ; le lieu entre sur la carte', () => {
    a(COUR); aller(18, 27);
    for (let i = 0; i < 6 && dialogue() !== 'edoc-joyau-avis-titube'; i++) { if (get().dialogue) derniere(); else unPas(); }
    suivre('lire', 'aller'); expect([su('joyau-engage'), objectifs().includes('edoc-joyau'), dialogue()]).toEqual([true, true, 'edoc-joyau-avis-en-route']);
  });

  it('Kellerman engage, le comte double la mise d’un plateau, et la nuit commence', () => {
    a(LANCES, ENGAGE); unPas(); expect([dialogue(), heureDuJour()]).toEqual(['edoc-lances-le-soir', 20]); repondre('fin');
    voir('lauengram'); suivre('travail'); expect(ouvre()).toBe('edoc-lances-kellerman');
    suivre('muets', 'oui', 'vous', 'accepter'); expect([ouvre(), su('joyau-accepte')]).toEqual(['edoc-lances-la-chambre', true]);
    repondre('suivre'); expect(ouvre()).toBe('edoc-lances-le-comte'); suivre('ecouter', 'attraper');
    expect([ouvre(), possede('plateau-des-drakensberg'), su('joyau-prime')]).toEqual(['edoc-lances-la-nuit', 1, true]);
  });

  /** La nuit ouverte dans la chambre, l'engagement pris. */
  function laNuit(): void {
    a(LANCES, ENGAGE); unPas(); repondre('fin'); voir('lauengram'); repondre('travail'); ouvre(); suivre('muets', 'oui', 'vous', 'accepter'); ouvre(); repondre('non'); expect(ouvre()).toBe('edoc-lances-la-nuit');
  }

  it('la bombe arrachée de sa mèche : personne ne saigne, et Lauengram a une heure d’avance', () => {
    laNuit(); repondre('veiller'); expect(dialogue()).toBe('edoc-lances-la-bombe');
    const vie = vies(); suivre('courir'); expect(dialogue()).toBe('edoc-lances-la-meche'); repondre('arracher');
    expect([dialogue(), vies()]).toEqual(['edoc-lances-dejouee', vie]);
    repondre('courir'); expect([ouvre(), ou()]).toEqual(['edoc-gouffre-chasse', GOUFFRE]);
    repondre('tirer'); expect([dialogue(), su('joyau-lauengram-pris')]).toEqual(['edoc-gouffre-tombe', true]);
  });

  it('la bombe manquée : douze Blessures, une chambre en moins, trois couronnes ou une promesse', () => {
    laNuit(); repondre('dormir'); expect(dialogue()).toBe('edoc-lances-la-bombe-endormis');
    repondre('courir', RATE); expect([dialogue(), su('joyau-averti')]).toEqual(['edoc-lances-soufflee', true]);
    repondre('fin'); const argent = sous(); repondre('payer'); expect([argent - sous(), dialogue()]).toEqual([720, 'edoc-lances-depart']);
    repondre('marcher'); expect(ou()).toBe(GOUFFRE);
  });

  it('Lauengram suivi dans la cour : les patrouilleurs l’emmènent, et le château ne sait rien', () => {
    laNuit(); repondre('guetter'); expect(dialogue()).toBe('edoc-lances-sur-le-toit'); repondre('sauter'); abattre('lauengram-dans-la-cour');
    expect([dialogue(), su('joyau-lauengram-pris'), su('joyau-averti')]).toEqual(['edoc-lances-rendu', true, false]);
  });
});

describe('le gouffre (EDOC, page 96)', () => {
  it('un par un, le pont tient', () => {
    a(GOUFFRE, ACCEPTE); aller(18, 26); if (ouvre() === 'edoc-gouffre-la-foret') repondre('fin');
    aller(18, 19); expect(dialogue()).toBe('edoc-gouffre-le-pont'); suivre('un-par-un', 'fin');
    expect(get().partyPos).toMatchObject({ x: 18, y: 8 });
    aller(18, 2); expect(ou()).toBe(CHATEAU);
  });
});

describe('le château (EDOC, pages 97 à 100)', () => {
  it('engagés à la porte, ils montent sur parole ; Annalisa rase sa tête, et Manchettes a lu', () => {
    a(CHATEAU, ACCEPTE); aller(23, 30); expect(dialogue()).toBe('edoc-chateau-qui-va-la');
    const avant = px(); repondre('engager'); expect([dialogue(), gagnes(avant), su('chateau-hotes')]).toEqual(['edoc-chateau-engages', [10, 10], true]); repondre('fin');
    toucher('porte-de-la-tour', 'monter'); repondre('attendue'); expect([ouvre(), ou()]).toEqual(['edoc-tour-la-porte', TOUR]);
    repondre('frapper'); expect(ouvre()).toBe('edoc-tour-elle'); suivre('non', 'flamme', 'suite', 'tete', 'attendre', 'retour');
    expect([su('joyau-sait-rien'), su('joyau-rase'), get().dialogue?.nodeId]).toEqual([true, true, 'causer']);
    suivre('partir', 'fin'); expect(ou()).toBe(CHATEAU);
    voir('manchettes'); suivre('secret', 'partir'); expect([su('joyau-secret'), su('joyau-manchettes')]).toEqual([true, true]);
  });

  it('les mains en l’air : la cellule, et un très petit halfling avec une louche', () => {
    a(CHATEAU, ACCEPTE); aller(23, 30); suivre('rendre', 'suivre'); expect([ouvre(), ou(), su('joyau-captures')]).toEqual(['edoc-oubliettes-au-cachot', OUBLIETTES, true]);
    repondre('attendre'); expect(dialogue()).toBe('edoc-oubliettes-la-louche'); repondre('sortir');
    expect([su('joyau-manchettes'), su('oubliettes-dans-la-place')]).toEqual([true, true]);
  });

  it('par le chêne creux, la fosse : le happeur mange, on sort au dessert', () => {
    a(CHATEAU, ACCEPTE); toucher('chene-creux', 'regarder'); repondre('descendre'); expect(ou()).toBe(OUBLIETTES);
    aller(20, 13); expect(dialogue()).toBe('edoc-oubliettes-sous-la-dalle'); repondre('pousser'); expect(ouvre()).toBe('edoc-oubliettes-la-fosse');
    const argent = sous(); repondre('nourrir'); expect(argent - sous()).toBe(48);
    expect(su('oubliettes-bete-reglee')).toBe(true);
  });

  it('la lanterne du chêne se décroche, et elle éclaire', () => {
    a(CHATEAU, ACCEPTE); toucher('chene-creux', 'regarder'); repondre('lanterne'); expect(ou()).toBe(OUBLIETTES);
    expect(get().party[0].items!.some((i) => i.trappingId === 'lanterne' && i.equipped)).toBe(true);
  });

  it('Lauengram arrivé le premier : quatre Flèches dans le boyau, et la défaite mène au cachot', () => {
    a(OUBLIETTES, { ...ACCEPTE, 'edoc-joyau-averti': true }); aller(8, 15); expect(dialogue()).toBe('edoc-oubliettes-embuscade');
    repondre('battre'); tomber(); expect([ouvre(), su('joyau-captures')]).toEqual(['edoc-oubliettes-au-cachot', true]);
  });

  /** Dans la chambre de la tour, la Flèche noire devant soi. */
  function chezElle(flags: Record<string, boolean> = {}): void { a(TOUR, { ...ACCEPTE, 'edoc-tour-vue': true, ...flags }); voir('annalisa-kessler'); expect(get().dialogue?.nodeId).toBe('causer'); }

  it('prise au bord du puits, le tatouage se lit : la cave des Lances croisées', () => {
    chezElle({ 'edoc-joyau-sait-rien': true }); repondre('venir'); abattre('annalisa-kessler'); expect(dialogue()).toBe('edoc-tour-au-puits');
    repondre('saisir'); suivre('tondre', 'fin'); expect([su('joyau-prise'), su('joyau-secret'), entite('annalisa-kessler')]).toEqual([true, true, undefined]);
    const argent = sous(); toucher('coffre-d-annalisa', 'ouvrir'); repondre('ouvrir'); expect(sous() - argent).toBe(15 * 240);
  });

  it('la corde, le lustre, et les bougies : elle s’envole', () => {
    chezElle(); repondre('venir'); abattre('annalisa-kessler'); repondre('saisir', RATE); expect([dialogue(), su('joyau-envolee')]).toEqual(['edoc-tour-envolee', true]);
  });

  it('alliée contre le comte, elle dit la cave ; le chemin du retour finit au soleil couchant', () => {
    chezElle({ 'edoc-joyau-sait-rien': true, 'edoc-joyau-rase': true }); suivre('comte', 'suite', 'ensemble'); expect([dialogue(), su('joyau-alliee')]).toEqual(['edoc-tour-alliee', true]);
    repondre('fin'); expect([ou(), su('joyau-secret')]).toEqual([CHATEAU, true]);
    aller(23, 44); repondre('fin'); aller(23, 46); expect(dialogue()).toBe('edoc-chateau-partir'); suivre('rentrer', 'fin');
    expect([ouvre(), ou(), heureDuJour()]).toEqual(['edoc-lances-le-retour', LANCES, 17]);
  });
});

describe('le comte et la vieille pierre (EDOC, page 100)', () => {
  const RETOUR = { ...ACCEPTE, 'edoc-joyau-retour': true };
  it('Kellerman est mort, et Bruno s’essuie les mains', () => {
    a(LANCES, RETOUR); aller(24, 7); expect(dialogue()).toBe('edoc-lances-le-mort');
    repondre('bruno'); expect(dialogue()).toBe('edoc-lances-bruno-regarde'); repondre('fin'); expect(entite('kellerman')).toBeUndefined();
  });

  it('jamais présenté au comte : il se nomme avant de réclamer', () => {
    a(LANCES, { ...RETOUR, 'edoc-joyau-prime': false }); voir('comte-von-drakensberg'); expect(get().dialogue?.nodeId).toBe('enfin'); repondre('suite'); expect(get().dialogue?.nodeId).toBe('revoila');
  });

  it('la tête sur la table : vingt-cinq couronnes, et la porte', () => {
    a(LANCES, { ...RETOUR, 'edoc-joyau-tete': true }); voir('comte-von-drakensberg'); expect(get().dialogue?.nodeId).toBe('revoila');
    const argent = sous(); suivre('tete', 'partir'); expect([sous() - argent, su('joyau-regle')]).toEqual([25 * 240, true]);
  });

  it('le secret vendu au comte se paie le même prix', () => {
    a(LANCES, { ...RETOUR, 'edoc-joyau-secret': true }); voir('comte-von-drakensberg'); const argent = sous(); repondre('cave');
    expect([sous() - argent, dialogue()]).toEqual([25 * 240, 'edoc-lances-vendu']);
  });

  function laPierre(flags: Record<string, boolean> = {}): void {
    a(CAVE, { ...RETOUR, 'edoc-joyau-secret': true, ...flags }); toucher('la-vieille-pierre', 'regarder'); repondre('prendre'); expect(dialogue()).toBe('edoc-lances-cave-le-comte');
  }

  it('seuls contre le comte, Bruno et quatre lances : la Flamme bleue change de sac', () => {
    laPierre(); expect(offertes()).toEqual(['donner', 'battre']); repondre('battre'); abattre('comte-a-la-cave');
    expect([dialogue(), possede('flamme-bleue')]).toEqual(['edoc-lances-cave-gagnee', 1]); repondre('fin'); expect([su('joyau-regle'), objectifs().includes('edoc-joyau')]).toEqual([true, false]);
  });

  it('les Flèches sortent d’un tonneau ; la pierre se garde ou se donne', () => {
    laPierre({ 'edoc-joyau-alliee': true, 'edoc-joyau-rase': true }); repondre('annalisa'); expect(get().dialogue?.nodeId).toBe('fleche'); repondre('battre');
    expect(combattant('annalisa-a-la-cave')).toBeTruthy(); abattre('comte-a-la-cave'); expect(dialogue()).toBe('edoc-lances-cave-partage'); repondre('garder');
    expect([possede('flamme-bleue'), su('joyau-regle')]).toEqual([1, true]);
  });

  it('assommés dans le noir, on se réveille sans la pierre', () => {
    laPierre(); repondre('battre'); tomber(); expect([dialogue(), possede('flamme-bleue'), su('joyau-regle')]).toEqual(['edoc-lances-cave-perdue', 0, true]);
  });
});
