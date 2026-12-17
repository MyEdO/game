/** Le socle du tour manuel, posé par l'hôte sous le plateau vivant. MyEdO/game#5236, #5742, #5209 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Choix, Curseur, Element, Entite, Jauge, Jet, Ligne, Puce } from '../../src/hote/elements';
import { fenetreDuBas, rondDeFin, type AuxPlaces } from './ecran';
import {
  campDuJet,
  bouton,
  designe,
  dessinerLesElements,
  elementsDeLaPlace,
  facesDuD100,
  gesteDuBouton,
  jetonsDesReserves,
  joue,
  type DessinsDeLHote,
} from './elements';
import type { Gabarit } from './gabarits';
import {
  bascule,
  camp,
  campDuTesteur,
  consequences,
  LOCALISATIONS,
  options,
  reglage,
  sensDuJet,
  silhouette,
  verdict,
  type CoteDuCamp,
  type Localisation,
} from './jet';
import { cadre, caseObjet, esc, jauge, moinsPlus, picto, plaque, rond, type DessinDIcone, type Reglage } from './kit';
import { carte } from './figures';
import { d10, rangDePas, reserves, sceau } from './marques';
import { mesureDesBlessures } from './fiche';
import { segments } from './saisies';
import { etiquette, glose, ligne as regle, nom, rubrique, sousTitre, titre as titreDuPanneau } from './textes';
import { ligneDeListe, separateur } from './listes';
import { defile } from './pages';

export const TOUR = {
  cadres: [{ role: 'socle', ruban: 'Gestes', zones: ['combat.actif', 'combat.rapides', 'combat.offres', 'combat.avis', 'combat.apercu', 'combat.ordre'] }],
  socle: [],
} as const satisfies Gabarit;

/** Une case garde son rang même vide, et son refus si le geste est indisponible. */
function rapide(e: Bouton | Ligne, i: number, d: DessinsDeLHote): string {
  const nom = e.type === 'bouton' ? e.libelle : e.texte;
  const geste = e.type === 'bouton' ? {
    attrs: `${gesteDuBouton(e)} aria-label="${esc(nom)}" aria-pressed="${e.presse}"`,
    refus: e.refus, icone: e.icone ? d.icone(e.icone) : undefined,
  } : {};
  return `<div class="raccourci"><span class="chiffres">${i + 1}</span>${caseObjet({ nom, apercu: { nom, texte: e.detail ?? '' }, ...geste })}</div>`;
}

function mouvement(e: Entite): string {
  const pas = e.elements.filter((p) => p.type === 'puce');
  const reste = e.elements.find((p) => p.type === 'ligne');
  return `<div class="pas-du-tour">${esc(e.nom)} ${esc(reste?.texte ?? '')} ${rangDePas({ pleins: pas.filter((p) => p.ton === 'reussite').length, total: pas.length, taille: 'petit' })}</div>`;
}

function finDuTour(fin: Bouton | undefined, d: DessinsDeLHote): string {
  if (!fin) return '';
  const aide = fin.refus ?? fin.detail;
  const attrs = gesteDuBouton(fin) + (aide ? ` title="${esc(aide)}"` : '');
  return rondDeFin(d.icone('interface/attendre'), esc(fin.libelle), { attrs, ferme: fin.refus !== null });
}

/** Toutes les offres restent jouables. Le geste de fin sort du menu et reste dans sa zone d'origine. */
export function barreDuTour(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote): string {
  const [socle] = TOUR.cadres;
  const [qui, cases, offres, avis, apercu, ordre] = socle.zones;
  const actif = z[qui]?.[0];
  const parts = z[offres] ?? [];
  const fin = parts.flatMap((c) => c.valeurs).find((b) => b.touche === 'fin_de_tour');
  const action = parts.find((c) => c.id === 'economie/action');
  const autres = parts.flatMap((c) => {
    const valeurs = c.valeurs.filter((b) => b !== fin);
    return c === action || !valeurs.length ? [] : [{ ...c, valeurs }];
  });
  const elements = actif?.elements ?? [];
  const portrait = dessinerLesElements(elements.filter((e) => e.type === 'portrait'), d);
  // Les raccourcis remplacent la jauge dans combat.actif. Le rang visible de ce même
  // personnage conserve ses blessures, sans lire les fiches des adversaires.
  const courant = z[ordre]?.find((r) => r.type === 'entite' && r.ton === 'alerte');
  const pv = elements.find((e) => e.type === 'jauge')
    ?? (courant?.type === 'entite' ? courant.elements.find((e) => e.type === 'jauge') : undefined);
  const blessures = pv ? mesureDesBlessures(pv.courant, pv.max) : '';
  const compte = elements.map((e) => {
    if (e.type === 'entite' && e.id === 'mouvement') return mouvement(e);
    return e.type === 'portrait' || e.type === 'jauge' ? '' : dessinerLesElements([e], d);
  }).join('');
  const emplacements = z[cases] ?? [];
  const raccourcis = emplacements.some((e) => e.type === 'bouton') ? emplacements.map((e, i) => rapide(e, i, d)).join('') : '';
  const menu = autres.length ? `<details class="gestes-du-tour"><summary>${esc(socle.ruban)}</summary>${cadre(dessinerLesElements(autres, d), { fond: 'parchemin' })}</details>` : '';
  const principal = action?.valeurs.filter((b) => b !== fin).map((b) => bouton(b, d, 'petite')).join('') ?? '';
  const actions = `<div class="actions-du-tour">${menu}<b class="rubrique">${esc(action?.libelle ?? '')}</b><div>${principal}</div></div>`;
  const infos = [avis, apercu].map((zone) => `<div data-zone="${zone}">${dessinerLesElements(z[zone] ?? [], d)}</div>`).join('');
  const panneau = cadre(`<div class="etat-du-tour">${compte}<div data-zone="${cases}">${raccourcis}</div></div>
    <div data-zone="${qui}">${portrait}<div><b class="gothique">${esc(actif?.nom ?? '')}</b>${blessures}</div></div>${actions}`, { classe: 'socle-du-tour' });
  return `<div class="barre-du-tour"><div class="avis-du-tour">${infos}</div><div data-zone="${offres}">${panneau}${finDuTour(fin, d)}</div></div>`;
}

