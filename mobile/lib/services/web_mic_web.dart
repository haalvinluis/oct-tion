import 'dart:js_interop';
import 'package:web/web.dart' as web;

web.MediaStream? _activeStream;

Future<bool> startWebMic() async {
  try {
    final constraints = web.MediaStreamConstraints(audio: true.toJS);
    _activeStream = await web.window.navigator.mediaDevices.getUserMedia(constraints).toDart;
    return _activeStream != null;
  } catch (_) {
    return false;
  }
}

Future<void> stopWebMic() async {
  try {
    if (_activeStream != null) {
      final tracks = _activeStream!.getTracks().toDart;
      for (final track in tracks) {
        track.stop();
      }
      _activeStream = null;
    }
  } catch (_) {}
}
