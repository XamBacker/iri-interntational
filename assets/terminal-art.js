/* Monochrome title and a rotating character-cell rendering of Earth. */
(() => {
  // Sampled at terminal character proportions from the landing's 228 × 80 IRI mark.
  const mark = `======       =======   ================     =======      =======
######      =#######   ################==   #######     =#######
######     =########   ######=======#####=  #######    =########
######    =#########   ######       ######= #######   =#########
######   =##########   ######       ####### #######  =##########
######  =###########   ######       ######= ####### =####=######
###### =####=#######   ######=======#####=  #######=####= ######
######=####= #######   #################=   ###########=  ######
##########=  #######   ############=====    ##########=   ######
#########=   #######   ######======         #########=    ######
########=    #######   ######               ########=     ######
#######=     #######   ######               #######=      ######
=======      =======   ======               =======       ======`;
  const outline = `+----+       +-----+   +--------------+     +-----+      +-----+
|    |      +      |   |               -+   |     |     +      |
|    |     +       |   |     -------     +  |     |    +       |
|    |    +        |   |    |       |     -       |   +        |
|    |   +         |   |    |       |             |  +         |
|    |  +          |   |    |       |     -       | +    -     |
|    | +    -      |   |     -------     +  |      -    + |    |
|     -    + |     |   |                +   |          +  |    |
|         +  |     |   |           ----+    |         +   |    |
|        +   |     |   |     -----+         |        +    |    |
|       +    |     |   |    |               |       +     |    |
|      +     |     |   |    |               |      +      |    |
+-----+      +-----+   +----+               +-----+       +----+`;
  window.IRI_TERMINAL_LOGO = '<pre class="terminal-logo" aria-hidden="true">' +
    '<span class="terminal-logo-outline">' + outline + '</span><span class="terminal-logo-face">' + mark + '</span></pre>';

  // Land sampled every two degrees from the same public-domain Natural Earth
  // boundaries as assets/world.js. Each character packs six eastward samples.
  const coastline = `AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAf4AP/gAAAAAAAAAAAAAAAA
AAAAAAAX/z///+AAAAAAAABAAAAAAA
AAAAAAYd8P///wAA+AAAAAA8AAAAAA
AAAAAwAnw////4AAIAAAAAAGAAAAAA
AAAAADivwAf//wAAAAADAAf/wAHYAA
AAAADoi3sAP//gAAAAAMAD///sAAAA
gBgACfwz/AD/+gAAAwAEHf///+/8gB
AP/7/nJdjwD/+AAAH/AA7f///////f
4P//////h8H/gAAAf/6//f////////
Mf/////9H4D8AeAA+ev///////////
AP/////4A0B4AAAD5/////////////
Af3////gHgA4AAAH5///////////Lw
AHgH///gHkAAAAAH4/////////+CIA
ABAB///4D+AAAAGCx/////////4A8A
AIAAf///n/gAAAOCD/////////wA4A
AAAAf///n/wAAAbP///////////AgA
AAAAP/////wAAADf//////////9AAA
AAAAF////0YAAAB///////////9AAA
AAAAD////8EAAAB///////////5AAA
AAAAD////2AAAAB/f5fP//////wAAA
AAAAD////gAAAAfxnwPP//////jAAA
AAAAD////AAAAAPCb3/n/////+CAAA
AAAAD///8AAAAAfALf/n////+ECAAA
AAAAB///8AAAAAGHQP/n/////mMAAA
AAAAA///8AAAAAH+Ai///////E8AAA
AAAAAf//wAAAAAP/AA///////BgAAA
AAAAAP//gAAAAAf/73///////gAAAA
AAAAAD/AQAAAAAf////f/////gAAAA
AAAAAF+AQAAAAB///+/n/////AAAAA
AAAAAC+AAAAAAB///+f0H////AAAAA
AAAAAAeAwAAAAD////f/B///8gAAAA
AAAAAAeGEAAAAH///fv+B/z/AAAAAA
AAAAAAPMAgAAAD////n+A/B+gAAAAA
AAAAAAD8AAAAAD////n4AeB/AgAAAA
AAAAAAAPAAAAAH////3gAcAfAgAAAA
AAAAAAADAAAAAD////6AAcAfggAAAA
AAAAAAABDwAAAD////8wAMATAIAAAA
AAAAAAAAr/AAAB/////gAKASAAAAAA
AAAAAAAAH/gAAA/////gACAAAIAAAA
AAAAAAAAH/8AAAaH///AAAAsGAAAAA
AAAAAAAAH/+AAAAB//+AAAAUOAAAAA
AAAAAAAAP/+AAAAB//8AAAAYegAAAA
AAAAAAAAP//gAAAD//4AAAAMeBgAAA
AAAAAAAAP//8AAAB//wAAAAGdiuAAA
AAAAAAAAf///AAAA//wAAAACAQHgAA
AAAAAAAAP///gAAA//wAAAABwAHwgA
AAAAAAAAH///AAAA//wAAAAACIDQIA
AAAAAAAAH//+AAAAf/wAAAAAAAAAAA
AAAAAAAAD//+AAAA//wgAAAAABxAAA
AAAAAAAAD//+AAAA//wgAAAAAPxgBA
AAAAAAAAA//8AAAA//jgAAAAAf5gAA
AAAAAAAAAf/8AAAA//DgAAAAAf/gAA
AAAAAAAAAf/8AAAAf/DAAAAAD//4CA
AAAAAAAAAf/wAAAAf/DAAAAAH//4AA
AAAAAAAAAf/AAAAAf+CAAAAAH//8AA
AAAAAAAAAf/AAAAAP8AAAAAAH//+AA
AAAAAAAAA/+AAAAAP8AAAAAAH//+AA
AAAAAAAAA/+AAAAAH4AAAAAAD//+AA
AAAAAAAAA/8AAAAAHwAAAAAADwf8AA
AAAAAAAAA/gAAAAAAAAAAAAACAH4AI
AAAAAAAAB/wAAAAAAAAAAAAAAAD4AE
AAAAAAAAB+AAAAAAAAAAAAAAAAAAAG
AAAAAAAAB6AAAAAAAAAAAAAAAAAwAM
AAAAAAAAA8AAAAAAAAAAAAAAAAAQAY
AAAAAAAAB4AAAAAAAAAAAAAAAAAAAw
AAAAAAAAB4AAAAAAAAAAAAAAAAAAAA
AAAAAAAADwAAAAAAAAAACAAAAAAAAA
AAAAAAAADgAAAAAAAAAAAAAAAAAAAA
AAAAAAAABwAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAwAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
AAAAAAAAACAAAAAAAAAAAAAAAAAAAA
AAAAAAAAAMAAAAAAAAAeAAIP+f/gAA
AAAAAAAAAMAAAAAAABP/+H//////AA
AAAAAAAAA+AAAAAf////8////////A
AAAAAAOEAPAAAB///////////////g
AAAP//T//8AAAH//////////////+A
AAH/////4AAAH///////////////8A
AE//////4ABw////////////////8A
AAD//////gCA////////////////wA
AAf/////////////////////////+A
/4A///////////////////////////
//////////////////////////////
//////////////////////////////`.split('\n');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const land = coastline.map(row => Array.from(row, value => alphabet.indexOf(value)));
  const radians = Math.PI / 180;
  const pitch = 14 * radians, north = Math.sin(pitch), equator = Math.cos(pitch);
  const columns = 59, rows = 29, rx = 29.45, ry = 14.45;
  const initialLongitude = 16;
  const nearGrid = angle => Math.abs(angle - 30 * Math.round(angle / 30));

  // Orthographic inverse projection. Only longitude changes as the sphere
  // turns, so lighting, latitude and the character-cell silhouette are reusable.
  const screen = Array.from({length:rows}, (_, row) => Array.from({length:columns}, (_, column) => {
    const x = (column - (columns - 1) / 2) / rx, y = ((rows - 1) / 2 - row) / ry;
    const depth = 1 - x * x - y * y;
    if (depth <= 0) return ' ';
    if ((Math.abs(x) + 1 / rx) ** 2 + y * y >= 1 || x * x + (Math.abs(y) + 1 / ry) ** 2 >= 1) {
      if (Math.abs(y) > .84) return '-';
      if (Math.abs(y) < .25) return '|';
      return x * y < 0 ? '/' : '\\';
    }
    const z = Math.sqrt(depth);
    const latitude = Math.asin(y * equator + z * north);
    const longitude = Math.atan2(x, z * equator - y * north) / radians;
    const light = Math.max(0, -.40 * x + .46 * y + .79 * z);
    return {
      longitude, band:Math.min(89, Math.floor((90 - latitude / radians) / 2)),
      meridianSpacing:Math.cos(latitude), parallel:nearGrid(latitude / radians) < 1,
      ink:'-=+*#%@'[Math.min(6, Math.floor(light * 7))]
    };
  }));

  function earthFrame(heading) {
    return screen.map(line => line.map(cell => {
      if (typeof cell === 'string') return cell;
      const longitude = cell.longitude + heading;
      const sample = Math.floor(((longitude + 540) % 360) / 2);
      if (land[cell.band][Math.floor(sample / 6)] & (32 >> (sample % 6))) return cell.ink;
      return cell.parallel || nearGrid(longitude) * cell.meridianSpacing < 1 ? '.' : ' ';
    }).join('').trimEnd()).join('\n');
  }

  window.IRI_TERMINAL_EARTH = '<pre class="terminal-earth" aria-hidden="true">' +
    earthFrame(initialLongitude) + '</pre>';
  window.IRI_TERMINAL_EARTH_MOUNT = function mountEarth(pre) {
    if (!pre) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false, heading = initialLongitude, timer = null;
    function turn() {
      heading = (heading + 2) % 360;
      pre.textContent = earthFrame(heading);
      timer = setTimeout(turn, 140);
    }
    function sync() {
      const active = visible && !document.hidden && !reduced.matches && !document.body.classList.contains('quiet');
      if (active && timer === null) timer = setTimeout(turn, 140);
      if (!active && timer !== null) { clearTimeout(timer); timer = null; }
    }
    const viewport = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    viewport.observe(pre);
    const mode = new MutationObserver(sync);
    mode.observe(document.body, {attributes:true, attributeFilter:['class']});
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    return () => {
      clearTimeout(timer);
      viewport.disconnect();
      mode.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
    };
  };
})();
