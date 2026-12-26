import { siteConfig } from "@/config/site";
import type { LegalDocSlug } from "@/content/legal";
import type { RoomType } from "@/tools/room-types";

// The brand name is only written in src/config/site.ts.
const brand = siteConfig.name;

type Question = {
  question: string;
  answer: string;
  /** A legal page to link to after the answer. */
  legalLink: LegalDocSlug | null;
};

const questions: Question[] = [
  {
    question: "Can I use it now?",
    answer:
      "Not yet. The design tool is still being built. This site explains the idea and shows example designs. You can create an account, and the tool pages will work for signed-in accounts once the tools are connected, with a small number of free designs a month. There is no waiting list at the moment.",
    legalLink: null,
  },
  {
    question: "How do you make money?",
    answer:
      "Through affiliate links. When you follow a link from a shopping list to a retailer and buy something, the retailer may pay us a commission. You pay the same price as you would by going to the retailer yourself.",
    legalLink: "affiliate-disclosure",
  },
  {
    question: "Are the products in the pictures real?",
    answer:
      "In the example designs on this site they are illustrative: the items, prices and widths show the format and are not offers from any retailer. In the tool, the large pieces in a picture will be actual products sold by retailers, each labelled exact or similar.",
    legalLink: null,
  },
  {
    question: "Do I buy the furniture from you?",
    answer:
      "No. Each link in a shopping list will go to the retailer's own product page. You order from the retailer, who is the seller and handles payment, delivery and returns.",
    legalLink: null,
  },
  {
    question: "Which countries will it cover?",
    answer:
      "The United Kingdom and Germany, with prices in pounds and euros. We have not announced any retailers and have no partnerships to name yet.",
    legalLink: null,
  },
  {
    question: "What happens to a photo I upload?",
    answer:
      "The upload on the tool pages works only when you are signed in. The photo is stored for one day by the company that generates the pictures, and it is shown to the company that runs the chat agent, so that the agent can see the room. When a design is made from it, the photo and the picture of the result are copied into your account, where only you can see them and where you can delete them. The only cookies the site sets are the ones that keep you signed in. The privacy policy names both companies and sets out what is stored.",
    legalLink: "privacy",
  },
];

// Shared by the shopping list and the product demo.
const match = {
  exact: "Exact",
  similar: "Similar",
};

const categories = {
  sofa: "Sofa",
  armchair: "Armchair",
  chair: "Chair",
  bed: "Bed",
  table: "Table",
  lighting: "Lighting",
  rug: "Rug",
  storage: "Storage",
  decor: "Decor",
};

