/**
 * Les options (#4411, MyEdO/game#7160) : les zones `reglages.*` de l'hôte (`zonesDesReglages` et
 * `zonesDeLaPageDesReglages` de `src/hote/reglages.ts`) posées aux rôles du gabarit `options` : le cartouche, les
 * préférences sur leur volet, les domaines des règles maison en signets, le feuillet ouvert du registre à deux pages,
 * la croix. Chaînes HTML que dessine `options.css`.
 */
import type { Bouton, Choix, Curseur, Element, Entite, Jeu, Ligne } from '../../src/hote/elements';
import type { ZonesDeLaPageDesReglages, ZonesDesReglages } from '../../src/hote/reglages';
import { CADRES, cartoucheAuTitre, ecran, place } from './ecran';
import { designe, gesteDuBouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, croix, esc, picto, plaque, rond, signets } from './kit';
import { auxSeparateurs, filet } from './listes';
import { reglette, sceau } from './marques';
import { segments } from './saisies';
import { etiquette, glose, releve, sousTitre, titre } from './textes';

/** Le gabarit des options : au cartouche, l'entité qui nomme l'écran ; les préférences par volet ; les domaines des
 *  règles maison en signets ; le registre, le feuillet ouvert ; l'avis des règles retirées ; le geste qui ferme. */
export const OPTIONS = {
  titre: { icone: 'interface/reglages', zone: 'reglages.titre' },
  cadres: [
    { role: 'colonne-gestion', ruban: 'Préférences', fond: 'bois', zones: ['reglages.volets'] },
    { role: 'signets', ruban: '', zones: ['reglages.regles'] },
    { role: 'registre', ruban: '', zones: ['reglages.regles', 'reglages.avis'] },
  ],
  socle: [],
  geste: 'reglages.gestes',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même aux options. */
const MOTS = { precedent: 'Précédent', suivant: 'Suivant', feuilletSuivant: 'Feuillet suivant', plage: (de: number, a: number, n: number) => `Règles ${de} à ${a} sur ${n}` };

/** Les largeurs de la réglette : au volet des préférences, sur une page du registre. */
const REGLETTE = { volet: 104, page: 118 };

/** Un contrôle des réglages. */
type Controle = Choix | Curseur;
const estUnControle = (x: Element): x is Controle => x.type === 'choix' || x.type === 'liste' || x.type === 'curseur';
const ligneDe = (e: Entite, id: string) => e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id);
const entitesDe = (e: Entite) => e.elements.filter((x): x is Entite => x.type === 'entite');
/** Le bouton de `e` de la famille `famille` (`retablir/`, `action/`). */
const boutonDe = (e: Entite, famille: string) => e.elements.find((x): x is Bouton => x.type === 'bouton' && x.id.startsWith(famille));

/** Les attributs qui ouvrent le feuillet `id` au clic (`feuilletDuClic`). */
const ouvre = (id: string) => `data-a="onglet" data-k="${esc(id)}"`;

/** La valeur du contrôle `c` : un choix en segments, à cases égales quand ses libellés sont courts ; une liste pas à
 *  pas, la valeur tenue entre celle d'avant et celle d'après ; un curseur en réglette de `largeur`, sa lecture `texte`. */
function valeurDu(c: Controle, d: DessinsDeLHote, largeur: number, texte: string): string {
  if (c.type === 'curseur') {
    return `<span class="curseur" ${designe('curseur', c.id, c.ton, c.refus)} data-curseur="${esc(JSON.stringify({ type: c.verbe, args: c.arguments, min: c.min, max: c.max, pas: c.pas }))}">${reglette((c.valeur - c.min) / (c.max - c.min), largeur)}<span class="val gothique">${esc(texte)}</span></span>`;
  }
  const tenue = c.valeurs.findIndex((v) => v.presse);
  if (c.type === 'liste') {
    const pas = (v: Bouton | undefined, icone: string) => `<span class="pas"${v && !v.refus ? ` ${gesteDuBouton(v)}` : ''}>${picto(d.icone(icone), 15, '#5a4530', 2)}</span>`;
    return `<span class="pas-a-pas" ${designe(c.type, c.id, c.ton, c.refus)}>${pas(c.valeurs[tenue - 1], 'interface/precedent')}<b class="rubrique">${esc(c.valeurs[tenue]?.libelle ?? '')}</b>${pas(c.valeurs[tenue + 1], 'interface/suivant')}</span>`;
  }
  const parCle = new Map(c.valeurs.map((v) => [v.id, v]));
  return segments(c.valeurs.map((v) => [v.id, esc(v.libelle), v.refus === null ? null : esc(v.refus)] as const), c.valeurs[tenue]?.id ?? '', (k) => gesteDuBouton(parCle.get(k)!),
    { egaux: c.valeurs.every((v) => v.libelle.length <= 3) });
}

