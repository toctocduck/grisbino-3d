// Direzione del danno nel piano XZ, espressa rispetto alla camera corrente.
// x positivo è destra schermo; y positivo è avanti nella scena, quindi alto schermo.
export function damageScreenVector(fromX, fromZ, playerX, playerZ, camYaw) {
  const values = [fromX, fromZ, playerX, playerZ, camYaw];
  if (values.some((value) => !Number.isFinite(value))) return null;
  const dx = fromX - playerX, dz = fromZ - playerZ;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.0001) return null;
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  return Object.freeze({
    x: (-dx * cos + dz * sin) / distance,
    y: (dx * sin + dz * cos) / distance,
  });
}

export function damageDirection(fromX, fromZ, playerX, playerZ, camYaw) {
  const vector = damageScreenVector(fromX, fromZ, playerX, playerZ, camYaw);
  if (!vector) return null;
  // sui diagonali esatti prevale la componente verticale, in modo deterministico;
  if (Math.abs(vector.x) > Math.abs(vector.y)) return vector.x > 0 ? 'right' : 'left';
  return vector.y >= 0 ? 'top' : 'bottom';
}