/** Un réglage d'un jet du flux `flux`, par l'id de son geste (`jetRegler@<flux>#<réglage>`). */
const REGLAGE = (flux: 'attaque' | 'corruption' | 'defense' | 'incantation' | 'manoeuvreDuNavire' | 'tirDeBatterie' | 'chansonDeMarin') => (reglage: string) => `jetRegler@${flux}#${reglage}`;
const REGLAGE_D_ATTAQUE = REGLAGE('attaque');
const REGLAGE_DE_DEFENSE = REGLAGE('defense');

/** Les choix d'une fenêtre, chacun en cartes : l'issue du Destin, renier une mutation, la cible d'un cavalier,
 *  qui agit en premier et la visée préemptée au début du round, l'usage de la Détermination, la voie du désengagement, du
 *  Contre-sort, le Sort à dissiper, l'effet d'une Incantation Critique. */
const CHOIX_EN_CARTES = [
  'fenetreChoisir@destin#issue', 'fenetreChoisir@renier#renier', 'fenetreChoisir@cibleDeMonture#cible', 'fenetreChoisir@debutDuRound#promouvoir',
  'fenetreChoisir@debutDuRound#viser', 'fenetreChoisir@determination#usage', 'fenetreChoisir@desengagement#voie', 'fenetreChoisir@contreSort#voie',
  'fenetreChoisir@dissipation#sort', REGLAGE('incantation')('effetCritique'),
];

/** La fenêtre qui interrompt le tour, et les offres du tour pendant la décision ; puis la fenêtre place par place
 *  (`PLACES`, `fenetre/<place>`) : à gauche le héros ou son jet, à droite (`A_DROITE`) l'autre camp ou le jet qui lui
 *  répond, les autres rôles d'un Test d'équipage, les cibles d'un Sort, ce que le Test décide, au centre la consigne ou le Critique, au large la table qu'un jet impose ; le
 *  réglage d'un jet au centre (`reglage`) : son étape et ce qu'il porte (`sous`), la sorte de son Test, la silhouette
 *  de sa localisation (`figure`), ses cartes, ses lignes (`LIGNES_DU_REGLAGE`), le cumul d'un Test étendu et sa phrase,
 *  ses modificateurs compris ; ou la Surincantation d'un Sort tombé (`pas`, `axes`) ; ou, sans réglage, le verdict d'un
 *  jet tombé (`issue`) : ce qu'il porte et le dé que la relance a ignoré (`relance`), ses conséquences, son DR net, son
 *  cumul ; chacun par son id. */