/** Une préférence : son nom, sa valeur en face, son aide dessous ; un curseur se lit en pour cent. */
const preference = (c: Controle, aide: Element | undefined, d: DessinsDeLHote): string =>
  `<div class="pref"><div class="l"><b>${esc(c.libelle)}</b>${valeurDu(c, d, REGLETTE.volet, c.type === 'curseur' ? `${c.valeur} %` : '')}</div>${aide?.type === 'ligne' ? glose({ texte: esc(aide.texte) }) : ''}</div>`;

/** Le volet `v` des préférences : chacun de ses contrôles, l'aide qui le suit. */
const volet = (v: Entite, d: DessinsDeLHote): string =>
  v.elements.flatMap((x, k) => (estUnControle(x) ? [preference(x, v.elements[k + 1], d)] : [])).join('');

/** Une règle maison `r` : son nom, la justification d'une valeur maison ; « Défaut » quand elle est surchargée, puis
 *  sa valeur ; son aide et la raison qui la ferme, lues quand elle est pointée ; son action. */
function regle(r: Entite, d: DessinsDeLHote, pointee: boolean): string {
  const ref = ligneDe(r, 'ref'), aide = ligneDe(r, 'aide'), controle = r.elements.find(estUnControle);
  const retablir = boutonDe(r, 'retablir/'), action = boutonDe(r, 'action/');
  return `<div class="regle${pointee ? ' pointee' : ''}${r.ton === 'alerte' ? ' modifiee' : ''}" ${designe('entite', r.id, null, controle?.refus ?? null)}>
    <div class="t"><b${releve(`règle ${esc(r.nom)}`)}>${esc(r.nom)}</b>${ref?.detail ? `<span class="ref rubrique">${esc(ref.texte)}</span>` : ''}</div>
    <div class="c">${retablir ? etiquette({ texte: `${picto(d.icone(retablir.icone ?? 'interface/revenir'), 12, '', 2)}${esc(retablir.libelle)}`, attrs: gesteDuBouton(retablir) }) : ''}${controle ? valeurDu(controle, d, REGLETTE.page, ligneDe(r, 'valeur')?.texte ?? '') : ''}</div>
    ${aide ? glose({ texte: esc(aide.texte), cle: 'aide', secondaire: true }) : ''}${action ? `<div class="action">${plaque(esc(action.libelle), gesteDuBouton(action), { armee: true, fermee: action.refus !== null, titre: esc(action.refus ?? ''), icone: action.icone ? d.icone(action.icone) : undefined })}</div>` : ''}</div>`;
}

/** Les clous de la reliure, aux quatre coins. */
const CLOUS = [['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']].map(([x, y]) => `<i class="clou" style="${x}:8px;${y}:8px"></i>`).join('');

/** Le registre ouvert au feuillet `f` : à gauche le domaine et son compte, ses règles, au pied le feuillet d'avant, le
 *  folio et le compte des règles modifiées ; à droite la suite du domaine et sa plage, ses règles, le feuillet d'après.
 *  `avant`, `apres` : les ids des feuillets voisins du domaine ; `pointee` : l'id de la règle pointée. `mesure` : `f`
 *  porte les règles du domaine depuis son rang `rang` sur `total`, toutes à gauche, que `repartirLesRegles` répartit
 *  sur les deux pages à leur hauteur ; les ronds du pied tournent alors la page (`pageDuClic`). */
function registre(f: Entite, avant: string | undefined, apres: string | undefined, d: DessinsDeLHote, pointee: string | undefined, mesure?: { rang: number; total: number }): string {
  const regles = entitesDe(f);
  const page = (cote: string) => regles.filter((r) => mesure ? cote === 'gauche/' : r.id.startsWith(cote)).map((r) => regle(r, d, r.id === pointee)).join('');
  const texte = (id: string) => esc(ligneDe(f, id)?.texte ?? '');
  const modifiees = ligneDe(f, 'modifiees');
  const verrou = regles.some((r) => r.elements.some((x) => estUnControle(x) && x.refus !== null));
  const droite = page('droite/');
  const precedent = mesure ? (mesure.rang > 0 ? 'data-page="avant"' : '') : avant ? ouvre(avant) : '';
  const suivant = mesure ? 'data-page="apres"' : apres ? ouvre(apres) : '';
  return `<div class="registre-des-regles${verrou ? ' verrou' : ''}" data-piece="registre" ${place(CADRES.registre)}${mesure ? ` data-rang="${mesure.rang}" data-total="${mesure.total}"` : ''}><div class="tranche"></div>
    <div class="feuille g parchemin">
      <div class="tete">${titre({ texte: esc(f.nom), cle: 'domaine' })}${sousTitre({ texte: auxSeparateurs(ligneDe(f, 'compte')?.texte ?? '') })}</div>
      ${filet({ losange: true })}${page('gauche/')}
      <div class="pied">${rond(d.icone('interface/precedent'), MOTS.precedent, precedent, 'petit', { ferme: !precedent })}${glose({ texte: texte('folio') })}${modifiees ? `<span class="marque">${sceau(d.icone('interface/editer'), 'menu')}<i>${esc(modifiees.texte)}</i></span>` : ''}</div>
    </div>
    ${droite || mesure ? `<div class="feuille d parchemin">
      <div class="tete">${sousTitre({ texte: texte('suite') })}${sousTitre({ texte: texte('plage') })}</div>
      ${filet({ losange: true })}${droite}
      <div class="pied">${suivant ? `<span class="suite"><span class="rubrique">${MOTS.feuilletSuivant}</span>${rond(d.icone('interface/suivant'), MOTS.suivant, suivant, 'petit')}</span>` : ''}</div>
    </div>` : '<div class="feuille d parchemin"></div>'}
    ${CLOUS}</div>`;
}

