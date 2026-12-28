/** La compagnie à composer avant la partie (`GABARITS.gestion`) : à gauche d'où viennent les recrues, dans la salle ceux
 *  qui s'offrent, à droite la campagne à lancer, au bandeau le groupe et ses places libres. MyEdO/game#7160, #4411 */
import type { Bouton, Element, Entite, Ligne, Portrait, Puce } from '../../src/hote/elements';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { ZonesDuSalon } from '../../src/hote/salon';
import { bandeauDesHeros } from './bandeau';
import { CADRES, cartoucheAuTitre, ecran, place } from './ecran';
import { designe, dessinerLesElements, gesteDuBouton, type DessinsDeLHote, type GesteDePage } from './elements';
import { choixDesRegles } from './figures';
import { apercuDe, cadre, esc, outil, picto, plaque, portrait, rond, type Apercu } from './kit';
import { decorDeLaSalle } from './decorDeLaSalle';
import { filet, separateur } from './listes';
import { sceau } from './marques';
import { poste } from './scene';
import { segments } from './saisies';
import { glose, nom, titre } from './textes';

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite & ZonesDuSalon>;

const MOTS = {
  recruter: 'Recruter', campagnes: 'Campagnes', depart: 'Départ', autres: 'D’autres voyageurs', precedent: 'Précédent', suivant: 'Suivant',
  libre: 'Place libre', personne: 'Un voyageur, ou personne', siege: 'Siège',
};
const NOMBRES = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six'];

/** D'où viennent les recrues : la zone de chaque provenance, son onglet, le mot qui compte les siennes. */
const PROVENANCES = [
  { zone: 'groupe.pretires', onglet: 'Pré-tirés', un: 'voyageur' },
  { zone: 'groupe.roster', onglet: 'Mes personnages', un: 'personnage' },
  { zone: 'groupe.candidats', onglet: 'À gages', un: 'voyageur' },
] as const;

/** Le dessin d'un geste, d'après la famille de son id, quand l'hôte n'en nomme aucun. */
const DESSINS_DES_GESTES: Readonly<Record<string, string>> = {
  creation: 'interface/editer', importer: 'fichier/enregistrer', exporter: 'fichier/enregistrer', retirer: 'interface/fermer',
  renvoyer: 'interface/fermer', modifier: 'interface/editer',
};
const dessinDe = (b: GesteDePage, d: DessinsDeLHote) => d.icone(b.icone ?? DESSINS_DES_GESTES[b.id.split('/')[0]] ?? 'interface/jouer');

/** Ce que la page tient de l'écran : la `provenance` ouverte (`data-provenance`), le tour de salle (`data-tour-de-salle`), la
 *  `recrue` visée (`data-recrue`) et la `campagne` choisie (`data-campagne`), chacune par son id. */
export interface TenueDeLaCompagnie { provenance?: string; tour?: number; recrue?: string; campagne?: string }

/** Ce que lance la page d'un seul jeu, à la place des campagnes : son nom, ce qu'elle en dit, ses gestes, le premier
 *  d'abord ; `attend`, une réponse est due avant de recruter. */
export interface DepartDeLaCompagnie { nom: string; desc: string; gestes: readonly GesteDePage[]; attend?: boolean }

/** Combien la salle montre de recrues à la fois, et le bandeau de places, tenues et libres, quand le groupe en a davantage. */
const EN_SALLE = 5, AU_BANDEAU = 4;
/** Le centre du premier et du dernier de la salle, le haut d'un rang et l'écart du second : trop serrés, ils se rangent en
 *  quinconce. */
const SALLE = { gauche: 80, droite: 440, quinconce: 160, serre: 170 };
/** Où se tiennent les `n` recrues de la salle : le centre et le haut de chacune, dans le rôle `salle`. */
const placesDeLaSalle = (n: number): (readonly [number, number])[] => {
  const pas = n > 1 ? (SALLE.droite - SALLE.gauche) / (n - 1) : 0;
  return Array.from({ length: n }, (_, k) => [n > 1 ? SALLE.gauche + k * pas : (SALLE.gauche + SALLE.droite) / 2, pas && pas < SALLE.serre && k % 2 ? SALLE.quinconce : 0]);
};

