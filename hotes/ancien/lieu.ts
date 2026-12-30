/**
 * L'interlude en ville au kit (MyEdO/game#7160, #5742) : les Activités restantes de chaque héros à gauche, le plan de la
 * ville et une enseigne par lieu où une Activité se mène, le lieu choisi à droite, l'Activité prise en entier et son envoi
 * au pied, le groupe au socle. Chaînes HTML que dessine `lieu.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Element, Entite, Jauge, LieuDuGeste, Puce } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES } from '../kit/ecran';
import { cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { bouton, dessinerLesElements } from './elements';
import { gesteDuBouton, type DessinsDeLHote } from '../kit/elements';
import { rang } from './figures';
import type { Gabarit } from './gabarits';
import { rangDePas } from './primitives';
import { sceau } from '../kit/marques';
import { apercuDe, coins, esc, gesteEnRond, rond, type GesteEnRond } from '../kit/kit';
import { cadre, medaillon, retour } from './primitives';
import { auxSeparateurs, separateur } from '../kit/listes';
import { nom, sousTitre } from '../kit/textes';
import { titre } from './primitives';
import type { DomaineEnVue } from '../../src/hote/domaines';
import { panoramaDeLaColonie } from './cote';
import { planDeVille } from './ville';

export const LIEU = {
  titre: { icone: 'scenario/ville', zone: 'fenetre.titre' },
  cadres: [
    { role: 'colonne-gauche', ruban: 'L’interlude', zones: ['fenetre.corps'] },
    { role: 'carte-de-la-ville', ruban: '', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: '', zones: ['fenetre.corps', 'fenetre.reglages', 'journal.lignes'] },
    { role: 'note', ruban: '', zones: ['fenetre.etape'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

export interface ChoixDuLieu { membre?: string; service?: string; colonie?: DomaineEnVue }
type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

/** Ce que le kit écrit lui-même à l'interlude. */
const MOTS = { attend: 'À envoyer en ville', activites: 'Activités', px: 'PX', modifier: 'Modifier', perdues: 'Il reste des Activités, perdues à la clôture', clore: 'Cliquez encore pour clore' };

/** L'élément `id` de type `type` parmi `es`. */
const parmi = <T extends Element['type']>(es: readonly Element[], type: T, id: string) =>
  es.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);

/** Une enseigne du plan : son lieu, les Activités qu'on y mène, puis ce qu'il porte d'autre. */
interface Enseigne { lieu: LieuDuGeste; activites: Bouton[]; gestes: Element[] }
/** Les lieux qu'aucune donnée ne nomme : les Activités sans lieu, les échoppes, les domaines du groupe, le journal. */
const SANS_LIEU: LieuDuGeste = { id: 'activites', nom: MOTS.activites, icone: 'repos/chope', rang: Infinity };
const ECHOPPES: LieuDuGeste = { id: 'achats', nom: 'Échoppes', quoi: 'Acheter et vendre', icone: 'ressource/bourse', rang: Infinity };
const DOMAINES: LieuDuGeste = { id: 'domaines', nom: 'Domaines', quoi: 'Gérer les domaines', icone: 'scenario/ville', rang: Infinity };
const JOURNAL: LieuDuGeste = { id: 'journal', nom: 'Journal', icone: 'navigation/journal', rang: Infinity };

/** Le plan de la ville (`planDeVille`), et les ancres de ses épingles : une par rang de `RANG` de haut, à droite et à gauche
 *  en alternance, chaque étiquette ouverte vers l'intérieur ; la plus haute au coin. Au-delà, deux par rang, aux bords. */
const PLAN = { largeur: 844, hauteur: 572, haut: 80, bas: 535 }, RANG = 65;
const ANCRES = [57, 673, 171, 673, 171, 673, 171, 673];
const AU_BORD = [57, 787];
/** L'ancre de la `k`-ième de `n` épingles, du haut au bas du plan. */
function ancre(k: number, n: number): { x: number; y: number } {
  if (n <= ANCRES.length) {
    const rang = ANCRES.length - n + k;
    return { x: ANCRES[rang], y: PLAN.bas - RANG * (ANCRES.length - 1 - rang) };
  }
  const rangs = Math.ceil(n / 2);
  return { x: AU_BORD[k % 2], y: PLAN.bas - Math.min(PLAN.haut, (PLAN.bas - PLAN.haut) / (rangs - 1)) * (rangs - 1 - Math.floor(k / 2)) };
}
const part = (n: number, sur: number) => `${(100 * n) / sur}%`;