/** Les `feuillets` d'un domaine en un seul : ce que dit le premier, la suite que dit l'un d'eux, puis les règles du
 *  domaine depuis leur rang `rang`. */
const duDomaine = (feuillets: readonly Entite[], rang: number): Entite => ({
  ...feuillets[0],
  elements: [...feuillets[0].elements.filter((x) => x.type === 'ligne' && x.id !== 'suite' && x.id !== 'plage' && x.id !== 'folio'),
    ...feuillets.flatMap((f) => f.elements.filter((x) => x.type === 'ligne' && x.id === 'suite')).slice(0, 1), ...feuillets.flatMap(entitesDe).slice(rang)],
});

/** Les options sur les zones `reglages.*` : le cartouche ; les préférences, un filet entre deux volets ; les domaines
 *  en signets, chacun ouvrant son premier feuillet ; le registre au feuillet ouvert (`o.pressee`, son id, le premier
 *  sans elle), la règle pointée (`o.survol`, son id) lisant son aide ; l'avis des règles retirées ; la croix du geste
 *  qui ferme. `o.rang` : le registre porte les règles du domaine ouvert depuis ce rang, que la page répartit à leur
 *  hauteur (`repartirLesRegles`), au lieu du feuillet de l'hôte. */
export function ecranDesOptions(z: Partial<ZonesDesReglages & ZonesDeLaPageDesReglages>, d: DessinsDeLHote, o: { pressee?: string; survol?: string; rang?: number } = {}): string {
  const nomme = z['reglages.titre']?.[0];
  const domaines = (z['reglages.regles'] ?? []).map((e) => ({ e, feuillets: entitesDe(e) })).filter((x) => x.feuillets.length);
  const ouvert = domaines.find((x) => x.feuillets.some((f) => f.id === o.pressee)) ?? domaines[0];
  const rang = ouvert ? Math.max(0, ouvert.feuillets.findIndex((f) => f.id === o.pressee)) : 0;
  const avis = z['reglages.avis'] ?? [];
  const fermer = z['reglages.gestes']?.find((b) => b.id === 'fermer');
  const cadres = [
    nomme ? cartoucheAuTitre({ icone: d.icone(OPTIONS.titre.icone), nom: esc(nomme.nom), sous: esc(ligneDe(nomme, 'sous')?.texte ?? ''), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }) : '',
    cadre((z['reglages.volets'] ?? []).map((v) => volet(v, d)).join(filet()), { fond: OPTIONS.cadres[0].fond, ruban: OPTIONS.cadres[0].ruban, classe: 'preferences', attrs: `data-piece="colonne-gestion" ${place(CADRES['colonne-gestion'])}` }),
    signets(domaines.map(({ e, feuillets }) => ({ id: esc(feuillets[0].id), nom: esc(e.nom), compte: Number(ligneDe(e, 'nombre')?.texte), marque: e.elements.some((x) => x.type === 'icone') })),
      ouvert ? esc(ouvert.feuillets[0].id) : '', { attrs: `data-piece="signets" ${place(CADRES.signets)}` }),
    !ouvert ? '' : o.rang === undefined ? registre(ouvert.feuillets[rang], ouvert.feuillets[rang - 1]?.id, ouvert.feuillets[rang + 1]?.id, d, o.survol)
      : registre(duDomaine(ouvert.feuillets, o.rang), undefined, undefined, d, o.survol, { rang: o.rang, total: ouvert.feuillets.flatMap(entitesDe).length }),
    avis.length ? `<div class="avis-des-regles ombre" data-piece="avis" ${place(CADRES.avis)}${releve('avis')}>${avis.map((l) => esc(l.texte)).join(' ')}</div>` : '',
    fermer ? croix(d.icone('interface/fermer'), `data-piece="fermer" ${gesteDuBouton(fermer)}`) : '',
  ].join('');
  return ecran({ nom: nomme?.nom ?? '', cadres });
}

