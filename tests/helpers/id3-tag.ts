export function createId3Tag(frames: readonly Buffer[]) {
  const body = Buffer.concat(frames);
  const header = Buffer.alloc(10);
  header.write("ID3", 0);
  header.writeUInt8(3, 3);
  writeSyncSafeInteger(header, body.length, 6);

  return Buffer.concat([header, body]);
}

export function createTextFrame(id: string, value: string) {
  return createId3Frame(id, Buffer.concat([Buffer.from([3]), Buffer.from(value)]));
}

export function createPictureFrame(data: Uint8Array) {
  return createId3Frame(
    "APIC",
    Buffer.concat([Buffer.from([0]), Buffer.from("image/png\0"), Buffer.from([3, 0]), data]),
  );
}

function createId3Frame(id: string, data: Uint8Array) {
  const header = Buffer.alloc(10);
  header.write(id, 0);
  header.writeUInt32BE(data.byteLength, 4);

  return Buffer.concat([header, data]);
}

function writeSyncSafeInteger(buffer: Buffer, value: number, offset: number) {
  buffer[offset] = (value >> 21) & 0x7f;
  buffer[offset + 1] = (value >> 14) & 0x7f;
  buffer[offset + 2] = (value >> 7) & 0x7f;
  buffer[offset + 3] = value & 0x7f;
}
