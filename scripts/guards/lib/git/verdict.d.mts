export type DiagnosticGit = {
  status: number | null;
  stdout: string;
  stderr: string;
  error?: Error;
  signal?: string;
};
export type EchecGit = {
  disponible: false;
  raison: string;
  issue: 'refus' | 'lancement' | 'interruption' | 'mesure';
  diagnostic?: DiagnosticGit;
};
export type ResultatGit<T = DiagnosticGit> =
  | { disponible: true; valeur: T }
  | { disponible: true; absent: true; diagnostic?: DiagnosticGit }
  | EchecGit;
export function fait<T>(valeur: T): { disponible: true; valeur: T };
export function indisponible(raison: string, details?: Partial<Pick<EchecGit, 'issue' | 'diagnostic'>>): EchecGit;
export function classer(
  vu: Partial<DiagnosticGit> | null | undefined,
  opts?: { cwd?: string; nature?: (chemin: string) => 'repertoire' | 'fichier' | 'absent' },
): ResultatGit;
export class GitIndisponible extends Error {
  constructor(cause: string | EchecGit);
  raison: string;
  issue: EchecGit['issue'];
  diagnostic?: DiagnosticGit;
}
export function reussi(union: ResultatGit): boolean;
export function refusDeGit(vu: ResultatGit | GitIndisponible): string;
