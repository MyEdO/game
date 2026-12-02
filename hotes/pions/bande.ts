/**
 * LA BANDE (#5205, #5220), écran de gestion au kit commun : sa composition, chaque membre à son rang (portrait, nom,
 * Blessures), la bourse de chacun et ses séquelles. L'écran ne fait que présenter les porteurs que le projet lit au
 * noyau par sa porte, et n'offre aucun geste.
 */
import { apparenceDuCombattant, horsCombat } from '../../src/hote/projection';
import { cadre, esc, jauge, portrait } from '../kit/kit';
import { rang } from '../kit/figures';
import { etiquette, ligne, rubrique } from '../kit/textes';
import { buste } from './figures';

/** Un membre de la bande : le porteur du noyau, tel que l'hôte le lit (`apparenceDuCombattant`). */
export type Membre = Parameters<typeof apparenceDuCombattant>[0];

/** Les Blessures `pv` sur `max`, en mesure du kit, et leur jauge. */
export const mesureDesBlessures = (pv: number, max: number): string =>
  ligne({ libelle: 'Blessures', valeur: `${pv} / ${max}`, variante: 'mesure', format: 'nombre', dessous: jauge(pv / Math.max(1, max), { taille: 'forte' }) });

/** Les séquelles d'un porteur par nature (`label`) : leur nombre, leur issue (« repos N j », les jours de convalescence
 *  les plus longs ; « chirurgie », sinon « permanente », LDB 18 l.208, l.239) et le texte du livre de la première. */
export interface SequelleEnVue { label: string; n: number; issue: string; permanente: boolean; desc?: string }
export function sequellesDe(c: Membre): SequelleEnVue[] {
  const groupes = new Map<string, { n: number; jours?: number; chirurgie: boolean; desc?: string }>();
  for (const t of c.traumas ?? []) {
    const g = groupes.get(t.label);
    if (g) { g.n++; if (t.recoveryDays != null) g.jours = Math.max(g.jours ?? 0, t.recoveryDays); } else groupes.set(t.label, { n: 1, jours: t.recoveryDays, chirurgie: !!t.needsSurgery, desc: t.desc || undefined });
  }
  return [...groupes].map(([label, g]) => ({
    label, n: g.n, issue: g.jours != null ? `repos ${g.jours} j` : g.chirurgie ? 'chirurgie' : 'permanente', permanente: g.jours == null && !g.chirurgie, desc: g.desc,
  }));
}

/** Ce que l'écran de la bande montre : ses `membres`, et la bourse de chacun telle que le noyau l'écrit (`bourseDe`). */
export interface BandeAMontrer { membres: readonly Membre[]; bourseDe: (c: Membre) => string }

/** Un membre à son rang : portrait, nom, Blessures, bourse et séquelles, éteint s'il est hors du combat. */
function membre(c: Membre, bourseDe: BandeAMontrer['bourseDe']): string {
  const sequelles = sequellesDe(c);
  return `<li class="membre" data-id="${esc(c.id)}">${rang({
    portrait: portrait(buste(apparenceDuCombattant(c), 'heros'), 'heros', { taille: 'moyen' }), nom: esc(c.label), gothique: 'petit',
    corps: `${mesureDesBlessures(Math.max(0, c.wounds.current), c.wounds.max)}${ligne({ libelle: 'Bourse', valeur: esc(bourseDe(c)), format: 'nombre' })}${sequelles.length
      ? `<div class="sequelles" aria-label="Séquelles">${sequelles.map((s) => etiquette({ texte: `${esc(s.label)}${s.n > 1 ? ` ×${s.n}` : ''} · ${s.issue}`, teinte: s.permanente ? 'cire' : '' })).join('')}</div>` : ''}`,
    classe: horsCombat(c) ? 'hors' : '',
  })}</li>`;
}

/** L'écran de la bande, dans un cadre de parchemin : sa composition (le nombre de ses membres), puis chaque membre. */
export const ecranDeLaBande = ({ membres, bourseDe }: BandeAMontrer): string =>
  cadre(`${rubrique({ texte: 'Composition', note: `${membres.length} membre${membres.length > 1 ? 's' : ''}` })}<ol class="bande">${membres.map((c) => membre(c, bourseDe)).join('')}</ol>`, { fond: 'parchemin', ruban: 'La bande', classe: 'ecran-de-la-bande' });
