/**
 * L'exploration d'un lieu au kit (MyEdO/game#7160) : le lieu au cartouche, ce qui est à portée sur la scène, les gestes
 * du groupe au bord gauche, le regard et les écrans à ouvrir au bord droit, le journal ; au bas, le groupe, ou ce qui
 * tient la main : la conversation, la fenêtre d'un jet ou d'un choix, le partage d'une fouille ; le document remis en
 * carton au-dessus du groupe. Chaînes HTML que dessinent `exploration.css` et `scene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Choix, Element, Entite, Jauge, Ligne, Puce } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES, cartoucheAuTitre, ecran, fenetreDuBas, place } from './ecran';
import { bouton, designe, dessinerLesElements, gesteDuBouton, texteSurvole, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { apercu, apercuDe, cadre, esc, jauge, ouvrir, picto, plaque, retour, rond } from './kit';
import { filet, separateur } from './listes';
import { sceau } from './marques';
import { defile, pasDePage } from './pages';
import { segments } from './saisies';
import { marqueDeScene, poste } from './scene';
import { glose, nom, rubrique, sousTitre, titre } from './textes';
import { autre, fenetreDeCombat, heros } from './tour';

/** Le gabarit de l'exploration ; chaque geste d'`exploration.gestes` à sa `place` (`Bouton.place`). */
export const EXPLORATION = {
  titre: { icone: 'scenario/ville', zone: 'exploration.lieu' },
  cadres: [
    { role: 'gestes-du-groupe', ruban: '', zones: ['exploration.gestes'] },
    { role: 'journal', ruban: 'Journal', zones: ['journal.lignes'] },
    { role: 'carton', ruban: 'Document', zones: ['fenetre.titre', 'fenetre.corps', 'fenetre.gestes'] },
    { role: 'fenetre', ruban: 'Dialogue', zones: ['dialogue.heros', 'dialogue.orateur', 'dialogue.replique', 'dialogue.reponses', 'fenetre.etape', 'fenetre.reglages'] },
  ],
  socle: ['groupe.heros'],
  classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même à l'exploration. */
const MOTS = {
  regard: 'Regard', clic: 'clic', ouClic: 'ou clic', repartis: 'répartis entre les bourses', donner: 'Une case donne l’objet à ce héros',
};

/** Le regard que l'hôte tient sur sa scène : ses valeurs, la touche qui passe au suivant ; `mire`, par les yeux du
 *  meneur, la touche qui joue ce que vise le point de mire. */
export interface RegardSurLaScene { choix: Choix; touche: string; mire?: string }

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

const ligneDe = (e: Entite | undefined, id: string): Ligne | undefined => e?.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id);
const puceDe = (e: Entite | undefined, id: string): Puce | undefined => e?.elements.find((x): x is Puce => x.type === 'puce' && x.id === id);
const portraitDe = (e: Entite | undefined, d: DessinsDeLHote, taille: 'menu' | 'grand'): string => {
  const visage = e?.elements.find((x) => x.type === 'portrait');
  return visage ? d.portrait(visage.combattant, taille) : '';
};
const touche = (t: string): string => `<kbd class="touche chiffres">${esc(t)}</kbd>`;
/** Ce qui suit la chose `sur` de la scène, à l'ancre `ancre`. */
const surLaScene = (piece: string, sur: string, ancre: 'scene' | 'survol' = 'scene'): string => `data-piece="${esc(piece)}" data-mobile data-ancre="${ancre}" data-sur="${esc(sur)}"`;

/** Le parchemin ouvert à côté de la chose `sur`. */
const aCote = (sur: string, nomme: string, corps: string): string => apercu({ nom: esc(nomme), corps }, { vers: 'gauche', attrs: surLaScene('apercu', sur, 'survol') });

/** Une chose à portée (`place` `champ`) : sa marque ; celle que l'Entrée joue (`focus`), son nom et son geste en poste ;
 *  survolée (`survol`), ce qu'on en sait et son geste, sans sa marque sous le point de mire. */
