/** La page de l'Atelier des PNJ : choisir un profil du bestiaire, poser son personnage et montrer sa fiche, section par
 *  section, telle que la rend le noyau (`ficheDuPersonnage`), ou ses fautes s'il est refusé. MyEdO/game#5705 */
import { cadre, esc } from '../../hotes/kit/kit';
import { ligneDeListe, puce } from '../../hotes/kit/listes';
import { etiquette, nom, rubrique, sousTitre } from '../../hotes/kit/textes';
import { t, type MsgKey } from '../../src/i18n';
import { ficheDuPersonnage, personnageDuProfil, profilsDuBestiaire, weaponStatParts, type CodexItem, type Faute, type FicheDuPorteur } from './atelier';

/** Une entrée d'une section de la fiche : son nom, sa valeur en chiffres, sa précision sous le nom. */
interface Entree { nom: string; valeur?: string | number; precision?: string }

/** Le nombre d'exemplaires, dit quand il y en a plusieurs. */
const fois = (n: number): string | undefined => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : undefined);

/** Les sections de la fiche, dans l'ordre du statbloc, chacune sous le bandeau de sa clé du catalogue, et ses entrées. */
export const SECTIONS_DE_LA_FICHE: readonly (readonly [string, MsgKey, (f: FicheDuPorteur) => Entree[]])[] = [
  ['attaques', 'ecran.statbloc.attaques', (f) => f.armes.map((a) => ({ nom: a.libelle, valeur: a.valeur, precision: [...weaponStatParts(a.profil), ...a.qualites.map((q) => q.libelle)].join(', ') }))],
  ['armure', 'ecran.statbloc.armure', (f) => f.armure.map((a) => ({ nom: a.localisation.nom, valeur: a.pa }))],
  ['traits', 'ecran.statbloc.traits', (f) => f.traits.map((x) => ({ nom: x.libelle }))],
  ['mutations', 'ecran.statbloc.mutations', (f) => f.mutations.map((x) => ({ nom: x.libelle }))],
  ['competences', 'ecran.statbloc.competences', (f) => f.competences.map((c) => ({ nom: c.libelle, valeur: c.valeur }))],
  ['talents', 'ecran.statbloc.talents', (f) => f.talents.map((x) => ({ nom: x.libelle, valeur: fois(x.fois) }))],
  ['sorts', 'ecran.statbloc.sorts', (f) => f.sorts.map((x) => ({ nom: x.libelle }))],
  ['prieres', 'ecran.statbloc.prieres', (f) => f.prieres.map((x) => ({ nom: x.libelle }))],
  ['possessions', 'ecran.statbloc.possessions', (f) => [
    ...f.possessions.map((p) => ({ nom: p.libelle, valeur: fois(p.nombre) })),
    ...f.mentions.map((m) => ({ nom: m.titre, precision: m.mentions.map((x) => (x.nombre > 1 ? t('ecran.fiche.possession', { libelle: x.libelle, nombre: x.nombre }) : x.libelle)).join(', ') })),
  ]],
];

/** Le profil de `f` : le Mouvement, chaque Caractéristique par son abréviation, les Blessures à leur maximum. */
function profil(f: FicheDuPorteur): string {
  const colonnes: [string, number][] = [[t('ecran.statbloc.m'), f.mouvement], ...f.caracteristiques.map((c): [string, number] => [c.abrege, c.valeur]), [t('ecran.statbloc.b'), f.blessures[1]]];
  return `<table class="profil"><tr>${colonnes.map(([a]) => `<th>${esc(a)}</th>`).join('')}</tr><tr>${colonnes.map(([, v]) => `<td>${v}</td>`).join('')}</tr></table>`;
}

/** La fiche `f` : son nom, son espèce et sa carrière, son profil, chaque section non vide, la source de son profil. */
function fiche(f: FicheDuPorteur): string {
  const qui = [f.espece?.libelle, f.carriere?.libelle].filter((x) => x).map(esc).join(' · ');
  const sections = SECTIONS_DE_LA_FICHE.flatMap(([cle, bandeau, entrees]) => {
    const liste = entrees(f);
    return liste.length
      ? [`<section data-section="${cle}">${rubrique({ texte: esc(t(bandeau)) })}${liste.map((e) => ligneDeListe({
        marque: puce(), nom: esc(e.nom), precision: e.precision ? esc(e.precision) : '',
        fin: e.valeur === undefined ? '' : etiquette({ texte: esc(e.valeur), variante: 'compte' }),
      })).join('')}</section>`]
      : [];
  });
  const source = f.source ? sousTitre({ texte: esc(t('ecran.statbloc.source', { source: f.source.libelle })) }) : '';
  return `${nom({ texte: esc(f.nom) })}${qui ? sousTitre({ texte: qui }) : ''}${profil(f)}${sections.join('')}${source}`;
}

/** Les fautes d'un personnage refusé, chacune à son lieu. */
const fautes = (liste: readonly Faute[]): string =>
  `<ul class="fautes">${liste.map((x) => `<li>${esc(`${x.lieu.map((s) => s.nom).join(' › ')} : ${x.message}`)}</li>`).join('')}</ul>`;

/** Montre sous `racine` le choix d'un profil du bestiaire, groupé comme au Compendium, et la fiche du personnage du
 *  profil choisi, redessinée à chaque choix. */
export function demarrer(racine: HTMLElement): void {
  const groupes = new Map<string, CodexItem[]>();
  for (const p of profilsDuBestiaire()) groupes.set(p.group ?? '', [...(groupes.get(p.group ?? '') ?? []), p]);
  const options = [...groupes].map(([groupe, profils]) => {
    const liste = profils.map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');
    return groupe ? `<optgroup label="${esc(groupe)}">${liste}</optgroup>` : liste;
  }).join('');
  racine.innerHTML = cadre(
    `<label class="champ"><span>Profil du bestiaire</span><select data-a="profil">${options}</select></label><div class="fiche"></div>`,
    { ruban: 'Atelier des PNJ', classe: 'atelier' },
  );
  const choix = racine.querySelector<HTMLSelectElement>('[data-a="profil"]')!;
  const montrer = (): void => {
    const r = ficheDuPersonnage(personnageDuProfil(choix.value));
    racine.querySelector('.fiche')!.innerHTML = 'fiche' in r ? fiche(r.fiche) : fautes(r.fautes);
  };
  choix.addEventListener('change', montrer);
  montrer();
}

if (import.meta.main) demarrer(document.getElementById('atelier-pnj')!);
