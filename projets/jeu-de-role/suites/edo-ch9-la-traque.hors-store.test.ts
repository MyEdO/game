/**
 * Chapitre 9 (EDO, pages 100 à 104) sur le paquet RÉEL, jusqu’aux quais : la confession, le meurtre, le mur, la cellule et la nuit en ville.
 * Aucune donnée de fixture. #693
 */
import { describe, expect, it } from 'vitest';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre, aller, banc, cachee, dialogue, duo, entite, ferme, get, heureDuJour, jouerLaCampagne, lancer, objectifs, passer, passerLaNuit, repondre, sonner, sous,
  suivre, tomber, unPas, voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
const QUAIS = 'bogenhafen-quais', TRUITE = 'cercle-de-la-truite-d-or', ADEL = 'bogenhafen-adel-ring', MAISON = 'maison-de-magirius', DIEUX = 'bogenhafen-gottenplatz', FORT = 'bogenhafen-les-piques';
const RUE = 'fin-du-voyage', GARTEN = 'bogenhafen-garten-weg', PLACE = 'bogenhafen-dreieckeplatz';
const RATE = 99;
const su = (id: string) => get().flags[`edo-ch9-${id}`] === true;
const noeud = () => get().dialogue?.nodeId;
const ou = () => get().scene?.id;
const stade = (indice: string) => get().clues[`edo-ch9-indice-${indice}`]?.stadeCourant;
const objets = () => get().party.map((h) => (h.items ?? []).filter((i) => i.money === undefined).length);
/** Lit le document remis, et le referme. */
const lire = (id: string) => { repondre(id); expect(get().document).toBeTruthy(); get().fenetreFermer('document'); if (get().pendingLoot) get().fenetreFermer('butin'); };

/** Le quatrième jour de l’enquête, dans `scene`, `heure` sonnée, dix couronnes en poche ; le temple a été vu, sauf avis contraire. */
function jour4(scene: string, heure: number, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, {
    'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, 'edo-ch7-demon-vu': true, 'edo-ch7-clos': true, 'edo-ch8-jour-2': true, 'edo-ch8-jour-3': true, 'edo-ch8-jour-4': true, 'edo-ch8-clos': true, ...flags,
  });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 10, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  sonner(heure);
}
const SOIR = { 'edo-ch9-commence': true, 'edo-ch9-message': true }, TRAQUES = { ...SOIR, 'edo-ch9-traque': true, 'edo-ch9-accuses': true, 'edo-ch8-recherche': true };

describe('l’horloge (EDO, pages 100 et 104 à 106)', () => {
  it('le quatrième jour sonne seize heures, puis chaque heure de la nuit ; sans personne pour l’arrêter, la porte s’ouvre et la ville tombe', () => {
    lancer(duo(), RUE, { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, 'edo-ch7-sorti': true });
    creditBourse(get, banc.setState, get().party[0].id, { gold: 5, silver: 0, brass: 0 }, SOURCE_DE_TEST);
    aller(18, 18); suivre('auberge', 'dormir'); passerLaNuit(); draineCascade(banc.getState);
    passer(72); expect([get().flags['edo-ch8-jour-4'], su('commence')]).toEqual([true, false]);
    const jusqua = (h: number, m: number) => { const t = get().gameTime % 1440; passer((h * 60 + m - t) / 60); };
    jusqua(16, 1); expect(su('commence')).toBe(true);
    const nuit = () => ['franz', 'ordo', 'victime', 'sang', 'rituel', 'parchemin', 'anneau'].filter((x) => su(`nuit-${x}`)).length;
    jusqua(19, 45); expect(nuit()).toBe(1);
    jusqua(22, 1); expect(nuit()).toBe(5);
    jusqua(23, 51); expect([nuit(), su('porte-ouverte')]).toEqual([7, false]);
    jusqua(23, 56); expect(su('porte-ouverte')).toBe(true);
    passer(3); expect(su('puits-gagne')).toBe(true);
  });
});

describe('la confession (EDO, page 100)', () => {
  it('Magirius trouve le groupe le matin, l’emmène à la Truite et dit la nuit, sans savoir où', () => {
    jour4(QUAIS, 8); aller(25, 17); expect(dialogue()).toBe('edo-ch9-la-visite');
    repondre('suivre'); expect(ou()).toBe(TRUITE);
    aller(8, 8); expect(dialogue()).toBe('edo-ch9-confession');
    suivre('ecouter', 'temple', 'nuit', 'demander'); expect(stade('confession')).toBe('nuit');
    lire('papier'); repondre('fin'); unPas(); expect([su('lettre'), ou()]).toEqual([true, PLACE]);
  });
});

