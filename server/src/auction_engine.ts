import { Server } from 'socket.io';
import {
  AuctionStateDTO,
  CharacterItemDTO,
  AuctionPhase,
  PlayerDTO,
  StandingsRecordDTO,
  GameMode,
} from './shared/socket_events';
import { CharacterDatabase } from './database/db';
import { ProfileManager } from './database/profile_manager';
import {
  BIDDING_ECONOMY_CONFIG,
  getMinBidIncrement,
  getStartingBid,
  getNextValidBid,
} from './config/bidding_economy';

export const MIN_BID_INCREMENT = 25;
export const ITEM_TIMER_DURATION = 15;
export { getMinBidIncrement, getStartingBid, getNextValidBid, BIDDING_ECONOMY_CONFIG };

export interface PurchasedItemRecord {
  itemName: string;
  price: number;
  powerPoints: number;
}

export interface InternalPlayer extends PlayerDTO {
  purchasedItemsDetails: PurchasedItemRecord[];
}

export class AuctionEngine {
  public roomCode: string;
  public category: string;
  public gameMode: GameMode;
  public totalItems: number;
  public phase: AuctionPhase = 'LOBBY';
  public currentItemIndex: number = 0;
  public items: CharacterItemDTO[] = [];
  public currentBid: number = 0;
  public leadingBidderId?: string;
  public leadingBidderName?: string;
  public timerSecondsRemaining: number = ITEM_TIMER_DURATION;
  public timerDuration: number = ITEM_TIMER_DURATION;
  public turnDeadline: number = 0;
  public passedPlayerIds: Set<string> = new Set();
  public players: Map<string, InternalPlayer> = new Map();
  public charactersPerPlayer: number = 4;
  public startingBudget: number = 1000;
  public totalMatchDurationSec: number = 0;
  public totalMatchSecondsRemaining: number = 0;
  public matchDeadline: number = 0;

  private io: Server;
  private timerHandle: NodeJS.Timeout | null = null;
  private isFinalizingSale: boolean = false;
  private cachedAuctionQueue: CharacterItemDTO[] = [];

  constructor(
    io: Server,
    roomCode: string,
    category: string,
    gameMode: GameMode,
    totalItems: number,
    initialPlayers: PlayerDTO[],
    timerDuration: number = ITEM_TIMER_DURATION,
    previousSequenceIds?: string[],
    charactersPerPlayer: number = 4,
    startingBudget: number = 1000,
    matchDurationMinutes?: number
  ) {
    this.io = io;
    this.roomCode = roomCode;
    this.category = category;
    this.gameMode = gameMode;
    this.totalItems = totalItems;
    this.timerDuration = timerDuration;
    this.timerSecondsRemaining = timerDuration;
    this.turnDeadline = Date.now() + timerDuration * 1000;
    this.charactersPerPlayer = charactersPerPlayer;
    this.startingBudget = startingBudget;
    this.totalMatchDurationSec =
      matchDurationMinutes && matchDurationMinutes > 0
        ? matchDurationMinutes * 60
        : Math.max(60, totalItems * timerDuration);
    this.totalMatchSecondsRemaining = this.totalMatchDurationSec;
    this.matchDeadline = Date.now() + this.totalMatchDurationSec * 1000;

    // Guarantee at least N powerful characters based on active players in room (e.g. 2 players -> at least 2; 3 players -> at least 3)
    const minPowerfulCount = Math.max(initialPlayers.length, 2);

    // Fetch unique records using server-authoritative Fisher-Yates shuffle
    const dbRecords = CharacterDatabase.getInstance().getShuffledCharacterRecords(
      category,
      totalItems,
      previousSequenceIds,
      minPowerfulCount
    );
    this.items = dbRecords.map((r) => ({
      id: r.id,
      categoryId: r.categoryId,
      displayName: r.displayName,
      name: r.displayName,
      powerPoints: r.powerPoints,
      scoringMethod: r.scoringMethod,
      provenance: r.provenance,
      isActive: r.isActive,
      basePrice: 0,
    }));

    initialPlayers.forEach((p) => {
      this.players.set(p.id, {
        ...p,
        purchasedItemsDetails: [],
      });
    });

    const seenItemNames = new Set<string>();
    this.items = this.items.filter((item) => {
      const key = (item.displayName || item.name || '').trim().toLowerCase();
      if (!key || seenItemNames.has(key)) return false;
      seenItemNames.add(key);
      return true;
    });
    this.cachedAuctionQueue = this.items.map((item) => this.toClientItem(item)!);
  }

