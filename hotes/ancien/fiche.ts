/**
 * L'écran de fiche d'un personnage du kit (MyEdO/game#5805), posé aux rôles
 * du gabarit (`./ecran`) : l'identité (portrait, nom, sous-lignes, Blessures, pied), la bande des Caractéristiques en
 * cases, deux panneaux à ruban ou à onglets. Le kit ne lit aucune donnée de jeu : il reçoit des libellés, des nombres et
 * du HTML déjà rendu par ses primitives. Chaînes HTML que dessine `fiche.css`.
 */
import type { Rect } from '../pions/surfaceDEdition';
import { cadreA, CADRES } from './ecran';
import { apercuDe, esc, moinsPlus, type Apercu, type Reglage } from '../kit/kit';
import { jauge } from './primitives';
import { glose, ligne, nom as nomme } from '../kit/textes';

/** Les Blessures `pv` sur `max`, en mesure du kit (`ligne`), et leur jauge, sous une racine sans boîte
 *  (`.mesure-des-blessures`, `lignes.css`). */
export const mesureDesBlessures = (pv: number, max: number): string =>
  `<div class="mesure-des-blessures" data-primitive="mesureDesBlessures">${ligne({ libelle: 'Blessures', valeur: `${pv} / ${max}`, variante: 'mesure', format: 'nombre', dessous: jauge(pv / Math.max(1, max), { taille: 'forte' }) })}</div>`;

/** Une case de Caractéristique : son abréviation, `sur` ce qui se lit au-dessus de la valeur, sa valeur, `sous` ce qui se
 *  lit dessous (HTML rendu), `marquee` : cernée de laiton ; `reglage` : son −/+ autour de la valeur (`moinsPlus`) ;
 *  `apercu` : son détail au survol ; `attrs` : ceux de sa racine (le geste qu'elle joue). */
export interface CaseDeCarac { abr: string; valeur: number | string; sur?: string; sous?: string; marquee?: boolean; reglage?: Reglage; apercu?: Apercu; attrs?: string }
export const caseDeCarac = ({ abr, valeur, sur = '', sous = '', marquee = false, reglage, apercu, attrs = '' }: CaseDeCarac): string => {
  const v = `<span class="v chiffres">${valeur}</span>`;
  return `<div class="carac${marquee ? ' marquee' : ''}" ${attrs}${apercuDe(apercu)} data-primitive="caseDeCarac"><span class="ab">${esc(abr)}</span>${sur}${reglage ? moinsPlus(v, reglage) : v}${sous}</div>`;
};

/** L'identité : le `portrait` rendu, le `nom`, ses `lignes` (ce qu'il est), une `precision` en note, ses Blessures, le
 *  `corps` qui suit (HTML rendu : États, séquelles) et le `pied` (ses gestes), au bas du cadre. */
export interface Identite { portrait: string; nom: string; lignes: string[]; precision?: string; blessures: { pv: number; max: number }; corps?: string; pied?: string }
/** Un panneau : son `contenu` (HTML rendu), son `ruban` de titre ou sa tête d'`onglets` (`onglets`). */
interface Panneau { contenu: string; ruban?: string; onglets?: string }

/** Les cadres de la fiche, posés aux rôles du gabarit (`identite`, `bande`, `gauche`, `droite`) : à passer à `ecran`. */
export function fiche(o: { identite: Identite; bande: CaseDeCarac[]; gauche: Panneau; droite: Panneau }): string {
  const { portrait, nom, lignes, precision, blessures, corps = '', pied = '' } = o.identite;
  const identite = `<div class="tete">${portrait}<div class="q">${nomme({ texte: esc(nom) })}
    ${lignes.map((l) => `<div class="l">${esc(l)}</div>`).join('')}</div></div>
    ${precision ? glose({ texte: esc(precision) }) : ''}${mesureDesBlessures(blessures.pv, blessures.max)}${corps}${pied ? `<div class="gestes-ident">${pied}</div>` : ''}`;
  const panneau = (rect: Rect, cote: 'gauche' | 'droite', p: Panneau) => cadreA(rect, p.contenu, { ruban: p.ruban, tete: p.onglets, classe: `fiche-${cote}` });
  return `<div class="fiche-de-personnage" data-primitive="fiche">${cadreA(CADRES.identite, identite, { classe: 'ident' })}
      ${cadreA(CADRES.profil, o.bande.map(caseDeCarac).join(''), { ruban: 'Caractéristiques', classe: 'bande' })}
      ${panneau(CADRES['progression-gauche'], 'gauche', o.gauche)}
      ${panneau(CADRES['progression-droite'], 'droite', o.droite)}</div>`;
}
