import boxRoomHomeOffice from "./data/box-room-home-office.json";
import compactLivingRoom from "./data/compact-living-room.json";
import datedApartmentRefresh from "./data/dated-apartment-refresh.json";
import diningRoomMakeover from "./data/dining-room-makeover.json";
import emptyFlatLivingRoom from "./data/empty-flat-living-room.json";
import smallBedroomRefresh from "./data/small-bedroom-refresh.json";

// Every file in ./data must be listed here. They are imported statically;
// ./index.ts validates them. No other code in here, so that the packshot
// lookup (src/lib/product-thumbs.ts) can read the item names without the
// validation.
export const designFiles: Record<string, unknown> = {
  "box-room-home-office.json": boxRoomHomeOffice,
  "compact-living-room.json": compactLivingRoom,
  "dated-apartment-refresh.json": datedApartmentRefresh,
  "dining-room-makeover.json": diningRoomMakeover,
  "empty-flat-living-room.json": emptyFlatLivingRoom,
  "small-bedroom-refresh.json": smallBedroomRefresh,
};
