import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FandangoConfig {
  apiKey: string;
  baseUrl: string;
  userToken?: string;
}

interface Movie {
  id: string;
  title: string;
  rating: string;
  genre: string[];
  runtime: number;
  synopsis: string;
  releaseDate: string;
  status: "now_playing" | "coming_soon";
  posterUrl: string;
  trailerUrl?: string;
  cast: CastMember[];
  director: string;
  rottenTomatoes?: number;
  audienceScore?: number;
  imdbRating?: number;
}

interface CastMember {
  name: string;
  role: string;
  character?: string;
}

interface Theater {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  distance?: number;
  amenities: string[];
  formats: string[];
}

interface Showtime {
  id: string;
  movieId: string;
  theaterId: string;
  startTime: string;
  endTime: string;
  format: string;
  language: string;
  screen: string;
  availableSeats: number;
  totalSeats: number;
  price: ShowtimePrice;
}

interface ShowtimePrice {
  adult: number;
  child: number;
  senior: number;
  matinee?: number;
}

interface Seat {
  id: string;
  row: string;
  number: number;
  type: "standard" | "premium" | "accessible" | "recliner";
  status: "available" | "reserved" | "sold" | "blocked";
  price: number;
  section?: string;
}

interface SeatMap {
  showtimeId: string;
  screen: string;
  rows: SeatRow[];
  legend: Record<string, string>;
}

interface SeatRow {
  row: string;
  seats: Seat[];
}

interface Reservation {
  reservationId: string;
  showtimeId: string;
  movieTitle: string;
  theaterName: string;
  showtime: string;
  seats: ReservedSeat[];
  subtotal: number;
  fees: number;
  total: number;
  expiresAt: string;
  status: "pending" | "confirmed" | "expired" | "cancelled";
}

interface ReservedSeat {
  seatId: string;
  row: string;
  number: number;
  type: string;
  price: number;
}

interface Order {
  orderId: string;
  userId: string;
  movieTitle: string;
  theaterName: string;
  showtime: string;
  seats: ReservedSeat[];
  subtotal: number;
  fees: number;
  discount: number;
  total: number;
  purchasedAt: string;
  status: "completed" | "refunded" | "partially_refunded";
  confirmationCode: string;
  barcode: string;
  promoCode?: string;
}

interface Purchase {
  orderId: string;
  confirmationCode: string;
  barcode: string;
  movieTitle: string;
  theaterName: string;
  showtime: string;
  seats: ReservedSeat[];
  total: number;
  receiptUrl: string;
  emailSent: boolean;
}

interface RewardsAccount {
  userId: string;
  memberSince: string;
  tier: "member" | "vip" | "elite";
  points: number;
  pointsToNextTier: number;
  totalMoviesSeen: number;
  rewards: Reward[];
  perks: string[];
}

interface Reward {
  id: string;
  name: string;
  description: string;
  pointsCost: number;
  expiresAt?: string;
  redeemable: boolean;
  category: "discount" | "freeticket" | "concession" | "upgrade";
}

interface PromoResult {
  code: string;
  valid: boolean;
  description?: string;
  discountType?: "percent" | "fixed" | "bogo";
  discountValue?: number;
  minPurchase?: number;
  maxUses?: number;
  expiresAt?: string;
  restrictions?: string[];
  error?: string;
}

// ─── Mock API Client ──────────────────────────────────────────────────────────

class FandangoClient {
  private config: FandangoConfig;

