/** LA FACTION À CHOISIR (MyEdO/game#5215) : le monde et ses règles, la faction regardée, sa bande en scène et le geste qui la
 *  fonde, puis l'écu de chacune. Zones de `src/hote/fondation.ts` et de `src/hote/groupe.ts` ; feuille `fondation.css`. */
import type { ZonesDeLaFondation } from '../../src/hote/fondation';
import type { ZonesDeLaPartie } from '../../src/hote/groupe';
import type { Bouton, Entite, Puce } from '../../src/hote/elements';
import { CADRES, ecran, place } from './ecran';
import { gesteDuBouton, presse, type DessinsDeLHote, type GesteDePage } from './elements';
import { ecu } from './ecu';
import { choixDesRegles } from './figures';
import { figureEnScene, figuresDe, siLong, teteQuiQuitte, texteDeLaLigne, type PoseDeFigure } from './figuresEnScene';
import type { Gabarit } from './gabarits';
import { esc, plaque } from './kit';

export const FACTION = {
  cadres: [
    { role: 'demande', ruban: '', zones: ['fondation.monde'] },
    { role: 'regles', ruban: '', zones: ['groupe.coeur'] },
    { role: 'presentation', ruban: '', zones: ['groupe.factions'] },
    { role: 'bande', ruban: '', zones: ['groupe.factions'] },
    { role: 'fonder', ruban: '', zones: ['groupe.factions'] },
    { role: 'ecus', ruban: '', zones: ['groupe.factions'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Où se tient chaque membre de la bande regardée, tous face au joueur : son chef au centre, quatre autour de lui, trois
 *  dans leurs intervalles. */
const POSES: readonly PoseDeFigure[] = [
  { x: 424, pied: -22, hauteur: 470, rang: 8 }, ...[262, 586, 118, 730].map((x, i) => ({ x, pied: i < 2 ? 4 : 26, hauteur: i < 2 ? 396 : 356, versLaGauche: x < 424, rang: 7 - i })),
  ...[340, 508, 190].map((x, i) => ({ x, pied: 74, hauteur: 330, loin: true, versLaGauche: x < 424, rang: 1 + i })),
];

const puceDe = (e: Entite, id: string): Puce | undefined => e.elements.find((x): x is Puce => x.type === 'puce' && x.id === id);
const boutonDe = (e: Entite): Bouton | undefined => e.elements.find((x): x is Bouton => x.type === 'bouton');

/** L'écran du choix ; `pressee` : la faction regardée (l'id de son entité), sinon celle que la partie tient, sinon la
 *  première libre ; `retour` : le geste local qui le quitte. */
export function factionAChoisir(z: Partial<ZonesDeLaFondation & Pick<ZonesDeLaPartie, 'groupe.factions' | 'groupe.coeur'>>, d: DessinsDeLHote, { pressee, decor, retour }: { pressee?: string; decor?: string; retour?: GesteDePage } = {}): string {
  const factions = z['groupe.factions'] ?? [];
  const libre = (e: Entite) => boutonDe(e)?.refus === null;
  const regardee = factions.find((e) => e.id === pressee) ?? factions.find((e) => boutonDe(e)?.presse) ?? factions.find(libre) ?? factions[0];
  if (!regardee) return '';
  const fait = (id: string, valeur: string) => (valeur ? `<dt>${esc(puceDe(regardee, id)?.libelle ?? '')}</dt><dd>${valeur}</dd>` : '');
  const ennemis = regardee.elements.filter((x): x is Puce => x.type === 'puce' && x.id.startsWith('ennemi/'));
  const depart = puceDe(regardee, 'depart'), fonder = boutonDe(regardee);
  const cadres = [
    teteQuiQuitte('demande', `<span role="heading" aria-level="2">${(z['fondation.monde'] ?? []).map((l) => esc(l.texte)).join(' · ')}</span>`, CADRES.demande, retour),
    `<div class="regles" ${place(CADRES.regles)}>${(z['groupe.coeur'] ?? []).map((c) => choixDesRegles({ libelle: esc(c.libelle), valeurs: c.valeurs.map((b) => ({
      libelle: esc(b.libelle), presse: b.presse, refus: b.refus === null ? null : esc(b.refus), attrs: `${gesteDuBouton(b)} aria-pressed="${b.presse}"`,
    })) })).join('')}</div>`,
    `<div class="presentation" ${place(CADRES.presentation)}><h1 class="${siLong(regardee.nom, 34)}">${esc(regardee.nom)}</h1>${depart ? `<p class="dep">${esc(depart.libelle)} : ${esc(depart.valeur ?? '')}</p>` : ''}<p class="mot">${texteDeLaLigne(regardee, 'texte')}</p>
    <dl class="faits">${['especes', 'effectif'].map((id) => fait(id, esc(puceDe(regardee, id)?.valeur ?? ''))).join('')}${ennemis.length ? `<dt>${esc(ennemis[0].libelle)}</dt><dd class="ecus">${ennemis.map((p) => {
      const ennemi = factions.find((e) => e.id === p.id.replace('ennemi/', 'faction/'));
      return `<span role="img" aria-label="${esc(p.valeur ?? '')}" data-bulle="${esc(p.valeur ?? '')}">${ecu(ennemi?.blason ?? {}, d)}</span>`;
    }).join('')}</dd>` : ''}</dl></div>`,
    `<div class="figures" ${place(CADRES.bande)}>${figuresDe(regardee).slice(0, POSES.length).map((id, i) => figureEnScene(id, POSES[i], d)).join('')}</div>`,
    `<div class="fonder" ${place(CADRES.fonder)}>${fonder ? plaque(esc(fonder.libelle), gesteDuBouton(fonder), { armee: true, fermee: fonder.refus !== null, titre: esc(fonder.refus ?? '') }) : ''}</div>`,
    `<nav class="rang-des-ecus" ${place(CADRES.ecus)}>${factions.map((e) => {
      const refus = boutonDe(e)?.refus ?? null;
      return `<button type="button" class="${e === regardee ? 'ici' : ''}${refus === null ? '' : ' prise'}" ${refus === null ? presse(e, e === regardee) : 'disabled'} aria-label="${esc([e.nom, refus].filter(Boolean).join(', '))}">${refus === null ? '' : `<em>${esc(refus)}</em>`}${ecu(e.blason ?? {}, d)}<span>${texteDeLaLigne(e, 'court')}</span></button>`;
    }).join('')}</nav>`,
  ].join('');
  return `<div class="faction-a-choisir en-scene">${ecran({ nom: (z['fondation.monde'] ?? []).map((l) => l.texte).join(' · '), classe: 'entier', decor, cadres })}</div>`;
}