function choseDeLaScene(b: Bouton, d: DessinsDeLHote, survol: string | undefined, regard: RegardSurLaScene | undefined): string {
  const icone = d.icone(b.icone ?? 'interface/oeil');
  const nomme = b.page?.nom ?? b.libelle, geste = ligneDe(b.page, 'geste')?.texte ?? b.libelle, savoir = ligneDe(b.page, 'savoir')?.texte;
  const sur = b.sur ?? '';
  if (b.focus) return poste({ nom: esc(nomme), sous: esc(geste), icone, vise: true, attrs: `${surLaScene(`chose ${nomme}`, sur)} ${gesteDuBouton(b)}` });
  const survolee = b.id === survol;
  const marque = survolee && regard?.mire ? '' : marqueDeScene(icone, `${surLaScene(`marque ${nomme}`, sur)} ${gesteDuBouton(b)}${apercuDe({ nom: nomme, ...(savoir ? { texte: savoir } : {}), pied: geste })}`);
  return marque + (survolee ? aCote(sur, nomme, `<p>${esc(savoir ?? '')}</p>
    <div class="geste">${rond(icone, esc(geste), '', 'menu', { arme: true, marque: true })}${esc(geste)}<em>${regard?.mire ? `${touche(regard.mire)} ${MOTS.ouClic}` : MOTS.clic}</em></div>`) : '');
}

/** Le regard tenu parmi ceux de l'hôte, et sa touche. */
const cartoucheDuRegard = ({ choix, touche: t }: RegardSurLaScene): string => {
  const pressee = choix.valeurs.find((b) => b.presse)?.id ?? '';
  return cadre(`<span class="rubrique">${MOTS.regard}</span>${segments(choix.valeurs.map((b) => [b.id, esc(b.libelle), b.refus]), pressee, (id) => gesteDuBouton(choix.valeurs.find((b) => b.id === id)!))}${touche(t)}`,
    { fond: 'bois', ferre: false, attrs: `id="regard" data-piece="regard" ${place(CADRES.regard)}` });
};

/** Le journal du lieu, la ligne neuve en dernier ; la borne d'un moment (`alerte`) à part. */
const journalDuLieu = (lignes: readonly Ligne[]): string => (lignes.length
  ? `<div id="fil" data-piece="journal" ${place(CADRES.journal)}>${rubrique({ texte: EXPLORATION.cadres[1].ruban })}${defile(lignes.map((l, k) =>
    `<p class="${l.ton === 'alerte' ? 'moment ' : k === lignes.length - 1 ? '' : 'vieux '}ombre">${texteSurvole(l)}</p>`).join(''), { classe: 'au-pied', liste: true })}</div>` : '');

/** Le document remis (`lecture`, ce qu'il est à sa `page`) : son titre, sa `provenance`, son texte paginé, sa
 *  `signature` ; au pied, où il se relit (`consigne`, une puce à son dessin), les gestes, et son sceau. */
function documentRemis(z: Zones, lecture: Ligne, d: DessinsDeLHote): string {
  const p = lecture.page;
  const provenance = p?.elements.flatMap((x) => (x.type === 'ligne' && x.id.startsWith('provenance') ? [esc(x.texte)] : [])) ?? [];
  const signature = ligneDe(p, 'signature'), consigne = puceDe(p, 'consigne'), scelle = puceDe(p, 'sceau')?.icone;
  const paragraphes = lecture.texte.split(/\n{2,}/).map((t, k) => `<p data-texte="document ${k + 1}">${esc(t)}</p>`).join('');
  return cadre(`
    <div class="tete">${titre({ texte: (z['fenetre.titre'] ?? []).map((l) => esc(l.texte)).join(' '), cle: 'titre du document' })}<span class="rubrique">${provenance.join(separateur())}</span></div>
    ${filet({ losange: true })}
    ${defile(`${paragraphes}${signature ? `<p class="signe">${esc(signature.texte).replace(/\n/g, '<br>')}</p>` : ''}`, { classe: 'pages texte', liste: true })}
    <div class="pied">${pasDePage(pasDes(d), { classe: 'folio' })}${consigne ? `<div class="note">${consigne.icone ? rond(d.icone(consigne.icone), esc(consigne.valeur ?? ''), '', 'menu', { arme: true, marque: true }) : ''}${glose({ texte: esc(consigne.libelle) })}</div>` : ''}
      ${gestesDeLaFenetre(z, d, 'moyenne')}${scelle ? sceau(d.icone(scelle), 'maitre') : ''}</div>`,
  { fond: 'parchemin', ruban: EXPLORATION.cadres[2].ruban, attrs: `id="document" data-pagine data-piece="carton" ${place(CADRES.carton)}` });
}

