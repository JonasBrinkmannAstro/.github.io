// ---------------------------------------------------------------------------
//  My telescope photos – each entry becomes a clickable marker in the sky view.
//
//  1. Put the image files in this folder (photos/), e.g. photos/m42.jpg
//  2. Add one block per photo below, like the examples.
//
//  name   shown on the marker and in the photo window
//  file   file name of the image inside this folder
//  ra     right ascension:  "05h 35m 17s"  or  "05:35:17"  or degrees (83.82)
//  dec    declination:      "-05 23 28"     or  "-05:23:28" or degrees (-5.39)
//  date   (optional) when you took it
//  notes  (optional) equipment, exposure, processing ... any text
//
//  Don't know the coordinates? Upload the photo to nova.astrometry.net (plate
//  solving) and it tells you the RA / Dec of the image centre.
//
//  Tip: save web copies as JPG, about 1600 px wide, so the page loads quickly.
// ---------------------------------------------------------------------------
window.SKY_PHOTOS = [
  {
    name: "Orion Nebula (M42)",
    file: "m42.jpg",
    ra: "05h 35m 17s",
    dec: "-05 23 28",
    date: "2025-12-14",
    notes: "EXAMPLE ENTRY – replace it with your own photo."
  },
  {
    name: "Andromeda Galaxy (M31)",
    file: "m31.jpg",
    ra: "00h 42m 44s",
    dec: "+41 16 09",
    notes: "EXAMPLE ENTRY – replace it with your own photo."
  },
  {
    name: "Pleiades (M45)",
    file: "m45.jpg",
    ra: "03h 47m 24s",
    dec: "+24 07 00",
    notes: "EXAMPLE ENTRY – replace it with your own photo."
  },
];
