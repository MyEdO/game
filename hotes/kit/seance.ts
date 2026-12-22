/**
 * La fin de séance (#5295, MyEdO/game#7160) : les zones `seance.*` de l'hôte (`zonesDeLaSeance` de `src/hote/seance.ts`)
 * au gabarit `seance`, un feuillet par héros et les cases du groupe, ou serrées en colonnes sous la clôture d'un
 * chapitre (`seanceDuChapitre`). Chaînes HTML que dessine `seance.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Element, Entite, Formulaire, Ligne } from '../../src/hote/elements';
import { CADRES, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, designe, gesteDuBouton, saisieALaPlace, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { actionDeCoin, cadre, croix, esc, picto } from './kit';
import { separateur } from './listes';
import { caseACocher, champ } from './saisies';
import { nom, releve, sousTitre } from './textes';

/** Le gabarit de la fin de séance : au cartouche, la fenêtre et l'instant de la partie ; un feuillet par héros ; les
 *  cases du groupe ; le geste qui la termine en action de coin, celui qui la referme à la croix. */
export const SEANCE = {
  titre: { icone: 'interface/editer', zone: 'fenetre.titre' },
  cadres: [
    { role: 'cartouche', ruban: '', zones: ['partie.menu'] },
    { role: 'feuillets-de-seance', ruban: '', zones: ['seance.heros'] },
    { role: 'groupe-de-seance', ruban: 'Le groupe', zones: ['seance.groupe'] },
    { role: 'action-de-coin', ruban: '', zones: ['fenetre.gestes'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même à la fin de séance. */
const MOTS = {
  chance: 'La Chance du groupe sera restaurée pour la prochaine séance.', chanceDuChapitre: 'Chance restaurée à la prochaine séance',
};

type ZonesDeSeance = Partial<Pick<ZonesDeLEcran, 'seance.heros' | 'seance.groupe'>>;

const lignesDe = (e: Entite, id: string): Ligne[] => e.elements.filter((x): x is Ligne => x.type === 'ligne' && (x.id === id || (id.endsWith('/') && x.id.startsWith(id))));
const boutonsDe = (els: readonly Element[]): Bouton[] => els.filter((x): x is Bouton => x.type === 'bouton');

/** Le bouton `b` d'une case de la séance, son gain au bout. */
const caseDeSeance = (b: Bouton, d: DessinsDeLHote): string =>
  caseACocher(esc(b.libelle), gesteDuBouton(b), { cochee: b.presse, coche: d.icone('interface/fait'), gain: esc(b.detail ?? ''), refus: esc(b.refus ?? '') });

/** La tête du héros `h` : son portrait, son nom, sa carrière et ce que la séance lui vaut. */
const teteDuHeros = (h: Entite, d: DessinsDeLHote, taille?: 'petit'): string => {
  const [px, ...autres] = lignesDe(h, 'gain/');
  const portrait = h.elements.find((x) => x.type === 'portrait');
  return `<div class="tete">${portrait ? d.portrait(portrait.combattant, taille ?? 'moyen') : ''}<div class="qui">${nom({ texte: esc(h.nom), cle: `héros ${esc(h.nom)}` })}${sousTitre({ texte: esc(lignesDe(h, 'carriere')[0]?.texte ?? '') })}</div>
    <div class="gain">${px ? `<b class="chiffres">${esc(px.texte)}</b>` : ''}${autres.map((l) => `<span class="rubrique">${esc(l.texte)}</span>`).join('')}</div></div>`;
};

/** Le formulaire `f` qui écrit l'Ambition suivante, joué dès qu'elle est écrite ; `enSaisie`, l'état d'écriture des
 *  maquettes. */
const ambitionSuivante = (f: Formulaire, d: DessinsDeLHote, enSaisie: boolean): string => {
  const saisies = f.champs.map((c) => (c.type !== 'saisieObjet' ? saisieALaPlace(c, '', c.type === 'fixe' ? ` data-valeur="${esc(JSON.stringify(c.valeur))}"` : '')
    : saisieALaPlace(c, c.champs.map((x) => (x.type === 'saisieTexte' ? saisieALaPlace(x, champ('', `aria-label="${esc(x.libelle)}"`, { valeur: x.valeur, attente: x.libelle, enSaisie })) : '')).join(''))));
  return `<form class="nouvelle-ambition" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit">${picto(d.icone(SEANCE.titre.icone), 15, 'var(--rouille)', 1.7)}${saisies.join('')}</form>`;
};

/** Le champ d'historique `c` d'un héros : sa rubrique et sa réserve, ce qu'il a écrit, ses cases, l'Ambition suivante. */
const champDuHeros = (c: Entite, d: DessinsDeLHote, enSaisie: boolean): string => {
  const reserve = c.elements.find((x) => x.type === 'puce');
  const [ecrit] = [...lignesDe(c, 'ecrit'), ...lignesDe(c, 'absent')];
  return `<div class="bloc"><div class="l rubrique"><span>${esc(c.nom)}</span><span>${reserve?.type === 'puce' ? `${esc(reserve.libelle)} ${esc(reserve.valeur ?? '')}` : ''}</span></div>
    ${ecrit ? `<p class="ecrit${ecrit.id === 'absent' ? ' absent' : ''}">${esc(ecrit.texte)}</p>` : ''}${boutonsDe(c.elements).map((b) => caseDeSeance(b, d)).join('')}${
    c.elements.map((x) => (x.type === 'formulaire' ? ambitionSuivante(x, d, enSaisie) : '')).join('')}</div>`;
};

/** Les `gestes` d'une fenêtre en action de coin, celui qui la valide en tête, armé ; au-dessus, ce que l'hôte dit
 *  (`avis`). */
export const gestesAuCoin = (gestes: readonly Bouton[], avis: string, d: DessinsDeLHote): string => {
  const principal = gestes.find((b) => b.id.startsWith('fenetreValider'));
  return (avis && `<div class="avis-au-coin" ${place([1070, 484, 190, 110])}>${avis}</div>`)
    + actionDeCoin([...(principal ? [principal] : []), ...gestes.filter((b) => b !== principal)].map((b) => bouton({ ...b, focus: b === principal }, d)).join(''), `data-piece="action-de-coin" ${place(CADRES['action-de-coin'])}`);
};

/** Les héros qui tiennent de front ; au-delà, leurs feuillets ou leurs colonnes défilent (`nombreux`). */
const HEROS_DE_FRONT = 4;

/** Les champs d'historique du héros `h`. */
const champsDe = (h: Entite): Entite[] => h.elements.filter((x): x is Entite => x.type === 'entite');

/** La fin de séance sur les zones `seance.*` et la fenêtre qui la tient, devant le `decor` ; `avis`, ce que l'hôte dit
 *  au-dessus de ses gestes ; `enSaisie`, l'état d'écriture des maquettes. Vide sans héros. */
export function finDeSeance(z: ZonesDeSeance & Partial<Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.gestes' | 'partie.menu'>>, d: DessinsDeLHote, { avis = '', decor, enSaisie = false }: { avis?: string; decor?: string; enSaisie?: boolean } = {}): string {
  const heros = z['seance.heros'] ?? [];
  if (!heros.length) return '';
  const titre = z['fenetre.titre']?.[0]?.texte ?? '';
  const gestes = boutonsDe(z['fenetre.gestes'] ?? []);
  const fermer = gestes.find((b) => b.id.startsWith('fenetreFermer'));
  const instant = z['partie.menu']?.[0]?.page;
  const quand = instant ? [instant.nom, ...lignesDe(instant, 'date').map((l) => l.texte), ...lignesDe(instant, 'heure').map((l) => l.texte)].filter(Boolean).map(esc).join(separateur()) : '';
  const groupe = z['seance.groupe'] ?? [];
  return ecran({
    nom: titre, ...(decor === undefined ? {} : { decor }),
    cadres: [
      cartoucheAuTitre({ icone: d.icone(SEANCE.titre.icone), nom: esc(titre), sous: quand, cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
      fermer ? croix(d.icone('interface/fermer'), `data-piece="fermer" ${gesteDuBouton(fermer)}`) : '',
      `<div id="feuillets" class="${heros.length > HEROS_DE_FRONT ? 'nombreux' : ''}" data-piece="feuillets-de-seance" ${place(CADRES['feuillets-de-seance'])}>${heros.map((h) =>
        cadre(`${teteDuHeros(h, d)}${champsDe(h).map((c) => champDuHeros(c, d, enSaisie)).join('')}`, { fond: 'parchemin', classe: 'seance-heros', attrs: designe('entite', h.id) })).join('')}</div>`,
      cadre(`<div class="cases">${groupe.map((b) => caseDeSeance(b, d)).join('')}</div><p${releve('chance')}>${MOTS.chance}</p>`, { fond: 'bois', ruban: SEANCE.cadres[2].ruban, attrs: `id="groupe" data-piece="groupe-de-seance" ${place(CADRES['groupe-de-seance'])}` }),
      gestesAuCoin(gestes.filter((b) => b !== fermer), avis, d),
    ].join(''),
  });
}

/** La fin de séance qu'ouvre la clôture d'un chapitre : une colonne par héros, ses cases ; celle du groupe. */
export function seanceDuChapitre(z: ZonesDeSeance, d: DessinsDeLHote): string {
  const heros = z['seance.heros'] ?? [];
  if (!heros.length) return '';
  const colonne = (h: Entite) => `<div class="col" ${designe('entite', h.id)}>${teteDuHeros(h, d, 'petit')}${champsDe(h).flatMap((c) => boutonsDe(c.elements)).map((b) => caseDeSeance(b, d)).join('')}</div>`;
  return cadre(`${heros.map(colonne).join('')}
    <div class="col groupe"><div class="tete"><div class="qui">${nom({ texte: SEANCE.cadres[2].ruban })}${sousTitre({ texte: MOTS.chanceDuChapitre, cle: 'chance' })}</div></div>${(z['seance.groupe'] ?? []).map((b) => caseDeSeance(b, d)).join('')}</div>
  `, { fond: 'bois', ruban: 'Fin de séance', classe: heros.length > HEROS_DE_FRONT ? 'nombreux' : '', attrs: `id="seance" data-piece="seance-du-chapitre" ${place(CADRES['seance-du-chapitre'])}` });
}
