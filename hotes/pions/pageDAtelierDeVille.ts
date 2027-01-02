/**
 * La porte de l'Atelier des villes : sans ville demandée, la liste des villes servies (`vues/villes.json`) ; sinon la
 * ville tracée dans l'Atelier (`atelierEmprises.ts`) par les opérations du noyau que le projet lui passe (`trace`), lue
 * au dépôt servi et écrite par sa file d'écriture, ou lue dans la page sans rien enregistrer, et l'aperçu en 3D de ses
 * emprises.
 */
import type { FormulaireDuTrace, OperationsDuTrace } from '../../src/hote/traceDeVille';
import { esc } from '../kit/kit';
import { outilDeScene } from '../kit/piecesDeScene';
import { preparerVilleDuCommun } from '../../src/hote/partieDuCommun';
import { batimentsDe, emprisesDe } from './atelierEmprises/ville';
import type { Etat } from './atelierEmprises/contrat';
import { dessinsSansPartie, racineDeLaPage } from './page';
import { fondDuPlan, traceDeLaVille, type PlanDuReleve, type RepereTrace } from './documentEmprises';
import { dossierDuReleve, lire, lireLaVille, ouvrirLaScene, proposerLesVues, type VillesServies } from './immersion';
import { installerLeSignalement } from './signalement';

/** Ce que le projet passe à la porte : les opérations du tracé, le formulaire d'une emprise, l'id du document de la
 *  ville, l'emprise choisie à l'ouverture, et la lecture de la ville au dépôt servi, avec sa file d'écriture, qui ne
 *  rend rien sans dépôt servi. */
export interface AtelierDeVille {
  trace: OperationsDuTrace; formulaire: FormulaireDuTrace; ville?: string; selection?: string;
  depot?: () => Promise<{ ville: unknown; ecriture: EcritureDeLaVille } | undefined>;
}

/** Un secteur de la ville tel que l'Atelier le tient : la file d'écriture n'en lit que l'id et l'identité. */
export interface SecteurEcrit { readonly id: string }

/** L'état de l'écriture de la ville, que la barre de l'Atelier porte (`data-ecriture`) avec son texte. */
export interface EtatDeLEcriture { ecriture: 'a-jour' | 'en-cours' | 'echec'; texte: string }

/** La file d'écriture d'une ville lue au dépôt servi : `ouvrir` pose la base, `geste` reçoit chaque nouvel état des
 *  secteurs dans le tour du geste sans rien envoyer, `envoyer` part après l'image, `suivre` abonne à son état. */
export interface EcritureDeLaVille {
  ouvrir(secteurs: readonly SecteurEcrit[]): void;
  geste(secteurs: readonly SecteurEcrit[]): void;
  envoyer(): void;
  suivre(f: (etat: EtatDeLEcriture) => void): void;
}

