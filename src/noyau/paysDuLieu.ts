/**
 * LE PAYS D'UN LIEU (MyEdO/game#7713), sous la règle optionnelle `pays-qui-souffre` : ce que la guerre a fait d'un lieu et de ses alentours, au
 * palier de sa jauge de porteur `pays` (`jauges.json`) ; recalculée avec l'humeur (`noyau/humeurDesLieux.ts`). MSRC 40 l.49-57 ; EERC 107 l.13
 */
import type { Jeu } from './etat';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { EffetsDuPays } from '../data/schemas/grammaire/palierDeJauge';
import { catalogueDu } from '../engine/catalogueDu';
import { jaugesDuPorteur, palierDeLaJauge, type Jauge } from '../engine/jauges';

/** Les jauges de pays que la partie tient : aucune, la règle éteinte. */
const jaugesDuPays = (cat: Catalogue): readonly Jauge[] => (regle('pays-qui-souffre', cat) ? jaugesDuPorteur('pays', cat) : []);

/** Les jauges qu'un lieu tient : l'humeur de ses habitants, et son pays. PUR. */
export const jaugesDuLieu = (cat: Catalogue): readonly Jauge[] => [...jaugesDuPorteur('lieu', cat), ...jaugesDuPays(cat)];

/** Ce que la guerre a fait du lieu `lieu` ; rien, là où elle n'est pas passée ou la règle éteinte. PUR. */
export function paysDuLieu(s: Partial<Pick<Jeu, 'postesDesLieux'>> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): EffetsDuPays {
  const portees = s.postesDesLieux?.[lieu]?.jauges;
  const paliers = portees ? jaugesDuPays(catalogueDu(s)).flatMap((j) => (portees[j.id] && palierDeLaJauge(j, portees[j.id].score)?.pays) ?? []) : [];
  return paliers[0] ?? { richesse: 0, habitants: 100, price: 0 };
}
