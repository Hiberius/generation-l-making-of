// Generation L: pick 2020 in the menu bar's Year menu, the same as a visitor would.
const select = document.querySelector('#year');
select.value = '2020';
select.dispatchEvent(new Event('change', { bubbles: true }));
