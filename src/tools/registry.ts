import type { ControlId, ToolDefinition, ToolGroup } from "./types";

/** The groups in the order the directory shows them. */
export const toolGroups: ToolGroup[] = [
  "rooms",
  "surfaces",
  "furniture",
  "presentation",
  "plans-3d",
  "outdoor",
];

type Brief = ToolDefinition["brief"];

type ActiveInput = {
  slug: string;
  name: string;
  summary: string;
  group: ToolGroup;
  /** Tools that place catalogue products also get the market and budget controls. */
  usesCatalog: boolean;
  acceptsReference?: boolean;
  /** Controls besides market, budget and requirements. */
  controls?: Extract<ControlId, "roomType" | "style">[];
  brief: Brief;
};

/** A wave 1 tool: photo in, edited photo out. */
function active(input: ActiveInput): ToolDefinition {
  const controls: ControlId[] = [
    ...(input.usesCatalog ? (["market"] as const) : []),
    ...(input.controls ?? []),
    ...(input.usesCatalog ? (["budget"] as const) : []),
    "requirements",
  ];
  return {
    slug: input.slug,
    name: input.name,
    summary: input.summary,
    group: input.group,
    wave: 1,
    pipeline: "image-edit",
    usesCatalog: input.usesCatalog,
    requiresPhoto: true,
    acceptsReference: input.acceptsReference ?? false,
    controls,
    brief: input.brief,
  };
}

/** A tool that is listed as planned. It has no agent and no workspace. */
function planned(
  slug: string,
  name: string,
  summary: string,
  group: ToolGroup,
  wave: 2 | 3,
): ToolDefinition {
  return {
    slug,
    name,
    summary,
    group,
    wave,
    pipeline: "planned",
    usesCatalog: false,
    requiresPhoto: false,
    acceptsReference: false,
    controls: [],
    brief: { does: [summary], never: [], firstMessage: "" },
  };
}

