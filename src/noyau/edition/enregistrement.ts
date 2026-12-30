/** Le texte que l'éditeur enregistre et l'essai d'une scène. */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { documentDeProjet, parseProject, ProjetRefuse, texteDuDepot, type ProjectDoc } from '../documentDeProjet';
import { refusDeLaPorteDuProjet, type GesteDePorte } from '../persistance/refusDeLaPorte';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeVitrine } from '../../data/pregens';
import { lancementDuProjet, type LancementDeScenario } from '../lancementDeScenario';
import { idDeLaSceneEditee, projetEdite, type SessionDEdition } from './session';

/** Ce que rend `passer`, qui passe un projet par la porte (`parseProject`), ou le refus de la porte au geste `geste`,
 *  dit à l'auteur (`refusDeLaPorteDuProjet`). */
function aLaPorte<T>(geste: GesteDePorte, passer: () => T): { ok: true; valeur: T } | { ok: false; refus: string } {
  try {
    return { ok: true, valeur: passer() };
  } catch (err) {
    if (!(err instanceof ProjetRefuse)) throw err;
    return { ok: false, refus: refusDeLaPorteDuProjet(err, geste).message };
  }
}

/** Le projet `lu` que sert le dépôt, prose matérialisée, passé par la porte sous le catalogue `cat` que l'hôte sert, ou
 *  son refus. */
export const projetDuDepot = (lu: unknown, cat: Catalogue = catalogueDuProcessus()) => aLaPorte('ouverture', () => parseProject(lu, cat));

/** Le document du projet édité de la session `s` (`documentDeProjet`). */
function documentEdite(s: SessionDEdition): ProjectDoc {
  const { scenes, worldMap, activeAxes, narratif, ...identite } = projetEdite(s);
  return documentDeProjet(identite, scenes, { worldMap, activeAxes, narratif });
}

/** Le texte que l'enregistrement de la session `s` écrit au dépôt : son projet édité, passé par la porte, en forme
 *  dépôt (`texteDuDepot`) ; ou le refus de la porte. */
export function texteAEnregistrer(s: SessionDEdition) {
  const doc = documentEdite(s);
  return aLaPorte('export', () => (parseProject(doc, s.catalogue), texteDuDepot(doc, s.catalogue)));
}

/** L'essai de la scène éditée de la session `s` : son projet édité, passé par la porte, et ce qui construit son
 *  lancement, la scène éditée à l'entrée, joué par le groupe vitrine (`groupeVitrine`), à l'ouverture de la partie ;
 *  ou le refus de la porte. */
export function essaiDeLaScene(s: SessionDEdition) {
  const doc = documentEdite(s);
  return aLaPorte('test', (): ((idNeuf: FabriqueDId) => LancementDeScenario) => {
    const projet = parseProject(doc, s.catalogue);
    return (idNeuf) => lancementDuProjet(projet, groupeVitrine(idNeuf, s.catalogue), idDeLaSceneEditee(s), null);
  });
}
