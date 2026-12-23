// Generation L on a phone: Notes opens from its icon and goes back into it.
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    document.querySelector('.desktop__icons a[href="/"]').click();
    await wait(1150);
    document.querySelector('[data-phone-back]').click();
    await wait(850);
    window.filmDone = true;
  })();
})();
