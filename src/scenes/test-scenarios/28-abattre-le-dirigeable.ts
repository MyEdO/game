/**
 * « Abattre le dirigeable » : le groupe, au sol, contre un dirigeable de mercenaires en vol. EER 014 l.49-66, l.109-111 ;
 * DPG 29 l.21 ; LDB 85 l.437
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

const ENC = 'dirigeable';
const APPAREIL = { x: 12, y: 4 };
const BALISTE = { x: 13, y: 18 };
/** Le Soldat, chef de pièce, puis le Tueur, son servant (`tireurs`). */
const SERVANTS = emplacementsDuGroupe(1, 2);

/** Deux servants de baliste, une archère et un arquebusier, les armes chargées. */
function tireurs(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const [soldat, tueur, chasseur, repurgateur] = groupeDeScenario(idNeuf, ['soldat', 'tueur', 'chasseur', 'repurgateur'], cat);
  for (const servant of [soldat, tueur]) renforcerCompetence(servant, 'projectiles', 30, 'arbalete', cat);
  for (const [h, arme, munition, spec] of [[chasseur, 'arc-long', 'fleche', 'arc'], [repurgateur, 'arquebuse', 'balle-et-poudre', 'poudre-noire']] as const) {
    renforcerCompetence(h, 'projectiles', 30, spec, cat);
    const [tir, coups] = [arme, munition].map((id) => itemFromTrappingById(id, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!);
    poserLInventaire(h, [...(h.items ?? []), tir, { ...coups, qty: 12 }]);
    recomputeLoadout(h, cat);
    loadoutSetSlot(h, loadoutCreate(h), 'main', tir.uid, cat);
    for (const w of h.weapons.filter((x) => x.type === 'distance')) loadWeapon((id) => entreeDe('trappings', id, cat), h, w, undefined, cat);
  }
  return [soldat, tueur, chasseur, repurgateur];
}

function champ(cat: Catalogue): Scene {
  const aBord = (label: string, plus: Partial<AuthoredEnemy> = {}) => ({ creature: { id: 'soldat' }, label, pos: APPAREIL, station: { id: 'pont' }, ...plus }) as AuthoredEnemy;
  return avecRencontres(buildScene({
    id: 'abattre-le-dirigeable', label: 'Un champ sous le dirigeable', desc: 'Arène de test.', size: [30, 22], heroStart: [13, 18],
    startMessage: { texte: 'Un dirigeable volé passe à trente mètres au-dessus du champ. Ses tireurs arment leurs arbalètes. Servez la baliste, tirez à l’arc et à l’arquebuse : chaque Coup Critique le fait descendre. Trop bas, il s’écrase.' },
  }, cat), [{
    id: ENC, enemies: [
      { vehicule: { id: 'dirigeable-moyen' }, label: 'Dirigeable volé', pos: APPAREIL, facing: 'E', altitude: 90, equipage: personnagesDeScene(...[1, 2, 3].map((i) => `enemy-${ENC}-${i}`)) },
      aBord('Pilote', { skills: [{ id: 'voile', spec: 'aeronef', value: 50 }, { id: 'savoir', spec: 'ingenierie', value: 40 }] }),
      aBord('Tireur'), aBord('Tireur'),
      { engin: { id: 'baliste' }, pos: BALISTE, facing: 'N', camp: 'groupe', postes: [{ engin: { id: 'baliste' }, servants: SERVANTS, munitions: { 'carreau-de-baliste': 6 } }] },
    ],
  }]);
}

export const scenario: TestScenario = {
  id: 'abattre-le-dirigeable',
  order: 28,
  category: 'combat',
  icon: 'scenario/siege',
  title: 'Abattre le dirigeable',
  tests:
    'Quatre héros au sol contre un dirigeable en vol à 90 pieds : baliste servie, arc et arquebuse, Localisation selon le côté touché, ' +
    'Coups Critiques qui font perdre de l’altitude, écrasement à 65 pieds ou moins, équipage qui saute ou tombe, combat fini au sol.',
  partyNote: 'Soldat et Tueur (baliste) · Chasseur (arc long) · Répurgateur (arquebuse)',
  construire: (idNeuf, cat) => ({ party: tireurs(idNeuf, cat), scene: champ(cat) }),
  autoCombat: ENC,
};