/** L'id du feuillet qu'ouvre un clic sur `cible` : un signet, le feuillet d'avant ou d'après ; `null` ailleurs. */
export function feuilletDuClic(cible: EventTarget | null): string | null {
  const b = cible instanceof Element ? cible.closest<HTMLButtonElement>('[data-piece="signets"] [data-k], [data-piece="registre"] [data-a="onglet"]') : null;
  return b && !b.disabled ? b.dataset.k ?? null : null;
}

/** La page que tourne un clic sur `cible` dans un registre mesuré : celle d'avant, ou le rang de la première règle de
 *  celle d'après ; `null` ailleurs. */
export function pageDuClic(cible: EventTarget | null): 'avant' | number | null {
  const b = cible instanceof Element ? cible.closest<HTMLButtonElement>('[data-piece="registre"] [data-page]') : null;
  if (!b || b.disabled) return null;
  return b.dataset.page === 'avant' ? 'avant' : Number(b.dataset.page);
}

/** Répartit les règles du registre mesuré de `racine` (`o.rang`) sur ses deux pages : chaque page garde les règles qui
 *  y tiennent avec l'aide la plus haute dépliée, la gauche d'abord, une au moins ; celles qui ne tiennent pas partent
 *  à la page suivante. Le pied de gauche dit la plage montrée, celui de droite n'offre la page suivante que s'il en
 *  reste, et la page de droite sans règle reste blanche. */
export function repartirLesRegles(racine: HTMLElement): void {
  const registre = racine.querySelector<HTMLElement>('[data-piece="registre"][data-rang]');
  if (!registre) return;
  const [gauche, droite] = [...registre.querySelectorAll<HTMLElement>('.feuille')];
  const reglesDe = (f: HTMLElement) => [...f.querySelectorAll<HTMLElement>(':scope > .regle')];
  registre.classList.add('mesure');
  const aides = new Map(reglesDe(gauche).map((r) => [r, r.querySelector<HTMLElement>(':scope > .glose')?.offsetHeight ?? 0]));
  registre.classList.remove('mesure');
  // Le pied tient le bas de la page : ce qui reste libre au-dessus de lui reçoit l'aide dépliée.
  const libre = (f: HTMLElement) => {
    const pied = f.querySelector<HTMLElement>(':scope > .pied')!, avant = pied.previousElementSibling as HTMLElement;
    return pied.offsetTop - avant.offsetTop - avant.offsetHeight;
  };
  const deborde = (f: HTMLElement) => f.scrollHeight > f.clientHeight || libre(f) < Math.max(0, ...reglesDe(f).map((r) => aides.get(r) ?? 0));
  const retirer = (f: HTMLElement): HTMLElement[] => {
    const sorties: HTMLElement[] = [];
    for (let regles = reglesDe(f); regles.length > 1 && deborde(f); regles = reglesDe(f)) {
      sorties.unshift(regles[regles.length - 1]);
      regles[regles.length - 1].remove();
    }
    return sorties;
  };
  droite.querySelector('.pied')!.before(...retirer(gauche));
  retirer(droite);
  const [rang, total] = [Number(registre.dataset.rang), Number(registre.dataset.total)];
  const montrees = reglesDe(gauche).length + reglesDe(droite).length;
  gauche.querySelector('.pied .glose')!.textContent = MOTS.plage(rang + 1, rang + montrees, total);
  const suivant = droite.querySelector<HTMLElement>('[data-page="apres"]')!;
  if (rang + montrees < total) suivant.dataset.page = String(rang + montrees);
  else suivant.closest('.suite')!.remove();
  if (!reglesDe(droite).length && rang + montrees >= total) droite.replaceChildren();
}

/** Le jeu d'un clic sur la réglette d'un curseur des options, à l'abscisse `x` du pointeur : son verbe sur ses
 *  arguments puis la valeur pointée, arrondie à son pas entre ses bornes ; `null` hors d'une réglette, ou sur un curseur
 *  refusé. */
export function jeuDeLaReglette(cible: EventTarget | null, x: number): Jeu | null {
  const barre = cible instanceof Element ? cible.closest<HTMLElement>('.reglette') : null;
  const place = barre?.closest<HTMLElement>('[data-curseur]');
  if (!barre || !place || place.dataset.bulle) return null;
  const { type, args, min, max, pas } = JSON.parse(place.dataset.curseur!) as { type: string; args: (string | number | boolean)[]; min: number; max: number; pas: number };
  const cadre = barre.getBoundingClientRect();
  const part = Math.max(0, Math.min(1, (x - cadre.left) / cadre.width));
  return { type, args: [...args, min + Math.round((part * (max - min)) / pas) * pas] };
}
