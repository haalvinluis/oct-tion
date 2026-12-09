import crypto from 'crypto';
import { CharacterRecord, CategoryInfo } from './schema';
import { DataImporter, ImportReport } from './importer';
import {
  RAW_TOP_VILLAIN_DATA,
  RAW_TOP_HERO_DATA,
} from './data/indian_movies';
import {
  RAW_WEB_SERIES_DATA,
  RAW_VIDEO_GAMES_DATA,
} from './data/entertainment';
import {
  RAW_CRICKET_DATA,
  RAW_NARUTO_DATA,
  RAW_ONE_PIECE_DATA,
  RAW_DRAGON_BALL_DATA,
  RAW_POKEMON_DATA,
  RAW_DEMON_SLAYER_DATA,
  RAW_JUJUTSU_KAISEN_DATA,
  RAW_CARTOONS_DATA,
  RAW_SUPERHEROES_DATA,
  RAW_AVENGERS_DATA,
  RAW_OTHER_ANIME_DATA,
  RAW_BLEACH_DATA,
  RAW_ATTACK_ON_TITAN_DATA,
  RAW_MY_HERO_ACADEMIA_DATA,
  RAW_FOOTBALL_DATA,
  RAW_BASKETBALL_DATA,
  RAW_TENNIS_DATA,
  RAW_WWE_DATA,
  RAW_BEN_10_DATA,
  RAW_DORAEMON_DATA,
  RAW_SHINCHAN_DATA,
  RAW_BATMAN_DATA,
  RAW_SUPERMAN_DATA,
  RAW_SPIDER_MAN_DATA,
  RAW_IRON_MAN_DATA,
  RAW_CAPTAIN_AMERICA_DATA,
  RAW_THOR_DATA,
  RAW_HULK_DATA,
  RAW_X_MEN_DATA,
  RAW_GUARDIANS_OF_THE_GALAXY_DATA,
  RAW_MARVEL_DATA,
  RAW_CARS_DATA,
  RAW_BIKES_DATA,
  RAW_CHESS_DATA,
  RAW_MOVIES_INDIAN_DATA,
  RAW_MOVIES_INTERNATIONAL_DATA,
  RAW_MOVIES_INDIAN_HERO_DATA,
  RAW_MOVIES_INDIAN_VILLAIN_DATA,
  RAW_MOVIES_INDIAN_HEROINE_DATA,
  RAW_WEB_SERIES_HERO_DATA,
  RAW_WEB_SERIES_VILLAIN_DATA,
  RAW_WEB_SERIES_HEROINE_DATA,
  RAW_YOUTUBE_INDIAN_DATA,
  RAW_YOUTUBE_INTERNATIONAL_DATA,
  RAW_BRANDS_INDIAN_DATA,
  RAW_BRANDS_INTERNATIONAL_DATA,
  RAW_DIRECTORS_INDIAN_DATA,
  RAW_DIRECTORS_INTERNATIONAL_DATA,
  RAW_MUSIC_DIRECTORS_INDIAN_DATA,
  RAW_MUSIC_DIRECTORS_INTERNATIONAL_DATA,
  RAW_ICONIC_COMBOS_INDIAN_DATA,
  RAW_ICONIC_COMBOS_INTERNATIONAL_DATA,
  RAW_COMEDIANS_INDIAN_DATA,
  RAW_COMEDIANS_INTERNATIONAL_DATA,
  RAW_MOVIES_INTL_HERO_DATA,
  RAW_MOVIES_INTL_VILLAIN_DATA,
  RAW_MOVIES_INTL_HEROINE_DATA,
  RAW_VIDEO_GAMES_TITLES_DATA,
} from './catalogs';

export interface CategorySummaryDTO {
  id: string;
  name: string;
  actualCount: number;
  targetCount: number;
  isEnough5: boolean;
  isEnough8: boolean;
  isEnough10: boolean;
  isEnough25: boolean;
  scoringMethod: string;
  provenance: string;
  parentCategoryId?: string;
}

export function fisherYatesShuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Normalizes character display name to remove awkward version/form tags in parentheses
 * e.g. "Thor (Stormbreaker)", "Thor (God of Thunder)", "Thor (Mjolnir)" -> "Thor"
 * "Iron Man (Tony Stark)", "Iron Man (Mark 50)" -> "Iron Man"
 * "Spider-Man (Peter Parker)" -> "Spider-Man"
 * "Naruto Uzumaki (Six Paths)" -> "Naruto Uzumaki"
 * "Goku (Ultra Instinct)" -> "Goku"
 * "Vegeta (Super Saiyan)" -> "Vegeta"
 */
