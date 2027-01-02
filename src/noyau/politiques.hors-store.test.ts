/** Les politiques des factions (`noyau/politiques.ts`) : quand elles se choisissent, ce qu'elles changent à leurs compagnies, ce qui s'en écrit. MyEdO/game#8011 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { ouvrirLeBanc } from './banc.testkit';
import { cloturer } from './effets/suites';
import type { Compagnie } from './etat';
import { suivreLesPolitiques } from './politiques';
import { butsDe } from './profilsDeCompagnie';
import { A, B, C, CONQUERANTS, D, E, REGLAGE, carte, sceneDu } from './tourDeCampagne.testkit';
import type { PolitiqueDeFaction, ReglageDuTour } from './tourDeCampagne/etat';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { leveesEchues } from './tourDeCampagne/levees';
import { refusDuReglageDuTour } from './tourDeCampagne/rencontre';
import { premierTour } from './tourDeCampagne/reglage';

const ETAT = 'politique-de-la-guilde';
const SE_DEFENDRE = { defendre: 1 };
const POLITIQUE: PolitiqueDeFaction = [
  { valeur: 'assiegee', urgent: true, siMenacee: true, buts: { conquerants: SE_DEFENDRE } },
  { valeur: 'riche', when: { kind: 'flag', expr: 'or' }, buts: { conquerants: SE_DEFENDRE } },
  { valeur: 'tranquille' },
];
const DITES = { assiegee: 'La guilde a peur', riche: 'La guilde achète', tranquille: 'La guilde attend' };
const NARRATIF = { etats: [{ id: ETAT, label: 'La guilde', maison: 'fixture', politiqueDe: { id: GUILDE }, forme: { kind: 'enum', valeurs: Object.entries(DITES).map(([id, label]) => ({ id, label })) } }] } as never;
const SANS_MOTIF: Compagnie['pilotage'] = { profil: 'conquerants', dernierTour: 0 };
const politiques = (p: PolitiqueDeFaction): ReglageDuTour => ({ ...REGLAGE, politiques: { [GUILDE]: p } });

/** La guilde au lieu A, sa place, un motif en tête, et une bande de la ligue au lieu `ou`, à la clôture du tour `numero`, de `jours` jours. */
function banc(ou = E, jours = 1, numero = 2) {
  const b = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
  const bande = (id: string, faction: typeof GUILDE, lieu: typeof A): Compagnie =>
    ({ id, label: id, faction, reserve: [{ heros: combattantDeTest({ id: `h-${id}`, camp: 'groupe', label: id }), lieu: null }], position: { lieu }, richesseVersee: true, pilotage: { profil: 'conquerants', motif: { but: 'conquerir', cible: { lieu: B } } } }) as never;
  b.setState((s) => ({
    reglageDuTour: politiques(POLITIQUE), worldMap: carte(), campaignNarratif: NARRATIF, profilsDeCompagnie: { conquerants: CONQUERANTS },
    compagnies: [...s.compagnies, bande('guilde', GUILDE, A), bande('ligue', LIGUE, ou)], tourDeCampagne: premierTour(s.gameTime - jours * MINUTES_PER_DAY, 1, numero),
  }));
  const compagnie = (id: string) => b.getState().compagnies.find((c) => c.id === id)!;
  return {
    b, compagnie, suivre: () => suivreLesPolitiques(b.getState, b.setState), politique: () => b.getState().etats[ETAT],
    dites: () => b.getState().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'politique' ? [fait.choix.nom] : [])),
  };
}

