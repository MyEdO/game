/**
 * SIGNALER UN PROBLÈME DEPUIS UNE PAGE (MyEdO/game#7765) : la mémoire des gestes de ses parties, le relevé de ses erreurs et
 * de sa console, ouverts au chargement du module, dans la page comme dans le fil de fond de sa partie ; et la fenêtre du gabarit
 * `signalement`, qu'ouvre le geste local `SIGNALER` où qu'il soit posé. Un atelier y joint son ouvrage (`tenirLOuvrage`). Le
 * signalement (`src/hote/signalement.ts`) se copie en texte, se partage en fichier par le navigateur, ou s'enregistre ; `npm run signalement:rejouer` le rejoue.
 */
import { partiesRetenues, retenirLesGestes } from '../../src/hote/memoireDesGestes';
import { corpsDuTexte, signaler, texteDuSignalement, type OuvrageTenu, type Retenu, type Signalement } from '../../src/hote/signalement';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { ecouterLaConsole, ecouterLesErreurs, ecouterLesPressions, type Pression } from '../../src/lib/tracesDePage';
import { enPng, imageDeLaPage } from '../kit/capture';
import type { DessinsDeLHote, GesteDePage } from '../kit/elements';
import { choisirUnePlanche, enregistrerLeFichier, FICHIER_REFUSE, pageHebergee } from '../kit/fichier';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLEcran } from '../kit/pose';
import { SIGNALEMENT, type GesteDuSignalement, type VueDuSignalement } from '../kit/signalement';

/** Le geste local (`data-geste`) qui ouvre la fenêtre. */
export const SIGNALER = 'signaler';

/** Ce qu'un fil garde de ses premières erreurs, dont les suivantes découlent, et des dernières lignes de sa console. */
const ERREURS_AU_PLUS = 20;
const LIGNES_AU_PLUS = 40;
/** Les derniers éléments pressés qu'une page garde, et la valeur de stockage qu'un signalement recopie. */
const PRESSIONS_AU_PLUS = 40;
const VALEUR_AU_PLUS = 2000;

/** Garde `v` au bout de `liste`, la plus ancienne partie au-delà de `n`. */
const garder = <T>(liste: T[], v: T, n: number): void => { if (liste.push(v) > n) liste.shift(); };

const erreurs: Retenu['erreurs'][number][] = [];
const lignes: Retenu['console'][number][] = [];
const pressions: Pression[] = [];
retenirLesGestes();
ecouterLesErreurs((erreur) => { if (erreurs.length < ERREURS_AU_PLUS) erreurs.push(erreur); });
ecouterLaConsole((ligne) => garder(lignes, ligne, LIGNES_AU_PLUS));

/** Ce que ce fil retient. */
export const retenuDuFil = (): Retenu => ({ erreurs: [...erreurs], console: [...lignes], parties: partiesRetenues() });

let fond: Retenu | null = null;
/** Tient pour le signalement ce que le fil de fond de la page a retenu en dernier, `null` quand il n'y en a pas. */
export const tenirLeFond = (retenu: Retenu | null): void => { fond = retenu; };

let ouvrage: () => OuvrageTenu | null = () => null;
/** Tient pour le signalement l'ouvrage de l'atelier ouvert, que `lire` rend au moment où la fenêtre s'ouvre. */
export const tenirLOuvrage = (lire: () => OuvrageTenu | null): void => { ouvrage = lire; };

/** L'entrée qui ouvre la fenêtre, pour les menus des pages. */
export const entreeDuSignalement = (): GesteDePage => ({ id: SIGNALER, libelle: SIGNALEMENT.cadres[0].ruban, refus: null, icone: 'interface/signaler' });

/** Ce que garde le stockage du navigateur, chaque valeur longue par sa longueur. */
function stockageDuSite(): Signalement['stockage'] {
  const s = stockageWeb('localStorage');
  return Object.fromEntries(Object.entries(s ?? {}).map(([cle, valeur]: [string, string]) => [cle, valeur.length > VALEUR_AU_PLUS ? valeur.length : valeur]));
}

/** Le fichier du signalement `s` : du texte, que chaque navigateur accepte de partager. */
const fichierDe = (s: Signalement): File =>
  new File([JSON.stringify(s)], `signalement-${s.quand.slice(0, 19).replace(/\D/g, '-')}.txt`, { type: 'text/plain' });

/** Installe la fenêtre sur la page, une fois par document. */
export function installerLeSignalement(dessins: DessinsDeLHote): void {
  if (document.documentElement.hasAttribute('data-signalement')) return;
  document.documentElement.setAttribute('data-signalement', '');
  ecouterLesPressions((pression) => garder(pressions, pression, PRESSIONS_AU_PLUS));
  let ouverte = false;
  document.addEventListener('click', (ev) => {
    if (ouverte || !(ev.target as Element).closest(`[data-geste="${SIGNALER}"]`)) return;
    ouverte = true;
    ouvrirLeSignalement(dessins, () => { ouverte = false; });
  });
}

