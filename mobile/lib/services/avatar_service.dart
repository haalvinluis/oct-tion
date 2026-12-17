import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../theme/app_theme.dart';
import 'socket_service.dart';

class DefaultAvatarItem {
  final String id;
  final String label;
  final IconData icon;
  final String symbol;
  final LinearGradient gradient;
  final Color borderColor;

  const DefaultAvatarItem({
    required this.id,
    required this.label,
    required this.icon,
    required this.symbol,
    required this.gradient,
    required this.borderColor,
  });
}

class AvatarData {
  final bool isGallery;
  final String? imagePath;
  final String defaultAvatarId;

  const AvatarData({
    this.isGallery = false,
    this.imagePath,
    this.defaultAvatarId = 'gavel',
  });

  DefaultAvatarItem get defaultItem {
    return AvatarService.defaultAvatars.firstWhere(
      (a) => a.id == defaultAvatarId,
      orElse: () => AvatarService.defaultAvatars.first,
    );
  }
}

class AvatarService {
  static final AvatarService _instance = AvatarService._internal();
  static AvatarService get instance => _instance;

  AvatarService._internal();

  static const String _keyAvatarType = 'powerbid_avatar_type';
  static const String _keyDefaultId = 'powerbid_default_avatar_id';
  static const String _keyImagePath = 'powerbid_custom_image_path';

