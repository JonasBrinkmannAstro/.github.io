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
    name: "Andromeda Galaxy (M31)",
    file: "M31_Andromeda.jpg",
    ra: "00h 42m 44s",
    dec: "+41 16 09"
  },
  {
    name: "North America Nebula (NGC 7000)",
    file: "NGC7000_North_America_Nebula.jpg",
    ra: "20h 59m 17s",
    dec: "+44 31 44"
  },
  {
    name: "Eagle Nebula (M16)",
    file: "M16_Eagle_Nebula.jpg",
    ra: "18h 18m 48s",
    dec: "-13 49 00"
  },
  {
    name: "Helix Nebula (NGC 7293)",
    file: "NGC7293_Helix_Nebula.jpg",
    ra: "22h 29m 38s",
    dec: "-20 50 13"
  },
  {
    name: "Horsehead Nebula (B33)",
    file: "B33_Horsehead_Nebula.jpg",
    ra: "05h 40m 59s",
    dec: "-02 27 30"
  },
  {
    name: "Whirlpool Galaxy (M51)",
    file: "M51_Whirlpool_Galaxy.jpg",
    ra: "13h 29m 52s",
    dec: "+47 11 43"
  },
  {
    name: "Trifid Nebula (M20)",
    file: "M20_Trifidnebula.jpg",
    ra: "18h 02m 23s",
    dec: "-23 01 48"
  },
  {
    name: "M3 Globular Cluster",
    file: "M3_Globular_Cluster.jpg",
    ra: "13h 42m 11s",
    dec: "+28 22 38"
  },
  {
    name: "Squid Nebula (Ou4)",
    file: "Ou4_Squid_Nebula.jpg",
    ra: "21h 11m 48s",
    dec: "+59 57 00"
  },
  {
    name: "Orion Constellation",
    file: "Orion_Constellation.jpg",
    ra: "05h 36m 12s",
    dec: "-01 12 07"
  },
  {
    name: "Sagittarius Constellation",
    file: "Sagitarius_Constellation.jpg",
    ra: "19h 00m 00s",
    dec: "-25 00 00"
  },
  {
    name: "Cygnus Constellation",
    file: "Cygnus_Constellation.jpg",
    ra: "20h 22m 14s",
    dec: "+40 15 24"
  },
  {
    name: "Spaghetti Nebula (Simeis 147 / S147)",
    file: "S147_Spaghetti_Nebula.jpg",
    ra: "05h 39m 06s",
    dec: "+27 59 55"
  },
  {
    name: "Cygnus Mosaic (Siril)",
    file: "Cygnus mosaik Siril.jpg",
    ra: "20h 22m 14s",
    dec: "+40 15 24"
  }
];
