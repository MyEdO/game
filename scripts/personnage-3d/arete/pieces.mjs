// LES PIÈCES D'UNE ARÊTE (#4471) : `PIECES_D_ARETE` de `src/data/schemas/piecesDArete.ts`, les pièces que le noyau pose
// sur une arête (`PieceDArete`, `src/noyau/monde/aretes.ts`), les nœuds que `test_arete.py` exige de chaque kit, et
// `LONGUEUR_DE_PAN_M`, la longueur d'un pan, que `test_arete.py` exige du `LONGUEUR` de chaque kit. Écrit sur la sortie
// standard `{ pieces, longueurDePanM }`.
//   node scripts/personnage-3d/arete/pieces.mjs
import { chargerEvaluateur } from '../../../hotes/godot/asset/charger.mjs'

const { PIECES_D_ARETE, LONGUEUR_DE_PAN_M } = await chargerEvaluateur('../../../../src/data/schemas/piecesDArete.ts')
process.stdout.write(JSON.stringify({ pieces: PIECES_D_ARETE, longueurDePanM: LONGUEUR_DE_PAN_M }))
