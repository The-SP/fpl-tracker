// Source league the roster is derived from (Bros Before Hoes)
export const POT_LEAGUE_ID = 719910;

// Members of POT_LEAGUE_ID to exclude from the pot despite being in the league.
// This only affects seeding a fresh roster. To drop someone from an
// established roster, update pot_members and pot_gw_results directly.
export const POT_EXCLUDE_ENTRY_IDS: number[] = [
  5445232,
  8741034,
  8639278,
];

// Entries to add to the pot despite NOT being members of POT_LEAGUE_ID
export const POT_INCLUDE_ENTRY_IDS: number[] = [155986];

// Entries that joined the pot partway through the season. They only count
// (pay the fee and can win) from fromGw onward.
export const POT_LATE_JOINERS: { entryId: number; fromGw: number }[] = [
  { entryId: 4777742, fromGw: 10 },
];

// Rs per person per gameweek
export const POT_ENTRY_FEE = 100;

// Crests are hotlinked from ESPN's logo CDN, so nothing is stored locally.
export const CLUB_CRESTS = {
  arsenal: { name: "Arsenal", crestUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/359.png" },
  barcelona: { name: "Barcelona", crestUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/83.png" },
  chelsea: { name: "Chelsea", crestUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/363.png" },
  manCity: { name: "Manchester City", crestUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/382.png" },
  realMadrid: { name: "Real Madrid", crestUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/86.png" },
} as const;

// Each pot member's favourite club, shown as a crest beside their name.
export const POT_FAVOURITE_CLUBS: Record<number, keyof typeof CLUB_CRESTS> = {
  155986: "manCity", // Tikaharu Sharma
  5103786: "arsenal", // Simanta Pandey
  3116404: "arsenal", // Shashwat Kafle
  1143239: "barcelona", // Sanatan Kafle
  481631: "realMadrid", // Suraj Pathak
  3064721: "barcelona", // Saurav Kunwar
  4777742: "chelsea", // Sukrit Bhattarai
  8729526: "chelsea", // subigya shrestha
};
