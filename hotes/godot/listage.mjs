// LE LISTAGE DU DOSSIER DES MODÈLES (#2987) : ce que les constructions de pages déposent à côté de la page, sous `modeles/`.
import { assetsDuListage } from './asset/charger.mjs'

export { DOSSIER_DES_MODELES } from './asset/dossierDeProduction.ts'

/** Le fichier du listage, sous `modeles/` à côté de la page. */
export const LISTAGE = 'listage.json'

/** Le listage de `dossier` : les manifestes que `verdictsDuDossier` (`asset/release.ts`) accepte contre
 *  leur GLB, de chacun les os qui portent ses meshes rigides (`osDesRigides`, sans doublon, liste vide quand aucun mesh
 *  sans skin ne pend à une articulation), et les erreurs (manifeste illisible, GLB illisible, refus, dossier illisible).
 *  `assets` : les fonctions de validation, déjà chargées chez l'appelant ou par `assetsDuListage`. */
export async function listage(dossier, assets = assetsDuListage) {
  try {
    const { fichiersDuModele, verdictsDuDossier } = await assets()
    const { verdicts, erreurs: illisibles } = verdictsDuDossier(dossier)
    const erreurs = [...illisibles]
    const manifestes = {}
    const osDesRigides = {}
    for (const { id, brut, verdict } of verdicts) {
      if (verdict.ok) {
        manifestes[id] = brut
        osDesRigides[id] = verdict.os
      } else erreurs.push(`${fichiersDuModele(id).manifeste} : ${verdict.refus.join(' ; ')}`)
    }
    return { manifestes, osDesRigides, erreurs }
  } catch (e) {
    return { manifestes: {}, osDesRigides: {}, erreurs: [`${dossier} : ${e.code ?? e.message}`] }
  }
}