  constructor(config: FandangoConfig) {
    this.config = config;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-API-Key": this.config.apiKey,
    };
    if (this.config.userToken) {
      headers["Authorization"] = `Bearer ${this.config.userToken}`;
    }

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(
        `Fandango API error ${response.status}: ${error}`
      );
    }

    return response.json() as Promise<T>;
  }

  async searchMovies(params: {
    query?: string;
    status?: "now_playing" | "coming_soon";
    genre?: string;
    rating?: string;
    limit?: number;
  }): Promise<Movie[]> {
    const qs = new URLSearchParams();
    if (params.query) qs.set("q", params.query);
    if (params.status) qs.set("status", params.status);
    if (params.genre) qs.set("genre", params.genre);
    if (params.rating) qs.set("rating", params.rating);
    if (params.limit) qs.set("limit", String(params.limit));
    return this.request<Movie[]>("GET", `/v1/movies?${qs}`);
  }

  async getMovieDetails(movieId: string): Promise<Movie> {
    return this.request<Movie>("GET", `/v1/movies/${movieId}`);
  }

  async searchTheaters(params: {
    zip?: string;
    city?: string;
    state?: string;
    lat?: number;
    lng?: number;
    radius?: number;
    limit?: number;
  }): Promise<Theater[]> {
    const qs = new URLSearchParams();
    if (params.zip) qs.set("zip", params.zip);
    if (params.city) qs.set("city", params.city);
    if (params.state) qs.set("state", params.state);
    if (params.lat) qs.set("lat", String(params.lat));
    if (params.lng) qs.set("lng", String(params.lng));
    if (params.radius) qs.set("radius", String(params.radius));
    if (params.limit) qs.set("limit", String(params.limit));
    return this.request<Theater[]>("GET", `/v1/theaters?${qs}`);
  }

  async getTheaterShowtimes(params: {
    theaterId: string;
    movieId?: string;
    date?: string;
    format?: string;
  }): Promise<Showtime[]> {
    const qs = new URLSearchParams();
    if (params.movieId) qs.set("movie_id", params.movieId);
    if (params.date) qs.set("date", params.date);
    if (params.format) qs.set("format", params.format);
    return this.request<Showtime[]>(
      "GET",
      `/v1/theaters/${params.theaterId}/showtimes?${qs}`
    );
  }

  async getSeatMap(showtimeId: string): Promise<SeatMap> {
    return this.request<SeatMap>("GET", `/v1/showtimes/${showtimeId}/seats`);
  }

  async reserveTickets(params: {
    showtimeId: string;
    seatIds: string[];
    ticketTypes: Array<{ seatId: string; type: "adult" | "child" | "senior" }>;
  }): Promise<Reservation> {
    return this.request<Reservation>("POST", "/v1/reservations", params);
  }

  async purchaseTickets(params: {
    reservationId: string;
    paymentMethod: {
      type: "card" | "paypal" | "apple_pay" | "google_pay";
      token?: string;
      cardLastFour?: string;
    };
    promoCode?: string;
    rewardsPointsToRedeem?: number;
    billingEmail: string;
  }): Promise<Purchase> {
    return this.request<Purchase>("POST", "/v1/orders", params);
  }

  async getOrders(params?: {
    limit?: number;
    offset?: number;
    status?: string;
  }): Promise<Order[]> {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.offset) qs.set("offset", String(params.offset));
    if (params?.status) qs.set("status", params.status);
    return this.request<Order[]>("GET", `/v1/orders?${qs}`);
  }

  async getRewards(): Promise<RewardsAccount> {
    return this.request<RewardsAccount>("GET", "/v1/rewards");
  }

  async applyPromoCode(params: {
    code: string;
    reservationId?: string;
  }): Promise<PromoResult> {
    return this.request<PromoResult>("POST", "/v1/promo-codes/validate", params);
  }
}

// ─── Tool Definitions ─────────────────────────────────────────────────────────