async function monter(racine: HTMLElement, { trace: operations, formulaire, ville: id, selection, depot }: AtelierDeVille): Promise<void> {
  const vie = new AbortController();
  const servies = Object.entries(await lire<VillesServies>('vues/villes.json', vie.signal));
  if (!id) {
    racine.innerHTML = `<nav class="scenarios-de-l-immersion">${servies.map(([, v]) =>
      `<a href="?ville=${encodeURIComponent(v.document)}">${esc(v.label)}</a>`).join('')}</nav>`;
    return;
  }
  const servie = servies.find(([, v]) => v.document === id);
  if (!servie) throw new Error('Ville inconnue : ' + id);
  const [scenario, { base, releve }] = servie;
  const auDepot = await depot?.();
  const [donnees, plan, { monterAtelierEmprises }] = await Promise.all([
    auDepot ? preparerVilleDuCommun(auDepot.ville) : lireLaVille(base, vie.signal),
    releve ? lire<PlanDuReleve>(dossierDuReleve(base) + '/atelier.json', vie.signal) : undefined,
    import('./atelierEmprises'),
  ]);

  let habitants: ReturnType<typeof import('./atelierHabitants').monterAtelierHabitants> | undefined;
  async function voir3d(courant: Etat, repere: RepereTrace) {
    const emprises = emprisesDe(courant);
    const editeur = racine.querySelector<HTMLElement>('.atelier-emprises')!;
    if (editeur.hidden) return;
    const precedent = document.activeElement;
    const apercu = new AbortController();
    const { signal } = apercu;
    const cadre = document.createElement('section');
    cadre.className = 'apercu-du-trace';
    const liens = document.createElement('nav');
    liens.className = 'vues-de-l-immersion en-scene gs-commandes';
    liens.innerHTML = outilDeScene({ nom: 'Retour au tracé', attrs: 'data-trace' });
    const attente = document.createElement('div');
    attente.setAttribute('role', 'status');
    attente.className = 'etat-de-ville';
    attente.textContent = 'Chargement…';
    cadre.append(liens, attente);
    editeur.hidden = true;
    racine.append(cadre);
    const retour = liens.querySelector<HTMLElement>('[data-trace]')!;
    retour.addEventListener('click', () => {
      cadre.style.visibility = 'hidden';
      if (cadre.contains(document.pointerLockElement)) document.exitPointerLock();
      apercu.abort();
      cadre.remove();
      Reflect.deleteProperty(globalThis, 'immersion');
      editeur.hidden = false;
      if (precedent instanceof HTMLElement) precedent.focus({ preventScroll: true });
    }, { signal });
    retour.focus();
    try {
      const cible = emprises.find((e) => e.id === courant.selection) ?? emprises[0];
      if (!cible) throw new Error('Tracez un bâtiment pour ouvrir l’aperçu 3D.');
      const ville = preparerVilleDuCommun({ ...donnees.ville, secteurs: courant.secteurs });
      const scene = await ouvrirLaScene(cadre, { scenario, ville: base, releve, vue: '' }, 'aucune', false, signal, true,
        { ville, emprises, batiments: batimentsDe(courant), repere, cible, population: habitants ? await habitants.lire(signal) : undefined });
      signal.throwIfAborted();
      Object.assign(globalThis, { immersion: scene.immersion });
      attente.remove();
      proposerLesVues(liens, scene, signal);
    } catch (erreur) {
      if (signal.aborted) return;
      attente.setAttribute('role', 'alert');
      attente.textContent = erreur instanceof Error ? erreur.message : String(erreur);
    }
  }

  const partie = donnees.ouvrir();
  try {
    const etat = partie.etat();
    const trace = traceDeLaVille(etat, donnees.ville, operations.lireEmprises, formulaire.empriseNeuve(etat.catalogue));
    monterAtelierEmprises(racine, {
      trace: operations, formulaire, catalogue: etat.catalogue, dossierEnseignes: releve ? dossierDuReleve(base) + '/enseignes' : undefined,
      ...trace, selection, ecriture: auDepot?.ecriture, emprisesChangees: (avant, apres, dire) => { habitants?.suivre(avant, apres, dire); },
      fond: fondDuPlan(plan, trace.repere, etat.scene!.dimensions),
      voir3d: (courant) => { void voir3d(courant, trace.repere); },
      ouvrage: ({ secteurs }) => ({ nom: id, contenu: JSON.stringify({ ...donnees.ville, secteurs }) }),
    });
    if (auDepot && releve) {
      const { monterAtelierHabitants } = await import('./atelierHabitants');
      habitants = monterAtelierHabitants(racine, id, base, etat.catalogue, operations, auDepot.ecriture);
    }
  } finally {
    partie.fermer();
  }
  document.body.dataset.pret = 'oui';
}

/** Monte la page de l'Atelier des villes, ou l'alerte qui dit pourquoi elle ne s'ouvre pas. */
export async function pageDAtelierDeVille(atelier: AtelierDeVille): Promise<void> {
  const racine = racineDeLaPage();
  racine.classList.add('en-scene');
  installerLeSignalement(dessinsSansPartie());
  try {
    await monter(racine, atelier);
  } catch (erreur) {
    const alerte = document.createElement('section');
    alerte.className = 'erreur-de-planche';
    alerte.setAttribute('role', 'alert');
    alerte.textContent = erreur instanceof Error ? erreur.message : String(erreur);
    const liste = document.createElement('a');
    liste.href = '?';
    liste.textContent = 'Liste des villes';
    alerte.append(liste);
    racine.replaceChildren(alerte);
  }
}