function ouvrirLeSignalement(dessins: DessinsDeLHote, apres: () => void): void {
  const s = signaler({
    page: location.pathname, version: document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content ?? null,
    message: '', image: null, navigateur: navigator.userAgent,
    ecran: { largeur: innerWidth, hauteur: innerHeight, densite: devicePixelRatio, tactile: matchMedia('(pointer: coarse)').matches },
    document: new XMLSerializer().serializeToString(document), pressions: [...pressions], stockage: stockageDuSite(), ouvrage: ouvrage(),
  }, [retenuDuFil(), ...(fond ? [fond] : [])]);
  const fermeture = new AbortController();
  const { signal } = fermeture;
  const image = imageDeLaPage();
  const tenu = document.activeElement;
  const couche = Object.assign(document.createElement('div'), { className: `signalement${document.querySelector('.en-scene:not([hidden])') ? ' en-scene' : ''}` });
  const derriere = [...document.body.children].filter((e): e is HTMLElement => e instanceof HTMLElement && !e.inert);
  for (const e of derriere) e.inert = true;
  document.body.append(couche);

  const vue: VueDuSignalement = { image: null, avis: null, atelier: s.ouvrage !== null, pret: false, hebergee: pageHebergee() };
  const montrer = (de: Partial<VueDuSignalement>): void => {
    if (!signal.aborted) poserLEcran(couche, monterLeGabarit('signalement', Object.assign(vue, de), dessins));
  };
  const fermer = (): void => {
    fermeture.abort();
    couche.remove();
    for (const e of derriere) e.inert = false;
    if (tenu instanceof HTMLElement && tenu.isConnected) tenu.focus({ preventScroll: true });
    apres();
  };
  const message = (): string => couche.querySelector('textarea')!.value.trim();
  const fichier = (): File => fichierDe({ ...s, message: message(), image: vue.image });
  /** Pose `contenu` au presse-papiers, dans le clic qui le demande, et dit `fait` ou que le navigateur refuse. */
  const copier = (contenu: Record<string, Blob | Promise<Blob>>, fait: string): void => {
    new Promise<void>((resolve) => { resolve(navigator.clipboard.write([new ClipboardItem(contenu)])); }).then(
      () => montrer({ avis: { texte: fait, alerte: false } }), () => montrer({ avis: { texte: 'Ce navigateur refuse la copie.', alerte: true } }));
  };
  let corps = '';
  const enregistrer = (): void => {
    const f = fichier();
    void enregistrerLeFichier(f.name, f).then((fait) => montrer({
      avis: fait ? { texte: `Le fichier ${f.name} est enregistré. Joignez-le à votre message.`, alerte: false } : { texte: FICHIER_REFUSE, alerte: true },
    }));
  };
  const gestes: Record<GesteDuSignalement, () => void> = {
    fermer,
    enregistrer,
    copier: () => copier({ 'text/plain': new Blob([texteDuSignalement(message(), corps)], { type: 'text/plain' }) }, 'Le texte est copié. Collez-le dans un message ou dans un fichier, puis copiez l’image.'),
    copierLImage: () => copier({ 'image/png': enPng(vue.image!) }, 'L’image est copiée. Collez-la dans votre message.'),
    image: () => choisirUnePlanche((p) => montrer(p ? { image: p.url } : {}), signal),
    envoyer: () => {
      const partage = { files: [fichier()] };
      if (!navigator.canShare?.(partage)) return enregistrer();
      navigator.share(partage).then(fermer, (e: unknown) => {
        if (!(e instanceof DOMException && e.name === 'AbortError')) enregistrer();
      });
    },
  };
  couche.addEventListener('click', (ev) => {
    const geste = (ev.target as Element).closest<HTMLElement>('[data-signalement]')?.dataset.signalement;
    if (geste) gestes[geste as GesteDuSignalement]();
  });
  couche.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') fermer();
  });
  montrer({});
  couche.querySelector<HTMLElement>(matchMedia('(pointer: fine)').matches ? 'textarea' : '[data-signalement="fermer"]')!.focus({ preventScroll: true });
  void corpsDuTexte(s).then((texte) => {
    corps = texte;
    montrer({ pret: true });
  });
  image.then((url) => { if (!vue.image) montrer({ image: url }); },
    () => montrer(vue.avis ? {} : { avis: { texte: 'Ce navigateur ne peut pas prendre l’image de l’écran. Joignez-en une si elle aide.', alerte: true } }));
}
