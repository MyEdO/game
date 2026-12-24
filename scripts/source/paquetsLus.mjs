// LES PAQUETS DE PROJET, lus au chargement de ce module (`lireLesPaquets`) : le module runner de Vite qui le charge
// (`chargerAssets`, `hotes/godot/asset/charger.mjs`) se ferme aussitôt après, et lui seul charge un livre qui importe le noyau. #6458
import { lireLesPaquets } from './projetLivre.mjs'

export const PAQUETS_LUS = await lireLesPaquets()
