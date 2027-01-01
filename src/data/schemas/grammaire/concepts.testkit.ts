import { classeDeProduit } from './produits';
import { conceptDeLaClasse, conceptDuNoeud, type IdConceptPose } from './interne/concepts';
import { POSES_DE_GRAMMAIRE } from './interne/poses';
import { descendre } from './descente';

/** Les concepts POSÉS qu'aucun nœud des schémas `racines` n'atteint, par identité ou par classe de produit (`descendre`). */
export function posesPerdues(racines: readonly unknown[]): IdConceptPose[] {
  const atteints = new Set<IdConceptPose | undefined>();
  descendre(racines, ({ noeud }) => {
    const produit = classeDeProduit(noeud);
    atteints.add(conceptDuNoeud(noeud)).add(produit && conceptDeLaClasse(produit));
  });
  return (Object.keys(POSES_DE_GRAMMAIRE) as IdConceptPose[]).filter((id) => !atteints.has(id));
}
