// Types du navigateur épinglé : mêmes signatures que navigateur.mjs.
import type { Browser, BrowserContext, LaunchOptions, Page } from 'playwright';

export const EPINGLE: Readonly<{ playwright: string; chrome: string }>;

export function refusDuNavigateur(navigateur: string, plateforme: { plateforme: string; architecture: string }): string | null;

export function lancerLeNavigateurEpingle(options?: LaunchOptions): Promise<Browser>;

export function lancerSousLesPolices(options?: LaunchOptions): Promise<Browser>;

export function pageServie(
  navigateur: Browser,
  options: {
    sortie?: string;
    origine: string;
    erreurs: string[];
    echecs?: string[];
    chemin?: string;
    densite?: number;
    reponses?: Record<string, string>;
    avant?: (contexte: BrowserContext) => Promise<void>;
  },
  vue: [number, number],
  entrees: Record<string, string>,
  attendre: string,
): Promise<Page>;

export function polices(p: Page): Promise<void>;

export function jouerLaRecette(
  navigateur: Browser,
  recette: { nom: string; dossier: string; jeu: string; erreurs: readonly string[] },
  jouer: (constater: (ok: boolean, quoi: string) => Promise<void>) => Promise<void>,
): Promise<string[]>;
