export function canAnimateDesk(element: Element) {
  return typeof element.animate === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function animateDeskDeparture(workspace: HTMLElement) {
  const papers = Array.from(workspace.querySelectorAll('.paper-slot .document'), (paper, index) =>
    paper.animate(
      [{ opacity: 1, transform: 'translate(0, 0)' },
        { opacity: 0, transform: 'translate(24px, 30px) rotate(5deg) scale(.95)' }],
      { duration: 155, delay: index * 25, easing: 'ease-in', fill: 'forwards' },
    ));
  const traveler = Array.from(workspace.querySelectorAll('.booth-traveler img'), image =>
    image.animate(
      [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(42px)' }],
      { duration: 170, easing: 'ease-in', fill: 'forwards' },
    ));
  return Promise.allSettled([...papers, ...traveler].map(animation => animation.finished));
}

export function animateDeskArrival(root: HTMLElement) {
  for (const image of root.querySelectorAll<HTMLImageElement>('.inspection-workspace .booth-traveler img')) {
    const enter = () => {
      if (!image.isConnected) return;
      image.animate(
        [{ opacity: 0, transform: 'translateX(-42px)' }, { opacity: 1, transform: 'translateX(0)' }],
        { duration: 230, easing: 'ease-out' },
      );
    };
    if (image.complete) enter();
    else image.addEventListener('load', enter, { once: true });
  }
  for (const paper of root.querySelectorAll('.inspection-workspace .paper-slot .document')) {
    paper.animate(
      [{ opacity: 0, transform: 'translateY(12px) rotate(-2deg)' },
        { opacity: 1, transform: 'translateY(0) rotate(0)' }],
      { duration: 200, easing: 'ease-out' },
    );
  }
}
