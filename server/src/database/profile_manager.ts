import { randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  PlayerProfile,
  CompletedMatchRecord,
  AchievementDef,
  PlayerAchievement,
} from './schema';
import {
  PlayerProfileDTO,
  MatchRecordDTO,
  LeaderboardEntryDTO,
  AchievementDefDTO,
  PlayerAchievementDTO,
  CoinTransactionDTO,
} from '../shared/socket_events';
import { DatabasePool } from './pg_pool';

export const PROTECTED_STARTING_BALANCE = 500;

export interface MatchEconomyConfig {
  winnerReward: number; // 150
  runnerUpReward: number; // 75
  completionReward: number; // 25
  loserPenalty: number; // -50
  protectedStartingBalance: number; // 500
  minParticipants: number; // 2
}

export const DEFAULT_MATCH_ECONOMY: MatchEconomyConfig = {
  winnerReward: 150,
  runnerUpReward: 75,
  completionReward: 25,
  loserPenalty: -50,
  protectedStartingBalance: PROTECTED_STARTING_BALANCE,
  minParticipants: 2,
};

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  {
    id: 'first_match',
    title: 'First Match',
    description: 'Complete your first online multiplayer auction match.',
    iconText: '🎮',
    threshold: 1,
  },
  {
    id: 'first_victory',
    title: 'First Victory',
    description: 'Win your first online auction match.',
    iconText: '🏆',
    threshold: 1,
  },
  {
    id: 'three_matches',
    title: 'Rising Contender',
    description: 'Complete 3 online auction matches.',
    iconText: '🎯',
    threshold: 3,
  },
  {
    id: 'five_victories',
    title: 'Five Victories',
    description: 'Win 5 online auction matches.',
    iconText: '👑',
    threshold: 5,
  },
  {
    id: 'veteran',
    title: 'Veteran Player',
    description: 'Complete 10 online auction matches.',
    iconText: '🎖️',
    threshold: 10,
  },
  {
    id: 'ten_victories',
    title: 'Grand Champion',
    description: 'Win 10 online auction matches.',
    iconText: '🥇',
    threshold: 10,
  },
  {
    id: 'twenty_five_matches',
    title: 'Auction Legend',
    description: 'Complete 25 auction matches.',
    iconText: '⚔️',
    threshold: 25,
  },
  {
    id: 'fifty_matches',
    title: 'Hall of Famer',
    description: 'Complete 50 auction matches.',
    iconText: '🏛️',
    threshold: 50,
  },
  {
    id: 'win_streak_2',
    title: 'Back to Back',
    description: 'Win 2 consecutive auction matches.',
    iconText: '🔥',
    threshold: 2,
  },
  {
    id: 'win_streak_3',
    title: 'On Fire',
    description: 'Achieve a 3-match winning streak.',
    iconText: '⚡',
    threshold: 3,
  },
  {
    id: 'win_streak_5',
    title: 'Unstoppable',
    description: 'Achieve a 5-match winning streak.',
    iconText: '💥',
    threshold: 5,
  },
  {
    id: 'collector',
    title: 'Character Collector',
    description: 'Purchase 10 characters total across completed matches.',
    iconText: '📦',
    threshold: 10,
  },
  {
    id: 'collector_pro',
    title: 'Master Collector',
    description: 'Purchase 25 characters total across completed matches.',
    iconText: '💎',
    threshold: 25,
  },
  {
    id: 'collector_elite',
    title: 'Vault Master',
    description: 'Purchase 50 characters total across completed matches.',
    iconText: '🗄️',
    threshold: 50,
  },
  {
    id: 'high_scorer',
    title: 'High Scorer',
    description: 'Accumulate 250 total team power points.',
    iconText: '🌟',
    threshold: 250,
  },
  {
    id: 'power_titan',
    title: 'Power Titan',
    description: 'Accumulate 500 total team power points.',
    iconText: '🌌',
    threshold: 500,
  },
  {
    id: 'explorer',
    title: 'Category Explorer',
    description: 'Complete matches across 3 different categories.',
    iconText: '🧭',
    threshold: 3,
  },
  {
    id: 'multiverse_master',
    title: 'Multiverse Master',
    description: 'Complete matches across 5 different categories.',
    iconText: '🌐',
    threshold: 5,
  },
];

import { getCollection } from './mongo';

export class ProfileManager {
  private static instance: ProfileManager;

  private profilesMap: Map<string, PlayerProfile> = new Map();
  private publicPlayerIdToIdMap: Map<string, string> = new Map();
  private usernameToIdMap: Map<string, string> = new Map();
  private completedMatches: CompletedMatchRecord[] = [];
  private matchesMap: Map<string, CompletedMatchRecord> = new Map();
  private processedMatchIds: Set<string> = new Set();
  private playerAchievementsMap: Map<string, Map<string, PlayerAchievement>> = new Map();