export const FENETRE_DE_COMBAT = {
  titre: { zone: 'fenetre.titre', icone: '' },
  cadres: [
    { role: 'fenetre', ruban: '', zones: ['fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes', 'combat.actif'] },
    { role: 'socle', ruban: '', zones: ['combat.avis', 'combat.apercu', 'combat.offres', 'combat.rapides'] },
    {
      role: 'fenetre', ruban: '', places: {
        gauche: { zone: 'fenetre.corps', ids: ['heros/', 'jet', 'defense/jet', 'annonce'], rang: 0 },
        droite: { zone: 'fenetre.corps', ids: ['autre/', 'defense', 'attaque'], rang: 0 },
        centre: { zone: 'fenetre.corps', ids: ['consigne', 'critique'] },
        large: { zone: 'fenetre.corps', ids: ['table'] },
        etape: { zone: 'fenetre.etape', ids: ['etape'] },
        sous: { zone: 'fenetre.corps', ids: ['fait', 'sujet', 'arme', 'cible', 'nature', 'ni'] },
        sort: { zone: 'fenetre.corps', ids: ['sort'] },
        consigneDuSort: { zone: 'fenetre.corps', ids: ['cibles'] },
        pas: { zone: 'fenetre.corps', ids: ['surincantation'] },
        axes: { zone: 'fenetre.reglages', ids: ['surincantationCibles', 'surincantationPortee', 'surincantationZone', 'surincantationDuree', 'surincantationDegats'].map(REGLAGE('incantation')) },
        ciblesDuSort: { zone: 'fenetre.corps', ids: ['cible/'] },
        sorte: { zone: 'fenetre.corps', ids: ['sorte'] },
        figure: { zone: 'fenetre.reglages', ids: [REGLAGE_D_ATTAQUE('localisation'), REGLAGE_D_ATTAQUE('localisationDuCritique')] },
        cartes: { zone: 'fenetre.reglages', ids: [REGLAGE_DE_DEFENSE('reaction'), REGLAGE('corruption')('nature')] },
        cartesAuSurvol: { zone: 'fenetre.reglages', ids: [REGLAGE('chansonDeMarin')('chanson')] },
        equipage: { zone: 'fenetre.reglages', ids: [REGLAGE('manoeuvreDuNavire')('virage'), REGLAGE('tirDeBatterie')('munition')] },
        reglages: { zone: 'fenetre.reglages', ids: [REGLAGE_D_ATTAQUE('arme'), REGLAGE_D_ATTAQUE('atoutOptionnel')] },
        parade: { zone: 'fenetre.reglages', ids: [REGLAGE_DE_DEFENSE('armeDeParade')] },
        reponse: { zone: 'fenetre.reglages', ids: [REGLAGE_DE_DEFENSE('porteBouclier'), REGLAGE_DE_DEFENSE('riposte')] },
        sociale: { zone: 'fenetre.corps', ids: ['sociale'] },
        cumul: { zone: 'fenetre.corps', ids: ['cumul'] },
        phrase: { zone: 'fenetre.corps', ids: ['phrase', 'modificateur/'] },
        rangees: { zone: 'fenetre.corps', ids: ['rangees', 'rangee/'] },
        enjeu: { zone: 'fenetre.corps', ids: ['enjeu'] },
        notes: { zone: 'fenetre.corps', ids: ['note', 'degats', 'sansEquipe', 'tirDansLeTas', 'tirImmobile', 'bloque', 'drNet', 'issue', 'attente'] },
        relance: { zone: 'fenetre.corps', ids: ['relance'] },
        consequences: { zone: 'fenetre.corps', ids: ['consequence/'] },
        drNet: { zone: 'fenetre.corps', ids: ['drNet'] },
        issue: { zone: 'fenetre.corps', ids: ['issue'] },
        choix: { zone: 'fenetre.reglages', ids: CHOIX_EN_CARTES },
        localisation: { zone: 'fenetre.reglages', ids: [REGLAGE_D_ATTAQUE('localisation'), REGLAGE_D_ATTAQUE('localisationDuCritique')] },
        bascules: { zone: 'fenetre.reglages', ids: ['deuxArmes', 'retenirSesCoups', 'feinte', 'empoigner', 'sansLaCorde'].map(REGLAGE_D_ATTAQUE) },
      },
    },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Les places de chaque ligne du réglage d'un jet au centre (`reglage`), dans leur ordre. */
const LIGNES_DU_REGLAGE = [['reglages', 'equipage', 'notes'], ['localisation', 'parade'], ['bascules', 'reponse', 'sociale']] as const;
/** Les places à droite de la fenêtre, dans leur ordre. */
const A_DROITE = ['droite', 'rangees', 'ciblesDuSort', 'enjeu'] as const;

/** L'issue d'une rangée, ligne à ligne : en rouge celle qui alerte. */
const issueDeLaRangee = (els: readonly Element[]): string =>
  `<div class="issue">${els.map((e) => (e.type !== 'ligne' ? '' : e.ton === 'alerte' ? `<b>${esc(e.texte)}</b>` : `<span>${esc(e.texte)}</span>`)).join('')}</div>`;

/** Le −/+ de chaque d10 d'un résultat qu'un curseur `c` impose (sa valeur, de 1 à 100, `00` valant 100), la dizaine puis
 *  l'unité, chacun tournant sur ses dix faces. */
function reglagesDuD100(c: Curseur, d: DessinsDeLHote): Reglage[] {
  const [dizaine, unite] = [Math.floor((c.valeur % 100) / 10), c.valeur % 10];
  const jeu = (dz: number, u: number) => joue({ type: c.verbe, args: [...c.arguments, (((dz + 10) % 10) * 10 + ((u + 10) % 10)) || 100] });
  const dessins = { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') };
  return [
    { dessins, attrsMoins: jeu(dizaine - 1, unite), attrsPlus: jeu(dizaine + 1, unite) },
    { dessins, attrsMoins: jeu(dizaine, unite - 1), attrsPlus: jeu(dizaine, unite + 1) },
  ];
}

/** Le testeur d'un jet à seuil (`campDuTesteur`), à gauche ou en miroir à droite (`cote`) : son portrait, son nom, son
 *  poste et son Test, son seuil, ses deux d10, réglables quand sa page porte le curseur du résultat qu'il impose ;
 *  tombé, le sceau de son d100, son verdict et ses DR. */
const testeur = (j: Jet, d: DessinsDeLHote, cote: CoteDuCamp = ''): string => {
  const des = facesDuD100(j.resultat);
  const impose = j.page?.elements.find((e) => e.type === 'curseur');
  return campDuTesteur({
    cote, portrait: j.combattant ? d.portrait(j.combattant) : '', nom: esc(j.qui ?? ''),
    ligne: [j.poste?.nom, j.libelle].flatMap((t) => (t ? [esc(t)] : [])).join(separateur()), seuil: esc(j.cible ?? ''),
    des: cote ? des.reverse() : des, reglages: impose?.type === 'curseur' ? reglagesDuD100(impose, d) : undefined, total: j.verdict === null ? null : esc(j.resultat ?? ''),
    sens: sensDuJet(j), mot: esc(j.verdict ?? ''), dr: esc(j.dr ?? ''), attrs: designe('jet', j.id),
  });
};

/** Le héros qui choisit ou subit sans seuil, dans l'ordre de ses éléments : son portrait ; son nom suivi de ses puces,
 *  ses lignes dessous, ce que son choix coûte (`cout`) en étiquette, chaque jauge en mesure sur son seuil ; puis son jet, ses deux d10, le sceau de chaque puce
 *  qui le suit et les lignes de son issue. Menacé (`alerte`), il se lit en rouge. */
function heros(e: Entite, d: DessinsDeLHote): string {
  const k = e.elements.findIndex((x) => x.type === 'jet');
  const [avant, apres] = k < 0 ? [e.elements, []] : [e.elements.slice(0, k), e.elements.slice(k + 1)];
  const jet = e.elements[k];
  const visage = e.elements.find((x) => x.type === 'portrait');
  const marques = avant.map((x) => (x.type === 'puce' ? ` ${etiquette({ texte: esc(x.libelle) })}` : '')).join('');
  const sous = avant.flatMap((x) => (x.type === 'ligne' && x.id !== 'cout' ? [esc(x.texte)] : [])).join(separateur());
  const cout = avant.map((x) => (x.type === 'ligne' && x.id === 'cout' ? etiquette({ texte: esc(x.texte) }) : '')).join('');
  const mesures = avant.map((x) => (x.type === 'jauge'
    ? `<div class="points">${regle({ libelle: esc(x.libelle), valeur: esc(x.texte), variante: 'mesure', format: 'nombre', dessous: rangDePas({ pleins: x.courant, total: x.max, taille: 'petit', teinte: 'cire' }) })}</div>`
    : '')).join('');
  const rangee = jet?.type === 'jet'
    ? `<div class="des">${facesDuD100(jet.resultat).map((f) => d10(f)).join('')}${apres.map((x) => (x.type === 'puce' ? sceau(esc(x.valeur ?? ''), 'grand') : '')).join('')}${issueDeLaRangee(apres)}</div>`
    : '';
  return `<div class="camp${e.ton === 'alerte' ? ' touche lanceur' : ''}">${visage?.type === 'portrait' ? d.portrait(visage.combattant) : ''}<div>${nom({ texte: esc(e.nom) + marques })}${sousTitre({ texte: sous })}${cout}${mesures}${rangee}</div></div>`;
}

/** Ce qui ouvre un choix sans dé, à la place du héros : son nom en titre (le round qui débute, le Sort incanté), ses
 *  lignes dessous. */
const annonce = (e: Entite): string =>
  `<div class="annonce">${titreDuPanneau({ texte: esc(e.nom) })}${sousTitre({ texte: e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(separateur()) })}</div>`;

/** L'autre camp, en miroir (`camp`), dans l'ordre de ses éléments : son portrait, son nom, sa première ligne dessous ;
 *  puis la silhouette de la puce dont l'id est une localisation (`LOCALISATIONS`), le sceau de chaque autre puce, les
 *  lignes suivantes en issue. Atteint (`alerte`), il se lit touché ; visé, sa vie en jauge et sur son maximum ; `cote`,
 *  à droite, ou à la place de ce qu'un choix vise. */
function autre(e: Entite, d: DessinsDeLHote, cote: CoteDuCamp = 'droite'): string {
  const visage = e.elements.find((x) => x.type === 'portrait');
  const lignes = e.elements.filter((x) => x.type === 'ligne');
  const vie = e.elements.find((x) => x.type === 'jauge');
  const marques = e.elements.map((x) => {
    if (x.type !== 'puce') return '';
    const partie = LOCALISATIONS.find((p) => p === x.id);
    return partie ? silhouette(50, { [partie]: 'touchee' }) : sceau(esc(x.valeur ?? ''), 'grand');
  }).join('');
  return camp({
    cote, classe: e.ton === 'alerte' ? 'touche' : vie ? 'visee' : '', portrait: visage?.type === 'portrait' ? d.portrait(visage.combattant) : '',
    nom: esc(e.nom), ligne: esc(lignes[0]?.texte ?? ''),
    rangee: vie?.type === 'jauge'
      ? `<div class="pv">${jauge(vie.courant / vie.max, { taille: 'forte' })}<b class="rubrique">${vie.courant} / ${vie.max}</b></div>`
      : `<div class="des">${marques}${issueDeLaRangee(lignes.slice(1))}</div>`,
  });
}

/** Le Critique : son nom en titre, ses lignes, son effet, dessous. */
const critique = (e: Entite): string =>
  `<div id="critique">${titreDuPanneau({ texte: esc(e.nom) })}<p data-texte="texte du critique">${e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(' ')}</p></div>`;

/** La table qu'un jet impose : son nom en titre ; le jet qui la tire, son dé (vide avant le jet), son libellé et les
 *  lignes qui le suivent, l'une sous l'autre ; sa dernière ligne, le texte, qui défile. */
function table(e: Entite): string {
  const lignes = e.elements.filter((x) => x.type === 'ligne');
  const tirage = e.elements.find((x) => x.type === 'jet');
  const nomme = titreDuPanneau({ texte: esc(e.nom) });
  const texte = defile(`<p data-texte="texte de la table">${esc(lignes[lignes.length - 1].texte)}</p>`);
  if (tirage?.type !== 'jet') return `<div id="critique">${nomme}${texte}</div>`;
  const dit = [tirage.libelle, ...lignes.slice(0, -1).map((l) => l.texte)].map(esc).join('<br>');
  return `<div id="critique"><div class="tete-c">${nomme}<div class="tirage">${d10(esc(tirage.resultat ?? ''))}<span class="rubrique">${dit}</span></div></div>${texte}</div>`;
}

/** Le choix d'une localisation (`LOCALISATIONS`) : sa partie et le jeu de chaque valeur, celle du hasard (sans partie) à
 *  part, la choisie ; `null` pour une autre anatomie, que ses libellés disent. */
function choixDeLocalisation(c: Choix) {
  const positions = c.valeurs.map(({ jeu }) => ('args' in jeu ? jeu.args[2] : undefined));
  const estPartie = (p: unknown): p is Localisation => typeof p === 'string' && (LOCALISATIONS as readonly string[]).includes(p);
  if (!LOCALISATIONS.every((p) => positions.includes(p)) || positions.some((p) => p !== null && !estPartie(p))) return null;
  const parties = c.valeurs.flatMap((b, i) => { const p = positions[i]; return estPartie(p) ? [[p, b] as const] : []; });
  return { parties, hasard: c.valeurs.find((_, i) => positions[i] === null), choisie: c.valeurs.find((b) => b.presse) };
}

/** La silhouette d'une localisation à choisir, haute de 86 : sa partie choisie, chaque partie un bouton du noyau, y
 *  compris au clavier (`brancherLesElements`) ; une autre anatomie, ses valeurs comme ailleurs. */
function figure(c: Choix, d: DessinsDeLHote): string {
  const l = choixDeLocalisation(c);
  if (!l) return dessinerLesElements([c], d);
  const etats: Partial<Record<Localisation, string>> = {};
  const attrs: Partial<Record<Localisation, string>> = {};
  for (const [p, b] of l.parties) {
    if (b.presse) etats[p] = 'choisie';
    attrs[p] = `${b.refus === null ? `${gesteDuBouton(b)} tabindex="0"` : 'aria-disabled="true"'} role="button" data-partie="${p}" aria-label="${esc(b.libelle)}" aria-pressed="${b.presse}" data-bulle="${esc(b.refus ?? b.detail ?? b.libelle)}"`;
  }
  return silhouette(86, etats, attrs);
}

/** La ligne d'une localisation : son libellé, la partie choisie en grand et ce qu'elle coûte (`detail`), le rond du
 *  hasard s'il est offert, armé quand il est choisi. */
function ligneDeLocalisation(c: Choix, d: DessinsDeLHote): string {
  const l = choixDeLocalisation(c);
  if (!l) return '';
  const choisie = l.choisie !== l.hasard ? l.choisie : undefined;
  const partie = choisie ? `${nom({ texte: esc(choisie.libelle), taille: 'grand' })}${choisie.detail ? etiquette({ texte: esc(choisie.detail) }) : ''}` : '';
  const hasard = l.hasard ? rond(d.icone('navigation/des'), esc(l.hasard.libelle), gesteDuBouton(l.hasard), 'menu', { arme: l.hasard.presse }) : '';
  return regle({ libelle: esc(c.libelle), valeur: `${partie}${hasard}` });
}

/** Un choix court en options côte à côte sous son libellé (empilées : en dessous), la valeur pressée armée. */
const optionsDuChoix = (variante?: 'empilee') => (c: Choix): string => regle({
  libelle: esc(c.libelle), variante,
  valeur: options(c.valeurs.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { taille: 'petite', armee: b.presse, fermee: b.refus !== null }))),
});

/** Une bascule d'un choix à deux valeurs, allumée quand la valeur pressée l'allume (`true`) ; un clic joue l'autre. */
function basculeDuChoix(c: Choix): string {
  const pressee = c.valeurs.find((b) => b.presse);
  const allumee = pressee !== undefined && 'args' in pressee.jeu && pressee.jeu.args[pressee.jeu.args.length - 1] === true;
  const autre = c.valeurs.find((b) => b !== pressee);
  return bascule(esc(c.libelle), allumee, autre && autre.refus === null ? `${gesteDuBouton(autre)} role="button" aria-pressed="${allumee}"` : '');
}

/** Une valeur d'un choix en carte courte, armée quand elle est retenue : son nom, son détail écrit dessous quand il
 *  décide du choix (un seuil), au survol sinon. */
const carteDuChoix = (detail: 'sous' | 'titre') => (b: Bouton): string =>
  carte({ nom: esc(b.libelle), sous: '', [detail]: esc(b.detail ?? ''), attrs: gesteDuBouton(b), courte: true, armee: b.presse, fermee: b.refus !== null });

/** Les autres rôles d'un Test d'équipage, chacun lancé à son tour : la règle qui les additionne en rubrique, puis
 *  chaque jet en ligne de liste, son portrait, son nom, son poste et son Test, son seuil. */
const rangees = (els: readonly Element[], d: DessinsDeLHote): string => `<div class="rangees">${els.map((e) => (
  e.type === 'ligne' ? rubrique({ texte: esc(e.texte) })
    : e.type === 'jet' ? ligneDeListe({
      marque: e.combattant ? d.portrait(e.combattant, 'menu') : '', nom: nom({ texte: esc(e.qui ?? ''), taille: 'petit' }),
      precision: [e.poste?.nom, e.libelle].flatMap((t) => (t ? [esc(t)] : [])).join(separateur()), fin: `<span class="seuil">${esc(e.cible ?? '')}</span>`,
    })
      : dessinerLesElements([e], d))).join('')}</div>`;

/** Un axe de la Surincantation : son nom ; sans objet, sa raison ; sinon ses pas alloués sur ce qu'il en reçoit, l'effet
 *  de la valeur pressée (`detail`), son −/+ qui joue la valeur voisine. */
function axe(c: Choix, d: DessinsDeLHote): string {
  if (c.refus !== null) return `<div class="axe ferme"><span class="rubrique">${esc(c.libelle)}</span><em>${esc(c.refus)}</em></div>`;
  const k = c.valeurs.findIndex((b) => b.presse);
  const [avant, apres] = [c.valeurs[k - 1], c.valeurs[k + 1]];
  return `<div class="axe"><span class="rubrique">${esc(c.libelle)}</span>${rangDePas({ pleins: k, total: c.valeurs.length - 1, taille: 'petit' })}<b>${esc(c.valeurs[k].detail ?? '')}</b>${moinsPlus('', {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') },
    attrsMoins: avant ? gesteDuBouton(avant) : '', attrsPlus: apres ? gesteDuBouton(apres) : '', moins: !!avant, plus: !!apres,
  })}</div>`;
}

/** La Surincantation d'un Sort tombé, au centre : ce que le Sort est (`sous`), son nom, la consigne de ses cibles ; ses
 *  pas à répartir, puis chaque axe. */
const surincantation = ({ sous, sort, consigne, pas, axes }: Record<'sous' | 'sort' | 'consigne' | 'pas' | 'axes', string>): string =>
  `<div id="verdict" class="surinc"><div class="sort">${sousTitre({ texte: sous })}${sort}${consigne}</div><div class="axes">${pas}${axes}</div></div>`;

/** Les cibles d'un Sort : chacune son portrait, son nom, ce qu'elle est pour le Sort. */
const ciblesDuSort = (els: readonly Element[], d: DessinsDeLHote): string => `<div class="cibles-du-sort">${els.map((e) => {
  if (e.type !== 'entite') return dessinerLesElements([e], d);
  const visage = e.elements.find((x) => x.type === 'portrait');
  const comme = e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(separateur());
  return `<div class="c-s">${visage?.type === 'portrait' ? d.portrait(visage.combattant, 'petit') : ''}<div>${nom({ texte: esc(e.nom), taille: 'petit' })}${sousTitre({ texte: comme })}</div></div>`;
}).join('')}</div>`;

/** Le cumul d'un Test étendu : ses DR en pas sur ce qu'il vise, son texte. */
const cumul = (j: Jauge): string =>
  `<div class="dr-du-jet rubrique">${rangDePas({ pleins: j.courant, total: j.max, taille: 'petit' })}<b data-texte="cumul">${esc(j.texte)}</b></div>`;

/** Ce qu'un Test décide : son nom en rubrique, chaque issue (`libelle`) et son effet (`valeur`), celle que le dé désigne
 *  marquée de son ton. */
const enjeu = (e: Entite): string =>
  `<div class="enjeu">${rubrique({ texte: esc(e.nom) })}<table>${e.elements.map((x) => (x.type === 'puce' ? regle({ libelle: esc(x.libelle), valeur: esc(x.valeur ?? ''), variante: 'tabulaire', etat: x.ton === 'neutre' ? '' : 'tombee' }) : '')).join('')}</table></div>`;

/** Le sens d'une conséquence pour celui qui agit, par le ton de sa puce. */
const SENS_DE_LA_CONSEQUENCE: Partial<Record<Puce['ton'], string>> = { reussite: 'gain', echec: 'perte' };

/** Les conséquences d'un jet tombé : chaque puce son pictogramme (son nom écrit sans lui), sa valeur, son sens. */
const consequencesDuJet = (els: readonly Element[], d: DessinsDeLHote): string => consequences(els.flatMap((e) => (e.type === 'puce'
  ? [{ icone: e.icone ? picto(d.icone(e.icone), 17, '', 1.8) : null, nom: esc(e.libelle), valeur: esc(e.valeur ?? ''), ton: SENS_DE_LA_CONSEQUENCE[e.ton] ?? '', bulle: '' }]
  : [])));

/** Une note du réglage : une ligne en texte, une puce en étiquette. */
const note = (e: Element, d: DessinsDeLHote): string =>
  e.type === 'ligne' ? `<p data-texte="note">${esc(e.texte)}</p>` : e.type === 'puce' ? etiquette({ texte: esc([e.libelle, e.valeur].filter(Boolean).join(' ')) }) : dessinerLesElements([e], d);

/** Une valeur d'un choix sans dé en carte, armée quand elle est retenue, fermée de son refus : son nom, ce qu'elle
 *  désigne ouvert (`page`) : le portrait du combattant qu'elle nomme, ses lignes l'une sous l'autre (une puce, son
 *  libellé et sa valeur), sa `marque` ; funeste quand ce qu'elle désigne alerte. */
function carteDeLaValeur(b: Bouton, d: DessinsDeLHote): string {
  const els = b.page?.elements ?? [];
  const visage = els.find((x) => x.type === 'portrait');
  const marque = els.find((x) => x.type === 'puce' && x.id === 'marque');
  const lignes = els.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : x.type === 'puce' && x !== marque ? [`${esc(x.libelle)}${separateur()}${esc(x.valeur ?? '')}`] : []));
  return carte({
    nom: esc(b.libelle), sous: lignes.join(`${separateur()}<br>`), attrs: gesteDuBouton(b),
    portrait: visage?.type === 'portrait' ? d.portrait(visage.combattant, 'moyen') : '', marque: marque?.type === 'puce' ? esc([marque.valeur, marque.libelle].filter(Boolean).join(' ')) : '',
    armee: b.presse, fermee: b.refus !== null, funeste: b.page?.ton === 'alerte',
  });
}

