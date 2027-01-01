/**
 * Garde d'intégrité RÉFÉRENTIELLE des liens paquet → fiche de dossier de chapitre (#2290) : dans chaque projet
 * livré (`listerProjetsLivres`), tout `couvre` et tout `narratif.ecartes[].entree` résout à une entrée d'une
 * fiche commitée du jeu de rôle (`dossiers/`, `chargerDossiers`), et aucune entrée n'est à la fois couverte et
 * écartée dans le même paquet. Une entrée NON couverte n'est jamais une faute : un chapitre non adapté est un
 * état normal (`npm run jeu-de-role:docs` le mesure). Contrat de la lecture : `src/data/schemas/source/couvertures.test.ts`.
 */
import { fautesDeReference } from '../../../src/data/schemas/source/couvertures.testkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { dossierDesProjetsLivres, listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { chargerDossiers } from '../../../scripts/raw/lib/dossiers.mjs';
import { couverturesDuProjet, type ProjetLu } from '../../../src/data/schemas/source/couvertures';

/** Le disque suffit : `couvre` et `ecartes` ne sont pas de la prose adressée. */
const PROJETS = listerProjetsLivres().map((rel) => [rel, JSON.parse(readFileSync(join(dossierDesProjetsLivres(), rel), 'utf8')) as ProjetLu] as const);
const DOSSIERS = chargerDossiers(fileURLToPath(new URL('../dossiers', import.meta.url)));
const CONNUES = new Set(DOSSIERS.flatMap(({ ids }) => ids));

describe('liens `couvre` / `ecartes` des projets livrés (#2290)', () => {
  it('les fiches commitées sont lues', () => {
    expect(DOSSIERS.length).toBeGreaterThan(0);
    expect(CONNUES.size).toBe(DOSSIERS.flatMap(({ ids }) => ids).length);
  });

  it('chaque lien résout à une entrée de fiche commitée, et aucune entrée n’est couverte ET écartée dans un même paquet', () => {
    expect(PROJETS.length).toBeGreaterThan(0);
    expect(PROJETS.flatMap(([rel, projet]) => fautesDeReference(rel, couverturesDuProjet(projet), CONNUES))).toEqual([]);
  });
});