  public get currentItem(): CharacterItemDTO | undefined {
    return this.items[this.currentItemIndex];
  }

  public toClientItem(item?: CharacterItemDTO): CharacterItemDTO | undefined {
    if (!item) return undefined;
    return {
      id: item.id,
      categoryId: item.categoryId,
      category: item.category,
      displayName: item.displayName,
      name: item.name || item.displayName,
      basePrice: item.basePrice,
      isActive: item.isActive,
    };
  }

  public get minNextBid(): number {
    if (!this.currentItem) return 0;
    if (this.currentBid <= 0) {
      return this.currentItem.basePrice > 0 ? this.currentItem.basePrice : getMinBidIncrement(0);
    }
    return getNextValidBid(this.currentBid, this.currentItem.basePrice);
  }

  public broadcastAuctionState(): void {
    const stateDTO = this.getAuctionStateDTO();
    this.io.to(this.roomCode).emit('auction_state_update', stateDTO);
  }

  public startAuction(hostSocketId: string): void {
    if (this.phase !== 'LOBBY') {
      throw new Error('Auction is already in progress.');
    }

    const host = this.players.get(hostSocketId);
    if (!host || !host.isHost) {
      throw new Error('Only the room host can start the auction.');
    }

    this.phase = 'ITEM_ANNOUNCED';
    this.currentItemIndex = 0;
    this.currentBid = 0;
    this.leadingBidderId = undefined;
    this.leadingBidderName = undefined;
    this.passedPlayerIds.clear();

    const stateDTO = this.getAuctionStateDTO();
    this.io.to(this.roomCode).emit('auction_started', { roomCode: this.roomCode, roomState: stateDTO });
    this.io.to(this.roomCode).emit('item_announced', {
      roomCode: this.roomCode,
      currentItem: this.toClientItem(this.currentItem),
      itemIndex: this.currentItemIndex + 1,
      totalItems: this.totalItems,
      roomState: stateDTO,
    });

    setTimeout(() => {
      if (this.phase === 'ITEM_ANNOUNCED') {
        this.startBiddingPhase();
      }
    }, 200);
  }

  public startBiddingPhase(): void {
    this.phase = 'BIDDING';
    this.timerSecondsRemaining = this.timerDuration;
    this.turnDeadline = Date.now() + this.timerDuration * 1000;
    this.isFinalizingSale = false;
    this.passedPlayerIds.clear();
    this.currentBid = 0;
    this.leadingBidderId = undefined;
    this.leadingBidderName = undefined;

    // Automatically mark disconnected players or players whose team is already full as passed
    for (const player of this.players.values()) {
      if (!player.isConnected || player.acquiredItems.length >= this.charactersPerPlayer) {
        this.passedPlayerIds.add(player.id);
      }
    }

    this.broadcastAuctionState();

    // Check if all eligible players are already passed or unable to bid
    this.checkAutoFinalize();

    if (this.gameMode === 'POWER_COMPARISON') {
      // In Mode A (Power Comparison), immediately compare character power after 3 seconds
      setTimeout(() => {
        if (this.phase === 'BIDDING') {
          this.finalizePowerComparison();
        }
      }, 3000);
    } else {
      // In Mode B (Auction Team Challenge), run bidding timer
      this.resetTimer();
    }
  }

  private resetTimer(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }

    this.timerSecondsRemaining = this.timerDuration;
    this.turnDeadline = Date.now() + this.timerDuration * 1000;