/** Les dessins des pas d'une page à l'autre. */
const pasDes = (d: DessinsDeLHote) => ({ precedent: d.icone('interface/precedent'), suivant: d.icone('interface/suivant') });
/** Les gestes de la fenêtre en plaques. */
const gestesDeLaFenetre = (z: Zones, d: DessinsDeLHote, taille: 'moyenne' | 'geste'): string =>
  (z['fenetre.gestes'] ?? []).map((e) => (e.type === 'bouton' ? bouton(e, d, taille) : dessinerLesElements([e], d))).join('');

/** La réponse `b` d'une conversation, la `k`-ième : le Test qu'elle demande (`test`) en tête, ce qu'elle coûte (`prix`)
 *  au bout, fermée de sa raison. */
const reponse = (b: Bouton, k: number, d: DessinsDeLHote, survol: string | undefined): string => {
  const test = puceDe(b.page, 'test'), prix = puceDe(b.page, 'prix');
  const annonce = test ? `<span class="annonce">${picto(d.icone(test.icone ?? 'navigation/d10'), 14)}${[test.libelle, test.valeur].flatMap((t) => (t ? [esc(t)] : [])).join(separateur())}</span>` : '';
  return plaque(`<span class="dit">${annonce}<span data-texte="réponse ${k + 1}">${esc(b.page?.nom ?? b.libelle)}</span></span>`, gesteDuBouton(b),
    { numero: String(k + 1), survol: b.id === survol, fermee: b.refus !== null, titre: esc(b.refus ?? ''), prix: esc(prix?.valeur ?? ''), taille: 'petite', gauche: true });
};

/** La conversation : le héros qui parle (`dialogue.heros`), ce qu'il peut répondre, l'interlocuteur et sa réplique. */
function conversation(z: Zones, d: DessinsDeLHote, survol: string | undefined): string {
  const [qui] = z['dialogue.heros'] ?? [], [orateur] = z['dialogue.orateur'] ?? [], [replique] = z['dialogue.replique'] ?? [];
  return fenetreDuBas(EXPLORATION.cadres[3].ruban, {
    gauche: qui && heros(qui, d),
    centre: `<div class="reponses defile-au-besoin">${(z['dialogue.reponses'] ?? []).map((b, k) => reponse(b, k, d, survol)).join('')}</div>`,
    droite: autre({ type: 'entite', id: 'orateur', nom: orateur?.texte ?? '', ton: 'neutre', elements: [...(orateur?.page?.elements ?? []), ...(replique ? [{ ...replique, id: 'replique' }] : [])] }, d),
  }, []);
}

/** La charge d'un héros au partage : son portrait, son nom, son Encombrement, en rouge quand il est plein. */
function charge(e: Entite, d: DessinsDeLHote): string {
  const enc = e.elements.find((x): x is Jauge => x.type === 'jauge');
  const plein = !!enc && enc.courant >= enc.max;
  return `<div class="col" data-bulle="${esc(e.nom)}">${portraitDe(e, d, 'menu')}<div class="q">${nom({ texte: esc(e.nom), taille: 'petit' })}${enc ? `<span class="chiffres${plein ? ' plein' : ''}">${esc(`${enc.libelle} ${enc.texte}`)}</span>${jauge(enc.courant / Math.max(1, enc.max), { teinte: plein ? 'cire' : 'or' })}` : ''}</div></div>`;
}

