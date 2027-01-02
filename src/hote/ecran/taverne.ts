import { argentEnMots, catalogueDu, taverneEnVue, humanizeRefus } from '../../noyau/index';
import type { Catalogue, RecrutementEnVue, Jeu } from '../../noyau/index';
import { NOM_DE_VERBE } from '../verbes.generated';
import { t } from '../../i18n';
import { redigerLEntree } from '../journal';
import { ligne, puce, boutonDeGeste, entite, attenteDuChoix } from '../elements';
import type { Element, Entite, Saisie } from '../elements';
import { auSiege } from './siege';
import { titreDeLAffiche, annonceDeLAffiche } from './lieu';

export function tablesDeJeu(etat: Jeu & { readonly catalogue?: Catalogue }): Element[] {
  const cat = catalogueDu(etat);
  const salle = taverneEnVue(etat, cat);
  if (!salle) return [];
  const tables = salle.tables.map((table): Entite => ({
    type: 'entite', id: 'taverne/jeu/' + table.id, nom: table.nom, ton: 'neutre',
    elements: table.joueurs.map((h) => {
      const id = `taverne/${table.id}/${h.id}`;
      const champ = (nom: string) => ({ id: id + '/' + nom, nom, optionnel: false, ton: 'neutre' as const });
      const premier = h.options.find((o) => !o.refus);
      const [seul, autre] = h.options;
      const champs: Saisie[] = [
        { ...champ('gameId'), type: 'fixe', valeur: table.id },
        seul && !autre ? { ...champ('opponent'), type: 'fixe', valeur: seul.valeur } : { ...champ('opponent'), type: 'saisieChoix', libelle: t('tavern.visAvis'), attente: attenteDuChoix(t('tavern.visAvis')), valeurs: h.options.map((o) => ({
          libelle: o.nom, valeur: o.valeur, presse: o === premier, refus: humanizeRefus(o.refus, cat),
        })) },
      ];
      if (table.allies.length) champs.push({ ...champ('allyProfil'), type: 'saisieChoix', libelle: t('tavern.allie'), attente: attenteDuChoix(t('tavern.allie')),
        valeurs: table.allies.map((a, i) => ({ libelle: a.nom, valeur: a.id, presse: !i, refus: null })) });
      champs.push({ ...champ('stakeBrass'), type: 'saisieNombre', libelle: t('tavern.miseUnitaire'), valeur: h.mise, min: table.miseMin, max: Math.max(table.miseMin, h.bourse), pas: 1 });
      if (table.effectifReglable) champs.push({ ...champ('tablePlayers'), type: 'saisieNombre', libelle: t('tavern.effectif'), valeur: 2, min: 2, max: 12, pas: 1 });
      return auSiege(etat, { type: 'formulaire', verbe: NOM_DE_VERBE.jouerALaTaverne, id, libelle: seul && !autre ? t('tavern.jouerContre', { who: h.nom, adversaire: seul.nom }) : t('tavern.jouerAvec', { who: h.nom }),
        refus: premier ? null : humanizeRefus(h.options[0]?.refus ?? { motif: 'personneDansLaSalle' }, cat), focus: false, champs: [
          { type: 'fixe', id: id + '/heroId', nom: 'heroId', optionnel: false, valeur: h.id },
          { ...champ('partie'), type: 'saisieObjet', libelle: `${table.test} ${h.score} · ${h.argent}`, champs },
        ] }, cat);
    }),
  }));
  const bilan = salle.bilan && redigerLEntree(salle.bilan, cat);
  return [...(bilan ? [ligne('taverne/bilan', bilan)] : []), ...tables];
}

/** Le recrutement au poste `r.poste` d'un départ : ceux qui s'engagent ici, en entités (`candidat/<id>`), leur
 *  métier et leur Compétence, leurs gages et leur engagement, fermé de sa raison ; l'affiche (`affiche`), son titre, son
 *  annonce, ses gages et sa pose ; puis le retour au matériel. EDO 09 l.125-139 ; MyEdO/game#5602 */
export function recrutement(r: RecrutementEnVue, cat: Catalogue): Element[] {
  const { affiche } = r;
  return [
    ligne('recrutement/poste', t('ecran.preparatifs.pourLePoste', { poste: r.poste.charAt(0).toLowerCase() + r.poste.slice(1) })),
    ...r.candidats.map((c) => entite(`candidat/${c.id}`, c.nom, [
      ligne('metier', t('ecran.preparatifs.competence', { metier: c.metier, competence: c.competence, valeur: c.valeur })),
      ...(c.trait ? [ligne('trait', c.trait)] : []),
      puce('gages', t('verbe.preparatifs.paie'), t('ecran.preparatifs.gagesDeLaSemaine', { montant: argentEnMots(c.gages) })),
      boutonDeGeste('engager', t('ecran.preparatifs.engager'), c.geste, humanizeRefus(c.refus, cat)),
    ])),
    ...(r.candidats.length ? [] : [ligne('recrutement/personne', t('ecran.preparatifs.nulAuLieu'))]),
    ...(affiche ? [entite('affiche', titreDeLAffiche(affiche), [
      ligne('annonce', annonceDeLAffiche(affiche)),
      ...(affiche.autresGages ? [boutonDeGeste('gages', t('ecran.preparatifs.gages', { montant: argentEnMots(affiche.parJour) }), affiche.autresGages, null)] : []),
      boutonDeGeste('afficher', t(affiche.posee ? 'ecran.preparatifs.retirer' : 'ecran.preparatifs.afficher'), affiche.geste, null),
    ])] : []),
    boutonDeGeste('retour', t('ecran.preparatifs.retour'), r.retour, null),
  ];
}
