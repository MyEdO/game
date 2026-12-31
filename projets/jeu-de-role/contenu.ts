/** LE CONTENU DU JEU DE RÔLE (#4936) : la taille de son groupe, ses campagnes et ses scénarios de test
 *  (`ContenuDUnJeu`, `src/hote/contenu.ts`), que remettent sa page web (`partie.ts`) et l'hôte texte de
 *  `.mcp.json` (`scripts/hote-texte.mjs --contenu`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { campagnes } from './campagnes';
import { scenario as arene } from './scenarios/arene';
import { scenario as presetsEdo } from './scenarios/96-presets-edo';
import { scenario as documentsEdo } from './scenarios/documents-edo';
import { scenario as ecuriesClayonnage } from './scenarios/ecuries-clayonnage';
import { scenario as diligence } from './scenarios/diligence';
import { scenario as diligenceSallePleine } from './scenarios/diligence-salle-pleine';
import { scenario as rencontresDuReik } from './scenarios/rencontres-du-reik';
import { scenario as egoutsDeMiddenheim } from './scenarios/egouts-de-middenheim';
import { scenario as karakSkygg } from './scenarios/karak-skygg';

export const contenu: ContenuDUnJeu = {
  id: 'jeu-de-role',
  formatDuContenu: null,
  successionDuPatron: null,
  offreLesPretires: true,
  richesseDeDepartDeCompagnie: null,
  profilsDeCompagnie: {}, reglageDuTour: null,
  composition: { regles: { 'mener-une-bande': false } },
  tailleDuGroupe: 4,
  campagnes,
  scenarios: [arene, presetsEdo, documentsEdo, ecuriesClayonnage, diligence, diligenceSallePleine, rencontresDuReik, egoutsDeMiddenheim, karakSkygg],
};
