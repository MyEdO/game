/** Les parties que les versions publiées de Malepierre ont écrites se reprennent dans celle du jour (MyEdO/game#7875). Chaque
 *  fichier de `parties-publiees/`, nommé du jour de sa version et du moment de la partie, est la sauvegarde d'une partie jouée au navigateur sur sa page. Un
 *  rouge ici est une partie de joueur perdue : sa reprise s'écrit dans `sauvegardeAuFormatCourant`. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';
import { expect, it } from 'vitest';
import type { SaveGame } from '../../../src/noyau';
import { effectifDeLaCompagnie } from '../../../src/noyau';
import { rouvrirLaSauvegarde } from '../../../src/hote/partie';
import { AUTO_SLOT, cleDEmplacement, lireLaSauvegarde, mettreAuFormatCourant, prendreLesRetraitsDeSauvegardes } from '../../../src/hote/sauvegardes';
import { garanti } from '../../../src/lib/garanti';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { JEU } from '../partie';

const DOSSIER = fileURLToPath(new URL('./parties-publiees', import.meta.url));
const PUBLIEES = ['2027-01-01-fondation', '2027-01-01-semaine', '2027-01-02-fondation', '2027-01-02-semaine'];

it.each(PUBLIEES)('la partie %s se reprend', async (nom) => {
  const texte = brotliDecompressSync(readFileSync(join(DOSSIER, `${nom}.json.br`))).toString(), ecrite = JSON.parse(texte) as SaveGame;
  const stockage = stockageEnMemoire();
  stockage.setItem(cleDEmplacement(JEU, AUTO_SLOT), texte);
  await mettreAuFormatCourant(stockage, JEU);
  const lue = garanti(lireLaSauvegarde(stockage, JEU, AUTO_SLOT), nom, 'partie publiée');
  expect(prendreLesRetraitsDeSauvegardes(stockage, JEU)).toEqual([]);
  const { partie } = rouvrirLaSauvegarde(lue, JEU, () => {}, 0);
  const ids = (s: Parameters<typeof effectifDeLaCompagnie>[0] & { compagnieDuGroupe: SaveGame['data']['compagnieDuGroupe'] }) => effectifDeLaCompagnie(s, s.compagnieDuGroupe).map((h) => h.id);
  expect(ids(partie.etat())).toEqual(ids(ecrite.data));
  expect(partie.etat().tourDeCampagne?.numero).toBe(ecrite.data.tourDeCampagne?.numero);
  partie.fermer();
});
