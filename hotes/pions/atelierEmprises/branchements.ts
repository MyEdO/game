/** Les gestes de la page, chacun branché à sa pièce. */
import { type Atelier, accord, clic, local, message, selection, tenter, traceChoisi } from './atelier';
import { esc } from '../../kit/kit';
import { chemin, distance, niveauDe, xy } from './geometrie';
import { ajuster, cadrer, centrer, chargerImage, montrerImage, redimensionnerImage, sauverVue, tracerFond, zoom } from './vue';
import { GENRES, type Outil, estEnseigne } from './contrat';
import { basculer, choisir, menu } from './menu';
import { annuler, completerLesMurs, enregistrerTour, enregistrerVis, reculer, remplacerLeTrace, retablir, retirerSommet, terminer } from './trace';
import {
  appliquer,
  degagerLeSecteur,
  desencombrer,
  habillerLeSecteur,
  jouerLeFormulaire,
  planterLeSolChoisi,
  montrerLeCatalogue,
  garnirLeSecteur,
  maconnerLeSecteur,
  mettreLeSecteurDeNiveau,
  refaireLeDevant,
  remplacer,
  versLeSecteurOuvert,
} from './ecriture';
import { brancherLesElements } from '../../kit/elements';
import { ouvrirLAjout } from './formulaire';
import { dessiner } from './dessin';
import { emprisesDe, peutRelier, pilierDe, sansLiensOrphelins, sansPortail, tourelles } from './ville';
import type { Emprise } from '../documentEmprises';
import { afficherTypeEnseigne, chargerHauteurs, legenderCoiffe, montrerIllustration, proportionnerLIllustration } from './volets';
import { commencer, deplacer, finir } from './pointeur';
import { pluriel } from '../../../src/i18n';

