// Level 1 (Training Factory) and Level 2 (Industrial Challenge) definitions.

export const LEVELS = {
  1: {
    id: 1,
    name: "LVL 1 • TRAINING FACTORY",
    subtitle: "Learn harpoon latching, winch tension, rheostat drive, conveyors, and polarity links.",
    gantryY: 58,
    startDock: 1,
    docks: [
      { id: 0, x: 340, label: "DOCK 1" },
      { id: 1, x: 580, label: "DOCK 2" },
      { id: 2, x: 920, label: "DOCK 3" },
    ],
    startResistance: 75,
    bankCount: 1,
    staticRects: [
      // Boundary frame
      { x: 0, y: 0, w: 40, h: 720, style: "wall" },
      { x: 1240, y: 0, w: 40, h: 720, style: "wall" },
      { x: 40, y: 0, w: 1200, h: 40, style: "ceiling" },
      // Left deck + endstop + left pier seat
      { x: 40, y: 480, w: 412, h: 240, style: "deck" },
      { x: 40, y: 420, w: 18, h: 60, style: "bumper" },
      { x: 452, y: 486, w: 44, h: 234, style: "pier" },
      // Right pier seat + right deck + flush terminal floor
      { x: 664, y: 486, w: 44, h: 234, style: "pier" },
      { x: 708, y: 480, w: 332, h: 240, style: "deck" },
      { x: 1040, y: 466, w: 200, h: 254, style: "deck", friction: 0.14 },
      // Upper shelf for (-) block
      { x: 745, y: 245, w: 175, h: 20, style: "shelf" },
      { x: 745, y: 212, w: 12, h: 33, style: "bumper" },
      // Upper terminal shelf for (+) receptor
      { x: 1065, y: 315, w: 175, h: 22, style: "shelf", friction: 0.25 },
    ],
    conveyors: [
      { id: "c1a", bank: 0, x: 58, y: 466, w: 394, h: 14, baseMaxVx: 245 },
      { id: "c1b", bank: 0, x: 708, y: 466, w: 332, h: 14, baseMaxVx: 245 },
    ],
    bridgeGaps: [
      {
        id: "gap1",
        leftPierX: 496,
        rightPierX: 664,
        seatY: 486,
        blueprintX: 580,
        blueprintW: 226,
      },
    ],
    bodies: [
      {
        id: "girder1",
        kind: "girder",
        x: 330,
        y: 454,
        w: 226,
        h: 20,
        mass: 2.0,
        friction: 0.03,
        anchors: [{ lx: 0, ly: -6 }],
      },
      {
        id: "pos1",
        kind: "block",
        polarity: "+",
        x: 130,
        y: 440,
        w: 46,
        h: 46,
        mass: 1.0,
        friction: 0.45,
        anchors: [{ lx: 0, ly: -18 }],
      },
      {
        id: "neg1",
        kind: "block",
        polarity: "-",
        x: 835,
        y: 218,
        w: 46,
        h: 46,
        mass: 1.0,
        friction: 0.45,
        anchors: [{ lx: 0, ly: -18 }],
      },
    ],
    polarityNodes: [
      { id: "sockA", kind: "socket", polarity: "-", x: 1155, y: 441, radius: 95, label: "− SOCKET" },
      { id: "sockB", kind: "socket", polarity: "+", x: 1155, y: 290, radius: 95, label: "+ SOCKET" },
    ],
    hazards: [
      { id: "pit1", x: 496, y: 615, w: 168, h: 105, label: "HIGH-VOLTAGE PIT" },
    ],
    gates: [],
    hasTutorial: true,
  },

  2: {
    id: 2,
    name: "LVL 2 • INDUSTRIAL CHALLENGE",
    subtitle: "Build dual bridges, balance rheostat gate power vs. heat, and avoid same-polarity repulsors.",
    gantryY: 58,
    startDock: 1,
    docks: [
      { id: 0, x: 250, label: "DOCK 1" },
      { id: 1, x: 640, label: "DOCK 2" },
      { id: 2, x: 1010, label: "DOCK 3" },
    ],
    startResistance: 75,
    bankCount: 2,
    staticRects: [
      // Boundary frame
      { x: 0, y: 0, w: 40, h: 720, style: "wall" },
      { x: 1240, y: 0, w: 40, h: 720, style: "wall" },
      { x: 40, y: 0, w: 1200, h: 40, style: "ceiling" },
      // Left deck + endstop + Chasm 1 left pier
      { x: 40, y: 480, w: 300, h: 240, style: "deck" },
      { x: 40, y: 420, w: 18, h: 60, style: "bumper" },
      { x: 340, y: 486, w: 42, h: 234, style: "pier" },
      // Chasm 1 right pier + Center Island + Chasm 2 left pier
      { x: 540, y: 486, w: 42, h: 234, style: "pier" },
      { x: 582, y: 480, w: 188, h: 240, style: "deck" },
      { x: 770, y: 486, w: 42, h: 234, style: "pier" },
      // Chasm 2 right pier + Right deck
      { x: 970, y: 486, w: 42, h: 234, style: "pier" },
      { x: 1012, y: 480, w: 98, h: 240, style: "deck" },
      { x: 1110, y: 466, w: 130, h: 254, style: "deck", friction: 0.14 },
      // Upper-left shelf for (-) block
      { x: 58, y: 235, w: 170, h: 20, style: "shelf" },
      { x: 218, y: 212, w: 10, h: 23, style: "bumper" },
      // Upper-center cradle for Girder #2
      { x: 516, y: 240, w: 248, h: 20, style: "shelf" },
      { x: 516, y: 222, w: 10, h: 18, style: "bumper" },
      { x: 754, y: 222, w: 10, h: 18, style: "bumper" },
      // Upper-right terminal shelf for (+) socket
      { x: 1075, y: 315, w: 165, h: 22, style: "shelf", friction: 0.25 },
      // Ceiling housing for Repulsor Pylon
      { x: 882, y: 40, w: 36, h: 95, style: "pylon" },
    ],
    conveyors: [
      { id: "c2a", bank: 0, x: 58, y: 466, w: 282, h: 14, baseMaxVx: 245 },
      { id: "c2b", bank: 1, x: 582, y: 466, w: 188, h: 14, baseMaxVx: 245 },
      { id: "c2c", bank: 1, x: 1012, y: 466, w: 98, h: 14, baseMaxVx: 245 },
    ],
    bridgeGaps: [
      {
        id: "gap1",
        leftPierX: 382,
        rightPierX: 540,
        seatY: 486,
        blueprintX: 461,
        blueprintW: 214,
      },
      {
        id: "gap2",
        leftPierX: 812,
        rightPierX: 970,
        seatY: 486,
        blueprintX: 891,
        blueprintW: 214,
      },
    ],
    bodies: [
      {
        id: "girder1",
        kind: "girder",
        x: 225,
        y: 454,
        w: 214,
        h: 20,
        mass: 2.0,
        friction: 0.03,
        anchors: [{ lx: 0, ly: -6 }],
      },
      {
        id: "pos1",
        kind: "block",
        polarity: "+",
        x: 86,
        y: 440,
        w: 44,
        h: 44,
        mass: 1.0,
        friction: 0.45,
        anchors: [{ lx: 0, ly: -17 }],
      },
      {
        id: "girder2",
        kind: "girder",
        x: 640,
        y: 228,
        w: 214,
        h: 20,
        mass: 2.05,
        friction: 0.03,
        anchors: [{ lx: 0, ly: -6 }],
      },
      {
        id: "neg1",
        kind: "block",
        polarity: "-",
        x: 138,
        y: 210,
        w: 44,
        h: 44,
        mass: 1.0,
        friction: 0.45,
        anchors: [{ lx: 0, ly: -17 }],
      },
    ],
    polarityNodes: [
      { id: "sockA", kind: "socket", polarity: "-", x: 1168, y: 441, radius: 95, label: "− SOCKET" },
      { id: "sockB", kind: "socket", polarity: "+", x: 1168, y: 290, radius: 95, label: "+ SOCKET" },
      { id: "rep1", kind: "repulsor", polarity: "+", x: 900, y: 148, radius: 155, label: "+ REPULSOR" },
    ],
    hazards: [
      { id: "pit1", x: 382, y: 615, w: 158, h: 105, label: "ARC PIT" },
      { id: "pit2", x: 812, y: 615, w: 158, h: 105, label: "ARC PIT" },
    ],
    gates: [
      {
        id: "gate1",
        x: 668,
        y: 344,
        w: 20,
        h: 122,
        maxOpenResistance: 55,
        label: "MAG-GATE (≤55Ω)",
      },
    ],
    hasTutorial: false,
  },
};
