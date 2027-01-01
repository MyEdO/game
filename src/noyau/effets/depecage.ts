import { stepDetail } from '../libellesDeJet';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { Get, Set as SetFn } from '../flowTypes';
import { harvestSizeOf, harvestYield, testsDeConservation, testsDeRecolte } from '../../engine/harvest';
import { harvestProfileFor } from '../recolteDeLaCreature';
import { flowFromEffects } from '../monde/flow';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { ouiOuNon } from '../noeudDeChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import { jouerFlowEntier } from './marche';
import { runFlow } from './effets';

/** Récolte « Précieuses Entrailles » (ZI) d'une créature vaincue (écran de victoire) : un nœud Flow
 *  `test` de Savoir (Bêtes) → `giveTrapping` — la réussite donne les pièces fraîches à pleine quantité,
 *  l'échec une quantité réduite (un cran de Taille en moins). Les pièces, une unité par point d'Encombrement, gardent leur
 *  créature (`ItemInstance.spec`) et la minute de leur récolte, et portent la valeur de marché de leur lot, conservées
 *  (`giveTrapping.price`). */
export function harvestVictoryCreature(get: Get, set: SetFn, creatureId: string) {
  const cat = get().catalogue;
  const pv = garanti(get().pendingVictory, creatureId, 'écran de victoire (`refusDuChoix`)');
  const c = garanti(entreeDe('creatures', creatureId, cat), creatureId, 'créature à dépecer');
  const p = garanti(harvestProfileFor(creatureId, cat), creatureId, 'profil de récolte');
  const name = c.label; // affichage depuis le record (résolu par id)
  const size = harvestSizeOf(c, cat);
  const [{ difficulty, ...conserver }, ...autrement] = testsDeConservation(c, cat);
  /** Les pièces prélevées au DR `dr` du jet, à conserver aussitôt si le groupe en a le matériel et le veut ; aucune quand la
   *  quantité tombe à 0. ZI 46 l.64, l.127-129 */
  const pieces = (dr: number): Flow => {
    const { enc, total } = harvestYield(p, size, dr, 'conserve', cat);
    const lot = (recolte: 'fraiche' | 'conservee'): Flow =>
      flowFromEffects([{ type: 'giveTrapping', objet: { id: cat['recolte.json'].piece.id, spec: creatureId }, count: enc, price: total, recolte }]);
    const [oui, non] = ouiOuNon(testFlow<Effect>({ ...conserver, difficulty, ...(autrement.length ? { ou: autrement } : {}), label: t('eff.conservation') }, lot('conservee'), EMPTY_FLOW), lot('fraiche'));
    return enc > 0 ? {
      kind: 'choix', invite: t('eff.conserver', { objet: name }), icon: 'objet/divers',
      options: [
        { ...oui, price: { montant: { brass: 0 }, objets: cat['recolte.json'].conservation.materiel.map((id) => ({ objet: { id }, count: enc })), payeur: 'groupe' } },
        non,
      ],
    } : EMPTY_FLOW;
  };
  /** L'échec, Degré par Degré, jusqu'à la quantité nulle : un cran de moins par DR sous 0. ZI 46 l.64 */
  const parDegre = (dr: number): Flow => (harvestYield(p, size, dr, 'conserve', cat).enc === 0
    ? EMPTY_FLOW
    : { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: dr }, alors: pieces(dr), sinon: parDegre(dr - 1) });
  const titre = stepDetail(t('eff.recolte'), dataLabel(name));
  // ZI 46 l.64
  const [{ skill }, ...ou] = testsDeRecolte(c, cat);
  set({ pendingVictory: { ...pv, harvested: [...(pv.harvested ?? []), creatureId] } }); // grise le bouton
  jouerFlowEntier(runFlow(get, set, testFlow<Effect>(
    { skill, ...(ou.length ? { ou } : {}), difficulty: 'intermediaire', label: titre, stake: combatStakeRef('recolte-creature', { values: { encPlein: harvestYield(p, size, 0, 'conserve', cat).enc } }, cat) },
    pieces(0),
    parDegre(0),
  ), titre));
}