describe('la politique d’une faction', () => {
  it('se choisit au premier choix recevable, sans rien dire au premier tour ; une faction qui arrive ensuite dit le sien', () => {
    const { suivre, politique, dites, compagnie, b } = banc(E, 1, 1);
    suivre();
    expect([politique(), dites()]).toEqual(['tranquille', []]);
    expect(butsDe(b.getState(), compagnie('guilde'))).toBe(CONQUERANTS.ordres!.buts);
    const venue = banc();
    venue.suivre();
    expect([venue.politique(), venue.dites()]).toEqual(['tranquille', [DITES.tranquille]]);
  });

  it('ne se reprend qu’au premier du mois', () => {
    const reprise = (jours: number) => {
      const { suivre, politique, dites, b } = banc(E, jours);
      b.setState({ etats: { [ETAT]: 'tranquille' }, flags: { or: true } });
      suivre();
      return [politique(), dites()];
    };
    expect(reprise(0)).toEqual(['tranquille', []]);
    expect(reprise(40)).toEqual(['riche', [DITES.riche]]);
  });

  it('une menace la change aussitôt, et ses seules compagnies oublient ce qu’elles visaient', () => {
    const { suivre, politique, dites, compagnie, b } = banc(A, 0);
    b.setState({ etats: { [ETAT]: 'tranquille' } });
    suivre();
    expect([politique(), dites()]).toEqual(['assiegee', [DITES.assiegee]]);
    expect([compagnie('guilde').pilotage?.motif, compagnie('ligue').pilotage?.motif?.but]).toEqual([undefined, 'conquerir']);
    expect([butsDe(b.getState(), compagnie('guilde')), butsDe(b.getState(), compagnie('ligue'))]).toEqual([SE_DEFENDRE, CONQUERANTS.ordres!.buts]);
    b.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === 'ligue' ? { ...c, position: { lieu: E } } : c)) }));
    suivre();
    expect(politique(), 'la menace partie').toBe('tranquille');
  });
});

describe('un choix qui presse', () => {
  const PRESSEE: PolitiqueDeFaction = POLITIQUE.map((c) => (c.valeur === 'riche' ? { ...c, urgent: true } : c));
  it('se prend au cours du mois, et se quitte dès qu’il ne tient plus', () => {
    const { suivre, politique, dites, b } = banc(E, 0);
    b.setState({ reglageDuTour: politiques(PRESSEE), etats: { [ETAT]: 'tranquille' }, flags: { or: true } });
    suivre();
    b.setState({ flags: {} });
    suivre();
    expect([politique(), dites()]).toEqual(['tranquille', [DITES.riche, DITES.tranquille]]);
  });

  it('une faction qui n’a plus personne ne décide rien', () => {
    const { suivre, politique, dites, b } = banc(E, 40);
    b.setState((s) => ({ etats: { [ETAT]: 'riche' }, compagnies: s.compagnies.filter((c) => c.id !== 'guilde') }));
    suivre();
    expect([politique(), dites()]).toEqual(['riche', []]);
  });

  it('une faction sans personne dont la levée attend une Condition suit sa politique, et ne lève que sous cette Condition (#8124)', () => {
    const { suivre, politique, b } = banc(E, 40);
    const armee = { profil: 'conquerants', label: 'L’armée', rythme: { semaines: 1 }, plafond: 1, when: { kind: 'etat', etat: ETAT, value: 'riche' } } as const;
    b.setState((s) => ({ reglageDuTour: { ...politiques(POLITIQUE), levees: { [GUILDE]: armee, [LIGUE]: { ...armee, when: undefined } } }, flags: { or: true }, compagnies: s.compagnies.filter((c) => c.id !== 'guilde') }));
    const levent = () => leveesEchues(b.getState() as never).map(({ faction }) => faction);
    expect(levent(), 'avant le choix').toEqual([LIGUE]);
    suivre();
    expect([politique(), levent()]).toEqual(['riche', [GUILDE, LIGUE]]);
  });

  it('la conduite d’un choix mène la compagnie à son lieu (#8124)', () => {
    const { b, compagnie } = banc(E, 0);
    const cible = (lieu: typeof A) => {
      b.setState((s) => ({
        reglageDuTour: politiques([{ valeur: 'tranquille', conduite: { but: 'conquerir', lieu: { id: lieu } } }]), etats: { [ETAT]: 'tranquille' },
        compagnies: s.compagnies.map((c) => (c.id === 'guilde' ? { ...c, pilotage: SANS_MOTIF } : c)).filter((c) => c.id !== 'ligue'),
        tenants: {}, worldMap: { ...carte(), places: carte().places.map(({ tenant: _, ...p }) => p) },
      }));
      return ordreDeLIA(b.getState() as never, compagnie('guilde').id).motif;
    };
    expect([cible(C), cible(D)]).toEqual([C, D].map((lieu) => ({ but: 'conquerir', cible: { lieu } })));
  });

  it('une compagnie suit les buts du choix de sa faction', () => {
    const { b, compagnie } = banc(E, 0);
    const but = () => ordreDeLIA(b.getState() as never, compagnie('guilde').id).motif?.but;
    b.setState((s) => ({ etats: { [ETAT]: 'tranquille' }, compagnies: s.compagnies.map((c) => (c.id === 'guilde' ? { ...c, pilotage: SANS_MOTIF } : c)) }));
    const avant = but();
    b.setState({ etats: { [ETAT]: 'riche' } });
    expect([avant, but()]).toEqual(['conquerir', 'defendre']);
  });
});

