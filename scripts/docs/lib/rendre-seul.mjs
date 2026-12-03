// scripts/docs/lib/rendre-seul.mjs — joue le `rendre()` du générateur `process.argv[2]` (chemin relatif
// au cwd) sans rien écrire, et imprime son rendu (`[cible, texte][]`, JSON) sur stdout : le point
// d'entrée du mode `rendre` de `mesurerGenerateur` (scripts/docs/build-all.mjs) et du rendu d'un générateur
// `tsx`, sur l'hôte et sous win32, par `rendusEnProcessus` (scripts/corpus/docs/manual-docs-ratchet.test.mjs), tous deux
// sous `envDeRendu` (scripts/guards/lib/serrureDesProjets.mjs) ; un générateur forgé sous tmpdir (scripts/docs/build-passifs.test.mjs) et
// `scripts/docs/build-map-authoring.mjs` (scripts/corpus/docs/jsdocUnion.test.mjs) s'y rendent sous l'environnement du banc.
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const { rendre } = await import(pathToFileURL(path.resolve(process.argv[2])).href)
process.stdout.write(JSON.stringify([...(await rendre())]))