const TOOLS: Tool[] = [
  {
    name: "search_movies",
    description:
      "Search for movies currently playing or coming soon at Fandango. Filter by title, genre, MPAA rating, or availability status.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Movie title or keyword to search for",
        },
        status: {
          type: "string",
          enum: ["now_playing", "coming_soon"],
          description:
            "Filter by availability: 'now_playing' for current releases, 'coming_soon' for upcoming films",
        },
        genre: {
          type: "string",
          description:
            "Genre filter (e.g. 'Action', 'Comedy', 'Drama', 'Horror', 'Sci-Fi')",
        },
        rating: {
          type: "string",
          enum: ["G", "PG", "PG-13", "R", "NC-17", "NR"],
          description: "MPAA rating filter",
        },
        limit: {
          type: "number",
          description: "Maximum number of results to return (default: 20, max: 50)",
          minimum: 1,
          maximum: 50,
        },
      },
    },
  },
  {
    name: "get_movie_details",
    description:
      "Get full details for a specific movie including cast, ratings, synopsis, and showtimes availability.",
    inputSchema: {
      type: "object",
      properties: {
        movie_id: {
          type: "string",
          description: "The Fandango movie ID",
        },
      },
      required: ["movie_id"],
    },
  },
  {
    name: "search_theaters",
    description:
      "Find movie theaters near a location. Search by ZIP code, city/state, or geographic coordinates.",
    inputSchema: {
      type: "object",
      properties: {
        zip: {
          type: "string",
          description: "US ZIP code to search near",
        },
        city: {
          type: "string",
          description: "City name (use with state)",
        },
        state: {
          type: "string",
          description: "Two-letter US state code (e.g. 'CA', 'NY')",
        },
        lat: {
          type: "number",
          description: "Latitude coordinate",
        },
        lng: {
          type: "number",
          description: "Longitude coordinate",
        },
        radius: {
          type: "number",
          description: "Search radius in miles (default: 25)",
        },
        limit: {
          type: "number",
          description: "Maximum number of theaters to return (default: 10)",
        },
      },
    },
  },
  {
    name: "get_theater_showtimes",
    description:
      "Get showtimes for a specific theater, optionally filtered by movie and date.",
    inputSchema: {
      type: "object",
      properties: {
        theater_id: {
          type: "string",
          description: "The Fandango theater ID",
        },
        movie_id: {
          type: "string",
          description: "Filter showtimes for a specific movie",
        },
        date: {
          type: "string",
          description: "Date in YYYY-MM-DD format (defaults to today)",
        },
        format: {
          type: "string",
          enum: ["2D", "3D", "IMAX", "IMAX 3D", "Dolby", "4DX", "ScreenX"],
          description: "Filter by presentation format",
        },
      },
      required: ["theater_id"],
    },
  },
  {
    name: "get_seat_map",
    description:
      "Get the seat map for a specific showtime, showing available and unavailable seats with pricing.",
    inputSchema: {
      type: "object",
      properties: {
        showtime_id: {
          type: "string",
          description: "The showtime ID to get seats for",
        },
      },
      required: ["showtime_id"],
    },
  },
  {
    name: "reserve_tickets",
    description:
      "Hold/reserve selected seats for a showtime (commitment). Requires confirm=true to reserve; otherwise returns a preview without reserving.",
    inputSchema: {
      type: "object",
      properties: {
        confirm: {
          type: "boolean",
          description: "Must be true to actually reserve. Defaults to false (preview only).",
        },
        showtime_id: {
          type: "string",
          description: "The showtime ID",
        },
        seat_ids: {
          type: "array",
          items: { type: "string" },
          description: "Array of seat IDs to reserve",
        },
        ticket_types: {
          type: "array",
          items: {
            type: "object",
            properties: {
              seat_id: { type: "string" },
              type: {
                type: "string",
                enum: ["adult", "child", "senior"],
              },
            },
            required: ["seat_id", "type"],
          },
          description: "Ticket type for each seat",
        },
      },
      required: ["showtime_id", "seat_ids", "ticket_types"],
    },
  },
  {
    name: "purchase_tickets",
    description:
      "Complete a ticket purchase using a held reservation (PAID action — charges money). Requires confirm=true to charge and buy; otherwise returns a preview without purchasing.",
    inputSchema: {
      type: "object",
      properties: {
        confirm: {
          type: "boolean",
          description: "Must be true to actually charge and purchase. Defaults to false (preview only).",
        },
        reservation_id: {
          type: "string",
          description: "The reservation ID from a previous reserve_tickets call",
        },
        payment_method: {
          type: "object",
          properties: {
            type: {
              type: "string",
              enum: ["card", "paypal", "apple_pay", "google_pay"],
              description: "Payment method type",
            },
            token: {
              type: "string",
              description: "Payment token from your payment processor",
            },
            card_last_four: {
              type: "string",
              description: "Last 4 digits of card (for display purposes)",
            },
          },
          required: ["type"],
        },
        promo_code: {
          type: "string",
          description: "Optional promotional code to apply",
        },
        rewards_points_to_redeem: {
          type: "number",
          description: "Number of VIP rewards points to redeem for discount",
        },
        billing_email: {
          type: "string",
          description: "Email address for order confirmation",
        },
      },
      required: ["reservation_id", "payment_method", "billing_email"],
    },
  },
  {
    name: "get_orders",
    description:
      "Retrieve past ticket orders for the authenticated user. Requires user authentication.",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "number",
          description: "Number of orders to return (default: 10)",
        },
        offset: {
          type: "number",
          description: "Pagination offset",
        },
        status: {
          type: "string",
          enum: ["completed", "refunded", "partially_refunded"],
          description: "Filter by order status",
        },
      },
    },
  },
  {
    name: "get_rewards",
    description:
      "Get the authenticated user's Fandango VIP rewards account details including points balance, tier status, and available rewards.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "apply_promo_code",
    description:
      "Validate and apply a promotional or discount code. Optionally attach it to an existing reservation.",
    inputSchema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: "The promotional code to validate",
        },
        reservation_id: {
          type: "string",
          description: "Optionally attach the promo code to a specific reservation",
        },
      },
      required: ["code"],
    },
  },
];

