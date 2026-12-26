/**
 * Le salon de la coop (#4411, MyEdO/game#7160) : les zones `salon.*` de l'hôte (`zonesDuSalon` de `src/hote/salon.ts`)
 * posées aux rôles du gabarit `salon` : le cartouche ; hors session, rejoindre par le code et héberger ; en session,
 * l'invitation et l'attribution des sièges ; entre les deux volets, la tablée et ses quatre sièges ; la croix. Chaînes
 * HTML que dessine `salon.css`.
 */
import type { Bouton, Choix, Formulaire, JoueurDuSalon } from '../../src/hote/elements';
import type { ZonesDuSalon } from '../../src/hote/salon';
import { aLaPlace, CADRES, cartoucheAuTitre, ecran, place } from './ecran';
import { designe, gesteDuBouton, saisieALaPlace, type DessinsDeLHote } from './elements';
import { rang } from './figures';
import type { Gabarit } from './gabarits';
import { cadre, croix, esc, medaillon, plaque } from './kit';
import { ligneDeListe, puce } from './listes';
import { sceau } from './marques';
import { champ, codeEnCases, segments } from './saisies';
import { nom, releve, rubrique } from './textes';

/** Le gabarit du salon : au cartouche, la partie en ligne ; à gauche, rejoindre ou l'invitation ; au centre, la tablée ;
 *  à droite, héberger ou l'attribution des sièges ; le geste qui ferme. */
