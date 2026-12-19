/** Spins the favicon: a small disc with a sweeping rainbow highlight, one turn every two seconds. */
export function spinFavicon(link: HTMLLinkElement, view: Window): () => void {
  const canvas = view.document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) return () => undefined;
  let frame = 0;
  const draw = () => {
    const angle = (frame / 13) * Math.PI * 2;
    context.clearRect(0, 0, 64, 64);
    const gradient = context.createConicGradient(angle, 32, 32);
    gradient.addColorStop(0, '#1b2a6b');
    gradient.addColorStop(0.12, '#8fd8ff');
    gradient.addColorStop(0.2, '#3a4fc0');
    gradient.addColorStop(0.5, '#141d4a');
    gradient.addColorStop(0.62, '#ff9fc8');
    gradient.addColorStop(0.7, '#5a6cff');
    gradient.addColorStop(1, '#1b2a6b');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(32, 32, 30, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e4e4e4';
    context.beginPath();
    context.arc(32, 32, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a1a1a';
    context.beginPath();
    context.arc(32, 32, 4, 0, Math.PI * 2);
    context.fill();
    link.href = canvas.toDataURL('image/png');
    frame = (frame + 1) % 13;
  };
  const timer = view.setInterval(() => {
    if (!view.document.hidden) draw();
  }, 2000 / 13);
  draw();
  return () => view.clearInterval(timer);
}
