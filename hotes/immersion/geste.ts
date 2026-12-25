/** Le bouton qui nomme au bas de l'image le geste que la touche ferait, caché tant qu'aucun ne s'offre. */
export function boutonDuGeste(racine: HTMLElement) {
  const bouton = racine.ownerDocument.createElement('button');
  bouton.type = 'button';
  bouton.hidden = true;
  Object.assign(bouton.style, {
    position: 'absolute', zIndex: '1', bottom: '19%', left: '50%', transform: 'translateX(-50%)', cursor: 'pointer',
    background: 'var(--chene-nuit)', color: 'var(--ivoire)', border: '1px solid var(--or-moyen)',
    padding: '7px 14px', font: 'inherit', whiteSpace: 'nowrap',
  });
  racine.append(bouton);
  return bouton;
}
