/** Les fiches et les aperçus de la carte du monde. */
import type { teintesDesFactions } from '../../../src/hote/pionsDeLaCarte';
import { contracter, deElide, enTete, pluriel, t } from '../../../src/i18n';
import { joue, lieuDesigne } from '../../kit/elements';
import { apercuDe, esc, type Apercu } from '../../kit/kit';
import { faitsDeScene, jaugeDeScene, ligneDeScene, mesureDeScene, outilsDeScene, pucesDeScene, type GesteDeScene } from '../../kit/piecesDeScene';
import { allerVisiter, listeFiltree, piedDuLieu, type PageDuRegistre, type Registre } from '../../kit/registreDeScene';
import type { MondeAMontrer } from '../carte';
import { ecuDuPlan, type CompagnieAMontrer } from '../compagnies';
import type { EcranDeLaCarte, PanneauDeLaCarte } from './modele';
import { quandDuMonde } from '../../../src/hote/formesDeLaProjection';

/** « n membre(s) ». */
const membres = (n: number) => `${n} membre${pluriel(n)}`;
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

/** Le geste qui sort du plan de la ville montrée par `monde` (`PlanMisEnPage.ville.sortie`, `data-jeu`) ; aucun sur la
 *  carte du monde. MyEdO/game#4277 */
export const sortieDeLaVille = ({ ville }: Pick<MondeAMontrer, 'ville'>): GesteDeScene | null =>
  ville && { nom: `Sortir ${deElide(ville.nom)}`, attrs: joue({ type: ville.sortie.verbe, args: ville.sortie.args }) };
/** Le geste qui centre la vue sur le choix du joueur. */
const CENTRER: GesteDeScene = { nom: 'Centrer la vue', attrs: 'data-centrer' };

/** Le registre que montre le panneau `p`, s'il en montre un. */
export const registreDe = ({ contenu }: PanneauDeLaCarte): Registre | undefined => (typeof contenu !== 'string' && 'domaines' in contenu ? contenu : undefined);
/** La ligne de la compagnie `c`, sous son écu, qu'un clic choisit ; `precision`, ce qu'elle en dit. */
const ligneDeLaCompagnie = (m: EcranDeLaCarte, c: CompagnieAMontrer, teinte: TeinteDesFactions, precision: string): string => ligneDeScene({
  tete: ecuDuPlan(c, teinte(c.faction), 26, m.motifs.emblemes), nom: c.nom, precision, attrs: `data-choisir-compagnie="${esc(c.id)}"${apercuDe(apercuDeLaCompagnie(m.monde, c))}`,
});

/** Chaque compagnie du plan, là où elle se tient, sous la recherche `filtre`. */
export const listeDesCompagnies = (m: EcranDeLaCarte, teinte: TeinteDesFactions, filtre = ''): PageDuRegistre => {
  const { compagnies } = m.monde;
  return {
    titre: 'Compagnies', sousTitre: `${compagnies.length} compagnie${compagnies.length > 1 ? 's' : ''}`, pied: '',
    corps: listeFiltree('Nom, faction ou lieu', filtre, compagnies.map((c) => ligneDeLaCompagnie(m, c, teinte, [c.faction?.nom, ouEst(m.monde, c)].filter(Boolean).join(' · ')))),
  };
};

