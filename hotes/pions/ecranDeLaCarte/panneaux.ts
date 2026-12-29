/** Les panneaux et les aperçus de la carte du monde, et sa mini-carte. */
import { pointDeLaCompagnie, pointDeLEndroit, quandDuMonde, type teintesDesFactions } from '../../../src/hote/projection';
import { contracter, deElide, enTete, t } from '../../../src/i18n';
import { accesALaVisite, accesDuJoueur } from '../../kit/domaines';
import { joue, lieuDesigne, pointsAuCadre } from '../../kit/elements';
import { esc, jauge, plaque, type Apercu, type GesteEnRond } from '../../kit/kit';
import { ligneDeListe, puce } from '../../kit/listes';
import { glose, ligne, rubrique } from '../../kit/textes';
import { styleDeLaTeinte, viewBoxDeLaVue, type MondeAMontrer, type VueDeLaCarte } from '../carte';
import { ecuDuPlan, type CompagnieAMontrer } from '../compagnies';
import type { EcranDeLaCarte } from './modele';

/** Les nombres d'une `viewBox`. */
export const boite = (v: string): number[] => v.split(' ').map(Number);

/** « n membre(s) ». */
const membres = (n: number) => `${n} membre${n > 1 ? 's' : ''}`;
/** Le nom du lieu `id` du plan `monde`. */
export const nomDuLieu = (monde: MondeAMontrer, id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? id;

/** Où se tient la compagnie `c`, en une ligne. */
export const ouEst = (monde: MondeAMontrer, c: CompagnieAMontrer): string => ('lieu' in c.ou
  ? c.vueLe !== undefined ? `Vue la dernière fois ${contracter('à', nomDuLieu(monde, c.ou.lieu))}, le ${quandDuMonde(c.vueLe)}` : contracter('À', nomDuLieu(monde, c.ou.lieu))
  : `En marche vers ${nomDuLieu(monde, c.ou.marche.vers)}, arrivée le ${quandDuMonde(c.ou.marche.arrivee)}`);

/** L'aperçu de la compagnie `c` au survol. */
export const apercuDeLaCompagnie = (monde: MondeAMontrer, c: CompagnieAMontrer): Apercu =>
  ({ nom: c.nom, nature: `${c.faction?.nom ?? 'Sans faction'} · ${membres(c.effectif)}`, texte: ouEst(monde, c) });

/** Les compagnies du plan `monde` qui se tiennent au lieu `id` (`ici`), celles qui y marchent (`viennent`) et celles qu'on y a vues la dernière fois (`vues`), chaque point du
 *  plan lu au lieu qu'il désigne (`lieuDesigne`), une sortie à celui où elle mène. MyEdO/game#7300 */
function compagniesDuLieu(monde: MondeAMontrer, id: string): { ici: CompagnieAMontrer[]; viennent: CompagnieAMontrer[]; vues: CompagnieAMontrer[] } {
  const designe = (n: string) => lieuDesigne(monde.lieux, n);
  const la = monde.compagnies.filter((c) => 'lieu' in c.ou && designe(c.ou.lieu) === id);
  return {
    ici: la.filter((c) => c.vueLe === undefined), vues: la.filter((c) => c.vueLe !== undefined),
    viennent: monde.compagnies.filter((c) => 'marche' in c.ou && designe(c.ou.marche.vers) === id),
  };
}

/** L'aperçu du lieu `l` au survol : sa Taille et son tenant, ses établissements, les compagnies qui se tiennent au lieu
 *  qu'il désigne ou y marchent (`compagniesDuLieu`), et au pied le geste qui ouvre son panneau. MyEdO/game#7300 */
export function apercuDuLieu(monde: MondeAMontrer, l: MondeAMontrer['lieux'][number]): Apercu {
  const nature = [l.taille, l.tenant?.nom ? `tenu par ${l.tenant.nom}` : ''].filter(Boolean).join(' · ');
  const { ici, viennent, vues } = compagniesDuLieu(monde, lieuDesigne(monde.lieux, l.id));
  const noms = (cs: CompagnieAMontrer[]) => cs.map((c) => c.nom).join(', ');
  const texte = [l.etablissements.length ? `Établissements : ${l.etablissements.join(', ')}.` : '', ici.length ? `Ici : ${noms(ici)}.` : '', viennent.length ? `En route vers lui : ${noms(viennent)}.` : '', vues.length ? `Vues ici la dernière fois : ${noms(vues)}.` : ''].filter(Boolean).join(' ');
  return { nom: l.nom, ...(nature ? { nature: enTete(nature) } : {}), ...(texte ? { texte } : {}), pied: 'Un clic ouvre sa fiche.' };
}

/** La teinte de chaque faction du plan (`teintesDesFactions`). */
type TeinteDesFactions = ReturnType<typeof teintesDesFactions>;

/** La mini-carte du plan `monde` : son sol et ses eaux (les fragments du décor), ses routes par leur tracé, ses lieux en points, ses
 *  compagnies et ses rencontres en marques, et le cadre de la vue `vue`, au repère du cadre. */
export function miniCarte(m: EcranDeLaCarte, vue: VueDeLaCarte, teinte: TeinteDesFactions): string {
  const { monde } = m;
  const { w: L, h: H } = monde.cadre;
  const e = monde.emprise;
  const r = monde.symbole * L;
  const routes = monde.routes.map((x) => `<polyline fill="none" points="${pointsAuCadre(x.trace, L, H)}"/>`).join('');
  const lieux = monde.lieux.map((l) => `<circle class="lieu${l.bandeau ? ` ${l.bandeau}` : ''}" cx="${l.x * L}" cy="${l.y * H}" r="${r * (l.bandeau ? 0.28 : 0.16)}"/>`).join('');
  const compagnies = monde.compagnies.map((c) => {
    const p = pointDeLaCompagnie(monde, c);
    return `<circle class="compagnie"${styleDeLaTeinte(teinte(c.faction))} cx="${p.x * L}" cy="${p.y * H}" r="${r * 0.42}"/>`;
  }).join('');
  const rencontres = m.rencontres.map((x) => {
    const p = pointDeLEndroit(monde, x.ou);
    return `<circle class="rencontre" cx="${p.x * L}" cy="${p.y * H}" r="${r * 0.5}"/>`;
  }).join('');
  const [vx, vy, vl, vh] = boite(viewBoxDeLaVue(monde, vue));
  return `<svg class="mini-carte-du-monde" viewBox="${e.x * L} ${e.y * H} ${e.largeur * L} ${e.hauteur * H}" role="img" aria-label="Mini-carte : un clic y centre la vue">`
    + `<g class="decor">${monde.decor.fragments.join('')}</g><g class="routes">${routes}</g><g class="lieux">${lieux}</g><g class="rencontres">${rencontres}</g><g class="compagnies">${compagnies}</g>`
    + `<rect class="cadre-de-vue" x="${vx}" y="${vy}" width="${vl}" height="${vh}"/></svg>`;
}

/** Le geste qui sort du plan de la ville montrée par `monde` (`PlanMisEnPage.ville.sortie`, `data-jeu`) ; aucun sur la
 *  carte du monde. MyEdO/game#4277 */
export const sortieDeLaVille = ({ ville }: Pick<MondeAMontrer, 'ville'>): Omit<GesteEnRond, 'icone'> | null =>
  ville && { libelle: `Sortir ${deElide(ville.nom)}`, attrs: joue({ type: ville.sortie.verbe, args: ville.sortie.args }) };
/** Le geste qui centre la vue sur le choix du joueur. */
const centrerLaVue = (m: EcranDeLaCarte) => `<div class="gestes">${plaque('Centrer la vue', 'data-centrer', { icone: m.icones.centrer, taille: 'petite' })}</div>`;

/** Le panneau de la compagnie `c` : son écu, sa faction, son effectif, où elle se tient ou sa marche, ses membres. */
export function panneauDeLaCompagnie(m: EcranDeLaCarte, c: CompagnieAMontrer, teinte: string): string {
  const { monde } = m;
  const marche = 'marche' in c.ou ? c.ou.marche : null;
  const ou = marche
    ? ligne({ libelle: 'En marche', valeur: `${esc(nomDuLieu(monde, marche.de))} → ${esc(nomDuLieu(monde, marche.vers))}`, variante: 'empilee' })
      + ligne({ libelle: 'Arrivée', valeur: esc(quandDuMonde(marche.arrivee)), variante: 'empilee', dessous: jauge(marche.part) })
    : ligne({ libelle: c.vueLe === undefined ? 'Se tient à' : 'Vue la dernière fois à', valeur: esc(nomDuLieu(monde, (c.ou as { lieu: string }).lieu)) })
      + (c.vueLe === undefined ? '' : ligne({ libelle: 'Le', valeur: esc(quandDuMonde(c.vueLe)) }));
  const liste = c.membres.length
    ? c.membres.map((x) => ligneDeListe({ marque: puce(), nom: esc(x.nom), precision: esc([x.carriere, x.rang && t(`ecran.bande.${x.rang}`)].filter(Boolean).join(' · ')) })).join('')
    : `<p class="aucun">${glose({ texte: 'Aucun membre.' })}</p>`;
  return `<div class="fiche-de-la-carte"><div class="tete">${ecuDuPlan(c, teinte, 48, m.motifs.emblemes)}<div><div class="nom-propre moyen gothique">${esc(c.nom)}</div><div class="sous-titre">${esc(c.faction?.nom ?? 'Sans faction')}</div></div></div>`
    + `${centrerLaVue(m)}${ligne({ libelle: 'Effectif', valeur: membres(c.effectif) })}${ou}${c.membres.length || !c.effectif ? `${rubrique({ texte: 'Membres' })}<div class="membres">${liste}</div>` : ''}</div>`;
}

/** Le panneau du lieu `id` : sa Taille, son tenant, ses établissements, les compagnies qui s'y tiennent et celles qui y marchent
 *  (`compagniesDuLieu`), chacune qu'un clic choisit, les lieux où mènent ses routes, chacun qu'un clic choisit, et les rencontres qui s'y sont
 *  tenues ; chaque point du plan s'y lit au lieu qu'il désigne (`lieuDesigne`), une sortie à celui où elle mène.
 *  MyEdO/game#7300 */
export function panneauDuLieu(m: EcranDeLaCarte, id: string, teinte: TeinteDesFactions): string {
  const { monde } = m;
  const l = monde.lieux.find((x) => x.id === id)!;
  const ligneDeCompagnie = (c: CompagnieAMontrer) => ligneDeListe({
    marque: ecuDuPlan(c, teinte(c.faction), 26, m.motifs.emblemes), nom: esc(c.nom), precision: esc(c.faction?.nom ?? 'Sans faction'),
    fin: plaque('Voir', `data-choisir-compagnie="${esc(c.id)}"`, { taille: 'petite' }),
  });
  const liste = (titre: string, cs: CompagnieAMontrer[]) => (cs.length ? `${rubrique({ texte: titre })}${cs.map(ligneDeCompagnie).join('')}` : '');
  const designe = (n: string) => lieuDesigne(monde.lieux, n);
  const { ici, viennent, vues } = compagniesDuLieu(monde, id);
  const rencontres = m.rencontres.filter((r) => 'lieu' in r.ou && r.ou.lieu === id);
  const voisins = [...new Set(monde.routes.flatMap((r) => (designe(r.de) === id ? [designe(r.vers)] : designe(r.vers) === id ? [designe(r.de)] : [])))]
    .map((v) => monde.lieux.find((x) => x.id === v)!).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const registre = m.panneaux.find((p) => typeof p.contenu !== 'string' && p.contenu.entree === 'lieux' && p.contenu.domaines.some((d) => d.id === id));
  const contenu = registre && typeof registre.contenu !== 'string' ? registre.contenu : undefined;
  const jouer = contenu?.joueur ? accesDuJoueur(l) : '';
  const explorer = accesALaVisite(id, contenu?.lieuxAExplorer);
  const consulter = registre ? plaque('Ouvrir le registre', `data-ouvrir-registre="${esc(registre.id)}" data-domaine="${esc(id)}"`, { taille: 'petite' }) : '';
  const etablissements = l.etablissements.length
    ? `${rubrique({ texte: 'Établissements' })}${l.etablissements.map((e) => ligneDeListe({ marque: puce(), nom: esc(e), cle: 'etablissement' })).join('')}`
    : '';
  const routes = voisins.length
    ? `${rubrique({ texte: 'Routes vers' })}${voisins.map((v) => ligneDeListe({ marque: puce(), nom: esc(v.nom), precision: esc(v.taille ?? ''), fin: plaque('Voir', `data-choisir-lieu="${esc(v.id)}"`, { taille: 'petite' }) })).join('')}`
    : '';
  return `<div class="fiche-de-la-carte">${m.partir?.(id) ?? ''}${centrerLaVue(m)}${ligne({ libelle: 'Taille', valeur: esc(l.taille ?? 'Hors agglomération') })}${ligne({ libelle: 'Tenu par', valeur: esc(l.tenant?.nom ?? 'Personne') })}`
    + consulter + explorer + jouer + etablissements
    + (ici.length || viennent.length || vues.length ? liste('Compagnies ici', ici) + liste('En route vers lui', viennent) + liste('Vues ici la dernière fois', vues) : `<p class="aucun">${glose({ texte: 'Aucune compagnie ici ni en route.' })}</p>`)
    + routes
    + (rencontres.length ? `${rubrique({ texte: 'Rencontres' })}${rencontres.map((r) => ligneDeListe({ marque: puce(), nom: esc(r.apercu.nom), precision: esc(r.apercu.nature ?? ''), ...(r.revoir ? { fin: plaque(esc(r.revoir.geste), r.revoir.attrs, { taille: 'petite' }) } : {}) })).join('')}` : '')
    + '</div>';
}
