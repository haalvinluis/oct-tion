import 'package:flutter/material.dart';
import '../services/settings_service.dart';
import '../services/audio_service.dart';
import '../services/policy_service.dart';
import '../services/auth_service.dart';
import '../services/socket_service.dart';
import '../services/sync_service.dart';
import '../theme/app_theme.dart';
import 'welcome_auth_screen.dart';
import '../widgets/responsive_shell.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final SettingsService _settings = SettingsService();

  @override
  void initState() {
    super.initState();
    _settings.addListener(_onSettingsChanged);
  }

  @override
  void dispose() {
    _settings.removeListener(_onSettingsChanged);
    super.dispose();
  }

  void _onSettingsChanged() {
    if (mounted) setState(() {});
  }

  void _showRestoreConfirmation() {
    AudioService().playSfx(SfxType.buttonClick);
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppTheme.surface,
        title: Text('Restore Defaults', style: TextStyle(color: AppTheme.textPrimary)),
        content: Text(
          'Are you sure you want to reset all audio, gameplay, and display settings to default values?',
          style: TextStyle(color: AppTheme.textSecondary),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text('CANCEL', style: TextStyle(color: AppTheme.textSecondary)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.error),
            onPressed: () {
              Navigator.of(context).pop();
              _settings.restoreDefaults();
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('All settings restored to defaults.'),
                  backgroundColor: AppTheme.success,
                ),
              );
            },
            child: const Text('RESTORE'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ResponsiveShell(
      currentIndex: 4,
      appBar: AppBar(
        title: const Text('SETTINGS'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16.0),
        children: [
          // Section 1: Audio Settings
          _buildSectionHeader('AUDIO SETTINGS', Icons.volume_up),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12.0),
              child: Column(
                children: [
                  SwitchListTile(
                    title: const Text('Master Sound', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Toggle all game audio output', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.masterSound,
                    activeThumbColor: AppTheme.accent,
                    onChanged: (val) {
                      AudioService().playSfx(SfxType.buttonClick);
                      _settings.setMasterSound(val);
                    },
                  ),
                  Divider(color: AppTheme.surfaceLight),
                  SwitchListTile(
                    title: const Text('Sound Effects (SFX)', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Bids, timer ticks, item announcements', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.sfxEnabled,
                    activeThumbColor: AppTheme.accent,
                    onChanged: _settings.masterSound
                        ? (val) {
                            AudioService().playSfx(SfxType.buttonClick);
                            _settings.setSfxEnabled(val);
                          }
                        : null,
                  ),
                  Divider(color: AppTheme.surfaceLight),
                  SwitchListTile(
                    title: const Text('Button Touch Sounds', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Subtle UI audio feedback on button taps', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.buttonTouchSound,
                    activeThumbColor: AppTheme.accent,
                    onChanged: _settings.masterSound
                        ? (val) {
                            AudioService().playButtonClick();
                            _settings.setButtonTouchSound(val);
                          }
                        : null,
                  ),
                  Divider(color: AppTheme.surfaceLight),
                  SwitchListTile(
                    title: const Text('Background Music', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Lobby & match background music', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.musicEnabled,
                    activeThumbColor: AppTheme.accent,
                    onChanged: _settings.masterSound
                        ? (val) {
                            AudioService().playSfx(SfxType.buttonClick);
                            _settings.setMusicEnabled(val);
                          }
                        : null,
                  ),
                  Divider(color: AppTheme.surfaceLight),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text('Master Volume', style: TextStyle(fontWeight: FontWeight.bold)),
                            Text(
                              '${(_settings.masterVolume * 100).toInt()}%',
                              style: const TextStyle(color: AppTheme.accent, fontWeight: FontWeight.bold),
                            ),
                          ],
                        ),
                        Slider(
                          value: _settings.masterVolume,
                          min: 0.0,
                          max: 1.0,
                          divisions: 10,
                          activeColor: AppTheme.accent,
                          inactiveColor: AppTheme.surfaceLight,
                          onChanged: _settings.masterSound
                              ? (val) => _settings.setMasterVolume(val)
                              : null,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),

          // Section 2: Gameplay Settings
          _buildSectionHeader('GAMEPLAY PREFERENCES', Icons.gamepad),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12.0),
              child: Column(
                children: [
                  SwitchListTile(
                    title: const Text('Vibration Feedback', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Haptic responses on bids & countdown warnings', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.vibrationEnabled,
                    activeThumbColor: AppTheme.accent,
                    onChanged: (val) {
                      AudioService().playSfx(SfxType.buttonClick);
                      _settings.setVibrationEnabled(val);
                    },
                  ),
                  Divider(color: AppTheme.surfaceLight),
                  SwitchListTile(
                    title: const Text('Confirm High Bids', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Prompt for confirmation when bidding > 50% remaining budget', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.confirmBidDialog,
                    activeThumbColor: AppTheme.accent,
                    onChanged: (val) {
                      AudioService().playSfx(SfxType.buttonClick);
                      _settings.setConfirmBidDialog(val);
                    },
                  ),
                  Divider(color: AppTheme.surfaceLight),
                  SwitchListTile(
                    title: const Text('Confirm Leave Match', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Warn before forfeiting active auction match', style: TextStyle(color: AppTheme.textSecondary)),
                    value: _settings.confirmLeaveMatch,
                    activeThumbColor: AppTheme.accent,
                    onChanged: (val) {
                      AudioService().playSfx(SfxType.buttonClick);
                      _settings.setConfirmLeaveMatch(val);
                    },
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),

          // Section 3: Display & Accessibility
          _buildSectionHeader('DISPLAY & ACCESSIBILITY', Icons.display_settings),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Theme Mode', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  const SizedBox(height: 10),
                  SegmentedButton<ThemeMode>(
                    segments: const [
                      ButtonSegment(value: ThemeMode.dark, label: Text('Dark'), icon: Icon(Icons.dark_mode)),
                      ButtonSegment(value: ThemeMode.light, label: Text('Light'), icon: Icon(Icons.light_mode)),
                      ButtonSegment(value: ThemeMode.system, label: Text('System'), icon: Icon(Icons.settings_suggest)),
                    ],
                    selected: {_settings.themeMode},
                    onSelectionChanged: (Set<ThemeMode> selection) {
                      AudioService().playSfx(SfxType.buttonClick);
                      _settings.setThemeMode(selection.first);
                    },
                  ),
                  const SizedBox(height: 20),
                  Divider(color: AppTheme.surfaceLight),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Text Scaling Factor', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                      Text(
                        '${(_settings.textScale * 100).toInt()}%',
                        style: const TextStyle(color: AppTheme.accent, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8.0,
                    children: [0.85, 1.0, 1.15, 1.30].map((scale) {
                      final isSelected = _settings.textScale == scale;
                      final label = scale == 0.85
                          ? 'Small'
                          : scale == 1.0
                              ? 'Normal'
                              : scale == 1.15
                                  ? 'Large'
                                  : 'X-Large';
                      return ChoiceChip(
                        label: Text(label),
                        selected: isSelected,
                        selectedColor: AppTheme.primary,
                        onSelected: (selected) {
                          if (selected) {
                            AudioService().playSfx(SfxType.buttonClick);
                            _settings.setTextScale(scale);
                          }
                        },
                      );
                    }).toList(),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),

          // Section 4: Restore Defaults
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: AppTheme.error,
              side: const BorderSide(color: AppTheme.error, width: 1.5),
            ),
            icon: const Icon(Icons.restore),
            label: const Text('RESTORE DEFAULT SETTINGS'),
            onPressed: _showRestoreConfirmation,
          ),
          const SizedBox(height: 24),

          // Section 5: About OCT-TION
          _buildSectionHeader('ABOUT', Icons.info_outline),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.gavel_rounded, color: AppTheme.gold, size: 28),
                      const SizedBox(width: 8),
                      RichText(
                        text: TextSpan(
                          children: [
                            TextSpan(
                              text: 'OCT-',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w900,
                                color: AppTheme.creamText,
                              ),
                            ),
                            TextSpan(
                              text: 'TION',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w900,
                                color: AppTheme.gold,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Spacer(),
                      Chip(
                        label: Text('v1.0.0', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                        backgroundColor: AppTheme.surfaceLight,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'OCT-TION — Bid • Win • Rule. Real-time multiplayer auction game. Draft high-scoring characters, manage budgets, and outbid opponents in live arenas.',
                    style: TextStyle(color: AppTheme.textSecondary, fontSize: 13, height: 1.4),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),

          // Section 6: Legal & Policies
          _buildSectionHeader('LEGAL & POLICIES', Icons.policy_outlined),
          Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4.0),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.privacy_tip_outlined, color: AppTheme.accent),
                    title: const Text('Privacy Policy', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                    subtitle: Text('Data handling, Google Sign-In and account deletion', style: TextStyle(color: AppTheme.textSecondary, fontSize: 12)),
                    trailing: Icon(Icons.open_in_new_rounded, size: 18, color: AppTheme.textSecondary),
                    onTap: () {
                      AudioService().playSfx(SfxType.buttonClick);
                      PolicyService.openPrivacyPolicy(context);
                    },
                  ),
                  Divider(color: AppTheme.surfaceLight, height: 1),
                  ListTile(
                    leading: const Icon(Icons.description_outlined, color: AppTheme.accent),
                    title: const Text('Terms & Conditions', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                    subtitle: Text('Rules, bidding system, virtual currency & guidelines', style: TextStyle(color: AppTheme.textSecondary, fontSize: 12)),
                    trailing: Icon(Icons.open_in_new_rounded, size: 18, color: AppTheme.textSecondary),
                    onTap: () {
                      AudioService().playSfx(SfxType.buttonClick);
                      PolicyService.openTermsOfService(context);
                    },
                  ),
                  Divider(color: AppTheme.surfaceLight, height: 1),
                  ListTile(
                    leading: const Icon(Icons.mail_outline_rounded, color: AppTheme.accent),
                    title: const Text('Support & Feedback', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                    subtitle: Text('oct.tion@gmail.com', style: TextStyle(color: AppTheme.textSecondary, fontSize: 12)),
                    trailing: Icon(Icons.open_in_new_rounded, size: 18, color: AppTheme.textSecondary),
                    onTap: () {
                      AudioService().playSfx(SfxType.buttonClick);
                      PolicyService.openSupportEmail(context);
                    },
                  ),
                  Divider(color: AppTheme.surfaceLight, height: 1),
                  ListTile(
                    leading: const Icon(Icons.bug_report_outlined, color: AppTheme.accent),
                    title: const Text('Report a Bug', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                    subtitle: Text('Send bug details to oct.tion@gmail.com', style: TextStyle(color: AppTheme.textSecondary, fontSize: 12)),
                    trailing: Icon(Icons.open_in_new_rounded, size: 18, color: AppTheme.textSecondary),
                    onTap: () {
                      AudioService().playSfx(SfxType.buttonClick);
                      PolicyService.openSupportEmail(context);
                    },
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          ValueListenableBuilder<bool>(
            valueListenable: AuthService.instance.isLoggedInNotifier,
            builder: (context, isLoggedIn, _) {
              return Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.cardBackground,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.surfaceBorder),
                ),
                child: Row(
                  children: [
                    Icon(
                      isLoggedIn ? Icons.cloud_done_rounded : Icons.cloud_off_rounded,
                      color: isLoggedIn ? Colors.greenAccent : AppTheme.textSecondary,
                      size: 28,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Cross-Device Sync',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            isLoggedIn
                                ? 'Synced across devices via your Google account'
                                : 'Sign in with Google to sync across devices',
                            style: TextStyle(color: AppTheme.textSecondary, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                    TextButton.icon(
                      icon: const Icon(Icons.sync_rounded, size: 18),
                      label: ValueListenableBuilder<String?>(
                        valueListenable: SyncService.instance.syncStatusNotifier,
                        builder: (context, status, _) => Text(status ?? 'Sync Now'),
                      ),
                      onPressed: () async {
                        final ok = await SyncService.instance.syncAll();
                        if (!mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(ok
                                ? (SyncService.instance.syncStatusNotifier.value ?? 'Synced!')
                                : 'Sync failed — check connection'),
                            backgroundColor: ok ? Colors.green : Colors.redAccent,
                          ),
                        );
                      },
                    ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            height: 50,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.redAccent,
                side: const BorderSide(color: Colors.redAccent, width: 1.5),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              icon: const Icon(Icons.logout_rounded),
              label: const Text(
                'LOG OUT / SWITCH ACCOUNT',
                style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 0.8),
              ),
              onPressed: () async {
                await AuthService.instance.logout();
                if (!mounted) return;
                Navigator.pushAndRemoveUntil(
                  context,
                  MaterialPageRoute(builder: (_) => const WelcomeAuthScreen()),
                  (route) => false,
                );
              },
            ),
          ),
          const SizedBox(height: 32),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title, IconData icon) {
    return Padding(
      padding: const EdgeInsets.only(left: 4.0, bottom: 8.0),
      child: Row(
        children: [
          Icon(icon, size: 20, color: AppTheme.arcadeRed),
          const SizedBox(width: 8),
          Text(
            title,
            style: const TextStyle(
              color: AppTheme.arcadeRed,
              fontWeight: FontWeight.bold,
              letterSpacing: 1.0,
              fontSize: 14,
            ),
          ),
        ],
      ),
    );
  }
}