  static const List<DefaultAvatarItem> defaultAvatars = [
    DefaultAvatarItem(
      id: 'oct_pro',
      label: 'OCT-TION PRO',
      icon: Icons.gavel_rounded,
      symbol: 'PRO',
      gradient: LinearGradient(
        colors: [Color(0xFFDC2626), Color(0xFF991B1B)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: AppTheme.champagneGold,
    ),
    DefaultAvatarItem(
      id: 'oct_master',
      label: 'OCT-TION MASTER',
      icon: Icons.gavel_rounded,
      symbol: 'MASTER',
      gradient: LinearGradient(
        colors: [Color(0xFFF59E0B), Color(0xFFB45309)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Colors.white,
    ),
    DefaultAvatarItem(
      id: 'oct_legend',
      label: 'OCT-TION LEGEND',
      icon: Icons.gavel_rounded,
      symbol: 'LEGEND',
      gradient: LinearGradient(
        colors: [Color(0xFF7C3AED), Color(0xFF4C1D95)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: AppTheme.champagneGold,
    ),
    DefaultAvatarItem(
      id: 'oct_champion',
      label: 'OCT-TION CHAMPION',
      icon: Icons.gavel_rounded,
      symbol: 'CHAMP',
      gradient: LinearGradient(
        colors: [Color(0xFF059669), Color(0xFF064E3B)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: AppTheme.champagneGold,
    ),
    DefaultAvatarItem(
      id: 'gavel',
      label: 'Power Gavel',
      icon: Icons.gavel_rounded,
      symbol: '🔨',
      gradient: LinearGradient(
        colors: [Color(0xFF356DFF), Color(0xFF713CFF)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: AppTheme.blueAccent,
    ),
    DefaultAvatarItem(
      id: 'crown',
      label: 'Golden Crown',
      icon: Icons.workspace_premium_rounded,
      symbol: '👑',
      gradient: LinearGradient(
        colors: [Color(0xFFF5C451), Color(0xFFD97706)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: AppTheme.goldHighlight,
    ),
    DefaultAvatarItem(
      id: 'flame',
      label: 'Blazing Flame',
      icon: Icons.local_fire_department_rounded,
      symbol: '🔥',
      gradient: LinearGradient(
        colors: [Color(0xFFFF5722), Color(0xFFDC2626)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Color(0xFFFF5722),
    ),
    DefaultAvatarItem(
      id: 'trophy',
      label: 'Champion Trophy',
      icon: Icons.emoji_events_rounded,
      symbol: '🏆',
      gradient: LinearGradient(
        colors: [Color(0xFF10B981), Color(0xFF047857)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Color(0xFF10B981),
    ),
    DefaultAvatarItem(
      id: 'controller',
      label: 'Pro Gamer',
      icon: Icons.sports_esports_rounded,
      symbol: '🎮',
      gradient: LinearGradient(
        colors: [Color(0xFF06B6D4), Color(0xFF2563EB)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Color(0xFF06B6D4),
    ),
    DefaultAvatarItem(
      id: 'shield',
      label: 'Guardian Shield',
      icon: Icons.shield_rounded,
      symbol: '🛡️',
      gradient: LinearGradient(
        colors: [Color(0xFF8B5CF6), Color(0xFF6D28D9)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Color(0xFF8B5CF6),
    ),
    DefaultAvatarItem(
      id: 'diamond',
      label: 'Diamond Elite',
      icon: Icons.diamond_rounded,
      symbol: '💎',
      gradient: LinearGradient(
        colors: [Color(0xFF38BDF8), Color(0xFF0284C7)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Color(0xFF38BDF8),
    ),
    DefaultAvatarItem(
      id: 'rocket',
      label: 'Cosmic Bidder',
      icon: Icons.rocket_launch_rounded,
      symbol: '🚀',
      gradient: LinearGradient(
        colors: [Color(0xFFEC4899), Color(0xFF9333EA)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderColor: Color(0xFFEC4899),
    ),
  ];

  final ValueNotifier<AvatarData> avatarNotifier = ValueNotifier<AvatarData>(
    const AvatarData(defaultAvatarId: 'gavel'),
  );

  final ImagePicker _picker = ImagePicker();
  bool _isProcessing = false;
  bool get isProcessing => _isProcessing;

  /// Loads saved avatar configuration from SharedPreferences.
  Future<void> init() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final type = prefs.getString(_keyAvatarType) ?? 'default';
      final defaultId = prefs.getString(_keyDefaultId) ?? 'gavel';
      final imagePath = prefs.getString(_keyImagePath);

      if (type == 'gallery' && imagePath != null && imagePath.isNotEmpty) {
        if (kIsWeb || imagePath.startsWith('data:image/')) {
          avatarNotifier.value = AvatarData(
            isGallery: true,
            imagePath: imagePath,
            defaultAvatarId: defaultId,
          );
          return;
        }
        final file = File(imagePath);
        if (await file.exists()) {
          avatarNotifier.value = AvatarData(
            isGallery: true,
            imagePath: imagePath,
            defaultAvatarId: defaultId,
          );
          return;
        }
      }

      // Fallback or default
      avatarNotifier.value = AvatarData(
        isGallery: false,
        imagePath: null,
        defaultAvatarId: defaultId,
      );
    } catch (e) {
      debugPrint('[AvatarService] Error loading avatar: $e');
      avatarNotifier.value = const AvatarData(defaultAvatarId: 'gavel');
    }
  }

  /// Sets one of the built-in default avatars.
  Future<void> selectDefaultAvatar(String avatarId, {String? username}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyAvatarType, 'default');
      await prefs.setString(_keyDefaultId, avatarId);

      final item = defaultAvatars.firstWhere(
        (a) => a.id == avatarId,
        orElse: () => defaultAvatars.first,
      );

      avatarNotifier.value = AvatarData(
        isGallery: false,
        imagePath: null,
        defaultAvatarId: avatarId,
      );

      // Sync avatar symbol to backend profile if username is available
      if (username != null && username.isNotEmpty) {
        SocketService.instance.updateUsername(username, avatarText: item.symbol);
      }
      SocketService.instance.socket?.emit('update_avatar', {'avatarData': 'default:$avatarId'});
    } catch (e) {
      debugPrint('[AvatarService] Failed to set default avatar: $e');
    }
  }

  Future<void> syncFromServerAvatar(String? avatarData) async {
    if (avatarData == null || avatarData.isEmpty) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      if (avatarData.startsWith('default:')) {
        final avatarId = avatarData.substring('default:'.length);
        await prefs.setString(_keyAvatarType, 'default');
        await prefs.setString(_keyDefaultId, avatarId);
        avatarNotifier.value = AvatarData(
          isGallery: false,
          imagePath: null,
          defaultAvatarId: avatarId,
        );
      } else if (avatarData.startsWith('data:image/')) {
        await prefs.setString(_keyAvatarType, 'gallery');
        await prefs.setString(_keyImagePath, avatarData);
        avatarNotifier.value = AvatarData(
          isGallery: true,
          imagePath: avatarData,
          defaultAvatarId: avatarNotifier.value.defaultAvatarId,
        );
      }
    } catch (e) {
      debugPrint('[AvatarService] Failed to sync avatar from server: $e');
    }
  }

  /// Prompts user to pick a photo from device gallery or camera.
  Future<bool> pickAndSetGalleryPhoto({
    String? username,
    ImageSource source = ImageSource.gallery,
  }) async {
    if (_isProcessing) return false;
    _isProcessing = true;

    try {
      final XFile? pickedFile = await _picker.pickImage(
        source: source,
        maxWidth: 256,
        maxHeight: 256,
        imageQuality: 70,
      );

      if (pickedFile == null) {
        _isProcessing = false;
        return false; // User cancelled
      }

      // Read raw bytes from XFile to avoid scoped-storage or virtual URI file copy issues on Android
      var bytes = await pickedFile.readAsBytes();
      if (bytes.isEmpty) {
        _isProcessing = false;
        return false;
      }

      // Compress/downscale if image is larger than 180 KB
      String mimeType = 'image/jpeg';
      if (bytes.length > 180 * 1024) {
        final compressed = await _compressImageBytes(bytes);
        if (compressed != null && compressed.isNotEmpty) {
          bytes = compressed;
          mimeType = 'image/png';
        }
      }

      final dataUrl = 'data:$mimeType;base64,${base64Encode(bytes)}';

      if (kIsWeb) {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(_keyAvatarType, 'gallery');
        await prefs.setString(_keyImagePath, dataUrl);
        PaintingBinding.instance.imageCache.clear();
        PaintingBinding.instance.imageCache.clearLiveImages();
        avatarNotifier.value = AvatarData(
          isGallery: true,
          imagePath: dataUrl,
          defaultAvatarId: avatarNotifier.value.defaultAvatarId,
        );
        SocketService.instance.socket?.emit('update_avatar', {'avatarData': dataUrl});
        _isProcessing = false;
        return true;
      }

      // Save to persistent application documents directory with unique timestamp
      final docsDir = await getApplicationDocumentsDirectory();
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      final targetPath = '${docsDir.path}/octtion_avatar_$timestamp.jpg';
      final savedFile = File(targetPath);
      await savedFile.writeAsBytes(bytes, flush: true);

      final prefs = await SharedPreferences.getInstance();
      final oldPath = prefs.getString(_keyImagePath);
      await prefs.setString(_keyAvatarType, 'gallery');
      await prefs.setString(_keyImagePath, savedFile.path);

      // Clean up previous image file if it exists and has different path
      if (oldPath != null && oldPath.isNotEmpty && oldPath != savedFile.path) {
        try {
          final oldFile = File(oldPath);
          if (await oldFile.exists()) {
            await oldFile.delete();
          }
        } catch (_) {}
      }

      // Clear Flutter's memory imageCache so the updated image is instantly visible
      PaintingBinding.instance.imageCache.clear();
      PaintingBinding.instance.imageCache.clearLiveImages();

      avatarNotifier.value = AvatarData(
        isGallery: true,
        imagePath: savedFile.path,
        defaultAvatarId: avatarNotifier.value.defaultAvatarId,
      );

      // Sync avatar symbol and image data to backend
      if (username != null && username.isNotEmpty) {
        SocketService.instance.updateUsername(username, avatarText: '📷');
      }
      SocketService.instance.socket?.emit('update_avatar', {'avatarData': dataUrl});

      _isProcessing = false;
      return true;
    } catch (e, stack) {
      debugPrint('[AvatarService] Error picking image: $e\n$stack');
      _isProcessing = false;
      return false;
    }
  }

  /// Downscales an image using Flutter's codec so large uploads stay compact for DB storage.
  Future<Uint8List?> _compressImageBytes(Uint8List bytes) async {
    for (final targetWidth in [200, 140, 96]) {
      try {
        final codec = await ui.instantiateImageCodec(bytes, targetWidth: targetWidth);
        final frame = await codec.getNextFrame();
        final byteData = await frame.image.toByteData(format: ui.ImageByteFormat.png);
        frame.image.dispose();
        codec.dispose();
        if (byteData != null) {
          final result = byteData.buffer.asUint8List();
          if (result.length <= 250 * 1024 || targetWidth == 96) {
            return result;
          }
        }
      } catch (e) {
        debugPrint('[AvatarService] Compression at width $targetWidth failed: $e');
        break;
      }
    }
    return null;
  }
}
