#!/usr/bin/env node
// #2972, #2993. node scripts/personnage-3d/bestiaire.mjs [--modeles <dossier>]
// Lecture du bilan, évaluation et vues du jeu dans bestiaire.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { modeleDuProfil } from '../../src/lib/variantesDeModele.ts'
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs'

const compter = (lignes, cle) => Object.fromEntries([...Map.groupBy(lignes, cle)].map(([k, groupe]) => [k, groupe.length]))

/** Le verdict technique porte sur la base seule. Une même base peut servir plusieurs profils. */
export function inventaire(creatures, plans, planDe, bases) {
  const parBase = Map.groupBy(bases, (b) => b.base)
  const profils = creatures.map(({ id, source, alsoIn, variants, appearance }) => {
    const espece = appearance?.species
    const plan = espece && planDe(espece)
    const race = plan?.race && (appearance.rendu?.id ?? plan.race.id)
    const corps = plan?.corps?.id
    const profil = {
      id, source, alsoIn, variantes: variants?.map((v) => ({ condition: v.when, source: v.source ?? source })),
      espece, plan: plan?.id, race, corps, echelleDArt: plan?.echelle, omission: plan?.omis,
    }
    if (race) return { ...profil, base: undefined, modele: undefined, etat: 'a-assembler' }
    const particulier = corps && modeleDuProfil(corps, id)
    const base = particulier && parBase.has(particulier) ? particulier : corps
    const candidats = parBase.get(base) ?? []
    const modele = candidats.length === 1 ? candidats[0] : undefined
    const etat = !espece ? 'sans-espece' : !plan ? 'sans-plan' : plan.omis ? 'omis'
      : candidats.length > 1 ? 'base-ambigue' : modele?.etat ?? 'sans-manifeste'
    return { ...profil, base, modele: modele?.id, etat }
  })
  const porteurs = Map.groupBy(profils, (p) => p.plan)
  const bilan = {
    profils: profils.length,
    variantes: profils.reduce((n, p) => n + (p.variantes?.length ?? 0), 0),
    plans: plans.length,
    plansSansPorteur: plans.filter((p) => !porteurs.has(p.id)).map((p) => p.id),
    surRace: profils.filter((p) => p.race).length,
    surCorps: profils.filter((p) => p.corps).length,
    corpsDemandes: new Set(profils.flatMap((p) => p.corps ? [p.corps] : [])).size,
    etatParProfil: compter(profils, (p) => p.etat),
    etatParModeleDeBase: compter(bases, (b) => b.etat),
  }
  return { bilan, bases, profils }
}

/** Les bases du dossier, identifiées par le manifeste, vérifiées sur les octets présents par le validateur du jeu. */
function modelesDeBase(dossier, entrees, a) {
  return entrees.filter(({ brut }) => a.estBase(brut)).map(({ id, brut }) => {
    const chemin = join(dossier, a.fichiersDuModele(id).glb)
    const modele = { id, base: brut.base, porteur: brut.porteur, empreinteAttendue: brut.glb?.sha256 }
    if (!existsSync(chemin)) return { ...modele, etat: 'glb-absent' }
    const verdict = a.validerModele(brut, readFileSync(chemin))
    return verdict.ok ? { ...modele, etat: 'base-valide' } : { ...modele, etat: 'refuse', refus: verdict.refus }
  })
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { modeles: { type: 'string' } } })
  const a = await chargerAssets([
    "export { creatures, planDeBestiaire } from '/src/data/index.ts';",
    "export { catalogueDuProcessus } from '/src/data/catalogueDuProcessus.ts';",
    "export { planDeLEspece } from '/src/data/schemas/catalogue/planDeBestiaire.ts';",
    "export { manifestesDesModeles } from '/hotes/godot/asset/release.ts';",
    "export { estBase, fichiersDuModele, validerModele } from '/hotes/godot/asset/modeles.ts';",
  ])
  const dossier = values.modeles ?? a.DOSSIER_DES_MODELES
  const glb = readdirSync(dossier).filter((nom) => nom.endsWith('.glb')).sort()
  const { entrees, erreurs } = a.manifestesDesModeles(dossier)
  const connus = new Set(entrees.map(({ id }) => a.fichiersDuModele(id).glb))
  const cat = a.catalogueDuProcessus()
  const bases = modelesDeBase(dossier, entrees, a)
  const rapport = inventaire(a.creatures, a.planDeBestiaire, (espece) => a.planDeLEspece(espece, cat), bases)
  const fichiers = { manifestesLus: entrees.length, glb: glb.length, glbSansManifesteLu: glb.filter((nom) => !connus.has(nom)), erreurs }
  console.log(JSON.stringify({ ...rapport, fichiers }, null, 2))
}
