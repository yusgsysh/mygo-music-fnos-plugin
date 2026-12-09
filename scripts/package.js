#!/usr/bin/env node
// Dependency-free ZIP writer for the plugin release archive.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "fnos-music.zip");
const names = ["plugin.json", "index.js", "README.md", "LICENSE"];
for (const name of names) {
  if (!fs.statSync(path.join(root, name)).isFile()) {
    throw new Error("Missing release file: " + name);
  }
}

const files = names.map((name) => ({
  name,
  data: fs.readFileSync(path.join(root, name)),
}));
const locales = path.join(root, "locales");
if (!fs.statSync(locales).isDirectory()) throw new Error("Missing locales directory");
for (const name of fs.readdirSync(locales).sort()) {
  const full = path.join(locales, name);
  if (fs.statSync(full).isFile()) {
    files.push({ name: "locales/" + name, data: fs.readFileSync(full) });
  }
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(data) {
  let c = 0xffffffff;
  for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const locals = [];
const central = [];
let offset = 0;
for (const file of files) {
  const name = Buffer.from(file.name);
  const crc = crc32(file.data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4); // Version needed: ZIP 2.0 (store, no descriptors).
  local.writeUInt16LE(0x0800, 6); // UTF-8 filenames.
  local.writeUInt16LE(0, 8); // Stored, so no compression dependency is needed.
  local.writeUInt16LE(0, 10); // DOS time: 00:00.
  local.writeUInt16LE(0x21, 12); // DOS date: 1980-01-01.
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(file.data.length, 18);
  local.writeUInt32LE(file.data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);
  locals.push(local, name, file.data);

  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(20, 4); // Version made by.
  entry.writeUInt16LE(20, 6); // Version needed.
  entry.writeUInt16LE(0x0800, 8);
  entry.writeUInt16LE(0, 10);
  entry.writeUInt16LE(0, 12);
  entry.writeUInt16LE(0x21, 14);
  entry.writeUInt32LE(crc, 16);
  entry.writeUInt32LE(file.data.length, 20);
  entry.writeUInt32LE(file.data.length, 24);
  entry.writeUInt16LE(name.length, 28);
  entry.writeUInt16LE(0, 30);
  entry.writeUInt16LE(0, 32);
  entry.writeUInt16LE(0, 34);
  entry.writeUInt16LE(0, 36);
  entry.writeUInt32LE(0, 38);
  entry.writeUInt32LE(offset, 42);
  central.push(entry, name);
  offset += local.length + name.length + file.data.length;
}

const centralBuffer = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralBuffer.length, 12);
end.writeUInt32LE(offset, 16);
fs.writeFileSync(output, Buffer.concat([...locals, centralBuffer, end]));
console.log("Created " + path.relative(root, output) + " (" + files.length + " files)");