/** L'Activité `a` menée au lieu : son nom, ce que son Test demande, son `enjeu` ; `attrs`, son geste. */
const activite = (d: DessinsDeLHote, icone: string, nomme: string, faits: string | undefined, enjeu: string | undefined) =>
  `${medaillon(d.icone(icone), { taille: 'petit' })}<div>${nom({ texte: esc(nomme), taille: 'petit' })}${faits ? sousTitre({ texte: esc(faits) }) : ''}${enjeu ? `<i>${esc(enjeu)}</i>` : ''}</div>`;
/** Ce que porte le bouton d'une Activité à mener : son geste, sa raison en bulle quand elle est fermée. */
const aMener = (b: Bouton) => `${gesteDuBouton(b)} aria-pressed="${b.presse}"${b.refus === null ? '' : ` disabled data-bulle="${esc(b.refus)}"`}`;
/** Les Activités `as` du lieu hors de la prise : chacune son médaillon, son aperçu au survol, les fermées au fer en dernier. */
const enMedaillons = (as: readonly Bouton[], d: DessinsDeLHote) => {
  const rangees = [...as.filter((b) => b.refus === null), ...as.filter((b) => b.refus !== null)];
  return rangees.length ? `<div class="activites-breves">${rangees.map((b) => `<div class="activite-breve"><button type="button" ${aMener(b)} aria-label="${esc(b.libelle)}"${b.apercu || b.refus !== null ? '' : ` data-bulle="${esc(b.libelle)}"`}>${medaillon(d.icone(b.dessin ?? SANS_LIEU.icone), { ferme: b.refus !== null })}</button></div>`).join('')}</div>` : '';
};
/** Les Activités `as` du lieu, sans qu'aucune y soit prise : chacune à son nom. */
const enRangs = (as: readonly Bouton[], d: DessinsDeLHote) =>
  as.map((b) => `<button type="button" class="activite" ${aMener(b)}>${activite(d, b.dessin ?? SANS_LIEU.icone, b.libelle, b.apercu?.faits, undefined)}</button>`).join('');

/** La sélection est locale à la page. Les choix d'une Activité viennent de la partie, même après rechargement. `sortie`, ce
 *  qui quitte la partie, au coin de l'écran. */
