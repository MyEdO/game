/**
 * Le chapitre (#717, MyEdO/game#7160), sur son carton : la fenêtre qui l'ouvre, le texte du chapitre et celle qui le clôt, ce que
 * la route retiendra ; la compagnie au bandeau. Chaînes HTML que dessine `chapitre.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Ligne } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { auxPlaces, CADRES, ecran, place } from './ecran';
import { bouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { actionDeCoin, esc, rond } from './kit';
import { filet, separateur } from './listes';
import { releve } from './textes';

/** Le grand titre libre, chaque part à sa place (`titre-libre/*`) : son sur-titre, son nom en gothique dorée, le filet,
 *  ce qui le suit ; sous le cadre, la toile et le corps ; `attrs`, ceux du cadre, qui le nomment. */
const titreLibre = ({ sur, nom, filet: trait = false, suite = '', toile = '', corps = '', attrs = '' }: { sur: string; nom: string; filet?: boolean; suite?: string; toile?: string; corps?: string; attrs?: string }): string =>
  `<div class="titre-libre"${attrs ? ` ${attrs}` : ''} data-piece="titre-libre" ${place(CADRES['titre-libre'])} data-primitive="titreLibre">${auxPlaces('titre-libre', {
    sur: `<div class="sur rubrique ombre">${sur}</div>`, nom: `<div class="nom gothique"${releve('titre')}>${nom}</div>`,
    filet: trait && filet({ losange: true, or: true }), suite, toile, corps,
  }, 'titreLibre')}</div>`;

/** Le gabarit du chapitre : au grand titre libre, la campagne, son tome, le chapitre sur sa toile et ce que la fenêtre en
 *  dit ; au socle, la compagnie ; ses gestes en action de coin. */
export const CHAPITRE = {
  titre: { icone: '', zone: 'fenetre.titre', au: 'libre' },
  cadres: [
    { role: 'titre-libre', ruban: '', zones: ['fenetre.corps', 'chapitre.campagne'] },
    { role: 'action-de-coin', ruban: '', zones: ['fenetre.gestes'] },
  ],
  socle: ['groupe.heros'],
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au chapitre. */
const MOTS = { px: 'PX de la compagnie', compagnie: 'La compagnie' };

const bande = (titre: string, droite = '') => `<div class="bande rubrique ombre"><span>${titre}</span>${droite}</div>`;

/** Les `gestes` de la fenêtre en action de coin, celui qui la valide en tête, armé ; au-dessus, ce que l'hôte dit
 *  (`avis`). */
const gestesAuCoin = (gestes: readonly Bouton[], avis: string, d: DessinsDeLHote): string => {
  const principal = gestes.find((b) => b.id.startsWith('fenetreValider'));
  return (avis && `<div class="avis-au-coin" ${place([1070, 484, 190, 110])}>${avis}</div>`)
    + actionDeCoin([...(principal ? [principal] : []), ...gestes.filter((b) => b !== principal)].map((b) => bouton({ ...b, focus: b === principal }, d)).join(''), `data-piece="action-de-coin" ${place(CADRES['action-de-coin'])}`);
};

/** Le chapitre sur la fenêtre `fenetre.*` qui le porte (les lignes `chapitre/…` de `textesDuChapitre`,
 *  `src/hote/chapitre.ts`), devant le `decor` ; `avis`, ce que l'hôte dit au-dessus de ses gestes. Vide sur une autre
 *  fenêtre. */
export function chapitre(z: Partial<Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.corps' | 'fenetre.gestes' | 'groupe.heros' | 'chapitre.campagne'>>, d: DessinsDeLHote, { avis = '', decor }: { avis?: string; decor?: string } = {}): string {
  const lignes = (z['fenetre.corps'] ?? []).filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('chapitre/'));
  const des = (id: string): string[] => lignes.filter((l) => l.id === `chapitre/${id}` || (id.endsWith('/') && l.id.startsWith(`chapitre/${id}`))).map((l) => esc(l.texte));
  const un = (id: string): string => des(id)[0] ?? '';
  if (!un('titre')) return '';
  const px = lignes.find((l) => l.id === 'chapitre/px');
  const recit = un('recit').split(/\n\s*\n/).filter(Boolean).map((p, k) => `<p class="ombre"${releve(`texte ${k + 1}`)}>${p}</p>`).join('');
  const solde = (texte: string, k: number) => `<div class="solde">${rond(d.icone('interface/fait'), 'Fait', '', 'menu', { arme: true, marque: true })}<span class="ombre"${releve(`objectif ${k + 1}`)}>${texte}</span></div>`;
  const colonne = (titre: string, cle: string, noms: string[], vide: string) => `<div>${bande(titre)}<p class="ombre"${releve(cle)}>${noms.join(separateur()) || vide}</p></div>`;
  const cloture = px ? `<p class="ombre"${releve('sous-titre')}>${un('sousTitre')}</p>
    ${bande(un('chronique'), `<span class="px">${MOTS.px} <b class="chiffres">${esc(px.gain ?? '')}</b></span>`)}${des('objectif/').map(solde).join('') || `<p class="ombre">${un('sansObjectif')}</p>`}
    <div class="deux">${colonne(un('lieux'), 'lieux', des('lieu/'), un('sansLieu'))}
      ${colonne(un('tombes'), 'tombés', des('tombe/'), un('sansPerte'))}</div>` : '';
  // Le chapitre qui se clôt se nomme sur la toile, sous sa campagne quand elle s'est ouverte sur un titre.
  const campagne = px ? z['chapitre.campagne']?.[0] : undefined;
  const tome = px ? campagne?.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === 'tome')?.texte : undefined;
  const toile = px ? campagne && un('titre') : un('numero');
  const gestes = (z['fenetre.gestes'] ?? []).filter((e): e is Bouton => e.type === 'bouton');
  return ecran({
    nom: campagne?.nom ?? lignes.find((l) => l.id === 'chapitre/titre')!.texte, ...(decor === undefined ? {} : { decor }),
    cadres: [
      titreLibre({
        attrs: 'id="carton"', sur: un('surtitre') || esc(z['fenetre.titre']?.[0]?.texte ?? ''), nom: campagne ? esc(campagne.nom) : un('titre'),
        suite: `<div class="tome gothique ombre">${px ? esc(tome ?? '') : un('sousTitre')}</div>`,
        toile: toile ? `<div class="toile-ombre"><div class="toile"><span class="gothique"${releve('chapitre')}>${toile}</span></div></div>` : '',
        corps: recit + cloture,
      }),
      bandeauDesHeros(z['groupe.heros'] ?? [], d, MOTS.compagnie),
      gestesAuCoin(gestes, avis, d),
    ].join(''),
  });
}