const boutonsDe = (e: Entite): Bouton[] => e.elements.filter((x): x is Bouton => x.type === 'bouton');
const ligneDe = (e: Entite | undefined, id: string): string => e?.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id)?.texte ?? '';
const puceDe = (e: Entite | undefined, id: string): string => e?.elements.filter((x): x is Puce => x.type === 'puce' && x.id === id).map((x) => { const dit = esc(`${x.libelle} ${x.valeur ?? ''}`); return x.apercu ? `<span${apercuDe(x.apercu)}>${dit}</span>` : dit; })[0] ?? '';
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const enPlaque = (b: Bouton | GesteDePage, d: DessinsDeLHote, o: Parameters<typeof plaque>[2] = {}) =>
  plaque(esc(b.libelle), 'jeu' in b ? gesteDuBouton(b) : `data-geste="${esc(b.id)}"`, { ...o, fermee: b.refus !== null, titre: esc(b.refus ?? ''), icone: o.icone ?? dessinDe(b, d) });

/** Une recrue dans la salle, à sa place : son portrait, son nom, sa carrière et ses gages ; visée, ses gestes sous elle. */
function recrue(e: Entite, [x, y]: readonly [number, number], visee: boolean, d: DessinsDeLHote): string {
  const heros = e.page ?? e, visage = heros.elements.find((p): p is Portrait => p.type === 'portrait');
  const [engager, ...autres] = boutonsDe(e);
  const apercu: Apercu | undefined = engager?.apercu;
  return `<div class="recrue" ${designe('entite', e.id, e.ton)} style="left:${x}px;top:${y}px">${poste({
    nom: esc(e.nom), sous: esc(ligneDe(heros, 'carriere') || ligneDe(e, 'fiche')), etat: puceDe(e, 'gages'), icone: d.icone('repos/chope'), vise: visee,
    tenants: visage ? [d.portrait(visage.combattant, 'moyen', visee)] : [], tete: `data-recrue="${esc(e.id)}" aria-pressed="${visee}" aria-label="${esc(e.nom)}"${apercuDe(apercu)}`,
    attrs: `data-piece="voyageur ${esc(e.id)}" data-mobile`,
  })}${visee && engager ? `<div class="gestes-de-la-recrue" data-piece="recruter" data-mobile>${enPlaque(engager, d, { armee: true, taille: 'petite', icone: d.icone('interface/ajouter') })}${
    autres.length ? `<div class="autres">${autres.map((b) => outil(dessinDe(b, d), esc(b.libelle), gesteDuBouton(b), { ferme: b.refus !== null })).join('')}</div>` : ''}</div>` : ''}</div>`;
}

/** L'affiche de la campagne `e` choisie : ce que dit son ouverture (sa `page`), ce qu'elle raconte, son lancement. */
const affiche = (e: Entite, d: DessinsDeLHote): string => afficheDuDepart({
  nom: e.page?.nom ?? e.nom, sur: ligneDe(e.page, 'sur'), chapitre: ligneDe(e.page, 'chapitre'), desc: ligneDe(e, 'desc'), gestes: boutonsDe(e).slice(0, 1), icone: e.icone, attrs: designe('entite', e.id, e.ton),
}, d);

/** Une affiche clouée : son titre, ce qu'elle raconte, ses gestes, armé le premier qui s'offre. */
function afficheDuDepart({ nom: dit, desc, gestes, sur, chapitre, icone, attrs = '' }: DepartDeLaCompagnie & { sur?: string; chapitre?: string; icone?: string; attrs?: string }, d: DessinsDeLHote): string {
  const arme = gestes.find((b) => b.refus === null);
  return `<div class="affiche-de-campagne parchemin" ${attrs}><i class="clou"></i><i class="clou"></i>${sur ? `<div class="sur rubrique">${esc(sur)}</div>` : ''}${titre({ texte: esc(dit), cle: 'campagne' })}${
    chapitre ? `<div class="chapitre rubrique">${esc(chapitre)}</div>` : ''}${filet({ losange: true })}${desc ? `<p data-texte="description">${esc(desc)}</p>` : ''}${
    gestes.map((b, k) => enPlaque(b, d, { armee: b === arme, icone: d.icone(b.icone ?? (k ? 'interface/jouer' : 'scenario/voyage')) })).join('')}${icone ? `<div class="cachet">${sceau(d.icone(icone), 'moyen')}</div>` : ''}</div>`;
}

