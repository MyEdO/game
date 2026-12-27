/** LE BILAN DE LA SEMAINE (MyEdO/game#7875, `bilanDeLaSemaine.ts`) : une phrase par fait, au joueur, et des comptes dont chaque ligne nomme sa cause. */
import { describe, expect, it } from 'vitest';
import { faitDArgent, faitDePossession, objetPossede } from '../engine/faits';
import { fixtureText } from '../i18n/fixtureText';
import { heros } from '../noyau/herosDeRencontre.testkit';
import type { EntreeDuJournal } from '../noyau/index';
import { fermer, partie, sousLesFactionsDeTest } from '../bancDeLaGarde.testkit';
import { bilanDeLaSemaine } from './bilanDeLaSemaine';

type FaitDuTour = Extract<EntreeDuJournal, { sorte: 'tour' }>['fait'];

sousLesFactionsDeTest();

const MIRA = heros('mira', 40, []);
const GRIMOIRE = { label: 'Vieux grimoire' }, PAIN = { label: 'Pain noir' };
const TOUR = { id: 'la-tour', nom: 'La tour de l’Horloge' };
const nom = fixtureText('mira');
const fait = (f: object, source?: object) => ({ sorte: 'fait', fait: f, nom, ...(source ? { source } : {}) }) as unknown as EntreeDuJournal;

/** Le bilan de la bande de Mira, qui porte son grimoire, après les entrées `entrees` et les faits du tour que `tours` écrit de sa bande. */
function bilan(entrees: EntreeDuJournal[], tours: (nous: { id: string; nom: string }) => object[] = () => []) {
  const o = partie({}, { party: [{ ...MIRA, items: [{ id: 'grimoire', kind: 'misc', qty: 1, qualities: [], ...GRIMOIRE }] } as never] });
  return fermer(o, () => {
    const s = o.partie.etat();
    const faits = tours({ id: s.compagnieDuGroupe, nom: 'Le groupe' }).map((f) => ({ sorte: 'tour', fait: { numero: 1, ...f } as FaitDuTour }) as EntreeDuJournal);
    return bilanDeLaSemaine(s, { entrees: [...entrees, ...faits], depart: 0 });
  });
}

describe('le bilan de la semaine', () => {
  it('la carte d’un membre ne redit pas son nom, et ne compte reçu que ce qu’il porte encore', () => {
    const { meneurs, hommes } = bilan([
      fait({ genre: 'corruption', cible: 'mira', camp: 'heros', valeur: 2, total: 2 }),
      fait(faitDePossession(MIRA, objetPossede(GRIMOIRE as never), 1)), fait(faitDePossession(MIRA, objetPossede(PAIN as never), 1)),
    ]);
    const lignes = [...meneurs, ...hommes].flatMap((c) => c.lignes);
    expect(lignes).toEqual(['A reçu : Vieux grimoire', expect.stringMatching(/^\+2 Points de Corruption/)]);
  });

  it('un lieu désert puis fouillé tient en une phrase, un objectif atteint en une autre, sans nommer le groupe', () => {
    const { bande } = bilan([], (nous) => [
      { genre: 'croisement', lieu: TOUR, compagnies: [nous], fouilles: [nous] },
      { genre: 'fouille', compagnie: nous, lieu: TOUR, rangee: { id: 'cave', nom: 'Cave murée' } },
      { genre: 'objectif-rempli', objectif: { id: 'engager', nom: 'Engager une compagnie' }, paye: 0, enEntier: true },
      { genre: 'objectif-echoue', porteur: nous, objectif: { id: 'tenir', nom: 'Tenir la place' } },
    ]);
    expect(bande).toEqual(['Vos gens fouillent la tour de l’Horloge : Cave murée.', 'Objectif atteint : Engager une compagnie', 'Objectif manqué : Tenir la place']);
  });

  it('la Corruption gagnée en plusieurs fois tient en une ligne', () => {
    const { meneurs, hommes } = bilan([[3, 3], [-2, 1], [2, 3]].map(([valeur, total]) => fait({ genre: 'corruption', cible: 'mira', camp: 'heros', valeur, total })));
    expect([...meneurs, ...hommes].flatMap((c) => c.lignes)).toEqual([expect.stringMatching(/^\+3 Points de Corruption \(total 3\)/)]);
  });

  it('qui est parti faute de gages se dit pour toute la bande', () => {
    const { bande } = bilan([{ ...fait({ genre: 'gages', cible: 'parti', camp: 'groupe', valeur: 0, depart: 'impaye' }), nom: fixtureText('Odo') } as EntreeDuJournal]);
    expect(bande).toEqual(['Odo, impayé, quitte sa compagnie.']);
  });

  it('chaque ligne des comptes nomme sa cause', () => {
    const { comptes } = bilan([fait(faitDArgent(MIRA, 120), { libelle: 'Travail honnête' }), fait(faitDArgent(MIRA, -24), { libelle: 'Vivres des captifs' })]);
    expect(comptes.lignes.map((l) => [l.nom, l.signe])).toEqual([['Travail honnête', '+'], ['Vivres des captifs', '−']]);
  });
});
