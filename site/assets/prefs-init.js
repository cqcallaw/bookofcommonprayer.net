try {
  const p = JSON.parse(localStorage.getItem("bcp.prefs") || "{}");
  const r = document.documentElement;
  if (p.prayerRite) r.dataset.rite = "i";
  if (p.prayerAll) r.dataset.prayerAll = "1";
  if (p.lectionaryType) r.dataset.lectType = "1979";
  if (p.lectionaryPrayerType) r.dataset.lectPrayer = "t";
  const size = Number(p.fontSize);
  if (size >= 12 && size <= 28) r.style.setProperty("--bcp-font-size", `${size}px`);
} catch {}
