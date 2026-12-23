/**
 * Les compagnies jouées à l'hôte texte (MyEdO/game#5251), d'un jeu qui tient une réserve (MyEdO/game#5474) : la
 * compagnie du groupe et une compagnie créée ; un héros de la réserve d'une compagnie hors du groupe se renvoie ; deux
 * compagnies de 15, 12 héros engagés, la partie sauvée puis rechargée retrouve les deux effectifs ; un héros passe d'une
 * compagnie à une autre, un héros recruté au niveau 3 compris (#5303).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { brouillonComplet, engage } from '../../src/noyau/creation/engagement.testkit';
import { effectifDeLaCompagnie, herosPlaces } from '../../src/noyau/compagnies';
import { refusDeChangerDeCompagnie } from '../../src/noyau/partyFlow';
import type { Jeu } from '../../src/noyau/etat';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from '../../src/noyau/persistance/save';

const CATALOGUE = catalogueDeLaPartie([]);
const TAILLE = 12;
const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);

afterEach(fermerLaTable);

/** Une partie de l'hôte texte à `TAILLE` engagés : `jouer` lève sur un geste refusé, `refus` rend le texte du refus
 *  d'un geste, `etat` rejoue son fichier. */
function partie() {
  const t = table(undefined, [], { tailleDuGroupe: TAILLE, tientUneReserve: true });
  expect(t.nouvelle('porte-close', { graine: 7 }).erreur).toBeFalsy();
  const jouer = (...gestes: Parameters<typeof t.jouer>) => {
    const r = t.jouer(...gestes);
    if (r.erreur) throw new Error(r.texte);
  };
  const refus = (...gestes: Parameters<typeof t.jouer>) => {
    const r = t.jouer(...gestes);
    if (!r.erreur) throw new Error('geste joué, refus attendu');
    return r.texte;
  };
  const etat = () => {
    const { entete, gestes } = lireLeFichier(CATALOGUE, [], t.fichier());
    const r = rejouer(CATALOGUE, [], { tailleDuGroupe: TAILLE, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } }, entete, gestes);
    try {
      return r.partie.etat();
    } finally {
      r.partie.fermer();
    }
  };
  return { jouer, refus, etat };
}

/** Chaque id placé n'a qu'une place (`herosPlaces`). */
const placesUniques = (s: Pick<Jeu, 'party' | 'compagnies' | 'detenus'>) => {
  const places = herosPlaces(s).map((h) => h.id);
  expect(new Set(places).size).toBe(places.length);
};