  public async loadFromMongo(): Promise<void> {
    try {
      const profilesCol = getCollection('profiles');
      const matchesCol = getCollection('matches');
      if (!profilesCol || !matchesCol) return;

      const profiles = await profilesCol.find({}).toArray();
      for (const doc of profiles) {
        const { _id, ...profile } = doc as any;
        if (profile.id) {
          this.profilesMap.set(profile.id, profile as PlayerProfile);
          if (profile.publicPlayerId) this.publicPlayerIdToIdMap.set(profile.publicPlayerId, profile.id);
          if (profile.username) this.usernameToIdMap.set(profile.username.toLowerCase(), profile.id);
        }
      }

      const matches = await matchesCol.find({}).toArray();
      for (const doc of matches) {
        const { _id, ...match } = doc as any;
        if (match.matchId) {
          this.matchesMap.set(match.matchId, match as CompletedMatchRecord);
        }
      }

      const achCol = getCollection('achievements');
      if (achCol) {
        const achDocs = await achCol.find({}).toArray();
        for (const doc of achDocs) {
          const pid = (doc as any).playerId;
          const items = (doc as any).items;
          if (pid && items && typeof items === 'object') {
            const m = new Map<string, PlayerAchievement>();
            for (const [k, v] of Object.entries(items)) m.set(k, v as PlayerAchievement);
            this.playerAchievementsMap.set(pid, m);
          }
        }
      }
      console.log(`[MongoDB] Loaded ${profiles.length} profiles and ${matches.length} matches`);
    } catch (err) {
      console.error('[MongoDB] ProfileManager.loadFromMongo error:', err);
    }
  }

  public async syncProfileToMongo(profile: PlayerProfile): Promise<boolean> {
    const col = getCollection('profiles');
    if (!col || !profile?.id) {
      console.warn(`[MongoDB] syncProfileToMongo skipped: col=${!!col}, id=${profile?.id}`);
      return false;
    }
    try {
      const doc: any = {
        ...profile,
        categoriesPlayed: Array.from(profile.categoriesPlayed || []),
        updatedAt: Date.now(),
      };
      (profile as any).updatedAt = doc.updatedAt;
      const res = await col.updateOne({ id: profile.id }, { $set: doc }, { upsert: true });
      console.log(`[MongoDB] syncProfileToMongo(${profile.id}) matched=${res.matchedCount} modified=${res.modifiedCount} upserted=${res.upsertedCount}`);
      return true;
    } catch (err) {
      console.error(`[MongoDB] syncProfileToMongo(${profile.id}) error:`, err);
      return false;
    }
  }

  public syncMatchToMongo(match: CompletedMatchRecord): void {
    const col = getCollection('matches');
    if (!col || !match?.matchId) return;
    col.updateOne({ matchId: match.matchId }, { $set: match }, { upsert: true }).catch(() => {});
  }

  public syncAllToMongo(): void {
    for (const p of this.profilesMap.values()) this.syncProfileToMongo(p);
    for (const m of this.matchesMap.values()) this.syncMatchToMongo(m);
    const achCol = getCollection('achievements');
    if (achCol) {
      for (const [pid, m] of this.playerAchievementsMap.entries()) {
        const items: Record<string, PlayerAchievement> = {};
        for (const [k, v] of m.entries()) items[k] = v;
        achCol.updateOne({ playerId: pid }, { $set: { playerId: pid, items } }, { upsert: true }).catch(() => {});
      }
    }
  }
  private coinTransactions: CoinTransactionDTO[] = [];
  private processedCoinMatchIds: Set<string> = new Set();

  private constructor() {
    this.loadOfflineCache();
  }

  public static getInstance(): ProfileManager {
    if (!ProfileManager.instance) {
      ProfileManager.instance = new ProfileManager();
    }
    return ProfileManager.instance;
  }

  private getCacheFilePath(): string {
    return path.resolve(__dirname, '../../../server_data/profiles_cache.json');
  }

