import { builtinRules } from 'eslint/use-at-your-own-risk'
import interne from './interneLint.mjs'
import couches from './couchesLint.mjs'
import nomsParLigne from './nomsParLigneLint.mjs'

/** Les murs qu'une directive au site peut éteindre (#2724) ; tout autre mur, et toute règle native de
 *  restriction, n'en admet aucune : `scripts/corpus/guards/directivesMurs.test.mjs`. */
export const MURS_EXEMPTABLES_AU_SITE = Object.freeze(['marques', 'conteneur', 'ordre-total', 'ordre-total-imports', 'ordre-total-locale'].map((nom) => `murs/${nom}`))

export default {
  meta: { name: 'murs' },
  rules: Object.fromEntries([
    ...['balisage-projet', 'marques', 'conteneur', 'dialecte', 'ordre-total', 'ordre-total-locale', 'mod-sans-regle', 'minuteries-appel', 'console-sans-title', 'sujet-char', 'sujet-spec', 'cible-tue', 'combattant-forge', 'refus-en-phrase', 'clavier-global', 'echap', 'clavier-positions', 'datalist', 'roles-composites', 'sans-hote-syntaxe', 'resolveur-par-libelle', 'jet-declare']
      .map((nom) => [nom, builtinRules.get('no-restricted-syntax')]),
    ...['ordre-total-imports', 'atelier', 'minuteries-import', 'echap-import', 'porte-du-groupe', 'porte-du-jet']
      .map((nom) => [nom, builtinRules.get('no-restricted-imports')]),
    ...['dom-projet', 'stockage-web', 'minuteries-hote', 'alea-serveur', 'entropie', 'sans-hote', 'base64-hote', 'issue-scellee']
      .map((nom) => [nom, builtinRules.get('no-restricted-properties')]),
    ...['navigateur-projet', 'stockage-web-global', 'minuteries', 'sans-hote-globale', 'base64']
      .map((nom) => [nom, builtinRules.get('no-restricted-globals')]),
    ['interne', interne],
    ['purete-imports', couches.purete],
    ['tests-survivants', couches.testsSurvivants],
    ['zone', couches.zone],
    ['reexportation', couches.reexportation],
    ['suite-jouee', couches.suiteJouee],
    ['quarantaine', couches.quarantaine],
    ['noms-par-ligne', nomsParLigne],
  ]),
}
