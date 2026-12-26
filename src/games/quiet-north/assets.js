import room from "./assets/room.bin?url";
import range from "./assets/range.bin?url";
import hand from "./assets/hand.bin?url";
import occlusion from "./assets/occlusion.bin?url";
import mesh from "./assets/cast.bin?url";
import boreal from "./assets/boreal.webp?url";
import aurora from "./assets/aurora.webp?url";
import slate from "./assets/slate.webp?url";
import powder from "./assets/powder.webp?url";
import bark from "./assets/bark.webp?url";
import massif from "./assets/massif.webp?url";
import fleece from "./assets/fleece.webp?url";
import puma from "./assets/puma.webp?url";
import wetPalm from "./assets/wet-palm.webp?url";
import frozenPalm from "./assets/frozen-palm.webp?url";
import photograph from "./assets/print.webp?url";
import bough from "./assets/bough.webp?url";

export const assets = {
  room,
  range,
  hand,
  frozenPalm,
  wetPalm,
  occlusion,
  guests: { mesh, maps: [boreal] },
  surface: [
    aurora,
    slate,
    powder,
    bark,
    massif,
    fleece,
    bough,
    puma,
    photograph,
  ],
};

// Keep the procedural material if an optional close-up is late or unavailable.
export function handSkin(loader, renderer, url) {
  const skin = { value: null };
  let requested = false;
  let released = false;
  return {
    skin,
    prepare() {
      if (requested || released) return;
      requested = true;
      loader.load(url, (texture) => {
        if (released) {
          texture.dispose();
          return;
        }
        skin.value = texture;
        renderer.initTexture(texture);
      });
    },
    dispose() {
      released = true;
      skin.value?.dispose();
      skin.value = null;
    },
  };
}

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