    this.timerHandle = setInterval(() => {
      const now = Date.now();
      const remainingMs = this.turnDeadline - now;
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      this.timerSecondsRemaining = remainingSec;

      if (this.matchDeadline > 0) {
        const matchRemainingMs = this.matchDeadline - now;
        this.totalMatchSecondsRemaining = Math.max(0, Math.ceil(matchRemainingMs / 1000));
      }

      this.broadcastAuctionState();

      if (this.matchDeadline > 0 && (this.totalMatchSecondsRemaining <= 0 || now >= this.matchDeadline)) {
        this.stopTimer();
        this.currentItemIndex = this.items.length;
        this.advanceToNextItem();
        return;
      }

      if (remainingSec <= 0 || now >= this.turnDeadline) {
        this.stopTimer();
        this.finalizeItemSale();
      }
    }, 1000);
  }

  public stopTimer(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  public placeBid(
    socketId: string,
    amount: number
  ): { success: boolean; currentBid: number; bidderId: string; bidderName: string } {
    if (!Number.isInteger(amount) || amount <= 0 || !Number.isFinite(amount)) {
      throw new Error('Invalid bid amount. Must be a positive integer.');
    }

    if (this.gameMode === 'POWER_COMPARISON') {
      throw new Error('Bidding is not active in Mode A: Character Power Comparison.');
    }

    if (this.phase !== 'BIDDING') {
      throw new Error('Bidding is not open for this item.');
    }

    const now = Date.now();
    if (this.turnDeadline <= 0 && this.timerSecondsRemaining > 0) {
      this.turnDeadline = now + this.timerSecondsRemaining * 1000;
    }
    const hasDeadlinePassed = this.turnDeadline > 0 && now >= this.turnDeadline;
    if (this.isFinalizingSale || this.timerSecondsRemaining <= 0 || hasDeadlinePassed) {
      throw new Error('Timer has expired for this item.');
    }

    const player = this.players.get(socketId);
    if (!player) {
      throw new Error('Participant not found in room.');
    }

    if (player.acquiredItems.length >= this.charactersPerPlayer) {
      throw new Error(`Your team is complete (${this.charactersPerPlayer}/${this.charactersPerPlayer} characters acquired).`);
    }

    // IPL Rule: 11-player squad = max 4 overseas (non-🇮🇳) + max 7 Indian (🇮🇳)
    if (this.category.toLowerCase() === 'ipl') {
      const currentItem = this.items[this.currentItemIndex];
      if (currentItem) {
        const isIndian = currentItem.displayName.includes('🇮🇳');
        const indianCount = player.acquiredItems.filter((name) => name.includes('🇮🇳')).length;
        const overseasCount = player.acquiredItems.length - indianCount;
        if (!isIndian && overseasCount >= 4) {
          throw new Error('IPL Rule: Max 4 overseas players allowed per squad!');
        }
        if (isIndian && indianCount >= 7) {
          throw new Error('IPL Rule: Max 7 Indian players allowed per squad (4 overseas slots remaining)!');
        }
      }
    }

    if (this.passedPlayerIds.has(socketId)) {
      throw new Error('You have passed on this item and cannot bid again.');
    }

    const requiredMin = this.minNextBid;
    if (amount < requiredMin) {
      throw new Error(`Bid amount ₹${amount} is below required minimum of ₹${requiredMin}.`);
    }

    if (player.budget < amount) {
      throw new Error(`Insufficient budget. You have ₹${player.budget} remaining.`);
    }

    this.currentBid = amount;
    this.leadingBidderId = socketId;
    this.leadingBidderName = player.name;

    this.resetTimer();

    const result = {
      success: true,
      currentBid: this.currentBid,
      bidderId: socketId,
      bidderName: player.name,
    };

    this.io.to(this.roomCode).emit('bid_accepted', {
      roomCode: this.roomCode,
      ...result,
      roomState: this.getAuctionStateDTO(),
    });

    this.checkAutoFinalize();

    return result;
  }

  public passItem(socketId: string): { success: boolean } {
    if (this.phase !== 'BIDDING') {
      throw new Error('Bidding is not open for this item.');
    }

    const player = this.players.get(socketId);
    if (!player) {
      throw new Error('Participant not found in room.');
    }

    this.passedPlayerIds.add(socketId);

    this.io.to(this.roomCode).emit('player_passed', {
      roomCode: this.roomCode,
      playerId: socketId,
      playerName: player.name,
      roomState: this.getAuctionStateDTO(),
    });

    this.checkAutoFinalize();

    return { success: true };
  }

  private checkAutoFinalize(): void {
    const activeConnectedEligible = Array.from(this.players.values()).filter(
      (p) => p.isConnected && p.acquiredItems.length < this.charactersPerPlayer
    );
    const unpassedCount = activeConnectedEligible.filter((p) => !this.passedPlayerIds.has(p.id)).length;

    if (unpassedCount === 0 || (this.leadingBidderId && unpassedCount <= 1)) {
      this.stopTimer();
      this.finalizeItemSale();
    }
  }

  /**
   * Mode A: Direct Character Power Comparison
   */
  public finalizePowerComparison(): void {
    if (this.isFinalizingSale) return;
    this.isFinalizingSale = true;
    this.stopTimer();

    const item = this.currentItem;
    if (!item) return;

    this.phase = 'SOLD';
    console.log(`[Mode A Power Comparison] Item: ${item.displayName}`);

    this.io.to(this.roomCode).emit('item_sold', {
      roomCode: this.roomCode,
      item: this.toClientItem(item),
      winnerId: 'SERVER',
      winnerName: item.displayName,
      price: 0,
      roomState: this.getAuctionStateDTO(),
    });

    setTimeout(() => {
      this.advanceToNextItem();
    }, 2500);
  }

  /**
   * Mode B: Finalize Item Sale & Deduct Budget Exactly Once
   */
  public finalizeItemSale(): void {
    if (this.isFinalizingSale) return;
    this.isFinalizingSale = true;
    this.stopTimer();
    this.timerSecondsRemaining = 0;

    const item = this.currentItem;
    if (!item) return;

    if (this.leadingBidderId && this.players.has(this.leadingBidderId)) {
      this.phase = 'SOLD';
      const winner = this.players.get(this.leadingBidderId)!;

      // Deduct budget EXACTLY ONCE
      winner.budget -= this.currentBid;
      winner.acquiredItems.push(item.displayName);
      winner.purchasedItemsDetails.push({
        itemName: item.displayName,
        price: this.currentBid,
        powerPoints: item.powerPoints ?? 0,
      });

      console.log(
        `[Item SOLD] ${item.displayName} to ${winner.name} for ₹${this.currentBid}`
      );

      this.io.to(this.roomCode).emit('item_sold', {
        roomCode: this.roomCode,
        item: this.toClientItem(item),
        winnerId: winner.id,
        winnerName: winner.name,
        price: this.currentBid,
        roomState: this.getAuctionStateDTO(),
      });

      setTimeout(() => {
        this.advanceToNextItem();
      }, 2000);
    } else {
      this.phase = 'UNSOLD';
      console.log(`[Item UNSOLD] ${item.displayName} received no bids - rotating to back of auction queue`);

      // Rotate unsold item to the end of the auction queue so it comes back around
      this.items.push(item);
      const clientItem = this.toClientItem(item);
      if (clientItem) {
        this.cachedAuctionQueue.push(clientItem);
      }
      this.totalItems = this.items.length;

      this.io.to(this.roomCode).emit('item_unsold', {
        roomCode: this.roomCode,
        item: clientItem,
        roomState: this.getAuctionStateDTO(),
      });

      // Advance immediately (1 second transition) after unanimous pass
      setTimeout(() => {
        this.advanceToNextItem();
      }, 1000);
    }
  }

  private advanceToNextItem(): void {
    this.currentItemIndex++;

    // Check if all active players have acquired their required charactersPerPlayer quota
    const activePlayers = Array.from(this.players.values()).filter((p) => p.isConnected);
    const playersNeedingItems = activePlayers.filter(
      (p) => p.acquiredItems.length < this.charactersPerPlayer
    );
    const allPlayersFull = activePlayers.length > 0 && playersNeedingItems.length === 0;

    const hasNextItem = this.currentItemIndex < this.items.length;
    const nextItem = hasNextItem ? this.items[this.currentItemIndex] : undefined;
    const minRequired = nextItem?.basePrice || MIN_BID_INCREMENT;
    const canAnyPlayerAfford = playersNeedingItems.some((p) => p.budget >= minRequired);

    if (!allPlayersFull && hasNextItem && (canAnyPlayerAfford || this.gameMode === 'POWER_COMPARISON')) {
      this.phase = 'ITEM_ANNOUNCED';
      this.currentBid = 0;
      this.leadingBidderId = undefined;
      this.leadingBidderName = undefined;
      this.passedPlayerIds.clear();

      for (const p of this.players.values()) {
        if (!p.isConnected || p.acquiredItems.length >= this.charactersPerPlayer) {
          this.passedPlayerIds.add(p.id);
        }
      }

      const stateDTO = this.getAuctionStateDTO();
      this.io.to(this.roomCode).emit('item_announced', {
        roomCode: this.roomCode,
        currentItem: this.toClientItem(this.currentItem),
        itemIndex: this.currentItemIndex + 1,
        totalItems: this.totalItems,
        roomState: stateDTO,
      });

      setTimeout(() => {
        if (this.phase === 'ITEM_ANNOUNCED') {
          this.startBiddingPhase();
        }
      }, 200);
    } else {
      this.phase = 'COMPLETED';
      this.stopTimer();

      const rankedList = this.getRankedPlayersInternal();
      const standings = this.calculateFinalStandings();

      // Check for tie using private server-side calculation (top 2 players have identical team points, items won, and budget)
      const isTie =
        rankedList.length > 1 &&
        rankedList[0].totalTeamPoints === rankedList[1].totalTeamPoints &&
        rankedList[0].player.acquiredItems.length === rankedList[1].player.acquiredItems.length &&
        rankedList[0].player.budget === rankedList[1].player.budget;

      const topStanding = standings.length > 0 ? standings[0] : undefined;
      const topPlayer = topStanding ? this.players.get(topStanding.playerId) : undefined;
      const winnerId = topPlayer?.profileId || (topStanding ? topStanding.playerId : '');
      const winnerName = topStanding ? topStanding.playerName : 'None';

      const matchRecord = {
        matchId: `match_${this.roomCode}_${Date.now()}`,
        completedAt: new Date().toISOString(),
        category: this.category,
        gameMode: this.gameMode,
        itemCount: this.totalItems,
        winnerId,
        winnerName,
        isTie,
        participants: standings.map((s, idx) => {
          const roomPlayer = this.players.get(s.playerId);
          const effectiveId = roomPlayer?.profileId || s.playerId;
          return {
            playerId: effectiveId,
            username: s.playerName,
            rank: s.rank,
            itemsWon: s.itemsWon,
            totalTeamPoints: rankedList[idx]?.totalTeamPoints,
            remainingBudget: s.remainingBudget,
            purchasedItems: s.itemsList.map((item) => ({
              itemId: item.itemName,
              itemName: item.itemName,
              price: item.price,
              powerPoints: item.powerPoints,
            })),
          };
        }),
      };

      const recordRes = ProfileManager.getInstance().recordCompletedMatch(matchRecord);

      console.log(`[Auction COMPLETED] Mode: ${this.gameMode}, Room: ${this.roomCode}, Winner: ${winnerName}`);

      this.io.to(this.roomCode).emit('auction_completed', {
        roomCode: this.roomCode,
        gameMode: this.gameMode,
        standings,
        roomState: this.getAuctionStateDTO(),
        newUnlockedAchievements: recordRes.newlyUnlocked,
        coinRewards: recordRes.coinRewards,
      });

      // Deliver individual authoritative coin balance updates to each connected player socket
      for (const [socketId, player] of this.players.entries()) {
        const effectiveId = player.profileId || socketId;
        const reward = recordRes.coinRewards[effectiveId] || recordRes.coinRewards[socketId];
        if (reward) {
          this.io.to(socketId).emit('coin_balance_update', {
            coinBalance: reward.balanceAfter,
            change: reward.amount,
            reason: reward.reason,
          });
        }
      }
    }
  }

  /**
   * Deterministic Final Standings Calculation:
   * Mode B (Auction Team Challenge):
   * 1. Total team power points sum (descending)
   * 2. Total items won (descending)
   * 3. Remaining budget (descending)
   */
  private getRankedPlayersInternal(): { player: InternalPlayer; totalTeamPoints: number }[] {
    const list = Array.from(this.players.values()).map((p) => {
      const totalTeamPoints = p.purchasedItemsDetails.reduce(
        (sum, item) => sum + item.powerPoints,
        0
      );
      return {
        player: p,
        totalTeamPoints,
      };
    });

    list.sort((a, b) => {
      // 1. Total team points sum
      const cmpPoints = b.totalTeamPoints - a.totalTeamPoints;
      if (cmpPoints !== 0) return cmpPoints;

      // 2. Items won count
      const cmpItems = b.player.acquiredItems.length - a.player.acquiredItems.length;
      if (cmpItems !== 0) return cmpItems;

      // 3. Remaining budget
      return b.player.budget - a.player.budget;
    });

    return list;
  }

  public calculateFinalStandings(): StandingsRecordDTO[] {
    const list = this.getRankedPlayersInternal();

    return list.map((item, idx) => ({
      rank: idx + 1,
      playerId: item.player.id,
      playerName: item.player.name,
      itemsWon: item.player.acquiredItems.length,
      itemsList: item.player.purchasedItemsDetails.map((d) => ({
        itemName: d.itemName,
        price: d.price,
        powerPoints: d.powerPoints,
      })),
      totalTeamPoints: item.totalTeamPoints,
      remainingBudget: item.player.budget,
      isConnected: item.player.isConnected !== false,
    }));
  }

  public updatePlayers(updatedPlayersList: PlayerDTO[]): void {
    const newPlayerMap = new Map<string, InternalPlayer>();
    const existingBySession = new Map<string, InternalPlayer>();
    for (const existingPlayer of this.players.values()) {
      if (existingPlayer.sessionToken) {
        existingBySession.set(existingPlayer.sessionToken, existingPlayer);
      }
    }

    updatedPlayersList.forEach((p) => {
      const existing =
        this.players.get(p.id) ||
        (p.sessionToken ? existingBySession.get(p.sessionToken) : undefined);

      // Migrate active auction references if the player reconnected with a new socket ID
      if (existing && existing.id !== p.id) {
        if (this.leadingBidderId === existing.id) {
          this.leadingBidderId = p.id;
        }
        if (this.passedPlayerIds.has(existing.id)) {
          this.passedPlayerIds.delete(existing.id);
          this.passedPlayerIds.add(p.id);
        }
      }

      newPlayerMap.set(p.id, {
        ...p,
        budget: existing ? existing.budget : p.budget,
        acquiredItems: existing ? existing.acquiredItems : p.acquiredItems,
        purchasedItemsDetails: existing ? existing.purchasedItemsDetails : [],
      });
    });
    this.players = newPlayerMap;
  }

  public handlePlayerDisconnect(socketId: string): void {
    const anyOtherConnected = Array.from(this.players.values()).some((p) => p.isConnected && p.id !== socketId);
    if (anyOtherConnected) {
      this.passedPlayerIds.add(socketId);
      if (this.phase === 'BIDDING') {
        this.checkAutoFinalize();
      }
    }
  }

  public getAuctionStateDTO(): AuctionStateDTO {
    return {
      roomCode: this.roomCode,
      gameMode: this.gameMode,
      phase: this.phase,
      currentItemIndex: this.currentItemIndex,
      totalItems: this.totalItems,
      currentItem: this.toClientItem(this.currentItem),
      currentBid: this.currentBid,
      minNextBid: this.minNextBid,
      leadingBidderId: this.leadingBidderId,
      leadingBidderName: this.leadingBidderName,
      timerDuration: this.timerDuration,
      turnDeadline: this.turnDeadline,
      timerSecondsRemaining: this.timerSecondsRemaining,
      passedPlayerIds: Array.from(this.passedPlayerIds),
      players: Array.from(this.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        isReady: p.isReady,
        budget: p.budget,
        acquiredItems: p.acquiredItems,
        purchasedItems: p.purchasedItemsDetails.map((item) => ({
          itemName: item.itemName,
          price: item.price,
        })),
        sessionToken: p.sessionToken,
        profileId: p.profileId,
        isConnected: p.isConnected !== false,
        winStreak: (p as any).winStreak ?? (p.profileId ? (ProfileManager.getInstance().getProfileById(p.profileId)?.winStreak ?? 0) : 0),
      })),
      auctionQueue: this.cachedAuctionQueue,
      charactersPerPlayer: this.charactersPerPlayer,
      startingBudget: this.startingBudget,
      totalMatchDurationSec: this.totalMatchDurationSec,
      totalMatchSecondsRemaining: this.totalMatchSecondsRemaining,
    };
  }

  public destroy(): void {
    this.stopTimer();
  }
}
