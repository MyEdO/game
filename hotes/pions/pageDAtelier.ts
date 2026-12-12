/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { ficheEnTexte } from '../../src/hote/ficheDePnj';
import { dialogue } from '../kit/dialogues';
import { cadre, esc, onglets, plaque } from '../kit/kit';
import { brancherLesGestesDAtelier } from './gestesDAtelier';
import { titre } from '../kit/textes';
import { apercuDuCatalogue, ficheSurPapier } from './ficheDePnj';
import { listeDesPnj } from './dialoguesDAtelier';
import { optionsDeLaFiche } from './saisieDAtelier';
import {
  competencesDAtelier, dialogueDAtelier, encadreDAtelier, grilleDAtelier, saisieDAtelier,
  type DialogueDAtelier, type DonneesDuCatalogue, type EncadreDAtelier, type FicheDAtelier, type OngletDAtelier, type OptionsDAtelier,
} from './vueDAtelier';
import { dessinsDeLaPage, installerLaPage } from './page';
import { ouvrirLeCombat, type SourceVivante } from './ecranDeCombat';
import { inspecteurDuPion } from '../../src/hote/editeur';
import { placementDeRencontre } from './placementDeRencontre';
import { monterLEditeurDuPlateau, type OptionsDeLEditeurDuPlateau } from './editeurDuPlateau';
import { monterLesPlateaux } from './plateaux';
import { plateauxDesProjets, type PaquetLu } from '../../src/hote/plateauxDesProjets';

/** A4 à 7 mm de marge. La v1 passe en paysage au-delà de 60 % de la hauteur utile. */
const LARGEUR_UTILE = 196;
const HAUTEUR_LIMITE = 0.6 * 283;

/** Les gestes de saisie d'un texte : ils ne redessinent que l'encadré et les blocs de la saisie qui en montrent des
 *  valeurs calculées (`data-rafraichir`), le reste de la saisie restant en place (MyEdO/game#5814, MyEdO/game#5815). */
const GESTES_DE_TEXTE = new Set(['nom', 'notes', 'rencontre', 'sousTitre', 'car', 'champDuStatbloc', 'apparence', 'description', 'apparenceDansLEncadre', 'notesDansLEncadre', 'augmCar', 'augmComp', 'rangTalent', 'champDuTrait']);

type PlacementDAtelier = Pick<OptionsDeLEditeurDuPlateau, 'quandEdite' | 'fermer'> & {
  rencontre: () => Parameters<typeof placementDeRencontre>[0] & { combat: string | null };
  jouer: NonNullable<OptionsDeLEditeurDuPlateau['projet']>['jouer'];
};
type ValeursCalculees = {
  grille: () => DonneesDuCatalogue<'grille'> | undefined;
  competences: () => DonneesDuCatalogue<'competences'>;
};

const encadresDe = (fiches: readonly FicheDAtelier[]) =>
  fiches.map((f) => `<article class="fiche">${ficheSurPapier(f.fiche, f.habillage, f.complements)}</article>`).join('');

interface VueDeLAtelier {
  pnj: number;
  rencontres: number;
  message: string;
  onglets: [OngletDAtelier['onglet'], string][];
  modes: [string, string, string][];
  mode: string;
  saisie: () => OngletDAtelier;
  valeurs: ValeursCalculees;
  dialogue: () => DialogueDAtelier | undefined;
  encadre: EncadreDAtelier;
  options: OptionsDAtelier;
}

/** Le menu des autres gestes sur le PNJ affiché : copies, impression, troupe (MyEdO/game#5817). */
const autresGestes = (): string => `<details class="autres-gestes"><summary aria-label="Autres gestes">⋮</summary><div class="menu">${[
    plaque('Copier le texte', 'data-a="copierTexte"'), plaque('Copier en Markdown', 'data-a="copierMarkdown"'), plaque('Copier pour Word / Docs', 'data-a="copierPourWord"'),
    plaque('Imprimer', 'data-a="imprimer"'),
    plaque('Garder en troupe…', 'data-a="troupe"'),
  ].join('')}</div></details>`;

