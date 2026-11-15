// Deterministic building layout templates.
// Encounter and garrison spawn rules remain in game.js.

export function createBuildingBlueprint(id, x, buildingType, ground) {
    const single = buildingType === 2;
    const w = single ? 650 : buildingType === 1 ? 930 : 860;

    const floorYs = single
        ? [ground]
        : [ground, ground - 145];

    const rooms = single
        ? [
            { name: 'H1', floor: 0, x0: 30, x1: 220 },
            { name: 'H2', floor: 0, x0: 225, x1: 430 },
            { name: 'H3', floor: 0, x0: 435, x1: 620 }
        ]
        : [
            { name: '01', floor: 0, x0: 36, x1: 285 },
            { name: '02', floor: 0, x0: 295, x1: 565 },
            { name: '03', floor: 0, x0: 575, x1: w - 36 },
            { name: '04', floor: 1, x0: 36, x1: 405 },
            { name: '05', floor: 1, x0: 415, x1: w - 36 }
        ];

    const doors = single
        ? [
            { x: 40, floor: 0, outer: true, open: false },
            { x: 326, floor: 0, open: false },
            { x: w - 32, floor: 0, outer: true, open: false }
        ]
        : [
            { x: 32, floor: 0, outer: true, open: false },
            { x: 286, floor: 0, open: false },
            { x: 566, floor: 0, open: false },
            { x: 410, floor: 1, open: false },
            { x: w - 65, floor: 1, outer: true, open: false }
        ];

    return {
        id,
        x,
        w,
        floorYs,
        top: single ? ground - 205 : ground - 278,
        stairOffset: 164,
        stairStart: 92,
        stairEnd: 236,
        ladderOffset: w - 82,
        variant: buildingType,
        buildingType,
        singleStorey: single,
        remaining: 0,
        rewarded: false,
        rooms,
        doors
    };
}