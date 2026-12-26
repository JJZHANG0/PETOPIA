// World-space landmarks of the reconstructed A poses. Y-up, looking down -Z.
// Heights are in metres after scaling the hat-to-sole distance to 1.56.
export function visitorJoints(kind) {
  const boy = kind === 'male'
  const z = boy ? -.021 : -.049
  const pivots = {
    Pelvis: [0, boy ? .577 : .569, z],
    Spine: [0, .647, z],
    Chest: [0, .744, z],
    Neck: [0, 1.002, z],
    Head: [0, 1.054, z],
    Satchel: [0, .9, boy ? .10 : .083],
  }
  for (const side of ['L','R']) {
    const s = side === 'L' ? -1 : 1
    pivots['Hip'+side] = [s*(boy ? .102 : .082), pivots.Pelvis[1]-.007, boy ? -.035 : -.052]
    pivots['Knee'+side] = [s*(boy ? .102 : .082), .356, boy ? -.024 : -.043]
    pivots['Ankle'+side] = [s*(boy ? .102 : .082), .134, boy ? -.013 : -.041]
    pivots['Shoulder'+side] = [s*.134, boy ? .928 : .913, z]
    pivots['Elbow'+side] = [s*.236, boy ? .802 : .783, z]
    pivots['Wrist'+side] = [s*.304, boy ? .68 : .66, z+.004]
    pivots['Palm'+side] = [s*.343, boy ? .621 : .601, z-.004]
  }
  return pivots
}
