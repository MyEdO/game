/**
 * Les compagnies jouées à l'hôte texte (MyEdO/game#5251) : un héros de la réserve d'une compagnie hors du groupe se
 * renvoie ; deux compagnies de 15, 12 héros engagés, la partie sauvée puis rechargée retrouve les deux effectifs.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { engage } from '../../src/noyau/creation/engagement.testkit';
import { effectifDeLaCompagnie } from '../../src/noyau/compagnies';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from '../../src/noyau/persistance/save';

const CATALOGUE = catalogueDeLaPartie([]);
const TAILLE = 12;
const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);

afterEach(fermerLaTable);

/** Une partie de l'hôte texte à `TAILLE` engagés : `jouer` lève sur un geste refusé, `etat` rejoue son fichier. */
function partie() {
  const t = table(undefined, [], TAILLE);
  expect(t.nouvelle('porte-close', { graine: 7 }).erreur).toBeFalsy();
  const jouer = (...gestes: Parameters<typeof t.jouer>) => {
    const r = t.jouer(...gestes);
    if (r.erreur) throw new Error(r.texte);
  };
  const etat = () => {
    const { entete, gestes } = lireLeFichier(CATALOGUE, t.fichier());
    const r = rejouer(CATALOGUE, { tailleDuGroupe: TAILLE, formatDuContenu: null }, entete, gestes);
    try {
      return r.partie.etat();
    } finally {
      r.partie.fermer();
    }
  };
  return { jouer, etat };
}

describe('les compagnies à l’hôte texte', () => {
  it('renvoyer retire un héros de la réserve d’une compagnie hors du groupe', () => {
    const { jouer, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Bande'), verbe('creerLaCompagnie', 'Candidats'));
    const candidats = etat().compagnies[1].id;
    jouer(verbe('recruterLeHeros', engage('c1'), candidats), verbe('recruterLeHeros', engage('c2'), candidats));
    jouer(verbe('renvoyerLeHeros', 'c1'));
    expect(effectifDeLaCompagnie(etat(), candidats).map((h) => h.id)).toEqual(['c2']);
  });

  it('deux compagnies de 15, 12 engagés, sauvées puis rechargées', () => {
    const { jouer, etat } = partie();
    jouer(verbe('creerLaCompagnie', 'Bande'), verbe('creerLaCompagnie', 'Candidats'));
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
});