/** Les zones qui restent montées entre deux éditions. */
export function monterLAtelier(racine: HTMLElement) {
  racine.innerHTML = '<div class="vue atelier"></div><div class="composition atelier" hidden><div class="plateaux-a-choisir"></div><div class="editeur-de-la-rencontre"></div></div><div class="combat" hidden></div><div class="impression atelier parchemin"></div><div class="dialogues atelier"></div>';
  installerLaPage(apercuDuCatalogue);
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;
  const composition = racine.querySelector<HTMLElement>('.composition')!;
  const dialogues = racine.querySelector<HTMLElement>('.dialogues')!;
  const editeur = composition.querySelector<HTMLElement>('.editeur-de-la-rencontre')!;
  const plateauxAChoisir = composition.querySelector<HTMLElement>('.plateaux-a-choisir')!;

  function remplirLeDialogue(contenu: string, listeSeule = false): void {
    const cible = listeSeule ? dialogues.querySelector('.liste')! : dialogues;
    cible.innerHTML = contenu;
    for (const c of dialogues.querySelectorAll<HTMLInputElement>('[data-partiel]')) c.indeterminate = true;
  }

  /** Chaque ouverture donne à la galerie un conteneur neuf avec son propre geste de désignation. */
  function ouvrirLesPlateaux(): HTMLElement {
    plateauxAChoisir.innerHTML = dialogue({ titre: 'Choisir un plateau', fermer: 'data-fermer-plateaux', corps: '' });
    editeur.inert = true;
    plateauxAChoisir.querySelector<HTMLButtonElement>('[data-fermer-plateaux]')!.focus();
    return plateauxAChoisir.querySelector<HTMLElement>('.dialogue > .corps')!;
  }
  function fermerLesPlateaux(): void {
    if (!plateauxAChoisir.firstChild) return;
    plateauxAChoisir.replaceChildren();
    editeur.inert = false;
    editeur.querySelector<HTMLButtonElement>('[data-id="choisirUnPlateau"]')?.focus({ preventScroll: true });
  }
  plateauxAChoisir.addEventListener('click', (ev) => {
    const cible = ev.target as HTMLElement;
    if (cible.matches('.voile-du-dialogue') || cible.closest('[data-fermer-plateaux]')) {
      ev.stopPropagation();
      fermerLesPlateaux();
    }
  });
  plateauxAChoisir.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    fermerLesPlateaux();
  });

  function composer(ouvrir: boolean): void {
    if (!ouvrir) editeur.replaceChildren();
    fermerLesPlateaux();
    vue.hidden = ouvrir;
    composition.hidden = !ouvrir;
  }

  /** La clé du champ ou du bouton `el` de la vue, qui le retrouve après un redessin : sa liste à choisir, ou son geste et
   *  sa place. */
  const cleDeFocus = (el: Element | null): string | undefined => {
    if (!(el instanceof HTMLElement) || !vue.contains(el)) return undefined;
    const rang = el.closest<HTMLElement>('[data-rang]')?.dataset.rang ?? '';
    const listeDuChamp = el.closest<HTMLElement>('.liste-a-choisir');
    if (listeDuChamp) return `liste ${listeDuChamp.dataset.attrs} ${rang}`;
    const { a = '', k = '', champ: c = '', i = '', sorte = '' } = el.dataset;
    return a ? `${a} ${k} ${c} ${i} ${sorte} ${rang}` : undefined;
  };

  /** Redessine la page ; le champ qui tenait le focus le reprend. */
  function afficher(e: VueDeLAtelier, geste?: string): void {
    if (geste && GESTES_DE_TEXTE.has(geste)) {
      rafraichir(e.encadre, e.valeurs);
      return annoncer(e.message);
    }
    const saisie = e.saisie();
    const focus = cleDeFocus(document.activeElement);
    vue.innerHTML = `<header class="atelier-tete">${titre({ texte: 'Atelier des PNJ', ecran: true })}<div class="gestes">${
      plaque('Nouveau PNJ', 'data-a="nouveau"')}${plaque('PNJ au hasard', 'data-a="auHasard"')}${plaque(`Mes PNJ (${e.pnj})`, 'data-a="voirMesPnj"')}${plaque(`Rencontres (${e.rencontres})`, 'data-a="voirRencontres"')}</div></header>
      <p id="toast" class="message" role="status"${e.message ? '' : ' hidden'}>${esc(e.message)}</p><textarea class="repli" hidden readonly></textarea>
      <div class="atelier-corps" data-onglet="${esc(saisie.onglet)}">${
        cadre(saisieDAtelier(saisie, e.modes, e.mode), { fond: 'parchemin', classe: 'saisie', tete: onglets(e.onglets, saisie.onglet) })
      }<aside class="encadre"><div class="gestes">${plaque('Garder', 'data-a="garder"', { armee: true })}${autresGestes()}</div>${
        cadre(`<div class="fiche">${encadreDAtelier(e.encadre)}</div>`, { fond: 'parchemin', classe: 'encadre-du-pnj' })}${optionsDeLaFiche(e.options)}</aside></div>`;
    remplirLeDialogue(dialogueDAtelier(e.dialogue()));
    if (!focus) return;
    const el = [...vue.querySelectorAll<HTMLElement>('[data-a], [data-filtre]')].find((x) => cleDeFocus(x) === focus);
    (el?.closest('.liste-a-choisir')?.querySelector<HTMLElement>('[data-filtre]') ?? el)?.focus({ preventScroll: true });
  }

  /** Redessine l'encadré, les blocs de la saisie à valeurs calculées et le message, le reste de la saisie restant en
   *  place ; le champ qui tenait le focus dans un bloc redessiné le reprend. */
  function rafraichir(fiche: EncadreDAtelier, valeurs: ValeursCalculees): void {
    const blocs: Record<string, () => string> = {
      grille: () => grilleDAtelier(valeurs.grille()),
      competences: () => competencesDAtelier(valeurs.competences()),
    };
    racine.querySelector('.atelier-corps .fiche')!.innerHTML = encadreDAtelier(fiche);
    const focus = cleDeFocus(document.activeElement);
    for (const el of vue.querySelectorAll<HTMLElement>('[data-rafraichir]')) el.outerHTML = blocs[el.dataset.rafraichir!]();
    if (focus) [...vue.querySelectorAll<HTMLElement>('[data-rafraichir] [data-a]')].find((x) => cleDeFocus(x) === focus)?.focus({ preventScroll: true });
  }

  /** Copie `texte` au presse-papiers, sinon le sélectionne dans le champ de repli. */
  function copier(texte: string, ok: string, dire: (texte: string) => void): void {
    const repli = () => {
      const t = racine.querySelector<HTMLTextAreaElement>('.repli')!;
      t.hidden = false;
      t.value = texte;
      t.select();
      dire('Copie refusée par ce navigateur : le texte est sélectionné ci-dessous, faites Ctrl+C.');
    };
    if (!navigator.clipboard?.writeText) return repli();
    navigator.clipboard.writeText(texte).then(() => dire(ok), repli);
  }

  function annoncer(m: string): void {
    const toast = racine.querySelector<HTMLElement>('.message[role="status"]')!;
    toast.textContent = m;
    toast.hidden = !m;
  }

  function telecharger(nom: string, documentJson: string): void {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([documentJson], { type: 'application/json' }));
    a.href = url;
    a.download = `${nom}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL?.(url), 0);
  }

  const impression = racine.querySelector<HTMLElement>(':scope > .impression')!;
  let selection: readonly FicheDAtelier[] | undefined;
  function preparer(fiches: readonly FicheDAtelier[]): void {
    impression.innerHTML = encadresDe(fiches);
    impression.classList.add('a-mesurer');
    const seuil = HAUTEUR_LIMITE * impression.offsetWidth / LARGEUR_UTILE;
    const hauts = [...impression.querySelectorAll<HTMLElement>('article')].filter((a) => a.offsetHeight > seuil);
    impression.classList.remove('a-mesurer');
    for (const a of hauts) a.classList.add('deux-colonnes');
  }

  /** Ctrl+P sans passage par le menu imprime la fiche en cours. */
  function brancherImpression(courante: () => readonly FicheDAtelier[]): void {
    addEventListener('beforeprint', () => { if (racine.isConnected) preparer(selection ?? courante()); });
    addEventListener('afterprint', () => {
      selection = undefined;
      impression.replaceChildren();
    });
  }

  /** Prépare aussi la sélection pour les navigateurs qui bloquent print(). */
  function imprimer(fiches: readonly FicheDAtelier[], inviter: (texte: string) => void): void {
    selection = fiches;
    preparer(fiches);
    let ouverte = false;
    const marque = () => { ouverte = true; };
    addEventListener('beforeprint', marque, { once: true });
    try { print(); } catch { /* Le dialogue ci-dessous explique le raccourci. */ }
    setTimeout(() => {
      removeEventListener('beforeprint', marque);
      if (ouverte) return;
      inviter(`${globalThis.matchMedia?.('(pointer:coarse)').matches ? 'Touchez Partager, puis Imprimer, dans votre navigateur' : 'Faites Ctrl+P (⌘P sur Mac)'} : seuls les encadrés choisis s’impriment.`);
    }, 400);
  }

  function copierLesFiches(fiches: readonly FicheDAtelier[], format: 'texte' | 'markdown' | 'word', dire: (texte: string) => void): void {
    const markdown = format === 'markdown';
    const texte = fiches.map((f) => ficheEnTexte(f.fiche, markdown, f.habillage, f.complements)).join(markdown ? '\n\n---\n\n' : '\n\n');
    if (format !== 'word') return copier(texte, markdown ? 'Copié en Markdown' : 'Copié', dire);
    const html = fiches.map((f) => ficheSurPapier(f.fiche, f.habillage, f.complements)).join('');
    if (typeof ClipboardItem !== 'function' || !navigator.clipboard?.write) return copier(texte, 'Copié en texte : ce navigateur ne copie pas la mise en forme.', dire);
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texte], { type: 'text/plain' }) })])
      .then(() => dire('Copié pour Word / Docs'), () => copier(texte, 'Copié en texte : la mise en forme est refusée par ce navigateur.', dire));
  }

  return {
    choisirLePlateau(paquets: PaquetLu[], choisir: NonNullable<Parameters<typeof monterLesPlateaux>[2]>) {
      monterLesPlateaux(ouvrirLesPlateaux(), plateauxDesProjets(paquets), choisir);
    },
    placer(depart: Parameters<typeof monterLEditeurDuPlateau>[1], o: PlacementDAtelier) {
      composer(true);
      const placement = monterLEditeurDuPlateau(editeur, depart, {
        dessins: dessinsDeLaPage(() => { throw new Error('l’éditeur d’une rencontre ne dessine aucun combattant'); }),
        quandEdite: o.quandEdite, fermer: o.fermer,
        projet: {
          jouer: o.jouer,
          zones: (session) => {
            const r = o.rencontre();
            return { ...placementDeRencontre(r), 'editeur.inspecteur': inspecteurDuPion(session, r.combat) };
          },
        },
      });
      return {
        ...placement,
        fermer() {
          placement.fermer();
          composer(false);
        },
      };
    },
    jouerLaRencontre({ partie, recus, fin }: Omit<SourceVivante, 'dessins'>) {
      composition.hidden = true;
      ouvrirLeCombat(combat, {
        partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
        fin: (issue) => {
          composition.hidden = false;
          fin(issue);
        },
      });
    },
    brancher(g: Parameters<typeof brancherLesGestesDAtelier>[2]) { brancherLesGestesDAtelier(racine, editeur, g); },
    afficherLeDialogue(d?: DialogueDAtelier) { remplirLeDialogue(dialogueDAtelier(d)); },
    afficherLaListe(groupes: Parameters<typeof listeDesPnj>[0]) { remplirLeDialogue(listeDesPnj(groupes), true); },
    afficher,
    copierLesFiches, imprimer, brancherImpression, annoncer, telecharger,
  };
}
