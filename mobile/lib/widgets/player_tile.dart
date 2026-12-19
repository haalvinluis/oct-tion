import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import 'avatar_widget.dart';
import '../services/socket_service.dart';
import '../models/player_model.dart';
import '../services/socket_service.dart';

class PlayerTile extends StatelessWidget {
  final PlayerModel? player;
  final int slotIndex;
  final String? name;
  final bool? isHost;
  final bool? isMe;
  final bool? isMuted;
  final bool? isSpeaking;
  final bool canModerate;
  final int? winStreak;
  final VoidCallback? onMicToggle;

  const PlayerTile({
    super.key,
    this.player,
    this.slotIndex = 0,
    this.name,
    this.isHost,
    this.isMe,
    this.isMuted,
    this.isSpeaking,
    this.canModerate = false,
    this.winStreak,
    this.onMicToggle,
  });

  @override
  Widget build(BuildContext context) {
    final effectiveName = name ?? player?.name;
    final effectiveHost = isHost ?? player?.isHost ?? false;
    final effectiveMe = isMe ?? false;
    final isEmpty = effectiveName == null;
    final muted = isMuted ?? true;
    final speaking = isSpeaking ?? false;

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: isEmpty ? AppTheme.surface.withValues(alpha: 0.5) : AppTheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: speaking
              ? const Color(0xFFEF4444)
              : (isEmpty
                  ? AppTheme.surfaceLight.withValues(alpha: 0.5)
                  : (effectiveHost ? AppTheme.primary : AppTheme.surfaceLight)),
          width: speaking ? 2.0 : (effectiveHost ? 1.5 : 1.0),
        ),
        boxShadow: speaking
            ? [
                BoxShadow(
                  color: const Color(0xFFEF4444).withValues(alpha: 0.35),
                  blurRadius: 8,
                  spreadRadius: 1,
                ),
              ]
            : null,
      ),
      child: Row(
        children: [
          // Player Avatar with pulsing red glow when speaking
          Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: speaking ? const Color(0xFFEF4444) : Colors.transparent,
                    width: speaking ? 2.5 : 0.0,
                  ),
                  boxShadow: speaking
                      ? [
                          BoxShadow(
                            color: const Color(0xFFEF4444).withValues(alpha: 0.6),
                            blurRadius: 10,
                            spreadRadius: 2,
                          ),
                        ]
                      : null,
                ),
                child: (!isEmpty && isMe == true)
                    ? const AvatarWidget(radius: 18)
                    : (!isEmpty
                        ? FutureBuilder<Map<String, dynamic>?>(
                            future: SocketService.instance.getOtherPlayerProfile(username: name),
                            builder: (context, snap) {
                              final avData = snap.data?['avatarData'] as String?;
                              if (avData != null && avData.startsWith('data:image/')) {
                                return CircleAvatar(
                                  radius: 18,
                                  backgroundImage: NetworkImage(avData),
                                );
                              }
                              return CircleAvatar(
                                radius: 18,
                                backgroundColor: AppTheme.primary.withValues(alpha: 0.2),
                                child: Text(
                                  (name?.isNotEmpty == true) ? name![0].toUpperCase() : '?',
                                  style: TextStyle(
                                    color: AppTheme.primary,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 15,
                                  ),
                                ),
                              );
                            },
                          )
                        : CircleAvatar(
                            radius: 18,
                            backgroundColor: AppTheme.surfaceLight,
                            child: Icon(
                              Icons.person_outline,
                              color: AppTheme.textSecondary,
                              size: 20,
                            ),
                          )),
              ),
              if (speaking)
                Positioned(
                  right: -2,
                  bottom: -2,
                  child: Container(
                    padding: const EdgeInsets.all(2.5),
                    decoration: const BoxDecoration(
                      color: Color(0xFFEF4444),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.mic_rounded, size: 10, color: Colors.white),
                  ),
                ),
            ],
          ),
          const SizedBox(width: 10),

          // Player Name & Badges Column (Spans available width, never vertically wraps characters)
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                // Line 1: User name + Speaking audio wave badge
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(
                      child: Text(
                        isEmpty
                            ? 'Slot #${slotIndex + 1} (Waiting...)'
                            : '$effectiveName${effectiveMe ? ' (You)' : ''}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        softWrap: false,
                        style: TextStyle(
                          color: isEmpty ? AppTheme.textSecondary : AppTheme.textPrimary,
                          fontWeight: isEmpty ? FontWeight.normal : FontWeight.w600,
                          fontSize: 14,
                        ),
                      ),
                    ),
                    if (speaking) ...[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                        decoration: BoxDecoration(
                          color: const Color(0xFFEF4444).withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: const Color(0xFFEF4444), width: 1.2),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.graphic_eq_rounded, size: 11, color: Color(0xFFEF4444)),
                            SizedBox(width: 3),
                            Text(
                              'SPEAKING',
                              style: TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFFEF4444),
                                letterSpacing: 0.4,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 3),

                // Line 2: HOST chip and Win Streak chip below the name (Keeps name horizontal)
                if (!isEmpty)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (effectiveHost) ...[
                        Container(
                          margin: const EdgeInsets.only(right: 6),
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
                          decoration: BoxDecoration(
                            color: AppTheme.primary.withValues(alpha: 0.2),
                            borderRadius: BorderRadius.circular(4),
                            border: Border.all(color: AppTheme.primary, width: 1),
                          ),
                          child: const Text(
                            'HOST',
                            style: TextStyle(
                              color: AppTheme.primary,
                              fontSize: 9,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ],
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                        decoration: BoxDecoration(
                          color: (winStreak ?? player?.winStreak ?? 0) > 0
                              ? const Color(0xFFF97316).withValues(alpha: 0.25)
                              : AppTheme.surfaceLight.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(
                            color: (winStreak ?? player?.winStreak ?? 0) > 0
                                ? const Color(0xFFF97316)
                                : AppTheme.surfaceLight,
                            width: 0.8,
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text('🔥', style: TextStyle(fontSize: 9)),
                            const SizedBox(width: 2),
                            Text(
                              '${winStreak ?? player?.winStreak ?? 0}',
                              style: TextStyle(
                                color: (winStreak ?? player?.winStreak ?? 0) > 0
                                    ? const Color(0xFFF97316)
                                    : AppTheme.textSecondary,
                                fontSize: 9,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (speaking) ...[
                        const SizedBox(width: 6),
                        const Text(
                          '🎙️ Live Audio',
                          style: TextStyle(
                            fontSize: 9,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFFEF4444),
                          ),
                        ),
                      ],
                    ],
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),

          if (!isEmpty) ...[
            // Microphone Moderation (Host controls player one-by-one)
            if (canModerate && onMicToggle != null)
              IconButton(
                icon: Icon(
                  muted ? Icons.mic_off_rounded : Icons.mic_rounded,
                  color: muted ? Colors.redAccent : Colors.greenAccent,
                  size: 20,
                ),
                tooltip: muted ? 'Host: Unmute Player' : 'Host: Mute Player',
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                onPressed: onMicToggle,
              )
            // Self Mic Toggle (for current user in lobby)
            else if (effectiveMe && onMicToggle != null)
              GestureDetector(
                onTap: onMicToggle,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: muted
                        ? AppTheme.cardBackground
                        : Colors.green.shade900.withValues(alpha: 0.3),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: muted ? AppTheme.surfaceBorder : Colors.greenAccent,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        muted ? Icons.mic_off_rounded : Icons.mic_rounded,
                        size: 14,
                        color: muted ? AppTheme.mutedText : Colors.greenAccent,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        muted ? 'Muted' : 'Mic Live',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: muted ? AppTheme.mutedText : Colors.greenAccent,
                        ),
                      ),
                    ],
                  ),
                ),
              )
            // Non-host viewing other players: mic indicator
            else if (!effectiveMe) ...[
              Padding(
                padding: const EdgeInsets.only(right: 4),
                child: Icon(
                  speaking
                      ? Icons.graphic_eq_rounded
                      : (muted ? Icons.mic_off_rounded : Icons.mic_rounded),
                  color: speaking
                      ? Colors.greenAccent
                      : (muted ? AppTheme.mutedText.withValues(alpha: 0.5) : Colors.greenAccent),
                  size: 18,
                ),
              ),
              IconButton(
                icon: const Icon(
                  Icons.person_add_alt_1_rounded,
                  color: AppTheme.accent,
                  size: 20,
                ),
                tooltip: 'Add Friend',
                padding: const EdgeInsets.symmetric(horizontal: 4),
                constraints: const BoxConstraints(),
                onPressed: () async {
                  try {
                    final p = player;
                    final displayName = p?.name ?? name ?? 'Player';
                    final targetId = (p?.publicPlayerId != null && p!.publicPlayerId!.isNotEmpty)
                        ? p.publicPlayerId!
                        : ((p?.profileId != null && p!.profileId!.isNotEmpty)
                            ? p.profileId!
                            : displayName);
                    final res = await SocketService.instance.sendFriendRequest(targetId);
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          behavior: SnackBarBehavior.floating,
                          backgroundColor: res['success'] == true ? const Color(0xFF1E172E) : Colors.redAccent,
                          content: Text(
                            res['success'] == true
                                ? 'Friend request sent to $displayName!'
                                : (res['error'] ?? 'Could not send friend request.'),
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                          ),
                          duration: const Duration(seconds: 2),
                        ),
                      );
                    }
                  } catch (e) {
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text('Error: $e'),
                          backgroundColor: Colors.redAccent,
                        ),
                      );
                    }
                  }
                },
              ),
            ],

            if (player?.isReady == true && !effectiveHost)
              const Padding(
                padding: EdgeInsets.only(left: 6),
                child: Icon(
                  Icons.check_circle,
                  color: AppTheme.success,
                  size: 18,
                ),
              ),
          ],
        ],
      ),
    );
  }
}
