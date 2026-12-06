/*
 * Alpha – Galaxie-Bildschirm. Geflogen wird mit dem Platzhalter-UFO (richtiger UFO-Baukasten kommt später).
 */
(() => {
  const { SCREENS } = UI;
  SCREENS.galaxy = {
    html: () => '<div class="space" id="spaceHost"></div>',
    mount: (el) => Space.mount(el.querySelector('#spaceHost')),
    leave: () => Space.unmount()
  };
})();
