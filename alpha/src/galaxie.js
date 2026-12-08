/*
 * Alpha – Galaxie-Bildschirm (Early Access 08.12.): Live-Galaxie-Karte (galaxymap.js). Der UFO-Flug (space.js, pvp.js) ist für später geparkt und nicht im Build.
 */
(() => {
  const { SCREENS, ACT } = UI;
  SCREENS.galaxy = {
    html: () => '<div class="space gm" id="spaceHost"></div>',
    mount: (el) => GMap.mount(el.querySelector('#spaceHost')),
    leave: () => GMap.unmount(),
    insp: (id) => GMap.inspHtml(id),
    viewItem: (id) => GMap.viewItem(id)
  };
  Object.assign(ACT, {
    gmGo: (el) => GMap.focus(+el.dataset.i, 60),
    gmMine: () => GMap.mineNext(),
    gmAll: () => GMap.frameAll(),
    gmZoom: (el) => GMap.zoom(+el.dataset.k),
    gmClear: () => GMap.select(null)
  });
})();