/** La fiche de la compagnie `c` : sa faction, son effectif, où elle se tient ou sa marche, ses membres. */
export function ficheDeLaCompagnie(m: EcranDeLaCarte, c: CompagnieAMontrer, teinte: TeinteDesFactions): PageDuRegistre {
  const { monde } = m;
  const ou = 'marche' in c.ou
    ? faitsDeScene([{ libelle: 'En marche', valeur: `${nomDuLieu(monde, c.ou.marche.de)} → ${nomDuLieu(monde, c.ou.marche.vers)}` }])
      + mesureDeScene({ nom: 'Arrivée', valeur: quandDuMonde(c.ou.marche.arrivee), barre: jaugeDeScene(c.ou.marche.part, 1) })
    : faitsDeScene([
      { libelle: c.vueLe === undefined ? 'Se tient à' : 'Vue la dernière fois à', valeur: nomDuLieu(monde, c.ou.lieu) },
      ...(c.vueLe === undefined ? [] : [{ libelle: 'Le', valeur: quandDuMonde(c.vueLe) }]),
    ]);
  const liste = m.panneaux.find((p) => typeof p.contenu !== 'string' && 'compagnies' in p.contenu);
  return {
    titre: c.nom, sousTitre: membres(c.effectif), pied: outilsDeScene([...(liste ? [{ nom: 'Liste', attrs: `data-panneau="${esc(liste.id)}"` }] : []), CENTRER]),
    corps: pucesDeScene([{ signe: ecuDuPlan(c, teinte(c.faction), 26, m.motifs.emblemes), nom: c.faction?.nom ?? 'Sans faction' }]) + ou
      + (c.membres.length ? `<h3>Membres</h3>${faitsDeScene(c.membres.map((x) => ({ libelle: x.nom, valeur: [x.carriere, x.rang && t(`ecran.bande.${x.rang}`)].filter(Boolean).join(' · ') })))}` : ''),
  };
}

/** La fiche du lieu `id` : sa Taille, son tenant, ses établissements, les compagnies qui s'y tiennent et celles qui y marchent
 *  (`compagniesDuLieu`), chacune qu'un clic choisit, les lieux où mènent ses routes, chacun qu'un clic choisit, et les rencontres qui s'y sont
 *  tenues ; chaque point du plan s'y lit au lieu qu'il désigne (`lieuDesigne`), une sortie à celui où elle mène.
 *  MyEdO/game#7300 */
export function ficheDuLieu(m: EcranDeLaCarte, id: string, teinte: TeinteDesFactions): PageDuRegistre {
  const { monde } = m;
  const l = monde.lieux.find((x) => x.id === id)!;
  const sousTitre = (titre: string, lignes: readonly string[]) => (lignes.length ? `<h3>${titre}</h3>${lignes.join('')}` : '');
  const compagnies = (titre: string, cs: CompagnieAMontrer[]) => sousTitre(titre, cs.map((c) => ligneDeLaCompagnie(m, c, teinte, c.faction?.nom ?? 'Sans faction')));
  const designe = (n: string) => lieuDesigne(monde.lieux, n);
  const { ici, viennent, vues } = compagniesDuLieu(monde, id);
  const voisins = [...new Set(monde.routes.flatMap((r) => (designe(r.de) === id ? [designe(r.vers)] : designe(r.vers) === id ? [designe(r.de)] : [])))]
    .map((v) => monde.lieux.find((x) => x.id === v)!).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const registre = m.panneaux.find((p) => { const r = registreDe(p); return r?.entree === 'lieux' && r.domaines.some((d) => d.id === id); });
  const contenu = registre && registreDe(registre);
  return {
    titre: l.nom, sousTitre: l.taille ?? 'Hors agglomération',
    corps: faitsDeScene([{ libelle: 'Tenu par', valeur: l.tenant?.nom ?? 'Personne' }])
      + (l.etablissements.length ? `<h3>Établissements</h3>${pucesDeScene(l.etablissements.map((nom) => ({ nom })))}` : '')
      + (ici.length || viennent.length || vues.length ? compagnies('Compagnies ici', ici) + compagnies('En route vers lui', viennent) + compagnies('Vues ici la dernière fois', vues) : '<p>Aucune compagnie ici ni en route.</p>')
      + sousTitre('Routes vers', voisins.map((v) => ligneDeScene({ nom: v.nom, precision: v.taille, attrs: `data-choisir-lieu="${esc(v.id)}"` })))
      + sousTitre('Rencontres', m.rencontres.filter((r) => 'lieu' in r.ou && r.ou.lieu === id)
        .map((r) => ligneDeScene({ nom: r.apercu.nom, precision: r.apercu.nature, dit: r.revoir?.geste, attrs: r.revoir?.attrs }))),
    pied: piedDuLieu(l, contenu?.joueur, [
      CENTRER, ...(registre ? [{ nom: 'Registre', attrs: `data-ouvrir-registre="${esc(registre.id)}" data-domaine="${esc(id)}"` }] : []), ...allerVisiter(id, contenu?.lieuxAExplorer),
    ]),
  };
}