/** L'écran de la compagnie sur ses zones `z` ; `fermer`, la page a de quoi le fermer ; `salle`, elle laisse le kit
 *  peindre la salle ; `depart`, ce que lance une page sans campagnes à choisir. */
export function compagnieAComposer(z: Zones, d: DessinsDeLHote, { fermer, salle, depart, ...tenue }: TenueDeLaCompagnie & { fermer?: true; salle?: true; depart?: DepartDeLaCompagnie } = {}): string {
  const zone = (cle: keyof Zones) => (z[cle] ?? []) as readonly Element[];
  const entites = (cle: keyof Zones) => zone(cle).filter((e): e is Entite => e.type === 'entite');
  const boutons = (cle: keyof Zones) => zone(cle).filter((e): e is Bouton => e.type === 'bouton');

  const offertes = depart?.attend ? [] : PROVENANCES.filter((p) => entites(p.zone).length);
  const ouverte = offertes.find((p) => p.zone === tenue.provenance) ?? offertes[0];
  const recrues = ouverte ? entites(ouverte.zone) : [];
  const tours = Math.max(1, Math.ceil(recrues.length / EN_SALLE)), tour = (tenue.tour ?? 0) % tours;
  const enSalle = recrues.slice(tour * EN_SALLE, (tour + 1) * EN_SALLE), places = placesDeLaSalle(enSalle.length);
  const milieu = enSalle[Math.floor(enSalle.length / 2)], libre = (e?: Entite) => !!e && boutonsDe(e)[0]?.refus === null;
  const visee = enSalle.find((e) => e.id === tenue.recrue) ?? (libre(milieu) ? milieu : enSalle.find(libre) ?? milieu);
  const tourner = (sens: -1 | 1) => rond(d.icone(sens < 0 ? 'interface/precedent' : 'interface/suivant'), sens < 0 ? MOTS.precedent : MOTS.suivant, `data-tour-de-salle="${(tour + sens + tours) % tours}"`, 'petit', { ferme: tours === 1 });
  const gestes = (depart?.attend ? [] : [...boutons('groupe.gestes'), ...boutons('groupe.import')]).map((b) => enPlaque(b, d, { gauche: true, armee: b.presse })).join('');
  const recruter = `${offertes.length > 1 ? `<div class="deux">${offertes.map((p) => plaque(p.onglet, `data-provenance="${p.zone}" aria-pressed="${p === ouverte}"`, { armee: p === ouverte })).join('')}</div>` : ''}${
    ouverte ? `${glose({ texte: `${pluriel(enSalle.length, ouverte.un)} dans la salle, sur ${recrues.length}` })}<div class="tourne">${tourner(-1)}<span class="rubrique">${MOTS.autres}</span>${tourner(1)}</div>${filet()}` : ''}${
    dessinerLesElements(zone('groupe.avis'), d)}${gestes}`;

  const campagnes = entites('groupe.campagnes'), choisie = campagnes.find((c) => c.id === tenue.campagne) ?? campagnes[0];
  const avis = campagnes.filter((c) => c !== choisie).map((c) => `<button type="button" class="avis parchemin" data-campagne="${esc(c.id)}"${ligneDe(c, 'desc') ? ` data-bulle="${esc(ligneDe(c, 'desc'))}"` : ''}><i class="clou"></i>${
    c.icone ? picto(d.icone(c.icone), 17, 'var(--rouille)') : ''}${nom({ texte: esc(c.nom), cle: `campagne ${esc(c.nom)}` })}</button>`).join('');

  const [compagnie] = entites('groupe.titre'), jaugeDesPlaces = compagnie?.elements.find((x) => x.type === 'jauge' && x.id === 'places');
  const [tenues, taille] = jaugeDesPlaces?.type === 'jauge' ? [jaugeDesPlaces.courant, jaugeDesPlaces.max] : [0, 0];
  const heros = entites('groupe.heros'), sieges = zone('salon.sieges').filter((c) => c.type === 'choix' && c.id.startsWith('emplacement/'));
  const partir = heros.length > 0 && (depart ? depart.gestes[0] : choisie && boutonsDe(choisie)[0])?.refus === null ? `Le groupe peut partir à ${NOMBRES[heros.length] ?? heros.length}.` : '';
  const serrees = heros.length >= AU_BANDEAU;
  const libres = Array.from({ length: Math.max(0, Math.min(taille - tenues, Math.max(1, AU_BANDEAU - tenues))) }, (_, k) => {
    const siege = sieges[k];
    return {
      portrait: portrait(picto(d.icone('interface/ajouter'), 26, '', 1.4), 'libre', { taille: serrees ? 'petit' : 'grand' }), nom: MOTS.libre, sous: serrees ? '' : MOTS.personne,
      ...(siege?.type === 'choix' ? { suite: `<div class="siege" ${designe('choix', siege.id)}><span class="rubrique">${MOTS.siege}</span>${segments(siege.valeurs.map((v) => [v.id, esc(v.libelle), v.refus]), siege.valeurs.find((v) => v.presse)?.id ?? '', (cle) => gesteDuBouton(siege.valeurs.find((v) => v.id === cle)!))}</div>` } : k === 0 && partir && !serrees ? { dit: { texte: partir } } : {}),
    };
  });
  const surSaCase = (h: Entite) => {
    const siens = boutonsDe(h).filter((b) => !b.id.startsWith('fiche/'));
    return siens.length ? { suite: `<div class="gestes-de-la-case">${siens.map((b) => `<button type="button" ${gesteDuBouton(b)}${b.refus === null ? '' : ` disabled data-bulle="${esc(b.refus)}"`}>${picto(dessinDe(b, d), 12)}<span class="rubrique">${esc(b.libelle)}</span></button>`).join('')}</div>` } : {};
  };
  const sansGestes = (h: Entite): Entite => ({ ...h, elements: h.elements.filter((x) => (x.type !== 'bouton' || x.id.startsWith('fiche/')) && x.id !== 'blessures') });
  const regles = zone('groupe.coeur').flatMap((c) => (c.type === 'choix' ? [choixDesRegles({
    libelle: esc(c.libelle), valeurs: c.valeurs.map((b) => ({ libelle: esc(b.libelle), presse: b.presse, refus: b.refus === null ? null : esc(b.refus), attrs: `${gesteDuBouton(b)} aria-pressed="${b.presse}"` })),
  })] : [])).join('');

  return `<div class="compagnie-a-composer">${ecran({
    nom: esc(compagnie?.nom ?? ''), classe: 'lieu', ...(salle ? { decor: decorDeLaSalle(enSalle.map((e, k) => ({ x: CADRES.salle[0] + places[k][0], vise: e === visee })), heros.length) } : {}), ...(fermer ? { fermer: d.icone('interface/fermer') } : {}),
    cadres: [
      cartoucheAuTitre({ icone: d.icone('repos/chope'), nom: esc(compagnie?.nom ?? ''), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"', fin: regles, sous: [
        esc(ligneDe(compagnie, 'sous')),
        [jaugeDesPlaces?.type === 'jauge' ? esc(jaugeDesPlaces.texte) : '', puceDe(compagnie, 'bourse')].filter(Boolean).join(separateur())] }),
      recruter && cadre(recruter, { fond: 'bois', ruban: MOTS.recruter, classe: 'recruter', attrs: `data-piece="colonne-gauche" ${place(CADRES['colonne-gauche'])}` }),
      enSalle.length ? `<div class="salle-des-recrues" ${place(CADRES.salle)}>${enSalle.map((e, k) => recrue(e, places[k], e === visee, d)).join('')}</div>` : '',
      depart ? cadre(afficheDuDepart(depart, d), { fond: 'bois', ruban: MOTS.depart, classe: 'campagnes', attrs: `data-piece="campagnes" ${place(CADRES.campagnes)}` }) : choisie ? cadre(`${affiche(choisie, d)}${avis ? `<div class="avis-cloues">${avis}</div>` : ''}`, { fond: 'bois', ruban: MOTS.campagnes, classe: 'campagnes', attrs: `data-piece="campagnes" ${place(CADRES.campagnes)}` }) : '',
      bandeauDesHeros(heros.map(sansGestes), d, '', (h) => surSaCase(heros.find((x) => x.id === h.id)!), libres),
    ].join(''),
  })}</div>`;
}