const modificateurs = new Set(['shift', ' ', 'p', 'r', 'd', 'a']);
/** Le calque des fortifications et leurs mesures, sous leur case et leur liste. */
export function brancherLesFortifications(atelier: Atelier) {
  const { fortifications } = atelier.fond;
  if (!fortifications?.length) return;
  const afficher = atelier.entree('ouvrages'), zones = atelier.chercher<HTMLSelectElement>('[data-zone-fortifiee]');
  const calque = atelier.svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
  calque.setAttribute('class', 'ae-fortifications');
  calque.setAttribute('aria-hidden', 'true');
  calque.innerHTML = fortifications.map(({ ouvrages, liaisons }) => {
    const murs = ouvrages.map(({ type, contour }) => `<polygon class="ae-${esc(type)}" points="${chemin(contour)}"/>`);
    const axes = liaisons.map(({ axe, type }) => {
      const classe = type === 'ronde' ? 'ae-ronde' : type === 'herse' || type === 'chaine' ? 'ae-barrage' : 'ae-voie';
      return `<polyline class="${classe}" points="${chemin(axe)}"/>`;
    });
    const acces = ouvrages.flatMap((o) => o.acces.map(({ x, y }) => `<circle class="ae-voie" cx="${x}" cy="${y}" r="${0.32 / atelier.repere.metresPerTile}"/>`));
    return [...murs, ...axes, ...acces].join('');
  }).join('');
  atelier.calques.before(calque);
  const mesures = atelier.chercher('[data-mesures-forts]');
  const montrer = () => {
    calque.toggleAttribute('hidden', !afficher.checked);
    mesures.hidden = !afficher.checked;
    if (!afficher.checked) {
      zones.value = '';
      return;
    }
    const perimetre = !zones.value || zones.value === '*' ? fortifications : fortifications.filter((z) => z.id === zones.value);
    const ouvrages = perimetre.flatMap((z) => z.ouvrages);
    const liaisons = perimetre.flatMap((z) => z.liaisons);
    let longueur = 0;
    for (const { type, axe } of liaisons) {
      if (type !== 'ronde') continue;
      for (let i = 1; i < axe.length; i++) longueur += distance(axe[i - 1], axe[i]);
    }
    const metresRonde = Math.round(longueur * atelier.repere.metresPerTile).toLocaleString('fr-FR');
    mesures.textContent = `${ouvrages.length} ouvrage${pluriel(ouvrages.length)} · ${metresRonde} m de ronde`;
    if (zones.value) ajuster(atelier, [...ouvrages.flatMap((o) => [...o.contour, ...o.acces]), ...liaisons.flatMap((l) => l.axe)], 1.2);
  };
  montrer();
  afficher.onchange = montrer;
  zones.onchange = () => {
    if (zones.value) afficher.checked = true;
    montrer();
  };
}
/** Les outils, le choix d'une emprise et son formulaire. */
export function brancherLesOutils(atelier: Atelier) {
  atelier.cadre.querySelectorAll<HTMLButtonElement>('[data-outil]').forEach((b) => b.addEventListener('click', () => {
    const nouveau = b.dataset.outil as Outil;
    if (nouveau !== atelier.mode && accord(atelier)) tenter(atelier, () => basculer(atelier, nouveau));
  }));
  atelier.choix.addEventListener('change', () => {
    if (!accord(atelier)) { atelier.choix.value = atelier.etat.selection ?? ''; return; }
    choisir(atelier, atelier.choix.value || undefined);
    centrer(atelier);
    atelier.choix.blur();
  });
  clic(atelier, 'fermer', () => terminer(atelier));
  clic(atelier, 'rectangle', () => completerLesMurs(atelier));
  clic(atelier, 'catalogue', () => montrerLeCatalogue(atelier));
  for (const part of [atelier.conteneurDuFormulaire, atelier.choixDeLEscalier]) brancherLesElements(part, (jeu) => tenter(atelier, () => jouerLeFormulaire(atelier, jeu)));
  atelier.listeDesAjouts.addEventListener('click', (ev) => {
    const ligne = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-ajout]') : null;
    if (ligne) ouvrirLAjout(atelier, Number(ligne.dataset.ajout));
  });
  clic(atelier, 'stop', () => basculer(atelier, 'choisir'));
  clic(atelier, 'oublier', () => { atelier.reference = undefined; menu(atelier); });
  clic(atelier, 'diagonale', () => {
    atelier.diagonaleArmee = !atelier.diagonaleArmee;
    atelier.plan.focus({ preventScroll: true });
    dessiner(atelier);
  });
  clic(atelier, 'annuler', () => annuler(atelier));
  clic(atelier, 'retablir', () => retablir(atelier));
  clic(atelier, 'sommet', () => retirerSommet(atelier));
  clic(atelier, 'supprimer', () => {
    const e = selection(atelier);
    if (e && confirm(e.batisseur?.type === 'cloture' ? `Supprimer la clôture « ${e.label || e.id} » ?` : `Supprimer le bâtiment « ${e.label || e.id} » et son toit ?`)) {
      appliquer(atelier, sansLiensOrphelins(emprisesDe(atelier.etat).filter((bat) => bat !== e)), undefined);
    }
  });
}
/** Le portail entre deux piliers. */
export function brancherLePortail(atelier: Atelier) {
  clic(atelier, 'poser-cour', () => {
    const e = selection(atelier), pilier = pilierDe(e);
    if (!e || !pilier) return;
    for (const champ of [atelier.oppose, atelier.hauteurCour, atelier.pavesRue, atelier.pavesCour]) if (!champ.reportValidity()) return;
    const autre = emprisesDe(atelier.etat).find((p) => p.id === atelier.oppose.value);
    if (!autre || !peutRelier(e, autre))
      throw new Error('Choisissez un autre pilier sans portail vers celui-ci.');
    const { de, vers } = atelier.options.trace.axeDuPortail(e, autre);
    if (!distance(de, vers)) throw new Error('Écartez les piliers pour poser le portail.');
    const rueM = atelier.pavesRue.valueAsNumber, courM = atelier.pavesCour.valueAsNumber, grille = atelier.grilleCour.value as NonNullable<typeof pilier.portailVers>['grille'] | '', enseigne = pilier.portailVers?.enseigne;
    const portailVers = {
      pilier: autre.id, hauteurM: atelier.hauteurCour.valueAsNumber, teinte: atelier.teinteCour.value,
      ...(enseigne && { enseigne }), ...(grille && { grille }), ouverteAuDepart: atelier.entree('ouvert-cour').checked,
      ...(rueM || courM ? { parvis: { rueM, courM } } : {}),
    };
    remplacer(atelier, { ...e, batisseur: { ...pilier, portailVers } });
  });
  clic(atelier, 'retirer-cour', () => remplacer(atelier, sansPortail(selection(atelier)!)));
}
/** Les enseignes et les façades. */
export function brancherLesFacades(atelier: Atelier) {
  clic(atelier, 'retirer-enseigne', () => {
    const e = selection(atelier), i = Number(atelier.enseignes.value), a = e?.ajouts?.[i];
    if (!a || !estEnseigne(a) || e?.batisseur?.type !== 'maisonMarchande') return;
    const maison = e.batisseur, etage = niveauDe(a, maison);
    const suite: Emprise = { ...e, ajouts: e.ajouts?.filter((_, j) => j !== i) };
    if (!suite.ajouts?.length) delete suite.ajouts;
    remplacer(atelier, suite);
    atelier.typeEnseigne.value = a.type;
    atelier.niveau.value = String(etage);
    atelier.entree('largeur-enseigne').valueAsNumber = a.w;
    atelier.entree('hauteur-enseigne').valueAsNumber = a.h;
    atelier.entree('y-enseigne').valueAsNumber = a.y - etage * maison.story;
    atelier.entree('z-enseigne').valueAsNumber = a.z;
    if (a.type === 'enseignePeinte') {
      atelier.entree('texte-enseigne').value = a.texte;
      atelier.entree('couleur-enseigne').value = a.couleur;
    } else {
      atelier.imageEnseigne.value = a.image;
      atelier.montageEnseigne.value = a.montage ?? '';
    }
    basculer(atelier, 'enseigne');
  });
  atelier.imageEnseigne.oninput = () => montrerIllustration(atelier);
  atelier.typeEnseigne.onchange = () => afficherTypeEnseigne(atelier);
  atelier.entree('largeur-enseigne').oninput = () => proportionnerLIllustration(atelier);
  atelier.panneauAcces.oninput = () => {
    atelier.entree('sans-auvent').closest('label')!.hidden = atelier.facade.value !== 'devanture';
    dessiner(atelier);
  };
}
/** Le toit, ses tours et l'escalier en vis. */
export function brancherLeToit(atelier: Atelier) {
  clic(atelier, 'valider', () => remplacer(atelier, atelier.options.trace.tracerPans(selection(atelier)!, atelier.pans, atelier.repere)));
  atelier.heritageCoiffe.onchange = () => legenderCoiffe(atelier);
  atelier.figureDuSommet.onchange = () => legenderCoiffe(atelier);
  atelier.coiffe.onchange = () => {
    legenderCoiffe(atelier);
    dessiner(atelier);
    atelier.coiffe.blur();
  };
  atelier.tours.onchange = () => {
    atelier.reprises.length = 0;
    chargerHauteurs(atelier);
    menu(atelier);
    atelier.tours.blur();
    atelier.panneauTour.scrollIntoView({ block: 'nearest' });
  };
  clic(atelier, 'hauteur-tour', () => {
    const t = tourelles(selection(atelier))[Number(atelier.tours.value)];
    if (t) enregistrerTour(atelier, t, t.radiusM);
  });
  clic(atelier, 'retirer-tour', () => remplacer(atelier, atelier.options.trace.modifierTourelle(selection(atelier)!, atelier.repere, Number(atelier.tours.value))));
  clic(atelier, 'appliquer-vis', () => enregistrerVis(atelier));
  clic(atelier, 'retirer-vis', () => {
    const e = selection(atelier)!;
    if (e.batisseur?.type !== 'maisonMarchande') return;
    const batisseur = { ...e.batisseur };
    delete batisseur.visExterieure;
    remplacer(atelier, { ...e, batisseur });
  });
  for (const forme of ['pignon', 'croupes'] as const) clic(atelier, 'egale-' + forme, () => { if (accord(atelier)) remplacer(atelier, atelier.options.trace.toitAPenteEgale(selection(atelier)!, atelier.repere, forme)); });
  clic(atelier, 'auto', () => { if (accord(atelier)) remplacer(atelier, atelier.options.trace.toitAutomatique(selection(atelier)!)); });
  clic(atelier, 'toiture', () => {
    atelier.chercher('[data-section-toit]').scrollIntoView({ block: 'start' });
    if (!selection(atelier)) message(atelier, 'Sélectionnez un bâtiment sur le plan pour tracer son toit.');
  });
}
/** Les tracés du terrain et le secteur ouvert. */
export function brancherLeTerrain(atelier: Atelier) {
  for (const genre of GENRES) {
    const { liste, lire } = atelier.volets[genre];
    liste.onchange = () => {
      atelier.rang = -1;
      traceChoisi(atelier, genre)?.montrer();
      menu(atelier);
      liste.blur();
    };
    clic(atelier, 'regler-' + genre, () => {
      const regle = lire();
      if (regle) remplacerLeTrace(atelier, genre, regle);
    });
    clic(atelier, 'retirer-' + genre, () => remplacerLeTrace(atelier, genre));
  }
  clic(atelier, 'vers-secteur', () => versLeSecteurOuvert(atelier));
  clic(atelier, 'desencombrer', () => desencombrer(atelier));
  clic(atelier, 'planter', () => planterLeSolChoisi(atelier));
  clic(atelier, 'habiller', () => habillerLeSecteur(atelier));
  clic(atelier, 'maconner', () => maconnerLeSecteur(atelier));
  clic(atelier, 'degager', () => degagerLeSecteur(atelier));
  clic(atelier, 'niveler', () => mettreLeSecteurDeNiveau(atelier));
  clic(atelier, 'garnir', () => garnirLeSecteur(atelier));
  clic(atelier, 'devant', () => refaireLeDevant(atelier));
  atelier.secteurOuvert.onchange = () => {
    atelier.etat = { ...atelier.etat, secteurOuvert: atelier.secteurOuvert.value.trim() || undefined };
    menu(atelier);
  };
}
/** La vue, l'image de fond et ses calques. */
export function brancherLaVue(atelier: Atelier) {
  clic(atelier, 'cadrer', () => { atelier.centre = xy(atelier.fond.centre); atelier.largeur = atelier.fond.largeur; cadrer(atelier); });
  clic(atelier, 'entier', () => ajuster(atelier, atelier.coins, 1.04));
  clic(atelier, 'centrer', () => centrer(atelier));
  clic(atelier, 'plus', () => zoom(atelier, 0.75));
  clic(atelier, 'moins', () => zoom(atelier, 1 / 0.75));
  clic(atelier, 'reduire', () => redimensionnerImage(atelier, 0.95));
  clic(atelier, 'agrandir', () => redimensionnerImage(atelier, 1.05));
  clic(atelier, 'original', () => { if (atelier.fond.url) chargerImage(atelier, atelier.fond.url, true); });
  clic(atelier, 'image', () => atelier.entree('fond').click());
  atelier.entree('fond').onchange = () => {
    const input = atelier.entree('fond'), fichier = input.files?.[0];
    if (fichier) chargerImage(atelier, URL.createObjectURL(fichier), false);
    input.value = '';
  };
  atelier.entree('alpha').oninput = () => montrerImage(atelier);
  for (const nom of ['murs', 'toits']) atelier.entree(nom).onchange = () => tenter(atelier, () => { tracerFond(atelier); dessiner(atelier); });
  clic(atelier, 'voir', () => { sauverVue(atelier); atelier.options.voir3d(atelier.etat); });
}
/** Le pointeur sur le plan. */
export function brancherLePointeur(atelier: Atelier) {
  atelier.svg.addEventListener('pointerdown', (ev) => tenter(atelier, () => commencer(atelier, ev)));
  atelier.svg.addEventListener('pointermove', (ev) => tenter(atelier, () => deplacer(atelier, ev)));
  atelier.svg.addEventListener('pointerup', (ev) => tenter(atelier, () => finir(atelier, ev)));
  atelier.svg.addEventListener('pointercancel', (ev) => tenter(atelier, () => finir(atelier, ev)));
  atelier.svg.addEventListener('lostpointercapture', (ev) => tenter(atelier, () => finir(atelier, ev)));
  atelier.svg.addEventListener('pointerleave', () => { if (!atelier.prise) { atelier.curseur = undefined; dessiner(atelier); } });
  atelier.svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    zoom(atelier, Math.exp(ev.deltaY * (ev.deltaMode === 1 ? 0.035 : 0.0014)), local(atelier, ev));
  }, { passive: false });
}
function clavier(atelier: Atelier, ev: KeyboardEvent) {
  if (!atelier.cadre.isConnected || !atelier.cadre.getClientRects().length) return;
  if (ev.target instanceof Element && ev.target.closest('input[type="text"], input[type="number"], textarea, [contenteditable], select, [data-fortifications], [data-habitants]')) return;
  const touche = ev.key.toLowerCase();
  const commande = ev.ctrlKey || ev.metaKey;
  if (commande && (touche === 'z' || touche === 'y')) {
    ev.preventDefault();
    return ev.shiftKey || touche === 'y' ? retablir(atelier) : annuler(atelier);
  }
  if (commande || ev.altKey) return;
  if (modificateurs.has(touche)) {
    if (touche === ' ') ev.preventDefault();
    atelier.touches.add(touche);
    if (!ev.repeat) dessiner(atelier);
    return;
  }
  if (ev.repeat) return;
  if (touche === 'escape') {
    if (atelier.prise) { atelier.prise = undefined; atelier.plan.classList.remove('ae-glisse'); menu(atelier); }
    else basculer(atelier, 'choisir');
  } else if (touche === 'enter' && atelier.points.length) terminer(atelier);
  else if (touche === 'backspace' && (atelier.points.length || atelier.pans.length)) reculer(atelier);
  else if (touche === 'delete' || touche === 'backspace') retirerSommet(atelier);
  else if (touche === 'b' && atelier.mode === 'murs' && atelier.points.length >= 3) completerLesMurs(atelier);
  else return;
  ev.preventDefault();
}
function relacher(atelier: Atelier) {
  atelier.touches.clear();
  atelier.diagonaleArmee = false;
  if (atelier.cadre.getClientRects().length) dessiner(atelier);
}
/** Le clavier, la taille du plan et la fin de la page. */
export function brancherLaPage(atelier: Atelier) {
  const vie = new AbortController();
  const { signal } = vie;
  window.addEventListener('keydown', (ev) => tenter(atelier, () => clavier(atelier, ev)), { signal });
  window.addEventListener('keyup', (ev) => { if (atelier.touches.delete(ev.key.toLowerCase())) dessiner(atelier); }, { signal, capture: true });
  window.addEventListener('blur', () => relacher(atelier), { signal });
  document.addEventListener('visibilitychange', () => relacher(atelier), { signal });
  window.addEventListener('pagehide', () => sauverVue(atelier), { signal });
  const tailleDuPlan = new ResizeObserver(() => {
    if (atelier.cadre.isConnected) {
      if (atelier.plan.clientWidth && atelier.plan.clientHeight) cadrer(atelier);
      else atelier.touches.clear();
      return;
    }
    tailleDuPlan.disconnect();
    vie.abort();
    if (atelier.source && atelier.source !== atelier.fond.url) URL.revokeObjectURL(atelier.source);
  });
  tailleDuPlan.observe(atelier.plan);
  brancherLEcriture(atelier, signal);
}
/** L'écriture de la ville au dépôt servi, et son témoin. */
function brancherLEcriture(atelier: Atelier, signal: AbortSignal) {
  if (atelier.options.ecriture) {
    atelier.options.ecriture.suivre(({ ecriture, texte }) => {
      atelier.barre.dataset.ecriture = ecriture;
      atelier.texteDeLEcriture.textContent = atelier.texteDeLEcriture.title = texte;
    });
    atelier.options.ecriture.ouvrir(atelier.etat.secteurs);
    window.addEventListener('beforeunload', (ev) => { if (atelier.barre.dataset.ecriture !== 'a-jour') ev.preventDefault(); }, { signal });
  } else atelier.texteDeLEcriture.textContent = 'Aucun dépôt servi : rien n’est enregistré.';
}
