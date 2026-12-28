// LE PARCOURS DE L'ÉDITEUR. #3508
import { cliquerBouton } from '../pilotage/gestes.mjs'
import { session, waitFor } from '../pilotage/seance.mjs'
import {
  etapeDUnDecor,
  etapeDUnEmplacement,
  etapeDUneCouche,
  etapeDUnePiece,
  etapeDUnePlanche,
  etapeDeLArchitecture,
  etapeDeLaSceneOuverte,
  etapeDesMurs,
  etapeDesScenes,
  etapeDesTraces,
  etapeDuPinceau,
} from './editeur/scene.mjs'
import {
  etapeDUnFlux,
  etapeDUnNavire,
  etapeDUnPersonnage,
  etapeDUneAction,
  etapeDeLApparence,
  etapeDeLIdentite,
  etapeDesRoles,
  etapeDuProfil,
} from './editeur/personnage.mjs'
import { choisirUnDeclencheur, etapeDUneProse, etapeDeLaCondition, etapeDeLaTransition, etapeDesOps, etapeDesVariantes } from './editeur/declencheur.mjs'
import { etapeDeLEmbuscade, etapeDeLaCarte, etapeDuCalqueDeLaCarte, etapeDuDecor } from './editeur/carte.mjs'
import {
  etapeDeLEnregistrement,
  etapeDeLEssai,
  etapeDeLaVoleePosee,
  etapeDesOuvrages,
  etapeDuCorps,
  etapeDuPeuplement,
  ouvrirLeChantier,
} from './editeur/chantier.mjs'
import { etapeDUnDialogue, etapeDUneRencontre, etapeDeLObjet, etapeDuNarratif } from './editeur/narratif.mjs'

/**
 * Le parcours `editeur` (#3508), servi avec un dépôt jetable dont le paquet de test du commun est le projet manuscrit
 * (`servir.mjs`, `depot`) : « Éditeur » ouvre sa première scène ; puis chaque étape, à sa fonction (`editeur/`), joue un outil ou un
 * inspecteur au panneau et sur la carte, lit ce que l'écran publie et rend par « Annuler » ce qu'aucune suivante n'attend.
 */
export async function parcoursEditeur() {
  await cliquerBouton('Éditeur')
  await waitFor(session, '!!globalThis.wfrpEcran?.editeur && !!wfrpEcran.cases', { timeoutMs: 120000 })
  await etapeDeLaSceneOuverte()
  const plateau = await etapeDuPinceau()
  await etapeDesMurs(plateau)
  await etapeDesTraces(plateau)
  const decor = await etapeDUnDecor(plateau)
  await etapeDUnEmplacement(plateau)
  const piece = await etapeDUnePiece(plateau)
  await etapeDUnPersonnage(plateau, piece)
  await etapeDuProfil()
  await etapeDeLApparence()
  await etapeDesRoles()
  const rang = await etapeDUneAction(plateau, decor)
  await etapeDUnNavire(plateau)
  await etapeDUnFlux(plateau, decor, rang)
  await etapeDeLIdentite(plateau, piece)
  await etapeDeLArchitecture(plateau, piece)
  const declencheur = await choisirUnDeclencheur(plateau)
  await etapeDeLaCondition(plateau, declencheur)
  await etapeDesOps(plateau, declencheur)
  await etapeDeLaTransition(plateau, declencheur)
  await etapeDesVariantes(plateau, declencheur)
  await etapeDUneProse(plateau, declencheur)
  await etapeDUnePlanche(plateau)
  await etapeDUneCouche()
  await etapeDeLaCarte()
  await etapeDesScenes()
  const chantier = await ouvrirLeChantier()
  await etapeDesOuvrages(chantier)
  await etapeDuCorps(chantier)
  await etapeDeLaVoleePosee(chantier)
  await etapeDuPeuplement(chantier)
  await etapeDeLEnregistrement(chantier)
  await etapeDUnDialogue()
  await etapeDUneRencontre()
  await etapeDeLEmbuscade()
  await etapeDuNarratif()
  await etapeDeLObjet()
  await etapeDeLEssai()
  await etapeDuDecor()
  await etapeDuCalqueDeLaCarte()
}