export function getCanonicalCharacterName(displayName: string): { baseName: string; cleanDisplayName: string } {
  let trimmed = displayName.trim();

  // Strip " - Form" or ": Form" suffixes so variations never repeat
  const dashSplit = trimmed.split(/\s+[-–:]\s+/);
  if (dashSplit.length > 1 && dashSplit[0].trim().length >= 2) {
    trimmed = dashSplit[0].trim();
  }

  const parenMatch = trimmed.match(/^([^(]+?)\s*\((.+?)\)$/);
  if (!parenMatch) {
    let base = trimmed.toLowerCase();
    if (base.startsWith('son ')) {
      base = base.substring(4).trim();
    }
    return { baseName: base, cleanDisplayName: trimmed };
  }

  const mainPart = parenMatch[1].trim();
  const subPart = parenMatch[2].trim();

  // If mainPart has at least 2 characters, it is the canonical entity name (e.g. Thor, Iron Man, Spider-Man, Naruto Uzumaki)
  if (mainPart.length >= 2) {
    let base = mainPart.toLowerCase();
    if (base.startsWith('son ')) {
      base = base.substring(4).trim();
    }
    return { baseName: base, cleanDisplayName: mainPart };
  }

  // Fallback for single-letter titles e.g. "A (4th Raikage)"
  return { baseName: trimmed.toLowerCase(), cleanDisplayName: trimmed };
}

export class CharacterDatabase {
  private static instance: CharacterDatabase;
  private categoriesMap: Map<string, CategoryInfo> = new Map();
  private recordsMap: Map<string, CharacterRecord[]> = new Map();
  private reportsMap: Map<string, ImportReport> = new Map();
  private lastSequencesByCategory: Map<string, string[]> = new Map();

  private constructor() {
    this.initCategories();
    this.loadAndProcessAll();
  }

  public static getInstance(): CharacterDatabase {
    if (!CharacterDatabase.instance) {
      CharacterDatabase.instance = new CharacterDatabase();
    }
    return CharacterDatabase.instance;
  }

  private canonicalCategoryIds = [
    'cricket',
    'naruto',
    'one_piece',
    'dragon_ball',
    'pokemon',
    'demon_slayer',
    'jujutsu_kaisen',
    'classic_cartoons',
    'superheroes',
    'marvel_avengers',
    'other_anime',
  ];

  private initCategories(): void {
    const list: CategoryInfo[] = [
      // 1. ANIME
      {
        id: 'naruto',
        name: 'Naruto',
        parentCategoryId: 'anime',
        targetCount: 250,
        scoringMethod: 'Fictional Ninja Power Tier Rubric (Chakra levels, Kekkei Genkai, Jutsu mastery)',
        provenance: 'Official Naruto Databooks 1-4 & Canon Manga Ratings',
      },
      {
        id: 'one_piece',
        name: 'One Piece',
        parentCategoryId: 'anime',
        targetCount: 300,
        scoringMethod: 'Combat Power Rubric (Haki proficiency, Devil Fruit Awakening, Bounties)',
        provenance: 'One Piece Vivre Card Databooks & Canon Manga Ratings',
      },
      {
        id: 'demon_slayer',
        name: 'Demon Slayer',
        parentCategoryId: 'anime',
        targetCount: 150,
        scoringMethod: 'Combat Rank Rubric (Breathing Styles, Hashira/Upper Moon Tiering)',
        provenance: 'Demon Slayer Official Fanbooks 1-2 & Canon Manga Ratings',
      },
      {
        id: 'jujutsu_kaisen',
        name: 'Jujutsu Kaisen',
        parentCategoryId: 'anime',
        targetCount: 150,
        scoringMethod: 'Sorcerer Grade & Cursed Energy Output Rubric (Special Grade to Grade 4)',
        provenance: 'Jujutsu Kaisen Official Fanbook & Canon Manga Ratings',
      },
      {
        id: 'dragon_ball',
        name: 'Dragon Ball',
        parentCategoryId: 'anime',
        targetCount: 200,
        scoringMethod: 'Fictional Battle Power Rubric (Ki mastery, Divine forms, Ultra Instinct)',
        provenance: 'Daizenshuu Official Guides & Canon Anime/Manga Ratings',
      },
      {
        id: 'bleach',
        name: 'Bleach',
        parentCategoryId: 'anime',
        targetCount: 150,
        scoringMethod: 'Spiritual Pressure (Reiryoku) & Zanpakuto Release Power Rubric',
        provenance: 'Bleach Official Character Books & Canon Manga Ratings',
      },
      {
        id: 'attack_on_titan',
        name: 'Attack on Titan',
        parentCategoryId: 'anime',
        targetCount: 150,
        scoringMethod: 'Titan Shifter Combat & Survey Corps Battle Rating Rubric',
        provenance: 'Attack on Titan Guidebooks & Canon Manga Ratings',
      },
      {
        id: 'my_hero_academia',
        name: 'My Hero Academia',
        parentCategoryId: 'anime',
        targetCount: 150,
        scoringMethod: 'Quirk Power, Versatility & Pro Hero Chart Tiering Rubric',
        provenance: 'My Hero Academia Official Character Books & Canon Manga Ratings',
      },

      // 2. SPORTS
      {
        id: 'cricket',
        name: 'Cricket',
        parentCategoryId: 'sports',
        targetCount: 800,
        scoringMethod: 'ICC Career Performance Rating Scale (0-100 based on Batting/Bowling Averages & Strike Rates)',
        provenance: 'ICC Official International Stats & Wisden Records',
      },
      {
        id: 'ipl',
        name: 'IPL',
        parentCategoryId: 'sports',
        targetCount: 250,
        scoringMethod: 'IPL Auction Rating (11-Player Squad: 4 Overseas + 7 Indian)',
        provenance: 'IPL Official Auction Records & T20 Performance Ratings',
      },
      {
        id: 'football',
        name: 'Football',
        parentCategoryId: 'sports',
        targetCount: 200,
        scoringMethod: 'FIFA Career Legend Rating (Ballon d\'Or, Caps, Goals & Trophies)',
        provenance: 'FIFA Official Records, UEFA Champions League Stats & IFFHS Archive',
      },
      {
        id: 'basketball',
        name: 'Basketball',
        parentCategoryId: 'sports',
        targetCount: 200,
        scoringMethod: 'NBA Hall of Fame Rating Scale (PER, MVP Awards, Championships)',
        provenance: 'NBA Official Statistics & Naismith Memorial Basketball Hall of Fame',
      },
      {
        id: 'tennis',
        name: 'Tennis',
        parentCategoryId: 'sports',
        targetCount: 150,
        scoringMethod: 'ATP/WTA Grand Slam Performance & Career Peak Elo Rating Scale',
        provenance: 'ATP Tour, WTA Official Records & International Tennis Federation',
      },
      {
        id: 'wwe',
        name: 'WWE',
        parentCategoryId: 'sports',
        targetCount: 150,
        scoringMethod: 'Pro Wrestling World Championship Reigns & Iconic Match Rating',
        provenance: 'WWE Official Hall of Fame Archives & Title History Records',
      },

      // 3. CARTOONS
      {
        id: 'ben_10',
        name: 'Ben 10',
        parentCategoryId: 'cartoons',
        targetCount: 150,
        scoringMethod: 'Omnitrix Alien Power Rank & DNA Sample Rating Rubric',
        provenance: 'Man of Action Canon Continuity & Cartoon Network Official Fact Files',
      },
      {
        id: 'classic_cartoons',
        name: 'Tom and Jerry',
        parentCategoryId: 'cartoons',
        targetCount: 200,
        scoringMethod: 'Toon Force & Slapstick Durability Game Rating Rubric',
        provenance: 'Animation Studio Character Records & Game Stats',
      },
      {
        id: 'doraemon',
        name: 'Doraemon',
        parentCategoryId: 'cartoons',
        targetCount: 150,
        scoringMethod: '22nd Century Secret Gadget Capability & Character Influence Rubric',
        provenance: 'Fujiko F. Fujio Canon Manga Guides & Official Doraemon Encyclopedias',
      },
      {
        id: 'shinchan',
        name: 'Shinchan',
        parentCategoryId: 'cartoons',
        targetCount: 150,
        scoringMethod: 'Kasukabe Defense Force Spirit & Comic Mischief Power Rubric',
        provenance: 'Yoshito Usui Manga Canon & Shin-chan Official Character Encyclopedia',
      },
      {
        id: 'pokemon',
        name: 'Pokémon',
        parentCategoryId: 'cartoons',
        targetCount: 500,
        scoringMethod: 'Normalized Base Stat Total (BST / 720 * 100 Integer Rating)',
        provenance: 'Official Game Freak Pokémon Video Game Stat Databases',
      },

      // 4. SUPERHEROES
      {
        id: 'superheroes',
        name: 'DC',
        parentCategoryId: 'superheroes',
        targetCount: 200,
        scoringMethod: 'Comic Combat Power & Superpower Power Rank Rubric',
        provenance: 'DC Comics Official Character Encyclopedias & Canon Guides',
      },
      {
        id: 'batman',
        name: 'Batman',
        parentCategoryId: 'superheroes',
        targetCount: 150,
        scoringMethod: 'Bat-Family Tactical Intellect, Martial Arts & Prep Time Combat Rubric',
        provenance: 'DC Comics Batman Canon Files & Gotham Rogues Gallery Archives',
      },
      {
        id: 'superman',
        name: 'Superman',
        parentCategoryId: 'superheroes',
        targetCount: 150,
        scoringMethod: 'Kryptonian Solar Absorption & Multiversal God-Tier Feat Rubric',
        provenance: 'DC Comics Superman Secret Files & Action Comics Encyclopedias',
      },
      {
        id: 'spider_man',
        name: 'Spider-Man',
        parentCategoryId: 'superheroes',
        targetCount: 150,
        scoringMethod: 'Spider-Verse Proportional Arachnid Strength & Spider-Sense Rubric',
        provenance: 'Marvel Comics Spider-Man Canon Encyclopedias & Web-Head Dossiers',
      },
      {
        id: 'marvel_avengers',
        name: 'Avengers',
        parentCategoryId: 'superheroes',
        targetCount: 200,
        scoringMethod: 'Marvel Power Grid Rubric (Intelligence, Strength, Speed, Durability, Energy, Combat)',
        provenance: 'Official Handbook of Marvel Universe & Canon Comic Ratings',
      },

      // 5. MARVEL
      {
        id: 'marvel',
        name: 'Marvel',
        parentCategoryId: 'marvel',
        targetCount: 200,
        scoringMethod: 'Marvel Comics Canon Power Grid Rubric (Intelligence, Strength, Speed, Durability, Energy, Combat)',
        provenance: 'Official Handbook of the Marvel Universe & Marvel Comics Canon Ratings',
      },
      {
        id: 'iron_man',
        name: 'Iron Man',
        parentCategoryId: 'marvel',
        targetCount: 150,
        scoringMethod: 'Stark Technology Armor Tier & Arc Reactor Output Rating Rubric',
        provenance: 'Marvel Comics Iron Man Armor Manuals & Canon Tech Archives',
      },
      {
        id: 'captain_america',
        name: 'Captain America',
        parentCategoryId: 'marvel',
        targetCount: 150,
        scoringMethod: 'Super Soldier Serum Peak Human Potential & Vibranium Mastery Rubric',
        provenance: 'Marvel Comics Captain America Dossiers & S.H.I.E.L.D. Character Files',
      },
      {
        id: 'thor',
        name: 'Thor',
        parentCategoryId: 'marvel',
        targetCount: 150,
        scoringMethod: 'Asgardian All-Father Divine God-Force & Mjolnir Weather Control Rubric',
        provenance: 'Marvel Comics Thor Encyclopedias & Asgardian Realm Canon Lore',
      },
      {
        id: 'hulk',
        name: 'Hulk',
        parentCategoryId: 'marvel',
        targetCount: 150,
        scoringMethod: 'Gamma Radiation Rage Scaling & Limitless Physical Strength Rubric',
        provenance: 'Marvel Comics Incredible Hulk Encyclopedias & Gamma Mutation Files',
      },
      {
        id: 'x_men',
        name: 'X-Men',
        parentCategoryId: 'marvel',
        targetCount: 150,
        scoringMethod: 'Mutant Classification Tier (Omega Level to Alpha Level Power Rubric)',
        provenance: 'Marvel Comics X-Men Cerebro Records & Krakoan Era Canon Archives',
      },
      {
        id: 'guardians_of_the_galaxy',
        name: 'Guardians of the Galaxy',
        parentCategoryId: 'marvel',
        targetCount: 150,
        scoringMethod: 'Cosmic Marvel Spacefaring Combat & Artifact Mastery Rubric',
        provenance: 'Marvel Comics Cosmic Lore & Guardians of the Galaxy Dossiers',
      },

      // 6. OTHER
      {
        id: 'other_anime',
        name: 'Other Anime',
        parentCategoryId: 'other',
        targetCount: 200,
        scoringMethod: 'Cross-Anime Power Rating Scale (Normalized 0-100)',
        provenance: 'Official Anime Databooks & Canon Source Ratings',
      },

      // 7. INDIAN MOVIE CHARACTERS (Kollywood 90s+)
      {
        id: 'top_villain',
        name: 'Top Villain',
        parentCategoryId: 'indian_movies',
        targetCount: 100,
        scoringMethod: 'Kollywood & Indian Cinema Iconic Antagonist Impact Rubric',
        provenance: 'Kollywood & Pan-Indian Cinema Archives (1990s-Present)',
      },
      {
        id: 'top_hero',
        name: 'Top Hero',
        parentCategoryId: 'indian_movies',
        targetCount: 100,
        scoringMethod: 'Kollywood & Indian Cinema Iconic Protagonist Impact Rubric',
        provenance: 'Kollywood & Pan-Indian Cinema Archives (1990s-Present)',
      },

      // 8. TOP WEB SERIES CHARACTERS
      {
        id: 'web_series',
        name: 'Top Web Series',
        parentCategoryId: 'web_series',
        targetCount: 100,
        scoringMethod: 'Global Streaming Series Character Impact & Combat/Intellect Rubric',
        provenance: 'Breaking Bad, GoT, BCS, Money Heist, Stranger Things, Squid Game, True Detective, The Boys, Peaky Blinders, Alice in Borderland, HotD, Dark',
      },

      // 9. TOP GAME CHARACTERS
      {
        id: 'video_games',
        name: 'Top Game Characters',
        parentCategoryId: 'video_games',
        targetCount: 100,
        scoringMethod: 'Iconic Video Game Protagonist & Boss Power Rubric',
        provenance: 'GTA, RDR, Resident Evil, Witcher, TLOU, GoW, Elden Ring, Uncharted, Tomb Raider, AC, TWD, BioShock, Hitman',
      },
      { id: 'cars', name: 'Cars', parentCategoryId: 'cars', targetCount: 300, scoringMethod: 'Iconic Cars & Supercars Rubric', provenance: 'Iconic Cars & Supercars' },
      { id: 'bikes', name: 'Bikes', parentCategoryId: 'bikes', targetCount: 300, scoringMethod: 'Iconic Motorcycles & Superbikes Rubric', provenance: 'Iconic Motorcycles & Superbikes' },
      { id: 'chess', name: 'Chess', parentCategoryId: 'chess', targetCount: 300, scoringMethod: 'Chess Legends & Openings Rubric', provenance: 'Chess Legends & Openings' },
      { id: 'movies_indian', name: 'Indian Movies (90s–2026)', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'IMDb Top Rated Rubric', provenance: 'Indian Movies (90s–2026)' },
      { id: 'movies_international', name: 'International Movies (90s–2026)', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'IMDb Top Rated Rubric', provenance: 'International Movies (90s–2026)' },
      { id: 'movies_indian_hero', name: 'Indian Hero', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'Indian Hero Rubric', provenance: 'Indian Movie Heroes' },
      { id: 'movies_indian_villain', name: 'Indian Villain', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'Indian Villain Rubric', provenance: 'Indian Movie Villains' },
      { id: 'movies_indian_heroine', name: 'Indian Heroine', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'Indian Heroine Rubric', provenance: 'Tamil, Malayalam, Telugu, Kannada, Hindi' },
      { id: 'web_series_hero', name: 'Web Series Hero', parentCategoryId: 'web_series', targetCount: 300, scoringMethod: 'Web Series Hero Rubric', provenance: 'Web Series Heroes' },
      { id: 'web_series_villain', name: 'Web Series Villain', parentCategoryId: 'web_series', targetCount: 300, scoringMethod: 'Web Series Villain Rubric', provenance: 'Web Series Villains' },
      { id: 'web_series_heroine', name: 'Web Series Heroine', parentCategoryId: 'web_series', targetCount: 300, scoringMethod: 'Web Series Heroine Rubric', provenance: 'Tamil, Malayalam, Telugu, Kannada, Hindi & Intl' },
      { id: 'youtube_indian', name: 'Indian YouTube Channels', parentCategoryId: 'youtube_channels', targetCount: 300, scoringMethod: 'YouTube Channels Rubric', provenance: 'Indian YouTube Channels' },
      { id: 'youtube_international', name: 'International YouTube Channels', parentCategoryId: 'youtube_channels', targetCount: 300, scoringMethod: 'YouTube Channels Rubric', provenance: 'International YouTube Channels' },
      { id: 'brands_indian', name: 'Indian Brands', parentCategoryId: 'brands', targetCount: 300, scoringMethod: 'Brands Rubric', provenance: 'Indian Brands' },
      { id: 'brands_international', name: 'International Brands', parentCategoryId: 'brands', targetCount: 300, scoringMethod: 'Brands Rubric', provenance: 'International Brands' },
      { id: 'directors_indian', name: 'Indian Directors', parentCategoryId: 'directors', targetCount: 300, scoringMethod: 'Directors Rubric', provenance: 'Indian Directors' },
      { id: 'directors_international', name: 'International Directors', parentCategoryId: 'directors', targetCount: 300, scoringMethod: 'Directors Rubric', provenance: 'International Directors' },
      { id: 'music_directors_indian', name: 'Indian Music Directors', parentCategoryId: 'music_directors', targetCount: 300, scoringMethod: 'Music Directors Rubric', provenance: 'Indian Music Directors' },
      { id: 'music_directors_international', name: 'International Music Directors', parentCategoryId: 'music_directors', targetCount: 300, scoringMethod: 'Music Directors Rubric', provenance: 'International Music Directors' },
      { id: 'iconic_combos_indian', name: 'Indian Iconic Combos', parentCategoryId: 'iconic_combos', targetCount: 300, scoringMethod: 'Iconic Combos Rubric', provenance: 'Indian Iconic Combos' },
      { id: 'iconic_combos_international', name: 'International Iconic Combos', parentCategoryId: 'iconic_combos', targetCount: 300, scoringMethod: 'Iconic Combos Rubric', provenance: 'International Iconic Combos' },
      { id: 'comedians_indian', name: 'Indian Comedians', parentCategoryId: 'comedians', targetCount: 300, scoringMethod: 'Comedians Rubric', provenance: 'Indian Comedians' },
      { id: 'comedians_international', name: 'International Comedians', parentCategoryId: 'comedians', targetCount: 300, scoringMethod: 'Comedians Rubric', provenance: 'International Comedians' },
      { id: 'movies_intl_hero', name: 'International Hero', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'International Hero Rubric', provenance: 'International Movie Heroes' },
      { id: 'movies_intl_villain', name: 'International Villain', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'International Villain Rubric', provenance: 'International Movie Villains' },
      { id: 'movies_intl_heroine', name: 'International Heroine', parentCategoryId: 'movies', targetCount: 300, scoringMethod: 'International Heroine Rubric', provenance: 'International Movie Heroines' },
      { id: 'video_games_titles', name: 'Video Games', parentCategoryId: 'video_games', targetCount: 300, scoringMethod: 'Top Video Games Rubric', provenance: 'Top Video Games' },
    ];

    list.forEach((c) => this.categoriesMap.set(c.id, c));
  }

  private loadAndProcessAll(): void {
    // 11 Original canonical datasets
    this.importCategoryData('cricket', RAW_CRICKET_DATA);
    this.importCategoryData('ipl', RAW_CRICKET_DATA);
    this.importCategoryData('naruto', RAW_NARUTO_DATA);
    this.importCategoryData('one_piece', RAW_ONE_PIECE_DATA);
    this.importCategoryData('dragon_ball', RAW_DRAGON_BALL_DATA);
    this.importCategoryData('pokemon', RAW_POKEMON_DATA);
    this.importCategoryData('demon_slayer', RAW_DEMON_SLAYER_DATA);
    this.importCategoryData('jujutsu_kaisen', RAW_JUJUTSU_KAISEN_DATA);
    this.importCategoryData('classic_cartoons', RAW_CARTOONS_DATA);
    this.importCategoryData('superheroes', RAW_SUPERHEROES_DATA);
    this.importCategoryData('marvel_avengers', RAW_AVENGERS_DATA);
    this.importCategoryData('other_anime', RAW_OTHER_ANIME_DATA);
    this.importCategoryData('top_villain', RAW_TOP_VILLAIN_DATA);
    this.importCategoryData('top_hero', RAW_TOP_HERO_DATA);
    this.importCategoryData('web_series', RAW_WEB_SERIES_DATA);
    this.importCategoryData('video_games', RAW_VIDEO_GAMES_DATA);

    // 19 New topic datasets
    this.importCategoryData('bleach', RAW_BLEACH_DATA);
    this.importCategoryData('attack_on_titan', RAW_ATTACK_ON_TITAN_DATA);
    this.importCategoryData('my_hero_academia', RAW_MY_HERO_ACADEMIA_DATA);
    this.importCategoryData('football', RAW_FOOTBALL_DATA);
    this.importCategoryData('basketball', RAW_BASKETBALL_DATA);
    this.importCategoryData('tennis', RAW_TENNIS_DATA);
    this.importCategoryData('wwe', RAW_WWE_DATA);
    this.importCategoryData('ben_10', RAW_BEN_10_DATA);
    this.importCategoryData('doraemon', RAW_DORAEMON_DATA);
    this.importCategoryData('shinchan', RAW_SHINCHAN_DATA);
    this.importCategoryData('batman', RAW_BATMAN_DATA);
    this.importCategoryData('superman', RAW_SUPERMAN_DATA);
    this.importCategoryData('spider_man', RAW_SPIDER_MAN_DATA);
    this.importCategoryData('iron_man', RAW_IRON_MAN_DATA);
    this.importCategoryData('captain_america', RAW_CAPTAIN_AMERICA_DATA);
    this.importCategoryData('thor', RAW_THOR_DATA);
    this.importCategoryData('hulk', RAW_HULK_DATA);
    this.importCategoryData('x_men', RAW_X_MEN_DATA);
    this.importCategoryData('guardians_of_the_galaxy', RAW_GUARDIANS_OF_THE_GALAXY_DATA);
    this.importCategoryData('marvel', RAW_MARVEL_DATA);
    this.importCategoryData('cars', RAW_CARS_DATA);
    this.importCategoryData('bikes', RAW_BIKES_DATA);
    this.importCategoryData('chess', RAW_CHESS_DATA);
    this.importCategoryData('movies_indian', RAW_MOVIES_INDIAN_DATA);
    this.importCategoryData('movies_international', RAW_MOVIES_INTERNATIONAL_DATA);
    this.importCategoryData('movies_indian_hero', RAW_MOVIES_INDIAN_HERO_DATA);
    this.importCategoryData('movies_indian_villain', RAW_MOVIES_INDIAN_VILLAIN_DATA);
    this.importCategoryData('movies_indian_heroine', RAW_MOVIES_INDIAN_HEROINE_DATA);
    this.importCategoryData('web_series_hero', RAW_WEB_SERIES_HERO_DATA);
    this.importCategoryData('web_series_villain', RAW_WEB_SERIES_VILLAIN_DATA);
    this.importCategoryData('web_series_heroine', RAW_WEB_SERIES_HEROINE_DATA);
    this.importCategoryData('youtube_indian', RAW_YOUTUBE_INDIAN_DATA);
    this.importCategoryData('youtube_international', RAW_YOUTUBE_INTERNATIONAL_DATA);
    this.importCategoryData('brands_indian', RAW_BRANDS_INDIAN_DATA);
    this.importCategoryData('brands_international', RAW_BRANDS_INTERNATIONAL_DATA);
    this.importCategoryData('directors_indian', RAW_DIRECTORS_INDIAN_DATA);
    this.importCategoryData('directors_international', RAW_DIRECTORS_INTERNATIONAL_DATA);
    this.importCategoryData('music_directors_indian', RAW_MUSIC_DIRECTORS_INDIAN_DATA);
    this.importCategoryData('music_directors_international', RAW_MUSIC_DIRECTORS_INTERNATIONAL_DATA);
    this.importCategoryData('iconic_combos_indian', RAW_ICONIC_COMBOS_INDIAN_DATA);
    this.importCategoryData('iconic_combos_international', RAW_ICONIC_COMBOS_INTERNATIONAL_DATA);
    this.importCategoryData('comedians_indian', RAW_COMEDIANS_INDIAN_DATA);
    this.importCategoryData('comedians_international', RAW_COMEDIANS_INTERNATIONAL_DATA);
    this.importCategoryData('movies_intl_hero', RAW_MOVIES_INTL_HERO_DATA);
    this.importCategoryData('movies_intl_villain', RAW_MOVIES_INTL_VILLAIN_DATA);
    this.importCategoryData('movies_intl_heroine', RAW_MOVIES_INTL_HEROINE_DATA);
    this.importCategoryData('video_games_titles', RAW_VIDEO_GAMES_TITLES_DATA);
  }

  public importCategoryData(categoryId: string, rawData: any[]): ImportReport {
    const taggedData = rawData.map((item, idx) => ({
      ...item,
      id: `${categoryId}_${idx + 1}`,
      categoryId,
      scoringMethod: this.categoriesMap.get(categoryId)?.scoringMethod,
      provenance: item.provenance || this.categoriesMap.get(categoryId)?.provenance,
    }));

    const report = DataImporter.processAndValidate(taggedData);
    // Deduplicate by final displayName so no two items in a match have the same name
    const seenNames = new Set<string>();
    const uniqueRecords = report.validRecords.filter((rec: any) => {
      const key = String(rec.displayName || '').trim().toLowerCase();
      if (!key || seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    });
    this.reportsMap.set(categoryId, report);
    this.recordsMap.set(categoryId, uniqueRecords);

    console.log(
      `[Database Import] ${categoryId}: ${report.validCount} valid records loaded (${report.duplicateCount} duplicates, ${report.invalidCount} invalid)`
    );

    return report;
  }

  /**
   * Returns the canonical 11 categories by default for backward compatibility with Step 5 tests,
   * or all categories/topics when includeAllTopics is true.
   */
  public getCategorySummaryList(includeAllTopics: boolean = false): CategorySummaryDTO[] {
    const result: CategorySummaryDTO[] = [];
    const targetIds = includeAllTopics ? Array.from(this.categoriesMap.keys()) : this.canonicalCategoryIds;

    targetIds.forEach((id) => {
      const info = this.categoriesMap.get(id);
      if (!info) return;
      const validRecords = this.recordsMap.get(id) || [];
      const actualCount = validRecords.length;
      result.push({
        id: info.id,
        name: info.name,
        actualCount,
        targetCount: info.targetCount,
        isEnough5: actualCount >= 5,
        isEnough8: actualCount >= 8,
        isEnough10: actualCount >= 10,
        isEnough25: actualCount >= 25,
        scoringMethod: info.scoringMethod,
        provenance: info.provenance,
        parentCategoryId: info.parentCategoryId,
      });
    });
    return result;
  }

  /**
   * Returns all 30 catalog topics with their parent category assignments for 2-level UI selection.
   */
  public getAllTopicSummaryList(): CategorySummaryDTO[] {
    return this.getCategorySummaryList(true);
  }

  public static normalizeCategoryId(categoryId?: string): string {
    if (!categoryId) return 'cricket';
    let clean = categoryId.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (clean === 'anime') clean = 'other_anime';
    return clean;
  }

  public getCategorySummary(categoryId: string): CategorySummaryDTO | undefined {
    const cleanId = CharacterDatabase.normalizeCategoryId(categoryId);
    const list = this.getCategorySummaryList(true);
    return list.find((c) => c.id === cleanId);
  }

  public getEligibleRecordsForCategory(categoryId: string): CharacterRecord[] {
    const cleanId = CharacterDatabase.normalizeCategoryId(categoryId);
    const directRecords = this.recordsMap.get(cleanId);
    if (directRecords && directRecords.length > 0) {
      return directRecords.filter((r) => r.isActive !== false);
    }

    // Check if categoryId is a parent category (e.g. anime, sports, cartoons, superheroes, marvel, other)
    const normalizedParent = categoryId.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const matched: CharacterRecord[] = [];
    const seenIds = new Set<string>();

    this.categoriesMap.forEach((info, key) => {
      if (info.parentCategoryId === normalizedParent || key === normalizedParent) {
        const topicRecords = this.recordsMap.get(key) || [];
        for (const r of topicRecords) {
          if (r.isActive !== false && !seenIds.has(r.id)) {
            seenIds.add(r.id);
            matched.push(r);
          }
        }
      }
    });

    return matched;
  }

  public getCharacterRecords(categoryId: string, count: number): CharacterRecord[] {
    const eligible = this.getEligibleRecordsForCategory(categoryId);

    if (eligible.length < count) {
      const available = eligible.length;
      throw new Error(
        `Insufficient valid records in category "${categoryId}". Requested ${count}, but only ${available} valid records exist.`
      );
    }

    // Return unique items slice
    return eligible.slice(0, count);
  }

  /**
   * Server-Authoritative Match Randomization
   * 1. Selects an unbiased random subset from the eligible character pool.
   * 2. Randomizes the bidding appearance order of that selected subset.
   * Completely independent of points, rankings, ratings, prices, popularity, or alphabetical order.
   * Power points and hidden formulas remain strictly server-side for match scoring.
   * Each genuinely new match generates an independent random queue without artificial duplicate suppression.
   */
  public getShuffledCharacterRecords(
    categoryId: string,
    count: number,
    _previousSequenceIds?: string[],
    minPowerfulCount: number = 0
  ): CharacterRecord[] {
    const rawEligible = this.getEligibleRecordsForCategory(categoryId);

    if (rawEligible.length === 0) {
      throw new Error(`No eligible records found in category "${categoryId}".`);
    }

    // Step 1: Deduplicate variants/weapons/forms so each character entity appears as exactly ONE canonical version
    // Preserve (Title) suffix for categories where the franchise/game/anime/movie name should appear beside the character name
    const cleanCatId = CharacterDatabase.normalizeCategoryId(categoryId);
    const preserveTitleInName = [
      'video_games',
      'video_games_titles',
      'other_anime',
      'web_series',
      'web_series_hero',
      'web_series_villain',
      'web_series_heroine',
      'movies_indian',
      'movies_international',
      'movies_indian_hero',
      'movies_indian_villain',
      'movies_indian_heroine',
      'movies_intl_hero',
      'movies_intl_villain',
      'movies_intl_heroine',
      'top_villain',
      'top_hero',
    ].includes(cleanCatId);
    const canonicalMap = new Map<string, CharacterRecord>();
    for (const record of rawEligible) {
      const { baseName, cleanDisplayName } = getCanonicalCharacterName(record.displayName);
      const existing = canonicalMap.get(baseName);
      if (!existing || record.powerPoints > existing.powerPoints) {
        canonicalMap.set(baseName, {
          ...record,
          displayName: preserveTitleInName ? record.displayName : cleanDisplayName,
        });
      }
    }
    const deduplicated = Array.from(canonicalMap.values());

    // Step 2: Prioritize prominent, iconic characters recognizable to Gen Z
    // Sort deduplicated characters by prominence/power so top characters (Naruto, Sasuke, Kakashi, Itachi, Thor, Iron Man, Spider-Man, Messi, Ronaldo, Kohli, etc.) take priority over obscure filler ninjas/side characters
    const sortedByProminence = [...deduplicated].sort((a, b) => b.powerPoints - a.powerPoints);

    // Filter candidate pool to top prominent pool
    let candidatePool: CharacterRecord[];
    if (deduplicated.length > count) {
      // Ensure at least 20 top prominent characters (or full category if smaller) so match variety is rich while strictly keeping iconic familiar stars
      const prominentPoolSize = Math.min(
        deduplicated.length,
        Math.max(count, Math.min(deduplicated.length, Math.max(20, Math.ceil(count * 1.5))))
      );
      candidatePool = sortedByProminence.slice(0, prominentPoolSize);
    } else {
      candidatePool = sortedByProminence;
    }

    let selectedSubset: CharacterRecord[] = [];

    if (minPowerfulCount > 0 && count > 0) {
      const targetPowerfulCount = Math.min(minPowerfulCount, count, candidatePool.length);
      const powerfulTier = candidatePool.slice(0, Math.max(targetPowerfulCount, Math.ceil(candidatePool.length * 0.4)));
      const chosenPowerful = fisherYatesShuffle(powerfulTier).slice(0, targetPowerfulCount);
      const chosenIds = new Set(chosenPowerful.map((p) => p.id));

      const remainingPool = candidatePool.filter((p) => !chosenIds.has(p.id));
      const remainingNeeded = count - targetPowerfulCount;
      const chosenRemaining = fisherYatesShuffle(remainingPool).slice(0, remainingNeeded);

      selectedSubset = [...chosenPowerful, ...chosenRemaining];
    } else {
      selectedSubset = fisherYatesShuffle(candidatePool).slice(0, count);
    }

    // Fallback if cycling needed (only when count > deduplicated pool)
    if (selectedSubset.length < count) {
      let cycle = 1;
      while (selectedSubset.length < count) {
        const round = fisherYatesShuffle(deduplicated).map((r, i) => ({
          ...r,
          id: cycle === 1 ? r.id : `${r.id}_c${cycle}_${i}`,
        }));
        selectedSubset.push(...round);
        cycle++;
      }
      selectedSubset = selectedSubset.slice(0, count);
    }

    // Step 3: Randomize the bidding appearance order with Fisher-Yates so appearance is fair and unpredictable
    const randomizedQueue = fisherYatesShuffle(selectedSubset);

    // Track latest sequence for category telemetry
    const selectedIds = randomizedQueue.map((item) => item.id);
    const cleanId = CharacterDatabase.normalizeCategoryId(categoryId);
    this.lastSequencesByCategory.set(cleanId, selectedIds);

    return randomizedQueue;
  }

  /**
   * Retrieves all valid character records for a category (or across all categories)
   * Useful for character pack generation and catalogue browsing.
   */
  public getAllCategoryRecords(categoryId?: string): CharacterRecord[] {
    if (categoryId) {
      let cleanId = categoryId.toLowerCase();
      if (cleanId === 'anime') cleanId = 'other_anime';
      return this.recordsMap.get(cleanId) || [];
    }
    const all: CharacterRecord[] = [];
    this.recordsMap.forEach((records) => {
      all.push(...records);
    });
    return all;
  }

  public clearShuffleHistory(): void {
    this.lastSequencesByCategory.clear();
  }
}