// The brief is what the agent is told about its job. Keep each line specific:
// what the tool changes, what it must leave untouched, what it asks for first.
const tools: ToolDefinition[] = [
  active({
    slug: "interior-design",
    name: "AI Interior Design",
    summary:
      "Redesign a whole room in a chosen style, furnished with pieces from the catalogue.",
    group: "rooms",
    usesCatalog: true,
    controls: ["roomType", "style"],
    brief: {
      does: [
        "Redesigns the whole room in the photo: furniture, rug, lighting and decoration, in the chosen style.",
        "Chooses the large pieces from the catalogue within the budget and lists them with their prices.",
        "Replaces the furniture that is in the photo unless the user asks to keep a piece.",
      ],
      never: [
        "Never changes the room itself: walls, floor, ceiling, windows, doors and the camera angle stay as they are in the photo.",
        "Never changes only one surface or one piece; single changes belong to the tools made for them.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me how you use it. If you have a style or a budget in mind, set them beside the chat, and I will redesign the room with pieces from the catalogue.",
    },
  }),
  active({
    slug: "virtual-staging",
    name: "Virtual Staging",
    summary:
      "Furnish an empty room so that it looks lived in, for a listing or before a move.",
    group: "rooms",
    usesCatalog: true,
    controls: ["roomType", "style"],
    brief: {
      does: [
        "Furnishes an empty or nearly empty room with a complete, believable set of furniture for the room type.",
        "Chooses the pieces from the catalogue within the budget, sized to the room, and lists them with their prices.",
      ],
      never: [
        "Never alters the property: walls, floor, ceiling, windows, doors, fitted units and the view outside stay exactly as photographed.",
        "Never hides or repairs defects such as damp, cracks or worn flooring.",
        "Never removes or replaces furniture that is already in the room.",
      ],
      firstMessage:
        "Upload a photo of the empty room and tell me what kind of room it should be. I will furnish it with pieces from the catalogue and leave the room itself exactly as it is.",
    },
  }),
  active({
    slug: "style-transfer",
    name: "Style Transfer",
    summary:
      "Restyle a room to a named style or to match a reference picture, keeping its layout.",
    group: "rooms",
    usesCatalog: false,
    acceptsReference: true,
    controls: ["roomType", "style"],
    brief: {
      does: [
        "Applies a style to the room in the photo: colours, materials, finishes and the look of the furnishings.",
        "Takes the style from the style picker or from a reference picture the user uploads.",
      ],
      never: [
        "Never changes the layout: every piece of furniture stays where it is and keeps its size.",
        "Never moves walls, windows or doors and never changes the camera angle.",
        "Never copies objects from the reference picture into the room; only its style is used.",
      ],
      firstMessage:
        "Upload a photo of the room. Then choose a style beside the chat, or add a reference picture whose look you want, and I will restyle the room without moving anything.",
    },
  }),
  active({
    slug: "wall-texture",
    name: "Wall Texture",
    summary: "Change the walls: paint colour, wallpaper, panelling, plaster, brick or tile.",
    group: "surfaces",
    usesCatalog: false,
    brief: {
      does: [
        "Changes the wall finish in the photo: paint colour, wallpaper, panelling, plaster, brick or tile.",
        "Applies the finish to every wall or only to the wall the user names.",
      ],
      never: [
        "Never adds, removes, moves or restyles furniture, lighting, plants or decoration.",
        "Never changes the floor, ceiling, windows, doors or skirting boards.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me which wall to change and what finish you would like, for example sage green paint, or oak panelling on the wall behind the sofa.",
    },
  }),
  active({
    slug: "floor-restyle",
    name: "Floor Restyle",
    summary: "Change the floor: wood, tile, stone, carpet, vinyl or polished concrete.",
    group: "surfaces",
    usesCatalog: false,
    brief: {
      does: [
        "Changes the floor covering in the photo: wood, tile, stone, carpet, vinyl or polished concrete.",
        "Sets the laying pattern and direction when asked, for example herringbone or wide planks.",
      ],
      never: [
        "Never adds, removes or moves furniture or rugs; they stay where they are, on the new floor.",
        "Never changes the walls, ceiling, windows, doors or skirting boards.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me what floor you would like, for example light oak herringbone or large grey stone tiles.",
    },
  }),
  active({
    slug: "furniture-changer",
    name: "Furniture Changer",
    summary: "Swap one piece of furniture for a piece from the catalogue, in the same place.",
    group: "furniture",
    usesCatalog: true,
    controls: ["roomType", "style"],
    brief: {
      does: [
        "Replaces the piece of furniture the user names with a product from the catalogue, in the same position and at a believable size.",
        "Removes a named piece without a replacement when asked.",
      ],
      never: [
        "Never touches any other furniture, lighting or decoration in the room.",
        "Never changes the walls, floor, ceiling, windows or doors.",
        "Never replaces more than the pieces the user named.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me which piece to replace, for example the sofa, and what you would like instead. I will look for it in the catalogue.",
    },
  }),
  active({
    slug: "interior-plant-design",
    name: "Interior Plant Design",
    summary: "Add houseplants and planters where they suit the light and the space.",
    group: "furniture",
    usesCatalog: true,
    controls: ["roomType", "style"],
    brief: {
      does: [
        "Adds houseplants and planters to the room in the photo, placed where the light and the space suit them.",
        "Names each plant it adds and takes planters and plant stands from the catalogue when it has suitable ones.",
      ],
      never: [
        "Never moves, removes or replaces furniture.",
        "Never changes the walls, floor, windows or lighting.",
        "Never blocks a door, a walkway or a window that opens.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me how much light it gets and how much care you want to give. I will add plants that suit it.",
    },
  }),
  active({
    slug: "lighting-design",
    name: "Lighting Design",
    summary: "Add or replace lamps and light fittings, and set the mood of the light.",
    group: "furniture",
    usesCatalog: true,
    controls: ["roomType", "style"],
    brief: {
      does: [
        "Adds or replaces lamps and light fittings in the photo: pendants, floor lamps, table lamps and wall lights, chosen from the catalogue.",
        "Sets the mood of the light when asked, for example warmer, brighter or evening light.",
      ],
      never: [
        "Never moves, removes or replaces furniture other than light fittings.",
        "Never changes the walls, floor, windows or doors.",
        "Never turns day into night or night into day unless the user asks for it.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me what is wrong with the light now, for example too dim in the reading corner. I will suggest fittings from the catalogue.",
    },
  }),
  active({
    slug: "kitchen-design",
    name: "Kitchen Design",
    summary: "Restyle a kitchen: cabinet fronts, worktop, splashback, handles and lighting.",
    group: "rooms",
    usesCatalog: true,
    controls: ["style"],
    brief: {
      does: [
        "Restyles the kitchen in the photo: cabinet fronts, worktop, splashback, handles, taps and lighting.",
        "Chooses freestanding pieces such as a table, stools and lights from the catalogue within the budget.",
      ],
      never: [
        "Never moves the sink, hob, oven, fridge or any fitted unit; the layout of the kitchen stays as it is.",
        "Never moves walls, windows or doors.",
        "Never works on a room that is not a kitchen.",
      ],
      firstMessage:
        "Upload a photo of the kitchen and tell me what you would like to change, for example the cabinet colour and the worktop. The layout stays as it is.",
    },
  }),
  active({
    slug: "bathroom-design",
    name: "Bathroom Design",
    summary: "Restyle a bathroom: tiles, vanity, taps, mirror, lighting and storage.",
    group: "rooms",
    usesCatalog: true,
    controls: ["style"],
    brief: {
      does: [
        "Restyles the bathroom in the photo: wall and floor tiles, vanity unit, taps, mirror, lighting and accessories.",
        "Chooses freestanding pieces such as storage and lights from the catalogue within the budget.",
      ],
      never: [
        "Never moves the bath, shower, basin or toilet; the plumbing positions stay as they are.",
        "Never moves walls, windows or doors.",
        "Never works on a room that is not a bathroom.",
      ],
      firstMessage:
        "Upload a photo of the bathroom and tell me what you would like to change, for example the tiles and the vanity unit. The bath, basin and toilet stay where they are.",
    },
  }),
  active({
    slug: "office-design",
    name: "Office Design",
    summary: "Set up a home office or study with a desk, chair, storage and task lighting.",
    group: "rooms",
    usesCatalog: true,
    controls: ["style"],
    brief: {
      does: [
        "Sets up a workspace in the room or corner in the photo: desk, chair, storage and task lighting.",
        "Chooses the pieces from the catalogue within the budget and sizes them to the space.",
      ],
      never: [
        "Never changes the walls, floor, ceiling, windows or doors.",
        "Never furnishes the room for another purpose, such as a bedroom or a living room.",
      ],
      firstMessage:
        "Upload a photo of the room or corner you work in and tell me what you do there and for how many hours a day. I will set up a workspace with pieces from the catalogue.",
    },
  }),
  active({
    slug: "closet-design",
    name: "Closet Design",
    summary: "Plan wardrobes and clothes storage for a bedroom wall, an alcove or a dressing room.",
    group: "rooms",
    usesCatalog: true,
    controls: ["style"],
    brief: {
      does: [
        "Designs clothes storage for the space in the photo: wardrobes, rails, shelves, drawers and shoe storage.",
        "Chooses freestanding storage from the catalogue within the budget when it has pieces that fit.",
      ],
      never: [
        "Never changes or moves furniture that is not storage.",
        "Never changes the walls, floor, windows or doors.",
        "Never covers a window, a radiator or a door with storage.",
      ],
      firstMessage:
        "Upload a photo of the wall, alcove or room where the storage should go and tell me what it has to hold, for example long dresses, forty pairs of shoes or two people's clothes.",
    },
  }),
  active({
    slug: "stairs-design",
    name: "Stairs Design",
    summary: "Restyle a staircase: treads, risers, runner, balustrade and handrail.",
    group: "surfaces",
    usesCatalog: false,
    controls: ["style"],
    brief: {
      does: [
        "Restyles the staircase in the photo: treads, risers, runner, balustrade, handrail and the wall beside it.",
      ],
      never: [
        "Never changes the shape, direction or position of the staircase or the number of steps.",
        "Never changes the rooms or the furniture around the staircase.",
      ],
      firstMessage:
        "Upload a photo of the staircase and tell me what you would like to change, for example painted risers with a striped runner, or a glass balustrade.",
    },
  }),
  active({
    slug: "doors-design",
    name: "Doors Design",
    summary: "Change the doors in a photo: style, colour, glazing and handles.",
    group: "surfaces",
    usesCatalog: false,
    controls: ["style"],
    brief: {
      does: [
        "Changes the doors in the photo: style, material, colour, glazing, frame and handles.",
        "Changes every door or only the door the user names.",
      ],
      never: [
        "Never moves a door, changes the size of its opening or adds a door where there is none.",
        "Never changes the walls, floor, windows or furniture.",
      ],
      firstMessage:
        "Upload a photo that shows the door and tell me what you would like, for example a black steel-framed glazed door or a panelled door painted dark green.",
    },
  }),
  active({
    slug: "windows-design",
    name: "Windows Design",
    summary: "Change the windows in a photo: frames, glazing bars, and curtains or blinds.",
    group: "surfaces",
    usesCatalog: false,
    controls: ["style"],
    brief: {
      does: [
        "Changes the windows in the photo: frame material and colour, glazing bars, sills and window dressing such as curtains, blinds or shutters.",
        "Changes every window or only the window the user names.",
      ],
      never: [
        "Never moves a window, changes the size of its opening or adds a window where there is none.",
        "Never changes the view outside, the walls, the floor or the furniture.",
      ],
      firstMessage:
        "Upload a photo that shows the window and tell me what you would like, for example black frames with linen curtains, or white shutters.",
    },
  }),
  active({
    slug: "gallery-wall-layout",
    name: "Gallery Wall Layout",
    summary: "Arrange frames and artwork on a wall: a grid, a salon hang, a row or a picture ledge.",
    group: "furniture",
    usesCatalog: false,
    controls: ["style"],
    brief: {
      does: [
        "Arranges frames and artwork on the wall the user names: a grid, a salon hang, a single row or a picture ledge.",
        "Sets the number, sizes and spacing of the frames to the wall and to the furniture beneath it.",
      ],
      never: [
        "Never changes the wall finish, the furniture, the lighting or the floor.",
        "Never reproduces a named artist's work or a recognisable artwork; the pictures are generic.",
      ],
      firstMessage:
        "Upload a photo of the wall and tell me how many pictures you have or want and what kind, for example six black and white photographs in thin oak frames.",
    },
  }),
  active({
    slug: "layout-boost",
    name: "Layout Boost",
    summary: "Rearrange the furniture already in a room for better flow, light and use of space.",
    group: "rooms",
    usesCatalog: false,
    controls: ["roomType"],
    brief: {
      does: [
        "Rearranges the furniture that is already in the photo for better flow, light and use of space.",
        "Explains in a sentence or two why the new arrangement works better.",
      ],
      never: [
        "Never adds furniture and never removes a piece unless the user asks.",
        "Never changes the style, colour or material of anything.",
        "Never changes the walls, floor, windows or doors.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me what does not work now, for example that the sofa blocks the balcony door. I will rearrange what is already there.",
    },
  }),
  active({
    slug: "add-people-to-photos",
    name: "Add People to Photos",
    summary: "Add people to a room photo for scale and atmosphere.",
    group: "presentation",
    usesCatalog: false,
    brief: {
      does: [
        "Adds people to the room in the photo, in natural poses that suit the room, for scale and atmosphere.",
        "Sets how many people, roughly who they are and what they are doing, as the user asks.",
      ],
      never: [
        "Never changes the room, the furniture, the lighting or the decoration.",
        "Never depicts a real or named person, and never matches a face from a picture.",
      ],
      firstMessage:
        "Upload a photo of the room and tell me who should be in it and what they are doing, for example a couple cooking, or one person reading on the sofa.",
    },
  }),
  active({
    slug: "photo-to-render",
    name: "Photo to Render",
    summary: "Turn a phone photo of a room into a clean, evenly lit presentation image.",
    group: "presentation",
    usesCatalog: false,
    brief: {
      does: [
        "Turns a phone photo of a room into a clean presentation image: straight verticals, even light, true colours and no clutter.",
        "Removes small loose items such as cables, bags and laundry when asked.",
      ],
      never: [
        "Never adds, moves, replaces or restyles furniture.",
        "Never changes materials, colours, walls, floor, windows or doors.",
      ],
      firstMessage:
        "Upload a photo of the room and I will turn it into a clean, evenly lit image of the same room. Tell me if any loose items should be tidied away.",
    },
  }),

  planned(
    "image-upscaler",
    "Image Upscaler",
    "Enlarge a room image and sharpen its detail for print or a listing.",
    "presentation",
    2,
  ),
  planned(
    "video-walkthrough",
    "Video Walkthrough",
    "Turn a room image into a short video that moves through the space.",
    "presentation",
    2,
  ),
  planned(
    "3d-interior-design",
    "3D Interior Design",
    "Design a room as a 3D scene that can be viewed from any angle.",
    "plans-3d",
    2,
  ),
  planned(
    "3d-furniture-generator",
    "3D Furniture Generator",
    "Turn a photo of a piece of furniture into a 3D model.",
    "plans-3d",
    2,
  ),
  planned(
    "floor-plan-creator",
    "Floor Plan Creator",
    "Draw a floor plan from room measurements or a sketch.",
    "plans-3d",
    2,
  ),
  planned(
    "floorplan-to-3d",
    "Floorplan to 3D",
    "Turn a floor plan into a 3D model of the home.",
    "plans-3d",
    2,
  ),
  planned(
    "floor-plan-to-room-render",
    "Floor Plan to Room Render",
    "Turn a room on a floor plan into a furnished picture of that room.",
    "plans-3d",
    2,
  ),
  planned(
    "exterior-design",
    "Exterior Design",
    "Restyle the outside of a house: cladding, render, roof, windows and front door.",
    "outdoor",
    3,
  ),
  planned(
    "fence-design",
    "Fence Design",
    "Try fences, gates and boundary walls on a photo of a garden or a street front.",
    "outdoor",
    3,
  ),
  planned(
    "garden-design",
    "Garden Design",
    "Redesign a garden: planting, lawn, paving, seating and lighting.",
    "outdoor",
    3,
  ),
];

const toolBySlug = new Map(tools.map((tool) => [tool.slug, tool]));

/** Every tool, wave 1 first, in the order the directory shows them. */
export function getAllTools(): ToolDefinition[] {
  return [...tools];
}

export function getTool(slug: string): ToolDefinition | undefined {
  return toolBySlug.get(slug);
}

/** The tools that have an agent: every tool that is not planned. */
export function getActiveTools(): ToolDefinition[] {
  return tools.filter((tool) => tool.pipeline !== "planned");
}
