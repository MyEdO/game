/**
 * MyEdO/game#5215 — le départ choisi avant la pose : l'ouverture (`ouvrirAuGroupe`) reçoit la faction de chaque compagnie
 * qu'aucun profil ne pilote, posée à la place de celle de l'IA ; chaque faction de départ a exactement une compagnie. Un
 * choix, une recrue de départ ou de levée que la faction n'engage pas ferment la partie, la raison dite. Carte CONSTRUITE
 * (`tourDeCampagne.testkit.ts`).
 */
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { CHAPITRE, GUILDE, LE_CHAPITRE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { effectifDeLaCompagnie } from '../noyau/compagnies';
import { initialNet } from '../noyau/etat';
import { bandesDesJoueurs, siegeDeLaCompagnie } from '../noyau/sieges';
import { A, B, C, carte, CONQUERANTS, ENTREES, JEU } from '../noyau/tourDeCampagne.testkit';
import type { WorldMap } from '../noyau/worldMap';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './catalogue';
import { ouvrirAuGroupe } from './partie';

type Faction = typeof GUILDE;
let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], LE_CHAPITRE] } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const nains = { ...CONQUERANTS, recrues: [{ ...CONQUERANTS.recrues[0]!, espece: 'nains' as const }] };
const flagellants = { ...CONQUERANTS, recrues: [{ ...CONQUERANTS.recrues[0]!, carriere: 'flagellant' as const }] };
const LE_JEU = { ...JEU, reglageDuTour: null, profilsDeCompagnie: { conquerants: CONQUERANTS, nains, flagellants } };
/** Les compagnies de départ de la guilde en A, de la ligue en B et du chapitre en C, sous le profil `duChapitre`. */
const carteAuxDeparts = (duChapitre = 'nains'): WorldMap => {
  const departs: Partial<Record<string, { label: string; profil: string; faction: { id: Faction } }>> = {
    [A]: { label: 'Guilde', profil: 'conquerants', faction: { id: GUILDE } }, [B]: { label: 'Ligue', profil: 'conquerants', faction: { id: LIGUE } },
    [C]: { label: 'Chapitre', profil: duChapitre, faction: { id: CHAPITRE } },
  };
  return { ...carte(), depart: { id: A }, places: carte().places.map((p) => (departs[p.id] ? { ...p, compagnies: [departs[p.id]!] } : p)) } as WorldMap;
};

/** La partie ouverte sous les factions humaines `humaines`, fermée à la fin du test. */
function partieSous(humaines: readonly Faction[] | undefined, worldMap = carteAuxDeparts()) {
  const { partie } = ouvrirAuGroupe(ENTREES, LE_JEU, () => {}, 0, { worldMap }, humaines);
  onTestFinished(() => partie.fermer());
  return partie;
}
/** Ce que porte la partie ouverte sous les factions humaines `humaines`, et ses compagnies : faction, lieu, pilotage, effectif. */
function ouvrirSous(humaines: readonly Faction[] | undefined, worldMap = carteAuxDeparts()) {
  const s = partieSous(humaines, worldMap).etat();
  return s.compagnies.map((c) => ({ faction: c.faction, lieu: c.position?.lieu, ia: c.pilotage !== undefined, membres: effectifDeLaCompagnie(s, c.id).length, groupe: c.id === s.compagnieDuGroupe }));
}
const parFaction = (compagnies: ReturnType<typeof ouvrirSous>) => Object.fromEntries(compagnies.map(({ faction, ...c }) => [faction, c]));

describe('le départ des factions humaines (MyEdO/game#5215)', () => {
  it('une humaine : la compagnie du groupe prend la place de l’IA à son départ, chaque faction a une compagnie', () => {
    const compagnies = ouvrirSous([LIGUE]);
    expect(compagnies).toHaveLength(3);
    expect(parFaction(compagnies)).toEqual({
      [GUILDE]: { lieu: A, ia: true, membres: 1, groupe: false }, [LIGUE]: { lieu: B, ia: false, membres: 0, groupe: true }, [CHAPITRE]: { lieu: C, ia: true, membres: 1, groupe: false },
    });
  });

  it('deux humaines : la première au groupe, la seconde à une compagnie sans profil, chaque faction a une compagnie', () => {
    const compagnies = ouvrirSous([CHAPITRE, GUILDE]);
    expect(compagnies).toHaveLength(3);
    expect(parFaction(compagnies)).toEqual({
      [CHAPITRE]: { lieu: C, ia: false, membres: 0, groupe: true }, [GUILDE]: { lieu: A, ia: false, membres: 0, groupe: false }, [LIGUE]: { lieu: B, ia: true, membres: 1, groupe: false },
    });
  });

  it('en session, chaque bande humaine va au joueur à qui l’hôte l’attribue ; celle sans joueur reste au siège de l’hôte (MyEdO/game#5325)', () => {
    const partie = partieSous([CHAPITRE, LIGUE, GUILDE]);
    partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
    partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [partie.etat().compagnies.find((c) => c.faction === LIGUE)!.id, 1] });
    expect(Object.fromEntries(partie.etat().compagnies.map((c) => [c.faction, siegeDeLaCompagnie(partie.etat(), c.id)]))).toEqual({ [CHAPITRE]: 0, [LIGUE]: 1, [GUILDE]: 0 });
    expect(bandesDesJoueurs(partie.etat()).map((b) => [b.participant, b.siege])).toEqual([[0, 0], [1, 1]]);
  });

  it('chaque bande humaine porte le nom de son départ, celle du groupe comprise (MyEdO/game#5210)', () => {
    expect(Object.fromEntries(partieSous([CHAPITRE, LIGUE]).etat().compagnies.map((c) => [c.faction, c.label]))).toEqual({ [CHAPITRE]: 'Chapitre', [LIGUE]: 'Ligue', [GUILDE]: 'Guilde' });
  });

  it('sans humaine nommée, le groupe se tient au départ de la carte, sans faction, et l’IA a les siennes', () => {
    const compagnies = ouvrirSous(undefined);
    expect(compagnies).toHaveLength(4);
    expect(compagnies.find((c) => c.groupe)).toEqual({ faction: undefined, lieu: A, ia: false, membres: 0, groupe: true });
  });

  it('refuse deux humaines de la même faction, une faction sans départ, une recrue de départ que la faction n’admet pas', () => {
    expect(() => ouvrirSous([LIGUE, LIGUE])).toThrow('La faction « La ligue » a déjà sa bande');
    expect(() => ouvrirSous([LIGUE], carte())).toThrow('La faction « La ligue » n’a pas de lieu de départ sur la carte');
    expect(() => ouvrirSous(undefined, carteAuxDeparts('flagellants'))).toThrow('aucune espèce que la faction « Le chapitre » admet n’offre la carrière « Flagellant');
  });
});