/** Chaque choix d'une place dessiné par `piece`, un autre élément comme ailleurs (`dessinerLesElements`). */
const parChoix = (piece: (c: Choix, d: DessinsDeLHote) => string) => (els: readonly Element[], d: DessinsDeLHote): string[] =>
  els.map((e) => (e.type === 'choix' ? piece(e, d) : dessinerLesElements([e], d)));

/** Ce qu'une place dit en texte : ses lignes, jointes par `entre`. */
const textes = (entre: string) => (els: readonly Element[]): string[] => {
  const dits = els.flatMap((e) => (e.type === 'ligne' ? [esc(e.texte)] : []));
  return dits.length ? [dits.join(entre)] : [];
};

/** Les pièces de chaque place de la fenêtre, selon la forme de ses éléments : à gauche le testeur d'un jet à seuil ou le
 *  héros, à droite l'autre camp ou le testeur en miroir, au centre une ligne en consigne ou le Critique, au large la
 *  table ; au réglage d'un jet, son étape et ce qu'il porte, sa sorte, sa silhouette, ses réactions en cartes et ses
 *  choix en cartes au survol, ses réglages en options (empilées pour un Test d'équipage), ses notes, sa localisation,
 *  ses bascules, ce qui permet une réaction sociale, son cumul, sa phrase et ses modificateurs en étiquettes ; à droite
 *  après l'autre camp, les autres rôles d'un Test d'équipage, les cibles d'un Sort et ce que le Test décide ; à la
 *  Surincantation, le nom du Sort, la consigne de ses cibles, ses pas et ses axes ; au verdict, le dé que la relance a
 *  ignoré barré, les conséquences, le DR net et la phrase de l'issue ; un autre élément comme ailleurs
 *  (`dessinerLesElements`). */
