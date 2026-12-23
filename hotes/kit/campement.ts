/** La compagnie entre deux batailles : ses onglets, puis son campement, où l'on range ses membres et choisit ce que l'on
 *  joue, ou la bande et ce qu'elle a gardé des combats. MyEdO/game#5205, MyEdO/game#7160 */
import type { ZonesDeLaSuite, ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Choix, Element, Entite } from '../../src/hote/elements';
import { bouton, dessinerLesElements, gesteDuBouton, journalAuPied, rangDeLEntite, type DessinsDeLHote, type GesteDePage } from './elements';
import { mesureDe } from './fiche';
import { rang } from './figures';
import type { Gabarit } from './gabarits';
import { cadre, esc, onglets } from './kit';
import { mention } from './listes';
import { panneaux } from './panneaux';
import { segments } from './saisies';
import { glose, ligne, rubrique } from './textes';

/** Le campement en table : ce qui tient la main, la bande, la prochaine bataille, la halte, le journal. */
export const CAMPEMENT = {
  cadres: [
    { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes', 'dialogue.orateur', 'dialogue.replique', 'dialogue.reponses', 'carnet.titre'] },
    { role: 'registre', ruban: 'La bande', zones: ['groupe.titre', 'groupe.heros'] },
    { role: 'colonne-droite', ruban: 'Prochaine bataille', zones: [] },
    { role: 'colonne-droite-basse', ruban: 'Halte', zones: ['exploration.gestes'] },
    { role: 'journal', ruban: 'Journal', zones: ['journal.lignes'] },
  ],
  socle: [],
} as const satisfies Gabarit;
/** La bande en table : sa composition. */
export const BANDE = { cadres: [{ role: 'registre', ruban: 'La bande', zones: ['groupe.heros'] }], socle: [] } as const satisfies Gabarit;

/** Ce que la page de la compagnie pose à ses deux écrans : ses `onglets` et l'`onglet` ouvert, le geste qui recrute
 *  (`ouvrir`) ; au campement, la `bataille` à livrer, le rang de chaque membre
 *  (`formation`, dépliée si `deployee`) et les `gestes` de la halte. */
export interface TenueDuCampement {
  onglets: readonly (readonly [id: string, titre: string])[]; onglet: string; ouvrir: Bouton;
  bataille: GesteDePage; formation: readonly { nom: string; rang: Choix }[]; deployee: boolean; gestes: readonly GesteDePage[];
}

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;
type DuType<T extends Element['type']> = Extract<Element, { type: T }>;
const elementsDe = <T extends Element['type']>(e: Entite, type: T) => e.elements.filter((x): x is DuType<T> => x.type === type);

const auxOnglets = (t: TenueDuCampement) => onglets(t.onglets.map(([id, titre]) => [id, esc(titre)]), t.onglet);
const renforts = (t: TenueDuCampement, d: DessinsDeLHote) => `<div class="renforts">${bouton(t.ouvrir, d)}</div>`;

/** Le campement sur ses zones `z`, à ce que la page tient (`t`), l'`avis` sous ses onglets. */
export function campement(z: Zones, d: DessinsDeLHote, t: TenueDuCampement, avis = ''): string {
  const [, bande, bataille, halte, journal] = CAMPEMENT.cadres;
  const comptes = (z['groupe.titre'] ?? []).map((e) => dessinerLesElements(e.elements.filter((x) => x.type !== 'ligne'), d)).join('');
  const membres = (z['groupe.heros'] ?? []).map((h) => rangDeLEntite(h, d)).join('');
  const rangs = t.formation.map(({ nom, rang: r }) => `<div data-element="choix" data-id="${esc(r.id)}"><span>${esc(nom)}</span>${segments(
    r.valeurs.map((b, i) => [String(i), esc(b.libelle), b.refus]), String(r.valeurs.findIndex((b) => b.presse)), (cle) => gesteDuBouton(r.valeurs[Number(cle)]))}</div>`).join('');
  const formation = rangs ? `<details class="formation"${t.deployee ? ' open' : ''}><summary>${esc(t.formation[0].rang.libelle)}</summary>${rangs}</details>` : '';
  const surPlace = z['exploration.gestes'] ?? [], lignes = z['journal.lignes'] ?? [];
  return auxOnglets(t) + avis
    + panneaux({ ...z, 'journal.titre': [], 'journal.lignes': [], 'exploration.gestes': [], 'groupe.heros': [], 'groupe.gestes': [] }, d)
    + `<div class="compagnie">${cadre(`<div class="comptes">${comptes}</div><div data-zone="groupe.heros">${membres}</div>${renforts(t, d)}`, { classe: 'effectif', ruban: bande.ruban, fond: 'parchemin' })}<div class="etapes">${
      cadre(`<div class="preparation">${formation}${t.bataille.refus ? glose({ texte: esc(t.bataille.refus), variante: 'avertissement' }) : ''}${bouton(t.bataille, d, 'appel')}</div>`, { fond: 'bois', ruban: bataille.ruban })}${
      cadre(`<div class="gestes">${t.gestes.map((g) => bouton(g, d, 'petite')).join('')}</div>${surPlace.length ? `${rubrique({ texte: 'Sur place' })}<div class="gestes">${dessinerLesElements(surPlace, d)}</div>` : ''}`, { fond: 'parchemin', ruban: halte.ruban })}</div></div>`
    + (lignes.length ? cadre(journalAuPied(lignes, d), { ruban: journal.ruban, fond: 'parchemin' }) : '');
}

/** Un membre de la bande à son rang : son portrait, son nom, ses Blessures, sa bourse, une mention par séquelle, éteint
 *  hors du combat (`ton` `ferme`). */
function membre(e: Entite, d: DessinsDeLHote): string {
  const sequelles = elementsDe(e, 'puce').map((p) => mention({ genre: 'sequelle', nom: `${esc(p.libelle)} · ${esc(p.valeur ?? '')}` })).join('');
  return `<li class="membre" data-id="${esc(e.id)}">${rang({
    portrait: elementsDe(e, 'portrait').map((p) => d.portrait(p.combattant, 'moyen')).join(''), nom: esc(e.nom), gothique: 'petit',
    corps: `${elementsDe(e, 'jauge').map(mesureDe).join('')}${elementsDe(e, 'ligne').map((l) => ligne({ libelle: 'Bourse', valeur: esc(l.texte), format: 'nombre' })).join('')}${
      sequelles ? `<div class="etats" aria-label="Séquelles">${sequelles}</div>` : ''}`,
    classe: e.ton === 'ferme' ? 'hors' : '',
  })}</li>`;
}

/** La bande sur ses membres (`groupe.heros` de `z`), à ce que la page tient (`t`), l'`avis` sous ses onglets. */
export function bande(z: Zones, d: DessinsDeLHote, t: TenueDuCampement, avis = ''): string {
  const membres = z['groupe.heros'] ?? [];
  return auxOnglets(t) + avis + cadre(`${rubrique({ texte: 'Composition', note: `${membres.length} membre${membres.length > 1 ? 's' : ''}` })}<ol class="bande">${membres.map((e) => membre(e, d)).join('')}</ol>`,
    { fond: 'parchemin', ruban: BANDE.cadres[0].ruban, classe: 'ecran-de-la-bande' }) + renforts(t, d);
}
