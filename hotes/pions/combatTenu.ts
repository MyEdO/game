/**
 * LE COMBAT TENU DANS LES PIONS (#5209) : la rencontre ouverte d'une partie jouée à la main, en cadence `manuel` ou
 * `rapide`, sur le plateau des pions. Chaque clic porte un `Jeu` : celui d'un élément des zones de l'écran
 * (`zonesDeLEcran`, `dessinerLesZones`), d'une case atteignable ou d'un combattant désigné (`casesAtteignables`,
 * `clicDuCombattant`), joué par la main commune (`jouerLeJeu`) ; la bascule de cadence, un réglage
 * (`jouerUnReglage`) dont la reprise se remet à la même main (`jouerLeResultat`). Les résultats nourrissent le relevé
 * commun des pas (`releveDesPas`), posés par le plateau du rejeu (`poserLePas`) ; à la sortie de l'écran de fin, l'issue
 * (`temoinDeLaRencontre`, `issueDuCombat`) revient au projet (`CombatTenuDuProjet`). Aucune règle n'y entre.
 */
import { issueDuCombat, releveDesPas, type IssueDuCombat } from '../../src/hote/combat';
import { zonesDeLEcran } from '../../src/hote/ecran';
import type { Ligne, PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { casesAtteignables, casesDesCiblesDe, champDuClic, clicDuCombattant, occupantsEnVue, projeter, PROJECTION_SANS_BORNE } from '../../src/hote/projection';
import { jouerUnReglage, zonesDesReglages } from '../../src/hote/reglages';
import { temoinDeLaRencontre } from '../../src/hote/rencontre';
import { SANS_ROSTER } from '../../src/hote/roster';
import type { Stockage } from '../../src/lib/stockage';
import { esc, glose } from '../kit/kit';
import { brancherLesElements, dessinerLesElements, dessinerLesZones, jeuDuClic, type DessinsDeLHote } from './elements';
import type { Habillage } from './plateau';
import { cadrerLePlateau, poserLePas } from './rejeu';

/** Ce que le projet donne au combat tenu : l'`habillage` du plateau, ses `dessins` des éléments, le `stockage` où la
 *  bascule de cadence persiste sa préférence (`null` sans), et `fin`, qui reçoit l'issue et reprend la main. */
export interface CombatTenuDuProjet {
  habillage: Habillage;
  dessins: DessinsDeLHote;
  stockage: Stockage | null;
  fin: (issue: IssueDuCombat) => void;
}

/** L'id du choix de la cadence de combat parmi les préférences des réglages (`zonesDesReglages`). */
const CHOIX_DE_LA_CADENCE = 'preference/combat-cadence';

/**
 * Ouvre dans `ecran` le combat tenu de la rencontre ouverte de `o`, dont les résultats reçus `recus` ne sont pas repris
 * (le lancement, comme `jouerLeCombat`) : chaque pas relevé depuis le dernier geste posé dans l'ordre, le dernier
 * montré avec ses cases et ses combattants cliquables ; l'issue rendue à `projet.fin` quand l'écran de fin est sorti.
 */
export function ouvrirLeCombatTenu(ecran: HTMLElement, o: PartieDeLHote, recus: readonly CoupJoue['resultats'][number][], projet: CombatTenuDuProjet): void {
  const groupe = structuredClone(o.partie.etat().party);
  const clore = temoinDeLaRencontre(o.partie.etat());
  const { relever, pas } = releveDesPas(o);
  let panneau: PanneauDeLHote = null;
  let journal: Ligne[] = [];
  let refus: string | null = null;
  let poses = 0;
  let fini = false;
  ecran.hidden = false;
  ecran.innerHTML = `<div class="combat-ecran combat-tenu">
    <header class="combat-tete"><div class="cadence"></div></header>
    <div class="champ"><div class="plateau-cadre"><div class="plateau"></div></div></div>
    <div class="zones-tenues"></div>
  </div>`;
  const racine = ecran.firstElementChild as HTMLElement;
  const $ = (sel: string) => racine.querySelector<HTMLElement>(sel)!;

  /** Le dernier pas montré : les pas relevés depuis le précédent posés dans l'ordre, puis les cases atteignables et
   *  les combattants que le clic du champ désigne, chacun portant son jeu ; les zones, le journal et la cadence. */
  const dessiner = (): void => {
    const conteneur = $('.plateau');
    for (; poses < pas.length; poses++) cadrerLePlateau($('.plateau-cadre'), poserLePas(conteneur, pas[poses], projet.habillage));
    const etat = o.partie.etat();
    const projection = projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE);
    const champ = champDuClic(etat, projection);
    const designation = { projection, champ, occupants: occupantsEnVue(etat, projection) };
    const cibles = casesDesCiblesDe(etat, projection.combat);
    const atteignables = new Map((champ ? casesAtteignables(etat) : []).map((c) => [`${c.case.x},${c.case.y}`, c.case]));
    for (const el of conteneur.querySelectorAll<SVGElement>('.case')) {
      const c = atteignables.get(el.dataset.cle!);
      el.classList.toggle('jouable', !!c);
      if (c) el.dataset.jeu = JSON.stringify({ type: champ, args: [c] });
      else delete el.dataset.jeu;
    }
    for (const el of conteneur.querySelectorAll<HTMLElement>('.pion')) {
      const jeu = clicDuCombattant(designation, el.dataset.id!);
      el.classList.toggle('visable', el.dataset.id! in cibles);
      el.classList.toggle('actif', el.dataset.id === pas[pas.length - 1]?.actif);
      if (jeu) el.dataset.jeu = JSON.stringify(jeu);
      else delete el.dataset.jeu;
    }
    const zones = zonesDeLEcran(etat, projection, fenetreADessiner(etat), panneau, SANS_ROSTER, []);
    $('.zones-tenues').innerHTML = (refus ? `<div class="refus">${glose(esc(refus), 'avertissement')}</div>` : '') + dessinerLesZones({ ...zones, 'journal.lignes': journal }, projet.dessins);
    const regles = etat.catalogue.composition.regles;
    $('.cadence').innerHTML = dessinerLesElements(zonesDesReglages(projet.stockage, regles, etat)['reglages.preferences'].filter((e) => e.id === CHOIX_DE_LA_CADENCE), projet.dessins);
  };

  /** Joue `coup` : son panneau tenu, ses lignes au journal, ses résultats relevés ; l'issue rendue au projet à la sortie
   *  de l'écran de fin, l'écran redessiné sinon. Le refus d'un geste se dit sous les zones. */
  const jouer = (coup: () => CoupJoue | null): void => {
    if (fini) return;
    refus = null;
    try {
      const c = coup();
      if (c) {
        panneau = c.panneau;
        journal = [...journal, ...c.journal];
        c.resultats.forEach(relever);
      }
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    const close = clore(o.partie.etat());
    if (!close) return dessiner();
    fini = true;
    ecran.hidden = true;
    projet.fin(issueDuCombat(close, pas, groupe));
  };

  brancherLesElements(racine, (jeu) => jouer(() => jouerLeJeu(o, jeu, panneau)));
  $('.cadence').addEventListener('click', (ev) => {
    ev.stopPropagation();
    const jeu = jeuDuClic(ev.target);
    if (!jeu || !('type' in jeu)) return;
    ev.preventDefault();
    jouer(() => {
      const { reprise } = jouerUnReglage(projet.stockage, o.partie.etat().catalogue.composition.regles, jeu, o.partie);
      return reprise && jouerLeResultat(o, reprise, panneau);
    });
  });
  for (const type of ['click', 'change']) racine.addEventListener(type, (ev) => ev.stopPropagation());
  for (const r of recus) jouer(() => jouerLeResultat(o, r, panneau));
  if (!recus.length) dessiner();
}
