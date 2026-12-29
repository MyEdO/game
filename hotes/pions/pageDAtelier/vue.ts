/** La page dessinée à son lieu, son message, ses dialogues et ses étapes d'historique. */
import { choseDOffice } from '../../kit/ficheDeScene';
import { monterLeGabarit } from '../../kit/gabarits';
import type { VueDuPersonnage } from '../../kit/personnageDeScene';
import { poserLeDialogue, poserLEcran } from '../../kit/pose';
import { dialogueDesRencontres } from '../rencontresDAtelier';
import {
  avecLeMessage,
  dialogueDAtelier,
  membreEnScene,
  ouvertEnScene,
  reglagesEnScene,
  tousEnScene,
  type FicheLue,
  type MembreRegarde,
} from '../vueDAtelier';
import { dessinsAuxFigures } from '../page';
import { type PageOuverte, type Etape, SANS_SAISIE } from './tenue';

/** La couche du lieu ouvert. */
export const page = (p: PageOuverte) => (p.lieu === 'rencontres' && p.vue.hidden ? p.scene : p.vue);

/** Cache la couche des personnages, vidée (`cacher` de `sceneDesRencontres.ts`). */
function quitterLesPersonnages(p: PageOuverte): void {
  p.vue.hidden = true;
  p.vue.replaceChildren();
  p.vueDessinee = undefined;
}

/** La fiche de `p` où la page la tient, et la chose qu'elle ouvre d'elle-même tant que rien n'y est pressé. */
function lireLaFiche(p: PageOuverte, { id, lire }: { id: string; lire: (objet?: string) => FicheLue }): [FicheLue, PageOuverte['regard'] & { pressee: boolean }] {
  if (p.regard.de !== id) p.regard = { de: id, onglet: 'combat' };
  const lue = lire(p.regard.objet);
  if ('fautes' in lue || lue.zones['fiche.objet'].length || lue.scene.arme) return [lue, { ...p.regard, pressee: true }];
  const objet = choseDOffice(lue.zones, p.regard.onglet);
  return [lire(objet), { ...p.regard, objet, pressee: false }];
}

/** Pose la vue `montree` à la couche des personnages, sous les figures des personnages `figures`. */
function poserUnPersonnage(p: PageOuverte, montree: VueDuPersonnage, figures: Parameters<typeof dessinsAuxFigures>[0]): void {
  p.vue.hidden = false;
  poserLEcran(p.vue, monterLeGabarit('personnageDeScene', montree, dessinsAuxFigures(figures, p.dessins)), { forcer: true, apres: p.poserLaVue });
}
const figuresDe = (montres: readonly (Pick<MembreRegarde, 'id' | 'figure'> | undefined)[]) => montres.flatMap((p) => (p?.figure ? [{ ...p.figure, id: p.id }] : []));

/** Pose la vue de l'état courant. Une valeur refusée se relit au document : les réglages et la rencontre ouverte se
 *  redessinent toujours. */
export function dessiner(p: PageOuverte): void {
  if (p.couverte) return;
  if (p.lieu === 'rencontres') {
    p.rencontreOuverte = p.projet.pageDesRencontres.donnees().ouverte?.nom;
    const membre = p.projet.pageDesRencontres.regarde();
    p.membreRegarde = membre?.id;
    if (membre) {
      p.enScene.cacher();
      return poserUnPersonnage(p, membreEnScene(membre, ...lireLaFiche(p, membre)), figuresDe([membre]));
    }
    quitterLesPersonnages(p);
    return p.enScene.rendre();
  }
  p.enScene.fermer();
  const { fiche } = p.projet.donnees();
  const tous = { ...p.projet.personnages(), laissees: [...p.laissees.keys()] };
  const montree = !fiche || p.vueOuverte === 'liste' ? tousEnScene(tous) : p.vueOuverte === 'fiche' ? ouvertEnScene(fiche, ...lireLaFiche(p, fiche))
    : reglagesEnScene(fiche, p.projet.onglets, p.projet.saisie(p.ongletDesReglages, p.reserves));
  poserUnPersonnage(p, montree, figuresDe([...tous.lignes, tous.neuf, fiche]));
  // La galerie revient où l'on ouvrait le personnage qu'on quitte.
  if (p.vueDessinee !== undefined && p.vueDessinee !== montree.sorte) p.vue.querySelector('.gs-galerie [aria-current]')?.scrollIntoView?.({ block: 'nearest' });
  p.vueDessinee = montree.sorte;
}

