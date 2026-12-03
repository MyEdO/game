/**
 * LES RUINES où deux bandes se livrent bataille (MyEdO/game#5203) : une scène d'un seul niveau au schéma de Scène
 * (`buildScene`), murs écroulés et décombres de part et d'autre d'une rue pavée ; le groupe part du bord ouest, la
 * bande adverse se déploie au bord est (`entryPoints.adverse`), chaque bande en colonne (`formationDeCombat`). Plan,
 * terrains, lumière et points de départ sont des valeurs d'adaptation (MyEdO/game#5201 § 1) ; la carte migre au contenu
 * du projet quand malepierre a son format (MyEdO/game#5215).
 */
import { buildScene, type Scene } from '../../src/noyau';

/** La rencontre de la bataille, dont la bande adverse tient le camp ennemi. */
export const RENCONTRE_DE_LA_BATAILLE = 'bataille';

const PLAN = [
  '........................',
  '......MMM.MM............',
  '......M.......D.........',
  '......M..DD....MMM......',
  '..............M..D......',
  '......MM.M....M.........',
  '........................',
  '...........D............',
  '....PPPPPPPPPPPPPPPPP...',
  '....PPPPPPPPPPPPPPPPP...',
  '........................',
  '............D...........',
  '.......M.....MM.MM......',
  '.......M..D.....D.......',
  '.......M........M.......',
  '.......MMM.M....M..D....',
  '...............DM.......',
  '..........D.............',
  '........................',
  '........................',
];

/** Les ruines, en plein jour : la rencontre `bataille`, sans adversaire de scène, son camp adverse ancré au point
 *  d'entrée `adverse` ; sans objectif posé, elle se gagne contre toute la bande adverse hors de combat ou en fuite. */
export function ruines(): Scene {
  return buildScene({
    id: 'ruines', label: 'Ruines', size: [PLAN[0]!.length, PLAN.length], terrain: 'terre', ambientLight: 'jour',
    legend: { P: 'pave', M: 'mur', D: 'pierre' },
    levels: { z0: PLAN.join('\n') },
    heroStart: [2, 2],
    entryPoints: { adverse: [21, 2] },
    encounters: [{ id: RENCONTRE_DE_LA_BATAILLE, adversaire: { id: 'adverse' }, butinDesVaincus: true }],
  });
}