const PIECES_DE_LA_FENETRE: Record<keyof typeof FENETRE_DE_COMBAT.cadres[2]['places'], (els: readonly Element[], d: DessinsDeLHote) => string[]> = {
  gauche: (els, d) => els.map((e) => (e.type === 'jet' && e.resultat === null && e.page ? heros(e.page, d) : e.type === 'jet' && e.cible !== null ? testeur(e, d) : e.type === 'entite' ? (e.id === 'annonce' ? annonce(e) : heros(e, d)) : dessinerLesElements([e], d))),
  droite: (els, d) => els.map((e) => (e.type === 'jet' ? testeur(e, d, 'droite') : e.type === 'entite' ? autre(e, d) : dessinerLesElements([e], d))),
  centre: (els, d) => els.map((e) => (e.type === 'ligne' ? glose({ texte: esc(e.texte), variante: 'consigne', cle: 'consigne' }) : e.type === 'entite' ? critique(e) : dessinerLesElements([e], d))),
  large: (els, d) => els.map((e) => (e.type === 'entite' ? table(e) : dessinerLesElements([e], d))),
  etape: textes(separateur()),
  sous: textes(separateur()),
  sorte: textes(''),
  figure: parChoix(figure),
  cartes: (els, d) => els.flatMap((e) => (e.type === 'choix' ? e.valeurs.map(carteDuChoix('sous')) : [dessinerLesElements([e], d)])),
  cartesAuSurvol: (els, d) => els.flatMap((e) => (e.type === 'choix' ? e.valeurs.map(carteDuChoix('titre')) : [dessinerLesElements([e], d)])),
  equipage: parChoix(optionsDuChoix('empilee')),
  reglages: parChoix(optionsDuChoix()),
  parade: parChoix(optionsDuChoix()),
  reponse: parChoix(optionsDuChoix()),
  sociale: (els, d) => els.map((e) => (e.type === 'puce' ? regle({ libelle: esc(e.libelle), valeur: etiquette({ texte: esc(e.valeur ?? '') }) }) : dessinerLesElements([e], d))),
  notes: (els, d) => els.map((e) => note(e, d)),
  localisation: parChoix(ligneDeLocalisation),
  bascules: (els, d) => (els.length ? [`<div class="bascules">${parChoix(basculeDuChoix)(els, d).join('')}</div>`] : []),
  cumul: (els, d) => els.map((e) => (e.type === 'jauge' ? cumul(e) : dessinerLesElements([e], d))),
  phrase: (els, d) => {
    const dits = els.map((e) => (e.type === 'ligne' ? esc(e.texte) : e.type === 'puce' ? etiquette({ texte: esc([e.libelle, e.valeur].filter(Boolean).join(' ')) }) : dessinerLesElements([e], d)));
    return dits.length ? [dits.join(' ')] : [];
  },
  rangees: (els, d) => (els.length ? [rangees(els, d)] : []),
  sort: (els, d) => els.map((e) => (e.type === 'ligne' ? titreDuPanneau({ texte: esc(e.texte) }) : dessinerLesElements([e], d))),
  consigneDuSort: (els, d) => els.map((e) => (e.type === 'ligne' ? `<p data-texte="consigne">${esc(e.texte)}</p>` : dessinerLesElements([e], d))),
  pas: (els, d) => els.map((e) => (e.type === 'puce' ? `<div class="t"><span class="rubrique">${esc(e.libelle)}</span>${nom({ texte: esc(e.valeur ?? ''), cle: 'pas' })}</div>` : dessinerLesElements([e], d))),
  axes: parChoix(axe),
  ciblesDuSort: (els, d) => (els.length ? [ciblesDuSort(els, d)] : []),
  enjeu: (els, d) => els.map((e) => (e.type === 'entite' ? enjeu(e) : dessinerLesElements([e], d))),
  relance: (els, d) => els.map((e) => (e.type === 'puce' ? `<span class="relance">${esc(e.libelle)}, <s>${esc(e.valeur ?? '')}</s></span>` : dessinerLesElements([e], d))),
  consequences: (els, d) => (els.length ? [consequencesDuJet(els, d)] : []),
  drNet: textes(''),
  issue: textes(' '),
  choix: (els, d) => els.flatMap((e) => (e.type === 'choix' ? e.valeurs.map((b) => carteDeLaValeur(b, d)) : [dessinerLesElements([e], d)])),
};

