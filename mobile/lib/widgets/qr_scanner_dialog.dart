import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../theme/app_theme.dart';

class RoomQrDialog extends StatelessWidget {
  final String roomCode;

  const RoomQrDialog({super.key, required this.roomCode});

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppTheme.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      title: const Text(
        'Room QR Code',
        textAlign: TextAlign.center,
        style: TextStyle(fontWeight: FontWeight.bold),
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
            ),
            child: QrImageView(
              data: 'OCTTION_ROOM:$roomCode',
              version: QrVersions.auto,
              size: 210,
            ),
          ),
          const SizedBox(height: 14),
          Text(
            'Room Code: $roomCode',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w900,
              letterSpacing: 1.5,
              color: AppTheme.textPrimary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Ask friends to scan this QR code to join!',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Close'),
        ),
      ],
    );
  }
}

class RoomQrScannerScreen extends StatefulWidget {
  const RoomQrScannerScreen({super.key});

  @override
  State<RoomQrScannerScreen> createState() => _RoomQrScannerScreenState();
}

class _RoomQrScannerScreenState extends State<RoomQrScannerScreen> {
  static const MethodChannel _permChannel = MethodChannel('com.auctiongame.mobile/permissions');
  bool _handled = false;
  bool _hasPermission = false;
  bool _checkingPermission = true;

  @override
  void initState() {
    super.initState();
    _requestCamera();
  }

  Future<void> _requestCamera() async {
    try {
      final granted = await _permChannel.invokeMethod<bool>('requestCameraPermission') ?? false;
      if (mounted) {
        setState(() {
          _hasPermission = granted;
          _checkingPermission = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _hasPermission = false;
          _checkingPermission = false;
        });
      }
    }
  }

  String? _extractRoomCode(String raw) {
    final trimmed = raw.trim();
    if (trimmed.startsWith('OCTTION_ROOM:')) {
      final code = trimmed.substring('OCTTION_ROOM:'.length).trim().toUpperCase();
      if (code.length == 6) return code;
    }
    if (RegExp(r'^[A-Za-z0-9]{6}$').hasMatch(trimmed)) {
      return trimmed.toUpperCase();
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scan Room QR Code'),
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
      ),
      body: _checkingPermission
          ? const Center(child: CircularProgressIndicator())
          : !_hasPermission
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text(
                        'Camera permission is required to scan QR codes.',
                        style: TextStyle(color: Colors.white),
                      ),
                      const SizedBox(height: 12),
                      ElevatedButton(
                        onPressed: _requestCamera,
                        child: const Text('Grant Camera Permission'),
                      ),
                    ],
                  ),
                )
              : MobileScanner(
        onDetect: (capture) {
          if (_handled) return;
          for (final barcode in capture.barcodes) {
            final raw = barcode.rawValue;
            if (raw != null) {
              final code = _extractRoomCode(raw);
              if (code != null) {
                _handled = true;
                Navigator.pop(context, code);
                break;
              }
            }
          }
        },
      ),
    );
  }
}