/** Un objet trouvé (`c`) : son dessin, son nom, son Encombrement, puis une prise par preneur, celle qui le tient cochée. */
const objetAPartager = (c: Choix, d: DessinsDeLHote): string => {
  const enc = puceDe(c.page, 'enc');
  return `<div class="objet" ${designe('choix', c.id)}><div class="ic">${picto(d.icone(c.icone ?? 'objet/divers'), 17)}</div><div class="t">${nom({ texte: esc(c.libelle), taille: 'petit', cle: `objet ${esc(c.libelle)}` })}${enc ? `<span class="chiffres">${esc(`${enc.libelle} ${enc.valeur ?? ''}`)}</span>` : ''}</div></div>${c.valeurs.map((v) =>
    `<button type="button" class="prise" ${gesteDuBouton(v)} aria-label="${esc(v.libelle)}" aria-pressed="${v.presse}" data-bulle="${esc(v.refus ?? v.libelle)}"${v.refus === null ? '' : ' disabled'}>${v.presse ? picto(d.icone('interface/fait'), 14) : ''}</button>`).join('')}`;
};

/** La fouille (`e`) : ce qu'on trouve, l'argent réparti (`argent`) et à qui va ce qui reste à gauche ; au large, le
 *  partage, une colonne par héros à sa charge (`charge/<id>`) et une dernière pour ce qu'on laisse. */
function fouille(z: Zones, e: Entite, d: DessinsDeLHote): string {
  const charges = (z['fenetre.corps'] ?? []).filter((x): x is Entite => x.type === 'entite' && x.id.startsWith('charge/'));
  const objets = (z['fenetre.reglages'] ?? []).filter((x): x is Choix => x.type === 'choix');
  const texte = ligneDe(e, 'texte'), argent = puceDe(e, 'argent'), reste = ligneDe(e, 'reste'), laisser = objets[0]?.valeurs[charges.length];
  return fenetreDuBas((z['fenetre.titre'] ?? []).map((l) => esc(l.texte)).join(' '), {
    gauche: `<div class="trouve">${titre({ texte: esc(e.nom), cle: 'butin titre' })}${sousTitre({ texte: esc(ligneDe(e, 'par')?.texte ?? '') })}
      ${texte ? `<p data-texte="butin récit">${esc(texte.texte)}</p>` : ''}
      ${argent ? `<div class="bourse">${sceau(d.icone('marchand/pieces'))}<span><b class="chiffres">${esc(argent.libelle)}</b> ${MOTS.repartis}</span></div>` : ''}
      ${reste ? `<div class="reste">${esc(reste.texte)}</div>` : ''}</div>`,
    large: `<div class="partage${charges.length > 4 ? ' serre' : ''}" style="--heros:${charges.length}"><div class="tete-o rubrique">${MOTS.donner}</div>${charges.map((c) => charge(c, d)).join('')}${laisser ? `<div class="col laisser">${picto(d.icone('interface/fermer'), 15)}<b>${esc(laisser.libelle)}</b></div>` : ''}
      <div class="objets-trouves defile-au-besoin">${objets.map((o) => objetAPartager(o, d)).join('')}</div></div>`,
  }, (z['fenetre.gestes'] ?? []).map((g) => (g.type === 'bouton' ? bouton(g, d, 'geste') : dessinerLesElements([g], d))), { classe: 'fouille' });
}

/** Ce qui tient la main au bas de l'écran : la conversation, le partage d'une fouille, ou la fenêtre d'un jet ou d'un
 *  choix (`fenetreDeCombat`) ; vide, rien ne la tient. */
