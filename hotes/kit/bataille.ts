/**
 * La bataille de masse au kit (MyEdO/game#7160, #4411) : le champ et ses Scènes, chacune ses postés et son geste ; à
 * droite la Puissance des deux armées, ce que le Round jouera et son facteur ; au bas le groupe, ou la fenêtre qui poste
 * un héros ou choisit le facteur ; le Test spectaculaire tombé, puis l'issue, en carton. Chaînes HTML que dessinent
 * `bataille.css` et `scene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Jauge } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { bouton, designe, gesteDuBouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { apercuDe, cadre, esc, jauge, plaque, retour, rond } from './kit';
import { filet, ligneDeListe, separateur } from './listes';
import { sceau } from './marques';
import { calque } from './paysage';
import { poste, recitDeLaScene } from './scene';
import { ligne, nom, rubrique, sousTitre } from './textes';
import { fenetreDeCombat } from './tour';

/** Le gabarit de la bataille de masse. */
export const BATAILLE = {
  cadres: [
    { role: 'cartouche', ruban: '', zones: ['fenetre.titre', 'fenetre.corps'] },
    { role: 'recit', ruban: 'Le terrain', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: 'Puissance', zones: ['fenetre.corps'] },
    { role: 'carton', ruban: 'Test spectaculaire de Puissance', zones: ['fenetre.corps', 'fenetre.gestes'] },
    { role: 'fenetre', ruban: '', zones: ['fenetre.corps'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même de la bataille. */
const MOTS = {
  terminee: 'La bataille est terminée', issue: 'Issue de la bataille', jouera: 'Ce que le Round jouera', groupe: 'Tout le groupe', personne: 'Personne', jouee: 'Jouée',
  bonus: 'Tests de Puissance ce Round', poster: 'poster un héros', poste: 'posté', auPoste: 'Au poste', libre: 'Libre · à poster', revenir: 'Revenir au champ',
  choisirUnFacteur: 'Choisir un facteur', contre: 'contre', ote: 'ôte', gagne: 'Victoire', perd: 'En fuite', detruite: 'Détruite', de: 'd100', puissance: 'Puiss.',
  choc: (allie: string, ennemi: string) => `Les Personnages réduisent l’ennemi de ${allie}, l’ennemi réduit les Personnages de ${ennemi}.`,
  fuite: 'Le côté adverse doit fuir, sous peine d’être détruit.',
};

/** Ce que l'écran tient hors de la partie : la Scène dont on règle les postes, ou `FACTEUR`, dans la fenêtre du bas. */
export interface TenueDeLaBataille { ouverte?: string }
const FACTEUR = 'bataille/choisirAlea';
type Zones = Partial<ZonesDeLEcran>;
type DuType<T extends Element['type']> = Extract<Element, { type: T }>;
const elementsDe = <T extends Element['type']>(es: readonly Element[], type: T) => es.filter((e): e is DuType<T> => e.type === type);
const choixDe = (es: readonly Element[], id: string) => es.find((e): e is Choix => (e.type === 'choix' || e.type === 'liste') && e.id === id);
const parId = <T extends Element['type']>(es: readonly Element[], type: T, id: string) => elementsDe(es, type).find((e) => e.id === id);
const ouvre = (cle: string) => `data-bataille="${esc(cle)}"`;

const SCENE = 'scene/';
/** Les postes d'une Scène, ses héros au choix ; absents : elle engage tout le groupe, ou s'est jouée. */
const postesDe = (sc: Entite) => choixDe(sc.elements, 'postes');
const postesTenus = (sc: Entite) => postesDe(sc)?.valeurs.filter((b) => b.presse) ?? [];
const engagerDe = (sc: Entite) => parId(sc.elements, 'bouton', 'engager')!;
const dessinDe = (sc: Entite, d: DessinsDeLHote) => d.icone(sc.icone ?? 'objet/arme');

/** Le nombre de Scènes d'une rangée du champ ; au-delà, elles se tiennent sur deux, à la place du récit. */
const SCENES_PAR_RANGEE = 3;

/** Une Scène du champ : ses postés, la place qu'elle offre encore, son effet et sa position, son engagement ; `armee`,
 *  celle qui s'engage. */
function sceneDuChamp(sc: Entite, { armee, ouverte, libres }: { armee: boolean; ouverte: boolean; libres: ReadonlySet<string> }, d: DessinsDeLHote): string {
  const effet = parId(sc.elements, 'puce', 'effet'), engager = engagerDe(sc), postes = postesDe(sc);
  const jouee = sc.ton === 'reussite';
  return poste({
    nom: esc(sc.nom), sous: esc(effet?.libelle ?? ''), etat: esc(parId(sc.elements, 'puce', 'position')?.libelle ?? ''),
    icone: dessinDe(sc, d), ferme: jouee, vise: armee,
    tenants: postesTenus(sc).map((b) => d.portrait(b.sur ?? '', 'moyen', armee)),
    ...(postes?.valeurs.some((b) => !b.presse && libres.has(b.sur ?? '')) ? { plus: d.icone('interface/ajouter') } : {}),
    geste: bouton({ ...engager, focus: armee }, d, 'petite'),
    tete: postes ? `${ouvre(sc.id)} aria-expanded="${ouverte}" aria-label="${esc(`${sc.nom} · ${MOTS.poster}`)}"` : '',
    attrs: `${designe('entite', sc.id)} data-mobile${apercuDe(effet?.apercu)}`,
  });
}

/** La Puissance d'une armée sur sa jauge, et le bonus de ses Tests ce Round. */
const armeeEnLignes = (a: Entite): string => {
  const p = parId(a.elements, 'jauge', 'puissance'), bonus = parId(a.elements, 'puce', 'bonus');
  return `${ligne({ libelle: esc(a.nom), valeur: esc(p?.texte ?? ''), variante: 'mesure', format: 'nombre', dessous: p ? jauge(p.courant / Math.max(1, p.max), { teinte: a.id === 'armee/allie' ? 'or' : 'cire', taille: 'forte' }) : '' })}${bonus ? ligne({ libelle: MOTS.bonus, valeur: esc(bonus.valeur ?? ''), format: 'nombre' }) : ''}`;
};

/** Le facteur du Round : tombé, son nom et son texte ; à poser, le geste qui le tire et le rond qui le fait choisir. */
function facteur(corps: readonly Element[], ouverte: boolean, d: DessinsDeLHote): string {
  const pose = parId(corps, 'ligne', 'bataille/alea');
  if (pose) return `${rubrique({ texte: esc(pose.texte) })}<p>${esc(pose.detail ?? '')}</p>`;
  const tirer = parId(corps, 'bouton', 'bataille/tirerAlea');
  return tirer ? `<div class="facteur">${plaque(esc(tirer.libelle), gesteDuBouton(tirer), { icone: d.icone('navigation/des'), fermee: tirer.refus !== null, titre: esc(tirer.refus ?? '') })}${choixDe(corps, FACTEUR) ? rond(d.icone('interface/reglages'), MOTS.choisirUnFacteur, `${ouvre(FACTEUR)} aria-expanded="${ouverte}"`, 'moyen', { arme: ouverte }) : ''}</div>` : '';
}

/** Une armée au carton : son sceau, son nom, ce qu'il lui reste ou ce qu'elle visait, et ce que cela vaut. */
const ost = (a: Entite, cote: '' | 'droite', { chiffre, de, sous, dit, gagne }: { chiffre: string; de: string; sous: string; dit: string; gagne: boolean }): string =>
  `<div class="ost ${cote}" data-id="${esc(a.id)}">${sceau(chiffre, 'maitre', { etat: gagne ? 'reussite' : '', de })}<div>${nom({ texte: esc(a.nom) })}${sousTitre({ texte: sous })}<div class="vaut${gagne ? ' reussite' : ''}">${dit}</div></div></div>`;

/** Le Test spectaculaire de l'armée `a` : son dé, sa Puissance et son bonus, son verdict et ce qu'il ôte. */
function chocDe(a: Entite, cote: '' | 'droite'): string {
  if (!a.choc) return '';
  const { jet, ote } = a.choc, bonus = jet.modificateurs.map((p) => ` ${p.valeur}`).join('');
  return ost(a, cote, { chiffre: esc(jet.resultat ?? ''), de: MOTS.de, sous: esc(`${jet.libelle} ${jet.cible ?? ''}${bonus}`), gagne: jet.ton === 'reussite',
    dit: `<b>${[jet.verdict, jet.dr].flatMap((x) => (x ? [esc(x)] : [])).join(separateur())}</b>${separateur()}${MOTS.ote} ${esc(ote)}` });
}

/** Le carton du Test spectaculaire tombé, ou de l'issue : les deux armées de part et d'autre de ce qui les départage. */
function carton([allie, ennemi]: readonly [Entite, Entite], corps: readonly Element[], gestes: string): string {
  const puissance = (a: Entite): Jauge | undefined => parId(a.elements, 'jauge', 'puissance');
  const aTerre = (a: Entite): boolean => puissance(a)?.courant === 0;
  const issue = parId(corps, 'ligne', 'bataille/issue');
  const milieu = (sur: string, mot: string, phrase: string) => `<div class="milieu">${sousTitre({ texte: esc(sur) })}<div class="mot gothique">${esc(mot)}</div>${phrase ? `<p data-texte="phrase d'issue">${esc(phrase)}</p>` : ''}</div>`;
  const reste = (a: Entite, cote: '' | 'droite', gagne: boolean) => ost(a, cote, { chiffre: String(puissance(a)?.courant ?? ''), de: MOTS.puissance, gagne,
    sous: esc(puissance(a)?.texte.split(' · ')[1] ?? ''), dit: issue?.ton === 'neutre' ? '' : `<b>${gagne ? MOTS.gagne : aTerre(a) ? MOTS.detruite : MOTS.perd}</b>` });
  const contenu = issue
    ? `${reste(allie, '', issue.ton === 'reussite')}${milieu(issue.detail ?? '', issue.texte, issue.ton === 'neutre' || aTerre(allie) || aTerre(ennemi) ? '' : MOTS.fuite)}${reste(ennemi, 'droite', issue.ton === 'echec')}`
    : `${chocDe(allie, '')}${milieu(parId(corps, 'ligne', 'bataille/round')?.texte ?? '', `${puissance(allie)?.courant} ${MOTS.contre} ${puissance(ennemi)?.courant}`, MOTS.choc(allie.choc?.ote ?? '', ennemi.choc?.ote ?? ''))}${chocDe(ennemi, 'droite')}`;
  return cadre(`<div class="osts">${contenu}</div><div class="gestes">${gestes}</div>`, { fond: 'parchemin', ruban: issue ? MOTS.issue : BATAILLE.cadres[3].ruban, attrs: `id="epreuve" data-piece="carton" ${place(CADRES.carton)}` });
}

/** La fenêtre des postes de la Scène `sc` : chaque héros, le Test qu'il y ferait, qui l'y poste ou l'en retire. */
const fenetreDesPostes = (sc: Entite, postes: Choix, d: DessinsDeLHote): string => fenetreDeCombat({
  'fenetre.titre': [{ type: 'ligne', id: 'titre', ton: 'neutre', texte: `${sc.nom} · ${MOTS.poster}`, detail: null, touche: null }],
  'fenetre.corps': [{ ...postes, libelle: '', valeurs: postes.valeurs.map((b): Bouton => ({ ...b, page: { type: 'entite', id: 'heros', ton: 'neutre', nom: b.libelle, elements: [
    { type: 'portrait', id: 'portrait', combattant: b.sur ?? '' },
    ...(b.exige ? [{ type: 'ligne' as const, id: 'test', ton: 'neutre' as const, texte: b.exige, detail: null, touche: null }] : []),
    ...(b.presse ? [{ type: 'puce' as const, id: 'marque', ton: 'neutre' as const, libelle: MOTS.poste, valeur: null, detail: null, jeu: null }] : []),
  ] } })) }],
  'fenetre.gestes': [{ ...engagerDe(sc), focus: true }],
}, d);

/** La fenêtre qui choisit le facteur du Round, son texte au survol. */
const fenetreDuFacteur = (facteurs: Choix, d: DessinsDeLHote): string => fenetreDeCombat({
  'fenetre.titre': [{ type: 'ligne', id: 'titre', ton: 'neutre', texte: facteurs.libelle, detail: null, touche: null }],
  'fenetre.corps': [{ ...facteurs, type: 'choix', libelle: '' }], 'fenetre.gestes': [],
}, d);

/** L'écran de la bataille sur ses zones `z` (`BATAILLE`), l'`avis` de l'hôte en tête du récit, sur le `decor` que l'hôte
 *  peint. */
export function bataille(z: Zones, d: DessinsDeLHote, { avis = '', decor = '', ouverte = '' }: TenueDeLaBataille & { avis?: string; decor?: string } = {}): string {
  const corps = z['fenetre.corps'] ?? [], entites = elementsDe(corps, 'entite');
  const allie = entites.find((e) => e.id === 'armee/allie'), ennemi = entites.find((e) => e.id === 'armee/ennemi');
  if (!allie || !ennemi) return '';
  const scenes = entites.filter((e) => e.id.startsWith(SCENE)), issue = parId(corps, 'ligne', 'bataille/issue');
  const enCarton = !!issue || !!allie.choc;
  const reglee = scenes.find((sc) => sc.id === ouverte && postesDe(sc)), facteurs = ouverte === FACTEUR ? choixDe(corps, FACTEUR) : undefined;
  const gestes = elementsDe(corps, 'bouton').filter((b) => b.id.startsWith('bataille/geste/')), terminer = elementsDe(z['fenetre.gestes'] ?? [], 'bouton').find((b) => b.id.startsWith('fenetreFermer'));

  const engageable = (sc: Entite) => engagerDe(sc).refus === null;
  const armee = reglee ?? scenes.find((sc) => engageable(sc) && postesTenus(sc).length) ?? scenes.find(engageable);
  const posteDe = (id: string) => scenes.find((sc) => postesTenus(sc).some((b) => b.sur === id));
  const libres = new Set(scenes.flatMap((sc) => postesDe(sc)?.valeurs ?? []).flatMap((b) => (b.sur && !posteDe(b.sur) ? [b.sur] : [])));
  const enRangees = scenes.length > SCENES_PAR_RANGEE;
  const terrain = parId(corps, 'ligne', 'bataille/terrain')?.texte;

  const qui = (sc: Entite) => (sc.ton === 'reussite' ? MOTS.jouee : postesDe(sc) ? postesTenus(sc).map((b) => esc(b.libelle.split(' ')[0])).join(', ') || MOTS.personne : MOTS.groupe);
  const menace = parId(corps, 'ligne', 'bataille/menace')?.texte;
  const [armer, ...autres] = gestes;
  const enPlaque = (b: Bouton, arme: boolean) => bouton({ ...b, focus: arme, ...(b.sur ? { libelle: `${b.libelle} : ${z['groupe.heros']?.find((h) => h.id === `heros/${b.sur}`)?.nom.split(' ')[0] ?? ''}` } : {}) }, d);
  const panneau = () => cadre(colonneAuxPlaces('colonne-droite', {
    corps: `${armeeEnLignes(allie)}${armeeEnLignes(ennemi)}${filet({ fondu: true })}${menace ? `<p class="menace">${esc(menace)}</p>` : ''}
    ${rubrique({ texte: MOTS.jouera })}${scenes.map((sc) => ligneDeListe({ marque: rond(dessinDe(sc, d), esc(sc.nom), '', 'menu', { arme: true, marque: true }), nom: esc(sc.nom), fin: `<span class="rubrique">${qui(sc)}</span>` })).join('')}
    ${facteur(corps, !!facteurs, d)}${enRangees && terrain ? `${rubrique({ texte: BATAILLE.cadres[1].ruban })}<p>${esc(terrain)}</p>` : ''}`,
    geste: armer ? plaque(esc(armer.libelle), gesteDuBouton(armer), { armee: !reglee, icone: d.icone('objet/arme'), fermee: armer.refus !== null, titre: esc(armer.refus ?? '') }) : '',
  }), { fond: 'bois', ruban: BATAILLE.cadres[2].ruban, attrs: `id="puissance" data-piece="colonne-droite" ${place(CADRES['colonne-droite'])}` });

  const dit = (h: Entite) => {
    const id = h.id.slice('heros/'.length), sc = enCarton ? undefined : posteDe(id);
    return sc ? { dit: { icone: dessinDe(sc, d), texte: `${MOTS.auPoste} : ${esc(sc.nom)}` } } : !enCarton && libres.has(id) ? { attend: MOTS.libre } : {};
  };
  return `<div class="bataille-de-masse">${ecran({
    nom: esc(z['fenetre.titre']?.[0]?.texte ?? ''), classe: BATAILLE.classe, decor,
    cadres: [
      cartoucheAuTitre({ icone: d.icone('objet/arme'), nom: esc(z['fenetre.titre']?.[0]?.texte ?? ''), sous: esc(parId(corps, 'ligne', 'bataille/round')?.texte ?? MOTS.terminee), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
      ...(enCarton ? [avis, carton([allie, ennemi], corps, issue ? (terminer ? enPlaque(terminer, true) : '') : [...autres.map((b) => enPlaque(b, true)), enPlaque(armer, false)].join(''))] : [
        recitDeLaScene({ avis, ...(terrain && !enRangees ? { sur: BATAILLE.cadres[1].ruban, textes: [esc(terrain)] } : {}) }),
        `<div class="champ-des-scenes${enRangees ? ' en-rangees' : ''}">${scenes.map((sc) => sceneDuChamp(sc, { armee: sc === armee, ouverte: sc === reglee, libres }, d)).join('')}</div>`,
        panneau(),
      ]),
      reglee ? fenetreDesPostes(reglee, postesDe(reglee)!, d) : facteurs ? fenetreDuFacteur(facteurs, d) : bandeauDesHeros(z['groupe.heros'] ?? [], d, '', dit),
      reglee || facteurs ? retour(MOTS.revenir, d.icone('scenario/siege'), `data-piece="retour" ${place(CADRES.retour)} ${ouvre('')}`)
        : terminer && !issue ? retour(esc(terminer.libelle), d.icone('interface/sortir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(terminer)}`) : '',
    ].join(''),
  })}</div>`;
}

/** Des hommes en rangs d'un bout à l'autre d'une pente, vus de loin : leur centre, leurs pieds et leur taille. */
const troupe = (nombre: number, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], taille: number): string => Array.from({ length: nombre }, (_, k) => {
  const part = (k + 0.5) / nombre, rang = k % 3;
  return `<use href="#homme-d-armes${(k * 7) % 5 < 3 ? '-lance' : ''}" transform="translate(${Math.round(x0 + (x1 - x0) * part + ((k * 11) % 7) - 3)} ${Math.round(y0 + (y1 - y0) * part + rang * 14 * taille)}) scale(${(taille * (0.92 + rang * 0.08)).toFixed(2)})"/>`;
}).join('');
const creneaux = (x0: number, x1: number, y: number): string => Array.from({ length: Math.ceil((x1 - x0) / 27) }, (_, k) => `<path d="M${x0 + k * 27} ${y}v-13h15v13z"/>`).join('');
const banniere = (x: number, y: number, teinte: string): string => `<path d="M${x} ${y}v-104" stroke="#07050a" stroke-width="2.5"/><path d="M${x} ${y - 104}h34l-8 11 8 11h-34z" fill="${teinte}"/>`;
const HOMME = '<circle cy="-74" r="8"/><path d="M-9 -64h18l5 34-6 2 3 28h-8l-4-24-5 24h-8l5-30-6-2z"/>';
/** La plaine devant les remparts : la horde sur sa pente, la garnison devant sa porte. */
const CHAMP = `<svg aria-hidden="true" class="champ" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice">
  <defs><symbol id="homme-d-armes" overflow="visible">${HOMME}</symbol><symbol id="homme-d-armes-lance" overflow="visible">${HOMME}<path d="M14 -96h2v96h-2z"/></symbol>
  <linearGradient id="boue-du-champ" x2="0" y2="1"><stop stop-color="#4c4231"/><stop offset=".4" stop-color="#2d251b"/><stop offset="1" stop-color="#0d0a07"/></linearGradient></defs>
  <path d="M0 352h1280v368H0z" fill="url(#boue-du-champ)"/>
  <path d="M0 236c150 22 340 84 580 132L0 430z" fill="#1d1b16"/>
  <g fill="#0a090b">${troupe(66, [10, 268], [530, 366], 0.4)}</g>${banniere(205, 306, '#7c1f14')}${banniere(318, 340, '#7c1f14')}${banniere(84, 280, '#5f1a12')}
  <g fill="#15161a"><path d="M832 244h448v148H832z"/>${creneaux(832, 1280, 244)}<path d="M752 194h96v200h-96z"/>${creneaux(746, 852, 194)}</g>
  <path d="M784 394v-40a14 14 0 0 1 28 0v40z" fill="#07070a"/>${banniere(800, 194, '#a8842f')}
  <g fill="#07060a">${troupe(26, [600, 404], [990, 416], 0.62)}</g>
  <path d="M0 720V640q160-22 320 0t330 0 320 0 310 0v80z" fill="#080604"/></svg>`;
/** Le champ de bataille au fond d'un écran. */
export const decorDeLaBataille = (d: DessinsDeLHote): string => `<div class="paysage-de-la-bataille">${calque(d.paysage(['ciel-soir', 'relief-collines-ombre', 'voile-coins']))}${CHAMP}</div>`;

/** La bataille que tient le panneau `disposition` de l'hôte ; vide pour tout autre. */
export function batailleDuPanneau(z: Zones, d: DessinsDeLHote, disposition: string, avis: string, tenue: TenueDeLaBataille = {}): string {
  return disposition === 'batailleDeMasse' ? bataille(z, d, { ...tenue, avis, decor: decorDeLaBataille(d) }) : '';
}
