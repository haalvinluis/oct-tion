import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../models/auction_state_model.dart';
import '../services/socket_service.dart';
import '../services/auth_service.dart';
import '../utils/platform_helper.dart';
import '../widgets/custom_button.dart';
import '../widgets/item_name_flag.dart';
import 'home_screen.dart';
import 'lobby_screen.dart';

class ResultsScreen extends StatefulWidget {
  final String categoryName;
  final List<StandingsRecordModel> standings;

  const ResultsScreen({
    super.key,
    required this.categoryName,
    required this.standings,
  });

  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  @override
  void initState() {
    super.initState();
    // Phase 2: Results screen MUST restore and enforce portrait orientation
    PlatformHelper.forcePortrait();
  }

  @override
  Widget build(BuildContext context) {
    final winner = widget.standings.isNotEmpty
        ? widget.standings.first
        : const StandingsRecordModel(
            rank: 1,
            playerId: '',
            playerName: 'No Winner',
            itemsWon: 0,
            totalTeamPoints: 0,
            itemsList: [],
            remainingBudget: 1000,
          );

    return Scaffold(
      appBar: AppBar(
        title: const Text('Match Auction Results'),
        automaticallyImplyLeading: false,
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Victory Banner Card
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppTheme.surface,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppTheme.warning, width: 1.5),
                  boxShadow: [
                    BoxShadow(
                      color: AppTheme.warning.withValues(alpha: 0.15),
                      blurRadius: 20,
                      spreadRadius: 2,
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.emoji_events_rounded,
                      size: 48,
                      color: AppTheme.warning,
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'MATCH WINNER',
                            style: TextStyle(
                              color: AppTheme.warning,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 1.0,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            winner.playerName,
                            style: TextStyle(
                              color: AppTheme.textPrimary,
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          Text(
                            '${winner.totalTeamPoints} Total Team Points • ${winner.itemsWon} Items • ₹${winner.remainingBudget} Budget Left',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: AppTheme.textSecondary,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // Match Status Banner (High Contrast Dark Card)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: BoxDecoration(
                  color: const Color(0xFF1B1626),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: const Color(0xFFF59E0B), width: 1.2),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF59E0B).withValues(alpha: 0.2),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.stars_rounded, color: Color(0xFFFBBF24), size: 22),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'AUCTION MATCH COMPLETED',
                            style: TextStyle(
                              color: Color(0xFFFBBF24),
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 0.8,
                            ),
                          ),
                          const Text(
                            'Final Standings & Rosters',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              Text(
                'FINAL MATCH STANDINGS',
                style: TextStyle(
                  color: AppTheme.textPrimary,
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.0,
                ),
              ),
              const SizedBox(height: 12),

              // Ranking Standings List
              Expanded(
                child: ListView.builder(
                  itemCount: widget.standings.length,
                  itemBuilder: (context, index) {
                    final p = widget.standings[index];
                    final rank = p.rank;

                    return Container(
                      margin: const EdgeInsets.symmetric(vertical: 6),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppTheme.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: rank == 1 ? AppTheme.warning : AppTheme.surfaceLight,
                          width: rank == 1 ? 1.5 : 1.0,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Row(
                                  children: [
                                    CircleAvatar(
                                      radius: 14,
                                      backgroundColor: rank == 1
                                          ? AppTheme.warning
                                          : AppTheme.surfaceLight,
                                      child: Text(
                                        '#$rank',
                                        style: TextStyle(
                                          color: rank == 1 ? Colors.black : AppTheme.textPrimary,
                                          fontSize: 12,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Flexible(
                                            child: Text(
                                              p.playerName,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: TextStyle(
                                                color: AppTheme.textPrimary,
                                                fontSize: 16,
                                                fontWeight: FontWeight.bold,
                                              ),
                                            ),
                                          ),
                                          if (!p.isConnected) ...[
                                            const SizedBox(width: 6),
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                                              decoration: BoxDecoration(
                                                color: Colors.redAccent.withValues(alpha: 0.2),
                                                borderRadius: BorderRadius.circular(4),
                                                border: Border.all(color: Colors.redAccent, width: 0.8),
                                              ),
                                              child: const Text(
                                                'LEFT',
                                                style: TextStyle(
                                                  color: Colors.redAccent,
                                                  fontSize: 9,
                                                  fontWeight: FontWeight.bold,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              Row(
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEF4444),
                                      borderRadius: BorderRadius.circular(8),
                                      boxShadow: [
                                        BoxShadow(
                                          color: const Color(0xFFEF4444).withValues(alpha: 0.35),
                                          blurRadius: 4,
                                          offset: const Offset(0, 1),
                                        ),
                                      ],
                                    ),
                                    child: Text(
                                      '${p.totalTeamPoints} PTS',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w900,
                                        fontSize: 12,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    '₹${p.remainingBudget}',
                                    style: const TextStyle(
                                      color: Color(0xFF059669),
                                      fontWeight: FontWeight.w900,
                                      fontSize: 13,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          // Acquired Items Badges
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: p.itemsList.isEmpty
                                ? [
                                    Text(
                                      'No items purchased',
                                      style: TextStyle(
                                        color: AppTheme.textSecondary,
                                        fontSize: 12,
                                        fontStyle: FontStyle.italic,
                                      ),
                                    )
                                  ]
                                : p.itemsList.map((item) {
                                    final itemName = item['itemName'] ?? item['displayName'] ?? 'Item';
                                    final price = item['price'] ?? 0;
                                    final powerPoints = item['powerPoints'];

                                    return Container(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 10, vertical: 5),
                                      decoration: BoxDecoration(
                                        color: AppTheme.surfaceLight,
                                        borderRadius: BorderRadius.circular(8),
                                        border: Border.all(
                                            color: AppTheme.primary.withValues(alpha: 0.3)),
                                      ),
                                      child: Builder(builder: (context) {
                                        final parts = ItemNameWithFlag.parse(itemName);
                                        return Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Flexible(
                                              child: Text(
                                                parts.baseName,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(
                                                  color: AppTheme.textPrimary,
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                            ),
                                            if (parts.flag != null) ...[
                                              const SizedBox(width: 3),
                                              Text(
                                                parts.flag!,
                                                style: const TextStyle(
                                                  fontSize: 9,
                                                  height: 1.0,
                                                ),
                                              ),
                                            ],
                                            Text(
                                              ' • ₹$price',
                                              style: TextStyle(
                                                color: AppTheme.textPrimary.withValues(alpha: 0.8),
                                                fontSize: 12,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                            if (powerPoints != null) ...[
                                              const SizedBox(width: 6),
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                                decoration: BoxDecoration(
                                                  color: const Color(0xFF1E293B),
                                                  borderRadius: BorderRadius.circular(6),
                                                  border: Border.all(color: const Color(0xFFF59E0B), width: 1.0),
                                                ),
                                                child: Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    const Icon(Icons.bolt_rounded, size: 12, color: Color(0xFFFBBF24)),
                                                    const SizedBox(width: 2),
                                                    Text(
                                                      '$powerPoints pts',
                                                      style: const TextStyle(
                                                        color: Color(0xFFFBBF24),
                                                        fontSize: 11,
                                                        fontWeight: FontWeight.w900,
                                                        letterSpacing: 0.3,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ],
                                        );
                                      }),
                                    );
                                  }).toList(),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),

              // Back to Lobby Button (continue playing in same room)
              if (SocketService.instance.currentRoomCode != null) ...[
                CustomButton(
                  label: 'Back to Lobby (${SocketService.instance.currentRoomCode})',
                  icon: Icons.replay_rounded,
                  type: ButtonType.secondary,
                  onPressed: () {
                    final roomCode = SocketService.instance.currentRoomCode;
                    final room = SocketService.instance.currentRoomNotifier.value;
                    if (roomCode == null || roomCode.isEmpty) {
                      Navigator.pop(context);
                      return;
                    }
                    final mySocketId = SocketService.instance.socketId;
                    final isHost = room != null &&
                        ((mySocketId != null && room.hostId == mySocketId) ||
                            room.players.any((p) => p.isHost && mySocketId != null && p.id == mySocketId));
                    SocketService.instance.auctionStateNotifier.value = null;
                    Navigator.pushAndRemoveUntil(
                      context,
                      MaterialPageRoute(
                        builder: (_) => LobbyScreen(
                          roomCode: roomCode,
                          category: room?.category ?? widget.categoryName,
                          topic: room?.topic ?? '',
                          itemCount: 10,
                          maxPlayers: room?.maxPlayers ?? 4,
                          username: AuthService.instance.currentUsername ?? 'Player',
                          isHost: isHost,
                        ),
                      ),
                      (route) => route.isFirst,
                    );
                  },
                ),
                const SizedBox(height: 10),
              ],

              // Return Home Button
              CustomButton(
                label: 'Return to Home',
                icon: Icons.home_rounded,
                type: ButtonType.primary,
                onPressed: () {
                  SocketService.instance.leaveRoom();
                  Navigator.pushAndRemoveUntil(
                    context,
                    MaterialPageRoute(builder: (_) => const HomeScreen()),
                    (route) => false,
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}
