// Inline, after the timetable markup. Let the student see a group picker or
// their lessons before fetching decorative scripts, even on a slow network.
(() => {
  const byId = id => document.getElementById(id);
  const source = byId('winterScript').content.querySelector('script').getAttribute('src');
  const list = byId('list'), picker = byId('picker'), week = byId('weekView');
  const buttons = [byId('tryLights'), byId('tryBlizzard')], retry = byId('retryWinter');
  function load() {
    retry.hidden = true;
    buttons.forEach(button => { button.hidden = false; });
    const script = document.createElement('script');
    script.src = source;
    script.onload = () => {
      buttons.forEach(button => { button.disabled = false; });
      retry.remove();
    };
    script.onerror = () => {
      script.remove();
      buttons.forEach(button => { button.hidden = true; });
      retry.hidden = false;
    };
    document.head.appendChild(script);
  }
  retry.onclick = load;
  const observer = new MutationObserver(check);
  // Start the fallback timer after deferred scripts have downloaded. A cold
  // connection can take several seconds just to reach app.js.
  let timeout;
  const fallback = () => { timeout = setTimeout(start, 4500); };
  document.addEventListener('DOMContentLoaded', fallback, {once:true});
  function start() {
    document.removeEventListener('DOMContentLoaded', fallback);
    clearTimeout(timeout);
    observer.disconnect();
    requestAnimationFrame(() => requestAnimationFrame(load));
  }
  function check() {
    if (!list.hasAttribute('aria-busy') || picker.open || week.childElementCount) start();
  }
  observer.observe(list, { attributeFilter: ['aria-busy'] });
  observer.observe(picker, { attributeFilter: ['open'] });
  observer.observe(week, { childList: true });
  check();
})();
