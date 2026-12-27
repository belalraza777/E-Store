import React, { useMemo } from 'react';

//create

const multiply = (left, right) => {
  let result = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    result = (result << 1) ^ ((result >>> 7) * 0x11d);
    if ((right >>> bit) & 1) result ^= left;
  }
  return result;
};

const errorCorrection = (data, degree) => {
  let generator = [1];
  let root = 1;
  for (let index = 0; index < degree; index += 1) {
    const next = Array(generator.length + 1).fill(0);
    generator.forEach((coefficient, offset) => {
      next[offset] ^= coefficient;
      next[offset + 1] ^= multiply(coefficient, root);
    });
    generator = next;
    root = multiply(root, 2);
  }

  const remainder = Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift();
    remainder.push(0);
    for (let index = 0; index < degree; index += 1) {
      remainder[index] ^= multiply(generator[index + 1], factor);
    }
  }
  return remainder;
};

const appendBits = (bits, value, count) => {
  for (let index = count - 1; index >= 0; index -= 1) bits.push((value >>> index) & 1);
};

const createMatrix = (value) => {
  const bytes = Array.from(new TextEncoder().encode(value));
  if (bytes.length > 17) throw new Error('QR label code is too long');

  const bits = [];
  appendBits(bits, 0b0100, 4);
  appendBits(bits, bytes.length, 8);
  bytes.forEach((byte) => appendBits(bits, byte, 8));
  appendBits(bits, 0, Math.min(4, 152 - bits.length));
  while (bits.length % 8) bits.push(0);

  const data = [];
  for (let offset = 0; offset < bits.length; offset += 8) {
    data.push(bits.slice(offset, offset + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }
  for (let pad = 0; data.length < 19; pad += 1) data.push(pad % 2 ? 0x11 : 0xec);
  const codewords = [...data, ...errorCorrection(data, 7)];

  const size = 21;
  const matrix = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));
  const setModule = (row, column, dark, isReserved = false) => {
    if (row < 0 || row >= size || column < 0 || column >= size) return;
    matrix[row][column] = dark;
    if (isReserved) reserved[row][column] = true;
  };

  const finder = (top, left) => {
    for (let row = -1; row <= 7; row += 1) {
      for (let column = -1; column <= 7; column += 1) {
        const distance = Math.max(Math.abs(row - 3), Math.abs(column - 3));
        setModule(top + row, left + column, row >= 0 && row <= 6 && column >= 0 && column <= 6 && distance !== 2, true);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  for (let index = 8; index < size - 8; index += 1) {
    setModule(6, index, index % 2 === 0, true);
    setModule(index, 6, index % 2 === 0, true);
  }

  const formatLocations = [];
  for (let index = 0; index <= 5; index += 1) formatLocations.push([index, 8]);
  formatLocations.push([7, 8], [8, 8], [8, 7]);
  for (let index = 9; index < 15; index += 1) formatLocations.push([8, 14 - index]);
  for (let index = 0; index < 8; index += 1) formatLocations.push([8, size - 1 - index]);
  for (let index = 8; index < 15; index += 1) formatLocations.push([size - 15 + index, 8]);
  formatLocations.forEach(([row, column]) => setModule(row, column, false, true));
  setModule(size - 8, 8, true, true);

  let bitIndex = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (let columnOffset = 0; columnOffset < 2; columnOffset += 1) {
        const column = right - columnOffset;
        if (reserved[row][column]) continue;
        const sourceBit = bitIndex < codewords.length * 8
          ? (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1
          : 0;
        setModule(row, column, Boolean(sourceBit ^ ((row + column) % 2 === 0)));
        bitIndex += 1;
      }
    }
    upward = !upward;
  }

  const formatData = 0b01000;
  let remainder = formatData << 10;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((remainder >>> bit) & 1) remainder ^= 0x537 << (bit - 10);
  }
  const format = ((formatData << 10) | remainder) ^ 0x5412;
  formatLocations.forEach(([row, column], index) => {
    matrix[row][column] = Boolean((format >>> index) & 1);
  });

  return matrix;
};

export default function QRCode({ value, label = 'QR code' }) {
  const matrix = useMemo(() => createMatrix(String(value || '')), [value]);
  const modules = [];
  matrix.forEach((row, rowIndex) => {
    row.forEach((dark, columnIndex) => {
      if (dark) modules.push(
        <rect key={`${rowIndex}-${columnIndex}`} x={columnIndex} y={rowIndex} width="1" height="1" />,
      );
    });
  });

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="-4 -4 29 29"
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="-4" y="-4" width="29" height="29" fill="#fff" />
      <g fill="#000">{modules}</g>
    </svg>
  );
}
