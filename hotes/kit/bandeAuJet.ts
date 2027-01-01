/**
 * LA BANDE AU JET, EN SCÈNE (MyEdO/game#7875) : plusieurs personnages passent le même Test ensemble. Ce qui les y expose et ce que chaque
 * issue donne se disent une fois, puis une ligne par personnage : son Test et ses chances, son dé et ce qu'il lui a fait une fois tombé, et
 * les points de Chance qu'il peut y mettre, et les Tests entre lesquels il choisit. Chaînes HTML que dessine `devantLaScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Jet } from '../../src/hote/elements';
import { designe, joue, quiJette, type DessinsDeLHote } from './elements';
import { de, deLaRangee } from './epreuve';
import { enjeuxDe, issuesDuTest, calcul, paragraphes, TUS } from './jetDeScene';
import { esc, majuscule } from './kit';
import { pucesDeScene, rondDeScene, type PuceDeScene } from './piecesDeScene';

type Zones = Partial<ZonesDeLEcran>;
/** L'issue d'un Test opposé, que la fenêtre dit d'une phrase. */
const VERDICT = 'verdict';

/** Les jets que la fenêtre des zones `z` fait passer ensemble, une rangée chacun ; vide pour un jet seul, un duel, des dés sans jeteur, ou
 *  un seul qui tienne la main (`Jet.reserves`), que l'issue ne dit pas d'une phrase : les autres se lisent alors sous son jet (`jetDeScene`). */
export function rangeesDeLaBande(z: Zones): Jet[] {
  const jets = de(z['fenetre.corps'] ?? [], 'jet');
  const seul = jets.filter((j) => j.reserves).length < 2 && !de(z['fenetre.corps'] ?? [], 'ligne').some((l) => l.id === VERDICT);
  return jets.length > 1 && !seul && jets.every((j) => j.combattant !== null && /^(jet|rangee\/\d+|jets\/\d+\/\d+)$/.test(j.id)) ? jets : [];
}

const puceDuBouton = (b: Bouton, tenue?: boolean): PuceDeScene => ({ nom: b.libelle, attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}`, ...(tenue === undefined ? {} : { tenue }) });

/** La rangée du jet `j`, de ce qu'il mettait en jeu quand plusieurs bandes se lisent ensemble (`Jet.objet`) ; ses gestes vont à la première rangée du combattant,
 *  celle de la bande qui se joue ; `oppose` : l'issue du Test opposé se dit au-dessus, et la rangée ne montre que le DR qui la départage. */
function laRangee(j: Jet, gestes: readonly Bouton[], choix: readonly Choix[], oppose: boolean, d: DessinsDeLHote): string {
  const tombe = j.resultat !== null, chance = tombe ? [] : (j.reserves ?? []).map((r) => `${r.libelle} ${r.valeur ?? ''}`);
  const dit = tombe ? [j.objet, `${j.libelle} ${j.cible ?? ''}`, j.resultat, oppose ? null : j.dr] : [j.libelle, ...chance];
  const suites = pucesDeScene((j.suites ?? []).map((p) => ({ nom: p.libelle, valeur: p.valeur, mal: p.ton === 'echec' || p.ton === 'alerte' })));
  const bout = tombe ? (oppose ? j.dr : null) ?? majuscule(j.verdict ?? '') : j.chances ? `${j.chances.pourcent} %` : j.cible ?? '';
  return `<li>${j.combattant ? rondDeScene(j.combattant, undefined, d) : ''}<div><b>${esc(quiJette(j))}</b><small>${esc(dit.filter(Boolean).join(' · '))}</small></div>
    ${suites}${choix.map((c) => pucesDeScene(c.valeurs.map((b) => puceDuBouton(b, b.presse)))).join('')}${pucesDeScene(gestes.map((b) => puceDuBouton(b)))}
    <em class="${j.ton === 'neutre' || oppose ? '' : j.ton}" data-bulle="${esc(calcul(j))}">${esc(bout)}</em></li>`;
}

/** Le corps de la fenêtre des zones `z` où les rangées `jets` se jouent ensemble. */
export function bandeAuJet(z: Zones, jets: readonly Jet[], d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], gestes = de(z['fenetre.gestes'] ?? [], 'bouton').filter((b) => b.refus === null);
  const choix = (z['fenetre.reglages'] ?? []).filter((e): e is Choix => (e.type === 'choix' || e.type === 'liste') && e.refus === null);
  const oppose = de(corps, 'ligne').some((l) => l.id === VERDICT);
  const dits = de(corps, 'ligne').filter((l) => !TUS.test(l.id) && !/(^|\/)consequence\//.test(l.id)).map((l) => l.texte);
  return `<div class="gs-exposition">${paragraphes(dits)}</div>${jets.every((j) => j.resultat === null) ? issuesDuTest(enjeuxDe(corps)) : ''}
    <ul class="gs-rangees">${jets.map((j, k) => { const sienne = jets.findIndex((x) => x.combattant === j.combattant) === k ? [j] : []; return laRangee(j, gestes.filter((b) => deLaRangee(b, sienne)), choix.filter((c) => deLaRangee(c, sienne)), oppose, d); }).join('')}</ul>`;
}
