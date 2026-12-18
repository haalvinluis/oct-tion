import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'auth_service.dart';
import 'avatar_service.dart';
import 'socket_service.dart';

class SyncService {
  static final SyncService _instance = SyncService._internal();
  static SyncService get instance => _instance;

  SyncService._internal();

  static const String _keyOfflineQueue = 'octtion_offline_sync_queue';

  int _lastAppliedVersion = 0;
  final ValueNotifier<String?> syncStatusNotifier = ValueNotifier<String?>(null);
  final ValueNotifier<Map<String, dynamic>?> activeRoomNotifier = ValueNotifier<Map<String, dynamic>?>(null);

  /// Applies a server profile DTO if its version/updatedAt is not older than the last applied version.
  Future<void> applyProfile(Map<String, dynamic> prof) async {
    final int version = (prof['updatedAt'] as num?)?.toInt() ?? 0;
    if (version > 0 && version < _lastAppliedVersion) {
      debugPrint('[SyncService] Ignored stale profile version=$version < $_lastAppliedVersion');
      return;
    }
    if (version > _lastAppliedVersion) {
      _lastAppliedVersion = version;
    }

    if (prof['coinBalance'] is num) {
      AuthService.instance.updateCoinBalance((prof['coinBalance'] as num).toInt());
    }
    if (prof['username'] is String) {
      final uname = (prof['username'] as String).trim();
      final isGeneric = uname.isEmpty ||
          uname == 'GuestPlayer' ||
          uname.startsWith('Guest_') ||
          uname.startsWith('Player_') ||
          uname.startsWith('Bidder_');
      if (!isGeneric) {
        await AuthService.instance.setUsername(uname);
      }
    }
    if (prof['avatarData'] is String) {
      await AvatarService.instance.syncFromServerAvatar(prof['avatarData'] as String);
    }
    if (prof['isAgeVerified'] == true) {
      await AuthService.instance.applyServerAgeVerification(
        isAgeVerified: true,
        isAdult: prof['isAdult'] == true,
        playerAge: (prof['playerAge'] as num?)?.toInt(),
      );
    }

    debugPrint('[SyncService] Applied profile version=$_lastAppliedVersion');
  }

  /// Queues a mutation while offline so it can be flushed on reconnect.
  Future<void> enqueueOfflineMutation(String event, Map<String, dynamic> payload) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_keyOfflineQueue);
      final List<dynamic> queue = raw != null && raw.isNotEmpty ? jsonDecode(raw) as List<dynamic> : [];
      queue.add({'event': event, 'payload': payload, 'ts': DateTime.now().millisecondsSinceEpoch});
      await prefs.setString(_keyOfflineQueue, jsonEncode(queue));
      debugPrint('[SyncService] Queued offline mutation: $event (queue=${queue.length})');
    } catch (e) {
      debugPrint('[SyncService] Failed to queue offline mutation: $e');
    }
  }

  /// Flushes any queued offline mutations when the socket is connected.
  Future<void> flushOfflineQueue() async {
    final socket = SocketService.instance.socket;
    if (socket == null || !socket.connected) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_keyOfflineQueue);
      if (raw == null || raw.isEmpty) return;
      final List<dynamic> queue = jsonDecode(raw) as List<dynamic>;
      if (queue.isEmpty) return;

      await prefs.remove(_keyOfflineQueue);
      for (final item in queue) {
        if (item is Map) {
          final event = item['event'] as String?;
          final payload = item['payload'];
          if (event != null && payload is Map) {
            socket.emit(event, Map<String, dynamic>.from(payload));
          }
        }
      }
      debugPrint('[SyncService] Flushed ${queue.length} offline mutations');
    } catch (e) {
      debugPrint('[SyncService] Failed to flush offline queue: $e');
    }
  }

  /// Performs a full `sync_all` with the server and updates syncStatusNotifier.
  Future<bool> syncAll() async {
    try {
      await flushOfflineQueue();
      final res = await SocketService.instance.emitSyncAll();
      if (res != null && res['success'] == true) {
        if (res['profile'] is Map) {
          await applyProfile(Map<String, dynamic>.from(res['profile'] as Map));
        }
        if (res['activeRoom'] is Map) {
          activeRoomNotifier.value = Map<String, dynamic>.from(res['activeRoom'] as Map);
        } else {
          activeRoomNotifier.value = null;
        }
        final now = DateTime.now();
        final hh = now.hour.toString().padLeft(2, '0');
        final mm = now.minute.toString().padLeft(2, '0');
        syncStatusNotifier.value = 'Synced at $hh:$mm';
        return true;
      }
    } catch (e) {
      debugPrint('[SyncService] syncAll error: $e');
    }
    syncStatusNotifier.value = 'Sync failed';
    return false;
  }
}