export function fenetreDuRecit(z: Zones, d: DessinsDeLHote, survol?: string): string {
  if (z['dialogue.replique']?.length || z['dialogue.reponses']?.length) return conversation(z, d, survol);
  const trouve = z['fenetre.corps']?.find((e): e is Entite => e.type === 'entite' && e.id === 'fouille');
  if (trouve) return fouille(z, trouve, d);
  return fenetreDeCombat({ ...z, 'fenetre.corps': z['fenetre.corps']?.filter((e) => !estLInvite(e)) }, d);
}
/** Ce qu'une fenêtre dit d'une chose de la scène, à côté d'elle. */
const estLInvite = (e: Element): e is Entite => e.type === 'entite' && e.id.startsWith('invite/');

/** Les gestes du groupe que la situation ouvre, en colonne au bord gauche. */
const gestesDuGroupe = (gestes: readonly Bouton[], d: DessinsDeLHote): string => {
  const ronds = gestes.map((g) => `<div>${rond(d.icone(g.icone ?? 'interface/jouer'), esc(g.libelle), gesteDuBouton(g), 'grand', { ferme: g.refus !== null, bulle: esc(g.refus ?? g.libelle) })}<span class="rubrique ombre">${esc(g.libelle)}</span></div>`).join('');
  return `<div id="gestes-groupe" data-piece="gestes-du-groupe" ${place(CADRES['gestes-du-groupe'])}>${gestes.length > GESTES_EN_VUE ? defile(ronds) : ronds}</div>`;
};
/** Les gestes du groupe que tient leur cadre sans défiler. */
const GESTES_EN_VUE = 3;
/** Les places des écrans à ouvrir, dans leur ordre. */
const ECRANS = ['ouvrir-1', 'ouvrir-2'] as const;

/** L'écran de l'exploration sur ses zones `z` (`EXPLORATION`) ; `regard`, celui que l'hôte tient sur sa scène ; `survol`,
 *  l'id du geste survolé. */
export function exploration(z: Zones, d: DessinsDeLHote, { regard, survol }: { regard?: RegardSurLaScene; survol?: string } = {}): string {
  const [lieu] = z['exploration.lieu'] ?? [];
  const a = (p: Bouton['place']) => (z['exploration.gestes'] ?? []).filter((b) => b.place === p);
  const [sortie] = a('retour'), gestes = a('gestes');
  const lecture = z['fenetre.corps']?.find((e): e is Ligne => e.type === 'ligne' && e.id === 'lecture');
  const fenetre = lecture ? '' : fenetreDuRecit(z, d, survol);
  return ecran({
    nom: lieu?.nom ?? '', classe: EXPLORATION.classe,
    cadres: [
      lieu ? cartoucheAuTitre({ icone: d.icone(lieu.icone ?? EXPLORATION.titre.icone), nom: esc(lieu.nom), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"', sous: esc(ligneDe(lieu, 'sous')?.texte ?? '') }) : '',
      regard ? cartoucheDuRegard(regard) : '',
      ...ECRANS.map((role, k) => { const b = a('ecrans')[k]; return b ? ouvrir(esc(b.libelle), d.icone(b.icone ?? 'interface/oeil'), `data-piece="${role}" ${place(CADRES[role])} ${gesteDuBouton(b)}`) : ''; }),
      ...a('champ').map((b) => choseDeLaScene(b, d, survol, regard)),
      ...(z['fenetre.corps'] ?? []).filter(estLInvite).map((e) => aCote(e.id.slice('invite/'.length), e.nom, e.elements.map((x) => (x.type === 'ligne' ? `<p data-texte="invite">${esc(x.texte)}</p>` : '')).join(''))),
      regard?.mire ? '<i id="mire"></i>' : '',
      gestes.length ? gestesDuGroupe(gestes, d) : '',
      journalDuLieu(z['journal.lignes'] ?? []),
      lecture ? documentRemis(z, lecture, d) : '',
      fenetre || bandeauDesHeros(z['groupe.heros'] ?? [], d),
      sortie ? retour(esc(sortie.libelle), d.icone(sortie.icone ?? 'scenario/ville'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(sortie)}`) : '',
    ].join(''),
  });
}