/** Le verdict du jet tombé `j` du testeur, au centre (`verdict`) : sur quoi il porte et le dé que la relance a ignoré
 *  (`sous`), son verdict de la couleur de son ton, ses conséquences, son DR (net, d'un Test opposé) et le cumul d'un Test
 *  étendu en pas, la phrase de son issue. */
function issueDuJet(j: Element | undefined, { sous, consequences: suites, drNet, cumul: c, phrase }: { sous: string; consequences: string; drNet: string; cumul: Element | undefined; phrase: string }) {
  const tombe = j?.type === 'jet' ? j : null;
  const cumule = c?.type === 'jauge' ? `${separateur()}${rangDePas({ pleins: c.courant, total: c.max, taille: 'petit' })}<b data-texte="cumul">${esc(c.texte)}</b>` : '';
  return verdict({
    sous, mot: esc(tombe?.verdict ?? ''), sens: tombe ? sensDuJet(tombe) : 'echec', consequences: suites,
    dr: `${drNet || esc(tombe?.dr ?? '')}${cumule}`, phrase,
  });
}

/** Un choix sans dé, aux places de la fenêtre : ce qui l'ouvre ou le héros à gauche (`gauche`), ce qu'il vise à la place
 *  de la troisième carte, chaque valeur de ses choix une carte (`cartes`, dans leur ordre), le libellé de chaque choix en
 *  rubrique au-dessus de sa première. */
