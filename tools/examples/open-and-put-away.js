// Generation L on a computer: the pointer opens Industries from its icon, then puts the window away. In 1993 and 1998 it rolls
// up into its title bar; from 2003 it goes into the Dock.
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const screen = document.querySelector('[data-screen]');
  const [, image, x, y] = getComputedStyle(document.body).cursor.match(/^url\("(.*?)"\)\s+(\d+)\s+(\d+)/) ?? [];
  const pointer = document.createElement('img');
  if (image) pointer.src = image;
  pointer.style.cssText = `position:absolute;left:0;top:0;z-index:9999;pointer-events:none;margin:-${y ?? 0}px 0 0 -${x ?? 0}px`;
  screen.append(pointer);
  let at = { x: 640, y: 560 };
  pointer.style.transform = `translate(${at.x}px, ${at.y}px)`;
  const go = async (node, ms) => {
    const r = node.getBoundingClientRect();
    const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const move = [{ transform: `translate(${at.x}px, ${at.y}px)` }, { transform: `translate(${to.x}px, ${to.y}px)` }];
    pointer.animate(move, { duration: ms, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' });
    at = to;
    await wait(ms + 90);
    node.click();
  };
  (async () => {
    await go(document.querySelector('.desktop__icons a[href="/industries"] .icon__glyph'), 520);
    await wait(950);
    const windows = document.querySelectorAll('#content > .window');
    await go(windows[windows.length - 1].querySelector('[data-window-min]'), 520);
    await wait(900);
    window.filmDone = true;
  })();
})();