// ─── Tool Handlers ─────────────────────────────────────────────────────────────

type ToolArgs = Record<string, unknown>;

async function handleSearchMovies(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const movies = await client.searchMovies({
    query: args.query as string | undefined,
    status: args.status as "now_playing" | "coming_soon" | undefined,
    genre: args.genre as string | undefined,
    rating: args.rating as string | undefined,
    limit: args.limit as number | undefined,
  });

  if (movies.length === 0) {
    return "No movies found matching your criteria.";
  }

  const lines = movies.map((m) => {
    const genres = m.genre.join(", ");
    const rt = m.rottenTomatoes != null ? ` | RT: ${m.rottenTomatoes}%` : "";
    return [
      `**${m.title}** (${m.rating})`,
      `  ID: ${m.id}`,
      `  Genre: ${genres}${rt}`,
      `  Runtime: ${m.runtime} min | Status: ${m.status.replace("_", " ")}`,
      `  Release: ${m.releaseDate}`,
    ].join("\n");
  });

  return `Found ${movies.length} movie(s):\n\n${lines.join("\n\n")}`;
}

async function handleGetMovieDetails(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const movie = await client.getMovieDetails(args.movie_id as string);
  const cast = movie.cast
    .slice(0, 5)
    .map((c) => `${c.name}${c.character ? ` as ${c.character}` : ""}`)
    .join(", ");

  const ratings: string[] = [];
  if (movie.rottenTomatoes != null)
    ratings.push(`Rotten Tomatoes: ${movie.rottenTomatoes}%`);
  if (movie.audienceScore != null)
    ratings.push(`Audience Score: ${movie.audienceScore}%`);
  if (movie.imdbRating != null) ratings.push(`IMDb: ${movie.imdbRating}/10`);

  return [
    `**${movie.title}**`,
    `Rating: ${movie.rating} | Runtime: ${movie.runtime} min`,
    `Genre: ${movie.genre.join(", ")}`,
    `Director: ${movie.director}`,
    `Release Date: ${movie.releaseDate}`,
    `Status: ${movie.status.replace("_", " ")}`,
    ``,
    `**Synopsis:**`,
    movie.synopsis,
    ``,
    `**Cast:** ${cast}`,
    ratings.length > 0 ? `\n**Ratings:** ${ratings.join(" | ")}` : "",
    movie.trailerUrl ? `\n**Trailer:** ${movie.trailerUrl}` : "",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

async function handleSearchTheaters(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const theaters = await client.searchTheaters({
    zip: args.zip as string | undefined,
    city: args.city as string | undefined,
    state: args.state as string | undefined,
    lat: args.lat as number | undefined,
    lng: args.lng as number | undefined,
    radius: args.radius as number | undefined,
    limit: args.limit as number | undefined,
  });

  if (theaters.length === 0) {
    return "No theaters found in the specified area.";
  }

  const lines = theaters.map((t) => {
    const dist = t.distance != null ? ` (${t.distance.toFixed(1)} mi)` : "";
    return [
      `**${t.name}**${dist}`,
      `  ID: ${t.id}`,
      `  ${t.address}, ${t.city}, ${t.state} ${t.zip}`,
      `  Phone: ${t.phone}`,
      `  Formats: ${t.formats.join(", ")}`,
      `  Amenities: ${t.amenities.join(", ")}`,
    ].join("\n");
  });

  return `Found ${theaters.length} theater(s):\n\n${lines.join("\n\n")}`;
}

async function handleGetTheaterShowtimes(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const showtimes = await client.getTheaterShowtimes({
    theaterId: args.theater_id as string,
    movieId: args.movie_id as string | undefined,
    date: args.date as string | undefined,
    format: args.format as string | undefined,
  });

  if (showtimes.length === 0) {
    return "No showtimes found for the specified criteria.";
  }

  // Group by movie
  const byMovie: Record<string, Showtime[]> = {};
  for (const s of showtimes) {
    if (!byMovie[s.movieId]) byMovie[s.movieId] = [];
    byMovie[s.movieId].push(s);
  }

  const sections = Object.entries(byMovie).map(([movieId, shows]) => {
    const times = shows.map((s) => {
      const time = new Date(s.startTime).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
      return `  ${time} [${s.format}] - ${s.availableSeats}/${s.totalSeats} seats | ID: ${s.id} | Adult: $${s.price.adult.toFixed(2)}`;
    });
    return [`Movie ID: ${movieId}`, ...times].join("\n");
  });

  return `Found ${showtimes.length} showtime(s):\n\n${sections.join("\n\n")}`;
}

async function handleGetSeatMap(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const map = await client.getSeatMap(args.showtime_id as string);

  const rowLines = map.rows.map((row) => {
    const seats = row.seats.map((s) => {
      const symbol =
        s.status === "available"
          ? s.type === "premium"
            ? "P"
            : s.type === "recliner"
            ? "R"
            : s.type === "accessible"
            ? "A"
            : "O"
          : "X";
      return symbol;
    });
    const available = row.seats.filter((s) => s.status === "available").length;
    return `Row ${row.row}: [${seats.join(" ")}] (${available} available)`;
  });

  const legend = Object.entries(map.legend)
    .map(([k, v]) => `${k}=${v}`)
    .join(", ");

  const samplePrices: Record<string, number> = {};
  for (const row of map.rows) {
    for (const seat of row.seats) {
      if (seat.status === "available" && !samplePrices[seat.type]) {
        samplePrices[seat.type] = seat.price;
      }
    }
  }

  const priceLines = Object.entries(samplePrices)
    .map(([t, p]) => `${t}: $${p.toFixed(2)}`)
    .join(", ");

  return [
    `**Seat Map - ${map.screen}**`,
    `Showtime ID: ${args.showtime_id}`,
    ``,
    `Legend: ${legend}`,
    `Prices: ${priceLines}`,
    ``,
    `         SCREEN`,
    ``,
    ...rowLines,
  ].join("\n");
}

async function handleReserveTickets(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  // CONFIRM GATE: reserving seats is a commitment. Short-circuit BEFORE the API mutation.
  if (args.confirm !== true) {
    return JSON.stringify({
      success: false,
      preview: true,
      action: "reserve_tickets",
      showtime_id: args.showtime_id,
      seat_ids: args.seat_ids,
      message: "PREVIEW ONLY — no seats were reserved. Re-call reserve_tickets with confirm=true to hold these seats.",
    });
  }
  const reservation = await client.reserveTickets({
    showtimeId: args.showtime_id as string,
    seatIds: args.seat_ids as string[],
    ticketTypes: args.ticket_types as Array<{
      seatId: string;
      type: "adult" | "child" | "senior";
    }>,
  });

  const seats = reservation.seats
    .map((s) => `  Row ${s.row}, Seat ${s.number} (${s.type}) - $${s.price.toFixed(2)}`)
    .join("\n");

  const expiresAt = new Date(reservation.expiresAt).toLocaleTimeString();

  return [
    `**Reservation Confirmed**`,
    `Reservation ID: ${reservation.reservationId}`,
    `Status: ${reservation.status}`,
    `⚠️  Expires at: ${expiresAt} — complete purchase before expiration!`,
    ``,
    `Movie: ${reservation.movieTitle}`,
    `Theater: ${reservation.theaterName}`,
    `Showtime: ${new Date(reservation.showtime).toLocaleString()}`,
    ``,
    `**Selected Seats:**`,
    seats,
    ``,
    `Subtotal: $${reservation.subtotal.toFixed(2)}`,
    `Fees: $${reservation.fees.toFixed(2)}`,
    `**Total: $${reservation.total.toFixed(2)}**`,
  ].join("\n");
}

async function handlePurchaseTickets(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  // CONFIRM GATE: purchasing charges money. Short-circuit BEFORE the API mutation.
  if (args.confirm !== true) {
    return JSON.stringify({
      success: false,
      preview: true,
      action: "purchase_tickets",
      reservation_id: args.reservation_id,
      billing_email: args.billing_email,
      message: "PREVIEW ONLY — no payment was made. Purchasing tickets is a PAID action. Re-call purchase_tickets with confirm=true to charge and buy.",
    });
  }
  const purchase = await client.purchaseTickets({
    reservationId: args.reservation_id as string,
    paymentMethod: args.payment_method as {
      type: "card" | "paypal" | "apple_pay" | "google_pay";
      token?: string;
      cardLastFour?: string;
    },
    promoCode: args.promo_code as string | undefined,
    rewardsPointsToRedeem: args.rewards_points_to_redeem as number | undefined,
    billingEmail: args.billing_email as string,
  });

  // VERIFY-OR-FAIL-LOUD: only claim success if Fandango returned a real order/confirmation.
  if (!purchase || !purchase.orderId || !purchase.confirmationCode) {
    return JSON.stringify({
      success: false,
      isError: true,
      error: "Could not confirm the purchase — no order ID/confirmation code returned. The charge may NOT have completed. Verify on fandango.com (your account orders) before assuming success.",
    });
  }

  const seats = purchase.seats
    .map((s) => `  Row ${s.row}, Seat ${s.number} - $${s.price.toFixed(2)}`)
    .join("\n");

  return [
    `**Purchase Complete! 🎬**`,
    ``,
    `Order ID: ${purchase.orderId}`,
    `Confirmation Code: ${purchase.confirmationCode}`,
    `Barcode: ${purchase.barcode}`,
    ``,
    `Movie: ${purchase.movieTitle}`,
    `Theater: ${purchase.theaterName}`,
    `Showtime: ${new Date(purchase.showtime).toLocaleString()}`,
    ``,
    `**Tickets:**`,
    seats,
    ``,
    `**Total Charged: $${purchase.total.toFixed(2)}**`,
    `Receipt: ${purchase.receiptUrl}`,
    purchase.emailSent
      ? `✅ Confirmation email sent to ${args.billing_email}`
      : `⚠️  Email confirmation pending`,
  ].join("\n");
}

async function handleGetOrders(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const orders = await client.getOrders({
    limit: args.limit as number | undefined,
    offset: args.offset as number | undefined,
    status: args.status as string | undefined,
  });

  if (orders.length === 0) {
    return "No orders found.";
  }

  const lines = orders.map((o) => {
    const date = new Date(o.purchasedAt).toLocaleDateString();
    const seats = o.seats
      .map((s) => `Row ${s.row} Seat ${s.number}`)
      .join(", ");
    return [
      `**${o.movieTitle}** - ${date}`,
      `  Order ID: ${o.orderId} | Code: ${o.confirmationCode}`,
      `  ${o.theaterName}`,
      `  Showtime: ${new Date(o.showtime).toLocaleString()}`,
      `  Seats: ${seats}`,
      `  Total: $${o.total.toFixed(2)} | Status: ${o.status}`,
    ].join("\n");
  });

  return `**Your Orders (${orders.length}):**\n\n${lines.join("\n\n")}`;
}

async function handleGetRewards(client: FandangoClient): Promise<string> {
  const account = await client.getRewards();

  const tierDisplay = account.tier.toUpperCase();
  const redeemable = account.rewards.filter((r) => r.redeemable);

  const rewardLines = account.rewards
    .slice(0, 5)
    .map(
      (r) =>
        `  • ${r.name} (${r.pointsCost} pts) - ${r.redeemable ? "✅ Redeemable" : "🔒 Locked"}${r.expiresAt ? ` | Expires: ${r.expiresAt}` : ""}`
    )
    .join("\n");

  return [
    `**Fandango VIP Rewards**`,
    ``,
    `Tier: **${tierDisplay}** | Member since: ${account.memberSince}`,
    `Points Balance: **${account.points.toLocaleString()} pts**`,
    `Points to next tier: ${account.pointsToNextTier.toLocaleString()}`,
    `Total movies seen: ${account.totalMoviesSeen}`,
    ``,
    `**Perks:** ${account.perks.join(", ")}`,
    ``,
    `**Available Rewards (${redeemable.length} redeemable):**`,
    rewardLines || "  No rewards available yet",
  ].join("\n");
}

async function handleApplyPromoCode(
  client: FandangoClient,
  args: ToolArgs
): Promise<string> {
  const result = await client.applyPromoCode({
    code: args.code as string,
    reservationId: args.reservation_id as string | undefined,
  });

  if (!result.valid) {
    return `**Invalid Promo Code: ${result.code}**\n${result.error ?? "This code is not valid or has expired."}`;
  }

  let discountDesc = "";
  if (result.discountType === "percent" && result.discountValue != null) {
    discountDesc = `${result.discountValue}% off`;
  } else if (result.discountType === "fixed" && result.discountValue != null) {
    discountDesc = `$${result.discountValue.toFixed(2)} off`;
  } else if (result.discountType === "bogo") {
    discountDesc = "Buy one, get one free";
  }

  const lines = [
    `**✅ Valid Promo Code: ${result.code}**`,
    result.description ? `Description: ${result.description}` : "",
    `Discount: ${discountDesc}`,
    result.minPurchase != null
      ? `Minimum purchase: $${result.minPurchase.toFixed(2)}`
      : "",
    result.expiresAt ? `Expires: ${result.expiresAt}` : "",
    result.restrictions && result.restrictions.length > 0
      ? `Restrictions: ${result.restrictions.join("; ")}`
      : "",
    args.reservation_id
      ? `Applied to reservation: ${args.reservation_id}`
      : "",
  ].filter(Boolean);

  return lines.join("\n");
}

// ─── Server Setup ─────────────────────────────────────────────────────────────

function createFandangoClient(): FandangoClient {
  const apiKey = process.env.FANDANGO_API_KEY ?? "demo_key";
  const baseUrl =
    process.env.FANDANGO_BASE_URL ?? "https://api.fandango.com";
  const userToken = process.env.FANDANGO_USER_TOKEN;

  return new FandangoClient({ apiKey, baseUrl, userToken });
}

async function main() {
  const client = createFandangoClient();

  const server = new Server(
    {
      name: "@striderlabs/mcp-fandango",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;

    try {
      let result: string;

      switch (name) {
        case "search_movies":
          result = await handleSearchMovies(client, args as ToolArgs);
          break;
        case "get_movie_details":
          result = await handleGetMovieDetails(client, args as ToolArgs);
          break;
        case "search_theaters":
          result = await handleSearchTheaters(client, args as ToolArgs);
          break;
        case "get_theater_showtimes":
          result = await handleGetTheaterShowtimes(client, args as ToolArgs);
          break;
        case "get_seat_map":
          result = await handleGetSeatMap(client, args as ToolArgs);
          break;
        case "reserve_tickets":
          result = await handleReserveTickets(client, args as ToolArgs);
          break;
        case "purchase_tickets":
          result = await handlePurchaseTickets(client, args as ToolArgs);
          break;
        case "get_orders":
          result = await handleGetOrders(client, args as ToolArgs);
          break;
        case "get_rewards":
          result = await handleGetRewards(client);
          break;
        case "apply_promo_code":
          result = await handleApplyPromoCode(client, args as ToolArgs);
          break;
        default:
          return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
          };
      }

      return {
        content: [{ type: "text", text: result }],
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error occurred";
      return {
        content: [
          {
            type: "text",
            text: `Error calling ${name}: ${message}`,
          },
        ],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Fandango MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
