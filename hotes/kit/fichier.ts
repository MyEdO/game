/** Le choix sur disque d'une planche de référence ou d'un fichier d'import. MyEdO/game#3009, #3508, #6789 */

/** Le champ vit dans la page le temps du choix. Le pont reçoit le contenu en base64 et son type MIME,
 *  deux chaînes vides sur annulation ou échec de lecture. */
export function choisirUnFichier(accepte: string, rendre: (contenu: string, type: string) => void, signal?: AbortSignal): void {
  if (signal?.aborted) return;
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = accepte;
  champ.hidden = true;
  champ.dataset.fichier = '';
  document.body.append(champ);
  const retirer = () => champ.remove();
  signal?.addEventListener('abort', retirer, { once: true });
  const finir = (contenu: string, type: string) => {
    signal?.removeEventListener('abort', retirer);
    retirer();
    if (!signal?.aborted) rendre(contenu, type);
  };
  const annuler = () => finir('', '');
  champ.addEventListener('cancel', annuler, { once: true });
  champ.addEventListener('change', () => {
    champ.removeEventListener('cancel', annuler);
    const fichier = champ.files?.[0];
    if (!fichier) return annuler();
    const lecteur = new FileReader();
    lecteur.addEventListener('loadend', () => {
      if (typeof lecteur.result !== 'string') return annuler();
      finir(lecteur.result.split(',')[1] ?? '', fichier.type);
    });
    lecteur.readAsDataURL(fichier);
  }, { once: true });
  champ.click();
}

/** Ce qu'une page hébergée par claude.ai reçoit de son hôte, qui y bloque tout téléchargement direct. */
interface Hebergeur { use(capacite: 'downloads'): Promise<{ save(fichier: { filename: string; data: Blob }): Promise<unknown> } | null> }

/** La page est hébergée par claude.ai, d'où un visiteur n'emporte rien que par le presse-papiers. */
export const pageHebergee = (): boolean => 'claude' in window;

/** Ce que dit une page dont l'hôte n'a pas laissé enregistrer un fichier. */
export const FICHIER_REFUSE = 'Aucun fichier n’a été enregistré : cette page ne le permet pas, ou vous l’avez refusé.';

/** Enregistre `contenu` sur le disque du joueur, sous le nom `nom` ; rend `false` quand la page n'a rien enregistré. */
export function enregistrerLeFichier(nom: string, contenu: Blob): Promise<boolean> {
  if (pageHebergee()) return (window as unknown as { claude: Hebergeur }).claude.use('downloads').then((d) => (d ? d.save({ filename: nom, data: contenu }).then(() => true) : false)).catch(() => false);
  const lien = document.createElement('a');
  const url = URL.createObjectURL(contenu);
  lien.href = url;
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL?.(url), 0);
  return Promise.resolve(true);
}

const IMAGES = ['image/png', 'image/jpeg', 'image/webp'];
export interface PlancheChoisie { url: string; largeur: number; hauteur: number }

/** Seuls les formats matriciels de la planche peuvent être réaffichés depuis la mémoire du navigateur. */
export const estUnePlanche = (url: unknown): url is string => typeof url === 'string'
  && IMAGES.some((type) => url.startsWith(`data:${type};base64,`)) && /^[a-zA-Z0-9+/]+={0,2}$/.test(url.slice(url.indexOf(',') + 1));

/** Mesure l'image réellement décodée. Le choix reste associé à l'éditeur qui l'a ouvert. */
export function choisirUnePlanche(rendre: (p: PlancheChoisie | null) => void, signal?: AbortSignal): void {
  choisirUnFichier(IMAGES.join(','), (contenu, type) => {
    const url = `data:${type};base64,${contenu}`;
    if (!estUnePlanche(url)) return rendre(null);
    const image = new Image();
    image.onload = () => {
      const { naturalWidth: largeur, naturalHeight: hauteur } = image;
      if (!signal?.aborted) rendre(largeur && hauteur ? { url, largeur, hauteur } : null);
    };
    image.onerror = () => { if (!signal?.aborted) rendre(null); };
    image.src = url;
  }, signal);
}
