/**
 * « Des bombes sur le champ » : trois héros au sol sous un gyrobombardier volé, le quatrième aux commandes d'un gyrocoptère.
 * DPG 27 l.109-117 ; DPG 29 l.52-58
 * L'altitude, la distance, les armes et les Compétences ajoutées sont des valeurs d'ADAPTATION du scénario.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { loadoutCreate, loadoutSetSlot } from '../../engine/items/lots';
import { loadWeapon } from '../../engine/items/munitions';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import { avecRencontres, type AuthoredEnemy } from '../../noyau/monde/encounterAuthoring';
import type { Scene } from '../../noyau/monde/scene';
import { emplacementsDuGroupe, personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeScenario } from './_heros';
import { renforcerCompetence, type TestScenario } from './_shared';
import { poserLInventaire } from '../../engine/items/pose';

const ENC = 'bombardier';
const BOMBARDIER = { x: 8, y: 4 };
const GYROCOPTERE = { x: 34, y: 14 };
/** L'Apothicaire, aux commandes (`groupe`). */
const PILOTE = emplacementsDuGroupe(4);
/** De quoi mener l'appareil et servir chacune de ses pièces : le râtelier de bombes, le canon à vapeur, la crépiteuse. */
const DU_PILOTE = [['voile', 'aeronef'], ['savoir', 'ingenierie'], ['projectiles', 'explosifs'], ['projectiles', 'ingenierie'], ['projectiles', 'poudre-noire']] as const;

/** Un archer, un arquebusier et un soldat au sol, les armes chargées, et une pilote. */
function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const [soldat, chasseur, repurgateur, pilote] = groupeDeScenario(idNeuf, ['soldat', 'chasseur', 'repurgateur', 'apothicaire'], cat);
  for (const [h, arme, munition, spec] of [[soldat, 'arbalete', 'carreau', 'arbalete'], [chasseur, 'arc-long', 'fleche', 'arc'], [repurgateur, 'arquebuse', 'balle-et-poudre', 'poudre-noire']] as const) {
    renforcerCompetence(h, 'projectiles', 30, spec, cat);
    const [tir, coups] = [arme, munition].map((id) => itemFromTrappingById(id, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!);
    poserLInventaire(h, [...(h.items ?? []), tir, { ...coups, qty: 12 }]);
    recomputeLoadout(h, cat);
    loadoutSetSlot(h, loadoutCreate(h), 'main', tir.uid, cat);
    for (const w of h.weapons.filter((x) => x.type === 'distance')) loadWeapon((id) => entreeDe('trappings', id, cat), h, w, undefined, cat);
  }
  for (const [competence, spec] of DU_PILOTE) renforcerCompetence(pilote, competence, 40, spec, cat);
  return [soldat, chasseur, repurgateur, pilote];
}

function champ(cat: Catalogue): Scene {
  return avecRencontres(buildScene({
    id: 'bombes-sur-le-champ', label: 'Un champ sous les bombes', desc: 'Arène de test.', size: [44, 30], heroStart: [24, 14],
    startMessage: { texte: 'Un gyrobombardier volé fonce sur vous, ses râteliers pleins. Écartez-vous : son souffle prend tout un groupe. Votre pilote est aux commandes d’un gyrocoptère, avec quatre bombes et un canon à vapeur. Une bombe tombe sous l’appareil, ou là où il est passé pendant ce Round.' },
  }, cat), [{
    id: ENC, enemies: [
      { vehicule: { id: 'gyrobombardier' }, label: 'Gyrobombardier volé', pos: BOMBARDIER, facing: 'E', altitude: 90, equipage: personnagesDeScene(`enemy-${ENC}-1`) },
      { creature: { id: 'soldat' }, label: 'Pilote', pos: BOMBARDIER, station: { id: 'pont' }, skills: DU_PILOTE.map(([id, spec]) => ({ id, spec, value: 50 })) } as AuthoredEnemy,
      { vehicule: { id: 'gyrocoptere' }, label: 'Gyrocoptère', pos: GYROCOPTERE, facing: 'O', altitude: 75, camp: 'groupe', equipage: PILOTE },
      { creature: { id: 'soldat' }, label: 'Pillard', pos: { x: 26, y: 22 } } as AuthoredEnemy,
      { creature: { id: 'soldat' }, label: 'Pillard', pos: { x: 27, y: 22 } } as AuthoredEnemy,
    ],
  }]);
}

export const scenario: TestScenario = {
  id: 'bombes-sur-le-champ',
  order: 31,
  category: 'combat',
  icon: 'scenario/siege',
  title: 'Des bombes sur le champ',
  tests:
    'Un gyrobombardier ennemi survole trois héros au sol et largue ses bombes vengeresses ; le quatrième héros pilote un gyrocoptère armé de ' +
    'bombes aériennes : largage sous l’appareil ou là où il est passé, Portée en hauteur, bombe qui se disperse, second souffle.',
  partyNote: 'Soldat (arbalète) · Chasseur (arc long) · Répurgateur (arquebuse) · Apothicaire (pilote)',
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: champ(cat) }),
  autoCombat: ENC,
};
