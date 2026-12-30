/** LES ÉTATS D'UN PORTEUR EN PUCES, à la fiche comme à l'écran du tour et de l'ensemble (`ecran/`). */
import { conditionLabel, entreeDuCritiqueDeNavire, estRafistole, renvoyable, isVehicle, type Catalogue, type Combatant } from '../noyau/index';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { terme } from './ficheDePnj';
import { t } from '../i18n';
import { puce, type Puce } from './elements';

/** Où se tient un corps hors du sol, à `altitude` pieds : en vol, ou sous la surface. DPG 30 l.115 */
export const libelleDAltitude = (altitude: number) => (altitude > 0 ? t('ecran.enVol', { altitude }) : t('ecran.enPlongee', { profondeur: -altitude }));

/** Chaque État de `c` en puce, en `alerte`, à son dessin au catalogue `cat` s'il en a un, qui ouvre le Compendium sur lui
 *  (`terme`) ; d'une coque (`isVehicle`), sa hauteur en vol, puis chacun de ses Critiques à son emplacement, une puce par
 *  rangée, sa valeur au nombre de fois qu'il l'a frappée. EER 014 l.45-103 ; MDG 13 l.654-700 */
export function etatsEnPuces(c: Pick<Combatant, 'conditions' | 'bodyShape' | 'altitude' | 'critEntriesSuffered'>, cat: Catalogue): Puce[] {
  const etats = c.conditions.map((e) => {
    const libelle = conditionLabel(e.id);
    const icone = entreeDe('etats', e.id, cat)?.icon;
    return terme({ ...puce(`etat/${e.id}`, libelle, String(e.value), null, 'alerte'), ...(icone ? { icone } : {}) }, renvoyable('etats', e.id, libelle, cat), cat);
  });
  if (!isVehicle(c)) return etats;
  const critiques = (c.critEntriesSuffered ?? []).map((cle) => ({ ...entreeDuCritiqueDeNavire(cle, cat), rafistole: estRafistole(cle) }));
  const memeCritique = (a: (typeof critiques)[number], b: (typeof critiques)[number]) => a.entree.id === b.entree.id && a.rafistole === b.rafistole;
  return [
    ...etats,
    ...(c.altitude ? [{ ...puce('etat/altitude', libelleDAltitude(c.altitude), null), icone: c.altitude > 0 ? 'nautique/vent' : 'voyage/vague' }] : []),
    ...critiques.filter((c, i) => critiques.findIndex((x) => memeCritique(x, c)) === i).map((c) => {
      const { entree, localisation, rafistole } = c;
      const critique = t('shipCrit.line', { loc: refLabel('localisationsDeCoque', { id: localisation }, undefined, cat), label: entree.label });
      const libelle = rafistole ? t('shipCrit.rafistole', { critique }) : critique;
      return terme({ ...puce(`etat/critique/${entree.id}${rafistole ? '/rafistole' : ''}`, libelle, String(critiques.filter((x) => memeCritique(x, c)).length), null, rafistole ? 'neutre' : 'alerte'), icone: 'journal/critique' }, renvoyable('rangeesDeCritiqueDeCoque', entree.id, libelle, cat), cat);
    }),
  ];
}