describe('une bande levée au tour où la politique se choisit', () => {
  it('entre dans le choix de sa faction, éteinte jusque-là', () => {
    const { b, politique, dites } = banc(E, 0);
    const reglage: ReglageDuTour = { ...politiques([{ valeur: 'tranquille', when: { kind: 'not', of: { kind: 'membresVivants', faction: { id: GUILDE }, min: 1 } } }, { valeur: 'riche' }]), levees: { [GUILDE]: { profil: 'conquerants', label: 'La guilde', rythme: { semaines: 1 }, plafond: 1 } } };
    b.setState((s) => ({ reglageDuTour: reglage, etats: { [ETAT]: 'tranquille' }, compagnies: s.compagnies.filter((c) => c.id !== 'guilde') }));
    cloturer(b.getState, b.setState, undefined, [{ verbe: 'leverDesCompagnies', faction: GUILDE, nombre: 1 }, { verbe: 'passerAuTourSuivant' }]);
    expect(b.getState().compagnies.filter((c) => c.faction === GUILDE)).toHaveLength(1);
    expect([politique(), dites()]).toEqual(['riche', [DITES.riche]]);
  });
});

describe('une politique refusée au chargement', () => {
  const refus = (p: PolitiqueDeFaction) => refusDuReglageDuTour(politiques(p), { worldMap: null, profilsDeCompagnie: { conquerants: CONQUERANTS }, campaignNarratif: NARRATIF, catalogue: bibliothequeAvecLesFactions() }, sceneDu);
  it.each([
    ['une valeur que le narratif ne déclare pas', [{ valeur: 'absente' }], { motif: 'politiqueInconnue', faction: GUILDE, valeur: 'absente' }],
    ['un profil que le jeu ne déclare pas', [{ valeur: 'riche', buts: { inconnus: SE_DEFENDRE } }], { motif: 'leveeProfilInconnu', faction: GUILDE, profil: 'inconnus' }],
    ['un dernier choix qui peut manquer', [{ valeur: 'assiegee', siMenacee: true }], { motif: 'politiqueSansRepli', faction: GUILDE }],
    ['une valeur prise deux fois', [{ valeur: 'riche', urgent: true }, { valeur: 'riche' }], { motif: 'politiqueInconnue', faction: GUILDE, valeur: 'riche' }],
    ['une condition d’une faction inconnue', [{ valeur: 'riche', when: { kind: 'membresVivants', faction: { id: 'personne' }, min: 1 } }, { valeur: 'tranquille' }], { motif: 'politiqueCondition', faction: GUILDE, valeur: 'riche' }],
    ['une conduite vers un lieu absent de la carte', [{ valeur: 'riche', when: { kind: 'flag', expr: 'or' }, conduite: { but: 'conquerir', lieu: { id: 'nulle-part' } } }, { valeur: 'tranquille' }], { motif: 'politiqueConduite', faction: GUILDE, valeur: 'riche', lieu: 'nulle-part' }],
    ['un but de poids négatif', [{ valeur: 'riche', buts: { conquerants: { conquerir: -1 } } }], { motif: 'politiqueButs', faction: GUILDE, valeur: 'riche', raison: { motif: 'ordresPoids', but: 'conquerir', poids: -1 } }],
  ] as [string, PolitiqueDeFaction, object][])('%s', (_quoi, politique, attendu) => {
    expect(refus(politique)).toEqual(attendu);
  });

  it('une faction dont aucun état du narratif ne garde la politique', () => {
    expect(refusDuReglageDuTour({ ...REGLAGE, politiques: { [LIGUE]: [{ valeur: 'tranquille' }] } }, { worldMap: null, profilsDeCompagnie: {}, campaignNarratif: NARRATIF, catalogue: bibliothequeAvecLesFactions() }, sceneDu))
      .toEqual({ motif: 'politiqueInconnue', faction: LIGUE, valeur: 'tranquille' });
  });
});
