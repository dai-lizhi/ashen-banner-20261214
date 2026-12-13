// Ashen Banner — screenshot presets (?shot=battle|nova|throne|victory).
// Each preset starts a real mission through the same code paths a player
// uses, then stages a mid-battle moment: units advanced, wounds taken,
// a hero selected with move/weapon ranges showing. The pixels are the
// game's own render; nothing is composited.

function place(state, name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name || unit.cls === name);
  if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; u.home = { x, y }; }
  return u;
}

function byClass(state, cls, nth = 0) {
  return state.units.filter((u) => u.cls === cls)[nth];
}

export function applyShot(name, api) {
  if (name === "nova") {
    api.startMission(1); // Thornwood Ambush
    const s = api.state;
    s.turn = 4;
    place(s, "knight", 6, 4, 26);
    place(s, "rogue", 5, 5, 19);
    place(s, "archer", 4, 6, 24);
    place(s, "cleric", 4, 4, 21);
    place(s, "cavalier", 5, 3, 29);
    const mage = place(s, "mage", 7, 6, 18);
    const strayBowman = byClass(s, "bowman", 1);
    strayBowman.x = 9; strayBowman.y = 6; strayBowman.home = { x: 9, y: 6 };
    place(s, "raider", 8, 4, 17);
    place(s, "hexer", 8, 5, 20);
    place(s, "wraith", 7, 5, 14);
    place(s, "brute", 9, 4, 31);
    s.log = [
      "Odile prepares Ember Nova — blast a tile at range 1-2.",
      "Kit crits the Wraith for 18 from the thornwood shade.",
      "Ser Branna holds the road against Captain Rho's company.",
    ];
    api.selectUnit(mage, true);
    mage.moved = true;
    api.setMode("skill");
    api.setNova({ x: 8, y: 5 });
    api.setHover({ x: 8, y: 5 });
  } else if (name === "throne") {
    api.startMission(2); // The Cinder Throne
    const s = api.state;
    s.turn = 6;
    place(s, "knight", 7, 4, 22);
    place(s, "cavalier", 6, 5, 24);
    place(s, "archer", 6, 3, 20);
    place(s, "mage", 5, 4, 16);
    place(s, "cleric", 5, 5, 23);
    const rogue = place(s, "rogue", 8, 5, 21);
    place(s, "brute", 9, 5, 28);
    s.log = [
      "Warlord Vex waits on the Cinder Throne — defeat him.",
      "Tamsin charges across the bridge; the wraiths close in.",
      "Sister Maud mends Odile for 14 HP.",
    ];
    api.selectUnit(rogue, true);
    api.setHover({ x: 10, y: 5 });
  } else if (name === "victory") {
    api.startMission(0);
    const s = api.state;
    s.turn = 7;
    s.kills = 6;
    s.losses = 0;
    for (const foe of s.units.filter((u) => u.side === "enemy")) foe.hp = 0;
    place(s, "knight", 8, 4, 19);
    place(s, "cavalier", 9, 5, 23);
    s.log = [
      "Ser Branna crits the Brute for 21 — the bridge is clear.",
      "Wren pins the Bowman from the thornwood.",
    ];
    api.settle();
    api.showResult();
  } else {
    // battle (cover): the ford, mid-fight, knight selected with a forecast.
    api.startMission(0);
    const s = api.state;
    s.turn = 3;
    const knight = place(s, "knight", 6, 4, 27);
    place(s, "cavalier", 5, 5, 29);
    place(s, "archer", 5, 3, 21);
    place(s, "mage", 4, 4, 22);
    place(s, "cleric", 4, 5, 23);
    place(s, "raider", 8, 3, 15);
    const brute = byClass(s, "brute");
    brute.x = 7; brute.y = 4; brute.hp = 31; brute.home = { x: 7, y: 4 };
    s.log = [
      "Ser Branna crosses the Stone Bridge. The Brute bars the way.",
      "Wren hits the Raider for 8 from the thornwood.",
      "Turn 3. Rout the raiders before dusk (turn 14).",
    ];
    api.selectUnit(knight, true);
    api.setForecast({ attacker: knight, defender: brute, opts: {} });
    api.setHover({ x: 7, y: 4 });
  }
  window.__shotReady = true;
}