export const SALON = {
  titre: { icone: 'navigation/en-ligne', zone: 'salon.etat' },
  cadres: [
    { role: 'colonne-gestion', ruban: '', zones: ['salon.gestes', 'salon.etat'] },
    { role: 'tablee', ruban: '', zones: ['salon.etat'] },
    { role: 'volet-droit', ruban: '', zones: ['salon.sieges', 'salon.gestes'] },
  ],
  socle: [],
  geste: 'salon.gestes',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au salon. */
const MOTS = {
  titre: 'Jouer en ligne', hote: 'Salon — hôte', invite: 'Salon — invité', sansPartie: 'Aucune partie ouverte',
  tablee: 'Une tablée : l’hôte et jusqu’à trois invités', monde: 'Le monde est tenu par l’hôte tant qu’aucun siège n’est Maître du Jeu',
  libre: 'Un siège à pourvoir', sansHeros: 'Aucun héros', horsLigne: 'Hors ligne',
  rejoindre: 'Rejoindre une partie', heberger: 'Héberger une partie', nomDeJoueur: 'Nom de joueur',
  aideDuCode: (n: number) => `Le code de la partie fait ${n} caractères.`,
  aideDeLHote: 'Le groupe se compose ensemble : vous attribuerez les emplacements aux joueurs connectés.',
  inviter: 'Inviter — partagez le code', connectes: 'Joueurs connectés', attribution: 'Attribution des héros', maitre: 'Un seul siège, ou personne',
};

/** Les sièges d'une tablée : l'hôte et ses trois invités (`server/src/roomLogic.ts`). */
const SIEGES = 4;
/** Les caractères du code d'une partie (`server/src/roomLogic.ts`), une case chacun. */
const CASES_DU_CODE = 6;

const TABOURETS: readonly (readonly [number, number])[] = [[178, 112], [462, 112], [178, 358], [462, 358]];
const tableDuSalon = () => `<svg viewBox="0 0 640 520" aria-hidden="true"><defs>
    <radialGradient id="t-bois" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#7a5230"/><stop offset=".6" stop-color="#553519"/><stop offset="1" stop-color="#2e1b0c"/></radialGradient>
    <radialGradient id="t-lueur"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".35" stop-color="#ffb45a" stop-opacity=".28"/><stop offset="1" stop-color="#ffb45a" stop-opacity="0"/></radialGradient>
    <clipPath id="t-rond"><circle cx="320" cy="235" r="132"/></clipPath></defs>
  <ellipse cx="326" cy="252" rx="170" ry="160" fill="#000" opacity=".5"/>
  ${TABOURETS.map(([x, y]) => `<circle cx="${x + 4}" cy="${y + 6}" r="35" fill="#000" opacity=".5"/><circle cx="${x}" cy="${y}" r="33" fill="#3a2414" stroke="#150c07" stroke-width="2"/><circle cx="${x}" cy="${y}" r="24" fill="none" stroke="#5d3d22" stroke-width="1.500"/>`).join('')}
  <circle cx="320" cy="235" r="136" fill="#1c1008"/><circle cx="320" cy="235" r="132" fill="url(#t-bois)"/>
  <g clip-path="url(#t-rond)" stroke="#2a180b" stroke-width="1.500" opacity=".8">${[-88, -44, 0, 44, 88].map((d) => `<path d="M${320 + d},90V380"/>`).join('')}</g>
  <circle cx="320" cy="235" r="132" fill="none" stroke="#8a6a26" stroke-width="2" opacity=".55"/>
  <path d="M250,190l92,-26l30,84l-96,30z" fill="#d8c49a" stroke="#6d5a3c"/><path d="M268,200c20,10 40,-12 62,-4M276,226c22,-8 38,10 70,2M290,252c16,-4 30,4 50,-2" fill="none" stroke="#7c5a34" stroke-width="1.500"/>
  <circle cx="316" cy="222" r="4" fill="#9c2a1a"/>
  <circle cx="392" cy="292" r="74" fill="url(#t-lueur)"/><circle cx="392" cy="292" r="11" fill="#e9dcc0" stroke="#6d5a3c"/><circle cx="392" cy="292" r="4" fill="#fff3c8"/>
  <g fill="#e9dcc0" stroke="#3a2a18"><rect x="232" y="286" width="17" height="17" rx="3" transform="rotate(-14 240 294)"/><rect x="258" y="300" width="17" height="17" rx="3" transform="rotate(22 266 308)"/></g>
  <g fill="#3a2414" stroke="#150c07" stroke-width="1.500"><circle cx="246" cy="160" r="13"/><circle cx="404" cy="176" r="13"/></g><g fill="#7a4a1c"><circle cx="246" cy="160" r="8"/><circle cx="404" cy="176" r="8"/></g>
</svg>`;

/** Le siège du joueur `j`, les héros qu'il tient posés devant lui ; à pourvoir sans joueur. */
const siege = (j: JoueurDuSalon | undefined, d: DessinsDeLHote): string => (j
  ? `<div class="siege bois${j.vous ? ' vous' : ''}${j.absent ? ' absent' : ''}"><div class="q">${j.absent ? sceau(d.icone(SALON.titre.icone)) : medaillon(d.icone('outil-de-carte/personnage'), { taille: 'moyen' })}<div>${nom({ texte: esc(j.nom), taille: 'grand', cle: `siège ${esc(j.nom)}` })}<span class="rubrique">${esc(j.qualite)}</span></div></div>
      <div class="tient">${j.heros.length ? j.heros.map((h) => d.portrait(h.id, 'petit')).join('') : `<i>${MOTS.sansHeros}</i>`}</div></div>`
  : `<div class="siege vide"><div class="q"><div><b>${MOTS.libre}</b></div></div></div>`);

/** Le formulaire `f` d'un feuillet : ses saisies sous `aide`, le nom en cours d'écriture s'il a une valeur (`enSaisie`
 *  des maquettes), puis sa plaque, au pied du feuillet (`auPied`) quand il se joue ; refusé, sa raison sous elle. */
function feuillet(f: Formulaire, role: 'colonne-gestion' | 'volet-droit', ruban: string, d: DessinsDeLHote, enSaisie: boolean, aide = MOTS.aideDeLHote): string {
  const champs = f.champs.map((s) => {
    if (s.type !== 'saisieTexte') return '';
    if (s.nom === 'code') return `${saisieALaPlace(s, codeEnCases(esc(s.libelle), s.valeur, CASES_DU_CODE))}<div class="indice">${MOTS.aideDuCode(CASES_DU_CODE)}</div>`;
    return saisieALaPlace(s, champ(esc(s.libelle), '', { valeur: s.valeur, attente: MOTS.nomDeJoueur, enSaisie: enSaisie && s.valeur !== '' }));
  }).join('');
  const auPied = role === 'colonne-gestion';
  const geste = plaque(esc(f.libelle), 'data-a="formulaire"', { armee: auPied, fermee: f.refus !== null, titre: esc(f.refus ?? ''), ...(auPied ? { icone: d.icone(SALON.titre.icone) } : {}) });
  const corps = `${auPied ? '' : `<p data-texte="aide">${esc(aide)}</p>`}<form ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${champs}${auPied ? `<div class="place" ${aLaPlace(role, 'geste', 'salon')}>${geste}</div>` : geste}</form>${
    f.refus !== null ? `<div class="refus">${sceau(d.icone('fichier/enregistrer'), 'menu')}<span>${esc(f.refus)}</span></div>` : ''}`;
  return cadre(corps, { fond: 'parchemin', ruban, classe: 'feuillet-du-salon', attrs: `data-piece="${role}" ${place(CADRES[role])}` });
}

/** L'invitation : le code à partager, les joueurs de la table, l'état du lien ou d'une ouverture, ce qui quitte. */
function invitation(z: Partial<ZonesDuSalon>, code: string | undefined, quitter: Bouton | undefined, d: DessinsDeLHote): string {
  const lignes = z['salon.etat'] ?? [];
  const joueurs = lignes.flatMap((l) => (l.joueur ? [l.joueur.absent
    ? ligneDeListe({ marque: sceau(d.icone(SALON.titre.icone), 'menu'), nom: esc(l.texte), refus: MOTS.horsLigne })
    : ligneDeListe({ marque: puce(), nom: esc(l.texte) })] : []));
  const autres = lignes.filter((l) => !l.joueur && l.code === undefined);
  return cadre(`${code === undefined ? '' : `<div class="code parchemin chiffres" data-texte="code">${esc(code)}</div>`}
      ${joueurs.length ? `${rubrique({ texte: MOTS.connectes })}<div>${joueurs.join('')}</div>` : ''}${autres.map((l) => `<p data-ton="${l.ton}"${releve(l.id)}>${esc(l.texte)}</p>`).join('')}${
    quitter ? `<div class="place" ${aLaPlace('colonne-gestion', 'geste', 'salon')}>${plaque(esc(quitter.libelle), gesteDuBouton(quitter), { icone: d.icone('interface/sortir') })}</div>` : ''}`,
  { fond: 'bois', ruban: code === undefined ? MOTS.titre : MOTS.inviter, classe: 'invitation', attrs: `data-piece="colonne-gestion" ${place(CADRES['colonne-gestion'])}` });
}

/** Les valeurs du choix `c` en segments, la tenue pressée, chacune son jeu. */
const parSiege = (c: Choix) => segments(c.valeurs.map((v) => [v.id, esc(v.libelle), v.refus] as const), c.valeurs.find((v) => v.presse)?.id ?? '', (id) => gesteDuBouton(c.valeurs.find((v) => v.id === id)!));

/** L'attribution : une rangée par offre de siège (`salon.sieges`), le héros à son portrait et sa carrière, les autres à
 *  leur nom ; au pied, le Maître du Jeu. */
function attribution(offres: readonly Choix[], joueurs: readonly JoueurDuSalon[], d: DessinsDeLHote): string {
  const heros = joueurs.flatMap((j) => j.heros);
  const rangee = (c: Choix) => {
    const h = heros.find((x) => c.id === `heros/${x.id}`);
    return rang({ portrait: h ? d.portrait(h.id, 'moyen') : '', nom: esc(c.libelle), cle: `rang ${esc(c.libelle)}`, gothique: 'moyen', sous: esc(h?.carriere ?? ''), fin: parSiege(c), classe: h ? '' : 'sans-portrait' });
  };
  const maitre = offres.find((c) => c.id === 'mj');
  return cadre(`${offres.filter((c) => c !== maitre).map(rangee).join('')}${maitre ? `
      <div class="mj"><div class="r">${nom({ texte: esc(maitre.libelle), taille: 'grand' })}<i>${MOTS.maitre}</i></div>${parSiege(maitre)}</div>` : ''}`,
  { fond: 'parchemin', ruban: MOTS.attribution, classe: 'attribution', attrs: `data-piece="volet-droit" ${place(CADRES['volet-droit'])}` });
}

/** Le salon sur les zones `salon.*` : hors session, « Rejoindre » et « Héberger » en deux feuillets ; en session ou
 *  pendant une ouverture, l'invitation, et chez l'hôte l'attribution ; `enSaisie`, l'état d'écriture des maquettes ; `aide`, ce qu'héberger
 *  veut dire (absent : composer un groupe commun). */
export function salon(z: Partial<ZonesDuSalon>, d: DessinsDeLHote, enSaisie = false, aide?: string): string {
  const etat = z['salon.etat'] ?? [], gestes = z['salon.gestes'] ?? [], offres = z['salon.sieges'] ?? [];
  const joueurs = etat.flatMap((l) => (l.joueur ? [l.joueur] : []));
  const partie = etat.find((l) => l.code !== undefined);
  const formulaire = (verbe: string) => gestes.find((g): g is Formulaire => g.type === 'formulaire' && g.verbe === verbe);
  const geste = (id: string) => gestes.find((g): g is Bouton => g.type === 'bouton' && g.id === id);
  const [rejoindre, heberger, fermer] = [formulaire('rejoindre'), formulaire('heberger'), geste('fermer')];
  const titre = !partie ? MOTS.titre : joueurs.some((j) => j.hote && j.vous) ? MOTS.hote : MOTS.invite;
  const avis = rejoindre ? etat.map((l) => `<p class="avis-du-salon ombre" data-ton="${l.ton}"${releve(l.id)}>${esc(l.texte)}</p>`).join('') : '';
  return ecran({
    nom: titre,
    cadres: [
      cartoucheAuTitre({ icone: d.icone(SALON.titre.icone), nom: titre, sous: esc(partie?.texte ?? MOTS.sansPartie), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
      rejoindre ? feuillet(rejoindre, 'colonne-gestion', MOTS.rejoindre, d, enSaisie) : invitation(z, partie?.code, geste('quitter'), d),
      `<div data-piece="tablee" ${place(CADRES.tablee)}>${tableDuSalon()}${Array.from({ length: SIEGES }, (_, k) => siege(joueurs[k], d)).join('')}<div class="legende rubrique ombre">${partie ? MOTS.monde : MOTS.tablee}</div>${avis}</div>`,
      heberger ? feuillet(heberger, 'volet-droit', MOTS.heberger, d, enSaisie, aide) : offres.length ? attribution(offres, joueurs, d) : '',
      fermer ? croix(d.icone('interface/fermer'), `data-piece="fermer" ${gesteDuBouton(fermer)}`) : '',
    ].join(''),
  });
}