export function lieu(z: Zones, d: DessinsDeLHote, selection: ChoixDuLieu = {}, { avis = '', sortie }: { avis?: string; sortie?: GesteEnRond } = {}): string {
  const [gauche, plan, droite, note] = LIEU.cadres;
  const elements = (es: readonly Element[]) => dessinerLesElements([...es], d);
  const corps = z[droite.zones[0]] ?? [];
  const ligne = (id: string) => esc(parmi(corps, 'ligne', 'repit/' + id)?.texte ?? '');
  const membres = corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('repit/') && e.id !== 'repit/depots');
  const composee = (m: Entite | undefined) => m && parmi(m.elements, 'entite', 'composee');
  const actif = membres.find((m) => m.id === selection.membre) ?? membres.find(composee) ?? membres[0];
  const groupe = z[LIEU.socle[0]] ?? [];
  const idAuGroupe = (m: Entite) => m.id.replace('repit/', 'heros/');
  const portrait = (m: Entite, taille: 'menu' | 'petit', choisi = false) => {
    const visage = parmi(groupe.find((h) => h.id === idAuGroupe(m))?.elements ?? [], 'portrait', 'portrait');
    return visage ? d.portrait(visage.combattant, taille, choisi) : '';
  };
  const choix = (m: Entite) => `data-membre-du-lieu="${esc(m.id)}"`;
  const icone = (e: Entite) => parmi(e.elements, 'icone', 'icone')?.icone ?? SANS_LIEU.icone;

  // Les enseignes : chaque Activité et chaque geste du héros choisi à son lieu, puis ce que tient le groupe.
  const enseignes = new Map<string, Enseigne>();
  const a = (l: LieuDuGeste): Enseigne => enseignes.get(l.id) ?? enseignes.set(l.id, { lieu: l, activites: [], gestes: [] }).get(l.id)!;
  const lieuDe = (l: LieuDuGeste | undefined) => (selection.colonie ? SANS_LIEU : l ?? SANS_LIEU);
  const prise = composee(actif), ici = lieuDe(prise?.lieu);
  for (const x of actif?.elements ?? []) {
    if (x.type === 'puce' || x.type === 'jauge' || x === prise) continue;
    // hors d'une colonie, une Activité qu'aucun lieu de la ville n'accueille ne se montre que jouable
    if ((x.type === 'choix' || x.type === 'liste') && x.id === 'activite') x.valeurs.forEach((b) => { if (b.lieu || selection.colonie || b.refus === null) a(lieuDe(b.lieu)).activites.push(b); });
    else if (x.type === 'bouton' && x.lieu) a(lieuDe(x.lieu)).activites.push(x);
    else a('lieu' in x && x.lieu ? x.lieu : ici).gestes.push(x);
  }
  const duGroupe = (l: LieuDuGeste, es: readonly Element[]) => { if (es.length) a(l).gestes.push(...es); };
  duGroupe(ECHOPPES, corps.filter((x) => x.type === 'bouton'));
  corps.forEach((x) => { if (x.type === 'entite' && x.lieu) duGroupe(x.lieu, [x]); });
  duGroupe(DOMAINES, corps.filter((x) => x.id.startsWith('domaine/')));
  duGroupe(JOURNAL, z[droite.zones[2]] ?? []);

  const tous = [...enseignes.values()], journal = enseignes.get(JOURNAL.id), auPlan = tous.filter((e) => e !== journal);
  const ouverte = enseignes.get(selection.service ?? '') ?? (prise && enseignes.get(ici.id)) ?? tous[0];
  const priseIci = ouverte && prise && ouverte.lieu.id === ici.id ? prise : undefined;

  // Les Activités restantes : un rang par héros, l'Événement de sa période, ses losanges.
  const restantes = (m: Entite): Jauge | undefined => parmi(m.elements, 'jauge', 'restantes');
  const aEnvoyer = (m: Entite) => m.elements.some((x) => x.id === 'activite') && restantes(m)?.courant !== 0;
  const rangs = membres.map((m) => {
    const r = restantes(m);
    const e: Puce | undefined = parmi(m.elements, 'puce', 'evenement');
    return `<button type="button" class="habitant" ${choix(m)} aria-pressed="${m === actif}">${rang({
      portrait: portrait(m, 'petit', m === actif), nom: esc(m.nom), cle: `rang ${esc(m.nom)}`, gothique: 'moyen',
      sous: e ? `${esc(e.libelle)}${separateur()}${esc(e.valeur ?? '')}` : '',
      fin: r ? `<div class="r">${rangDePas({ pleins: r.courant, total: r.max, taille: 'petit' })}</div>` : '',
    })}</button>`;
  }).join('');
  const intitule = membres.map(restantes).find(Boolean)?.libelle;
  const rythme = parmi(corps, 'ligne', 'repit/semaines')?.detail;
  const suite = membres.length ? cadre(colonneAuxPlaces(gauche.role, {
    liste: true, tete: (intitule ? titre({ texte: esc(intitule) }) : '') + (rythme ? sousTitre({ texte: esc(rythme) }) : ''), corps: rangs,
  }), { fond: 'bois', ruban: gauche.ruban, attrs: `id="interlude" data-piece="${gauche.role}" ${place(CADRES[gauche.role])}` }) : '';

  // Le plan : une épingle et une enseigne par lieu, ce qu'on y fait, qui y est envoyé, le héros choisi à celle qui est ouverte.
  const duHautAuBas = [...auPlan].sort((x, y) => x.lieu.rang - y.lieu.rang);
  const ancreDe = (e: Enseigne) => ancre(duHautAuBas.indexOf(e), auPlan.length);
  const quoi = (e: Enseigne): string => {
    if (e.lieu.quoi) return e.lieu.quoi;
    const pressee = e.activites.find((b) => b.presse), tout = [...e.activites, ...e.gestes];
    if (pressee) return (actif && composee(actif)?.nom) ?? pressee.libelle;
    const [seule] = tout;
    return tout.length === 1 && 'libelle' in seule ? seule.libelle : `${tout.length} ${MOTS.activites}`;
  };
  const envoyes = (e: Enseigne) => membres.filter((m) => composee(m) && lieuDe(composee(m)?.lieu).id === e.lieu.id && !(m === actif && e === ouverte)).map((m) => portrait(m, 'menu')).join('')
    + (actif && e === ouverte && e.activites.length && aEnvoyer(actif) ? `<div class="fantome">${portrait(actif, 'menu')}</div>` : '');
  const enseigne = (e: Enseigne): string => {
    const { x, y } = ancreDe(e);
    return `<button type="button" class="enseigne bois${x < PLAN.largeur / 4 ? ' gauche' : x > (3 * PLAN.largeur) / 4 ? ' droite' : ''}" data-service="${esc(e.lieu.id)}" aria-pressed="${e === ouverte}" style="left:${part(x, PLAN.largeur)};top:${part(y, PLAN.hauteur)}">${
      medaillon(d.icone(e.lieu.icone), { taille: 'petit' })}<div>${nom({ texte: esc(e.lieu.nom), taille: 'petit' })}<span class="rubrique">${esc(quoi(e))}</span></div><div class="qui">${envoyes(e)}</div></button>`;
  };
  const epingles = auPlan.map((e) => { const { x, y } = ancreDe(e);
    return `<circle cx="${x}" cy="${y}" r="6.5"${e === ouverte ? ' class="choisie"' : ''}/>`; }).join('');
  const rues = `<div class="enseignes${auPlan.length > ANCRES.length ? ' serrees' : ''}${selection.colonie ? ' en-colonie' : ''}">${auPlan.map(enseigne).join('')}</div>`;
  const ville = cadre((selection.colonie ? panoramaDeLaColonie(selection.colonie, undefined, () => 'data-colonie="colonie"') : planDeVille(epingles)) + rues,
    { fond: 'parchemin', attrs: `id="carte" data-piece="${plan.role}" ${place(CADRES[plan.role])} data-extension="xy"` });

  // Le lieu ouvert : son nom, qui s'y rend, son hôte, l'Activité prise en entier, les autres, ses gestes, l'envoi au pied.
  const puce = (id: string) => { const p = actif && parmi(actif.elements, 'puce', id); return p?.valeur ? `<span${apercuDe(p.apercu)}>${esc(p.valeur)}</span>` : ''; };
  const visiteur = actif && puce('px') ? sousTitre({ texte: [esc(actif.nom), `${puce('px')} ${MOTS.px}`, puce('bourse')].join(separateur()) }) : '';
  const panneau = (e: Enseigne): string => {
    const { hote, sous } = e.lieu;
    const pratiquer = parmi(e.gestes, 'bouton', 'pratiquer'), pressee = e.activites.find((b) => b.presse);
    const autres = e.gestes.filter((x) => x !== pratiquer).map((x) => {
      const tenu = x.type === 'liste' ? x.valeurs.find((b) => b.presse) : undefined;
      return tenu ? `<details><summary><span class="gothique">${esc(tenu.libelle)}</span> · ${MOTS.modifier}</summary>${elements([x])}</details>` : elements([x]);
    }).join('');
    return cadre(colonneAuxPlaces(droite.role, {
      tete: titre({ texte: esc(e.lieu.nom), cle: 'lieu' }) + (sous ? `<div class="forces rubrique">${auxSeparateurs(sous)}</div>` : visiteur),
      corps: avis + (hote ? `<div class="pnj">${hote.portrait ? d.portrait(hote.portrait, 'moyen') : ''}<div>${hote.nom ? `<b>${esc(hote.nom)}</b>` : ''}<p>${esc(hote.dit)}</p></div></div>` : '')
        + elements(z[droite.zones[1]] ?? [])
        + (priseIci ? `<div class="activite prise">${activite(d, icone(priseIci), priseIci.nom, pressee?.apercu?.faits, parmi(priseIci.elements, 'ligne', 'enjeu')?.texte)}</div>${enMedaillons(e.activites.filter((b) => b !== pressee), d)}` : enRangs(e.activites, d))
        + autres,
      geste: pratiquer ? bouton({ ...pratiquer, focus: pratiquer.refus === null, icone: 'scenario/voyage' }, d) : '',
    }), { fond: 'bois', ruban: esc(e.lieu.quartier ?? ''), classe: 'services', attrs: `id="lieu" data-piece="${droite.role}" ${place(CADRES[droite.role])}` });
  };

  // Les avis sous les Activités restantes, chacun à son sceau : la perte de la clôture, ses établissements sans entretien,
  // l'événement régional.
  const aSonSceau = (dessin: string, texte: string, classe: string) => (texte ? `<div class="avis ${classe}">${sceau(d.icone(dessin))}<span class="ombre" data-texte="avis">${texte}</span></div>` : '');
  const nouvelles = elements(z[note.zones[0]] ?? []) + aSonSceau('marchand/pieces', ligne('cloture'), 'perte')
    + corps.flatMap((x) => (x.type === 'ligne' && x.id.startsWith('repit/entretien/') ? [aSonSceau('scenario/ville', esc(x.texte), 'perte')] : [])).join('')
    + aSonSceau('expedition/rumeurs', ligne('regional'), 'regional');

  // Le groupe : l'Activité que chacun mène, l'attente du héros choisi ; sa case le choisit, puis ouvre sa fiche.
  const bandeau = bandeauDesHeros(groupe, d, '', (h) => {
    const m = membres.find((x) => idAuGroupe(x) === h.id), menee = composee(m);
    if (!m) return { choisi: false };
    if (m !== actif) return { choisi: false, attrs: choix(m), ...(menee ? { dit: { icone: d.icone(icone(menee)), texte: esc(menee.nom) } } : {}) };
    return { choisi: true, ...(aEnvoyer(m) ? { attend: ouverte?.lieu.attend ?? MOTS.attend } : {}) };
  });

  const fenetre = z[LIEU.titre.zone]?.[0]?.texte ?? '';
  const oisifs = membres.filter(aEnvoyer).map((m) => esc(m.nom));
  const perdues = oisifs.length ? ` data-confirme="${MOTS.perdues} : ${oisifs.join(', ')}. ${MOTS.clore}."` : '';
  const fin = (z[LIEU.geste] ?? []).map((b) => b.type === 'bouton'
    ? retour(esc(b.libelle), d.icone('temps/heure'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(b)}${perdues}${b.refus ? ` disabled data-bulle="${esc(b.refus)}"` : ''}`)
    : elements([b])).join('');
  const cadres = cartoucheAuTitre({ icone: d.icone(LIEU.titre.icone), nom: esc(fenetre), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"', sous: ligne('semaines') })
    + suite
    + (nouvelles ? `<div id="avis" class="nouvelles" data-piece="${note.role}" ${place(CADRES[note.role])}>${nouvelles}</div>` : '')
    + ville + (ouverte ? panneau(ouverte) : '')
    + (journal || sortie ? coins((journal ? rond(d.icone(JOURNAL.icone), JOURNAL.nom, `data-service="${JOURNAL.id}" aria-pressed="${ouverte === journal}"`, 'grand', { arme: ouverte === journal }) : '') + (sortie ? gesteEnRond(sortie) : ''), place(CADRES.coins)) : '')
    + (groupe.length ? bandeau : '') + `<div data-zone="${LIEU.geste}">${fin}</div>`;
  return `<div class="interlude">${ecran({ nom: fenetre, classe: LIEU.classe, cadres })}</div>`;
}