export const en = {
  meta: {
    title: `${brand}: room designs with furniture you can buy`,
    description: `${brand} is a room design tool that is still in development. This site shows example designs, each with a shopping list of the furniture in the picture.`,
  },
  nav: {
    label: "Main",
    home: `${brand} home page`,
    explore: "Explore",
    tools: "Tools",
    howItWorks: "How it works",
    faq: "Questions",
    status: "In development",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    skipToContent: "Skip to content",
    language: "Language",
  },
  countries: {
    GB: "United Kingdom",
    DE: "Germany",
  },
  // In headings, the phrase between asterisks is set in the serif italic
  // (see EmphasisText). At most one phrase per heading.
  landing: {
    hero: {
      label: "In development · example designs only",
      title: "Your own room, furnished with *pieces you can buy*.",
      promise: `${brand} is in development: you will upload a photo of your room and get it back furnished, with a shopping list of the pieces in the picture.`,
      cta: "See example designs",
      secondary: "How it works",
      photoAlt:
        "A warm, calm living room with a curved cream bouclé sofa, a travertine coffee table, a walnut slatted wall and an olive tree by the window",
      photoNote: "Example render made with AI. Not a real room or real products.",
      bento: {
        label: "The tool, in pictures",
        roomsStat: "example rooms, each with its shopping list",
        labelsTitle: "Exact or similar",
        labelsBody: "Every piece will be labelled: the exact product, or a close alternative.",
        budgetTitle: "Budget first",
        budgetBody: "You will set one budget for the room, and the list will be built to stay within it.",
      },
    },
    howItWorks: {
      labelParts: ["Photo", "Brief", "Render", "Shopping list"],
      title: "From a phone photo to a *shopping list*",
      intro:
        "Four steps. This is how the tool will work when it opens; the pictures come from an example design.",
      stepsLabel: "The four steps",
      stepNumber: "Step {number}",
      steps: [
        {
          title: "Upload a photo of your room",
          body: "Take a picture on your phone from a corner or the doorway, so most of the room is in the frame. It can be empty or furnished.",
        },
        {
          title: "Say what you want",
          body: "Pick a style, set a budget for the whole room and add what matters to you: what to keep, what you need, what you cannot stand. The budget will be a limit, not a suggestion.",
        },
        {
          title: "See it furnished",
          body: "The render will place furniture into your photo and keep your walls, windows and floor as they are. Each large piece will be a product that a UK or German retailer sells, not an invented one.",
        },
        {
          title: "Shop the list",
          body: "Next to the picture will be a list of every piece with its price and width. Each line will link to the retailer's product page, and you buy from the retailer directly.",
        },
      ],
      before: "Before",
    },
    features: {
      label: "At launch",
      title: "A picture you can *act on*",
      intro:
        "A picture of a furnished room is easy to come by. It is harder to find out what the things in it are, whether they fit, and what they cost together. Every design will answer those three questions.",
      tiles: {
        match: {
          label: "Exact or similar",
          title: "Every piece says *what it is*",
          body: "Exact will mean the link goes to the same product you see in the picture. Similar will mean it is the closest match we could find, and the label says so.",
        },
        fit: {
          label: "Size check",
          title: "Know it *fits* before you order",
          body: "Every large piece will be listed with its width. Give the length of one wall, and the list will tell you whether the piece fits along it.",
        },
        budget: {
          label: "Budget",
          title: "One total, *under your limit*",
          body: "Prices will be added up as pieces are chosen, and the room is held to the budget you set. If a price is missing, the total is shown as a minimum, marked “from”.",
        },
      },
      exactCaption: "The piece in the picture",
      similarCaption: "The closest match we found",
      wall: "Wall",
      cm: "{cm} cm",
      fits: "Fits, with {cm} cm to spare",
      budgetOf: "of {budget}",
      note: "The illustrations are made from example designs. The products, prices and sizes in them are illustrative.",
    },
    tools: {
      label: "Tools",
      title: "A tool for *each job*",
      intro:
        "Beyond furnishing a whole room, smaller tools will each do one job on a photo: change the floor, swap one piece, plan a gallery wall. They are in development and cannot be used yet.",
      listLabel: "Tools in development",
      groups: {
        rooms: "Rooms",
        surfaces: "Surfaces",
        furniture: "Furniture",
        presentation: "Presentation",
        "plans-3d": "Plans and 3D",
        outdoor: "Outdoor",
      },
      pause: "Pause the row of tools",
      previous: "Earlier tools",
      next: "Later tools",
    },
    examples: {
      label: "Gallery",
      title: "Or browse *by style*",
      intro:
        "Each example shows a room before and after, with the list of pieces next to it. The rooms and products in the examples are illustrative.",
      all: "See all example designs",
      pieces: "{count} pieces",
    },
    faq: {
      label: "Questions",
      title: "Before you *ask*",
      items: questions,
    },
    closing: {
      label: "Example design",
      title: "See what a *finished design* looks like.",
      body: "Each example has the room before, the render after and the full list of pieces with prices.",
      cta: "See example designs",
    },
  },
  // The animated product demo. It is passed to a client component, so it
  // holds strings only; "{name}" marks a value the component fills in.
  demo: {
    title: "Example of the tool at work, made from an example design",
    example: "Example",
    caption:
      "An animation of how the tool will work, made from an example design. The products and prices are illustrative; nothing here is on sale.",
    steps: {
      upload: "Upload",
      brief: "Brief",
      render: "Render",
      shop: "Shop",
    },
    stepsLabel: "Steps of the demo",
    stepLabel: "Step {number}: {name}",
    pause: "Pause the demo",
    beforeAlt: "before: the room as it was",
    afterAlt: "after: the same room furnished",
    dropHint: "A photo of your room",
    yourPhoto: "Your photo",
    uploaded: "Photo uploaded",
    rendering: "Rendering",
    render: "Render",
    brief: "Brief",
    room: "Room",
    style: "Style",
    styleOptions: ["Modern", "Scandinavian", "Japandi", "Mid-century"],
    budget: "Budget",
    requirements: "Requirements",
    requirement: "Keep the walls and the floor as they are. Nothing too bulky.",
    chat: "Furniture that fits the room, within {budget}. Rendering it into your photo.",
    listTitle: "Shopping list",
    match,
    categories,
    width: "{cm} cm wide",
    quantity: "× {count}",
    total: "Total",
    from: "from",
    buy: "Shop the list",
  },
  explore: {
    label: "Gallery",
    title: "Example designs",
    heading: "Example *designs*",
    intro:
      "These rooms show what a finished design looks like: the room before, the render after and the shopping list beside it. They are examples. The rooms, products and prices are illustrative.",
    description:
      "Example room designs, each with a before and after picture and a shopping list of the pieces shown.",
  },
  design: {
    exampleLabel: "Example design",
    exampleShort: "Example",
    before: "Before",
    after: "After",
    beforeAlt: "before: the room as it was",
    afterAlt: "after: the same room furnished",
    slider: "Show more of the furnished room or more of the original room",
    sliderHint: "Drag the handle to compare the room before and after.",
    pieces: (count: number) => (count === 1 ? "1 piece" : `${count} pieces`),
    breadcrumb: "Breadcrumb",
    meta: {
      room: "Room",
      style: "Style",
      market: "Market",
    },
    description: (title: string, roomType: string, style: string) =>
      `Example design: ${title}. ${roomType}, ${style}, with a before and after picture and a shopping list.`,
    more: "More example designs",
    moreHeading: "More *example designs*",
    all: "All example designs",
  },
  shoppingList: {
    title: "Shopping list",
    match,
    categories,
    width: (cm: number) => `${cm} cm wide`,
    quantity: (count: number) => `× ${count}`,
    each: (price: string) => `${price} each`,
    illustrative: "Illustrative product",
    priceMissing: "See price at retailer",
    total: "Total",
    from: "from",
    incompleteNote: "At least one price is missing, so the total is a minimum.",
    linkLabel: "View at retailer",
    linkLabelAt: (retailer: string) => `View at ${retailer}`,
    linkComingSoon: "Link coming soon",
    // Marks each retailer link as an ad, right next to it.
    adLabel: "Ad",
    exampleNote:
      "This is an example. The products and prices are illustrative and are not offers from a retailer.",
    // For a user's own design made with products of the demo catalogue.
    illustrativeShort: "Illustrative",
    illustrativeNote:
      "These are illustrative products from a demo catalogue. No retailer sells them and there are no links.",
  },
  // The tools directory, the tool pages and the chat workspace.
  tools: {
    label: "Tools",
    title: "Tools",
    heading: "One agent for *each job*",
    intro:
      "Each tool is a chat agent that does one job on a photo of a room and declines everything else. The tools are in development and need an account to use.",
    description:
      "The room design tools that are in development, what each one will do, and the ones that are planned.",
    facts: {
      active: "In development",
      planned: "Planned",
      access: "Access",
      accessValue: "With an account",
    },
    toolCount: (count: number) => (count === 1 ? "1 tool" : `${count} tools`),
    plannedCount: (count: number) => `${count} planned`,
    groupBlurbs: {
      rooms: "A whole room at once: redesign it, furnish it when it is empty, or restyle it.",
      surfaces: "One fixed part of the room at a time: walls, floor, stairs, doors or windows.",
      furniture: "Single pieces and what goes around them: a sofa, plants, lights, pictures.",
      presentation: "Getting a picture of a room ready to show to someone else.",
      "plans-3d": "Floor plans and 3D models. Each needs its own pipeline, so none has an agent yet.",
      outdoor: "The outside of the home. These will follow the interior tools.",
    },
    planned: "Planned",
    plannedNote:
      "Planned tools are listed to show where this is going. They have no agent and no page yet.",
    controls: {
      market: "Market",
      roomType: "Room type",
      style: "Style",
      budget: "Budget",
      requirements: "Requirements",
    },
    page: {
      breadcrumb: "Breadcrumb",
      inDevelopment: "In development",
      status: "This tool is in development and needs an account to use.",
      does: "What it does",
      never: "What it never does",
      scopeTitle: "One job *only*",
      scopeBody:
        "Every tool has its own agent, and the agent does this job and nothing else. Asked for something another tool does, it will name that tool and decline.",
      all: "All tools",
      description: (name: string, summary: string) =>
        `${name}, a room design tool that is in development. ${summary}`,
    },
    // Passed to a client component, so it holds strings only; "{name}" marks
    // a value the component fills in.
    workspace: {
      region: "{name} workspace",
      conversation: "Conversation",
      agent: "Agent",
      you: "You",
      connection: {
        checking: "Checking whether the agent is connected",
        connected: "Connected",
        notConnected: "Not connected",
        notConnectedTitle: "The agent is not connected",
        notConnectedBody:
          "This tool is in development and its agent is not connected on this site yet, so there is no chat to use. Nothing here is simulated. The brief shows what you will be able to set.",
        unreachableTitle: "The server could not be reached",
        unreachableBody:
          "The page could not find out whether the agent is connected. Check your connection and try again.",
        checkAgain: "Check again",
        noScript: "The workspace needs JavaScript. Without it the chat cannot run.",
      },
      // What stands in for the message box until the tool can be used.
      account: {
        signInTitle: "Sign in to use this tool",
        signInBody:
          "The tools work with an account. It is free, and every design you make is kept in it with its shopping list. You will come back to this page once you are signed in.",
        signIn: "Sign in",
        create: "Create an account",
        unconfirmedTitle: "Confirm your email address first",
        unconfirmedBody:
          "Open the link we sent you when the account was created. Until then the tools will not make designs for this account.",
        toAccount: "Go to your account",
        notConfiguredTitle: "Sign-in is not set up on this site yet",
        notConfiguredBody:
          "The tools work with an account, and this copy of the site has no connection for accounts, so there is no chat to use. Nothing here is simulated. The brief shows what you will be able to set.",
        quotaTitle: "You have used this month's free designs",
        quotaBody:
          "The free allowance is {limit} designs in a calendar month, and the count starts again on the first of next month. The designs you have made are kept in your account.",
        quotaBodyOne:
          "The free allowance is 1 design in a calendar month, and the count starts again on the first of next month. The designs you have made are kept in your account.",
        quotaBodyPlain:
          "The count starts again on the first of next month. The designs you have made are kept in your account.",
        meter: "{used} of {limit} designs made this month",
        myDesigns: "See my designs",
        pausedTitle: "The tools are paused for today",
        pausedBody: "No new designs can be made today. Please come back tomorrow.",
        unavailableTitle: "The tools cannot be used right now",
        unavailableBody: "Please try again a little later.",
        // After the figure: "2 of 3 free designs left this month".
        left: "of {limit} free designs left this month",
        // The same on a narrow screen.
        leftShort: "of {limit} free designs left",
      },
      brief: {
        title: "Brief",
        note: "Sent to the agent with every message.",
        market: "Market",
        markets: { GB: "United Kingdom", DE: "Germany" },
        marketsShort: { GB: "UK", DE: "Germany" },
        // Under the market, for a visitor whose country has no market of its own yet.
        marketNotServed:
          "The shops in this market may not deliver to {country}. Prices and delivery terms shown are those of this market.",
        roomType: "Room type",
        roomTypeNone: "Not set",
        // The label of each room type. The agent is given the English name.
        roomTypes: {
          "Living room": "Living room",
          Bedroom: "Bedroom",
          "Dining room": "Dining room",
          Kitchen: "Kitchen",
          Bathroom: "Bathroom",
          "Home office": "Home office",
          Hallway: "Hallway",
          "Children's room": "Children's room",
          "Studio flat": "Studio flat",
        } satisfies Record<RoomType, string> as Record<RoomType, string>,
        style: "Style",
        styleNone: "No preference",
        styleNoneDescription: "The agent will suggest a style that suits the room.",
        budget: "Budget",
        budgetHint: "The most the pieces in one picture may cost together.",
        budgetAmount: "Budget in {currency}",
        budgetSlider: "Budget, up to {max}",
        noLimit: "No limit",
        requirements: "Requirements",
        requirementsHint: "Must-haves, things to keep, household needs.",
        requirementsPlaceholder: "Keep the oak floor. Two cats, so nothing fragile at floor level.",
        counter: "{count} / {max}",
        counterLabel: "{count} of {max} characters used",
        show: "Edit the brief",
        hide: "Close the brief",
      },
      summary: {
        label: "Brief",
        markets: { GB: "UK", DE: "Germany" },
        anyRoom: "Any room",
        anyStyle: "No style preference",
        upTo: "up to {amount}",
        noLimit: "no budget limit",
        requirements: "requirements added",
        noRequirements: "no requirements yet",
      },
      attachments: {
        label: "Pictures",
        photo: "Room photo",
        addPhoto: "Add a room photo",
        reference: "Reference picture",
        addReference: "Add a reference picture",
        dropTitle: "A photo of your room",
        dropBody: "Drop it here or choose a file. JPEG, PNG or WebP. A large photo is made smaller before it is sent.",
        uploading: "Uploading, {percent}%",
        ready: "Uploaded",
        removePhoto: "Remove the room photo",
        removeReference: "Remove the reference picture",
        retry: "Try again",
        tooLarge: "The picture is still over 4 MB after it was made smaller. Please choose another one.",
        notImage: "The file is not an image we can use. Upload a JPEG, PNG or WebP image.",
        heic: "This browser cannot open HEIC photos. Please save the photo as a JPEG or PNG and add it again.",
        prepareFailed: "The picture could not be made ready to send. Please try another one.",
        failed: "The upload did not go through. Check your connection and try again.",
        waiting: "Wait for the upload to finish before you send.",
        noPhoto: "No room photo yet. The agent will ask for one before it renders.",
      },
      composer: {
        label: "Message",
        placeholder: "Write to the agent",
        send: "Send",
        stop: "Stop the reply",
        hint: "Enter sends. Shift and Enter starts a new line.",
      },
      errors: {
        network: "The server could not be reached. Check your connection and try again.",
        interrupted: "The connection was lost before the reply finished.",
        refused: "The request was refused.",
        stopped: "The reply was stopped.",
        retry: "Try again",
      },
      result: {
        title: "Render",
        alt: "The room after {tool}",
        beforeAlt: "Your photo of the room",
        view: "Picture to show",
        before: "Before",
        after: "After",
        open: "Open the picture in a new tab",
        failed: "The picture could not be loaded.",
        blocked: "The picture is stored somewhere this site does not load pictures from, so it is not shown.",
        reload: "Load it again",
        listTitle: "Shopping list",
        pieces: "{count} pieces",
        onePiece: "1 piece",
        illustrative: "Illustrative",
        quantity: "× {count}",
        each: "{price} each",
        total: "Total",
        note: "These are illustrative products from a demo catalogue. No retailer sells them and there are no links.",
        saved: "Saved to My designs",
        budgetWithin: "Within your budget of {budget} · {left} left",
        budgetOver: "{over} over your budget of {budget}",
        budgetNote: "Pieces only, delivery not included.",
        variation: "Make a variation",
        variationPrompt: "Make a variation of this room: the same brief, budget and photo, with different pieces.",
        announced: "A picture was rendered.",
        announcedWithList: "A picture was rendered, with a shopping list. Total {total}.",
      },
    },
  },
  // Sign-in, sign-up and password pages, and the account menu of the header.
  // Messages about an account never say whether an address is registered.
  auth: {
    label: "Account",
    notConfigured: {
      title: "Sign-in is not set up on this site yet",
      body: "Accounts need a connection that this copy of the site does not have, so nothing can be sent from this page. The rest of the site works as usual.",
    },
    google: "Continue with Google",
    or: "or with email",
    email: "Email address",
    password: "Password",
    passwordHint: "At least 10 characters.",
    pending: "One moment",
    example: "Example design",
    points: [
      "Every design you make, kept with its date and the tool that made it",
      "The shopping list of each design, with prices and a total",
      "Your market, so prices are shown in pounds or euros",
    ],
    signIn: {
      title: "Sign in",
      description: `Sign in to your ${brand} account.`,
      heading: "Sign in to *your account*",
      lead: "Your account keeps the designs you make and the shopping list of each one. The design tools are still in development.",
      submit: "Sign in",
      forgot: "Forgot your password?",
      noAccount: "No account yet?",
      create: "Create an account",
      rejected:
        "That email address and password did not sign you in. Check both and try again. If you have only just created the account, confirm your email address first with the link we sent.",
      rateLimited: "Too many attempts. Wait a few minutes and try again.",
    },
    signUp: {
      title: "Create an account",
      description: `Create a ${brand} account to keep the designs you make.`,
      heading: "Create *an account*",
      lead: "An account will keep every design you make, with its shopping list. The design tools are still in development, so there is not much to use it for yet.",
      submit: "Create account",
      haveAccount: "Already have an account?",
      signIn: "Sign in",
      sentTitle: "Check your email",
      sentBody:
        "If this address can be used for a new account, we have sent it a link to confirm it. Open the link on this device and you will come back here signed in.",
      sentHelp:
        "Nothing after a few minutes? Look in the spam folder. If you already have an account with this address, sign in or choose a new password instead.",
      // "{terms}" and "{privacy}" are replaced by links.
      terms: "By creating an account you accept the {terms} and the {privacy}.",
      termsLink: "terms of use",
      privacyLink: "privacy policy",
    },
    forgot: {
      title: "Forgotten password",
      description: `Ask for a link to choose a new password for your ${brand} account.`,
      heading: "Forgotten *your password*?",
      lead: "Enter the email address of your account and we will send a link to choose a new password.",
      submit: "Send the link",
      sentTitle: "Check your email",
      sentBody:
        "If an account uses this address, we have sent it a link to choose a new password. The link works once and only for a short time.",
      sentHelp: "Nothing after a few minutes? Look in the spam folder, and check that this is the address you used for your account.",
      back: "Back to sign in",
    },
    reset: {
      title: "New password",
      description: `Choose a new password for your ${brand} account.`,
      heading: "Choose a *new password*",
      lead: "Choose a new password for your account. You will stay signed in on this device.",
      newPassword: "New password",
      repeat: "Repeat the new password",
      submit: "Save the new password",
      doneTitle: "Your password has been changed",
      doneBody: "Use the new password the next time you sign in.",
      toAccount: "Go to your account",
      expiredTitle: "This link can no longer be used",
      expiredBody:
        "A link to choose a new password works once and only for a short time. Ask for a new one and open it on this device.",
      requestNew: "Send a new link",
      samePassword: "That is the password you already have. Choose a different one.",
    },
    errors: {
      summary: "Check the form",
      emailRequired: "Enter your email address.",
      emailInvalid: "Enter an email address in full, such as name@example.com.",
      passwordRequired: "Enter your password.",
      passwordShort: "Use at least 10 characters.",
      passwordLong: "Use no more than 72 characters.",
      passwordMismatch: "The two passwords are not the same.",
      weakPassword: "That password is too easy to guess. Choose a longer or less common one.",
      unavailable: "The sign-in service could not be reached. Try again in a moment.",
      notConfigured: "Sign-in is not set up on this site yet, so the form could not be sent.",
    },
    // Shown on the sign-in page after a redirect, chosen by a fixed key.
    notices: {
      google: "Sign-in with Google could not be started. Try again, or use your email address.",
      link: "That link could not be used to sign you in. It may have expired or been used already. If you were confirming your email address, it may already be confirmed, so try signing in.",
      "signed-out": "You have signed out.",
      "account-deleted": "Your account, your designs and their pictures have been deleted.",
    },
    menu: {
      label: "Account",
      signIn: "Sign in",
      open: "Account menu",
      account: "Account",
      designs: "My designs",
      // Shown to administrators only.
      admin: "Admin",
      signOut: "Sign out",
    },
  },
  // The account pages: overview, design history, one design, settings.
  account: {
    label: "Account",
    notConfigured: {
      title: "Accounts are not set up on this site yet",
      body: "This copy of the site has no connection for accounts, so there is nothing to show on this page. The rest of the site works as usual.",
      explore: "See example designs",
    },
    tabs: {
      label: "Account pages",
      overview: "Overview",
      designs: "My designs",
      settings: "Settings",
    },
    overview: {
      title: "Your account",
      description: `Your ${brand} account: your designs and your settings.`,
      heading: "Your *account*",
      greeting: (name: string) => `Hello, *${name}*`,
      lead: "Your designs and your settings in one place. The design tools are still in development.",
      profile: "Profile",
      name: "Name",
      noName: "Not set",
      email: "Email address",
      market: "Market",
      since: "Account created",
      edit: "Change settings",
      month: "Designs this month",
      used: (used: number, limit: number) => `${used} of ${limit}`,
      meterLabel: (used: number, limit: number) => `${used} of ${limit} designs made this month`,
      monthNote: (limit: number) =>
        `The free allowance is ${limit === 1 ? "1 design" : `${limit} designs`} in a calendar month. The count starts again on the first of each month.`,
      latest: "Latest designs",
      all: "All my designs",
      unconfirmedTitle: "Your email address is not confirmed yet",
      unconfirmedBody: "Open the link we sent you when the account was created. Until then the tools will not make designs for this account.",
    },
    designs: {
      title: "My designs",
      description: "The designs you have made, each with its shopping list.",
      heading: "My *designs*",
      lead: "Every design you make is kept here with its shopping list, newest first.",
      listLabel: "Your designs",
      emptyTitle: "No designs yet",
      emptyBody:
        "A design you make with one of the tools will be kept here with its shopping list. The tools are in development.",
      emptyCta: "See the tools",
      emptyExamples: "See example designs",
      older: "Older designs",
      newest: "Back to the newest",
      noPicture: "Pictures not kept",
      renderAlt: (title: string) => `${title}: the room as designed`,
      deleted: "The design has been deleted.",
      deleteFailed: "That design could not be deleted. It may already be gone.",
    },
    design: {
      breadcrumb: "Breadcrumb",
      untitled: "Design",
      made: "Made",
      tool: "Tool",
      market: "Market",
      description: (title: string) => `${title}, a design in your history, with its shopping list.`,
      beforeAlt: "your photo of the room",
      afterAlt: "the room as designed",
      renderOnly: "This design was made without a room photo, so there is only the picture of the result.",
      missingTitle: "The pictures of this design were not kept",
      missingBody:
        "The design was made, but copying its pictures into your account did not work. The shopping list was saved.",
      delete: "Delete this design",
      deleteQuestion: "Delete this design, its pictures and its shopping list? This cannot be undone.",
      deleteConfirm: "Yes, delete it",
      back: "All my designs",
    },
    settings: {
      title: "Settings",
      description: "The name and the market of your account, and how to delete it.",
      heading: "Account *settings*",
      lead: "Your name, your market and the account itself.",
      profileTitle: "Profile",
      name: "Name",
      nameHint: "Shown in the account menu. Leave it empty if you prefer.",
      market: "Market",
      marketHint: "Kept with your profile. The tools will start with this market and its currency.",
      markets: { GB: "United Kingdom, £", DE: "Germany, €" },
      save: "Save changes",
      pending: "Saving",
      saved: "Your changes have been saved.",
      signInTitle: "Sign-in",
      email: "Email address",
      emailNote: "The address cannot be changed here yet.",
      password: "Password",
      passwordNote: "We will send a link to this address to choose a new one.",
      changePassword: "Choose a new password",
      deleteTitle: "Delete the account",
      deleteBody:
        "This deletes your profile, every design in your history and their pictures, and signs you out. It cannot be undone.",
      deleteConfirmLabel: "Type your email address to confirm",
      deleteSubmit: "Delete my account",
      deleteMismatch: "That is not the email address of this account.",
      deleteFailed: "The account could not be deleted. Try again in a moment.",
      nameTooLong: "Use no more than 80 characters.",
      badMarket: "Choose one of the two markets.",
      failed: "Your changes could not be saved. Try again in a moment.",
      session: "You are no longer signed in. Sign in again and repeat the change.",
    },
  },
  // What the agent's server says in the chat: its steps, its failures and
  // the limits. Sent as text, in the language of the page that asked.
  agent: {
    searching: "Searching the catalogue",
    rendering: "Rendering the room",
    failed: "The agent could not reply. Please try again in a moment.",
    refused: "The agent declined this request. Try describing what you want in another way.",
    cutOff: "The agent's reply was cut off before it finished. Please try again.",
    tooManySteps:
      "The agent took too many steps without finishing. Please try again, perhaps with a simpler request.",
    limits: {
      quota:
        "You have used this month's free designs, so no new picture was made. The count starts again on the first of next month.",
      // Neither says why, and neither gives a figure.
      paused: "The tools are paused for today. Please come back tomorrow.",
      unavailable: "The tools cannot be used right now. Please try again a little later.",
      "project-used-up": "Your package has no designs left, so no new picture was made.",
      "project-rooms": "Your package has no room left for another room. Pick one of its rooms.",
      "project-unavailable": "This package cannot be used right now, so no new picture was made.",
    },
  },
  notFound: {
    label: "Error 404",
    title: "This page does not exist.",
    body: "The address may be mistyped, or the page may have moved.",
    home: "Back to the home page",
    explore: "See example designs",
    // On the 404 page for an address in no language, under the other copy.
    languageHome: "Go to the English home page",
  },
  legal: {
    label: "Legal",
    updated: "Last updated",
    draftTitle: "Draft, pending legal review",
    draftBody:
      "This text has not been reviewed by a lawyer yet and may change before launch.",
    documents: "Legal documents",
    contents: "On this page",
  },
  // The notice a new visitor sees once. Passed to a client component, so it
  // holds strings only. One sentence: there is nothing to accept or refuse.
  cookieNotice: {
    label: "Cookies",
    text: "This site uses only essential cookies, which keep you signed in.",
    link: "Cookie policy",
    ok: "OK",
  },
  footer: {
    tagline:
      "Room designs with furniture you can buy. In development; the designs on this site are examples.",
    affiliateNote: `Links to retailers on this site are affiliate links. ${brand} earns a commission on qualifying purchases made through them. This does not change the price you pay.`,
    legalHeading: "Legal",
    legal: {
      privacy: "Privacy policy",
      terms: "Terms of use",
      cookies: "Cookie policy",
      "affiliate-disclosure": "Affiliate disclosure",
      imprint: "Imprint",
    },
    siteHeading: "Site",
    companyHeading: "Operator",
    operatedBy: "Operated by",
  },
};