describe('chez Magirius (EDO, pages 100 à 102)', () => {
  it('le message, le valet, le corps, le mot sous le bureau, puis le mur et la nuit', () => {
    jour4(ADEL, 16, { 'edo-ch9-commence': true });
    unPas(); expect(dialogue()).toBe('edo-ch9-le-message'); lire('lire'); ferme();
    aller(18, 33); expect(dialogue()).toBe('edo-ch9-a-la-porte');
    repondre('entrer'); unPas(); expect([ou(), dialogue()]).toEqual([MAISON, 'edo-ch9-l-antichambre']);
    suivre('entrer', 'tour'); expect([dialogue(), cachee('corps-de-magirius')]).toEqual(['edo-ch9-le-corps', false]);
    repondre('poches'); lire('tiroirs'); suivre('retour', 'panneau'); expect([dialogue(), stade('entpt'), stade('herzen')]).toEqual(['edo-ch9-le-panneau', 'vu', 'vu']);
    repondre('comprendre', 1); expect([dialogue(), stade('entpt'), su('entrepot')]).toEqual(['edo-ch9-entrepot', 'compris', true]);
    repondre('fin'); expect(dialogue()).toBe('edo-ch9-au-meurtre');
    suivre('valet', 'regarder', 'fuir'); expect([dialogue(), su('traque')]).toEqual(['edo-ch9-le-mur-1', true]);
    for (let i = 0; i < 5 && dialogue()?.startsWith('edo-ch9-le-mur'); i++) repondre('grimper', 1);
    expect(['edo-ch9-sur-le-mur', 'edo-ch9-d-un-cheveu']).toContain(dialogue());
    repondre('suspendre', 1); expect(dialogue()).toBe('edo-ch9-les-voisins');
    repondre('courir', 1); unPas(); expect([ou(), dialogue(), heureDuJour()]).toEqual([DIEUX, 'edo-ch9-le-point', 19]);
    suivre('lune', 'fin'); expect(objectifs()).toContain('edo-ch9-l-entrepot');
  });

  it('le mot illisible, la première vieille venue le lit', () => {
    jour4(DIEUX, 20, { ...TRAQUES, 'edo-ch9-panneau-vu': true, 'edo-ch9-ronde-gottenplatz': true }); unPas(); draineCascade(banc.getState); ferme();
    voir('veilleur-de-nuit-de-la-gottenplatz'); repondre('mot'); expect([su('entrepot'), stade('entpt')]).toEqual([true, 'compris']);
  });
});

describe('la cellule (EDO, page 102)', () => {
  it('pris, le groupe perd ses affaires, les retrouve chez Baumann pour cinq couronnes', () => {
    jour4(RUE, 20, { ...TRAQUES, 'edo-ch8-baumann-vend': true }); const avant = objets(), bourse = sous(); expect(avant[1]).toBeGreaterThan(0);
    aller(14, 18); expect([dialogue(), cachee('ronde-1-fin-du-voyage')]).toEqual(['edo-ch9-ronde', false]);
    repondre('rendre'); unPas(); expect([ou(), get().flags['edo-ch8-en-cellule'], objets(), sous()]).toEqual([FORT, true, [0, 0], 0]);
    expect(dialogue()).toBe('edo-ch9-condamnes');
    repondre('fin'); repondre('chercher', 1); suivre('pousser', 'ramper'); expect([ou(), objets()]).toEqual(['egouts-de-bogenhafen', [0, 0]]);
    get().quitterLaScene(FORT); voir('franz-baumann-au-comptoir'); repondre('affaires'); expect([dialogue(), objets(), bourse - sous()]).toEqual(['edo-ch8-affaires-rendues', avant, 1200]);
  });
});

describe('la ville, la nuit (EDO, page 103)', () => {
  it('le Guet se sème en trois coins de rue, au jet du moins doué ; à la troisième faute, il passe tout droit', () => {
    jour4(RUE, 20, TRAQUES); aller(14, 18); repondre('courir', 1); expect(dialogue()).toBe('edo-ch9-poursuite-semes'); ferme();
    aller(14, 18); expect(dialogue()).toBeUndefined();
    jour4(RUE, 20, TRAQUES); aller(14, 18); repondre('courir', RATE); repondre('courir', RATE); repondre('courir', RATE);
    expect([dialogue(), get().party.every((h) => h.conditions.some((c) => c.id === 'extenue'))]).toEqual(['edo-ch9-poursuite-chance', true]);
  });

  it('la ronde battue s’en va par terre ; battu, on se réveille en cellule', () => {
    jour4(RUE, 20, TRAQUES); aller(14, 18); repondre('battre');
    abattre(...[1, 2, 3, 4, 5].map((i) => `ronde-${i}-fin-du-voyage`)); expect([dialogue(), entite('ronde-1-fin-du-voyage')]).toEqual(['edo-ch9-ronde-battue', undefined]);
    jour4(RUE, 20, TRAQUES); aller(14, 18); repondre('battre'); tomber(); unPas(); expect([ou(), get().flags['edo-ch8-en-cellule']]).toEqual([FORT, true]);
  });

  it('les portes sont gardées', () => {
    jour4(QUAIS, 20, { ...TRAQUES, 'edo-ch9-mutants-vus': true }); aller(44, 15); draineCascade(banc.getState);
    expect([ou(), dialogue()]).toEqual([QUAIS, 'edo-ch9-porte-gardee']);
  });

  it('un incendiaire porte le visage de l’un des héros', () => {
    jour4(GARTEN, 20, TRAQUES); aller(20, 14); expect(dialogue()).toBe('edo-ch9-incendie');
    repondre('torche'); expect([noeud(), stade('sosie')]).toEqual(['foule', 'vu']);
  });
});