  public loadOfflineCache(): void {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const cachePath = this.getCacheFilePath();
      if (!fs.existsSync(cachePath)) return;
      const data = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (Array.isArray(data.profiles)) {
        for (const p of data.profiles) {
          const profile: PlayerProfile = {
            ...p,
            categoriesPlayed: new Set<string>(p.categoriesPlayed || []),
          };
          this.profilesMap.set(profile.id, profile);
          this.publicPlayerIdToIdMap.set(profile.publicPlayerId, profile.id);
          if (!this.isGuestProfileId(profile.id)) {
            this.usernameToIdMap.set(profile.username.toLowerCase(), profile.id);
          }
        }
      }
    } catch (err: any) {
      console.error('[ProfileManager] Error reading offline cache:', err.message);
    }
  }

  public saveOfflineCache(): void {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const cachePath = this.getCacheFilePath();
      const dir = path.dirname(cachePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const serializedProfiles = Array.from(this.profilesMap.values()).map((p) => ({
        ...p,
        categoriesPlayed: Array.from(p.categoriesPlayed || []),
      }));
      fs.writeFileSync(cachePath, JSON.stringify({ profiles: serializedProfiles }, null, 2), 'utf8');
    } catch (err: any) {
      console.error('[ProfileManager] Error writing offline cache:', err.message);
    }
  }

  public async preloadFromDatabase(): Promise<void> {
    const db = DatabasePool.getInstance();
    if (!db.isDatabaseConnected) return;

    try {
      const res = await db.query(
        `SELECT id, public_player_id, username, avatar_text, coin_balance, created_at,
                matches_played, matches_won, matches_tied, total_characters_purchased, total_team_points
         FROM player_profiles`
      );
      for (const row of res.rows) {
        const profile: PlayerProfile = {
          id: row.id,
          publicPlayerId: row.public_player_id,
          username: row.username,
          avatarText: row.avatar_text || '⚡',
          createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
          matchesPlayed: row.matches_played || 0,
          matchesWon: row.matches_won || 0,
          matchesTied: row.matches_tied || 0,
          totalCharactersPurchased: row.total_characters_purchased || 0,
          totalTeamPoints: row.total_team_points || 0,
          coinBalance: row.coin_balance ?? 500,
          categoriesPlayed: new Set<string>(),
          winStreak: row.win_streak || 0,
          bestWinStreak: row.best_win_streak || 0,
        };
        this.profilesMap.set(profile.id, profile);
        this.publicPlayerIdToIdMap.set(profile.publicPlayerId, profile.id);
        if (!this.isGuestProfileId(profile.id)) {
          this.usernameToIdMap.set(profile.username.toLowerCase(), profile.id);
        }
      }

      // If fresh database, migrate existing local cached profiles into PostgreSQL automatically
      if (res.rows.length === 0 && this.profilesMap.size > 0) {
        console.log(`[ProfileManager] Fresh PostgreSQL database detected. Migrating ${this.profilesMap.size} existing profiles into cloud database...`);
        for (const p of this.profilesMap.values()) {
          try {
            await db.query(
              `INSERT INTO player_profiles (id, public_player_id, username, avatar_text, coin_balance, created_at,
                                           matches_played, matches_won, matches_tied, total_characters_purchased, total_team_points)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
               ON CONFLICT (id) DO NOTHING`,
              [
                p.id,
                p.publicPlayerId,
                p.username,
                p.avatarText,
                p.coinBalance,
                p.createdAt,
                p.matchesPlayed,
                p.matchesWon,
                p.matchesTied,
                p.totalCharactersPurchased,
                p.totalTeamPoints,
              ]
            );
          } catch (seedErr: any) {
            console.error(`[ProfileManager] Migration notice for profile ${p.id}:`, seedErr.message);
          }
        }
        console.log(`[ProfileManager] Existing player profiles successfully migrated to PostgreSQL.`);
      }

      console.log(`[ProfileManager] Loaded ${this.profilesMap.size} player profiles.`);
    } catch (err: any) {
      console.error('[ProfileManager] Error preloading profiles from database:', err.message);
    }
  }

  public async loadProfileFromDatabase(playerId: string): Promise<PlayerProfile | null> {
    const db = DatabasePool.getInstance();
    if (!db.isDatabaseConnected) return null;

    try {
      const res = await db.query(
        `SELECT id, public_player_id, username, avatar_text, coin_balance, created_at,
                matches_played, matches_won, matches_tied, total_characters_purchased, total_team_points
         FROM player_profiles WHERE id = $1`,
        [playerId]
      );
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      const profile: PlayerProfile = {
        id: row.id,
        publicPlayerId: row.public_player_id,
        username: row.username,
        avatarText: row.avatar_text || '⚡',
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        matchesPlayed: row.matches_played || 0,
        matchesWon: row.matches_won || 0,
        matchesTied: row.matches_tied || 0,
        totalCharactersPurchased: row.total_characters_purchased || 0,
        totalTeamPoints: row.total_team_points || 0,
        coinBalance: row.coin_balance ?? 500,
        categoriesPlayed: new Set<string>(),
        winStreak: row.win_streak || 0,
        bestWinStreak: row.best_win_streak || 0,
      };
      this.profilesMap.set(profile.id, profile);
      this.publicPlayerIdToIdMap.set(profile.publicPlayerId, profile.id);
      if (!this.isGuestProfileId(profile.id)) {
        this.usernameToIdMap.set(profile.username.toLowerCase(), profile.id);
      }
      return profile;
    } catch (err: any) {
      console.error(`[ProfileManager] Error loading profile ${playerId} from database:`, err.message);
      return null;
    }
  }

  public saveProfileToDatabase(profile: PlayerProfile): void {
    const db = DatabasePool.getInstance();
    if (!db.isDatabaseConnected) return;

    db.query(
      `INSERT INTO player_profiles (id, public_player_id, username, avatar_text, coin_balance, created_at,
                                    matches_played, matches_won, matches_tied, total_characters_purchased, total_team_points)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (id) DO UPDATE SET
         username = EXCLUDED.username,
         avatar_text = EXCLUDED.avatar_text,
         coin_balance = EXCLUDED.coin_balance,
         matches_played = EXCLUDED.matches_played,
         matches_won = EXCLUDED.matches_won,
         matches_tied = EXCLUDED.matches_tied,
         total_characters_purchased = EXCLUDED.total_characters_purchased,
         total_team_points = EXCLUDED.total_team_points`,
      [
        profile.id,
        profile.publicPlayerId,
        profile.username,
        profile.avatarText,
        profile.coinBalance ?? 500,
        profile.createdAt,
        profile.matchesPlayed || 0,
        profile.matchesWon || 0,
        profile.matchesTied || 0,
        profile.totalCharactersPurchased || 0,
        profile.totalTeamPoints || 0,
      ]
    ).catch((err: any) => {
      console.error(`[ProfileManager] Database save error for profile ${profile.id}:`, err.message);
    });
  }

  /**
   * Generates a permanent, unique public OCT-TION Player ID (e.g., OCT-10427).
   * Excludes easily confused characters (0, O, 1, I).
   */
  public generatePublicPlayerId(): string {
    const charset = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let id = '';
    do {
      id = 'OCT-';
      const bytes = randomBytes(5);
      for (let i = 0; i < 5; i++) {
        id += charset[bytes[i] % charset.length];
      }
    } while (this.publicPlayerIdToIdMap.has(id));
    return id;
  }

  private static GAMER_ADJECTIVES = [
    'Shadow', 'Apex', 'Cyber', 'Vortex', 'Phantom', 'Storm', 'Mystic', 'Nova',
    'Hyper', 'Titan', 'Viper', 'Blaze', 'Iron', 'Echo', 'Frost', 'Solar',
    'Pulse', 'Crimson', 'Quantum', 'Rapid', 'Thunder', 'Ghost', 'Alpha', 'Rogue',
    'Zenith', 'Stealth', 'Inferno', 'Cosmic', 'Turbo', 'Atomic', 'Omega', 'Matrix'
  ];

  private static GAMER_NOUNS = [
    'Bidder', 'Knight', 'Striker', 'Hunter', 'Blade', 'Master', 'Champion', 'Gavel',
    'Reaper', 'Warrior', 'Rider', 'Sniper', 'Captain', 'Legend', 'Warlock', 'Beast',
    'Hawk', 'Wolf', 'Samurai', 'Seeker', 'Ninja', 'Titan', 'Falcon', 'Ranger'
  ];

  public static generateRandomGamerTag(): string {
    const adj = ProfileManager.GAMER_ADJECTIVES[Math.floor(Math.random() * ProfileManager.GAMER_ADJECTIVES.length)];
    const noun = ProfileManager.GAMER_NOUNS[Math.floor(Math.random() * ProfileManager.GAMER_NOUNS.length)];
    const num = Math.floor(10 + Math.random() * 90);
    return `${adj}${noun}${num}`;
  }

  public getOrCreateProfile(playerId: string, requestedUsername?: string): PlayerProfile {
    let profile = this.profilesMap.get(playerId);
    if (profile) {
      return profile;
    }

    let username = requestedUsername ? requestedUsername.trim() : '';
    if (!username || !this.isUsernameAvailable(username, playerId)) {
      if (playerId.startsWith('pb_guest_') && !requestedUsername) {
        let guestIndex = 1;
        for (const existingProfile of this.profilesMap.values()) {
          if (this.isGuestProfileId(existingProfile.id)) {
            guestIndex++;
          }
        }
        let candidate = `Guest_${String(guestIndex).padStart(2, '0')}`;
        while (this.usernameToIdMap.has(candidate.toLowerCase())) {
          guestIndex++;
          candidate = `Guest_${String(guestIndex).padStart(2, '0')}`;
        }
        username = candidate;
      } else {
        let baseName = username ? username.replace(/[^a-zA-Z0-9_]/g, '') : '';
        if (!baseName || baseName.length < 3 || baseName.startsWith('Guest_') || baseName.startsWith('Player_')) {
          baseName = ProfileManager.generateRandomGamerTag();
        }
        let candidate = baseName;
        let count = 1;
        while (this.usernameToIdMap.has(candidate.toLowerCase())) {
          candidate = `${baseName}_${count++}`;
        }
        username = candidate;
      }
    }

    const avatarText = username.length >= 2 ? username.substring(0, 2).toUpperCase() : '⚡';
    const publicPlayerId = this.generatePublicPlayerId();

    profile = {
      id: playerId,
      publicPlayerId,
      username,
      avatarText,
      createdAt: new Date().toISOString(),
      matchesPlayed: 0,
      matchesWon: 0,
      matchesTied: 0,
      totalCharactersPurchased: 0,
      totalTeamPoints: 0,
      coinBalance: 500,
      categoriesPlayed: new Set<string>(),
      winStreak: 0,
      bestWinStreak: 0,
    };

    this.profilesMap.set(playerId, profile);
    this.publicPlayerIdToIdMap.set(publicPlayerId, playerId);
    if (!this.isGuestProfileId(playerId)) {
      this.usernameToIdMap.set(username.toLowerCase(), playerId);
    }
    this.saveProfileToDatabase(profile);
    this.syncProfileToMongo(profile);
    this.saveOfflineCache();
    return profile;
  }

  private isGuestProfileId(playerId: string): boolean {
    return playerId.startsWith('pb_guest_');
  }

  public isUsernameAvailable(username: string, currentUserId?: string): boolean {
    const clean = username.trim();
    if (clean.length < 3 || clean.length > 20) return false;
    if (!/^[a-zA-Z0-9_]+$/.test(clean)) return false;

    const existingId = this.usernameToIdMap.get(clean.toLowerCase());
    if (!existingId || this.isGuestProfileId(existingId)) return true;
    return existingId === currentUserId;
  }

  public updateUsername(
    playerId: string,
    newUsername: string,
    avatarText?: string
  ): { success: boolean; error?: string; profile?: PlayerProfile } {
    const profile = this.getOrCreateProfile(playerId);
    const clean = newUsername.trim();

    if (!this.isUsernameAvailable(clean, playerId)) {
      return {
        success: false,
        error: `Username "${clean}" is invalid or already taken by another player.`,
      };
    }

    // Unset old username mapping
    this.usernameToIdMap.delete(profile.username.toLowerCase());

    profile.username = clean;
    if (avatarText && avatarText.trim().length > 0) {
      profile.avatarText = avatarText.trim().substring(0, 4);
    } else if (clean.length >= 2) {
      profile.avatarText = clean.substring(0, 2).toUpperCase();
    }

    if (!this.isGuestProfileId(playerId)) {
      this.usernameToIdMap.set(clean.toLowerCase(), playerId);
    }
    this.saveProfileToDatabase(profile);
    this.syncProfileToMongo(profile);
    this.saveOfflineCache();
    return { success: true, profile };
  }

  public updateAvatar(
    playerId: string,
    avatarData: string
  ): { success: boolean; error?: string; profile?: PlayerProfile } {
    const profile = this.getOrCreateProfile(playerId);
    (profile as any).avatarData = avatarData;
    this.saveProfileToDatabase(profile);
    this.syncProfileToMongo(profile);
    this.saveOfflineCache();
    return { success: true, profile };
  }

  public updateAgeVerification(
    playerId: string,
    isAgeVerified: boolean,
    isAdult: boolean,
    playerAge?: number
  ): { success: boolean; profile?: PlayerProfile } {
    const profile = this.getOrCreateProfile(playerId);
    (profile as any).isAgeVerified = isAgeVerified;
    (profile as any).isAdult = isAdult;
    if (typeof playerAge === 'number' && Number.isFinite(playerAge)) {
      (profile as any).playerAge = playerAge;
    }
    this.saveProfileToDatabase(profile);
    this.syncProfileToMongo(profile);
    this.saveOfflineCache();
    return { success: true, profile };
  }

  public calculateWinRate(profile: PlayerProfile): number {
    if (profile.matchesPlayed === 0) return 0;
    const rate = (profile.matchesWon / profile.matchesPlayed) * 100;
    return Number(rate.toFixed(1));
  }

  public getProfileByUsername(username: string): PlayerProfileDTO | undefined {
    const clean = username.trim().toLowerCase();
    const id = this.usernameToIdMap.get(clean);
    if (!id) return undefined;
    return this.getProfileDTO(id);
  }

  public getProfileDTO(playerId: string): PlayerProfileDTO {
    const profile = this.getOrCreateProfile(playerId);
    const achievements = this.getAchievements(playerId);
    const unlockedCount = achievements.filter((a) => a.isUnlocked).length;

    return {
      id: profile.id,
      publicPlayerId: profile.publicPlayerId,
      playerId: profile.publicPlayerId,
      username: profile.username,
      avatarText: profile.avatarText,
      avatarData: (profile as any).avatarData,
      isAgeVerified: Boolean((profile as any).isAgeVerified),
      isAdult: Boolean((profile as any).isAdult),
      playerAge: (profile as any).playerAge ?? 18,
      updatedAt: (profile as any).updatedAt ?? Date.now(),
      createdAt: profile.createdAt,
      matchesPlayed: profile.matchesPlayed,
      matchesWon: profile.matchesWon,
      matchesTied: profile.matchesTied,
      winRate: this.calculateWinRate(profile),
      totalCharactersPurchased: profile.totalCharactersPurchased,
      coinBalance: profile.coinBalance ?? 500,
      achievementsUnlockedCount: unlockedCount,
      totalAchievementsCount: ACHIEVEMENTS_CATALOG.length,
      winStreak: profile.winStreak || 0,
      bestWinStreak: profile.bestWinStreak || 0,
    } as PlayerProfileDTO;
  }

  public getProfileByPublicId(publicId: string): PlayerProfile | undefined {
    const clean = publicId.trim().toUpperCase();
    let internalId = this.publicPlayerIdToIdMap.get(clean);
    if (!internalId && !clean.startsWith('OCT-') && !clean.startsWith('PB-')) {
      internalId = this.publicPlayerIdToIdMap.get(`OCT-${clean}`) || this.publicPlayerIdToIdMap.get(`PB-${clean}`);
    }
    if (!internalId) return undefined;
    return this.profilesMap.get(internalId);
  }

  public getProfileById(playerId: string): PlayerProfile | undefined {
    return this.profilesMap.get(playerId);
  }

  public getPublicPlayerId(playerId: string): string {
    const profile = this.getOrCreateProfile(playerId);
    return profile.publicPlayerId;
  }

  /**
   * Idempotently records a completed match and updates participant stats & achievements strictly once.
   */
  public recordCompletedMatch(match: CompletedMatchRecord): {
    success: boolean;
    isDuplicate: boolean;
    newlyUnlocked: Record<string, string[]>;
    coinRewards: Record<string, { amount: number; balanceAfter: number; reason: string }>;
  } {
    if (this.processedMatchIds.has(match.matchId)) {
      console.log(`[ProfileManager] Match ${match.matchId} already processed (idempotent skip).`);
      return { success: true, isDuplicate: true, newlyUnlocked: {}, coinRewards: {} };
    }

    this.processedMatchIds.add(match.matchId);
    this.completedMatches.unshift(match);
    this.matchesMap.set(match.matchId, match);

    const newlyUnlockedMap: Record<string, string[]> = {};

    for (const participant of match.participants) {
      const profile = this.getOrCreateProfile(participant.playerId, participant.username);

      profile.matchesPlayed += 1;
      if (match.isTie && participant.rank === 1) {
        profile.matchesTied += 1;
        profile.winStreak = 0;
      } else if (participant.rank === 1) {
        profile.matchesWon += 1;
        profile.winStreak = (profile.winStreak || 0) + 1;
        if (profile.winStreak > (profile.bestWinStreak || 0)) {
          profile.bestWinStreak = profile.winStreak;
        }
      } else {
        profile.winStreak = 0;
      }

      profile.totalCharactersPurchased += participant.itemsWon;
      profile.totalTeamPoints += participant.totalTeamPoints ?? 0;
      profile.categoriesPlayed.add(match.category.toLowerCase());

      // Evaluate achievements post-match
      const unlockedList = this.evaluateAchievements(profile.id);
      if (unlockedList.length > 0) {
        newlyUnlockedMap[profile.id] = unlockedList;
      }

      this.saveProfileToDatabase(profile);
    }

    // Award virtual coins idempotently for completed match
    const rewardsMap = this.awardMatchCoins(match.matchId, match.winnerId, match.participants, {
      isAbandoned: match.isAbandoned,
    });

    const coinRewards: Record<string, { amount: number; balanceAfter: number; reason: string }> = {};
    for (const [playerId, reward] of rewardsMap.entries()) {
      coinRewards[playerId] = reward;
    }

    return { success: true, isDuplicate: false, newlyUnlocked: newlyUnlockedMap, coinRewards };
  }

  /**
   * Idempotently awards/penalizes virtual coins for a completed match.
   * Winner receives +200 coins, loser receives -50 coins (with minimum 0 balance guarantee),
   * eligible participants receive +25 coins completion reward.
   * Prevents duplicate match crediting (idempotence) and reward farming on abandoned matches.
   */
  public awardMatchCoins(
    matchId: string,
    winnerId: string,
    participants: { playerId: string; rank: number; username?: string; isAbandoned?: boolean; [key: string]: any }[],
    options?: { isAbandoned?: boolean; economy?: Partial<MatchEconomyConfig> }
  ): Map<string, { amount: number; balanceAfter: number; reason: string }> {
    const rewardsMap = new Map<string, { amount: number; balanceAfter: number; reason: string }>();
    if (this.processedCoinMatchIds.has(matchId)) {
      return rewardsMap;
    }
    this.processedCoinMatchIds.add(matchId);

    const economy: MatchEconomyConfig = {
      ...DEFAULT_MATCH_ECONOMY,
      ...(options?.economy || {}),
    };

    // Prevent reward farming on abandoned matches
    if (options?.isAbandoned || participants.length < economy.minParticipants) {
      console.log(`[ProfileManager] Match ${matchId} abandoned or has < ${economy.minParticipants} participants. Skipping coin economy.`);
      return rewardsMap;
    }

    const db = DatabasePool.getInstance();
    const maxRank = Math.max(...participants.map((p) => p.rank));

    for (const p of participants) {
      // Disconnected or early abandoners do not receive rewards
      if (p.isAbandoned) {
        continue;
      }

      const profile = this.getOrCreateProfile(p.playerId, p.username);
      let amount = 0;
      let reason = 'MATCH_COMPLETION_REWARD';

      if (p.rank === 1 || p.role === 'winner') {
        amount = economy.winnerReward; // +150
        reason = 'MATCH_WIN_REWARD';
      } else if (p.isRunnerUp || p.role === 'runner_up' || (p.rank === 2 && maxRank > 2 && !p.isLoser && p.role !== 'loser')) {
        amount = economy.runnerUpReward; // +75
        reason = 'MATCH_RUNNER_UP_REWARD';
      } else if (p.isLoser || p.role === 'loser' || (p.rank === maxRank && maxRank > 1 && !p.isRunnerUp && p.role !== 'runner_up')) {
        amount = economy.loserPenalty; // -50
        reason = 'MATCH_LOSS_PENALTY';
      } else {
        amount = economy.completionReward; // +25
        reason = 'MATCH_COMPLETION_REWARD';
      }

      // Protected 500-coin starting balance floor enforcement:
      // - Every new player account starts with 500 coins.
      // - The initial 500 coins are a protected, non-loss balance.
      // - Players must never have fewer than 500 coins because of match losses or losing-match penalties.
      // - Losing, disconnecting, leaving a match, or failing to win must not deduct coins below the protected 500-coin floor.
      // - Never reset an existing player's earned balance to 500.
      const currentBalance = Math.max(
        economy.protectedStartingBalance,
        profile.coinBalance ?? economy.protectedStartingBalance
      );
      const targetBalance = currentBalance + amount;
      const finalBalance = amount < 0
        ? Math.max(economy.protectedStartingBalance, targetBalance)
        : Math.max(currentBalance, targetBalance);
      const actualDelta = finalBalance - currentBalance;

      profile.coinBalance = finalBalance;

      const txId = 'ctx_' + randomBytes(16).toString('hex');
      const tx: CoinTransactionDTO = {
        id: txId,
        playerId: p.playerId,
        amount: actualDelta,
        balanceAfter: profile.coinBalance,
        reason,
        referenceId: matchId,
        createdAt: new Date().toISOString(),
      };

      this.coinTransactions.unshift(tx);
      rewardsMap.set(p.playerId, { amount: actualDelta, balanceAfter: profile.coinBalance, reason });

      if (db.isDatabaseConnected) {
        db.withTransaction(async (client) => {
          await client.query(
            `INSERT INTO player_profiles (id, public_player_id, username, avatar_text, coin_balance, created_at)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (id) DO UPDATE SET coin_balance = GREATEST(500, $5)`,
            [profile.id, profile.publicPlayerId, profile.username, profile.avatarText, profile.coinBalance, new Date().toISOString()]
          );

          await client.query(
            `INSERT INTO coin_transactions (id, player_id, amount, balance_after, reason, reference_id, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (player_id, reference_id, reason) DO NOTHING`,
            [txId, p.playerId, actualDelta, profile.coinBalance, reason, matchId, tx.createdAt]
          );
        }).catch((err: any) => {
          console.error(`[ProfileManager] Database transaction error saving match coins for ${p.playerId}:`, err.message);
        });
      }
    }

    return rewardsMap;
  }

  /**
   * Retrieves coin transaction history for a player.
   */
  public getCoinTransactions(playerId: string, limit: number = 20): CoinTransactionDTO[] {
    return this.coinTransactions
      .filter((tx) => tx.playerId === playerId)
      .slice(0, limit);
  }

  private evaluateAchievements(playerId: string): string[] {
    const profile = this.getOrCreateProfile(playerId);
    let playerUnlocks = this.playerAchievementsMap.get(playerId);
    if (!playerUnlocks) {
      playerUnlocks = new Map<string, PlayerAchievement>();
      this.playerAchievementsMap.set(playerId, playerUnlocks);
    }

    const newlyUnlockedIds: string[] = [];

    for (const achDef of ACHIEVEMENTS_CATALOG) {
      if (playerUnlocks.has(achDef.id)) continue; // Already unlocked

      let isUnlocked = false;

      switch (achDef.id) {
        case 'first_match':
          isUnlocked = profile.matchesPlayed >= 1;
          break;
        case 'first_victory':
          isUnlocked = profile.matchesWon >= 1;
          break;
        case 'three_matches':
          isUnlocked = profile.matchesPlayed >= 3;
          break;
        case 'five_victories':
          isUnlocked = profile.matchesWon >= 5;
          break;
        case 'veteran':
          isUnlocked = profile.matchesPlayed >= 10;
          break;
        case 'ten_victories':
          isUnlocked = profile.matchesWon >= 10;
          break;
        case 'twenty_five_matches':
          isUnlocked = profile.matchesPlayed >= 25;
          break;
        case 'fifty_matches':
          isUnlocked = profile.matchesPlayed >= 50;
          break;
        case 'win_streak_2':
          isUnlocked = Math.max(profile.winStreak || 0, profile.bestWinStreak || 0) >= 2;
          break;
        case 'win_streak_3':
          isUnlocked = Math.max(profile.winStreak || 0, profile.bestWinStreak || 0) >= 3;
          break;
        case 'win_streak_5':
          isUnlocked = Math.max(profile.winStreak || 0, profile.bestWinStreak || 0) >= 5;
          break;
        case 'collector':
          isUnlocked = profile.totalCharactersPurchased >= 10;
          break;
        case 'collector_pro':
          isUnlocked = profile.totalCharactersPurchased >= 25;
          break;
        case 'collector_elite':
          isUnlocked = profile.totalCharactersPurchased >= 50;
          break;
        case 'high_scorer':
          isUnlocked = profile.totalTeamPoints >= 250;
          break;
        case 'power_titan':
          isUnlocked = profile.totalTeamPoints >= 500;
          break;
        case 'explorer':
          isUnlocked = profile.categoriesPlayed.size >= 3;
          break;
        case 'multiverse_master':
          isUnlocked = profile.categoriesPlayed.size >= 5;
          break;
      }

      if (isUnlocked) {
        const unlockRecord: PlayerAchievement = {
          playerId,
          achievementId: achDef.id,
          unlockedAt: new Date().toISOString(),
        };
        playerUnlocks.set(achDef.id, unlockRecord);
        newlyUnlockedIds.push(achDef.id);
      }
    }

    return newlyUnlockedIds;
  }

  public getAchievements(playerId: string): PlayerAchievementDTO[] {
    const profile = this.getOrCreateProfile(playerId);
    this.evaluateAchievements(playerId);
    const playerUnlocks = this.playerAchievementsMap.get(playerId) || new Map();

    return ACHIEVEMENTS_CATALOG.map((def) => {
      const unlockRecord = playerUnlocks.get(def.id);
      const isUnlocked = unlockRecord !== undefined;

      let progress = 0;
      switch (def.id) {
        case 'first_match':
        case 'three_matches':
        case 'veteran':
        case 'twenty_five_matches':
        case 'fifty_matches':
          progress = Math.min(profile.matchesPlayed, def.threshold);
          break;
        case 'first_victory':
        case 'five_victories':
        case 'ten_victories':
          progress = Math.min(profile.matchesWon, def.threshold);
          break;
        case 'win_streak_2':
        case 'win_streak_3':
        case 'win_streak_5':
          progress = Math.min(Math.max(profile.winStreak || 0, profile.bestWinStreak || 0), def.threshold);
          break;
        case 'collector':
        case 'collector_pro':
        case 'collector_elite':
          progress = Math.min(profile.totalCharactersPurchased, def.threshold);
          break;
        case 'high_scorer':
        case 'power_titan':
          progress = Math.min(profile.totalTeamPoints, def.threshold);
          break;
        case 'explorer':
        case 'multiverse_master':
          progress = Math.min(profile.categoriesPlayed.size, def.threshold);
          break;
      }

      return {
        achievementId: def.id,
        title: def.title,
        description: def.description,
        iconText: def.iconText,
        threshold: def.threshold,
        isUnlocked,
        unlockedAt: unlockRecord?.unlockedAt,
        progress,
      };
    });
  }

  public getMatchHistory(playerId?: string, limit: number = 20): MatchRecordDTO[] {
    let source = this.completedMatches;

    if (playerId) {
      source = source.filter((m) =>
        m.participants.some((p) => p.playerId === playerId)
      );
    }

    return source.slice(0, limit).map((m) => ({
      matchId: m.matchId,
      completedAt: m.completedAt,
      category: m.category,
      gameMode: m.gameMode,
      itemCount: m.itemCount,
      winnerId: m.winnerId,
      winnerName: m.winnerName,
      isTie: m.isTie,
      participants: m.participants.map((p) => ({
        playerId: p.playerId,
        username: p.username,
        rank: p.rank,
        itemsWon: p.itemsWon,
        remainingBudget: p.remainingBudget,
        purchasedItems: p.purchasedItems.map((item) => ({
          itemId: item.itemId,
          itemName: item.itemName,
          price: item.price,
        })),
      })),
    }));
  }

  public getMatchDetails(matchId: string): MatchRecordDTO | undefined {
    const m = this.matchesMap.get(matchId);
    if (!m) return undefined;

    return {
      matchId: m.matchId,
      completedAt: m.completedAt,
      category: m.category,
      gameMode: m.gameMode,
      itemCount: m.itemCount,
      winnerId: m.winnerId,
      winnerName: m.winnerName,
      isTie: m.isTie,
      participants: m.participants.map((p) => ({
        playerId: p.playerId,
        username: p.username,
        rank: p.rank,
        itemsWon: p.itemsWon,
        remainingBudget: p.remainingBudget,
        purchasedItems: p.purchasedItems.map((item) => ({
          itemId: item.itemId,
          itemName: item.itemName,
          price: item.price,
        })),
      })),
    };
  }

  public getLeaderboard(
    type: 'most_wins' | 'win_rate' | 'total_points' | 'most_matches' | 'most_items',
    limit: number = 10
  ): LeaderboardEntryDTO[] {
    const allProfiles = Array.from(this.profilesMap.values());

    let filtered = allProfiles;

    if (type === 'win_rate') {
      // Require a minimum of 5 completed matches for Win Rate leaderboard
      filtered = filtered.filter((p) => p.matchesPlayed >= 5);
    }

    // Sort descending by target stat with tie-breaking rules
    filtered.sort((a, b) => {
      let valA = 0;
      let valB = 0;

      switch (type) {
        case 'most_wins':
          valA = a.matchesWon;
          valB = b.matchesWon;
          break;
        case 'win_rate':
          valA = this.calculateWinRate(a);
          valB = this.calculateWinRate(b);
          break;
        case 'most_items':
        case 'total_points':
          valA = a.totalCharactersPurchased;
          valB = b.totalCharactersPurchased;
          break;
        case 'most_matches':
          valA = a.matchesPlayed;
          valB = b.matchesPlayed;
          break;
      }

      if (valB !== valA) return valB - valA;
      // Secondary tie-breaker: Total Wins -> Total Matches -> Username
      if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
      return a.username.localeCompare(b.username);
    });

    return filtered.slice(0, limit).map((p, idx) => {
      let val = 0;
      let detailText = '';

      switch (type) {
        case 'most_wins':
          val = p.matchesWon;
          detailText = `${p.matchesWon} Wins (${p.matchesPlayed} Matches)`;
          break;
        case 'win_rate':
          val = this.calculateWinRate(p);
          detailText = `${val}% Win Rate (${p.matchesWon}W / ${p.matchesPlayed}M)`;
          break;
        case 'most_items':
        case 'total_points':
          val = p.totalCharactersPurchased;
          detailText = `${p.totalCharactersPurchased} Items Won`;
          break;
        case 'most_matches':
          val = p.matchesPlayed;
          detailText = `${p.matchesPlayed} Matches Played`;
          break;
      }

      return {
        rank: idx + 1,
        playerId: p.id,
        username: p.username,
        avatarText: p.avatarText,
        value: val,
        detailText,
      };
    });
  }

  public clearAllData(): void {
    this.profilesMap.clear();
    this.publicPlayerIdToIdMap.clear();
    this.usernameToIdMap.clear();
    this.completedMatches = [];
    this.matchesMap.clear();
    this.processedMatchIds.clear();
    this.playerAchievementsMap.clear();
    this.coinTransactions = [];
    this.processedCoinMatchIds.clear();
  }
}
