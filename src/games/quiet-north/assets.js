import room from "./assets/room.bin?url";
import range from "./assets/range.bin?url";
import hand from "./assets/hand.bin?url";
import occlusion from "./assets/occlusion.bin?url";
import mesh from "./assets/cast.bin?url";
import lyingFigure from "./assets/lying-figure.webp?url";
import missionary from "./assets/missionary.webp?url";
import pendulum from "./assets/pendulum.webp?url";
import pendulumMetal from "./assets/pendulum-metal.webp?url";
import aurora from "./assets/aurora.webp?url";
import slate from "./assets/slate.webp?url";
import powder from "./assets/powder.webp?url";
import bark from "./assets/bark.webp?url";
import massif from "./assets/massif.webp?url";
import fleece from "./assets/fleece.webp?url";
import bough from "./assets/bough.webp?url";

export const assets = {
  room,
  range,
  hand,
  occlusion,
  guests: { mesh, maps: [lyingFigure, missionary, pendulum, pendulumMetal] },
  surface: [aurora, slate, powder, bark, massif, fleece, bough],
};

// Binary containers use gzip internally. A hosting provider can independently
// apply HTTP compression to the response without changing the archive format.
export async function unpack(url) {
  const response = await fetch(url);
  if (!response.ok || !response.body)
    throw Error("Could not load a game resource");
  return new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
