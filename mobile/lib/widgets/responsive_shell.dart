import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../screens/home_screen.dart';
import '../screens/mode_selection_screen.dart';
import '../screens/create_join_room_screen.dart';
import '../screens/match_history_screen.dart';
import '../screens/profile_screen.dart';
import '../screens/friends_screen.dart';
import '../screens/settings_screen.dart';

/// Responsive shell:
/// - On wide screens (laptop / desktop / web, width >= 900): shows a Chess.com-style left sidebar.
/// - On mobile (width < 900): shows the standard mobile body + bottomNavigationBar.
class ResponsiveShell extends StatelessWidget {
  final int currentIndex;
  final Widget body;
  final PreferredSizeWidget? appBar;
  final Widget? bottomNavigationBar;
  final Color? backgroundColor;

  const ResponsiveShell({
    super.key,
    required this.currentIndex,
    required this.body,
    this.appBar,
    this.bottomNavigationBar,
    this.backgroundColor,
  });

  static bool isDesktop(BuildContext context) =>
      MediaQuery.of(context).size.width >= 900;

  void _navigateTo(BuildContext context, int index) {
    if (index == currentIndex) return;
    Widget target;
    switch (index) {
      case 0:
        target = const HomeScreen();
        break;
      case 1:
        target = const ModeSelectionScreen();
        break;
      case 2:
        target = const CreateJoinRoomScreen();
        break;
      case 3:
        target = const MatchHistoryScreen();
        break;
      case 4:
        target = const ProfileScreen();
        break;
      case 5:
        target = const FriendsScreen();
        break;
      case 6:
        target = const SettingsScreen();
        break;
      default:
        target = const HomeScreen();
    }
    Navigator.pushReplacement(
      context,
      PageRouteBuilder(
        pageBuilder: (_, _, _) => target,
        transitionDuration: Duration.zero,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!isDesktop(context)) {
      return Scaffold(
        backgroundColor: backgroundColor ?? AppTheme.mainBackground,
        appBar: appBar,
        body: body,
        bottomNavigationBar: bottomNavigationBar,
      );
    }

    return Scaffold(
      backgroundColor: backgroundColor ?? AppTheme.mainBackground,
      body: Row(
        children: [
          // Left Desktop Sidebar
          Container(
            width: 230,
            decoration: BoxDecoration(
              color: AppTheme.surface,
              border: Border(right: BorderSide(color: AppTheme.surfaceBorder, width: 1)),
            ),
            child: SafeArea(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(18, 20, 18, 20),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: AppTheme.softMustardYellow,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: Colors.white, width: 1.5),
                          ),
                          child: const Icon(Icons.gavel_rounded, color: AppTheme.arcadeRed, size: 22),
                        ),
                        const SizedBox(width: 10),
                        Text(
                          'OCT-TION',
                          style: TextStyle(
                            fontFamily: AppTheme.fontFamily,
                            fontSize: 19,
                            fontWeight: FontWeight.w900,
                            color: AppTheme.textPrimary,
                            letterSpacing: 0.6,
                          ),
                        ),
                      ],
                    ),
                  ),
                  _SidebarItem(
                    icon: Icons.home_rounded,
                    label: 'Home',
                    selected: currentIndex == 0,
                    onTap: () => _navigateTo(context, 0),
                  ),
                  _SidebarItem(
                    icon: Icons.grid_view_rounded,
                    label: 'Auctions',
                    selected: currentIndex == 1,
                    onTap: () => _navigateTo(context, 1),
                  ),
                  _SidebarItem(
                    icon: Icons.gavel_rounded,
                    label: 'Create / Join',
                    selected: currentIndex == 2,
                    onTap: () => _navigateTo(context, 2),
                  ),
                  _SidebarItem(
                    icon: Icons.local_offer_rounded,
                    label: 'My Bids',
                    selected: currentIndex == 3,
                    onTap: () => _navigateTo(context, 3),
                  ),
                  _SidebarItem(
                    icon: Icons.person_rounded,
                    label: 'Profile',
                    selected: currentIndex == 4,
                    onTap: () => _navigateTo(context, 4),
                  ),
                  const Divider(height: 24, indent: 16, endIndent: 16),
                  _SidebarItem(
                    icon: Icons.group_rounded,
                    label: 'Friends',
                    selected: currentIndex == 5,
                    onTap: () => _navigateTo(context, 5),
                  ),
                  _SidebarItem(
                    icon: Icons.settings_rounded,
                    label: 'Settings',
                    selected: currentIndex == 6,
                    onTap: () => _navigateTo(context, 6),
                  ),
                  const Spacer(),
                  Padding(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      'OCT-TION Desktop',
                      style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                    ),
                  ),
                ],
              ),
            ),
          ),
          // Main Content Area
          Expanded(
            child: Scaffold(
              backgroundColor: backgroundColor ?? AppTheme.mainBackground,
              appBar: appBar,
              body: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1100),
                  child: body,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SidebarItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _SidebarItem({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      child: Material(
        color: selected ? AppTheme.softMustardYellow.withValues(alpha: 0.35) : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
            child: Row(
              children: [
                Icon(
                  icon,
                  size: 20,
                  color: selected ? AppTheme.arcadeRed : AppTheme.textSecondary,
                ),
                const SizedBox(width: 12),
                Text(
                  label,
                  style: TextStyle(
                    fontFamily: AppTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                    color: selected ? AppTheme.textPrimary : AppTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
