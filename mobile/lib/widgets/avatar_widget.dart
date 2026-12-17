import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../services/avatar_service.dart';

class AvatarWidget extends StatelessWidget {
  final double radius;
  final bool isEditable;
  final VoidCallback? onEditPressed;
  final AvatarData? overrideData;

  const AvatarWidget({
    super.key,
    this.radius = 32,
    this.isEditable = false,
    this.onEditPressed,
    this.overrideData,
  });

  @override
  Widget build(BuildContext context) {
    if (overrideData != null) {
      return _buildAvatar(context, overrideData!);
    }

    return ValueListenableBuilder<AvatarData>(
      valueListenable: AvatarService.instance.avatarNotifier,
      builder: (context, avatarData, _) {
        return _buildAvatar(context, avatarData);
      },
    );
  }

  Widget _buildAvatar(BuildContext context, AvatarData avatarData) {
    final double diameter = radius * 2;
    final defaultItem = avatarData.defaultItem;

    Widget avatarContent;

    if (avatarData.isGallery && avatarData.imagePath != null) {
      if (kIsWeb) {
        avatarContent = ClipRRect(
          borderRadius: BorderRadius.circular(radius),
          child: Image.network(
            avatarData.imagePath!,
            key: ValueKey(avatarData.imagePath),
            width: diameter,
            height: diameter,
            fit: BoxFit.cover,
            errorBuilder: (context, error, stackTrace) => _buildFallback(defaultItem),
          ),
        );
      } else {
        final file = File(avatarData.imagePath!);
        if (file.existsSync()) {
          avatarContent = ClipRRect(
            borderRadius: BorderRadius.circular(radius),
            child: Image.file(
              file,
              key: ValueKey(avatarData.imagePath),
            width: diameter,
            height: diameter,
            fit: BoxFit.cover,
            errorBuilder: (context, error, stackTrace) => _buildFallback(defaultItem),
          ),
        );
      } else {
        avatarContent = _buildFallback(defaultItem);
      }
      }
    } else {
      avatarContent = _buildFallback(defaultItem);
    }

    if (!isEditable) {
      return Container(
        width: diameter,
        height: diameter,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(
            color: avatarData.isGallery ? AppTheme.goldHighlight : defaultItem.borderColor,
            width: 2.0,
          ),
          boxShadow: [
            BoxShadow(
              color: (avatarData.isGallery ? AppTheme.goldHighlight : defaultItem.borderColor)
                  .withValues(alpha: 0.35),
              blurRadius: 10,
              spreadRadius: 1,
            ),
          ],
        ),
        child: ClipOval(child: avatarContent),
      );
    }

    return Stack(
      clipBehavior: Clip.none,
      children: [
        GestureDetector(
          onTap: onEditPressed,
          child: Container(
            width: diameter,
            height: diameter,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: avatarData.isGallery ? AppTheme.goldHighlight : defaultItem.borderColor,
                width: 2.5,
              ),
              boxShadow: [
                BoxShadow(
                  color: (avatarData.isGallery ? AppTheme.goldHighlight : defaultItem.borderColor)
                      .withValues(alpha: 0.4),
                  blurRadius: 14,
                  spreadRadius: 2,
                ),
              ],
            ),
            child: ClipOval(child: avatarContent),
          ),
        ),

        // Camera / Edit Badge
        Positioned(
          bottom: 0,
          right: 0,
          child: GestureDetector(
            onTap: onEditPressed,
            child: Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: AppTheme.primaryGradient,
                border: Border.all(color: AppTheme.pureWhite, width: 2),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.5),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: const Icon(
                Icons.camera_alt_rounded,
                color: Colors.white,
                size: 14,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildFallback(DefaultAvatarItem item) {
    final isOctGift = item.id.startsWith('oct_');
    return Container(
      decoration: BoxDecoration(
        gradient: item.gradient,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: isOctGift
            ? Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    item.icon,
                    size: radius * 0.72,
                    color: Colors.white,
                  ),
                  const SizedBox(height: 1),
                  Container(
                    padding: EdgeInsets.symmetric(horizontal: radius * 0.18, vertical: 1),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.45),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      item.symbol,
                      style: TextStyle(
                        color: const Color(0xFFFDE047),
                        fontSize: (radius * 0.28).clamp(7.0, 12.0),
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ),
                ],
              )
            : Icon(
                item.icon,
                size: radius * 1.0,
                color: Colors.white,
              ),
      ),
    );
  }
}

/// Opens an Instagram/WhatsApp-style full-screen profile photo preview dialog.
void showAvatarPreviewDialog(
  BuildContext context, {
  String? avatarData,
  required String playerName,
}) {
  Widget content;
  if (avatarData != null && avatarData.startsWith('data:image/')) {
    content = Image.network(
      avatarData,
      fit: BoxFit.contain,
      errorBuilder: (_, __, ___) => _buildInitialFallback(playerName),
    );
  } else if (avatarData != null && avatarData.startsWith('default:')) {
    final id = avatarData.substring('default:'.length);
    final item = AvatarService.defaultAvatars.firstWhere(
      (a) => a.id == id,
      orElse: () => AvatarService.defaultAvatars.first,
    );
    content = Container(
      width: 240,
      height: 240,
      decoration: BoxDecoration(shape: BoxShape.circle, gradient: item.gradient),
      child: Center(
        child: Text(
          item.symbol,
          style: TextStyle(
            fontSize: item.symbol.length > 2 ? 52 : 96,
            fontWeight: FontWeight.w900,
            color: Colors.white,
          ),
        ),
      ),
    );
  } else {
    content = _buildInitialFallback(playerName);
  }

  showDialog(
    context: context,
    barrierColor: Colors.black.withValues(alpha: 0.9),
    builder: (ctx) => Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(16),
      child: Stack(
        alignment: Alignment.center,
        children: [
          GestureDetector(
            onTap: () => Navigator.of(ctx).pop(),
            child: InteractiveViewer(
              minScale: 0.8,
              maxScale: 4.0,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: content,
              ),
            ),
          ),
          Positioned(
            top: 8,
            left: 12,
            right: 48,
            child: Text(
              playerName,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
              overflow: TextOverflow.ellipsis,
            ),
          ),
          Positioned(
            top: 0,
            right: 0,
            child: IconButton(
              icon: const Icon(Icons.close, color: Colors.white, size: 28),
              onPressed: () => Navigator.of(ctx).pop(),
            ),
          ),
        ],
      ),
    ),
  );
}

Widget _buildInitialFallback(String playerName) {
  return Container(
    width: 240,
    height: 240,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: AppTheme.primary.withValues(alpha: 0.25),
    ),
    child: Center(
      child: Text(
        playerName.isNotEmpty ? playerName[0].toUpperCase() : '?',
        style: TextStyle(
          fontSize: 96,
          fontWeight: FontWeight.bold,
          color: AppTheme.primary,
        ),
      ),
    ),
  );
}