function choixEnCartes(gauche: string, droite: readonly Element[], choisis: readonly Element[], cartes: readonly string[], d: DessinsDeLHote): AuxPlaces {
  const vise = droite.find((e) => e.type === 'entite');
  const premieres = choisis.flatMap((c) => (c.type === 'choix' ? c.valeurs.map((_, k) => (k ? '' : c.libelle)) : ['']));
  return {
    gauche, ...(vise?.type === 'entite' ? { cible: autre(vise, d, 'cible') } : {}),
    ...Object.fromEntries(cartes.flatMap((html, k) => [[`carte-${k + 1}`, html], ...(premieres[k] ? [[`rubrique-${k + 1}`, rubrique({ texte: esc(premieres[k]) })]] : [])])),
  };
}

/** Les segments des réglages d'un jet que la table de la fenêtre ne place pas ; les listes, formulaires et décisions
 *  complexes conservent leur interprète commun. */
function reglagesDuJet(els: ZonesDeLEcran['fenetre.reglages'], d: DessinsDeLHote): string {
  return els.map((e) => {
    if (e.type !== 'choix' || e.valeurs.length > 4 || !e.valeurs.length || e.refus || e.icone) return dessinerLesElements([e], d);
    const options = segments(e.valeurs.map((v, i) => [String(i), esc(v.libelle), v.refus ? esc(v.refus) : null]),
      String(e.valeurs.findIndex((v) => v.presse)), (cle) => {
        const b = e.valeurs[Number(cle)];
        return gesteDuBouton(b) + (b.detail && !b.refus ? ` data-bulle="${esc(b.detail)}"` : '');
      });
    return `<div class="reglage-du-jet" data-element="choix" data-id="${esc(e.id)}">${esc(e.libelle)}${options}</div>`;
  }).join('');
}

/* Le contexte fournit les enjeux et gestes. La place des dés et du verdict est commune. */
export function bandeauDeJet(d: DessinsDeLHote, config: {
  titre: string; premier: Jet; suite: Jet[]; centre: string; gestes: string;
  droite?: string; marchand?: boolean;
}) {
  const { titre, premier, suite, marchand, centre, gestes, droite } = config;
  const seul = !suite.length;
  const issue = [premier.verdict, premier.dr].filter(Boolean).join(' · ');
  const verdict = seul && issue ? `<strong class="verdict-jet" data-ton="${esc(premier.ton)}">${esc(issue)}</strong>` : '';
  const enjeux = premier.poste?.enjeux?.map(({ genre, titre, effet }) =>
    `<div class="enjeu-du-jet" data-genre="${esc(genre)}">${titre ? `<strong>${esc(titre)}</strong> ` : ''}${esc(effet)}</div>`).join('') ?? '';
  const camp = (html: string) => `<div data-zone="fenetre.corps">${html}</div>`;
  return fenetreDuBas(titre || esc(premier.libelle), {
    gauche: camp(campDuJet(seul ? { ...premier, verdict: null, dr: null } : premier, d)),
    centre: (premier.poste ? `<div class="motif-jet">${esc(premier.poste.nom)}</div>` : '') + verdict + centre,
    droite: suite.length ? camp(suite.map((j) => campDuJet(j, d, marchand)).join('')) : enjeux + (droite ?? ''),
  }, [gestes], { classe: seul ? 'duel simple' : 'duel oppose' });
}

/** Chaque jet garde sa zone, chaque décision garde son Jeu. La fenêtre dont la table place chaque élément de l'étape, du
 *  corps et des réglages se dessine place par place (`PIECES_DE_LA_FENETRE`), ses gestes en plaques. Les décisions sans
 *  dé (par exemple l'ordre du round) tiennent les deux panneaux de côté, au départ du combat. */