describe('les compagnies à l’hôte texte', () => {
  it('renvoyer retire un héros de la réserve d’une compagnie hors du groupe', () => {
    const { jouer, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Candidats'));
    const candidats = etat().compagnies[1].id;
    jouer(verbe('recruterLeHeros', engage('c1'), candidats), verbe('recruterLeHeros', engage('c2'), candidats));
    jouer(verbe('renvoyerLeHeros', 'c1'));
    expect(effectifDeLaCompagnie(etat(), candidats).map((h) => h.id)).toEqual(['c2']);
  });

  it('deux compagnies de 15, 12 engagés, sauvées puis rechargées', () => {
    const { jouer, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Candidats'));
    const avant = etat();
    const [bande, candidats] = avant.compagnies.map((c) => c.id);
    const fixes = avant.party.map((h) => h.id);

    const recrues = ids(15 - fixes.length, 'b');
    jouer(...recrues.map((id) => verbe('recruterLeHeros', engage(id))));
    jouer(...ids(15, 'c').map((id) => verbe('recruterLeHeros', engage(id), candidats)));
    const [premier] = recrues;
    const enReserve = recrues[recrues.length - 1];
    jouer(verbe('mettreEnReserve', premier), verbe('engagerLeHeros', enReserve));

    const s = etat();
    expect(s.party).toHaveLength(TAILLE);
    expect(s.party.map((h) => h.id)).toContain(enReserve);
    expect(effectifDeLaCompagnie(s, bande).map((h) => h.id).sort()).toEqual([...fixes, ...recrues].sort());
    expect(effectifDeLaCompagnie(s, candidats).map((h) => h.id)).toEqual(ids(15, 'c'));

    const lue = lireSave(exporterLaSauvegarde(snapshotSave(s, '2026-11-29T00:00:00Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const rechargee = chargerLaSave(lue).etat;
    expect(rechargee.party.map((h) => h.id)).toEqual(s.party.map((h) => h.id));
    expect(effectifDeLaCompagnie(rechargee, bande).map((h) => h.id)).toEqual(effectifDeLaCompagnie(s, bande).map((h) => h.id));
    expect(effectifDeLaCompagnie(rechargee, candidats).map((h) => h.id)).toEqual(ids(15, 'c'));
  });

  it('un héros passe de la réserve d’une compagnie à celle d’une autre, place unique gardée, puis sauvé et rechargé', () => {
    const { jouer, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Candidats'));
    const [bande, candidats] = etat().compagnies.map((c) => c.id);
    jouer(verbe('recruterLeHeros', engage('c1'), candidats), verbe('recruterLeHeros', engage('c2'), candidats));

    jouer(verbe('changerDeCompagnie', 'c1', bande));
    const s = etat();
    placesUniques(s);
    expect(effectifDeLaCompagnie(s, candidats).map((h) => h.id)).toEqual(['c2']);
    expect(s.compagnies.find((c) => c.id === bande)?.reserve.map((m) => m.heros.id)).toEqual(['c1']);

    jouer(verbe('engagerLeHeros', 'c1'));
    placesUniques(etat());
    expect(etat().party.map((h) => h.id)).toContain('c1');

    const lue = lireSave(exporterLaSauvegarde(snapshotSave(etat(), '2026-11-29T00:00:00Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const rechargee = chargerLaSave(lue).etat;
    placesUniques(rechargee);
    expect(rechargee.party.map((h) => h.id)).toContain('c1');
    expect(effectifDeLaCompagnie(rechargee, candidats).map((h) => h.id)).toEqual(['c2']);
  });

  it('un héros recruté au niveau 3 dans la seconde compagnie passe à la première, s’engage, et se recharge au niveau 3', () => {
    const { jouer, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Candidats'));
    const [bande, candidats] = etat().compagnies.map((c) => c.id);
    jouer(verbe('recruterLeHeros', { brouillon: { ...brouillonComplet(), facesDeLaBourse: Array.from({ length: 10 }, () => 5) }, id: 'n3', niveau: 3 }, candidats));
    placesUniques(etat());
    expect(effectifDeLaCompagnie(etat(), candidats).find((h) => h.id === 'n3')?.careerLevel).toBe(3);

    jouer(verbe('changerDeCompagnie', 'n3', bande));
    placesUniques(etat());
    jouer(verbe('engagerLeHeros', 'n3'));
    placesUniques(etat());
    expect(etat().party.find((h) => h.id === 'n3')?.careerLevel).toBe(3);

    const lue = lireSave(exporterLaSauvegarde(snapshotSave(etat(), '2026-11-29T00:00:00Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const rechargee = chargerLaSave(lue).etat;
    placesUniques(rechargee);
    expect(rechargee.party.find((h) => h.id === 'n3')?.careerLevel).toBe(3);
  });

  it('le passage se refuse pour un héros engagé, vers sa propre compagnie, vers une compagnie inconnue, et en combat', () => {
    const { jouer, refus, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Candidats'));
    const [bande, candidats] = etat().compagnies.map((c) => c.id);
    jouer(verbe('recruterLeHeros', engage('c1'), candidats));
    const engage1 = etat().party[0].id;

    expect(refus(verbe('changerDeCompagnie', engage1, candidats))).toContain('Ce héros n’est dans aucune réserve');
    expect(refus(verbe('changerDeCompagnie', 'c1', candidats))).toContain('Ce héros est déjà dans cette compagnie.');
    expect(refus(verbe('changerDeCompagnie', 'c1', 'compagnie-inconnue'))).toContain('compagnie-inconnue');
    const enCombat = { ...etat(), battle: {} } as unknown as Jeu;
    expect(refusDeChangerDeCompagnie(enCombat, 'c1', bande)).toEqual({ motif: 'partyInCombat' });
    expect(effectifDeLaCompagnie(etat(), candidats).map((h) => h.id)).toEqual(['c1']);
  });
});
