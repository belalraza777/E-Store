(() => {
    const multiply = (left, right) => {
        let result = 0;
        for (let bit = 7; bit >= 0; bit -= 1) {
            result = (result << 1) ^ ((result >>> 7) * 0x11d);
            if ((right >>> bit) & 1) result ^= left;
        }
        return result;
    };
    const appendBits = (bits, value, count) => {
        for (let bit = count - 1; bit >= 0; bit -= 1) bits.push((value >>> bit) & 1);
    };
    const ecc = (data) => {
        let generator = [1];
        let root = 1;
        for (let index = 0; index < 7; index += 1) {
            const next = Array(generator.length + 1).fill(0);
            generator.forEach((coefficient, offset) => {
                next[offset] ^= coefficient;
                next[offset + 1] ^= multiply(coefficient, root);
            });
            generator = next;
            root = multiply(root, 2);
        }
        const remainder = Array(7).fill(0);
        for (const byte of data) {
            const factor = byte ^ remainder.shift();
            remainder.push(0);
            for (let index = 0; index < 7; index += 1) {
                remainder[index] ^= multiply(generator[index + 1], factor);
            }
        }
        return remainder;
    };

    const matrixFor = (value) => {
        const bytes = Array.from(new TextEncoder().encode(value));
        if (bytes.length > 17) throw new Error("QR code is too long");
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
        const codewords = [...data, ...ecc(data)];
        const size = 21;
        const matrix = Array.from({ length: size }, () => Array(size).fill(false));
        const reserved = Array.from({ length: size }, () => Array(size).fill(false));
        const set = (row, column, dark, reserve = false) => {
            if (row < 0 || row >= size || column < 0 || column >= size) return;
            matrix[row][column] = dark;
            if (reserve) reserved[row][column] = true;
        };
        const finder = (top, left) => {
            for (let row = -1; row <= 7; row += 1) {
                for (let column = -1; column <= 7; column += 1) {
                    const distance = Math.max(Math.abs(row - 3), Math.abs(column - 3));
                    set(top + row, left + column,
                        row >= 0 && row <= 6 && column >= 0 && column <= 6 && distance !== 2,
                        true);
                }
            }
        };
        finder(0, 0);
        finder(0, size - 7);
        finder(size - 7, 0);
        for (let index = 8; index < size - 8; index += 1) {
            set(6, index, index % 2 === 0, true);
            set(index, 6, index % 2 === 0, true);
        }
        const formatLocations = [];
        for (let index = 0; index <= 5; index += 1) formatLocations.push([index, 8]);
        formatLocations.push([7, 8], [8, 8], [8, 7]);
        for (let index = 9; index < 15; index += 1) formatLocations.push([8, 14 - index]);
        for (let index = 0; index < 8; index += 1) formatLocations.push([8, size - 1 - index]);
        for (let index = 8; index < 15; index += 1) formatLocations.push([size - 15 + index, 8]);
        formatLocations.forEach(([row, column]) => set(row, column, false, true));
        set(size - 8, 8, true, true);

        let bitIndex = 0;
        let upward = true;
        for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6) right -= 1;
            for (let step = 0; step < size; step += 1) {
                const row = upward ? size - 1 - step : step;
                for (let offset = 0; offset < 2; offset += 1) {
                    const column = right - offset;
                    if (reserved[row][column]) continue;
                    const source = bitIndex < codewords.length * 8
                        ? (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1
                        : 0;
                    set(row, column, Boolean(source ^ ((row + column) % 2 === 0)));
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

    window.createQrSvg = (value, label) => {
        const matrix = matrixFor(value);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "-4 -4 29 29");
        svg.setAttribute("shape-rendering", "crispEdges");
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", label);
        const background = document.createElementNS(svg.namespaceURI, "rect");
        background.setAttribute("x", "-4");
        background.setAttribute("y", "-4");
        background.setAttribute("width", "29");
        background.setAttribute("height", "29");
        background.setAttribute("fill", "#fff");
        svg.append(background);
        matrix.forEach((row, rowIndex) => row.forEach((dark, columnIndex) => {
            if (!dark) return;
            const module = document.createElementNS(svg.namespaceURI, "rect");
            module.setAttribute("x", String(columnIndex));
            module.setAttribute("y", String(rowIndex));
            module.setAttribute("width", "1");
            module.setAttribute("height", "1");
            module.setAttribute("fill", "#000");
            svg.append(module);
        }));
        return svg;
    };
})();