export function fenetreDeCombat(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote): string {
  const [fenetre, tour, aPlaces] = FENETRE_DE_COMBAT.cadres;
  const [etape, corps, reglages, gestes, qui] = fenetre.zones;
  const titre = z[FENETRE_DE_COMBAT.titre.zone]?.map((l) => esc(l.texte)).join('') ?? '';
  const zone = (cle: string, html: string) => html ? `<div data-zone="${cle}">${html}</div>` : '';
  const partie = (cle: typeof fenetre.zones[number] | typeof tour.zones[number], els: readonly Element[] = z[cle] ?? []) =>
    zone(cle, dessinerLesElements(els, d));
  const contenu = z[corps] ?? [];
  const [avis, apercu, offres, rapides] = tour.zones;
  const fin = z[offres]?.flatMap((c) => c.valeurs).find((b) => b.touche === 'fin_de_tour');
  const autres = (z[offres] ?? []).flatMap((c) => {
    const valeurs = c.valeurs.filter((b) => b !== fin);
    return valeurs.length ? [{ ...c, valeurs }] : [];
  });
  const infos = partie(avis) + partie(apercu) + partie(offres, autres) + partie(rapides);
  const placees = Object.entries(aPlaces.places).map(([p, x]) => [p as keyof typeof aPlaces.places, elementsDeLaPlace(x, z)] as const);
  const prises = new Set(placees.flatMap(([, els]) => els));
  if (titre && contenu.length && [etape, corps, reglages].every((cle) => (z[cle] ?? []).every((e) => prises.has(e)))) {
    const pieces = Object.fromEntries(placees.map(([p, els]) => [p, PIECES_DE_LA_FENETRE[p](els, d)])) as Record<typeof placees[number][0], string[]>;
    const html = (p: typeof placees[number][0]) => pieces[p].join('');
    const sous = [html('etape'), html('sous')].filter(Boolean).join(separateur());
    const choisis = placees.find(([p]) => p === 'choix')?.[1] ?? [];
    const places = choisis.length ? choixEnCartes(html('gauche'), placees.find(([p]) => p === 'droite')?.[1] ?? [], choisis, pieces.choix, d) : {
      gauche: html('gauche'), droite: A_DROITE.map(html).join(''), large: html('large'),
      ...(html('pas')
        ? { centre: surincantation({ sous, sort: html('sort'), consigne: html('consigneDuSort'), pas: html('pas'), axes: html('axes') }) }
        : html('issue') && !z[reglages]?.length
        ? issueDuJet(placees.find(([p]) => p === 'gauche')?.[1].find((e) => e.type === 'jet'), {
          sous: [sous, html('relance')].filter(Boolean).join(separateur()), consequences: html('consequences'), drNet: html('drNet'), cumul: placees.find(([p]) => p === 'cumul')?.[1][0], phrase: html('issue'),
        })
        : sous || html('figure')
        ? reglage({
          sous, mot: html('sorte'), figure: html('figure'), cartes: [...pieces.cartes, ...pieces.cartesAuSurvol], lignes: LIGNES_DU_REGLAGE.map((l) => l.map(html).join('')),
          cumul: html('cumul'), phrase: html('phrase'),
        })
        : { centre: html('centre') }),
    };
    const plaques = (z[gestes] ?? []).map((b) => (b.type === 'bouton' ? bouton(b, d, 'geste') : dessinerLesElements([b], d)));
    // Les réserves du seul testeur placé à gauche : chaque autre jet d'une bande porte les siennes, dépensées à son tour ;
    // sans dé, celles que le choix dépense, que sa page ouvre.
    const jetons = [
      ...placees.find(([p]) => p === 'gauche')?.[1].flatMap((e) => (e.type === 'jet' ? e.reserves ?? [] : [])) ?? [],
      ...choisis.flatMap((e) => (e.type === 'choix' ? e.page?.elements.flatMap((x) => (x.type === 'puce' && x.id.startsWith('reserve/') ? [x] : [])) ?? [] : [])),
    ];
    const reserve = jetons.length ? reserves(jetonsDesReserves(jetons, d)) : '';
    return `<div class="barre-du-tour fenetre-du-tour">${infos}${fenetreDuBas(titre, places, plaques, { reserve })}${zone(offres, finDuTour(fin, d))}</div>`;
  }
  const jets = contenu.filter((e) => e.type === 'jet');
  // Un choix sans dé (début de round, batterie, destin…) laisse le plateau visible.
  if (!jets.length && titre && z[gestes]?.length && (contenu.length || z[etape]?.length || z[qui]?.length)) {
    const actif = z[qui]?.[0];
    const visage = actif?.elements.find((e) => e.type === 'portrait');
    const acteur = visage && actif ? d.portrait(visage.combattant) + nom({ texte: esc(actif.nom) }) : '';
    const contexte = acteur + partie(etape);
    const choix = partie(reglages);
    const decision = fenetreDuBas(titre, {
      gauche: contexte, centre: partie(corps), droite: choix,
    }, [dessinerLesElements(z[gestes] ?? [], d)], { classe: 'duel arbitrage' });
    return `<div class="barre-du-tour fenetre-du-tour">${tour.zones.map((cle) => partie(cle)).join('')}${decision}</div>`;
  }
  if (!jets.length) {
    const panneau = (html: string, ruban = '') => html || ruban ? cadre(html, { ruban, fond: 'parchemin' }) : '';
    // Au début du round, l'hôte ne propose que la fin de tour fermée. Il n'y a pas encore de tour à jouer.
    const offres = z['combat.offres']?.flatMap((c) => c.valeurs) ?? [];
    const ferme = offres.length === 1 && offres[0].touche === 'fin_de_tour' && offres[0].refus !== null;
    return panneau(fenetre.zones.map((cle) => cle === qui ? '' : partie(cle)).join(''), titre)
      + panneau(tour.zones.map((cle) => ferme && cle === 'combat.offres' ? '' : partie(cle)).join(''));
  }
  const [premier, ...suite] = jets;
  const contexte = partie(etape) + partie(corps, contenu.filter((e) => e.type !== 'jet'));
  const options = zone(reglages, reglagesDuJet(z[reglages] ?? [], d));
  const panneau = bandeauDeJet(d, {
    titre, premier, suite, gestes: dessinerLesElements(z[gestes] ?? [], d),
    centre: contexte + (suite.length ? options : ''),
    droite: options,
  });
  return `<div class="barre-du-tour fenetre-du-tour">${infos}${panneau}${zone(offres, finDuTour(fin, d))}</div>`;
}

/** Le pas se joue sans main. Le personnage vient du pas courant, même si la partie a déjà avancé. */
export function attenteDuTour(a: { nom: string; portrait: string; pv: number; max: number; annonce: string; fin: string; attente: DessinDIcone }): string {
  const panneau = cadre(`<div class="etat-du-tour">${mesureDesBlessures(a.pv, a.max)}</div>
    <div data-zone="combat.actif">${a.portrait}<b class="gothique">${esc(a.nom)}</b></div>
    <div class="actions-du-tour">${esc(a.annonce)}</div>`, { classe: 'socle-du-tour' });
  return `<div class="barre-du-tour"><div data-zone="combat.offres">${panneau}${rondDeFin(a.attente, esc(a.fin), { ferme: true })}</div></div>`;
}
