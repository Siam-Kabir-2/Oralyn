import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../widgets/common/tab_transition.dart';
import '../doctors/doctor_screens.dart';
import '../history/history_screens.dart';
import '../profile/profile_screens.dart';
import 'home_screen.dart';

class MainShell extends StatefulWidget {
  const MainShell({
    super.key,
    this.initialIndex = 0,
    this.connectionUnavailable = false,
    this.connectionPending = false,
    this.onRetryConnection,
    this.detailRouteFactory,
  });
  final int initialIndex;
  final bool connectionUnavailable;
  final bool connectionPending;
  final VoidCallback? onRetryConnection;
  final RouteFactory? detailRouteFactory;

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  late int index = widget.initialIndex.clamp(0, 3);
  final _navigatorKeys = List.generate(4, (_) => GlobalKey<NavigatorState>());
  final _tabNavigators = List<Widget?>.filled(4, null);
  late final _routeObservers = List.generate(
      4,
      (_) => _TabRouteObserver(() {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) setState(() {});
            });
          }));
  late final pages = [
    HomeScreen(onProfileTap: () => select(3)),
    const HistoryScreen(),
    const DoctorsScreen(),
    const ProfileScreen(),
  ];

  @override
  void initState() {
    super.initState();
    _tabNavigators[index] = _tabNavigator(index);
  }

  void select(int value) {
    if (index == value) {
      _navigatorKeys[value].currentState?.popUntil((route) => route.isFirst);
    } else {
      setState(() {
        index = value;
        _tabNavigators[value] ??= _tabNavigator(value);
      });
    }
  }

  Widget _tabNavigator(int tabIndex) => Navigator(
        key: _navigatorKeys[tabIndex],
        observers: [_routeObservers[tabIndex]],
        onGenerateRoute: (settings) =>
            settings.name == Navigator.defaultRouteName
                ? MaterialPageRoute<void>(
                    settings: settings,
                    builder: (_) => pages[tabIndex],
                  )
                : widget.detailRouteFactory?.call(settings) ??
                    AppRoutes.onGenerateRoute(settings),
      );

  @override
  Widget build(BuildContext context) {
    final activeNavigator = _navigatorKeys[index].currentState;
    final hasDetail = activeNavigator?.canPop() ?? false;
    return PopScope(
      canPop: !hasDetail && index == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        if (hasDetail) {
          activeNavigator?.pop();
        } else if (index != 0) {
          select(0);
        }
      },
      child: Scaffold(
        extendBody: false,
        body: Column(children: [
          if (widget.connectionUnavailable)
            Material(
              color: AppColors.warningSoft,
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                  child: Row(children: [
                    widget.connectionPending
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.cloud_off_outlined,
                            color: AppColors.warning, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        widget.connectionPending
                            ? 'Connecting to the server. You can browse the app now.'
                            : 'Server unavailable. Browse the app, then reconnect for private records and screening.',
                        style: const TextStyle(fontSize: 12.5),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Retry connection',
                      onPressed: widget.connectionPending
                          ? null
                          : widget.onRetryConnection,
                      icon: const Icon(Icons.refresh_rounded),
                    ),
                    TextButton(
                      onPressed: () async {
                        await _navigatorKeys[index]
                            .currentState
                            ?.pushNamed(AppRoutes.apiSettings);
                        widget.onRetryConnection?.call();
                      },
                      child: const Text('Set up'),
                    ),
                  ]),
                ),
              ),
            ),
          Expanded(
            child: TabTransition(
              index: index,
              child: IndexedStack(
                index: index,
                children: List.generate(4,
                    (tabIndex) => _tabNavigators[tabIndex] ?? const SizedBox()),
              ),
            ),
          ),
        ]),
        bottomNavigationBar: Material(
          color: AppColors.surface,
          child: DecoratedBox(
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: AppColors.divider)),
            ),
            child: SafeArea(
              top: false,
              minimum: const EdgeInsets.fromLTRB(12, 5, 12, 8),
              child: Center(
                heightFactor: 1,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 540),
                  child: Row(
                    children: [
                      _NavItem(
                        icon: Icons.home_outlined,
                        selectedIcon: Icons.home_rounded,
                        label: 'Home',
                        selected: index == 0,
                        onTap: () => select(0),
                      ),
                      _NavItem(
                        icon: Icons.history_outlined,
                        selectedIcon: Icons.history_rounded,
                        label: 'History',
                        selected: index == 1,
                        onTap: () => select(1),
                      ),
                      if (!hasDetail)
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                          child: IconButton.filled(
                            tooltip: 'Start a screening',
                            style: IconButton.styleFrom(
                              backgroundColor: index == 0
                                  ? AppColors.accentTint
                                  : AppColors.accent,
                              foregroundColor:
                                  index == 0 ? AppColors.accent : Colors.white,
                              minimumSize: const Size(52, 52),
                            ),
                            onPressed: () => _navigatorKeys[index]
                                .currentState
                                ?.pushNamed(AppRoutes.preparation),
                            icon:
                                const Icon(Icons.camera_alt_outlined, size: 23),
                          ),
                        ),
                      _NavItem(
                        icon: Icons.medical_services_outlined,
                        selectedIcon: Icons.medical_services_rounded,
                        label: 'Care',
                        selected: index == 2,
                        onTap: () => select(2),
                      ),
                      _NavItem(
                        icon: Icons.person_outline_rounded,
                        selectedIcon: Icons.person_rounded,
                        label: 'Profile',
                        selected: index == 3,
                        onTap: () => select(3),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _TabRouteObserver extends NavigatorObserver {
  _TabRouteObserver(this.onChanged);
  final VoidCallback onChanged;

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) =>
      onChanged();

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) =>
      onChanged();
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final IconData selectedIcon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Expanded(
        child: Semantics(
          selected: selected,
          button: true,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(18),
            splashFactory:
                AppMotion.enabledOf(context) ? null : NoSplash.splashFactory,
            child: SizedBox(
              height: 56,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  AnimatedContainer(
                    duration: AppMotion.durationOf(context, AppMotion.feedback),
                    curve: AppMotion.curve,
                    width: 40,
                    height: 28,
                    decoration: BoxDecoration(
                      color:
                          selected ? AppColors.accentTint : Colors.transparent,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Icon(selected ? selectedIcon : icon,
                        size: 20,
                        color: selected
                            ? AppColors.accent
                            : AppColors.secondaryText),
                  ),
                  const SizedBox(height: 3),
                  Flexible(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        label,
                        maxLines: 1,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight:
                              selected ? FontWeight.w700 : FontWeight.w500,
                          color: selected
                              ? AppColors.accent
                              : AppColors.secondaryText,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
}
