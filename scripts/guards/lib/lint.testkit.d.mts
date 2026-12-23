export interface MessageLint {
  ruleId: string | null
  message: string
  severity: 1 | 2
  line: number
  column: number
  fatal: boolean
}
export interface ResultatLint {
  filePath: string
  messages: MessageLint[]
  errorCount: number
}
export interface FixtureLint { filePath: string; code: string }
export function directivesLintCiblees(texte: string, fichier: string, regles: string[] | ((nom: string) => boolean)): { ligne: number; cible: number | null; noms: string[] }[]
export function porteCommentaireEslint(texte: string): boolean
export function directivesLint(texte: string, fichier: string, regles: string[] | ((nom: string) => boolean)): number[]
export function configPourFichier(fichier: string): { rules: Record<string, unknown> }
export function blocsDeRegle(regle: string): { files: string[]; excludeFiles: string[]; options: unknown[] }[]
export function lintFixtures(fixtures: FixtureLint[], configuration?: object): ResultatLint[]
export function selectionnerMessages(resultat: ResultatLint, predicate: (message: MessageLint) => boolean): MessageLint[]
export function creerBancLint(): {
  lintText(code: string, options: {filePath: string}): Promise<[ResultatLint]>
  lintFiles(fichiers: string[]): Promise<ResultatLint[]>
  calculateConfigForFile: typeof configPourFichier
}
