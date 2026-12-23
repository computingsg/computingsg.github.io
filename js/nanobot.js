// Tiny enhancement: copy the worksheet's "honest" tone by occasionally
// showing what year the page believes it is — useful for spotting stale info.
// Single console line on load, nothing visible to readers.
console.log(
  '%cnanobot workshop · ' + new Date().getFullYear(),
  'font-family: monospace; color: #0F766E; font-size: 12px;'
);

// Smooth-scroll for any internal anchors added later. No fancy effects.
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});
