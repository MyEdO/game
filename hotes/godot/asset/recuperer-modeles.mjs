import { chargerAssets } from './charger.mjs'
import { DOSSIER_DES_TEXTURES } from './dossierDeProduction.ts'

const { recupererModeles, DOSSIER_DES_MODELES, recupererEpingles } = await chargerAssets([
  "export { recupererEpingles } from '/hotes/godot/asset/epingles.ts';",
])
await recupererModeles({ dossier: DOSSIER_DES_MODELES })
await recupererEpingles({ dossiers: [DOSSIER_DES_TEXTURES] })