export function montrer(p: PageOuverte): void {
  const { fiche, message: dit } = p.projet.donnees();
  p.projet.memoriser();
  if (!fiche) p.vueOuverte = 'liste';
  if (fiche?.id !== p.ficheOuverte) p.ongletDesReglages = p.projet.onglets[0][0];
  p.ficheOuverte = fiche?.id;
  dessiner(p);
  annoncer(p, dit);
}
export const etape = (p: PageOuverte): Etape => (p.lieu === 'rencontres' ? { lieu: p.lieu, rencontre: p.rencontreOuverte, membre: p.membreRegarde } : { lieu: p.lieu, vue: p.vueOuverte });
const memeEtape = (a: Etape, b: Etape) => a.lieu === b.lieu && a.vue === b.vue && a.rencontre === b.rencontre && a.membre === b.membre;

export function afficher(p: PageOuverte): void {
  montrer(p);
  const ici = etape(p);
  if (!p.posee) history.replaceState({ atelier: ici }, '');
  else if (!memeEtape(p.posee, ici)) history.pushState({ atelier: ici }, '');
  p.posee = ici;
}

/** Ouvre le lieu, la vue, la rencontre et le membre de l'étape `voulue` ; une rencontre qui n'est plus laisse leur liste. */
export function revenirA(p: PageOuverte, voulue: Etape): void {
  p.lieu = voulue.lieu;
  p.vueOuverte = voulue.vue ?? p.vueOuverte;
  if (p.lieu !== 'rencontres') return;
  p.projet.pageDesRencontres.saisir('voirLaRencontre', { ...SANS_SAISIE, k: p.projet.pageDesRencontres.donnees().liste.find((r) => r.nom === voulue.rencontre)?.nom });
  if (voulue.membre !== undefined) p.projet.pageDesRencontres.saisir('ficheDeLaRencontre', { ...SANS_SAISIE, id: voulue.membre });
}

/** Dit `m`, dans le dialogue ouvert s'il y en a un, que la page derrière lui ne couvre pas. */
export function annoncer(p: PageOuverte, m: string): void {
  const desRencontres = p.projet.pageDesRencontres.dialogue();
  const ouvert = p.dialogueOuvert ? dialogueDAtelier(p.dialogueOuvert()) : desRencontres && dialogueDesRencontres(desRencontres);
  p.message.textContent = m;
  p.message.hidden = !m || !!ouvert;
  poserLeDialogue(p.dialogues, ouvert && avecLeMessage(ouvert, m), page(p), p.poserLaVue);
}
export const montrerLeDialogue = (p: PageOuverte) => annoncer(p, '');

export function fermerLeDialogue(p: PageOuverte): void {
  if (p.dialogueOuvert) p.dialogueOuvert = undefined;
  else p.projet.pageDesRencontres.saisir('fermerDialogue', SANS_SAISIE);
  montrerLeDialogue(p);
}

/** Laisse la page à la couche qui s'ouvre par-dessus elle : le message de la vue se tait avec elle. */
export function cacherLaVue(p: PageOuverte): void {
  p.couverte = true;
  p.message.hidden = true;
  quitterLesPersonnages(p);
  p.enScene.cacher();
}

export function dire(p: PageOuverte, texte: string): void {
  p.projet.message(texte);
  annoncer(p, texte);
}

/** Le geste `a` de la vue, clé `k`, reprend le focus. */
export function rendreLeFocus(p: PageOuverte, a: string, k?: string): void {
  page(p).querySelector<HTMLElement>(`[data-a="${a}"]${k === undefined ? '' : `[data-k="${k}"]`}`)?.focus({ preventScroll: true });
}
export const unDialogueEstOuvert = (p: PageOuverte) => !!p.dialogueOuvert || !!p.projet.pageDesRencontres.dialogue();
